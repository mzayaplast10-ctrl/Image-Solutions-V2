import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { createWorker, PSM } from 'tesseract.js';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { renderUnicodeTextStampToPng } from './pdfOptimizeBrowser.ts';
import {
  containsArabicText,
  detectGarbledPdfEncoding,
  extractRawJpegXObjectsFromPdf,
  repairCorruptPdfTokenText,
  type PdfExtractedPageText,
  type PdfPositionedTextToken,
  type PdfRawExtractedImage,
} from './pdfExtractEngine.ts';

let workerConfigured = false;

function ensurePdfWorkerConfigured() {
  if (!workerConfigured && typeof window !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    workerConfigured = true;
  }
}

export interface BrowserPdfExtractInspection {
  pageCount: number;
  pages: PdfExtractedPageText[];
  allTokens: PdfPositionedTextToken[];
  rawTokensByPage: Record<number, PdfPositionedTextToken[]>;
  hasAnySelectableText: boolean;
  isLikelyScanned: boolean;
  hadShiftedCmapRepaired: boolean;
  hasGarbledEncoding: boolean;
}

function buildPagesFromTokens(
  tokensByPage: Map<number, PdfPositionedTextToken[]>,
  pageCount: number
): { pages: PdfExtractedPageText[]; allTokens: PdfPositionedTextToken[] } {
  const pages: PdfExtractedPageText[] = [];
  const allTokens: PdfPositionedTextToken[] = [];

  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    const pageTokens = tokensByPage.get(pageNumber) ?? [];
    const rows: Array<{ avgY: number; items: PdfPositionedTextToken[] }> = [];
    const lineTol = 0.012;
    for (const tok of [...pageTokens].sort((a, b) => a.y - b.y || a.x - b.x)) {
      const row = rows.find((r) => Math.abs(r.avgY - tok.y) <= lineTol);
      if (row) {
        row.items.push(tok);
        row.avgY = row.items.reduce((acc, cur) => acc + cur.y, 0) / row.items.length;
      } else {
        rows.push({ avgY: tok.y, items: [tok] });
      }
    }

    const lineStrings = rows.map((row) => {
      const rowSample = row.items.map((i) => i.str).join(' ');
      const isRowRtl = containsArabicText(rowSample);
      const ordered = [...row.items].sort((a, b) => (isRowRtl ? b.x - a.x : a.x - b.x));
      return ordered.map((i) => i.str.trim()).join(' ');
    });

    const pageText = lineStrings.join('\n');
    allTokens.push(...pageTokens);
    pages.push({
      pageNumber,
      text: pageText,
      tokens: pageTokens,
      hasArabic: containsArabicText(pageText),
    });
  }

  return { pages, allTokens };
}

/**
 * Inspects every page of a PDF via PDF.js, repairing deterministic shifted CMaps
 * and flagging corrupted/missing `/ToUnicode` fonts or raw Glyph IDs for visual OCR recovery.
 */
export async function inspectPdfTextAndTokensBrowser(
  pdfBytes: Uint8Array
): Promise<BrowserPdfExtractInspection> {
  ensurePdfWorkerConfigured();

  const dataCopy = pdfBytes.slice();
  const loadingTask = pdfjsLib.getDocument({ data: dataCopy });
  const pdfDoc = await loadingTask.promise;

  const repairedByPage = new Map<number, PdfPositionedTextToken[]>();
  const rawTokensByPage: Record<number, PdfPositionedTextToken[]> = {};
  let totalChars = 0;
  let hadShiftedCmapRepaired = false;
  let rawGarbledTokenCount = 0;
  let unresolvedGarbledTokenCount = 0;

  try {
    for (let pageNumber = 1; pageNumber <= pdfDoc.numPages; pageNumber += 1) {
      const page = await pdfDoc.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();

      const pageTokens: PdfPositionedTextToken[] = [];
      const rawPageTokens: PdfPositionedTextToken[] = [];

      for (const rawItem of content.items) {
        const item = rawItem as {
          str?: string;
          transform?: number[];
          width?: number;
          height?: number;
        };
        if (!item || typeof item.str !== 'string' || !item.str.trim() || !Array.isArray(item.transform)) {
          continue;
        }
        totalChars += item.str.trim().length;
        const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
        const fontH = Math.max(6, Math.hypot(tx[2], tx[3]) || Math.abs(tx[0]) || 10);
        const rawW = Math.max(4, item.width ?? item.str.length * (fontH * 0.48));
        const x = Math.max(0, Math.min(0.99, tx[4] / Math.max(1, viewport.width)));
        const y = Math.max(0, Math.min(0.99, (tx[5] - fontH * 0.85) / Math.max(1, viewport.height)));
        const w = Math.max(0.01, Math.min(1 - x, rawW / Math.max(1, viewport.width)));
        const h = Math.max(0.01, Math.min(1 - y, (fontH * 1.15) / Math.max(1, viewport.height)));

        const rawCheck = detectGarbledPdfEncoding(item.str);
        if (rawCheck.isGarbled) rawGarbledTokenCount += 1;

        const repaired = repairCorruptPdfTokenText(item.str);
        if (repaired.wasRepaired) hadShiftedCmapRepaired = true;
        if (repaired.stillGarbled) unresolvedGarbledTokenCount += 1;

        rawPageTokens.push({ pageNumber, str: item.str, x, y, width: w, height: h });
        pageTokens.push({ pageNumber, str: repaired.text, x, y, width: w, height: h });
      }

      rawTokensByPage[pageNumber] = rawPageTokens;
      repairedByPage.set(pageNumber, pageTokens);
      page.cleanup();
    }

    const { pages, allTokens } = buildPagesFromTokens(repairedByPage, pdfDoc.numPages);
    const hasGarbledEncoding =
      unresolvedGarbledTokenCount > 0 || rawGarbledTokenCount >= 2;

    return {
      pageCount: pdfDoc.numPages,
      pages,
      allTokens,
      rawTokensByPage,
      hasAnySelectableText: totalChars > 0,
      isLikelyScanned: totalChars === 0,
      hadShiftedCmapRepaired,
      hasGarbledEncoding,
    };
  } finally {
    await pdfDoc.cleanup().catch(() => {});
    await loadingTask.destroy().catch(() => {});
  }
}

/**
 * Erases thin long horizontal/vertical table border rules (<= 7px thick) from an OCR
 * canvas without touching shaded header bars or text strokes, and lifts soft light-gray/
 * pastel cell fills toward crisp white for sharp Arabic recognition.
 */
function suppressLongTableGridLines(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const minHorizLen = Math.max(40, Math.round(width * 0.14));
  const minVertLen = Math.max(40, Math.round(height * 0.1));
  const maxRuleThickness = 7;
  const eraseMask = new Uint8Array(width * height);

  const lumAt = (px: number, py: number) => {
    const i = (py * width + px) * 4;
    return data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
  };
  const isRuleDark = (px: number, py: number) => lumAt(px, py) < 165;

  // Detect thin continuous horizontal rules (verify vertical thickness <= maxRuleThickness)
  for (let y = 0; y < height; y += 1) {
    let runStart = -1;
    for (let x = 0; x <= width; x += 1) {
      const dark = x < width ? isRuleDark(x, y) : false;
      if (dark) {
        if (runStart === -1) runStart = x;
      } else if (runStart !== -1) {
        const len = x - runStart;
        if (len >= minHorizLen) {
          const sampleXs = [
            runStart + Math.floor(len * 0.25),
            runStart + Math.floor(len * 0.5),
            runStart + Math.floor(len * 0.75),
          ];
          const isThinLine = sampleXs.every((sx) => {
            let t = 1;
            for (let dy = 1; dy <= maxRuleThickness && y - dy >= 0 && isRuleDark(sx, y - dy); dy += 1) t += 1;
            for (let dy = 1; dy <= maxRuleThickness && y + dy < height && isRuleDark(sx, y + dy); dy += 1) t += 1;
            return t <= maxRuleThickness;
          });
          if (isThinLine) {
            for (let rx = runStart; rx < x; rx += 1) {
              eraseMask[y * width + rx] = 1;
            }
          }
        }
        runStart = -1;
      }
    }
  }

  // Detect thin continuous vertical rules (verify horizontal thickness <= maxRuleThickness)
  for (let x = 0; x < width; x += 1) {
    let runStart = -1;
    for (let y = 0; y <= height; y += 1) {
      const dark = y < height ? isRuleDark(x, y) : false;
      if (dark) {
        if (runStart === -1) runStart = y;
      } else if (runStart !== -1) {
        const len = y - runStart;
        if (len >= minVertLen) {
          const sampleYs = [
            runStart + Math.floor(len * 0.25),
            runStart + Math.floor(len * 0.5),
            runStart + Math.floor(len * 0.75),
          ];
          const isThinLine = sampleYs.every((sy) => {
            let t = 1;
            for (let dx = 1; dx <= maxRuleThickness && x - dx >= 0 && isRuleDark(x - dx, sy); dx += 1) t += 1;
            for (let dx = 1; dx <= maxRuleThickness && x + dx < width && isRuleDark(x + dx, sy); dx += 1) t += 1;
            return t <= maxRuleThickness;
          });
          if (isThinLine) {
            for (let ry = runStart; ry < y; ry += 1) {
              eraseMask[ry * width + x] = 1;
            }
          }
        }
        runStart = -1;
      }
    }
  }

  for (let p = 0; p < eraseMask.length; p += 1) {
    const i = p * 4;
    if (eraseMask[p]) {
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = 255;
    } else {
      // Lift light-gray / pastel table shading cleanly to white while keeping crisp dark strokes untouched
      const lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      if (lum >= 188) {
        data[i] = 255;
        data[i + 1] = 255;
        data[i + 2] = 255;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Recovers complete Arabic + English text and table tokens via local Tesseract.js OCR
 * on 3.5x grid-cleaned page canvases. Runs full-page OCR without narrow horizontal clipping
 * so edge letters are never truncated, plus a full-width row-band fallback pass for any
 * sparse table rows skipped during full-page layout segmentation.
 */
export async function recoverPdfPagesViaOcrBrowser(
  pdfBytes: Uint8Array,
  rawTokensByPage: Record<number, PdfPositionedTextToken[]>,
  onProgress?: (info: { pageNumber: number; pageCount: number; messageAr: string; messageEn: string }) => void
): Promise<{ pages: PdfExtractedPageText[]; allTokens: PdfPositionedTextToken[] }> {
  ensurePdfWorkerConfigured();

  const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice() });
  const pdfDoc = await loadingTask.promise;

  const worker = await createWorker(['ara', 'eng'], 1, {
    workerPath: '/tesseract/worker.min.js',
    corePath: '/tesseract/core',
    langPath: '/tesseract/lang',
    gzip: true,
  });

  const ocrTokensByPage = new Map<number, PdfPositionedTextToken[]>();

  try {
    for (let pageNumber = 1; pageNumber <= pdfDoc.numPages; pageNumber += 1) {
      onProgress?.({
        pageNumber,
        pageCount: pdfDoc.numPages,
        messageAr: `جاري استعادة النص العربي بالمسح البصري (صفحة ${pageNumber} من ${pdfDoc.numPages})...`,
        messageEn: `Recovering Arabic/English text via local OCR (page ${pageNumber} of ${pdfDoc.numPages})...`,
      });

      const page = await pdfDoc.getPage(pageNumber);
      const baseVp = page.getViewport({ scale: 1 });
      const targetScale = Math.min(3.6, Math.max(2.4, 3000 / Math.max(baseVp.width, baseVp.height)));
      const viewport = page.getViewport({ scale: targetScale });

      const innerW = Math.max(1, Math.round(viewport.width));
      const innerH = Math.max(1, Math.round(viewport.height));
      const padPx = 24;

      // Render PDF page onto padded white background so edge characters never touch canvas bounds
      const rawCanvas = document.createElement('canvas');
      rawCanvas.width = innerW;
      rawCanvas.height = innerH;
      const rawCtx = rawCanvas.getContext('2d');
      if (!rawCtx) {
        page.cleanup();
        continue;
      }
      rawCtx.fillStyle = '#FFFFFF';
      rawCtx.fillRect(0, 0, innerW, innerH);
      await page.render({ canvas: rawCanvas, canvasContext: rawCtx, viewport }).promise;

      const ocrCanvas = document.createElement('canvas');
      ocrCanvas.width = innerW + padPx * 2;
      ocrCanvas.height = innerH + padPx * 2;
      const ocrCtx = ocrCanvas.getContext('2d');
      if (!ocrCtx) {
        page.cleanup();
        continue;
      }
      ocrCtx.fillStyle = '#FFFFFF';
      ocrCtx.fillRect(0, 0, ocrCanvas.width, ocrCanvas.height);
      ocrCtx.drawImage(rawCanvas, padPx, padPx);

      suppressLongTableGridLines(ocrCtx, ocrCanvas.width, ocrCanvas.height);

      await worker.setParameters({
        tessedit_pageseg_mode: PSM.AUTO,
        preserve_interword_spaces: '1',
        user_defined_dpi: '300',
      });

      const pageOutTokens: PdfPositionedTextToken[] = [];
      const fullRes = await worker.recognize(ocrCanvas, {}, { blocks: true });

      const pushWordBox = (
        wordText: string,
        bbox: { x0: number; y0: number; x1: number; y1: number },
        yOffsetPx = 0
      ) => {
        const clean = wordText.trim();
        if (!clean) return;
        const pageX0 = bbox.x0 - padPx;
        const pageX1 = bbox.x1 - padPx;
        const pageY0 = bbox.y0 + yOffsetPx - padPx;
        const pageY1 = bbox.y1 + yOffsetPx - padPx;

        const x = Math.max(0, Math.min(0.99, pageX0 / Math.max(1, innerW)));
        const y = Math.max(0, Math.min(0.99, pageY0 / Math.max(1, innerH)));
        const width = Math.max(0.006, Math.min(1 - x, (pageX1 - pageX0) / Math.max(1, innerW)));
        const height = Math.max(0.006, Math.min(1 - y, (pageY1 - pageY0) / Math.max(1, innerH)));

        pageOutTokens.push({ pageNumber, str: clean, x, y, width, height });
      };

      for (const block of fullRes.data.blocks ?? []) {
        for (const para of block.paragraphs) {
          for (const line of para.lines) {
            for (const w of line.words) {
              pushWordBox(w.text, w.bbox, 0);
            }
          }
        }
      }

      // Check PDF raw Y-rows: if any PDF row Y-band yielded zero words from PSM.AUTO,
      // re-scan that ENTIRE horizontal row width (no horizontal cropping!) using PSM.SPARSE_TEXT.
      const rawPageTokens = rawTokensByPage[pageNumber] ?? [];
      if (rawPageTokens.length > 0) {
        const pdfRowBands: Array<{ yMin: number; yMax: number; avgY: number }> = [];
        for (const tok of [...rawPageTokens].sort((a, b) => a.y - b.y)) {
          const band = pdfRowBands.find((b) => Math.abs(b.avgY - tok.y) <= 0.015);
          if (band) {
            band.yMin = Math.min(band.yMin, tok.y);
            band.yMax = Math.max(band.yMax, tok.y + tok.height);
            band.avgY = (band.yMin + band.yMax) * 0.5;
          } else {
            pdfRowBands.push({
              yMin: tok.y,
              yMax: tok.y + tok.height,
              avgY: tok.y + tok.height * 0.5,
            });
          }
        }

        const missingBands = pdfRowBands.filter(
          (band) =>
            !pageOutTokens.some(
              (ot) => ot.y + ot.height * 0.5 >= band.yMin - 0.012 && ot.y + ot.height * 0.5 <= band.yMax + 0.012
            )
        );

        if (missingBands.length > 0) {
          await worker.setParameters({
            tessedit_pageseg_mode: PSM.SPARSE_TEXT,
            preserve_interword_spaces: '1',
            user_defined_dpi: '300',
          });

          const bandCanvas = document.createElement('canvas');
          const bandCtx = bandCanvas.getContext('2d');
          if (bandCtx) {
            for (const band of missingBands) {
              const bandHNorm = Math.max(0.025, band.yMax - band.yMin);
              const pxY0 = Math.max(0, Math.floor((band.yMin - bandHNorm * 0.9) * innerH) + padPx);
              const pxY1 = Math.min(
                ocrCanvas.height,
                Math.ceil((band.yMax + bandHNorm * 0.9) * innerH) + padPx
              );
              const cropH = Math.max(12, pxY1 - pxY0);
              const bandPadY = 18;

              bandCanvas.width = ocrCanvas.width;
              bandCanvas.height = cropH + bandPadY * 2;
              bandCtx.fillStyle = '#FFFFFF';
              bandCtx.fillRect(0, 0, bandCanvas.width, bandCanvas.height);
              bandCtx.drawImage(ocrCanvas, 0, pxY0, ocrCanvas.width, cropH, 0, bandPadY, ocrCanvas.width, cropH);

              const bandRes = await worker.recognize(bandCanvas, {}, { blocks: true });
              for (const block of bandRes.data.blocks ?? []) {
                for (const para of block.paragraphs) {
                  for (const line of para.lines) {
                    for (const w of line.words) {
                      pushWordBox(w.text, w.bbox, pxY0 - bandPadY);
                    }
                  }
                }
              }
            }
          }
        }
      }

      ocrTokensByPage.set(pageNumber, pageOutTokens);
      page.cleanup();
    }

    return buildPagesFromTokens(ocrTokensByPage, pdfDoc.numPages);
  } finally {
    await worker.terminate().catch(() => {});
    await pdfDoc.cleanup().catch(() => {});
    await loadingTask.destroy().catch(() => {});
  }
}

/**
 * Extracts embedded images from a PDF:
 * 1) Direct lossless `/DCTDecode` raw JPEG XObjects via pdf-lib.
 * 2) Painted non-JPEG XObject bitmap assets (PNG/Flate/Indexed) decoded via PDF.js page.objs -> PNG.
 */
export async function extractAllPdfImagesBrowser(
  pdfBytes: Uint8Array
): Promise<PdfRawExtractedImage[]> {
  ensurePdfWorkerConfigured();

  // Direct lossless JPEGs first
  const rawJpegs = await extractRawJpegXObjectsFromPdf(pdfBytes);
  const results: PdfRawExtractedImage[] = [...rawJpegs];

  // Also scan painted image XObjects via PDF.js to capture Flate/PNG/Indexed embedded images
  const jpegPagesWithRaw = new Set(rawJpegs.map((img) => `${img.pageNumber}:${img.widthPx}x${img.heightPx}`));
  const seenKeys = new Set<string>();

  const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice() });
  const pdfDoc = await loadingTask.promise;

  try {
    let imgCounter = results.length;

    for (let pageNumber = 1; pageNumber <= pdfDoc.numPages; pageNumber += 1) {
      const page = await pdfDoc.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      // Render offscreen once so page.objs populates reliably for all image operators
      const dummyCanvas = document.createElement('canvas');
      dummyCanvas.width = Math.max(1, Math.round(viewport.width * 0.5));
      dummyCanvas.height = Math.max(1, Math.round(viewport.height * 0.5));
      const dctx = dummyCanvas.getContext('2d');
      if (dctx) {
        await page.render({ canvas: dummyCanvas, canvasContext: dctx, viewport: page.getViewport({ scale: 0.5 }) }).promise;
      }

      const opList = await page.getOperatorList();
      const paintOp = pdfjsLib.OPS.paintImageXObject;
      const paintRepeatOp = pdfjsLib.OPS.paintImageXObjectRepeat;
      const paintInlineOp = pdfjsLib.OPS.paintInlineImageXObject;

      for (let i = 0; i < opList.fnArray.length; i += 1) {
        const fn = opList.fnArray[i];
        if (fn !== paintOp && fn !== paintRepeatOp && fn !== paintInlineOp) continue;

        interface PdfJsExtractedBitmap {
          width: number;
          height: number;
          data?: Uint8ClampedArray;
          kind?: number;
          bitmap?: ImageBitmap;
        }

        const arg = opList.argsArray[i]?.[0];
        let imgObj: PdfJsExtractedBitmap | null = null;

        if ((fn === paintOp || fn === paintRepeatOp) && typeof arg === 'string') {
          const perPageKey = `${pageNumber}:${arg}`;
          if (seenKeys.has(perPageKey)) continue;
          seenKeys.add(perPageKey);
          try {
            imgObj = await new Promise<PdfJsExtractedBitmap | null>((resolve) => {
              let settled = false;
              const timer = window.setTimeout(() => {
                if (!settled) {
                  settled = true;
                  resolve(null);
                }
              }, 250);
              page.objs.get(arg, (val: unknown) => {
                if (!settled) {
                  settled = true;
                  window.clearTimeout(timer);
                  resolve((val as PdfJsExtractedBitmap | null) ?? null);
                }
              });
            });
          } catch {
            imgObj = null;
          }
        } else if (fn === paintInlineOp && arg && typeof arg === 'object') {
          imgObj = arg as PdfJsExtractedBitmap;
        }

        if (!imgObj || !imgObj.width || !imgObj.height) continue;

        // Avoid duplicating images already extracted losslessly as raw JPG
        const dimKey = `${pageNumber}:${imgObj.width}x${imgObj.height}`;
        if (jpegPagesWithRaw.has(dimKey)) {
          jpegPagesWithRaw.delete(dimKey);
          continue;
        }

        const outCanvas = document.createElement('canvas');
        outCanvas.width = imgObj.width;
        outCanvas.height = imgObj.height;
        const octx = outCanvas.getContext('2d');
        if (!octx) continue;

        let drawn = false;
        if (imgObj.bitmap) {
          octx.drawImage(imgObj.bitmap, 0, 0, imgObj.width, imgObj.height);
          drawn = true;
        } else if (imgObj.data) {
          const totalPixels = imgObj.width * imgObj.height;
          const rgba = new Uint8ClampedArray(totalPixels * 4);
          if (imgObj.data.length === totalPixels * 4) {
            rgba.set(imgObj.data);
            drawn = true;
          } else if (imgObj.data.length === totalPixels * 3) {
            for (let p = 0, s = 0; p < rgba.length; p += 4, s += 3) {
              rgba[p] = imgObj.data[s];
              rgba[p + 1] = imgObj.data[s + 1];
              rgba[p + 2] = imgObj.data[s + 2];
              rgba[p + 3] = 255;
            }
            drawn = true;
          } else if (imgObj.data.length === totalPixels) {
            for (let p = 0, s = 0; p < rgba.length; p += 4, s += 1) {
              const g = imgObj.data[s];
              rgba[p] = g;
              rgba[p + 1] = g;
              rgba[p + 2] = g;
              rgba[p + 3] = 255;
            }
            drawn = true;
          }
          if (drawn) {
            const imgData = new ImageData(rgba, imgObj.width, imgObj.height);
            octx.putImageData(imgData, 0, 0);
          }
        }

        if (!drawn) continue;

        const pngBlob = await new Promise<Blob | null>((resolve) =>
          outCanvas.toBlob((b) => resolve(b), 'image/png')
        );
        if (!pngBlob) continue;

        imgCounter += 1;
        results.push({
          id: `pdfjs-img-${imgCounter}`,
          pageNumber,
          fileName: `pdf-page-${String(pageNumber).padStart(2, '0')}-asset-${String(imgCounter).padStart(2, '0')}.png`,
          mimeType: 'image/png',
          widthPx: imgObj.width,
          heightPx: imgObj.height,
          bytes: new Uint8Array(await pngBlob.arrayBuffer()),
          extractionMethod: 'pdfjs-paint-png',
        });
      }

      page.cleanup();
    }
  } finally {
    await pdfDoc.cleanup().catch(() => {});
    await loadingTask.destroy().catch(() => {});
  }

  return results;
}

/**
 * Generates a rich multi-page sample PDF containing searchable vector text,
 * an authentic embedded JPEG raster asset, and a clean multi-column table
 * for instant Stage P-5 testing.
 */
export async function buildSampleSearchAndExtractPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);

  // Page 1: Searchable Report + 4-Column Financial Table
  const p1 = doc.addPage([595.28, 841.89]);
  p1.drawText('Q4 OPERATIONS & INVENTORY REPORT', {
    x: 48,
    y: 785,
    size: 16,
    font: bold,
    color: rgb(0.18, 0.08, 0.45),
  });
  p1.drawText('Executive Summary: Browser-local PDF extraction converts structured tables cleanly.', {
    x: 48,
    y: 755,
    size: 10.5,
    font: regular,
    color: rgb(0.25, 0.27, 0.34),
  });
  p1.drawText('Search keyword example: Image Solutions analytics & invoice breakdown below.', {
    x: 48,
    y: 737,
    size: 10.5,
    font: regular,
    color: rgb(0.25, 0.27, 0.34),
  });

  try {
    const arBanner = await renderUnicodeTextStampToPng('ملخص المبيعات والجدول الربع سنوي — حلول الصور', 14, '#3B0764');
    const arImg = await doc.embedPng(arBanner.pngBytes);
    p1.drawImage(arImg, { x: 595.28 - 48 - arBanner.widthPt, y: 694, width: arBanner.widthPt, height: arBanner.heightPt });
  } catch {
    // Non-blocking fallback
  }

  // Draw crisp 4-column table grid + text
  const headers = ['SKU Code', 'Service Item', 'Qty', 'Total USD'];
  const rows = [
    headers,
    ['IMG-101', 'Batch WebP Compression', '12', '1200'],
    ['PDF-204', 'PDF Forms & Annotations', '5', '1750'],
    ['TXT-309', 'Bilingual RTL Packaging', '8', '960'],
    ['OPT-412', 'Asset Archive Export', '3', '840'],
  ];

  const colXs = [54, 150, 385, 455];
  let rowY = 635;
  rows.forEach((cols, rIdx) => {
    p1.drawRectangle({
      x: 48,
      y: rowY - 8,
      width: 500,
      height: 26,
      color: rIdx === 0 ? rgb(0.94, 0.92, 0.99) : rIdx % 2 === 1 ? rgb(0.99, 0.99, 1) : rgb(0.96, 0.97, 0.99),
      borderColor: rgb(0.82, 0.84, 0.88),
      borderWidth: 0.7,
    });
    cols.forEach((cell, cIdx) => {
      p1.drawText(cell, {
        x: colXs[cIdx],
        y: rowY,
        size: 10,
        font: rIdx === 0 ? bold : regular,
        color: rIdx === 0 ? rgb(0.24, 0.1, 0.5) : rgb(0.15, 0.16, 0.22),
      });
    });
    rowY -= 26;
  });

  // Page 2: Embedded authentic JPG photo graphic + second page text
  const p2 = doc.addPage([595.28, 841.89]);
  p2.drawText('Page 2 · Embedded Media & Notes Appendix', {
    x: 48,
    y: 785,
    size: 15,
    font: bold,
    color: rgb(0.12, 0.14, 0.2),
  });
  p2.drawText('Embedded sample JPEG image asset below can be extracted losslessly in one click.', {
    x: 48,
    y: 758,
    size: 10.5,
    font: regular,
    color: rgb(0.3, 0.32, 0.38),
  });

  // Generate crisp synthetic JPEG artwork onto canvas and embed as genuine JPG XObject
  const artCanvas = document.createElement('canvas');
  artCanvas.width = 480;
  artCanvas.height = 260;
  const actx = artCanvas.getContext('2d');
  if (actx) {
    const grad = actx.createLinearGradient(0, 0, 480, 260);
    grad.addColorStop(0, '#4F46E5');
    grad.addColorStop(1, '#C209C1');
    actx.fillStyle = grad;
    actx.fillRect(0, 0, 480, 260);
    actx.fillStyle = 'rgba(255,255,255,0.18)';
    actx.beginPath();
    actx.arc(380, 75, 58, 0, Math.PI * 2);
    actx.fill();
    actx.fillStyle = '#FFFFFF';
    actx.font = 'bold 26px sans-serif';
    actx.fillText('Image Solutions Asset #01', 36, 130);
    actx.font = '15px monospace';
    actx.fillText('480x260 Embedded JPEG Stream', 36, 166);

    const jpgBlob = await new Promise<Blob>((resolve, reject) =>
      artCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed generating JPG'))), 'image/jpeg', 0.9)
    );
    const jpgImg = await doc.embedJpg(new Uint8Array(await jpgBlob.arrayBuffer()));
    p2.drawImage(jpgImg, { x: 48, y: 450, width: 340, height: 184 });
  }

  return await doc.save();
}
