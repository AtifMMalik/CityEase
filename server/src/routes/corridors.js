import express from 'express';
import * as turf from '@turf/turf';
import { z } from 'zod';
import { Corridor, User } from '../models/index.js';
import { authenticate, requireRoles, logAudit } from '../middleware/auth.js';
import { getRouteAlternatives } from '../adapters/routing.js';
import { processCorridorLocationPing } from '../services/corridorService.js';
import { emitToCorridor, emitToRoles, emitPublic } from '../sockets/index.js';
import { dispatchWebhook } from '../services/webhookService.js';

const router = express.Router();
const activeSimulations = new Map(); // corridorId -> interval handle

// POST /api/corridors/routes (get route alternatives from routing adapter)
router.post(
  '/routes',
  authenticate,
  requireRoles('super_admin', 'dispatcher', 'ambulance_driver'),
  async (req, res) => {
    const schema = z.object({
      origin: z.object({ lat: z.number(), lng: z.number() }),
      destination: z.object({ lat: z.number(), lng: z.number() }),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Valid origin and destination required' });

    const routes = await getRouteAlternatives(
      [parsed.data.origin.lng, parsed.data.origin.lat],
      [parsed.data.destination.lng, parsed.data.destination.lat]
    );
    return res.json({ routes });
  }
);

// GET /api/corridors
router.get('/', authenticate, async (req, res) => {
  const filter = {};
  if (req.user.role === 'ambulance_driver') {
    filter.driverId = req.user._id;
  } else if (req.user.role === 'citizen') {
    // Citizens see only active corridor summaries (no private driver details)
    filter.status = { $in: ['active', 'signal_lost'] };
  }

  const corridors = await Corridor.find(filter)
    .sort({ createdAt: -1 })
    .limit(50)
    .populate('driverId', 'name phone role')
    .lean();

  const sanitized = corridors.map((c) => ({
    ...c,
    alertedCount: (c.alertedUserIds || []).length,
    driver: c.driverId && typeof c.driverId === 'object' ? { _id: c.driverId._id, name: c.driverId.name } : null,
    isSimulating: activeSimulations.has(String(c._id)),
  }));

  return res.json({ corridors: sanitized });
});

// GET /api/corridors/drivers (list available ambulance drivers)
router.get(
  '/drivers',
  authenticate,
  requireRoles('super_admin', 'dispatcher'),
  async (_req, res) => {
    const drivers = await User.find({ role: 'ambulance_driver', active: true })
      .select('_id name phone email isOnDuty')
      .lean();
    return res.json({ drivers });
  }
);

// GET /api/corridors/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const c = await Corridor.findById(req.params.id).populate('driverId', 'name phone').lean();
    if (!c) return res.status(404).json({ error: 'Corridor not found' });
    return res.json({
      corridor: {
        ...c,
        alertedCount: (c.alertedUserIds || []).length,
        isSimulating: activeSimulations.has(String(c._id)),
      },
    });
  } catch {
    return res.status(404).json({ error: 'Corridor not found' });
  }
});

// POST /api/corridors (create corridor)
router.post(
  '/',
  authenticate,
  requireRoles('super_admin', 'dispatcher'),
  async (req, res) => {
    const schema = z.object({
      name: z.string().min(2).max(120),
      origin: z.object({ label: z.string().optional(), lat: z.number(), lng: z.number() }),
      destination: z.object({ label: z.string().optional(), lat: z.number(), lng: z.number() }),
      route: z
        .object({
          type: z.literal('LineString'),
          coordinates: z.array(z.array(z.number()).length(2)).min(2),
        })
        .optional(),
      distanceMeters: z.number().optional(),
      estimatedDurationSeconds: z.number().optional(),
      driverId: z.string().optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid corridor payload', details: parsed.error.flatten() });
    }

    const d = parsed.data;
    let route = d.route;
    let distanceMeters = d.distanceMeters || 0;
    let estimatedDurationSeconds = d.estimatedDurationSeconds || 0;

    if (!route) {
      const alts = await getRouteAlternatives([d.origin.lng, d.origin.lat], [d.destination.lng, d.destination.lat]);
      route = alts[0].geometry;
      distanceMeters = alts[0].distanceMeters;
      estimatedDurationSeconds = alts[0].durationSeconds;
    }

    const corridor = await Corridor.create({
      name: d.name.trim(),
      origin: {
        label: d.origin.label || 'Origin Hospital',
        location: { type: 'Point', coordinates: [d.origin.lng, d.origin.lat] },
      },
      destination: {
        label: d.destination.label || 'Destination Hospital',
        location: { type: 'Point', coordinates: [d.destination.lng, d.destination.lat] },
      },
      route,
      distanceMeters,
      estimatedDurationSeconds,
      driverId: d.driverId || null,
      dispatcherId: req.user._id,
      departmentId: req.user.departmentId || null,
      status: 'scheduled',
      currentLocation: { type: 'Point', coordinates: [d.origin.lng, d.origin.lat] },
    });

    await logAudit({
      req,
      action: 'corridor.created',
      resourceType: 'corridor',
      resourceId: corridor._id,
      details: { name: corridor.name },
    });

    return res.status(201).json({ corridor });
  }
);

// PATCH /api/corridors/:id (start / end / assign driver)
router.patch(
  '/:id',
  authenticate,
  requireRoles('super_admin', 'dispatcher', 'ambulance_driver'),
  async (req, res) => {
    const corridor = await Corridor.findById(req.params.id);
    if (!corridor) return res.status(404).json({ error: 'Corridor not found' });

    if (req.user.role === 'ambulance_driver' && String(corridor.driverId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Not assigned to this corridor' });
    }

    const { status, driverId } = req.body || {};
    if (driverId !== undefined && ['super_admin', 'dispatcher'].includes(req.user.role)) {
      corridor.driverId = driverId || null;
    }

    if (status === 'active') {
      corridor.status = 'active';
      corridor.startedAt = corridor.startedAt || new Date();
      corridor.lastPingAt = new Date();
      if (corridor.driverId) {
        await User.updateOne({ _id: corridor.driverId }, { $set: { isOnDuty: true } });
      }
      dispatchWebhook(corridor.departmentId, 'corridor.started', {
        corridorId: corridor._id,
        name: corridor.name,
        startedAt: corridor.startedAt,
      }).catch(() => {});
    } else if (status === 'ended') {
      stopSimulation(String(corridor._id));
      corridor.status = 'ended';
      corridor.endedAt = new Date();
      if (corridor.driverId) {
        await User.updateOne({ _id: corridor.driverId }, { $set: { isOnDuty: false } });
      }
      dispatchWebhook(corridor.departmentId, 'corridor.ended', {
        corridorId: corridor._id,
        name: corridor.name,
        endedAt: corridor.endedAt,
        alertedCount: corridor.alertedUserIds.length,
      }).catch(() => {});
    }

    await corridor.save();
    emitToCorridor(corridor._id, 'corridor:updated', {
      corridorId: String(corridor._id),
      status: corridor.status,
      alertedCount: corridor.alertedUserIds.length,
    });
    emitToRoles(['super_admin', 'dispatcher'], 'corridor:updated', {
      corridorId: String(corridor._id),
      status: corridor.status,
      alertedCount: corridor.alertedUserIds.length,
    });
    emitPublic('corridor:status', { corridorId: String(corridor._id), status: corridor.status });

    return res.json({
      corridor: { ...corridor.toObject(), alertedCount: corridor.alertedUserIds.length },
    });
  }
);

// POST /api/corridors/:id/location (driver pings GPS every 10 s)
router.post(
  '/:id/location',
  authenticate,
  requireRoles('super_admin', 'dispatcher', 'ambulance_driver'),
  async (req, res) => {
    const schema = z.object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      speed: z.number().min(0).max(80).optional().default(11.1), // m/s (~40 km/h)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Valid lat/lng/speed required' });

    const corridor = await Corridor.findById(req.params.id).lean();
    if (!corridor) return res.status(404).json({ error: 'Corridor not found' });
    if (req.user.role === 'ambulance_driver' && String(corridor.driverId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Not assigned to this corridor' });
    }

    const result = await processCorridorLocationPing(req.params.id, parsed.data);
    return res.json({
      ok: true,
      status: result.corridor.status,
      lookAheadMeters: result.corridor.lookAheadMeters,
      alertZone: result.corridor.alertZone,
      alertedCount: result.corridor.alertedUserIds.length,
      newlyAlerted: result.newlyAlerted,
      autoEnded: result.autoEnded,
    });
  }
);

function stopSimulation(corridorId) {
  const timer = activeSimulations.get(corridorId);
  if (timer) {
    clearInterval(timer);
    activeSimulations.delete(corridorId);
  }
}

// DELETE /api/corridors/:id (remove corridor route & stop any running simulation)
router.delete(
  '/:id',
  authenticate,
  requireRoles('super_admin', 'dispatcher'),
  async (req, res) => {
    const corridor = await Corridor.findById(req.params.id);
    if (!corridor) return res.status(404).json({ error: 'Corridor not found' });

    const corridorId = String(corridor._id);
    stopSimulation(corridorId);

    if (corridor.driverId) {
      await User.updateOne({ _id: corridor.driverId }, { $set: { isOnDuty: false } }).catch(() => {});
    }
    await Corridor.deleteOne({ _id: corridor._id });

    await logAudit({
      req,
      action: 'corridor.deleted',
      resourceType: 'corridor',
      resourceId: corridorId,
      details: { name: corridor.name },
    });

    emitToRoles(['super_admin', 'dispatcher'], 'corridor:deleted', { corridorId });
    emitPublic('corridor:deleted', { corridorId });

    return res.json({ ok: true, deletedId: corridorId });
  }
);

// POST /api/corridors/:id/simulate (dashboard button to drive ambulance along route past simulated users)
router.post(
  '/:id/simulate',
  authenticate,
  requireRoles('super_admin', 'dispatcher'),
  async (req, res) => {
    const corridor = await Corridor.findById(req.params.id);
    if (!corridor) return res.status(404).json({ error: 'Corridor not found' });

    const corridorId = String(corridor._id);
    stopSimulation(corridorId);

    // Reset corridor & refresh simulated users' timestamps so demo always works cleanly
    corridor.status = 'active';
    corridor.startedAt = new Date();
    corridor.endedAt = null;
    corridor.alertedUserIds = [];
    corridor.lastPingAt = new Date();
    corridor.currentLocation = { type: 'Point', coordinates: corridor.route.coordinates[0] };
    await corridor.save();

    await User.updateMany(
      { isSimulated: true },
      { $set: { lastLocationAt: new Date() } }
    );

    const line = turf.lineString(corridor.route.coordinates);
    const totalKm = turf.length(line, { units: 'kilometers' });
    const stepKm = 0.22; // ~220 m per tick
    let cursorKm = 0;

    // Immediately fire first tick
    const startPt = turf.along(line, 0, { units: 'kilometers' }).geometry.coordinates;
    await processCorridorLocationPing(corridorId, {
      lng: startPt[0],
      lat: startPt[1],
      speed: 12.5, // 45 km/h
    });

    const interval = setInterval(async () => {
      try {
        cursorKm += stepKm;
        if (cursorKm >= totalKm) {
          const endPt = corridor.route.coordinates[corridor.route.coordinates.length - 1];
          await processCorridorLocationPing(corridorId, { lng: endPt[0], lat: endPt[1], speed: 8 });
          stopSimulation(corridorId);
          return;
        }
        // Keep simulated citizen GPS fresh during demo run
        await User.updateMany({ isSimulated: true }, { $set: { lastLocationAt: new Date() } });
        const pt = turf.along(line, cursorKm, { units: 'kilometers' }).geometry.coordinates;
        const result = await processCorridorLocationPing(corridorId, {
          lng: pt[0],
          lat: pt[1],
          speed: 12.5,
        });
        if (result.autoEnded) {
          stopSimulation(corridorId);
        }
      } catch (err) {
        console.error('[SIMULATOR] tick error:', err.message);
        stopSimulation(corridorId);
      }
    }, 1800);

    activeSimulations.set(corridorId, interval);

    return res.json({
      ok: true,
      message: 'Simulation started. Ambulance is moving along the corridor every 1.8 s.',
    });
  }
);

export default router;
