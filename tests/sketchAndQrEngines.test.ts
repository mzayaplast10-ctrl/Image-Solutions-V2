import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PIXEL_PALETTES,
  renderPencilSketchRgba,
  renderPixelArtRgba,
} from '../src/lib/sketchAndPixelEngine.ts';
import {
  DEFAULT_QR_OPTIONS,
  buildQrSvgString,
  computeLogoCutoutBounds,
  formatWifiQrString,
  generateQrMatrix,
  isFinderModule,
} from '../src/lib/qrCodeLogoEngine.ts';

function makeTestGradientRgba(width: number, height: number): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const off = (y * width + x) * 4;
      const isEdge = x > width / 2 && y > height / 2;
      buf[off] = isEdge ? 30 : Math.min(255, x * 12);
      buf[off + 1] = isEdge ? 40 : Math.min(255, y * 12);
      buf[off + 2] = isEdge ? 220 : 120;
      buf[off + 3] = 255;
    }
  }
  return buf;
}

describe('Pencil Sketch, Pixel Art & Custom Logo QR Engines', () => {
  it('converts RGBA buffers to Pencil Sketch across graphite and ink styles preserving alpha', () => {
    const w = 16;
    const h = 16;
    const src = makeTestGradientRgba(w, h);
    // Keep top-left pixel transparent to verify alpha preservation
    src[3] = 0;

    const graphite = renderPencilSketchRgba(src, w, h, {
      detail: 60,
      contrast: 55,
      style: 'graphite',
    });
    assert.equal(graphite.length, src.length);
    assert.equal(graphite[3], 0);
    assert.equal(graphite[(8 * w + 8) * 4 + 3], 255);

    const ink = renderPencilSketchRgba(src, w, h, {
      detail: 80,
      contrast: 75,
      style: 'ink-outline',
    });
    assert.equal(ink.length, src.length);
    assert.ok(ink.some((val, i) => i % 4 === 0 && val < 180));
  });

  it('quantizes RGBA blocks cleanly to retro Pixel Art palettes', () => {
    const w = 16;
    const h = 16;
    const src = makeTestGradientRgba(w, h);
    const gameBoyPalette = PIXEL_PALETTES.find((p) => p.id === 'gameboy-4')!.colors;
    const allowedSet = new Set(gameBoyPalette.map(([r, g, b]) => `${r},${g},${b}`));

    const pixelOut = renderPixelArtRgba(src, w, h, {
      pixelSize: 4,
      paletteId: 'gameboy-4',
      showGrid: false,
    });

    for (let i = 0; i < w * h; i++) {
      const off = i * 4;
      const key = `${pixelOut[off]},${pixelOut[off + 1]},${pixelOut[off + 2]}`;
      assert.ok(allowedSet.has(key), `Unexpected color ${key} outside Game Boy palette`);
    }

    // All pixels in first 4x4 block should match identically
    const firstKey = `${pixelOut[0]},${pixelOut[1]},${pixelOut[2]}`;
    const blockNeighborOff = (3 * w + 3) * 4;
    const neighborKey = `${pixelOut[blockNeighborOff]},${pixelOut[blockNeighborOff + 1]},${pixelOut[blockNeighborOff + 2]}`;
    assert.equal(firstKey, neighborKey);
  });

  it('builds valid ISO QR matrix, center cutout bounds, Wi-Fi payload, and vector SVG with logo', () => {
    const wifi = formatWifiQrString({
      ssid: 'Cafe;Guest',
      password: 'pass:123',
      encryption: 'WPA',
    });
    assert.equal(wifi, 'WIFI:T:WPA;S:Cafe\\;Guest;P:pass\\:123;H:false;;');

    const matrix = generateQrMatrix('https://imagesolutions.app/ar', 'H');
    assert.ok(matrix.size >= 21);
    assert.equal(matrix.modules[0][0], true);
    assert.equal(isFinderModule(0, 0, matrix.size), true);
    assert.equal(isFinderModule(0, matrix.size - 1, matrix.size), true);
    assert.equal(isFinderModule(matrix.size - 1, 0, matrix.size), true);
    assert.equal(isFinderModule(Math.floor(matrix.size / 2), Math.floor(matrix.size / 2), matrix.size), false);

    const cutout = computeLogoCutoutBounds(matrix.size, 2, 600, 22, 12);
    assert.ok(cutout.boxSize > cutout.logoSize);
    assert.ok(cutout.moduleCoverStart < cutout.moduleCoverEnd);

    const svgNoLogo = buildQrSvgString({
      ...DEFAULT_QR_OPTIONS,
      dotStyle: 'dots',
      eyeStyle: 'circle',
      fgColor: '#1E1B4B',
      bgColor: '#FFFFFF',
    });
    assert.ok(svgNoLogo.startsWith('<svg '));
    assert.ok(svgNoLogo.includes('#1E1B4B'));
    assert.ok(svgNoLogo.includes('<circle'));

    const svgWithLogo = buildQrSvgString({
      ...DEFAULT_QR_OPTIONS,
      logoDataUrl: 'data:image/png;base64,AAA=',
      dotStyle: 'rounded',
      eyeStyle: 'rounded',
    });
    assert.ok(svgWithLogo.includes('<image href="data:image/png;base64,AAA="'));
    assert.ok(svgWithLogo.includes('clipPath id="qrLogoClip"'));
  });
});
