import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function signJwt(payload, expiresIn = '30d') {
  return jwt.sign(payload, env.jwtSecret, { expiresIn });
}

export function verifyJwt(token) {
  return jwt.verify(token, env.jwtSecret);
}

export function hashApiKey(rawKey) {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

export function generateApiKey() {
  const random = crypto.randomBytes(24).toString('base64url');
  const rawKey = `cpk_${random}`;
  const prefix = rawKey.slice(0, 12);
  const hash = hashApiKey(rawKey);
  return { rawKey, prefix, hash };
}

export function signMediaToken(filename, ttlSeconds = 900) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = crypto
    .createHmac('sha256', env.mediaSigningSecret)
    .update(`${filename}:${exp}`)
    .digest('hex');
  return { token: sig, exp };
}

export function verifyMediaToken(filename, token, exp) {
  const expNum = Number(exp);
  if (!token || !Number.isFinite(expNum) || expNum < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', env.mediaSigningSecret)
    .update(`${filename}:${expNum}`)
    .digest('hex');
  const a = Buffer.from(String(token), 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function buildSignedMediaUrl(mediaItem, baseUrl = '') {
  if (!mediaItem?.filename) return null;
  const { token, exp } = signMediaToken(mediaItem.filename, 3600);
  const prefix = baseUrl || '';
  return `${prefix}/api/media/${encodeURIComponent(mediaItem.filename)}?token=${token}&exp=${exp}`;
}

export function signWebhookPayload(secret, bodyString) {
  return crypto.createHmac('sha256', secret).update(bodyString).digest('hex');
}

export function generateTrackingId(type) {
  const codes = {
    grievance: 'GRV',
    crime: 'SAF',
    bribery: 'VIG',
    garbage: 'CLN',
  };
  const prefix = codes[type] || 'CIV';
  const num = crypto.randomInt(100000, 999999);
  const year = new Date().getFullYear().toString().slice(-2);
  return `${prefix}-${year}-${num}`;
}

/**
 * Strips JPEG APP1 (EXIF/XMP/GPS) and APP13 (IPTC) metadata segments in pure JS.
 * Returns original buffer untouched for non-JPEG formats.
 */
export function stripJpegMetadata(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return buffer;
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8) return buffer; // Not JPEG

  const chunks = [buffer.subarray(0, 2)]; // SOI
  let offset = 2;

  while (offset < buffer.length - 1) {
    if (buffer[offset] !== 0xff) {
      chunks.push(buffer.subarray(offset));
      break;
    }
    const marker = buffer[offset + 1];
    // Start of Scan (SOS) — copy remainder of image data intact
    if (marker === 0xda) {
      chunks.push(buffer.subarray(offset));
      break;
    }
    // Standalone markers without length
    if (marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      chunks.push(buffer.subarray(offset, offset + 2));
      offset += 2;
      continue;
    }
    if (offset + 4 > buffer.length) break;
    const length = buffer.readUInt16BE(offset + 2);
    const segmentEnd = offset + 2 + length;
    if (segmentEnd > buffer.length) break;

    // Strip APP1 (0xE1: EXIF/GPS/XMP), APP2 (0xE2: ICC/FPXR), APP13 (0xED: IPTC), COM (0xFE)
    const shouldStrip = marker === 0xe1 || marker === 0xed || marker === 0xfe;
    if (!shouldStrip) {
      chunks.push(buffer.subarray(offset, segmentEnd));
    }
    offset = segmentEnd;
  }

  return Buffer.concat(chunks);
}

/**
 * Lightweight magic-byte validation for uploaded media.
 */
export function validateMagicBytes(buffer, mimetype) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  if (mimetype === 'image/jpeg' || mimetype === 'image/jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimetype === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimetype === 'image/webp') {
    return buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP';
  }
  if (mimetype === 'image/gif') {
    return buffer.subarray(0, 3).toString() === 'GIF';
  }
  if (mimetype === 'video/mp4' || mimetype === 'video/quicktime') {
    return buffer.subarray(4, 8).toString() === 'ftyp';
  }
  if (mimetype === 'video/webm') {
    return buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3;
  }
  return false;
}
