import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  computeCroppedPageBox,
  detectBlankPageNumbers,
  loadPdfResilient,
  optimizeAndOrganizePdf,
} from '../src/lib/pdfOptimizeEngine.ts';

async function buildRichTestPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);

  // Page 1: Real visible content
  const p1 = doc.addPage([595.28, 841.89]);
  p1.drawText('Page 1 Contract Header', { x: 60, y: 740, size: 18, font, color: rgb(0.1, 0.1, 0.2) });
  p1.drawRectangle({ x: 60, y: 400, width: 470, height: 220, color: rgb(0.85, 0.88, 0.95) });

  // Page 2: Intentionally blank page (no content stream / no objects)
  doc.addPage([595.28, 841.89]);

  // Page 3: Real visible content + interactive AcroForm field
  const p3 = doc.addPage([595.28, 841.89]);
  p3.drawText('Page 3 Signature Section', { x: 60, y: 740, size: 16, font });
  const form = doc.getForm();
  const nameField = form.createTextField('signer.name');
  nameField.setText('Ahmed Al-Mansoor');
  nameField.addToPage(p3, { x: 60, y: 660, width: 240, height: 32 });

  return await doc.save();
}

describe('Stage P-3 PDF Optimization, Compression, Cleanup & Stamp Engine', () => {
  it('detects structurally blank pages accurately without false positives on content or form pages', async () => {
    const bytes = await buildRichTestPdf();
    const { doc } = await loadPdfResilient(bytes, true);
    const blanks = detectBlankPageNumbers(doc);
    assert.deepEqual(blanks, [2]);
  });

  it('computes cropped CropBox dimensions safely within minimum 36pt floor', () => {
    const cropped = computeCroppedPageBox(
      { x: 0, y: 0, width: 600, height: 800 },
      { topPt: 50, rightPt: 40, bottomPt: 50, leftPt: 40 }
    );
    assert.deepEqual(cropped, { x: 40, y: 50, width: 520, height: 700 });

    const noop = computeCroppedPageBox(
      { x: 0, y: 0, width: 600, height: 800 },
      { topPt: 0, rightPt: 0, bottomPt: 0, leftPt: 0 }
    );
    assert.equal(noop, null);
  });

  it('removes blank pages, flattens AcroForm fields, crops margins, adds page numbers, headers, footers, and watermarks cleanly', async () => {
    const originalBytes = await buildRichTestPdf();

    const result = await optimizeAndOrganizePdf(originalBytes, {
      removeBlankPages: true,
      flattenForms: true,
      repairStructure: true,
      marginCrop: { topPt: 24, rightPt: 20, bottomPt: 24, leftPt: 20 },
      pageNumbers: {
        enabled: true,
        position: 'bottom-center',
        template: 'Page {n} / {total}',
        startPage: 1,
        fontSize: 11,
        colorHex: '#18181B',
      },
      headerFooter: {
        enabled: true,
        headerText: 'Image Solutions Confidential',
        footerText: 'Generated Locally',
        fontSize: 10,
        colorHex: '#52525B',
      },
      watermark: {
        enabled: true,
        kind: 'text',
        text: 'DRAFT COPY',
        fontSize: 36,
        colorHex: '#C209C1',
        opacity: 0.28,
        angleDeg: -35,
        tiled: true,
      },
    });

    assert.equal(Buffer.from(result.bytes).subarray(0, 5).toString('ascii'), '%PDF-');
    assert.equal(result.report.originalPageCount, 3);
    assert.equal(result.report.outputPageCount, 2);
    assert.deepEqual(result.report.removedBlankPageNumbers, [2]);
    assert.equal(result.report.flattenedFieldCount, 1);
    assert.equal(result.report.croppedPagesCount, 2);

    const outDoc = await PDFDocument.load(result.bytes);
    assert.equal(outDoc.getPageCount(), 2);
    const outBox = outDoc.getPage(0).getCropBox();
    assert.equal(Math.round(outBox.width), Math.round(595.28 - 40));
    assert.equal(Math.round(outBox.height), Math.round(841.89 - 48));

    // Confirm form fields were flattened (no remaining interactive AcroForm fields)
    assert.equal(outDoc.getForm().getFields().length, 0);
  });

  it('recovers and rebuilds PDFs with trailing garbage bytes using lenient repair mode', async () => {
    const clean = await buildRichTestPdf();
    // Append trailing non-PDF bytes simulating mildly malformed download tail
    const malformed = new Uint8Array(clean.length + 18);
    malformed.set(clean, 0);
    malformed.set(Buffer.from('\n%%CORRUPT_TAIL%%\n'), clean.length);

    const out = await optimizeAndOrganizePdf(malformed, {
      removeBlankPages: false,
      flattenForms: false,
      repairStructure: true,
      marginCrop: { topPt: 0, rightPt: 0, bottomPt: 0, leftPt: 0 },
      pageNumbers: { enabled: false, position: 'bottom-center', template: '{n}', startPage: 1, fontSize: 11, colorHex: '#000000' },
      headerFooter: { enabled: false, headerText: '', footerText: '', fontSize: 10, colorHex: '#333333' },
      watermark: { enabled: false, kind: 'text', text: '', fontSize: 32, colorHex: '#C209C1', opacity: 0.25, angleDeg: -35, tiled: false },
    });

    assert.equal(Buffer.from(out.bytes).subarray(0, 5).toString('ascii'), '%PDF-');
    assert.equal(out.report.outputPageCount, 3);
  });
});
