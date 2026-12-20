import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBiometricGuides,
  computeFramingDrawRect,
  computePrintSheetLayout,
  mmToPx,
  PASSPORT_PRESETS,
  replaceSolidBorderBackgroundRgba,
} from '../src/lib/passportPhotoEngine.ts';
import {
  buildGif89aBytes,
  computeGifFrameFitRect,
  expandBoomerangFrames,
  msToCentiseconds,
  parseGifHeaderSummary,
} from '../src/lib/gifEncoderEngine.ts';

function makeSolidFrame(w: number, h: number, r: number, g: number, b: number, a = 255): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    buf[i] = r;
    buf[i + 1] = g;
    buf[i + 2] = b;
    buf[i + 3] = a;
  }
  return buf;
}

describe('Passport & ID Photo Engine', () => {
  it('converts official millimeter dimensions to exact 300 DPI pixels', () => {
    assert.equal(mmToPx(35, 300), 413);
    assert.equal(mmToPx(45, 300), 531);
    assert.equal(mmToPx(50.8, 300), 600); // 2 inches
    assert.equal(PASSPORT_PRESETS.length, 6);
  });

  it('tiles multiple 35x45 mm photos cleanly onto a 4x6 inch print sheet', () => {
    const layout = computePrintSheetLayout(35, 45, 152.4, 101.6, 300, 3, 4);
    assert.ok(layout.totalCopies >= 6, `Expected >= 6 copies on 4x6 sheet, got ${layout.totalCopies}`);
    assert.equal(layout.slots.length, layout.cols * layout.rows);
    for (const slot of layout.slots) {
      assert.ok(slot.x >= 0 && slot.y >= 0);
      assert.ok(slot.x + slot.w <= layout.sheetWidthPx);
      assert.ok(slot.y + slot.h <= layout.sheetHeightPx);
    }
  });

  it('computes biometric guides and pan/zoom framing rectangles accurately', () => {
    const guides = computeBiometricGuides(531, 0.44);
    assert.ok(guides.crownLineY < guides.eyeLineY);
    assert.ok(guides.eyeLineY < guides.chinLineY);
    assert.ok(guides.headHeightPx > 300);

    const baseRect = computeFramingDrawRect(800, 1000, 400, 500, 1.0, 0, 0);
    assert.equal(Math.round(baseRect.dw), 400);
    assert.equal(Math.round(baseRect.dh), 500);

    const zoomed = computeFramingDrawRect(800, 1000, 400, 500, 1.5, 0.2, -0.1);
    assert.equal(Math.round(zoomed.dw), 600);
    assert.ok(zoomed.dx > (400 - 600) / 2);
  });

  it('replaces connected solid border background while preserving inner dark subject', () => {
    const w = 10;
    const h = 10;
    const buf = makeSolidFrame(w, h, 230, 232, 236, 255);
    // Draw a dark inner square (subject)
    for (let y = 3; y <= 8; y++) {
      for (let x = 3; x <= 6; x++) {
        const i = (y * w + x) * 4;
        buf[i] = 35;
        buf[i + 1] = 45;
        buf[i + 2] = 60;
      }
    }

    const replaced = replaceSolidBorderBackgroundRgba(buf, w, h, '#FFFFFF', 30);
    assert.equal(replaced[0], 255);
    assert.equal(replaced[1], 255);
    assert.equal(replaced[2], 255);
    const subjectIdx = (5 * w + 4) * 4;
    assert.equal(replaced[subjectIdx], 35);
    assert.equal(replaced[subjectIdx + 1], 45);
    assert.equal(replaced[subjectIdx + 2], 60);
  });
});

describe('Animated GIF89a Encoder Engine', () => {
  it('converts milliseconds to centiseconds and expands boomerang frame sequences', () => {
    assert.equal(msToCentiseconds(350), 35);
    assert.equal(msToCentiseconds(5), 2);
    assert.deepEqual(expandBoomerangFrames([1, 2, 3, 4]), [1, 2, 3, 4, 3, 2]);
    assert.deepEqual(expandBoomerangFrames([1, 2]), [1, 2]);
  });

  it('computes contain and cover fit rectangles cleanly', () => {
    const cover = computeGifFrameFitRect(400, 200, 200, 200, 'cover');
    assert.equal(Math.round(cover.dw), 400);
    assert.equal(Math.round(cover.dh), 200);
    assert.equal(Math.round(cover.dx), -100);

    const contain = computeGifFrameFitRect(400, 200, 200, 200, 'contain');
    assert.equal(Math.round(contain.dw), 200);
    assert.equal(Math.round(contain.dh), 100);
    assert.equal(Math.round(contain.dy), 50);
  });

  it('encodes a strictly valid multi-frame GIF89a binary with optional boomerang loop', () => {
    const w = 16;
    const h = 12;
    const f1 = { rgba: makeSolidFrame(w, h, 76, 29, 149), width: w, height: h, delayCs: 20 };
    const f2 = { rgba: makeSolidFrame(w, h, 147, 51, 234), width: w, height: h, delayCs: 20 };
    const f3 = { rgba: makeSolidFrame(w, h, 16, 185, 129), width: w, height: h, delayCs: 20 };

    const bytes = buildGif89aBytes([f1, f2, f3], {
      width: w,
      height: h,
      loopCount: 0,
      boomerang: true,
      maxColors: 32,
    });

    const summary = parseGifHeaderSummary(bytes);
    assert.equal(summary.signature, 'GIF89a');
    assert.equal(summary.width, w);
    assert.equal(summary.height, h);
    assert.equal(summary.frameCount, 4); // [f1, f2, f3, f2]
    assert.equal(summary.hasTrailer, true);
  });
});
