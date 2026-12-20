import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {
  addColumn,
  addRow,
  adjustDecimalsInRange,
  applyBordersToRange,
  applyColumnWidthsToIndices,
  applyNumberFormatToRange,
  applyRowHeightsToIndices,
  applyStyleToRange,
  applyUniformColumnWidth,
  applyUniformRowHeight,
  autoFitColumnWidths,
  autoNumberColumn,
  canMoveColumn,
  canMoveRow,
  cellKey,
  cmToPx,
  colIndexToLetter,
  createDefaultExcelTableState,
  deleteColumn,
  deleteRow,
  exportExcelTableToXlsx,
  findMatchesInTable,
  formatValueWithNumFmt,
  MAX_COL_WIDTH,
  MAX_ROW_HEIGHT,
  mergeCellsInRange,
  MIN_COL_WIDTH,
  MIN_ROW_HEIGHT,
  moveColumn,
  moveRow,
  NUM_FMT_CURRENCY,
  NUM_FMT_PERCENT,
  parseCellInputValue,
  pxToCm,
  replaceInTable,
  sanitizeSheetName,
  setColumnWidth,
  setRowHeight,
  sortRowsByColumn,
  unmergeCellsInRange,
  updateCellValue,
} from '../src/lib/excelTableStudioEngine.ts';
import { importXlsxBufferToWorkbook } from '../src/lib/excelWorkbookIo.ts';

describe('Excel Table Studio Engine & Real XLSX Exporter', () => {
  it('converts column indices to Excel letters and sanitizes sheet names', () => {
    assert.equal(colIndexToLetter(0), 'A');
    assert.equal(colIndexToLetter(25), 'Z');
    assert.equal(colIndexToLetter(26), 'AA');
    assert.equal(colIndexToLetter(27), 'AB');

    assert.equal(sanitizeSheetName('Sales/Q1:*?[2026]'), 'Sales Q1    2026');
    assert.equal(sanitizeSheetName(''), 'Sheet1');
    assert.equal(sanitizeSheetName('A'.repeat(45)).length, 31);
  });

  it('parses numbers, leading-zero strings, and native Excel formulas accurately', () => {
    assert.equal(parseCellInputValue(''), null);
    assert.equal(parseCellInputValue('1250'), 1250);
    assert.equal(parseCellInputValue('45.75'), 45.75);
    assert.equal(parseCellInputValue('0501234567'), '0501234567');
    assert.deepEqual(parseCellInputValue('=SUM(E3:E6)'), { formula: 'SUM(E3:E6)' });
    assert.equal(parseCellInputValue('تقرير عربي'), 'تقرير عربي');
  });

  it('handles add, delete, move rows/columns and merge/unmerge safely', () => {
    const base = createDefaultExcelTableState('ar');
    assert.equal(base.direction, 'rtl');
    assert.equal(base.merges.length, 2);

    // Add row shifts footer merge down
    const afterAddRow = addRow(base, 2);
    assert.equal(afterAddRow.rowCount, base.rowCount + 1);
    assert.deepEqual(afterAddRow.merges[1], { r1: 7, c1: 0, r2: 7, c2: 3 });

    // Delete inserted row brings it back
    const afterDelRow = deleteRow(afterAddRow, 2);
    assert.equal(afterDelRow.rowCount, base.rowCount);
    assert.deepEqual(afterDelRow.merges[1], { r1: 6, c1: 0, r2: 6, c2: 3 });

    // Move unmerged rows swaps cell values & heights
    const resized = setRowHeight(setRowHeight(base, 2, 55), 3, 72);
    assert.equal(canMoveRow(resized, 2, 3), true);
    const movedRow = moveRow(resized, 2, 3);
    assert.equal(movedRow.cells[cellKey(2, 0)].value, base.cells[cellKey(3, 0)].value);
    assert.equal(movedRow.rowHeights[2], 72);
    assert.equal(movedRow.rowHeights[3], 55);

    // Merge cells vertically and verify vertical move guard blocks crossing merge
    const mergedVert = mergeCellsInRange(base, { r1: 2, c1: 1, r2: 3, c2: 1 });
    assert.equal(canMoveRow(mergedVert, 2, 3), false);

    // Unmerge restores movement
    const unmerged = unmergeCellsInRange(mergedVert, { r1: 2, c1: 1, r2: 3, c2: 1 });
    assert.equal(canMoveRow(unmerged, 2, 3), true);

    // Column add / delete / move with horizontal merge guard
    const withCol = addColumn(base, 5);
    assert.equal(withCol.colCount, base.colCount + 1);
    assert.equal(canMoveColumn(base, 0, 1), false); // row 0 and 6 are merged horizontally
    const withoutCol = deleteColumn(withCol, 5);
    assert.equal(withoutCol.colCount, base.colCount);
  });

  it('exports a real readable .xlsx preserving RTL, header/footer, merges, sizes, formulas, and styles', async () => {
    let state = createDefaultExcelTableState('ar');
    state = setColumnWidth(state, 0, 280);
    state = setRowHeight(state, 0, 56);
    state = updateCellValue(state, 2, 0, 'خطة تسويق 2026');
    state = updateCellValue(state, 2, 1, '0509988776');
    state = applyStyleToRange(
      state,
      { r1: 2, c1: 0, r2: 2, c2: 0 },
      { bold: true, italic: true, fontSize: 13, color: '#FFFFFF', bgColor: '#0F766E', align: 'center', border: 'all' }
    );
    state.headerText = 'تقرير تجريبي — رأس الصفحة';
    state.footerText = 'تذييل الصفحة — نسخة معتمدة';

    const bytes = await exportExcelTableToXlsx(state);
    assert.ok(bytes instanceof Uint8Array);
    assert.ok(bytes.byteLength > 2000, 'Expected a real ZIP/XLSX binary');
    // PK zip magic header
    assert.equal(bytes[0], 0x50);
    assert.equal(bytes[1], 0x4b);

    const readWb = new ExcelJS.Workbook();
    await readWb.xlsx.load(bytes.buffer as ArrayBuffer);
    const ws = readWb.worksheets[0];
    assert.ok(ws, 'Worksheet missing in exported workbook');

    assert.equal(ws.views[0]?.rightToLeft, true);
    assert.equal(ws.headerFooter.oddHeader, 'تقرير تجريبي — رأس الصفحة');
    assert.equal(ws.headerFooter.oddFooter, 'تذييل الصفحة — نسخة معتمدة');

    assert.equal(ws.getColumn(1).width, 40); // 280 / 7 = 40
    assert.equal(ws.getRow(1).height, 42); // 56 * 0.75 = 42

    // Verify merged ranges exist (A1:E1 and A7:D7)
    const merges = (ws.model.merges as string[]) || [];
    assert.ok(merges.includes('A1:E1'), `Expected A1:E1 merge, got ${JSON.stringify(merges)}`);
    assert.ok(merges.includes('A7:D7'), `Expected A7:D7 merge, got ${JSON.stringify(merges)}`);

    // Verify Arabic cell value, leading-zero string, formula, and formatting
    const cellA3 = ws.getCell('A3');
    assert.equal(cellA3.value, 'خطة تسويق 2026');
    assert.equal(cellA3.font?.bold, true);
    assert.equal(cellA3.font?.italic, true);
    assert.equal(cellA3.font?.size, 13);
    assert.equal(cellA3.alignment?.horizontal, 'center');

    assert.equal(ws.getCell('B3').value, '0509988776');

    const totalCell = ws.getCell('E7');
    assert.deepEqual(totalCell.value, { formula: 'SUM(E3:E6)' });
  });

  it('supports uniform sizing, Auto-Fit, advanced borders (color/style/sides), wrap/valign, and Freeze First Row round-trip', async () => {
    let state = createDefaultExcelTableState('ar');

    // Uniform width & height (range vs whole table)
    state = applyUniformColumnWidth(state, 160, { r1: 0, c1: 1, r2: 0, c2: 2 });
    assert.equal(state.colWidths[1], 160);
    assert.equal(state.colWidths[2], 160);
    assert.notEqual(state.colWidths[0], 160);

    state = applyUniformColumnWidth(state, 180);
    assert.ok(state.colWidths.every((w) => w === 180));

    state = applyUniformRowHeight(state, 48);
    assert.ok(state.rowHeights.every((h) => h === 48));

    // Auto-Fit widens columns containing longer text while ignoring merged title banner
    state = updateCellValue(state, 2, 0, 'وصف تفصيلي طويل جداً للاختبار التلقائي لعرض العمود');
    state = updateCellValue(state, 2, 2, '5');
    const fitted = autoFitColumnWidths(state);
    assert.ok(fitted.colWidths[0] > fitted.colWidths[2], 'Long text col should be wider than numeric col');

    // Advanced borders: outer-thick around RTL range [r:2..3, c:1..2]
    state = applyBordersToRange(
      fitted,
      { r1: 2, c1: 1, r2: 3, c2: 2 },
      'outer-thick',
      '#DC2626',
      'medium'
    );
    // In RTL, c1=1 is the RIGHT outer edge, c2=2 is the LEFT outer edge
    assert.equal(state.cells[cellKey(2, 1)].style?.borderSides?.top, true);
    assert.equal(state.cells[cellKey(2, 1)].style?.borderSides?.right, true);
    assert.equal(state.cells[cellKey(2, 1)].style?.borderSides?.left, false);
    assert.equal(state.cells[cellKey(3, 2)].style?.borderSides?.bottom, true);
    assert.equal(state.cells[cellKey(3, 2)].style?.borderSides?.left, true);
    assert.equal(state.cells[cellKey(2, 1)].style?.borderLineStyle, 'thick');
    assert.equal(state.cells[cellKey(2, 1)].style?.borderColor, '#DC2626');

    // Dashed custom border color on row 4, plus top/bottom/wrap/valign/freeze
    state = applyBordersToRange(state, { r1: 4, c1: 0, r2: 4, c2: 0 }, 'all', '#4F46E5', 'dashed');
    state = applyStyleToRange(
      state,
      { r1: 4, c1: 0, r2: 4, c2: 0 },
      { verticalAlign: 'top', wrapText: false }
    );
    state = applyStyleToRange(
      state,
      { r1: 5, c1: 0, r2: 5, c2: 0 },
      { verticalAlign: 'bottom', wrapText: true }
    );
    state.freezeFirstRow = true;

    const bytes = await exportExcelTableToXlsx(state);
    const reimported = await importXlsxBufferToWorkbook(bytes, 'rtl');
    const sheet = reimported.sheets[0];

    assert.equal(sheet.freezeFirstRow, true);
    assert.equal(sheet.cells[cellKey(4, 0)].style?.verticalAlign, 'top');
    assert.equal(sheet.cells[cellKey(4, 0)].style?.wrapText, false);
    assert.equal(sheet.cells[cellKey(4, 0)].style?.borderLineStyle, 'dashed');
    assert.equal(sheet.cells[cellKey(4, 0)].style?.borderColor, '#4F46E5');
    assert.equal(sheet.cells[cellKey(5, 0)].style?.verticalAlign, 'bottom');
    assert.equal(sheet.cells[cellKey(5, 0)].style?.wrapText, true);
    assert.equal(sheet.cells[cellKey(2, 1)].style?.borderLineStyle, 'thick');
    assert.equal(sheet.cells[cellKey(2, 1)].style?.borderColor, '#DC2626');
  });

  it('converts px/cm accurately and resizes only non-contiguous selected columns or rows with clamping', () => {
    // 96 DPI: 1 cm = 96 / 2.54 px ≈ 37.8 px; 5 cm ≈ 189 px
    assert.equal(pxToCm(96), 2.54);
    assert.equal(cmToPx(2.54), 96);
    assert.equal(cmToPx(5), 189);
    assert.equal(cmToPx(3.5), 132);
    assert.equal(pxToCm(132), 3.49);
    assert.ok(Math.abs(pxToCm(cmToPx(3.5)) - 3.5) <= 0.02);

    const base = createDefaultExcelTableState('ar');
    const origCols = [...base.colWidths];
    const origRows = [...base.rowHeights];

    // Resize non-contiguous columns [0, 2, 4] (and ignore out-of-bounds indices safely)
    const targetColPx = cmToPx(4.5); // 170 px
    const colResized = applyColumnWidthsToIndices(base, [0, 2, 4, 99, -1], targetColPx);
    assert.equal(colResized.colWidths[0], targetColPx);
    assert.equal(colResized.colWidths[2], targetColPx);
    assert.equal(colResized.colWidths[4], targetColPx);
    // Neighboring unselected columns remain completely untouched
    assert.equal(colResized.colWidths[1], origCols[1]);
    assert.equal(colResized.colWidths[3], origCols[3]);

    // Clamping for extreme column widths
    const colMinClamped = applyColumnWidthsToIndices(base, [1], 5);
    assert.equal(colMinClamped.colWidths[1], MIN_COL_WIDTH);
    const colMaxClamped = applyColumnWidthsToIndices(base, [1], 5000);
    assert.equal(colMaxClamped.colWidths[1], MAX_COL_WIDTH);

    // Resize non-contiguous rows [1, 3]
    const targetRowPx = cmToPx(1.5); // 57 px
    const rowResized = applyRowHeightsToIndices(base, [1, 3, 99, -2], targetRowPx);
    assert.equal(rowResized.rowHeights[1], targetRowPx);
    assert.equal(rowResized.rowHeights[3], targetRowPx);
    assert.equal(rowResized.rowHeights[0], origRows[0]);
    assert.equal(rowResized.rowHeights[2], origRows[2]);
    assert.equal(rowResized.rowHeights[4], origRows[4]);

    // Clamping for extreme row heights
    const rowMinClamped = applyRowHeightsToIndices(base, [0], 2);
    assert.equal(rowMinClamped.rowHeights[0], MIN_ROW_HEIGHT);
    const rowMaxClamped = applyRowHeightsToIndices(base, [0], 2000);
    assert.equal(rowMaxClamped.rowHeights[0], MAX_ROW_HEIGHT);
  });

  it('supports smart row sorting, auto-numbering, find & replace, and number formatting round-trip', async () => {
    let state = createDefaultExcelTableState('ar');
    // Default AR table: row 0 merged title, row 1 headers, rows 2..5 data, row 6 merged total
    // Col 3 prices are: 450, 800, 120, 250
    const ascResult = sortRowsByColumn(state, 3, 'asc');
    assert.equal(ascResult.sortedCount, 4);
    assert.equal(ascResult.skippedReason, undefined);
    // Row 2 should now be 120 (تراخيص برمجيات مكتبية)
    assert.equal(ascResult.state.cells[cellKey(2, 3)].value, '120');
    assert.equal(ascResult.state.cells[cellKey(2, 0)].value, 'تراخيص برمجيات مكتبية');
    // Row 5 should now be 800 (تصميم هوية ومواد تسويقية)
    assert.equal(ascResult.state.cells[cellKey(5, 3)].value, '800');
    assert.equal(ascResult.state.cells[cellKey(5, 0)].value, 'تصميم هوية ومواد تسويقية');
    // Title banner & footer total stay anchored
    assert.equal(ascResult.state.cells[cellKey(0, 0)].value, 'تقرير الميزانية والمشتريات الشهرية');
    assert.equal(ascResult.state.cells[cellKey(6, 4)].value, '=SUM(E3:E6)');

    const descResult = sortRowsByColumn(ascResult.state, 3, 'desc');
    assert.equal(descResult.state.cells[cellKey(2, 3)].value, '800');
    assert.equal(descResult.state.cells[cellKey(5, 3)].value, '120');

    // Sorting a block that overlaps a vertical merge is safely rejected
    const withVertMerge = mergeCellsInRange(state, { r1: 2, c1: 1, r2: 3, c2: 1 });
    const blockedSort = sortRowsByColumn(withVertMerge, 3, 'asc');
    assert.equal(blockedSort.skippedReason, 'merged');

    // Auto-Number fills body rows 2..5 with 1, 2, 3, 4
    const numbered = autoNumberColumn(descResult.state, 2);
    assert.equal(numbered.filledCount, 4);
    assert.equal(numbered.state.cells[cellKey(2, 2)].value, '1');
    assert.equal(numbered.state.cells[cellKey(3, 2)].value, '2');
    assert.equal(numbered.state.cells[cellKey(4, 2)].value, '3');
    assert.equal(numbered.state.cells[cellKey(5, 2)].value, '4');

    // Find & Replace (wholeCell, partial, replace single vs all)
    const matches = findMatchesInTable(numbered.state, 'تسويق', { wholeCell: false });
    assert.ok(matches.length >= 2);
    const wholeMatches = findMatchesInTable(numbered.state, 'تسويق', { wholeCell: true });
    assert.equal(wholeMatches.length, 1);
    const replaced = replaceInTable(numbered.state, 'تسويق', 'دعاية', { wholeCell: true });
    assert.equal(replaced.replacedCount, 1);
    assert.equal(findMatchesInTable(replaced.state, 'تسويق', { wholeCell: true }).length, 0);
    assert.equal(findMatchesInTable(replaced.state, 'دعاية', { wholeCell: true }).length, 1);

    // Number formatting display helpers
    assert.equal(formatValueWithNumFmt('12345.6', NUM_FMT_CURRENCY), '12,345.60');
    assert.equal(formatValueWithNumFmt('0.256', NUM_FMT_PERCENT), '25.6%');
    assert.equal(formatValueWithNumFmt('0501234567', NUM_FMT_CURRENCY), '0501234567');

    // Apply currency, percent, and adjust decimals, then verify .xlsx round-trip
    state = applyNumberFormatToRange(replaced.state, { r1: 2, c1: 3, r2: 2, c2: 3 }, NUM_FMT_CURRENCY);
    state = adjustDecimalsInRange(state, { r1: 2, c1: 3, r2: 2, c2: 3 }, 1); // #,##0.000
    assert.equal(state.cells[cellKey(2, 3)].style?.numFmt, '#,##0.000');
    state = adjustDecimalsInRange(state, { r1: 2, c1: 3, r2: 2, c2: 3 }, -1); // #,##0.00
    state = applyNumberFormatToRange(state, { r1: 3, c1: 3, r2: 3, c2: 3 }, NUM_FMT_PERCENT);

    const bytes = await exportExcelTableToXlsx(state);
    const reimported = await importXlsxBufferToWorkbook(bytes, 'rtl');
    const sheet = reimported.sheets[0];

    assert.equal(sheet.cells[cellKey(2, 3)].style?.numFmt, NUM_FMT_CURRENCY);
    assert.equal(sheet.cells[cellKey(3, 3)].style?.numFmt, NUM_FMT_PERCENT);
  });
});
