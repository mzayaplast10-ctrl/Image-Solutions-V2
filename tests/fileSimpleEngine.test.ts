import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { PDFDocument } from '@cantoo/pdf-lib';
import {
  buildSampleSimpleFiles,
  convertCsvToJson,
  convertHtmlToMarkdown,
  convertJsonToCsv,
  convertTextOrMarkdownToHtml,
  detectCsvDelimiter,
  inspectFileBinaryAndMetadata,
} from '../src/lib/fileSimpleEngine.ts';
import { buildDocxFromExtractedPages } from '../src/lib/pdfExtractEngine.ts';

describe('Stage F-1: Simple File Conversions & Metadata Engine', () => {
  it('detects delimiters accurately and converts Arabic BOM CSV to JSON while preserving leading zeroes and ragged columns', () => {
    const bomCsv = '\uFEFFid;name;code;name\n1;سارة;00412;extra_name\n2;طارق;00999;second;overflow_val';
    assert.equal(detectCsvDelimiter(bomCsv), ';');

    const res = convertCsvToJson(bomCsv, { delimiter: 'auto', inferTypes: true });
    assert.equal(res.delimiter, ';');
    assert.deepEqual(res.headers, ['id', 'name', 'code', 'name_2']);
    assert.equal(res.rowCount, 2);
    assert.equal(res.records[0].id, 1);
    assert.equal(res.records[0].code, '00412');
    assert.equal(res.records[1].name, 'طارق');
    assert.deepEqual(res.records[1]._extraColumns, ['overflow_val']);
    assert.ok(res.alerts.some((a) => a.code === 'DUPLICATE_HEADERS_RENAMED'));
    assert.ok(res.alerts.some((a) => a.code === 'RAGGED_ROW_WIDTH'));
  });

  it('converts nested/heterogeneous JSON into RFC CSV with UTF-8 BOM and formula injection guard', () => {
    const payload = JSON.stringify([
      {
        id: 10,
        profile: { city: 'الرياض', dept: 'الهندسة' },
        formula: '=HYPERLINK("http://bad")',
        balance: -42.5,
      },
      {
        id: 11,
        extraTag: 'urgent',
        profile: { city: 'Cairo' },
        formula: '+1234',
        balance: 99,
      },
    ]);

    const res = convertJsonToCsv(payload, {
      delimiter: ',',
      includeBom: true,
      flattenNested: true,
      escapeFormulas: true,
    });

    assert.ok(res.csvText.startsWith('\uFEFF'));
    assert.ok(res.headers.includes('profile.city'));
    assert.ok(res.headers.includes('extraTag'));
    assert.ok(res.csvText.includes("'=HYPERLINK"));
    assert.ok(res.csvText.includes("'+1234"));
    // Valid negative numeric value remains unescaped numeric!
    assert.ok(res.csvText.includes(',-42.5'));
    assert.ok(res.alerts.some((a) => a.code === 'NESTED_JSON_TRANSFORMED'));
    assert.ok(res.alerts.some((a) => a.code === 'HETEROGENEOUS_JSON_KEYS'));
    assert.ok(res.alerts.some((a) => a.code === 'CSV_FORMULA_SHIELDED'));
  });

  it('converts Arabic Markdown with tables and strips XSS payloads cleanly, plus HTML to Markdown round-trip', () => {
    const md = [
      '# عنوان عربي',
      '',
      '| العنصر | الحالة |',
      '| --- | --- |',
      '| تحويل | متاح |',
      '',
      'نص مع <script>alert(1)</script> و[رابط](javascript:alert(2))',
    ].join('\n');

    const htmlRes = convertTextOrMarkdownToHtml(md, { mode: 'markdown', title: 'اختبار' });
    assert.equal(htmlRes.isRtl, true);
    assert.equal(htmlRes.headingCount, 1);
    assert.equal(htmlRes.tableCount, 1);
    assert.ok(!htmlRes.fullHtmlDocument.includes('<script>'));
    assert.ok(!htmlRes.fullHtmlDocument.includes('javascript:alert'));
    assert.ok(htmlRes.strippedUnsafeTagsCount >= 1);
    assert.ok(htmlRes.sanitizedHtmlFragment.includes('<table>'));

    const backToMd = convertHtmlToMarkdown(htmlRes.sanitizedHtmlFragment);
    assert.ok(backToMd.markdown.includes('# عنوان عربي'));
    assert.ok(backToMd.markdown.includes('| العنصر | الحالة |'));
  });

  it('inspects PDF, OOXML DOCX (with extension spoof check), malicious Zip Slip paths, and PNG binary headers', async () => {
    // 1. Valid PDF with metadata
    const pdf = await PDFDocument.create();
    pdf.setTitle('Audit Document F1');
    pdf.setAuthor('Image Solutions QA');
    pdf.addPage([595, 842]);
    const pdfBytes = await pdf.save({ useObjectStreams: false });
    const pdfReport = await inspectFileBinaryAndMetadata(new Uint8Array(pdfBytes), 'audit.pdf');
    assert.equal(pdfReport.detectedMime, 'application/pdf');
    assert.equal(pdfReport.extensionMatchesSignature, true);
    assert.equal(pdfReport.properties.find((p) => p.key === 'pageCount')?.value, '1');
    assert.equal(pdfReport.properties.find((p) => p.key === 'title')?.value, 'Audit Document F1');

    // 2. Real DOCX disguised as .pdf (spoofing test)
    const docxBytes = await buildDocxFromExtractedPages(
      [
        {
          pageNumber: 1,
          text: 'مستند اختبار عربي',
          tokens: [],
          hasArabic: true,
        },
      ],
      { docTitle: 'Real Docx', forceRtl: true }
    );
    const spoofedReport = await inspectFileBinaryAndMetadata(docxBytes, 'fake-invoice.pdf');
    assert.equal(
      spoofedReport.detectedMime,
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    assert.equal(spoofedReport.extensionMatchesSignature, false);
    assert.ok(spoofedReport.warnings.some((w) => w.code === 'EXTENSION_MISMATCH'));

    // 3. ZIP containing ../ path traversal
    const evilZip = new JSZip();
    evilZip.file('../escape.txt', 'hello');
    const evilZipBytes = await evilZip.generateAsync({ type: 'uint8array' });
    const zipReport = await inspectFileBinaryAndMetadata(evilZipBytes, 'bundle.zip');
    assert.equal(zipReport.detectedMime, 'application/zip');
    assert.ok(zipReport.warnings.some((w) => w.code === 'ZIP_SLIP_PATHS_DETECTED'));
    assert.equal(zipReport.zipEntriesPreview?.[0].hasUnsafePath, true);

    // 4. Minimal PNG binary signature with 640x480 IHDR dimensions
    const pngBytes = new Uint8Array(32);
    pngBytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    const view = new DataView(pngBytes.buffer);
    view.setUint32(16, 640, false);
    view.setUint32(20, 480, false);
    pngBytes[24] = 8;
    const pngReport = await inspectFileBinaryAndMetadata(pngBytes, 'photo.png');
    assert.equal(pngReport.detectedMime, 'image/png');
    assert.equal(pngReport.extensionMatchesSignature, true);
    assert.equal(pngReport.properties.find((p) => p.key === 'dimensions')?.value, '640 × 480');

    // 5. Built-in sample payloads sanity check
    const samples = buildSampleSimpleFiles();
    assert.ok(samples.csvSample.includes('سارة'));
    assert.ok(samples.markdownSample.includes('# تقرير جاهزية'));
  });
});
