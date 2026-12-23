import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { cleanSpaces, normalizeDigits, type RawSheetData } from './nationalIdSorterEngine.ts';

export type SourceLabelStyle = 'file' | 'both' | 'sheet';

export interface SplitRowItem {
  id: string;
  cells: string[];
}

export interface SplitGroup {
  key: string;
  label: string;
  rowCount: number;
  percentage: number;
  rows: SplitRowItem[];
}

export interface SplitSheetResult {
  headers: string[];
  groups: SplitGroup[];
  allRows: SplitRowItem[];
  totalRows: number;
}

export interface MergeSourceItem {
  id: string;
  fileName: string;
  sheetName: string;
  sheet: RawSheetData;
  selected: boolean;
}

export interface MergedRowItem {
  id: string;
  sourceLabel: string;
  cells: string[];
}

export interface MergeSheetsResult {
  headers: string[];
  rows: MergedRowItem[];
  sourceCounts: Array<{ label: string; count: number }>;
  totalRows: number;
  unifiedColumnsCount: number;
}

function normalizeMatchKey(value: string, fuzzy: boolean): string {
  const base = cleanSpaces(normalizeDigits(String(value ?? '')));
  if (!fuzzy) return base;
  return base
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeExcelSheetName(raw: string, used: Set<string>): string {
  let clean = String(raw ?? 'Sheet')
    .replace(/[:\\/?*[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) clean = 'Sheet';
  if (clean.length > 31) clean = clean.slice(0, 31).trim();

  let candidate = clean;
  let counter = 2;
  while (used.has(candidate.toLowerCase())) {
    const suffix = `_${counter}`;
    const maxBase = Math.max(1, 31 - suffix.length);
    candidate = `${clean.slice(0, maxBase).trim()}${suffix}`;
    counter += 1;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

export function sanitizeZipFilename(raw: string, used: Set<string>): string {
  let clean = String(raw ?? 'group')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._]+|[._]+$/g, '');
  if (!clean) clean = 'group';
  if (clean.length > 60) clean = clean.slice(0, 60);

  let candidate = `${clean}.xlsx`;
  let counter = 2;
  while (used.has(candidate.toLowerCase())) {
    candidate = `${clean}_${counter}.xlsx`;
    counter += 1;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

export function formatSourceLabel(
  fileName: string,
  sheetName: string,
  style: SourceLabelStyle
): string {
  const baseFile = fileName.replace(/\.(xlsx|xls|csv|tsv|txt)$/i, '').trim() || fileName;
  if (style === 'file') return baseFile;
  if (style === 'sheet') return sheetName;
  return `${baseFile} - ${sheetName}`;
}

export function splitSheetByColumn(params: {
  sheet: RawSheetData | null;
  hasHeader: boolean;
  splitCol: number;
  emptyGroupLabel: string;
  normalizeKeys: boolean;
}): SplitSheetResult {
  const { sheet, hasHeader, splitCol, emptyGroupLabel, normalizeKeys } = params;
  if (!sheet || sheet.rows.length === 0) {
    return { headers: [], groups: [], allRows: [], totalRows: 0 };
  }

  const maxCols = Math.max(...sheet.rows.map((r) => r.length), splitCol + 1);
  const headers = hasHeader
    ? Array.from({ length: maxCols }, (_, i) => (sheet.rows[0]?.[i] ?? '').trim() || `Col ${i + 1}`)
    : Array.from({ length: maxCols }, (_, i) => `Col ${i + 1}`);

  const dataRows = hasHeader ? sheet.rows.slice(1) : sheet.rows;
  const groupMap = new Map<string, { label: string; rows: SplitRowItem[] }>();
  const allRows: SplitRowItem[] = [];

  dataRows.forEach((rawRow, idx) => {
    const padded = Array.from({ length: maxCols }, (_, i) => String(rawRow[i] ?? ''));
    if (padded.every((c) => c.trim() === '')) return;

    const rawGroupVal = (padded[splitCol] ?? '').trim();
    const label = rawGroupVal || emptyGroupLabel;
    const key = rawGroupVal
      ? normalizeMatchKey(rawGroupVal, normalizeKeys)
      : '__EMPTY__';

    const rowItem: SplitRowItem = { id: `sr-${idx}`, cells: padded };
    allRows.push(rowItem);

    const existing = groupMap.get(key);
    if (existing) {
      existing.rows.push(rowItem);
    } else {
      groupMap.set(key, { label, rows: [rowItem] });
    }
  });

  const totalRows = allRows.length;
  const groups: SplitGroup[] = Array.from(groupMap.entries())
    .map(([key, g]) => ({
      key,
      label: g.label,
      rowCount: g.rows.length,
      percentage: totalRows > 0 ? Math.round((g.rows.length / totalRows) * 1000) / 10 : 0,
      rows: g.rows,
    }))
    .sort((a, b) => b.rowCount - a.rowCount || a.label.localeCompare(b.label, 'ar'));

  return { headers, groups, allRows, totalRows };
}

export function mergeSourceSheets(params: {
  sources: MergeSourceItem[];
  hasHeader: boolean;
  includeSourceCol: boolean;
  sourceColHeader: string;
  sourceStyle: SourceLabelStyle;
  unifyHeaders: boolean;
}): MergeSheetsResult {
  const {
    sources,
    hasHeader,
    includeSourceCol,
    sourceColHeader,
    sourceStyle,
    unifyHeaders,
  } = params;

  const activeSources = sources.filter((s) => s.selected && s.sheet.rows.length > 0);
  if (activeSources.length === 0) {
    return { headers: [], rows: [], sourceCounts: [], totalRows: 0, unifiedColumnsCount: 0 };
  }

  const canonicalHeaders: string[] = [];
  const headerKeyToIdx = new Map<string, number>();
  let totalRawColsSeen = 0;

  const sourceMappings = activeSources.map((src) => {
    const rawMaxCols = Math.max(...src.sheet.rows.map((r) => r.length));
    const srcHeaders = hasHeader
      ? Array.from({ length: rawMaxCols }, (_, i) => (src.sheet.rows[0]?.[i] ?? '').trim() || `Col ${i + 1}`)
      : Array.from({ length: rawMaxCols }, (_, i) => `Col ${i + 1}`);

    const colMap: number[] = srcHeaders.map((h) => {
      totalRawColsSeen += 1;
      const key = unifyHeaders ? normalizeMatchKey(h, true) : h.trim();
      const existingIdx = headerKeyToIdx.get(key);
      if (existingIdx !== undefined) return existingIdx;
      const nextIdx = canonicalHeaders.length;
      canonicalHeaders.push(cleanSpaces(h) || `Col ${nextIdx + 1}`);
      headerKeyToIdx.set(key, nextIdx);
      return nextIdx;
    });

    return { src, colMap };
  });

  // How many duplicate header slots were merged into canonical columns across sources
  const unifiedColumnsCount = Math.max(0, totalRawColsSeen - canonicalHeaders.length);

  const finalHeaders = includeSourceCol
    ? [sourceColHeader, ...canonicalHeaders]
    : [...canonicalHeaders];

  const rows: MergedRowItem[] = [];
  const sourceCounts: Array<{ label: string; count: number }> = [];
  let rowSeq = 0;

  for (const { src, colMap } of sourceMappings) {
    const dataRows = hasHeader ? src.sheet.rows.slice(1) : src.sheet.rows;
    const srcLabel = formatSourceLabel(src.fileName, src.sheetName, sourceStyle);
    let count = 0;

    for (const rawRow of dataRows) {
      if (rawRow.every((c) => String(c ?? '').trim() === '')) continue;
      const aligned = Array.from({ length: canonicalHeaders.length }, () => '');
      rawRow.forEach((cell, cIdx) => {
        const targetIdx = colMap[cIdx];
        if (targetIdx !== undefined) {
          aligned[targetIdx] = String(cell ?? '');
        }
      });

      rowSeq += 1;
      count += 1;
      rows.push({
        id: `mr-${rowSeq}`,
        sourceLabel: srcLabel,
        cells: includeSourceCol ? [srcLabel, ...aligned] : aligned,
      });
    }

    sourceCounts.push({ label: srcLabel, count });
  }

  return {
    headers: finalHeaders,
    rows,
    sourceCounts,
    totalRows: rows.length,
    unifiedColumnsCount,
  };
}

function shouldKeepAsText(val: string | number): boolean {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  // Long numeric IDs (Egyptian National ID 14 digits, phones, barcodes, leading-zero codes)
  return /^0\d+$/.test(trimmed) || /^\d{8,}$/.test(trimmed);
}

function populateStyledWorksheet(
  ws: ExcelJS.Worksheet,
  headers: string[],
  rows: (string | number)[][],
  isRtl: boolean
) {
  ws.views = [{ rightToLeft: isRtl, state: 'frozen', ySplit: 1 }];

  const headerRow = ws.addRow(headers);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF0D9488' } },
      bottom: { style: 'thin', color: { argb: 'FF0D9488' } },
      left: { style: 'thin', color: { argb: 'FF14B8A6' } },
      right: { style: 'thin', color: { argb: 'FF14B8A6' } },
    };
  });

  rows.forEach((vals, rIdx) => {
    const excelRow = ws.addRow(vals);
    excelRow.eachCell((cell, colNumber) => {
      const raw = vals[colNumber - 1];
      if (shouldKeepAsText(raw)) {
        cell.value = String(raw);
        cell.numFmt = '@';
      }
      cell.alignment = { vertical: 'middle', horizontal: colNumber === 1 ? 'center' : 'right' };
      if (!isRtl && colNumber !== 1) {
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      }
      if (rIdx % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      }
      cell.border = {
        top: { style: 'hair', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'hair', color: { argb: 'FFE2E8F0' } },
        left: { style: 'hair', color: { argb: 'FFE2E8F0' } },
        right: { style: 'hair', color: { argb: 'FFE2E8F0' } },
      };
    });
  });

  headers.forEach((h, colIdx) => {
    const col = ws.getColumn(colIdx + 1);
    let maxLen = h.length;
    for (let i = 0; i < Math.min(rows.length, 60); i += 1) {
      const len = String(rows[i][colIdx] ?? '').length;
      if (len > maxLen) maxLen = len;
    }
    col.width = Math.min(Math.max(maxLen + 5, 11), 46);
  });
}

export async function exportSingleTableXlsx(params: {
  sheetName: string;
  headers: string[];
  rows: (string | number)[][];
  isRtl: boolean;
}): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  const used = new Set<string>();
  const ws = wb.addWorksheet(sanitizeExcelSheetName(params.sheetName, used));
  populateStyledWorksheet(ws, params.headers, params.rows, params.isRtl);
  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function exportSplitMultiSheetXlsx(params: {
  headers: string[];
  groups: SplitGroup[];
  isRtl: boolean;
  summarySheetName: string;
  summaryHeaders: [string, string, string];
}): Promise<Blob> {
  const { headers, groups, isRtl, summarySheetName, summaryHeaders } = params;
  const wb = new ExcelJS.Workbook();
  const usedNames = new Set<string>();

  const summaryWs = wb.addWorksheet(sanitizeExcelSheetName(summarySheetName, usedNames));
  populateStyledWorksheet(
    summaryWs,
    summaryHeaders,
    groups.map((g) => [g.label, g.rowCount, `${g.percentage}%`]),
    isRtl
  );

  for (const g of groups) {
    const ws = wb.addWorksheet(sanitizeExcelSheetName(g.label, usedNames));
    populateStyledWorksheet(
      ws,
      headers,
      g.rows.map((r) => r.cells),
      isRtl
    );
  }

  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function exportSplitZipOfXlsx(params: {
  headers: string[];
  groups: SplitGroup[];
  isRtl: boolean;
}): Promise<Blob> {
  const { headers, groups, isRtl } = params;
  const zip = new JSZip();
  const usedFiles = new Set<string>();

  for (const g of groups) {
    const wb = new ExcelJS.Workbook();
    const usedSheet = new Set<string>();
    const ws = wb.addWorksheet(sanitizeExcelSheetName(g.label, usedSheet));
    populateStyledWorksheet(
      ws,
      headers,
      g.rows.map((r) => r.cells),
      isRtl
    );
    const buffer = await wb.xlsx.writeBuffer();
    zip.file(sanitizeZipFilename(g.label, usedFiles), buffer);
  }

  return await zip.generateAsync({ type: 'blob' });
}

export function getSampleSplitSheet(): RawSheetData {
  return {
    name: 'كشف_الطلاب_والموظفين',
    rows: [
      ['الاسم الكامل', 'الرقم القومي', 'المحافظة', 'القسم', 'كود الموظف', 'الحالة'],
      ['أحمد محمد علي حسن', '29005120102314', 'القاهرة', 'الموارد البشرية', '00101', 'نشط'],
      ['فاطمة محمود السيد', '29511040101826', 'القاهرة', 'الحسابات', '00102', 'نشط'],
      ['خالد عبد الرحمن إبراهيم', '28803220204519', 'الإسكندرية', 'تكنولوجيا المعلومات', '00103', 'نشط'],
      ['سارة حسن عبد الله', '29708150203342', 'الإسكندرية', 'التسويق', '00104', 'إجازة'],
      ['محمد عمر فاروق', '29201181201135', 'الجيزة', 'المبيعات', '00105', 'نشط'],
      ['منى صلاح الدين أحمد', '29406301202248', 'الجيزة', 'الحسابات', '00106', 'نشط'],
      ['يوسف طارق سعد', '29909021205113', 'الجيزة', 'تكنولوجيا المعلومات', '00107', 'معلق'],
      ['ندى إسلام مصطفى', '29604210104927', 'القاهرة', 'التسويق', '00108', 'نشط'],
      ['عمر جمال عبد الناصر', '28512110401911', 'المنصورة', 'المبيعات', '00109', 'نشط'],
      ['هبة الله محمد كامل', '29307090403728', 'المنصورة', 'الموارد البشرية', '00110', 'نشط'],
      ['كريم أشرف نصر', '29102140105612', 'القاهرة', 'المبيعات', '00111', 'معلق'],
      ['آية سامي محمود', '29803170201449', 'الإسكندرية', 'الحسابات', '00112', 'نشط'],
      ['حسن رضا عبد الفتاح', '28708251203139', 'الجيزة', 'الموارد البشرية', '00113', 'نشط'],
      ['ياسمين عادل فتحي', '29505060402845', 'المنصورة', 'تكنولوجيا المعلومات', '00114', 'إجازة'],
      ['إبراهيم حسين سليمان', '29010190206118', 'الإسكندرية', 'المبيعات', '00115', 'نشط'],
    ],
  };
}

export function getSampleMergeSources(): MergeSourceItem[] {
  return [
    {
      id: 'sample-1',
      fileName: 'فرع_القاهرة.xlsx',
      sheetName: 'يناير',
      selected: true,
      sheet: {
        name: 'يناير',
        rows: [
          ['الاسم', 'الرقم القومي', 'الهاتف', 'الحالة'],
          ['أحمد محمد علي', '29005120102314', '01012345678', 'نشط'],
          ['فاطمة محمود السيد', '29511040101826', '01123456789', 'نشط'],
          ['ندى إسلام مصطفى', '29604210104927', '01234567890', 'إجازة'],
        ],
      },
    },
    {
      id: 'sample-2',
      fileName: 'فرع_الإسكندرية.xlsx',
      sheetName: 'يناير',
      selected: true,
      sheet: {
        name: 'يناير',
        rows: [
          ['الرقم القومي', 'الاسم ', 'الحاله', 'الهاتف'],
          ['28803220204519', 'خالد عبد الرحمن', 'نشط', '01099887766'],
          ['29708150203342', 'سارة حسن عبد الله', 'نشط', '01544332211'],
        ],
      },
    },
    {
      id: 'sample-3',
      fileName: 'فرع_الجيزة.csv',
      sheetName: 'البيانات',
      selected: true,
      sheet: {
        name: 'البيانات',
        rows: [
          ['الاسم', 'الرقم القومي', 'الهاتف', 'ملاحظات'],
          ['محمد عمر فاروق', '29201181201135', '01055667788', 'تمت المراجعة'],
          ['منى صلاح الدين', '29406301202248', '01188776655', 'جديد'],
        ],
      },
    },
  ];
}
