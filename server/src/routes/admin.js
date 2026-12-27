import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Report, Department, User, ApiKey, Webhook, AuditLog, Alert, Corridor } from '../models/index.js';
import { authenticate, requireRoles, logAudit } from '../middleware/auth.js';
import { buildReportAccessFilter } from '../services/reportService.js';
import { buildHexHeatmap } from '../services/hexHeatmapService.js';
import { generatePriorityRecommendations } from '../services/aiPriorityService.js';
import { generateApiKey } from '../utils/crypto.js';
import { fetchCurrentWeather } from '../adapters/weather.js';
import { OFFICIAL_ROLES, ROLES } from '../models/index.js';

const router = express.Router();

// All admin routes require an official role
router.use(authenticate, requireRoles(...OFFICIAL_ROLES));

// GET /api/admin/overview
router.get('/overview', async (req, res) => {
  const scopeFilter = buildReportAccessFilter(req.user);
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    openCount,
    resolvedCount,
    rejectedCount,
    overdueCount,
    recentReports,
    resolvedSamples,
    trendAgg,
    categoryAgg,
    activeCorridors,
    activeAlerts,
  ] = await Promise.all([
    Report.countDocuments({ ...scopeFilter, status: { $in: ['submitted', 'acknowledged', 'in_progress'] } }),
    Report.countDocuments({ ...scopeFilter, status: 'resolved' }),
    Report.countDocuments({ ...scopeFilter, status: 'rejected' }),
    Report.countDocuments({ ...scopeFilter, status: 'submitted', escalatedAt: { $ne: null } }),
    Report.find(scopeFilter)
      .sort({ createdAt: -1 })
      .limit(8)
      .select('trackingId type category title status createdAt departmentId')
      .populate('departmentId', 'name code')
      .lean(),
    Report.find({ ...scopeFilter, status: 'resolved', resolvedAt: { $ne: null } })
      .select('createdAt resolvedAt')
      .limit(200)
      .lean(),
    Report.aggregate([
      { $match: { ...scopeFilter, createdAt: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
          resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Report.aggregate([
      { $match: scopeFilter },
      { $group: { _id: '$type', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Corridor.countDocuments({ status: { $in: ['active', 'signal_lost'] } }),
    Alert.countDocuments({ active: true, targetUserId: null, expiresAt: { $gte: now } }),
  ]);

  let avgResolutionHours = 0;
  if (resolvedSamples.length > 0) {
    const totalHours = resolvedSamples.reduce(
      (acc, r) => acc + Math.max(0.2, (new Date(r.resolvedAt) - new Date(r.createdAt)) / 3600000),
      0
    );
    avgResolutionHours = Number((totalHours / resolvedSamples.length).toFixed(1));
  }

  return res.json({
    kpis: {
      open: openCount,
      resolved: resolvedCount,
      rejected: rejectedCount,
      overdue: overdueCount,
      avgResolutionHours,
      activeCorridors,
      activeAlerts,
    },
    trend: trendAgg.map((t) => ({ date: t._id.slice(5), fullDate: t._id, total: t.count, resolved: t.resolved })),
    byType: categoryAgg.map((c) => ({ type: c._id, count: c.count })),
    recentActivity: recentReports,
  });
});

// GET /api/admin/heatmaps (50m hexagon grid strictly inside Jammu City)
// Crime layer restricted to police_officer & super_admin ONLY
router.get('/heatmaps', async (req, res) => {
  const { layer = 'garbage', from, to, category, hexSize = 50 } = req.query;

  if (layer === 'crime' && !['police_officer', 'super_admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Crime heatmap layer is restricted to Police and Super Admin.' });
  }
  if (layer === 'bribery' && !['vigilance_officer', 'super_admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Bribery layer is restricted to Vigilance and Super Admin.' });
  }

  const filter = { ...buildReportAccessFilter(req.user) };
  if (['garbage', 'crime', 'grievance', 'bribery'].includes(layer)) {
    filter.type = layer;
  }
  if (category) filter.category = category;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
  }

  const docs = await Report.find(filter)
    .select('location type category status address createdAt')
    .limit(5000)
    .lean();

  const radiusM = Math.max(25, Math.min(200, Number(hexSize) || 50));
  const hexData = buildHexHeatmap(docs, radiusM);

  const departments = await Department.find({ active: true })
    .select('name code type wardLabel jurisdiction')
    .lean();

  return res.json({
    layer,
    count: hexData.totalComplaints,
    hexCount: hexData.hexagons.length,
    ...hexData,
    departments,
  });
});

// GET /api/admin/ai-priorities (compiled AI recommendations scoped to user role)
router.get('/ai-priorities', async (req, res) => {
  try {
    const result = await generatePriorityRecommendations(req.user);
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not compile priority recommendations' });
  }
});

// GET /api/admin/weather
router.get('/weather', async (_req, res) => {
  const weather = await fetchCurrentWeather();
  return res.json({ weather });
});

// GET /api/admin/simulated-users (for corridor live map visualization)
router.get('/simulated-users', requireRoles('super_admin', 'dispatcher'), async (_req, res) => {
  const users = await User.find({ isSimulated: true })
    .select('_id name ward lastLocation lastLocationAt')
    .lean();
  return res.json({ users });
});

// ---------------- Departments ----------------
router.get('/departments', async (_req, res) => {
  const departments = await Department.find({}).sort({ type: 1, name: 1 }).lean();
  return res.json({ departments });
});

router.post('/departments', requireRoles('super_admin'), async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(120),
    code: z.string().min(2).max(24),
    type: z.enum(['police', 'vigilance', 'municipal', 'general', 'health']),
    emails: z.array(z.string().email()).optional().default([]),
    contacts: z.array(z.string()).optional().default([]),
    categories: z.array(z.string()).optional().default([]),
    wardLabel: z.string().optional().default(''),
    escalationMinutes: z.number().int().min(5).max(10080).optional().default(1440),
    jurisdiction: z.object({
      type: z.literal('Polygon'),
      coordinates: z.array(z.array(z.array(z.number()))),
    }),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid department payload', details: parsed.error.flatten() });

  const dept = await Department.create(parsed.data);
  await logAudit({ req, action: 'department.created', resourceType: 'department', resourceId: dept._id, details: { code: dept.code } });
  return res.status(201).json({ department: dept });
});

router.patch('/departments/:id', requireRoles('super_admin'), async (req, res) => {
  const allowed = ['name', 'emails', 'contacts', 'categories', 'wardLabel', 'escalationMinutes', 'jurisdiction', 'active'];
  const update = {};
  for (const key of allowed) {
    if (req.body?.[key] !== undefined) update[key] = req.body[key];
  }
  const dept = await Department.findByIdAndUpdate(req.params.id, { $set: update }, { new: true });
  if (!dept) return res.status(404).json({ error: 'Department not found' });
  await logAudit({ req, action: 'department.updated', resourceType: 'department', resourceId: dept._id, details: { code: dept.code } });
  return res.json({ department: dept });
});

// ---------------- Users ----------------
router.get('/users', async (req, res) => {
  const { role, departmentId } = req.query;
  const filter = {};
  if (req.user.role !== 'super_admin') {
    // Officers can only list officers in their own department (for report assignment)
    filter.departmentId = req.user.departmentId;
    filter.role = { $ne: 'citizen' };
  } else {
    if (role && ROLES.includes(role)) filter.role = role;
    if (departmentId) filter.departmentId = departmentId;
  }

  const users = await User.find(filter)
    .select('-passwordHash -pushSubscriptions')
    .populate('departmentId', 'name code type')
    .sort({ role: 1, name: 1 })
    .limit(200)
    .lean();
  return res.json({ users });
});

router.post('/users', requireRoles('super_admin'), async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(100),
    email: z.string().email(),
    phone: z.string().optional(),
    password: z.string().min(6).max(100),
    role: z.enum(ROLES),
    departmentId: z.string().optional().nullable(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid user data' });

  const exists = await User.findOne({ email: parsed.data.email.toLowerCase() });
  if (exists) return res.status(409).json({ error: 'Email already registered' });

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const user = await User.create({
    name: parsed.data.name,
    email: parsed.data.email.toLowerCase(),
    phone: parsed.data.phone || undefined,
    passwordHash,
    role: parsed.data.role,
    departmentId: parsed.data.departmentId || null,
  });
  await logAudit({ req, action: 'user.created', resourceType: 'user', resourceId: user._id, details: { role: user.role, email: user.email } });
  return res.status(201).json({ user: { _id: user._id, name: user.name, email: user.email, role: user.role, departmentId: user.departmentId } });
});

router.patch('/users/:id', requireRoles('super_admin'), async (req, res) => {
  const allowed = ['name', 'role', 'departmentId', 'active'];
  const update = {};
  for (const k of allowed) {
    if (req.body?.[k] !== undefined) update[k] = req.body[k];
  }
  const user = await User.findByIdAndUpdate(req.params.id, { $set: update }, { new: true })
    .select('-passwordHash -pushSubscriptions')
    .populate('departmentId', 'name code');
  if (!user) return res.status(404).json({ error: 'User not found' });
  await logAudit({ req, action: 'user.updated', resourceType: 'user', resourceId: user._id, details: update });
  return res.json({ user });
});

// ---------------- API Keys ----------------
router.get('/api-keys', requireRoles('super_admin'), async (_req, res) => {
  const keys = await ApiKey.find({})
    .select('-hash')
    .populate('departmentId', 'name code type')
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ apiKeys: keys });
});

router.post('/api-keys', requireRoles('super_admin'), async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(100),
    departmentId: z.string().min(10),
    scopes: z.array(z.string()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Name and departmentId required' });

  const { rawKey, prefix, hash } = generateApiKey();
  const keyDoc = await ApiKey.create({
    name: parsed.data.name,
    departmentId: parsed.data.departmentId,
    hash,
    prefix,
    scopes: parsed.data.scopes?.length
      ? parsed.data.scopes
      : ['reports:read', 'reports:write', 'alerts:write', 'corridors:write', 'webhooks:write'],
    createdBy: req.user._id,
  });

  await logAudit({
    req,
    action: 'apikey.created',
    resourceType: 'apikey',
    resourceId: keyDoc._id,
    details: { prefix, departmentId: parsed.data.departmentId },
  });

  return res.status(201).json({
    apiKey: {
      _id: keyDoc._id,
      name: keyDoc.name,
      prefix: keyDoc.prefix,
      scopes: keyDoc.scopes,
      departmentId: keyDoc.departmentId,
      revoked: keyDoc.revoked,
      createdAt: keyDoc.createdAt,
    },
    secret: rawKey, // shown ONLY once on creation
  });
});

router.patch('/api-keys/:id/revoke', requireRoles('super_admin'), async (req, res) => {
  const keyDoc = await ApiKey.findByIdAndUpdate(req.params.id, { $set: { revoked: true } }, { new: true }).select('-hash');
  if (!keyDoc) return res.status(404).json({ error: 'API key not found' });
  await logAudit({ req, action: 'apikey.revoked', resourceType: 'apikey', resourceId: keyDoc._id, details: { prefix: keyDoc.prefix } });
  return res.json({ apiKey: keyDoc });
});

// ---------------- Webhooks ----------------
router.get('/webhooks', requireRoles('super_admin'), async (_req, res) => {
  const webhooks = await Webhook.find({})
    .select('-secret')
    .populate('departmentId', 'name code')
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ webhooks });
});

router.post('/webhooks', requireRoles('super_admin'), async (req, res) => {
  const schema = z.object({
    departmentId: z.string().min(10),
    url: z.string().url(),
    secret: z.string().min(8).max(120).optional(),
    events: z.array(z.string()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid departmentId and URL required' });

  const hook = await Webhook.create({
    departmentId: parsed.data.departmentId,
    url: parsed.data.url,
    secret: parsed.data.secret || `whsec_${Date.now()}`,
    events: parsed.data.events?.length
      ? parsed.data.events
      : ['report.created', 'report.updated', 'corridor.started', 'corridor.ended'],
    createdBy: req.user._id,
  });
  return res.status(201).json({ webhook: { ...hook.toObject(), secret: undefined } });
});

// ---------------- Audit Log ----------------
router.get('/audit-logs', requireRoles('super_admin'), async (req, res) => {
  const { action, limit = 100 } = req.query;
  const filter = {};
  if (action) filter.action = new RegExp(String(action).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const logs = await AuditLog.find(filter)
    .sort({ createdAt: -1 })
    .limit(Math.min(300, Number(limit) || 100))
    .lean();
  return res.json({ logs });
});

export default router;
