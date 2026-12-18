import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assembleApngFromPngFrames,
  decodeBmpToRgba,
  decodeGifFramesToRgba,
  decodeTiffToRgba,
  encodePngBlobsToIco,
  encodeRgbaFramesToGif,
  encodeRgbaToBmp,
  encodeRgbaToTiff,
  extractSvgViewDimensions,
  inspectImageBinary,
  parseIcoDirectory,
  sanitizeSvgText,
} from '../src/lib/imageCodecBinary.ts';
import { buildZipArchive, crc32Bytes } from '../src/lib/zipArchive.ts';

test('buildZipArchive produces valid PK local headers, central directory, and EOCD', () => {
  const bytesA = new TextEncoder().encode('hello world');
  const bytesB = new Uint8Array([1, 2, 3, 4, 5]);
  const zip = buildZipArchive([
    { name: '../secret/frame-1.png', data: bytesA },
    { name: 'frame-1.png', data: bytesB },
  ]);

  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // Local header PK\x03\x04
  assert.equal(view.getUint32(0, true), 0x04034b50);
  // EOCD PK\x05\x06 at tail
  assert.equal(view.getUint32(zip.length - 22, true), 0x06054b50);
  // 2 entries in EOCD
  assert.equal(view.getUint16(zip.length - 12, true), 2);
  // CRC check matches raw bytes
  assert.equal(view.getUint32(14, true), crc32Bytes(bytesA));
});

test('encodeRgbaToBmp and decodeBmpToRgba round-trip 24-bit and 32-bit pixels accurately', () => {
  const w = 2;
  const h = 2;
  const rgba = new Uint8ClampedArray([
    255, 0, 0, 255,
    0, 255, 0, 128,
    0, 0, 255, 255,
    255, 255, 255, 0,
  ]);

  // 32-bit RGBA preserves alpha cleanly
  const bmp32 = encodeRgbaToBmp(rgba, w, h, true);
  assert.equal(inspectImageBinary(bmp32).detectedFormat, 'bmp');
  const dec32 = decodeBmpToRgba(bmp32);
  assert.equal(dec32.width, 2);
  assert.equal(dec32.height, 2);
  assert.deepEqual(Array.from(dec32.data), Array.from(rgba));

  // 24-bit composites transparent pixels against fallback white (#FFFFFF)
  const bmp24 = encodeRgbaToBmp(rgba, w, h, false, '#FFFFFF');
  const dec24 = decodeBmpToRgba(bmp24);
  assert.equal(dec24.data[12], 255);
  assert.equal(dec24.data[13], 255);
  assert.equal(dec24.data[14], 255);
  assert.equal(dec24.data[15], 255);
});

test('encodeRgbaToTiff and decodeTiffToRgba round-trip Baseline RGBA and reject unsupported compression cleanly', () => {
  const w = 3;
  const h = 2;
  const rgba = new Uint8ClampedArray([
    10, 20, 30, 255,   40, 50, 60, 200,   70, 80, 90, 255,
    100, 110, 120, 90, 130, 140, 150, 255, 160, 170, 180, 255,
  ]);

  const tiff = encodeRgbaToTiff(rgba, w, h, true);
  assert.equal(inspectImageBinary(tiff).detectedFormat, 'tiff');
  const decoded = decodeTiffToRgba(tiff);
  assert.equal(decoded.width, w);
  assert.equal(decoded.height, h);
  assert.deepEqual(Array.from(decoded.data), Array.from(rgba));

  // Mutate compression tag (tag 259 -> entry index 3 in IFD) to LZW (5) and confirm honest error
  const mutated = tiff.slice();
  const view = new DataView(mutated.buffer);
  const compValueOffset = 8 + 2 + 3 * 12 + 8;
  view.setUint32(compValueOffset, 5, true);
  assert.throws(() => decodeTiffToRgba(mutated), /Compression=1/);
});

test('encodePngBlobsToIco and parseIcoDirectory preserve multi-size icon entries including 256px', () => {
  const fakePng = (tag: number) =>
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, tag, 0, 0, 0]);

  const ico = encodePngBlobsToIco([
    { size: 16, pngBytes: fakePng(16) },
    { size: 48, pngBytes: fakePng(48) },
    { size: 256, pngBytes: fakePng(255) },
  ]);

  const inspected = inspectImageBinary(ico, 'favicon.ico');
  assert.equal(inspected.detectedFormat, 'ico');
  assert.deepEqual(inspected.metadata.icoSizes, [
    { width: 16, height: 16 },
    { width: 48, height: 48 },
    { width: 256, height: 256 },
  ]);

  const dir = parseIcoDirectory(ico);
  assert.equal(dir.length, 3);
  assert.ok(dir.every((d) => d.isPng));
});

test('assembleApngFromPngFrames constructs valid acTL/fcTL/IDAT/fdAT APNG detected by binary inspector', () => {
  // Minimal synthetic PNG chunk builder for testing assembler structure
  const makeFakePng = (pixelSeed: number): Uint8Array => {
    const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const ihdrPayload = new Uint8Array(13);
    const iv = new DataView(ihdrPayload.buffer);
    iv.setUint32(0, 4, false);
    iv.setUint32(4, 4, false);
    ihdrPayload[8] = 8;
    ihdrPayload[9] = 6;
    const mk = (type: string, data: Uint8Array) => {
      const c = new Uint8Array(12 + data.length);
      const v = new DataView(c.buffer);
      v.setUint32(0, data.length, false);
      for (let i = 0; i < 4; i++) c[4 + i] = type.charCodeAt(i);
      c.set(data, 8);
      v.setUint32(8 + data.length, crc32Bytes(c.subarray(4, 8 + data.length)), false);
      return c;
    };
    const c1 = mk('IHDR', ihdrPayload);
    const c2 = mk('IDAT', new Uint8Array([0x78, 0x9c, pixelSeed, 0x00, 0x01]));
    const c3 = mk('IEND', new Uint8Array(0));
    const total = new Uint8Array(sig.length + c1.length + c2.length + c3.length);
    let o = 0;
    for (const part of [sig, c1, c2, c3]) {
      total.set(part, o);
      o += part.length;
    }
    return total;
  };

  const apng = assembleApngFromPngFrames(
    [
      { pngBytes: makeFakePng(1), delayMs: 120 },
      { pngBytes: makeFakePng(2), delayMs: 240 },
      { pngBytes: makeFakePng(3), delayMs: 150 },
    ],
    0
  );

  const info = inspectImageBinary(apng, 'anim.png');
  assert.equal(info.detectedFormat, 'apng');
  assert.equal(info.metadata.isAnimated, true);
  assert.equal(info.metadata.frameCount, 3);
});

test('encodeRgbaFramesToGif and decodeGifFramesToRgba round-trip animated GIF89a frames and delays', () => {
  const w = 4;
  const h = 4;
  const solid = (r: number, g: number, b: number) => {
    const arr = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      arr[i * 4] = r;
      arr[i * 4 + 1] = g;
      arr[i * 4 + 2] = b;
      arr[i * 4 + 3] = 255;
    }
    return arr;
  };

  const gif = encodeRgbaFramesToGif([
    { width: w, height: h, data: solid(255, 0, 0), delayMs: 150 },
    { width: w, height: h, data: solid(0, 255, 0), delayMs: 300 },
  ]);

  const info = inspectImageBinary(gif, 'sample.gif');
  assert.equal(info.detectedFormat, 'gif');
  assert.equal(info.metadata.isAnimated, true);
  assert.equal(info.metadata.frameCount, 2);

  const decoded = decodeGifFramesToRgba(gif);
  assert.equal(decoded.width, w);
  assert.equal(decoded.height, h);
  assert.equal(decoded.frames.length, 2);
  assert.equal(decoded.frames[0].delayMs, 150);
  assert.equal(decoded.frames[1].delayMs, 300);
  // Frame 0 red pixel check
  assert.equal(decoded.frames[0].data[0], 255);
  assert.equal(decoded.frames[0].data[1], 0);
  // Frame 1 green pixel check
  assert.equal(decoded.frames[1].data[1], 255);
});

test('sanitizeSvgText strips scripts/events and extracts dimensions accurately', () => {
  const unsafe =
    '<svg viewBox="0 0 120 80"><script>alert(1)</script><rect onclick="evil()" width="50" height="50"/><a href="javascript:alert(2)">x</a></svg>';
  const clean = sanitizeSvgText(unsafe);
  assert.ok(!clean.toLowerCase().includes('<script'));
  assert.ok(!clean.toLowerCase().includes('onclick'));
  assert.ok(!clean.toLowerCase().includes('javascript:'));
  assert.ok(clean.includes('xmlns="http://www.w3.org/2000/svg"'));
  assert.deepEqual(extractSvgViewDimensions(clean), { width: 120, height: 80 });
});

test('inspectImageBinary flags HEIC and Camera RAW containers honestly', () => {
  const heic = new Uint8Array(24);
  heic.set([0, 0, 0, 24], 0);
  heic.set([0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63], 4); // ftypheic
  const info = inspectImageBinary(heic, 'photo.heic');
  assert.equal(info.detectedFormat, 'heic');
  assert.equal(info.isCameraRawOrHeic, true);
});
