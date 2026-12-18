import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FAVICON_ICON_SPECS,
  FAVICON_PRESET_SIZES,
  buildFaviconIcoFromPngs,
  buildFaviconZipPackage,
  computeContainSquareRect,
  generateFaviconHtmlSnippet,
  generateWebManifestJson,
} from '../src/lib/faviconGeneratorEngine.ts';
import { parseIcoDirectory } from '../src/lib/imageCodecBinary.ts';
import { parseZipArchive } from '../src/lib/zipArchive.ts';
import {
  detectCornerBackgroundColor,
  parseHexToRgb,
  removeSolidBackgroundFromRgba,
  rgbToHex,
} from '../src/lib/solidBgRemoverEngine.ts';

function makeMinimalFakePng(tagByte: number): Uint8Array {
  return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, tagByte, 0x01, 0x02, 0x03]);
}

test('computeContainSquareRect centers rectangular logos cleanly inside square icon with padding', () => {
  const wide = computeContainSquareRect(400, 200, 100, 10);
  // Inner area = 80x80; 400x200 scales to 80x40 centered vertically at y = (100 - 40) / 2 = 30
  assert.equal(wide.width, 80);
  assert.equal(wide.height, 40);
  assert.equal(wide.x, 10);
  assert.equal(wide.y, 30);
});

test('generateFaviconHtmlSnippet and generateWebManifestJson emit clean standards-compliant tags', () => {
  const html = generateFaviconHtmlSnippet({
    appName: 'Brand Studio',
    themeColor: '#7C3AED',
    basePath: '/icons',
  });
  assert.ok(html.includes('href="/icons/favicon.ico"'));
  assert.ok(html.includes('sizes="16x16" href="/icons/favicon-16x16.png"'));
  assert.ok(html.includes('sizes="180x180" href="/icons/apple-touch-icon.png"'));
  assert.ok(html.includes('rel="manifest" href="/icons/site.webmanifest"'));
  assert.ok(html.includes('content="#7C3AED"'));

  const manifest = JSON.parse(
    generateWebManifestJson({
      appName: 'Brand Studio',
      themeColor: '#7C3AED',
      backgroundColor: '#0F172A',
      basePath: '/icons',
    })
  );
  assert.equal(manifest.name, 'Brand Studio');
  assert.equal(manifest.icons.length, 2);
  assert.equal(manifest.icons[0].sizes, '192x192');
  assert.equal(manifest.icons[1].sizes, '512x512');
});

test('buildFaviconIcoFromPngs and buildFaviconZipPackage bundle all 6 icon sizes, ICO, manifest, and HTML snippet', () => {
  const pngBySize = new Map<number, Uint8Array>();
  FAVICON_PRESET_SIZES.forEach((size, idx) => {
    pngBySize.set(size, makeMinimalFakePng(idx + 10));
  });

  const ico = buildFaviconIcoFromPngs(pngBySize);
  const dirs = parseIcoDirectory(ico);
  assert.deepEqual(
    dirs.map((d) => d.width),
    [16, 32, 48]
  );
  assert.ok(dirs.every((d) => d.isPng));

  const pkg = buildFaviconZipPackage({
    pngBySize,
    appName: 'Image Solutions',
    themeColor: '#7C3AED',
    basePath: '/',
  });
  const extracted = parseZipArchive(pkg.zipBytes);

  for (const spec of FAVICON_ICON_SPECS) {
    assert.ok(extracted.has(spec.fileName), `Missing ${spec.fileName} inside ZIP`);
  }
  assert.ok(extracted.has('favicon.ico'));
  assert.ok(extracted.has('site.webmanifest'));
  assert.ok(extracted.has('favicon-snippet.html'));
});

test('detectCornerBackgroundColor and removeSolidBackgroundFromRgba support Magic Wand contiguous & Chroma Key modes', () => {
  // Build 10x10 RGBA buffer:
  // Outer white background (#FFFFFF), middle red frame (#FF0000), inner white island (#FFFFFF) at center (4..5, 4..5)
  const width = 10;
  const height = 10;
  const rgba = new Uint8ClampedArray(width * height * 4);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const inOuterRing = x < 2 || x > 7 || y < 2 || y > 7;
      const inInnerHole = x >= 4 && x <= 5 && y >= 4 && y <= 5;
      if (inOuterRing || inInnerHole) {
        rgba[idx] = 255;
        rgba[idx + 1] = 255;
        rgba[idx + 2] = 255;
        rgba[idx + 3] = 255;
      } else {
        // Red subject
        rgba[idx] = 220;
        rgba[idx + 1] = 20;
        rgba[idx + 2] = 20;
        rgba[idx + 3] = 255;
      }
    }
  }

  const detected = detectCornerBackgroundColor(rgba, width, height);
  assert.equal(rgbToHex(detected.r, detected.g, detected.b), '#FFFFFF');
  assert.deepEqual(parseHexToRgb('#00B140'), { r: 0, g: 177, b: 64 });

  // 1) Magic Wand (contiguousOnly: true): strips outer 64 white pixels, keeps inner white island (4 pixels) + 32 red pixels!
  const wandRes = removeSolidBackgroundFromRgba(rgba, width, height, {
    targetColor: { r: 255, g: 255, b: 255 },
    tolerance: 20,
    feather: 0,
    contiguousOnly: true,
    seedPoint: { x: 0, y: 0 },
  });
  assert.equal(wandRes.removedPixelCount, 64);
  // Inner white pixel (4, 4) remains opaque
  const innerIdx = (4 * width + 4) * 4;
  assert.equal(wandRes.outputRgba[innerIdx + 3], 255);
  // Outer corner (0, 0) becomes transparent
  assert.equal(wandRes.outputRgba[3], 0);

  // 2) Chroma Key (contiguousOnly: false): strips both outer 64 + inner 4 white pixels = 68 total!
  const chromaRes = removeSolidBackgroundFromRgba(rgba, width, height, {
    targetColor: { r: 255, g: 255, b: 255 },
    tolerance: 20,
    feather: 0,
    contiguousOnly: false,
  });
  assert.equal(chromaRes.removedPixelCount, 68);
  assert.equal(chromaRes.outputRgba[innerIdx + 3], 0);
  // Red pixel (2, 2) stays opaque
  const redIdx = (2 * width + 2) * 4;
  assert.equal(chromaRes.outputRgba[redIdx + 3], 255);
});
