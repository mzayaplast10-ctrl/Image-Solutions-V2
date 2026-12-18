import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

let workerConfigured = false;

function ensurePdfWorkerConfigured() {
  if (!workerConfigured && typeof window !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    workerConfigured = true;
  }
}

/**
 * Renders visual page thumbnails (0-indexed) for a PDF byte buffer onto offscreen canvas.
 * Safely releases PDF.js resources once finished.
 */
export async function renderPdfThumbnails(
  bytes: Uint8Array,
  options: {
    targetWidthPx?: number;
    onPageRendered: (zeroBasedIndex: number, dataUrl: string) => void;
    signal?: AbortSignal;
  }
): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  ensurePdfWorkerConfigured();

  const targetWidthPx = options.targetWidthPx ?? 240;
  // Pass a copy so PDF.js worker transfer never detaches the caller's Uint8Array!
  const dataCopy = bytes.slice();
  const loadingTask = pdfjsLib.getDocument({ data: dataCopy });
  const pdfDoc = await loadingTask.promise;

  try {
    for (let pageNumber = 1; pageNumber <= pdfDoc.numPages; pageNumber += 1) {
      if (options.signal?.aborted) break;

      const page = await pdfDoc.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.max(0.2, Math.min(2, targetWidthPx / Math.max(1, baseViewport.width)));
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');

      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        options.onPageRendered(pageNumber - 1, dataUrl);
      }

      page.cleanup();
    }
  } finally {
    await pdfDoc.cleanup().catch(() => {});
    await loadingTask.destroy().catch(() => {});
  }
}
