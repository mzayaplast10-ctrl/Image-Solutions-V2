import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {
  buildExcelStateFromOcrPayload,
  buildTablePayloadFromBboxWords,
  estimateAverageCharWidth,
  extractWordsFromTesseractBlocks,
  parseOcrTableJson,
  stripMarkdownJsonFences,
} from '../src/lib/excelTableOcrEngine.ts';
import { cellKey, exportExcelTableToXlsx } from '../src/lib/excelTableStudioEngine.ts';

describe('AI Table OCR Engine & XLSX Round-Trip', () => {
  it('strips markdown JSON code fences and rejects invalid payloads', () => {
    assert.equal(stripMarkdownJsonFences('```json\n{"cells":[]}\n```'), '{"cells":[]}');
    assert.equal(stripMarkdownJsonFences('  {"cells":[]}  '), '{"cells":[]}');
    assert.throws(() => parseOcrTableJson(''));
    assert.throws(() => parseOcrTableJson('not-json'));
    assert.throws(() => parseOcrTableJson('{"title":"No cells"}'));
  });

  it('parses an Arabic school transcript with merged headers, guards overlaps, and exports valid RTL .xlsx', async () => {
    const mockAiJson = JSON.stringify({
      title: 'كشف درجات الطلاب',
      direction: 'rtl',
      headerText: 'مدرسة النور الثانوية — الفصل الدراسي الأول 2026',
      footerText: 'اعتماد مدير المدرسة: أ. خالد العتيبي',
      rowCount: 5,
      colCount: 4,
      cells: [
        { r: 0, c: 0, text: 'كشف درجات الصف الثالث', colSpan: 4, bold: true, align: 'center', bgColor: '#1E1B4B' },
        { r: 1, c: 0, text: 'المادة', rowSpan: 2, bold: true, align: 'center', bgColor: 'invalid-color' },
        { r: 1, c: 1, text: 'درجات التقييم', colSpan: 2, bold: true, align: 'center', bgColor: '#E0E7FF' },
        { r: 1, c: 3, text: 'الإجمالي', rowSpan: 2, bold: true, align: 'center', bgColor: '#E0E7FF' },
        // Overlapping covered cell emitted erroneously by model — must be skipped safely
        { r: 2, c: 0, text: 'SHOULD_BE_IGNORED' },
        { r: 2, c: 1, text: 'أعمال السنة', bold: true, align: 'center' },
        { r: 2, c: 2, text: 'النهائي', bold: true, align: 'center' },
        { r: 3, c: 0, text: 'الرياضيات' },
        { r: 3, c: 1, text: '38', align: 'center' },
        { r: 3, c: 2, text: '57', align: 'center' },
        { r: 3, c: 3, text: '95', bold: true, align: 'center' },
        { r: 4, c: 0, text: 'الفيزياء' },
        { r: 4, c: 1, text: '36', align: 'center' },
        { r: 4, c: 2, text: '54', align: 'center' },
        { r: 4, c: 3, text: '90', bold: true, align: 'center' },
      ],
    });

    const parsed = parseOcrTableJson(mockAiJson);
    assert.equal(parsed.direction, 'rtl');
    assert.equal(parsed.cells[1].bgColor, undefined); // invalid hex sanitized away

    const state = buildExcelStateFromOcrPayload(parsed, 'en', 'auto');
    assert.equal(state.direction, 'rtl');
    assert.equal(state.rowCount, 5);
    assert.equal(state.colCount, 4);
    assert.equal(state.headerText, 'مدرسة النور الثانوية — الفصل الدراسي الأول 2026');
    assert.equal(state.footerText, 'اعتماد مدير المدرسة: أ. خالد العتيبي');

    // Contrast-safe white text chosen automatically for dark #1E1B4B banner
    assert.equal(state.cells[cellKey(0, 0)].style?.color, '#FFFFFF');
    // Covered overlapping coordinate was ignored safely
    assert.notEqual(state.cells[cellKey(2, 0)].value, 'SHOULD_BE_IGNORED');
    assert.equal(state.merges.length, 4); // A1:D1, A2:A3, B2:C2, D2:D3

    // Round-trip into a real ExcelJS .xlsx file
    const bytes = await exportExcelTableToXlsx(state);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(bytes.buffer as ArrayBuffer);
    const ws = wb.worksheets[0];

    assert.equal(ws.views[0]?.rightToLeft, true);
    assert.equal(ws.headerFooter.oddHeader, 'مدرسة النور الثانوية — الفصل الدراسي الأول 2026');
    assert.equal(ws.headerFooter.oddFooter, 'اعتماد مدير المدرسة: أ. خالد العتيبي');
    assert.equal(ws.getCell('A4').value, 'الرياضيات');
    assert.equal(ws.getCell('D4').value, 95);

    const merges = (ws.model.merges as string[]) || [];
    assert.ok(merges.includes('A1:D1'));
    assert.ok(merges.includes('A2:A3'));
    assert.ok(merges.includes('B2:C2'));
    assert.ok(merges.includes('D2:D3'));
  });

  it('auto-detects RTL/LTR and respects explicit direction override', () => {
    const ltrPayload = parseOcrTableJson(
      JSON.stringify({
        cells: [
          { r: 0, c: 0, text: 'Product' },
          { r: 0, c: 1, text: 'Price' },
        ],
      })
    );
    const autoEn = buildExcelStateFromOcrPayload(ltrPayload, 'en', 'auto');
    assert.equal(autoEn.direction, 'ltr');

    const forcedRtl = buildExcelStateFromOcrPayload(ltrPayload, 'en', 'rtl');
    assert.equal(forcedRtl.direction, 'rtl');
  });

  it('extracts Tesseract block words, filters border noise, and clusters Arabic RTL rows/columns by bbox', () => {
    const blocks = [
      {
        paragraphs: [
          {
            lines: [
              {
                words: [
                  { text: '│', confidence: 80, bbox: { x0: 10, y0: 10, x1: 14, y1: 30 } },
                  { text: 'الاسم', confidence: 92, bbox: { x0: 420, y0: 10, x1: 490, y1: 32 } },
                  { text: 'المادة', confidence: 90, bbox: { x0: 250, y0: 11, x1: 320, y1: 32 } },
                  { text: 'الدرجة', confidence: 91, bbox: { x0: 80, y0: 10, x1: 150, y1: 32 } },
                ],
              },
              {
                words: [
                  { text: 'أحمد', confidence: 88, bbox: { x0: 455, y0: 60, x1: 500, y1: 82 } },
                  { text: 'علي', confidence: 87, bbox: { x0: 415, y0: 60, x1: 448, y1: 82 } },
                  { text: 'الرياضيات', confidence: 90, bbox: { x0: 245, y0: 62, x1: 330, y1: 82 } },
                  { text: '95', confidence: 96, bbox: { x0: 100, y0: 61, x1: 130, y1: 82 } },
                ],
              },
            ],
          },
        ],
      },
    ];

    const words = extractWordsFromTesseractBlocks(blocks);
    assert.equal(words.length, 7); // decorative border '│' dropped

    const payload = buildTablePayloadFromBboxWords(words, {
      fallbackLang: 'ar',
      preferredDirection: 'auto',
    });
    assert.equal(payload.direction, 'rtl');
    assert.equal(payload.rowCount, 2);
    assert.equal(payload.colCount, 3);

    const state = buildExcelStateFromOcrPayload(payload, 'ar', 'auto');
    assert.equal(state.cells[cellKey(0, 0)]?.value, 'الاسم');
    assert.equal(state.cells[cellKey(0, 1)]?.value, 'المادة');
    assert.equal(state.cells[cellKey(0, 2)]?.value, 'الدرجة');
    assert.equal(state.cells[cellKey(1, 0)]?.value, 'أحمد علي');
    assert.equal(state.cells[cellKey(1, 1)]?.value, 'الرياضيات');
    assert.equal(state.cells[cellKey(1, 2)]?.value, '95');
  });

  it('clusters English LTR table words and falls back cleanly to raw text lines when bboxes are absent', () => {
    const enWords = [
      { text: 'Product', confidence: 95, bbox: { x0: 20, y0: 20, x1: 100, y1: 40 } },
      { text: 'Unit', confidence: 93, bbox: { x0: 210, y0: 20, x1: 250, y1: 40 } },
      { text: 'Price', confidence: 94, bbox: { x0: 256, y0: 20, x1: 300, y1: 40 } },
      { text: 'Keyboard', confidence: 95, bbox: { x0: 20, y0: 70, x1: 110, y1: 90 } },
      { text: '45', confidence: 97, bbox: { x0: 230, y0: 70, x1: 255, y1: 90 } },
    ];

    const payload = buildTablePayloadFromBboxWords(enWords, {
      fallbackLang: 'en',
      preferredDirection: 'auto',
    });
    assert.equal(payload.direction, 'ltr');
    assert.equal(payload.rowCount, 2);
    assert.equal(payload.colCount, 2);
    const state = buildExcelStateFromOcrPayload(payload, 'en', 'auto');
    assert.equal(state.cells[cellKey(0, 0)]?.value, 'Product');
    assert.equal(state.cells[cellKey(0, 1)]?.value, 'Unit Price');
    assert.equal(state.cells[cellKey(1, 0)]?.value, 'Keyboard');
    assert.equal(state.cells[cellKey(1, 1)]?.value, '45');

    // Fallback when blocks/words empty
    const fallbackPayload = buildTablePayloadFromBboxWords([], {
      fallbackLang: 'en',
      fallbackRawText: 'Name\tScore\nOmar\t98',
    });
    assert.equal(fallbackPayload.rowCount, 2);
    assert.equal(fallbackPayload.colCount, 2);

    // Rejects completely blank result
    assert.throws(() =>
      buildTablePayloadFromBboxWords([], { fallbackLang: 'ar', fallbackRawText: '   ' })
    );
  });

  it('splits tightly spaced numeric columns when horizontal gap exceeds 1.5x average character width', () => {
    // Font height is 24px (old heuristic would use 27.6px and fuse every column together!).
    // Average char width is ~10px -> threshold is 15px, so 19px gaps cleanly separate A, B, C, D, E
    // while normal 7px word spaces inside a student name stay in column A.
    const words = [
      // Row 0 (RTL): Name | Q1 | Q2 | Q3 | Total
      { text: 'الطالب', confidence: 95, bbox: { x0: 270, y0: 10, x1: 330, y1: 34 } }, // 60/6 = 10
      { text: 'ش1', confidence: 95, bbox: { x0: 230, y0: 10, x1: 250, y1: 34 } }, // gap 20px > 15
      { text: 'ش2', confidence: 95, bbox: { x0: 191, y0: 10, x1: 211, y1: 34 } }, // gap 19px > 15
      { text: 'ش3', confidence: 95, bbox: { x0: 152, y0: 10, x1: 172, y1: 34 } }, // gap 19px > 15
      { text: 'مجموع', confidence: 95, bbox: { x0: 82, y0: 10, x1: 132, y1: 34 } }, // gap 20px > 15
      // Row 1 (RTL): Full name with 7px inner space | 18 | 19 | 20 | 57
      { text: 'محمد', confidence: 94, bbox: { x0: 300, y0: 50, x1: 340, y1: 74 } }, // 40/4 = 10
      { text: 'علي', confidence: 94, bbox: { x0: 263, y0: 50, x1: 293, y1: 74 } }, // gap 7px <= 15 (same cell!)
      { text: '18', confidence: 97, bbox: { x0: 224, y0: 50, x1: 244, y1: 74 } }, // gap 19px > 15
      { text: '19', confidence: 97, bbox: { x0: 185, y0: 50, x1: 205, y1: 74 } }, // gap 19px > 15
      { text: '20', confidence: 97, bbox: { x0: 146, y0: 50, x1: 166, y1: 74 } }, // gap 19px > 15
      { text: '57', confidence: 97, bbox: { x0: 97, y0: 50, x1: 117, y1: 74 } }, // gap 29px > 15
    ];

    const avgCharW = estimateAverageCharWidth(words, 24);
    assert.ok(avgCharW >= 9.5 && avgCharW <= 10.5, `expected ~10px, got ${avgCharW}`);

    const payload = buildTablePayloadFromBboxWords(words, {
      fallbackLang: 'ar',
      preferredDirection: 'auto',
    });

    assert.equal(payload.direction, 'rtl');
    assert.equal(payload.rowCount, 2);
    assert.equal(payload.colCount, 5);

    const state = buildExcelStateFromOcrPayload(payload, 'ar', 'auto');
    assert.equal(state.cells[cellKey(0, 0)]?.value, 'الطالب');
    assert.equal(state.cells[cellKey(0, 1)]?.value, 'ش1');
    assert.equal(state.cells[cellKey(0, 2)]?.value, 'ش2');
    assert.equal(state.cells[cellKey(0, 3)]?.value, 'ش3');
    assert.equal(state.cells[cellKey(0, 4)]?.value, 'مجموع');

    assert.equal(state.cells[cellKey(1, 0)]?.value, 'محمد علي');
    assert.equal(state.cells[cellKey(1, 1)]?.value, '18');
    assert.equal(state.cells[cellKey(1, 2)]?.value, '19');
    assert.equal(state.cells[cellKey(1, 3)]?.value, '20');
    assert.equal(state.cells[cellKey(1, 4)]?.value, '57');
  });

  it('preserves spanning multi-column headers and splits border-glued Tesseract tokens into separate columns', () => {
    // Border-glued token "Omar|95|88" should split into 3 proportional bbox words
    const blocks = [
      {
        paragraphs: [
          {
            lines: [
              {
                words: [
                  { text: 'Student|Math|Sci', confidence: 92, bbox: { x0: 10, y0: 10, x1: 310, y1: 32 } },
                ],
              },
              {
                words: [
                  { text: 'Omar|95|88', confidence: 93, bbox: { x0: 10, y0: 50, x1: 310, y1: 72 } },
                ],
              },
            ],
          },
        ],
      },
    ];

    const extracted = extractWordsFromTesseractBlocks(blocks);
    assert.equal(extracted.length, 6);

    const payload = buildTablePayloadFromBboxWords(extracted, {
      fallbackLang: 'en',
      preferredDirection: 'ltr',
    });
    assert.equal(payload.rowCount, 2);
    assert.equal(payload.colCount, 3);
    const state = buildExcelStateFromOcrPayload(payload, 'en', 'ltr');
    assert.equal(state.cells[cellKey(0, 0)]?.value, 'Student');
    assert.equal(state.cells[cellKey(0, 1)]?.value, 'Math');
    assert.equal(state.cells[cellKey(0, 2)]?.value, 'Sci');
    assert.equal(state.cells[cellKey(1, 0)]?.value, 'Omar');
    assert.equal(state.cells[cellKey(1, 1)]?.value, '95');
    assert.equal(state.cells[cellKey(1, 2)]?.value, '88');

    // Spanning header covering 2 numeric sub-columns must NOT collapse them into 1 column
    const spanWords = [
      { text: 'Item', confidence: 95, bbox: { x0: 10, y0: 10, x1: 60, y1: 32 } },
      { text: 'Scores', confidence: 95, bbox: { x0: 90, y0: 10, x1: 230, y1: 32 } },
      { text: 'Pen', confidence: 95, bbox: { x0: 10, y0: 50, x1: 50, y1: 72 } },
      { text: '12', confidence: 96, bbox: { x0: 90, y0: 50, x1: 115, y1: 72 } },
      { text: '45', confidence: 96, bbox: { x0: 195, y0: 50, x1: 220, y1: 72 } },
    ];
    const spanPayload = buildTablePayloadFromBboxWords(spanWords, {
      fallbackLang: 'en',
      preferredDirection: 'ltr',
    });
    assert.equal(spanPayload.colCount, 3);
    const spanState = buildExcelStateFromOcrPayload(spanPayload, 'en', 'ltr');
    assert.equal(spanState.cells[cellKey(0, 1)]?.value, 'Scores');
    assert.equal(spanState.merges.length, 1);
    assert.deepEqual(spanState.merges[0], { r1: 0, c1: 1, r2: 0, c2: 2 });
    assert.equal(spanState.cells[cellKey(1, 1)]?.value, '12');
    assert.equal(spanState.cells[cellKey(1, 2)]?.value, '45');
  });
});
