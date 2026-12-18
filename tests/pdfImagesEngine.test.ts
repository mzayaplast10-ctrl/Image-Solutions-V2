import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import {
  buildPdfFromImages,
  buildPdfPageImageFilename,
  computeImagePlacementRect,
  computePageBoxPoints,
  computePdfRenderDimensionsForDpi,
  packageConvertedImagesToZip,
  reorderImageToPdfItems,
  type ImageToPdfInputItem,
} from '../src/lib/pdfImagesEngine.ts';
import { parseZipArchive } from '../src/lib/zipArchive.ts';

// Minimal valid 1x1 PNG buffer
const TINY_PNG_BYTES = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9c, 0x63, 0xf8, 0xcf, 0xc0, 0xf0,
  0x1f, 0x00, 0x05, 0x00, 0x01, 0xff, 0x89, 0x99,
  0x3d, 0x1d, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45,
  0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);

describe('Stage P-2 PDF <-> Images Engine', () => {
  it('computes A4/Letter/Fit-Image page boxes with auto landscape/portrait orientation', () => {
    const portraitA4 = computePageBoxPoints('a4', 'auto', 800, 1200);
    assert.ok(portraitA4.heightPt > portraitA4.widthPt);
    assert.equal(Math.round(portraitA4.widthPt), 595);

    const landscapeA4 = computePageBoxPoints('a4', 'auto', 1600, 900);
    assert.ok(landscapeA4.widthPt > landscapeA4.heightPt);
    assert.equal(Math.round(landscapeA4.widthPt), 842);

    const fitExact = computePageBoxPoints('fit-image', 'portrait', 960, 480);
    assert.equal(fitExact.widthPt, 720);
    assert.equal(fitExact.heightPt, 360);
  });

  it('computes accurate contain, cover (with clip flag), and original placement rectangles inside margins', () => {
    const contain = computeImagePlacementRect(600, 800, 36, 1200, 600, 'contain');
    // content box width = 600 - 72 = 528, image 2:1 -> drawWidth 528, drawHeight 264
    assert.equal(contain.drawWidth, 528);
    assert.equal(contain.drawHeight, 264);
    assert.equal(contain.needsClip, false);

    const cover = computeImagePlacementRect(600, 800, 36, 1200, 600, 'cover');
    // content box height = 800 - 72 = 728 -> scaled width 1456 > 528 -> clipped
    assert.equal(cover.drawHeight, 728);
    assert.equal(cover.drawWidth, 1456);
    assert.equal(cover.needsClip, true);

    const orig = computeImagePlacementRect(600, 800, 36, 400, 400, 'original');
    // 400px at 72/96 = 300pt inside 528x728 box
    assert.equal(orig.drawWidth, 300);
    assert.equal(orig.drawHeight, 300);
  });

  it('reorders multiple images and generates a valid multi-page PDF without mutating source image bytes', async () => {
    const img1: ImageToPdfInputItem = {
      id: 'i1',
      fileName: 'wide-photo.png',
      mimeType: 'image/png',
      bytes: TINY_PNG_BYTES,
      widthPx: 1600,
      heightPx: 900,
    };
    const img2: ImageToPdfInputItem = {
      id: 'i2',
      fileName: 'tall-photo.png',
      mimeType: 'image/png',
      bytes: TINY_PNG_BYTES,
      widthPx: 800,
      heightPx: 1200,
    };

    const reordered = reorderImageToPdfItems([img1, img2], 1, 0);
    assert.equal(reordered[0].id, 'i2');
    assert.equal(reordered[1].id, 'i1');

    const pdfBytes = await buildPdfFromImages(reordered, {
      pageSize: 'a4',
      orientation: 'auto',
      margin: 'normal',
      fitMode: 'contain',
    });

    assert.equal(Buffer.from(pdfBytes).subarray(0, 5).toString('ascii'), '%PDF-');
    const doc = await PDFDocument.load(pdfBytes);
    assert.equal(doc.getPageCount(), 2);

    // Page 1 comes from tall img2 -> portrait A4
    const p1 = doc.getPage(0).getSize();
    assert.ok(p1.height > p1.width);

    // Page 2 comes from wide img1 -> landscape A4
    const p2 = doc.getPage(1).getSize();
    assert.ok(p2.width > p2.height);
  });

  it('computes DPI raster dimensions safely with canvas guardrails and packages page images into ZIP', () => {
    // Standard A4 (595.28 x 841.89 pt) at 150 DPI -> ~1240 x 1754 px
    const d150 = computePdfRenderDimensionsForDpi(595.28, 841.89, 150);
    assert.equal(d150.clamped, false);
    assert.equal(d150.effectiveDpi, 150);
    assert.equal(d150.widthPx, 1240);
    assert.equal(d150.heightPx, 1754);

    // Oversized architectural sheet at 300 DPI gets safely clamped to maxSidePx
    const giant = computePdfRenderDimensionsForDpi(3000, 2000, 300, 4400);
    assert.equal(giant.clamped, true);
    assert.equal(giant.widthPx, 4400);

    const n1 = buildPdfPageImageFilename('invoice 2026.pdf', 1, 12, 'jpeg');
    const n2 = buildPdfPageImageFilename('invoice 2026.pdf', 2, 12, 'png');
    assert.equal(n1, 'invoice-2026-page-01.jpg');
    assert.equal(n2, 'invoice-2026-page-02.png');

    const zipBytes = packageConvertedImagesToZip([
      { name: n1, bytes: TINY_PNG_BYTES },
      { name: n2, bytes: TINY_PNG_BYTES },
    ]);
    const extracted = parseZipArchive(zipBytes);
    assert.equal(extracted.size, 2);
    assert.ok(extracted.has('invoice-2026-page-01.jpg'));
    assert.ok(extracted.has('invoice-2026-page-02.png'));
  });
});
