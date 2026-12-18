import {
  PDFDocument,
  clip,
  endPath,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  rgb,
} from 'pdf-lib';
import { buildZipArchive, type ZipEntryInput } from './zipArchive.ts';

export type PdfPageSizePreset = 'a4' | 'letter' | 'a5' | 'fit-image';
export type PdfPageOrientation = 'auto' | 'portrait' | 'landscape';
export type PdfMarginPreset = 'none' | 'narrow' | 'normal' | 'wide';
export type PdfImageFitMode = 'contain' | 'cover' | 'original';
export type PdfImageExportFormat = 'jpeg' | 'png';
export type PdfExportDpi = 72 | 150 | 300;

export interface ImageToPdfInputItem {
  id: string;
  fileName: string;
  mimeType: 'image/png' | 'image/jpeg';
  bytes: Uint8Array;
  widthPx: number;
  heightPx: number;
}

export interface ImagesToPdfOptions {
  pageSize: PdfPageSizePreset;
  orientation: PdfPageOrientation;
  margin: PdfMarginPreset;
  fitMode: PdfImageFitMode;
}

export interface ComputedImagePlacement {
  x: number;
  y: number;
  drawWidth: number;
  drawHeight: number;
  contentBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  needsClip: boolean;
}

export interface PdfConvertedImageEntry {
  name: string;
  bytes: Uint8Array;
}

const STANDARD_PAGE_PT: Record<Exclude<PdfPageSizePreset, 'fit-image'>, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
  a5: [419.53, 595.28],
};

const MARGIN_PT_MAP: Record<PdfMarginPreset, number> = {
  none: 0,
  narrow: 18,
  normal: 36,
  wide: 54,
};

export function getMarginPoints(preset: PdfMarginPreset): number {
  return MARGIN_PT_MAP[preset] ?? 0;
}

export function reorderImageToPdfItems<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items;
  }
  const copy = items.slice();
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export function computePageBoxPoints(
  preset: PdfPageSizePreset,
  orientation: PdfPageOrientation,
  imgWidthPx: number,
  imgHeightPx: number
): { widthPt: number; heightPt: number } {
  const safeW = Math.max(1, imgWidthPx);
  const safeH = Math.max(1, imgHeightPx);

  if (preset === 'fit-image') {
    // Convert standard 96 DPI display pixels to PDF points (72 pt/inch) with sensible bounds
    const scalePt = 72 / 96;
    const widthPt = Math.max(72, Math.round(safeW * scalePt * 100) / 100);
    const heightPt = Math.max(72, Math.round(safeH * scalePt * 100) / 100);
    return { widthPt, heightPt };
  }

  const [baseShort, baseLong] = STANDARD_PAGE_PT[preset];
  const resolvedOrientation =
    orientation === 'auto' ? (safeW > safeH ? 'landscape' : 'portrait') : orientation;

  return resolvedOrientation === 'landscape'
    ? { widthPt: baseLong, heightPt: baseShort }
    : { widthPt: baseShort, heightPt: baseLong };
}

export function computeImagePlacementRect(
  pageWidthPt: number,
  pageHeightPt: number,
  marginPt: number,
  imgWidthPx: number,
  imgHeightPx: number,
  fitMode: PdfImageFitMode
): ComputedImagePlacement {
  const safeW = Math.max(1, imgWidthPx);
  const safeH = Math.max(1, imgHeightPx);
  const effectiveMargin = Math.min(
    Math.max(0, marginPt),
    Math.max(0, Math.min(pageWidthPt, pageHeightPt) * 0.4)
  );

  const boxX = effectiveMargin;
  const boxY = effectiveMargin;
  const boxW = Math.max(1, pageWidthPt - effectiveMargin * 2);
  const boxH = Math.max(1, pageHeightPt - effectiveMargin * 2);

  let drawWidth = boxW;
  let drawHeight = boxH;
  let needsClip = false;

  if (fitMode === 'contain') {
    const scale = Math.min(boxW / safeW, boxH / safeH);
    drawWidth = safeW * scale;
    drawHeight = safeH * scale;
  } else if (fitMode === 'cover') {
    const scale = Math.max(boxW / safeW, boxH / safeH);
    drawWidth = safeW * scale;
    drawHeight = safeH * scale;
    needsClip = drawWidth > boxW + 0.2 || drawHeight > boxH + 0.2;
  } else {
    // 'original': place at 96->72pt native scale, shrunk proportionally only if exceeding content box
    const nativeW = safeW * (72 / 96);
    const nativeH = safeH * (72 / 96);
    const fitDown = Math.min(1, boxW / nativeW, boxH / nativeH);
    drawWidth = nativeW * fitDown;
    drawHeight = nativeH * fitDown;
  }

  const x = boxX + (boxW - drawWidth) / 2;
  const y = boxY + (boxH - drawHeight) / 2;

  return {
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
    drawWidth: Math.round(drawWidth * 100) / 100,
    drawHeight: Math.round(drawHeight * 100) / 100,
    contentBox: {
      x: boxX,
      y: boxY,
      width: boxW,
      height: boxH,
    },
    needsClip,
  };
}

export async function buildPdfFromImages(
  items: ImageToPdfInputItem[],
  options: ImagesToPdfOptions
): Promise<Uint8Array> {
  if (items.length === 0) {
    throw new Error('أضف صورة واحدة على الأقل لبناء ملف PDF / Add at least one image to build a PDF.');
  }

  const pdfDoc = await PDFDocument.create();
  const marginPt = options.pageSize === 'fit-image' ? 0 : getMarginPoints(options.margin);

  for (const item of items) {
    const embedded =
      item.mimeType === 'image/jpeg'
        ? await pdfDoc.embedJpg(item.bytes)
        : await pdfDoc.embedPng(item.bytes);

    const imgWidthPx = item.widthPx > 0 ? item.widthPx : embedded.width;
    const imgHeightPx = item.heightPx > 0 ? item.heightPx : embedded.height;

    const { widthPt, heightPt } = computePageBoxPoints(
      options.pageSize,
      options.orientation,
      imgWidthPx,
      imgHeightPx
    );

    const page = pdfDoc.addPage([widthPt, heightPt]);
    page.drawRectangle({
      x: 0,
      y: 0,
      width: widthPt,
      height: heightPt,
      color: rgb(1, 1, 1),
    });

    const placement = computeImagePlacementRect(
      widthPt,
      heightPt,
      marginPt,
      imgWidthPx,
      imgHeightPx,
      options.pageSize === 'fit-image' ? 'contain' : options.fitMode
    );

    if (placement.needsClip) {
      page.pushOperators(
        pushGraphicsState(),
        rectangle(
          placement.contentBox.x,
          placement.contentBox.y,
          placement.contentBox.width,
          placement.contentBox.height
        ),
        clip(),
        endPath()
      );
      page.drawImage(embedded, {
        x: placement.x,
        y: placement.y,
        width: placement.drawWidth,
        height: placement.drawHeight,
      });
      page.pushOperators(popGraphicsState());
    } else {
      page.drawImage(embedded, {
        x: placement.x,
        y: placement.y,
        width: placement.drawWidth,
        height: placement.drawHeight,
      });
    }
  }

  return await pdfDoc.save();
}

export function computePdfRenderDimensionsForDpi(
  widthPt: number,
  heightPt: number,
  dpi: PdfExportDpi,
  maxSidePx = 4400
): {
  scale: number;
  widthPx: number;
  heightPx: number;
  effectiveDpi: number;
  clamped: boolean;
} {
  const safeW = Math.max(1, widthPt);
  const safeH = Math.max(1, heightPt);
  const desiredScale = dpi / 72;
  const rawW = safeW * desiredScale;
  const rawH = safeH * desiredScale;
  const longestRaw = Math.max(rawW, rawH);

  if (longestRaw <= maxSidePx) {
    return {
      scale: desiredScale,
      widthPx: Math.max(1, Math.round(rawW)),
      heightPx: Math.max(1, Math.round(rawH)),
      effectiveDpi: dpi,
      clamped: false,
    };
  }

  const ratio = maxSidePx / longestRaw;
  const clampedScale = desiredScale * ratio;
  return {
    scale: clampedScale,
    widthPx: Math.max(1, Math.round(safeW * clampedScale)),
    heightPx: Math.max(1, Math.round(safeH * clampedScale)),
    effectiveDpi: Math.round(dpi * ratio),
    clamped: true,
  };
}

export function buildPdfPageImageFilename(
  baseName: string,
  oneBasedPage: number,
  totalPages: number,
  format: PdfImageExportFormat
): string {
  const safeBase =
    baseName
      .replace(/\.pdf$/i, '')
      .replace(/[^a-zA-Z0-9\u0600-\u06FF._-]/g, '-') || 'document';
  const padLen = Math.max(2, String(Math.max(1, totalPages)).length);
  const num = String(Math.max(1, oneBasedPage)).padStart(padLen, '0');
  const ext = format === 'png' ? 'png' : 'jpg';
  return `${safeBase}-page-${num}.${ext}`;
}

export function packageConvertedImagesToZip(files: PdfConvertedImageEntry[]): Uint8Array {
  const entries: ZipEntryInput[] = files.map((f) => ({
    name: f.name,
    data: f.bytes,
  }));
  return buildZipArchive(entries);
}
