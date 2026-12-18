import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  buildPdfPageImageFilename,
  computePdfRenderDimensionsForDpi,
  type ImageToPdfInputItem,
  type PdfExportDpi,
  type PdfImageExportFormat,
} from './pdfImagesEngine.ts';
import { loadImageFromFile } from './imageEngine.ts';

let workerReady = false;
function ensurePdfWorkerConfigured() {
  if (!workerReady && typeof window !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    workerReady = true;
  }
}

export interface RenderedPdfPageImage {
  pageIndex: number;
  oneBasedPage: number;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png';
  widthPx: number;
  heightPx: number;
  effectiveDpi: number;
  clamped: boolean;
  bytes: Uint8Array;
  previewUrl: string;
}

/**
 * Decodes any browser-supported image file (JPG, PNG, WebP, BMP, GIF, SVG, etc.)
 * into clean JPEG/PNG bytes + natural dimensions ready for pdf-lib embedding.
 */
export async function normalizeBrowserImageForPdf(
  file: File,
  id: string
): Promise<ImageToPdfInputItem & { previewUrl: string; fileSizeBytes: number }> {
  const loaded = await loadImageFromFile(file);
  const previewUrl = URL.createObjectURL(file);

  try {
    const rawMime = file.type.toLowerCase();
    // Preserve native JPEG bytes cleanly without lossy re-compression
    if (rawMime === 'image/jpeg' || rawMime === 'image/jpg' || /\.(jpe?g)$/i.test(file.name)) {
      const buf = new Uint8Array(await file.arrayBuffer());
      if (buf.byteLength > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
        return {
          id,
          fileName: file.name,
          mimeType: 'image/jpeg',
          bytes: buf,
          widthPx: loaded.width,
          heightPx: loaded.height,
          previewUrl,
          fileSizeBytes: file.size,
        };
      }
    }

    // Preserve clean PNG bytes when already PNG
    if (rawMime === 'image/png' || /\.png$/i.test(file.name)) {
      const buf = new Uint8Array(await file.arrayBuffer());
      if (buf.byteLength > 8 && buf[0] === 0x89 && buf[1] === 0x50) {
        return {
          id,
          fileName: file.name,
          mimeType: 'image/png',
          bytes: buf,
          widthPx: loaded.width,
          heightPx: loaded.height,
          previewUrl,
          fileSizeBytes: file.size,
        };
      }
    }

    // Normalize WebP, BMP, SVG, GIF, AVIF, etc. cleanly onto an offscreen canvas -> PNG
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, loaded.width);
    canvas.height = Math.max(1, loaded.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('تعذر إنشاء سياق رسم لتحويل الصورة / Failed to allocate 2D canvas.');
    }
    ctx.drawImage(loaded.image, 0, 0, canvas.width, canvas.height);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('فشل ترميز الصورة إلى PNG / Failed PNG encode.'))),
        'image/png'
      );
    });
    const bytes = new Uint8Array(await pngBlob.arrayBuffer());

    return {
      id,
      fileName: file.name,
      mimeType: 'image/png',
      bytes,
      widthPx: loaded.width,
      heightPx: loaded.height,
      previewUrl,
      fileSizeBytes: file.size,
    };
  } finally {
    URL.revokeObjectURL(loaded.objectUrl);
  }
}

/**
 * Renders selected 0-based PDF pages at requested DPI to JPG or PNG Uint8Array payloads.
 */
export async function renderPdfPagesToImages(options: {
  pdfBytes: Uint8Array;
  baseName: string;
  pageIndices: number[];
  format: PdfImageExportFormat;
  dpi: PdfExportDpi;
  jpegQuality?: number;
  signal?: AbortSignal;
  onProgress?: (completed: number, total: number, entry: RenderedPdfPageImage) => void;
}): Promise<RenderedPdfPageImage[]> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('PDF rasterization requires browser canvas.');
  }
  ensurePdfWorkerConfigured();

  const {
    pdfBytes,
    baseName,
    pageIndices,
    format,
    dpi,
    jpegQuality = 0.9,
    signal,
    onProgress,
  } = options;

  const dataCopy = pdfBytes.slice();
  const loadingTask = pdfjsLib.getDocument({ data: dataCopy });
  const pdfDoc = await loadingTask.promise;
  const totalDocPages = pdfDoc.numPages;
  const mimeType: 'image/jpeg' | 'image/png' = format === 'png' ? 'image/png' : 'image/jpeg';
  const results: RenderedPdfPageImage[] = [];

  try {
    const validIndices = pageIndices.filter((idx) => idx >= 0 && idx < totalDocPages);
    for (let pos = 0; pos < validIndices.length; pos += 1) {
      if (signal?.aborted) break;

      const zeroIdx = validIndices[pos];
      const oneBasedPage = zeroIdx + 1;
      const page = await pdfDoc.getPage(oneBasedPage);
      const baseViewport = page.getViewport({ scale: 1 });
      const dimInfo = computePdfRenderDimensionsForDpi(
        baseViewport.width,
        baseViewport.height,
        dpi
      );
      const viewport = page.getViewport({ scale: dimInfo.scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        page.cleanup();
        throw new Error('تعذر تهيئة Canvas لتصيير صفحة PDF / Could not initialize 2D canvas.');
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('تعذر تصدير الصورة من الصفحة / Canvas export failed.'))),
          mimeType,
          format === 'jpeg' ? jpegQuality : undefined
        );
      });

      const outBytes = new Uint8Array(await blob.arrayBuffer());
      const previewUrl = URL.createObjectURL(blob);
      const fileName = buildPdfPageImageFilename(baseName, oneBasedPage, totalDocPages, format);

      const entry: RenderedPdfPageImage = {
        pageIndex: zeroIdx,
        oneBasedPage,
        fileName,
        mimeType,
        widthPx: canvas.width,
        heightPx: canvas.height,
        effectiveDpi: dimInfo.effectiveDpi,
        clamped: dimInfo.clamped,
        bytes: outBytes,
        previewUrl,
      };
      results.push(entry);
      onProgress?.(pos + 1, validIndices.length, entry);
      page.cleanup();
    }
    return results;
  } finally {
    await pdfDoc.cleanup().catch(() => {});
    await loadingTask.destroy().catch(() => {});
  }
}
