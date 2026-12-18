import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { parseZipArchive } from '../src/lib/zipArchive.ts';
import {
  buildDocxFromExtractedPages,
  buildPlainTextFromPages,
  buildXlsxFromTables,
  detectGarbledPdfEncoding,
  detectTablesFromTokens,
  extractRawJpegXObjectsFromPdf,
  repairCorruptPdfTokenText,
  searchAcrossExtractedPages,
  serializeTableToCsv,
} from '../src/lib/pdfExtractEngine.ts';

// Minimal valid JPEG SOI..EOI bytes (~1x1 JFIF) for PDF XObject embedding & lossless extraction test
const TINY_JPG_BYTES = Uint8Array.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43,
  0x00, 0x03, 0x02, 0x02, 0x03, 0x02, 0x02, 0x03, 0x03, 0x03, 0x03, 0x04,
  0x03, 0x03, 0x04, 0x05, 0x08, 0x05, 0x05, 0x04, 0x04, 0x05, 0x0a, 0x07,
  0x07, 0x06, 0x08, 0x0c, 0x0a, 0x0c, 0x0c, 0x0b, 0x0a, 0x0b, 0x0b, 0x0d,
  0x0e, 0x12, 0x10, 0x0d, 0x0e, 0x11, 0x0e, 0x0b, 0x0b, 0x10, 0x16, 0x10,
  0x11, 0x13, 0x14, 0x15, 0x15, 0x15, 0x0c, 0x0f, 0x17, 0x18, 0x16, 0x14,
  0x18, 0x12, 0x14, 0x15, 0x14, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01,
  0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xff, 0xc4, 0x00, 0x1f, 0x00, 0x00,
  0x01, 0x05, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08,
  0x09, 0x0a, 0x0b, 0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f,
  0x00, 0xfb, 0xd5, 0x00, 0x00, 0x00, 0x00, 0xff, 0xd9,
]);

describe('Stage P-5 PDF Search, Text/DOCX, Table CSV/XLSX & Image Extraction Engine', () => {
  it('searches Arabic diacritics/normalized phrases and English phrases across pages with snippet & hit boxes', () => {
    const pages = [
      {
        pageNumber: 1,
        text: 'تَقْرِيرُ المَبِيعَاتِ السنوي لشركة النور',
        hasArabic: true,
        tokens: [
          { pageNumber: 1, str: 'تقرير', x: 0.65, y: 0.1, width: 0.1, height: 0.03 },
          { pageNumber: 1, str: 'المبيعات', x: 0.5, y: 0.1, width: 0.12, height: 0.03 },
        ],
      },
      {
        pageNumber: 2,
        text: 'Quarterly Revenue Report Q4',
        hasArabic: false,
        tokens: [
          { pageNumber: 2, str: 'Quarterly', x: 0.1, y: 0.15, width: 0.15, height: 0.03 },
          { pageNumber: 2, str: 'Revenue', x: 0.27, y: 0.15, width: 0.14, height: 0.03 },
        ],
      },
    ];

    const arHits = searchAcrossExtractedPages(pages, 'تقرير المبيعات');
    assert.equal(arHits.length, 1);
    assert.equal(arHits[0].pageNumber, 1);
    assert.ok(arHits[0].boxes.length >= 2);

    const enHits = searchAcrossExtractedPages(pages, 'revenue report');
    assert.equal(enHits.length, 1);
    assert.equal(enHits[0].pageNumber, 2);

    const txt = buildPlainTextFromPages(pages, { includePageHeaders: true });
    assert.ok(txt.includes('=== Page 1 ==='));
    assert.ok(txt.includes('Quarterly Revenue Report Q4'));
  });

  it('builds a valid OOXML DOCX archive containing Arabic <w:bidi/> and <w:rtl/> tags', () => {
    const docxBytes = buildDocxFromExtractedPages(
      [
        { pageNumber: 1, text: 'عقد تقديم خدمات استشارية', hasArabic: true, tokens: [] },
        { pageNumber: 2, text: 'Appendix A Summary', hasArabic: false, tokens: [] },
      ],
      { docTitle: 'تقرير مستخرج' }
    );

    const parsed = parseZipArchive(docxBytes);
    assert.ok(parsed.has('[Content_Types].xml'));
    assert.ok(parsed.has('_rels/.rels'));
    assert.ok(parsed.has('word/document.xml'));

    const docXml = new TextDecoder().decode(parsed.get('word/document.xml')!);
    assert.ok(docXml.includes('<w:bidi/>'), 'DOCX must include <w:bidi/> for Arabic RTL paragraphs');
    assert.ok(docXml.includes('<w:rtl/>'), 'DOCX must include <w:rtl/> runs for Arabic script');
    assert.ok(docXml.includes('عقد تقديم خدمات استشارية'));
    assert.ok(docXml.includes('Appendix A Summary'));
  });

  it('clusters 2D positioned PDF tokens into RTL tables and exports CSV (BOM) and OOXML XLSX', () => {
    // RTL Arabic invoice table rows: rightmost column x=0.72, middle x=0.45, leftmost x=0.18
    const tokens = [
      { pageNumber: 1, str: 'البند', x: 0.72, y: 0.2, width: 0.1, height: 0.02 },
      { pageNumber: 1, str: 'الكمية', x: 0.45, y: 0.2, width: 0.09, height: 0.02 },
      { pageNumber: 1, str: 'الإجمالي', x: 0.18, y: 0.2, width: 0.1, height: 0.02 },

      { pageNumber: 1, str: 'تصميم واجهة', x: 0.72, y: 0.25, width: 0.14, height: 0.02 },
      { pageNumber: 1, str: '2', x: 0.45, y: 0.25, width: 0.04, height: 0.02 },
      { pageNumber: 1, str: '4500', x: 0.18, y: 0.25, width: 0.07, height: 0.02 },

      { pageNumber: 1, str: 'برمجة محرك', x: 0.72, y: 0.3, width: 0.13, height: 0.02 },
      { pageNumber: 1, str: '1', x: 0.45, y: 0.3, width: 0.04, height: 0.02 },
      { pageNumber: 1, str: '8000', x: 0.18, y: 0.3, width: 0.07, height: 0.02 },
    ];

    const tables = detectTablesFromTokens(tokens, { direction: 'auto' });
    assert.equal(tables.length, 1);
    assert.equal(tables[0].isRtl, true);
    assert.equal(tables[0].rows.length, 3);
    // RTL column order: rightmost column ('البند') appears as column 0
    assert.deepEqual(tables[0].rows[0], ['البند', 'الكمية', 'الإجمالي']);
    assert.deepEqual(tables[0].rows[1], ['تصميم واجهة', '2', '4500']);

    const csv = serializeTableToCsv(tables[0].rows, true);
    assert.ok(csv.startsWith('\uFEFF'), 'CSV should begin with UTF-8 BOM for Arabic Excel');
    assert.ok(csv.includes('تصميم واجهة,2,4500'));

    const xlsxBytes = buildXlsxFromTables(tables);
    const parsedXlsx = parseZipArchive(xlsxBytes);
    assert.ok(parsedXlsx.has('xl/workbook.xml'));
    assert.ok(parsedXlsx.has('xl/worksheets/sheet1.xml'));
    const sheetXml = new TextDecoder().decode(parsedXlsx.get('xl/worksheets/sheet1.xml')!);
    assert.ok(sheetXml.includes('rightToLeft="1"'), 'RTL Excel sheet must set rightToLeft="1"');
    assert.ok(sheetXml.includes('<c r="C2"><v>4500</v></c>'));
  });

  it('extracts embedded JPEG XObject streams losslessly from PDF documents', async () => {
    const doc = await PDFDocument.create();
    const p1 = doc.addPage([400, 400]);
    const jpgImg = await doc.embedJpg(TINY_JPG_BYTES);
    p1.drawImage(jpgImg, { x: 40, y: 40, width: 120, height: 120 });
    const pdfBytes = await doc.save();

    const extracted = await extractRawJpegXObjectsFromPdf(pdfBytes);
    assert.equal(extracted.length, 1);
    assert.equal(extracted[0].mimeType, 'image/jpeg');
    assert.equal(extracted[0].widthPx, 1);
    assert.equal(extracted[0].heightPx, 1);
    assert.deepEqual(extracted[0].bytes, TINY_JPG_BYTES);
  });

  it('detects corrupt Arabic CMap/GID mojibake, repairs shifted Arabic/digits, and matches normalized digits in search', () => {
    const shiftedWord = repairCorruptPdfTokenText('ΔϳγϧΟϟ');
    assert.equal(shiftedWord.wasRepaired, true);
    assert.equal(shiftedWord.stillGarbled, false);
    assert.equal(shiftedWord.text, 'لجنسية');

    const fullPhrase = repairCorruptPdfTokenText('ΩϋΎγϣϡϠόϣ ˰ϟϲϧϭέΗϛϟ·ΔϟΎΣ');
    assert.equal(fullPhrase.wasRepaired, true);
    assert.equal(fullPhrase.stillGarbled, false);
    assert.equal(fullPhrase.text, 'حالة إلكتروني لـ معلم مساعد');

    const governorate = repairCorruptPdfTokenText('ΔυϓΎΣϣ');
    assert.equal(governorate.text, 'محافظة');

    const shiftedDigits = repairCorruptPdfTokenText('˻̂˹˹́˻˹˺˾˹˺˿˹˺');
    assert.equal(shiftedDigits.wasRepaired, true);
    assert.equal(shiftedDigits.stillGarbled, false);
    assert.equal(shiftedDigits.text, '٢٩٠٠٨٢٠١٥٠١٦٠١');

    const exoticGid = repairCorruptPdfTokenText('࣮ࣷऍࣕฯ๘อ࣯ࣣࣳ');
    assert.equal(exoticGid.stillGarbled, true);

    const report = detectGarbledPdfEncoding('Ωϭϛϟ ˼̀˻̀˻́˾ ࣮ࣷऍࣕฯ๘');
    assert.equal(report.isGarbled, true);
    assert.equal(detectGarbledPdfEncoding('جدول البيانات المالية 2026').isGarbled, false);

    // Search should match Arabic-Indic numerals via Western query digits
    const digitHits = searchAcrossExtractedPages(
      [{ pageNumber: 1, text: 'الرقم القومي ٢٩٠٠٨٢٠١٥٠١٦٠١', hasArabic: true, tokens: [] }],
      '29008'
    );
    assert.equal(digitHits.length, 1);
  });

  it('preserves RTL word order inside multi-word Arabic table cells rather than reversing words LTR', () => {
    // Two tokens forming one Arabic label 'الرقم القومي' (الرقم on the right, القومي on the left)
    // paired with a value column on the left
    const tokens = [
      { pageNumber: 1, str: 'الرقم', x: 0.78, y: 0.2, width: 0.06, height: 0.02 },
      { pageNumber: 1, str: 'القومي', x: 0.71, y: 0.2, width: 0.06, height: 0.02 },
      { pageNumber: 1, str: '29008201501601', x: 0.35, y: 0.2, width: 0.14, height: 0.02 },

      { pageNumber: 1, str: 'تاريخ', x: 0.78, y: 0.26, width: 0.05, height: 0.02 },
      { pageNumber: 1, str: 'الميلاد', x: 0.71, y: 0.26, width: 0.06, height: 0.02 },
      { pageNumber: 1, str: '19900820', x: 0.35, y: 0.26, width: 0.09, height: 0.02 },
    ];

    const tables = detectTablesFromTokens(tokens, { direction: 'rtl' });
    assert.equal(tables.length, 1);
    assert.deepEqual(tables[0].rows[0], ['الرقم القومي', '29008201501601']);
    assert.deepEqual(tables[0].rows[1], ['تاريخ الميلاد', '19900820']);
  });
});
