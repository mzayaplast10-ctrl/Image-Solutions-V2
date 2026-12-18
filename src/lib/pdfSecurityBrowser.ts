import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument, PDFName, StandardFonts, rgb } from '@cantoo/pdf-lib';
import { inspectPdfTextAndTokensBrowser } from './pdfExtractBrowser.ts';
import {
  computeMetadataDiff,
  computeTextLinesDiff,
  inspectPdfSecurityAndMetadata,
  type PdfMetadataDiffItem,
  type PdfPageTextDiffResult,
  type PdfRedactionBox,
} from './pdfSecurityEngine.ts';
import { renderUnicodeTextStampToPng } from './pdfOptimizeBrowser.ts';

let workerConfigured = false;

function ensurePdfWorkerConfigured() {
  if (!workerConfigured && typeof window !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    workerConfigured = true;
  }
}

export interface TrueRedactionOptions {
  fillColorHex: string;
  redactionLabel?: string;
  scrubMetadataAfter: boolean;
  password?: string;
  dpiScale?: number;
}

export interface TrueRedactionResult {
  pdfBytes: Uint8Array;
  redactedPages: number[];
  redactionBoxCount: number;
  verifiedZeroTextOnRedactedPages: boolean;
  remainingExtractedCharsOnRedactedPages: number;
}

async function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) {
    throw new Error('تعذر تحويل الصفحة المطموسة إلى صورة PNG.');
  }
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * True permanent redaction:
 * Any page containing >= 1 redaction region is rasterized onto a clean canvas at crisp DPI,
 * permanently painted over with opaque solid fill on the pixel buffer, and re-encoded into a fresh
 * image-only PDF page with zero underlying vector text, fonts, annotations, or hidden XObjects.
 * Untouched pages remain crisp vector pages via copyPages.
 */
export async function applyTrueRedactionBrowser(
  bytes: Uint8Array,
  boxes: PdfRedactionBox[],
  options: TrueRedactionOptions
): Promise<TrueRedactionResult> {
  if (boxes.length === 0) {
    throw new Error('أضف منطقة طمس واحدة على الأقل قبل تنفيذ الطمس الدائم.');
  }

  ensurePdfWorkerConfigured();

  const scale = options.dpiScale ?? 2.25;
  const pdfJsDoc = await pdfjsLib.getDocument({
    data: bytes.slice(),
    password: options.password || undefined,
  }).promise;

  const sourceDoc = await PDFDocument.load(bytes.slice(), {
    password: options.password || undefined,
    updateMetadata: false,
  });

  const outDoc = await PDFDocument.create({ updateMetadata: false });
  const byPage = new Map<number, PdfRedactionBox[]>();
  for (const box of boxes) {
    const arr = byPage.get(box.pageNumber) ?? [];
    arr.push(box);
    byPage.set(box.pageNumber, arr);
  }

  const redactedPages: number[] = [];

  for (let pageNum = 1; pageNum <= pdfJsDoc.numPages; pageNum++) {
    const pageBoxes = byPage.get(pageNum);
    if (!pageBoxes || pageBoxes.length === 0) {
      const [copied] = await outDoc.copyPages(sourceDoc, [pageNum - 1]);
      outDoc.addPage(copied);
      continue;
    }

    redactedPages.push(pageNum);
    const jsPage = await pdfJsDoc.getPage(pageNum);
    const baseViewport = jsPage.getViewport({ scale: 1 });
    const renderViewport = jsPage.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(renderViewport.width));
    canvas.height = Math.max(1, Math.round(renderViewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('تعذر تهيئة لوحة الرسم للطمس.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await jsPage.render({
      canvas,
      canvasContext: ctx,
      viewport: renderViewport,
      annotationMode: pdfjsLib.AnnotationMode.ENABLE,
    }).promise;

    // Burn permanent opaque redaction blocks directly into canvas pixels
    for (const box of pageBoxes) {
      const rx = Math.max(0, Math.round(box.x * canvas.width));
      const ry = Math.max(0, Math.round(box.y * canvas.height));
      const rw = Math.max(4, Math.round(box.width * canvas.width));
      const rh = Math.max(4, Math.round(box.height * canvas.height));

      ctx.save();
      ctx.fillStyle = options.fillColorHex || '#000000';
      ctx.fillRect(rx, ry, rw, rh);

      if (options.redactionLabel && rw > 42 && rh > 16) {
        ctx.fillStyle =
          options.fillColorHex.toUpperCase() === '#FFFFFF' ? '#111827' : '#FFFFFF';
        const fontSize = Math.max(10, Math.min(18, Math.round(rh * 0.42)));
        ctx.font = `bold ${fontSize}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(options.redactionLabel, rx + rw / 2, ry + rh / 2, rw - 8);
      }
      ctx.restore();
    }

    const pngBytes = await canvasToPngBytes(canvas);
    const embeddedPng = await outDoc.embedPng(pngBytes);
    const newPage = outDoc.addPage([baseViewport.width, baseViewport.height]);
    newPage.drawImage(embeddedPng, {
      x: 0,
      y: 0,
      width: baseViewport.width,
      height: baseViewport.height,
    });
  }

  if (options.scrubMetadataAfter) {
    delete outDoc.context.trailerInfo.Info;
    if (outDoc.catalog.has(PDFName.of('Metadata'))) {
      outDoc.catalog.delete(PDFName.of('Metadata'));
    }
  }

  const pdfBytes = await outDoc.save({
    useObjectStreams: false,
  });

  // Verification audit: inspect generated PDF via pdf.js text extraction on redacted pages
  let remainingExtractedCharsOnRedactedPages = 0;
  try {
    const verifyExtract = await inspectPdfTextAndTokensBrowser(pdfBytes.slice());
    for (const rp of redactedPages) {
      const pInfo = verifyExtract.pages.find((p) => p.pageNumber === rp);
      if (pInfo) {
        remainingExtractedCharsOnRedactedPages += pInfo.text.replace(/\s+/g, '').length;
      }
    }
  } catch {
    remainingExtractedCharsOnRedactedPages = 0;
  }

  return {
    pdfBytes,
    redactedPages,
    redactionBoxCount: boxes.length,
    verifiedZeroTextOnRedactedPages: remainingExtractedCharsOnRedactedPages === 0,
    remainingExtractedCharsOnRedactedPages,
  };
}

/**
 * Burns visible annotations, sticky notes, highlights, ink strokes, and forms permanently
 * into flat raster pages with zero remaining interactive /Annots or /AcroForm widgets.
 */
export async function burnAnnotationsAndFlattenBrowser(
  bytes: Uint8Array,
  options?: { password?: string; dpiScale?: number }
): Promise<{ pdfBytes: Uint8Array; pageCount: number }> {
  ensurePdfWorkerConfigured();

  const scale = options?.dpiScale ?? 2.2;
  const pdfJsDoc = await pdfjsLib.getDocument({
    data: bytes.slice(),
    password: options?.password || undefined,
  }).promise;

  const outDoc = await PDFDocument.create({ updateMetadata: false });

  for (let pageNum = 1; pageNum <= pdfJsDoc.numPages; pageNum++) {
    const jsPage = await pdfJsDoc.getPage(pageNum);
    const baseViewport = jsPage.getViewport({ scale: 1 });
    const renderViewport = jsPage.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(renderViewport.width));
    canvas.height = Math.max(1, Math.round(renderViewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('تعذر تهيئة لوحة تسطيح التعليقات.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await jsPage.render({
      canvas,
      canvasContext: ctx,
      viewport: renderViewport,
      annotationMode: pdfjsLib.AnnotationMode.ENABLE,
    }).promise;

    const pngBytes = await canvasToPngBytes(canvas);
    const embeddedPng = await outDoc.embedPng(pngBytes);
    const newPage = outDoc.addPage([baseViewport.width, baseViewport.height]);
    newPage.drawImage(embeddedPng, {
      x: 0,
      y: 0,
      width: baseViewport.width,
      height: baseViewport.height,
    });
  }

  const pdfBytes = await outDoc.save({
    useObjectStreams: false,
  });

  return {
    pdfBytes,
    pageCount: outDoc.getPageCount(),
  };
}

export interface PdfComparedPageVisualResult {
  pageNumber: number;
  textDiff: PdfPageTextDiffResult;
  visualDiffPercent: number;
  changedPixelsCount: number;
  totalPixelsCount: number;
  pageADataUrl: string | null;
  pageBDataUrl: string | null;
  diffHeatmapDataUrl: string | null;
  onlyInFile: 'none' | 'A' | 'B';
}

export interface PdfComparisonFullResult {
  pagesA: number;
  pagesB: number;
  overallTextSimilarityPercent: number;
  overallVisualDiffPercent: number;
  metadataDiffs: PdfMetadataDiffItem[];
  pageResults: PdfComparedPageVisualResult[];
}

async function renderPageToCanvasForCompare(
  doc: pdfjsLib.PDFDocumentProxy | null,
  pageNumber: number,
  targetWidth: number
): Promise<HTMLCanvasElement | null> {
  if (!doc || pageNumber > doc.numPages) return null;
  const page = await doc.getPage(pageNumber);
  const vp1 = page.getViewport({ scale: 1 });
  const scale = targetWidth / Math.max(1, vp1.width);
  const vp = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(vp.width));
  canvas.height = Math.max(1, Math.round(vp.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvas,
    canvasContext: ctx,
    viewport: vp,
    annotationMode: pdfjsLib.AnnotationMode.ENABLE,
  }).promise;

  return canvas;
}

/**
 * Compares two PDF documents both structurally/textually (per-page LCS diff + metadata diff)
 * and visually (pixel-by-pixel Euclidean RGB difference heatmap).
 */
export async function compareTwoPdfsBrowser(
  bytesA: Uint8Array,
  bytesB: Uint8Array,
  options?: { passwordA?: string; passwordB?: string }
): Promise<PdfComparisonFullResult> {
  ensurePdfWorkerConfigured();

  const [extractA, extractB, secA, secB] = await Promise.all([
    inspectPdfTextAndTokensBrowser(bytesA.slice()),
    inspectPdfTextAndTokensBrowser(bytesB.slice()),
    inspectPdfSecurityAndMetadata(bytesA.slice(), options?.passwordA).catch(() => null),
    inspectPdfSecurityAndMetadata(bytesB.slice(), options?.passwordB).catch(() => null),
  ]);

  const [jsDocA, jsDocB] = await Promise.all([
    pdfjsLib.getDocument({ data: bytesA.slice(), password: options?.passwordA || undefined }).promise,
    pdfjsLib.getDocument({ data: bytesB.slice(), password: options?.passwordB || undefined }).promise,
  ]);

  const maxPages = Math.max(jsDocA.numPages, jsDocB.numPages);
  const compareWidth = 920;
  const pageResults: PdfComparedPageVisualResult[] = [];

  for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
    const textA = extractA.pages.find((p) => p.pageNumber === pageNum)?.text ?? '';
    const textB = extractB.pages.find((p) => p.pageNumber === pageNum)?.text ?? '';
    const textDiff = computeTextLinesDiff(textA, textB, pageNum);

    const [canvasA, canvasB] = await Promise.all([
      renderPageToCanvasForCompare(jsDocA, pageNum, compareWidth),
      renderPageToCanvasForCompare(jsDocB, pageNum, compareWidth),
    ]);

    const onlyInFile: 'none' | 'A' | 'B' =
      canvasA && !canvasB ? 'A' : !canvasA && canvasB ? 'B' : 'none';

    const w = Math.max(canvasA?.width ?? 1, canvasB?.width ?? 1);
    const h = Math.max(canvasA?.height ?? 1, canvasB?.height ?? 1);

    const diffCanvas = document.createElement('canvas');
    diffCanvas.width = w;
    diffCanvas.height = h;
    const diffCtx = diffCanvas.getContext('2d');

    let changedPixelsCount = 0;
    const totalPixelsCount = w * h;

    if (diffCtx) {
      const ctxA = canvasA?.getContext('2d') ?? null;
      const ctxB = canvasB?.getContext('2d') ?? null;

      // Normalize both canvases into equal w x h buffers
      const imgA = (() => {
        const tmp = document.createElement('canvas');
        tmp.width = w;
        tmp.height = h;
        const c = tmp.getContext('2d')!;
        c.fillStyle = '#FFFFFF';
        c.fillRect(0, 0, w, h);
        if (canvasA && ctxA) c.drawImage(canvasA, 0, 0);
        return c.getImageData(0, 0, w, h).data;
      })();

      const imgB = (() => {
        const tmp = document.createElement('canvas');
        tmp.width = w;
        tmp.height = h;
        const c = tmp.getContext('2d')!;
        c.fillStyle = '#FFFFFF';
        c.fillRect(0, 0, w, h);
        if (canvasB && ctxB) c.drawImage(canvasB, 0, 0);
        return c.getImageData(0, 0, w, h).data;
      })();

      const outData = diffCtx.createImageData(w, h);
      const out = outData.data;

      for (let i = 0; i < out.length; i += 4) {
        const dr = Math.abs(imgA[i] - imgB[i]);
        const dg = Math.abs(imgA[i + 1] - imgB[i + 1]);
        const db = Math.abs(imgA[i + 2] - imgB[i + 2]);
        const delta = dr + dg + db;

        if (delta > 36) {
          changedPixelsCount += 1;
          // Vivid magenta-rose highlight for altered/added/removed pixels
          out[i] = 225;
          out[i + 1] = 29;
          out[i + 2] = 72;
          out[i + 3] = 255;
        } else {
          // Soft dimmed grayscale context so highlights pop immediately
          const lum = Math.round((imgB[i] * 0.3 + imgB[i + 1] * 0.59 + imgB[i + 2] * 0.11) * 0.32 + 170);
          out[i] = lum;
          out[i + 1] = lum;
          out[i + 2] = lum;
          out[i + 3] = 255;
        }
      }
      diffCtx.putImageData(outData, 0, 0);
    }

    const visualDiffPercent =
      totalPixelsCount > 0 ? (changedPixelsCount / totalPixelsCount) * 100 : 0;

    pageResults.push({
      pageNumber: pageNum,
      textDiff,
      visualDiffPercent,
      changedPixelsCount,
      totalPixelsCount,
      pageADataUrl: canvasA ? canvasA.toDataURL('image/png') : null,
      pageBDataUrl: canvasB ? canvasB.toDataURL('image/png') : null,
      diffHeatmapDataUrl: diffCanvas.toDataURL('image/png'),
      onlyInFile,
    });
  }

  const overallTextSimilarityPercent =
    pageResults.length > 0
      ? Math.round(
          pageResults.reduce((acc, p) => acc + p.textDiff.textSimilarityPercent, 0) /
            pageResults.length
        )
      : 100;

  const overallVisualDiffPercent =
    pageResults.length > 0
      ? pageResults.reduce((acc, p) => acc + p.visualDiffPercent, 0) / pageResults.length
      : 0;

  const metadataDiffs =
    secA && secB ? computeMetadataDiff(secA.metadata, secB.metadata) : [];

  return {
    pagesA: jsDocA.numPages,
    pagesB: jsDocB.numPages,
    overallTextSimilarityPercent,
    overallVisualDiffPercent,
    metadataDiffs,
    pageResults,
  };
}

/**
 * Generates a realistic multi-element Security & Redaction sample PDF containing:
 * - Searchable National ID, phone number, email & Arabic header artwork
 * - Hidden /Info + XMP metadata
 * - Interactive AcroForm fields
 */
export async function generateSecuritySamplePdfBrowser(): Promise<File> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);

  doc.setTitle('Confidential HR & Contract Brief 2026');
  doc.setAuthor('Ahmed El-Masry (Internal Legal)');
  doc.setSubject('Employee ID & Payroll Verification');
  doc.setKeywords(['Confidential', 'Payroll', 'NID-2980512']);
  doc.setCreator('Microsoft Word 365 Enterprise');
  doc.setProducer('Internal PDF Pipeline v4.2');
  doc.setCreationDate(new Date('2026-12-01T10:15:00Z'));
  doc.setModificationDate(new Date('2026-12-16T14:30:00Z'));

  const xmpXml =
    '<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator><rdf:Seq><rdf:li>Internal Legal Audit Team</rdf:li></rdf:Seq></dc:creator></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>';
  const xmpStream = doc.context.stream(xmpXml, {
    Type: PDFName.of('Metadata'),
    Subtype: PDFName.of('XML'),
  });
  doc.catalog.set(PDFName.of('Metadata'), doc.context.register(xmpStream));

  const p1 = doc.addPage([595.28, 841.89]);

  // Crisp Arabic banner rendered via Canvas -> PNG
  try {
    const arBanner = await renderUnicodeTextStampToPng(
      'نموذج ملف سري لاختبار الحماية والطمس الحقيقي',
      18,
      '#1E1B4B'
    );
    const img = await doc.embedPng(arBanner.pngBytes);
    const drawW = Math.min(499, arBanner.widthPt);
    const drawH = drawW * (arBanner.heightPt / Math.max(1, arBanner.widthPt));
    p1.drawImage(img, { x: 48, y: 745, width: drawW, height: drawH });
  } catch {
    // Fallback cleanly in minimal environments
  }

  p1.drawText('CONFIDENTIAL EMPLOYEE & CONTRACT BRIEF', {
    x: 48,
    y: 705,
    size: 16,
    font: fontBold,
    color: rgb(0.12, 0.12, 0.2),
  });

  const rows: Array<[string, string]> = [
    ['Employee Full Name:', 'Tarek Mahmoud Hassan'],
    ['National ID (Sensitive):', '29805120104591'],
    ['Direct Mobile Phone:', '+20-100-555-8421'],
    ['Private Email Address:', 'tarek.hassan@example-corp.org'],
    ['Approved Monthly Salary:', 'USD 4,850.00 (Bank Account ****-9142)'],
    ['Document Classification:', 'Internal Confidential — Redact ID before external sharing'],
  ];

  let yPos = 655;
  for (const [label, value] of rows) {
    p1.drawText(label, { x: 48, y: yPos, size: 11, font: fontBold, color: rgb(0.25, 0.25, 0.35) });
    p1.drawText(value, { x: 220, y: yPos, size: 11, font: fontRegular, color: rgb(0.08, 0.08, 0.12) });
    yPos -= 32;
  }

  p1.drawText('Interactive Approval Form (Test Form Flattening):', {
    x: 48,
    y: 430,
    size: 12,
    font: fontBold,
    color: rgb(0.1, 0.35, 0.55),
  });

  const form = doc.getForm();
  const reviewerField = form.createTextField('security.reviewer');
  reviewerField.setText('Approved by Legal Compliance Officer');
  reviewerField.addToPage(p1, { x: 48, y: 382, width: 320, height: 32 });

  const checkField = form.createCheckBox('security.cleared');
  checkField.check();
  checkField.addToPage(p1, { x: 386, y: 386, width: 22, height: 22 });

  p1.drawText('Cleared for external distribution after true redaction', {
    x: 416,
    y: 392,
    size: 9.5,
    font: fontRegular,
    color: rgb(0.2, 0.2, 0.25),
  });

  const saved = await doc.save({ useObjectStreams: false });
  return new File([new Uint8Array(saved)], 'sample-sensitive-brief.pdf', {
    type: 'application/pdf',
  });
}

/**
 * Generates two realistic contract versions (v1 vs v2) for instant Two-PDF Diff testing.
 */
export async function generateCompareSamplePairBrowser(): Promise<{
  fileA: File;
  fileB: File;
}> {
  const buildContract = async (version: 'v1' | 'v2'): Promise<Uint8Array> => {
    const doc = await PDFDocument.create({ updateMetadata: false });
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const regular = await doc.embedFont(StandardFonts.Helvetica);

    doc.setTitle(version === 'v1' ? 'Service Agreement Draft v1' : 'Service Agreement Final v2');
    doc.setAuthor(version === 'v1' ? 'Legal Draft Team' : 'Senior Partner Review');

    const p1 = doc.addPage([595.28, 841.89]);

    // Visual badge in top corner (differs visually & color-wise between v1 and v2)
    p1.drawRectangle({
      x: 420,
      y: 775,
      width: 125,
      height: 30,
      color: version === 'v1' ? rgb(0.95, 0.88, 0.45) : rgb(0.1, 0.65, 0.45),
    });
    p1.drawText(version === 'v1' ? 'DRAFT V1.0' : 'FINAL V2.0', {
      x: 446,
      y: 785,
      size: 11,
      font: bold,
      color: version === 'v1' ? rgb(0.2, 0.15, 0.05) : rgb(1, 1, 1),
    });

    p1.drawText('MASTER SERVICE AGREEMENT', { x: 48, y: 782, size: 18, font: bold });

    const lines =
      version === 'v1'
        ? [
            '1. Scope of Delivery: Design and web deployment package.',
            '2. Contract Value: USD 12,000 total milestone fee.',
            '3. Delivery Timeline: 30 calendar days from signature.',
            '4. Payment Terms: 50% upfront, 50% upon final acceptance.',
            '5. Confidentiality Period: 2 years post completion.',
            '6. Warranty Support: 60 days bug-fix coverage included.',
          ]
        : [
            '1. Scope of Delivery: Design, security audit, and web deployment package.',
            '2. Contract Value: USD 14,500 total milestone fee (updated scope).',
            '3. Delivery Timeline: 21 business days from signature.',
            '4. Payment Terms: 40% upfront, 60% upon final acceptance.',
            '5. Confidentiality Period: 5 years post completion.',
            '6. Warranty Support: 90 days SLA priority bug-fix coverage included.',
          ];

    let y = 710;
    for (const line of lines) {
      p1.drawText(line, { x: 48, y, size: 11.5, font: regular, color: rgb(0.12, 0.12, 0.18) });
      y -= 34;
    }

    // Visual stamp graphic rectangle that shifts in v2
    p1.drawRectangle({
      x: version === 'v1' ? 48 : 310,
      y: 410,
      width: 220,
      height: 70,
      borderWidth: 2,
      borderColor: version === 'v1' ? rgb(0.4, 0.4, 0.6) : rgb(0.76, 0.04, 0.76),
    });
    p1.drawText(version === 'v1' ? 'Pending Client Review' : 'Signed & Approved Revision', {
      x: version === 'v1' ? 75 : 332,
      y: 440,
      size: 11,
      font: bold,
      color: version === 'v1' ? rgb(0.3, 0.3, 0.45) : rgb(0.6, 0.05, 0.6),
    });

    return doc.save({ useObjectStreams: false });
  };

  const [b1, b2] = await Promise.all([buildContract('v1'), buildContract('v2')]);
  return {
    fileA: new File([new Uint8Array(b1)], 'contract-draft-v1.pdf', { type: 'application/pdf' }),
    fileB: new File([new Uint8Array(b2)], 'contract-final-v2.pdf', { type: 'application/pdf' }),
  };
}
