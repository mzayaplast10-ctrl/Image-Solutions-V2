import assert from 'node:assert/strict';
import test from 'node:test';
import ExcelJS from 'exceljs';
import {
  ALL_EXCEL_TEMPLATES,
  EXCEL_TEMPLATE_CATEGORIES,
  buildExcelStateFromTemplate,
  getTemplateCategoryMeta,
  getTemplatesByCategory,
  searchExcelTemplates,
} from '../src/lib/excelTemplatesCatalog.ts';
import { exportExcelTableToXlsx, cellKey } from '../src/lib/excelTableStudioEngine.ts';

test('catalog contains exactly 10 categories and 105 templates (15 schools + 9x10)', () => {
  assert.equal(EXCEL_TEMPLATE_CATEGORIES.length, 10);
  assert.equal(ALL_EXCEL_TEMPLATES.length, 105);

  const expectedCounts: Record<string, number> = {
    schools: 15,
    accounting: 10,
    sales: 10,
    inventory: 10,
    hr: 10,
    projects: 10,
    realestate: 10,
    clinics: 10,
    daily: 10,
    logistics: 10,
  };

  for (const cat of EXCEL_TEMPLATE_CATEGORIES) {
    const items = getTemplatesByCategory(cat.id);
    assert.equal(
      items.length,
      expectedCounts[cat.id],
      `Category "${cat.id}" should have ${expectedCounts[cat.id]} templates, got ${items.length}`
    );
    assert.equal(getTemplateCategoryMeta(cat.id).id, cat.id);
  }
});

test('all template IDs and bilingual names are unique and column dimensions are consistent', () => {
  const ids = new Set<string>();
  const namesAr = new Set<string>();
  const namesEn = new Set<string>();

  for (const tpl of ALL_EXCEL_TEMPLATES) {
    assert.equal(ids.has(tpl.id), false, `Duplicate template id: ${tpl.id}`);
    assert.equal(namesAr.has(tpl.nameAr), false, `Duplicate Arabic name: ${tpl.nameAr}`);
    assert.equal(namesEn.has(tpl.nameEn), false, `Duplicate English name: ${tpl.nameEn}`);
    ids.add(tpl.id);
    namesAr.add(tpl.nameAr);
    namesEn.add(tpl.nameEn);

    const colCount = tpl.headersAr.length;
    assert.ok(colCount >= 2, `Template ${tpl.id} must have at least 2 columns`);
    assert.equal(tpl.headersEn.length, colCount, `Header EN mismatch in ${tpl.id}`);
    assert.ok(tpl.rowsAr.length >= 1, `Template ${tpl.id} must have at least 1 AR row`);
    assert.equal(tpl.rowsEn.length, tpl.rowsAr.length, `Row count AR/EN mismatch in ${tpl.id}`);

    for (let r = 0; r < tpl.rowsAr.length; r++) {
      assert.equal(tpl.rowsAr[r].length, colCount, `Row ${r} AR col mismatch in ${tpl.id}`);
      assert.equal(tpl.rowsEn[r].length, colCount, `Row ${r} EN col mismatch in ${tpl.id}`);
    }

    if (tpl.widths) {
      assert.equal(tpl.widths.length, colCount, `widths mismatch in ${tpl.id}`);
    }

    if (tpl.groupHeaders) {
      const spanSum = tpl.groupHeaders.reduce((acc, g) => acc + g.colSpan, 0);
      assert.equal(spanSum, colCount, `groupHeaders colSpan sum mismatch in ${tpl.id}`);
    }

    if (tpl.totalSumCols) {
      assert.ok(tpl.totalSumCols.length >= 1, `totalSumCols empty in ${tpl.id}`);
      for (const sc of tpl.totalSumCols) {
        assert.ok(sc >= 0 && sc < colCount, `sumCol ${sc} out of bounds in ${tpl.id}`);
      }
    }
  }
});

test('all 105 templates build cleanly into valid ExcelTableState in both AR (RTL) and EN (LTR)', () => {
  for (const tpl of ALL_EXCEL_TEMPLATES) {
    for (const lang of ['ar', 'en'] as const) {
      const state = buildExcelStateFromTemplate(tpl, lang);
      assert.equal(state.direction, lang === 'ar' ? 'rtl' : 'ltr');
      assert.ok(state.rowCount >= 3, `${tpl.id} (${lang}) rowCount too small`);
      assert.equal(state.colCount, tpl.headersAr.length, `${tpl.id} (${lang}) colCount mismatch`);
      assert.equal(state.colWidths.length, state.colCount);
      assert.equal(state.rowHeights.length, state.rowCount);
      assert.ok(state.headerText.length > 0, `${tpl.id} (${lang}) missing print header`);
      assert.ok(state.footerText.length > 0, `${tpl.id} (${lang}) missing print footer`);

      // Ensure banner merge exists on row 0 spanning all columns
      const bannerMerge = state.merges.find((m) => m.r1 === 0 && m.r2 === 0 && m.c1 === 0 && m.c2 === state.colCount - 1);
      assert.ok(bannerMerge, `${tpl.id} (${lang}) missing row-0 banner merge`);

      // All merges stay within bounds
      for (const m of state.merges) {
        assert.ok(m.r1 >= 0 && m.r2 < state.rowCount && m.r1 <= m.r2, `Invalid row merge in ${tpl.id}`);
        assert.ok(m.c1 >= 0 && m.c2 < state.colCount && m.c1 <= m.c2, `Invalid col merge in ${tpl.id}`);
      }

      // Every width & height is finite positive
      for (const w of state.colWidths) assert.ok(Number.isFinite(w) && w >= 40, `Invalid col width ${w} in ${tpl.id}`);
      for (const h of state.rowHeights) assert.ok(Number.isFinite(h) && h >= 24, `Invalid row height ${h} in ${tpl.id}`);
    }
  }
});

test('searchExcelTemplates filters across Arabic and English keywords and categories', () => {
  const arTeachers = searchExcelTemplates('المتعاقدين', 'schools');
  assert.ok(arTeachers.length >= 1, 'Expected Arabic contracted staff search match');

  const enPayroll = searchExcelTemplates('payroll', 'all');
  assert.ok(enPayroll.length >= 1, 'Expected English payroll search match');

  const arInvoice = searchExcelTemplates('فاتورة', 'sales');
  assert.ok(arInvoice.length >= 1, 'Expected Arabic invoice match in sales');

  const empty = searchExcelTemplates('xyznonexistenttoken999', 'all');
  assert.equal(empty.length, 0);
});

test('sample templates round-trip export to genuine .xlsx preserving RTL, merges, header/footer, and formulas', async () => {
  const sampleIds = [
    'sch-gradebook-grouped',
    'sch-permanent-staff',
    'sch-contract-staff',
    'sal-tax-invoice',
    'log-shipment-tracker',
  ];

  for (const id of sampleIds) {
    const tpl = ALL_EXCEL_TEMPLATES.find((t) => t.id === id);
    assert.ok(tpl, `Sample template ${id} not found`);

    const state = buildExcelStateFromTemplate(tpl, 'ar');
    const bytes = await exportExcelTableToXlsx(state);
    assert.ok(bytes.byteLength > 2000, `${id} xlsx export unexpectedly small`);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    const ws = wb.worksheets[0];
    assert.ok(ws, `${id} missing worksheet`);
    assert.equal(ws.views[0]?.rightToLeft, true, `${id} should preserve RTL`);
    assert.ok(ws.model.merges.length >= 1, `${id} should preserve merged cells`);
    assert.ok(Boolean(ws.headerFooter.oddHeader), `${id} should preserve print header`);
    assert.ok(Boolean(ws.headerFooter.oddFooter), `${id} should preserve print footer`);

    // Check total row formulas if template defines totalSumCols
    if (tpl.totalSumCols && tpl.totalSumCols.length > 0) {
      const lastRowIdx = state.rowCount - 1;
      for (const colIdx of tpl.totalSumCols) {
        const expectedFormula = state.cells[cellKey(lastRowIdx, colIdx)]?.value ?? '';
        assert.ok(expectedFormula.startsWith('=SUM('), `${id} expected =SUM formula at col ${colIdx}, got "${expectedFormula}"`);
        const wsCell = ws.getRow(lastRowIdx + 1).getCell(colIdx + 1);
        const val = wsCell.value as { formula?: string } | null;
        assert.equal(val?.formula, expectedFormula.slice(1), `${id} formula mismatch after xlsx load`);
      }
    }
  }
});
