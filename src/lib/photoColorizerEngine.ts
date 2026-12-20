export type RestorePresetId =
  | 'natural-warm'
  | 'golden-vintage'
  | 'rose-portrait'
  | 'coastal-cool'
  | 'sepia-archive'
  | 'vivid-daylight';

export interface RgbTriple {
  r: number;
  g: number;
  b: number;
}

export interface RestorePresetSpec {
  id: RestorePresetId;
  labelAr: string;
  labelEn: string;
  shadow: RgbTriple;
  midtone: RgbTriple;
  highlight: RgbTriple;
}

export const PHOTO_RESTORE_PRESETS: RestorePresetSpec[] = [
  {
    id: 'natural-warm',
    labelAr: 'تلوين طبيعي دافئ',
    labelEn: 'Natural Warm',
    shadow: { r: 42, g: 52, b: 68 },
    midtone: { r: 196, g: 158, b: 126 },
    highlight: { r: 250, g: 242, b: 224 },
  },
  {
    id: 'golden-vintage',
    labelAr: 'ذهبي كلاسيكي',
    labelEn: 'Golden Vintage',
    shadow: { r: 54, g: 38, b: 26 },
    midtone: { r: 210, g: 162, b: 102 },
    highlight: { r: 255, g: 240, b: 205 },
  },
  {
    id: 'rose-portrait',
    labelAr: 'بورتريه ناعم (بشرة)',
    labelEn: 'Soft Portrait',
    shadow: { r: 58, g: 42, b: 48 },
    midtone: { r: 214, g: 152, b: 138 },
    highlight: { r: 255, g: 238, b: 232 },
  },
  {
    id: 'coastal-cool',
    labelAr: 'أزرق بارد هادئ',
    labelEn: 'Coastal Cool',
    shadow: { r: 24, g: 46, b: 74 },
    midtone: { r: 112, g: 162, b: 186 },
    highlight: { r: 235, g: 246, b: 252 },
  },
  {
    id: 'sepia-archive',
    labelAr: 'سيبيا أرشيفي',
    labelEn: 'Archival Sepia',
    shadow: { r: 48, g: 32, b: 18 },
    midtone: { r: 174, g: 138, b: 96 },
    highlight: { r: 246, g: 232, b: 204 },
  },
  {
    id: 'vivid-daylight',
    labelAr: 'نهار مشرق',
    labelEn: 'Bright Daylight',
    shadow: { r: 30, g: 58, b: 72 },
    midtone: { r: 156, g: 184, b: 148 },
    highlight: { r: 252, g: 248, b: 230 },
  },
];

export interface PhotoRestoreOptions {
  presetId: RestorePresetId;
  colorizeStrength: number; // 0..100
  autoLevels: boolean;
  contrast: number; // -50..50
  brightness: number; // -50..50
  warmth: number; // -50..50
  sharpness: number; // 0..100
  denoise: number; // 0..100
  saturation: number; // 0..200 (100 neutral)
}

export interface LumaAnalysis {
  lowPercentile: number;
  highPercentile: number;
  meanLuma: number;
  dynamicRange: number;
  isLikelyGrayscale: boolean;
  isFaded: boolean;
}

function clampByte(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function analyzePhotoLuma(rgba: Uint8ClampedArray): LumaAnalysis {
  const hist = new Uint32Array(256);
  const totalPixels = Math.floor(rgba.length / 4);
  if (totalPixels === 0) {
    return { lowPercentile: 0, highPercentile: 255, meanLuma: 128, dynamicRange: 255, isLikelyGrayscale: true, isFaded: false };
  }

  let sumLuma = 0;
  let colorDiffSum = 0;
  let counted = 0;
  const stride = Math.max(1, Math.floor(totalPixels / 50000));

  for (let p = 0; p < totalPixels; p += stride) {
    const i = p * 4;
    if (rgba[i + 3] < 20) continue;
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const luma = Math.min(255, Math.max(0, Math.round(0.299 * r + 0.587 * g + 0.114 * b)));
    hist[luma] += 1;
    sumLuma += luma;
    colorDiffSum += Math.abs(r - g) + Math.abs(g - b) + Math.abs(r - b);
    counted += 1;
  }

  if (counted === 0) {
    return { lowPercentile: 0, highPercentile: 255, meanLuma: 128, dynamicRange: 255, isLikelyGrayscale: true, isFaded: false };
  }

  const lowTarget = Math.max(1, Math.floor(counted * 0.01));
  const highTarget = Math.max(1, Math.floor(counted * 0.99));
  let acc = 0;
  let low = 0;
  let high = 255;
  let foundLow = false;

  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (!foundLow && acc >= lowTarget) {
      low = v;
      foundLow = true;
    }
    if (acc >= highTarget) {
      high = v;
      break;
    }
  }

  const dynamicRange = Math.max(1, high - low);
  const avgColorDiff = colorDiffSum / counted;

  return {
    lowPercentile: low,
    highPercentile: high,
    meanLuma: Math.round(sumLuma / counted),
    dynamicRange,
    isLikelyGrayscale: avgColorDiff < 12,
    isFaded: low > 24 || high < 228 || dynamicRange < 185,
  };
}

function interpolateSplitTone(lumaNorm: number, preset: RestorePresetSpec): RgbTriple {
  const t = Math.max(0, Math.min(1, lumaNorm));
  if (t < 0.5) {
    const k = t * 2;
    return {
      r: preset.shadow.r + (preset.midtone.r - preset.shadow.r) * k,
      g: preset.shadow.g + (preset.midtone.g - preset.shadow.g) * k,
      b: preset.shadow.b + (preset.midtone.b - preset.shadow.b) * k,
    };
  }
  const k = (t - 0.5) * 2;
  return {
    r: preset.midtone.r + (preset.highlight.r - preset.midtone.r) * k,
    g: preset.midtone.g + (preset.highlight.g - preset.midtone.g) * k,
    b: preset.midtone.b + (preset.highlight.b - preset.midtone.b) * k,
  };
}

function applyMildDenoise(rgba: Uint8ClampedArray, width: number, height: number, strength01: number): Uint8ClampedArray {
  if (strength01 <= 0.01 || width < 3 || height < 3) return new Uint8ClampedArray(rgba);
  const out = new Uint8ClampedArray(rgba);
  const blend = strength01 * 0.65;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = (y * width + x) * 4;
      const l0 = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sw = 0;

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ni = ((y + dy) * width + (x + dx)) * 4;
          const nl = 0.299 * rgba[ni] + 0.587 * rgba[ni + 1] + 0.114 * rgba[ni + 2];
          // Edge-preserving bilateral weight keeps faces & lines crisp
          const diff = Math.abs(nl - l0);
          const w = diff < 28 ? 1 : diff < 60 ? 0.25 : 0.02;
          sr += rgba[ni] * w;
          sg += rgba[ni + 1] * w;
          sb += rgba[ni + 2] * w;
          sw += w;
        }
      }
      if (sw > 0) {
        out[i] = clampByte(rgba[i] * (1 - blend) + (sr / sw) * blend);
        out[i + 1] = clampByte(rgba[i + 1] * (1 - blend) + (sg / sw) * blend);
        out[i + 2] = clampByte(rgba[i + 2] * (1 - blend) + (sb / sw) * blend);
      }
    }
  }
  return out;
}

function applySharpen(rgba: Uint8ClampedArray, width: number, height: number, strength01: number): Uint8ClampedArray {
  if (strength01 <= 0.01 || width < 3 || height < 3) return rgba;
  const out = new Uint8ClampedArray(rgba);
  const amount = strength01 * 0.95;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = (y * width + x) * 4;
      const top = i - width * 4;
      const bot = i + width * 4;
      const left = i - 4;
      const right = i + 4;
      for (let c = 0; c < 3; c++) {
        const center = rgba[i + c];
        const avgNeighbors = (rgba[top + c] + rgba[bot + c] + rgba[left + c] + rgba[right + c]) * 0.25;
        out[i + c] = clampByte(center + (center - avgNeighbors) * amount);
      }
    }
  }
  return out;
}

/**
 * Pure client-side vintage photo restoration & luminance-guided colorization pipeline.
 * Runs 100% locally on RGBA pixel buffers (zero AI hallucination, zero server upload).
 */
export function restoreAndColorizeRgba(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  opts: PhotoRestoreOptions
): Uint8ClampedArray {
  const preset =
    PHOTO_RESTORE_PRESETS.find((p) => p.id === opts.presetId) ?? PHOTO_RESTORE_PRESETS[0];

  const analysis = opts.autoLevels ? analyzePhotoLuma(src) : null;
  const low = analysis?.lowPercentile ?? 0;
  const high = analysis?.highPercentile ?? 255;
  const span = Math.max(24, high - low);

  const denoiseBuf = opts.denoise > 0 ? applyMildDenoise(src, width, height, opts.denoise / 100) : src;
  const out = new Uint8ClampedArray(denoiseBuf.length);

  const colorAmt = Math.max(0, Math.min(1, opts.colorizeStrength / 100));
  const contrastFactor = Math.pow(1 + opts.contrast / 100, 1.35);
  const brightOffset = opts.brightness * 1.4;
  const warmthShift = opts.warmth * 0.65;
  const satFactor = Math.max(0, Math.min(2, opts.saturation / 100));

  for (let i = 0; i < denoiseBuf.length; i += 4) {
    let r = denoiseBuf[i];
    let g = denoiseBuf[i + 1];
    let b = denoiseBuf[i + 2];
    const a = denoiseBuf[i + 3];

    if (a === 0) {
      out[i] = 0;
      out[i + 1] = 0;
      out[i + 2] = 0;
      out[i + 3] = 0;
      continue;
    }

    // 1. Fade recovery / Auto-levels stretch
    if (opts.autoLevels && span < 248) {
      r = Math.max(0, Math.min(255, ((r - low) / span) * 255));
      g = Math.max(0, Math.min(255, ((g - low) / span) * 255));
      b = Math.max(0, Math.min(255, ((b - low) / span) * 255));
    }

    // 2. Contrast & brightness around mid-gray
    r = (r - 128) * contrastFactor + 128 + brightOffset;
    g = (g - 128) * contrastFactor + 128 + brightOffset;
    b = (b - 128) * contrastFactor + 128 + brightOffset;

    // 3. Luminance-guided split-tone colorization
    if (colorAmt > 0) {
      const luma = Math.max(0, Math.min(255, 0.299 * r + 0.587 * g + 0.114 * b));
      const tone = interpolateSplitTone(luma / 255, preset);
      // Preserve crisp original luminance structure while tinting chrominance
      const toneLuma = Math.max(1, 0.299 * tone.r + 0.587 * tone.g + 0.114 * tone.b);
      const scale = luma / toneLuma;
      const cr = Math.max(0, Math.min(255, tone.r * scale));
      const cg = Math.max(0, Math.min(255, tone.g * scale));
      const cb = Math.max(0, Math.min(255, tone.b * scale));
      r = r * (1 - colorAmt) + cr * colorAmt;
      g = g * (1 - colorAmt) + cg * colorAmt;
      b = b * (1 - colorAmt) + cb * colorAmt;
    }

    // 4. Warmth & saturation balance
    r += warmthShift;
    b -= warmthShift * 0.85;
    if (Math.abs(satFactor - 1) > 0.01) {
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      r = l + (r - l) * satFactor;
      g = l + (g - l) * satFactor;
      b = l + (b - l) * satFactor;
    }

    out[i] = clampByte(r);
    out[i + 1] = clampByte(g);
    out[i + 2] = clampByte(b);
    out[i + 3] = a;
  }

  return opts.sharpness > 0 ? applySharpen(out, width, height, opts.sharpness / 100) : out;
}
