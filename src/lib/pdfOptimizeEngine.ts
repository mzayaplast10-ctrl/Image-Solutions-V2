import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFRawStream,
  PDFRef,
  PDFStream,
  StandardFonts,
  degrees,
  rgb,
} from 'pdf-lib';

export type PdfCompressionLevel = 'structural' | 'balanced' | 'strong';

export type PdfStampPosition =
  | 'bottom-center'
  | 'bottom-right'
  | 'bottom-left'
  | 'top-center'
  | 'top-right'
  | 'top-left';

export interface PdfMarginCropSpec {
  topPt: number;
  rightPt: number;
  bottomPt: number;
  leftPt: number;
}

export interface PdfPageNumberOptions {
  enabled: boolean;
  position: PdfStampPosition;
  template: string; // e.g. "{n} / {total}" or "Page {n} of {total}"
  startPage: number; // 1-based page to start numbering from
  fontSize: number;
  colorHex: string;
}

export interface PdfHeaderFooterOptions {
  enabled: boolean;
  headerText: string;
  footerText: string;
  fontSize: number;
  colorHex: string;
}

export interface PdfWatermarkOptions {
  enabled: boolean;
  kind: 'text' | 'image';
  text: string;
  fontSize: number;
  colorHex: string;
  opacity: number; // 0.05 .. 1
  angleDeg: number; // e.g. -35
  tiled: boolean;
  imageBytes?: Uint8Array;
  imageMimeType?: 'image/png' | 'image/jpeg';
  imageWidthFraction?: number; // fraction of page width (0.1 .. 0.8)
}

export interface PdfStampRasterPayload {
  pngBytes: Uint8Array;
  widthPt: number;
  heightPt: number;
}

export interface PdfOptimizeOptions {
  removeBlankPages: boolean;
  flattenForms: boolean;
  repairStructure: boolean;
  marginCrop: PdfMarginCropSpec;
  pageNumbers: PdfPageNumberOptions;
  headerFooter: PdfHeaderFooterOptions;
  watermark: PdfWatermarkOptions;
  /**
   * Optional browser-provided rasterizer for non-WinAnsi (e.g. Arabic) strings so text stamps
   * render crisply with proper RTL shaping without WinAnsi encoding errors.
   */
  renderUnicodeStamp?: (
    text: string,
    fontSizePt: number,
    colorHex: string
  ) => Promise<PdfStampRasterPayload>;
}

export interface PdfOptimizationReport {
  originalBytes: number;
  outputBytes: number;
  savedBytes: number;
  savedPercent: number;
  originalPageCount: number;
  outputPageCount: number;
  removedBlankPageNumbers: number[]; // 1-based pages detected as empty
  flattenedFieldCount: number;
  repairedModeUsed: boolean;
  croppedPagesCount: number;
}

export function hexToPdfRgb(hex: string) {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return rgb(0.15, 0.15, 0.15);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  return rgb(r, g, b);
}

export function mmToPdfPoints(mm: number): number {
  return Math.max(0, Math.round(((mm * 72) / 25.4) * 100) / 100);
}

export function isWinAnsiSafe(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code > 0xff && code !== 0x20ac) {
      return false;
    }
  }
  return true;
}

/**
 * Loads a PDF robustly. If strict loading fails on minor structural corruption,
 * falls back to lenient loading (`throwOnInvalidObject: false`) when repair is allowed.
 */
export async function loadPdfResilient(
  bytes: Uint8Array,
  allowRepair = true
): Promise<{ doc: PDFDocument; repairedModeUsed: boolean }> {
  try {
    const doc = await PDFDocument.load(bytes, {
      ignoreEncryption: false,
      updateMetadata: false,
    });
    return { doc, repairedModeUsed: false };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('encrypt')) {
      throw new Error(
        'الملف محمي بكلمة مرور أو مشفر؛ لا يمكن معالجته قبل فك القفل في المرحلة P-6 / Encrypted PDF cannot be optimized without password unlock.'
      );
    }
    if (!allowRepair) {
      throw err;
    }
    const doc = await PDFDocument.load(bytes, {
      ignoreEncryption: false,
      throwOnInvalidObject: false,
      updateMetadata: false,
    });
    return { doc, repairedModeUsed: true };
  }
}

function readStreamBytesSafe(streamObj: PDFStream): Uint8Array | null {
  try {
    if (streamObj instanceof PDFRawStream) {
      return streamObj.contents;
    }
    return streamObj.getContents();
  } catch {
    return null;
  }
}

/**
 * Structurally detects whether a PDF page has no visual drawing/text/XObject content.
 * Conservative by design: returns true ONLY when XObjects/Annotations are absent and
 * decoded or raw content streams contain no text/path painting operators.
 */
export function isPdfPageStructurallyBlank(doc: PDFDocument, zeroBasedIndex: number): boolean {
  const page = doc.getPage(zeroBasedIndex);

  // Check if page has visible annotations
  const annots = page.node.lookupMaybe(PDFName.of('Annots'), PDFArray);
  if (annots && annots.size() > 0) {
    return false;
  }

  // Check if XObjects (images or form templates) are attached in Resources
  const resources = page.node.Resources();
  if (resources) {
    const xObjects = resources.lookupMaybe(PDFName.of('XObject'), PDFDict);
    if (xObjects && xObjects.keys().length > 0) {
      // Any XObject entry suggests visual media or template exists
      return false;
    }
  }

  const contentsEntry = page.node.get(PDFName.of('Contents'));
  if (!contentsEntry) {
    return true;
  }

  const streams: PDFStream[] = [];
  const lookedUp = doc.context.lookup(contentsEntry);
  if (lookedUp instanceof PDFArray) {
    for (let i = 0; i < lookedUp.size(); i += 1) {
      const item = doc.context.lookup(lookedUp.get(i));
      if (item instanceof PDFStream) streams.push(item);
    }
  } else if (lookedUp instanceof PDFStream) {
    streams.push(lookedUp);
  } else if (contentsEntry instanceof PDFRef) {
    const refObj = doc.context.lookup(contentsEntry);
    if (refObj instanceof PDFStream) streams.push(refObj);
  }

  if (streams.length === 0) {
    return true;
  }

  let totalRawSize = 0;
  let joinedAscii = '';
  for (const s of streams) {
    const raw = readStreamBytesSafe(s);
    if (!raw) return false;
    totalRawSize += raw.byteLength;
    // If stream is compressed FlateDecode with meaningful payload (> 18 bytes), treat conservatively as non-blank
    // unless raw uncompressed ASCII explicitly shows empty graphics/whitespace only.
    const filter = s.dict.get(PDFName.of('Filter'));
    if (filter && raw.byteLength > 18) {
      return false;
    }
    if (!filter) {
      joinedAscii += Buffer.from(raw).toString('latin1') + '\n';
    }
  }

  if (totalRawSize === 0) return true;

  const trimmed = joinedAscii.trim();
  if (!trimmed) return true;

  // Check for any actual PDF painting/text operators (Tj, TJ, Do, S, s, f, F, B, b, sh)
  const hasVisiblePaintOp = /\b(Tj|TJ|Do|sh|f|F|f\*|B|B\*|b|b\*|S|s)\b|['"]/.test(trimmed);
  return !hasVisiblePaintOp;
}

export function detectBlankPageNumbers(doc: PDFDocument): number[] {
  const blanks: number[] = [];
  const count = doc.getPageCount();
  for (let i = 0; i < count; i += 1) {
    if (isPdfPageStructurallyBlank(doc, i)) {
      blanks.push(i + 1);
    }
  }
  return blanks;
}

export function computeCroppedPageBox(
  mediaBox: { x: number; y: number; width: number; height: number },
  crop: PdfMarginCropSpec
): { x: number; y: number; width: number; height: number } | null {
  const top = Math.max(0, crop.topPt);
  const right = Math.max(0, crop.rightPt);
  const bottom = Math.max(0, crop.bottomPt);
  const left = Math.max(0, crop.leftPt);

  if (top === 0 && right === 0 && bottom === 0 && left === 0) {
    return null;
  }

  const nextWidth = Math.max(36, mediaBox.width - left - right);
  const nextHeight = Math.max(36, mediaBox.height - top - bottom);
  const nextX = mediaBox.x + Math.min(left, Math.max(0, mediaBox.width - 36));
  const nextY = mediaBox.y + Math.min(bottom, Math.max(0, mediaBox.height - 36));

  return {
    x: Math.round(nextX * 100) / 100,
    y: Math.round(nextY * 100) / 100,
    width: Math.round(nextWidth * 100) / 100,
    height: Math.round(nextHeight * 100) / 100,
  };
}

function resolveStampCoords(
  box: { x: number; y: number; width: number; height: number },
  position: PdfStampPosition,
  stampWidth: number,
  stampHeight: number
): { x: number; y: number } {
  const padX = Math.min(28, box.width * 0.08);
  const padY = Math.min(20, box.height * 0.06);

  let x = box.x + (box.width - stampWidth) / 2;
  if (position.endsWith('left')) x = box.x + padX;
  else if (position.endsWith('right')) x = box.x + box.width - padX - stampWidth;

  let y = box.y + padY;
  if (position.startsWith('top')) y = box.y + box.height - padY - stampHeight;

  return { x, y };
}

export async function optimizeAndOrganizePdf(
  sourceBytes: Uint8Array,
  options: PdfOptimizeOptions
): Promise<{ bytes: Uint8Array; report: PdfOptimizationReport }> {
  const { doc, repairedModeUsed } = await loadPdfResilient(sourceBytes, options.repairStructure);
  const originalPageCount = doc.getPageCount();
  if (originalPageCount === 0) {
    throw new Error('ملف PDF لا يحتوي على أي صفحات / Source PDF has zero pages.');
  }

  // 1. Optional form field flattening before blank-page removal
  let flattenedFieldCount = 0;
  if (options.flattenForms) {
    try {
      const form = doc.getForm();
      const fields = form.getFields();
      flattenedFieldCount = fields.length;
      if (flattenedFieldCount > 0) {
        form.flatten();
      }
    } catch {
      // Document may not contain AcroForm dictionary
    }
  }

  // 2. Detect & optionally remove structurally blank pages (keep at least 1 page!)
  const detectedBlanks = detectBlankPageNumbers(doc);
  let removedBlankPageNumbers: number[] = [];
  if (options.removeBlankPages && detectedBlanks.length > 0 && detectedBlanks.length < originalPageCount) {
    removedBlankPageNumbers = detectedBlanks.slice();
    // Remove from highest index downward to preserve lower indices
    for (let i = removedBlankPageNumbers.length - 1; i >= 0; i -= 1) {
      doc.removePage(removedBlankPageNumbers[i] - 1);
    }
  }

  // 3. Re-copy into a fresh PDFDocument to strip dead objects / incremental revision bloat when repairing or compressing
  const cleanDoc = await PDFDocument.create();
  const pageCountAfterBlank = doc.getPageCount();
  const allIndices = Array.from({ length: pageCountAfterBlank }, (_, idx) => idx);
  const copiedPages = await cleanDoc.copyPages(doc, allIndices);
  for (const cp of copiedPages) {
    cleanDoc.addPage(cp);
  }

  const helvetica = await cleanDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await cleanDoc.embedFont(StandardFonts.HelveticaBold);

  // Cache embedded watermark image if image watermark is requested
  let embeddedWatermarkImg: Awaited<ReturnType<PDFDocument['embedPng']>> | null = null;
  if (options.watermark.enabled && options.watermark.kind === 'image' && options.watermark.imageBytes) {
    embeddedWatermarkImg =
      options.watermark.imageMimeType === 'image/jpeg'
        ? await cleanDoc.embedJpg(options.watermark.imageBytes)
        : await cleanDoc.embedPng(options.watermark.imageBytes);
  }

  const stampCache = new Map<string, { img: Awaited<ReturnType<PDFDocument['embedPng']>>; w: number; h: number }>();

  async function drawFlexibleText(
    page: ReturnType<PDFDocument['getPage']>,
    text: string,
    fontSize: number,
    colorHex: string,
    x: number,
    y: number,
    bold = false,
    opacity = 1,
    rotateDeg = 0,
    centeredAtPoint = false
  ) {
    const trimmed = text.trim();
    if (!trimmed) return;

    if (isWinAnsiSafe(trimmed)) {
      const font = bold ? helveticaBold : helvetica;
      const textWidth = font.widthOfTextAtSize(trimmed, fontSize);
      const drawX = centeredAtPoint ? x - textWidth / 2 : x;
      const drawY = centeredAtPoint ? y - fontSize / 2 : y;
      page.drawText(trimmed, {
        x: drawX,
        y: drawY,
        size: fontSize,
        font,
        color: hexToPdfRgb(colorHex),
        opacity,
        rotate: rotateDeg !== 0 ? degrees(rotateDeg) : undefined,
      });
      return;
    }

    if (options.renderUnicodeStamp) {
      const cacheKey = `${trimmed}::${fontSize}::${colorHex}`;
      let cached = stampCache.get(cacheKey);
      if (!cached) {
        const rendered = await options.renderUnicodeStamp(trimmed, fontSize, colorHex);
        const img = await cleanDoc.embedPng(rendered.pngBytes);
        cached = { img, w: rendered.widthPt, h: rendered.heightPt };
        stampCache.set(cacheKey, cached);
      }
      const drawX = centeredAtPoint ? x - cached.w / 2 : x;
      const drawY = centeredAtPoint ? y - cached.h / 2 : y;
      page.drawImage(cached.img, {
        x: drawX,
        y: drawY,
        width: cached.w,
        height: cached.h,
        opacity,
        rotate: rotateDeg !== 0 ? degrees(rotateDeg) : undefined,
      });
    }
  }

  async function measureFlexibleTextWidth(text: string, fontSize: number, colorHex: string, bold = false): Promise<number> {
    if (isWinAnsiSafe(text)) {
      return (bold ? helveticaBold : helvetica).widthOfTextAtSize(text, fontSize);
    }
    if (options.renderUnicodeStamp) {
      const cacheKey = `${text.trim()}::${fontSize}::${colorHex}`;
      let cached = stampCache.get(cacheKey);
      if (!cached) {
        const rendered = await options.renderUnicodeStamp(text.trim(), fontSize, colorHex);
        const img = await cleanDoc.embedPng(rendered.pngBytes);
        cached = { img, w: rendered.widthPt, h: rendered.heightPt };
        stampCache.set(cacheKey, cached);
      }
      return cached.w;
    }
    return text.length * fontSize * 0.55;
  }

  let croppedPagesCount = 0;
  const finalPages = cleanDoc.getPages();

  for (let i = 0; i < finalPages.length; i += 1) {
    const page = finalPages[i];
    const pageNum = i + 1;

    // 4. Margin Cropping (setCropBox + setMediaBox cleanly so viewers and printers match)
    const activeBoxRaw = page.getCropBox() ?? page.getMediaBox();
    const croppedBox = computeCroppedPageBox(activeBoxRaw, options.marginCrop);
    const effectiveBox = croppedBox ?? activeBoxRaw;

    if (croppedBox) {
      page.setCropBox(croppedBox.x, croppedBox.y, croppedBox.width, croppedBox.height);
      page.setMediaBox(croppedBox.x, croppedBox.y, croppedBox.width, croppedBox.height);
      croppedPagesCount += 1;
    }

    // 5. Header & Footer
    if (options.headerFooter.enabled) {
      const hfColor = options.headerFooter.colorHex || '#3F3F46';
      const hfSize = Math.max(8, Math.min(24, options.headerFooter.fontSize || 10));
      if (options.headerFooter.headerText.trim()) {
        const txt = options.headerFooter.headerText.trim();
        const w = await measureFlexibleTextWidth(txt, hfSize, hfColor);
        const { x, y } = resolveStampCoords(effectiveBox, 'top-center', w, hfSize);
        await drawFlexibleText(page, txt, hfSize, hfColor, x, y);
      }
      if (options.headerFooter.footerText.trim()) {
        const txt = options.headerFooter.footerText.trim();
        const w = await measureFlexibleTextWidth(txt, hfSize, hfColor);
        const { x, y } = resolveStampCoords(effectiveBox, 'bottom-center', w, hfSize);
        await drawFlexibleText(page, txt, hfSize, hfColor, x, y);
      }
    }

    // 6. Page Numbers
    if (options.pageNumbers.enabled && pageNum >= Math.max(1, options.pageNumbers.startPage)) {
      const total = finalPages.length;
      const renderedLabel = (options.pageNumbers.template || '{n} / {total}')
        .replace(/\{n\}/g, String(pageNum))
        .replace(/\{total\}/g, String(total));
      const numSize = Math.max(8, Math.min(28, options.pageNumbers.fontSize || 11));
      const numColor = options.pageNumbers.colorHex || '#18181B';
      const w = await measureFlexibleTextWidth(renderedLabel, numSize, numColor, true);
      const { x, y } = resolveStampCoords(effectiveBox, options.pageNumbers.position, w, numSize);
      await drawFlexibleText(page, renderedLabel, numSize, numColor, x, y, true);
    }

    // 7. Text or Image Watermark
    if (options.watermark.enabled) {
      const wmOpacity = Math.max(0.05, Math.min(1, options.watermark.opacity ?? 0.25));
      const wmAngle = options.watermark.angleDeg ?? -35;

      if (options.watermark.kind === 'image' && embeddedWatermarkImg) {
        const frac = Math.max(0.1, Math.min(0.85, options.watermark.imageWidthFraction ?? 0.38));
        const targetW = effectiveBox.width * frac;
        const aspect = embeddedWatermarkImg.height / Math.max(1, embeddedWatermarkImg.width);
        const targetH = targetW * aspect;
        page.drawImage(embeddedWatermarkImg, {
          x: effectiveBox.x + (effectiveBox.width - targetW) / 2,
          y: effectiveBox.y + (effectiveBox.height - targetH) / 2,
          width: targetW,
          height: targetH,
          opacity: wmOpacity,
          rotate: wmAngle !== 0 ? degrees(wmAngle) : undefined,
        });
      } else if (options.watermark.kind === 'text' && options.watermark.text.trim()) {
        const wmText = options.watermark.text.trim();
        const wmSize = Math.max(14, Math.min(84, options.watermark.fontSize || 34));
        const wmColor = options.watermark.colorHex || '#C209C1';

        if (options.watermark.tiled) {
          const cols = [0.25, 0.72];
          const rows = [0.22, 0.52, 0.8];
          for (const rx of cols) {
            for (const ry of rows) {
              await drawFlexibleText(
                page,
                wmText,
                Math.round(wmSize * 0.72),
                wmColor,
                effectiveBox.x + effectiveBox.width * rx,
                effectiveBox.y + effectiveBox.height * ry,
                true,
                wmOpacity,
                wmAngle,
                true
              );
            }
          }
        } else {
          await drawFlexibleText(
            page,
            wmText,
            wmSize,
            wmColor,
            effectiveBox.x + effectiveBox.width / 2,
            effectiveBox.y + effectiveBox.height / 2,
            true,
            wmOpacity,
            wmAngle,
            true
          );
        }
      }
    }
  }

  const outBytes = await cleanDoc.save({ useObjectStreams: true });
  const origSize = sourceBytes.byteLength;
  const outSize = outBytes.byteLength;
  const savedBytes = origSize - outSize;
  const savedPercent = origSize > 0 ? Math.round((savedBytes / origSize) * 1000) / 10 : 0;

  return {
    bytes: outBytes,
    report: {
      originalBytes: origSize,
      outputBytes: outSize,
      savedBytes,
      savedPercent,
      originalPageCount,
      outputPageCount: finalPages.length,
      removedBlankPageNumbers,
      flattenedFieldCount,
      repairedModeUsed,
      croppedPagesCount,
    },
  };
}
