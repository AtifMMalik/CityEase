import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import { stripJpegMetadata, validateMagicBytes } from '../utils/crypto.js';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const ALL_ALLOWED_TYPES = [...ALLOWED_IMAGE_TYPES, ...ALLOWED_VIDEO_TYPES];

export function ensureUploadDir() {
  if (!fs.existsSync(env.uploadDir)) {
    fs.mkdirSync(env.uploadDir, { recursive: true });
  }
}

const storage = multer.memoryStorage();

export const uploadMedia = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25 MB max (video limit from PRD)
    files: 4,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALL_ALLOWED_TYPES.includes(file.mimetype)) {
      return cb(new Error(`Unsupported file type: ${file.mimetype}. Allowed: JPEG, PNG, WebP, MP4, WebM.`));
    }
    return cb(null, true);
  },
});

const EXT_MAP = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

export async function persistSanitizedFile(file, kind = 'evidence') {
  ensureUploadDir();
  if (!validateMagicBytes(file.buffer, file.mimetype)) {
    throw new Error(`File signature does not match declared type (${file.mimetype})`);
  }

  let buffer = file.buffer;
  if (file.mimetype === 'image/jpeg' || file.mimetype === 'image/jpg') {
    buffer = stripJpegMetadata(buffer);
  }

  const ext = EXT_MAP[file.mimetype] || '.bin';
  const filename = `${uuidv4()}${ext}`;
  const fullPath = path.join(env.uploadDir, filename);
  await fs.promises.writeFile(fullPath, buffer);

  return {
    filename,
    originalName: path.basename(file.originalname || filename).slice(0, 120),
    mimeType: file.mimetype,
    size: buffer.length,
    kind,
    uploadedAt: new Date(),
  };
}

export function getMediaFilePath(filename) {
  const safeName = path.basename(filename);
  const resolved = path.resolve(env.uploadDir, safeName);
  if (!resolved.startsWith(path.resolve(env.uploadDir))) {
    throw new Error('Invalid filename path');
  }
  return resolved;
}
