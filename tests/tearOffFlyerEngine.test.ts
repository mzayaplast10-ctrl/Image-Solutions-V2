import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFlyerPdfBytes,
  computeTearOffStripLayouts,
  createDefaultFlyerState,
  FLYER_A4_HEIGHT,
  FLYER_A4_WIDTH,
  FLYER_PRESETS,
  getFlyerPreset,
} from '../src/lib/tearOffFlyerEngine.ts';

describe('Printable Tear-Off Flyer Engine', () => {
  it('provides 6 distinct bilingual A4 flyer presets and safe fallback lookup', () => {
    assert.equal(FLYER_PRESETS.length, 6);
    const ids = new Set(FLYER_PRESETS.map((p) => p.id));
    assert.equal(ids.size, 6);
    assert.equal(getFlyerPreset('lost-found').id, 'lost-found');

    const ar = createDefaultFlyerState('ar');
    const en = createDefaultFlyerState('en');
    assert.equal(ar.lang, 'ar');
    assert.equal(en.lang, 'en');
    assert.ok(ar.headline.length > 5);
    assert.ok(en.headline.length > 5);
  });

  it('computes equal-width vertical tear-off contact strip geometry safely', () => {
    const strips6 = computeTearOffStripLayouts(FLYER_A4_WIDTH, FLYER_A4_HEIGHT, 6, 24, 254);
    assert.equal(strips6.length, 6);
    assert.equal(strips6[0].x, 24);
    assert.ok(Math.abs(strips6[5].x + strips6[5].width - (FLYER_A4_WIDTH - 24)) < 1e-6);
    assert.ok(strips6.every((s) => Math.abs(s.width - strips6[0].width) < 1e-6));
    assert.ok(strips6.every((s) => s.y === FLYER_A4_HEIGHT - 254));

    // Clamp extreme counts safely
    assert.equal(computeTearOffStripLayouts(FLYER_A4_WIDTH, FLYER_A4_HEIGHT, 1).length, 3);
    assert.equal(computeTearOffStripLayouts(FLYER_A4_WIDTH, FLYER_A4_HEIGHT, 50).length, 12);
  });

  it('embeds a valid PNG into a true A4 PDF document via pdf-lib', async () => {
    // 1x1 transparent PNG bytes
    const tinyPngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const pngBytes = Uint8Array.from(Buffer.from(tinyPngBase64, 'base64'));
    const pdfBytes = await buildFlyerPdfBytes(pngBytes);
    assert.ok(pdfBytes.length > 300);
    assert.equal(String.fromCharCode(...pdfBytes.subarray(0, 5)), '%PDF-');
  });
});
