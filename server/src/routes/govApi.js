import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { Report, Message, Corridor, Webhook } from '../models/index.js';
import { requireApiKey, logAudit } from '../middleware/auth.js';
import { sanitizeReport } from '../services/reportService.js';
import { createAlertAndDeliver } from '../services/notificationService.js';
import { processCorridorLocationPing } from '../services/corridorService.js';
import { getRouteAlternatives } from '../adapters/routing.js';
import { dispatchWebhook } from '../services/webhookService.js';
import { env } from '../config/env.js';

const router = express.Router();

const govLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Government API rate limit exceeded (120 req/min)' },
});

router.use(govLimiter);

// Strict helper: API key can ONLY see its department's reports (and never bribery unless Vigilance dept)
function deptScope(department) {
  const filter = { departmentId: department._id };
  if (department.type !== 'vigilance') {
    filter.type = { $ne: 'bribery' };
  }
  return filter;
}

// 1. GET /api/v1/gov/reports
router.get('/reports', requireApiKey('reports:read'), async (req, res) => {
  const { type, status, from, to, page = 1, limit = 25 } = req.query;
  const filter = deptScope(req.department);

  if (type) {
    if (type === 'bribery' && req.department.type !== 'vigilance') {
      return res.status(403).json({ error: 'Department key is not authorized for bribery reports' });
    }
    filter.type = type;
  }
  if (status) filter.status = status;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 25));

  const [rows, total] = await Promise.all([
    Report.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .populate('departmentId', 'name code type wardLabel')
      .lean(),
    Report.countDocuments(filter),
  ]);

  return res.json({
    reports: rows.map((r) => sanitizeReport(r, null, env.publicBaseUrl)),
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  });
});

// 2. GET /api/v1/gov/reports/:id
router.get('/reports/:id', requireApiKey('reports:read'), async (req, res) => {
  try {
    const report = await Report.findOne({ _id: req.params.id, ...deptScope(req.department) })
      .populate('departmentId', 'name code type wardLabel')
      .lean();
    if (!report) return res.status(404).json({ error: 'Report not found in your department scope' });
    return res.json({ report: sanitizeReport(report, null, env.publicBaseUrl) });
  } catch {
    return res.status(404).json({ error: 'Report not found' });
  }
});

// 3. PATCH /api/v1/gov/reports/:id/status
router.patch('/reports/:id/status', requireApiKey('reports:write'), async (req, res) => {
  const schema = z.object({
    status: z.enum(['submitted', 'acknowledged', 'in_progress', 'resolved', 'rejected']),
    note: z.string().max(1000).optional().default(''),
    rejectionReason: z.string().max(1000).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid status payload' });

  const report = await Report.findOne({ _id: req.params.id, ...deptScope(req.department) });
  if (!report) return res.status(404).json({ error: 'Report not found in your department scope' });

  const prev = report.status;
  report.status = parsed.data.status;
  if (parsed.data.status === 'resolved') report.resolvedAt = new Date();
  if (parsed.data.status === 'rejected') report.rejectionReason = parsed.data.rejectionReason;
  report.history.push({
    status: parsed.data.status,
    note: parsed.data.note || `Updated via Integration API (${req.apiKey.prefix})`,
    changedByRole: 'api_key',
    changedAt: new Date(),
  });
  await report.save();

  await createAlertAndDeliver({
    type: 'report',
    severity: 'info',
    title: `Report ${report.trackingId}: ${report.status}`,
    body: parsed.data.note || `Status updated to ${report.status}.`,
    targetUserId: report.citizenId,
    relatedReportId: report._id,
  });

  dispatchWebhook(report.departmentId, 'report.updated', {
    id: report._id,
    trackingId: report.trackingId,
    previousStatus: prev,
    status: report.status,
  }).catch(() => {});

  await logAudit({
    req,
    action: 'gov_api.report_status',
    resourceType: 'report',
    resourceId: report._id,
    details: { from: prev, to: report.status },
  });

  return res.json({ report: sanitizeReport(report, null, env.publicBaseUrl) });
});

// 4. POST /api/v1/gov/reports/:id/messages
router.post('/reports/:id/messages', requireApiKey('reports:write'), async (req, res) => {
  const parsed = z.object({ body: z.string().min(1).max(2000), internal: z.boolean().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Message body required' });

  const report = await Report.findOne({ _id: req.params.id, ...deptScope(req.department) });
  if (!report) return res.status(404).json({ error: 'Report not found in your department scope' });

  const msg = await Message.create({
    reportId: report._id,
    senderId: req.apiKey.createdBy || report.citizenId,
    senderRole: 'department_officer',
    senderName: `${req.department.name} (API)`,
    body: parsed.data.body,
    internal: Boolean(parsed.data.internal),
  });

  if (!msg.internal) {
    await createAlertAndDeliver({
      type: 'report',
      severity: 'info',
      title: `Reply on ${report.trackingId}`,
      body: parsed.data.body.slice(0, 140),
      targetUserId: report.citizenId,
      relatedReportId: report._id,
    });
  }

  return res.status(201).json({ message: msg });
});

// 5. POST /api/v1/gov/alerts
router.post('/alerts', requireApiKey('alerts:write'), async (req, res) => {
  const schema = z.object({
    type: z.enum(['power', 'weather', 'corridor', 'civic']).default('power'),
    severity: z.enum(['info', 'warning', 'emergency']).default('warning'),
    title: z.string().min(3).max(180),
    body: z.string().min(3).max(2000),
    area: z
      .object({
        type: z.literal('Polygon'),
        coordinates: z.array(z.array(z.array(z.number()))),
      })
      .optional(),
    expiresAt: z.string().datetime().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid alert payload' });

  const alert = await createAlertAndDeliver({
    ...parsed.data,
    departmentId: req.department._id,
    expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : new Date(Date.now() + 24 * 3600 * 1000),
  });
  return res.status(201).json({ alert });
});

// 6. POST /api/v1/gov/corridors
router.post('/corridors', requireApiKey('corridors:write'), async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(120),
    origin: z.object({ label: z.string().optional(), lat: z.number(), lng: z.number() }),
    destination: z.object({ label: z.string().optional(), lat: z.number(), lng: z.number() }),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid corridor payload' });

  const alts = await getRouteAlternatives(
    [parsed.data.origin.lng, parsed.data.origin.lat],
    [parsed.data.destination.lng, parsed.data.destination.lat]
  );

  const corridor = await Corridor.create({
    name: parsed.data.name,
    origin: { label: parsed.data.origin.label || 'Origin', location: { type: 'Point', coordinates: [parsed.data.origin.lng, parsed.data.origin.lat] } },
    destination: { label: parsed.data.destination.label || 'Destination', location: { type: 'Point', coordinates: [parsed.data.destination.lng, parsed.data.destination.lat] } },
    route: alts[0].geometry,
    distanceMeters: alts[0].distanceMeters,
    estimatedDurationSeconds: alts[0].durationSeconds,
    departmentId: req.department._id,
    status: 'scheduled',
    currentLocation: { type: 'Point', coordinates: [parsed.data.origin.lng, parsed.data.origin.lat] },
  });

  return res.status(201).json({ corridor });
});

// 7. POST /api/v1/gov/corridors/:id/location
router.post('/corridors/:id/location', requireApiKey('corridors:write'), async (req, res) => {
  const parsed = z
    .object({ lat: z.number(), lng: z.number(), speed: z.number().optional().default(11.1) })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid lat, lng, speed required' });

  const result = await processCorridorLocationPing(req.params.id, parsed.data);
  return res.json({
    ok: true,
    status: result.corridor.status,
    alertedCount: result.corridor.alertedUserIds.length,
    newlyAlerted: result.newlyAlerted,
  });
});

// 8. PATCH /api/v1/gov/corridors/:id
router.patch('/corridors/:id', requireApiKey('corridors:write'), async (req, res) => {
  const status = req.body?.status;
  if (!['active', 'ended'].includes(status)) {
    return res.status(400).json({ error: 'status must be active or ended' });
  }
  const corridor = await Corridor.findByIdAndUpdate(
    req.params.id,
    {
      $set: {
        status,
        ...(status === 'active' ? { startedAt: new Date(), lastPingAt: new Date() } : { endedAt: new Date() }),
      },
    },
    { new: true }
  );
  if (!corridor) return res.status(404).json({ error: 'Corridor not found' });

  dispatchWebhook(corridor.departmentId, status === 'active' ? 'corridor.started' : 'corridor.ended', {
    corridorId: corridor._id,
    name: corridor.name,
  }).catch(() => {});

  return res.json({ corridor });
});

// 9. POST /api/v1/gov/webhooks
router.post('/webhooks', requireApiKey('webhooks:write'), async (req, res) => {
  const schema = z.object({
    url: z.string().url(),
    secret: z.string().min(8).max(120).optional(),
    events: z.array(z.enum(['report.created', 'report.updated', 'corridor.started', 'corridor.ended'])).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid webhook URL required' });

  const hook = await Webhook.create({
    departmentId: req.department._id,
    url: parsed.data.url,
    secret: parsed.data.secret || `whsec_${Date.now()}`,
    events: parsed.data.events?.length
      ? parsed.data.events
      : ['report.created', 'report.updated', 'corridor.started', 'corridor.ended'],
  });
  return res.status(201).json({
    webhook: {
      _id: hook._id,
      departmentId: hook.departmentId,
      url: hook.url,
      events: hook.events,
      active: hook.active,
    },
  });
});

export default router;
