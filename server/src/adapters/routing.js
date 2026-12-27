import * as turf from '@turf/turf';
import { env } from '../config/env.js';

/**
 * Generates smooth curved fallback route alternatives between two [lng, lat] points
 * when OSRM demo server is unavailable or disabled.
 */
function buildFallbackRoutes(origin, destination) {
  const [lng1, lat1] = origin;
  const [lng2, lat2] = destination;
  const midLng = (lng1 + lng2) / 2;
  const midLat = (lat1 + lat2) / 2;
  const dx = lng2 - lng1;
  const dy = lat2 - lat1;
  const len = Math.hypot(dx, dy) || 0.01;
  // Perpendicular vector for alternative bends
  const px = -dy / len;
  const py = dx / len;

  const makeRoute = (label, bendFactor, durationMultiplier) => {
    const steps = 18;
    const coords = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const arch = Math.sin(t * Math.PI) * bendFactor * Math.min(len * 0.45, 0.012);
      coords.push([
        Number((lng1 + dx * t + px * arch).toFixed(6)),
        Number((lat1 + dy * t + py * arch).toFixed(6)),
      ]);
    }
    const line = turf.lineString(coords);
    const distanceMeters = Math.round(turf.length(line, { units: 'kilometers' }) * 1000);
    // Assume ~40 km/h (11.1 m/s) emergency average
    const durationSeconds = Math.round((distanceMeters / 11.1) * durationMultiplier);
    return {
      label,
      geometry: { type: 'LineString', coordinates: coords },
      distanceMeters,
      durationSeconds,
      source: 'fallback',
    };
  };

  return [
    makeRoute('Primary Arterial (Fallback)', 0.15, 1.0),
    makeRoute('Ring Road Bypass (Fallback)', 0.75, 1.12),
    makeRoute('Inner Connector (Fallback)', -0.6, 1.18),
  ];
}

/**
 * Fetch route alternatives via OSRM public demo server (dev only), falling back cleanly.
 * @param {[number, number]} origin - [lng, lat]
 * @param {[number, number]} destination - [lng, lat]
 */
export async function getRouteAlternatives(origin, destination) {
  if (!env.enableExternalRouting) {
    return buildFallbackRoutes(origin, destination);
  }

  try {
    const url = `${env.osrmBaseUrl}/route/v1/driving/${origin[0]},${origin[1]};${destination[0]},${destination[1]}?overview=full&geometries=geojson&alternatives=true`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
    const data = await res.json();
    if (!data.routes?.length) throw new Error('OSRM returned no routes');

    return data.routes.slice(0, 3).map((r, idx) => ({
      label: idx === 0 ? 'Fastest Route (OSRM)' : `Alternative ${idx} (OSRM)`,
      geometry: {
        type: 'LineString',
        coordinates: r.geometry.coordinates,
      },
      distanceMeters: Math.round(r.distance),
      durationSeconds: Math.round(r.duration),
      source: 'osrm',
    }));
  } catch (err) {
    console.warn(`[ROUTING ADAPTER] OSRM unavailable (${err.message}); using stored fallback routes.`);
    return buildFallbackRoutes(origin, destination);
  }
}
