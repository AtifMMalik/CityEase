import * as turf from '@turf/turf';
import { Department, Report } from '../models/index.js';
import { buildSignedMediaUrl } from '../utils/crypto.js';

/**
 * Determine the target department for a report using GeoJSON polygon containment
 * and strict bribery/crime isolation rules.
 */
export async function routeReportToDepartment(type, lng, lat) {
  const point = turf.point([lng, lat]);

  // Strict rule: Bribery goes ONLY to Vigilance, never police.
  if (type === 'bribery') {
    const vigilance =
      (await Department.findOne({ type: 'vigilance', active: true }).lean()) ||
      (await Department.findOne({ categories: 'bribery', active: true }).lean());
    if (!vigilance) throw new Error('No active Vigilance department configured');
    return vigilance;
  }

  // Crime goes to police station whose jurisdiction polygon contains the point.
  if (type === 'crime') {
    const policeDepts = await Department.find({ type: 'police', active: true }).lean();
    for (const dept of policeDepts) {
      if (isPointInPolygon(point, dept.jurisdiction)) return dept;
    }
    if (policeDepts.length > 0) return policeDepts[0];
    throw new Error('No active Police department configured');
  }

  // Garbage & grievance go to matching ward/municipal polygon.
  const municipalDepts = await Department.find({
    type: { $in: ['municipal', 'general'] },
    active: true,
  }).lean();

  // Prefer department whose categories include this report type AND polygon contains point
  for (const dept of municipalDepts) {
    if (dept.categories?.includes(type) && isPointInPolygon(point, dept.jurisdiction)) {
      return dept;
    }
  }
  for (const dept of municipalDepts) {
    if (isPointInPolygon(point, dept.jurisdiction)) return dept;
  }
  if (municipalDepts.length > 0) return municipalDepts[0];

  const fallback = await Department.findOne({ active: true }).lean();
  if (!fallback) throw new Error('No departments configured in system');
  return fallback;
}

export function isPointInPolygon(turfPoint, geoPolygon) {
  try {
    if (!geoPolygon || geoPolygon.type !== 'Polygon' || !geoPolygon.coordinates?.length) {
      return false;
    }
    const poly = turf.polygon(geoPolygon.coordinates);
    return turf.booleanPointInPolygon(turfPoint, poly);
  } catch {
    return false;
  }
}

/**
 * Build MongoDB query filter enforcing server-side role permissions.
 * - police_officer: crime reports in their jurisdiction ONLY (NEVER bribery)
 * - vigilance_officer: bribery reports ONLY
 * - municipal_officer: garbage & grievance reports in their department/wards
 * - department_officer: reports in their department (excluding bribery unless vigilance dept)
 * - super_admin: all reports (bribery views are audit-logged by route handlers)
 * - citizen: own reports only
 */
export function buildReportAccessFilter(user) {
  if (!user) return { _id: null };
  switch (user.role) {
    case 'super_admin':
      return {};
    case 'vigilance_officer':
      return { type: 'bribery' };
    case 'police_officer':
      return {
        type: 'crime',
        ...(user.departmentId ? { departmentId: user.departmentId } : {}),
      };
    case 'municipal_officer':
      return {
        type: { $in: ['garbage', 'grievance'] },
        ...(user.departmentId ? { departmentId: user.departmentId } : {}),
      };
    case 'department_officer':
      return {
        type: { $ne: 'bribery' },
        ...(user.departmentId ? { departmentId: user.departmentId } : {}),
      };
    case 'citizen':
    case 'dispatcher':
    case 'ambulance_driver':
      return { citizenId: user._id };
    default:
      return { _id: null };
  }
}

export function canUserAccessReport(user, report) {
  if (!user || !report) return false;
  const citizenIdStr = String(report.citizenId?._id || report.citizenId || '');
  const userIdStr = String(user._id);
  if (citizenIdStr && citizenIdStr === userIdStr) return true;

  switch (user.role) {
    case 'super_admin':
      return true;
    case 'vigilance_officer':
      return report.type === 'bribery';
    case 'police_officer':
      return (
        report.type === 'crime' &&
        (!user.departmentId || String(report.departmentId?._id || report.departmentId) === String(user.departmentId))
      );
    case 'municipal_officer':
      return (
        ['garbage', 'grievance'].includes(report.type) &&
        (!user.departmentId || String(report.departmentId?._id || report.departmentId) === String(user.departmentId))
      );
    case 'department_officer':
      return (
        report.type !== 'bribery' &&
        (!user.departmentId || String(report.departmentId?._id || report.departmentId) === String(user.departmentId))
      );
    default:
      return false;
  }
}

/**
 * Sanitizes a report document before sending over the API:
 * - Signs media URLs with expiring HMAC tokens
 * - STRIPS citizen identity whenever anonymous === true for non-owners (officers/admins/API keys)
 */
export function sanitizeReport(reportDoc, viewer = null, baseUrl = '') {
  if (!reportDoc) return null;
  const r = typeof reportDoc.toObject === 'function' ? reportDoc.toObject() : { ...reportDoc };
  const viewerId = viewer?._id ? String(viewer._id) : null;
  const ownerId = r.citizenId?._id ? String(r.citizenId._id) : r.citizenId ? String(r.citizenId) : null;
  const isOwner = viewerId && ownerId && viewerId === ownerId;

  const media = (r.media || []).map((m) => ({
    filename: m.filename,
    originalName: m.originalName,
    mimeType: m.mimeType,
    size: m.size,
    kind: m.kind,
    uploadedAt: m.uploadedAt,
    url: buildSignedMediaUrl(m, baseUrl),
  }));

  const afterMedia = (r.afterMedia || []).map((m) => ({
    filename: m.filename,
    originalName: m.originalName,
    mimeType: m.mimeType,
    size: m.size,
    kind: m.kind,
    uploadedAt: m.uploadedAt,
    url: buildSignedMediaUrl(m, baseUrl),
  }));

  const supporterCount = Array.isArray(r.supporters) ? r.supporters.length : 0;
  const userSupported =
    viewerId && Array.isArray(r.supporters)
      ? r.supporters.some((id) => String(id) === viewerId)
      : false;

  const out = {
    ...r,
    media,
    afterMedia,
    supporterCount,
    userSupported,
  };

  // Never leak anonymous reporter identity to officers, admins, or external API keys
  if (r.anonymous && !isOwner) {
    delete out.citizenId;
    out.reporter = { anonymous: true, name: 'Anonymous Citizen' };
  } else if (r.citizenId && typeof r.citizenId === 'object' && r.citizenId.name) {
    out.reporter = {
      anonymous: Boolean(r.anonymous),
      _id: r.citizenId._id,
      name: r.citizenId.name,
      phone: r.citizenId.phone,
      email: r.citizenId.email,
    };
  }

  return out;
}

/**
 * Find open duplicate garbage report within radiusMeters (default 30 m).
 */
export async function findNearbyGarbageReport(lng, lat, radiusMeters = 30) {
  return Report.findOne({
    type: 'garbage',
    status: { $in: ['submitted', 'acknowledged', 'in_progress'] },
    location: {
      $near: {
        $geometry: { type: 'Point', coordinates: [lng, lat] },
        $maxDistance: radiusMeters,
      },
    },
  })
    .populate('departmentId', 'name code type wardLabel')
    .lean();
}
