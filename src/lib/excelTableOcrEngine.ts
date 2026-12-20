import {
  DEFAULT_ROW_HEIGHT,
  MAX_COLS,
  MAX_COL_WIDTH,
  MAX_ROWS,
  MAX_ROW_HEIGHT,
  MIN_COL_WIDTH,
  MIN_ROW_HEIGHT,
  cellKey,
  clamp,
  hexToArgb,
  rangesOverlap,
  sanitizeSheetName,
  type CellAlign,
  type ExcelCellData,
  type ExcelCellStyle,
  type ExcelMergeRange,
  type ExcelTableState,
  type TableDirection,
} from './excelTableStudioEngine.ts';

export interface OcrExtractedCell {
  r: number;
  c: number;
  text: string;
  rowSpan?: number;
  colSpan?: number;
  bold?: boolean;
  align?: CellAlign;
  bgColor?: string;
  color?: string;
}

export interface OcrTablePayload {
  title?: string;
  direction?: TableDirection;
  headerText?: string;
  footerText?: string;
  rowCount?: number;
  colCount?: number;
  cells: OcrExtractedCell[];
}

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

function normalizeHexColor(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const argb = hexToArgb(trimmed);
    return argb ? `#${argb.slice(2)}` : undefined;
  }
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return `#${trimmed.toUpperCase()}`;
  }
  return undefined;
}

function normalizeAlign(raw: unknown): CellAlign | undefined {
  if (raw === 'left' || raw === 'center' || raw === 'right') return raw;
  return undefined;
}

/**
 * Computes contrast-safe foreground color if a background fill was detected without text color.
 */
function pickFallbackTextColor(bgHex: string | undefined): string {
  if (!bgHex) return '#111827';
  const clean = bgHex.replace('#', '');
  if (clean.length !== 6) return '#111827';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.48 ? '#FFFFFF' : '#111827';
}

export function stripMarkdownJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  return trimmed;
}

export function parseOcrTableJson(rawText: string): OcrTablePayload {
  const cleaned = stripMarkdownJsonFences(rawText);
  if (!cleaned) {
    throw new Error('Empty OCR response');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error('Invalid JSON structure returned by Table OCR');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Table OCR payload must be an object');
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.cells)) {
    throw new Error('Table OCR payload missing cells array');
  }

  const normalizedCells: OcrExtractedCell[] = [];
  for (const item of obj.cells) {
    if (!item || typeof item !== 'object') continue;
    const cObj = item as Record<string, unknown>;
    const r = Number(cObj.r);
    const c = Number(cObj.c);
    if (!Number.isFinite(r) || !Number.isFinite(c) || r < 0 || c < 0) continue;
    const rowSpan = Number.isFinite(Number(cObj.rowSpan)) ? Math.max(1, Math.floor(Number(cObj.rowSpan))) : 1;
    const colSpan = Number.isFinite(Number(cObj.colSpan)) ? Math.max(1, Math.floor(Number(cObj.colSpan))) : 1;
    normalizedCells.push({
      r: Math.floor(r),
      c: Math.floor(c),
      text: typeof cObj.text === 'string' ? cObj.text.trim() : cObj.text != null ? String(cObj.text).trim() : '',
      rowSpan: rowSpan > 1 ? rowSpan : undefined,
      colSpan: colSpan > 1 ? colSpan : undefined,
      bold: typeof cObj.bold === 'boolean' ? cObj.bold : undefined,
      align: normalizeAlign(cObj.align),
      bgColor: normalizeHexColor(cObj.bgColor),
      color: normalizeHexColor(cObj.color),
    });
  }

  const dir: TableDirection | undefined =
    obj.direction === 'rtl' || obj.direction === 'ltr' ? obj.direction : undefined;

  return {
    title: typeof obj.title === 'string' ? obj.title.trim() : undefined,
    direction: dir,
    headerText: typeof obj.headerText === 'string' ? obj.headerText.trim() : undefined,
    footerText: typeof obj.footerText === 'string' ? obj.footerText.trim() : undefined,
    rowCount: Number.isFinite(Number(obj.rowCount)) ? Math.floor(Number(obj.rowCount)) : undefined,
    colCount: Number.isFinite(Number(obj.colCount)) ? Math.floor(Number(obj.colCount)) : undefined,
    cells: normalizedCells,
  };
}

/**
 * Converts a validated OCR table payload into a ready-to-edit ExcelTableState
 * with safe merge deduplication, smart column widths, row heights, and RTL/LTR detection.
 */
export function buildExcelStateFromOcrPayload(
  payload: OcrTablePayload,
  fallbackLang: 'ar' | 'en',
  preferredDirection: 'auto' | TableDirection = 'auto'
): ExcelTableState {
  if (!Array.isArray(payload.cells) || payload.cells.length === 0) {
    throw new Error(
      fallbackLang === 'ar'
        ? 'لم يتم العثور على أي خلايا جدول واضحة في الصورة.'
        : 'No readable table cells were detected in the image.'
    );
  }

  // Determine bounds from cells + optional declared rowCount/colCount
  let maxR = Math.max(0, (payload.rowCount ?? 1) - 1);
  let maxC = Math.max(0, (payload.colCount ?? 1) - 1);

  for (const cell of payload.cells) {
    if (cell.r >= MAX_ROWS || cell.c >= MAX_COLS) continue;
    const spanR = clamp(cell.rowSpan ?? 1, 1, MAX_ROWS - cell.r);
    const spanC = clamp(cell.colSpan ?? 1, 1, MAX_COLS - cell.c);
    maxR = Math.max(maxR, cell.r + spanR - 1);
    maxC = Math.max(maxC, cell.c + spanC - 1);
  }

  const rowCount = clamp(maxR + 1, 1, MAX_ROWS);
  const colCount = clamp(maxC + 1, 1, MAX_COLS);

  // Detect RTL vs LTR from preferredDirection, declared direction, or Arabic content ratio
  let direction: TableDirection;
  if (preferredDirection === 'rtl' || preferredDirection === 'ltr') {
    direction = preferredDirection;
  } else if (payload.direction === 'rtl' || payload.direction === 'ltr') {
    direction = payload.direction;
  } else {
    const sampleText = [
      payload.title ?? '',
      payload.headerText ?? '',
      ...payload.cells.map((c) => c.text),
    ].join(' ');
    direction = ARABIC_CHAR_REGEX.test(sampleText) ? 'rtl' : fallbackLang === 'ar' ? 'rtl' : 'ltr';
  }

  const merges: ExcelMergeRange[] = [];
  const cells: Record<string, ExcelCellData> = {};
  const maxColChars = new Array<number>(colCount).fill(6);
  const maxRowLines = new Array<number>(rowCount).fill(1);

  // Sort cells top-left to bottom-right for deterministic merge resolution
  const sortedCells = [...payload.cells].sort((a, b) => a.r - b.r || a.c - b.c);

  for (const rawCell of sortedCells) {
    const r = Math.floor(rawCell.r);
    const c = Math.floor(rawCell.c);
    if (r < 0 || c < 0 || r >= rowCount || c >= colCount) continue;

    const rSpan = clamp(rawCell.rowSpan ?? 1, 1, rowCount - r);
    const cSpan = clamp(rawCell.colSpan ?? 1, 1, colCount - c);

    // Check if cell falls inside an already applied merge
    const cellPoint: ExcelMergeRange = { r1: r, c1: c, r2: r, c2: c };
    if (merges.some((m) => rangesOverlap(m, cellPoint))) {
      continue;
    }

    const bgColor = normalizeHexColor(rawCell.bgColor);
    const textColor = normalizeHexColor(rawCell.color) ?? (bgColor ? pickFallbackTextColor(bgColor) : '#111827');
    const isHeaderLike = r === 0 && (rawCell.bold || Boolean(bgColor));

    const style: ExcelCellStyle = {
      bold: rawCell.bold ?? isHeaderLike,
      fontSize: r === 0 && cSpan >= Math.max(2, colCount - 1) ? 13 : 11,
      fontFamily: direction === 'rtl' ? 'IBM Plex Sans Arabic' : 'Calibri',
      color: textColor,
      bgColor: bgColor ?? '#FFFFFF',
      align: normalizeAlign(rawCell.align) ?? (cSpan > 1 ? 'center' : direction === 'rtl' ? 'right' : 'left'),
      border: 'all',
    };

    const text = (rawCell.text ?? '').replace(/\r\n/g, '\n');
    cells[cellKey(r, c)] = { value: text, style };

    // Apply merge if multi-cell and non-overlapping
    if (rSpan > 1 || cSpan > 1) {
      const candidate: ExcelMergeRange = { r1: r, c1: c, r2: r + rSpan - 1, c2: c + cSpan - 1 };
      if (!merges.some((m) => rangesOverlap(m, candidate))) {
        merges.push(candidate);
      }
    }

    // Track column widths & row heights heuristically
    const lines = text.split('\n');
    maxRowLines[r] = Math.max(maxRowLines[r], Math.ceil(lines.length / rSpan));
    const longestLine = lines.reduce((acc, line) => Math.max(acc, line.length), 0);
    const perColChars = Math.ceil(longestLine / cSpan);
    for (let cc = c; cc < c + cSpan; cc++) {
      maxColChars[cc] = Math.max(maxColChars[cc], perColChars);
    }
  }

  // Ensure every cell in the grid has clean default borders & matching background
  for (let r = 0; r < rowCount; r++) {
    for (let c = 0; c < colCount; c++) {
      const key = cellKey(r, c);
      if (!cells[key]) {
        cells[key] = {
          value: '',
          style: {
            fontSize: 11,
            fontFamily: direction === 'rtl' ? 'IBM Plex Sans Arabic' : 'Calibri',
            color: '#111827',
            bgColor: '#FFFFFF',
            align: direction === 'rtl' ? 'right' : 'left',
            border: 'all',
          },
        };
      }
    }
  }

  const colWidths = maxColChars.map((chars) =>
    clamp(Math.round(chars * 9.5 + 34), Math.max(MIN_COL_WIDTH, 76), Math.min(MAX_COL_WIDTH, 320))
  );

  const rowHeights = maxRowLines.map((lines, r) => {
    const base = r === 0 ? Math.max(DEFAULT_ROW_HEIGHT, 42) : DEFAULT_ROW_HEIGHT;
    return clamp(Math.round(Math.max(base, lines * 22 + 16)), MIN_ROW_HEIGHT, MAX_ROW_HEIGHT);
  });

  const defaultTitle =
    direction === 'rtl' ? 'جدول مستورد من صورة' : 'Imported Image Table';

  return {
    title: sanitizeSheetName(payload.title || defaultTitle),
    direction,
    headerText: payload.headerText ?? '',
    footerText: payload.footerText ?? '',
    showGridLines: true,
    defaultFontFamily: direction === 'rtl' ? 'IBM Plex Sans Arabic' : 'Calibri',
    rowCount,
    colCount,
    rowHeights,
    colWidths,
    cells,
    merges,
  };
}

/* ---------- Local Browser OCR (Tesseract.js bbox -> Table Grid) ---------- */

export interface OcrBboxWord {
  text: string;
  confidence: number;
  bbox: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  };
  /** Set when split across an explicit vertical table border character (e.g. "95│90") */
  forceBreakBefore?: boolean;
}

export interface TesseractBlockLike {
  paragraphs?: Array<{
    lines?: Array<{
      text?: string;
      confidence?: number;
      bbox?: { x0: number; y0: number; x1: number; y1: number };
      words?: Array<{
        text?: string;
        confidence?: number;
        bbox?: { x0: number; y0: number; x1: number; y1: number };
      }>;
    }>;
  }>;
}

const DECORATIVE_BORDER_ONLY_RE = /^[\s|│┃┌┐└┘├┤┬┴┼═║╔╗╚╝╠╣╦╩╬─━■□▪▫_~=`^\\/*•·-]+$/;
const HAS_ALNUM_RE = /[\p{L}\p{N}]/u;

function computeMedian(values: number[]): number {
  if (values.length === 0) return 18;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Extracts word tokens with bounding boxes from Tesseract.js v7 blocks output.
 */
export function extractWordsFromTesseractBlocks(
  blocks?: TesseractBlockLike[] | null
): OcrBboxWord[] {
  const words: OcrBboxWord[] = [];
  if (!Array.isArray(blocks)) return words;

  for (const block of blocks) {
    const paragraphs = block.paragraphs ?? [];
    for (const para of paragraphs) {
      const lines = para.lines ?? [];
      for (const line of lines) {
        const rawWords = line.words ?? [];
        for (const w of rawWords) {
          const text = (w.text ?? '').trim();
          const b = w.bbox;
          if (!text || !b) continue;
          const x0 = Number(b.x0);
          const y0 = Number(b.y0);
          const x1 = Number(b.x1);
          const y1 = Number(b.y1);
          if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(x1) || !Number.isFinite(y1)) {
            continue;
          }
          if (x1 <= x0 || y1 <= y0) continue;
          if (DECORATIVE_BORDER_ONLY_RE.test(text)) continue;

          const confidence = Number.isFinite(Number(w.confidence)) ? Number(w.confidence) : 70;
          if (confidence < 25 && (!HAS_ALNUM_RE.test(text) || text.length <= 1)) continue;

          // Split tokens that contain internal vertical table border separators (e.g. "95│90")
          // proportionally across the word's bounding box so adjacent columns never fuse.
          const rawSegments = text.split(/([|│┃║]+)/);
          if (rawSegments.length > 1) {
            const totalChars = Math.max(1, [...text].length);
            const totalW = x1 - x0;
            let charOffset = 0;
            let emittedAny = false;
            for (const seg of rawSegments) {
              const segLen = [...seg].length;
              const segCleaned = seg.replace(/[|│┃║┌┐└┘├┤┬┴┼═╔╗╚╝╠╣╦╩╬]+/g, '').trim();
              if (segCleaned && !DECORATIVE_BORDER_ONLY_RE.test(segCleaned)) {
                const segX0 = x0 + (charOffset / totalChars) * totalW;
                const segX1 = x0 + ((charOffset + segLen) / totalChars) * totalW;
                if (segX1 > segX0) {
                  words.push({
                    text: segCleaned,
                    confidence,
                    bbox: { x0: segX0, y0, x1: segX1, y1 },
                    forceBreakBefore: emittedAny,
                  });
                  emittedAny = true;
                }
              }
              charOffset += segLen;
            }
            continue;
          }

          const cleaned = text.replace(/[|│┃║┌┐└┘├┤┬┴┼═╔╗╚╝╠╣╦╩╬]+/g, '').trim();
          if (!cleaned || DECORATIVE_BORDER_ONLY_RE.test(cleaned)) continue;

          words.push({
            text: cleaned,
            confidence,
            bbox: { x0, y0, x1, y1 },
          });
        }
      }
    }
  }

  return words;
}

/**
 * Estimates average character width from OCR word bounding boxes while filtering outliers.
 */
export function estimateAverageCharWidth(
  words: OcrBboxWord[],
  medianH: number
): number {
  const maxReasonable = Math.max(6, medianH * 1.4);
  const samples: number[] = [];

  for (const w of words) {
    if (!HAS_ALNUM_RE.test(w.text)) continue;
    const charCount = [...w.text.trim()].length;
    const width = w.bbox.x1 - w.bbox.x0;
    if (charCount <= 0 || width <= 0) continue;
    const charW = width / charCount;
    if (charW >= 2 && charW <= maxReasonable) {
      samples.push(charW);
    }
  }

  if (samples.length === 0) {
    return Math.max(4, medianH * 0.52);
  }

  samples.sort((a, b) => a - b);
  if (samples.length >= 6) {
    const trim = Math.floor(samples.length * 0.1);
    const trimmed = samples.slice(trim, samples.length - trim);
    if (trimmed.length > 0) {
      return trimmed.reduce((sum, v) => sum + v, 0) / trimmed.length;
    }
  }

  return samples.reduce((sum, v) => sum + v, 0) / samples.length;
}

interface PhraseCluster {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  rowIdx: number;
  words: OcrBboxWord[];
  text: string;
}

interface ColBand {
  x0: number;
  x1: number;
  xc: number;
  rowIds: Set<number>;
}

function horizontalOverlap(a0: number, a1: number, b0: number, b1: number): number {
  return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
}

function joinPhraseWords(words: OcrBboxWord[], dir: TableDirection): string {
  // Sort left-to-right physically; for RTL lines, Tesseract coordinates still place the first spoken Arabic word on the right
  const sorted = [...words].sort((a, b) =>
    dir === 'rtl' ? b.bbox.x0 - a.bbox.x0 : a.bbox.x0 - b.bbox.x0
  );
  const raw = sorted.map((w) => w.text).join(' ').replace(/\s{2,}/g, ' ').trim();
  // Repair split Arabic definite article "ال "
  return raw.replace(/(^|\s)ال\s+([\u0621-\u064A]{2,})/g, '$1ال$2').trim();
}

/**
 * Clusters OCR words with bounding boxes into structured rows and columns locally
 * using vertical center proximity for rows and horizontal gap clustering (> 1.5x avg char width) for columns.
 */
export function buildTablePayloadFromBboxWords(
  words: OcrBboxWord[],
  options: {
    fallbackLang: 'ar' | 'en';
    preferredDirection?: 'auto' | TableDirection;
    fallbackRawText?: string;
    title?: string;
  }
): OcrTablePayload {
  const { fallbackLang, preferredDirection = 'auto', fallbackRawText = '', title } = options;

  // Fallback: if no word bboxes exist, split raw text lines by tabs or 2+ spaces
  if (!Array.isArray(words) || words.length === 0) {
    const rawLines = fallbackRawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !DECORATIVE_BORDER_ONLY_RE.test(l));

    if (rawLines.length === 0) {
      throw new Error(
        fallbackLang === 'ar'
          ? 'لم يتم العثور على أي نصوص واضحة داخل الصورة. جرّب صورة أعلى دقة أو أوضح تبايناً.'
          : 'No readable text was found in the image. Try a sharper, higher-contrast image.'
      );
    }

    const dir: TableDirection =
      preferredDirection === 'rtl' || preferredDirection === 'ltr'
        ? preferredDirection
        : ARABIC_CHAR_REGEX.test(fallbackRawText)
        ? 'rtl'
        : fallbackLang === 'ar'
        ? 'rtl'
        : 'ltr';

    const splitRows = rawLines.map((line) =>
      line
        .split(/\t+|\s{2,}|\s*\|\s*/)
        .map((s) => s.trim())
        .filter(Boolean)
    );
    const colCount = Math.max(1, ...splitRows.map((r) => r.length));
    const cells: OcrExtractedCell[] = [];
    splitRows.forEach((rowVals, r) => {
      rowVals.forEach((txt, c) => {
        cells.push({
          r,
          c,
          text: txt,
          bold: r === 0,
          bgColor: r === 0 ? '#4F46E5' : undefined,
          color: r === 0 ? '#FFFFFF' : undefined,
          align: r === 0 ? 'center' : dir === 'rtl' ? 'right' : 'left',
        });
      });
    });

    return {
      title,
      direction: dir,
      rowCount: splitRows.length,
      colCount,
      cells,
    };
  }

  // 1. Detect direction from actual OCR text unless overridden
  const allText = words.map((w) => w.text).join(' ');
  const direction: TableDirection =
    preferredDirection === 'rtl' || preferredDirection === 'ltr'
      ? preferredDirection
      : ARABIC_CHAR_REGEX.test(allText)
      ? 'rtl'
      : fallbackLang === 'ar' && !/[A-Za-z]/.test(allText)
      ? 'rtl'
      : 'ltr';

  // 2. Reference metrics (line height + average character width for column gap splitting)
  const heights = words.map((w) => Math.max(4, w.bbox.y1 - w.bbox.y0));
  const medianH = computeMedian(heights);
  const avgCharWidth = estimateAverageCharWidth(words, medianH);
  const minX = Math.min(...words.map((w) => w.bbox.x0));
  const maxX = Math.max(...words.map((w) => w.bbox.x1));
  const totalWidth = Math.max(1, maxX - minX);

  // 3. Cluster words into visual Rows by vertical center proximity
  const sortedByY = [...words].sort(
    (a, b) => (a.bbox.y0 + a.bbox.y1) / 2 - (b.bbox.y0 + b.bbox.y1) / 2
  );
  const rowTolerance = Math.max(medianH * 0.62, 10);

  const rowGroups: Array<{ meanYc: number; words: OcrBboxWord[] }> = [];
  for (const w of sortedByY) {
    const yc = (w.bbox.y0 + w.bbox.y1) / 2;
    let bestRow: { meanYc: number; words: OcrBboxWord[] } | null = null;
    let bestDist = Infinity;

    for (const grp of rowGroups) {
      const dist = Math.abs(yc - grp.meanYc);
      if (dist <= rowTolerance && dist < bestDist) {
        bestDist = dist;
        bestRow = grp;
      }
    }

    if (bestRow) {
      const n = bestRow.words.length;
      bestRow.words.push(w);
      bestRow.meanYc = (bestRow.meanYc * n + yc) / (n + 1);
    } else {
      rowGroups.push({ meanYc: yc, words: [w] });
    }
  }

  rowGroups.sort((a, b) => a.meanYc - b.meanYc);

  // 4. Within each row, split tokens into separate cell phrases whenever horizontal gap > 1.5x avgCharWidth
  const gapThreshold = Math.max(avgCharWidth * 1.5, 4);
  const rowPhrases: PhraseCluster[][] = rowGroups
    .map((grp, rawRowIdx) => {
      const lineWords = [...grp.words].sort((a, b) => a.bbox.x0 - b.bbox.x0);
      const phrases: PhraseCluster[] = [];

      for (const w of lineWords) {
        const prev = phrases[phrases.length - 1];
        const gap = prev ? w.bbox.x0 - prev.x1 : Infinity;
        if (prev && !w.forceBreakBefore && gap <= gapThreshold) {
          prev.words.push(w);
          prev.x1 = Math.max(prev.x1, w.bbox.x1);
          prev.y0 = Math.min(prev.y0, w.bbox.y0);
          prev.y1 = Math.max(prev.y1, w.bbox.y1);
        } else {
          phrases.push({
            x0: w.bbox.x0,
            x1: w.bbox.x1,
            y0: w.bbox.y0,
            y1: w.bbox.y1,
            rowIdx: rawRowIdx,
            words: [w],
            text: '',
          });
        }
      }

      for (const p of phrases) {
        p.text = joinPhraseWords(p.words, direction);
      }
      return phrases.filter((p) => p.text.length > 0);
    })
    .filter((rp) => rp.length > 0);

  // Re-index rowIdx sequentially after removing empty rows
  rowPhrases.forEach((rp, r) => {
    for (const p of rp) p.rowIdx = r;
  });

  // 5. Infer span-aware global Column Bands (never fuse two separated phrases from the same row)
  const allPhrases = rowPhrases.flat();
  const multiColRows = rowPhrases.filter((rp) => rp.length >= 2);
  const candidatePhrases =
    multiColRows.length >= 1
      ? allPhrases.filter((p) => {
          const widthRatio = (p.x1 - p.x0) / totalWidth;
          // Exclude single-phrase full-width title banners
          const isLikelyBanner =
            widthRatio > 0.62 &&
            rowPhrases[p.rowIdx].length === 1 &&
            multiColRows.length > 0;
          if (isLikelyBanner) return false;

          // Exclude spanning headers whose X-interval covers 2+ distinct phrases on any other row
          const spansMultipleOnAnotherRow = rowPhrases.some((otherRow, otherR) => {
            if (otherR === p.rowIdx || otherRow.length < 2) return false;
            let overlapCount = 0;
            for (const other of otherRow) {
              if (horizontalOverlap(p.x0, p.x1, other.x0, other.x1) > 0) {
                overlapCount++;
                if (overlapCount >= 2) return true;
              }
            }
            return false;
          });
          return !spansMultipleOnAnotherRow;
        })
      : allPhrases;

  const bandSource = candidatePhrases.length > 0 ? candidatePhrases : allPhrases;
  // Tight tolerance (< 1/3 of gapThreshold) so adjacent columns never chain-merge across gaps
  const colMergeTol = Math.max(2, avgCharWidth * 0.45);
  const intervals = [...bandSource].sort((a, b) => a.x0 - b.x0);

  const bands: ColBand[] = [];
  for (const iv of intervals) {
    const prev = bands[bands.length - 1];
    // Never fuse two phrases belonging to the same row that were already separated by > 1.5x avgCharWidth
    if (prev && iv.x0 <= prev.x1 + colMergeTol && !prev.rowIds.has(iv.rowIdx)) {
      prev.x1 = Math.max(prev.x1, iv.x1);
      prev.xc = (prev.x0 + prev.x1) / 2;
      prev.rowIds.add(iv.rowIdx);
    } else {
      bands.push({
        x0: iv.x0,
        x1: iv.x1,
        xc: (iv.x0 + iv.x1) / 2,
        rowIds: new Set([iv.rowIdx]),
      });
    }
  }

  if (bands.length === 0) {
    bands.push({ x0: minX, x1: maxX, xc: (minX + maxX) / 2, rowIds: new Set() });
  }

  // Order columns visually: rightmost -> col 0 for RTL, leftmost -> col 0 for LTR
  const orderedBands = direction === 'rtl' ? [...bands].reverse() : bands;
  const colCount = clamp(orderedBands.length, 1, MAX_COLS);

  // 6. Map each row's phrases into column cells (preserving spanning headers & separating columns cleanly)
  const cells: OcrExtractedCell[] = [];
  const rowCount = clamp(rowPhrases.length, 1, MAX_ROWS);

  const pickPreferredCol = (phrase: PhraseCluster): number => {
    let bestCol = 0;
    let bestScore = -1;
    for (let c = 0; c < colCount; c++) {
      const band = orderedBands[c];
      const ov = horizontalOverlap(phrase.x0, phrase.x1, band.x0, band.x1);
      if (ov > bestScore) {
        bestScore = ov;
        bestCol = c;
      }
    }
    if (bestScore <= 0) {
      const pCenter = (phrase.x0 + phrase.x1) / 2;
      let minDist = Infinity;
      for (let c = 0; c < colCount; c++) {
        const dist = Math.abs(pCenter - orderedBands[c].xc);
        if (dist < minDist) {
          minDist = dist;
          bestCol = c;
        }
      }
    }
    return bestCol;
  };

  for (let r = 0; r < rowCount; r++) {
    const phrases = rowPhrases[r];
    if (phrases.length === 1 && colCount >= 2) {
      const only = phrases[0];
      const coveredIndices: number[] = [];
      orderedBands.forEach((band, idx) => {
        if (idx >= colCount) return;
        const ov = horizontalOverlap(only.x0, only.x1, band.x0, band.x1);
        if (ov > 0 || (only.x0 <= band.xc && only.x1 >= band.xc)) {
          coveredIndices.push(idx);
        }
      });
      if (coveredIndices.length >= 2) {
        const startC = coveredIndices[0];
        const spanC = coveredIndices[coveredIndices.length - 1] - startC + 1;
        cells.push({
          r,
          c: startC,
          colSpan: spanC,
          text: only.text,
          bold: r === 0,
          align: 'center',
          bgColor: r === 0 ? '#1E1B4B' : undefined,
          color: r === 0 ? '#FFFFFF' : undefined,
        });
        continue;
      }
    }

    const isHeaderRow =
      r === 0 ||
      (r === 1 && cells.some((c) => c.r === 0 && (c.colSpan ?? 1) >= Math.max(2, colCount - 1)));

    // Sort row phrases in reading order (RTL: right->left, LTR: left->right)
    const orderedPhrases = [...phrases].sort((a, b) =>
      direction === 'rtl' ? b.x0 - a.x0 : a.x0 - b.x0
    );

    if (orderedPhrases.length <= colCount) {
      // Check if any phrase spans multiple columns cleanly without colliding with siblings
      const phraseCovered = orderedPhrases.map((p) => {
        const idxs: number[] = [];
        for (let c = 0; c < colCount; c++) {
          const band = orderedBands[c];
          if (horizontalOverlap(p.x0, p.x1, band.x0, band.x1) > 0) idxs.push(c);
        }
        return idxs;
      });

      const hasCleanSpans = phraseCovered.some((idxs) => idxs.length >= 2);
      const spansDisjoint =
        hasCleanSpans &&
        phraseCovered.every((idxs, i) => {
          if (idxs.length === 0) return false;
          for (let j = 0; j < phraseCovered.length; j++) {
            if (i === j) continue;
            if (idxs.some((c) => phraseCovered[j].includes(c))) return false;
          }
          return true;
        });

      if (spansDisjoint) {
        orderedPhrases.forEach((p, i) => {
          const idxs = phraseCovered[i];
          const startC = idxs[0];
          const spanC = idxs[idxs.length - 1] - startC + 1;
          cells.push({
            r,
            c: startC,
            colSpan: spanC > 1 ? spanC : undefined,
            text: p.text,
            bold: isHeaderRow,
            align: spanC > 1 || isHeaderRow ? 'center' : direction === 'rtl' ? 'right' : 'left',
            bgColor: isHeaderRow ? '#4F46E5' : r % 2 === 0 ? '#F8FAFC' : undefined,
            color: isHeaderRow ? '#FFFFFF' : undefined,
          });
        });
        continue;
      }

      // Collision-free monotonic column placement: separated phrases never collapse into the same cell
      const assignments: number[] = [];
      for (let i = 0; i < orderedPhrases.length; i++) {
        const minAllowed = i === 0 ? 0 : assignments[i - 1] + 1;
        const maxAllowed = colCount - (orderedPhrases.length - i);
        const col = clamp(pickPreferredCol(orderedPhrases[i]), minAllowed, maxAllowed);
        assignments.push(col);
      }

      orderedPhrases.forEach((p, i) => {
        cells.push({
          r,
          c: assignments[i],
          text: p.text,
          bold: isHeaderRow,
          align: isHeaderRow ? 'center' : direction === 'rtl' ? 'right' : 'left',
          bgColor: isHeaderRow ? '#4F46E5' : r % 2 === 0 ? '#F8FAFC' : undefined,
          color: isHeaderRow ? '#FFFFFF' : undefined,
        });
      });
    } else {
      // More phrases than MAX_COLS cap — bucket by best overlap/nearest column
      const colBuckets = new Map<number, PhraseCluster[]>();
      for (const phrase of orderedPhrases) {
        const bestCol = pickPreferredCol(phrase);
        const list = colBuckets.get(bestCol) ?? [];
        list.push(phrase);
        colBuckets.set(bestCol, list);
      }

      for (const [c, list] of colBuckets.entries()) {
        const mergedWords = list.flatMap((p) => p.words);
        const cellText = joinPhraseWords(mergedWords, direction);
        if (!cellText) continue;
        cells.push({
          r,
          c,
          text: cellText,
          bold: isHeaderRow,
          align: isHeaderRow ? 'center' : direction === 'rtl' ? 'right' : 'left',
          bgColor: isHeaderRow ? '#4F46E5' : r % 2 === 0 ? '#F8FAFC' : undefined,
          color: isHeaderRow ? '#FFFFFF' : undefined,
        });
      }
    }
  }

  return {
    title:
      title ||
      (direction === 'rtl' ? 'جدول مستخرج محلياً من صورة' : 'Local OCR Table'),
    direction,
    rowCount,
    colCount,
    cells,
  };
}

