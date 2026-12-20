import assert from 'node:assert/strict';
import test, { describe } from 'node:test';
import ExcelJS from 'exceljs';
import {
  cellKey,
  createDefaultExcelTableState,
  exportExcelTableToXlsx,
  resizeGrid,
  updateCellValue,
  MAX_ROWS,
  MAX_COLS,
} from '../src/lib/excelTableStudioEngine.ts';
import {
  evaluateAllFormulas,
  evaluateCellFormula,
} from '../src/lib/excelFormulaEngine.ts';

describe('Excel Formula Engine & Direct Grid Resize', () => {
  test('evaluates default table cascading formulas (=C3*D3 -> =SUM(E3:E6))', () => {
    const state = createDefaultExcelTableState('ar');
    const results = evaluateAllFormulas(state);

    assert.equal(results[cellKey(2, 4)]?.display, '450');
    assert.equal(results[cellKey(3, 4)]?.display, '1600');
    assert.equal(results[cellKey(4, 4)]?.display, '600');
    assert.equal(results[cellKey(5, 4)]?.display, '750');
    assert.equal(results[cellKey(6, 4)]?.display, '3400');
  });

  test('supports SUM, AVERAGE, COUNT, COUNTA, MIN, MAX, ROUND, ABS, IF, percentages, and precedence', () => {
    let state = resizeGrid(createDefaultExcelTableState('en'), 10, 6);
    state = updateCellValue(state, 2, 0, '10');
    state = updateCellValue(state, 3, 0, '20');
    state = updateCellValue(state, 4, 0, 'text');
    state = updateCellValue(state, 5, 0, '30');
    state = updateCellValue(state, 6, 0, '');

    state = updateCellValue(state, 0, 1, '=SUM(A3:A6)');
    state = updateCellValue(state, 1, 1, '=AVERAGE(A3:A6)');
    state = updateCellValue(state, 2, 1, '=COUNT(A3:A7)');
    state = updateCellValue(state, 3, 1, '=COUNTA(A3:A7)');
    state = updateCellValue(state, 4, 1, '=MIN(A3:A6)');
    state = updateCellValue(state, 5, 1, '=MAX(A3:A6)');
    state = updateCellValue(state, 6, 1, '=2+3*4^2');
    state = updateCellValue(state, 7, 1, '=ROUND(10/3, 2)');
    state = updateCellValue(state, 8, 1, '=ABS(-42.5)');
    state = updateCellValue(state, 9, 1, '=IF(A3>=10; 200*15%; 0)');

    assert.equal(evaluateCellFormula(state, 0, 1).display, '60');
    assert.equal(evaluateCellFormula(state, 1, 1).display, '20');
    assert.equal(evaluateCellFormula(state, 2, 1).display, '3');
    assert.equal(evaluateCellFormula(state, 3, 1).display, '4');
    assert.equal(evaluateCellFormula(state, 4, 1).display, '10');
    assert.equal(evaluateCellFormula(state, 5, 1).display, '30');
    assert.equal(evaluateCellFormula(state, 6, 1).display, '50');
    assert.equal(evaluateCellFormula(state, 7, 1).display, '3.33');
    assert.equal(evaluateCellFormula(state, 8, 1).display, '42.5');
    assert.equal(evaluateCellFormula(state, 9, 1).display, '30');

    // Case-insensitive and absolute refs
    state = updateCellValue(state, 0, 2, '=sum($a$3:$A$6)');
    assert.equal(evaluateCellFormula(state, 0, 2).display, '60');
  });

  test('detects division by zero, circular refs, unknown functions, and out-of-bounds refs', () => {
    let state = createDefaultExcelTableState('en');
    state = updateCellValue(state, 2, 4, '=10/0');
    assert.equal(evaluateCellFormula(state, 2, 4).display, '#DIV/0!');

    state = updateCellValue(state, 3, 4, '=E5');
    state = updateCellValue(state, 4, 4, '=E4');
    assert.equal(evaluateCellFormula(state, 3, 4).display, '#CIRC!');

    state = updateCellValue(state, 5, 4, '=NOPE(1,2)');
    assert.equal(evaluateCellFormula(state, 5, 4).display, '#NAME?');

    state = updateCellValue(state, 1, 4, '=Z99');
    assert.equal(evaluateCellFormula(state, 1, 4).display, '#REF!');
  });

  test('resizeGrid expands to 50x12 cleanly and shrinks safely with merge clamping', () => {
    const base = createDefaultExcelTableState('ar');
    const expanded = resizeGrid(base, 50, 12);
    assert.equal(expanded.rowCount, 50);
    assert.equal(expanded.colCount, 12);
    assert.equal(expanded.rowHeights.length, 50);
    assert.equal(expanded.colWidths.length, 12);
    assert.equal(expanded.cells[cellKey(0, 0)].value, base.cells[cellKey(0, 0)].value);

    // Clamps above maximum
    const maxed = resizeGrid(expanded, 999, 999);
    assert.equal(maxed.rowCount, MAX_ROWS);
    assert.equal(maxed.colCount, MAX_COLS);

    // Shrinking removes out-of-bounds cells & clamps row-0 banner merge A1:E1 -> A1:C1
    const shrunk = resizeGrid(expanded, 4, 3);
    assert.equal(shrunk.rowCount, 4);
    assert.equal(shrunk.colCount, 3);
    assert.equal(shrunk.cells[cellKey(6, 4)], undefined);
    assert.deepEqual(shrunk.merges, [{ r1: 0, c1: 0, r2: 0, c2: 2 }]);
  });

  test('exported .xlsx preserves original live formulas alongside calculated display', async () => {
    const state = createDefaultExcelTableState('ar');
    const bytes = await exportExcelTableToXlsx(state);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    const ws = wb.worksheets[0];

    assert.deepEqual(ws.getCell('E3').value, { formula: 'C3*D3' });
    assert.deepEqual(ws.getCell('E7').value, { formula: 'SUM(E3:E6)' });
  });
});
