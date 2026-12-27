import express from 'express';
import { z } from 'zod';
import { Alert } from '../models/index.js';
import { authenticate, optionalAuth, requireRoles, logAudit } from '../middleware/auth.js';
import { createAlertAndDeliver } from '../services/notificationService.js';

const router = express.Router();

// GET /api/alerts (citizen inbox: public active alerts + personal targeted alerts)
router.get('/', optionalAuth, async (req, res) => {
  const { type, includeExpired } = req.query;
  const now = new Date();
  const filter = { active: true };

  if (includeExpired !== 'true') {
    filter.expiresAt = { $gte: now };
  }
  if (type && ['power', 'weather', 'corridor', 'report', 'civic'].includes(type)) {
    filter.type = type;
  }

  // Scope targeted alerts strictly to logged-in user (admins see broadcast alerts + own)
  if (req.user) {
    if (req.query.scope === 'all' && ['super_admin', 'dispatcher', 'department_officer', 'municipal_officer', 'police_officer'].includes(req.user.role)) {
      // dashboard list of broadcast alerts
      filter.targetUserId = null;
    } else {
      filter.$or = [{ targetUserId: null }, { targetUserId: req.user._id }];
    }
  } else {
    filter.targetUserId = null;
  }

  const alerts = await Alert.find(filter)
    .sort({ severity: -1, createdAt: -1 })
    .limit(100)
    .lean();

  // Sort emergency first, then warning, then info
  const rank = { emergency: 0, warning: 1, info: 2 };
  alerts.sort((a, b) => (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3) || new Date(b.createdAt) - new Date(a.createdAt));

  return res.json({ alerts });
});

// POST /api/alerts (officials compose alert with optional drawn polygon area)
router.post(
  '/',
  authenticate,
  requireRoles('super_admin', 'department_officer', 'municipal_officer', 'police_officer', 'dispatcher'),
  async (req, res) => {
    const schema = z.object({
      type: z.enum(['power', 'weather', 'corridor', 'civic']),
      severity: z.enum(['info', 'warning', 'emergency']).default('info'),
      title: z.string().min(3).max(180),
      body: z.string().min(3).max(2000),
      area: z
        .object({
          type: z.literal('Polygon'),
          coordinates: z.array(z.array(z.array(z.number()))),
        })
        .optional()
        .nullable(),
      startsAt: z.string().datetime().optional(),
      expiresAt: z.string().datetime().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid alert data', details: parsed.error.flatten() });
    }

    const d = parsed.data;
    const alert = await createAlertAndDeliver({
      type: d.type,
      severity: d.severity,
      title: d.title.trim(),
      body: d.body.trim(),
      area: d.area || undefined,
      departmentId: req.user.departmentId || null,
      startsAt: d.startsAt ? new Date(d.startsAt) : new Date(),
      expiresAt: d.expiresAt ? new Date(d.expiresAt) : new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdBy: req.user._id,
    });

    await logAudit({
      req,
      action: 'alert.published',
      resourceType: 'alert',
      resourceId: alert._id,
      details: { type: alert.type, severity: alert.severity, title: alert.title },
    });

    return res.status(201).json({ alert });
  }
);

// PATCH /api/alerts/:id/deactivate
router.patch(
  '/:id/deactivate',
  authenticate,
  requireRoles('super_admin', 'department_officer', 'municipal_officer', 'dispatcher'),
  async (req, res) => {
    const alert = await Alert.findByIdAndUpdate(req.params.id, { $set: { active: false } }, { new: true });
    if (!alert) return res.status(404).json({ error: 'Alert not found' });
    return res.json({ alert });
  }
);

export default router;
