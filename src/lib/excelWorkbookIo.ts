import ExcelJS from 'exceljs';
import {
  DEFAULT_COL_WIDTH,
  DEFAULT_ROW_HEIGHT,
  MAX_COLS,
  MAX_COL_WIDTH,
  MAX_ROWS,
  MAX_ROW_HEIGHT,
  MIN_COL_WIDTH,
  MIN_ROW_HEIGHT,
  cellKey,
  clamp,
  rangesOverlap,
  sanitizeSheetName,
  type CellAlign,
  type CellBorderLineStyle,
  type CellBorderSides,
  type CellBorderStyle,
  type CellVerticalAlign,
  type ExcelCellData,
  type ExcelCellStyle,
  type ExcelMergeRange,
  type ExcelTableState,
  type TableDirection,
} from './excelTableStudioEngine.ts';
import { parseCellRef } from './excelFormulaEngine.ts';

export interface ImportedWorkbookResult {
  sheets: ExcelTableState[];
  truncated: boolean;
  sourceKind: 'xlsx' | 'csv';
}

const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

function detectDirectionFromText(samples: string[], fallback: TableDirection): TableDirection {
  let arabicCount = 0;
  let latinCount = 0;
  for (const s of samples) {
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ARABIC_RE.test(ch)) arabicCount++;
      else if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z')) latinCount++;
    }
  }
  if (arabicCount > 0 && arabicCount >= latinCount * 0.4) return 'rtl';
  if (latinCount > 0) return 'ltr';
  return fallback;
}

function argbToHex(argb: string | undefined): string | undefined {
  if (!argb) return undefined;
  const clean = argb.replace(/^#/, '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toUpperCase()}`;
  if (/^[0-9a-fA-F]{8}$/.test(clean)) {
    // Strip alpha channel (ExcelJS uses AARRGGBB)
    const alpha = clean.slice(0, 2).toUpperCase();
    if (alpha === '00') return undefined;
    return `#${clean.slice(2).toUpperCase()}`;
  }
  return undefined;
}

function normalizeBorderLineStyle(raw: string | undefined): CellBorderLineStyle | undefined {
  if (raw === 'thin' || raw === 'medium' || raw === 'thick' || raw === 'dashed' || raw === 'double') {
    return raw;
  }
  if (raw === 'hair' || raw === 'dotted' || raw === 'dashDot') return 'dashed';
  return undefined;
}

function extractBorderDetails(
  border: Partial<ExcelJS.Borders> | undefined
): Pick<ExcelCellStyle, 'border' | 'borderColor' | 'borderLineStyle' | 'borderSides'> | undefined {
  if (!border) return undefined;
  const hasTop = Boolean(border.top?.style);
  const hasBottom = Boolean(border.bottom?.style);
  const hasLeft = Boolean(border.left?.style);
  const hasRight = Boolean(border.right?.style);
  if (!hasTop && !hasBottom && !hasLeft && !hasRight) return { border: 'none' };

  const sampleEdge = border.top?.style
    ? border.top
    : border.bottom?.style
    ? border.bottom
    : border.left?.style
    ? border.left
    : border.right;

  const borderLineStyle = normalizeBorderLineStyle(sampleEdge?.style);
  const borderColor = argbToHex(sampleEdge?.color?.argb);
  const sides: CellBorderSides = {
    top: hasTop,
    bottom: hasBottom,
    left: hasLeft,
    right: hasRight,
  };

  let mode: CellBorderStyle;
  if (hasTop && hasBottom && hasLeft && hasRight) {
    mode = 'all';
  } else if (hasBottom && !hasTop && !hasLeft && !hasRight) {
    mode = 'bottom';
  } else if (hasTop && !hasBottom && !hasLeft && !hasRight) {
    mode = 'top';
  } else {
    mode = borderLineStyle === 'thick' ? 'outer-thick' : 'outer';
  }

  return {
    border: mode,
    borderColor,
    borderLineStyle,
    borderSides: mode === 'all' ? undefined : sides,
  };
}

function extractCellAlign(horizontal: string | undefined): CellAlign | undefined {
  if (horizontal === 'left' || horizontal === 'center' || horizontal === 'right') {
    return horizontal;
  }
  return undefined;
}

function extractVerticalAlign(vertical: string | undefined): CellVerticalAlign | undefined {
  if (vertical === 'top' || vertical === 'middle' || vertical === 'bottom') {
    return vertical;
  }
  return undefined;
}

function formatExcelCellValue(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof val === 'object') {
    // Formula object: preserve original Excel formula string so live evaluator & re-export keep it intact
    if ('formula' in val && typeof val.formula === 'string' && val.formula.trim()) {
      const f = val.formula.trim();
      return f.startsWith('=') ? f : `=${f}`;
    }
    if ('sharedFormula' in val && 'result' in val && val.result !== undefined && val.result !== null) {
      return formatExcelCellValue(val.result as ExcelJS.CellValue);
    }
    // RichText runs
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((part) => part?.text ?? '').join('');
    }
    // Hyperlink object
    if ('text' in val && typeof val.text === 'string') {
      return val.text;
    }
    if ('error' in val && typeof val.error === 'string') {
      return val.error;
    }
    if ('result' in val && val.result !== undefined && val.result !== null) {
      return formatExcelCellValue(val.result as ExcelJS.CellValue);
    }
  }
  return String(val);
}

function parseMergeString(rangeStr: string): ExcelMergeRange | null {
  const parts = rangeStr.split(':');
  if (parts.length !== 2) return null;
  const start = parseCellRef(parts[0]);
  const end = parseCellRef(parts[1]);
  if (!start || !end) return null;
  return {
    r1: Math.min(start.r, end.r),
    c1: Math.min(start.c, end.c),
    r2: Math.max(start.r, end.r),
    c2: Math.max(start.c, end.c),
  };
}

function detectCsvDelimiter(sampleText: string): string {
  const firstLines = sampleText.split(/\r?\n/).slice(0, 5).filter((l) => l.trim().length > 0);
  const candidates = [',', ';', '\t'];
  let bestDelim = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    let total = 0;
    let inQuotes = false;
    for (const line of firstLines) {
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') i++;
          else inQuotes = !inQuotes;
        } else if (!inQuotes && ch === delim) {
          total++;
        }
      }
      inQuotes = false;
    }
    if (total > bestScore) {
      bestScore = total;
      bestDelim = delim;
    }
  }
  return bestScore > 0 ? bestDelim : ',';
}

export function parseCsvToRows(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  if (!text.trim()) return [];
  const delim = detectCsvDelimiter(text);

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;

  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
        } else {
          inQuotes = false;
          i++;
        }
      } else {
        field += ch;
        i++;
      }
    } else {
      if (ch === '"' && field.length === 0) {
        inQuotes = true;
        i++;
      } else if (ch === delim) {
        row.push(field);
        field = '';
        i++;
      } else if (ch === '\r' || ch === '\n') {
        row.push(field);
        field = '';
        if (row.some((cell) => cell !== '')) {
          rows.push(row);
        }
        row = [];
        if (ch === '\r' && text[i + 1] === '\n') i += 2;
        else i++;
      } else {
        field += ch;
        i++;
      }
    }
  }

  // Push final field/row
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell !== '')) {
      rows.push(row);
    }
  }

  return rows;
}

export function importCsvTextToWorkbook(
  rawText: string,
  fileName: string,
  fallbackDir: TableDirection = 'rtl'
): ImportedWorkbookResult {
  const allRows = parseCsvToRows(rawText);
  if (allRows.length === 0) {
    throw new Error(
      fallbackDir === 'rtl'
        ? 'ملف CSV فارغ أو لا يحتوي على بيانات قابلة للاستيراد.'
        : 'The CSV file is empty or contains no importable rows.'
    );
  }

  const rawMaxCols = Math.max(1, ...allRows.map((r) => r.length));
  const truncated = allRows.length > MAX_ROWS || rawMaxCols > MAX_COLS;
  const rowCount = clamp(allRows.length, 1, MAX_ROWS);
  const colCount = clamp(rawMaxCols, 1, MAX_COLS);

  const sampleStrings: string[] = [];
  for (let r = 0; r < Math.min(rowCount, 12); r++) {
    for (let c = 0; c < Math.min(colCount, 12); c++) {
      if (allRows[r]?.[c]) sampleStrings.push(allRows[r][c]);
    }
  }
  const direction = detectDirectionFromText(sampleStrings, fallbackDir);

  const colMaxChars = Array.from({ length: colCount }, () => 8);
  const cells: Record<string, ExcelCellData> = {};

  for (let r = 0; r < rowCount; r++) {
    const isHeader = r === 0;
    const isZebra = !isHeader && r % 2 === 0;
    for (let c = 0; c < colCount; c++) {
      const value = allRows[r]?.[c] ?? '';
      colMaxChars[c] = Math.max(colMaxChars[c], Math.min(48, value.length));
      cells[cellKey(r, c)] = {
        value,
        style: isHeader
          ? {
              bold: true,
              fontSize: 11,
              color: '#FFFFFF',
              bgColor: '#4F46E5',
              align: 'center',
              border: 'all',
            }
          : {
              fontSize: 11,
              color: '#111827',
              bgColor: isZebra ? '#F8FAFC' : '#FFFFFF',
              align: direction === 'rtl' ? 'right' : 'left',
              border: 'all',
            },
      };
    }
  }

  const colWidths = colMaxChars.map((chars) =>
    clamp(chars * 9 + 28, MIN_COL_WIDTH + 32, 320)
  );
  const rowHeights = Array.from({ length: rowCount }, (_, r) =>
    r === 0 ? 40 : DEFAULT_ROW_HEIGHT
  );

  const cleanTitle = sanitizeSheetName(fileName.replace(/\.csv$/i, '') || (direction === 'rtl' ? 'ملف CSV' : 'CSV Import'));

  return {
    sheets: [
      {
        title: cleanTitle,
        direction,
        headerText: cleanTitle,
        footerText:
          direction === 'rtl'
            ? 'تم استيراد البيانات من ملف CSV محلياً'
            : 'Imported locally from CSV file',
        showGridLines: true,
        defaultFontFamily: direction === 'rtl' ? 'IBM Plex Sans Arabic' : 'Calibri',
        rowCount,
        colCount,
        rowHeights,
        colWidths,
        cells,
        merges: [],
      },
    ],
    truncated,
    sourceKind: 'csv',
  };
}

export async function importXlsxBufferToWorkbook(
  buffer: ArrayBuffer | Uint8Array,
  fallbackDir: TableDirection = 'rtl'
): Promise<ImportedWorkbookResult> {
  const wb = new ExcelJS.Workbook();
  const loadTarget =
    buffer instanceof Uint8Array
      ? (buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer)
      : buffer;
  await wb.xlsx.load(loadTarget);

  if (wb.worksheets.length === 0) {
    throw new Error(
      fallbackDir === 'rtl'
        ? 'ملف Excel لا يحتوي على أي أوراق عمل.'
        : 'The Excel workbook contains no worksheets.'
    );
  }

  let anyTruncated = false;
  const sheets: ExcelTableState[] = [];

  for (const ws of wb.worksheets) {
    const rawRowCount = Math.max(ws.actualRowCount, ws.rowCount, 1);
    const rawColCount = Math.max(ws.actualColumnCount, ws.columnCount, 1);
    if (rawRowCount > MAX_ROWS || rawColCount > MAX_COLS) {
      anyTruncated = true;
    }
    const rowCount = clamp(rawRowCount, 1, MAX_ROWS);
    const colCount = clamp(rawColCount, 1, MAX_COLS);

    const cells: Record<string, ExcelCellData> = {};
    const sampleStrings: string[] = [];

    for (let r = 0; r < rowCount; r++) {
      const wsRow = ws.getRow(r + 1);
      for (let c = 0; c < colCount; c++) {
        const wsCell = wsRow.getCell(c + 1);
        const value = formatExcelCellValue(wsCell.value);
        if (sampleStrings.length < 40 && value && !value.startsWith('=')) {
          sampleStrings.push(value);
        }

        const style: ExcelCellStyle = {};
        if (wsCell.font) {
          if (wsCell.font.bold) style.bold = true;
          if (wsCell.font.italic) style.italic = true;
          if (wsCell.font.size) style.fontSize = clamp(wsCell.font.size, 8, 32);
          if (wsCell.font.name) style.fontFamily = wsCell.font.name;
          const fontHex = argbToHex(wsCell.font.color?.argb);
          if (fontHex) style.color = fontHex;
        }
        if (wsCell.fill && wsCell.fill.type === 'pattern' && wsCell.fill.pattern !== 'none') {
          const fillHex = argbToHex(wsCell.fill.fgColor?.argb);
          if (fillHex) style.bgColor = fillHex;
        }
        const align = extractCellAlign(wsCell.alignment?.horizontal);
        if (align) style.align = align;
        const vAlign = extractVerticalAlign(wsCell.alignment?.vertical);
        if (vAlign) style.verticalAlign = vAlign;
        if (wsCell.alignment) {
          style.wrapText = wsCell.alignment.wrapText === true;
        }
        const borderDetails = extractBorderDetails(wsCell.border);
        if (borderDetails) {
          style.border = borderDetails.border;
          if (borderDetails.borderColor) style.borderColor = borderDetails.borderColor;
          if (borderDetails.borderLineStyle) style.borderLineStyle = borderDetails.borderLineStyle;
          if (borderDetails.borderSides) style.borderSides = borderDetails.borderSides;
        }
        if (
          typeof wsCell.numFmt === 'string' &&
          wsCell.numFmt.trim() &&
          wsCell.numFmt.trim().toLowerCase() !== 'general'
        ) {
          style.numFmt = wsCell.numFmt.trim();
        }

        const hasStyle = Object.keys(style).length > 0;
        if (value !== '' || hasStyle) {
          cells[cellKey(r, c)] = {
            value,
            style: hasStyle ? style : undefined,
          };
        }
      }
    }

    const explicitRtl = ws.views?.[0]?.rightToLeft;
    const direction: TableDirection =
      typeof explicitRtl === 'boolean'
        ? explicitRtl
          ? 'rtl'
          : 'ltr'
        : detectDirectionFromText(sampleStrings, fallbackDir);

    const colWidths = Array.from({ length: colCount }, (_, c) => {
      const w = ws.getColumn(c + 1).width;
      if (typeof w === 'number' && Number.isFinite(w) && w > 0) {
        return clamp(w * 7, MIN_COL_WIDTH, MAX_COL_WIDTH);
      }
      return DEFAULT_COL_WIDTH;
    });

    const rowHeights = Array.from({ length: rowCount }, (_, r) => {
      const h = ws.getRow(r + 1).height;
      if (typeof h === 'number' && Number.isFinite(h) && h > 0) {
        return clamp(h / 0.75, MIN_ROW_HEIGHT, MAX_ROW_HEIGHT);
      }
      return DEFAULT_ROW_HEIGHT;
    });

    const merges: ExcelMergeRange[] = [];
    const rawMerges = Array.isArray(ws.model?.merges) ? ws.model.merges : [];
    for (const mStr of rawMerges) {
      if (typeof mStr !== 'string') continue;
      const parsed = parseMergeString(mStr);
      if (!parsed) continue;
      if (parsed.r1 >= rowCount || parsed.c1 >= colCount) continue;
      const clamped: ExcelMergeRange = {
        r1: parsed.r1,
        c1: parsed.c1,
        r2: Math.min(parsed.r2, rowCount - 1),
        c2: Math.min(parsed.c2, colCount - 1),
      };
      if (clamped.r1 === clamped.r2 && clamped.c1 === clamped.c2) continue;
      if (merges.some((existing) => rangesOverlap(existing, clamped))) continue;
      merges.push(clamped);
    }

    const view = ws.views?.[0];
    const isFrozenFirstRow =
      view?.state === 'frozen' && typeof view.ySplit === 'number' && view.ySplit >= 1;

    sheets.push({
      title: sanitizeSheetName(ws.name || (direction === 'rtl' ? 'ورقة 1' : 'Sheet 1')),
      direction,
      headerText: ws.headerFooter?.oddHeader ?? '',
      footerText: ws.headerFooter?.oddFooter ?? '',
      showGridLines: view?.showGridLines ?? true,
      freezeFirstRow: isFrozenFirstRow || undefined,
      defaultFontFamily: direction === 'rtl' ? 'IBM Plex Sans Arabic' : 'Calibri',
      rowCount,
      colCount,
      rowHeights,
      colWidths,
      cells,
      merges,
    });
  }

  return {
    sheets,
    truncated: anyTruncated,
    sourceKind: 'xlsx',
  };
}
