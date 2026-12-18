import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, PDFName, StandardFonts } from '@cantoo/pdf-lib';
import {
  DEFAULT_PDF_PERMISSIONS,
  buildPdfComparisonReportText,
  computeMetadataDiff,
  computeTextLinesDiff,
  encryptPdfWithPassword,
  flattenPdfAcroFormAndAnnotations,
  inspectPdfSecurityAndMetadata,
  scrubPdfMetadata,
  unlockPdfWithPassword,
} from '../src/lib/pdfSecurityEngine.ts';

async function createRichSecurityTestPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const p = doc.addPage([500, 700]);
  p.drawText('Sensitive Internal Report - NID 2980512', { x: 40, y: 640, size: 12, font });

  doc.setTitle('Confidential Financial Brief');
  doc.setAuthor('Ahmed Security QA');
  doc.setSubject('Audit & Payroll');
  doc.setKeywords(['payroll', 'confidential']);
  doc.setCreator('TestWord 2026');
  doc.setProducer('Internal Pipeline v9');
  doc.setCreationDate(new Date('2026-10-10T10:00:00Z'));
  doc.setModificationDate(new Date('2026-11-11T11:00:00Z'));

  const xmpStream = doc.context.stream('<x:xmpmeta>SecretXMP</x:xmpmeta>', {
    Type: PDFName.of('Metadata'),
    Subtype: PDFName.of('XML'),
  });
  doc.catalog.set(PDFName.of('Metadata'), doc.context.register(xmpStream));
  doc.catalog.set(PDFName.of('PieceInfo'), doc.context.obj({ Illustrator: { Private: 1 } }));

  const form = doc.getForm();
  const tf = form.createTextField('employee.name');
  tf.setText('Tarek Hassan');
  tf.addToPage(p, { x: 40, y: 540, width: 220, height: 28 });

  const cb = form.createCheckBox('manager.approved');
  cb.check();
  cb.addToPage(p, { x: 40, y: 490, width: 20, height: 20 });

  return doc.save({ useObjectStreams: false });
}

describe('PDF Security, Redaction Metadata, Flattening & Diff Engine (Stage P-6)', () => {
  it('encrypts with AES-256 and enforces strict authorized password removal (never bypassing wrong passwords)', async () => {
    const raw = await createRichSecurityTestPdf();

    const enc = await encryptPdfWithPassword(raw, {
      userPassword: 'user-pass-99',
      ownerPassword: 'owner-pass-77',
      algorithm: 'AES-256',
      permissions: DEFAULT_PDF_PERMISSIONS,
    });
    assert.equal(enc.algorithm, 'AES-256');
    assert.equal(enc.hasOpenPassword, true);
    assert.equal(enc.pageCount, 1);

    // Inspecting encrypted file without password reports requiresPassword=true
    const lockedCheck = await inspectPdfSecurityAndMetadata(enc.pdfBytes);
    assert.equal(lockedCheck.isEncrypted, true);
    assert.equal(lockedCheck.requiresPassword, true);
    assert.equal(lockedCheck.wrongPassword, false);

    // Inspecting with wrong password reports wrongPassword=true
    const badCheck = await inspectPdfSecurityAndMetadata(enc.pdfBytes, 'wrong-pass');
    assert.equal(badCheck.requiresPassword, true);
    assert.equal(badCheck.wrongPassword, true);

    // Refuses unlock without explicit user authorization confirmation
    await assert.rejects(
      () =>
        unlockPdfWithPassword(enc.pdfBytes, {
          password: 'user-pass-99',
          authorizedConfirmed: false,
        }),
      /حق الوصول/
    );

    // Refuses unlock on wrong password even when checkbox is checked
    await assert.rejects(
      () =>
        unlockPdfWithPassword(enc.pdfBytes, {
          password: 'wrong-password-attempt',
          authorizedConfirmed: true,
        }),
      /غير صحيحة/
    );

    // Succeeds only when authorizedConfirmed=true AND valid password supplied
    const unlocked = await unlockPdfWithPassword(enc.pdfBytes, {
      password: 'user-pass-99',
      authorizedConfirmed: true,
    });
    assert.equal(unlocked.wasEncrypted, true);
    assert.equal(unlocked.verifiedUnencrypted, true);
    assert.equal(unlocked.pageCount, 1);

    const afterInspect = await inspectPdfSecurityAndMetadata(unlocked.pdfBytes);
    assert.equal(afterInspect.isEncrypted, false);
    assert.equal(afterInspect.requiresPassword, false);
    assert.equal(afterInspect.pageCount, 1);
  });

  it('inspects and completely scrubs /Info metadata, Dates, PieceInfo, and XMP catalog streams', async () => {
    const raw = await createRichSecurityTestPdf();
    const beforeInspect = await inspectPdfSecurityAndMetadata(raw);

    assert.equal(beforeInspect.metadata.title, 'Confidential Financial Brief');
    assert.equal(beforeInspect.metadata.author, 'Ahmed Security QA');
    assert.equal(beforeInspect.metadata.hasXmpMetadata, true);
    assert.ok(beforeInspect.metadata.xmpBytesLength > 0);
    assert.equal(beforeInspect.metadata.hasPieceInfo, true);

    const scrubbed = await scrubPdfMetadata(raw, {
      scrubTitle: true,
      scrubAuthor: true,
      scrubSubject: true,
      scrubKeywords: true,
      scrubCreatorProducer: true,
      scrubDates: true,
      scrubCustomInfo: true,
      scrubXmpStream: true,
      scrubPieceInfo: true,
      scrubJavaScript: true,
    });

    assert.ok(scrubbed.removedCount >= 8);
    assert.equal(scrubbed.after.title, undefined);
    assert.equal(scrubbed.after.author, undefined);
    assert.equal(scrubbed.after.subject, undefined);
    assert.equal(scrubbed.after.keywords, undefined);
    assert.equal(scrubbed.after.creator, undefined);
    assert.equal(scrubbed.after.producer, undefined);
    assert.equal(scrubbed.after.creationDate, undefined);
    assert.equal(scrubbed.after.modificationDate, undefined);
    assert.equal(scrubbed.after.hasXmpMetadata, false);
    assert.equal(scrubbed.after.xmpBytesLength, 0);
    assert.equal(scrubbed.after.hasPieceInfo, false);
  });

  it('flattens interactive AcroForm fields and widget annotations cleanly', async () => {
    const raw = await createRichSecurityTestPdf();
    const before = await inspectPdfSecurityAndMetadata(raw);
    assert.equal(before.hasAcroForm, true);
    assert.equal(before.formFieldCount, 2);
    assert.ok(before.annotationCount >= 2);

    const flat = await flattenPdfAcroFormAndAnnotations(raw, {
      flattenForms: true,
      stripRemainingAnnotations: false,
    });
    assert.equal(flat.flattenedFormFields, 2);
    assert.equal(flat.pageCount, 1);

    const after = await inspectPdfSecurityAndMetadata(flat.pdfBytes);
    assert.equal(after.hasAcroForm, false);
    assert.equal(after.formFieldCount, 0);
    assert.equal(after.annotationCount, 0);
  });

  it('computes accurate LCS line-by-line text diffs, metadata diffs, and comparison reports', () => {
    const textA = [
      'Clause 1: Scope of Web Platform',
      'Clause 2: Fee is USD 12,000 total',
      'Clause 3: Warranty 60 days',
    ].join('\n');

    const textB = [
      'Clause 1: Scope of Web Platform',
      'Clause 2: Fee is USD 14,500 total (updated)',
      'Clause 3: Warranty 90 days SLA',
      'Clause 4: Extra Arabic RTL support clause',
    ].join('\n');

    const diff = computeTextLinesDiff(textA, textB, 1);
    assert.equal(diff.unchangedLines, 1);
    assert.equal(diff.removedLines, 2);
    assert.equal(diff.addedLines, 3);
    assert.ok(diff.addedWords > 0 && diff.removedWords > 0);
    assert.ok(diff.textSimilarityPercent > 0 && diff.textSimilarityPercent < 100);

    const metaDiffs = computeMetadataDiff(
      {
        title: 'Draft v1',
        author: 'Team A',
        customInfoKeys: [],
        hasXmpMetadata: false,
        xmpBytesLength: 0,
        hasPieceInfo: false,
        hasJavaScript: false,
      },
      {
        title: 'Final v2',
        author: 'Team A',
        customInfoKeys: [],
        hasXmpMetadata: false,
        xmpBytesLength: 0,
        hasPieceInfo: false,
        hasJavaScript: false,
      }
    );
    assert.equal(metaDiffs.length, 1);
    assert.equal(metaDiffs[0].field, 'title');

    const report = buildPdfComparisonReportText(
      {
        fileAName: 'v1.pdf',
        fileBName: 'v2.pdf',
        pagesA: 1,
        pagesB: 1,
        overallSimilarityPercent: diff.textSimilarityPercent,
        metadataDiffs: metaDiffs,
        pageDiffs: [{ ...diff, visualDiffPercent: 3.45 }],
      },
      'ar'
    );
    assert.ok(report.includes('v1.pdf') && report.includes('v2.pdf'));
    assert.ok(report.includes('3.45%'));
  });
});
