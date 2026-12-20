import assert from 'node:assert/strict';
import test, { describe } from 'node:test';
import {
  cellKey,
  createBlankExcelSheetState,
  createDefaultExcelTableState,
  exportWorkbookToXlsx,
  sanitizeUniqueSheetName,
  updateCellValue,
} from '../src/lib/excelTableStudioEngine.ts';
import {
  importCsvTextToWorkbook,
  importXlsxBufferToWorkbook,
  parseCsvToRows,
} from '../src/lib/excelWorkbookIo.ts';

describe('Excel Workbook Import/Export & Multi-Sheet Engine', () => {
  test('sanitizeUniqueSheetName deduplicates identical sheet titles safely', () => {
    const used = new Set<string>();
    assert.equal(sanitizeUniqueSheetName('المبيعات', used), 'المبيعات');
    assert.equal(sanitizeUniqueSheetName('المبيعات', used), 'المبيعات (2)');
    assert.equal(sanitizeUniqueSheetName('المبيعات', used), 'المبيعات (3)');
    assert.equal(sanitizeUniqueSheetName('A'.repeat(40), used).length, 31);
    assert.equal(sanitizeUniqueSheetName('A'.repeat(40), used).length, 31);
  });

  test('parseCsvToRows handles UTF-8 BOM, Arabic, quotes, commas, and semicolons', () => {
    const csvComma = '\uFEFFالاسم,القسم,الراتب\r\n"أحمد, محمد",المحاسبة,5000\r\n"سارة ""العلي""",الموارد,6200\r\n';
    const rows = parseCsvToRows(csvComma);
    assert.equal(rows.length, 3);
    assert.deepEqual(rows[0], ['الاسم', 'القسم', 'الراتب']);
    assert.deepEqual(rows[1], ['أحمد, محمد', 'المحاسبة', '5000']);
    assert.deepEqual(rows[2], ['سارة "العلي"', 'الموارد', '6200']);

    const csvSemi = 'Name;Role;Score\nOmar;Teacher;95\nLina;Admin;98';
    const semiRows = parseCsvToRows(csvSemi);
    assert.equal(semiRows.length, 3);
    assert.deepEqual(semiRows[1], ['Omar', 'Teacher', '95']);
  });

  test('importCsvTextToWorkbook detects RTL Arabic, styles header, and rejects empty CSV', () => {
    const imported = importCsvTextToWorkbook('\uFEFFالاسم,الفصل,الدرجة\nخالد,الأول أ,98\nنورة,الأول أ,100', 'طلاب.csv', 'ltr');
    assert.equal(imported.sourceKind, 'csv');
    assert.equal(imported.sheets.length, 1);
    const sheet = imported.sheets[0];
    assert.equal(sheet.direction, 'rtl');
    assert.equal(sheet.title, 'طلاب');
    assert.equal(sheet.rowCount, 3);
    assert.equal(sheet.colCount, 3);
    assert.equal(sheet.cells[cellKey(0, 0)]?.style?.bold, true);
    assert.equal(sheet.cells[cellKey(2, 2)]?.value, '100');

    assert.throws(() => importCsvTextToWorkbook('   \r\n  ', 'empty.csv', 'rtl'));
  });

  test('multi-sheet XLSX round-trip preserves sheets, RTL/LTR, merges, styles, formulas, and headers/footers', async () => {
    const sheet1 = createDefaultExcelTableState('ar');
    sheet1.title = 'الميزانية';

    let sheet2 = createBlankExcelSheetState('en', 2, 'ltr');
    sheet2.title = 'Summary';
    sheet2.headerText = 'Annual Summary — 2026';
    sheet2.footerText = 'Internal Report';
    sheet2 = updateCellValue(sheet2, 1, 0, 'Total Revenue');
    sheet2 = updateCellValue(sheet2, 1, 1, '12500');
    sheet2 = updateCellValue(sheet2, 2, 1, '7500');
    sheet2 = updateCellValue(sheet2, 3, 1, '=SUM(B2:B3)');

    const bytes = await exportWorkbookToXlsx([sheet1, sheet2]);
    const reimported = await importXlsxBufferToWorkbook(bytes, 'ltr');

    assert.equal(reimported.sourceKind, 'xlsx');
    assert.equal(reimported.sheets.length, 2);

    const s1 = reimported.sheets[0];
    assert.equal(s1.title, 'الميزانية');
    assert.equal(s1.direction, 'rtl');
    assert.equal(s1.cells[cellKey(2, 4)]?.value, '=C3*D3');
    assert.equal(s1.cells[cellKey(6, 4)]?.value, '=SUM(E3:E6)');
    assert.equal(s1.cells[cellKey(0, 0)]?.style?.bold, true);
    assert.equal(s1.cells[cellKey(1, 0)]?.style?.bgColor, '#4F46E5');
    assert.ok(s1.merges.some((m) => m.r1 === 0 && m.c1 === 0 && m.r2 === 0 && m.c2 === 4));

    const s2 = reimported.sheets[1];
    assert.equal(s2.title, 'Summary');
    assert.equal(s2.direction, 'ltr');
    assert.equal(s2.headerText, 'Annual Summary — 2026');
    assert.equal(s2.footerText, 'Internal Report');
    assert.equal(s2.cells[cellKey(1, 0)]?.value, 'Total Revenue');
    assert.equal(s2.cells[cellKey(3, 1)]?.value, '=SUM(B2:B3)');
  });
});
