export type SketchStylePreset = 'graphite' | 'charcoal' | 'ink-outline' | 'colored-pencil';

export type PixelPaletteId =
  | 'full'
  | 'pico8-16'
  | 'gameboy-4'
  | 'nes-20'
  | 'pastel-12'
  | 'grayscale-8';

export interface PalettePreset {
  id: PixelPaletteId;
  labelAr: string;
  labelEn: string;
  colors: Array<[number, number, number]>;
}

export const PIXEL_PALETTES: PalettePreset[] = [
  {
    id: 'full',
    labelAr: 'ألوان طبيعية (متدرجة)',
    labelEn: 'Natural Quantized',
    colors: [],
  },
  {
    id: 'pico8-16',
    labelAr: 'ريترو PICO-8 (16 لون)',
    labelEn: 'Retro PICO-8 (16)',
    colors: [
      [0, 0, 0],
      [29, 43, 83],
      [126, 37, 83],
      [0, 135, 81],
      [171, 82, 54],
      [95, 87, 79],
      [194, 195, 199],
      [255, 241, 232],
      [255, 0, 77],
      [255, 163, 0],
      [255, 236, 39],
      [0, 228, 54],
      [41, 173, 255],
      [131, 118, 156],
      [255, 119, 168],
      [255, 204, 170],
    ],
  },
  {
    id: 'gameboy-4',
    labelAr: 'جيم بوي كلاسيك (4 درجات)',
    labelEn: 'Game Boy (4-Shade)',
    colors: [
      [15, 56, 15],
      [48, 98, 48],
      [139, 172, 15],
      [155, 188, 15],
    ],
  },
  {
    id: 'nes-20',
    labelAr: 'أركيد NES 8-Bit (20 لون)',
    labelEn: '8-Bit Arcade (20)',
    colors: [
      [18, 18, 22],
      [248, 248, 248],
      [124, 124, 124],
      [188, 188, 188],
      [228, 0, 88],
      [248, 56, 0],
      [252, 160, 68],
      [248, 216, 120],
      [0, 168, 0],
      [88, 216, 84],
      [0, 136, 136],
      [0, 232, 216],
      [0, 88, 248],
      [60, 188, 252],
      [104, 68, 252],
      [216, 0, 204],
      [248, 120, 248],
      [136, 20, 0],
      [80, 48, 0],
      [252, 216, 168],
    ],
  },
  {
    id: 'pastel-12',
    labelAr: 'باستيل دافئ (12 لون)',
    labelEn: 'Warm Pastel (12)',
    colors: [
      [43, 45, 66],
      [141, 153, 174],
      [237, 242, 244],
      [239, 35, 60],
      [255, 181, 167],
      [252, 213, 206],
      [255, 229, 217],
      [216, 226, 220],
      [162, 210, 255],
      [189, 224, 254],
      [205, 180, 219],
      [255, 200, 221],
    ],
  },
  {
    id: 'grayscale-8',
    labelAr: 'أبيض وأسود (8 درجات)',
    labelEn: 'Monochrome (8-Step)',
    colors: [
      [16, 16, 16],
      [48, 48, 48],
      [84, 84, 84],
      [120, 120, 120],
      [156, 156, 156],
      [192, 192, 192],
      [224, 224, 224],
      [248, 248, 248],
    ],
  },
];

export interface PencilSketchOptions {
  detail: number; // 1..100 (line sensitivity / blur radius)
  contrast: number; // 1..100 (darkness / line weight)
  style: SketchStylePreset;
}

export interface PixelArtOptions {
  pixelSize: number; // 2..48
  paletteId: PixelPaletteId;
  showGrid?: boolean;
  saturationBoost?: number; // 0..100
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Separable box blur on a 1-channel Float32Array (approximates Gaussian cleanly and fast).
 */
function boxBlurGray(src: Float32Array, width: number, height: number, radius: number): Float32Array {
  const r = Math.max(1, Math.round(radius));
  const tmp = new Float32Array(src.length);
  const dst = new Float32Array(src.length);

  // Horizontal pass
  for (let y = 0; y < height; y++) {
    const rowOff = y * width;
    let sum = 0;
    let count = 0;
    for (let x = 0; x <= Math.min(width - 1, r); x++) {
      sum += src[rowOff + x];
      count++;
    }
    for (let x = 0; x < width; x++) {
      tmp[rowOff + x] = sum / count;
      const removeIdx = x - r;
      if (removeIdx >= 0) {
        sum -= src[rowOff + removeIdx];
        count--;
      }
      const addIdx = x + r + 1;
      if (addIdx < width) {
        sum += src[rowOff + addIdx];
        count++;
      }
    }
  }

  // Vertical pass
  for (let x = 0; x < width; x++) {
    let sum = 0;
    let count = 0;
    for (let y = 0; y <= Math.min(height - 1, r); y++) {
      sum += tmp[y * width + x];
      count++;
    }
    for (let y = 0; y < height; y++) {
      dst[y * width + x] = sum / count;
      const removeIdx = y - r;
      if (removeIdx >= 0) {
        sum -= tmp[removeIdx * width + x];
        count--;
      }
      const addIdx = y + r + 1;
      if (addIdx < height) {
        sum += tmp[addIdx * width + x];
        count++;
      }
    }
  }

  return dst;
}

/**
 * Converts an RGBA image buffer into a Pencil Sketch / Line Art buffer using
 * color-dodge blur blending combined with Sobel edge reinforcement.
 */
export function renderPencilSketchRgba(
  srcRgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: PencilSketchOptions
): Uint8ClampedArray {
  const count = width * height;
  const out = new Uint8ClampedArray(srcRgba.length);
  const gray = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const off = i * 4;
    gray[i] = 0.299 * srcRgba[off] + 0.587 * srcRgba[off + 1] + 0.114 * srcRgba[off + 2];
  }

  const detailNorm = Math.max(1, Math.min(100, options.detail));
  const contrastNorm = Math.max(1, Math.min(100, options.contrast));

  // Blur radius inversely relates to fine detail sensitivity (higher detail = sharper edge dodge radius)
  const radius = Math.max(2, Math.round(2 + (detailNorm / 100) * 14));
  const blurred = boxBlurGray(gray, width, height, radius);

  // Sobel edge magnitude for line crispness
  const sobelGain = 0.25 + (detailNorm / 100) * 0.85;
  const gamma = 0.65 + (contrastNorm / 100) * 1.65;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const off = idx * 4;
      const alpha = srcRgba[off + 3];

      if (alpha === 0) {
        out[off] = 0;
        out[off + 1] = 0;
        out[off + 2] = 0;
        out[off + 3] = 0;
        continue;
      }

      const g = gray[idx];
      const b = blurred[idx];
      // Color Dodge: base / (1 - inverted_blur) = g * 255 / max(1, b)
      let dodge = b < 1 ? 255 : Math.min(255, (g * 255) / b);

      // Sobel edge darkening
      let edge = 0;
      if (x > 0 && x < width - 1 && y > 0 && y < height - 1) {
        const tl = gray[(y - 1) * width + (x - 1)];
        const tc = gray[(y - 1) * width + x];
        const tr = gray[(y - 1) * width + (x + 1)];
        const ml = gray[y * width + (x - 1)];
        const mr = gray[y * width + (x + 1)];
        const bl = gray[(y + 1) * width + (x - 1)];
        const bc = gray[(y + 1) * width + x];
        const br = gray[(y + 1) * width + (x + 1)];
        const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        edge = Math.min(255, Math.hypot(gx, gy) * 0.35 * sobelGain);
      }

      let shade = Math.max(0, dodge - edge * 0.65);

      if (options.style === 'ink-outline') {
        const threshold = 245 - (contrastNorm / 100) * 110;
        shade = shade < threshold ? Math.max(12, shade * 0.32) : 252;
      } else if (options.style === 'charcoal') {
        shade = Math.pow(shade / 255, gamma * 1.25) * 246;
      } else {
        shade = Math.pow(shade / 255, gamma) * 253;
      }

      if (options.style === 'colored-pencil') {
        const tintRatio = 0.55;
        const paper = clampByte(shade);
        const r = clampByte(paper * (1 - tintRatio) + Math.min(255, srcRgba[off] * 0.55 + paper * 0.45) * tintRatio);
        const gr = clampByte(paper * (1 - tintRatio) + Math.min(255, srcRgba[off + 1] * 0.55 + paper * 0.45) * tintRatio);
        const bl = clampByte(paper * (1 - tintRatio) + Math.min(255, srcRgba[off + 2] * 0.55 + paper * 0.45) * tintRatio);
        out[off] = r;
        out[off + 1] = gr;
        out[off + 2] = bl;
      } else {
        // Warm paper tone for graphite / charcoal
        const val = clampByte(shade);
        out[off] = val;
        out[off + 1] = clampByte(val * 0.992);
        out[off + 2] = clampByte(val * 0.975);
      }

      out[off + 3] = alpha;
    }
  }

  return out;
}

function findNearestPaletteColor(
  r: number,
  g: number,
  b: number,
  palette: Array<[number, number, number]>
): [number, number, number] {
  let best = palette[0];
  let bestDist = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const [pr, pg, pb] = palette[i];
    const dr = r - pr;
    const dg = g - pg;
    const db = b - pb;
    const dist = dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
    if (dist < bestDist) {
      bestDist = dist;
      best = palette[i];
    }
  }
  return best;
}

/**
 * Converts an RGBA image buffer into crisp Pixel Art with block averaging,
 * optional saturation boost, palette quantization, and subtle pixel grid lines.
 */
export function renderPixelArtRgba(
  srcRgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: PixelArtOptions
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(srcRgba.length);
  const blockSize = Math.max(2, Math.min(64, Math.round(options.pixelSize)));
  const palettePreset =
    PIXEL_PALETTES.find((p) => p.id === options.paletteId) ?? PIXEL_PALETTES[0];
  const paletteColors = palettePreset.colors;
  const satGain = 1 + Math.max(0, Math.min(100, options.saturationBoost ?? 18)) / 120;

  for (let by = 0; by < height; by += blockSize) {
    const yEnd = Math.min(height, by + blockSize);
    for (let bx = 0; bx < width; bx += blockSize) {
      const xEnd = Math.min(width, bx + blockSize);

      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumA = 0;
      let opaqueCount = 0;
      let totalCount = 0;

      for (let y = by; y < yEnd; y++) {
        for (let x = bx; x < xEnd; x++) {
          const off = (y * width + x) * 4;
          const a = srcRgba[off + 3];
          totalCount++;
          sumA += a;
          if (a > 0) {
            sumR += srcRgba[off];
            sumG += srcRgba[off + 1];
            sumB += srcRgba[off + 2];
            opaqueCount++;
          }
        }
      }

      const avgA = totalCount > 0 ? Math.round(sumA / totalCount) : 0;
      if (opaqueCount === 0 || avgA < 16) {
        for (let y = by; y < yEnd; y++) {
          for (let x = bx; x < xEnd; x++) {
            const off = (y * width + x) * 4;
            out[off] = 0;
            out[off + 1] = 0;
            out[off + 2] = 0;
            out[off + 3] = 0;
          }
        }
        continue;
      }

      let r = sumR / opaqueCount;
      let g = sumG / opaqueCount;
      let b = sumB / opaqueCount;

      if (satGain !== 1) {
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        r = clampByte(luma + (r - luma) * satGain);
        g = clampByte(luma + (g - luma) * satGain);
        b = clampByte(luma + (b - luma) * satGain);
      }

      if (paletteColors.length > 0) {
        const nearest = findNearestPaletteColor(r, g, b, paletteColors);
        r = nearest[0];
        g = nearest[1];
        b = nearest[2];
      } else {
        // Gentle 6-level per channel quantization for crisp natural pixel art look
        const step = 32;
        r = clampByte(Math.round(r / step) * step);
        g = clampByte(Math.round(g / step) * step);
        b = clampByte(Math.round(b / step) * step);
      }

      for (let y = by; y < yEnd; y++) {
        for (let x = bx; x < xEnd; x++) {
          const off = (y * width + x) * 4;
          const isGridEdge =
            Boolean(options.showGrid) &&
            blockSize >= 4 &&
            (x === bx || y === by);
          if (isGridEdge) {
            out[off] = clampByte(r * 0.78);
            out[off + 1] = clampByte(g * 0.78);
            out[off + 2] = clampByte(b * 0.78);
          } else {
            out[off] = r;
            out[off + 1] = g;
            out[off + 2] = b;
          }
          out[off + 3] = avgA;
        }
      }
    }
  }

  return out;
}
