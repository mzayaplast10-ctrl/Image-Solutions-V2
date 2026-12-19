import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  HOSTED_ID_REGEX,
  MAX_HOSTED_IMAGE_BYTES,
  detectSafeRasterImage,
  normalizeTtlHours,
  sanitizeAltText,
  type DetectedRasterFormat,
  type HostedTtlHours,
} from './imageToLinkEngine.ts';

interface StoredHostedMeta {
  id: string;
  fileName: string;
  mimeType: DetectedRasterFormat['mimeType'];
  ext: DetectedRasterFormat['ext'];
  formatLabel: DetectedRasterFormat['formatLabel'];
  sizeBytes: number;
  width?: number;
  height?: number;
  altText: string;
  deleteTokenHash: string;
  createdAt: number;
  expiresAt: number;
}

const STORAGE_DIR = path.resolve(os.tmpdir(), 'image-solutions-hosted');
const INDEX_FILE = path.join(STORAGE_DIR, 'index.json');
const MAX_STORED_ITEMS = 120;
const MAX_TOTAL_STORAGE_BYTES = 150 * 1024 * 1024; // 150 MB
const RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_UPLOADS_PER_WINDOW = 25;

const metadataMap = new Map<string, StoredHostedMeta>();
const rateBuckets = new Map<string, number[]>();
let initialized = false;

function resolveConfinedPath(fileName: string): string {
  const safeBase = path.basename(fileName);
  const resolved = path.resolve(STORAGE_DIR, safeBase);
  if (!resolved.startsWith(STORAGE_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  return resolved;
}

function hashDeleteToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function ensureStorageReady() {
  if (initialized) return;
  initialized = true;
  try {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
    if (fs.existsSync(INDEX_FILE)) {
      const raw = fs.readFileSync(INDEX_FILE, 'utf8');
      const entries = JSON.parse(raw) as StoredHostedMeta[];
      if (Array.isArray(entries)) {
        const now = Date.now();
        for (const item of entries) {
          if (
            item &&
            typeof item.id === 'string' &&
            HOSTED_ID_REGEX.test(item.id) &&
            typeof item.expiresAt === 'number' &&
            item.expiresAt > now
          ) {
            const diskPath = resolveConfinedPath(item.fileName);
            if (fs.existsSync(diskPath)) {
              metadataMap.set(item.id, item);
            }
          }
        }
      }
    }
  } catch {
    // Start fresh if index file is unreadable
  }
  pruneExpiredHostedImages();
  const cleanupTimer = setInterval(() => {
    pruneExpiredHostedImages();
  }, 5 * 60 * 1000);
  cleanupTimer.unref();
}

function persistIndex() {
  try {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
    const serialized = JSON.stringify(Array.from(metadataMap.values()));
    fs.writeFileSync(INDEX_FILE, serialized, 'utf8');
  } catch {
    // Non-fatal; in-memory state stays authoritative for current process
  }
}

function removeEntryFiles(meta: StoredHostedMeta) {
  try {
    const filePath = resolveConfinedPath(meta.fileName);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Ignore unlink races
  }
  metadataMap.delete(meta.id);
}

export function pruneExpiredHostedImages() {
  const now = Date.now();
  let changed = false;

  for (const meta of Array.from(metadataMap.values())) {
    if (meta.expiresAt <= now) {
      removeEntryFiles(meta);
      changed = true;
    }
  }

  // Enforce total count and byte caps by evicting oldest entries first
  const active = Array.from(metadataMap.values()).sort((a, b) => a.createdAt - b.createdAt);
  let totalBytes = active.reduce((sum, item) => sum + item.sizeBytes, 0);

  while (active.length > MAX_STORED_ITEMS || totalBytes > MAX_TOTAL_STORAGE_BYTES) {
    const oldest = active.shift();
    if (!oldest) break;
    totalBytes -= oldest.sizeBytes;
    removeEntryFiles(oldest);
    changed = true;
  }

  if (changed) {
    persistIndex();
  }
}

export function checkUploadRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const key = clientKey || 'unknown';
  const existing = (rateBuckets.get(key) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (existing.length >= MAX_UPLOADS_PER_WINDOW) {
    rateBuckets.set(key, existing);
    return false;
  }
  existing.push(now);
  rateBuckets.set(key, existing);
  if (rateBuckets.size > 500) {
    for (const [bucketKey, timestamps] of rateBuckets.entries()) {
      const fresh = timestamps.filter((ts) => now - ts < RATE_WINDOW_MS);
      if (fresh.length === 0) rateBuckets.delete(bucketKey);
      else rateBuckets.set(bucketKey, fresh);
    }
  }
  return true;
}

function decodeDataUrlPayload(dataUrl: string): Buffer {
  const trimmed = dataUrl.trim();
  const match = /^data:image\/[a-zA-Z0-9.+-]+;base64,([A-Za-z0-9+/=\s]+)$/.exec(trimmed);
  if (!match) {
    throw new Error(
      'صيغة البيانات غير صالحة؛ يُسمح برفع صور JPG أو PNG أو WebP أو GIF فقط / Invalid image payload; only JPG, PNG, WebP, or GIF images are allowed.'
    );
  }
  const cleanB64 = match[1].replace(/\s+/g, '');
  const estimatedBytes = Math.floor((cleanB64.length * 3) / 4);
  if (estimatedBytes > MAX_HOSTED_IMAGE_BYTES + 1024) {
    throw new Error(
      'حجم الصورة يتجاوز الحد الأقصى (5 ميجابايت) / Image exceeds the maximum limit of 5 MB.'
    );
  }
  return Buffer.from(cleanB64, 'base64');
}

export interface SaveHostedImageInput {
  dataUrl: string;
  altText?: string;
  ttlHours?: HostedTtlHours | number | string;
  width?: number;
  height?: number;
}

export interface SaveHostedImageResult {
  id: string;
  deleteToken: string;
  mimeType: string;
  ext: string;
  formatLabel: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  altText: string;
  createdAt: number;
  expiresAt: number;
}

export function saveHostedImage(input: SaveHostedImageInput): SaveHostedImageResult {
  ensureStorageReady();
  pruneExpiredHostedImages();

  const buffer = decodeDataUrlPayload(input.dataUrl);
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_HOSTED_IMAGE_BYTES) {
    throw new Error(
      'حجم الصورة يجب أن يكون أقل من 5 ميجابايت / Image size must be between 1 byte and 5 MB.'
    );
  }

  const detected = detectSafeRasterImage(new Uint8Array(buffer));
  if (!detected) {
    throw new Error(
      'يُسمح فقط برفع صور نقطية آمنة (JPG أو PNG أو WebP أو GIF). ملفات SVG غير مدعومة للروابط العامة لحماية المستخدمين / Only JPG, PNG, WebP, and GIF images can be hosted as public URLs.'
    );
  }

  const ttlHours = normalizeTtlHours(input.ttlHours);
  const now = Date.now();
  const expiresAt = now + ttlHours * 60 * 60 * 1000;

  let id = crypto.randomBytes(12).toString('base64url');
  while (metadataMap.has(id)) {
    id = crypto.randomBytes(12).toString('base64url');
  }
  const deleteToken = crypto.randomBytes(18).toString('base64url');
  const fileName = `${id}.${detected.ext}`;
  const diskPath = resolveConfinedPath(fileName);

  const safeWidth =
    typeof input.width === 'number' && Number.isFinite(input.width) && input.width > 0 && input.width <= 20000
      ? Math.round(input.width)
      : undefined;
  const safeHeight =
    typeof input.height === 'number' && Number.isFinite(input.height) && input.height > 0 && input.height <= 20000
      ? Math.round(input.height)
      : undefined;
  const altText = sanitizeAltText(typeof input.altText === 'string' ? input.altText : '');

  fs.writeFileSync(diskPath, buffer);

  const meta: StoredHostedMeta = {
    id,
    fileName,
    mimeType: detected.mimeType,
    ext: detected.ext,
    formatLabel: detected.formatLabel,
    sizeBytes: buffer.byteLength,
    width: safeWidth,
    height: safeHeight,
    altText,
    deleteTokenHash: hashDeleteToken(deleteToken),
    createdAt: now,
    expiresAt,
  };

  metadataMap.set(id, meta);
  pruneExpiredHostedImages();
  persistIndex();

  return {
    id,
    deleteToken,
    mimeType: meta.mimeType,
    ext: meta.ext,
    formatLabel: meta.formatLabel,
    sizeBytes: meta.sizeBytes,
    width: meta.width,
    height: meta.height,
    altText: meta.altText,
    createdAt: meta.createdAt,
    expiresAt: meta.expiresAt,
  };
}

export function getHostedImage(id: string): {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
  expiresAt: number;
  sizeBytes: number;
} | null {
  ensureStorageReady();
  if (!HOSTED_ID_REGEX.test(id)) return null;

  const meta = metadataMap.get(id);
  if (!meta) return null;

  if (meta.expiresAt <= Date.now()) {
    removeEntryFiles(meta);
    persistIndex();
    return null;
  }

  try {
    const diskPath = resolveConfinedPath(meta.fileName);
    if (!fs.existsSync(diskPath)) {
      metadataMap.delete(id);
      persistIndex();
      return null;
    }
    const buffer = fs.readFileSync(diskPath);
    return {
      buffer,
      mimeType: meta.mimeType,
      fileName: meta.fileName,
      expiresAt: meta.expiresAt,
      sizeBytes: buffer.byteLength,
    };
  } catch {
    return null;
  }
}

export function deleteHostedImage(
  id: string,
  deleteToken: string
): { deleted: boolean; reason?: 'not_found' | 'invalid_token' } {
  ensureStorageReady();
  if (!HOSTED_ID_REGEX.test(id)) {
    return { deleted: false, reason: 'not_found' };
  }

  const meta = metadataMap.get(id);
  if (!meta) {
    return { deleted: false, reason: 'not_found' };
  }

  if (typeof deleteToken !== 'string' || deleteToken.length < 8) {
    return { deleted: false, reason: 'invalid_token' };
  }

  const candidateHash = Buffer.from(hashDeleteToken(deleteToken), 'hex');
  const storedHash = Buffer.from(meta.deleteTokenHash, 'hex');
  if (candidateHash.length !== storedHash.length || !crypto.timingSafeEqual(candidateHash, storedHash)) {
    return { deleted: false, reason: 'invalid_token' };
  }

  removeEntryFiles(meta);
  persistIndex();
  return { deleted: true };
}
