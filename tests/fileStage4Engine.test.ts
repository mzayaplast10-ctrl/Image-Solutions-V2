import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  buildSampleArabicSubtitleSrt,
  buildSampleSqlDump,
  compareBinaryBuffers,
  computeAllFileHashes,
  computeCrc32Hex,
  computeMd5Hex,
  convertAndShiftSubtitles,
  detectSubtitleFormat,
  exportSqlTableToFormat,
  generateSqlFromTabular,
  mergeOrderedChunks,
  parseSqlDump,
  splitBytesIntoChunks,
} from '../src/lib/fileStage4Engine.ts';
import { parseXlsxWorkbook } from '../src/lib/pdfOfficeEngine.ts';

function encodeWindows1256(text: string): Uint8Array {
  const map: Record<string, number> = {
    'ء': 0xc1, 'آ': 0xc2, 'أ': 0xc3, 'ؤ': 0xc4, 'إ': 0xc5, 'ئ': 0xc6,
    'ا': 0xc7, 'ب': 0xc8, 'ة': 0xc9, 'ت': 0xca, 'ث': 0xcb, 'ج': 0xcc,
    'ح': 0xcd, 'خ': 0xce, 'د': 0xcf, 'ذ': 0xd0, 'ر': 0xd1, 'ز': 0xd2,
    'س': 0xd3, 'ش': 0xd4, 'ص': 0xd5, 'ض': 0xd6, 'ط': 0xd8, 'ظ': 0xd9,
    'ع': 0xda, 'غ': 0xdb, 'ف': 0xdd, 'ق': 0xde, 'ك': 0xdf, 'ل': 0xe1,
    'م': 0xe3, 'ن': 0xe4, 'ه': 0xe5, 'و': 0xe6, 'ى': 0xec, 'ي': 0xed,
    'ً': 0xf0, '،': 0xa1,
  };
  const bytes: number[] = [];
  for (const ch of text) {
    if (map[ch] !== undefined) bytes.push(map[ch]);
    else bytes.push(ch.charCodeAt(0) & 0xff);
  }
  return new Uint8Array(bytes);
}

test('SQL Engine: parses CREATE TABLE & INSERT INTO with quoted Arabic values and exports CSV, JSON, and XLSX', async () => {
  const dump = buildSampleSqlDump();
  const parsed = parseSqlDump(dump);

  assert.equal(parsed.tables.length, 2);
  assert.equal(parsed.tables[0].name, 'customers');
  assert.equal(parsed.tables[0].rowCount, 3);
  assert.equal(parsed.tables[0].columns[0].isPrimaryKey, true);
  assert.equal(parsed.tables[0].rows[0][1], 'سارة المنصور');
  assert.equal(parsed.tables[1].name, 'orders');
  assert.equal(parsed.tables[1].rowCount, 2);

  // CSV with UTF-8 BOM
  const csvOut = exportSqlTableToFormat(parsed.tables[0], 'csv', { includeBom: true });
  assert.ok(csvOut.textPreview.startsWith('\uFEFF'));
  assert.match(csvOut.textPreview, /سارة المنصور/);

  // JSON export
  const jsonOut = exportSqlTableToFormat(parsed.tables[0], 'json');
  const jsonRows = JSON.parse(jsonOut.textPreview) as Array<Record<string, unknown>>;
  assert.equal(jsonRows.length, 3);
  assert.equal(jsonRows[2].full_name, 'Daniel Carter');
  assert.equal(jsonRows[2].active, false);

  // Authentic XLSX export round-trip
  const xlsxOut = exportSqlTableToFormat(parsed.tables[0], 'xlsx');
  const wb = await parseXlsxWorkbook(xlsxOut.bytes);
  assert.equal(wb.sheets.length, 1);
  assert.equal(wb.sheets[0].rows[1][1], 'سارة المنصور');
});

test('SQL Engine: recovers Windows-1256 Arabic bytes and compiles CSV/JSON back into SQL dialects', () => {
  const legacySql = encodeWindows1256(
    "CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT);\nINSERT INTO notes VALUES (1, 'ملف تجريبي عربي');"
  );
  const parsed = parseSqlDump(legacySql);
  assert.equal(parsed.tables[0].rows[0][1], 'ملف تجريبي عربي');

  const jsonRecords = JSON.stringify([
    { id: 1, label: 'بند أول, مع فاصلة', price: 12.5, published: true },
    { id: 2, label: "it's working", price: 99, published: false },
  ]);

  const pgSql = generateSqlFromTabular(jsonRecords, {
    dialect: 'postgresql',
    tableName: 'items',
  });
  assert.match(pgSql.sqlText, /CREATE TABLE IF NOT EXISTS "items"/);
  assert.match(pgSql.sqlText, /"id" INTEGER PRIMARY KEY/);
  assert.match(pgSql.sqlText, /'it''s working'/);

  const mysqlSql = generateSqlFromTabular(jsonRecords, {
    dialect: 'mysql',
    tableName: 'items',
  });
  assert.match(mysqlSql.sqlText, /CREATE TABLE IF NOT EXISTS `items`/);
  assert.match(mysqlSql.sqlText, /DOUBLE/);
});

test('Subtitle Engine: converts SRT -> WebVTT/ASS/LRC/TXT, shifts timing, clamps negative starts, and rescues Windows-1256 Arabic', () => {
  const sample = buildSampleArabicSubtitleSrt();
  assert.equal(detectSubtitleFormat(sample), 'srt');

  const toVtt = convertAndShiftSubtitles(sample, {
    targetFormat: 'vtt',
    shiftMs: 1500,
    stripFormattingTags: true,
    includeBom: false,
  });

  assert.equal(toVtt.sourceFormat, 'srt');
  assert.equal(toVtt.cues.length, 3);
  assert.equal(toVtt.cues[0].startMs, 2500);
  assert.ok(toVtt.outputText.startsWith('WEBVTT'));
  assert.match(toVtt.outputText, /00:00:02\.500 --> 00:00:05\.700/);
  assert.doesNotMatch(toVtt.outputText, /<i>/);

  // Negative shift beyond start clamps to 0 with warning alert
  const clamped = convertAndShiftSubtitles(sample, {
    targetFormat: 'srt',
    shiftMs: -3000,
    includeBom: false,
  });
  assert.equal(clamped.cues[0].startMs, 0);
  assert.equal(clamped.clampedZeroCount, 1);
  assert.ok(clamped.alerts.some((a) => a.code === 'SUBTITLE_NEGATIVE_CLAMPED'));

  // ASS + LRC + TXT conversions preserve cue text cleanly
  const toAss = convertAndShiftSubtitles(toVtt.outputText, {
    targetFormat: 'ass',
    wrapRtlEmbedding: true,
    includeBom: false,
  });
  assert.match(toAss.outputText, /Dialogue: 0,/);
  assert.match(toAss.outputText, /\u202B/);

  const toLrc = convertAndShiftSubtitles(toVtt.outputText, { targetFormat: 'lrc', includeBom: false });
  assert.match(toLrc.outputText, /^\[00:02\.50\]/m);

  // Windows-1256 Arabic SRT bytes recover cleanly
  const winSrt = encodeWindows1256(
    '1\r\n00:00:01,000 --> 00:00:03,000\r\nأهلاً وسهلاً بكم\r\n'
  );
  const rescued = convertAndShiftSubtitles(winSrt, { targetFormat: 'txt' });
  assert.equal(rescued.outputText.trim(), 'أهلاً وسهلاً بكم');
  assert.ok(rescued.alerts.some((a) => a.code === 'SUBTITLE_ENCODING_RECOVERED'));
});

test('Hash, Binary Diff & Split/Merge Engine: verifies RFC-1321 MD5, CRC-32, SHA-256, binary byte offsets, and chunk round-trip', async () => {
  // Known MD5 & CRC-32 test vectors
  assert.equal(computeMd5Hex(new Uint8Array(0)), 'd41d8cd98f00b204e9800998ecf8427e');
  assert.equal(
    computeMd5Hex(new TextEncoder().encode('abc')),
    '900150983cd24fb0d6963f7d28e17f72'
  );
  assert.equal(computeCrc32Hex(new TextEncoder().encode('123456789')), 'cbf43926');

  const payloadA = new TextEncoder().encode('Image Solutions Binary Integrity Check 2026');
  const payloadB = new Uint8Array(payloadA);
  payloadB[10] = payloadB[10] ^ 0x01; // Flip 1 bit at offset 10

  const reportA = await computeAllFileHashes(payloadA, 'sample.bin');
  assert.equal(reportA.byteLength, payloadA.length);
  assert.equal(reportA.sha256.length, 64);
  assert.equal(reportA.sha512.length, 128);

  const identicalDiff = await compareBinaryBuffers(payloadA, 'a.bin', new Uint8Array(payloadA), 'b.bin');
  assert.equal(identicalDiff.identical, true);
  assert.equal(identicalDiff.matchPercent, 100);
  assert.equal(identicalDiff.firstDiffOffset, null);

  const mutatedDiff = await compareBinaryBuffers(payloadA, 'a.bin', payloadB, 'b.bin');
  assert.equal(mutatedDiff.identical, false);
  assert.equal(mutatedDiff.differingBytesCount, 1);
  assert.equal(mutatedDiff.firstDiffOffset, 10);

  // Split & re-assemble round-trip (5 KB binary split into 2 KB chunks -> 3 parts)
  const bigBuf = new Uint8Array(5000);
  for (let i = 0; i < bigBuf.length; i++) bigBuf[i] = (i * 31) & 0xff;

  const splitRes = await splitBytesIntoChunks(bigBuf, 'dataset.bin', 2048);
  assert.equal(splitRes.chunks.length, 3);
  assert.equal(splitRes.chunks[0].partName, 'dataset.bin.part-001');
  assert.equal(splitRes.chunks[2].bytes.length, 5000 - 4096);

  // Check generated ZIP archive holds manifest + 3 parts
  const zip = await JSZip.loadAsync(splitRes.zipBytes);
  assert.ok(zip.file('dataset.bin.manifest.json'));
  assert.ok(zip.file('dataset.bin.part-003'));

  // Re-assemble in shuffled order to verify natural numeric sort + SHA-256 verification
  const merged = await mergeOrderedChunks(
    [
      { name: splitRes.chunks[2].partName, bytes: splitRes.chunks[2].bytes },
      { name: splitRes.chunks[0].partName, bytes: splitRes.chunks[0].bytes },
      { name: splitRes.chunks[1].partName, bytes: splitRes.chunks[1].bytes },
    ],
    splitRes.originalSha256
  );

  assert.equal(merged.outputFileName, 'dataset.bin');
  assert.equal(merged.verifiedExpectedSha, true);
  assert.deepEqual(merged.mergedBytes, bigBuf);
});
