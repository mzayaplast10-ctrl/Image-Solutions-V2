import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBatchDimensions,
  deduplicateBatchFilenames,
  estimateBatchMemoryStatus,
  formatBatchFilename,
  runControlledQueue,
} from '../src/lib/batchEngine.ts';

test('computeBatchDimensions handles max-width, max-height, fit-box, and percent accurately', () => {
  assert.deepEqual(
    computeBatchDimensions(2000, 1000, { mode: 'max-width', width: 1000, height: 1000, percent: 100 }),
    { width: 1000, height: 500 }
  );
  // Does not upscale in max-width mode when source is smaller
  assert.deepEqual(
    computeBatchDimensions(800, 600, { mode: 'max-width', width: 1200, height: 1200, percent: 100 }),
    { width: 800, height: 600 }
  );
  assert.deepEqual(
    computeBatchDimensions(3000, 2000, { mode: 'fit-box', width: 1000, height: 1000, percent: 100 }),
    { width: 1000, height: 667 }
  );
  assert.deepEqual(
    computeBatchDimensions(1000, 500, { mode: 'percent', width: 1000, height: 500, percent: 50 }),
    { width: 500, height: 250 }
  );
});

test('formatBatchFilename applies template tokens and prevents directory traversal', () => {
  const name = formatBatchFilename({
    template: '{name}-{n}-{w}x{h}-{date}',
    originalName: '../../vacation/photo.jpg',
    index1Based: 4,
    totalCount: 25,
    width: 1200,
    height: 800,
    ext: 'webp',
    dateStr: '2026-12-16',
  });
  assert.equal(name, 'photo-004-1200x800-2026-12-16.webp');
  assert.ok(!name.includes('..'));

  const deduped = deduplicateBatchFilenames(['item.webp', 'item.webp', 'item.webp']);
  assert.deepEqual(deduped, ['item.webp', 'item-2.webp', 'item-3.webp']);
});

test('runControlledQueue enforces concurrency, isolates per-item failures, and supports cancellation', async () => {
  let active = 0;
  let maxObserved = 0;
  let cancelNow = false;

  const summary = await runControlledQueue(
    [1, 2, 3, 4, 5, 6],
    2,
    () => cancelNow,
    async (item) => {
      active++;
      maxObserved = Math.max(maxObserved, active);
      await new Promise((r) => setTimeout(r, 15));
      active--;
      if (item === 2) throw new Error('Corrupt file header');
      if (item === 4) cancelNow = true;
      return item * 10;
    }
  );

  assert.ok(maxObserved <= 2, `Expected concurrency <= 2, got ${maxObserved}`);
  assert.equal(summary.failed, 1);
  assert.ok(summary.completed >= 2);
  assert.ok(summary.cancelled >= 1);
  assert.equal(summary.results[1].error, 'Corrupt file header');
});

test('estimateBatchMemoryStatus recommends safe concurrency for heavy queues', () => {
  const light = estimateBatchMemoryStatus([200_000, 300_000, 400_000]);
  assert.equal(light.recommendedConcurrency, 3);
  assert.equal(light.heavyQueueWarning, false);

  const heavy = estimateBatchMemoryStatus([20 * 1024 * 1024, 15 * 1024 * 1024]);
  assert.equal(heavy.recommendedConcurrency, 1);
});
