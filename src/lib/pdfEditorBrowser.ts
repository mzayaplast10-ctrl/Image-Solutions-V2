import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { renderUnicodeTextStampToPng } from './pdfOptimizeBrowser.ts';
import { repairCorruptPdfTokenText } from './pdfExtractEngine.ts';

let workerConfigured = false;

function ensurePdfWorkerConfigured() {
  if (!workerConfigured && typeof window !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    workerConfigured = true;
  }
}

export interface PdfExtractedTextSpan {
  id: string;
  str: string;
  /** Normalized 0..1 coordinates from top-left of page */
  x: number;
  y: number;
  width: number;
  height: number;
  fontSizeNorm: number;
}

export interface RenderedPdfEditorPage {
  pageNumber: number;
  pageCount: number;
  imageDataUrl: string;
  widthPx: number;
  heightPx: number;
  pageWidthPt: number;
  pageHeightPt: number;
  textSpans: PdfExtractedTextSpan[];
  hasSelectableText: boolean;
}

/**
 * Renders a single PDF page onto an offscreen high-DPI canvas and extracts
 * positioned selectable text spans via PDF.js without detaching caller buffers.
 */
export async function renderPdfPageForEditor(
  pdfBytes: Uint8Array,
  pageNumber: number,
  targetDisplayWidthPx = 860
): Promise<RenderedPdfEditorPage> {
  ensurePdfWorkerConfigured();

  const dataCopy = pdfBytes.slice();
  const loadingTask = pdfjsLib.getDocument({ data: dataCopy });
  const pdfDoc = await loadingTask.promise;

  try {
    const safePageNum = Math.max(1, Math.min(pdfDoc.numPages, pageNumber));
    const page = await pdfDoc.getPage(safePageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const renderScale = Math.max(0.8, Math.min(2.6, (targetDisplayWidthPx * 1.5) / Math.max(1, baseViewport.width)));
    const viewport = page.getViewport({ scale: renderScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('تعذر تهيئة Canvas لعرض صفحة PDF / Canvas 2D unavailable.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    const imageDataUrl = canvas.toDataURL('image/png');

    // Extract positioned selectable text items mapped cleanly to 0..1 page space
    const textContent = await page.getTextContent();
    const textSpans: PdfExtractedTextSpan[] = [];
    let nonEmptyChars = 0;

    for (let i = 0; i < textContent.items.length; i += 1) {
      const item = textContent.items[i] as {
        str?: string;
        transform?: number[];
        width?: number;
        height?: number;
      };
      if (!item || typeof item.str !== 'string' || !item.str.trim() || !Array.isArray(item.transform)) {
        continue;
      }
      nonEmptyChars += item.str.trim().length;

      const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
      const fontHeightPx = Math.max(8, Math.hypot(tx[2], tx[3]) || Math.abs(tx[0]) || 12);
      const rawWidthPx = Math.max(6, (item.width ?? 0) * renderScale);
      const xLeftPx = tx[4];
      // PDF baseline sits at tx[5], top sits ~0.88em above baseline
      const yTopPx = tx[5] - fontHeightPx * 0.88;

      const nx = Math.max(0, Math.min(0.98, xLeftPx / canvas.width));
      const ny = Math.max(0, Math.min(0.98, yTopPx / canvas.height));
      const nw = Math.max(0.015, Math.min(1 - nx, rawWidthPx / canvas.width));
      const nh = Math.max(0.014, Math.min(1 - ny, (fontHeightPx * 1.18) / canvas.height));

      const cleanedText = repairCorruptPdfTokenText(item.str).text;

      textSpans.push({
        id: `span-${safePageNum}-${i}`,
        str: cleanedText,
        x: nx,
        y: ny,
        width: nw,
        height: nh,
        fontSizeNorm: fontHeightPx / canvas.height,
      });
    }

    page.cleanup();

    return {
      pageNumber: safePageNum,
      pageCount: pdfDoc.numPages,
      imageDataUrl,
      widthPx: canvas.width,
      heightPx: canvas.height,
      pageWidthPt: baseViewport.width,
      pageHeightPt: baseViewport.height,
      textSpans,
      hasSelectableText: nonEmptyChars > 0,
    };
  } finally {
    await pdfDoc.cleanup().catch(() => {});
    await loadingTask.destroy().catch(() => {});
  }
}

/**
 * Reads an image File (PNG/JPG/WebP/SVG) into a clean PNG DataURL suitable for PDF embedding.
 */
export async function readImageFileAsPngDataUrl(file: File): Promise<{
  dataUrl: string;
  aspectRatio: number;
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر قراءة ملف الصورة المختار. / Failed reading image file.'));
      el.src = objectUrl;
    });

    const maxSide = 1400;
    const scale = Math.min(1, maxSide / Math.max(1, img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas unavailable.');
    }
    ctx.drawImage(img, 0, 0, w, h);
    return {
      dataUrl: canvas.toDataURL('image/png'),
      aspectRatio: w / Math.max(1, h),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Generates an interactive 2-page sample PDF containing selectable English & Arabic text,
 * editable AcroForm inputs, and clean signature areas so any user can test Stage P-4 immediately.
 */
export async function buildSampleEditableContractPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);

  const p1 = doc.addPage([595.28, 841.89]);
  p1.drawRectangle({ x: 40, y: 745, width: 515, height: 64, color: rgb(0.96, 0.94, 1), borderColor: rgb(0.49, 0.23, 0.93), borderWidth: 1 });
  p1.drawText('PROJECT ACCEPTANCE & SIGN-OFF FORM', {
    x: 56,
    y: 780,
    size: 15,
    font: bold,
    color: rgb(0.24, 0.08, 0.56),
  });
  p1.drawText('Local Browser PDF Editor · Annotations, Forms & Electronic Signature Demo', {
    x: 56,
    y: 758,
    size: 10.5,
    font: regular,
    color: rgb(0.32, 0.34, 0.4),
  });

  // Crisp Arabic title block rendered as high-DPI stamp
  try {
    const arStamp = await renderUnicodeTextStampToPng('نموذج اعتماد المشروع والتوقيع الإلكتروني', 15, '#1E1B4B');
    const arImg = await doc.embedPng(arStamp.pngBytes);
    p1.drawImage(arImg, { x: 595.28 - 44 - arStamp.widthPt, y: 700, width: arStamp.widthPt, height: arStamp.heightPt });
  } catch {
    // Fallback cleanly if running outside full canvas environment
  }

  p1.drawText('1. Scope & Review Instructions (Selectable Text):', {
    x: 44,
    y: 660,
    size: 12,
    font: bold,
    color: rgb(0.09, 0.1, 0.15),
  });
  p1.drawText('Select this sentence to copy it or highlight/underline it directly on the page.', {
    x: 44,
    y: 638,
    size: 10.5,
    font: regular,
    color: rgb(0.24, 0.26, 0.32),
  });
  p1.drawText('Use the form inspector to update fields below, add sticky notes, draw arrows, or sign.', {
    x: 44,
    y: 620,
    size: 10.5,
    font: regular,
    color: rgb(0.24, 0.26, 0.32),
  });

  const form = doc.getForm();

  p1.drawText('Signer Full Name:', { x: 44, y: 566, size: 10.5, font: bold, color: rgb(0.15, 0.16, 0.22) });
  const nameField = form.createTextField('signer.fullName');
  nameField.setText('Tariq Al-Khatib');
  nameField.addToPage(p1, {
    x: 185,
    y: 556,
    width: 340,
    height: 26,
    borderColor: rgb(0.49, 0.23, 0.93),
    borderWidth: 1,
    backgroundColor: rgb(0.98, 0.98, 1),
  });

  p1.drawText('Department / Track:', { x: 44, y: 520, size: 10.5, font: bold, color: rgb(0.15, 0.16, 0.22) });
  const deptField = form.createDropdown('signer.department');
  deptField.setOptions(['Design & Media', 'Engineering', 'Operations', 'Legal Review']);
  deptField.select('Engineering');
  deptField.addToPage(p1, {
    x: 185,
    y: 510,
    width: 240,
    height: 26,
    borderColor: rgb(0.49, 0.23, 0.93),
    borderWidth: 1,
    backgroundColor: rgb(0.98, 0.98, 1),
  });

  const checkField = form.createCheckBox('signer.approved');
  checkField.addToPage(p1, {
    x: 44,
    y: 462,
    width: 18,
    height: 18,
    borderColor: rgb(0.3, 0.32, 0.4),
    borderWidth: 1.2,
  });
  p1.drawText('I confirm all specifications and review notes are accurate.', {
    x: 72,
    y: 466,
    size: 10.5,
    font: regular,
    color: rgb(0.15, 0.16, 0.22),
  });

  // Clean Signature Placement Zone
  p1.drawRectangle({
    x: 44,
    y: 120,
    width: 250,
    height: 92,
    borderColor: rgb(0.55, 0.58, 0.65),
    borderWidth: 1,
    borderDashArray: [4, 3],
    color: rgb(0.98, 0.98, 0.99),
  });
  p1.drawText('Signature Placement Box', {
    x: 56,
    y: 192,
    size: 9.5,
    font: bold,
    color: rgb(0.45, 0.47, 0.54),
  });

  // Page 2: Appendix
  const p2 = doc.addPage([595.28, 841.89]);
  p2.drawText('Page 2 · Attachments, Logos & Stamp Appendix', {
    x: 44,
    y: 775,
    size: 14,
    font: bold,
    color: rgb(0.12, 0.14, 0.2),
  });
  p2.drawText('Add brand stamps, arrows, callout boxes, or new interactive form widgets below.', {
    x: 44,
    y: 750,
    size: 10.5,
    font: regular,
    color: rgb(0.35, 0.38, 0.44),
  });
  p2.drawRectangle({
    x: 44,
    y: 420,
    width: 507,
    height: 290,
    borderColor: rgb(0.84, 0.86, 0.9),
    borderWidth: 1,
    color: rgb(0.99, 0.99, 1),
  });

  return await doc.save();
}
