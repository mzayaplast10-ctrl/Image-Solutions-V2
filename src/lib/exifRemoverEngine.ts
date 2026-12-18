export type ExifImageFormat = 'jpeg' | 'png' | 'webp' | 'other';

export interface ExifMetadataField {
  key: string;
  group: 'camera' | 'gps' | 'datetime' | 'author' | 'software' | 'technical' | 'xmp';
  labelAr: string;
  labelEn: string;
  value: string;
  sensitive: boolean;
}

export interface ExifInspectionReport {
  format: ExifImageFormat;
  formatLabel: string;
  byteLength: number;
  hasMetadata: boolean;
  hasExif: boolean;
  hasGps: boolean;
  hasXmp: boolean;
  hasIptc: boolean;
  hasComments: boolean;
  hasIccProfile: boolean;
  orientation?: number;
  segmentCount: number;
  metadataBytesEstimate: number;
  fields: ExifMetadataField[];
}

export interface StripExifOptions {
  stripIccProfile?: boolean;
}

export interface StripExifResult {
  cleanedBytes: Uint8Array;
  originalBytes: number;
  cleanedSizeBytes: number;
  savedBytes: number;
  lossless: boolean;
  removedSegments: string[];
  beforeReport: ExifInspectionReport;
  afterReport: ExifInspectionReport;
}

function readAscii(bytes: Uint8Array, start: number, len: number): string {
  let out = '';
  const end = Math.min(bytes.length, start + len);
  for (let i = start; i < end; i++) {
    const ch = bytes[i];
    if (ch === 0) break;
    if (ch >= 32 && ch <= 126) {
      out += String.fromCharCode(ch);
    }
  }
  return out.trim();
}

function readUtf8Slice(bytes: Uint8Array, start: number, len: number): string {
  const end = Math.min(bytes.length, start + len);
  const slice = bytes.subarray(start, end);
  return new TextDecoder('utf-8', { fatal: false }).decode(slice).replace(/\0+$/, '').trim();
}

export function detectBinaryImageFormat(bytes: Uint8Array): ExifImageFormat {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpeg';
  }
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
    return 'png';
  }
  if (
    bytes.length >= 12 &&
    readAscii(bytes, 0, 4) === 'RIFF' &&
    readAscii(bytes, 8, 4) === 'WEBP'
  ) {
    return 'webp';
  }
  return 'other';
}

function readExifValueString(
  view: DataView,
  bytes: Uint8Array,
  tiffStart: number,
  entryOffset: number,
  littleEndian: boolean
): string {
  const type = view.getUint16(entryOffset + 2, littleEndian);
  const count = view.getUint32(entryOffset + 4, littleEndian);
  const typeSizes: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
  const unitSize = typeSizes[type] ?? 1;
  const totalSize = count * unitSize;
  const valueOffset =
    totalSize <= 4 ? entryOffset + 8 : tiffStart + view.getUint32(entryOffset + 8, littleEndian);

  if (valueOffset < tiffStart || valueOffset + totalSize > bytes.length) {
    return '';
  }

  if (type === 2) {
    return readAscii(bytes, valueOffset, count);
  }
  if (type === 3 && count === 1) {
    return String(view.getUint16(valueOffset, littleEndian));
  }
  if (type === 4 && count === 1) {
    return String(view.getUint32(valueOffset, littleEndian));
  }
  if (type === 5 && count === 1 && valueOffset + 8 <= bytes.length) {
    const num = view.getUint32(valueOffset, littleEndian);
    const den = view.getUint32(valueOffset + 4, littleEndian);
    if (den === 0) return '';
    const val = num / den;
    return Number.isInteger(val) ? String(val) : val.toFixed(2);
  }
  if (type === 10 && count === 1 && valueOffset + 8 <= bytes.length) {
    const num = view.getInt32(valueOffset, littleEndian);
    const den = view.getInt32(valueOffset + 4, littleEndian);
    if (den === 0) return '';
    return (num / den).toFixed(2);
  }
  return '';
}

function readGpsDmsCoordinate(
  view: DataView,
  tiffStart: number,
  entryOffset: number,
  littleEndian: boolean,
  maxBytes: number
): number | null {
  const type = view.getUint16(entryOffset + 2, littleEndian);
  const count = view.getUint32(entryOffset + 4, littleEndian);
  if (type !== 5 || count !== 3) return null;
  const offset = tiffStart + view.getUint32(entryOffset + 8, littleEndian);
  if (offset < tiffStart || offset + 24 > maxBytes) return null;

  const degDen = view.getUint32(offset + 4, littleEndian) || 1;
  const minDen = view.getUint32(offset + 12, littleEndian) || 1;
  const secDen = view.getUint32(offset + 20, littleEndian) || 1;

  const deg = view.getUint32(offset, littleEndian) / degDen;
  const min = view.getUint32(offset + 8, littleEndian) / minDen;
  const sec = view.getUint32(offset + 16, littleEndian) / secDen;

  return deg + min / 60 + sec / 3600;
}

function parseTiffExifBlock(
  bytes: Uint8Array,
  tiffStart: number,
  blockLen: number,
  fields: ExifMetadataField[]
): { hasGps: boolean; orientation?: number } {
  const maxEnd = Math.min(bytes.length, tiffStart + blockLen);
  if (tiffStart + 8 > maxEnd) return { hasGps: false };

  const endianMark = readAscii(bytes, tiffStart, 2);
  if (endianMark !== 'II' && endianMark !== 'MM') return { hasGps: false };
  const littleEndian = endianMark === 'II';

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint16(tiffStart + 2, littleEndian);
  if (magic !== 42) return { hasGps: false };

  const ifd0Rel = view.getUint32(tiffStart + 4, littleEndian);
  const ifd0Pos = tiffStart + ifd0Rel;
  if (ifd0Pos + 2 > maxEnd) return { hasGps: false };

  let exifIfdPos: number | null = null;
  let gpsIfdPos: number | null = null;
  let hasGps = false;
  let orientation: number | undefined;
  const seenKeys = new Set(fields.map((f) => f.key));

  const pushField = (field: ExifMetadataField) => {
    if (!field.value || seenKeys.has(field.key)) return;
    seenKeys.add(field.key);
    fields.push(field);
  };

  const tagMeta: Record<
    number,
    { key: string; group: ExifMetadataField['group']; ar: string; en: string; sensitive: boolean }
  > = {
    0x010f: { key: 'Make', group: 'camera', ar: 'الشركة المصنّعة للكاميرا', en: 'Camera Make', sensitive: true },
    0x0110: { key: 'Model', group: 'camera', ar: 'طراز الكاميرا / الهاتف', en: 'Camera / Device Model', sensitive: true },
    0x0131: { key: 'Software', group: 'software', ar: 'البرنامج أو نظام التشغيل', en: 'Software / OS', sensitive: true },
    0x0132: { key: 'DateTime', group: 'datetime', ar: 'تاريخ التعديل (EXIF)', en: 'Modify Date (EXIF)', sensitive: true },
    0x013b: { key: 'Artist', group: 'author', ar: 'اسم المصوّر / المؤلف', en: 'Artist / Author', sensitive: true },
    0x8298: { key: 'Copyright', group: 'author', ar: 'حقوق الملكية', en: 'Copyright', sensitive: false },
    0x0112: { key: 'Orientation', group: 'technical', ar: 'اتجاه الصورة (Orientation)', en: 'Image Orientation', sensitive: false },
    0x9003: { key: 'DateTimeOriginal', group: 'datetime', ar: 'تاريخ ووقت الالتقاط', en: 'Date/Time Original', sensitive: true },
    0x9004: { key: 'DateTimeDigitized', group: 'datetime', ar: 'تاريخ الرقمنة', en: 'Date Digitized', sensitive: true },
    0x829a: { key: 'ExposureTime', group: 'technical', ar: 'سرعة الغالق', en: 'Exposure Time', sensitive: false },
    0x829d: { key: 'FNumber', group: 'technical', ar: 'فتحة العدسة (f-stop)', en: 'Aperture (f-stop)', sensitive: false },
    0x8827: { key: 'ISO', group: 'technical', ar: 'حساسية الضوء (ISO)', en: 'ISO Speed', sensitive: false },
    0x920a: { key: 'FocalLength', group: 'technical', ar: 'البعد البؤري (mm)', en: 'Focal Length (mm)', sensitive: false },
    0xa431: { key: 'BodySerialNumber', group: 'camera', ar: 'الرقم التسلسلي للكاميرا', en: 'Camera Serial Number', sensitive: true },
    0xa434: { key: 'LensModel', group: 'camera', ar: 'طراز العدسة', en: 'Lens Model', sensitive: true },
  };

  const scanIfd = (ifdPos: number) => {
    if (ifdPos + 2 > maxEnd) return;
    const count = view.getUint16(ifdPos, littleEndian);
    for (let i = 0; i < count; i++) {
      const entryOffset = ifdPos + 2 + i * 12;
      if (entryOffset + 12 > maxEnd) break;
      const tag = view.getUint16(entryOffset, littleEndian);

      if (tag === 0x8769) {
        exifIfdPos = tiffStart + view.getUint32(entryOffset + 8, littleEndian);
        continue;
      }
      if (tag === 0x8825) {
        gpsIfdPos = tiffStart + view.getUint32(entryOffset + 8, littleEndian);
        hasGps = true;
        continue;
      }

      const meta = tagMeta[tag];
      if (!meta) continue;
      const val = readExifValueString(view, bytes, tiffStart, entryOffset, littleEndian);
      if (!val) continue;

      if (tag === 0x0112) {
        const parsedOrient = Number.parseInt(val, 10);
        if (Number.isFinite(parsedOrient)) orientation = parsedOrient;
      }

      pushField({
        key: meta.key,
        group: meta.group,
        labelAr: meta.ar,
        labelEn: meta.en,
        value: val,
        sensitive: meta.sensitive,
      });
    }
  };

  scanIfd(ifd0Pos);
  if (exifIfdPos !== null) {
    scanIfd(exifIfdPos);
  }

  if (gpsIfdPos !== null && gpsIfdPos + 2 <= maxEnd) {
    hasGps = true;
    const gpsCount = view.getUint16(gpsIfdPos, littleEndian);
    let latRef = 'N';
    let lonRef = 'E';
    let latVal: number | null = null;
    let lonVal: number | null = null;

    for (let i = 0; i < gpsCount; i++) {
      const entryOffset = gpsIfdPos + 2 + i * 12;
      if (entryOffset + 12 > maxEnd) break;
      const tag = view.getUint16(entryOffset, littleEndian);
      if (tag === 0x0001) {
        latRef = readExifValueString(view, bytes, tiffStart, entryOffset, littleEndian) || 'N';
      } else if (tag === 0x0002) {
        latVal = readGpsDmsCoordinate(view, tiffStart, entryOffset, littleEndian, maxEnd);
      } else if (tag === 0x0003) {
        lonRef = readExifValueString(view, bytes, tiffStart, entryOffset, littleEndian) || 'E';
      } else if (tag === 0x0004) {
        lonVal = readGpsDmsCoordinate(view, tiffStart, entryOffset, littleEndian, maxEnd);
      }
    }

    if (latVal !== null && lonVal !== null) {
      const signedLat = latRef.toUpperCase() === 'S' ? -latVal : latVal;
      const signedLon = lonRef.toUpperCase() === 'W' ? -lonVal : lonVal;
      pushField({
        key: 'GPSCoordinates',
        group: 'gps',
        labelAr: 'إحداثيات الموقع الجغرافي (GPS)',
        labelEn: 'GPS Location Coordinates',
        value: `${signedLat.toFixed(6)}, ${signedLon.toFixed(6)}`,
        sensitive: true,
      });
    } else {
      pushField({
        key: 'GPSIFD',
        group: 'gps',
        labelAr: 'بيانات موقع جغرافي (GPS IFD)',
        labelEn: 'GPS Metadata Block Present',
        value: 'Present',
        sensitive: true,
      });
    }
  }

  return { hasGps, orientation };
}

export function inspectImageExifMetadata(bytes: Uint8Array): ExifInspectionReport {
  const format = detectBinaryImageFormat(bytes);
  const fields: ExifMetadataField[] = [];
  let hasExif = false;
  let hasGps = false;
  let hasXmp = false;
  let hasIptc = false;
  let hasComments = false;
  let hasIccProfile = false;
  let orientation: number | undefined;
  let segmentCount = 0;
  let metadataBytesEstimate = 0;

  if (format === 'jpeg') {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let pos = 2;
    while (pos + 4 <= bytes.length) {
      if (bytes[pos] !== 0xff) break;
      const marker = bytes[pos + 1];
      if (marker === 0xda || marker === 0xd9) break;
      if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd8)) {
        pos += 2;
        continue;
      }
      const segLen = view.getUint16(pos + 2, false);
      if (segLen < 2 || pos + 2 + segLen > bytes.length) break;
      const dataStart = pos + 4;
      const dataLen = segLen - 2;

      if (marker === 0xe1) {
        const sig6 = readAscii(bytes, dataStart, 6);
        if (sig6 === 'Exif') {
          hasExif = true;
          segmentCount += 1;
          metadataBytesEstimate += segLen + 2;
          const tiffResult = parseTiffExifBlock(bytes, dataStart + 6, dataLen - 6, fields);
          if (tiffResult.hasGps) hasGps = true;
          if (tiffResult.orientation) orientation = tiffResult.orientation;
        } else {
          const header29 = readAscii(bytes, dataStart, 29);
          if (header29.includes('http://ns.adobe.com/xap')) {
            hasXmp = true;
            segmentCount += 1;
            metadataBytesEstimate += segLen + 2;
            fields.push({
              key: `XMP-${segmentCount}`,
              group: 'xmp',
              labelAr: 'حزمة بيانات XMP',
              labelEn: 'Adobe XMP Packet',
              value: `${dataLen} bytes`,
              sensitive: true,
            });
          } else {
            segmentCount += 1;
            metadataBytesEstimate += segLen + 2;
          }
        }
      } else if (marker === 0xe2) {
        const iccHdr = readAscii(bytes, dataStart, 11);
        if (iccHdr === 'ICC_PROFILE') {
          hasIccProfile = true;
          metadataBytesEstimate += segLen + 2;
        }
      } else if (marker === 0xed) {
        hasIptc = true;
        segmentCount += 1;
        metadataBytesEstimate += segLen + 2;
        fields.push({
          key: `IPTC-${segmentCount}`,
          group: 'xmp',
          labelAr: 'بيانات IPTC / Photoshop',
          labelEn: 'IPTC / Photoshop Segment',
          value: `${dataLen} bytes`,
          sensitive: true,
        });
      } else if (marker === 0xfe) {
        hasComments = true;
        segmentCount += 1;
        metadataBytesEstimate += segLen + 2;
        fields.push({
          key: `COM-${segmentCount}`,
          group: 'software',
          labelAr: 'تعليق مدمج (JPEG Comment)',
          labelEn: 'Embedded JPEG Comment',
          value: readUtf8Slice(bytes, dataStart, Math.min(dataLen, 160)) || `${dataLen} bytes`,
          sensitive: true,
        });
      } else if (marker >= 0xe3 && marker <= 0xef) {
        segmentCount += 1;
        metadataBytesEstimate += segLen + 2;
      }

      pos += 2 + segLen;
    }
  } else if (format === 'png') {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let pos = 8;
    while (pos + 12 <= bytes.length) {
      const len = view.getUint32(pos, false);
      const type = readAscii(bytes, pos + 4, 4);
      const dataStart = pos + 8;
      if (dataStart + len + 4 > bytes.length) break;

      if (type === 'eXIf') {
        hasExif = true;
        segmentCount += 1;
        metadataBytesEstimate += len + 12;
        const tiffResult = parseTiffExifBlock(bytes, dataStart, len, fields);
        if (tiffResult.hasGps) hasGps = true;
        if (tiffResult.orientation) orientation = tiffResult.orientation;
      } else if (type === 'tEXt' || type === 'iTXt' || type === 'zTXt') {
        hasComments = true;
        segmentCount += 1;
        metadataBytesEstimate += len + 12;
        const snippet = readUtf8Slice(bytes, dataStart, Math.min(len, 160));
        if (snippet.toLowerCase().includes('xmp')) {
          hasXmp = true;
        }
        fields.push({
          key: `PNG-${type}-${segmentCount}`,
          group: 'xmp',
          labelAr: `حقل نصي (${type})`,
          labelEn: `PNG Text Chunk (${type})`,
          value: snippet || `${len} bytes`,
          sensitive: true,
        });
      } else if (type === 'tIME') {
        hasComments = true;
        segmentCount += 1;
        metadataBytesEstimate += len + 12;
        if (len >= 7) {
          const year = view.getUint16(dataStart, false);
          const month = bytes[dataStart + 2];
          const day = bytes[dataStart + 3];
          fields.push({
            key: 'PNG-tIME',
            group: 'datetime',
            labelAr: 'تاريخ آخر تعديل (PNG tIME)',
            labelEn: 'PNG Modification Timestamp',
            value: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
            sensitive: true,
          });
        }
      } else if (type === 'iCCP') {
        hasIccProfile = true;
      } else if (type === 'IEND') {
        break;
      }

      pos = dataStart + len + 4;
    }
  } else if (format === 'webp') {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let pos = 12;
    while (pos + 8 <= bytes.length) {
      const fourCc = readAscii(bytes, pos, 4);
      const chunkLen = view.getUint32(pos + 4, true);
      const dataStart = pos + 8;
      const paddedLen = chunkLen + (chunkLen % 2);
      if (dataStart + chunkLen > bytes.length) break;

      if (fourCc === 'EXIF') {
        hasExif = true;
        segmentCount += 1;
        metadataBytesEstimate += 8 + paddedLen;
        const offsetInChunk = readAscii(bytes, dataStart, 6) === 'Exif' ? 6 : 0;
        const tiffResult = parseTiffExifBlock(
          bytes,
          dataStart + offsetInChunk,
          chunkLen - offsetInChunk,
          fields
        );
        if (tiffResult.hasGps) hasGps = true;
        if (tiffResult.orientation) orientation = tiffResult.orientation;
      } else if (fourCc === 'XMP') {
        hasXmp = true;
        segmentCount += 1;
        metadataBytesEstimate += 8 + paddedLen;
        fields.push({
          key: 'WebP-XMP',
          group: 'xmp',
          labelAr: 'حزمة XMP في WebP',
          labelEn: 'WebP XMP Metadata',
          value: `${chunkLen} bytes`,
          sensitive: true,
        });
      } else if (fourCc === 'ICCP') {
        hasIccProfile = true;
      }

      pos = dataStart + paddedLen;
    }
  }

  const hasMetadata = hasExif || hasGps || hasXmp || hasIptc || hasComments || segmentCount > 0;
  const formatLabels: Record<ExifImageFormat, string> = {
    jpeg: 'JPEG',
    png: 'PNG',
    webp: 'WebP',
    other: 'Image',
  };

  return {
    format,
    formatLabel: formatLabels[format],
    byteLength: bytes.length,
    hasMetadata,
    hasExif,
    hasGps,
    hasXmp,
    hasIptc,
    hasComments,
    hasIccProfile,
    orientation,
    segmentCount,
    metadataBytesEstimate,
    fields,
  };
}

function stripJpegMetadataLossless(bytes: Uint8Array, stripIccProfile: boolean): {
  cleanedBytes: Uint8Array;
  removedSegments: string[];
} {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: Uint8Array[] = [bytes.subarray(0, 2)];
  const removed = new Set<string>();
  let pos = 2;

  while (pos + 2 <= bytes.length) {
    if (bytes[pos] !== 0xff) {
      chunks.push(bytes.subarray(pos));
      break;
    }
    const marker = bytes[pos + 1];
    if (marker === 0xda) {
      chunks.push(bytes.subarray(pos));
      break;
    }
    if (marker === 0xd9) {
      chunks.push(bytes.subarray(pos, pos + 2));
      break;
    }
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd8)) {
      chunks.push(bytes.subarray(pos, pos + 2));
      pos += 2;
      continue;
    }
    if (pos + 4 > bytes.length) {
      chunks.push(bytes.subarray(pos));
      break;
    }

    const segLen = view.getUint16(pos + 2, false);
    const totalLen = 2 + segLen;
    if (segLen < 2 || pos + totalLen > bytes.length) {
      chunks.push(bytes.subarray(pos));
      break;
    }

    const dataStart = pos + 4;
    let shouldDrop = false;

    if (marker === 0xe1) {
      shouldDrop = true;
      const sig6 = readAscii(bytes, dataStart, 6);
      removed.add(sig6 === 'Exif' ? 'EXIF (APP1)' : 'XMP / APP1');
    } else if (marker === 0xe2) {
      const isIcc = readAscii(bytes, dataStart, 11) === 'ICC_PROFILE';
      if (isIcc && stripIccProfile) {
        shouldDrop = true;
        removed.add('ICC Color Profile');
      } else if (!isIcc) {
        shouldDrop = true;
        removed.add('APP2');
      }
    } else if (marker === 0xed) {
      shouldDrop = true;
      removed.add('IPTC / Photoshop (APP13)');
    } else if (marker === 0xfe) {
      shouldDrop = true;
      removed.add('JPEG Comment (COM)');
    } else if (marker >= 0xe3 && marker <= 0xef) {
      shouldDrop = true;
      removed.add(`APP${marker - 0xe0}`);
    }

    if (!shouldDrop) {
      chunks.push(bytes.subarray(pos, pos + totalLen));
    }

    pos += totalLen;
  }

  const totalOut = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalOut);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return { cleanedBytes: out, removedSegments: Array.from(removed) };
}

function stripPngMetadataLossless(bytes: Uint8Array, stripIccProfile: boolean): {
  cleanedBytes: Uint8Array;
  removedSegments: string[];
} {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: Uint8Array[] = [bytes.subarray(0, 8)];
  const removed = new Set<string>();
  const dropTypes = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME']);
  if (stripIccProfile) {
    dropTypes.add('iCCP');
  }

  let pos = 8;
  while (pos + 12 <= bytes.length) {
    const len = view.getUint32(pos, false);
    const type = readAscii(bytes, pos + 4, 4);
    const totalChunk = 12 + len;
    if (pos + totalChunk > bytes.length) {
      chunks.push(bytes.subarray(pos));
      break;
    }

    if (dropTypes.has(type)) {
      removed.add(`PNG ${type}`);
    } else {
      chunks.push(bytes.subarray(pos, pos + totalChunk));
    }

    pos += totalChunk;
    if (type === 'IEND') break;
  }

  const totalOut = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalOut);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return { cleanedBytes: out, removedSegments: Array.from(removed) };
}

function stripWebpMetadataLossless(bytes: Uint8Array, stripIccProfile: boolean): {
  cleanedBytes: Uint8Array;
  removedSegments: string[];
} {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const keptChunks: Uint8Array[] = [];
  const removed = new Set<string>();
  const dropFourCc = new Set(['EXIF', 'XMP']);
  if (stripIccProfile) {
    dropFourCc.add('ICCP');
  }

  let pos = 12;
  let vp8xChunkIndex = -1;
  while (pos + 8 <= bytes.length) {
    const fourCc = readAscii(bytes, pos, 4);
    const chunkLen = view.getUint32(pos + 4, true);
    const paddedLen = chunkLen + (chunkLen % 2);
    const totalChunk = 8 + paddedLen;
    if (pos + 8 + chunkLen > bytes.length) {
      keptChunks.push(bytes.subarray(pos));
      break;
    }

    if (dropFourCc.has(fourCc)) {
      removed.add(`WebP ${fourCc}`);
    } else {
      const copy = bytes.slice(pos, Math.min(bytes.length, pos + totalChunk));
      if (fourCc === 'VP8X' && copy.length >= 12) {
        vp8xChunkIndex = keptChunks.length;
      }
      keptChunks.push(copy);
    }

    pos += totalChunk;
  }

  if (vp8xChunkIndex >= 0 && keptChunks[vp8xChunkIndex].length >= 12) {
    let mask = ~(0x08 | 0x04);
    if (stripIccProfile) mask &= ~0x20;
    keptChunks[vp8xChunkIndex][8] = keptChunks[vp8xChunkIndex][8] & mask;
  }

  const payloadLen = keptChunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(12 + payloadLen);
  out.set(bytes.subarray(0, 12), 0);
  const outView = new DataView(out.buffer, out.byteOffset, out.byteLength);
  outView.setUint32(4, 4 + payloadLen, true);
  let offset = 12;
  for (const chunk of keptChunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }

  return { cleanedBytes: out, removedSegments: Array.from(removed) };
}

/**
 * Strips EXIF, GPS, XMP, IPTC, and comment metadata losslessly for JPEG, PNG, and WebP.
 */
export function stripImageMetadataLossless(
  bytes: Uint8Array,
  options: StripExifOptions = {}
): StripExifResult {
  const stripIccProfile = options.stripIccProfile ?? false;
  const beforeReport = inspectImageExifMetadata(bytes);

  let cleanedBytes = bytes;
  let removedSegments: string[] = [];
  let lossless = false;

  if (beforeReport.format === 'jpeg') {
    const res = stripJpegMetadataLossless(bytes, stripIccProfile);
    cleanedBytes = res.cleanedBytes;
    removedSegments = res.removedSegments;
    lossless = true;
  } else if (beforeReport.format === 'png') {
    const res = stripPngMetadataLossless(bytes, stripIccProfile);
    cleanedBytes = res.cleanedBytes;
    removedSegments = res.removedSegments;
    lossless = true;
  } else if (beforeReport.format === 'webp') {
    const res = stripWebpMetadataLossless(bytes, stripIccProfile);
    cleanedBytes = res.cleanedBytes;
    removedSegments = res.removedSegments;
    lossless = true;
  }

  const afterReport = inspectImageExifMetadata(cleanedBytes);

  return {
    cleanedBytes,
    originalBytes: bytes.length,
    cleanedSizeBytes: cleanedBytes.length,
    savedBytes: Math.max(0, bytes.length - cleanedBytes.length),
    lossless,
    removedSegments,
    beforeReport,
    afterReport,
  };
}
