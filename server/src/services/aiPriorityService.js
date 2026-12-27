import { Report, Department, Alert, Corridor } from '../models/index.js';
import { buildReportAccessFilter } from './reportService.js';

/**
 * Compiles live scoped MongoDB data into ranked priority recommendations.
 * Runs locally with zero paid keys required (deterministic scoring engine).
 * Optional adapter: if GEMINI_API_KEY is set, enriches the executive summary.
 */
export async function generatePriorityRecommendations(user) {
  const scopeFilter = buildReportAccessFilter(user);
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

  const [
    openReports,
    overdueCount,
    overdueCrimeCount,
    recent7d,
    prev7d,
    lowRatedCount,
    reopenedCount,
    hotspotAgg,
    deptLoadAgg,
    departments,
    activeCorridors,
    activeAlerts,
  ] = await Promise.all([
    Report.countDocuments({ ...scopeFilter, status: { $in: ['submitted', 'acknowledged', 'in_progress'] } }),
    Report.countDocuments({ ...scopeFilter, status: 'submitted', escalatedAt: { $ne: null } }),
    Report.countDocuments({ ...scopeFilter, type: 'crime', status: 'submitted', escalatedAt: { $ne: null } }),
    Report.aggregate([
      { $match: { ...scopeFilter, createdAt: { $gte: sevenDaysAgo } } },
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]),
    Report.aggregate([
      { $match: { ...scopeFilter, createdAt: { $gte: fourteenDaysAgo, $lt: sevenDaysAgo } } },
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]),
    Report.countDocuments({ ...scopeFilter, rating: { $lte: 2, $ne: null } }),
    Report.countDocuments({ ...scopeFilter, reopenedCount: { $gt: 0 } }),
    // Cluster open/all reports by address locality prefix for actionable hotspots
    Report.aggregate([
      { $match: { ...scopeFilter, status: { $in: ['submitted', 'acknowledged', 'in_progress'] } } },
      {
        $project: {
          type: 1,
          category: 1,
          locality: { $arrayElemAt: [{ $split: ['$address', ','] }, 0] },
        },
      },
      { $match: { locality: { $nin: ['', null] } } },
      {
        $group: {
          _id: '$locality',
          count: { $sum: 1 },
          types: { $addToSet: '$type' },
          topCategory: { $first: '$category' },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 4 },
    ]),
    Report.aggregate([
      { $match: { ...scopeFilter, status: { $in: ['submitted', 'acknowledged', 'in_progress'] } } },
      { $group: { _id: '$departmentId', openCount: { $sum: 1 } } },
      { $sort: { openCount: -1 } },
      { $limit: 3 },
    ]),
    Department.find({}).select('_id name code type escalationMinutes').lean(),
    Corridor.countDocuments({ status: { $in: ['active', 'signal_lost'] } }),
    Alert.countDocuments({ active: true, targetUserId: null, expiresAt: { $gte: now } }),
  ]);

  const deptMap = new Map(departments.map((d) => [String(d._id), d]));
  const recentMap = new Map(recent7d.map((x) => [x._id, x.count]));
  const prevMap = new Map(prev7d.map((x) => [x._id, x.count]));

  const recommendations = [];

  // 1. Critical SLA Breach / Overdue Escalations
  if (overdueCrimeCount > 0) {
    recommendations.push({
      id: 'sla-crime-overdue',
      priority: 'critical',
      score: Math.min(99, 86 + overdueCrimeCount * 2),
      category: 'Safety & SLA',
      title: `Acknowledge ${overdueCrimeCount} overdue crime report(s) immediately`,
      rationale: 'Crime reports breach SLA after 10 minutes without acknowledgement. Rapid triage directly improves response trust.',
      action: 'Assign on-duty station officers to unacknowledged SafeReport tickets.',
      metric: `${overdueCrimeCount} escalated`,
      link: '/admin/reports?type=crime&status=submitted',
      linkLabel: 'Review crime queue',
    });
  }

  if (overdueCount > 0 && overdueCount !== overdueCrimeCount) {
    const civicOverdue = overdueCount - overdueCrimeCount;
    recommendations.push({
      id: 'sla-civic-overdue',
      priority: civicOverdue >= 5 ? 'critical' : 'high',
      score: Math.min(94, 72 + civicOverdue * 2),
      category: 'Backlog SLA',
      title: `Clear ${civicOverdue} overdue ticket(s) past 24h acknowledgement`,
      rationale: `${overdueCount} total submitted reports have triggered escalation alerts without initial officer acknowledgement.`,
      action: 'Batch-acknowledge submitted tickets and assign ward supervisors.',
      metric: `${civicOverdue} past SLA`,
      link: '/admin/reports?status=submitted',
      linkLabel: 'Open submitted queue',
    });
  }

  // 2. Top Hotspot Cluster Recommendation
  const topHotspot = hotspotAgg[0];
  if (topHotspot && topHotspot.count >= 2) {
    const primaryType = topHotspot.types.includes('garbage')
      ? 'garbage'
      : topHotspot.types.includes('crime')
      ? 'crime'
      : topHotspot.types[0];
    recommendations.push({
      id: 'hotspot-cluster-top',
      priority: topHotspot.count >= 6 ? 'high' : 'medium',
      score: Math.min(91, 60 + topHotspot.count * 3),
      category: 'Hotspot Dispatch',
      title: `Deploy targeted squad to ${topHotspot._id}`,
      rationale: `${topHotspot._id} has the highest active concentration (${topHotspot.count} open complaints, led by ${topHotspot.topCategory}).`,
      action:
        primaryType === 'garbage'
          ? 'Dispatch an extra sanitation vehicle & inspect collection frequency at this point.'
          : primaryType === 'crime'
          ? 'Increase patrol visibility and check nearby lighting/CCTV coverage.'
          : 'Schedule a combined field engineering inspection to resolve clustered faults.',
      metric: `${topHotspot.count} open here`,
      link: '/admin/heatmaps',
      linkLabel: 'Inspect hotspot map',
    });
  }

  // 3. Secondary Hotspot
  if (hotspotAgg[1] && hotspotAgg[1].count >= 3) {
    recommendations.push({
      id: 'hotspot-cluster-second',
      priority: 'medium',
      score: Math.min(78, 50 + hotspotAgg[1].count * 3),
      category: 'Preventive Action',
      title: `Secondary cluster forming at ${hotspotAgg[1]._id}`,
      rationale: `${hotspotAgg[1].count} unresolved issues are grouped around ${hotspotAgg[1]._id} (${hotspotAgg[1].topCategory}).`,
      action: 'Address early before complaints compound into an escalated zone.',
      metric: `${hotspotAgg[1].count} open`,
      link: '/admin/heatmaps',
      linkLabel: 'View on map',
    });
  }

  // 4. Week-over-Week Volume Surge
  let biggestSurge = null;
  for (const [type, cur] of recentMap.entries()) {
    const prev = prevMap.get(type) || 0;
    const delta = cur - prev;
    const pct = prev > 0 ? Math.round((delta / prev) * 100) : cur >= 3 ? 100 : 0;
    if (delta >= 2 && (!biggestSurge || pct > biggestSurge.pct)) {
      biggestSurge = { type, cur, prev, pct };
    }
  }
  if (biggestSurge) {
    recommendations.push({
      id: `surge-${biggestSurge.type}`,
      priority: biggestSurge.pct >= 40 ? 'high' : 'medium',
      score: Math.min(85, 58 + Math.round(biggestSurge.pct / 4)),
      category: 'Trend Alert',
      title: `${biggestSurge.type[0].toUpperCase() + biggestSurge.type.slice(1)} reports rose ${biggestSurge.pct}% this week`,
      rationale: `Logged ${biggestSurge.cur} reports in the last 7 days compared to ${biggestSurge.prev} in the previous 7-day window.`,
      action: `Temporarily reallocate field staff toward ${biggestSurge.type} response and publish a citizen advisory if needed.`,
      metric: `+${biggestSurge.pct}% 7d`,
      link: `/admin/reports?type=${biggestSurge.type}`,
      linkLabel: `Filter ${biggestSurge.type}`,
    });
  }

  // 5. Department Workload Balance
  if (deptLoadAgg.length > 0 && deptLoadAgg[0].openCount >= 8) {
    const topDept = deptMap.get(String(deptLoadAgg[0]._id));
    if (topDept) {
      recommendations.push({
        id: 'dept-load',
        priority: 'medium',
        score: Math.min(76, 48 + deptLoadAgg[0].openCount),
        category: 'Resource Allocation',
        title: `Rebalance workload for ${topDept.name}`,
        rationale: `${topDept.name} currently holds ${deptLoadAgg[0].openCount} active open reports — the heaviest queue in your scope.`,
        action: 'Cross-assign overflow field inspectors or extend shift clearance over the next 48 hours.',
        metric: `${deptLoadAgg[0].openCount} open`,
        link: '/admin/reports',
        linkLabel: 'View open queue',
      });
    }
  }

  // 6. Quality / Reopened Follow-Up
  if (reopenedCount > 0 || lowRatedCount > 0) {
    recommendations.push({
      id: 'quality-check',
      priority: 'low',
      score: Math.min(62, 38 + reopenedCount * 4 + lowRatedCount * 3),
      category: 'Service Quality',
      title: `Audit ${reopenedCount + lowRatedCount} reopened or low-rated resolutions`,
      rationale: `${reopenedCount} ticket(s) were reopened by citizens and ${lowRatedCount} received 1–2 star ratings.`,
      action: 'Enforce photo verification before closing field tickets to prevent repeat visits.',
      metric: `${reopenedCount} reopened · ${lowRatedCount} low-rated`,
      link: '/admin/reports?status=resolved',
      linkLabel: 'Audit resolutions',
    });
  }

  // Fallback positive recommendation if backlog is healthy
  if (recommendations.length === 0) {
    recommendations.push({
      id: 'healthy-ops',
      priority: 'low',
      score: 25,
      category: 'Operations Healthy',
      title: 'Backlog is under control — maintain SLA pace',
      rationale: `${openReports} open ticket(s) active with zero critical SLA breaches or abnormal spikes detected.`,
      action: 'Continue routine monitoring and prepare preventive advisories ahead of weather changes.',
      metric: `${openReports} open`,
      link: '/admin/reports',
      linkLabel: 'Browse reports',
    });
  }

  recommendations.sort((a, b) => b.score - a.score);

  const criticalCount = recommendations.filter((r) => r.priority === 'critical').length;
  const highCount = recommendations.filter((r) => r.priority === 'high').length;

  let summary = `Across ${openReports} open ticket(s), ${overdueCount} are past SLA and ${activeCorridors} Green Corridor(s) / ${activeAlerts} broadcast alert(s) are live. `;
  if (topHotspot) {
    summary += `Top immediate focus: ${topHotspot._id} (${topHotspot.count} active reports, mostly ${topHotspot.topCategory}).`;
  } else {
    summary += criticalCount > 0
      ? `Prioritize ${criticalCount} critical and ${highCount} high-urgency action(s) below.`
      : 'Operations are steady with no severe hotspot concentration.';
  }

  let engine = 'local-heuristic-ai';

  // Optional Gemini adapter when GEMINI_API_KEY is explicitly configured
  if (process.env.GEMINI_API_KEY) {
    try {
      const prompt = `Summarize these civic governance priorities for a city administrator in 2 concise, direct sentences:\n${JSON.stringify({
        openReports,
        overdueCount,
        topRecommendations: recommendations.slice(0, 4).map((r) => `${r.priority.toUpperCase()}: ${r.title} (${r.metric})`),
      })}`;
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        }
      );
      if (res.ok) {
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) {
          summary = text;
          engine = 'gemini-2.0-flash';
        }
      }
    } catch {
      // fall back cleanly to local compiled summary
    }
  }

  return {
    generatedAt: now.toISOString(),
    engine,
    summary,
    stats: {
      openReports,
      overdueCount,
      criticalActions: criticalCount,
      highActions: highCount,
      topHotspot: topHotspot ? `${topHotspot._id} (${topHotspot.count})` : 'None',
    },
    recommendations: recommendations.slice(0, 5),
  };
}
