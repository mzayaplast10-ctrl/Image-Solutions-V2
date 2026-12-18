import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeAutoColorAdjustments,
  applyEdgePreservingDenoise,
  applyPixelToneInPlace,
  applySharpenConvolution,
  hasActivePixelTone,
} from '../src/lib/pixelFilters.ts';

test('applyPixelToneInPlace adjusts exposure, highlights, shadows, temperature, tint, and vibrance', () => {
  const base = new Uint8ClampedArray([100, 100, 100, 255, 220, 180, 140, 255]);
  const copy = new Uint8ClampedArray(base);

  assert.equal(
    hasActivePixelTone({ exposure: 0, highlights: 0, shadows: 0, temperature: 0, tint: 0, vibrance: 0 }),
    false
  );

  applyPixelToneInPlace(copy, {
    exposure: 30,
    highlights: -20,
    shadows: 25,
    temperature: 20,
    tint: 10,
    vibrance: 30,
  });

  // Positive exposure and warm temperature increase red channel
  assert.ok(copy[0] > base[0]);
  // Alpha must remain preserved
  assert.equal(copy[3], 255);
  assert.equal(copy[7], 255);
});

test('applySharpenConvolution increases local edge contrast while leaving flat regions unchanged', () => {
  // 3x3 image with bright center pixel on uniform background
  const flat = new Uint8ClampedArray(3 * 3 * 4);
  for (let i = 0; i < flat.length; i += 4) {
    flat[i] = 100;
    flat[i + 1] = 100;
    flat[i + 2] = 100;
    flat[i + 3] = 255;
  }
  const flatOut = applySharpenConvolution(flat, 3, 3, 80);
  assert.deepEqual(flatOut, flat);

  const edge = new Uint8ClampedArray(flat);
  const centerIdx = (1 * 3 + 1) * 4;
  edge[centerIdx] = 150;
  edge[centerIdx + 1] = 150;
  edge[centerIdx + 2] = 150;

  const sharpened = applySharpenConvolution(edge, 3, 3, 80);
  assert.ok(sharpened[centerIdx] > edge[centerIdx], 'Center bright edge pixel should be sharpened upward');
});

test('applyEdgePreservingDenoise smooths minor noise while preserving strong edges', () => {
  // 3x3 patch with subtle +12 noise on center pixel
  const noisy = new Uint8ClampedArray(3 * 3 * 4);
  for (let i = 0; i < noisy.length; i += 4) {
    noisy[i] = 100;
    noisy[i + 1] = 100;
    noisy[i + 2] = 100;
    noisy[i + 3] = 255;
  }
  const centerIdx = (1 * 3 + 1) * 4;
  noisy[centerIdx] = 112;
  noisy[centerIdx + 1] = 112;
  noisy[centerIdx + 2] = 112;

  const denoised = applyEdgePreservingDenoise(noisy, 3, 3, 90);
  assert.ok(denoised[centerIdx] < 112 && denoised[centerIdx] >= 100, 'Minor speckle should blend toward neighbors');

  // Strong 200-level edge must be largely preserved
  const strongEdge = new Uint8ClampedArray(noisy);
  strongEdge[centerIdx] = 240;
  strongEdge[centerIdx + 1] = 240;
  strongEdge[centerIdx + 2] = 240;
  const edgeOut = applyEdgePreservingDenoise(strongEdge, 3, 3, 80);
  assert.equal(edgeOut[centerIdx], 240, 'Strong contrast edge pixel must not blur with neighbors');
});

test('analyzeAutoColorAdjustments suggests brightening dark low-contrast samples', () => {
  // Dark, low-contrast, slightly blue-tinted sample
  const darkBuf = new Uint8ClampedArray(16 * 4);
  for (let i = 0; i < darkBuf.length; i += 4) {
    darkBuf[i] = 40;
    darkBuf[i + 1] = 50;
    darkBuf[i + 2] = 70;
    darkBuf[i + 3] = 255;
  }
  const suggestion = analyzeAutoColorAdjustments(darkBuf);
  assert.ok(suggestion.exposure > 0, 'Should boost exposure on underexposed pixels');
  assert.ok(suggestion.contrast > 0, 'Should boost contrast on narrow-spread pixels');
  assert.ok(suggestion.temperature > 0, 'Should warm cool blue tint slightly');
});
