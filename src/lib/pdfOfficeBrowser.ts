import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';
import { renderPdfPageForEditor } from './pdfEditorBrowser.ts';
import {
  inspectPdfTextAndTokensBrowser,
  recoverPdfPagesViaOcrBrowser,
} from './pdfExtractBrowser.ts';
import { containsArabicText, type PdfDetectedTable, type PdfExtractedPageText } from './pdfExtractEngine.ts';
import { detectParagraphDirection } from './multilingualTextEngine.ts';
import { renderUnicodeTextStampToPng } from './pdfOptimizeBrowser.ts';
import {
  buildDocxFromExtractedPages,
  buildHtmlFromExtractedPages,
  buildPdfToOfficeWarnings,
  buildPptxFromPdfPages,
  buildXlsxFromTables,
  detectTablesFromTokens,
  serializeTableToCsv,
  type OfficeConversionWarning,
  type OfficePairId,
  type ParsedPptxSlide,
  type ParsedSpreadsheetSheet,
  type PptxReconstructionMode,
} from './pdfOfficeEngine.ts';

export interface RenderedPdfOutputBundle {
  pdfBytes: Uint8Array;
  pageCount: number;
  previewPageDataUrls: string[];
}

export interface PdfToOfficeConversionResult {
  targetFormat: OfficePairId;
  outputBytes: Uint8Array;
  outputFileName: string;
  outputMimeType: string;
  pageCount: number;
  isLikelyScanned: boolean;
  hasGarbledEncoding: boolean;
  usedOcr: boolean;
  warnings: OfficeConversionWarning[];
  extractedPages: PdfExtractedPageText[];
  detectedTables: PdfDetectedTable[];
  previewHtmlText?: string;
}

const CANVAS_FONT_FAMILY = '"IBM Plex Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif';

async function canvasToPngUint8(canvas: HTMLCanvasElement): Promise<{ bytes: Uint8Array; dataUrl: string }> {
  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) {
    throw new Error('تعذر توليد صفحة PNG للتحويل.');
  }
  return {
    bytes: new Uint8Array(await blob.arrayBuffer()),
    dataUrl,
  };
}

async function loadImageFromSrc(src: string): Promise<HTMLImageElement | null> {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapTextToLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(w).width > maxWidth) {
        // Hard-break oversized token
        let slice = '';
        for (const ch of w) {
          if (ctx.measureText(slice + ch).width > maxWidth && slice) {
            lines.push(slice);
            slice = ch;
          } else {
            slice += ch;
          }
        }
        current = slice;
      } else {
        current = w;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function assembleCanvasesIntoPdf(
  canvases: HTMLCanvasElement[],
  pageWidthPt: number,
  pageHeightPt: number
): Promise<RenderedPdfOutputBundle> {
  const doc = await PDFDocument.create();
  const previewPageDataUrls: string[] = [];

  for (let i = 0; i < canvases.length; i++) {
    const canvas = canvases[i];
    const { bytes, dataUrl } = await canvasToPngUint8(canvas);
    previewPageDataUrls.push(dataUrl);
    const png = await doc.embedPng(bytes);
    const page = doc.addPage([pageWidthPt, pageHeightPt]);
    page.drawImage(png, { x: 0, y: 0, width: pageWidthPt, height: pageHeightPt });
  }

  const pdfBytes = await doc.save({ useObjectStreams: false });
  return {
    pdfBytes,
    pageCount: canvases.length,
    previewPageDataUrls,
  };
}

/**
 * Renders sanitized HTML (from Word `.docx` or user HTML) into crisp paginated A4 PDF pages
 * with authentic Arabic RTL text shaping, headings, bullet lists, tables, and inline images.
 */
export async function renderHtmlToPaginatedPdfBrowser(
  sanitizedHtml: string,
  options: { isRtl: boolean; documentTitle?: string }
): Promise<RenderedPdfOutputBundle> {
  const scale = 2;
  const pageWPt = 595.28;
  const pageHPt = 841.89;
  const W = Math.round(pageWPt * scale); // ~1191 px
  const H = Math.round(pageHPt * scale); // ~1684 px
  const marginX = 52 * scale;
  const marginTop = 52 * scale;
  const marginBottom = 52 * scale;
  const contentW = W - marginX * 2;

  const parsed = new DOMParser().parseFromString(sanitizedHtml, 'text/html');
  const canvases: HTMLCanvasElement[] = [];

  const createPageCanvas = () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
    canvases.push(c);
    return { c, ctx };
  };

  let current = createPageCanvas();
  let cursorY = marginTop;

  const ensureSpace = (neededH: number) => {
    if (cursorY + neededH > H - marginBottom) {
      current = createPageCanvas();
      cursorY = marginTop;
    }
  };

  type BlockTask =
    | { kind: 'text'; text: string; fontSizePt: number; bold: boolean; color: string; spaceBefore: number; spaceAfter: number; indentPx: number; isRtl: boolean }
    | { kind: 'table'; rows: string[][] }
    | { kind: 'image'; src: string };

  const tasks: BlockTask[] = [];

  const extractTableRows = (tbl: Element): string[][] => {
    const rows: string[][] = [];
    tbl.querySelectorAll('tr').forEach((tr) => {
      const cells: string[] = [];
      tr.querySelectorAll('th, td').forEach((cell) => {
        cells.push((cell.textContent ?? '').replace(/\s+/g, ' ').trim());
      });
      if (cells.length > 0) rows.push(cells);
    });
    return rows;
  };

  const walkElement = (el: Element) => {
    const tag = el.tagName.toLowerCase();
    if (tag === 'table') {
      const rows = extractTableRows(el);
      if (rows.length > 0) tasks.push({ kind: 'table', rows });
      return;
    }
    if (tag === 'img') {
      const src = el.getAttribute('src') || '';
      if (src.startsWith('data:image/')) {
        tasks.push({ kind: 'image', src });
      }
      return;
    }
    if (/^h[1-6]$/.test(tag)) {
      const lvl = Number(tag[1]);
      const sizeMap: Record<number, number> = { 1: 20, 2: 16, 3: 14, 4: 12.5, 5: 11.5, 6: 11 };
      const txt = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (txt) {
        tasks.push({
          kind: 'text',
          text: txt,
          fontSizePt: sizeMap[lvl] ?? 13,
          bold: true,
          color: '#1E1B4B',
          spaceBefore: lvl === 1 ? 8 * scale : 6 * scale,
          spaceAfter: 6 * scale,
          indentPx: 0,
          isRtl: detectParagraphDirection(txt, options.isRtl),
        });
      }
      return;
    }
    if (tag === 'li') {
      const txt = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (txt) {
        tasks.push({
          kind: 'text',
          text: `• ${txt}`,
          fontSizePt: 11.5,
          bold: false,
          color: '#0F172A',
          spaceBefore: 2 * scale,
          spaceAfter: 3 * scale,
          indentPx: 14 * scale,
          isRtl: detectParagraphDirection(txt, options.isRtl),
        });
      }
      return;
    }
    if (tag === 'p' || tag === 'blockquote' || tag === 'pre') {
      // Check nested images inside paragraph
      el.querySelectorAll('img').forEach((imgEl) => {
        const src = imgEl.getAttribute('src') || '';
        if (src.startsWith('data:image/')) tasks.push({ kind: 'image', src });
      });
      const txt = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (txt) {
        tasks.push({
          kind: 'text',
          text: txt,
          fontSizePt: tag === 'pre' ? 10 : 11.5,
          bold: false,
          color: tag === 'blockquote' ? '#334155' : '#0F172A',
          spaceBefore: 2 * scale,
          spaceAfter: 5 * scale,
          indentPx: tag === 'blockquote' ? 12 * scale : 0,
          isRtl: tag === 'pre' ? false : detectParagraphDirection(txt, options.isRtl),
        });
      }
      return;
    }
    for (const child of Array.from(el.children)) {
      walkElement(child);
    }
  };

  if (parsed.body) {
    for (const child of Array.from(parsed.body.children)) {
      walkElement(child);
    }
    if (tasks.length === 0 && parsed.body.textContent?.trim()) {
      for (const ln of parsed.body.textContent.split('\n').map((s) => s.trim()).filter(Boolean)) {
        tasks.push({
          kind: 'text',
          text: ln,
          fontSizePt: 11.5,
          bold: false,
          color: '#0F172A',
          spaceBefore: 2 * scale,
          spaceAfter: 4 * scale,
          indentPx: 0,
          isRtl: detectParagraphDirection(ln, options.isRtl),
        });
      }
    }
  }

  for (const task of tasks) {
    if (task.kind === 'text') {
      cursorY += task.spaceBefore;
      const fontPx = task.fontSizePt * scale;
      const lineHeight = fontPx * 1.48;
      current.ctx.font = `${task.bold ? '700' : '400'} ${fontPx}px ${CANVAS_FONT_FAMILY}`;
      const lines = wrapTextToLines(current.ctx, task.text, contentW - task.indentPx);
      for (const line of lines) {
        ensureSpace(lineHeight + 4);
        const ctx = current.ctx;
        ctx.font = `${task.bold ? '700' : '400'} ${fontPx}px ${CANVAS_FONT_FAMILY}`;
        ctx.fillStyle = task.color;
        ctx.textBaseline = 'top';
        ctx.direction = task.isRtl ? 'rtl' : 'ltr';
        ctx.textAlign = task.isRtl ? 'right' : 'left';
        const drawX = task.isRtl ? W - marginX - task.indentPx : marginX + task.indentPx;
        ctx.fillText(line, drawX, cursorY);
        cursorY += lineHeight;
      }
      cursorY += task.spaceAfter;
    } else if (task.kind === 'image') {
      const img = await loadImageFromSrc(task.src);
      if (img && img.width > 0 && img.height > 0) {
        const ratio = Math.min(1, contentW / (img.width * 1.2));
        const drawW = Math.min(contentW, img.width * ratio);
        const drawH = (drawW * img.height) / img.width;
        const cappedH = Math.min(drawH, H - marginTop - marginBottom - 20);
        const cappedW = (cappedH * img.width) / img.height;
        ensureSpace(cappedH + 16);
        const imgX = (W - cappedW) / 2;
        current.ctx.drawImage(img, imgX, cursorY, cappedW, cappedH);
        cursorY += cappedH + 12 * scale;
      }
    } else if (task.kind === 'table') {
      const colCount = task.rows.reduce((mx, r) => Math.max(mx, r.length), 1);
      const colW = contentW / colCount;
      const cellPad = 6 * scale;
      const fontPx = 10 * scale;
      const lineH = fontPx * 1.38;

      for (let rIdx = 0; rIdx < task.rows.length; rIdx++) {
        const row = task.rows[rIdx];
        const orderedRow = options.isRtl ? [...row].reverse() : row;
        current.ctx.font = `${rIdx === 0 ? '700' : '400'} ${fontPx}px ${CANVAS_FONT_FAMILY}`;
        const cellLines = orderedRow.map((val) =>
          wrapTextToLines(current.ctx, val || '', colW - cellPad * 2)
        );
        const maxLines = Math.max(1, ...cellLines.map((cl) => cl.length));
        const rowH = maxLines * lineH + cellPad * 2;
        ensureSpace(rowH + 4);

        const ctx = current.ctx;
        for (let cIdx = 0; cIdx < colCount; cIdx++) {
          const cx = marginX + cIdx * colW;
          ctx.fillStyle = rIdx === 0 ? '#EDE9FE' : rIdx % 2 === 1 ? '#FFFFFF' : '#F8FAFC';
          ctx.fillRect(cx, cursorY, colW, rowH);
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(cx, cursorY, colW, rowH);

          const valLines = cellLines[cIdx] ?? [];
          const cellIsRtl = detectParagraphDirection(valLines.join(' '), options.isRtl);
          ctx.font = `${rIdx === 0 ? '700' : '400'} ${fontPx}px ${CANVAS_FONT_FAMILY}`;
          ctx.fillStyle = rIdx === 0 ? '#312E81' : '#0F172A';
          ctx.textBaseline = 'top';
          ctx.direction = cellIsRtl ? 'rtl' : 'ltr';
          ctx.textAlign = cellIsRtl ? 'right' : 'left';
          const textX = cellIsRtl ? cx + colW - cellPad : cx + cellPad;
          valLines.forEach((ln, lIdx) => {
            ctx.fillText(ln, textX, cursorY + cellPad + lIdx * lineH);
          });
        }
        cursorY += rowH;
      }
      cursorY += 10 * scale;
    }
  }

  // Page numbers footer
  canvases.forEach((c, idx) => {
    const ctx = c.getContext('2d')!;
    ctx.font = `400 ${9 * scale}px ${CANVAS_FONT_FAMILY}`;
    ctx.fillStyle = '#64748B';
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.fillText(`${idx + 1} / ${canvases.length}`, W / 2, H - 24 * scale);
  });

  return assembleCanvasesIntoPdf(canvases, pageWPt, pageHPt);
}

/**
 * Renders XLSX/CSV spreadsheets cleanly into paginated Landscape/Portrait A4 PDF pages
 * preserving RTL column order, wrapped Arabic text, repeated headers, and sheet titles.
 */
export async function renderSheetsToPaginatedPdfBrowser(
  sheets: ParsedSpreadsheetSheet[],
  options: { orientation: 'landscape' | 'portrait' }
): Promise<RenderedPdfOutputBundle> {
  const nonEmptySheets = sheets.filter((s) => s.rows.length > 0);
  if (nonEmptySheets.length === 0) {
    throw new Error('الجدول فارغ ولا يحتوي صفوفًا للتحويل إلى PDF.');
  }

  const scale = 2;
  const pageWPt = options.orientation === 'landscape' ? 841.89 : 595.28;
  const pageHPt = options.orientation === 'landscape' ? 595.28 : 841.89;
  const W = Math.round(pageWPt * scale);
  const H = Math.round(pageHPt * scale);
  const marginX = 36 * scale;
  const marginTop = 44 * scale;
  const marginBottom = 38 * scale;
  const contentW = W - marginX * 2;

  const canvases: HTMLCanvasElement[] = [];

  for (const sheet of nonEmptySheets) {
    const colCount = Math.max(1, sheet.colCount);
    const colW = contentW / colCount;
    const fontPx = Math.max(7.5, Math.min(10, 10 - Math.max(0, colCount - 5) * 0.45)) * scale;
    const lineH = fontPx * 1.35;
    const cellPad = 5 * scale;
    const headerRow = sheet.rows[0] ?? [];

    const startNewSheetPage = (includeColHeader: boolean) => {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);
      canvases.push(c);

      let y = marginTop;
      ctx.font = `700 ${12 * scale}px ${CANVAS_FONT_FAMILY}`;
      ctx.fillStyle = '#4C1D95';
      ctx.textBaseline = 'top';
      ctx.direction = sheet.isRtl ? 'rtl' : 'ltr';
      ctx.textAlign = sheet.isRtl ? 'right' : 'left';
      ctx.fillText(sheet.name, sheet.isRtl ? W - marginX : marginX, y);
      y += 22 * scale;

      if (includeColHeader && headerRow.length > 0) {
        y = drawSheetRow(ctx, headerRow, y, true);
      }
      return { c, ctx, y };
    };

    const drawSheetRow = (
      ctx: CanvasRenderingContext2D,
      row: string[],
      y: number,
      isHeader: boolean
    ): number => {
      const ordered = sheet.isRtl ? [...row].reverse() : row;
      ctx.font = `${isHeader ? '700' : '400'} ${fontPx}px ${CANVAS_FONT_FAMILY}`;
      const wrapped = ordered.map((val) => wrapTextToLines(ctx, val || '', colW - cellPad * 2));
      const maxLines = Math.max(1, ...wrapped.map((w) => w.length));
      const rowH = maxLines * lineH + cellPad * 2;

      for (let cIdx = 0; cIdx < colCount; cIdx++) {
        const cx = marginX + cIdx * colW;
        ctx.fillStyle = isHeader ? '#1E1B4B' : '#FFFFFF';
        ctx.fillRect(cx, y, colW, rowH);
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(cx, y, colW, rowH);

        const lines = wrapped[cIdx] ?? [];
        const cellRtl = detectParagraphDirection(lines.join(' '), sheet.isRtl);
        ctx.font = `${isHeader ? '700' : '400'} ${fontPx}px ${CANVAS_FONT_FAMILY}`;
        ctx.fillStyle = isHeader ? '#FFFFFF' : '#0F172A';
        ctx.textBaseline = 'top';
        ctx.direction = cellRtl ? 'rtl' : 'ltr';
        ctx.textAlign = cellRtl ? 'right' : 'left';
        const tx = cellRtl ? cx + colW - cellPad : cx + cellPad;
        lines.forEach((ln, li) => ctx.fillText(ln, tx, y + cellPad + li * lineH));
      }
      return y + rowH;
    };

    let pageState = startNewSheetPage(false);
    for (let rIdx = 0; rIdx < sheet.rows.length; rIdx++) {
      const row = sheet.rows[rIdx];
      const isHeader = rIdx === 0;
      const ordered = sheet.isRtl ? [...row].reverse() : row;
      pageState.ctx.font = `${isHeader ? '700' : '400'} ${fontPx}px ${CANVAS_FONT_FAMILY}`;
      const estLines = Math.max(
        1,
        ...ordered.map((v) => wrapTextToLines(pageState.ctx, v || '', colW - cellPad * 2).length)
      );
      const estH = estLines * lineH + cellPad * 2;
      if (pageState.y + estH > H - marginBottom) {
        pageState = startNewSheetPage(true);
      }
      pageState.y = drawSheetRow(pageState.ctx, row, pageState.y, isHeader);
    }
  }

  canvases.forEach((c, idx) => {
    const ctx = c.getContext('2d')!;
    ctx.font = `400 ${9 * scale}px ${CANVAS_FONT_FAMILY}`;
    ctx.fillStyle = '#64748B';
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.fillText(`${idx + 1} / ${canvases.length}`, W / 2, H - 20 * scale);
  });

  return assembleCanvasesIntoPdf(canvases, pageWPt, pageHPt);
}

/**
 * Renders parsed PowerPoint `.pptx` slides into 16:9 widescreen PDF pages
 * preserving slide titles, RTL/LTR bullet text, and embedded slide visuals.
 */
export async function renderPptxSlidesToPdfBrowser(
  slides: ParsedPptxSlide[]
): Promise<RenderedPdfOutputBundle> {
  const scale = 2;
  const pageWPt = 960;
  const pageHPt = 540;
  const W = pageWPt * scale; // 1920
  const H = pageHPt * scale; // 1080
  const canvases: HTMLCanvasElement[] = [];

  for (const slide of slides) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Top accent strip
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, '#7C3AED');
    grad.addColorStop(1, '#C209C1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 16);

    const padX = 96;
    const hasEmbeddedImg = slide.embeddedImages.length > 0;
    const textColW = hasEmbeddedImg ? W * 0.54 : W - padX * 2;

    // Slide Title
    ctx.font = `700 ${28 * scale}px ${CANVAS_FONT_FAMILY}`;
    ctx.fillStyle = '#1E1B4B';
    ctx.textBaseline = 'top';
    ctx.direction = slide.isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = slide.isRtl ? 'right' : 'left';
    const titleX = slide.isRtl ? W - padX : padX;

    let y = 78;
    const titleLines = wrapTextToLines(ctx, slide.title, textColW);
    for (const tl of titleLines.slice(0, 2)) {
      ctx.fillText(tl, titleX, y);
      y += 28 * scale * 1.35;
    }

    // Subtle divider under title
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(padX, y + 8, W - padX * 2, 3);
    y += 38;

    // Body paragraphs
    const bodyFontPx = 17 * scale;
    const bodyLineH = bodyFontPx * 1.48;
    ctx.font = `400 ${bodyFontPx}px ${CANVAS_FONT_FAMILY}`;
    ctx.fillStyle = '#1F2937';

    for (const para of slide.bodyParagraphs) {
      const lines = wrapTextToLines(ctx, `• ${para}`, textColW);
      for (const ln of lines) {
        if (y + bodyLineH > H - 70) break;
        const lineRtl = slide.isRtl || containsArabicText(ln);
        ctx.direction = lineRtl ? 'rtl' : 'ltr';
        ctx.textAlign = lineRtl ? 'right' : 'left';
        ctx.fillText(ln, lineRtl ? W - padX : padX, y);
        y += bodyLineH;
      }
      y += 10;
    }

    // First embedded slide image if available
    if (hasEmbeddedImg) {
      const first = slide.embeddedImages[0];
      const blob = new Blob([new Uint8Array(first.bytes)], { type: first.mimeType });
      const url = URL.createObjectURL(blob);
      const img = await loadImageFromSrc(url);
      URL.revokeObjectURL(url);
      if (img && img.width > 0 && img.height > 0) {
        const boxW = W * 0.34;
        const boxH = H * 0.56;
        const ratio = Math.min(boxW / img.width, boxH / img.height);
        const dw = img.width * ratio;
        const dh = img.height * ratio;
        const ix = slide.isRtl ? padX : W - padX - dw;
        const iy = 210;
        ctx.drawImage(img, ix, iy, dw, dh);
      }
    }

    // Slide number badge
    ctx.font = `600 ${11 * scale}px ${CANVAS_FONT_FAMILY}`;
    ctx.fillStyle = '#64748B';
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.fillText(`${slide.slideNumber} / ${slides.length}`, W / 2, H - 44);

    canvases.push(c);
  }

  return assembleCanvasesIntoPdf(canvases, pageWPt, pageHPt);
}

/**
 * Converts a PDF file into DOCX, XLSX, PPTX, CSV, or HTML with optional offline Arabic+English OCR
 * recovery and explicit uncertainty warnings.
 */
export async function convertPdfToOfficeBrowser(
  pdfBytes: Uint8Array,
  targetFormat: OfficePairId,
  options: {
    baseFileName: string;
    runOcrIfScanned: boolean;
    pptxMode: PptxReconstructionMode;
    forceRtl?: boolean;
    colGapNorm?: number;
  }
): Promise<PdfToOfficeConversionResult> {
  const inspected = await inspectPdfTextAndTokensBrowser(pdfBytes.slice());
  let pages = inspected.pages;
  let tokens = inspected.allTokens;
  let usedOcr = false;

  if (options.runOcrIfScanned && (inspected.isLikelyScanned || inspected.hasGarbledEncoding)) {
    const recovered = await recoverPdfPagesViaOcrBrowser(
      pdfBytes.slice(),
      inspected.rawTokensByPage
    );
    if (recovered.allTokens.length > 0 || recovered.pages.some((p) => p.text.trim().length > 0)) {
      pages = recovered.pages;
      tokens = recovered.allTokens;
      usedOcr = true;
    }
  }

  const detectedTables = detectTablesFromTokens(tokens, {
    direction: options.forceRtl ? 'rtl' : 'auto',
    colGapNorm: options.colGapNorm ?? 0.025,
  });

  const warnings = buildPdfToOfficeWarnings({
    targetFormat,
    isLikelyScanned: inspected.isLikelyScanned && !usedOcr,
    hasGarbledEncoding: inspected.hasGarbledEncoding && !usedOcr,
    detectedTablesCount: detectedTables.length,
  });

  const stem = options.baseFileName.replace(/\.pdf$/i, '') || 'converted-document';
  const enc = new TextEncoder();

  if (targetFormat === 'word') {
    const docxBytes = buildDocxFromExtractedPages(pages, {
      forceRtl: options.forceRtl ?? pages.some((p) => p.hasArabic),
      docTitle: stem,
    });
    return {
      targetFormat,
      outputBytes: docxBytes,
      outputFileName: `${stem}.docx`,
      outputMimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      pageCount: inspected.pageCount,
      isLikelyScanned: inspected.isLikelyScanned,
      hasGarbledEncoding: inspected.hasGarbledEncoding,
      usedOcr,
      warnings,
      extractedPages: pages,
      detectedTables,
    };
  }

  if (targetFormat === 'excel') {
    const exportTables: PdfDetectedTable[] =
      detectedTables.length > 0
        ? detectedTables
        : [
            {
              id: 'fallback-lines',
              pageNumber: 1,
              titleAr: 'صفوف النص المستخرجة (لم يُكتشف جدول متعدد الأعمدة)',
              titleEn: 'Extracted Text Lines (No Multi-Column Table Detected)',
              isRtl: pages.some((p) => p.hasArabic),
              rows: [
                ['Page', 'Extracted Line'],
                ...pages.flatMap((p) =>
                  p.text
                    .split('\n')
                    .map((l) => l.trim())
                    .filter(Boolean)
                    .map((l) => [String(p.pageNumber), l])
                ),
              ],
            },
          ];
    const xlsxBytes = buildXlsxFromTables(exportTables);
    return {
      targetFormat,
      outputBytes: xlsxBytes,
      outputFileName: `${stem}.xlsx`,
      outputMimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      pageCount: inspected.pageCount,
      isLikelyScanned: inspected.isLikelyScanned,
      hasGarbledEncoding: inspected.hasGarbledEncoding,
      usedOcr,
      warnings,
      extractedPages: pages,
      detectedTables: exportTables,
    };
  }

  if (targetFormat === 'csv') {
    const matrix: string[][] =
      detectedTables.length > 0
        ? detectedTables.flatMap((tbl, idx) =>
            idx === 0 ? tbl.rows : [[`--- ${tbl.titleEn} ---`], ...tbl.rows]
          )
        : [
            ['Page', 'Text Line'],
            ...pages.flatMap((p) =>
              p.text
                .split('\n')
                .map((l) => l.trim())
                .filter(Boolean)
                .map((l) => [String(p.pageNumber), l])
            ),
          ];
    const csvString = serializeTableToCsv(matrix, true);
    return {
      targetFormat,
      outputBytes: enc.encode(csvString),
      outputFileName: `${stem}.csv`,
      outputMimeType: 'text/csv;charset=utf-8',
      pageCount: inspected.pageCount,
      isLikelyScanned: inspected.isLikelyScanned,
      hasGarbledEncoding: inspected.hasGarbledEncoding,
      usedOcr,
      warnings,
      extractedPages: pages,
      detectedTables:
        detectedTables.length > 0
          ? detectedTables
          : [
              {
                id: 'csv-fallback',
                pageNumber: 1,
                titleAr: 'جدول CSV مستخرج',
                titleEn: 'Extracted CSV Matrix',
                isRtl: pages.some((p) => p.hasArabic),
                rows: matrix,
              },
            ],
    };
  }

  if (targetFormat === 'powerpoint') {
    const pageImagesDataUrls: Record<number, string> = {};
    if (options.pptxMode === 'visual-slides') {
      for (const p of pages) {
        try {
          const rendered = await renderPdfPageForEditor(pdfBytes.slice(), p.pageNumber, 1280);
          pageImagesDataUrls[p.pageNumber] = rendered.imageDataUrl;
        } catch {
          // Graceful text fallback per slide if page raster fails
        }
      }
    }
    const pptxBytes = await buildPptxFromPdfPages(pages, {
      mode: options.pptxMode,
      pageImagesDataUrls,
      title: stem,
    });
    return {
      targetFormat,
      outputBytes: pptxBytes,
      outputFileName: `${stem}.pptx`,
      outputMimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      pageCount: inspected.pageCount,
      isLikelyScanned: inspected.isLikelyScanned,
      hasGarbledEncoding: inspected.hasGarbledEncoding,
      usedOcr,
      warnings,
      extractedPages: pages,
      detectedTables,
    };
  }

  // HTML export
  const htmlText = buildHtmlFromExtractedPages(pages, detectedTables, { title: stem });
  return {
    targetFormat: 'html',
    outputBytes: enc.encode(htmlText),
    outputFileName: `${stem}.html`,
    outputMimeType: 'text/html;charset=utf-8',
    pageCount: inspected.pageCount,
    isLikelyScanned: inspected.isLikelyScanned,
    hasGarbledEncoding: inspected.hasGarbledEncoding,
    usedOcr,
    warnings,
    extractedPages: pages,
    detectedTables,
    previewHtmlText: htmlText,
  };
}

/**
 * Generates a realistic Arabic + English multi-section PDF containing both paragraphs
 * AND an aligned multi-column financial table for instant testing of PDF -> Office conversions.
 */
export async function buildSamplePdfForOfficeBrowser(): Promise<File> {
  const doc = await PDFDocument.create();
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);

  const p1 = doc.addPage([595.28, 841.89]);

  try {
    const arStamp = await renderUnicodeTextStampToPng(
      'نموذج مستند PDF ثنائي اللغة لاختبار التحويل إلى Office',
      16,
      '#1E1B4B'
    );
    const png = await doc.embedPng(arStamp.pngBytes);
    const w = Math.min(500, arStamp.widthPt);
    const h = w * (arStamp.heightPt / Math.max(1, arStamp.widthPt));
    p1.drawImage(png, { x: 48, y: 760, width: w, height: h });
  } catch {
    // fallback silently
  }

  p1.drawText('STAGE P-7 EXECUTIVE SUMMARY & FINANCIAL BREAKDOWN', {
    x: 48,
    y: 722,
    size: 14,
    font: bold,
    color: rgb(0.12, 0.12, 0.25),
  });

  p1.drawText(
    'This structured PDF validates lossless table extraction and Office reconstruction across DOCX, XLSX, PPTX, CSV, and HTML.',
    { x: 48, y: 694, size: 10.5, font: regular, maxWidth: 495, lineHeight: 15 }
  );

  // Clean 4-column table grid
  const tableTop = 620;
  const cols = [48, 220, 340, 445];
  const rows = [
    ['Service Module', 'Quarter', 'Units', 'Total USD'],
    ['PDF Redact & Crypto', 'Q4-2026', '24', '4800'],
    ['Excel & CSV Engine', 'Q4-2026', '18', '3240'],
    ['PPTX Slide Builder', 'Q4-2026', '12', '2760'],
    ['HTML5 Accessibility', 'Q4-2026', '15', '1950'],
  ];

  rows.forEach((row, rIdx) => {
    const y = tableTop - rIdx * 30;
    const f = rIdx === 0 ? bold : regular;
    row.forEach((cell, cIdx) => {
      p1.drawText(cell, {
        x: cols[cIdx],
        y,
        size: 10.5,
        font: f,
        color: rIdx === 0 ? rgb(0.3, 0.1, 0.6) : rgb(0.1, 0.1, 0.15),
      });
    });
  });

  const saved = await doc.save({ useObjectStreams: false });
  return new File([new Uint8Array(saved)], 'sample-office-source.pdf', {
    type: 'application/pdf',
  });
}
