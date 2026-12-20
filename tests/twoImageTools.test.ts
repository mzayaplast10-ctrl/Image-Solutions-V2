import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDilatedOutlineMask,
  computeStickerFitRect,
  evaluateStickerFileLimits,
  removeBorderBackgroundRgba,
  STICKER_CANVAS_SIZE,
  TELEGRAM_MAX_STATIC_BYTES,
  WHATSAPP_MAX_STATIC_BYTES,
} from '../src/lib/whatsappStickerEngine.ts';
import {
  analyzePhotoLuma,
  PHOTO_RESTORE_PRESETS,
  restoreAndColorizeRgba,
} from '../src/lib/photoColorizerEngine.ts';

function makeSolidRgba(w: number, h: number, r: number, g: number, b: number, a = 255): Uint8ClampedArray {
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

describe('WhatsApp & Telegram Sticker Engine', () => {
  it('computes contain and cover fit rectangles centered inside 512x512 canvas', () => {
    const contain = computeStickerFitRect(1000, 500, STICKER_CANVAS_SIZE, 26, 'contain');
    assert.equal(Math.round(contain.dw), 460);
    assert.equal(Math.round(contain.dh), 230);
    assert.equal(Math.round(contain.dx), 26);
    assert.equal(Math.round(contain.dy), 141);

    const cover = computeStickerFitRect(1000, 500, STICKER_CANVAS_SIZE, 26, 'cover');
    assert.equal(Math.round(cover.dh), 460);
    assert.equal(Math.round(cover.dw), 920);
    assert.ok(cover.dx < 0);
  });

  it('removes connected white border background while preserving inner dark subject and enclosed white pixels', () => {
    const w = 10;
    const h = 10;
    const img = makeSolidRgba(w, h, 255, 255, 255, 255);
    // Draw a closed dark ring from (2,2) to (7,7) enclosing white pixels inside (3..6, 3..6)
    for (let y = 2; y <= 7; y++) {
      for (let x = 2; x <= 7; x++) {
        const isBorder = x === 2 || x === 7 || y === 2 || y === 7;
        if (isBorder) {
          const i = (y * w + x) * 4;
          img[i] = 20;
          img[i + 1] = 30;
          img[i + 2] = 40;
          img[i + 3] = 255;
        }
      }
    }

    const stripped = removeBorderBackgroundRgba(img, w, h, 24);
    assert.equal(stripped[3], 0, 'Top-left white border must become transparent');
    assert.equal(stripped[(2 * w + 2) * 4 + 3], 255, 'Dark ring pixel must stay opaque');
    assert.equal(stripped[(4 * w + 4) * 4 + 3], 255, 'Enclosed interior white pixel must stay opaque');
  });

  it('builds a circular dilated outline mask around opaque pixels', () => {
    const w = 9;
    const h = 9;
    const img = makeSolidRgba(w, h, 0, 0, 0, 0);
    // Single opaque center pixel at (4,4)
    const center = (4 * w + 4) * 4;
    img[center] = 255;
    img[center + 3] = 255;

    const mask = buildDilatedOutlineMask(img, w, h, 2);
    assert.equal(mask[4 * w + 4], 255, 'Center pixel is included');
    assert.equal(mask[4 * w + 6], 255, 'Horizontal distance 2 pixel is included');
    assert.equal(mask[2 * w + 4], 255, 'Vertical distance 2 pixel is included');
    assert.equal(mask[2 * w + 2], 0, 'Diagonal corner (dist sqrt(8) > 2) must stay excluded');
  });

  it('evaluates WhatsApp (100 KB) and Telegram (512 KB) size guidelines accurately', () => {
    const small = evaluateStickerFileLimits(WHATSAPP_MAX_STATIC_BYTES - 1, 'webp');
    assert.deepEqual(small, { withinWhatsApp: true, withinTelegram: true });

    const medium = evaluateStickerFileLimits(WHATSAPP_MAX_STATIC_BYTES + 1024, 'webp');
    assert.deepEqual(medium, { withinWhatsApp: false, withinTelegram: true });

    const large = evaluateStickerFileLimits(TELEGRAM_MAX_STATIC_BYTES + 1024, 'png');
    assert.deepEqual(large, { withinWhatsApp: false, withinTelegram: false });
  });
});

describe('Old Photo Colorizer & Restorer Engine', () => {
  it('detects grayscale and faded low-dynamic-range photos', () => {
    const w = 16;
    const h = 8;
    const faded = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = 90 + Math.round((x / (w - 1)) * 70); // range 90..160 (faded gray)
        const i = (y * w + x) * 4;
        faded[i] = v;
        faded[i + 1] = v;
        faded[i + 2] = v;
        faded[i + 3] = 255;
      }
    }
    const analysis = analyzePhotoLuma(faded);
    assert.equal(analysis.isLikelyGrayscale, true);
    assert.equal(analysis.isFaded, true);
    assert.ok(analysis.dynamicRange < 100);
  });

  it('stretches faded contrast with autoLevels, applies split-tone colorization, and preserves transparent pixels', () => {
    assert.equal(PHOTO_RESTORE_PRESETS.length, 6);
    const w = 12;
    const h = 6;
    const src = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = 80 + Math.round((x / (w - 1)) * 90);
        const i = (y * w + x) * 4;
        src[i] = v;
        src[i + 1] = v;
        src[i + 2] = v;
        src[i + 3] = x === 0 && y === 0 ? 0 : 255;
      }
    }

    const restored = restoreAndColorizeRgba(src, w, h, {
      presetId: 'golden-vintage',
      colorizeStrength: 80,
      autoLevels: true,
      contrast: 15,
      brightness: 0,
      warmth: 10,
      sharpness: 25,
      denoise: 20,
      saturation: 110,
    });

    assert.equal(restored[3], 0, 'Transparent pixel alpha must remain 0');

    // Verify dynamic range stretched significantly
    const before = analyzePhotoLuma(src);
    const after = analyzePhotoLuma(restored);
    assert.ok(after.dynamicRange > before.dynamicRange, `Expected expanded range (${after.dynamicRange} > ${before.dynamicRange})`);
    assert.equal(after.isLikelyGrayscale, false, 'Colorized output should no longer be grayscale');
  });
});
