export type GifFitMode = 'contain' | 'cover';

export interface GifFrameInput {
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
  delayCs: number; // centiseconds (1 cs = 10 ms)
}

export interface GifEncodeOptions {
  width: number;
  height: number;
  loopCount: number; // 0 = infinite loop
  boomerang?: boolean;
  maxColors?: number; // 16..256
}

export function msToCentiseconds(ms: number): number {
  return Math.max(2, Math.min(6000, Math.round(ms / 10)));
}

export function expandBoomerangFrames<T>(frames: T[]): T[] {
  if (frames.length <= 2) return [...frames];
  const reversedInner = frames.slice(1, frames.length - 1).reverse();
  return [...frames, ...reversedInner];
}

export function computeGifFrameFitRect(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  fitMode: GifFitMode
): { dx: number; dy: number; dw: number; dh: number } {
  const safeW = Math.max(1, srcW);
  const safeH = Math.max(1, srcH);
  const scale = fitMode === 'cover' ? Math.max(dstW / safeW, dstH / safeH) : Math.min(dstW / safeW, dstH / safeH);
  const dw = safeW * scale;
  const dh = safeH * scale;
  return {
    dx: (dstW - dw) / 2,
    dy: (dstH - dh) / 2,
    dw,
    dh,
  };
}

interface ColorBox {
  samples: Array<[number, number, number]>;
  rMin: number;
  rMax: number;
  gMin: number;
  gMax: number;
  bMin: number;
  bMax: number;
}

function makeColorBox(samples: Array<[number, number, number]>): ColorBox {
  let rMin = 255;
  let rMax = 0;
  let gMin = 255;
  let gMax = 0;
  let bMin = 255;
  let bMax = 0;
  for (let i = 0; i < samples.length; i++) {
    const [r, g, b] = samples[i];
    if (r < rMin) rMin = r;
    if (r > rMax) rMax = r;
    if (g < gMin) gMin = g;
    if (g > gMax) gMax = g;
    if (b < bMin) bMin = b;
    if (b > bMax) bMax = b;
  }
  return { samples, rMin, rMax, gMin, gMax, bMin, bMax };
}

/**
 * Median-cut global palette builder producing up to 256 adaptive RGB colors
 * across all animation frames for crisp, natural GIF89a output.
 */
function buildMedianCutPalette(frames: GifFrameInput[], maxColors: number): Uint8Array {
  const target = Math.max(2, Math.min(256, Math.floor(maxColors)));
  const totalPixels = frames.reduce((acc, f) => acc + f.width * f.height, 0);
  const maxSamples = 24000;
  const stride = Math.max(1, Math.floor(totalPixels / maxSamples));

  const samples: Array<[number, number, number]> = [];
  for (const frame of frames) {
    const { rgba } = frame;
    const count = Math.floor(rgba.length / 4);
    for (let p = 0; p < count; p += stride) {
      const i = p * 4;
      if (rgba[i + 3] < 20) {
        samples.push([255, 255, 255]);
      } else {
        samples.push([rgba[i], rgba[i + 1], rgba[i + 2]]);
      }
    }
  }

  const palette = new Uint8Array(256 * 3);
  if (samples.length === 0) {
    return palette;
  }

  const boxes: ColorBox[] = [makeColorBox(samples)];
  while (boxes.length < target) {
    let splitIdx = -1;
    let bestRange = 0;
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      if (box.samples.length < 2) continue;
      const range = Math.max(box.rMax - box.rMin, box.gMax - box.gMin, box.bMax - box.bMin);
      if (range > bestRange) {
        bestRange = range;
        splitIdx = i;
      }
    }
    if (splitIdx === -1 || bestRange === 0) break;

    const box = boxes.splice(splitIdx, 1)[0];
    const rSpan = box.rMax - box.rMin;
    const gSpan = box.gMax - box.gMin;
    const bSpan = box.bMax - box.bMin;
    const channel: 0 | 1 | 2 = rSpan >= gSpan && rSpan >= bSpan ? 0 : gSpan >= bSpan ? 1 : 2;
    box.samples.sort((a, b) => a[channel] - b[channel]);
    const mid = Math.floor(box.samples.length / 2);
    if (mid === 0 || mid === box.samples.length) {
      boxes.push(box);
      break;
    }
    boxes.push(makeColorBox(box.samples.slice(0, mid)));
    boxes.push(makeColorBox(box.samples.slice(mid)));
  }

  for (let i = 0; i < boxes.length && i < 256; i++) {
    const s = boxes[i].samples;
    let sr = 0;
    let sg = 0;
    let sb = 0;
    for (let k = 0; k < s.length; k++) {
      sr += s[k][0];
      sg += s[k][1];
      sb += s[k][2];
    }
    palette[i * 3] = Math.round(sr / s.length);
    palette[i * 3 + 1] = Math.round(sg / s.length);
    palette[i * 3 + 2] = Math.round(sb / s.length);
  }
  return palette;
}

function quantizeFrameToIndices(
  rgba: Uint8ClampedArray,
  pixelCount: number,
  palette: Uint8Array,
  paletteSize: number
): Uint8Array {
  const indices = new Uint8Array(pixelCount);
  // 15-bit RGB lookup cache (5 bits per channel) for super-fast nearest color matching
  const cache = new Int16Array(32768).fill(-1);

  for (let p = 0; p < pixelCount; p++) {
    const i = p * 4;
    const r = rgba[i + 3] < 20 ? 255 : rgba[i];
    const g = rgba[i + 3] < 20 ? 255 : rgba[i + 1];
    const b = rgba[i + 3] < 20 ? 255 : rgba[i + 2];

    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const cached = cache[key];
    if (cached >= 0) {
      indices[p] = cached;
      continue;
    }

    let bestIdx = 0;
    let bestDist = Infinity;
    for (let c = 0; c < paletteSize; c++) {
      const pi = c * 3;
      const dr = r - palette[pi];
      const dg = g - palette[pi + 1];
      const db = b - palette[pi + 2];
      const d = dr * dr * 3 + dg * dg * 4 + db * db * 2;
      if (d < bestDist) {
        bestDist = d;
        bestIdx = c;
        if (d === 0) break;
      }
    }
    cache[key] = bestIdx;
    indices[p] = bestIdx;
  }

  return indices;
}

/**
 * Variable-code-size GIF LZW encoder emitting GIF sub-blocks packed cleanly.
 */
function encodeLzw(indices: Uint8Array, minCodeSize = 8): number[] {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  const maxTableSize = 4096;

  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  let dict = new Map<number, number>();

  const bytes: number[] = [];
  let bitBuf = 0;
  let bitCount = 0;

  const writeCode = (code: number) => {
    bitBuf |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      bytes.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };

  writeCode(clearCode);
  if (indices.length > 0) {
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i];
      const dictKey = (prefix << 8) | k;
      const found = dict.get(dictKey);
      if (found !== undefined) {
        prefix = found;
      } else {
        writeCode(prefix);
        if (nextCode < maxTableSize) {
          dict.set(dictKey, nextCode);
          if (nextCode === 1 << codeSize && codeSize < 12) {
            codeSize++;
          }
          nextCode++;
        } else {
          writeCode(clearCode);
          dict = new Map<number, number>();
          codeSize = minCodeSize + 1;
          nextCode = eoiCode + 1;
        }
        prefix = k;
      }
    }
    writeCode(prefix);
  }
  writeCode(eoiCode);
  if (bitCount > 0) {
    bytes.push(bitBuf & 0xff);
  }
  return bytes;
}

function writeU16LE(out: number[], value: number): void {
  const v = Math.max(0, Math.min(65535, Math.round(value)));
  out.push(v & 0xff, (v >> 8) & 0xff);
}

/**
 * Pure TypeScript animated GIF89a binary encoder (zero external dependencies).
 */
export function buildGif89aBytes(frames: GifFrameInput[], opts: GifEncodeOptions): Uint8Array {
  if (frames.length === 0) {
    throw new Error('At least one frame is required to build a GIF.');
  }
  const width = Math.max(1, Math.min(1600, Math.round(opts.width)));
  const height = Math.max(1, Math.min(1600, Math.round(opts.height)));
  const maxColors = Math.max(16, Math.min(256, opts.maxColors ?? 256));
  const seq = opts.boomerang ? expandBoomerangFrames(frames) : frames;

  const palette = buildMedianCutPalette(seq, maxColors);
  const out: number[] = [];

  // 1. Header: GIF89a
  out.push(0x47, 0x49, 0x46, 0x38, 0x39, 0x61);

  // 2. Logical Screen Descriptor (Global Color Table flag=1, color res=7, size=7 => 256 colors)
  writeU16LE(out, width);
  writeU16LE(out, height);
  out.push(0xf7, 0x00, 0x00);

  // 3. Global Color Table (256 * 3 bytes)
  for (let i = 0; i < 256 * 3; i++) {
    out.push(palette[i]);
  }

  // 4. Netscape 2.0 Application Extension for looping
  if (seq.length > 1) {
    out.push(0x21, 0xff, 0x0b);
    // "NETSCAPE2.0"
    out.push(0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30);
    out.push(0x03, 0x01);
    writeU16LE(out, opts.loopCount);
    out.push(0x00);
  }

  // 5. Image frames
  const pixelCount = width * height;
  for (const frame of seq) {
    const indices = quantizeFrameToIndices(frame.rgba, pixelCount, palette, maxColors);
    const delayCs = Math.max(2, Math.min(65535, Math.round(frame.delayCs)));

    // Graphic Control Extension
    out.push(0x21, 0xf9, 0x04, 0x04); // disposal = 1 (keep / overwrite)
    writeU16LE(out, delayCs);
    out.push(0x00, 0x00);

    // Image Descriptor
    out.push(0x2c);
    writeU16LE(out, 0);
    writeU16LE(out, 0);
    writeU16LE(out, width);
    writeU16LE(out, height);
    out.push(0x00); // no local color table

    // LZW Image Data
    const minCodeSize = 8;
    out.push(minCodeSize);
    const lzwBytes = encodeLzw(indices, minCodeSize);
    let offset = 0;
    while (offset < lzwBytes.length) {
      const chunkLen = Math.min(255, lzwBytes.length - offset);
      out.push(chunkLen);
      for (let k = 0; k < chunkLen; k++) {
        out.push(lzwBytes[offset + k]);
      }
      offset += chunkLen;
    }
    out.push(0x00); // block terminator
  }

  // 6. GIF Trailer
  out.push(0x3b);
  return new Uint8Array(out);
}

/**
 * Lightweight binary parser verifying GIF89a signature, dimensions, and frame count.
 */
export function parseGifHeaderSummary(bytes: Uint8Array): {
  signature: string;
  width: number;
  height: number;
  frameCount: number;
  hasTrailer: boolean;
} {
  const sig = String.fromCharCode(...bytes.slice(0, 6));
  const width = bytes[6] | (bytes[7] << 8);
  const height = bytes[8] | (bytes[9] << 8);
  let frameCount = 0;
  for (let i = 10; i < bytes.length - 1; i++) {
    if (bytes[i] === 0x21 && bytes[i + 1] === 0xf9 && bytes[i + 2] === 0x04) {
      frameCount++;
    }
  }
  return {
    signature: sig,
    width,
    height,
    frameCount,
    hasTrailer: bytes[bytes.length - 1] === 0x3b,
  };
}
