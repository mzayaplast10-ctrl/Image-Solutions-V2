import ExcelJS from 'exceljs';

export type TableDirection = 'rtl' | 'ltr';
export type CellAlign = 'left' | 'center' | 'right';
export type CellVerticalAlign = 'top' | 'middle' | 'bottom';
export type CellBorderStyle =
  | 'all'
  | 'outer'
  | 'outer-thick'
  | 'top'
  | 'bottom'
  | 'none';
export type CellBorderLineStyle = 'thin' | 'medium' | 'thick' | 'dashed' | 'double';

export interface CellBorderSides {
  top?: boolean;
  right?: boolean;
  bottom?: boolean;
  left?: boolean;
}

export interface ExcelCellStyle {
  bold?: boolean;
  italic?: boolean;
  fontSize?: number;
  fontFamily?: string;
  color?: string;
  bgColor?: string;
  align?: CellAlign;
  verticalAlign?: CellVerticalAlign;
  wrapText?: boolean;
  border?: CellBorderStyle;
  borderColor?: string;
  borderLineStyle?: CellBorderLineStyle;
  borderSides?: CellBorderSides;
  numFmt?: string;
}

export interface ExcelCellData {
  value: string;
  style?: ExcelCellStyle;
}

export interface ExcelMergeRange {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

export interface ExcelTableState {
  title: string;
  direction: TableDirection;
  headerText: string;
  footerText: string;
  showGridLines: boolean;
  freezeFirstRow?: boolean;
  defaultFontFamily: string;
  rowCount: number;
  colCount: number;
  rowHeights: number[];
  colWidths: number[];
  cells: Record<string, ExcelCellData>;
  merges: ExcelMergeRange[];
}

export const MIN_COL_WIDTH = 48;
export const MAX_COL_WIDTH = 520;
export const DEFAULT_COL_WIDTH = 140;
export const MIN_ROW_HEIGHT = 24;
export const MAX_ROW_HEIGHT = 260;
export const DEFAULT_ROW_HEIGHT = 38;
export const MAX_ROWS = 200;
export const MAX_COLS = 52;

export const AVAILABLE_FONTS = [
  'Calibri',
  'Arial',
  'IBM Plex Sans Arabic',
  'Tahoma',
  'Segoe UI',
  'Times New Roman',
  'Courier New',
] as const;

export function cellKey(r: number, c: number): string {
  return `${r}:${c}`;
}

export function parseCellKey(key: string): { r: number; c: number } {
  const [rs, cs] = key.split(':');
  return { r: Number(rs), c: Number(cs) };
}

export function colIndexToLetter(index: number): string {
  let n = Math.max(0, Math.floor(index));
  let letters = '';
  while (n >= 0) {
    letters = String.fromCharCode((n % 26) + 65) + letters;
    n = Math.floor(n / 26) - 1;
  }
  return letters;
}

export function normalizeRange(r1: number, c1: number, r2: number, c2: number): ExcelMergeRange {
  return {
    r1: Math.min(r1, r2),
    c1: Math.min(c1, c2),
    r2: Math.max(r1, r2),
    c2: Math.max(c1, c2),
  };
}

export function rangesOverlap(a: ExcelMergeRange, b: ExcelMergeRange): boolean {
  return a.r1 <= b.r2 && a.r2 >= b.r1 && a.c1 <= b.c2 && a.c2 >= b.c1;
}

export function isCellInRange(range: ExcelMergeRange, r: number, c: number): boolean {
  return r >= range.r1 && r <= range.r2 && c >= range.c1 && c <= range.c2;
}

export function findMergeForCell(
  merges: ExcelMergeRange[],
  r: number,
  c: number
): ExcelMergeRange | undefined {
  return merges.find((m) => isCellInRange(m, r, c));
}

export function isMergeOrigin(merge: ExcelMergeRange, r: number, c: number): boolean {
  return merge.r1 === r && merge.c1 === c;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function sanitizeSheetName(raw: string): string {
  const cleaned = raw.replace(/[\\/*?:[\]]/g, ' ').trim();
  if (!cleaned) return 'Sheet1';
  return cleaned.slice(0, 31);
}

export function hexToArgb(hex: string | undefined): string | undefined {
  if (!hex) return undefined;
  const clean = hex.replace('#', '').trim();
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const expanded = clean
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `FF${expanded.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `FF${clean.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{8}$/.test(clean)) {
    return clean.toUpperCase();
  }
  return undefined;
}

export function createDefaultExcelTableState(lang: 'ar' | 'en'): ExcelTableState {
  const isAr = lang === 'ar';
  const colCount = 5;
  const rowCount = 7;

  const headerRowStyle: ExcelCellStyle = {
    bold: true,
    fontSize: 12,
    color: '#FFFFFF',
    bgColor: '#4F46E5',
    align: 'center',
    border: 'all',
  };

  const titleStyle: ExcelCellStyle = {
    bold: true,
    fontSize: 15,
    color: '#FFFFFF',
    bgColor: '#1E1B4B',
    align: 'center',
    border: 'outer',
  };

  const totalStyle: ExcelCellStyle = {
    bold: true,
    fontSize: 12,
    color: '#1E1B4B',
    bgColor: '#EEF2FF',
    align: isAr ? 'right' : 'left',
    border: 'all',
  };

  const totalNumStyle: ExcelCellStyle = {
    bold: true,
    fontSize: 12,
    color: '#312E81',
    bgColor: '#EEF2FF',
    align: 'center',
    border: 'all',
  };

  const dataTextStyle: ExcelCellStyle = {
    fontSize: 11,
    color: '#111827',
    bgColor: '#FFFFFF',
    align: isAr ? 'right' : 'left',
    border: 'all',
  };

  const dataCenterStyle: ExcelCellStyle = {
    fontSize: 11,
    color: '#111827',
    bgColor: '#FFFFFF',
    align: 'center',
    border: 'all',
  };

  const zebraTextStyle: ExcelCellStyle = { ...dataTextStyle, bgColor: '#F8FAFC' };
  const zebraCenterStyle: ExcelCellStyle = { ...dataCenterStyle, bgColor: '#F8FAFC' };

  const cells: Record<string, ExcelCellData> = {};

  if (isAr) {
    cells[cellKey(0, 0)] = {
      value: 'تقرير الميزانية والمشتريات الشهرية',
      style: titleStyle,
    };
    const headers = ['البند / الوصف', 'الفئة', 'الكمية', 'سعر الوحدة', 'الإجمالي'];
    headers.forEach((h, c) => {
      cells[cellKey(1, c)] = { value: h, style: headerRowStyle };
    });

    const rows = [
      ['اشتراك استضافة سحابية', 'تقنية', '1', '450', '=C3*D3'],
      ['تصميم هوية ومواد تسويقية', 'تسويق', '2', '800', '=C4*D4'],
      ['تراخيص برمجيات مكتبية', 'أدوات', '5', '120', '=C5*D5'],
      ['خدمات توصيل ومطبوعات', 'تشغيل', '3', '250', '=C6*D6'],
    ];

    rows.forEach((rVals, idx) => {
      const r = idx + 2;
      const isZebra = idx % 2 === 1;
      rVals.forEach((val, c) => {
        cells[cellKey(r, c)] = {
          value: val,
          style: c === 0 ? (isZebra ? zebraTextStyle : dataTextStyle) : isZebra ? zebraCenterStyle : dataCenterStyle,
        };
      });
    });

    cells[cellKey(6, 0)] = { value: 'الإجمالي الكلي', style: totalStyle };
    cells[cellKey(6, 4)] = { value: '=SUM(E3:E6)', style: totalNumStyle };
  } else {
    cells[cellKey(0, 0)] = {
      value: 'Monthly Budget & Purchase Summary',
      style: titleStyle,
    };
    const headers = ['Item / Description', 'Category', 'Qty', 'Unit Price', 'Total'];
    headers.forEach((h, c) => {
      cells[cellKey(1, c)] = { value: h, style: headerRowStyle };
    });

    const rows = [
      ['Cloud Hosting Plan', 'Tech', '1', '450', '=C3*D3'],
      ['Brand & Marketing Assets', 'Marketing', '2', '800', '=C4*D4'],
      ['Office Software Licenses', 'Tools', '5', '120', '=C5*D5'],
      ['Printing & Delivery', 'Operations', '3', '250', '=C6*D6'],
    ];

    rows.forEach((rVals, idx) => {
      const r = idx + 2;
      const isZebra = idx % 2 === 1;
      rVals.forEach((val, c) => {
        cells[cellKey(r, c)] = {
          value: val,
          style: c === 0 ? (isZebra ? zebraTextStyle : dataTextStyle) : isZebra ? zebraCenterStyle : dataCenterStyle,
        };
      });
    });

    cells[cellKey(6, 0)] = { value: 'Grand Total', style: totalStyle };
    cells[cellKey(6, 4)] = { value: '=SUM(E3:E6)', style: totalNumStyle };
  }

  return {
    title: isAr ? 'الميزانية الشهرية' : 'Monthly Budget',
    direction: isAr ? 'rtl' : 'ltr',
    headerText: isAr
      ? 'إدارة العمليات — تقرير معتمد | صفحة &P من &N'
      : 'Operations Dept — Official Report | Page &P of &N',
    footerText: isAr
      ? 'تم الإنشاء محليًا عبر منصة حلول الصور وExcel'
      : 'Created locally with Image & Excel Solutions Studio',
    showGridLines: true,
    defaultFontFamily: isAr ? 'IBM Plex Sans Arabic' : 'Calibri',
    rowCount,
    colCount,
    rowHeights: [48, 40, 36, 36, 36, 36, 40],
    colWidths: [240, 130, 90, 120, 130],
    cells,
    merges: [
      { r1: 0, c1: 0, r2: 0, c2: 4 },
      { r1: 6, c1: 0, r2: 6, c2: 3 },
    ],
  };
}

export function updateCellValue(
  state: ExcelTableState,
  r: number,
  c: number,
  value: string
): ExcelTableState {
  const key = cellKey(r, c);
  const existing = state.cells[key];
  return {
    ...state,
    cells: {
      ...state.cells,
      [key]: {
        value,
        style: existing?.style,
      },
    },
  };
}

export function applyStyleToRange(
  state: ExcelTableState,
  rawRange: ExcelMergeRange,
  patch: Partial<ExcelCellStyle>
): ExcelTableState {
  const range = normalizeRange(rawRange.r1, rawRange.c1, rawRange.r2, rawRange.c2);
  const nextCells: Record<string, ExcelCellData> = { ...state.cells };

  for (let r = range.r1; r <= range.r2; r++) {
    for (let c = range.c1; c <= range.c2; c++) {
      const key = cellKey(r, c);
      const existing = nextCells[key];
      const nextStyle: ExcelCellStyle = {
        ...existing?.style,
        ...patch,
      };
      nextCells[key] = {
        value: existing?.value ?? '',
        style: nextStyle,
      };
    }
  }

  return {
    ...state,
    cells: nextCells,
  };
}

export function setColumnWidth(
  state: ExcelTableState,
  colIdx: number,
  widthPx: number
): ExcelTableState {
  if (colIdx < 0 || colIdx >= state.colCount) return state;
  const clamped = clamp(widthPx, MIN_COL_WIDTH, MAX_COL_WIDTH);
  if (state.colWidths[colIdx] === clamped) return state;
  const colWidths = [...state.colWidths];
  colWidths[colIdx] = clamped;
  return { ...state, colWidths };
}

export function setRowHeight(
  state: ExcelTableState,
  rowIdx: number,
  heightPx: number
): ExcelTableState {
  if (rowIdx < 0 || rowIdx >= state.rowCount) return state;
  const clamped = clamp(heightPx, MIN_ROW_HEIGHT, MAX_ROW_HEIGHT);
  if (state.rowHeights[rowIdx] === clamped) return state;
  const rowHeights = [...state.rowHeights];
  rowHeights[rowIdx] = clamped;
  return { ...state, rowHeights };
}

/**
 * Sets uniform column width (in px) on a column range or the entire table.
 */
export function applyUniformColumnWidth(
  state: ExcelTableState,
  widthPx: number,
  range?: ExcelMergeRange
): ExcelTableState {
  const clamped = clamp(widthPx, MIN_COL_WIDTH, MAX_COL_WIDTH);
  const cStart = range ? clamp(Math.min(range.c1, range.c2), 0, state.colCount - 1) : 0;
  const cEnd = range ? clamp(Math.max(range.c1, range.c2), 0, state.colCount - 1) : state.colCount - 1;
  const colWidths = [...state.colWidths];
  let changed = false;
  for (let c = cStart; c <= cEnd; c++) {
    if (colWidths[c] !== clamped) {
      colWidths[c] = clamped;
      changed = true;
    }
  }
  return changed ? { ...state, colWidths } : state;
}

/**
 * Sets uniform row height (in px) on a row range or the entire table.
 */
export function applyUniformRowHeight(
  state: ExcelTableState,
  heightPx: number,
  range?: ExcelMergeRange
): ExcelTableState {
  const clamped = clamp(heightPx, MIN_ROW_HEIGHT, MAX_ROW_HEIGHT);
  const rStart = range ? clamp(Math.min(range.r1, range.r2), 0, state.rowCount - 1) : 0;
  const rEnd = range ? clamp(Math.max(range.r1, range.r2), 0, state.rowCount - 1) : state.rowCount - 1;
  const rowHeights = [...state.rowHeights];
  let changed = false;
  for (let r = rStart; r <= rEnd; r++) {
    if (rowHeights[r] !== clamped) {
      rowHeights[r] = clamped;
      changed = true;
    }
  }
  return changed ? { ...state, rowHeights } : state;
}

/** Standard CSS/print screen density (96 DPI) for px <-> cm conversion */
export const PX_PER_CM = 96 / 2.54;

export function pxToCm(px: number): number {
  if (!Number.isFinite(px)) return 0;
  return Math.round((px / PX_PER_CM) * 100) / 100;
}

export function cmToPx(cm: number): number {
  if (!Number.isFinite(cm)) return 0;
  return Math.round(cm * PX_PER_CM);
}

/**
 * Sets width (in px) ONLY on the specified column indices (supports non-contiguous Ctrl+Click selections).
 */
export function applyColumnWidthsToIndices(
  state: ExcelTableState,
  indices: number[],
  widthPx: number
): ExcelTableState {
  if (indices.length === 0) return state;
  const clamped = clamp(widthPx, MIN_COL_WIDTH, MAX_COL_WIDTH);
  const colWidths = [...state.colWidths];
  let changed = false;
  for (const idx of indices) {
    if (idx >= 0 && idx < state.colCount && colWidths[idx] !== clamped) {
      colWidths[idx] = clamped;
      changed = true;
    }
  }
  return changed ? { ...state, colWidths } : state;
}

/**
 * Sets height (in px) ONLY on the specified row indices (supports non-contiguous Ctrl+Click selections).
 */
export function applyRowHeightsToIndices(
  state: ExcelTableState,
  indices: number[],
  heightPx: number
): ExcelTableState {
  if (indices.length === 0) return state;
  const clamped = clamp(heightPx, MIN_ROW_HEIGHT, MAX_ROW_HEIGHT);
  const rowHeights = [...state.rowHeights];
  let changed = false;
  for (const idx of indices) {
    if (idx >= 0 && idx < state.rowCount && rowHeights[idx] !== clamped) {
      rowHeights[idx] = clamped;
      changed = true;
    }
  }
  return changed ? { ...state, rowHeights } : state;
}

const ARABIC_CHAR_WIDTH_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

/**
 * Automatically sizes every column to fit its longest visible cell text (excluding multi-column merged spans).
 */
export function autoFitColumnWidths(
  state: ExcelTableState,
  displayValues?: Record<string, string>
): ExcelTableState {
  const colWidths = Array.from({ length: state.colCount }, () => MIN_COL_WIDTH + 18);

  for (let r = 0; r < state.rowCount; r++) {
    for (let c = 0; c < state.colCount; c++) {
      const merge = findMergeForCell(state.merges, r, c);
      if (merge) {
        if (!isMergeOrigin(merge, r, c)) continue;
        // Skip wide horizontal merges so a title banner does not bloat column A
        if (merge.c2 > merge.c1) continue;
      }

      const k = cellKey(r, c);
      const cell = state.cells[k];
      const text = displayValues?.[k] ?? cell?.value ?? '';
      if (!text) continue;

      const fontSize = cell?.style?.fontSize ?? 11;
      const boldFactor = cell?.style?.bold ? 1.1 : 1.0;
      const scale = (fontSize / 11) * boldFactor;

      const lines = text.replace(/\r\n/g, '\n').split('\n');
      let maxLinePx = 0;
      for (const line of lines) {
        let linePx = 0;
        for (const ch of line) {
          if (ch === ' ') linePx += 4.2;
          else if (ARABIC_CHAR_WIDTH_RE.test(ch)) linePx += 7.6;
          else if (/[A-ZMW@]/.test(ch)) linePx += 9.0;
          else if (/[ilI1.,:;|!]/.test(ch)) linePx += 4.6;
          else linePx += 7.3;
        }
        if (linePx > maxLinePx) maxLinePx = linePx;
      }

      const needed = clamp(Math.ceil(maxLinePx * scale + 28), MIN_COL_WIDTH + 16, 400);
      if (needed > colWidths[c]) {
        colWidths[c] = needed;
      }
    }
  }

  return { ...state, colWidths };
}

/**
 * Applies full range-aware border styling (all, outer, outer-thick, top, bottom, none)
 * including custom color and line style/thickness.
 */
export function applyBordersToRange(
  state: ExcelTableState,
  rawRange: ExcelMergeRange,
  borderStyle: CellBorderStyle,
  borderColor = '#94A3B8',
  borderLineStyle: CellBorderLineStyle = 'thin'
): ExcelTableState {
  const range = normalizeRange(rawRange.r1, rawRange.c1, rawRange.r2, rawRange.c2);
  const nextCells: Record<string, ExcelCellData> = { ...state.cells };
  const isRtl = state.direction === 'rtl';
  const effectiveLine: CellBorderLineStyle =
    borderStyle === 'outer-thick' ? 'thick' : borderLineStyle;

  for (let r = range.r1; r <= range.r2; r++) {
    for (let c = range.c1; c <= range.c2; c++) {
      const key = cellKey(r, c);
      const existing = nextCells[key];
      const prevStyle = existing?.style ?? {};

      let nextStyle: ExcelCellStyle;
      if (borderStyle === 'none') {
        nextStyle = {
          ...prevStyle,
          border: 'none',
          borderSides: undefined,
        };
      } else if (borderStyle === 'all') {
        nextStyle = {
          ...prevStyle,
          border: 'all',
          borderColor,
          borderLineStyle: effectiveLine,
          borderSides: undefined,
        };
      } else if (borderStyle === 'top') {
        nextStyle = {
          ...prevStyle,
          border: 'top',
          borderColor,
          borderLineStyle: effectiveLine,
          borderSides: { top: r === range.r1 },
        };
      } else if (borderStyle === 'bottom') {
        nextStyle = {
          ...prevStyle,
          border: 'bottom',
          borderColor,
          borderLineStyle: effectiveLine,
          borderSides: { bottom: r === range.r2 },
        };
      } else {
        // 'outer' or 'outer-thick': draw perimeter edges cleanly around the selection
        const isTop = r === range.r1;
        const isBottom = r === range.r2;
        const isStartCol = c === range.c1;
        const isEndCol = c === range.c2;
        const isLeft = isRtl ? isEndCol : isStartCol;
        const isRight = isRtl ? isStartCol : isEndCol;

        nextStyle = {
          ...prevStyle,
          border: borderStyle,
          borderColor,
          borderLineStyle: effectiveLine,
          borderSides: {
            top: isTop,
            bottom: isBottom,
            left: isLeft,
            right: isRight,
          },
        };
      }

      nextCells[key] = {
        value: existing?.value ?? '',
        style: nextStyle,
      };
    }
  }

  return {
    ...state,
    cells: nextCells,
  };
}

export function mergeCellsInRange(
  state: ExcelTableState,
  rawRange: ExcelMergeRange
): ExcelTableState {
  const range = normalizeRange(rawRange.r1, rawRange.c1, rawRange.r2, rawRange.c2);
  if (range.r1 === range.r2 && range.c1 === range.c2) return state;

  const remainingMerges = state.merges.filter((m) => !rangesOverlap(m, range));
  const nextCells: Record<string, ExcelCellData> = { ...state.cells };

  // Keep the origin cell's value and style; collect first non-empty value if origin is empty
  const originKey = cellKey(range.r1, range.c1);
  let originVal = nextCells[originKey]?.value ?? '';
  const originStyle = nextCells[originKey]?.style;

  for (let r = range.r1; r <= range.r2; r++) {
    for (let c = range.c1; c <= range.c2; c++) {
      if (r === range.r1 && c === range.c1) continue;
      const k = cellKey(r, c);
      if (!originVal && nextCells[k]?.value) {
        originVal = nextCells[k].value;
      }
      if (nextCells[k]) {
        nextCells[k] = {
          value: '',
          style: nextCells[k].style ?? originStyle,
        };
      }
    }
  }

  nextCells[originKey] = {
    value: originVal,
    style: originStyle,
  };

  return {
    ...state,
    cells: nextCells,
    merges: [...remainingMerges, range],
  };
}

export function unmergeCellsInRange(
  state: ExcelTableState,
  rawRange: ExcelMergeRange
): ExcelTableState {
  const range = normalizeRange(rawRange.r1, rawRange.c1, rawRange.r2, rawRange.c2);
  const nextMerges = state.merges.filter((m) => !rangesOverlap(m, range));
  if (nextMerges.length === state.merges.length) return state;
  return {
    ...state,
    merges: nextMerges,
  };
}

export function addRow(state: ExcelTableState, insertAt?: number): ExcelTableState {
  if (state.rowCount >= MAX_ROWS) return state;
  const idx = clamp(insertAt ?? state.rowCount, 0, state.rowCount);
  const nextCells: Record<string, ExcelCellData> = {};

  for (const [key, data] of Object.entries(state.cells)) {
    const { r, c } = parseCellKey(key);
    const nextR = r >= idx ? r + 1 : r;
    nextCells[cellKey(nextR, c)] = data;
  }

  const nextMerges: ExcelMergeRange[] = state.merges.map((m) => {
    if (m.r2 < idx) return m;
    if (m.r1 >= idx) return { ...m, r1: m.r1 + 1, r2: m.r2 + 1 };
    return { ...m, r2: m.r2 + 1 };
  });

  const rowHeights = [...state.rowHeights];
  rowHeights.splice(idx, 0, DEFAULT_ROW_HEIGHT);

  return {
    ...state,
    rowCount: state.rowCount + 1,
    rowHeights,
    cells: nextCells,
    merges: nextMerges,
  };
}

export function deleteRow(state: ExcelTableState, rowIdx: number): ExcelTableState {
  if (state.rowCount <= 1 || rowIdx < 0 || rowIdx >= state.rowCount) return state;

  const nextCells: Record<string, ExcelCellData> = {};
  for (const [key, data] of Object.entries(state.cells)) {
    const { r, c } = parseCellKey(key);
    if (r === rowIdx) continue;
    const nextR = r > rowIdx ? r - 1 : r;
    nextCells[cellKey(nextR, c)] = data;
  }

  const nextMerges: ExcelMergeRange[] = [];
  for (const m of state.merges) {
    if (m.r2 < rowIdx) {
      nextMerges.push(m);
    } else if (m.r1 > rowIdx) {
      nextMerges.push({ ...m, r1: m.r1 - 1, r2: m.r2 - 1 });
    } else {
      const nextR2 = m.r2 - 1;
      if (nextR2 >= m.r1 && (nextR2 > m.r1 || m.c2 > m.c1)) {
        nextMerges.push({ ...m, r2: nextR2 });
      }
    }
  }

  const rowHeights = [...state.rowHeights];
  rowHeights.splice(rowIdx, 1);

  return {
    ...state,
    rowCount: state.rowCount - 1,
    rowHeights,
    cells: nextCells,
    merges: nextMerges,
  };
}

export function canMoveRow(state: ExcelTableState, fromIdx: number, toIdx: number): boolean {
  if (
    fromIdx === toIdx ||
    fromIdx < 0 ||
    fromIdx >= state.rowCount ||
    toIdx < 0 ||
    toIdx >= state.rowCount
  ) {
    return false;
  }
  const minR = Math.min(fromIdx, toIdx);
  const maxR = Math.max(fromIdx, toIdx);
  // Disallow moving if any multi-row merge spans strictly across the swapped rows
  return !state.merges.some((m) => {
    if (m.r1 === m.r2) return false;
    return m.r1 <= maxR && m.r2 >= minR;
  });
}

export function moveRow(state: ExcelTableState, fromIdx: number, toIdx: number): ExcelTableState {
  if (!canMoveRow(state, fromIdx, toIdx)) return state;

  const rowMap = new Map<number, number>();
  rowMap.set(fromIdx, toIdx);
  rowMap.set(toIdx, fromIdx);

  const nextCells: Record<string, ExcelCellData> = {};
  for (const [key, data] of Object.entries(state.cells)) {
    const { r, c } = parseCellKey(key);
    const mappedR = rowMap.get(r) ?? r;
    nextCells[cellKey(mappedR, c)] = data;
  }

  const nextMerges = state.merges.map((m) => {
    if (m.r1 === m.r2) {
      const mappedR = rowMap.get(m.r1) ?? m.r1;
      return { ...m, r1: mappedR, r2: mappedR };
    }
    return m;
  });

  const rowHeights = [...state.rowHeights];
  const tmp = rowHeights[fromIdx];
  rowHeights[fromIdx] = rowHeights[toIdx];
  rowHeights[toIdx] = tmp;

  return {
    ...state,
    rowHeights,
    cells: nextCells,
    merges: nextMerges,
  };
}

export function addColumn(state: ExcelTableState, insertAt?: number): ExcelTableState {
  if (state.colCount >= MAX_COLS) return state;
  const idx = clamp(insertAt ?? state.colCount, 0, state.colCount);
  const nextCells: Record<string, ExcelCellData> = {};

  for (const [key, data] of Object.entries(state.cells)) {
    const { r, c } = parseCellKey(key);
    const nextC = c >= idx ? c + 1 : c;
    nextCells[cellKey(r, nextC)] = data;
  }

  const nextMerges: ExcelMergeRange[] = state.merges.map((m) => {
    if (m.c2 < idx) return m;
    if (m.c1 >= idx) return { ...m, c1: m.c1 + 1, c2: m.c2 + 1 };
    return { ...m, c2: m.c2 + 1 };
  });

  const colWidths = [...state.colWidths];
  colWidths.splice(idx, 0, DEFAULT_COL_WIDTH);

  return {
    ...state,
    colCount: state.colCount + 1,
    colWidths,
    cells: nextCells,
    merges: nextMerges,
  };
}

export function deleteColumn(state: ExcelTableState, colIdx: number): ExcelTableState {
  if (state.colCount <= 1 || colIdx < 0 || colIdx >= state.colCount) return state;

  const nextCells: Record<string, ExcelCellData> = {};
  for (const [key, data] of Object.entries(state.cells)) {
    const { r, c } = parseCellKey(key);
    if (c === colIdx) continue;
    const nextC = c > colIdx ? c - 1 : c;
    nextCells[cellKey(r, nextC)] = data;
  }

  const nextMerges: ExcelMergeRange[] = [];
  for (const m of state.merges) {
    if (m.c2 < colIdx) {
      nextMerges.push(m);
    } else if (m.c1 > colIdx) {
      nextMerges.push({ ...m, c1: m.c1 - 1, c2: m.c2 - 1 });
    } else {
      const nextC2 = m.c2 - 1;
      if (nextC2 >= m.c1 && (nextC2 > m.c1 || m.r2 > m.r1)) {
        nextMerges.push({ ...m, c2: nextC2 });
      }
    }
  }

  const colWidths = [...state.colWidths];
  colWidths.splice(colIdx, 1);

  return {
    ...state,
    colCount: state.colCount - 1,
    colWidths,
    cells: nextCells,
    merges: nextMerges,
  };
}

export function resizeGrid(
  state: ExcelTableState,
  targetRows: number,
  targetCols: number
): ExcelTableState {
  const nextRowCount = clamp(targetRows, 1, MAX_ROWS);
  const nextColCount = clamp(targetCols, 1, MAX_COLS);
  if (nextRowCount === state.rowCount && nextColCount === state.colCount) {
    return state;
  }

  const rowHeights = [...state.rowHeights];
  if (nextRowCount > state.rowCount) {
    for (let r = state.rowCount; r < nextRowCount; r++) {
      rowHeights.push(DEFAULT_ROW_HEIGHT);
    }
  } else {
    rowHeights.length = nextRowCount;
  }

  const colWidths = [...state.colWidths];
  if (nextColCount > state.colCount) {
    for (let c = state.colCount; c < nextColCount; c++) {
      colWidths.push(DEFAULT_COL_WIDTH);
    }
  } else {
    colWidths.length = nextColCount;
  }

  const nextCells: Record<string, ExcelCellData> = {};
  for (const [key, data] of Object.entries(state.cells)) {
    const { r, c } = parseCellKey(key);
    if (r < nextRowCount && c < nextColCount) {
      nextCells[key] = data;
    }
  }

  const nextMerges: ExcelMergeRange[] = [];
  for (const m of state.merges) {
    if (m.r1 >= nextRowCount || m.c1 >= nextColCount) continue;
    const clamped: ExcelMergeRange = {
      r1: m.r1,
      c1: m.c1,
      r2: Math.min(m.r2, nextRowCount - 1),
      c2: Math.min(m.c2, nextColCount - 1),
    };
    if (clamped.r2 > clamped.r1 || clamped.c2 > clamped.c1) {
      nextMerges.push(clamped);
    }
  }

  return {
    ...state,
    rowCount: nextRowCount,
    colCount: nextColCount,
    rowHeights,
    colWidths,
    cells: nextCells,
    merges: nextMerges,
  };
}

export function canMoveColumn(state: ExcelTableState, fromIdx: number, toIdx: number): boolean {
  if (
    fromIdx === toIdx ||
    fromIdx < 0 ||
    fromIdx >= state.colCount ||
    toIdx < 0 ||
    toIdx >= state.colCount
  ) {
    return false;
  }
  const minC = Math.min(fromIdx, toIdx);
  const maxC = Math.max(fromIdx, toIdx);
  return !state.merges.some((m) => {
    if (m.c1 === m.c2) return false;
    return m.c1 <= maxC && m.c2 >= minC;
  });
}

export function moveColumn(state: ExcelTableState, fromIdx: number, toIdx: number): ExcelTableState {
  if (!canMoveColumn(state, fromIdx, toIdx)) return state;

  const colMap = new Map<number, number>();
  colMap.set(fromIdx, toIdx);
  colMap.set(toIdx, fromIdx);

  const nextCells: Record<string, ExcelCellData> = {};
  for (const [key, data] of Object.entries(state.cells)) {
    const { r, c } = parseCellKey(key);
    const mappedC = colMap.get(c) ?? c;
    nextCells[cellKey(r, mappedC)] = data;
  }

  const nextMerges = state.merges.map((m) => {
    if (m.c1 === m.c2) {
      const mappedC = colMap.get(m.c1) ?? m.c1;
      return { ...m, c1: mappedC, c2: mappedC };
    }
    return m;
  });

  const colWidths = [...state.colWidths];
  const tmp = colWidths[fromIdx];
  colWidths[fromIdx] = colWidths[toIdx];
  colWidths[toIdx] = tmp;

  return {
    ...state,
    colWidths,
    cells: nextCells,
    merges: nextMerges,
  };
}

export function parseCellInputValue(
  raw: string
): ExcelJS.CellValue {
  if (raw === '') return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith('=') && trimmed.length > 1) {
    return { formula: trimmed.slice(1) };
  }
  // Keep phone numbers / IDs with leading zeros as strings
  if (/^0\d+$/.test(trimmed)) {
    return raw;
  }
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isFinite(num) && Math.abs(num) <= Number.MAX_SAFE_INTEGER) {
      return num;
    }
  }
  return raw;
}

function makeExcelBorderEdge(
  lineStyle: CellBorderLineStyle | undefined,
  colorHex: string | undefined
): ExcelJS.Border {
  const argb = hexToArgb(colorHex) || 'FFCBD5E1';
  const style: ExcelJS.BorderStyle = lineStyle || 'thin';
  return { style, color: { argb } };
}

function buildExcelBorder(
  style: ExcelCellStyle | undefined,
  r: number,
  c: number,
  direction: TableDirection,
  merge?: ExcelMergeRange
): Partial<ExcelJS.Borders> | undefined {
  const borderMode = style?.border;
  if (!borderMode || borderMode === 'none') return undefined;

  const lineStyle: CellBorderLineStyle =
    borderMode === 'outer-thick' ? 'thick' : (style?.borderLineStyle ?? 'thin');
  const edge = makeExcelBorderEdge(lineStyle, style?.borderColor);

  if (style?.borderSides) {
    const out: Partial<ExcelJS.Borders> = {};
    if (style.borderSides.top) out.top = edge;
    if (style.borderSides.bottom) out.bottom = edge;
    if (style.borderSides.left) out.left = edge;
    if (style.borderSides.right) out.right = edge;
    return Object.keys(out).length > 0 ? out : undefined;
  }

  if (borderMode === 'all') {
    return { top: edge, right: edge, bottom: edge, left: edge };
  }
  if (borderMode === 'bottom') {
    return { bottom: edge };
  }
  if (borderMode === 'top') {
    return { top: edge };
  }
  if (borderMode === 'outer' || borderMode === 'outer-thick') {
    if (!merge) {
      return { top: edge, right: edge, bottom: edge, left: edge };
    }
    const isStartCol = c === merge.c1;
    const isEndCol = c === merge.c2;
    return {
      top: r === merge.r1 ? edge : undefined,
      bottom: r === merge.r2 ? edge : undefined,
      left: (direction === 'rtl' ? isEndCol : isStartCol) ? edge : undefined,
      right: (direction === 'rtl' ? isStartCol : isEndCol) ? edge : undefined,
    };
  }
  return undefined;
}

export function sanitizeUniqueSheetName(raw: string, used: Set<string>): string {
  const base = sanitizeSheetName(raw);
  if (!used.has(base.toLowerCase())) {
    used.add(base.toLowerCase());
    return base;
  }
  for (let i = 2; i < 1000; i++) {
    const suffix = ` (${i})`;
    const candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    if (!used.has(candidate.toLowerCase())) {
      used.add(candidate.toLowerCase());
      return candidate;
    }
  }
  const fallback = `Sheet${used.size + 1}`;
  used.add(fallback.toLowerCase());
  return fallback;
}

export function createBlankExcelSheetState(
  lang: 'ar' | 'en',
  sheetNumber: number,
  direction?: TableDirection
): ExcelTableState {
  const isAr = lang === 'ar';
  const dir: TableDirection = direction ?? (isAr ? 'rtl' : 'ltr');
  const rowCount = 10;
  const colCount = 6;
  const cells: Record<string, ExcelCellData> = {};
  for (let c = 0; c < colCount; c++) {
    cells[cellKey(0, c)] = {
      value: isAr ? `عمود ${c + 1}` : `Column ${c + 1}`,
      style: {
        bold: true,
        fontSize: 11,
        color: '#FFFFFF',
        bgColor: '#4F46E5',
        align: 'center',
        border: 'all',
      },
    };
  }
  return {
    title: isAr ? `ورقة ${sheetNumber}` : `Sheet ${sheetNumber}`,
    direction: dir,
    headerText: '',
    footerText: '',
    showGridLines: true,
    defaultFontFamily: isAr ? 'IBM Plex Sans Arabic' : 'Calibri',
    rowCount,
    colCount,
    rowHeights: Array.from({ length: rowCount }, (_, i) => (i === 0 ? 38 : DEFAULT_ROW_HEIGHT)),
    colWidths: Array.from({ length: colCount }, () => DEFAULT_COL_WIDTH),
    cells,
    merges: [],
  };
}

function populateWorksheetFromState(
  workbook: ExcelJS.Workbook,
  state: ExcelTableState,
  uniqueSheetName: string
): void {
  const ws = workbook.addWorksheet(uniqueSheetName, {
    views: [
      {
        rightToLeft: state.direction === 'rtl',
        showGridLines: state.showGridLines,
        ...(state.freezeFirstRow ? { state: 'frozen', ySplit: 1 } : {}),
      },
    ],
    headerFooter: {
      oddHeader: state.headerText || '',
      oddFooter: state.footerText || '',
    },
    pageSetup: {
      paperSize: 9,
      orientation: state.colCount > 6 ? 'landscape' : 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
    },
  });

  // Column widths (approximate px -> Excel char units)
  for (let c = 0; c < state.colCount; c++) {
    const px = state.colWidths[c] ?? DEFAULT_COL_WIDTH;
    ws.getColumn(c + 1).width = Number(Math.max(4, px / 7).toFixed(2));
  }

  // Row heights (px -> Excel points)
  for (let r = 0; r < state.rowCount; r++) {
    const px = state.rowHeights[r] ?? DEFAULT_ROW_HEIGHT;
    ws.getRow(r + 1).height = Number(Math.max(12, px * 0.75).toFixed(2));
  }

  // Populate cell values & styles
  for (let r = 0; r < state.rowCount; r++) {
    for (let c = 0; c < state.colCount; c++) {
      const data = state.cells[cellKey(r, c)];
      const merge = findMergeForCell(state.merges, r, c);
      const isCovered = merge && !isMergeOrigin(merge, r, c);
      const originData = merge ? state.cells[cellKey(merge.r1, merge.c1)] : data;
      const effectiveStyle = data?.style ?? originData?.style;

      const excelCell = ws.getCell(r + 1, c + 1);

      if (!isCovered && data?.value !== undefined && data.value !== '') {
        excelCell.value = parseCellInputValue(data.value);
      }

      if (effectiveStyle) {
        const fontArgb = hexToArgb(effectiveStyle.color);
        excelCell.font = {
          name: effectiveStyle.fontFamily || state.defaultFontFamily || 'Calibri',
          size: effectiveStyle.fontSize || 11,
          bold: Boolean(effectiveStyle.bold),
          italic: Boolean(effectiveStyle.italic),
          color: fontArgb ? { argb: fontArgb } : undefined,
        };

        const fillArgb = hexToArgb(effectiveStyle.bgColor);
        if (fillArgb) {
          excelCell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: fillArgb },
          };
        }

        const border = buildExcelBorder(effectiveStyle, r, c, state.direction, merge);
        if (border) {
          excelCell.border = border;
        }

        excelCell.alignment = {
          horizontal: effectiveStyle.align || (state.direction === 'rtl' ? 'right' : 'left'),
          vertical: effectiveStyle.verticalAlign || 'middle',
          wrapText: effectiveStyle.wrapText ?? true,
          readingOrder: state.direction === 'rtl' ? 'rtl' : 'ltr',
        };

        if (effectiveStyle.numFmt) {
          excelCell.numFmt = effectiveStyle.numFmt;
        }
      } else {
        excelCell.alignment = {
          horizontal: state.direction === 'rtl' ? 'right' : 'left',
          vertical: 'middle',
          wrapText: true,
          readingOrder: state.direction === 'rtl' ? 'rtl' : 'ltr',
        };
      }
    }
  }

  // Apply merged ranges safely (skip out-of-bounds or overlapping)
  const appliedMerges: ExcelMergeRange[] = [];
  for (const m of state.merges) {
    if (m.r1 < 0 || m.c1 < 0 || m.r2 >= state.rowCount || m.c2 >= state.colCount) continue;
    if (m.r1 === m.r2 && m.c1 === m.c2) continue;
    if (appliedMerges.some((am) => rangesOverlap(am, m))) continue;
    ws.mergeCells(m.r1 + 1, m.c1 + 1, m.r2 + 1, m.c2 + 1);
    appliedMerges.push(m);
  }
}

export async function exportWorkbookToXlsx(sheets: ExcelTableState[]): Promise<Uint8Array> {
  const safeSheets = sheets.length > 0 ? sheets : [createBlankExcelSheetState('ar', 1)];
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Excel Solutions Studio';
  workbook.created = new Date();

  const usedNames = new Set<string>();
  for (const sheet of safeSheets) {
    const uniqueName = sanitizeUniqueSheetName(sheet.title, usedNames);
    populateWorksheetFromState(workbook, sheet, uniqueName);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}

export async function exportExcelTableToXlsx(state: ExcelTableState): Promise<Uint8Array> {
  return exportWorkbookToXlsx([state]);
}

// ---------------------------------------------------------------------------
// Pro Excel Helpers: Number Formatting, Sorting, Auto-Number, Find & Replace
// ---------------------------------------------------------------------------

export const NUM_FMT_CURRENCY = '#,##0.00';
export const NUM_FMT_COMMA = '#,##0';
export const NUM_FMT_PERCENT = '0.0%';

export function parseDecimalPlaces(numFmt?: string): number {
  if (!numFmt) return 0;
  const dotMatch = numFmt.match(/\.(0+)/);
  return dotMatch ? dotMatch[1].length : 0;
}

export function buildNumFmtWithDecimals(
  baseFmt: string | undefined,
  decimals: number
): string {
  const safeDec = clamp(decimals, 0, 6);
  const decPart = safeDec > 0 ? `.${'0'.repeat(safeDec)}` : '';
  const fmt = baseFmt || '';
  if (fmt.includes('%')) {
    return fmt.includes(',') ? `#,##0${decPart}%` : `0${decPart}%`;
  }
  const currencyPrefixMatch = fmt.match(/^([$€£]|"[^"]*"\s*)/);
  if (currencyPrefixMatch) {
    return `${currencyPrefixMatch[1]}#,##0${decPart}`;
  }
  if (fmt.includes(',')) {
    return `#,##0${decPart}`;
  }
  return `0${decPart}`;
}

export function adjustNumFmtDecimals(
  currentFmt: string | undefined,
  sampleValue: string | undefined,
  delta: 1 | -1
): string {
  let currentDecimals: number;
  if (currentFmt && (currentFmt.includes('.') || currentFmt.includes('0'))) {
    currentDecimals = parseDecimalPlaces(currentFmt);
  } else {
    const cleaned = (sampleValue ?? '').replace(/,/g, '').trim();
    const match = cleaned.match(/^-?\d+\.(\d+)$/);
    currentDecimals = match ? Math.min(6, match[1].length) : 0;
  }
  return buildNumFmtWithDecimals(currentFmt, currentDecimals + delta);
}

export function formatValueWithNumFmt(rawDisplay: string, numFmt?: string): string {
  if (!numFmt || !rawDisplay) return rawDisplay;
  const fmt = numFmt.trim();
  if (!fmt || fmt.toLowerCase() === 'general' || fmt === '@') return rawDisplay;

  const trimmed = rawDisplay.trim();
  if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('=')) return rawDisplay;
  // Preserve phone/ID values with leading zeros (e.g. 0501234567)
  if (/^0\d+$/.test(trimmed)) return rawDisplay;

  const numericStr = trimmed.replace(/,/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(numericStr)) return rawDisplay;
  const num = Number(numericStr);
  if (!Number.isFinite(num)) return rawDisplay;

  const decimals = parseDecimalPlaces(fmt);
  if (fmt.includes('%')) {
    const pct = num * 100;
    const useGrouping = fmt.includes(',');
    return `${pct.toLocaleString('en-US', {
      useGrouping,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })}%`;
  }

  const useGrouping = fmt.includes(',');
  const formatted = num.toLocaleString('en-US', {
    useGrouping,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  const prefixMatch = fmt.match(/^([$€£])\s*/);
  if (prefixMatch) return `${prefixMatch[1]}${formatted}`;
  const quotedPrefixMatch = fmt.match(/^"([^"]+)"\s*/);
  if (quotedPrefixMatch) return `${quotedPrefixMatch[1]} ${formatted}`;

  return formatted;
}

export function applyNumberFormatToRange(
  state: ExcelTableState,
  rawRange: ExcelMergeRange,
  numFmt: string | undefined
): ExcelTableState {
  const range = normalizeRange(rawRange.r1, rawRange.c1, rawRange.r2, rawRange.c2);
  const nextCells: Record<string, ExcelCellData> = { ...state.cells };

  for (let r = range.r1; r <= range.r2; r++) {
    for (let c = range.c1; c <= range.c2; c++) {
      const k = cellKey(r, c);
      const existing = nextCells[k];
      const nextStyle: ExcelCellStyle = { ...(existing?.style ?? {}) };
      if (numFmt) {
        nextStyle.numFmt = numFmt;
      } else {
        delete nextStyle.numFmt;
      }
      nextCells[k] = {
        value: existing?.value ?? '',
        style: nextStyle,
      };
    }
  }

  return { ...state, cells: nextCells };
}

export function adjustDecimalsInRange(
  state: ExcelTableState,
  rawRange: ExcelMergeRange,
  delta: 1 | -1,
  evaluatedDisplayMap?: Record<string, string>
): ExcelTableState {
  const range = normalizeRange(rawRange.r1, rawRange.c1, rawRange.r2, rawRange.c2);
  const nextCells: Record<string, ExcelCellData> = { ...state.cells };

  for (let r = range.r1; r <= range.r2; r++) {
    for (let c = range.c1; c <= range.c2; c++) {
      const k = cellKey(r, c);
      const existing = nextCells[k];
      const sample = evaluatedDisplayMap?.[k] ?? existing?.value ?? '';
      const nextFmt = adjustNumFmtDecimals(existing?.style?.numFmt, sample, delta);
      nextCells[k] = {
        value: existing?.value ?? '',
        style: { ...(existing?.style ?? {}), numFmt: nextFmt },
      };
    }
  }

  return { ...state, cells: nextCells };
}

/**
 * Determines the data body row bounds by skipping leading full-width merged
 * title banners, the column header row, and trailing summary/total rows.
 */
export function detectDataRowBounds(state: ExcelTableState): { startRow: number; endRow: number } {
  let startRow = 0;
  // Skip top full-width merged title banner rows
  while (startRow < state.rowCount - 1) {
    const isBanner = state.merges.some(
      (m) => m.r1 <= startRow && m.r2 >= startRow && m.c1 === 0 && m.c2 >= state.colCount - 1
    );
    if (isBanner) {
      startRow++;
    } else {
      break;
    }
  }
  // Skip the column header row itself if there are data rows below it
  if (startRow < state.rowCount - 1) {
    startRow++;
  }

  let endRow = state.rowCount - 1;
  // Skip trailing rows that contain a horizontal merge (e.g. "Total" footer row)
  while (endRow > startRow) {
    const hasHorizontalMerge = state.merges.some(
      (m) => m.r1 <= endRow && m.r2 >= endRow && m.c2 > m.c1
    );
    if (hasHorizontalMerge) {
      endRow--;
    } else {
      break;
    }
  }

  return { startRow, endRow };
}

export interface SortRowsResult {
  state: ExcelTableState;
  sortedCount: number;
  skippedReason?: 'merged' | 'too-few-rows';
}

export function sortRowsByColumn(
  state: ExcelTableState,
  colIndex: number,
  order: 'asc' | 'desc',
  options?: {
    startRow?: number;
    endRow?: number;
    evaluatedDisplayMap?: Record<string, string>;
  }
): SortRowsResult {
  const safeCol = clamp(colIndex, 0, Math.max(0, state.colCount - 1));
  const detected = detectDataRowBounds(state);
  const startRow = clamp(options?.startRow ?? detected.startRow, 0, Math.max(0, state.rowCount - 1));
  const endRow = clamp(options?.endRow ?? detected.endRow, startRow, Math.max(0, state.rowCount - 1));

  if (endRow - startRow < 1) {
    return { state, sortedCount: 0, skippedReason: 'too-few-rows' };
  }

  const hasOverlappingMerge = state.merges.some(
    (m) => m.r2 >= startRow && m.r1 <= endRow
  );
  if (hasOverlappingMerge) {
    return { state, sortedCount: 0, skippedReason: 'merged' };
  }

  const indices: number[] = [];
  for (let r = startRow; r <= endRow; r++) {
    indices.push(r);
  }

  const getSortKey = (r: number): string => {
    const k = cellKey(r, safeCol);
    const raw = options?.evaluatedDisplayMap?.[k] ?? state.cells[k]?.value ?? '';
    return raw.trim();
  };

  const toSortableNumber = (val: string): number | null => {
    const cleaned = val.replace(/[,\s%]/g, '');
    if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  };

  const dir = order === 'asc' ? 1 : -1;
  indices.sort((ra, rb) => {
    const va = getSortKey(ra);
    const vb = getSortKey(rb);
    // Keep empty rows at the bottom regardless of sort order
    if (!va && !vb) return ra - rb;
    if (!va) return 1;
    if (!vb) return -1;

    const na = toSortableNumber(va);
    const nb = toSortableNumber(vb);
    if (na !== null && nb !== null) {
      if (na !== nb) return (na - nb) * dir;
      return ra - rb;
    }

    const cmp = va.localeCompare(vb, ['ar', 'en'], { numeric: true, sensitivity: 'base' });
    return cmp !== 0 ? cmp * dir : ra - rb;
  });

  // Remap cells & rowHeights cleanly
  const nextCells: Record<string, ExcelCellData> = {};
  for (const [k, data] of Object.entries(state.cells)) {
    const { r } = parseCellKey(k);
    if (r < startRow || r > endRow) {
      nextCells[k] = data;
    }
  }
  const nextHeights = [...state.rowHeights];
  for (let i = 0; i < indices.length; i++) {
    const targetRow = startRow + i;
    const srcRow = indices[i];
    nextHeights[targetRow] = state.rowHeights[srcRow] ?? DEFAULT_ROW_HEIGHT;
    for (let c = 0; c < state.colCount; c++) {
      const srcData = state.cells[cellKey(srcRow, c)];
      if (srcData) {
        nextCells[cellKey(targetRow, c)] = srcData;
      }
    }
  }

  return {
    state: {
      ...state,
      cells: nextCells,
      rowHeights: nextHeights,
    },
    sortedCount: indices.length,
  };
}

export function autoNumberColumn(
  state: ExcelTableState,
  colIndex: number,
  options?: { startRow?: number; endRow?: number; startNumber?: number }
): { state: ExcelTableState; filledCount: number } {
  const safeCol = clamp(colIndex, 0, Math.max(0, state.colCount - 1));
  const detected = detectDataRowBounds(state);
  const startRow = clamp(options?.startRow ?? detected.startRow, 0, Math.max(0, state.rowCount - 1));
  const endRow = clamp(options?.endRow ?? detected.endRow, startRow, Math.max(0, state.rowCount - 1));
  const startNum = options?.startNumber ?? 1;

  const nextCells: Record<string, ExcelCellData> = { ...state.cells };
  let num = startNum;
  let filledCount = 0;

  for (let r = startRow; r <= endRow; r++) {
    const merge = findMergeForCell(state.merges, r, safeCol);
    if (merge && !isMergeOrigin(merge, r, safeCol)) continue;
    const k = cellKey(r, safeCol);
    const existing = nextCells[k];
    nextCells[k] = {
      value: String(num),
      style: existing?.style,
    };
    num++;
    filledCount++;
  }

  return {
    state: { ...state, cells: nextCells },
    filledCount,
  };
}

export interface FindMatch {
  r: number;
  c: number;
}

export interface FindReplaceOptions {
  matchCase?: boolean;
  wholeCell?: boolean;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function findMatchesInTable(
  state: ExcelTableState,
  query: string,
  options?: FindReplaceOptions
): FindMatch[] {
  if (!query) return [];
  const matchCase = Boolean(options?.matchCase);
  const wholeCell = Boolean(options?.wholeCell);
  const needle = matchCase ? query : query.toLowerCase();
  const matches: FindMatch[] = [];

  for (let r = 0; r < state.rowCount; r++) {
    for (let c = 0; c < state.colCount; c++) {
      const merge = findMergeForCell(state.merges, r, c);
      if (merge && !isMergeOrigin(merge, r, c)) continue;
      const val = state.cells[cellKey(r, c)]?.value ?? '';
      if (!val) continue;
      const hay = matchCase ? val : val.toLowerCase();
      const matched = wholeCell ? hay === needle : hay.includes(needle);
      if (matched) matches.push({ r, c });
    }
  }

  return matches;
}

export function replaceInTable(
  state: ExcelTableState,
  query: string,
  replacement: string,
  options?: FindReplaceOptions & { targetCell?: FindMatch }
): { state: ExcelTableState; replacedCount: number } {
  if (!query) return { state, replacedCount: 0 };
  const matchCase = Boolean(options?.matchCase);
  const wholeCell = Boolean(options?.wholeCell);
  const needle = matchCase ? query : query.toLowerCase();
  const regex = new RegExp(escapeRegExp(query), matchCase ? 'g' : 'gi');
  const nextCells: Record<string, ExcelCellData> = { ...state.cells };
  let replacedCount = 0;

  const processCell = (r: number, c: number) => {
    const merge = findMergeForCell(state.merges, r, c);
    if (merge && !isMergeOrigin(merge, r, c)) return;
    const k = cellKey(r, c);
    const existing = nextCells[k];
    const val = existing?.value ?? '';
    if (!val) return;
    const hay = matchCase ? val : val.toLowerCase();
    if (wholeCell) {
      if (hay === needle) {
        nextCells[k] = { ...existing, value: replacement };
        replacedCount++;
      }
    } else if (hay.includes(needle)) {
      const nextVal = val.replace(regex, () => replacement);
      if (nextVal !== val) {
        nextCells[k] = { ...existing, value: nextVal };
        replacedCount++;
      }
    }
  };

  if (options?.targetCell) {
    processCell(options.targetCell.r, options.targetCell.c);
  } else {
    for (let r = 0; r < state.rowCount; r++) {
      for (let c = 0; c < state.colCount; c++) {
        processCell(r, c);
      }
    }
  }

  return {
    state: replacedCount > 0 ? { ...state, cells: nextCells } : state,
    replacedCount,
  };
}

