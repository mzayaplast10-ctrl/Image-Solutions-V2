import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  attemptMojibakeRepair,
  cleanUnicodeExtractedText,
  decodeTextBytesSmart,
  detectParagraphDirection,
  detectScriptsInText,
} from '../src/lib/multilingualTextEngine.ts';
import { parseCsvToStructuredSheet, parseXlsxWorkbook } from '../src/lib/pdfOfficeEngine.ts';
import {
  convertCsvToOdsWorkbook,
  convertDocxToOdt,
  convertPptxToOdp,
  convertXlsxToOds,
  parseOdpPresentation,
  parseOdsWorkbook,
  parseOdtDocument,
} from '../src/lib/fileOfficeEngine.ts';
import { convertCsvToJson, inspectFileBinaryAndMetadata } from '../src/lib/fileSimpleEngine.ts';
import { buildDocxFromExtractedPages, buildXlsxFromTables } from '../src/lib/pdfExtractEngine.ts';

// Helper: encode Unicode Arabic string to genuine Windows-1256 single bytes using exact WHATWG mapping
const WIN1256_ENCODER_MAP = (() => {
  const dec = new TextDecoder('windows-1256');
  const map = new Map<string, number>();
  for (let b = 0x80; b <= 0xff; b++) {
    const ch = dec.decode(new Uint8Array([b]));
    if (ch && ch !== '\uFFFD' && !map.has(ch)) {
      map.set(ch, b);
    }
  }
  return map;
})();

function encodeArabicToWindows1256(str: string): Uint8Array {
  const bytes: number[] = [];
  for (const ch of str) {
    const code = ch.charCodeAt(0);
    if (code < 0x80) {
      bytes.push(code);
    } else {
      bytes.push(WIN1256_ENCODER_MAP.get(ch) ?? 0x3f);
    }
  }
  return new Uint8Array(bytes);
}

test('decodes Windows-1256 Arabic ANSI CSV bytes without mojibake', () => {
  const arabicCsv = 'الاسم,المدينة,القسم\nسارة محمد,الرياض,الهندسة\nأحمد علي,القاهرة,التصميم';
  const win1256Bytes = encodeArabicToWindows1256(arabicCsv);

  const decoded = decodeTextBytesSmart(win1256Bytes);
  assert.match(decoded.encodingLabel, /Windows-1256|ISO-8859-6/i);
  assert.ok(decoded.text.includes('الاسم,المدينة,القسم'));
  assert.ok(decoded.text.includes('سارة محمد'));
  assert.equal(decoded.dominantDirection, 'rtl');

  const sheetRes = parseCsvToStructuredSheet(win1256Bytes);
  assert.equal(sheetRes.sheet.rowCount, 3);
  assert.equal(sheetRes.sheet.rows[0][0], 'الاسم');
  assert.equal(sheetRes.sheet.isRtl, true);
});

test('decodes UTF-16 LE BOM and BOM-less UTF-16 LE TSV cleanly', () => {
  const text = 'المنتج\tالسعر\nدفتر\t45';
  // 1) With BOM
  const bufBom = new Uint8Array(2 + text.length * 2);
  bufBom[0] = 0xff;
  bufBom[1] = 0xfe;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    bufBom[2 + i * 2] = code & 0xff;
    bufBom[2 + i * 2 + 1] = code >> 8;
  }
  const resBom = decodeTextBytesSmart(bufBom);
  assert.equal(resBom.hasBom, true);
  assert.equal(resBom.encodingLabel, 'UTF-16 LE (BOM)');
  assert.equal(resBom.text, text);

  // 2) BOM-less UTF-16 LE (ASCII + Arabic)
  const asciiText = 'Name\tCity\tStatus\nTariq\tAmman\tActive';
  const bufNoBom = new Uint8Array(asciiText.length * 2);
  for (let i = 0; i < asciiText.length; i++) {
    const code = asciiText.charCodeAt(i);
    bufNoBom[i * 2] = code & 0xff;
    bufNoBom[i * 2 + 1] = code >> 8;
  }
  const resNoBom = decodeTextBytesSmart(bufNoBom);
  assert.equal(resNoBom.encodingLabel, 'UTF-16 LE');
  assert.equal(resNoBom.text, asciiText);
});

test('repairs UTF-8-as-Latin1/Win1252 mojibake across Arabic, French, and Cyrillic', () => {
  const original = 'مرحبا بالعالم - Café Zürich - Привет мир';
  const utf8Bytes = new TextEncoder().encode(original);
  // Misread UTF-8 bytes as Windows-1252 (exact real-world Excel CSV bug)
  const garbled = new TextDecoder('windows-1252').decode(utf8Bytes);
  assert.notEqual(garbled, original);

  const repaired = attemptMojibakeRepair(garbled);
  assert.equal(repaired.repaired, true);
  assert.equal(repaired.text, original);

  // Also test automatic repair inside convertCsvToJson
  const garbledCsv = new TextDecoder('windows-1252').decode(
    new TextEncoder().encode('المدينة,المشروع\nالرياض,نخبة')
  );
  const jsonRes = convertCsvToJson(garbledCsv);
  assert.equal(jsonRes.headers[0], 'المدينة');
  assert.equal(jsonRes.records[0]['المشروع'], 'نخبة');
  assert.ok(jsonRes.alerts.some((a) => a.code === 'MOJIBAKE_REPAIRED'));
});

test('repairs Windows-1256 bytes previously misread as Windows-1252', () => {
  const arabic = 'الجدول,الاسم,العنوان';
  const win1256 = encodeArabicToWindows1256(arabic);
  const garbled = new TextDecoder('windows-1252').decode(win1256);

  const repaired = attemptMojibakeRepair(garbled);
  assert.equal(repaired.repaired, true);
  assert.equal(repaired.text, arabic);
});

test('normalizes Arabic Presentation Forms & OOXML escapes into standard Unicode NFC', () => {
  // Broken isolated forms for "لا إله" + OOXML _x000D__x000A_ escape
  const raw = '\uFEFB \uFEF9\uFEDF\uFEEA_x000D__x000A_Test\u202E';
  const cleaned = cleanUnicodeExtractedText(raw);
  assert.equal(cleaned.changedPresentationForms, true);
  assert.equal(cleaned.text, 'لا لإله\nTest');
});

test('detects multi-script families & sets accurate per-paragraph BiDi direction', () => {
  const mixed = 'السلام عليكم\nHello World\nПривет';
  const info = detectScriptsInText(mixed);
  assert.ok(info.scripts.some((s) => s.includes('Arabic')));
  assert.ok(info.scripts.some((s) => s.includes('Latin')));
  assert.ok(info.scripts.some((s) => s.includes('Cyrillic')));

  assert.equal(detectParagraphDirection('تقرير المبيعات 2026.', false), true);
  assert.equal(detectParagraphDirection('Quarter Q4 Revenue (USD).', true), false);
  assert.equal(detectParagraphDirection('123-456', true), true);
});

test('strips Japanese <rPh> furigana phonetic runs from XLSX sharedStrings', async () => {
  const zip = new JSZip();
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Tokyo" sheetId="1" r:id="rId1"/></sheets>
</workbook>`
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`
  );
  zip.file(
    'xl/sharedStrings.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <si><t>東京</t><rPh sb="0" eb="2"><t>トウキョウ</t></rPh></si>
  <si><t>الرياض_x000D__x000A_مكتب</t></si>
</sst>`
  );
  zip.file(
    'xl/worksheets/sheet1.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row>
  </sheetData>
</worksheet>`
  );
  const bytes = await zip.generateAsync({ type: 'uint8array' });
  const wb = await parseXlsxWorkbook(bytes);
  assert.equal(wb.sheets[0].rows[0][0], '東京');
  assert.equal(wb.sheets[0].rows[0][1], 'الرياض\nمكتب');
});

test('parses nested ODT lists & typed ODS attributes cleanly', async () => {
  const odtZip = new JSZip();
  odtZip.file('mimetype', 'application/vnd.oasis.opendocument.text', { compression: 'STORE' });
  odtZip.file(
    'content.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0">
  <office:body><office:text>
    <text:list>
      <text:list-item>
        <text:p>البند الأول</text:p>
        <text:list><text:list-item><text:p>البند الفرعي</text:p></text:list-item></text:list>
      </text:list-item>
      <text:list-item><text:p>البند الثاني</text:p></text:list-item>
    </text:list>
  </office:text></office:body>
</office:document-content>`
  );
  const parsedOdt = await parseOdtDocument(await odtZip.generateAsync({ type: 'uint8array' }));
  assert.ok(parsedOdt.rawText.includes('البند الأول'));
  assert.ok(parsedOdt.rawText.includes('البند الفرعي'));
  assert.ok(parsedOdt.rawText.includes('البند الثاني'));

  const odsZip = new JSZip();
  odsZip.file('mimetype', 'application/vnd.oasis.opendocument.spreadsheet', { compression: 'STORE' });
  odsZip.file(
    'content.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0">
  <office:body><office:spreadsheet>
    <table:table table:name="Attributes">
      <table:table-row>
        <table:table-cell office:value-type="date" office:date-value="2026-12-18"/>
        <table:table-cell office:value-type="boolean" office:boolean-value="true"/>
        <table:table-cell office:value-type="string" office:string-value="تم الاعتماد"/>
      </table:table-row>
    </table:table>
  </office:spreadsheet></office:body>
</office:document-content>`
  );
  const parsedOds = await parseOdsWorkbook(await odsZip.generateAsync({ type: 'uint8array' }));
  assert.deepEqual(parsedOds.sheets[0].rows[0], ['2026-12-18', 'true', 'تم الاعتماد']);
});

test('performs bidirectional DOCX -> ODT, XLSX -> ODS, CSV -> ODS, and PPTX -> ODP round-trips', async () => {
  const docxBytes = await buildDocxFromExtractedPages(
    [{ pageNumber: 1, text: 'مستند عربي متبادل\nBiDi Check Line', tokens: [], hasArabic: true }],
    { docTitle: 'Arabic Roundtrip', forceRtl: true }
  );
  const { odtBytes } = await convertDocxToOdt(docxBytes);
  const parsedOdt = await parseOdtDocument(odtBytes);
  assert.ok(parsedOdt.rawText.includes('مستند عربي متبادل'));
  assert.equal(parsedOdt.isRtl, true);

  const xlsxBytes = await buildXlsxFromTables([
    {
      id: 't1',
      pageNumber: 1,
      titleAr: 'جدول_عربي',
      titleEn: 'ArabicSheet',
      isRtl: true,
      rows: [
        ['العميل', 'القيمة'],
        ['مؤسسة النور', '1500'],
      ],
    },
  ]);
  const { odsBytes } = await convertXlsxToOds(xlsxBytes);
  const parsedOds = await parseOdsWorkbook(odsBytes);
  assert.equal(parsedOds.sheets[0].rows[1][0], 'مؤسسة النور');

  const csvOds = await convertCsvToOdsWorkbook('Город,Статус\nМосква,Активен', 'CyrillicSheet');
  const parsedCsvOds = await parseOdsWorkbook(csvOds.odsBytes);
  assert.equal(parsedCsvOds.sheets[0].rows[1][0], 'Москва');

  // Minimal PPTX -> ODP
  const pptxZip = new JSZip();
  pptxZip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8"?><p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>`
  );
  pptxZip.file(
    'ppt/slides/slide1.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>الشريحة الأولى</a:t></a:r></a:p><a:p><a:r><a:t>تفاصيل العرض</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld>
</p:sld>`
  );
  const { odpBytes } = await convertPptxToOdp(await pptxZip.generateAsync({ type: 'uint8array' }));
  const parsedOdp = await parseOdpPresentation(odpBytes);
  assert.equal(parsedOdp.slides[0].title, 'الشريحة الأولى');
  assert.equal(parsedOdp.hasRtl, true);
});

test('binary metadata inspector recognizes legacy Windows-1256 CSV & reports detected scripts', async () => {
  const win1256Bytes = encodeArabicToWindows1256('الاسم,المدينة\nطارق,جدة');
  const report = await inspectFileBinaryAndMetadata(win1256Bytes, 'report.csv', 'text/csv');
  assert.equal(report.extensionMatchesSignature, true);
  assert.match(report.encodingLabel, /Windows-1256|ISO-8859-6/i);
  assert.ok(report.properties.some((p) => p.key === 'detectedScripts' && p.value.includes('Arabic')));
});
