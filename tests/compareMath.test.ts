import test from 'node:test';
import assert from 'node:assert/strict';
import { computeComparePercentFromPointer } from '../src/lib/compareMath.ts';

test('computeComparePercentFromPointer maps pointer X to 0..100 cleanly', () => {
  assert.equal(computeComparePercentFromPointer(100, 100, 400), 0);
  assert.equal(computeComparePercentFromPointer(300, 100, 400), 50);
  assert.equal(computeComparePercentFromPointer(500, 100, 400), 100);
  assert.equal(computeComparePercentFromPointer(25, 100, 400), 0);
  assert.equal(computeComparePercentFromPointer(650, 100, 400), 100);
  assert.equal(computeComparePercentFromPointer(200, 100, 0), 50);
});
