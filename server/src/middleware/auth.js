import { User, ApiKey, AuditLog } from '../models/index.js';
import { verifyJwt, hashApiKey } from '../utils/crypto.js';

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const decoded = verifyJwt(token);
    const user = await User.findById(decoded.sub).select('-passwordHash').lean();
    if (!user || !user.active) {
      return res.status(401).json({ error: 'Invalid or inactive account' });
    }
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (token) {
      const decoded = verifyJwt(token);
      const user = await User.findById(decoded.sub).select('-passwordHash').lean();
      if (user && user.active) req.user = user;
    }
  } catch {
    // ignore invalid optional token
  }
  return next();
}

export function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions for this resource' });
    }
    return next();
  };
}

export function requireApiKey(requiredScope = null) {
  return async (req, res, next) => {
    try {
      const headerKey =
        req.headers['x-api-key'] ||
        (req.headers.authorization?.startsWith('Bearer cpk_')
          ? req.headers.authorization.slice(7).trim()
          : null);

      if (!headerKey || typeof headerKey !== 'string') {
        return res.status(401).json({ error: 'API key required (X-API-Key header)' });
      }
      const hash = hashApiKey(headerKey.trim());
      const keyDoc = await ApiKey.findOne({ hash, revoked: false }).populate('departmentId').lean();
      if (!keyDoc || !keyDoc.departmentId) {
        return res.status(401).json({ error: 'Invalid or revoked API key' });
      }
      if (requiredScope && !keyDoc.scopes.includes(requiredScope) && !keyDoc.scopes.includes('*')) {
        return res.status(403).json({ error: `API key missing scope: ${requiredScope}` });
      }
      await ApiKey.updateOne({ _id: keyDoc._id }, { $set: { lastUsedAt: new Date() } }).catch(() => {});
      req.apiKey = keyDoc;
      req.department = keyDoc.departmentId;
      return next();
    } catch {
      return res.status(401).json({ error: 'API key authentication failed' });
    }
  };
}

export async function logAudit({ req, user, action, resourceType, resourceId = '', details = {} }) {
  try {
    const actor = user || req?.user || null;
    await AuditLog.create({
      actorId: actor?._id || null,
      actorRole: actor?.role || (req?.apiKey ? 'api_key' : 'system'),
      actorName: actor?.name || (req?.apiKey ? `API Key ${req.apiKey.prefix}` : 'System'),
      action,
      resourceType,
      resourceId: String(resourceId || ''),
      details,
      ip: req?.ip || req?.socket?.remoteAddress || '',
    });
  } catch (err) {
    console.error('[AuditLog] failed to write:', err.message);
  }
}
