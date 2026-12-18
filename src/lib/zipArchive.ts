export interface ZipEntryInput {
  name: string;
  data: Uint8Array;
  mtime?: Date;
}

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

export function crc32Bytes(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosTimeDate(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, date.getFullYear());
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
  return { dosTime, dosDate };
}

function sanitizeZipEntryName(raw: string): string {
  return raw
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/\.\.\//g, '')
    .replace(/[\x00-\x1f]/g, '') || 'file.bin';
}

/**
 * Pure TypeScript standards-compliant STORE (method 0) ZIP archive builder.
 * Works identically in browsers and Node.js unit tests with zero dependencies.
 */
export function buildZipArchive(entries: ZipEntryInput[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;
  const usedNames = new Map<string, number>();

  for (const entry of entries) {
    let cleanName = sanitizeZipEntryName(entry.name);
    const seen = usedNames.get(cleanName) ?? 0;
    usedNames.set(cleanName, seen + 1);
    if (seen > 0) {
      const dot = cleanName.lastIndexOf('.');
      cleanName =
        dot > 0
          ? `${cleanName.slice(0, dot)}-${seen + 1}${cleanName.slice(dot)}`
          : `${cleanName}-${seen + 1}`;
    }

    const nameBytes = encoder.encode(cleanName);
    const crc = crc32Bytes(entry.data);
    const size = entry.data.byteLength >>> 0;
    const { dosTime, dosDate } = toDosTimeDate(entry.mtime ?? new Date());

    // Local File Header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed 2.0
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // STORE compression
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, entry.data);

    // Central Directory Header (46 bytes + name)
    const cdHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8
    cv.setUint16(10, 0, true); // STORE
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset >>> 0, true);
    cdHeader.set(nameBytes, 46);

    centralParts.push(cdHeader);
    offset += localHeader.length + entry.data.length;
  }

  const centralSize = centralParts.reduce((acc, part) => acc + part.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize >>> 0, true);
  ev.setUint32(16, offset >>> 0, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const part of localParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  out.set(eocd, cursor);
  return out;
}

export function buildZipBlob(entries: ZipEntryInput[]): Blob {
  const bytes = buildZipArchive(entries);
  return new Blob([bytes.slice().buffer], { type: 'application/zip' });
}

/**
 * Pure TypeScript standards-compliant STORE (method 0) ZIP archive reader.
 * Validates EOCD, Central Directory, Local Headers, and CRC-32 integrity.
 */
export function parseZipArchive(zipBytes: Uint8Array): Map<string, Uint8Array> {
  if (zipBytes.length < 22) {
    throw new Error('ملف الأرشيف قصير جدًا أو تالف / Archive file is too small or corrupted.');
  }

  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  const minOffset = Math.max(0, zipBytes.length - 65557);
  let eocdOffset = -1;
  for (let i = zipBytes.length - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset < 0) {
    throw new Error('بنية ZIP غير صالحة (EOCD مفقود) / Invalid ZIP container (missing EOCD).');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdSize = view.getUint32(eocdOffset + 12, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  if (cdOffset + cdSize > zipBytes.length) {
    throw new Error('جدول الملفات المركزي في ZIP غير مكتمل / Truncated ZIP Central Directory.');
  }

  const decoder = new TextDecoder('utf-8');
  const out = new Map<string, Uint8Array>();
  let cursor = cdOffset;

  for (let idx = 0; idx < totalEntries; idx++) {
    if (cursor + 46 > zipBytes.length || view.getUint32(cursor, true) !== 0x02014b50) {
      throw new Error('ترويسة ملف غير صالحة داخل الأرشيف / Invalid Central Directory header in ZIP.');
    }

    const method = view.getUint16(cursor + 10, true);
    const expectedCrc = view.getUint32(cursor + 16, true);
    const compSize = view.getUint32(cursor + 20, true);
    const uncompSize = view.getUint32(cursor + 24, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);

    const rawName = decoder.decode(zipBytes.subarray(cursor + 46, cursor + 46 + nameLen));
    cursor += 46 + nameLen + extraLen + commentLen;

    if (rawName.endsWith('/')) continue;

    if (method !== 0) {
      throw new Error(
        `يستخدم الملف (${rawName}) ضغطًا رقم ${method} غير مدعوم؛ استخدم حزمة .madyproject أصلية غير مضغوطة (STORE). / Unsupported ZIP compression method ${method} for ${rawName}.`
      );
    }

    if (
      localHeaderOffset + 30 > zipBytes.length ||
      view.getUint32(localHeaderOffset, true) !== 0x04034b50
    ) {
      throw new Error(`بيانات الملف المحلي تالفة (${rawName}) / Corrupt ZIP local header for ${rawName}.`);
    }

    const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
    const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
    const dataEnd = dataStart + compSize;

    if (dataEnd > zipBytes.length || compSize !== uncompSize) {
      throw new Error(`حجم بيانات الملف غير متطابق (${rawName}) / Truncated ZIP payload for ${rawName}.`);
    }

    const payload = zipBytes.slice(dataStart, dataEnd);
    const actualCrc = crc32Bytes(payload);
    if (actualCrc !== expectedCrc) {
      throw new Error(`فشل فحص سلامة CRC للملف (${rawName}) / CRC mismatch for ${rawName}.`);
    }

    const cleanName = sanitizeZipEntryName(rawName);
    out.set(cleanName, payload);
  }

  return out;
}
