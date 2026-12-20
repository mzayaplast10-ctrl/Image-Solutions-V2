import {
  cellKey,
  clamp,
  colIndexToLetter,
  sanitizeSheetName,
  type ExcelCellData,
  type ExcelCellStyle,
  type ExcelMergeRange,
  type ExcelTableState,
} from './excelTableStudioEngine.ts';
import { EXCEL_TEMPLATES_PART_1 } from './excelTemplatesDataPart1.ts';
import { EXCEL_TEMPLATES_PART_2 } from './excelTemplatesDataPart2.ts';
import type {
  ExcelTemplateBlueprint,
  ExcelTemplateCategoryId,
  ExcelTemplateCategoryMeta,
} from './excelTemplatesTypes.ts';

export type {
  ExcelTemplateBlueprint,
  ExcelTemplateCategoryId,
  ExcelTemplateCategoryMeta,
  TemplateGroupHeader,
} from './excelTemplatesTypes.ts';

export const EXCEL_TEMPLATE_CATEGORIES: ExcelTemplateCategoryMeta[] = [
  {
    id: 'schools',
    nameAr: 'المدارس والمعلمون',
    nameEn: 'Schools & Teachers',
    descAr: 'قوائم الفصول، كشوف الملاك الدائم والمتعاقدين، جداول الحصص، الدرجات والحضور.',
    descEn: 'Class lists, permanent & contracted staff, timetables, gradebooks & attendance.',
    bannerBg: '#1E3A8A',
    headerBg: '#2563EB',
    totalBg: '#DBEAFE',
    zebraBg: '#EFF6FF',
    accentText: '#1D4ED8',
  },
  {
    id: 'accounting',
    nameAr: 'المحاسبة والمالية',
    nameEn: 'Accounting & Finance',
    descAr: 'الميزانيات، الدفاتر اليومية، الأرباح والخسائر، الضريبة والتسوية البنكية.',
    descEn: 'Budgets, cash ledgers, P&L, cash flow, VAT, and bank reconciliations.',
    bannerBg: '#064E3B',
    headerBg: '#059669',
    totalBg: '#D1FAE5',
    zebraBg: '#ECFDF5',
    accentText: '#047857',
  },
  {
    id: 'sales',
    nameAr: 'المبيعات والفواتير',
    nameEn: 'Sales & Invoices',
    descAr: 'فواتير ضريبية، عروض أسعار، متابعة العملاء، العمولات، وأوامر الشراء.',
    descEn: 'Tax invoices, quotes, CRM pipelines, commissions, POs, and orders.',
    bannerBg: '#312E81',
    headerBg: '#4F46E5',
    totalBg: '#E0E7FF',
    zebraBg: '#EEF2FF',
    accentText: '#4338CA',
  },
  {
    id: 'inventory',
    nameAr: 'المخازن والجرد',
    nameEn: 'Inventory & Stock',
    descAr: 'جرد المخزون، الوارد والمنصرف، الصلاحية، الموردون، وتكاليف التصنيع.',
    descEn: 'Stock ledgers, movements, reorder alerts, expiry, bins, and BOM costing.',
    bannerBg: '#78350F',
    headerBg: '#D97706',
    totalBg: '#FEF3C7',
    zebraBg: '#FFFBEB',
    accentText: '#B45309',
  },
  {
    id: 'hr',
    nameAr: 'الموارد البشرية والرواتب',
    nameEn: 'HR & Payroll',
    descAr: 'مسيرات الرواتب، الإجازات، الإضافي، المناوبات، التوظيف وتقييم الأداء.',
    descEn: 'Payroll registers, leave balances, overtime, shifts, hiring, and reviews.',
    bannerBg: '#581C87',
    headerBg: '#7C3AED',
    totalBg: '#EDE9FE',
    zebraBg: '#F5F3FF',
    accentText: '#6D28D9',
  },
  {
    id: 'projects',
    nameAr: 'إدارة المشاريع',
    nameEn: 'Project Management',
    descAr: 'متابعة المهام، Gantt، الميزانيات، المخاطر، RACI ومؤشرات الأداء KPIs.',
    descEn: 'Task trackers, Gantt timelines, budgets, risks, RACI, and KPI scorecards.',
    bannerBg: '#164E63',
    headerBg: '#0891B2',
    totalBg: '#CFFAFE',
    zebraBg: '#ECFEFF',
    accentText: '#0E7490',
  },
  {
    id: 'realestate',
    nameAr: 'العقارات',
    nameEn: 'Real Estate',
    descAr: 'تحصيل الإيجارات، العروض العقارية، الصيانة، العمولات وحساب العائد ROI.',
    descEn: 'Rent rolls, listings, maintenance logs, renewals, ROI, and estimates.',
    bannerBg: '#7C2D12',
    headerBg: '#EA580C',
    totalBg: '#FFEDD5',
    zebraBg: '#FFF7ED',
    accentText: '#C2410C',
  },
  {
    id: 'clinics',
    nameAr: 'العيادات',
    nameEn: 'Clinics & Medical',
    descAr: 'مواعيد المرضى، الفواتير، المخزون الطبي، التأمين، المختبر وخطط الأسنان.',
    descEn: 'Appointments, registries, clinic billing, claims, lab orders, and dental plans.',
    bannerBg: '#134E4A',
    headerBg: '#0D9488',
    totalBg: '#CCFBF1',
    zebraBg: '#F0FDFA',
    accentText: '#0F766E',
  },
  {
    id: 'daily',
    nameAr: 'الجداول اليومية',
    nameEn: 'Daily Planners',
    descAr: 'المهام اليومية، العادات، الوجبات، التمارين، المذاكرة والسفر والادخار.',
    descEn: 'To-dos, habits, meal plans, workouts, study schedules, and travel logs.',
    bannerBg: '#831843',
    headerBg: '#DB2777',
    totalBg: '#FCE7F3',
    zebraBg: '#FDF2F8',
    accentText: '#BE185D',
  },
  {
    id: 'logistics',
    nameAr: 'اللوجستيات',
    nameEn: 'Logistics & Fleet',
    descAr: 'تتبع الشحنات، صيانة الأسطول، الوقود، قوائم التعبئة، الجمارك وSLA.',
    descEn: 'Shipments, fleet care, manifests, fuel logs, customs, and SLA reports.',
    bannerBg: '#1E293B',
    headerBg: '#475569',
    totalBg: '#E2E8F0',
    zebraBg: '#F8FAFC',
    accentText: '#334155',
  },
];

export const ALL_EXCEL_TEMPLATES: ExcelTemplateBlueprint[] = [
  ...EXCEL_TEMPLATES_PART_1,
  ...EXCEL_TEMPLATES_PART_2,
];

export function getTemplateCategoryMeta(
  categoryId: ExcelTemplateCategoryId
): ExcelTemplateCategoryMeta {
  return (
    EXCEL_TEMPLATE_CATEGORIES.find((c) => c.id === categoryId) ??
    EXCEL_TEMPLATE_CATEGORIES[0]
  );
}

export function getTemplatesByCategory(
  categoryId: 'all' | ExcelTemplateCategoryId
): ExcelTemplateBlueprint[] {
  if (categoryId === 'all') return ALL_EXCEL_TEMPLATES;
  return ALL_EXCEL_TEMPLATES.filter((tpl) => tpl.categoryId === categoryId);
}

export function searchExcelTemplates(
  query: string,
  categoryId: 'all' | ExcelTemplateCategoryId = 'all'
): ExcelTemplateBlueprint[] {
  const pool = getTemplatesByCategory(categoryId);
  const q = query.trim().toLowerCase();
  if (!q) return pool;
  return pool.filter((tpl) => {
    const haystack = [
      tpl.nameAr,
      tpl.nameEn,
      tpl.descAr,
      tpl.descEn,
      ...tpl.headersAr,
      ...tpl.headersEn,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

function looksNumericOrFormula(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('=')) return true;
  if (/^[+\-]?\d+([.,]\d+)?%?$/.test(trimmed)) return true;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return true;
  if (/^\d{2}:\d{2}$/.test(trimmed)) return true;
  return trimmed.length <= 5;
}

/**
 * Converts a declarative ExcelTemplateBlueprint into a complete, styled, editable ExcelTableState
 * with RTL/LTR support, merged title banner, optional grouped headers, formulas, and print header/footer.
 */
export function buildExcelStateFromTemplate(
  template: ExcelTemplateBlueprint,
  lang: 'ar' | 'en'
): ExcelTableState {
  const isAr = lang === 'ar';
  const cat = getTemplateCategoryMeta(template.categoryId);
  const headers = isAr ? template.headersAr : template.headersEn;
  const rows = isAr ? template.rowsAr : template.rowsEn;
  const colCount = Math.max(1, headers.length);
  const hasGroupHeaders = Boolean(template.groupHeaders && template.groupHeaders.length > 0);
  const hasTotalRow = Boolean(template.totalSumCols && template.totalSumCols.length > 0);

  const fontFamily = isAr ? 'IBM Plex Sans Arabic' : 'Calibri';
  const startAlign = isAr ? 'right' : 'left';

  const cells: Record<string, ExcelCellData> = {};
  const merges: ExcelMergeRange[] = [];
  const rowHeights: number[] = [];

  let cursorRow = 0;

  // Row 0: Merged Title Banner
  cells[cellKey(cursorRow, 0)] = {
    value: isAr ? template.nameAr : template.nameEn,
    style: {
      bold: true,
      fontSize: 15,
      fontFamily,
      color: '#FFFFFF',
      bgColor: cat.bannerBg,
      align: 'center',
      border: 'outer',
    },
  };
  if (colCount > 1) {
    merges.push({ r1: cursorRow, c1: 0, r2: cursorRow, c2: colCount - 1 });
  }
  rowHeights.push(48);
  cursorRow += 1;

  // Optional Grouped Super-Header Row
  if (hasGroupHeaders && template.groupHeaders) {
    let colCursor = 0;
    for (const grp of template.groupHeaders) {
      if (colCursor >= colCount) break;
      const span = clamp(grp.colSpan, 1, colCount - colCursor);
      cells[cellKey(cursorRow, colCursor)] = {
        value: isAr ? grp.labelAr : grp.labelEn,
        style: {
          bold: true,
          fontSize: 11,
          fontFamily,
          color: '#FFFFFF',
          bgColor: grp.bgColor ?? cat.bannerBg,
          align: 'center',
          border: 'all',
        },
      };
      if (span > 1) {
        merges.push({ r1: cursorRow, c1: colCursor, r2: cursorRow, c2: colCursor + span - 1 });
      }
      colCursor += span;
    }
    rowHeights.push(34);
    cursorRow += 1;
  }

  // Main Column Headers Row
  headers.forEach((headerLabel, c) => {
    cells[cellKey(cursorRow, c)] = {
      value: headerLabel,
      style: {
        bold: true,
        fontSize: 11,
        fontFamily,
        color: '#FFFFFF',
        bgColor: cat.headerBg,
        align: 'center',
        border: 'all',
      },
    };
  });
  rowHeights.push(38);
  cursorRow += 1;

  // Data Rows
  const firstDataRowIdx = cursorRow;
  rows.forEach((rowVals, rOffset) => {
    const isZebra = rOffset % 2 === 1;
    const bgColor = isZebra ? cat.zebraBg : '#FFFFFF';
    for (let c = 0; c < colCount; c++) {
      const rawVal = rowVals[c] ?? '';
      const isFormula = rawVal.trim().startsWith('=');
      const isCenter = c === 0 && rawVal.length <= 8 ? true : looksNumericOrFormula(rawVal);
      const style: ExcelCellStyle = {
        bold: isFormula,
        fontSize: 11,
        fontFamily,
        color: isFormula ? cat.bannerBg : '#111827',
        bgColor,
        align: isCenter ? 'center' : startAlign,
        border: 'all',
      };
      cells[cellKey(cursorRow, c)] = { value: rawVal, style };
    }
    rowHeights.push(36);
    cursorRow += 1;
  });
  const lastDataRowIdx = cursorRow - 1;

  // Optional Total / Summary Row with native Excel =SUM() formulas
  if (hasTotalRow && template.totalSumCols && rows.length > 0) {
    const sumCols = [...template.totalSumCols]
      .filter((ci) => ci >= 0 && ci < colCount)
      .sort((a, b) => a - b);

    if (sumCols.length > 0) {
      const firstSumCol = sumCols[0];
      const labelEndCol = Math.max(0, firstSumCol - 1);
      const totalLabel = isAr
        ? (template.totalLabelAr ?? 'الإجمالي')
        : (template.totalLabelEn ?? 'Total');

      cells[cellKey(cursorRow, 0)] = {
        value: totalLabel,
        style: {
          bold: true,
          fontSize: 11,
          fontFamily,
          color: cat.bannerBg,
          bgColor: cat.totalBg,
          align: startAlign,
          border: 'all',
        },
      };

      if (labelEndCol > 0) {
        merges.push({ r1: cursorRow, c1: 0, r2: cursorRow, c2: labelEndCol });
      }

      const sumColSet = new Set(sumCols);
      const rStartExcel = firstDataRowIdx + 1;
      const rEndExcel = lastDataRowIdx + 1;

      for (let c = 0; c < colCount; c++) {
        if (c <= labelEndCol) continue;
        if (sumColSet.has(c)) {
          const letter = colIndexToLetter(c);
          cells[cellKey(cursorRow, c)] = {
            value: `=SUM(${letter}${rStartExcel}:${letter}${rEndExcel})`,
            style: {
              bold: true,
              fontSize: 11,
              fontFamily,
              color: cat.bannerBg,
              bgColor: cat.totalBg,
              align: 'center',
              border: 'all',
            },
          };
        } else {
          cells[cellKey(cursorRow, c)] = {
            value: '',
            style: {
              bold: true,
              fontSize: 11,
              fontFamily,
              color: cat.bannerBg,
              bgColor: cat.totalBg,
              align: 'center',
              border: 'all',
            },
          };
        }
      }

      rowHeights.push(40);
      cursorRow += 1;
    }
  }

  const colWidths = headers.map((h, idx) => {
    if (template.widths && typeof template.widths[idx] === 'number') {
      return clamp(template.widths[idx], 48, 420);
    }
    const maxLen = rows.reduce((acc, r) => Math.max(acc, (r[idx] ?? '').length), h.length);
    return clamp(Math.round(maxLen * 9 + 36), 84, 240);
  });

  const defaultHeaderText = isAr
    ? `${cat.nameAr} — ${template.nameAr} | صفحة &P من &N`
    : `${cat.nameEn} — ${template.nameEn} | Page &P of &N`;
  const defaultFooterText = isAr
    ? 'تم التجهيز عبر مكتبة قوالب حلول Excel — قابل للتعديل والطباعة'
    : 'Prepared with Excel Solutions Templates Library — Editable & Print-Ready';

  return {
    title: sanitizeSheetName(isAr ? template.nameAr : template.nameEn),
    direction: isAr ? 'rtl' : 'ltr',
    headerText: isAr
      ? (template.headerTextAr ?? defaultHeaderText)
      : (template.headerTextEn ?? defaultHeaderText),
    footerText: isAr
      ? (template.footerTextAr ?? defaultFooterText)
      : (template.footerTextEn ?? defaultFooterText),
    showGridLines: true,
    defaultFontFamily: fontFamily,
    rowCount: cursorRow,
    colCount,
    rowHeights,
    colWidths,
    cells,
    merges,
  };
}
