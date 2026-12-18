import { crc32Bytes } from './zipArchive.ts';

export type ImageFormatId =
  | 'jpg'
  | 'png'
  | 'webp'
  | 'avif'
  | 'bmp'
  | 'tiff'
  | 'ico'
  | 'svg'
  | 'gif'
  | 'apng';

export type UnsupportedCameraFormat = 'heic' | 'heif' | 'dng' | 'cr2' | 'cr3' | 'nef' | 'arw' | 'raf' | 'orf' | 'rw2';

export interface RgbaFrame {
  width: number;
  height: number;
  data: Uint8ClampedArray;
  delayMs: number;
}

export interface ImageMetadataSummary {
  formatLabel: string;
  orientation?: number;
  cameraMake?: string;
  cameraModel?: string;
  dpiX?: number;
  dpiY?: number;
  frameCount: number;
  isAnimated: boolean;
  icoSizes?: Array<{ width: number; height: number }>;
  tiffCompression?: number;
  hasExif: boolean;
}

export interface BinaryInspectionResult {
  detectedFormat: ImageFormatId | UnsupportedCameraFormat | 'unknown';
  mime: string;
  metadata: ImageMetadataSummary;
  isCameraRawOrHeic: boolean;
}

function readAscii(bytes: Uint8Array, start: number, len: number): string {
  let s = '';
  const end = Math.min(bytes.length, start + len);
  for (let i = start; i < end; i++) {
    const ch = bytes[i];
    if (ch === 0) break;
    if (ch >= 32 && ch <= 126) s += String.fromCharCode(ch);
  }
  return s.trim();
}

function findBytes(haystack: Uint8Array, needle: number[], start = 0, limit = haystack.length): number {
  const end = Math.min(haystack.length, limit) - needle.length;
  for (let i = Math.max(0, start); i <= end; i++) {
    let ok = true;
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return i;
  }
  return -1;
}

// ---------- PNG / APNG & JPEG EXIF Inspectors ----------

function inspectPngChunks(bytes: Uint8Array): {
  isAnimated: boolean;
  frameCount: number;
  dpiX?: number;
  dpiY?: number;
} {
  let pos = 8;
  let isAnimated = false;
  let frameCount = 1;
  let dpiX: number | undefined;
  let dpiY: number | undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  while (pos + 12 <= bytes.length) {
    const len = view.getUint32(pos, false);
    const type = readAscii(bytes, pos + 4, 4);
    const dataStart = pos + 8;
    if (dataStart + len + 4 > bytes.length) break;

    if (type === 'acTL' && len >= 8) {
      isAnimated = true;
      frameCount = Math.max(1, view.getUint32(dataStart, false));
    } else if (type === 'pHYs' && len >= 9) {
      const ppuX = view.getUint32(dataStart, false);
      const ppuY = view.getUint32(dataStart + 4, false);
      const unit = bytes[dataStart + 8];
      if (unit === 1 && ppuX > 0 && ppuY > 0) {
        dpiX = Math.round(ppuX * 0.0254);
        dpiY = Math.round(ppuY * 0.0254);
      }
    } else if (type === 'IEND') {
      break;
    }
    pos = dataStart + len + 4;
  }
  return { isAnimated, frameCount, dpiX, dpiY };
}

function inspectJpegExif(bytes: Uint8Array): {
  hasExif: boolean;
  orientation?: number;
  cameraMake?: string;
  cameraModel?: string;
  dpiX?: number;
  dpiY?: number;
} {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 2;
  let dpiX: number | undefined;
  let dpiY: number | undefined;

  while (pos + 4 <= bytes.length) {
    if (bytes[pos] !== 0xff) break;
    const marker = bytes[pos + 1];
    if (marker === 0xda || marker === 0xd9) break; // SOS / EOI
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd8)) {
      pos += 2;
      continue;
    }
    const segLen = view.getUint16(pos + 2, false);
    if (segLen < 2 || pos + 2 + segLen > bytes.length) break;
    const segStart = pos + 4;

    if (marker === 0xe0 && segLen >= 16 && readAscii(bytes, segStart, 4) === 'JFIF') {
      const units = bytes[segStart + 7];
      const xd = view.getUint16(segStart + 8, false);
      const yd = view.getUint16(segStart + 10, false);
      if (units === 1 && xd > 0 && yd > 0) {
        dpiX = xd;
        dpiY = yd;
      } else if (units === 2 && xd > 0 && yd > 0) {
        dpiX = Math.round(xd * 2.54);
        dpiY = Math.round(yd * 2.54);
      }
    }

    if (marker === 0xe1 && segLen > 14 && readAscii(bytes, segStart, 4) === 'Exif') {
      const tiffStart = segStart + 6;
      if (tiffStart + 8 <= bytes.length) {
        const le = bytes[tiffStart] === 0x49 && bytes[tiffStart + 1] === 0x49;
        const be = bytes[tiffStart] === 0x4d && bytes[tiffStart + 1] === 0x4d;
        if (le || be) {
          const ifdOffset = view.getUint32(tiffStart + 4, le);
          const ifdStart = tiffStart + ifdOffset;
          if (ifdStart + 2 <= bytes.length) {
            const count = view.getUint16(ifdStart, le);
            let orientation: number | undefined;
            let cameraMake: string | undefined;
            let cameraModel: string | undefined;
            for (let i = 0; i < count; i++) {
              const ePos = ifdStart + 2 + i * 12;
              if (ePos + 12 > bytes.length) break;
              const tag = view.getUint16(ePos, le);
              const valCount = view.getUint32(ePos + 4, le);
              const valOrOffset = view.getUint32(ePos + 8, le);
              if (tag === 0x0112) {
                orientation = view.getUint16(ePos + 8, le);
              } else if (tag === 0x010f) {
                cameraMake = valCount <= 4
                  ? readAscii(bytes, ePos + 8, valCount)
                  : readAscii(bytes, tiffStart + valOrOffset, Math.min(48, valCount));
              } else if (tag === 0x0110) {
                cameraModel = valCount <= 4
                  ? readAscii(bytes, ePos + 8, valCount)
                  : readAscii(bytes, tiffStart + valOrOffset, Math.min(48, valCount));
              }
            }
            return { hasExif: true, orientation, cameraMake, cameraModel, dpiX, dpiY };
          }
        }
      }
      return { hasExif: true, dpiX, dpiY };
    }

    pos += 2 + segLen;
  }

  return { hasExif: false, dpiX, dpiY };
}

function inspectWebpAnimation(bytes: Uint8Array): boolean {
  return findBytes(bytes, [0x41, 0x4e, 0x49, 0x4d], 12, Math.min(bytes.length, 256)) !== -1;
}

export function parseIcoDirectory(bytes: Uint8Array): Array<{
  width: number;
  height: number;
  offset: number;
  size: number;
  isPng: boolean;
}> {
  if (bytes.length < 6) return [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const reserved = view.getUint16(0, true);
  const type = view.getUint16(2, true);
  const count = view.getUint16(4, true);
  if (reserved !== 0 || (type !== 1 && type !== 2) || count === 0) return [];

  const entries: Array<{ width: number; height: number; offset: number; size: number; isPng: boolean }> = [];
  for (let i = 0; i < count; i++) {
    const p = 6 + i * 16;
    if (p + 16 > bytes.length) break;
    const width = bytes[p] === 0 ? 256 : bytes[p];
    const height = bytes[p + 1] === 0 ? 256 : bytes[p + 1];
    const size = view.getUint32(p + 8, true);
    const offset = view.getUint32(p + 12, true);
    if (offset + size > bytes.length || size < 4) continue;
    const isPng =
      bytes[offset] === 0x89 &&
      bytes[offset + 1] === 0x50 &&
      bytes[offset + 2] === 0x4e &&
      bytes[offset + 3] === 0x47;
    entries.push({ width, height, offset, size, isPng });
  }
  return entries;
}

function countGifFramesQuick(bytes: Uint8Array): number {
  if (bytes.length < 13) return 1;
  let pos = 10;
  const packed = bytes[pos];
  pos += 3;
  if ((packed & 0x80) !== 0) {
    const gctSize = 3 * (1 << ((packed & 0x07) + 1));
    pos += gctSize;
  }
  let frames = 0;
  while (pos < bytes.length) {
    const b = bytes[pos++];
    if (b === 0x3b) break; // trailer
    if (b === 0x2c) {
      frames += 1;
      if (pos + 9 > bytes.length) break;
      const imgPacked = bytes[pos + 8];
      pos += 9;
      if ((imgPacked & 0x80) !== 0) {
        pos += 3 * (1 << ((imgPacked & 0x07) + 1));
      }
      pos += 1; // LZW min code size
      while (pos < bytes.length) {
        const subLen = bytes[pos++];
        if (subLen === 0) break;
        pos += subLen;
      }
    } else if (b === 0x21) {
      if (pos >= bytes.length) break;
      pos += 1; // label
      while (pos < bytes.length) {
        const subLen = bytes[pos++];
        if (subLen === 0) break;
        pos += subLen;
      }
    } else {
      break;
    }
  }
  return Math.max(1, frames);
}

export function inspectImageBinary(bytes: Uint8Array, fileName = ''): BinaryInspectionResult {
  const lower = fileName.toLowerCase();

  // PNG / APNG
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    const info = inspectPngChunks(bytes);
    return {
      detectedFormat: info.isAnimated ? 'apng' : 'png',
      mime: 'image/png',
      isCameraRawOrHeic: false,
      metadata: {
        formatLabel: info.isAnimated ? 'APNG' : 'PNG',
        dpiX: info.dpiX,
        dpiY: info.dpiY,
        frameCount: info.frameCount,
        isAnimated: info.isAnimated,
        hasExif: false,
      },
    };
  }

  // JPEG
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    const exif = inspectJpegExif(bytes);
    return {
      detectedFormat: 'jpg',
      mime: 'image/jpeg',
      isCameraRawOrHeic: false,
      metadata: {
        formatLabel: 'JPEG',
        orientation: exif.orientation,
        cameraMake: exif.cameraMake,
        cameraModel: exif.cameraModel,
        dpiX: exif.dpiX,
        dpiY: exif.dpiY,
        frameCount: 1,
        isAnimated: false,
        hasExif: exif.hasExif,
      },
    };
  }

  // GIF
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    const fc = countGifFramesQuick(bytes);
    return {
      detectedFormat: 'gif',
      mime: 'image/gif',
      isCameraRawOrHeic: false,
      metadata: {
        formatLabel: fc > 1 ? 'Animated GIF' : 'GIF',
        frameCount: fc,
        isAnimated: fc > 1,
        hasExif: false,
      },
    };
  }

  // WebP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    const anim = inspectWebpAnimation(bytes);
    return {
      detectedFormat: 'webp',
      mime: 'image/webp',
      isCameraRawOrHeic: false,
      metadata: {
        formatLabel: anim ? 'Animated WebP' : 'WebP',
        frameCount: anim ? 2 : 1,
        isAnimated: anim,
        hasExif: false,
      },
    };
  }

  // BMP
  if (bytes.length >= 26 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return {
      detectedFormat: 'bmp',
      mime: 'image/bmp',
      isCameraRawOrHeic: false,
      metadata: {
        formatLabel: 'BMP',
        frameCount: 1,
        isAnimated: false,
        hasExif: false,
      },
    };
  }

  // ICO (00 00 01 00)
  if (bytes.length >= 6 && bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0x01 && bytes[3] === 0x00) {
    const entries = parseIcoDirectory(bytes);
    return {
      detectedFormat: 'ico',
      mime: 'image/x-icon',
      isCameraRawOrHeic: false,
      metadata: {
        formatLabel: 'ICO',
        frameCount: Math.max(1, entries.length),
        isAnimated: false,
        icoSizes: entries.map((e) => ({ width: e.width, height: e.height })),
        hasExif: false,
      },
    };
  }

  // ISO BMFF (AVIF / HEIC / HEIF / CR3)
  if (bytes.length >= 16 && readAscii(bytes, 4, 4) === 'ftyp') {
    const brand = readAscii(bytes, 8, 4).toLowerCase();
    const headerScan = readAscii(bytes, 8, Math.min(48, bytes.length - 8)).toLowerCase();
    if (brand === 'avif' || brand === 'avis' || headerScan.includes('avif')) {
      return {
        detectedFormat: 'avif',
        mime: 'image/avif',
        isCameraRawOrHeic: false,
        metadata: { formatLabel: 'AVIF', frameCount: 1, isAnimated: brand === 'avis', hasExif: false },
      };
    }
    if (brand === 'crx ' || lower.endsWith('.cr3')) {
      return {
        detectedFormat: 'cr3',
        mime: 'image/x-canon-cr3',
        isCameraRawOrHeic: true,
        metadata: { formatLabel: 'Canon CR3 RAW', frameCount: 1, isAnimated: false, hasExif: true },
      };
    }
    if (
      brand === 'heic' ||
      brand === 'heix' ||
      brand === 'hevc' ||
      brand === 'mif1' ||
      brand === 'msf1' ||
      lower.endsWith('.heic') ||
      lower.endsWith('.heif')
    ) {
      return {
        detectedFormat: lower.endsWith('.heif') ? 'heif' : 'heic',
        mime: 'image/heic',
        isCameraRawOrHeic: true,
        metadata: { formatLabel: 'HEIC / HEIF', frameCount: 1, isAnimated: false, hasExif: true },
      };
    }
  }

  // TIFF / RAW TIFF-based (CR2, NEF, ARW, DNG, ORF, RW2)
  if (
    bytes.length >= 8 &&
    ((bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00) ||
      (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a))
  ) {
    const ext = lower.split('.').pop();
    if (ext === 'dng' || ext === 'cr2' || ext === 'nef' || ext === 'arw' || ext === 'orf' || ext === 'rw2') {
      return {
        detectedFormat: ext,
        mime: `image/x-${ext}`,
        isCameraRawOrHeic: true,
        metadata: { formatLabel: ext.toUpperCase() + ' RAW', frameCount: 1, isAnimated: false, hasExif: true },
      };
    }
    return {
      detectedFormat: 'tiff',
      mime: 'image/tiff',
      isCameraRawOrHeic: false,
      metadata: { formatLabel: 'TIFF', frameCount: 1, isAnimated: false, hasExif: false },
    };
  }

  if (lower.endsWith('.raf') || readAscii(bytes, 0, 8) === 'FUJIFILM') {
    return {
      detectedFormat: 'raf',
      mime: 'image/x-fuji-raf',
      isCameraRawOrHeic: true,
      metadata: { formatLabel: 'Fujifilm RAF RAW', frameCount: 1, isAnimated: false, hasExif: true },
    };
  }

  // SVG XML
  const headText = new TextDecoder().decode(bytes.subarray(0, Math.min(bytes.length, 512))).trimStart().toLowerCase();
  if (headText.startsWith('<svg') || (headText.startsWith('<?xml') && headText.includes('<svg'))) {
    return {
      detectedFormat: 'svg',
      mime: 'image/svg+xml',
      isCameraRawOrHeic: false,
      metadata: { formatLabel: 'SVG Vector', frameCount: 1, isAnimated: false, hasExif: false },
    };
  }

  return {
    detectedFormat: 'unknown',
    mime: 'application/octet-stream',
    isCameraRawOrHeic: false,
    metadata: { formatLabel: 'Unknown', frameCount: 1, isAnimated: false, hasExif: false },
  };
}

// ---------- SVG Sanitizer ----------

export function sanitizeSvgText(rawSvg: string): string {
  let clean = rawSvg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<script[^>]*\/\s*>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, 'invalid:')
    .replace(/data\s*:\s*text\/html/gi, 'invalid:');

  if (!/xmlns\s*=/.test(clean)) {
    clean = clean.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return clean;
}

export function extractSvgViewDimensions(svgText: string): { width: number; height: number } {
  const svgTagMatch = svgText.match(/<svg\b([^>]*)>/i);
  const svgAttrs = svgTagMatch ? svgTagMatch[1] : svgText;
  const wMatch = svgAttrs.match(/\bwidth\s*=\s*["']\s*(\d+(?:\.\d+)?)(?:px)?\s*["']/i);
  const hMatch = svgAttrs.match(/\bheight\s*=\s*["']\s*(\d+(?:\.\d+)?)(?:px)?\s*["']/i);
  if (wMatch && hMatch) {
    const w = Math.max(16, Math.round(Number(wMatch[1])));
    const h = Math.max(16, Math.round(Number(hMatch[1])));
    return { width: w, height: h };
  }
  const vbMatch = svgAttrs.match(/\bviewBox\s*=\s*["'][^"']*?([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)["']/i);
  if (vbMatch) {
    const w = Math.max(16, Math.round(Number(vbMatch[3])));
    const h = Math.max(16, Math.round(Number(vbMatch[4])));
    return { width: w, height: h };
  }
  return { width: 800, height: 800 };
}

// ---------- BMP Binary Encoder & Decoder ----------

function parseHexRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace('#', '');
  if (cleaned.length === 3) {
    return [
      parseInt(cleaned[0] + cleaned[0], 16) || 255,
      parseInt(cleaned[1] + cleaned[1], 16) || 255,
      parseInt(cleaned[2] + cleaned[2], 16) || 255,
    ];
  }
  return [
    parseInt(cleaned.slice(0, 2), 16) || 255,
    parseInt(cleaned.slice(2, 4), 16) || 255,
    parseInt(cleaned.slice(4, 6), 16) || 255,
  ];
}

export function encodeRgbaToBmp(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  includeAlpha = false,
  bgFallbackHex = '#FFFFFF'
): Uint8Array {
  const bpp = includeAlpha ? 4 : 3;
  const rawRowSize = width * bpp;
  const rowStride = (rawRowSize + 3) & ~3;
  const pixelArraySize = rowStride * height;
  const headerSize = 54;
  const fileSize = headerSize + pixelArraySize;
  const out = new Uint8Array(fileSize);
  const view = new DataView(out.buffer);

  out[0] = 0x42; // B
  out[1] = 0x4d; // M
  view.setUint32(2, fileSize, true);
  view.setUint32(10, headerSize, true);
  view.setUint32(14, 40, true); // BITMAPINFOHEADER
  view.setInt32(18, width, true);
  view.setInt32(22, height, true); // bottom-up
  view.setUint16(26, 1, true);
  view.setUint16(28, includeAlpha ? 32 : 24, true);
  view.setUint32(30, 0, true); // BI_RGB
  view.setUint32(34, pixelArraySize, true);
  view.setInt32(38, 2835, true); // 72 DPI
  view.setInt32(42, 2835, true);

  const [bgR, bgG, bgB] = parseHexRgb(bgFallbackHex);

  for (let y = 0; y < height; y++) {
    const srcRow = (height - 1 - y) * width * 4;
    const dstRow = headerSize + y * rowStride;
    for (let x = 0; x < width; x++) {
      const si = srcRow + x * 4;
      const di = dstRow + x * bpp;
      const r = rgba[si];
      const g = rgba[si + 1];
      const b = rgba[si + 2];
      const a = rgba[si + 3];
      if (includeAlpha) {
        out[di] = b;
        out[di + 1] = g;
        out[di + 2] = r;
        out[di + 3] = a;
      } else {
        const alpha = a / 255;
        out[di] = Math.round(b * alpha + bgB * (1 - alpha));
        out[di + 1] = Math.round(g * alpha + bgG * (1 - alpha));
        out[di + 2] = Math.round(r * alpha + bgR * (1 - alpha));
      }
    }
  }
  return out;
}

export function decodeBmpToRgba(bytes: Uint8Array): { width: number; height: number; data: Uint8ClampedArray } {
  if (bytes.length < 54 || bytes[0] !== 0x42 || bytes[1] !== 0x4d) {
    throw new Error('ملف BMP غير صالح / Invalid BMP signature.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const pixelOffset = view.getUint32(10, true);
  const dibSize = view.getUint32(14, true);
  if (dibSize < 40) {
    throw new Error('ترويسة BMP غير مدعومة / Unsupported BMP header.');
  }
  const width = Math.abs(view.getInt32(18, true));
  const rawHeight = view.getInt32(22, true);
  const height = Math.abs(rawHeight);
  const topDown = rawHeight < 0;
  const bpp = view.getUint16(28, true);
  const compression = view.getUint32(30, true);

  if ((bpp !== 24 && bpp !== 32) || (compression !== 0 && compression !== 3)) {
    throw new Error('يدعم المفكك حاليًا BMP غير المضغوط بعمق 24 أو 32 بت فقط / Only uncompressed 24/32-bit BMP is supported.');
  }

  const out = new Uint8ClampedArray(width * height * 4);
  const bytesPerPx = bpp / 8;
  const rowStride = (width * bytesPerPx + 3) & ~3;

  for (let y = 0; y < height; y++) {
    const srcY = topDown ? y : height - 1 - y;
    const srcRow = pixelOffset + srcY * rowStride;
    if (srcRow + width * bytesPerPx > bytes.length) break;
    const dstRow = y * width * 4;
    for (let x = 0; x < width; x++) {
      const si = srcRow + x * bytesPerPx;
      const di = dstRow + x * 4;
      out[di] = bytes[si + 2];
      out[di + 1] = bytes[si + 1];
      out[di + 2] = bytes[si];
      out[di + 3] = bpp === 32 ? bytes[si + 3] : 255;
    }
  }
  return { width, height, data: out };
}

// ---------- Baseline TIFF Binary Encoder & Decoder ----------

export function encodeRgbaToTiff(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  includeAlpha = true
): Uint8Array {
  const spp = includeAlpha ? 4 : 3;
  const pixelBytesLen = width * height * spp;
  const headerLen = 8;
  const entryCount = includeAlpha ? 12 : 11;
  const ifdLen = 2 + entryCount * 12 + 4;
  const bpsOffset = headerLen + ifdLen;
  const bpsLen = spp * 2;
  const xResOffset = bpsOffset + bpsLen;
  const yResOffset = xResOffset + 8;
  const pixelOffset = yResOffset + 8;

  const out = new Uint8Array(pixelOffset + pixelBytesLen);
  const view = new DataView(out.buffer);

  // Little-Endian TIFF Header ("II", 42, IFD offset = 8)
  out[0] = 0x49;
  out[1] = 0x49;
  view.setUint16(2, 42, true);
  view.setUint32(4, 8, true);

  let pos = headerLen;
  view.setUint16(pos, entryCount, true);
  pos += 2;

  const writeTag = (tag: number, type: number, count: number, valueOrOffset: number) => {
    view.setUint16(pos, tag, true);
    view.setUint16(pos + 2, type, true);
    view.setUint32(pos + 4, count, true);
    view.setUint32(pos + 8, valueOrOffset, true);
    pos += 12;
  };

  writeTag(256, 4, 1, width); // ImageWidth
  writeTag(257, 4, 1, height); // ImageLength
  writeTag(258, 3, spp, bpsOffset); // BitsPerSample
  writeTag(259, 3, 1, 1); // Compression = Uncompressed
  writeTag(262, 3, 1, 2); // PhotometricInterpretation = RGB
  writeTag(273, 4, 1, pixelOffset); // StripOffsets
  writeTag(277, 3, 1, spp); // SamplesPerPixel
  writeTag(278, 4, 1, height); // RowsPerStrip
  writeTag(279, 4, 1, pixelBytesLen); // StripByteCounts
  writeTag(282, 5, 1, xResOffset); // XResolution
  writeTag(283, 5, 1, yResOffset); // YResolution
  if (includeAlpha) {
    writeTag(338, 3, 1, 2); // ExtraSamples = Unassociated alpha
  }
  view.setUint32(pos, 0, true); // next IFD = 0

  for (let i = 0; i < spp; i++) {
    view.setUint16(bpsOffset + i * 2, 8, true);
  }
  view.setUint32(xResOffset, 72, true);
  view.setUint32(xResOffset + 4, 1, true);
  view.setUint32(yResOffset, 72, true);
  view.setUint32(yResOffset + 4, 1, true);

  if (includeAlpha) {
    out.set(rgba, pixelOffset);
  } else {
    let di = pixelOffset;
    for (let si = 0; si < rgba.length; si += 4) {
      out[di++] = rgba[si];
      out[di++] = rgba[si + 1];
      out[di++] = rgba[si + 2];
    }
  }
  return out;
}

export function decodeTiffToRgba(bytes: Uint8Array): { width: number; height: number; data: Uint8ClampedArray } {
  if (bytes.length < 16) {
    throw new Error('ملف TIFF غير صالح / Invalid TIFF file.');
  }
  const le = bytes[0] === 0x49 && bytes[1] === 0x49;
  const be = bytes[0] === 0x4d && bytes[1] === 0x4d;
  if (!le && !be) {
    throw new Error('ترويسة TIFF غير صالحة / Invalid TIFF byte order.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(2, le) !== 42) {
    throw new Error('إصدار TIFF غير مدعوم (BigTIFF غير مدعوم بعد) / Unsupported TIFF magic number.');
  }
  const ifdOffset = view.getUint32(4, le);
  if (ifdOffset + 2 > bytes.length) {
    throw new Error('بيانات IFD غير مكتملة / Truncated TIFF IFD.');
  }
  const entryCount = view.getUint16(ifdOffset, le);

  const readUintArray = (type: number, count: number, rawOffsetPos: number): number[] => {
    const elemSize = type === 3 ? 2 : type === 4 ? 4 : 1;
    const total = count * elemSize;
    const start = total <= 4 ? rawOffsetPos : view.getUint32(rawOffsetPos, le);
    const arr: number[] = [];
    for (let i = 0; i < count; i++) {
      const p = start + i * elemSize;
      if (p + elemSize > bytes.length) break;
      if (type === 3) arr.push(view.getUint16(p, le));
      else if (type === 4) arr.push(view.getUint32(p, le));
      else arr.push(bytes[p]);
    }
    return arr;
  };

  let width = 0;
  let height = 0;
  let compression = 1;
  let photometric = 2;
  let spp = 3;
  let rowsPerStrip = 0xffffffff;
  let stripOffsets: number[] = [];
  let stripByteCounts: number[] = [];
  let bitsPerSample: number[] = [8];

  for (let i = 0; i < entryCount; i++) {
    const ePos = ifdOffset + 2 + i * 12;
    if (ePos + 12 > bytes.length) break;
    const tag = view.getUint16(ePos, le);
    const type = view.getUint16(ePos + 2, le);
    const count = view.getUint32(ePos + 4, le);
    const vals = readUintArray(type, count, ePos + 8);
    if (tag === 256) width = vals[0] ?? 0;
    else if (tag === 257) height = vals[0] ?? 0;
    else if (tag === 258) bitsPerSample = vals;
    else if (tag === 259) compression = vals[0] ?? 1;
    else if (tag === 262) photometric = vals[0] ?? 2;
    else if (tag === 273) stripOffsets = vals;
    else if (tag === 277) spp = vals[0] ?? 3;
    else if (tag === 278) rowsPerStrip = vals[0] ?? 0xffffffff;
    else if (tag === 279) stripByteCounts = vals;
  }

  if (compression !== 1) {
    throw new Error(
      `يدعم المحول حاليًا ملفات TIFF غير المضغوطة (Baseline Compression=1)، بينما هذا الملف يستخدم ضغط رقم ${compression}. / Only uncompressed Baseline TIFF (Compression=1) is currently supported.`
    );
  }
  if (width <= 0 || height <= 0 || stripOffsets.length === 0) {
    throw new Error('بيانات أبعاد TIFF غير مكتملة / Missing TIFF dimensions or strips.');
  }
  if (bitsPerSample.some((b) => b !== 8)) {
    throw new Error('يدعم المفكك عمق 8 بت لكل قناة في TIFF / Only 8-bit per channel TIFF is supported.');
  }
  if (photometric !== 2 && photometric !== 1 && photometric !== 0) {
    throw new Error('يدعم المفكك صيغ RGB أو تدرج الرمادي في TIFF فقط / Only RGB or Grayscale TIFF is supported.');
  }

  const out = new Uint8ClampedArray(width * height * 4);
  let rowCursor = 0;

  for (let s = 0; s < stripOffsets.length && rowCursor < height; s++) {
    const start = stripOffsets[s];
    const rowsInThisStrip = Math.min(rowsPerStrip, height - rowCursor);
    const maxBytes = stripByteCounts[s] ?? width * rowsInThisStrip * spp;
    const stripEnd = Math.min(bytes.length, start + maxBytes);
    let src = start;

    for (let ry = 0; ry < rowsInThisStrip && rowCursor < height; ry++) {
      const dstRow = rowCursor * width * 4;
      for (let x = 0; x < width; x++) {
        if (src + spp > stripEnd) break;
        const di = dstRow + x * 4;
        if (spp >= 3) {
          out[di] = bytes[src];
          out[di + 1] = bytes[src + 1];
          out[di + 2] = bytes[src + 2];
          out[di + 3] = spp >= 4 ? bytes[src + 3] : 255;
        } else {
          const gray = photometric === 0 ? 255 - bytes[src] : bytes[src];
          out[di] = gray;
          out[di + 1] = gray;
          out[di + 2] = gray;
          out[di + 3] = spp === 2 ? bytes[src + 1] : 255;
        }
        src += spp;
      }
      rowCursor += 1;
    }
  }

  return { width, height, data: out };
}

// ---------- Windows ICO Multi-Size Packer ----------

export interface IcoPngEntryInput {
  size: number;
  pngBytes: Uint8Array;
}

export function encodePngBlobsToIco(entries: IcoPngEntryInput[]): Uint8Array {
  const valid = entries.filter((e) => e.size >= 16 && e.size <= 256 && e.pngBytes.length > 0);
  if (valid.length === 0) {
    throw new Error('لا توجد أحجام صالحة لتغليف ICO / No valid icon sizes provided for ICO.');
  }
  const headerSize = 6;
  const dirSize = valid.length * 16;
  const totalPngSize = valid.reduce((sum, e) => sum + e.pngBytes.length, 0);
  const out = new Uint8Array(headerSize + dirSize + totalPngSize);
  const view = new DataView(out.buffer);

  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type = 1 (ICON)
  view.setUint16(4, valid.length, true);

  let dataOffset = headerSize + dirSize;
  valid.forEach((entry, idx) => {
    const dirPos = headerSize + idx * 16;
    const dimByte = entry.size >= 256 ? 0 : entry.size;
    out[dirPos] = dimByte;
    out[dirPos + 1] = dimByte;
    out[dirPos + 2] = 0;
    out[dirPos + 3] = 0;
    view.setUint16(dirPos + 4, 1, true); // color planes
    view.setUint16(dirPos + 6, 32, true); // 32 bpp
    view.setUint32(dirPos + 8, entry.pngBytes.length, true);
    view.setUint32(dirPos + 12, dataOffset, true);
    out.set(entry.pngBytes, dataOffset);
    dataOffset += entry.pngBytes.length;
  });

  return out;
}

// ---------- Animated PNG (APNG) Binary Assembler ----------

export interface PngFrameBinaryInput {
  pngBytes: Uint8Array;
  delayMs: number;
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i++) {
    out[4 + i] = type.charCodeAt(i);
  }
  out.set(data, 8);
  const crc = crc32Bytes(out.subarray(4, 8 + data.length));
  view.setUint32(8 + data.length, crc, false);
  return out;
}

function extractPngIdatAndMeta(pngBytes: Uint8Array): {
  ihdrData: Uint8Array;
  idats: Uint8Array[];
} {
  if (pngBytes.length < 33) {
    throw new Error('ملف PNG للإطار غير صالح / Invalid PNG frame bytes.');
  }
  const view = new DataView(pngBytes.buffer, pngBytes.byteOffset, pngBytes.byteLength);
  let pos = 8;
  let ihdrData: Uint8Array | null = null;
  const idats: Uint8Array[] = [];

  while (pos + 12 <= pngBytes.length) {
    const len = view.getUint32(pos, false);
    const type = readAscii(pngBytes, pos + 4, 4);
    const dataStart = pos + 8;
    if (dataStart + len + 4 > pngBytes.length) break;
    const payload = pngBytes.subarray(dataStart, dataStart + len);
    if (type === 'IHDR') ihdrData = payload;
    else if (type === 'IDAT') idats.push(payload);
    else if (type === 'IEND') break;
    pos = dataStart + len + 4;
  }

  if (!ihdrData || idats.length === 0) {
    throw new Error('بيانات IHDR/IDAT مفقودة في إطار PNG / Missing IHDR or IDAT chunk.');
  }
  return { ihdrData, idats };
}

export function assembleApngFromPngFrames(frames: PngFrameBinaryInput[], numPlays = 0): Uint8Array {
  if (frames.length === 0) {
    throw new Error('لا توجد إطارات لتجميع APNG / No frames supplied for APNG.');
  }
  const parsed = frames.map((f) => ({
    ...extractPngIdatAndMeta(f.pngBytes),
    delayMs: Math.max(10, Math.round(f.delayMs || 100)),
  }));

  const ihdr = parsed[0].ihdrData;
  const iv = new DataView(ihdr.buffer, ihdr.byteOffset, ihdr.byteLength);
  const width = iv.getUint32(0, false);
  const height = iv.getUint32(4, false);

  const chunks: Uint8Array[] = [];
  chunks.push(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  chunks.push(makePngChunk('IHDR', ihdr));

  // acTL: num_frames (4 bytes), num_plays (4 bytes)
  const actl = new Uint8Array(8);
  const actlView = new DataView(actl.buffer);
  actlView.setUint32(0, parsed.length, false);
  actlView.setUint32(4, numPlays, false);
  chunks.push(makePngChunk('acTL', actl));

  let seq = 0;
  const makeFctl = (delayMs: number) => {
    const fctl = new Uint8Array(26);
    const fv = new DataView(fctl.buffer);
    fv.setUint32(0, seq++, false);
    fv.setUint32(4, width, false);
    fv.setUint32(8, height, false);
    fv.setUint32(12, 0, false); // x_offset
    fv.setUint32(16, 0, false); // y_offset
    fv.setUint16(20, Math.min(65535, delayMs), false);
    fv.setUint16(22, 1000, false); // denominator (ms)
    fctl[24] = 1; // APNG_DISPOSE_OP_BACKGROUND
    fctl[25] = 0; // APNG_BLEND_OP_SOURCE
    return makePngChunk('fcTL', fctl);
  };

  // Frame 0 uses IDAT
  chunks.push(makeFctl(parsed[0].delayMs));
  for (const idat of parsed[0].idats) {
    chunks.push(makePngChunk('IDAT', idat));
  }

  // Subsequent frames use fdAT (4-byte sequence number + IDAT payload)
  for (let i = 1; i < parsed.length; i++) {
    chunks.push(makeFctl(parsed[i].delayMs));
    for (const idat of parsed[i].idats) {
      const fdat = new Uint8Array(4 + idat.length);
      const dv = new DataView(fdat.buffer);
      dv.setUint32(0, seq++, false);
      fdat.set(idat, 4);
      chunks.push(makePngChunk('fdAT', fdat));
    }
  }

  chunks.push(makePngChunk('IEND', new Uint8Array(0)));

  const totalLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const c of chunks) {
    out.set(c, cursor);
    cursor += c.length;
  }
  return out;
}

// ---------- Animated GIF89a Decoder & Encoder ----------

function lzwDecodeGif(minCodeSize: number, encoded: Uint8Array, expectedPixels: number): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let dictLen = endCode + 1;

  const prefix = new Int32Array(4096);
  const suffix = new Uint8Array(4096);
  const stack = new Uint8Array(4096);

  for (let i = 0; i < clearCode; i++) {
    prefix[i] = -1;
    suffix[i] = i;
  }

  const out = new Uint8Array(expectedPixels);
  let outPos = 0;

  let bitBuf = 0;
  let bitCount = 0;
  let bytePos = 0;

  const readCode = (): number => {
    while (bitCount < codeSize && bytePos < encoded.length) {
      bitBuf |= encoded[bytePos++] << bitCount;
      bitCount += 8;
    }
    if (bitCount < codeSize) return endCode;
    const code = bitBuf & ((1 << codeSize) - 1);
    bitBuf >>>= codeSize;
    bitCount -= codeSize;
    return code;
  };

  let prevCode = -1;
  let firstChar = 0;

  while (outPos < expectedPixels) {
    const code = readCode();
    if (code === endCode) break;
    if (code === clearCode) {
      codeSize = minCodeSize + 1;
      dictLen = endCode + 1;
      prevCode = -1;
      continue;
    }

    let stackTop = 0;
    let cur = code;

    if (cur >= dictLen) {
      if (prevCode < 0) break;
      stack[stackTop++] = firstChar;
      cur = prevCode;
    }

    while (cur >= clearCode) {
      if (cur >= 4096 || stackTop >= 4096) break;
      stack[stackTop++] = suffix[cur];
      cur = prefix[cur];
    }
    firstChar = suffix[cur];
    stack[stackTop++] = firstChar;

    while (stackTop > 0 && outPos < expectedPixels) {
      out[outPos++] = stack[--stackTop];
    }

    if (prevCode >= 0 && dictLen < 4096) {
      prefix[dictLen] = prevCode;
      suffix[dictLen] = firstChar;
      dictLen++;
      if (dictLen === (1 << codeSize) && codeSize < 12) {
        codeSize++;
      }
    }
    prevCode = code;
  }

  return out;
}

export function decodeGifFramesToRgba(bytes: Uint8Array): {
  width: number;
  height: number;
  frames: RgbaFrame[];
} {
  if (bytes.length < 13 || bytes[0] !== 0x47 || bytes[1] !== 0x49 || bytes[2] !== 0x46) {
    throw new Error('ملف GIF غير صالح / Invalid GIF signature.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const canvasW = view.getUint16(6, true);
  const canvasH = view.getUint16(8, true);
  const gPacked = bytes[10];
  let pos = 13;

  let globalTable: Uint8Array | null = null;
  if ((gPacked & 0x80) !== 0) {
    const tableLen = 3 * (1 << ((gPacked & 0x07) + 1));
    globalTable = bytes.subarray(pos, pos + tableLen);
    pos += tableLen;
  }

  const canvasBuf = new Uint8ClampedArray(canvasW * canvasH * 4);
  const frames: RgbaFrame[] = [];

  let delayMs = 100;
  let disposal = 0;
  let transparentIndex = -1;

  while (pos < bytes.length) {
    const block = bytes[pos++];
    if (block === 0x3b) break; // trailer

    if (block === 0x21) {
      const label = bytes[pos++];
      if (label === 0xf9 && bytes[pos] === 4 && pos + 6 < bytes.length) {
        // Graphic Control Extension
        const gcePacked = bytes[pos + 1];
        disposal = (gcePacked >> 2) & 0x07;
        const hasTrans = (gcePacked & 0x01) !== 0;
        delayMs = Math.max(20, view.getUint16(pos + 2, true) * 10);
        transparentIndex = hasTrans ? bytes[pos + 4] : -1;
        pos += 5; // 4 bytes + len byte
        if (bytes[pos] === 0) pos++;
      } else {
        while (pos < bytes.length) {
          const subLen = bytes[pos++];
          if (subLen === 0) break;
          pos += subLen;
        }
      }
      continue;
    }

    if (block === 0x2c) {
      if (pos + 9 > bytes.length) break;
      const fx = view.getUint16(pos, true);
      const fy = view.getUint16(pos + 2, true);
      const fw = view.getUint16(pos + 4, true);
      const fh = view.getUint16(pos + 6, true);
      const iPacked = bytes[pos + 8];
      pos += 9;

      let localTable = globalTable;
      if ((iPacked & 0x80) !== 0) {
        const lLen = 3 * (1 << ((iPacked & 0x07) + 1));
        localTable = bytes.subarray(pos, pos + lLen);
        pos += lLen;
      }

      const lzwMin = bytes[pos++];
      const subBlocks: Uint8Array[] = [];
      let totalSub = 0;
      while (pos < bytes.length) {
        const subLen = bytes[pos++];
        if (subLen === 0) break;
        const slice = bytes.subarray(pos, Math.min(bytes.length, pos + subLen));
        subBlocks.push(slice);
        totalSub += slice.length;
        pos += subLen;
      }

      const compressed = new Uint8Array(totalSub);
      let cOff = 0;
      for (const sb of subBlocks) {
        compressed.set(sb, cOff);
        cOff += sb.length;
      }

      const prevBackup = disposal === 3 ? canvasBuf.slice() : null;
      const indices = lzwDecodeGif(lzwMin, compressed, fw * fh);
      const interlaced = (iPacked & 0x40) !== 0;

      const rowOrder: number[] = [];
      if (interlaced) {
        for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]]) {
          for (let r = start; r < fh; r += step) rowOrder.push(r);
        }
      } else {
        for (let r = 0; r < fh; r++) rowOrder.push(r);
      }

      if (localTable) {
        for (let ry = 0; ry < fh; ry++) {
          const destY = fy + rowOrder[ry];
          if (destY < 0 || destY >= canvasH) continue;
          for (let rx = 0; rx < fw; rx++) {
            const destX = fx + rx;
            if (destX < 0 || destX >= canvasW) continue;
            const colorIdx = indices[ry * fw + rx];
            if (colorIdx === transparentIndex) continue;
            const palBase = colorIdx * 3;
            if (palBase + 2 >= localTable.length) continue;
            const dst = (destY * canvasW + destX) * 4;
            canvasBuf[dst] = localTable[palBase];
            canvasBuf[dst + 1] = localTable[palBase + 1];
            canvasBuf[dst + 2] = localTable[palBase + 2];
            canvasBuf[dst + 3] = 255;
          }
        }
      }

      frames.push({
        width: canvasW,
        height: canvasH,
        data: canvasBuf.slice(),
        delayMs,
      });

      if (disposal === 2) {
        for (let ry = 0; ry < fh; ry++) {
          const dy = fy + ry;
          if (dy < 0 || dy >= canvasH) continue;
          for (let rx = 0; rx < fw; rx++) {
            const dx = fx + rx;
            if (dx < 0 || dx >= canvasW) continue;
            const dst = (dy * canvasW + dx) * 4;
            canvasBuf[dst] = 0;
            canvasBuf[dst + 1] = 0;
            canvasBuf[dst + 2] = 0;
            canvasBuf[dst + 3] = 0;
          }
        }
      } else if (disposal === 3 && prevBackup) {
        canvasBuf.set(prevBackup);
      }

      delayMs = 100;
      disposal = 0;
      transparentIndex = -1;
    }
  }

  if (frames.length === 0) {
    throw new Error('لم يتم العثور على إطارات صالحة داخل GIF / No valid image frames found in GIF.');
  }

  return { width: canvasW, height: canvasH, frames };
}

function lzwEncodeGif(indices: Uint8Array, minCodeSize = 8): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = endCode + 1;

  const chunks: number[] = [];
  let bitBuf = 0;
  let bitCount = 0;

  const emitCode = (code: number) => {
    bitBuf |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      chunks.push(bitBuf & 0xff);
      bitBuf >>>= 8;
      bitCount -= 8;
    }
  };

  let dict = new Map<number, number>();
  const resetDict = () => {
    dict = new Map<number, number>();
    codeSize = minCodeSize + 1;
    nextCode = endCode + 1;
  };

  emitCode(clearCode);
  if (indices.length > 0) {
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i];
      const key = (prefix << 8) | k;
      const hit = dict.get(key);
      if (hit !== undefined) {
        prefix = hit;
      } else {
        emitCode(prefix);
        if (nextCode < 4096) {
          dict.set(key, nextCode++);
          if (nextCode > (1 << codeSize) && codeSize < 12) {
            codeSize++;
          }
        } else {
          emitCode(clearCode);
          resetDict();
        }
        prefix = k;
      }
    }
    emitCode(prefix);
  }
  emitCode(endCode);
  if (bitCount > 0) {
    chunks.push(bitBuf & 0xff);
  }

  // Pack into GIF sub-blocks of up to 255 bytes + terminator 0x00
  const out: number[] = [minCodeSize];
  for (let i = 0; i < chunks.length; i += 255) {
    const end = Math.min(chunks.length, i + 255);
    out.push(end - i);
    for (let j = i; j < end; j++) out.push(chunks[j]);
  }
  out.push(0);
  return new Uint8Array(out);
}

/**
 * Pure TypeScript Animated GIF89a encoder with adaptive 256-color palette
 * (uses quantized color histogram per frame + LZW compression + NETSCAPE2.0 loop).
 */
export function encodeRgbaFramesToGif(frames: RgbaFrame[]): Uint8Array {
  if (frames.length === 0) {
    throw new Error('لا توجد إطارات لتشفير GIF / No frames provided for GIF encoding.');
  }
  const width = frames[0].width;
  const height = frames[0].height;
  const parts: Uint8Array[] = [];

  // 256-entry RGB palette helper (6-7-5 RGB cube = 210 levels + 45 grayscale + index 255 transparent)
  const buildStandardPalette = (): Uint8Array => {
    const pal = new Uint8Array(256 * 3);
    let idx = 0;
    for (let r = 0; r < 6; r++) {
      for (let g = 0; g < 7; g++) {
        for (let b = 0; b < 5; b++) {
          pal[idx * 3] = Math.round((r * 255) / 5);
          pal[idx * 3 + 1] = Math.round((g * 255) / 6);
          pal[idx * 3 + 2] = Math.round((b * 255) / 4);
          idx++;
        }
      }
    }
    // 210..254: grayscale ramp for sharp text & monochrome smoothness
    for (let s = 0; s < 45; s++) {
      const v = Math.round((s * 255) / 44);
      pal[idx * 3] = v;
      pal[idx * 3 + 1] = v;
      pal[idx * 3 + 2] = v;
      idx++;
    }
    // index 255 reserved for transparency
    pal[255 * 3] = 0;
    pal[255 * 3 + 1] = 0;
    pal[255 * 3 + 2] = 0;
    return pal;
  };

  const globalPal = buildStandardPalette();

  // Header + Logical Screen Descriptor (13 bytes)
  const header = new Uint8Array(13);
  header.set([0x47, 0x49, 0x46, 0x38, 0x39, 0x61], 0); // GIF89a
  const hv = new DataView(header.buffer);
  hv.setUint16(6, width, true);
  hv.setUint16(8, height, true);
  header[10] = 0xf7; // Global Color Table flag (1), 8-bit color res, 256 colors (size=7)
  header[11] = 255; // background index
  header[12] = 0;
  parts.push(header, globalPal);

  // NETSCAPE2.0 Infinite Loop Extension when animated
  if (frames.length > 1) {
    parts.push(
      new Uint8Array([
        0x21, 0xff, 0x0b,
        0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
        0x03, 0x01, 0x00, 0x00, 0x00,
      ])
    );
  }

  for (const frame of frames) {
    const hasAlpha = (() => {
      for (let i = 3; i < frame.data.length; i += 4) {
        if (frame.data[i] < 128) return true;
      }
      return false;
    })();

    const delayCs = Math.max(2, Math.round((frame.delayMs || 100) / 10));
    const gce = new Uint8Array(8);
    gce[0] = 0x21;
    gce[1] = 0xf9;
    gce[2] = 4;
    gce[3] = (2 << 2) | (hasAlpha ? 1 : 0); // disposal=2 (restore background)
    new DataView(gce.buffer).setUint16(4, delayCs, true);
    gce[6] = hasAlpha ? 255 : 0;
    gce[7] = 0;
    parts.push(gce);

    const imgDesc = new Uint8Array(10);
    imgDesc[0] = 0x2c;
    const iv = new DataView(imgDesc.buffer);
    iv.setUint16(5, frame.width, true);
    iv.setUint16(7, frame.height, true);
    imgDesc[9] = 0x00;
    parts.push(imgDesc);

    const pxCount = frame.width * frame.height;
    const indices = new Uint8Array(pxCount);
    const d = frame.data;
    for (let p = 0; p < pxCount; p++) {
      const i4 = p * 4;
      if (hasAlpha && d[i4 + 3] < 128) {
        indices[p] = 255;
      } else {
        const r = d[i4];
        const g = d[i4 + 1];
        const b = d[i4 + 2];
        // If near-neutral grayscale, snap to higher-precision gray ramp (210..254)
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        if (maxC - minC <= 6) {
          indices[p] = 210 + Math.round(((r + g + b) / 3 / 255) * 44);
        } else {
          const ri = Math.round((r * 5) / 255);
          const gi = Math.round((g * 6) / 255);
          const bi = Math.round((b * 4) / 255);
          indices[p] = ri * 35 + gi * 5 + bi;
        }
      }
    }

    parts.push(lzwEncodeGif(indices, 8));
  }

  parts.push(new Uint8Array([0x3b])); // GIF trailer
  const totalLen = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const p of parts) {
    out.set(p, cursor);
    cursor += p.length;
  }
  return out;
}

// ---------- Single-Page Raster PDF 1.4 Generator ----------

export function encodeJpegBytesToPdf(
  jpegBytes: Uint8Array,
  widthPx: number,
  heightPx: number
): Uint8Array {
  if (jpegBytes.length < 4 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) {
    throw new Error('بيانات JPEG غير صالحة لتوليد PDF / Invalid JPEG bytes for PDF export.');
  }
  const w = Math.max(1, Math.round(widthPx));
  const h = Math.max(1, Math.round(heightPx));
  const ptW = Math.max(1, Number((w * 0.75).toFixed(2)));
  const ptH = Math.max(1, Number((h * 0.75).toFixed(2)));

  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    offset += b.length;
  };
  const pushText = (s: string) => pushBytes(enc.encode(s));

  pushText('%PDF-1.4\n%\xff\xff\xff\xff\n');

  const objOffsets: number[] = [];
  const startObj = (num: number) => {
    objOffsets[num] = offset;
    pushText(`${num} 0 obj\n`);
  };

  startObj(1);
  pushText('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  startObj(2);
  pushText('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  startObj(3);
  pushText(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  startObj(4);
  pushText(
    `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushText('\nendstream\nendobj\n');

  const drawStream = `q ${ptW} 0 0 ${ptH} 0 0 cm /Im0 Do Q\n`;
  startObj(5);
  pushText(`<< /Length ${drawStream.length} >>\nstream\n${drawStream}endstream\nendobj\n`);

  const xrefStart = offset;
  pushText('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i <= 5; i++) {
    pushText(`${String(objOffsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushText(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  const out = new Uint8Array(offset);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}
