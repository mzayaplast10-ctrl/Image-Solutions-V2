import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computePaginationSlices,
  replaceHeaderFooterTokens,
} from '../src/lib/excelPdfExporter.ts';

test('replaceHeaderFooterTokens substitutes &P, &N, &D case-insensitively', () => {
  const result = replaceHeaderFooterTokens(
    'تقرير &D — صفحة &P من &n',
    2,
    5,
    '2026-12-20'
  );
  assert.equal(result, 'تقرير 2026-12-20 — صفحة 2 من 5');
});

test('replaceHeaderFooterTokens returns empty string for blank input', () => {
  assert.equal(replaceHeaderFooterTokens('', 1, 1, '2026-12-20'), '');
});

test('computePaginationSlices keeps rows on a single page when they fit', () => {
  const slices = computePaginationSlices([40, 40, 40], 200);
  assert.deepEqual(slices, [{ startRow: 0, endRow: 2 }]);
});

test('computePaginationSlices splits cleanly at exact page boundaries', () => {
  const slices = computePaginationSlices([50, 50, 50, 50], 100);
  assert.deepEqual(slices, [
    { startRow: 0, endRow: 1 },
    { startRow: 2, endRow: 3 },
  ]);
});

test('computePaginationSlices handles overflow across multiple pages', () => {
  const slices = computePaginationSlices([60, 60, 60, 60, 60], 130);
  assert.deepEqual(slices, [
    { startRow: 0, endRow: 1 },
    { startRow: 2, endRow: 3 },
    { startRow: 4, endRow: 4 },
  ]);
});

test('computePaginationSlices never stalls on an oversized single row', () => {
  const slices = computePaginationSlices([500, 40, 40], 100);
  assert.deepEqual(slices, [
    { startRow: 0, endRow: 0 },
    { startRow: 1, endRow: 2 },
  ]);
});

test('computePaginationSlices handles empty array safely', () => {
  const slices = computePaginationSlices([], 200);
  assert.deepEqual(slices, [{ startRow: 0, endRow: 0 }]);
});
