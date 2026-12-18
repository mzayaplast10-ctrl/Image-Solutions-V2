import JSZip from 'jszip';
import { containsArabicText } from './pdfExtractEngine.ts';
import { sanitizeHtmlForPdfConversion } from './pdfOfficeEngine.ts';
import { convertTextOrMarkdownToHtml, type FileConversionAlert } from './fileSimpleEngine.ts';
import {
  attemptMojibakeRepair,
  cleanUnicodeExtractedText,
  decodeTextBytesSmart,
  detectScriptsInText,
  type SmartDecodedTextResult,
} from './multilingualTextEngine.ts';

export type FileStage3Mode = 'archive-manager' | 'epub-converter' | 'data-formats';

// ============================================================================
// PART 1: ARCHIVE MANAGER ENGINE (ZIP · TAR · TAR.GZ / TGZ · GZIP)
// ============================================================================

export type ArchiveFormatKind = 'zip' | 'tar' | 'tar.gz' | 'gz';
export type ArchiveExportTarget = 'zip' | 'tar' | 'tar.gz';

export interface ArchiveEntryInfo {
  index: number;
  name: string;
  safeName: string;
  isDirectory: boolean;
  size: number;
  compressedSize: number;
  hasUnsafePath: boolean;
  mtimeIso?: string;
  extension: string;
  previewKind: 'text' | 'image' | 'binary' | 'directory';
  textPreview?: string;
  encodingLabel?: string;
  bytes: Uint8Array;
}

export interface ArchiveInspectionResult {
  sourceFormat: ArchiveFormatKind;
  fileName: string;
  totalCompressedBytes: number;
  totalUncompressedBytes: number;
  fileCount: number;
  directoryCount: number;
  unsafePathCount: number;
  suspectedBombRatio: boolean;
  entries: ArchiveEntryInfo[];
  alerts: FileConversionAlert[];
}

export interface ArchivePackResult {
  targetFormat: ArchiveExportTarget;
  outputBytes: Uint8Array;
  outputFileName: string;
  outputMimeType: string;
  entryCount: number;
  totalInputBytes: number;
  alerts: FileConversionAlert[];
}

const MAX_ARCHIVE_OUTPUT_BYTES = 250 * 1024 * 1024;
const MAX_ARCHIVE_ENTRIES = 5000;

interface StreamCtorLike {
  new (format: string): {
    readable: ReadableStream<Uint8Array>;
    writable: WritableStream<Uint8Array>;
  };
}

function getCompressionStreams(): {
  CompressionStream: StreamCtorLike;
  DecompressionStream: StreamCtorLike;
} {
  const g = globalThis as unknown as {
    CompressionStream?: StreamCtorLike;
    DecompressionStream?: StreamCtorLike;
  };
  if (!g.CompressionStream || !g.DecompressionStream) {
    throw new Error(
      'بيئة التشغيل الحالية لا تدعم Web CompressionStream لضغط وفك ضغط GZIP محليًا.'
    );
  }
  return {
    CompressionStream: g.CompressionStream,
    DecompressionStream: g.DecompressionStream,
  };
}

export async function compressGzipBytes(rawBytes: Uint8Array): Promise<Uint8Array> {
  const { CompressionStream } = getCompressionStreams();
  const cs = new CompressionStream('gzip');
  const writer = cs.writable.getWriter();
  const writePromise = writer.write(new Uint8Array(rawBytes)).then(() => writer.close());

  const reader = cs.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value && value.length > 0) {
      chunks.push(value);
      total += value.length;
    }
  }
  await writePromise;

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

export async function decompressGzipBytes(
  gzBytes: Uint8Array,
  maxOutputBytes = MAX_ARCHIVE_OUTPUT_BYTES
): Promise<Uint8Array> {
  if (gzBytes.length < 2 || gzBytes[0] !== 0x1f || gzBytes[1] !== 0x8b) {
    throw new Error('الملف لا يبدأ بتوقيع GZIP القياسي (1F 8B).');
  }
  const { DecompressionStream } = getCompressionStreams();
  const ds = new DecompressionStream('gzip');
  const writer = ds.writable.getWriter();
  const writePromise = writer
    .write(new Uint8Array(gzBytes))
    .then(() => writer.close())
    .catch(() => {
      // ignore closed/aborted stream errors when bomb limit trips
    });

  const reader = ds.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value && value.length > 0) {
      total += value.length;
      if (total > maxOutputBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(
          'تم إيقاف فك ضغط GZIP لحماية الذاكرة لأن الحجم المفكوك يتجاوز الحد الآمن (250 MB).'
        );
      }
      chunks.push(value);
    }
  }
  await writePromise;

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

export function sanitizeArchiveEntryPath(rawPath: string): {
  safeName: string;
  hasUnsafePath: boolean;
} {
  let path = (rawPath ?? '').replace(/\0/g, '').replace(/\\/g, '/');
  let hasUnsafePath = rawPath.includes('\0') || rawPath.includes('\\');

  if (path.startsWith('/') || /^[A-Za-z]:\//.test(path)) {
    hasUnsafePath = true;
    path = path.replace(/^[A-Za-z]:/, '').replace(/^\/+/, '');
  }

  const segments = path.split('/').filter((seg) => seg.length > 0 && seg !== '.');
  const safeSegments: string[] = [];
  for (const seg of segments) {
    if (seg === '..') {
      hasUnsafePath = true;
      continue;
    }
    safeSegments.push(seg);
  }

  const safeName = safeSegments.join('/') || 'unnamed-entry';
  return { safeName, hasUnsafePath };
}

function isZeroTarBlock(block: Uint8Array): boolean {
  for (let i = 0; i < block.length; i++) {
    if (block[i] !== 0) return false;
  }
  return true;
}

function readTarString(bytes: Uint8Array, start: number, length: number): string {
  let end = start;
  const max = Math.min(bytes.length, start + length);
  while (end < max && bytes[end] !== 0) end++;
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(start, end));
}

function readTarOctal(bytes: Uint8Array, start: number, length: number): number {
  const raw = readTarString(bytes, start, length).trim();
  if (!raw) return 0;
  const cleaned = raw.replace(/[^0-7]/g, '');
  if (!cleaned) return 0;
  return parseInt(cleaned, 8);
}

function computeTarHeaderChecksum(header: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < 512; i++) {
    sum += i >= 148 && i < 156 ? 32 : header[i];
  }
  return sum;
}

function parsePaxRecords(payload: Uint8Array): Record<string, string> {
  const text = new TextDecoder('utf-8', { fatal: false }).decode(payload);
  const map: Record<string, string> = {};
  let pos = 0;
  while (pos < text.length) {
    const spaceIdx = text.indexOf(' ', pos);
    if (spaceIdx <= pos) break;
    const recLen = Number(text.slice(pos, spaceIdx));
    if (!Number.isFinite(recLen) || recLen <= 0) break;
    // PAX record byte length uses UTF-8 bytes; fallback to line scan by newline cleanly
    const nlIdx = text.indexOf('\n', spaceIdx + 1);
    if (nlIdx === -1) break;
    const line = text.slice(spaceIdx + 1, nlIdx);
    const eqIdx = line.indexOf('=');
    if (eqIdx > 0) {
      const k = line.slice(0, eqIdx);
      const v = line.slice(eqIdx + 1);
      map[k] = v;
    }
    pos = nlIdx + 1;
  }
  return map;
}

function writeTarString(buf: Uint8Array, offset: number, maxLen: number, valueBytes: Uint8Array): void {
  const count = Math.min(maxLen, valueBytes.length);
  buf.set(valueBytes.subarray(0, count), offset);
}

function writeTarOctal(buf: Uint8Array, offset: number, length: number, value: number): void {
  const digits = Math.max(0, Math.floor(value)).toString(8);
  const padded = digits.padStart(length - 1, '0').slice(-(length - 1));
  const enc = new TextEncoder().encode(padded);
  buf.set(enc, offset);
  buf[offset + length - 1] = 0;
}

function buildPaxExtendedHeaderBytes(records: Record<string, string>): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  for (const [key, value] of Object.entries(records)) {
    const body = enc.encode(` ${key}=${value}\n`);
    let lenDigits = String(body.length + 2).length;
    let totalLen = lenDigits + body.length;
    while (String(totalLen).length !== lenDigits) {
      lenDigits = String(totalLen).length;
      totalLen = lenDigits + body.length;
    }
    parts.push(enc.encode(`${totalLen}`));
    parts.push(body);
  }
  const mergedLen = parts.reduce((acc, p) => acc + p.length, 0);
  const out = new Uint8Array(mergedLen);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

function createUstarBlock(params: {
  nameBytes: Uint8Array;
  typeFlag: string;
  size: number;
  mtimeSec: number;
  isDirectory: boolean;
  prefixBytes?: Uint8Array;
}): Uint8Array {
  const enc = new TextEncoder();
  const header = new Uint8Array(512);
  writeTarString(header, 0, 100, params.nameBytes);
  writeTarOctal(header, 100, 8, params.isDirectory ? 0o755 : 0o644);
  writeTarOctal(header, 108, 8, 0);
  writeTarOctal(header, 116, 8, 0);
  writeTarOctal(header, 124, 12, params.size);
  writeTarOctal(header, 136, 12, params.mtimeSec);
  header.fill(0x20, 148, 156);
  header[156] = params.typeFlag.charCodeAt(0);
  writeTarString(header, 257, 6, enc.encode('ustar\0'));
  writeTarString(header, 263, 2, enc.encode('00'));
  if (params.prefixBytes && params.prefixBytes.length > 0) {
    writeTarString(header, 345, 155, params.prefixBytes);
  }

  const cksum = computeTarHeaderChecksum(header);
  const cksumOctal = cksum.toString(8).padStart(6, '0');
  header.set(enc.encode(cksumOctal), 148);
  header[154] = 0;
  header[155] = 0x20;
  return header;
}

/**
 * Serializes files/directories into a POSIX USTAR archive with automatic PAX (`x`)
 * extended UTF-8 headers whenever filenames exceed 99 bytes or contain Arabic/Unicode.
 */
export function buildTarArchive(
  entries: Array<{ name: string; bytes: Uint8Array; isDirectory?: boolean; mtimeMs?: number }>
): Uint8Array {
  const enc = new TextEncoder();
  const blocks: Uint8Array[] = [];

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const { safeName } = sanitizeArchiveEntryPath(entry.name);
    const isDir = Boolean(entry.isDirectory);
    const finalName = isDir && !safeName.endsWith('/') ? `${safeName}/` : safeName;
    const payload = isDir ? new Uint8Array(0) : entry.bytes;
    const nameUtf8 = enc.encode(finalName);
    const mtimeSec = Math.floor((entry.mtimeMs ?? Date.now()) / 1000);
    const needsPax = nameUtf8.length > 99 || nameUtf8.some((b) => b > 0x7f);

    if (needsPax) {
      const paxPayload = buildPaxExtendedHeaderBytes({ path: finalName });
      const paxFallbackName = enc.encode(`PaxHeaders.0/entry-${i + 1}`);
      blocks.push(
        createUstarBlock({
          nameBytes: paxFallbackName,
          typeFlag: 'x',
          size: paxPayload.length,
          mtimeSec,
          isDirectory: false,
        })
      );
      blocks.push(paxPayload);
      const paxPad = (512 - (paxPayload.length % 512)) % 512;
      if (paxPad > 0) blocks.push(new Uint8Array(paxPad));
    }

    const fallbackAscii = needsPax
      ? enc.encode(`entry-${i + 1}${isDir ? '/' : ''}`)
      : nameUtf8;

    blocks.push(
      createUstarBlock({
        nameBytes: fallbackAscii,
        typeFlag: isDir ? '5' : '0',
        size: payload.length,
        mtimeSec,
        isDirectory: isDir,
      })
    );

    if (payload.length > 0) {
      blocks.push(payload);
      const pad = (512 - (payload.length % 512)) % 512;
      if (pad > 0) blocks.push(new Uint8Array(pad));
    }
  }

  // Standard 1024-byte EOF zero trailer
  blocks.push(new Uint8Array(1024));

  const totalLen = blocks.reduce((sum, b) => sum + b.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const b of blocks) {
    out.set(b, pos);
    pos += b.length;
  }
  return out;
}

/**
 * Parses POSIX USTAR, PAX extended UTF-8 (`x`), and GNU LongLink (`L`) TAR archives
 * while blocking Zip-Slip traversal and memory exhaustion attacks.
 */
export function parseTarArchive(
  tarBytes: Uint8Array,
  maxTotalBytes = MAX_ARCHIVE_OUTPUT_BYTES
): Array<{
  rawName: string;
  safeName: string;
  hasUnsafePath: boolean;
  isDirectory: boolean;
  size: number;
  mtimeIso?: string;
  bytes: Uint8Array;
}> {
  if (tarBytes.length < 512) {
    throw new Error('ملف TAR أصغر من الحد الأدنى المطلوب لترويسة USTAR (512 بايت).');
  }

  const results: Array<{
    rawName: string;
    safeName: string;
    hasUnsafePath: boolean;
    isDirectory: boolean;
    size: number;
    mtimeIso?: string;
    bytes: Uint8Array;
  }> = [];

  let offset = 0;
  let totalReadBytes = 0;
  let nextPax: Record<string, string> | null = null;
  let nextGnuLongName: string | null = null;

  while (offset + 512 <= tarBytes.length) {
    const header = tarBytes.subarray(offset, offset + 512);
    offset += 512;

    if (isZeroTarBlock(header)) {
      if (offset + 512 <= tarBytes.length && isZeroTarBlock(tarBytes.subarray(offset, offset + 512))) {
        break;
      }
      continue;
    }

    const storedChecksum = readTarOctal(header, 148, 8);
    const computedChecksum = computeTarHeaderChecksum(header);
    if (storedChecksum !== computedChecksum) {
      throw new Error('ترويسة أرشيف TAR غير صالحة أو تالفة (فشل التحقق من Checksum).');
    }

    const namePart = readTarString(header, 0, 100);
    const prefixPart = readTarString(header, 345, 155);
    const sizeOct = readTarOctal(header, 124, 12);
    const mtimeSec = readTarOctal(header, 136, 12);
    const typeFlag = String.fromCharCode(header[156] || 48);

    const effectiveSize = nextPax?.size ? Number(nextPax.size) : sizeOct;
    if (!Number.isFinite(effectiveSize) || effectiveSize < 0) {
      throw new Error('حجم عنصر غير صالح داخل أرشيف TAR.');
    }
    if (offset + effectiveSize > tarBytes.length) {
      throw new Error('أرشيف TAR مبتور قبل نهاية بيانات أحد الملفات.');
    }

    const payload = tarBytes.slice(offset, offset + effectiveSize);
    const pad = (512 - (effectiveSize % 512)) % 512;
    offset += effectiveSize + pad;

    if (typeFlag === 'x') {
      nextPax = parsePaxRecords(payload);
      continue;
    }
    if (typeFlag === 'g') {
      // Global PAX header — skip gracefully
      continue;
    }
    if (typeFlag === 'L') {
      nextGnuLongName = new TextDecoder('utf-8', { fatal: false })
        .decode(payload)
        .replace(/\0+$/, '');
      continue;
    }

    let rawName = nextPax?.path ?? nextGnuLongName ?? (prefixPart ? `${prefixPart}/${namePart}` : namePart);
    nextPax = null;
    nextGnuLongName = null;

    if (!rawName || results.length >= MAX_ARCHIVE_ENTRIES) {
      if (results.length >= MAX_ARCHIVE_ENTRIES) break;
      continue;
    }

    const isDirectory = typeFlag === '5' || rawName.endsWith('/');
    const { safeName, hasUnsafePath } = sanitizeArchiveEntryPath(rawName);

    totalReadBytes += payload.length;
    if (totalReadBytes > maxTotalBytes) {
      throw new Error('إجمالي حجم الملفات المستخرجة يتجاوز الحد الآمن داخل المتصفح (250 MB).');
    }

    results.push({
      rawName,
      safeName,
      hasUnsafePath,
      isDirectory,
      size: isDirectory ? 0 : payload.length,
      mtimeIso: mtimeSec > 0 ? new Date(mtimeSec * 1000).toISOString() : undefined,
      bytes: isDirectory ? new Uint8Array(0) : payload,
    });
  }

  return results;
}

const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'csv', 'tsv', 'json', 'xml', 'yaml', 'yml', 'ini', 'env',
  'html', 'htm', 'css', 'js', 'ts', 'tsx', 'jsx', 'svg', 'log', 'sql', 'py', 'opf', 'ncx', 'xhtml',
]);
const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp']);

function getFileExtension(name: string): string {
  const clean = name.split('/').pop() ?? name;
  const idx = clean.lastIndexOf('.');
  return idx >= 0 ? clean.slice(idx + 1).toLowerCase() : '';
}

function classifyAndPreviewEntry(
  safeName: string,
  isDirectory: boolean,
  bytes: Uint8Array
): {
  extension: string;
  previewKind: ArchiveEntryInfo['previewKind'];
  textPreview?: string;
  encodingLabel?: string;
} {
  if (isDirectory) {
    return { extension: '', previewKind: 'directory' };
  }
  const extension = getFileExtension(safeName);
  if (IMAGE_EXTENSIONS.has(extension)) {
    return { extension, previewKind: 'image' };
  }
  const sample = bytes.subarray(0, Math.min(bytes.length, 4096));
  const looksBinary = sample.some((b) => b === 0);
  if (TEXT_EXTENSIONS.has(extension) || (!looksBinary && bytes.length <= 256 * 1024)) {
    const decoded = decodeTextBytesSmart(bytes.subarray(0, Math.min(bytes.length, 64 * 1024)));
    return {
      extension,
      previewKind: 'text',
      textPreview: decoded.text,
      encodingLabel: decoded.encodingLabel,
    };
  }
  return { extension, previewKind: 'binary' };
}

export function detectArchiveContainerFormat(bytes: Uint8Array, fileName = ''): ArchiveFormatKind {
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
    return 'zip';
  }
  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    return /\.(tar\.gz|tgz)$/i.test(fileName) ? 'tar.gz' : 'gz';
  }
  if (bytes.length >= 512) {
    const stored = readTarOctal(bytes, 148, 8);
    const computed = computeTarHeaderChecksum(bytes.subarray(0, 512));
    if (stored === computed && stored > 0) {
      return 'tar';
    }
  }
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.tar.gz') || lower.endsWith('.tgz')) return 'tar.gz';
  if (lower.endsWith('.tar')) return 'tar';
  if (lower.endsWith('.gz')) return 'gz';
  return 'zip';
}

/**
 * Inspects ZIP, TAR, TAR.GZ/TGZ, or single-file GZIP archives with Zip-Slip & ratio-bomb guards
 * plus smart multilingual text decoding on previewable files.
 */
export async function inspectArchiveBytes(
  bytes: Uint8Array,
  fileName = 'archive.zip'
): Promise<ArchiveInspectionResult> {
  let detectedFormat = detectArchiveContainerFormat(bytes, fileName);
  const alerts: FileConversionAlert[] = [];
  const entries: ArchiveEntryInfo[] = [];
  let totalUncompressedBytes = 0;
  let unsafePathCount = 0;
  let suspectedBombRatio = false;

  if (detectedFormat === 'gz' || detectedFormat === 'tar.gz') {
    const gunzipped = await decompressGzipBytes(bytes);
    const isInnerTar =
      gunzipped.length >= 512 &&
      readTarOctal(gunzipped, 148, 8) === computeTarHeaderChecksum(gunzipped.subarray(0, 512)) &&
      readTarOctal(gunzipped, 148, 8) > 0;

    if (isInnerTar) {
      detectedFormat = 'tar.gz';
      const tarEntries = parseTarArchive(gunzipped);
      tarEntries.forEach((te, idx) => {
        if (te.hasUnsafePath) unsafePathCount += 1;
        totalUncompressedBytes += te.size;
        const meta = classifyAndPreviewEntry(te.safeName, te.isDirectory, te.bytes);
        entries.push({
          index: idx,
          name: te.rawName,
          safeName: te.safeName,
          isDirectory: te.isDirectory,
          size: te.size,
          compressedSize: te.size,
          hasUnsafePath: te.hasUnsafePath,
          mtimeIso: te.mtimeIso,
          extension: meta.extension,
          previewKind: meta.previewKind,
          textPreview: meta.textPreview,
          encodingLabel: meta.encodingLabel,
          bytes: te.bytes,
        });
      });
    } else {
      detectedFormat = 'gz';
      const innerName = fileName.replace(/\.gz$/i, '') || 'extracted-file';
      const { safeName, hasUnsafePath } = sanitizeArchiveEntryPath(innerName);
      if (hasUnsafePath) unsafePathCount += 1;
      totalUncompressedBytes = gunzipped.length;
      const meta = classifyAndPreviewEntry(safeName, false, gunzipped);
      entries.push({
        index: 0,
        name: innerName,
        safeName,
        isDirectory: false,
        size: gunzipped.length,
        compressedSize: bytes.length,
        hasUnsafePath,
        extension: meta.extension,
        previewKind: meta.previewKind,
        textPreview: meta.textPreview,
        encodingLabel: meta.encodingLabel,
        bytes: gunzipped,
      });
    }
  } else if (detectedFormat === 'tar') {
    const tarEntries = parseTarArchive(bytes);
    tarEntries.forEach((te, idx) => {
      if (te.hasUnsafePath) unsafePathCount += 1;
      totalUncompressedBytes += te.size;
      const meta = classifyAndPreviewEntry(te.safeName, te.isDirectory, te.bytes);
      entries.push({
        index: idx,
        name: te.rawName,
        safeName: te.safeName,
        isDirectory: te.isDirectory,
        size: te.size,
        compressedSize: te.size,
        hasUnsafePath: te.hasUnsafePath,
        mtimeIso: te.mtimeIso,
        extension: meta.extension,
        previewKind: meta.previewKind,
        textPreview: meta.textPreview,
        encodingLabel: meta.encodingLabel,
        bytes: te.bytes,
      });
    });
  } else {
    let zip: JSZip;
    try {
      zip = await JSZip.loadAsync(bytes);
    } catch {
      throw new Error('تعذر قراءة الأرشيف كملف ZIP صالح. تأكد من سلامة الملف أو امتداده.');
    }

    const zipItems = Object.values(zip.files).slice(0, MAX_ARCHIVE_ENTRIES);
    for (let idx = 0; idx < zipItems.length; idx++) {
      const zObj = zipItems[idx];
      const { safeName, hasUnsafePath } = sanitizeArchiveEntryPath(zObj.name);
      if (hasUnsafePath) unsafePathCount += 1;

      if (zObj.dir) {
        entries.push({
          index: idx,
          name: zObj.name,
          safeName,
          isDirectory: true,
          size: 0,
          compressedSize: 0,
          hasUnsafePath,
          mtimeIso: zObj.date?.toISOString(),
          extension: '',
          previewKind: 'directory',
          bytes: new Uint8Array(0),
        });
        continue;
      }

      const rawBytes = await zObj.async('uint8array');
      totalUncompressedBytes += rawBytes.length;
      if (totalUncompressedBytes > MAX_ARCHIVE_OUTPUT_BYTES) {
        throw new Error('إجمالي حجم الملفات المفكوكة يتجاوز الحد الآمن داخل المتصفح (250 MB).');
      }

      const compressedGuess = Math.max(
        1,
        (zObj as unknown as { _data?: { compressedSize?: number } })._data?.compressedSize ??
          rawBytes.length
      );
      if (rawBytes.length > 25 * 1024 * 1024 && rawBytes.length / compressedGuess > 100) {
        suspectedBombRatio = true;
      }

      const meta = classifyAndPreviewEntry(safeName, false, rawBytes);
      entries.push({
        index: idx,
        name: zObj.name,
        safeName,
        isDirectory: false,
        size: rawBytes.length,
        compressedSize: compressedGuess,
        hasUnsafePath,
        mtimeIso: zObj.date?.toISOString(),
        extension: meta.extension,
        previewKind: meta.previewKind,
        textPreview: meta.textPreview,
        encodingLabel: meta.encodingLabel,
        bytes: rawBytes,
      });
    }
  }

  if (unsafePathCount > 0) {
    alerts.push({
      severity: 'warning',
      code: 'ZIP_SLIP_SANITIZED',
      messageAr: `تم اكتشاف وتحييد ${unsafePathCount} مسار غير آمن (../ أو /) لمنع ثغرات تخطي المسار (Zip-Slip).`,
      messageEn: `Detected and sanitized ${unsafePathCount} unsafe archive paths (../ or leading /) to prevent Zip-Slip traversal.`,
    });
  }
  if (suspectedBombRatio) {
    alerts.push({
      severity: 'warning',
      code: 'HIGH_COMPRESSION_RATIO',
      messageAr: 'تنبيه: تم رصد نسبة ضغط عالية جدًا لأحد العناصر الكبيرة — راجع المحتوى قبل فتحه.',
      messageEn: 'Warning: Very high compression ratio detected on a large entry—inspect carefully.',
    });
  }

  const directoryCount = entries.filter((e) => e.isDirectory).length;
  const fileCount = entries.length - directoryCount;

  return {
    sourceFormat: detectedFormat,
    fileName,
    totalCompressedBytes: bytes.length,
    totalUncompressedBytes,
    fileCount,
    directoryCount,
    unsafePathCount,
    suspectedBombRatio,
    entries,
    alerts,
  };
}

/**
 * Packs a list of files into `.zip`, `.tar`, or `.tar.gz` with full UTF-8/Arabic filename support.
 */
export async function createArchiveFromEntries(
  entries: Array<{ name: string; bytes: Uint8Array; isDirectory?: boolean; mtimeMs?: number }>,
  targetFormat: ArchiveExportTarget,
  baseStem = 'archive-bundle'
): Promise<ArchivePackResult> {
  if (entries.length === 0) {
    throw new Error('أضف ملفًا واحدًا على الأقل لإنشاء الأرشيف.');
  }

  const cleanStem = (baseStem || 'archive-bundle').replace(/\.(zip|tar\.gz|tgz|tar|gz)$/i, '');
  const sanitized = entries.map((e) => ({
    name: sanitizeArchiveEntryPath(e.name).safeName,
    bytes: e.bytes,
    isDirectory: Boolean(e.isDirectory),
    mtimeMs: e.mtimeMs,
  }));
  const totalInputBytes = sanitized.reduce((sum, e) => sum + e.bytes.length, 0);

  if (targetFormat === 'zip') {
    const zip = new JSZip();
    for (const item of sanitized) {
      if (item.isDirectory) {
        zip.folder(item.name);
      } else {
        zip.file(item.name, item.bytes);
      }
    }
    const outputBytes = await zip.generateAsync({
      type: 'uint8array',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });
    return {
      targetFormat: 'zip',
      outputBytes,
      outputFileName: `${cleanStem}.zip`,
      outputMimeType: 'application/zip',
      entryCount: sanitized.length,
      totalInputBytes,
      alerts: [],
    };
  }

  const tarBytes = buildTarArchive(sanitized);
  if (targetFormat === 'tar') {
    return {
      targetFormat: 'tar',
      outputBytes: tarBytes,
      outputFileName: `${cleanStem}.tar`,
      outputMimeType: 'application/x-tar',
      entryCount: sanitized.length,
      totalInputBytes,
      alerts: [],
    };
  }

  const gzBytes = await compressGzipBytes(tarBytes);
  return {
    targetFormat: 'tar.gz',
    outputBytes: gzBytes,
    outputFileName: `${cleanStem}.tar.gz`,
    outputMimeType: 'application/gzip',
    entryCount: sanitized.length,
    totalInputBytes,
    alerts: [],
  };
}

export async function convertArchiveFormat(
  bytes: Uint8Array,
  fileName: string,
  targetFormat: ArchiveExportTarget
): Promise<ArchivePackResult> {
  const inspected = await inspectArchiveBytes(bytes, fileName);
  const packable = inspected.entries.map((e) => ({
    name: e.safeName,
    bytes: e.bytes,
    isDirectory: e.isDirectory,
  }));
  const packed = await createArchiveFromEntries(packable, targetFormat, fileName);
  packed.alerts.push(...inspected.alerts);
  return packed;
}

export async function buildSampleStage3Archive(
  format: ArchiveExportTarget = 'zip'
): Promise<{ fileName: string; mimeType: string; bytes: Uint8Array }> {
  const enc = new TextEncoder();
  const sampleEntries = [
    {
      name: 'تقرير-المبيعات-2026.csv',
      bytes: enc.encode(
        '\uFEFFرقم الفاتورة,العميل,المدينة,الإجمالي\nINV-01,شركة النور للتقنية,الرياض,4200\nINV-02,مؤسسة الأفق,دبي,3850\n'
      ),
    },
    {
      name: 'docs/ملاحظات-عربي.txt',
      bytes: enc.encode(
        'مرحبًا بكم في مدير الأرشيف المرحلة F-3\nيدعم هذا الأرشيف أسماء الملفات العربية بترميز UTF-8 وPAX.\n'
      ),
    },
    {
      name: 'config/settings.json',
      bytes: enc.encode(
        JSON.stringify(
          {
            project: 'Image Solutions Stage F-3',
            rtlSupport: true,
            languages: ['ar', 'en', 'fr', 'ru', 'ja'],
          },
          null,
          2
        )
      ),
    },
  ];
  const res = await createArchiveFromEntries(sampleEntries, format, 'sample-multilingual-archive');
  return {
    fileName: res.outputFileName,
    mimeType: res.outputMimeType,
    bytes: res.outputBytes,
  };
}

// ============================================================================
// PART 2: EPUB eBOOK CONVERTER ENGINE (EPUB 2/3 <-> PDF / HTML5 / MD / TXT)
// ============================================================================

export interface EpubMetadata {
  title: string;
  author: string;
  language: string;
  identifier: string;
  description: string;
  pageProgressionDirection: 'rtl' | 'ltr' | 'auto';
}

export interface EpubParsedChapter {
  index: number;
  id: string;
  href: string;
  title: string;
  htmlFragment: string;
  markdownText: string;
  plainText: string;
  wordCount: number;
  isRtl: boolean;
}

export interface ParsedEpubResult {
  metadata: EpubMetadata;
  isRtl: boolean;
  chapters: EpubParsedChapter[];
  combinedHtmlFragment: string;
  fullHtmlDocument: string;
  markdownText: string;
  plainText: string;
  extractedImagesCount: number;
  hasEncryptedItems: boolean;
  alerts: FileConversionAlert[];
}

export interface BuiltEpubResult {
  epubBytes: Uint8Array;
  fileName: string;
  chapterCount: number;
  isRtl: boolean;
  title: string;
  alerts: FileConversionAlert[];
}

function decodeXmlEntitiesSimple(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const cp = Number(n);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => {
      const cp = parseInt(h, 16);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    });
}

function escapeXmlSimple(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function parseXmlAttributes(attrStr: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrStr)) !== null) {
    attrs[m[1]] = decodeXmlEntitiesSimple(m[2] ?? m[3] ?? '');
  }
  return attrs;
}

function resolveZipRelativePath(baseDir: string, href: string): string {
  const cleanedHref = href.split('#')[0].split('?')[0];
  let decoded = cleanedHref;
  try {
    decoded = decodeURIComponent(cleanedHref);
  } catch {
    // keep raw
  }
  const combined = baseDir ? `${baseDir}/${decoded}` : decoded;
  const parts = combined.replace(/\\/g, '/').split('/');
  const out: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      out.pop();
      continue;
    }
    out.push(part);
  }
  return out.join('/');
}

function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function extractBodyFragmentFromXhtml(rawXhtml: string): {
  title?: string;
  bodyHtml: string;
  dirAttr?: string;
} {
  const titleM = rawXhtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleM ? decodeXmlEntitiesSimple(titleM[1].replace(/<[^>]+>/g, '').trim()) : undefined;
  const dirM = rawXhtml.match(/<(?:html|body)[^>]*\bdir\s*=\s*["'](rtl|ltr)["']/i);
  const bodyM = rawXhtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const bodyHtml = bodyM ? bodyM[1] : rawXhtml;
  return { title, bodyHtml, dirAttr: dirM?.[1]?.toLowerCase() };
}

function htmlFragmentToMarkdownAndText(fragment: string): { markdown: string; plain: string } {
  let md = fragment
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, (_, t) => `\n# ${t.replace(/<[^>]+>/g, '').trim()}\n\n`)
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, (_, t) => `\n## ${t.replace(/<[^>]+>/g, '').trim()}\n\n`)
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, (_, t) => `\n### ${t.replace(/<[^>]+>/g, '').trim()}\n\n`)
    .replace(/<h[4-6][^>]*>([\s\S]*?)<\/h[4-6]>/gi, (_, t) => `\n#### ${t.replace(/<[^>]+>/g, '').trim()}\n\n`)
    .replace(/<(?:strong|b)[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, '**$1**')
    .replace(/<(?:em|i)[^>]*>([\s\S]*?)<\/(?:em|i)>/gi, '*$1*')
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, t) => `- ${t.replace(/<[^>]+>/g, '').trim()}\n`)
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, t) => `\n> ${t.replace(/<[^>]+>/g, '').trim()}\n\n`)
    .replace(/<hr\s*\/?>/gi, '\n---\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|tr)>/gi, '\n\n')
    .replace(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi, '$1 | ')
    .replace(/<[^>]+>/g, '');

  md = decodeXmlEntitiesSimple(md)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const cleanedMd = cleanUnicodeExtractedText(md).text;
  const plain = cleanedMd
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^>\s+/gm, '')
    .replace(/`([^`]+)`/g, '$1')
    .trim();

  return { markdown: cleanedMd, plain };
}

/**
 * Parses an EPUB 2/3 archive locally (`META-INF/container.xml`, `content.opf`, spine XHTML chapters,
 * embedded cover/chapter images) and emits sanitized RTL-aware HTML5, Markdown, and plain text.
 */
export async function parseEpubArchive(bytes: Uint8Array): Promise<ParsedEpubResult> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    throw new Error('تعذر فتح ملف EPUB. تأكد أن الملف أرشيف `.epub` قياسي غير تالف.');
  }

  const alerts: FileConversionAlert[] = [];
  const encXml = zip.file('META-INF/encryption.xml');
  let hasEncryptedItems = false;
  if (encXml) {
    const encText = await encXml.async('text');
    if (/<EncryptedData\b/i.test(encText) && !/font|obfuscat/i.test(encText)) {
      hasEncryptedItems = true;
      alerts.push({
        severity: 'warning',
        code: 'EPUB_DRM_DETECTED',
        messageAr: 'تم اكتشاف تشفير حماية DRM (META-INF/encryption.xml) داخل ملف EPUB؛ قد لا تظهر الفصول المحمية.',
        messageEn: 'DRM encryption detected inside EPUB (META-INF/encryption.xml); encrypted chapters cannot be decoded.',
      });
    }
  }

  let opfPath = '';
  const containerFile = zip.file('META-INF/container.xml');
  if (containerFile) {
    const containerXml = await containerFile.async('text');
    const rootMatch = containerXml.match(/<rootfile\b([^>]*)\/?>/i);
    if (rootMatch) {
      const attrs = parseXmlAttributes(rootMatch[1]);
      if (attrs['full-path']) {
        opfPath = sanitizeArchiveEntryPath(attrs['full-path']).safeName;
      }
    }
  }

  if (!opfPath) {
    const fallbackOpf = Object.keys(zip.files).find((k) => k.toLowerCase().endsWith('.opf'));
    if (!fallbackOpf) {
      throw new Error('ملف EPUB يفتقد ملف الفهرس content.opf ولا يمكن استخراج الفصول.');
    }
    opfPath = fallbackOpf;
  }

  const opfFile = zip.file(opfPath);
  if (!opfFile) {
    throw new Error(`ملف OPF المشار إليه غير موجود داخل الأرشيف: ${opfPath}`);
  }

  const opfRawBytes = await opfFile.async('uint8array');
  const opfText = decodeTextBytesSmart(opfRawBytes).text;
  const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';

  const readDcTag = (tag: string): string => {
    const re = new RegExp(`<dc:${tag}\\b[^>]*>([\\s\\S]*?)<\\/dc:${tag}>`, 'i');
    const m = opfText.match(re);
    return m ? cleanUnicodeExtractedText(decodeXmlEntitiesSimple(m[1].replace(/<[^>]+>/g, '').trim())).text : '';
  };

  const spineTagMatch = opfText.match(/<spine\b([^>]*)>/i);
  const spineAttrs = spineTagMatch ? parseXmlAttributes(spineTagMatch[1]) : {};
  const ppd = spineAttrs['page-progression-direction']?.toLowerCase();
  const pageProgressionDirection: EpubMetadata['pageProgressionDirection'] =
    ppd === 'rtl' ? 'rtl' : ppd === 'ltr' ? 'ltr' : 'auto';

  const metadata: EpubMetadata = {
    title: readDcTag('title') || 'Untitled EPUB',
    author: readDcTag('creator') || '',
    language: readDcTag('language') || '',
    identifier: readDcTag('identifier') || '',
    description: readDcTag('description') || '',
    pageProgressionDirection,
  };

  // Parse manifest items
  const manifestMap = new Map<string, { href: string; mediaType: string; properties?: string }>();
  const itemRe = /<item\b([^>]*)\/?>/gi;
  let itemMatch: RegExpExecArray | null;
  while ((itemMatch = itemRe.exec(opfText)) !== null) {
    const attrs = parseXmlAttributes(itemMatch[1]);
    if (attrs.id && attrs.href) {
      manifestMap.set(attrs.id, {
        href: resolveZipRelativePath(opfDir, attrs.href),
        mediaType: attrs['media-type'] ?? '',
        properties: attrs.properties,
      });
    }
  }

  // Parse spine order
  const spineIds: string[] = [];
  const itemrefRe = /<itemref\b([^>]*)\/?>/gi;
  let irMatch: RegExpExecArray | null;
  while ((irMatch = itemrefRe.exec(opfText)) !== null) {
    const attrs = parseXmlAttributes(irMatch[1]);
    if (attrs.idref && manifestMap.has(attrs.idref)) {
      const mEntry = manifestMap.get(attrs.idref)!;
      if (!mEntry.properties?.includes('nav')) {
        spineIds.push(attrs.idref);
      }
    }
  }

  // Fallback if all spine items had properties="nav" or spine empty
  if (spineIds.length === 0) {
    for (const [id, mEntry] of manifestMap.entries()) {
      if (/html|xhtml/i.test(mEntry.mediaType) || /\.(xhtml|html|htm)$/i.test(mEntry.href)) {
        spineIds.push(id);
      }
    }
  }

  if (spineIds.length === 0) {
    throw new Error('لم يتم العثور على أي فصول HTML/XHTML صالحة داخل ملف EPUB.');
  }

  const imageUriCache = new Map<string, string>();
  let extractedImagesCount = 0;

  const chapters: EpubParsedChapter[] = [];

  for (let i = 0; i < spineIds.length; i++) {
    const id = spineIds[i];
    const item = manifestMap.get(id)!;
    const chapterZipFile = zip.file(item.href);
    if (!chapterZipFile) continue;

    const rawBytes = await chapterZipFile.async('uint8array');
    const decoded = decodeTextBytesSmart(rawBytes);
    const cleaned = cleanUnicodeExtractedText(decoded.text).text;
    const chapterDir = item.href.includes('/') ? item.href.slice(0, item.href.lastIndexOf('/')) : '';

    const { title: docTitle, bodyHtml, dirAttr } = extractBodyFragmentFromXhtml(cleaned);

    // Inline relative chapter images safely as data URIs for HTML/PDF preview
    let rewrittenBody = bodyHtml;
    const imgMatches = [...bodyHtml.matchAll(/<img\b([^>]*)>/gi)];
    for (const im of imgMatches) {
      const attrs = parseXmlAttributes(im[1]);
      if (!attrs.src || /^data:|^https?:\/\//i.test(attrs.src)) continue;
      const imgPath = resolveZipRelativePath(chapterDir, attrs.src);
      let dataUri = imageUriCache.get(imgPath);
      if (!dataUri) {
        const imgZipFile = zip.file(imgPath);
        if (imgZipFile) {
          const imgBytes = await imgZipFile.async('uint8array');
          const ext = getFileExtension(imgPath);
          const mime =
            ext === 'png'
              ? 'image/png'
              : ext === 'webp'
              ? 'image/webp'
              : ext === 'gif'
              ? 'image/gif'
              : 'image/jpeg';
          dataUri = `data:${mime};base64,${uint8ToBase64(imgBytes)}`;
          imageUriCache.set(imgPath, dataUri);
          extractedImagesCount += 1;
        }
      }
      if (dataUri) {
        rewrittenBody = rewrittenBody.replace(attrs.src, dataUri);
      }
    }

    const sanitized = sanitizeHtmlForPdfConversion(rewrittenBody);
    const { markdown, plain } = htmlFragmentToMarkdownAndText(sanitized.html);

    const h1Match = sanitized.html.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/i);
    const headingTitle = h1Match ? h1Match[1].replace(/<[^>]+>/g, '').trim() : '';
    const chapterTitle =
      headingTitle ||
      (docTitle && docTitle !== 'HTML Document' ? docTitle : '') ||
      `Chapter ${i + 1}`;

    const isChapterRtl =
      dirAttr === 'rtl' ||
      pageProgressionDirection === 'rtl' ||
      containsArabicText(plain);

    const wordCount = plain ? plain.split(/\s+/).filter(Boolean).length : 0;

    chapters.push({
      index: i + 1,
      id,
      href: item.href,
      title: chapterTitle,
      htmlFragment: sanitized.html,
      markdownText: markdown,
      plainText: plain,
      wordCount,
      isRtl: isChapterRtl,
    });
  }

  const isRtl =
    pageProgressionDirection === 'rtl' ||
    metadata.language.toLowerCase().startsWith('ar') ||
    chapters.some((c) => c.isRtl);

  const combinedHtmlFragment = chapters
    .map((ch) => `<section class="epub-chapter" dir="${ch.isRtl ? 'rtl' : 'ltr'}">\n${ch.htmlFragment}\n</section>`)
    .join('\n<hr/>\n');

  const markdownText = chapters
    .map((ch) => ch.markdownText)
    .filter(Boolean)
    .join('\n\n---\n\n');

  const plainText = chapters
    .map((ch) => `=== ${ch.title} ===\n\n${ch.plainText}`)
    .filter(Boolean)
    .join('\n\n');

  const fullHtmlDocument = `<!DOCTYPE html>
<html lang="${escapeXmlSimple(metadata.language || (isRtl ? 'ar' : 'en'))}" dir="${isRtl ? 'rtl' : 'ltr'}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeXmlSimple(metadata.title)}</title>
  <style>
    body { font-family: "IBM Plex Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif; max-width: 820px; margin: 40px auto; padding: 0 24px; line-height: 1.85; color: #0F172A; background: #FFFFFF; }
    header.book-meta { border-bottom: 2px solid #E2E8F0; padding-bottom: 18px; margin-bottom: 28px; }
    h1, h2, h3 { color: #1E1B4B; margin-top: 1.4em; }
    img { max-width: 100%; height: auto; border-radius: 8px; }
    blockquote { border-inline-start: 4px solid #7C3AED; margin: 16px 0; padding: 8px 16px; background: #F8FAFC; }
    table { border-collapse: collapse; width: 100%; margin: 16px 0; }
    th, td { border: 1px solid #CBD5E1; padding: 8px 10px; text-align: start; }
    th { background: #EDE9FE; }
    hr { border: 0; border-top: 1px solid #E2E8F0; margin: 32px 0; }
  </style>
</head>
<body>
  <header class="book-meta">
    <h1>${escapeXmlSimple(metadata.title)}</h1>
    ${metadata.author ? `<p><strong>${isRtl ? 'المؤلف:' : 'Author:'}</strong> ${escapeXmlSimple(metadata.author)}</p>` : ''}
  </header>
  ${combinedHtmlFragment}
</body>
</html>`;

  if (chapters.length === 0) {
    alerts.push({
      severity: 'warning',
      code: 'EPUB_EMPTY_CHAPTERS',
      messageAr: 'لم تُستخرج فصول نصية مرئية من هذا الكتاب.',
      messageEn: 'No readable chapters were extracted from this EPUB.',
    });
  }

  return {
    metadata,
    isRtl,
    chapters,
    combinedHtmlFragment,
    fullHtmlDocument,
    markdownText,
    plainText,
    extractedImagesCount,
    hasEncryptedItems,
    alerts,
  };
}

function splitContentIntoChapters(
  rawText: string,
  mode: 'markdown' | 'txt' | 'html',
  defaultTitle: string
): Array<{ title: string; htmlBody: string; isRtl: boolean }> {
  const clean = cleanUnicodeExtractedText(rawText).text.replace(/\r\n?/g, '\n').trim();
  if (!clean) {
    throw new Error('المحتوى المدخل فارغ. أدخل نصًا أو Markdown أو HTML لبناء كتاب EPUB.');
  }

  if (mode === 'html') {
    const { bodyHtml } = extractBodyFragmentFromXhtml(clean);
    const sanitized = sanitizeHtmlForPdfConversion(bodyHtml);
    const parts = sanitized.html.split(/(?=<h[12]\b[^>]*>)/i).filter((p) => p.trim());
    return (parts.length > 0 ? parts : [sanitized.html]).map((part, idx) => {
      const hm = part.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/i);
      const t = hm ? hm[1].replace(/<[^>]+>/g, '').trim() : `${defaultTitle} - ${idx + 1}`;
      return {
        title: t || `Chapter ${idx + 1}`,
        htmlBody: part,
        isRtl: containsArabicText(part.replace(/<[^>]+>/g, ' ')),
      };
    });
  }

  if (mode === 'markdown') {
    // Split on top-level `# ` headings or explicit `---` page breaks
    const lines = clean.split('\n');
    const sections: string[] = [];
    let current: string[] = [];
    for (const ln of lines) {
      if ((/^#\s+/.test(ln) || /^---+\s*$/.test(ln.trim())) && current.some((x) => x.trim())) {
        sections.push(current.join('\n'));
        current = /^---+\s*$/.test(ln.trim()) ? [] : [ln];
      } else {
        current.push(ln);
      }
    }
    if (current.some((x) => x.trim())) {
      sections.push(current.join('\n'));
    }

    return (sections.length > 0 ? sections : [clean]).map((sec, idx) => {
      const hm = sec.match(/^#{1,2}\s+(.+)$/m);
      const chTitle = hm ? hm[1].trim() : `${defaultTitle} (${idx + 1})`;
      const converted = convertTextOrMarkdownToHtml(sec, {
        mode: 'markdown',
        title: chTitle,
      });
      return {
        title: chTitle,
        htmlBody: converted.sanitizedHtmlFragment,
        isRtl: converted.isRtl,
      };
    });
  }

  // Plain TXT chapters split by `=== Title ===` or triple newlines
  const rawChunks = clean.split(/(?=^===\s+.+?\s+===$)|\n{3,}/m).filter((c) => c.trim());
  return (rawChunks.length > 0 ? rawChunks : [clean]).map((chunk, idx) => {
    const marker = chunk.match(/^===\s+(.+?)\s+===$/m);
    const chTitle = marker ? marker[1].trim() : `${defaultTitle} (${idx + 1})`;
    const bodyText = marker ? chunk.replace(/^===\s+.+?\s+===$/m, '').trim() : chunk.trim();
    const converted = convertTextOrMarkdownToHtml(bodyText || chunk, {
      mode: 'txt',
      title: chTitle,
    });
    return {
      title: chTitle,
      htmlBody: `<h1>${escapeXmlSimple(chTitle)}</h1>\n${converted.sanitizedHtmlFragment}`,
      isRtl: converted.isRtl,
    };
  });
}

function makeHtmlFragmentXhtmlSafe(html: string): string {
  // Ensure void tags like <br>, <hr>, <img> are self-closed for strict XHTML 1.1 / EPUB 3 XML parsers
  return html
    .replace(/<br\s*(?!\/)>/gi, '<br/>')
    .replace(/<hr\s*(?!\/)>/gi, '<hr/>')
    .replace(/<img\b([^>]*?)(?<!\/)>/gi, '<img$1/>');
}

/**
 * Compiles Arabic RTL or multilingual Markdown / TXT / HTML text into a spec-compliant
 * downloadable EPUB 3.0 (.epub) eBook archive (`mimetype` uncompressed first, OPF, NAV, NCX, XHTML).
 */
export async function buildEpubFromContent(
  input: string | Uint8Array,
  options: {
    mode: 'markdown' | 'txt' | 'html';
    title?: string;
    author?: string;
    language?: string;
    direction?: 'auto' | 'rtl' | 'ltr';
  }
): Promise<BuiltEpubResult> {
  const alerts: FileConversionAlert[] = [];
  let textInput: string;
  if (input instanceof Uint8Array) {
    const decoded = decodeTextBytesSmart(input);
    textInput = decoded.text;
    alerts.push({
      severity: 'info',
      code: 'SOURCE_DECODED',
      messageAr: `تمت قراءة الملف المصدر بترميز ${decoded.encodingLabel}.`,
      messageEn: `Source text decoded as ${decoded.encodingLabel}.`,
    });
  } else {
    textInput = input;
  }

  const bookTitle = cleanUnicodeExtractedText(options.title?.trim() || 'كتاب إلكتروني').text;
  const bookAuthor = cleanUnicodeExtractedText(options.author?.trim() || 'Image Solutions Studio').text;
  const chapters = splitContentIntoChapters(textInput, options.mode, bookTitle);
  const autoRtl = chapters.some((c) => c.isRtl) || containsArabicText(bookTitle);
  const isRtl =
    options.direction === 'rtl' ? true : options.direction === 'ltr' ? false : autoRtl;
  const lang = options.language?.trim() || (isRtl ? 'ar' : 'en');
  const dir = isRtl ? 'rtl' : 'ltr';
  const uuid = `urn:uuid:imgsol-${Date.now().toString(16)}`;
  const modifiedIso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');

  const zip = new JSZip();
  // EPUB spec requires `mimetype` first and strictly uncompressed (STORE)
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  zip.file(
    'OEBPS/style.css',
    `body { font-family: "IBM Plex Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif; line-height: 1.8; margin: 1.2em; }
h1, h2, h3 { line-height: 1.35; margin-top: 1.2em; }
blockquote { border-inline-start: 3px solid #7C3AED; padding-inline-start: 1em; opacity: 0.9; }
table { width: 100%; border-collapse: collapse; margin: 1em 0; }
th, td { border: 1px solid #CBD5E1; padding: 6px 8px; }
pre, code { font-family: monospace; direction: ltr; unicode-bidi: embed; }`
  );

  const manifestItems: string[] = [
    `<item id="style" href="style.css" media-type="text/css"/>`,
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
  ];
  const spineItems: string[] = [];
  const navLis: string[] = [];
  const ncxPoints: string[] = [];

  chapters.forEach((ch, idx) => {
    const chId = `ch${idx + 1}`;
    const fileName = `chapter-${String(idx + 1).padStart(2, '0')}.xhtml`;
    const chDir = options.direction && options.direction !== 'auto' ? dir : ch.isRtl ? 'rtl' : 'ltr';
    const xhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${escapeXmlSimple(lang)}" dir="${chDir}">
<head>
  <meta charset="utf-8"/>
  <title>${escapeXmlSimple(ch.title)}</title>
  <link rel="stylesheet" type="text/css" href="style.css"/>
</head>
<body dir="${chDir}">
  ${makeHtmlFragmentXhtmlSafe(ch.htmlBody)}
</body>
</html>`;
    zip.file(`OEBPS/${fileName}`, xhtml);

    manifestItems.push(`<item id="${chId}" href="${fileName}" media-type="application/xhtml+xml"/>`);
    spineItems.push(`<itemref idref="${chId}"/>`);
    navLis.push(`      <li><a href="${fileName}">${escapeXmlSimple(ch.title)}</a></li>`);
    ncxPoints.push(
      `    <navPoint id="navPoint-${idx + 1}" playOrder="${idx + 1}">
      <navLabel><text>${escapeXmlSimple(ch.title)}</text></navLabel>
      <content src="${fileName}"/>
    </navPoint>`
    );
  });

  zip.file(
    'OEBPS/nav.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${escapeXmlSimple(lang)}" dir="${dir}">
<head>
  <meta charset="utf-8"/>
  <title>${escapeXmlSimple(bookTitle)}</title>
  <link rel="stylesheet" type="text/css" href="style.css"/>
</head>
<body dir="${dir}">
  <nav epub:type="toc" id="toc">
    <h1>${isRtl ? 'فهرس الكتاب' : 'Table of Contents'}</h1>
    <ol>
${navLis.join('\n')}
    </ol>
  </nav>
</body>
</html>`
  );

  zip.file(
    'OEBPS/toc.ncx',
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${escapeXmlSimple(uuid)}"/>
  </head>
  <docTitle><text>${escapeXmlSimple(bookTitle)}</text></docTitle>
  <navMap>
${ncxPoints.join('\n')}
  </navMap>
</ncx>`
  );

  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId" xml:lang="${escapeXmlSimple(lang)}">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">${escapeXmlSimple(uuid)}</dc:identifier>
    <dc:title>${escapeXmlSimple(bookTitle)}</dc:title>
    <dc:creator>${escapeXmlSimple(bookAuthor)}</dc:creator>
    <dc:language>${escapeXmlSimple(lang)}</dc:language>
    <meta property="dcterms:modified">${modifiedIso}</meta>
  </metadata>
  <manifest>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine toc="ncx" page-progression-direction="${dir}">
    ${spineItems.join('\n    ')}
  </spine>
</package>`
  );

  const epubBytes = await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const slugName = bookTitle
    .replace(/[\\/:*?"<>|]/g, '')
    .trim()
    .slice(0, 48) || 'ebook';

  return {
    epubBytes,
    fileName: `${slugName}.epub`,
    chapterCount: chapters.length,
    isRtl,
    title: bookTitle,
    alerts,
  };
}

export async function buildSampleEpubBytes(): Promise<{
  fileName: string;
  bytes: Uint8Array;
}> {
  const sampleMarkdown = `# الفصل الأول: أساسيات الأرشفة والكتب الرقمية العربية

تدعم صيغة **EPUB 3.0** عرض النصوص العربية من اليمين إلى اليسار (\`RTL\`) بشكل أصلي مع فهرس تفاعلي (\`nav.xhtml\`) ومتوافق مع أجهزة القراءة الإلكترونية.

> هذه الفقرة نموذج جاهز لاختبار تحويل الكتاب الإلكتروني إلى PDF أو HTML5 أو Markdown محليًا بالكامل.

| العنصر | الدعم | الاتجاه |
| --- | --- | --- |
| اللغة العربية | مدعومة بالكامل | RTL |
| اللغة الإنجليزية | Full Support | LTR |

# Chapter 2: Multilingual Technical Notes

Modern digital publishing pipelines combine **UTF-8 Unicode**, semantic XHTML5 chapters, and clean metadata inside a structured \`OPF\` spine.
`;
  const built = await buildEpubFromContent(sampleMarkdown, {
    mode: 'markdown',
    title: 'دليل النشر الرقمي العربي',
    author: 'Image Solutions – حلول الصور',
    language: 'ar',
    direction: 'rtl',
  });
  return {
    fileName: 'sample-arabic-ebook.epub',
    bytes: built.epubBytes,
  };
}

// ============================================================================
// PART 3: STRUCTURED DATA & CONFIG CONVERTER (JSON <-> YAML <-> XML <-> INI/.env)
// ============================================================================

export type DataFormatKind = 'json' | 'yaml' | 'xml' | 'ini';

export interface StructuredDataConvertResult {
  sourceFormat: DataFormatKind;
  targetFormat: DataFormatKind;
  sourceDecoding?: SmartDecodedTextResult;
  detectedScripts: string[];
  outputText: string;
  parsedValue: unknown;
  topLevelKeysCount: number;
  alerts: FileConversionAlert[];
}

export function detectStructuredDataFormat(rawText: string): DataFormatKind {
  const trimmed = (rawText ?? '').replace(/^\uFEFF/, '').trim();
  if (!trimmed) return 'json';

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      JSON.parse(trimmed);
      return 'json';
    } catch {
      // fall through if malformed JSON vs YAML inline
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) return 'json';
    }
  }

  if (/^(?:<\?xml\b|<[A-Za-z_][\w:.-]*[\s>])/i.test(trimmed)) {
    return 'xml';
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && !l.startsWith(';'));

  const iniSectionHit = lines.some((l) => /^\[[^\]]+\]$/.test(l));
  const iniEqHits = lines.filter((l) => /^[A-Za-z_][\w.-]*\s*=/.test(l)).length;
  const yamlColonHits = lines.filter((l) => /^[^=:[\]]+:\s*(?:$|.+)/.test(l) || /^-\s+/.test(l)).length;

  if (iniSectionHit || (iniEqHits > 0 && iniEqHits >= yamlColonHits)) {
    return 'ini';
  }
  return 'yaml';
}

function parseScalarValue(raw: string): unknown {
  const s = raw.trim();
  if (s === '' || s === 'null' || s === '~') return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(s)) {
    const num = Number(s);
    if (Number.isSafeInteger(num) || s.includes('.')) return num;
  }
  if (
    (s.startsWith('"') && s.endsWith('"') && s.length >= 2) ||
    (s.startsWith("'") && s.endsWith("'") && s.length >= 2)
  ) {
    if (s.startsWith("'")) {
      return s.slice(1, -1).replace(/''/g, "'");
    }
    try {
      return JSON.parse(s);
    } catch {
      return s.slice(1, -1);
    }
  }
  return s;
}

function stripInlineComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
    } else if (ch === '"' && !inSingle && line[i - 1] !== '\\') {
      inDouble = !inDouble;
    } else if (ch === '#' && !inSingle && !inDouble && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i).trimEnd();
    }
  }
  return line;
}

function splitTopLevelCommas(inner: string): string[] {
  const items: string[] = [];
  let cur = '';
  let depth = 0;
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && inner[i - 1] !== '\\') inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '[' || ch === '{') depth += 1;
      else if (ch === ']' || ch === '}') depth -= 1;
      else if (ch === ',' && depth === 0) {
        items.push(cur.trim());
        cur = '';
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim()) items.push(cur.trim());
  return items;
}

function findUnquotedColonIndex(text: string): number {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && text[i - 1] !== '\\') inDouble = !inDouble;
    else if (ch === ':' && !inSingle && !inDouble) {
      if (i + 1 === text.length || /\s/.test(text[i + 1])) {
        return i;
      }
    }
  }
  return -1;
}

function parseYamlValueExpression(raw: string): unknown {
  const s = raw.trim();
  if (s.startsWith('[') && s.endsWith(']')) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    return splitTopLevelCommas(inner).map((item) => parseYamlValueExpression(item));
  }
  if (s.startsWith('{') && s.endsWith('}')) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return {};
    const obj: Record<string, unknown> = {};
    for (const part of splitTopLevelCommas(inner)) {
      const ci = findUnquotedColonIndex(part);
      if (ci > 0) {
        const k = String(parseScalarValue(part.slice(0, ci)));
        obj[k] = parseYamlValueExpression(part.slice(ci + 1));
      }
    }
    return obj;
  }
  return parseScalarValue(s);
}

interface YamlLine {
  indent: number;
  content: string;
  rawLine: string;
  rawIdx: number;
}

export function parseYamlText(yamlText: string): unknown {
  const rawLines = yamlText.replace(/\r\n?/g, '\n').split('\n');
  const lines: YamlLine[] = [];

  for (let rIdx = 0; rIdx < rawLines.length; rIdx++) {
    const rl = rawLines[rIdx];
    const trimmed = rl.trim();
    if (!trimmed || trimmed === '---' || trimmed === '...' || trimmed.startsWith('#')) {
      continue;
    }
    const noComment = stripInlineComment(rl);
    if (!noComment.trim()) continue;
    const indent = noComment.length - noComment.trimStart().length;
    lines.push({ indent, content: noComment.trim(), rawLine: rl, rawIdx: rIdx });
  }

  if (lines.length === 0) return {};

  let idx = 0;

  const parseBlockScalar = (parentIndent: number, mode: '|' | '>', headerRawIdx: number): string => {
    const collected: string[] = [];
    let blockIndent = -1;
    let rIdx = headerRawIdx + 1;
    let lastConsumedRawIdx = headerRawIdx;

    while (rIdx < rawLines.length) {
      const rl = rawLines[rIdx];
      if (!rl.trim()) {
        // Keep blank lines inside an active block if followed by another indented block line
        const nextNonBlank = rawLines.slice(rIdx + 1).find((x) => x.trim().length > 0);
        if (nextNonBlank && (nextNonBlank.length - nextNonBlank.trimStart().length) > parentIndent) {
          collected.push('');
          lastConsumedRawIdx = rIdx;
          rIdx += 1;
          continue;
        }
        break;
      }
      const lineIndent = rl.length - rl.trimStart().length;
      if (lineIndent <= parentIndent) break;
      if (blockIndent === -1) blockIndent = lineIndent;
      collected.push(rl.slice(Math.min(blockIndent, rl.length)).trimEnd());
      lastConsumedRawIdx = rIdx;
      rIdx += 1;
    }

    while (idx < lines.length && lines[idx].rawIdx <= lastConsumedRawIdx) {
      idx += 1;
    }
    return mode === '|' ? collected.join('\n') : collected.join(' ').trim();
  };

  const parseNode = (expectedIndent: number): unknown => {
    if (idx >= lines.length) return null;
    const first = lines[idx];

    if (first.content === '-' || first.content.startsWith('- ')) {
      const arr: unknown[] = [];
      while (
        idx < lines.length &&
        lines[idx].indent === first.indent &&
        (lines[idx].content === '-' || lines[idx].content.startsWith('- '))
      ) {
        const line = lines[idx];
        const rest = line.content.slice(1).trim();
        idx += 1;

        if (!rest) {
          if (idx < lines.length && lines[idx].indent > line.indent) {
            arr.push(parseNode(lines[idx].indent));
          } else {
            arr.push(null);
          }
        } else {
          const colonIdx = findUnquotedColonIndex(rest);
          if (colonIdx > 0) {
            const k = String(parseScalarValue(rest.slice(0, colonIdx)));
            const vStr = rest.slice(colonIdx + 1).trim();
            const itemObj: Record<string, unknown> = {};
            if (!vStr) {
              itemObj[k] =
                idx < lines.length && lines[idx].indent > line.indent
                  ? parseNode(lines[idx].indent)
                  : null;
            } else if (vStr === '|' || vStr === '>') {
              itemObj[k] = parseBlockScalar(line.indent, vStr, line.rawIdx);
            } else {
              itemObj[k] = parseYamlValueExpression(vStr);
            }
            // Merge sibling properties indented past `- `
            const childObjIndent = line.indent + 2;
            while (
              idx < lines.length &&
              lines[idx].indent >= childObjIndent &&
              !lines[idx].content.startsWith('- ') &&
              lines[idx].content !== '-'
            ) {
              const subLine = lines[idx];
              const subColon = findUnquotedColonIndex(subLine.content);
              if (subColon === -1) break;
              const sk = String(parseScalarValue(subLine.content.slice(0, subColon)));
              const sv = subLine.content.slice(subColon + 1).trim();
              idx += 1;
              if (!sv) {
                itemObj[sk] =
                  idx < lines.length && lines[idx].indent > subLine.indent
                    ? parseNode(lines[idx].indent)
                    : null;
              } else if (sv === '|' || sv === '>') {
                itemObj[sk] = parseBlockScalar(subLine.indent, sv, subLine.rawIdx);
              } else {
                itemObj[sk] = parseYamlValueExpression(sv);
              }
            }
            arr.push(itemObj);
          } else {
            arr.push(parseYamlValueExpression(rest));
          }
        }
      }
      return arr;
    }

    // Mapping object
    const colonTest = findUnquotedColonIndex(first.content);
    if (colonTest === -1) {
      idx += 1;
      return parseYamlValueExpression(first.content);
    }

    const obj: Record<string, unknown> = {};
    const mapIndent = first.indent;
    while (
      idx < lines.length &&
      lines[idx].indent === mapIndent &&
      lines[idx].indent >= expectedIndent
    ) {
      const line = lines[idx];
      if (line.content === '-' || line.content.startsWith('- ')) break;
      const ci = findUnquotedColonIndex(line.content);
      if (ci === -1) break;
      const key = String(parseScalarValue(line.content.slice(0, ci)));
      const valPart = line.content.slice(ci + 1).trim();
      idx += 1;

      if (!valPart) {
        if (idx < lines.length && lines[idx].indent > mapIndent) {
          obj[key] = parseNode(lines[idx].indent);
        } else {
          obj[key] = null;
        }
      } else if (valPart === '|' || valPart === '>') {
        obj[key] = parseBlockScalar(mapIndent, valPart, line.rawIdx);
      } else {
        obj[key] = parseYamlValueExpression(valPart);
      }
    }
    return obj;
  };

  return parseNode(lines[0].indent);
}

function needsYamlQuoting(str: string): boolean {
  if (str === '') return true;
  if (/^\s|\s$/.test(str)) return true;
  if (/^(true|false|null|~|yes|no|on|off)$/i.test(str)) return true;
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(str)) return true;
  if (/[:#[\]{}&*!|>'"%@`]/.test(str) || str.startsWith('- ')) return true;
  return false;
}

export function serializeToYamlText(value: unknown, indent = 0): string {
  const pad = '  '.repeat(indent);

  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);
  if (typeof value === 'string') {
    if (value.includes('\n')) {
      const lines = value.split('\n').map((l) => `${'  '.repeat(indent + 1)}${l}`);
      return `|\n${lines.join('\n')}`;
    }
    return needsYamlQuoting(value) ? JSON.stringify(value) : value;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    return value
      .map((item) => {
        if (item !== null && typeof item === 'object' && !Array.isArray(item) && Object.keys(item).length > 0) {
          const entries = Object.entries(item as Record<string, unknown>);
          const [firstK, firstV] = entries[0];
          const firstKeyText = needsYamlQuoting(firstK) ? JSON.stringify(firstK) : firstK;
          const firstValStr =
            firstV !== null && typeof firstV === 'object'
              ? `\n${serializeToYamlText(firstV, indent + 2)}`
              : ` ${serializeToYamlText(firstV, indent + 2)}`;
          const rest = entries
            .slice(1)
            .map(([k, v]) => {
              const kt = needsYamlQuoting(k) ? JSON.stringify(k) : k;
              if (v !== null && typeof v === 'object') {
                return `${'  '.repeat(indent + 1)}${kt}:\n${serializeToYamlText(v, indent + 2)}`;
              }
              return `${'  '.repeat(indent + 1)}${kt}: ${serializeToYamlText(v, indent + 2)}`;
            });
          return [`${pad}- ${firstKeyText}:${firstValStr}`, ...rest].join('\n');
        }
        if (Array.isArray(item)) {
          return `${pad}-\n${serializeToYamlText(item, indent + 1)}`;
        }
        return `${pad}- ${serializeToYamlText(item, indent + 1)}`;
      })
      .join('\n');
  }

  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) return '{}';

  return entries
    .map(([k, v]) => {
      const kt = needsYamlQuoting(k) ? JSON.stringify(k) : k;
      if (v !== null && typeof v === 'object') {
        const emptyObj =
          (Array.isArray(v) && v.length === 0) ||
          (!Array.isArray(v) && Object.keys(v as Record<string, unknown>).length === 0);
        if (emptyObj) {
          return `${pad}${kt}: ${Array.isArray(v) ? '[]' : '{}'}`;
        }
        return `${pad}${kt}:\n${serializeToYamlText(v, indent + 1)}`;
      }
      return `${pad}${kt}: ${serializeToYamlText(v, indent)}`;
    })
    .join('\n');
}

interface XmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  textParts: string[];
}

function xmlNodeToJsValue(node: XmlNode): unknown {
  const rawText = decodeXmlEntitiesSimple(node.textParts.join('')).trim();
  const hasAttrs = Object.keys(node.attrs).length > 0;
  const hasChildren = node.children.length > 0;

  if (!hasAttrs && !hasChildren) {
    return parseScalarValue(rawText) ?? rawText;
  }

  const out: Record<string, unknown> = {};
  if (hasAttrs) {
    out['@attributes'] = node.attrs;
  }
  for (const child of node.children) {
    const val = xmlNodeToJsValue(child);
    if (Object.prototype.hasOwnProperty.call(out, child.tag)) {
      const existing = out[child.tag];
      if (Array.isArray(existing)) {
        existing.push(val);
      } else {
        out[child.tag] = [existing, val];
      }
    } else {
      out[child.tag] = val;
    }
  }
  if (rawText) {
    out['#text'] = rawText;
  }
  return out;
}

export function parseXmlText(xmlText: string): Record<string, unknown> {
  const stripped = xmlText
    .replace(/^\uFEFF/, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();

  if (!stripped) {
    throw new Error('ملف XML فارغ.');
  }

  const stack: XmlNode[] = [];
  let rootNode: XmlNode | null = null;
  const tokenRe = /<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([A-Za-z_][\w:.-]*)([^>]*?)(\/?)>|([^<]+)/g;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(stripped)) !== null) {
    if (match[1] !== undefined) {
      if (stack.length > 0) stack[stack.length - 1].textParts.push(match[1]);
      continue;
    }
    if (match[6] !== undefined) {
      if (stack.length > 0 && match[6].trim()) {
        stack[stack.length - 1].textParts.push(match[6]);
      }
      continue;
    }

    const isClosing = match[2] === '/';
    const tag = match[3];
    const attrRaw = match[4] ?? '';
    const isSelfClosing = match[5] === '/';

    if (isClosing) {
      if (stack.length === 0 || stack[stack.length - 1].tag !== tag) {
        throw new Error(`وسم إغلاق XML غير متطابق: </${tag}>`);
      }
      const popped = stack.pop()!;
      if (stack.length === 0) {
        rootNode = popped;
      }
    } else {
      const node: XmlNode = {
        tag,
        attrs: parseXmlAttributes(attrRaw),
        children: [],
        textParts: [],
      };
      if (stack.length > 0) {
        stack[stack.length - 1].children.push(node);
      } else {
        rootNode = node;
      }
      if (!isSelfClosing) {
        stack.push(node);
      }
    }
  }

  if (stack.length > 0) {
    throw new Error(`يوجد وسم XML غير مغلق: <${stack[stack.length - 1].tag}>`);
  }
  if (!rootNode) {
    throw new Error('لم يتم العثور على عنصر جذري صالح في XML.');
  }

  return { [rootNode.tag]: xmlNodeToJsValue(rootNode) };
}

function toValidXmlTag(rawKey: string, fallback = 'item'): { tag: string; modified: boolean } {
  const cleaned = rawKey.replace(/[^A-Za-z0-9_.-]/g, '_');
  if (!cleaned || !/^[A-Za-z_]/.test(cleaned)) {
    return { tag: `${fallback}_${cleaned || 'node'}`, modified: true };
  }
  return { tag: cleaned, modified: cleaned !== rawKey };
}

export function serializeToXmlText(
  data: unknown,
  options: { rootName?: string } = {}
): { xmlText: string; adaptedTagNames: boolean } {
  let adaptedTagNames = false;
  const rootName = toValidXmlTag(options.rootName || 'root', 'root').tag;

  const renderElement = (tag: string, value: unknown, depth: number): string => {
    const pad = '  '.repeat(depth);
    const valid = toValidXmlTag(tag, 'item');
    if (valid.modified) adaptedTagNames = true;
    const elName = valid.tag;

    if (value === null || value === undefined) {
      return `${pad}<${elName}/>`;
    }
    if (typeof value !== 'object') {
      return `${pad}<${elName}>${escapeXmlSimple(String(value))}</${elName}>`;
    }
    if (Array.isArray(value)) {
      if (value.length === 0) return `${pad}<${elName}/>`;
      return value.map((item) => renderElement(elName, item, depth)).join('\n');
    }

    const obj = value as Record<string, unknown>;
    const rawAttrs =
      obj['@attributes'] && typeof obj['@attributes'] === 'object'
        ? (obj['@attributes'] as Record<string, unknown>)
        : null;
    const attrString = rawAttrs
      ? Object.entries(rawAttrs)
          .map(([ak, av]) => ` ${toValidXmlTag(ak, 'attr').tag}="${escapeXmlSimple(String(av ?? ''))}"`)
          .join('')
      : '';

    const childEntries = Object.entries(obj).filter(([k]) => k !== '@attributes' && k !== '#text');
    const textVal = obj['#text'] !== undefined ? escapeXmlSimple(String(obj['#text'])) : '';

    if (childEntries.length === 0 && !textVal) {
      return `${pad}<${elName}${attrString}/>`;
    }
    if (childEntries.length === 0) {
      return `${pad}<${elName}${attrString}>${textVal}</${elName}>`;
    }

    const childrenXml = childEntries
      .map(([k, v]) => {
        if (Array.isArray(v)) {
          return v.map((item) => renderElement(k, item, depth + 1)).join('\n');
        }
        return renderElement(k, v, depth + 1);
      })
      .join('\n');

    return `${pad}<${elName}${attrString}>${textVal ? `\n${'  '.repeat(depth + 1)}${textVal}` : ''}\n${childrenXml}\n${pad}</${elName}>`;
  };

  let bodyXml: string;
  if (
    data &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    Object.keys(data as Record<string, unknown>).length === 1
  ) {
    const [singleRoot, singleVal] = Object.entries(data as Record<string, unknown>)[0];
    bodyXml = renderElement(singleRoot, singleVal, 0);
  } else {
    bodyXml = renderElement(rootName, data, 0);
  }

  return {
    xmlText: `<?xml version="1.0" encoding="UTF-8"?>\n${bodyXml}`,
    adaptedTagNames,
  };
}

export function parseIniText(iniText: string): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  let currentSection: Record<string, unknown> = result;
  const lines = iniText.replace(/\r\n?/g, '\n').split('\n');

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith(';')) continue;

    const secMatch = trimmed.match(/^\[([^\]]+)\]$/);
    if (secMatch) {
      const secName = secMatch[1].trim();
      if (!result[secName] || typeof result[secName] !== 'object' || Array.isArray(result[secName])) {
        result[secName] = {};
      }
      currentSection = result[secName] as Record<string, unknown>;
      continue;
    }

    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const rawKey = trimmed.slice(0, eqIdx).trim();
      const key = rawKey.replace(/^export\s+/i, '').trim();
      const valRaw = trimmed.slice(eqIdx + 1).trim();
      currentSection[key] = parseScalarValue(valRaw);
    }
  }
  return result;
}

function flattenForIni(
  value: unknown,
  prefix: string,
  target: Array<[string, string]>,
  state: { flattened: boolean }
): void {
  if (value === null || value === undefined) {
    target.push([prefix, '']);
    return;
  }
  if (typeof value !== 'object') {
    const str = String(value);
    const formatted = /[\s#;"']/.test(str) ? JSON.stringify(str) : str;
    target.push([prefix, formatted]);
    return;
  }
  state.flattened = true;
  if (Array.isArray(value)) {
    value.forEach((item, idx) => flattenForIni(item, `${prefix}.${idx}`, target, state));
    return;
  }
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    flattenForIni(v, prefix ? `${prefix}.${k}` : k, target, state);
  }
}

export function serializeToIniText(data: unknown): { iniText: string; flattenedNested: boolean } {
  const state = { flattened: false };
  const topScalars: Array<[string, string]> = [];
  const sections: Array<{ name: string; entries: Array<[string, string]> }> = [];

  if (Array.isArray(data)) {
    state.flattened = true;
    data.forEach((item, idx) => {
      const entries: Array<[string, string]> = [];
      flattenForIni(item, '', entries, state);
      sections.push({ name: `item_${idx + 1}`, entries });
    });
  } else if (data && typeof data === 'object') {
    for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
      if (v !== null && typeof v === 'object') {
        const entries: Array<[string, string]> = [];
        if (Array.isArray(v)) {
          state.flattened = true;
          v.forEach((item, idx) => flattenForIni(item, `item_${idx}`, entries, state));
        } else {
          for (const [sk, sv] of Object.entries(v as Record<string, unknown>)) {
            flattenForIni(sv, sk, entries, state);
          }
        }
        sections.push({ name: k, entries });
      } else {
        flattenForIni(v, k, topScalars, state);
      }
    }
  } else {
    topScalars.push(['value', String(data ?? '')]);
  }

  const lines: string[] = [];
  for (const [k, v] of topScalars) {
    lines.push(`${k}=${v}`);
  }
  for (const sec of sections) {
    if (lines.length > 0) lines.push('');
    lines.push(`[${sec.name}]`);
    for (const [k, v] of sec.entries) {
      lines.push(`${k}=${v}`);
    }
  }

  return { iniText: lines.join('\n'), flattenedNested: state.flattened };
}

/**
 * Bidirectional structured configuration & data converter (JSON <-> YAML <-> XML <-> INI/.env)
 * with automatic script/encoding recovery and explicit structural losslessness alerts.
 */
export function convertStructuredDataFormat(
  input: string | Uint8Array,
  options: {
    sourceFormat?: 'auto' | DataFormatKind;
    targetFormat: DataFormatKind;
    indent?: number;
    rootXmlName?: string;
  }
): StructuredDataConvertResult {
  const alerts: FileConversionAlert[] = [];
  let sourceDecoding: SmartDecodedTextResult | undefined;
  let cleanText: string;

  if (input instanceof Uint8Array) {
    sourceDecoding = decodeTextBytesSmart(input);
    cleanText = sourceDecoding.text;
    if (sourceDecoding.wasRepairedMojibake || !sourceDecoding.encodingLabel.startsWith('UTF-8')) {
      alerts.push({
        severity: 'info',
        code: 'ENCODING_RECOVERED',
        messageAr: `تم فك ترميز الملف بنجاح (${sourceDecoding.encodingLabel}) مع الحفاظ الكامل على الحروف العربية والعالمية.`,
        messageEn: `Decoded input successfully (${sourceDecoding.encodingLabel}) preserving Arabic & international Unicode characters.`,
      });
    }
  } else {
    const rep = attemptMojibakeRepair(input ?? '');
    const cleaned = cleanUnicodeExtractedText(rep.text);
    cleanText = cleaned.text;
    if (rep.repaired) {
      alerts.push({
        severity: 'info',
        code: 'MOJIBAKE_REPAIRED',
        messageAr: `تم إصلاح تشوه الترميز (${rep.repairedFrom}) تلقائيًا قبل التحويل.`,
        messageEn: `Repaired garbled mojibake (${rep.repairedFrom}) cleanly before parsing.`,
      });
    }
  }

  if (!cleanText.trim()) {
    throw new Error('النص المدخل فارغ. الصق JSON أو YAML أو XML أو INI للتحويل.');
  }

  const sourceFormat: DataFormatKind =
    !options.sourceFormat || options.sourceFormat === 'auto'
      ? detectStructuredDataFormat(cleanText)
      : options.sourceFormat;

  let parsedValue: unknown;
  try {
    if (sourceFormat === 'json') {
      parsedValue = JSON.parse(cleanText);
    } else if (sourceFormat === 'yaml') {
      parsedValue = parseYamlText(cleanText);
    } else if (sourceFormat === 'xml') {
      parsedValue = parseXmlText(cleanText);
    } else {
      parsedValue = parseIniText(cleanText);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Parse error';
    throw new Error(`تعذر تحليل صيغة ${sourceFormat.toUpperCase()}: ${msg}`);
  }

  const indent = options.indent ?? 2;
  let outputText = '';

  if (options.targetFormat === 'json') {
    outputText = JSON.stringify(parsedValue, null, indent);
  } else if (options.targetFormat === 'yaml') {
    outputText = serializeToYamlText(parsedValue, 0);
  } else if (options.targetFormat === 'xml') {
    const xmlRes = serializeToXmlText(parsedValue, { rootName: options.rootXmlName || 'root' });
    outputText = xmlRes.xmlText;
    if (xmlRes.adaptedTagNames) {
      alerts.push({
        severity: 'info',
        code: 'XML_TAG_ADAPTED',
        messageAr: 'تم تعديل بعض المفاتيح لتطابق قواعد تسمية وسوم XML القياسية.',
        messageEn: 'Adapted non-ASCII or numeric keys to valid XML tag identifiers.',
      });
    }
  } else {
    const iniRes = serializeToIniText(parsedValue);
    outputText = iniRes.iniText;
    if (iniRes.flattenedNested) {
      alerts.push({
        severity: 'warning',
        code: 'INI_FLATTENED_HIERARCHY',
        messageAr: 'صيغة INI / .env مسطّحة بطبيعتها؛ تم تحويل المستويات المتداخلة والمصفوفات إلى مفاتيح نقطية (key.subkey) للحفاظ على كافة القيم.',
        messageEn: 'INI / .env is flat by spec; deep nested objects and arrays were flattened to dot-notation keys (key.subkey) so zero data was dropped.',
      });
    }
  }

  const topLevelKeysCount = Array.isArray(parsedValue)
    ? parsedValue.length
    : parsedValue && typeof parsedValue === 'object'
    ? Object.keys(parsedValue as Record<string, unknown>).length
    : 1;

  return {
    sourceFormat,
    targetFormat: options.targetFormat,
    sourceDecoding,
    detectedScripts: detectScriptsInText(cleanText).scripts,
    outputText,
    parsedValue,
    topLevelKeysCount,
    alerts,
  };
}
