export interface PixelToneOptions {
  exposure: number; // -100..100
  highlights: number; // -100..100
  shadows: number; // -100..100
  temperature: number; // -100..100 (cool blue .. warm amber)
  tint: number; // -100..100 (green .. magenta)
  vibrance: number; // -100..100
}

export interface AutoColorSuggestion {
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  tint: number;
  exposure: number;
  shadows: number;
  highlights: number;
}

function clampByte(v: number): number {
  if (v <= 0) return 0;
  if (v >= 255) return 255;
  return v | 0;
}

function clampRange(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function hasActivePixelTone(opts: PixelToneOptions): boolean {
  return (
    opts.exposure !== 0 ||
    opts.highlights !== 0 ||
    opts.shadows !== 0 ||
    opts.temperature !== 0 ||
    opts.tint !== 0 ||
    opts.vibrance !== 0
  );
}

/**
 * Applies pixel-accurate local exposure, highlights/shadows recovery,
 * color temperature/tint white-balance, and vibrance on an RGBA buffer in-place.
 */
export function applyPixelToneInPlace(data: Uint8ClampedArray, opts: PixelToneOptions): void {
  if (!hasActivePixelTone(opts)) return;

  const expMul = Math.pow(2, opts.exposure / 65);
  const hlAdj = opts.highlights / 100;
  const shAdj = opts.shadows / 100;
  const tempShift = opts.temperature * 0.42;
  const tintShift = opts.tint * 0.36;
  const vibFactor = opts.vibrance / 100;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a === 0) continue;

    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    // 1. Exposure
    if (opts.exposure !== 0) {
      r *= expMul;
      g *= expMul;
      b *= expMul;
    }

    // 2. Shadows & Highlights recovery based on perceived luminance
    if (hlAdj !== 0 || shAdj !== 0) {
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      let deltaLum = 0;
      if (shAdj !== 0) {
        const shadowWeight = Math.pow(Math.max(0, 1 - lum), 1.8);
        deltaLum += shAdj * shadowWeight * 90;
      }
      if (hlAdj !== 0) {
        const highlightWeight = Math.pow(Math.max(0, lum), 1.8);
        deltaLum += hlAdj * highlightWeight * 90;
      }
      r += deltaLum;
      g += deltaLum;
      b += deltaLum;
    }

    // 3. Temperature (warm/cool) & Tint (green/magenta)
    if (tempShift !== 0) {
      r += tempShift;
      b -= tempShift;
    }
    if (tintShift !== 0) {
      g -= tintShift * 0.75;
      r += tintShift * 0.38;
      b += tintShift * 0.38;
    }

    // 4. Smart Vibrance (boosts muted colors more than already saturated colors)
    if (vibFactor !== 0) {
      const cr = clampRange(r, 0, 255);
      const cg = clampRange(g, 0, 255);
      const cb = clampRange(b, 0, 255);
      const maxC = Math.max(cr, cg, cb);
      const minC = Math.min(cr, cg, cb);
      const avg = (cr + cg + cb) / 3;
      const sat = maxC > 0 ? (maxC - minC) / 255 : 0;
      const amt = vibFactor * (1 - sat) * 1.15;
      r = cr + (cr - avg) * amt;
      g = cg + (cg - avg) * amt;
      b = cb + (cb - avg) * amt;
    }

    data[i] = clampByte(r);
    data[i + 1] = clampByte(g);
    data[i + 2] = clampByte(b);
  }
}

/**
 * Unsharp-mask style 3x3 local sharpening kernel on RGBA pixels.
 * amount: 0..100
 */
export function applySharpenConvolution(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  amount: number
): Uint8ClampedArray {
  if (amount <= 0 || width < 3 || height < 3) return data;

  const strength = Math.min(1, Math.max(0, amount / 100)) * 1.65;
  const src = new Uint8ClampedArray(data);
  const out = new Uint8ClampedArray(data);

  for (let y = 1; y < height - 1; y++) {
    const rowOff = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = (rowOff + x) * 4;
      if (src[idx + 3] === 0) continue;

      const idxUp = ((y - 1) * width + x) * 4;
      const idxDn = ((y + 1) * width + x) * 4;
      const idxLt = (rowOff + x - 1) * 4;
      const idxRt = (rowOff + x + 1) * 4;

      for (let c = 0; c < 3; c++) {
        const center = src[idx + c];
        const blurAvg = (src[idxUp + c] + src[idxDn + c] + src[idxLt + c] + src[idxRt + c]) * 0.25;
        const sharpened = center + (center - blurAvg) * strength;
        out[idx + c] = clampByte(sharpened);
      }
    }
  }
  return out;
}

/**
 * Edge-preserving fast 3x3 bilateral-like local noise reduction on RGBA pixels.
 * Preserves sharp high-contrast edges while smoothing flat noisy speckles.
 * amount: 0..100
 */
export function applyEdgePreservingDenoise(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  amount: number
): Uint8ClampedArray {
  if (amount <= 0 || width < 3 || height < 3) return data;

  const blend = Math.min(1, Math.max(0, amount / 100));
  const threshold = 14 + blend * 48; // intensity tolerance
  const src = new Uint8ClampedArray(data);
  const out = new Uint8ClampedArray(data);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const cIdx = (y * width + x) * 4;
      if (src[cIdx + 3] === 0) continue;

      const cr = src[cIdx];
      const cg = src[cIdx + 1];
      const cb = src[cIdx + 2];

      let sumR = cr * 2;
      let sumG = cg * 2;
      let sumB = cb * 2;
      let totalW = 2;

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nIdx = ((y + dy) * width + (x + dx)) * 4;
          const nr = src[nIdx];
          const ng = src[nIdx + 1];
          const nb = src[nIdx + 2];
          const diff = (Math.abs(nr - cr) + Math.abs(ng - cg) + Math.abs(nb - cb)) / 3;
          if (diff <= threshold) {
            const w = 1 - diff / (threshold + 1);
            sumR += nr * w;
            sumG += ng * w;
            sumB += nb * w;
            totalW += w;
          }
        }
      }

      const avgR = sumR / totalW;
      const avgG = sumG / totalW;
      const avgB = sumB / totalW;

      out[cIdx] = clampByte(cr + (avgR - cr) * blend);
      out[cIdx + 1] = clampByte(cg + (avgG - cg) * blend);
      out[cIdx + 2] = clampByte(cb + (avgB - cb) * blend);
    }
  }

  return out;
}

/**
 * Computes balanced auto-color & auto-levels suggestions from RGBA histogram statistics.
 */
export function analyzeAutoColorAdjustments(data: Uint8ClampedArray): AutoColorSuggestion {
  let count = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumLum = 0;
  const histLum = new Uint32Array(256);

  const step = data.length > 400000 ? 16 : 4; // sample every 4th pixel for large buffers
  for (let i = 0; i < data.length; i += step) {
    if (data[i + 3] < 16) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = Math.min(255, Math.max(0, Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)));
    histLum[lum] += 1;
    sumR += r;
    sumG += g;
    sumB += b;
    sumLum += lum;
    count += 1;
  }

  if (count === 0) {
    return {
      brightness: 0,
      contrast: 0,
      saturation: 0,
      temperature: 0,
      tint: 0,
      exposure: 0,
      shadows: 0,
      highlights: 0,
    };
  }

  const avgLum = sumLum / count;
  const avgR = sumR / count;
  const avgG = sumG / count;
  const avgB = sumB / count;

  // Find 2% and 98% percentiles for dynamic range
  const lowTarget = Math.floor(count * 0.02);
  const highTarget = Math.floor(count * 0.98);
  let acc = 0;
  let p2 = 0;
  let p98 = 255;
  let foundLow = false;
  for (let v = 0; v < 256; v++) {
    acc += histLum[v];
    if (!foundLow && acc >= lowTarget) {
      p2 = v;
      foundLow = true;
    }
    if (acc >= highTarget) {
      p98 = v;
      break;
    }
  }

  const spread = Math.max(20, p98 - p2);
  const contrastBoost = spread < 200 ? Math.round(clampRange(((210 - spread) / 210) * 42, 0, 34)) : 0;
  const targetMid = 126;
  const exposureDelta = Math.round(clampRange(((targetMid - avgLum) / 128) * 32, -26, 26));
  const shadowsBoost = p2 < 24 && avgLum < 110 ? Math.round(clampRange((110 - avgLum) * 0.35, 0, 32)) : 0;
  const highlightsPull = p98 > 240 && avgLum > 145 ? Math.round(clampRange(-(avgLum - 140) * 0.3, -28, 0)) : 0;

  // Gentle grey-world white balance correction (capped to avoid extreme cast swings)
  const gray = (avgR + avgG + avgB) / 3;
  const temperature = Math.round(clampRange((avgB - avgR) * 0.25, -24, 24));
  const tint = Math.round(clampRange((avgG - gray) * 0.3, -18, 18));

  return {
    brightness: Math.round(clampRange(exposureDelta * 0.4, -18, 18)),
    contrast: contrastBoost,
    saturation: 12,
    temperature,
    tint,
    exposure: exposureDelta,
    shadows: shadowsBoost,
    highlights: highlightsPull,
  };
}
