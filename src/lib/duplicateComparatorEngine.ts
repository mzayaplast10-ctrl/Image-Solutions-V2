import ExcelJS from 'exceljs';
import type { MatchMode } from '../i18n/duplicateComparatorStrings.ts';
import {
  cleanSpaces,
  normalizeDigits,
  type RawSheetData,
} from './nationalIdSorterEngine.ts';

export interface SmartMatchOptions {
  matchMode: MatchMode;
  normSpaces: boolean;
  normHamza: boolean;
  normTaMarbuta: boolean;
  normAlefMaqsura: boolean;
  normAlPrefix: boolean;
  ignoreCase: boolean;
  ignoreDigitsNoise: boolean;
}

export interface TableItem {
  rowNumber: number; // 1-based data row index
  keyValue: string;
  normalizedKey: string;
  cells: string[];
}

export interface ComparedRow {
  key: string;
  displayKey: string;
  source: 'both' | 'A' | 'B';
  countA: number;
  countB: number;
  cells: string[];
}

export interface ComparisonResult {
  common: ComparedRow[];
  onlyA: ComparedRow[];
  onlyB: ComparedRow[];
  merged: ComparedRow[];
  stats: {
    totalRowsA: number;
    totalRowsB: number;
    uniqueA: number;
    uniqueB: number;
    common: number;
    onlyA: number;
    onlyB: number;
    merged: number;
  };
}

export interface AuditGroupRow {
  normalizedKey: string;
  displayKey: string;
  count: number;
  rowNumbers: number[];
  cells: string[];
  isDuplicate: boolean;
}

export interface AuditResult {
  groups: AuditGroupRow[];
  duplicatesOnly: AuditGroupRow[];
  cleanUnique: AuditGroupRow[];
  stats: {
    totalRows: number;
    uniqueItems: number;
    duplicateGroups: number;
    extraDuplicateRows: number;
  };
}

export function buildMatchKey(raw: string, opts: SmartMatchOptions): string {
  let s = String(raw ?? '');

  if (opts.matchMode === 'exact') {
    if (opts.ignoreDigitsNoise) {
      s = normalizeDigits(s);
    } else {
      s = s.trim();
    }
    return opts.ignoreCase ? s.toLowerCase() : s;
  }

  // Smart Arabic / Fuzzy normalization
  if (opts.normSpaces) {
    s = cleanSpaces(s).replace(/[\u064B-\u065F\u0670\u0640]/g, '');
  } else {
    s = s.trim();
  }
  if (opts.ignoreDigitsNoise) {
    s = s
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/[-_]/g, '');
  }
  if (opts.normHamza) {
    s = s.replace(/[أإآٱ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
  }
  if (opts.normTaMarbuta) {
    s = s.replace(/ة/g, 'ه');
  }
  if (opts.normAlefMaqsura) {
    s = s.replace(/ى/g, 'ي');
  }
  if (opts.normAlPrefix) {
    s = s
      .split(' ')
      .map((w) => {
        if (w.startsWith('ال') && w.length >= 4 && w !== 'الله' && w !== 'الاه') {
          return w.slice(2);
        }
        return w;
      })
      .join(' ');
  }
  return opts.ignoreCase ? s.toLowerCase() : s;
}

export function extractSheetItems(
  sheet: RawSheetData | null,
  hasHeader: boolean,
  matchCol: number,
  opts: SmartMatchOptions
): { headers: string[]; items: TableItem[] } {
  if (!sheet || sheet.rows.length === 0) return { headers: [], items: [] };
  const maxCols = Math.max(...sheet.rows.slice(0, 20).map((r) => r.length));
  const rawHeader = hasHeader ? sheet.rows[0] ?? [] : [];
  const headers = Array.from({ length: maxCols }, (_, i) => {
    const h = (rawHeader[i] ?? '').trim();
    return h || `Col ${i + 1}`;
  });
  const dataRows = hasHeader ? sheet.rows.slice(1) : sheet.rows;
  const items: TableItem[] = [];
  dataRows.forEach((row, idx) => {
    const keyVal = (row[matchCol] ?? '').trim();
    if (!keyVal) return;
    const norm = buildMatchKey(keyVal, opts);
    if (!norm) return;
    const paddedCells = Array.from({ length: maxCols }, (_, c) => (row[c] ?? '').trim());
    items.push({
      rowNumber: hasHeader ? idx + 2 : idx + 1,
      keyValue: keyVal,
      normalizedKey: norm,
      cells: paddedCells,
    });
  });
  return { headers, items };
}

export function compareTwoLists(
  itemsA: TableItem[],
  itemsB: TableItem[]
): ComparisonResult {
  const mapA = new Map<string, { item: TableItem; count: number }>();
  const mapB = new Map<string, { item: TableItem; count: number }>();

  for (const item of itemsA) {
    const cur = mapA.get(item.normalizedKey);
    if (cur) cur.count += 1;
    else mapA.set(item.normalizedKey, { item, count: 1 });
  }
  for (const item of itemsB) {
    const cur = mapB.get(item.normalizedKey);
    if (cur) cur.count += 1;
    else mapB.set(item.normalizedKey, { item, count: 1 });
  }

  const common: ComparedRow[] = [];
  const onlyA: ComparedRow[] = [];
  const onlyB: ComparedRow[] = [];
  const merged: ComparedRow[] = [];

  for (const [key, entryA] of mapA.entries()) {
    const entryB = mapB.get(key);
    if (entryB) {
      const row: ComparedRow = {
        key,
        displayKey: entryA.item.keyValue,
        source: 'both',
        countA: entryA.count,
        countB: entryB.count,
        cells: entryA.item.cells,
      };
      common.push(row);
      merged.push(row);
    } else {
      const row: ComparedRow = {
        key,
        displayKey: entryA.item.keyValue,
        source: 'A',
        countA: entryA.count,
        countB: 0,
        cells: entryA.item.cells,
      };
      onlyA.push(row);
      merged.push(row);
    }
  }

  for (const [key, entryB] of mapB.entries()) {
    if (!mapA.has(key)) {
      const row: ComparedRow = {
        key,
        displayKey: entryB.item.keyValue,
        source: 'B',
        countA: 0,
        countB: entryB.count,
        cells: entryB.item.cells,
      };
      onlyB.push(row);
      merged.push(row);
    }
  }

  return {
    common,
    onlyA,
    onlyB,
    merged,
    stats: {
      totalRowsA: itemsA.length,
      totalRowsB: itemsB.length,
      uniqueA: mapA.size,
      uniqueB: mapB.size,
      common: common.length,
      onlyA: onlyA.length,
      onlyB: onlyB.length,
      merged: merged.length,
    },
  };
}

export function auditSingleSheet(items: TableItem[]): AuditResult {
  const map = new Map<string, AuditGroupRow>();
  for (const item of items) {
    const existing = map.get(item.normalizedKey);
    if (existing) {
      existing.count += 1;
      existing.rowNumbers.push(item.rowNumber);
      existing.isDuplicate = true;
    } else {
      map.set(item.normalizedKey, {
        normalizedKey: item.normalizedKey,
        displayKey: item.keyValue,
        count: 1,
        rowNumbers: [item.rowNumber],
        cells: item.cells,
        isDuplicate: false,
      });
    }
  }

  const groups = Array.from(map.values()).sort((a, b) => b.count - a.count);
  const duplicatesOnly = groups.filter((g) => g.isDuplicate);
  const extraDuplicateRows = duplicatesOnly.reduce((sum, g) => sum + (g.count - 1), 0);

  return {
    groups,
    duplicatesOnly,
    cleanUnique: Array.from(map.values()),
    stats: {
      totalRows: items.length,
      uniqueItems: map.size,
      duplicateGroups: duplicatesOnly.length,
      extraDuplicateRows,
    },
  };
}

export function detectBestMatchColumn(rows: string[][], hasHeader: boolean): number {
  const sample = rows.slice(0, 10);
  const colCount = Math.max(0, ...sample.map((r) => r.length));
  if (colCount <= 1) return 0;

  if (hasHeader && rows[0]) {
    const idxId = rows[0].findIndex((c) => /قومي|رقم|كود|هاتف|موبايل|national|nid|\bid\b|code|phone/i.test(c));
    if (idxId >= 0) return idxId;
    const idxName = rows[0].findIndex((c) => /اسم|الاسم|الطالب|الموظف|name|student|employee/i.test(c));
    if (idxName >= 0) return idxName;
  }

  return 0;
}

export function getSampleCompareData(): { sheetA: RawSheetData; sheetB: RawSheetData } {
  return {
    sheetA: {
      name: 'القائمة-الأصلية-A',
      rows: [
        ['الاسم الكامل', 'الرقم القومي', 'القسم'],
        ['أحمد مصطفى عبد الله', '29502030201175', 'مبيعات'],
        ['فاطمة الزهراء سعيد', '30106101300824', 'موارد بشرية'],
        ['آمنة إبراهيم حسن', '30308191200468', 'محاسبة'],
        ['يحيى علي محمود', '29905212600547', 'تقنية معلومات'],
        ['إسلام محمد عبدالرحمن', '29811222100752', 'تسويق'],
        ['سارة يوسف حسين', '29704150101246', 'خدمة عملاء'],
        ['مصطفى  السيد   عادل', '29409092700319', 'عمليات'],
        ['أحمد مصطفى عبد الله', '29502030201175', 'مكرر في A'],
      ],
    },
    sheetB: {
      name: 'القائمة-الجديدة-B',
      rows: [
        ['الاسم الكامل', 'الرقم القومي', 'الحالة'],
        ['احمد مصطفي عبد الله', '29502030201175', 'حاضر'],
        ['فاطمه الزهراء سعيد', '30106101300824', 'حاضر'],
        ['امنة ابراهيم حسن', '30308191200468', 'حاضر'],
        ['يحيي علي محمود', '29905212600547', 'حاضر'],
        ['كريم طارق حسن', '30203140100293', 'عضو جديد'],
        ['منى خالد إبراهيم', '30412121600948', 'عضو جديد'],
        ['عمر حسام الدين', '29608080101537', 'عضو جديد'],
      ],
    },
  };
}

function isLikelyIdString(val: string): boolean {
  const digits = normalizeDigits(val);
  return /^\d{9,18}$/.test(digits);
}

function styleHeaderRow(row: ExcelJS.Row, bgArgb: string) {
  row.height = 25;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });
}

function appendComparedSheet(
  wb: ExcelJS.Workbook,
  sheetName: string,
  rows: ComparedRow[],
  dataHeaders: string[],
  isRtl: boolean,
  headerColor: string,
  labels: {
    index: string;
    key: string;
    source: string;
    sourceBoth: string;
    sourceA: string;
    sourceB: string;
  }
) {
  const ws = wb.addWorksheet(sheetName.slice(0, 31), { views: [{ rightToLeft: isRtl }] });
  const cols = [labels.index, labels.key, labels.source, ...dataHeaders];
  styleHeaderRow(ws.addRow(cols), headerColor);

  rows.forEach((r, idx) => {
    const srcLabel =
      r.source === 'both' ? labels.sourceBoth : r.source === 'A' ? labels.sourceA : labels.sourceB;
    const row = ws.addRow([idx + 1, r.displayKey, srcLabel, ...r.cells]);
    row.height = 21;
    const bg = idx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF';
    row.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = { bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } } };
      const txt = String(cell.value ?? '');
      if (isLikelyIdString(txt)) {
        cell.numFmt = '@';
      }
    });
  });

  ws.columns.forEach((col, i) => {
    col.width = i === 0 ? 7 : i === 1 ? 26 : i === 2 ? 16 : 20;
  });
}

export async function exportComparisonReportXlsx(params: {
  result: ComparisonResult;
  headers: string[];
  isRtl: boolean;
  sheetNames: {
    summary: string;
    common: string;
    onlyA: string;
    onlyB: string;
    merged: string;
  };
  labels: {
    index: string;
    key: string;
    source: string;
    sourceBoth: string;
    sourceA: string;
    sourceB: string;
    metric: string;
    value: string;
    totalA: string;
    totalB: string;
    common: string;
    onlyA: string;
    onlyB: string;
    merged: string;
  };
}): Promise<Blob> {
  const { result, headers, isRtl, sheetNames, labels } = params;
  const wb = new ExcelJS.Workbook();

  // Summary Sheet
  const wsSum = wb.addWorksheet(sheetNames.summary.slice(0, 31), { views: [{ rightToLeft: isRtl }] });
  styleHeaderRow(wsSum.addRow([labels.metric, labels.value]), 'FF1D4ED8');
  [
    [labels.totalA, result.stats.uniqueA],
    [labels.totalB, result.stats.uniqueB],
    [labels.common, result.stats.common],
    [labels.onlyA, result.stats.onlyA],
    [labels.onlyB, result.stats.onlyB],
    [labels.merged, result.stats.merged],
  ].forEach(([m, v], i) => {
    const r = wsSum.addRow([m, v]);
    r.height = 22;
    r.eachCell((cell, cIdx) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: i % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF' } };
      cell.font = { bold: cIdx === 2, size: 11 };
      cell.alignment = { vertical: 'middle', horizontal: cIdx === 2 ? 'center' : isRtl ? 'right' : 'left' };
    });
  });
  wsSum.getColumn(1).width = 30;
  wsSum.getColumn(2).width = 16;

  appendComparedSheet(wb, sheetNames.common, result.common, headers, isRtl, 'FF047857', labels);
  appendComparedSheet(wb, sheetNames.onlyA, result.onlyA, headers, isRtl, 'FFB45309', labels);
  appendComparedSheet(wb, sheetNames.onlyB, result.onlyB, headers, isRtl, 'FF2563EB', labels);
  appendComparedSheet(wb, sheetNames.merged, result.merged, headers, isRtl, 'FF5B21B6', labels);

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function exportSingleCompareTabXlsx(params: {
  rows: ComparedRow[];
  sheetName: string;
  headers: string[];
  isRtl: boolean;
  labels: {
    index: string;
    key: string;
    source: string;
    sourceBoth: string;
    sourceA: string;
    sourceB: string;
  };
}): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  appendComparedSheet(wb, params.sheetName, params.rows, params.headers, params.isRtl, 'FF4F46E5', params.labels);
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function exportAuditReportXlsx(params: {
  audit: AuditResult;
  headers: string[];
  isRtl: boolean;
  sheetNames: { dups: string; clean: string };
  labels: { index: string; key: string; count: string; rows: string };
}): Promise<Blob> {
  const { audit, headers, isRtl, sheetNames, labels } = params;
  const wb = new ExcelJS.Workbook();

  const writeAuditSheet = (name: string, list: AuditGroupRow[], color: string) => {
    const ws = wb.addWorksheet(name.slice(0, 31), { views: [{ rightToLeft: isRtl }] });
    styleHeaderRow(ws.addRow([labels.index, labels.key, labels.count, labels.rows, ...headers]), color);
    list.forEach((g, idx) => {
      const row = ws.addRow([idx + 1, g.displayKey, g.count, g.rowNumbers.join(', '), ...g.cells]);
      row.height = 21;
      const bg = g.isDuplicate ? 'FFFFF7ED' : idx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF';
      row.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        if (isLikelyIdString(String(cell.value ?? ''))) cell.numFmt = '@';
      });
    });
    ws.columns.forEach((c, i) => {
      c.width = i === 0 ? 7 : i === 1 ? 26 : i === 2 ? 12 : i === 3 ? 16 : 20;
    });
  };

  writeAuditSheet(sheetNames.dups, audit.duplicatesOnly, 'FFB45309');
  writeAuditSheet(sheetNames.clean, audit.cleanUnique, 'FF047857');

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function buildDelimitedFromRows(headers: string[], rows: (string | number)[][], delim: ',' | '\t'): string {
  const esc = (v: string | number) => {
    const s = String(v ?? '');
    if (delim === ',' && /[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  return [headers.map(esc).join(delim), ...rows.map((r) => r.map(esc).join(delim))].join('\n');
}
