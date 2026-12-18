import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, rgb } from 'pdf-lib';
import {
  buildPdfFromPlan,
  createBlankPagePlanItem,
  deletePageItemsByIds,
  extractPagesSubsetPdf,
  insertPageItemsAt,
  inspectPdfDocument,
  packageSplitPdfsToZip,
  parsePageRangesExpression,
  reorderPageItems,
  rotatePageItemsByIds,
  splitPlanIntoMultiplePdfs,
} from '../src/lib/pdfPagesEngine.ts';
import { parseZipArchive } from '../src/lib/zipArchive.ts';

async function createSamplePdf(pageSizes: Array<[number, number]>, markerColor: [number, number, number]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  pageSizes.forEach(([w, h], idx) => {
    const p = doc.addPage([w, h]);
    p.drawRectangle({ x: 20, y: 20, width: 60, height: 40, color: rgb(...markerColor) });
    p.drawText(`Sample-${idx + 1}`, { x: 24, y: h - 40, size: 14 });
  });
  return await doc.save();
}

describe('Stage P-1 PDF Pages Engine', () => {
  it('parses page range strings and handles single/reverse/combined ranges safely', () => {
    assert.deepEqual(parsePageRangesExpression('1, 3-5, 2', 6), [0, 2, 3, 4, 1]);
    assert.deepEqual(parsePageRangesExpression('4-2', 5), [3, 2, 1]);
    assert.throws(() => parsePageRangesExpression('0-2', 5));
    assert.throws(() => parsePageRangesExpression('7', 5));
  });

  it('merges multiple PDFs, reorders pages, rotates 90 degrees, adds blank pages, and inserts pages from another file without mutating source bytes', async () => {
    const pdfABytes = await createSamplePdf(
      [
        [400, 600],
        [500, 700],
      ],
      [0.8, 0.2, 0.6]
    );
    const pdfBBytes = await createSamplePdf([[300, 500]], [0.1, 0.6, 0.9]);
    const originalASnapshot = Buffer.from(pdfABytes);

    const inspectedA = await inspectPdfDocument(pdfABytes, 'docA.pdf', 'src-a');
    const inspectedB = await inspectPdfDocument(pdfBBytes, 'docB.pdf', 'src-b');
    assert.equal(inspectedA.source.pageCount, 2);
    assert.equal(inspectedB.source.pageCount, 1);

    const sources = new Map<string, Uint8Array>([
      ['src-a', pdfABytes],
      ['src-b', pdfBBytes],
    ]);

    // 1. Merge & insert docB between page 1 and page 2 of docA
    let plan = insertPageItemsAt(inspectedA.pages, 1, inspectedB.pages);
    assert.equal(plan.length, 3);
    assert.equal(plan[1].sourceId, 'src-b');

    // 2. Add a blank page at index 2
    const blank = createBlankPagePlanItem(595.28, 841.89);
    plan = insertPageItemsAt(plan, 2, [blank]);
    assert.equal(plan.length, 4);

    // 3. Drag/reorder index 3 -> index 0
    plan = reorderPageItems(plan, 3, 0);
    assert.equal(plan[0].sourceId, 'src-a');
    assert.equal(plan[0].sourcePageIndex, 1);

    // 4. Rotate first page +90°
    plan = rotatePageItemsByIds(plan, new Set([plan[0].id]), 90);
    assert.equal(plan[0].addedRotationDeg, 90);

    // 5. Build new PDF
    const outBytes = await buildPdfFromPlan(sources, plan);
    assert.ok(Buffer.from(outBytes).subarray(0, 5).toString('ascii') === '%PDF-');

    const loadedOut = await PDFDocument.load(outBytes);
    assert.equal(loadedOut.getPageCount(), 4);
    assert.equal(loadedOut.getPage(0).getRotation().angle, 90);
    assert.equal(Math.round(loadedOut.getPage(3).getSize().width), 595);

    // Confirm original source PDF bytes were never mutated
    assert.equal(Buffer.compare(Buffer.from(pdfABytes), originalASnapshot), 0);

    // 6. Delete blank page cleanly
    plan = deletePageItemsByIds(plan, new Set([blank.id]));
    assert.equal(plan.length, 3);
  });

  it('extracts specific pages and splits into separate PDFs + ZIP archive cleanly', async () => {
    const pdfBytes = await createSamplePdf(
      [
        [400, 600],
        [420, 620],
        [440, 640],
        [460, 660],
      ],
      [0.3, 0.7, 0.4]
    );
    const inspected = await inspectPdfDocument(pdfBytes, 'report.pdf', 'src-main');
    const sources = new Map<string, Uint8Array>([['src-main', pdfBytes]]);

    // Extract pages 2 and 4 -> single PDF with 2 pages
    const extractedBytes = await extractPagesSubsetPdf(sources, inspected.pages, [1, 3]);
    const extractedDoc = await PDFDocument.load(extractedBytes);
    assert.equal(extractedDoc.getPageCount(), 2);
    assert.equal(Math.round(extractedDoc.getPage(0).getSize().width), 420);
    assert.equal(Math.round(extractedDoc.getPage(1).getSize().width), 460);

    // Split by custom groups "1-2; 3-4" and package into ZIP
    const splitOutputs = await splitPlanIntoMultiplePdfs({
      sources,
      plan: inspected.pages,
      baseName: 'report',
      mode: 'custom-groups',
      customGroupsExpr: '1-2; 3-4',
    });
    assert.equal(splitOutputs.length, 2);
    assert.equal(splitOutputs[0].name, 'report-part-01.pdf');
    assert.equal(splitOutputs[1].name, 'report-part-02.pdf');

    const zipBytes = packageSplitPdfsToZip(splitOutputs);
    const unzipped = parseZipArchive(zipBytes);
    assert.equal(unzipped.size, 2);
    const part2Bytes = unzipped.get('report-part-02.pdf');
    assert.ok(part2Bytes, 'Expected report-part-02.pdf inside ZIP');
    const part2Doc = await PDFDocument.load(part2Bytes);
    assert.equal(part2Doc.getPageCount(), 2);
  });
});
