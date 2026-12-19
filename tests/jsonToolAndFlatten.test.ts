import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from '@cantoo/pdf-lib';
import {
  formatJson,
  minifyJson,
  sortJsonKeysDeep,
  validateAndParseJson,
} from '../src/lib/jsonToolEngine.ts';
import { flattenPdfAcroFormAndAnnotations } from '../src/lib/pdfSecurityEngine.ts';

describe('JSON Formatter, Validator & Minifier Engine', () => {
  it('validates valid JSON and reports byte/key/depth stats', () => {
    const sample = '{"b": 2, "a": {"z": [1, true, null]}}';
    const res = validateAndParseJson(sample);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.stats.keys, 3);
    assert.equal(res.stats.maxDepth, 4);
    assert.ok(res.stats.bytes > 0);
  });

  it('rejects empty JSON input gracefully', () => {
    const res = validateAndParseJson('   \n  ');
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.equal(res.error.line, 1);
    assert.equal(res.error.column, 1);
  });

  it('pinpoints exact line and column for invalid JSON (missing comma / bad quote)', () => {
    const broken = '{\n  "name": "Ali"\n  "age": 30\n}';
    const res = validateAndParseJson(broken);
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.equal(res.error.line, 3);
    assert.ok(res.error.column >= 1);
    assert.ok(res.error.snippet.includes('"age"'));
  });

  it('formats with 2 spaces, 4 spaces, and tab indentation', () => {
    const input = '{"x":1,"y":{"z":2}}';
    const f2 = formatJson(input, 2);
    const f4 = formatJson(input, 4);
    const ft = formatJson(input, 'tab');
    assert.equal(f2.ok, true);
    assert.equal(f4.ok, true);
    assert.equal(ft.ok, true);
    if (!f2.ok || !f4.ok || !ft.ok) return;
    assert.ok(f2.output.includes('\n  "x": 1'));
    assert.ok(f4.output.includes('\n    "x": 1'));
    assert.ok(f2.output !== f4.output);
    assert.ok(ft.output.includes('\n\t"x": 1'));
  });

  it('minifies formatted JSON into a single compact line', () => {
    const pretty = '{\n  "hello": "world",\n  "nums": [1, 2, 3]\n}';
    const min = minifyJson(pretty);
    assert.equal(min.ok, true);
    if (!min.ok) return;
    assert.equal(min.output, '{"hello":"world","nums":[1,2,3]}');
    assert.ok(min.stats.bytes < Buffer.byteLength(pretty, 'utf8'));
  });

  it('sorts nested object keys alphabetically while preserving array order', () => {
    const input = { z: 1, a: { d: 4, b: 2 }, arr: [{ y: 2, x: 1 }, { b: 9, a: 8 }] };
    const sorted = sortJsonKeysDeep(input) as Record<string, unknown>;
    assert.deepEqual(Object.keys(sorted), ['a', 'arr', 'z']);
    assert.deepEqual(Object.keys(sorted.a as Record<string, unknown>), ['b', 'd']);
    const arr = sorted.arr as Array<Record<string, unknown>>;
    assert.deepEqual(Object.keys(arr[0]), ['x', 'y']);
    assert.equal(arr[0].x, 1);
    assert.equal(arr[1].a, 8);
  });
});

describe('Flatten PDF Engine Integration', () => {
  it('flattens a real minimal PDF containing an interactive text form field', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([400, 300]);
    const form = doc.getForm();
    const field = form.createTextField('contract.signer');
    field.setText('Signed by Legal');
    field.addToPage(page, { x: 40, y: 200, width: 200, height: 28 });

    const originalBytes = await doc.save({ useObjectStreams: false });
    const result = await flattenPdfAcroFormAndAnnotations(originalBytes, {
      flattenForms: true,
      stripRemainingAnnotations: true,
    });

    assert.equal(result.pageCount, 1);
    assert.equal(result.flattenedFormFields, 1);
    assert.ok(result.pdfBytes.byteLength > 0);

    const reloaded = await PDFDocument.load(result.pdfBytes);
    assert.equal(reloaded.getPageCount(), 1);
    assert.equal(reloaded.getForm().getFields().length, 0);
    for (const p of reloaded.getPages()) {
      assert.equal(p.node.Annots()?.size() ?? 0, 0);
    }
  });

  it('throws cleanly on corrupted non-PDF bytes', async () => {
    const junk = new Uint8Array([1, 2, 3, 4, 5, 6, 7]);
    await assert.rejects(() => flattenPdfAcroFormAndAnnotations(junk));
  });
});
