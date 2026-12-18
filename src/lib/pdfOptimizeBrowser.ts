import { renderPdfPagesToImages } from './pdfToImagesBrowser.ts';
import { buildPdfFromImages, type ImageToPdfInputItem } from './pdfImagesEngine.ts';
import {
  optimizeAndOrganizePdf,
  type PdfCompressionLevel,
  type PdfOptimizationReport,
  type PdfOptimizeOptions,
  type PdfStampRasterPayload,
} from './pdfOptimizeEngine.ts';
import { inspectPdfDocument } from './pdfPagesEngine.ts';

/**
 * Renders any Unicode/Arabic RTL string onto a crisp transparent high-DPI PNG
 * stamp so Arabic watermarks, page numbers, and headers/footers embed cleanly into PDF.
 */
export async function renderUnicodeTextStampToPng(
  text: string,
  fontSizePt: number,
  colorHex: string
): Promise<PdfStampRasterPayload> {
  const scale = 3; // 216 DPI crisp raster for PDF pt units
  const pxSize = fontSizePt * scale;
  const fontSpec = `700 ${pxSize}px "IBM Plex Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif`;

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) {
    throw new Error('تعذر إنشاء Canvas لتصيير النص العربي / Canvas unavailable.');
  }
  mctx.font = fontSpec;
  const metrics = mctx.measureText(text);
  const padX = 12 * scale;
  const padY = 8 * scale;
  const canvasW = Math.max(16, Math.ceil(metrics.width + padX * 2));
  const canvasH = Math.max(16, Math.ceil(pxSize * 1.45 + padY * 2));

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر رسم الطابع النصي / Canvas 2D unavailable.');
  }

  ctx.clearRect(0, 0, canvasW, canvasH);
  ctx.font = fontSpec;
  ctx.fillStyle = colorHex;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(text, canvasW / 2, canvasH / 2);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed generating PNG text stamp'))),
      'image/png'
    );
  });

  return {
    pngBytes: new Uint8Array(await blob.arrayBuffer()),
    widthPt: canvasW / scale,
    heightPt: canvasH / scale,
  };
}

/**
 * Runs complete Stage P-3 PDF optimization & organization in-browser:
 * 1. Applies structural recovery, form flattening, blank page removal, margin cropping,
 *    page numbering, headers/footers, and watermarks using pdf-lib (+ Arabic RTL PNG stamps).
 * 2. When compression level is 'balanced' or 'strong', also offers genuine JPEG page
 *    re-distillation at controlled DPI/quality and returns whichever yields real size savings
 *    (or clearly reports honest before/after bytes without fabricated promises).
 */
export async function runPdfCompressionAndOrganizeBrowser(options: {
  sourceBytes: Uint8Array;
  baseName: string;
  compressionLevel: PdfCompressionLevel;
  optimizeOptions: PdfOptimizeOptions;
  onPhase?: (messageAr: string, messageEn: string) => void;
}): Promise<{
  bytes: Uint8Array;
  report: PdfOptimizationReport;
  usedRasterRecompression: boolean;
}> {
  const { sourceBytes, baseName, compressionLevel, optimizeOptions, onPhase } = options;

  onPhase?.(
    'جارٍ تحليل البنية، تنظيف الصفحات الفارغة، وتطبيق التحسينات...',
    'Analyzing PDF structure, cleaning blank pages, and applying enhancements...'
  );

  const structuralResult = await optimizeAndOrganizePdf(sourceBytes, {
    ...optimizeOptions,
    renderUnicodeStamp: renderUnicodeTextStampToPng,
  });

  if (compressionLevel === 'structural') {
    return {
      bytes: structuralResult.bytes,
      report: structuralResult.report,
      usedRasterRecompression: false,
    };
  }

  // Balanced (150 DPI, JPEG 0.78) or Strong (72 DPI, JPEG 0.58) image-stream re-distillation
  onPhase?.(
    'جارٍ إعادة ضغط الصور والصفحات للوصول إلى حجم أقل...',
    'Re-compressing heavy image pages at calibrated resolution and JPEG quality...'
  );

  const inspected = await inspectPdfDocument(
    structuralResult.bytes,
    baseName,
    `opt-${Date.now()}`
  );
  const pageIndices = inspected.pages.map((_, idx) => idx);
  const targetDpi = compressionLevel === 'balanced' ? 150 : 72;
  const targetQuality = compressionLevel === 'balanced' ? 0.78 : 0.58;

  const renderedPages = await renderPdfPagesToImages({
    pdfBytes: structuralResult.bytes,
    baseName,
    pageIndices,
    format: 'jpeg',
    dpi: targetDpi,
    jpegQuality: targetQuality,
  });

  try {
    const imgInputs: ImageToPdfInputItem[] = renderedPages.map((pg, idx) => ({
      id: `repack-${idx}`,
      fileName: pg.fileName,
      mimeType: 'image/jpeg',
      bytes: pg.bytes,
      widthPx: pg.widthPx,
      heightPx: pg.heightPx,
    }));

    const recompressedBytes = await buildPdfFromImages(imgInputs, {
      pageSize: 'fit-image',
      orientation: 'auto',
      margin: 'none',
      fitMode: 'contain',
    });

    // If structural result is already smaller (common for tiny vector-only text PDFs),
    // honestly keep the smaller structural file instead of inflating file size!
    if (recompressedBytes.byteLength >= structuralResult.bytes.byteLength) {
      return {
        bytes: structuralResult.bytes,
        report: structuralResult.report,
        usedRasterRecompression: false,
      };
    }

    const origBytes = sourceBytes.byteLength;
    const outBytes = recompressedBytes.byteLength;
    const savedBytes = origBytes - outBytes;
    const savedPercent = origBytes > 0 ? Math.round((savedBytes / origBytes) * 1000) / 10 : 0;

    return {
      bytes: recompressedBytes,
      report: {
        ...structuralResult.report,
        outputBytes: outBytes,
        savedBytes,
        savedPercent,
      },
      usedRasterRecompression: true,
    };
  } finally {
    for (const pg of renderedPages) {
      URL.revokeObjectURL(pg.previewUrl);
    }
  }
}
