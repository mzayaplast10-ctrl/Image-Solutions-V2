import { PDFDocument } from 'pdf-lib';
import {
  DEFAULT_COL_WIDTH,
  DEFAULT_ROW_HEIGHT,
  cellKey,
  findMergeForCell,
  formatValueWithNumFmt,
  isMergeOrigin,
  type ExcelTableState,
} from './excelTableStudioEngine.ts';
import { evaluateAllFormulas, isFormulaString } from './excelFormulaEngine.ts';

export interface PageRowSlice {
  startRow: number;
  endRow: number; // inclusive
}

/**
 * Replaces Excel header/footer tokens (&P, &N, &D) with real page metadata for PDF output.
 */
export function replaceHeaderFooterTokens(
  text: string,
  pageNum: number,
  totalPages: number,
  dateStr?: string
): string {
  if (!text) return '';
  const safeDate = dateStr ?? new Date().toLocaleDateString();
  return text
    .replace(/&P/gi, String(pageNum))
    .replace(/&N/gi, String(totalPages))
    .replace(/&D/gi, safeDate);
}

/**
 * Pure helper splitting table rows into printable pages without clipping any row.
 */
export function computePaginationSlices(
  rowHeights: number[],
  usableHeight: number
): PageRowSlice[] {
  const safeUsable = Math.max(40, usableHeight);
  if (rowHeights.length === 0) return [{ startRow: 0, endRow: 0 }];

  const slices: PageRowSlice[] = [];
  let start = 0;
  let acc = 0;

  for (let r = 0; r < rowHeights.length; r++) {
    const h = Math.max(20, rowHeights[r]);
    if (r > start && acc + h > safeUsable) {
      slices.push({ startRow: start, endRow: r - 1 });
      start = r;
      acc = h;
    } else {
      acc += h;
    }
  }
  slices.push({ startRow: start, endRow: rowHeights.length - 1 });
  return slices;
}

function wrapTextToLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text) return [''];
  const safeMax = Math.max(16, maxWidth);
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= safeMax) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }

  return lines.length > 0 ? lines : [''];
}

function normalizeFontFamily(raw: string | undefined, isRtl: boolean): string {
  const primary = raw?.trim();
  const fallback = isRtl
    ? '"IBM Plex Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif'
    : 'Calibri, "IBM Plex Sans Arabic", "Segoe UI", Arial, sans-serif';
  if (!primary) return fallback;
  return `"${primary}", ${fallback}`;
}

/**
 * Renders an ExcelTableState directly via high-DPI HTML5 Canvas (preserving perfect Arabic RTL
 * ligatures, borders, fills, merges, calculated formula values, header & footer) and bundles
 * all pages into a genuine multi-page A4 PDF using pdf-lib.
 * Works 100% locally inside every browser and sandboxed iframe with zero window.print dependency.
 */
export async function exportExcelTableToPdf(
  state: ExcelTableState
): Promise<Uint8Array> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Continue even if font readiness promise fails
    }
  }

  const isLandscape = state.colCount > 6;
  // A4 dimensions in PDF points (72 dpi)
  const pagePtW = isLandscape ? 841.89 : 595.28;
  const pagePtH = isLandscape ? 595.28 : 841.89;

  // Render at 2x crisp logical pixel resolution
  const renderScale = 2;
  const logicalW = isLandscape ? 1122 : 794;
  const logicalH = isLandscape ? 794 : 1122;
  const marginX = 36;
  const marginTop = 34;
  const marginBottom = 34;
  const headerBandH = (state.headerText || state.title || '').trim() ? 38 : 16;
  const footerBandH = 36;
  const contentW = logicalW - marginX * 2;
  const usableTableH = logicalH - marginTop - marginBottom - headerBandH - footerBandH - 12;

  const isRtl = state.direction === 'rtl';
  const formulas = evaluateAllFormulas(state);

  // Compute scaled column widths fitting cleanly across contentW
  const rawWidths = Array.from({ length: state.colCount }, (_, c) =>
    Math.max(40, state.colWidths[c] ?? DEFAULT_COL_WIDTH)
  );
  const rawTotalW = rawWidths.reduce((a, b) => a + b, 0);
  const colScale = Math.min(1.25, contentW / Math.max(1, rawTotalW));
  const scaledColWidths = rawWidths.map((w) => w * colScale);
  const tableDrawW = scaledColWidths.reduce((a, b) => a + b, 0);
  const tableStartX = marginX + (contentW - tableDrawW) / 2;

  // Visual column X positions (RTL places col 0 on the RIGHT edge)
  const colX: number[] = new Array(state.colCount);
  if (isRtl) {
    let cursor = tableStartX + tableDrawW;
    for (let c = 0; c < state.colCount; c++) {
      cursor -= scaledColWidths[c];
      colX[c] = cursor;
    }
  } else {
    let cursor = tableStartX;
    for (let c = 0; c < state.colCount; c++) {
      colX[c] = cursor;
      cursor += scaledColWidths[c];
    }
  }

  // Offscreen measure canvas for accurate row heights after wrapping
  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = 4;
  measureCanvas.height = 4;
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) {
    throw new Error('Canvas 2D context unavailable for PDF generation');
  }

  const cellTextLines = new Map<string, string[]>();
  const computedRowHeights = Array.from({ length: state.rowCount }, (_, r) =>
    Math.max(24, (state.rowHeights[r] ?? DEFAULT_ROW_HEIGHT) * Math.max(0.85, Math.min(1.05, colScale)))
  );

  const fontScale = Math.max(0.76, Math.min(1.0, colScale));

  for (let r = 0; r < state.rowCount; r++) {
    for (let c = 0; c < state.colCount; c++) {
      const merge = findMergeForCell(state.merges, r, c);
      if (merge && !isMergeOrigin(merge, r, c)) continue;

      const k = cellKey(r, c);
      const data = state.cells[k];
      const rawVal = data?.value ?? '';
      const st = data?.style ?? {};
      const baseDisplayVal = isFormulaString(rawVal)
        ? (formulas[k]?.display ?? rawVal)
        : rawVal;
      const displayVal = formatValueWithNumFmt(baseDisplayVal, st.numFmt);
      const pxFontSize = Math.round(Math.max(8, (st.fontSize ?? 11) * 1.18 * fontScale));
      const weight = st.bold ? '700' : '400';
      const italic = st.italic ? 'italic ' : '';
      mCtx.font = `${italic}${weight} ${pxFontSize}px ${normalizeFontFamily(st.fontFamily || state.defaultFontFamily, isRtl)}`;

      const colSpan = merge ? merge.c2 - merge.c1 + 1 : 1;
      const rowSpan = merge ? merge.r2 - merge.r1 + 1 : 1;
      let cellW = 0;
      for (let cc = c; cc < c + colSpan; cc++) cellW += scaledColWidths[cc];

      const shouldWrap = st.wrapText !== false;
      const lines = shouldWrap
        ? wrapTextToLines(mCtx, displayVal, cellW - 12)
        : [displayVal.replace(/\r?\n/g, ' ')];
      cellTextLines.set(k, lines);

      if (rowSpan === 1 && shouldWrap) {
        const lineH = Math.round(pxFontSize * 1.42);
        const neededH = lines.length * lineH + 10;
        computedRowHeights[r] = Math.max(computedRowHeights[r], neededH);
      }
    }
  }

  const pageSlices = computePaginationSlices(computedRowHeights, usableTableH);
  const totalPages = pageSlices.length;
  const dateStr = new Date().toLocaleDateString(isRtl ? 'ar' : 'en');

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(state.title || 'Excel Table');
  pdfDoc.setCreator('Excel Solutions Studio');

  const pageCanvas = document.createElement('canvas');
  pageCanvas.width = logicalW * renderScale;
  pageCanvas.height = logicalH * renderScale;
  const ctx = pageCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable for PDF rendering');
  }

  for (let pIdx = 0; pIdx < totalPages; pIdx++) {
    const slice = pageSlices[pIdx];
    const pageNum = pIdx + 1;

    ctx.save();
    ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);

    // Pure white crisp paper background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, logicalW, logicalH);

    // Page Header Band
    const resolvedHeader = replaceHeaderFooterTokens(
      state.headerText || state.title,
      pageNum,
      totalPages,
      dateStr
    );
    if (resolvedHeader) {
      ctx.save();
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      ctx.font = `700 13px ${normalizeFontFamily(state.defaultFontFamily, isRtl)}`;
      ctx.fillStyle = '#334155';
      ctx.textBaseline = 'middle';
      ctx.textAlign = isRtl ? 'right' : 'left';
      ctx.fillText(
        resolvedHeader,
        isRtl ? logicalW - marginX : marginX,
        marginTop + headerBandH / 2 - 4,
        contentW
      );
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(marginX, marginTop + headerBandH - 6);
      ctx.lineTo(logicalW - marginX, marginTop + headerBandH - 6);
      ctx.stroke();
      ctx.restore();
    }

    // Compute row Y offsets inside this page slice
    const rowY = new Map<number, number>();
    let cursorY = marginTop + headerBandH + 6;
    for (let r = slice.startRow; r <= slice.endRow; r++) {
      rowY.set(r, cursorY);
      cursorY += computedRowHeights[r];
    }

    // Pass 1: Draw cell backgrounds & borders
    for (let r = slice.startRow; r <= slice.endRow; r++) {
      for (let c = 0; c < state.colCount; c++) {
        const merge = findMergeForCell(state.merges, r, c);
        if (merge && !isMergeOrigin(merge, r, c)) {
          // If merge started on previous page, still render its covered slice safely as empty cell
          if (merge.r1 >= slice.startRow) continue;
        }
        const isOrigin = !merge || isMergeOrigin(merge, r, c);
        const effMerge = isOrigin && merge ? merge : undefined;

        const rStart = r;
        const rEnd = effMerge ? Math.min(effMerge.r2, slice.endRow) : r;
        const cStart = effMerge ? effMerge.c1 : c;
        const cEnd = effMerge ? effMerge.c2 : c;

        let xLeft = Infinity;
        let xRight = -Infinity;
        for (let cc = cStart; cc <= cEnd; cc++) {
          xLeft = Math.min(xLeft, colX[cc]);
          xRight = Math.max(xRight, colX[cc] + scaledColWidths[cc]);
        }
        const yTop = rowY.get(rStart)!;
        let cellH = 0;
        for (let rr = rStart; rr <= rEnd; rr++) cellH += computedRowHeights[rr];
        const cellW = xRight - xLeft;

        const k = cellKey(r, c);
        const data = state.cells[k];
        const originData = merge ? state.cells[cellKey(merge.r1, merge.c1)] : data;
        const st = data?.style ?? originData?.style ?? {};

        // Fill
        ctx.fillStyle = st.bgColor || '#FFFFFF';
        ctx.fillRect(xLeft, yTop, cellW, cellH);

        // Border (supports custom color, thickness, dashed/double, top/bottom/outer-thick, per-side)
        const borderMode = st.border ?? 'all';
        const lineStyle =
          borderMode === 'outer-thick' ? 'thick' : (st.borderLineStyle ?? 'thin');
        const strokeColor = st.borderColor || '#94A3B8';
        const strokeW =
          lineStyle === 'thick' ? 2.4 : lineStyle === 'medium' ? 1.55 : lineStyle === 'double' ? 2.2 : 0.85;

        const drawEdge = (x1: number, y1: number, x2: number, y2: number) => {
          ctx.save();
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = strokeW;
          if (lineStyle === 'dashed') ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          if (lineStyle === 'double') {
            ctx.strokeStyle = st.bgColor || '#FFFFFF';
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
          ctx.restore();
        };

        if (borderMode === 'none') {
          if (state.showGridLines) {
            ctx.save();
            ctx.strokeStyle = '#E2E8F0';
            ctx.lineWidth = 0.7;
            ctx.setLineDash([2, 2]);
            ctx.strokeRect(xLeft, yTop, cellW, cellH);
            ctx.restore();
          }
        } else if (st.borderSides) {
          if (st.borderSides.top) drawEdge(xLeft, yTop, xRight, yTop);
          if (st.borderSides.bottom) drawEdge(xLeft, yTop + cellH, xRight, yTop + cellH);
          if (st.borderSides.left) drawEdge(xLeft, yTop, xLeft, yTop + cellH);
          if (st.borderSides.right) drawEdge(xRight, yTop, xRight, yTop + cellH);
        } else if (borderMode === 'bottom') {
          drawEdge(xLeft, yTop + cellH, xRight, yTop + cellH);
        } else if (borderMode === 'top') {
          drawEdge(xLeft, yTop, xRight, yTop);
        } else {
          drawEdge(xLeft, yTop, xRight, yTop);
          drawEdge(xLeft, yTop + cellH, xRight, yTop + cellH);
          drawEdge(xLeft, yTop, xLeft, yTop + cellH);
          drawEdge(xRight, yTop, xRight, yTop + cellH);
        }

        // Pass 2: Draw wrapped or single-line text cleanly inside cell bounds
        if (isOrigin) {
          const lines = cellTextLines.get(k) ?? [''];
          const rawVal = data?.value ?? '';
          const evalErr = isFormulaString(rawVal) ? formulas[k]?.error : undefined;
          const pxFontSize = Math.round(Math.max(8, (st.fontSize ?? 11) * 1.18 * fontScale));
          const lineH = Math.round(pxFontSize * 1.38);
          const weight = st.bold ? '700' : '400';
          const italic = st.italic ? 'italic ' : '';

          ctx.save();
          ctx.beginPath();
          ctx.rect(xLeft + 2, yTop + 1, Math.max(0, cellW - 4), Math.max(0, cellH - 2));
          ctx.clip();

          ctx.direction = isRtl ? 'rtl' : 'ltr';
          ctx.font = `${italic}${weight} ${pxFontSize}px ${normalizeFontFamily(st.fontFamily || state.defaultFontFamily, isRtl)}`;
          ctx.fillStyle = evalErr ? '#DC2626' : (st.color || '#111827');
          ctx.textBaseline = 'middle';

          const align = st.align || (isRtl ? 'right' : 'left');
          ctx.textAlign = align;
          const textX =
            align === 'center'
              ? xLeft + cellW / 2
              : align === 'right'
              ? xRight - 6
              : xLeft + 6;

          const totalTextH = lines.length * lineH;
          const vAlign = st.verticalAlign || 'middle';
          let textY =
            vAlign === 'top'
              ? yTop + 4 + lineH / 2
              : vAlign === 'bottom'
              ? yTop + cellH - totalTextH - 4 + lineH / 2
              : yTop + (cellH - totalTextH) / 2 + lineH / 2;

          for (const line of lines) {
            ctx.fillText(line, textX, textY);
            textY += lineH;
          }
          ctx.restore();
        }
      }
    }

    // Page Footer Band
    const resolvedFooter = replaceHeaderFooterTokens(
      state.footerText,
      pageNum,
      totalPages,
      dateStr
    );
    const footerLineY = logicalH - marginBottom - footerBandH + 6;
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(marginX, footerLineY);
    ctx.lineTo(logicalW - marginX, footerLineY);
    ctx.stroke();

    ctx.save();
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.font = `400 11px ${normalizeFontFamily(state.defaultFontFamily, isRtl)}`;
    ctx.fillStyle = '#475569';
    ctx.textBaseline = 'middle';
    const footerTextY = footerLineY + (footerBandH - 6) / 2;
    if (resolvedFooter) {
      ctx.textAlign = isRtl ? 'right' : 'left';
      ctx.fillText(
        resolvedFooter,
        isRtl ? logicalW - marginX : marginX,
        footerTextY,
        contentW - 90
      );
    }
    ctx.textAlign = isRtl ? 'left' : 'right';
    ctx.fillText(
      isRtl ? `صفحة ${pageNum} من ${totalPages}` : `Page ${pageNum} of ${totalPages}`,
      isRtl ? marginX : logicalW - marginX,
      footerTextY
    );
    ctx.restore();

    ctx.restore();

    const dataUrl = pageCanvas.toDataURL('image/png');
    const pngImage = await pdfDoc.embedPng(dataUrl);
    const pdfPage = pdfDoc.addPage([pagePtW, pagePtH]);
    pdfPage.drawImage(pngImage, {
      x: 0,
      y: 0,
      width: pagePtW,
      height: pagePtH,
    });
  }

  return await pdfDoc.save();
}
