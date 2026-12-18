import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHtmlFromExtractedPages,
  buildPdfToOfficeWarnings,
  buildPptxFromPdfPages,
  buildSampleOfficeFileByPair,
  parseCsvToStructuredSheet,
  parseDocxToStructuredHtml,
  parsePptxPresentation,
  parseXlsxWorkbook,
  sanitizeHtmlForPdfConversion,
} from '../src/lib/pdfOfficeEngine.ts';
import type { PdfDetectedTable, PdfExtractedPageText } from '../src/lib/pdfExtractEngine.ts';

describe('Stage P-7 Office <-> PDF Engine (Word, Excel, PowerPoint, CSV, HTML)', () => {
  it('1. Word (.docx) <-> PDF: parses DOCX RTL structure & paragraphs cleanly via Mammoth', async () => {
    const sample = await buildSampleOfficeFileByPair('word');
    assert.ok(sample.fileName.endsWith('.docx'));
    assert.ok(sample.bytes.length > 500);

    const parsed = await parseDocxToStructuredHtml(sample.bytes);
    assert.equal(parsed.isRtl, true);
    assert.ok(parsed.paragraphCount >= 4);
    assert.ok(parsed.rawText.includes('تقرير مشروع التحول الرقمي'));
    assert.ok(parsed.html.includes('<p>'));
  });

  it('2. Excel (.xlsx) <-> PDF: parses XLSX workbook sheets, RTL flags, numeric & Arabic cells', async () => {
    const sample = await buildSampleOfficeFileByPair('excel');
    assert.ok(sample.fileName.endsWith('.xlsx'));

    const wb = await parseXlsxWorkbook(sample.bytes);
    assert.equal(wb.sheets.length, 1);
    const sheet = wb.sheets[0];
    assert.equal(sheet.isRtl, true);
    assert.equal(sheet.rowCount, 4);
    assert.equal(sheet.colCount, 4);
    assert.equal(sheet.rows[0][0], 'البند / الخدمة');
    assert.equal(sheet.rows[1][3], '1800');
  });

  it('3. PowerPoint (.pptx) <-> PDF: generates and parses multi-slide RTL/LTR PPTX decks accurately', async () => {
    const sample = await buildSampleOfficeFileByPair('powerpoint');
    assert.ok(sample.fileName.endsWith('.pptx'));

    const deck = await parsePptxPresentation(sample.bytes);
    assert.equal(deck.slides.length, 2);
    assert.equal(deck.hasRtl, true);
    assert.ok(deck.slides[0].title.includes('Stage P-7'));
    assert.equal(deck.slides[0].isRtl, true);
    assert.ok(deck.slides[1].title.includes('Quarterly Architecture'));

    // Test PDF -> PPTX generation in editable-text mode
    const pdfPages: PdfExtractedPageText[] = [
      {
        pageNumber: 1,
        hasArabic: true,
        tokens: [],
        text: 'ملخص الأداء السنوي\nنمو المبيعات بنسبة 35% خلال الربع الأخير.',
      },
      {
        pageNumber: 2,
        hasArabic: false,
        tokens: [],
        text: 'Architecture Overview\n100% browser-local PDF processing.',
      },
    ];
    const generatedPptx = await buildPptxFromPdfPages(pdfPages, {
      mode: 'editable-text',
      title: 'Exported Deck',
    });
    const reParsed = await parsePptxPresentation(generatedPptx);
    assert.equal(reParsed.slides.length, 2);
    assert.ok(reParsed.slides[0].title.includes('ملخص الأداء السنوي'));
    assert.ok(reParsed.slides[1].title.includes('Architecture Overview'));
  });

  it('4. CSV <-> PDF: parses UTF-8 BOM CSV delimiters, Arabic RTL cells & quoted fields', async () => {
    const sample = await buildSampleOfficeFileByPair('csv');
    const parsed = parseCsvToStructuredSheet(sample.bytes);
    assert.equal(parsed.delimiter, ',');
    assert.equal(parsed.sheet.isRtl, true);
    assert.equal(parsed.sheet.rowCount, 4);
    assert.equal(parsed.sheet.rows[1][1], 'شركة النور للتقنية');

    // Semicolon + quoted newline edge case
    const customCsv = '\uFEFFName;Note;Amount\r\n"Ali, Omar";"Line 1\nLine 2";450\r\n';
    const customParsed = parseCsvToStructuredSheet(customCsv);
    assert.equal(customParsed.delimiter, ';');
    assert.equal(customParsed.sheet.rows[1][0], 'Ali, Omar');
    assert.equal(customParsed.sheet.rows[1][1], 'Line 1\nLine 2');
    assert.equal(customParsed.sheet.rows[1][2], '450');
  });

  it('5. HTML <-> PDF: sanitizes unsafe scripts/events and builds responsive RTL HTML5 from PDF pages & tables', async () => {
    const dirtyHtml =
      '<html dir="rtl"><body><h1>تقرير</h1><script>alert(1)</script><p onclick="evil()">نص آمن</p><a href="javascript:steal()">link</a></body></html>';
    const clean = sanitizeHtmlForPdfConversion(dirtyHtml);
    assert.equal(clean.isRtl, true);
    assert.ok(clean.strippedUnsafeTagsCount >= 2);
    assert.ok(!clean.html.includes('<script'));
    assert.ok(!clean.html.includes('onclick'));
    assert.ok(!clean.html.includes('javascript:steal'));
    assert.ok(clean.html.includes('نص آمن'));

    const pages: PdfExtractedPageText[] = [
      { pageNumber: 1, hasArabic: true, tokens: [], text: 'مرحبا من ملف PDF' },
    ];
    const tables: PdfDetectedTable[] = [
      {
        id: 't1',
        pageNumber: 1,
        titleAr: 'جدول 1',
        titleEn: 'Table 1',
        isRtl: true,
        rows: [
          ['الخدمة', 'القيمة'],
          ['تحويل HTML', '100%'],
        ],
      },
    ];
    const htmlOut = buildHtmlFromExtractedPages(pages, tables, { title: 'Test Export' });
    assert.ok(htmlOut.includes('dir="rtl"'));
    assert.ok(htmlOut.includes('<table dir="rtl">'));
    assert.ok(htmlOut.includes('تحويل HTML'));
  });

  it('emits honest uncertainty warnings for layout reconstruction, scanned OCR, and table variance', () => {
    const scannedWarnings = buildPdfToOfficeWarnings({
      targetFormat: 'excel',
      isLikelyScanned: true,
      hasGarbledEncoding: false,
      detectedTablesCount: 0,
    });
    const codes = scannedWarnings.map((w) => w.code);
    assert.ok(codes.includes('LAYOUT_RECONSTRUCTION'));
    assert.ok(codes.includes('SCANNED_OCR_NEEDED'));
    assert.ok(codes.includes('TABLE_CELL_VARIANCE'));
  });
});
