import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectBinaryImageFormat,
  inspectImageExifMetadata,
  stripImageMetadataLossless,
} from '../src/lib/exifRemoverEngine.ts';
import {
  buildColorSwatch,
  buildPaletteSvgCard,
  computeWcagContrast,
  extractDominantColorsFromRgba,
  formatPaletteAsCssVariables,
  formatPaletteAsJson,
  formatPaletteAsTailwindConfig,
  rgbToCmyk,
  rgbToHex,
  rgbToHsl,
} from '../src/lib/colorExtractorEngine.ts';

function buildMinimalJpegWithExifAndGps(): Uint8Array {
  const bytes: number[] = [0xff, 0xd8];

  const tiff: number[] = [
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x02, 0x00,
    0x0f, 0x01, 0x02, 0x00, 0x06, 0x00, 0x00, 0x00, 0x26, 0x00, 0x00, 0x00,
    0x25, 0x88, 0x04, 0x00, 0x01, 0x00, 0x00, 0x00, 0x2c, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00,
  ];
  tiff.push(0x43, 0x61, 0x6e, 0x6f, 0x6e, 0x00);
  tiff.push(
    0x01, 0x00,
    0x01, 0x00, 0x02, 0x00, 0x02, 0x00, 0x00, 0x00, 0x4e, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00
  );

  const app1Payload = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00, ...tiff];
  const app1Len = app1Payload.length + 2;
  bytes.push(0xff, 0xe1, (app1Len >> 8) & 0xff, app1Len & 0xff, ...app1Payload);

  const comment = [0x53, 0x65, 0x63, 0x72, 0x65, 0x74];
  const comLen = comment.length + 2;
  bytes.push(0xff, 0xfe, (comLen >> 8) & 0xff, comLen & 0xff, ...comment);

  bytes.push(0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0xaa, 0xbb, 0xff, 0xd9);
  return new Uint8Array(bytes);
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i++) chunk[4 + i] = type.charCodeAt(i);
  chunk.set(data, 8);
  chunk.set([0x12, 0x34, 0x56, 0x78], 8 + data.length);
  return chunk;
}

function buildMinimalPngWithTextAndExif(): Uint8Array {
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = makePngChunk('IHDR', new Uint8Array(13));
  const textPayload = new TextEncoder().encode('Author\0Jane Doe');
  const tEXt = makePngChunk('tEXt', textPayload);
  const eXIf = makePngChunk('eXIf', new Uint8Array([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x00, 0x00]));
  const idat = makePngChunk('IDAT', new Uint8Array([0x01, 0x02, 0x03]));
  const iend = makePngChunk('IEND', new Uint8Array(0));

  const total = sig.length + ihdr.length + tEXt.length + eXIf.length + idat.length + iend.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of [sig, ihdr, tEXt, eXIf, idat, iend]) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function buildMinimalWebpWithExif(): Uint8Array {
  const writeChunk = (id: string, payload: Uint8Array): Uint8Array => {
    const pad = payload.length % 2 === 1 ? 1 : 0;
    const out = new Uint8Array(8 + payload.length + pad);
    for (let i = 0; i < 4; i++) out[i] = id.charCodeAt(i);
    new DataView(out.buffer).setUint32(4, payload.length, true);
    out.set(payload, 8);
    return out;
  };

  const vp8xPayload = new Uint8Array(10);
  vp8xPayload[0] = 0x0c;
  const vp8x = writeChunk('VP8X', vp8xPayload);
  const vp8 = writeChunk('VP8 ', new Uint8Array([0x10, 0x20, 0x30, 0x40]));
  const exif = writeChunk('EXIF', new Uint8Array([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x00, 0x00]));
  const xmp = writeChunk('XMP ', new TextEncoder().encode('<x:xmpmeta>Author</x:xmpmeta>'));

  const riffSize = 4 + vp8x.length + vp8.length + exif.length + xmp.length;
  const out = new Uint8Array(8 + riffSize);
  out.set([0x52, 0x49, 0x46, 0x46], 0);
  new DataView(out.buffer).setUint32(4, riffSize, true);
  out.set([0x57, 0x45, 0x42, 0x50], 8);
  let off = 12;
  for (const part of [vp8x, vp8, exif, xmp]) {
    out.set(part, off);
    off += part.length;
  }
  return out;
}

describe('EXIF Data Remover Engine (exifRemoverEngine)', () => {
  it('inspects and losslessly strips JPEG EXIF, GPS, and COM segments while keeping SOS/EOI intact', () => {
    const jpeg = buildMinimalJpegWithExifAndGps();
    assert.equal(detectBinaryImageFormat(jpeg), 'jpeg');

    const before = inspectImageExifMetadata(jpeg);
    assert.equal(before.hasExif, true);
    assert.equal(before.hasGps, true);
    assert.equal(before.hasComments, true);
    assert.ok(before.fields.some((f) => f.value.includes('Canon')));

    const res = stripImageMetadataLossless(jpeg);
    assert.equal(res.lossless, true);
    assert.ok(res.savedBytes > 0);
    assert.equal(res.afterReport.hasExif, false);
    assert.equal(res.afterReport.hasGps, false);
    assert.equal(res.afterReport.hasComments, false);
    assert.equal(res.afterReport.hasMetadata, false);
    assert.equal(res.cleanedBytes[0], 0xff);
    assert.equal(res.cleanedBytes[1], 0xd8);
    assert.equal(res.cleanedBytes[res.cleanedBytes.length - 2], 0xff);
    assert.equal(res.cleanedBytes[res.cleanedBytes.length - 1], 0xd9);
  });

  it('inspects and losslessly strips PNG eXIf and tEXt metadata chunks while keeping IHDR/IDAT/IEND', () => {
    const png = buildMinimalPngWithTextAndExif();
    assert.equal(detectBinaryImageFormat(png), 'png');

    const before = inspectImageExifMetadata(png);
    assert.equal(before.hasExif, true);
    assert.equal(before.hasMetadata, true);
    assert.ok(before.fields.some((f) => f.value.includes('Jane Doe')));

    const res = stripImageMetadataLossless(png);
    assert.equal(res.lossless, true);
    assert.equal(res.afterReport.hasExif, false);
    assert.equal(res.afterReport.hasMetadata, false);
    assert.ok(res.removedSegments.some((s) => s.includes('tEXt')));
    assert.ok(res.removedSegments.some((s) => s.includes('eXIf')));
  });

  it('inspects and strips WebP EXIF/XMP chunks and clears VP8X metadata flags', () => {
    const webp = buildMinimalWebpWithExif();
    assert.equal(detectBinaryImageFormat(webp), 'webp');

    const before = inspectImageExifMetadata(webp);
    assert.equal(before.hasExif, true);
    assert.equal(before.hasXmp, true);

    const res = stripImageMetadataLossless(webp);
    assert.equal(res.lossless, true);
    assert.equal(res.afterReport.hasExif, false);
    assert.equal(res.afterReport.hasXmp, false);
    assert.equal(res.afterReport.hasMetadata, false);
    assert.equal(res.cleanedBytes[20] & 0x0c, 0);
  });
});

describe('Image Color Palette Extractor Engine (colorExtractorEngine)', () => {
  it('converts RGB accurately to HEX, HSL, CMYK and evaluates WCAG contrast', () => {
    assert.equal(rgbToHex(255, 0, 128), '#FF0080');
    assert.deepEqual(rgbToHsl(255, 0, 0), { h: 0, s: 100, l: 50 });
    assert.deepEqual(rgbToCmyk(0, 0, 0), { c: 0, m: 0, y: 0, k: 100 });
    assert.equal(computeWcagContrast({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }), 21);

    const darkSwatch = buildColorSwatch(15, 23, 42, 42.5);
    assert.equal(darkSwatch.recommendedTextColor, '#FFFFFF');
    assert.equal(darkSwatch.hex, '#0F172A');
  });

  it('extracts dominant distinct colors from synthetic RGBA buffers and formats developer exports', () => {
    const width = 30;
    const height = 10;
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i++) {
      const col = i % width;
      const offset = i * 4;
      if (col < 15) {
        rgba[offset] = 220;
        rgba[offset + 1] = 20;
        rgba[offset + 2] = 60;
      } else if (col < 25) {
        rgba[offset] = 30;
        rgba[offset + 1] = 90;
        rgba[offset + 2] = 230;
      } else {
        rgba[offset] = 16;
        rgba[offset + 1] = 185;
        rgba[offset + 2] = 129;
      }
      rgba[offset + 3] = 255;
    }

    const result = extractDominantColorsFromRgba(rgba, 4);
    assert.equal(result.sampledPixelCount, 300);
    assert.equal(result.swatches.length, 3);
    assert.equal(result.swatches[0].hex, '#DC143C');
    assert.ok(result.swatches[0].percentage >= 49 && result.swatches[0].percentage <= 51);

    const css = formatPaletteAsCssVariables(result.swatches);
    assert.ok(css.includes('--palette-color-1: #DC143C;'));

    const tw = formatPaletteAsTailwindConfig(result.swatches);
    assert.ok(tw.includes("'brand-1': '#DC143C'"));

    const parsedJson = JSON.parse(formatPaletteAsJson(result.swatches)) as Array<{ hex: string }>;
    assert.equal(parsedJson.length, 3);
    assert.equal(parsedJson[0].hex, '#DC143C');

    const svg = buildPaletteSvgCard(result.swatches, 'Brand Palette');
    assert.ok(svg.startsWith('<?xml version="1.0"'));
    assert.ok(svg.includes('#DC143C'));
  });
});
