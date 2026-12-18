import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeImageComparisonMetrics,
  computeRgbaDiffStats,
  computeSplitPercent,
  detectImageFormatLabel,
  formatAspectRatio,
} from '../src/lib/imageCompareEngine.ts';
import {
  buildEncodedBase64Outputs,
  bytesToBase64,
  detectImageMimeFromMagicBytes,
  parseBase64ImageInput,
} from '../src/lib/base64ImageEngine.ts';

describe('Image Compare Slider & Base64 Converter Engines', () => {
  it('computes split percentages, aspect ratios, format labels, and comparison deltas accurately', () => {
    assert.equal(computeSplitPercent(150, 50, 200), 50);
    assert.equal(computeSplitPercent(0, 50, 200), 0);
    assert.equal(computeSplitPercent(500, 50, 200), 100);
    assert.equal(formatAspectRatio(1920, 1080), '16:9');
    assert.equal(detectImageFormatLabel('image/webp', 'photo.webp'), 'WebP');

    const metrics = computeImageComparisonMetrics(
      {
        name: 'original.jpg',
        mimeType: 'image/jpeg',
        formatLabel: 'JPG',
        fileSizeBytes: 200_000,
        width: 1600,
        height: 900,
      },
      {
        name: 'compressed.webp',
        mimeType: 'image/webp',
        formatLabel: 'WebP',
        fileSizeBytes: 50_000,
        width: 1600,
        height: 900,
      }
    );

    assert.equal(metrics.sizeDeltaBytes, -150_000);
    assert.equal(metrics.sizeDiffPercent, -75);
    assert.equal(metrics.compressionRatioText, '4.00×');
    assert.equal(metrics.dimensionsMatch, true);
    assert.equal(metrics.formatChanged, true);
    assert.equal(metrics.aspectA, '16:9');

    const a = new Uint8ClampedArray([100, 150, 200, 255, 50, 60, 70, 255]);
    const b = new Uint8ClampedArray([100, 150, 200, 255, 50, 60, 70, 255]);
    const identical = computeRgbaDiffStats(a, b);
    assert.equal(identical.similarityPercent, 100);
    assert.equal(identical.changedPixelRatioPercent, 0);
  });

  it('encodes image bytes into Data URI/CSS/HTML snippets and decodes raw Base64 via magic bytes', () => {
    // 1x1 PNG binary signature + minimal payload
    const pngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);
    const rawB64 = bytesToBase64(pngBytes);
    const encoded = buildEncodedBase64Outputs({
      rawBase64: rawB64,
      mimeType: 'image/png',
      binaryBytes: pngBytes.length,
      width: 1,
      height: 1,
      altText: 'pixel',
    });

    assert.ok(encoded.dataUri.startsWith('data:image/png;base64,'));
    assert.ok(encoded.cssBackgroundSnippet.includes('background-image: url("data:image/png;base64,'));
    assert.ok(encoded.htmlImgTag.includes('<img src="data:image/png;base64,'));
    assert.ok(encoded.htmlImgTag.includes('width="1" height="1"'));

    // Decode raw Base64 (no data: prefix) and verify PNG magic-byte sniffing
    const decodedRaw = parseBase64ImageInput(rawB64);
    assert.equal(decodedRaw.ok, true);
    if (decodedRaw.ok) {
      assert.equal(decodedRaw.mimeType, 'image/png');
      assert.equal(decodedRaw.formatLabel, 'PNG');
      assert.equal(decodedRaw.bytes.length, pngBytes.length);
    }

    // Decode from HTML <img> snippet
    const decodedHtml = parseBase64ImageInput(encoded.htmlImgTag);
    assert.equal(decodedHtml.ok, true);

    // Reject malformed input cleanly
    const bad = parseBase64ImageInput('not@@valid!!base64');
    assert.equal(bad.ok, false);

    // Verify SVG magic-byte sniffing
    const svgBytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    const sniffedSvg = detectImageMimeFromMagicBytes(svgBytes);
    assert.equal(sniffedSvg?.mimeType, 'image/svg+xml');
  });
});
