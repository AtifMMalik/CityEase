import * as turf from '@turf/turf';

/**
 * Jammu City boundary polygon (covers Old City, Gandhi Nagar, Trikuta Nagar,
 * Channi Himmat, Satwari, Talab Tillo, Janipur, Sidhra, and Bhagwati Nagar).
 */
export const JAMMU_CENTER = { lat: 32.7266, lng: 74.8570 };

export const JAMMU_CITY_BOUNDARY = {
  type: 'Polygon',
  coordinates: [
    [
      [74.7950, 32.6750],
      [74.8450, 32.6680],
      [74.8920, 32.6760],
      [74.9220, 32.7040],
      [74.9240, 32.7420],
      [74.8980, 32.7750],
      [74.8560, 32.7850],
      [74.8120, 32.7720],
      [74.7920, 32.7350],
      [74.7950, 32.6750],
    ],
  ],
};

const JAMMU_BOUNDARY_FEATURE = turf.polygon(JAMMU_CITY_BOUNDARY.coordinates);

// Tangent-plane meters per degree centered at Jammu latitude
const METERS_PER_DEG_LAT = 111320;
const METERS_PER_DEG_LNG = 111320 * Math.cos((JAMMU_CENTER.lat * Math.PI) / 180);

function toLocalMeters(lng, lat) {
  return {
    x: (lng - JAMMU_CENTER.lng) * METERS_PER_DEG_LNG,
    y: (lat - JAMMU_CENTER.lat) * METERS_PER_DEG_LAT,
  };
}

function toLngLat(x, y) {
  return [
    Number((JAMMU_CENTER.lng + x / METERS_PER_DEG_LNG).toFixed(7)),
    Number((JAMMU_CENTER.lat + y / METERS_PER_DEG_LAT).toFixed(7)),
  ];
}

// Pointy-top hex axial rounding (size = circumradius in meters; default 50 m)
function cubeRound(qf, rf) {
  const sf = -qf - rf;
  let q = Math.round(qf);
  let r = Math.round(rf);
  const s = Math.round(sf);

  const qDiff = Math.abs(q - qf);
  const rDiff = Math.abs(r - rf);
  const sDiff = Math.abs(s - sf);

  if (qDiff > rDiff && qDiff > sDiff) {
    q = -r - s;
  } else if (rDiff > sDiff) {
    r = -q - s;
  }
  return { q, r };
}

function pointToHexAxial(x, y, hexRadiusM) {
  const qf = ((Math.sqrt(3) / 3) * x - (1 / 3) * y) / hexRadiusM;
  const rf = ((2 / 3) * y) / hexRadiusM;
  return cubeRound(qf, rf);
}

function hexCenterMeters(q, r, hexRadiusM) {
  return {
    x: hexRadiusM * (Math.sqrt(3) * q + (Math.sqrt(3) / 2) * r),
    y: hexRadiusM * ((3 / 2) * r),
  };
}

function hexPolygonCoordsLatLng(cx, cy, hexRadiusM) {
  const ring = [];
  for (let i = 0; i < 6; i++) {
    const angle = ((60 * i - 30) * Math.PI) / 180; // pointy-top
    const vx = cx + hexRadiusM * Math.cos(angle);
    const vy = cy + hexRadiusM * Math.sin(angle);
    const [lng, lat] = toLngLat(vx, vy);
    ring.push([lat, lng]); // Leaflet [lat, lng]
  }
  return ring;
}

/**
 * Aggregates complaints strictly inside Jammu City into exact 50 m hexagons.
 * Every complaint adds weight = 1 to its enclosing 50 m hexagon.
 */
export function buildHexHeatmap(reports, hexRadiusM = 50) {
  const cells = new Map();
  let insideCount = 0;
  let outsideSkipped = 0;

  for (const r of reports) {
    const coords = r.location?.coordinates;
    if (!Array.isArray(coords) || coords.length !== 2) continue;
    const [lng, lat] = coords;

    // Strictly enforce Jammu City boundary
    if (!turf.booleanPointInPolygon(turf.point([lng, lat]), JAMMU_BOUNDARY_FEATURE)) {
      outsideSkipped += 1;
      continue;
    }

    insideCount += 1;
    const { x, y } = toLocalMeters(lng, lat);
    const { q, r: rr } = pointToHexAxial(x, y, hexRadiusM);
    const key = `${q}:${rr}`;

    let cell = cells.get(key);
    if (!cell) {
      const center = hexCenterMeters(q, rr, hexRadiusM);
      const [cLng, cLat] = toLngLat(center.x, center.y);
      cell = {
        id: key,
        center: [cLat, cLng],
        polygon: hexPolygonCoordsLatLng(center.x, center.y, hexRadiusM),
        weight: 0,
        categories: {},
        statuses: { open: 0, resolved: 0, rejected: 0 },
        lastReportedAt: null,
        address: r.address || '',
      };
      cells.set(key, cell);
    }

    // Each complaint adds weight 1
    cell.weight += 1;
    const cat = r.category || r.type || 'Other';
    cell.categories[cat] = (cell.categories[cat] || 0) + 1;

    if (r.status === 'resolved') cell.statuses.resolved += 1;
    else if (r.status === 'rejected') cell.statuses.rejected += 1;
    else cell.statuses.open += 1;

    const ts = r.createdAt ? new Date(r.createdAt).toISOString() : null;
    if (ts && (!cell.lastReportedAt || ts > cell.lastReportedAt)) {
      cell.lastReportedAt = ts;
    }
  }

  let maxWeight = 0;
  const hexagons = Array.from(cells.values()).map((c) => {
    if (c.weight > maxWeight) maxWeight = c.weight;
    const categoryBreakdown = Object.entries(c.categories)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
    return {
      id: c.id,
      center: c.center,
      polygon: c.polygon,
      weight: c.weight,
      categoryBreakdown,
      statuses: c.statuses,
      lastReportedAt: c.lastReportedAt,
      address: c.address,
    };
  });

  // Sort ascending so higher-weight red hexagons render on top
  hexagons.sort((a, b) => a.weight - b.weight);

  return {
    hexRadiusMeters: hexRadiusM,
    hexagons,
    maxWeight,
    totalComplaints: insideCount,
    outsideSkipped,
    cityCenter: JAMMU_CENTER,
    cityBoundary: JAMMU_CITY_BOUNDARY.coordinates[0].map(([lng, lat]) => [lat, lng]),
  };
}
