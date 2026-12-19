import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSearchText, searchTools, suggestNearbyTools } from '../src/lib/search.ts';
import { clampCropRect, computeAspectDimensions, formatBytes } from '../src/lib/imageEngine.ts';
import { TOOLS } from '../src/registry/tools.ts';

test('normalizeSearchText normalizes Arabic diacritics, tatweel, alef, teh marbuta, and alef maksura', () => {
  assert.equal(normalizeSearchText('تَغْيِيرُ حَجْمِ الصُّورَةِ'), 'تغيير حجم الصوره');
  assert.equal(normalizeSearchText('إزالة الخلفيـــة'), 'ازاله الخلفيه');
  assert.equal(normalizeSearchText('أبعاد آمنة إلى ي'), 'ابعاد امنه الي ي');
});

test('searchTools finds Arabic tools via synonyms and normalized text', () => {
  const res = searchTools('تصغير الصورة');
  assert.ok(res.length > 0);
  assert.equal(res[0].tool.id, 'resize-image');
});

test('searchTools handles English queries and format keywords', () => {
  const res = searchTools('webp converter');
  assert.ok(res.length > 0);
  assert.equal(res[0].tool.id, 'convert-image');
});

test('searchTools handles minor 1-character typos', () => {
  const res = searchTools('reszie');
  assert.ok(res.length > 0);
  assert.equal(res[0].tool.id, 'resize-image');
});

test('searchTools ranks available tools ahead of upcoming tools', () => {
  const res = searchTools('تصغير');
  const firstAvailableIdx = res.findIndex((r) => r.tool.status === 'available');
  const firstUpcomingIdx = res.findIndex((r) => r.tool.status === 'upcoming');
  if (firstUpcomingIdx !== -1) {
    assert.ok(firstAvailableIdx < firstUpcomingIdx);
  }
});

test('searchTools respects section filter and returns nearby suggestions', () => {
  const pdfOnly = searchTools('دمج', { section: 'pdf' });
  assert.ok(pdfOnly.length > 0);
  assert.ok(pdfOnly.every((item) => item.tool.section === 'pdf'));

  const nearby = suggestNearbyTools('image', 4);
  assert.equal(nearby.length, 4);
  assert.ok(nearby.every((t) => t.status === 'available'));
});

test('every available tool has 10 unique FAQs', () => {
  const available = TOOLS.filter((t) => t.status === 'available');
  assert.equal(available.length, 76);
  for (const tool of available) {
    assert.equal(tool.faqs.length, 10, `Tool ${tool.id} should have 10 FAQs`);
    const uniqueQ = new Set(tool.faqs.map((f) => f.questionAr));
    assert.equal(uniqueQ.size, 10, `Tool ${tool.id} should have unique FAQs`);
  }
});

test('computeAspectDimensions preserves ratio when locked', () => {
  const res = computeAspectDimensions(1600, 900, 'width', 800, true, 1600, 900);
  assert.deepEqual(res, { width: 800, height: 450 });

  const unlocked = computeAspectDimensions(1600, 900, 'width', 800, false, 1600, 900);
  assert.deepEqual(unlocked, { width: 800, height: 900 });
});

test('clampCropRect keeps bounds within 0..1 and minimum size', () => {
  const clamped = clampCropRect({ x: -0.2, y: 0.98, width: 1.5, height: 0.5 });
  assert.ok(clamped.x >= 0 && clamped.y <= 0.95);
  assert.ok(clamped.x + clamped.width <= 1.0001);
  assert.ok(clamped.y + clamped.height <= 1.0001);
});

test('formatBytes formats B, KB, and MB cleanly', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(1048576), '1.00 MB');
});
