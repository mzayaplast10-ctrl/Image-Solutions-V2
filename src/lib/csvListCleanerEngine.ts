import { buildXlsxFromTables, serializeTableToCsv } from './pdfExtractEngine.ts';
import { parseCsvToStructuredSheet, parseXlsxWorkbook } from './pdfOfficeEngine.ts';

export interface CleanListOptions {
  hasHeader: boolean;
  /** Column index (0-based) for deduplication, or 'all' for full-row matching */
  keyColumn: number | 'all';
  removeDuplicates: boolean;
  caseInsensitive: boolean;
  keepStrategy: 'first' | 'last';
  removeEmptyRows: boolean;
  trimAndCollapseWhitespace: boolean;
  normalizeArabicDigits: boolean;
}

export interface CleanListStats {
  totalInputRows: number;
  headerRows: number;
  dataRowsBefore: number;
  dataRowsAfter: number;
  duplicatesRemoved: number;
  emptyRowsRemoved: number;
  cellsTrimmed: number;
}

export interface CleanListResult {
  headers: string[];
  cleanedRows: string[][];
  removedDuplicates: string[][];
  stats: CleanListStats;
}

const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

export function normalizeCellWhitespace(value: string): string {
  return String(value ?? '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeArabicDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
}

function buildComparisonKey(row: string[], opts: CleanListOptions): string {
  const raw = opts.keyColumn === 'all' ? row.join('\u0001') : (row[opts.keyColumn] ?? '');
  let key = opts.trimAndCollapseWhitespace ? normalizeCellWhitespace(raw) : raw;
  if (opts.normalizeArabicDigits) {
    key = normalizeArabicDigits(key);
  }
  if (opts.caseInsensitive) {
    key = key.toLowerCase();
  }
  return key;
}

export function cleanAndDeduplicateRows(rawRows: string[][], opts: CleanListOptions): CleanListResult {
  const maxCols = rawRows.reduce((max, row) => Math.max(max, row.length), 0);
  const padRow = (row: string[]) => {
    const out = new Array<string>(maxCols);
    for (let i = 0; i < maxCols; i++) out[i] = row[i] ?? '';
    return out;
  };

  let cellsTrimmed = 0;
  const normalizedAll = rawRows.map((row) =>
    padRow(row).map((cell) => {
      if (!opts.trimAndCollapseWhitespace) return String(cell ?? '');
      const next = normalizeCellWhitespace(cell);
      if (next !== cell) cellsTrimmed += 1;
      return next;
    })
  );

  const hasHeader = opts.hasHeader && normalizedAll.length > 0;
  const headers = hasHeader
    ? normalizedAll[0].map((h, i) => h || `Column ${i + 1}`)
    : Array.from({ length: maxCols }, (_, i) => `Column ${i + 1}`);

  const dataRows = hasHeader ? normalizedAll.slice(1) : normalizedAll;
  const dataRowsBefore = dataRows.length;

  let emptyRowsRemoved = 0;
  const nonEmpty: string[][] = [];
  for (const row of dataRows) {
    const isEmpty = row.every((cell) => normalizeCellWhitespace(cell).length === 0);
    if (opts.removeEmptyRows && isEmpty) {
      emptyRowsRemoved += 1;
      continue;
    }
    nonEmpty.push(row);
  }

  const cleanedRows: string[][] = [];
  const removedDuplicates: string[][] = [];

  if (!opts.removeDuplicates) {
    cleanedRows.push(...nonEmpty);
  } else if (opts.keepStrategy === 'first') {
    const seen = new Set<string>();
    for (const row of nonEmpty) {
      const key = buildComparisonKey(row, opts);
      if (key.length > 0 && seen.has(key)) {
        removedDuplicates.push(row);
      } else {
        if (key.length > 0) seen.add(key);
        cleanedRows.push(row);
      }
    }
  } else {
    const seen = new Set<string>();
    const keptReversed: string[][] = [];
    for (let i = nonEmpty.length - 1; i >= 0; i--) {
      const row = nonEmpty[i];
      const key = buildComparisonKey(row, opts);
      if (key.length > 0 && seen.has(key)) {
        removedDuplicates.push(row);
      } else {
        if (key.length > 0) seen.add(key);
        keptReversed.push(row);
      }
    }
    keptReversed.reverse();
    removedDuplicates.reverse();
    cleanedRows.push(...keptReversed);
  }

  return {
    headers,
    cleanedRows,
    removedDuplicates,
    stats: {
      totalInputRows: rawRows.length,
      headerRows: hasHeader ? 1 : 0,
      dataRowsBefore,
      dataRowsAfter: cleanedRows.length,
      duplicatesRemoved: removedDuplicates.length,
      emptyRowsRemoved,
      cellsTrimmed,
    },
  };
}

export async function parseListInputFile(
  fileName: string,
  bytes: Uint8Array
): Promise<{ rows: string[][]; sheetName: string }> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.xlsx')) {
    const wb = await parseXlsxWorkbook(bytes);
    const first = wb.sheets[0];
    if (!first) return { rows: [], sheetName: 'Sheet1' };
    return { rows: first.rows, sheetName: first.name || 'Sheet1' };
  }
  const parsed = parseCsvToStructuredSheet(bytes);
  return { rows: parsed.sheet.rows, sheetName: fileName.replace(/\.(csv|tsv|txt)$/i, '') || 'Cleaned' };
}

export function parseListPastedText(text: string): string[][] {
  if (!text.trim()) return [];
  const parsed = parseCsvToStructuredSheet(text);
  return parsed.sheet.rows;
}

export function exportCleanedListToCsv(result: CleanListResult, includeHeader = true): string {
  const rows = includeHeader && result.headers.length > 0 ? [result.headers, ...result.cleanedRows] : result.cleanedRows;
  return serializeTableToCsv(rows, true);
}

export function exportCleanedListToXlsx(result: CleanListResult, sheetName = 'Cleaned'): Uint8Array {
  const rows = result.headers.length > 0 ? [result.headers, ...result.cleanedRows] : result.cleanedRows;
  const hasArabic = rows.some((r) => r.some((c) => /[\u0600-\u06FF]/.test(c)));
  const safeTitle = sheetName.slice(0, 31) || 'Cleaned';
  return buildXlsxFromTables([
    {
      id: 'cleaned-list',
      pageNumber: 1,
      titleAr: safeTitle,
      titleEn: safeTitle,
      rows,
      isRtl: hasArabic,
    },
  ]);
}
