import assert from 'node:assert/strict';
import test from 'node:test';
import JSZip from 'jszip';
import {
  buildEpubFromContent,
  buildSampleEpubBytes,
  buildSampleStage3Archive,
  buildTarArchive,
  compressGzipBytes,
  convertArchiveFormat,
  convertStructuredDataFormat,
  createArchiveFromEntries,
  decompressGzipBytes,
  detectStructuredDataFormat,
  inspectArchiveBytes,
  parseEpubArchive,
  parseTarArchive,
} from '../src/lib/fileStage3Engine.ts';

function encodeWindows1256(text: string): Uint8Array {
  const decoder = new TextDecoder('windows-1256');
  const charToByte = new Map<string, number>();
  for (let b = 0; b <= 255; b++) {
    const decoded = decoder.decode(Uint8Array.of(b));
    if (!charToByte.has(decoded)) {
      charToByte.set(decoded, b);
    }
  }
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    out[i] = code < 0x80 ? code : (charToByte.get(text[i]) ?? 0x3f);
  }
  return out;
}

test('Stage F-3 Archive: TAR USTAR + PAX preserves long Arabic UTF-8 filenames and payloads', () => {
  const enc = new TextEncoder();
  const longArabicPath =
    'تقارير-المبيعات-السنوية-2026/فرع-الرياض-المركزي/ملف-بيانات-طويل-جداً-عربي-UTF8.txt';
  const payload = enc.encode('سطر عربي أول\nSecond English Line\n');

  const tarBytes = buildTarArchive([
    { name: 'docs', bytes: new Uint8Array(0), isDirectory: true },
    { name: longArabicPath, bytes: payload },
  ]);

  const parsed = parseTarArchive(tarBytes);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].isDirectory, true);
  assert.equal(parsed[1].safeName, longArabicPath);
  assert.equal(new TextDecoder().decode(parsed[1].bytes), 'سطر عربي أول\nSecond English Line\n');
});

test('Stage F-3 Archive: GZIP round-trip, Zip-Slip defense, and ZIP ↔ TAR.GZ conversion', async () => {
  const enc = new TextEncoder();
  const sampleText = 'مرحبا بالعالم! GZIP & TAR.GZ test payload.';
  const gz = await compressGzipBytes(enc.encode(sampleText));
  const gunzipped = await decompressGzipBytes(gz);
  assert.equal(new TextDecoder().decode(gunzipped), sampleText);

  // Build external TAR containing raw Zip-Slip path (`../../etc/passwd`) with valid USTAR checksum
  const cleanTar = buildTarArchive([
    { name: 'AA/BB/etc/passwd', bytes: enc.encode('blocked') },
    { name: 'safe/تقرير.json', bytes: enc.encode('{"ok":true}') },
  ]);
  const evilTar = new Uint8Array(cleanTar);
  const evilPath = enc.encode('../../etc/passwd');
  evilTar.set(evilPath, 0);
  evilTar.fill(0x20, 148, 156);
  let ck = 0;
  for (let i = 0; i < 512; i++) ck += evilTar[i];
  evilTar.set(enc.encode(ck.toString(8).padStart(6, '0')), 148);
  evilTar[154] = 0;
  evilTar[155] = 0x20;

  const inspected = await inspectArchiveBytes(evilTar, 'audit.tar');
  assert.equal(inspected.sourceFormat, 'tar');
  assert.equal(inspected.unsafePathCount, 1);
  assert.equal(inspected.entries[0].hasUnsafePath, true);
  assert.equal(inspected.entries[0].safeName, 'etc/passwd');
  assert.ok(inspected.alerts.some((a) => a.code === 'ZIP_SLIP_SANITIZED'));

  // Cross convert sample ZIP -> TAR.GZ and back -> ZIP
  const sampleZip = await buildSampleStage3Archive('zip');
  const toTgz = await convertArchiveFormat(sampleZip.bytes, sampleZip.fileName, 'tar.gz');
  assert.equal(toTgz.targetFormat, 'tar.gz');

  const tgzInspected = await inspectArchiveBytes(toTgz.outputBytes, toTgz.outputFileName);
  assert.equal(tgzInspected.sourceFormat, 'tar.gz');
  assert.ok(tgzInspected.entries.some((e) => e.safeName.includes('ملاحظات-عربي.txt')));

  const packedTar = await createArchiveFromEntries(
    [{ name: 'hello.txt', bytes: enc.encode('world') }],
    'tar',
    'demo'
  );
  assert.equal(packedTar.outputFileName, 'demo.tar');
});

test('Stage F-3 EPUB: Builds spec-valid Arabic RTL EPUB 3.0 and converts EPUB -> HTML5 & Markdown', async () => {
  const sample = await buildSampleEpubBytes();
  const zip = await JSZip.loadAsync(sample.bytes);

  // Verify EPUB specification mimetype entry
  const mimetypeText = await zip.file('mimetype')?.async('string');
  assert.equal(mimetypeText, 'application/epub+zip');
  assert.ok(zip.file('META-INF/container.xml'));
  assert.ok(zip.file('OEBPS/content.opf'));
  assert.ok(zip.file('OEBPS/nav.xhtml'));
  assert.ok(zip.file('OEBPS/toc.ncx'));

  const parsed = await parseEpubArchive(sample.bytes);
  assert.equal(parsed.isRtl, true);
  assert.equal(parsed.metadata.pageProgressionDirection, 'rtl');
  assert.equal(parsed.chapters.length, 2);
  assert.match(parsed.chapters[0].plainText, /الأرشفة والكتب الرقمية العربية/);
  assert.match(parsed.fullHtmlDocument, /dir="rtl"/);
  assert.match(parsed.markdownText, /Chapter 2/);

  // Ensure XSS scripts inside XHTML chapters are stripped
  const xssEpub = await buildEpubFromContent(
    '<h1>Safe Title</h1><p>نص آمن</p><script>alert(1)</script>',
    { mode: 'html', title: 'Security Book', author: 'QA', direction: 'rtl' }
  );
  const parsedSafe = await parseEpubArchive(xssEpub.epubBytes);
  assert.equal(parsedSafe.combinedHtmlFragment.includes('<script'), false);
  assert.match(parsedSafe.plainText, /نص آمن/);
});

test('Stage F-3 Structured Data: Bidirectional JSON <-> YAML <-> XML <-> INI & legacy Arabic recovery', () => {
  const sampleObj = {
    appName: 'حلول الصور',
    version: 3,
    enabled: true,
    tags: ['عربي', 'English', 'Fast'],
    server: {
      port: 3000,
      host: 'localhost',
    },
  };

  const jsonInput = JSON.stringify(sampleObj, null, 2);
  assert.equal(detectStructuredDataFormat(jsonInput), 'json');

  // JSON -> YAML -> JSON
  const toYaml = convertStructuredDataFormat(jsonInput, { targetFormat: 'yaml' });
  assert.equal(toYaml.sourceFormat, 'json');
  const backFromYaml = convertStructuredDataFormat(toYaml.outputText, {
    sourceFormat: 'yaml',
    targetFormat: 'json',
  });
  assert.deepEqual(JSON.parse(backFromYaml.outputText), sampleObj);

  // JSON -> XML -> JSON (with root wrapper)
  const toXml = convertStructuredDataFormat(jsonInput, {
    targetFormat: 'xml',
    rootXmlName: 'config',
  });
  assert.match(toXml.outputText, /<appName>حلول الصور<\/appName>/);
  const xmlToJson = convertStructuredDataFormat(toXml.outputText, {
    sourceFormat: 'xml',
    targetFormat: 'json',
  });
  const parsedXmlObj = JSON.parse(xmlToJson.outputText) as {
    config: { appName: string; version: number; enabled: boolean; server: { port: number } };
  };
  assert.equal(parsedXmlObj.config.appName, 'حلول الصور');
  assert.equal(parsedXmlObj.config.server.port, 3000);

  // JSON with nested array -> INI triggers flattening transparency alert
  const toIni = convertStructuredDataFormat(jsonInput, { targetFormat: 'ini' });
  assert.ok(toIni.alerts.some((a) => a.code === 'INI_FLATTENED_HIERARCHY'));
  assert.match(toIni.outputText, /\[server\]/);
  assert.match(toIni.outputText, /port=3000/);

  // Windows-1256 legacy Arabic YAML bytes recover cleanly into UTF-8 JSON
  const win1256Yaml = encodeWindows1256('title: تجربة الإعدادات العربية\nmode: fast\n');
  const winRes = convertStructuredDataFormat(win1256Yaml, { targetFormat: 'json' });
  assert.equal(winRes.sourceFormat, 'yaml');
  assert.match(winRes.outputText, /تجربة الإعدادات العربية/);
  assert.ok(winRes.alerts.some((a) => a.code === 'ENCODING_RECOVERED'));
});

test('Stage F-3 polish: preserves # inside YAML multiline blocks and strips export prefix in .env INI', () => {
  const yamlWithBlock = `title: "Block Test"
notes: |
  # Leading heading inside literal block

  Second line kept after blank line
enabled: true`;
  const parsedYamlRes = convertStructuredDataFormat(yamlWithBlock, {
    sourceFormat: 'yaml',
    targetFormat: 'json',
  });
  const parsedObj = JSON.parse(parsedYamlRes.outputText) as { title: string; notes: string; enabled: boolean };
  assert.equal(parsedObj.enabled, true);
  assert.match(parsedObj.notes, /^# Leading heading inside literal block/);
  assert.match(parsedObj.notes, /Second line kept after blank line/);

  const dotenvExport = `export PORT=3000
export APP_NAME="حلول الصور"`;
  const envToJson = convertStructuredDataFormat(dotenvExport, {
    sourceFormat: 'ini',
    targetFormat: 'json',
  });
  const envObj = JSON.parse(envToJson.outputText) as { PORT: number; APP_NAME: string };
  assert.equal(envObj.PORT, 3000);
  assert.equal(envObj.APP_NAME, 'حلول الصور');
});

