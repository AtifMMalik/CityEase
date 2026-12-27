import * as turf from '@turf/turf';
import { Corridor, User } from '../models/index.js';
import { getRouteAlternatives } from '../adapters/routing.js';
import { emitToCorridor, emitPublic, emitToRoles } from '../sockets/index.js';
import { createAlertAndDeliver } from './notificationService.js';
import { dispatchWebhook } from './webhookService.js';

/**
 * Pure geometry helper (also directly unit-tested!).
 * Given a route LineString, ambulance position [lng, lat], and speed in m/s:
 * 1. Snaps point to the route.
 * 2. Computes lookAheadMeters = max(500, speed * 120).
 * 3. Builds alertZone polygon = route slice from snapped point ahead to lookAheadMeters,
 *    buffered by 100 m on each side.
 * 4. Also calculates distance from route and distance to destination.
 */
export function computeCorridorGeometry(routeGeoJson, lng, lat, speedMps = 11.1) {
  const line = turf.lineString(routeGeoJson.coordinates);
  const totalKm = turf.length(line, { units: 'kilometers' });
  const totalMeters = totalKm * 1000;
  const pt = turf.point([lng, lat]);

  const snapped = turf.nearestPointOnLine(line, pt, { units: 'kilometers' });
  const distanceFromRouteMeters = (snapped.properties.dist || 0) * 1000;
  const snappedLocationKm = snapped.properties.location || 0;

  const safeSpeed = Math.max(0, Number(speedMps) || 0);
  const lookAheadMeters = Math.max(500, Math.round(safeSpeed * 120));
  const lookAheadKm = lookAheadMeters / 1000;

  const startKm = Math.min(snappedLocationKm, Math.max(0, totalKm - 0.01));
  const stopKm = Math.min(totalKm, startKm + lookAheadKm);

  const destCoords = routeGeoJson.coordinates[routeGeoJson.coordinates.length - 1];
  const distanceToDestinationMeters = Math.round(
    turf.distance(pt, turf.point(destCoords), { units: 'kilometers' }) * 1000
  );

  // Build ahead route segment
  let aheadSegment;
  if (stopKm - startKm >= 0.01) {
    aheadSegment = turf.lineSliceAlong(line, startKm, stopKm, { units: 'kilometers' });
  } else {
    aheadSegment = turf.lineString([snapped.geometry.coordinates, destCoords]);
  }

  // Buffer 100 m on each side
  const routeCorridorBuffer = turf.buffer(aheadSegment, 0.1, { units: 'kilometers' });

  // Also include anyone within 500 m ahead along the route heading (forward semicircle)
  // Using bearing from snapped point to next point along ahead segment
  const segCoords = aheadSegment.geometry.coordinates;
  const heading =
    segCoords.length >= 2
      ? turf.bearing(turf.point(segCoords[0]), turf.point(segCoords[segCoords.length > 2 ? 1 : segCoords.length - 1]))
      : 0;

  // Ensure valid GeoJSON Polygon
  const alertZone = routeCorridorBuffer?.geometry || null;

  return {
    snappedPoint: snapped.geometry,
    snappedLocationKm,
    distanceFromRouteMeters: Math.round(distanceFromRouteMeters),
    distanceToDestinationMeters,
    lookAheadMeters,
    heading: Math.round(heading),
    aheadSegment: aheadSegment.geometry,
    alertZone,
    totalMeters: Math.round(totalMeters),
  };
}

/**
 * Checks whether a candidate user [lng, lat] is strictly ahead of the ambulance
 * within the corridor alert zone (or within 500 m near the route ahead).
 */
export function isUserInAlertZone(userLng, userLat, geom) {
  if (!geom?.alertZone) return false;
  const userPt = turf.point([userLng, userLat]);
  const zonePoly = { type: 'Feature', properties: {}, geometry: geom.alertZone };
  if (turf.booleanPointInPolygon(userPt, zonePoly)) {
    return true;
  }

  // Secondary check: within 500 m of ambulance AND near forward route direction (<= 75 deg off heading)
  const ambPt = turf.point(geom.snappedPoint.coordinates);
  const distToAmbMeters = turf.distance(ambPt, userPt, { units: 'kilometers' }) * 1000;
  if (distToAmbMeters <= 500 && distToAmbMeters > 0) {
    const bearingToUser = turf.bearing(ambPt, userPt);
    const diff = Math.abs((((bearingToUser - geom.heading) % 360) + 540) % 360 - 180);
    if (diff <= 65) {
      const distToAheadLine =
        turf.pointToLineDistance(userPt, turf.lineString(geom.aheadSegment.coordinates), {
          units: 'kilometers',
        }) * 1000;
      return distToAheadLine <= 220;
    }
  }
  return false;
}

/**
 * Process an ambulance GPS ping for an active corridor.
 */
export async function processCorridorLocationPing(corridorId, { lat, lng, speed = 11.1 }) {
  const corridor = await Corridor.findById(corridorId);
  if (!corridor) throw new Error('Corridor not found');
  if (corridor.status === 'ended') return { corridor, newlyAlerted: [], autoEnded: true };

  // Start corridor automatically if first ping arrives on scheduled
  if (corridor.status === 'scheduled' || corridor.status === 'signal_lost') {
    const wasScheduled = corridor.status === 'scheduled';
    corridor.status = 'active';
    if (!corridor.startedAt) corridor.startedAt = new Date();
    if (wasScheduled) {
      dispatchWebhook(corridor.departmentId, 'corridor.started', {
        corridorId: corridor._id,
        name: corridor.name,
        startedAt: corridor.startedAt,
      }).catch(() => {});
    }
  }

  let geom = computeCorridorGeometry(corridor.route, lng, lat, speed);

  // Off-route > 100 m: recalculate route via routing adapter
  if (geom.distanceFromRouteMeters > 100) {
    try {
      const routes = await getRouteAlternatives([lng, lat], corridor.destination.location.coordinates);
      if (routes.length > 0) {
        corridor.route = routes[0].geometry;
        corridor.distanceMeters = routes[0].distanceMeters;
        corridor.estimatedDurationSeconds = routes[0].durationSeconds;
        corridor.recalculationCount = (corridor.recalculationCount || 0) + 1;
        geom = computeCorridorGeometry(corridor.route, lng, lat, speed);
      }
    } catch (err) {
      console.warn('[CORRIDOR] Off-route recalculation failed:', err.message);
    }
  }

  corridor.currentLocation = { type: 'Point', coordinates: [lng, lat] };
  corridor.speed = Math.max(0, Number(speed) || 0);
  corridor.heading = geom.heading;
  corridor.lookAheadMeters = geom.lookAheadMeters;
  corridor.alertZone = geom.alertZone;
  corridor.lastPingAt = new Date();

  // Auto-end within 100 m of destination
  let autoEnded = false;
  if (geom.distanceToDestinationMeters <= 100) {
    corridor.status = 'ended';
    corridor.endedAt = new Date();
    autoEnded = true;
    await corridor.save();

    emitToCorridor(corridor._id, 'corridor:updated', {
      corridorId: corridor._id,
      status: 'ended',
      currentLocation: corridor.currentLocation,
      alertedCount: corridor.alertedUserIds.length,
    });
    emitToRoles(['super_admin', 'dispatcher'], 'corridor:updated', {
      corridorId: corridor._id,
      status: 'ended',
      alertedCount: corridor.alertedUserIds.length,
    });
    dispatchWebhook(corridor.departmentId, 'corridor.ended', {
      corridorId: corridor._id,
      name: corridor.name,
      endedAt: corridor.endedAt,
      alertedCount: corridor.alertedUserIds.length,
    }).catch(() => {});

    return { corridor, geometry: geom, newlyAlerted: [], autoEnded: true };
  }

  // Query fresh users (location < 60 s old) inside alert zone using $geoWithin
  const sixtySecondsAgo = new Date(Date.now() - 60 * 1000);
  const excludeIds = [...corridor.alertedUserIds];
  if (corridor.driverId) excludeIds.push(corridor.driverId);

  let candidates = [];
  if (geom.alertZone) {
    candidates = await User.find({
      _id: { $nin: excludeIds },
      lastLocationAt: { $gte: sixtySecondsAgo },
      lastLocation: {
        $geoWithin: {
          $geometry: geom.alertZone,
        },
      },
    })
      .select('_id name lastLocation')
      .lean();
  }

  // Double-check exact forward corridor geometry in memory for safety
  const matched = candidates.filter((u) => {
    const coords = u.lastLocation?.coordinates;
    if (!coords) return false;
    return isUserInAlertZone(coords[0], coords[1], geom);
  });

  const newlyAlerted = [];
  const effectiveSpeed = Math.max(corridor.speed, 8); // avoid div/0 in ETA

  for (const user of matched) {
    const coords = user.lastLocation.coordinates;
    const distMeters =
      turf.distance(turf.point([lng, lat]), turf.point(coords), { units: 'kilometers' }) * 1000;
    const etaSeconds = Math.max(10, Math.round(distMeters / effectiveSpeed));

    corridor.alertedUserIds.push(user._id);
    newlyAlerted.push({ userId: String(user._id), name: user.name, etaSeconds, distMeters: Math.round(distMeters) });

    await createAlertAndDeliver({
      type: 'corridor',
      severity: 'emergency',
      title: 'Ambulance Approaching — Give Way',
      body: `Ambulance approaching, about ${etaSeconds} s. Give way and clear the lane.`,
      targetUserId: user._id,
      relatedCorridorId: corridor._id,
      etaSeconds,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      pushPayload: {
        title: 'GREEN CORRIDOR: Give Way',
        body: `Ambulance approaching, about ${etaSeconds} s. Please clear the road.`,
        corridorId: String(corridor._id),
        etaSeconds,
      },
      socketEvent: 'corridor:alert',
    });
  }

  await corridor.save();

  const snapshot = {
    corridorId: String(corridor._id),
    name: corridor.name,
    status: corridor.status,
    currentLocation: corridor.currentLocation,
    speed: corridor.speed,
    heading: corridor.heading,
    lookAheadMeters: corridor.lookAheadMeters,
    distanceToDestinationMeters: geom.distanceToDestinationMeters,
    distanceFromRouteMeters: geom.distanceFromRouteMeters,
    alertZone: corridor.alertZone,
    lastPingAt: corridor.lastPingAt,
    alertedCount: corridor.alertedUserIds.length,
    newlyAlerted,
  };

  emitToCorridor(corridor._id, 'corridor:location', snapshot);
  emitToRoles(['super_admin', 'dispatcher'], 'corridor:location', snapshot);
  emitPublic('corridor:status', {
    corridorId: snapshot.corridorId,
    status: snapshot.status,
    alertedCount: snapshot.alertedCount,
  });

  return { corridor, geometry: geom, newlyAlerted, autoEnded: false };
}
