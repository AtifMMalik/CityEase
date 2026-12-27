import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { Report, Message, User } from '../models/index.js';
import { authenticate, logAudit, requireRoles } from '../middleware/auth.js';
import { uploadMedia, persistSanitizedFile } from '../middleware/upload.js';
import {
  routeReportToDepartment,
  buildReportAccessFilter,
  canUserAccessReport,
  sanitizeReport,
  findNearbyGarbageReport,
} from '../services/reportService.js';
import { createAlertAndDeliver } from '../services/notificationService.js';
import { dispatchWebhook } from '../services/webhookService.js';
import { sendEmail } from '../adapters/email.js';
import { emitToDept, emitToUser, emitToRoles } from '../sockets/index.js';
import { generateTrackingId, buildSignedMediaUrl } from '../utils/crypto.js';
import { env } from '../config/env.js';

const router = express.Router();

const reportLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Rate limit exceeded for report submissions. Try again shortly.' },
});

// GET /api/reports/nearby (duplicate garbage check within 30m)
router.get('/nearby', authenticate, async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const radius = Math.min(Math.max(Number(req.query.radius || 30), 10), 200);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ error: 'Valid lat and lng are required' });
  }
  const existing = await findNearbyGarbageReport(lng, lat, radius);
  if (!existing) return res.json({ duplicate: null });
  return res.json({ duplicate: sanitizeReport(existing, req.user) });
});

// POST /api/reports (shared report engine: grievance, crime, bribery, garbage)
router.post('/', authenticate, reportLimiter, uploadMedia.array('media', 3), async (req, res) => {
  try {
    const schema = z.object({
      type: z.enum(['grievance', 'crime', 'bribery', 'garbage']),
      category: z.string().min(1).max(80),
      title: z.string().min(2).max(160),
      description: z.string().max(4000).optional().default(''),
      lat: z.coerce.number().min(-90).max(90),
      lng: z.coerce.number().min(-180).max(180),
      address: z.string().max(300).optional().default(''),
      anonymous: z
        .union([z.boolean(), z.string()])
        .optional()
        .transform((v) => v === true || v === 'true'),
      briberyOffice: z.string().max(160).optional().default(''),
      amountDemanded: z.coerce.number().min(0).max(100000000).optional().nullable(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid report payload', details: parsed.error.flatten() });
    }

    const data = parsed.data;
    const files = req.files || [];

    // Validate video count / size (already limited to 25 MB by multer)
    const savedMedia = [];
    for (const file of files) {
      const meta = await persistSanitizedFile(file, 'evidence');
      savedMedia.push(meta);
    }

    // Polygon routing (bribery -> Vigilance ONLY; crime -> police polygon; garbage/grievance -> ward polygon)
    const department = await routeReportToDepartment(data.type, data.lng, data.lat);
    const trackingId = generateTrackingId(data.type);

    const report = await Report.create({
      trackingId,
      type: data.type,
      category: data.category.trim(),
      title: data.title.trim(),
      description: data.description.trim(),
      media: savedMedia,
      location: { type: 'Point', coordinates: [data.lng, data.lat] },
      address: data.address.trim(),
      citizenId: req.user._id,
      anonymous: data.type === 'bribery' ? Boolean(data.anonymous) : false,
      briberyOffice: data.type === 'bribery' ? data.briberyOffice.trim() : '',
      amountDemanded: data.type === 'bribery' && Number.isFinite(data.amountDemanded) ? data.amountDemanded : null,
      departmentId: department._id,
      status: 'submitted',
      history: [
        {
          status: 'submitted',
          note: `Report submitted and routed to ${department.name}.`,
          changedBy: req.user._id,
          changedByRole: req.user.role,
          changedAt: new Date(),
        },
      ],
    });

    const populated = await Report.findById(report._id)
      .populate('departmentId', 'name code type wardLabel escalationMinutes')
      .populate('citizenId', 'name phone email')
      .lean();

    const officerPayload = sanitizeReport(populated, null);
    emitToDept(department._id, 'report:new', officerPayload);
    if (data.type !== 'bribery') {
      emitToRoles(['super_admin'], 'report:new', officerPayload);
    } else {
      emitToRoles(['vigilance_officer'], 'report:new', officerPayload);
    }

    dispatchWebhook(department._id, 'report.created', {
      id: report._id,
      trackingId: report.trackingId,
      type: report.type,
      category: report.category,
      status: report.status,
      departmentId: String(department._id),
      createdAt: report.createdAt,
    }).catch(() => {});

    await logAudit({
      req,
      action: 'report.created',
      resourceType: 'report',
      resourceId: report._id,
      details: { trackingId, type: report.type, department: department.code, anonymous: report.anonymous },
    });

    return res.status(201).json({ report: sanitizeReport(populated, req.user) });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Could not create report' });
  }
});

// GET /api/reports (list scoped to role; citizens see own reports)
router.get('/', authenticate, async (req, res) => {
  const { type, status, q, mine, from, to, departmentId, page = 1, limit = 25 } = req.query;

  const baseFilter = mine === 'true' ? { citizenId: req.user._id } : buildReportAccessFilter(req.user);
  const filter = { ...baseFilter };

  if (type && ['grievance', 'crime', 'bribery', 'garbage'].includes(type)) {
    // Respect strict role permissions: never let police filter for bribery
    if (req.user.role === 'police_officer' && type === 'bribery') {
      return res.status(403).json({ error: 'Police officers cannot access bribery reports' });
    }
    if (req.user.role === 'vigilance_officer' && type !== 'bribery') {
      return res.status(403).json({ error: 'Vigilance officers can only access bribery reports' });
    }
    filter.type = type;
  }
  if (status && ['submitted', 'acknowledged', 'in_progress', 'resolved', 'rejected'].includes(status)) {
    filter.status = status;
  }
  if (departmentId && req.user.role === 'super_admin') {
    filter.departmentId = departmentId;
  }
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
  }
  if (q && String(q).trim()) {
    const safeQ = String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(safeQ, 'i');
    filter.$and = [
      ...(filter.$and || []),
      { $or: [{ trackingId: rx }, { title: rx }, { description: rx }, { category: rx }, { address: rx }] },
    ];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 25));

  const [items, total] = await Promise.all([
    Report.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .populate('departmentId', 'name code type wardLabel escalationMinutes')
      .populate('assignedOfficerId', 'name email role')
      .populate('citizenId', 'name phone email')
      .lean(),
    Report.countDocuments(filter),
  ]);

  // Audit log if super_admin list includes bribery reports
  if (req.user.role === 'super_admin' && items.some((r) => r.type === 'bribery')) {
    await logAudit({
      req,
      action: 'bribery.admin_list_view',
      resourceType: 'report',
      details: { count: items.filter((r) => r.type === 'bribery').length },
    });
  }

  return res.json({
    reports: items.map((r) => sanitizeReport(r, req.user)),
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  });
});

// GET /api/reports/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const report = await Report.findById(req.params.id)
      .populate('departmentId', 'name code type wardLabel emails contacts escalationMinutes')
      .populate('assignedOfficerId', 'name email role')
      .populate('citizenId', 'name phone email')
      .lean();
    if (!report) return res.status(404).json({ error: 'Report not found' });

    if (!canUserAccessReport(req.user, report)) {
      return res.status(403).json({ error: 'You are not authorized to view this report' });
    }

    // Super admin views of bribery reports MUST be audit-logged
    if (req.user.role === 'super_admin' && report.type === 'bribery') {
      await logAudit({
        req,
        action: 'bribery.admin_view',
        resourceType: 'report',
        resourceId: report._id,
        details: { trackingId: report.trackingId },
      });
    }

    const isOfficial = req.user.role !== 'citizen' && String(report.citizenId?._id || report.citizenId) !== String(req.user._id);
    const msgQuery = isOfficial ? { reportId: report._id } : { reportId: report._id, internal: false };
    const messages = await Message.find(msgQuery).sort({ createdAt: 1 }).lean();

    // Hide anonymous citizen identity in message list for officers
    const sanitizedMessages = messages.map((m) => {
      if (report.anonymous && isOfficial && String(m.senderId) === String(report.citizenId?._id || report.citizenId)) {
        return { ...m, senderId: undefined, senderName: 'Anonymous Citizen' };
      }
      return m;
    });

    return res.json({
      report: sanitizeReport(report, req.user),
      messages: sanitizedMessages,
    });
  } catch {
    return res.status(404).json({ error: 'Report not found' });
  }
});

// POST /api/reports/:id/support ("Me too" for duplicate garbage report)
router.post('/:id/support', authenticate, async (req, res) => {
  const report = await Report.findById(req.params.id);
  if (!report || report.type !== 'garbage') {
    return res.status(404).json({ error: 'Garbage report not found' });
  }
  const userIdStr = String(req.user._id);
  const already = report.supporters.some((id) => String(id) === userIdStr);
  if (!already) {
    report.supporters.push(req.user._id);
    await report.save();
  }
  return res.json({ ok: true, supporterCount: report.supporters.length, userSupported: true });
});

// PATCH /api/reports/:id/status (officials only)
router.patch(
  '/:id/status',
  authenticate,
  requireRoles('super_admin', 'department_officer', 'police_officer', 'vigilance_officer', 'municipal_officer'),
  uploadMedia.array('afterMedia', 2),
  async (req, res) => {
    const schema = z.object({
      status: z.enum(['submitted', 'acknowledged', 'in_progress', 'resolved', 'rejected']),
      note: z.string().max(1000).optional().default(''),
      rejectionReason: z.string().max(1000).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid status payload' });

    const report = await Report.findById(req.params.id);
    if (!report) return res.status(404).json({ error: 'Report not found' });
    if (!canUserAccessReport(req.user, report)) {
      return res.status(403).json({ error: 'Not authorized to update this report' });
    }

    const { status, note, rejectionReason } = parsed.data;
    if (status === 'rejected' && !rejectionReason.trim()) {
      return res.status(400).json({ error: 'Rejection reason is required' });
    }

    // Garbage resolution requires an "after" photo
    const afterFiles = req.files || [];
    if (report.type === 'garbage' && status === 'resolved') {
      if (afterFiles.length === 0 && (report.afterMedia || []).length === 0) {
        return res.status(400).json({ error: 'CleanSpot resolution requires an "after" photo.' });
      }
    }

    for (const file of afterFiles) {
      const meta = await persistSanitizedFile(file, 'after');
      report.afterMedia.push(meta);
    }

    const prevStatus = report.status;
    report.status = status;
    if (status === 'acknowledged' && !report.acknowledgedAt) report.acknowledgedAt = new Date();
    if (status === 'resolved') report.resolvedAt = new Date();
    if (status === 'rejected') report.rejectionReason = rejectionReason.trim();
    report.history.push({
      status,
      note: note.trim() || rejectionReason.trim() || `Status changed to ${status}`,
      changedBy: req.user._id,
      changedByRole: req.user.role,
      changedAt: new Date(),
    });
    await report.save();

    // Notify citizen automatically
    await createAlertAndDeliver({
      type: 'report',
      severity: status === 'rejected' ? 'warning' : 'info',
      title: `Report ${report.trackingId}: ${status.replace('_', ' ')}`,
      body: note.trim() || rejectionReason.trim() || `Your report status changed from ${prevStatus} to ${status.replace('_', ' ')}.`,
      targetUserId: report.citizenId,
      relatedReportId: report._id,
      expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      socketEvent: 'report:status',
    });

    dispatchWebhook(report.departmentId, 'report.updated', {
      id: report._id,
      trackingId: report.trackingId,
      type: report.type,
      status: report.status,
      previousStatus: prevStatus,
      updatedAt: report.updatedAt,
    }).catch(() => {});

    await logAudit({
      req,
      action: 'report.status_changed',
      resourceType: 'report',
      resourceId: report._id,
      details: { trackingId: report.trackingId, from: prevStatus, to: status },
    });

    const populated = await Report.findById(report._id)
      .populate('departmentId', 'name code type wardLabel')
      .populate('assignedOfficerId', 'name email role')
      .populate('citizenId', 'name phone email')
      .lean();

    return res.json({ report: sanitizeReport(populated, req.user) });
  }
);

// PATCH /api/reports/:id/assign
router.patch(
  '/:id/assign',
  authenticate,
  requireRoles('super_admin', 'department_officer', 'police_officer', 'vigilance_officer', 'municipal_officer'),
  async (req, res) => {
    const officerId = req.body?.officerId || null;
    const report = await Report.findById(req.params.id);
    if (!report) return res.status(404).json({ error: 'Report not found' });
    if (!canUserAccessReport(req.user, report)) {
      return res.status(403).json({ error: 'Not authorized' });
    }
    if (officerId) {
      const officer = await User.findById(officerId).lean();
      if (!officer || officer.role === 'citizen') {
        return res.status(400).json({ error: 'Invalid officer account' });
      }
    }
    report.assignedOfficerId = officerId;
    report.history.push({
      status: report.status,
      note: officerId ? 'Assigned to officer' : 'Unassigned',
      changedBy: req.user._id,
      changedByRole: req.user.role,
      changedAt: new Date(),
    });
    await report.save();

    await logAudit({
      req,
      action: 'report.assigned',
      resourceType: 'report',
      resourceId: report._id,
      details: { trackingId: report.trackingId, officerId },
    });

    const populated = await Report.findById(report._id)
      .populate('departmentId', 'name code type wardLabel')
      .populate('assignedOfficerId', 'name email role')
      .populate('citizenId', 'name phone email')
      .lean();
    return res.json({ report: sanitizeReport(populated, req.user) });
  }
);

// POST /api/reports/:id/messages (two-way thread + internal notes for officials)
router.post('/:id/messages', authenticate, async (req, res) => {
  const parsed = z
    .object({
      body: z.string().min(1).max(2000),
      internal: z.boolean().optional().default(false),
    })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Message text required' });

  const report = await Report.findById(req.params.id);
  if (!report) return res.status(404).json({ error: 'Report not found' });
  if (!canUserAccessReport(req.user, report)) {
    return res.status(403).json({ error: 'Not authorized to message on this report' });
  }

  const isOwner = String(report.citizenId) === String(req.user._id);
  const internal = !isOwner && Boolean(parsed.data.internal);

  const msg = await Message.create({
    reportId: report._id,
    senderId: req.user._id,
    senderRole: req.user.role,
    senderName: report.anonymous && isOwner ? 'Anonymous Citizen' : req.user.name,
    body: parsed.data.body.trim(),
    internal,
  });

  if (!internal) {
    if (!isOwner) {
      await createAlertAndDeliver({
        type: 'report',
        severity: 'info',
        title: `New reply on ${report.trackingId}`,
        body: parsed.data.body.trim().slice(0, 140),
        targetUserId: report.citizenId,
        relatedReportId: report._id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        socketEvent: 'report:message',
      });
    } else {
      emitToDept(report.departmentId, 'report:message', {
        reportId: report._id,
        trackingId: report.trackingId,
        message: msg,
      });
    }
  }

  emitToUser(report.citizenId, 'report:message', !internal ? { reportId: report._id, message: msg } : null);

  return res.status(201).json({ message: msg });
});

// POST /api/reports/:id/rate (citizen 1-5 rating after resolution)
router.post('/:id/rate', authenticate, async (req, res) => {
  const parsed = z
    .object({
      rating: z.number().int().min(1).max(5),
      feedback: z.string().max(500).optional().default(''),
    })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Rating 1–5 is required' });

  const report = await Report.findById(req.params.id);
  if (!report) return res.status(404).json({ error: 'Report not found' });
  if (String(report.citizenId) !== String(req.user._id)) {
    return res.status(403).json({ error: 'Only the reporter can rate this resolution' });
  }
  if (report.status !== 'resolved') {
    return res.status(400).json({ error: 'Only resolved reports can be rated' });
  }

  report.rating = parsed.data.rating;
  report.ratingFeedback = parsed.data.feedback.trim();
  await report.save();
  return res.json({ ok: true, rating: report.rating, ratingFeedback: report.ratingFeedback });
});

// POST /api/reports/:id/reopen (citizen within 7 days of resolution)
router.post('/:id/reopen', authenticate, async (req, res) => {
  const report = await Report.findById(req.params.id);
  if (!report) return res.status(404).json({ error: 'Report not found' });
  if (String(report.citizenId) !== String(req.user._id)) {
    return res.status(403).json({ error: 'Only the reporter can reopen this report' });
  }
  if (report.status !== 'resolved' || !report.resolvedAt) {
    return res.status(400).json({ error: 'Only resolved reports can be reopened' });
  }
  const daysSince = (Date.now() - new Date(report.resolvedAt).getTime()) / (1000 * 60 * 60 * 24);
  if (daysSince > 7) {
    return res.status(400).json({ error: 'Reports can only be reopened within 7 days of resolution.' });
  }

  report.status = 'in_progress';
  report.reopenedCount = (report.reopenedCount || 0) + 1;
  report.history.push({
    status: 'in_progress',
    note: req.body?.reason?.trim() || 'Reopened by citizen',
    changedBy: req.user._id,
    changedByRole: req.user.role,
    changedAt: new Date(),
  });
  await report.save();

  emitToDept(report.departmentId, 'report:reopened', { reportId: report._id, trackingId: report.trackingId });
  return res.json({ ok: true, status: report.status });
});

// POST /api/reports/:id/forward (forward by email with expiring signed media links)
router.post(
  '/:id/forward',
  authenticate,
  requireRoles('super_admin', 'department_officer', 'police_officer', 'vigilance_officer', 'municipal_officer'),
  async (req, res) => {
    const parsed = z
      .object({
        to: z.string().email(),
        note: z.string().max(1000).optional().default(''),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Valid recipient email required' });

    const report = await Report.findById(req.params.id).populate('departmentId', 'name').lean();
    if (!report) return res.status(404).json({ error: 'Report not found' });
    if (!canUserAccessReport(req.user, report)) {
      return res.status(403).json({ error: 'Not authorized to forward this report' });
    }

    const links = (report.media || []).map((m) => buildSignedMediaUrl(m, env.publicBaseUrl)).filter(Boolean);
    const text = [
      `Forwarded CityEase Report: ${report.trackingId}`,
      `Type: ${report.type} / ${report.category}`,
      `Status: ${report.status}`,
      `Title: ${report.title}`,
      `Description: ${report.description}`,
      `Location: ${report.address || ''} (${report.location.coordinates[1]}, ${report.location.coordinates[0]})`,
      report.anonymous ? 'Reporter: Anonymous Citizen (protected)' : '',
      parsed.data.note ? `\nOfficer Note: ${parsed.data.note}` : '',
      links.length ? `\nSecure Expiring Media Links (valid 1 hour):\n${links.join('\n')}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const result = await sendEmail({
      to: parsed.data.to,
      subject: `[CityEase] Forwarded Report ${report.trackingId}: ${report.title}`,
      text,
    });

    await logAudit({
      req,
      action: 'report.forwarded',
      resourceType: 'report',
      resourceId: report._id,
      details: { trackingId: report.trackingId, to: parsed.data.to },
    });

    return res.json({ ok: true, delivery: result });
  }
);

export default router;
