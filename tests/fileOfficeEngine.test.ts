import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  buildSampleOdfBytes,
  convertCsvToXlsxWorkbook,
  convertOdpToPptx,
  convertOdsToXlsx,
  convertOdtToDocx,
  convertSpreadsheetBytesToCsvFiles,
  parseDocxToStructuredHtml,
  parseOdpPresentation,
  parseOdsWorkbook,
  parseOdtDocument,
  parsePptxPresentation,
  parseXlsxWorkbook,
} from '../src/lib/fileOfficeEngine.ts';
import { searchTools } from '../src/lib/search.ts';
import { TOOLS } from '../src/registry/tools.ts';

test('parseOdtDocument extracts Arabic RTL headings, paragraphs, tables, and safe HTML', async () => {
  const sample = await buildSampleOdfBytes('odt');
  const parsed = await parseOdtDocument(sample.bytes);

  assert.equal(parsed.isRtl, true);
  assert.ok(parsed.paragraphCount >= 2);
  assert.equal(parsed.tableCount, 1);
  assert.ok(parsed.html.includes('<h1>'));
  assert.ok(parsed.html.includes('<table>'));
  assert.ok(parsed.rawText.includes('OpenDocument'));
});

test('convertOdtToDocx builds valid parseable DOCX preserving Arabic RTL text', async () => {
  const sample = await buildSampleOdfBytes('odt');
  const { docxBytes, parsed } = await convertOdtToDocx(sample.bytes, 'Arabic ODT Export');
  assert.ok(docxBytes.length > 500);
  assert.equal(docxBytes[0], 0x50);
  assert.equal(docxBytes[1], 0x4b);

  const reParsed = await parseDocxToStructuredHtml(docxBytes);
  assert.equal(reParsed.isRtl, parsed.isRtl);
  assert.ok(reParsed.rawText.includes('ODT'));
});

test('parseOdsWorkbook and convertOdsToXlsx preserve sheets, numbers, and RTL', async () => {
  const sample = await buildSampleOdfBytes('ods');
  const workbook = await parseOdsWorkbook(sample.bytes);
  assert.equal(workbook.sheets.length, 1);
  assert.equal(workbook.sheets[0].name, 'المبيعات');
  assert.equal(workbook.sheets[0].isRtl, true);
  assert.equal(workbook.sheets[0].rowCount, 3);
  assert.equal(workbook.sheets[0].colCount, 3);

  const { xlsxBytes } = await convertOdsToXlsx(sample.bytes);
  const reParsed = await parseXlsxWorkbook(xlsxBytes);
  assert.equal(reParsed.sheets.length, 1);
  assert.equal(reParsed.sheets[0].rows[1][0], 'باقة التصميم');
  assert.equal(reParsed.sheets[0].rows[2][2], '2400');
});

test('parseOdpPresentation separates speaker notes cleanly and converts ODP to PPTX', async () => {
  const sample = await buildSampleOdfBytes('odp');
  const pres = await parseOdpPresentation(sample.bytes);
  assert.equal(pres.slides.length, 2);
  assert.equal(pres.hasRtl, true);
  assert.ok(pres.slides[0].notesText.includes('ملاحظات المتحدث'));
  assert.ok(!pres.slides[0].bodyParagraphs.some((b) => b.includes('ملاحظات المتحدث')));

  const { pptxBytes } = await convertOdpToPptx(sample.bytes, 'Test Deck');
  assert.ok(pptxBytes.length > 1000);
  const roundTrip = await parsePptxPresentation(pptxBytes);
  assert.equal(roundTrip.slides.length, 2);
  assert.equal(roundTrip.hasRtl, true);
});

test('convertCsvToXlsxWorkbook and convertSpreadsheetBytesToCsvFiles round-trip cleanly with BOM', async () => {
  const csvSample = 'رقم,المنتج,السعر\n1,باقة الصور,150\n2,باقة PDF,220';
  const { xlsxBytes, sheet } = await convertCsvToXlsxWorkbook(csvSample, 'الفواتير');
  assert.equal(sheet.isRtl, true);
  assert.equal(sheet.rowCount, 3);

  const csvOut = await convertSpreadsheetBytesToCsvFiles(xlsxBytes, 'xlsx', true);
  assert.equal(csvOut.csvFiles.length, 1);
  assert.ok(csvOut.csvFiles[0].csvText.startsWith('\uFEFF'));
  assert.ok(csvOut.csvFiles[0].csvText.includes('باقة الصور'));
});

test('rejects invalid non-PK binaries and blocks Zip-Slip traversal inside ODF containers', async () => {
  await assert.rejects(
    () => parseOdtDocument(new Uint8Array([0x00, 0x01, 0x02, 0x03])),
    /PK/
  );

  const zip = new JSZip();
  zip.file('../../evil.txt', 'bad');
  zip.file('content.xml', '<office:document-content/>');
  const maliciousBytes = await zip.generateAsync({ type: 'uint8array' });

  await assert.rejects(
    () => parseOdsWorkbook(maliciousBytes),
    /تحذير أمني/
  );
});

test('Stage F-2 tools are active in registry and discoverable via Arabic/English search', () => {
  const ids = ['office-to-pdf', 'opendocument-converter', 'excel-csv-converter'];
  for (const id of ids) {
    const tool = TOOLS.find((t) => t.id === id);
    assert.ok(tool, `Expected tool ${id} in registry`);
    assert.equal(tool.status, 'available');
    assert.equal(tool.section, 'file');
    assert.equal(tool.faqs.length, 10);
  }

  const odfSearch = searchTools('تحويل odt الى word', { section: 'file' });
  assert.ok(odfSearch.length > 0);
  assert.equal(odfSearch[0].tool.id, 'opendocument-converter');

  const csvXlsxSearch = searchTools('xlsx to csv عربي', { section: 'file' });
  assert.ok(csvXlsxSearch.length > 0);
  assert.equal(csvXlsxSearch[0].tool.id, 'excel-csv-converter');
});
