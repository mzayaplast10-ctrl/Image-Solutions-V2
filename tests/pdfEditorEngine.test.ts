import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, PDFSignature, StandardFonts, rgb } from 'pdf-lib';
import {
  applyPdfEditorEdits,
  decodeImageDataUrl,
  inspectPdfFormFields,
  normalizedBoxToPdfRect,
} from '../src/lib/pdfEditorEngine.ts';

// 1x1 purple RGBA PNG in base64 for image & signature embedding tests
const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

async function buildSampleFormPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const p1 = doc.addPage([595.28, 841.89]);
  p1.drawText('Master Service Agreement', { x: 54, y: 760, size: 18, font, color: rgb(0.1, 0.1, 0.15) });

  const form = doc.getForm();
  const tf = form.createTextField('client.fullName');
  tf.setText('Initial Client');
  tf.addToPage(p1, { x: 54, y: 690, width: 220, height: 28 });

  const cb = form.createCheckBox('client.acceptedTerms');
  cb.addToPage(p1, { x: 54, y: 640, width: 18, height: 18 });

  const dd = form.createDropdown('client.plan');
  dd.setOptions(['Standard', 'Enterprise']);
  dd.select('Standard');
  dd.addToPage(p1, { x: 54, y: 590, width: 180, height: 26 });

  doc.addPage([595.28, 841.89]);
  return await doc.save();
}

describe('Stage P-4 PDF Editor, Annotations, Visual Signatures & AcroForm Engine', () => {
  it('converts top-left normalized box coordinates to bottom-left PDF point coordinates accurately', () => {
    const rect = normalizedBoxToPdfRect({ x: 0.1, y: 0.2, width: 0.3, height: 0.25 }, 600, 800);
    assert.deepEqual(rect, { x: 60, y: 440, width: 180, height: 200 });
  });

  it('decodes base64 PNG/JPEG data URLs safely without network calls', () => {
    const decoded = decodeImageDataUrl(TINY_PNG_DATA_URL);
    assert.equal(decoded.kind, 'png');
    assert.equal(decoded.bytes[0], 0x89);
    assert.equal(decoded.bytes[1], 0x50);
  });

  it('inspects existing AcroForm fields with normalized widget coordinates per page', async () => {
    const pdf = await buildSampleFormPdf();
    const inspected = await inspectPdfFormFields(pdf);
    assert.equal(inspected.pageCount, 2);
    assert.equal(inspected.fields.length, 3);

    const textEntry = inspected.fields.find((f) => f.name === 'client.fullName');
    assert.ok(textEntry);
    assert.equal(textEntry.kind, 'text');
    assert.equal(textEntry.value, 'Initial Client');
    assert.equal(textEntry.widgets.length, 1);
    assert.equal(textEntry.widgets[0].pageNumber, 1);

    const checkEntry = inspected.fields.find((f) => f.name === 'client.acceptedTerms');
    assert.ok(checkEntry);
    assert.equal(checkEntry.kind, 'checkbox');
    assert.equal(checkEntry.checked, false);
  });

  it('applies text overlays, images, drawn signatures, highlights, notes, shapes, pen strokes, fills forms, and creates new text/checkbox/signature AcroForm fields', async () => {
    const source = await buildSampleFormPdf();

    const result = await applyPdfEditorEdits(source, {
      formUpdates: [
        { name: 'client.fullName', kind: 'text', value: 'Sara Al-Rashid' },
        { name: 'client.acceptedTerms', kind: 'checkbox', checked: true },
        { name: 'client.plan', kind: 'dropdown', value: 'Enterprise' },
      ],
      items: [
        {
          id: 'txt-1',
          kind: 'text',
          pageNumber: 1,
          x: 0.1,
          y: 0.12,
          width: 0.4,
          height: 0.08,
          text: 'Approved Overlay Label',
          fontSizePt: 14,
          colorHex: '#18181B',
          backgroundHex: null,
          align: 'left',
          opacity: 1,
        },
        {
          id: 'sig-1',
          kind: 'signature',
          pageNumber: 1,
          x: 0.55,
          y: 0.72,
          width: 0.28,
          height: 0.09,
          imageDataUrl: TINY_PNG_DATA_URL,
          label: 'Client Sign',
          opacity: 0.95,
        },
        {
          id: 'img-1',
          kind: 'image',
          pageNumber: 2,
          x: 0.2,
          y: 0.2,
          width: 0.2,
          height: 0.12,
          imageDataUrl: TINY_PNG_DATA_URL,
          label: 'Brand Stamp',
          opacity: 1,
        },
        {
          id: 'hl-1',
          kind: 'highlight',
          pageNumber: 1,
          x: 0.1,
          y: 0.08,
          width: 0.35,
          height: 0.03,
          colorHex: '#FACC15',
          strokeWidthPt: 2,
          opacity: 0.35,
        },
        {
          id: 'note-1',
          kind: 'note',
          pageNumber: 1,
          x: 0.82,
          y: 0.14,
          width: 0.06,
          height: 0.04,
          author: 'Auditor',
          text: 'Verified clause 3.2',
          colorHex: '#F59E0B',
          createdAtIso: '2026-12-16T14:40:00.000Z',
          opacity: 1,
        },
        {
          id: 'arrow-1',
          kind: 'shape',
          pageNumber: 1,
          x: 0.4,
          y: 0.5,
          width: 0.22,
          height: 0.06,
          shapeType: 'arrow',
          strokeHex: '#C209C1',
          fillHex: null,
          strokeWidthPt: 2,
          opacity: 0.9,
        },
        {
          id: 'pen-1',
          kind: 'pen',
          pageNumber: 2,
          x: 0.15,
          y: 0.4,
          width: 0.3,
          height: 0.15,
          points: [
            { nx: 0, ny: 0.2 },
            { nx: 0.5, ny: 0.8 },
            { nx: 1, ny: 0.3 },
          ],
          strokeHex: '#0F172A',
          strokeWidthPt: 2.5,
          opacity: 1,
        },
        {
          id: 'form-new-text',
          kind: 'form-field',
          pageNumber: 2,
          x: 0.1,
          y: 0.65,
          width: 0.35,
          height: 0.05,
          fieldType: 'text',
          fieldName: 'reviewer.notes',
          defaultValue: 'Ready',
          checked: false,
          opacity: 1,
        },
        {
          id: 'form-new-cb',
          kind: 'form-field',
          pageNumber: 2,
          x: 0.1,
          y: 0.72,
          width: 0.04,
          height: 0.04,
          fieldType: 'checkbox',
          fieldName: 'reviewer.confirmed',
          defaultValue: '',
          checked: true,
          opacity: 1,
        },
        {
          id: 'form-new-sig',
          kind: 'form-field',
          pageNumber: 2,
          x: 0.52,
          y: 0.7,
          width: 0.32,
          height: 0.09,
          fieldType: 'signature',
          fieldName: 'reviewer.signatureBox',
          defaultValue: '',
          checked: false,
          opacity: 1,
        },
      ],
      flattenForms: false,
    });

    assert.equal(Buffer.from(result.bytes).subarray(0, 5).toString('ascii'), '%PDF-');
    assert.equal(result.report.addedTextCount, 1);
    assert.equal(result.report.addedImageCount, 1);
    assert.equal(result.report.addedSignatureCount, 1);
    assert.equal(result.report.addedMarkupCount, 1);
    assert.equal(result.report.addedNoteCount, 1);
    assert.equal(result.report.addedShapeOrPenCount, 2);
    assert.equal(result.report.createdFormFieldCount, 3);
    assert.equal(result.report.updatedFormFieldCount, 3);

    // Reload output PDF to verify form updates + new text/checkbox/signature fields + sticky note annotation
    const outDoc = await PDFDocument.load(result.bytes);
    const outForm = outDoc.getForm();
    assert.equal(outForm.getTextField('client.fullName').getText(), 'Sara Al-Rashid');
    assert.equal(outForm.getCheckBox('client.acceptedTerms').isChecked(), true);
    assert.deepEqual(outForm.getDropdown('client.plan').getSelected(), ['Enterprise']);
    assert.equal(outForm.getTextField('reviewer.notes').getText(), 'Ready');
    assert.equal(outForm.getCheckBox('reviewer.confirmed').isChecked(), true);

    const sigField = outForm.getField('reviewer.signatureBox');
    assert.ok(sigField instanceof PDFSignature, 'Created signature field should load back as PDFSignature');

    const page1Annots = outDoc.getPage(0).node.Annots();
    assert.ok(page1Annots && page1Annots.size() >= 4, 'Expected AcroForm widgets plus sticky note annotation on page 1');
  });
});
