export interface RgbColor {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
}

export interface HslColor {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
}

export interface CmykColor {
  c: number; // 0..100
  m: number; // 0..100
  y: number; // 0..100
  k: number; // 0..100
}

export interface ColorSwatchInfo {
  hex: string;
  rgb: RgbColor;
  hsl: HslColor;
  cmyk: CmykColor;
  share: number; // 0..100 percentage of sampled image pixels
}

export interface WcagEvaluation {
  ratio: number;
  aaNormal: boolean; // >= 4.5
  aaaNormal: boolean; // >= 7.0
  aaLarge: boolean; // >= 3.0
  aaaLarge: boolean; // >= 4.5
  aaUi: boolean; // >= 3.0
  grade: 'AAA' | 'AA' | 'AA-LARGE' | 'FAIL';
}

export interface ContrastFixSuggestion {
  target: 'foreground' | 'background';
  originalHex: string;
  suggestedHex: string;
  ratio: number;
  deltaLightness: number;
}

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

export function normalizeHex(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, '').toUpperCase();
  if (/^[0-9A-F]{3}$/.test(cleaned)) {
    const [r, g, b] = cleaned.split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  if (/^[0-9A-F]{6}$/.test(cleaned)) {
    return `#${cleaned}`;
  }
  if (/^[0-9A-F]{8}$/.test(cleaned)) {
    return `#${cleaned.slice(0, 6)}`;
  }
  return null;
}

export function hexToRgb(hex: string): RgbColor | null {
  const normalized = normalizeHex(hex);
  if (!normalized) return null;
  const intVal = parseInt(normalized.slice(1), 16);
  return {
    r: (intVal >> 16) & 255,
    g: (intVal >> 8) & 255,
    b: intVal & 255,
  };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const toHex = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function rgbToHsl({ r, g, b }: RgbColor): HslColor {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (delta !== 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / delta + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / delta + 2;
        break;
      default:
        h = (rn - gn) / delta + 4;
        break;
    }
    h *= 60;
  }

  return {
    h: Math.round(h) % 360,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToRgb({ h, s, l }: HslColor): RgbColor {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 100) / 100;
  const light = clamp(l, 0, 100) / 100;

  if (sat === 0) {
    const val = Math.round(light * 255);
    return { r: val, g: val, b: val };
  }

  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;

  let rPrime = 0;
  let gPrime = 0;
  let bPrime = 0;

  if (hue < 60) {
    rPrime = c; gPrime = x; bPrime = 0;
  } else if (hue < 120) {
    rPrime = x; gPrime = c; bPrime = 0;
  } else if (hue < 180) {
    rPrime = 0; gPrime = c; bPrime = x;
  } else if (hue < 240) {
    rPrime = 0; gPrime = x; bPrime = c;
  } else if (hue < 300) {
    rPrime = x; gPrime = 0; bPrime = c;
  } else {
    rPrime = c; gPrime = 0; bPrime = x;
  }

  return {
    r: Math.round((rPrime + m) * 255),
    g: Math.round((gPrime + m) * 255),
    b: Math.round((bPrime + m) * 255),
  };
}

export function rgbToCmyk({ r, g, b }: RgbColor): CmykColor {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
  const c = (1 - rn - k) / (1 - k);
  const m = (1 - gn - k) / (1 - k);
  const y = (1 - bn - k) / (1 - k);
  return {
    c: Math.round(c * 100),
    m: Math.round(m * 100),
    y: Math.round(y * 100),
    k: Math.round(k * 100),
  };
}

export function formatRgb(rgb: RgbColor): string {
  return `rgb(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)})`;
}

export function formatHsl(hsl: HslColor): string {
  return `hsl(${Math.round(hsl.h)}, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%)`;
}

export function formatCmyk(cmyk: CmykColor): string {
  return `cmyk(${Math.round(cmyk.c)}%, ${Math.round(cmyk.m)}%, ${Math.round(cmyk.y)}%, ${Math.round(cmyk.k)}%)`;
}

export function buildColorSwatch(rgb: RgbColor, share = 0): ColorSwatchInfo {
  const safeRgb = {
    r: clamp(Math.round(rgb.r), 0, 255),
    g: clamp(Math.round(rgb.g), 0, 255),
    b: clamp(Math.round(rgb.b), 0, 255),
  };
  return {
    hex: rgbToHex(safeRgb),
    rgb: safeRgb,
    hsl: rgbToHsl(safeRgb),
    cmyk: rgbToCmyk(safeRgb),
    share,
  };
}

export function parseRgbString(raw: string): RgbColor | null {
  const match = raw.trim().match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)$/i);
  if (match) {
    return {
      r: clamp(Number(match[1]), 0, 255),
      g: clamp(Number(match[2]), 0, 255),
      b: clamp(Number(match[3]), 0, 255),
    };
  }
  const bare = raw.trim().match(/^(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})$/);
  if (bare) {
    return {
      r: clamp(Number(bare[1]), 0, 255),
      g: clamp(Number(bare[2]), 0, 255),
      b: clamp(Number(bare[3]), 0, 255),
    };
  }
  return null;
}

export function parseHslString(raw: string): HslColor | null {
  const match = raw.trim().match(/^hsla?\(\s*(-?\d+(?:\.\d+)?)\s*(?:deg)?\s*,\s*(\d+(?:\.\d+)?)%?\s*,\s*(\d+(?:\.\d+)?)%?(?:\s*,\s*[\d.]+)?\s*\)$/i);
  if (match) {
    return {
      h: ((Number(match[1]) % 360) + 360) % 360,
      s: clamp(Number(match[2]), 0, 100),
      l: clamp(Number(match[3]), 0, 100),
    };
  }
  return null;
}

/**
 * WCAG 2.1 relative luminance calculation.
 * https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
 */
export function getRelativeLuminance({ r, g, b }: RgbColor): number {
  const channel = (value: number) => {
    const s = clamp(value, 0, 255) / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/**
 * WCAG 2.1 contrast ratio in range [1, 21].
 */
export function getContrastRatio(fg: RgbColor, bg: RgbColor): number {
  const l1 = getRelativeLuminance(fg);
  const l2 = getRelativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function evaluateWcag(ratio: number): WcagEvaluation {
  const aaNormal = ratio >= 4.5;
  const aaaNormal = ratio >= 7.0;
  const aaLarge = ratio >= 3.0;
  const aaaLarge = ratio >= 4.5;
  const aaUi = ratio >= 3.0;

  let grade: WcagEvaluation['grade'] = 'FAIL';
  if (aaaNormal) grade = 'AAA';
  else if (aaNormal) grade = 'AA';
  else if (aaLarge) grade = 'AA-LARGE';

  return { ratio, aaNormal, aaaNormal, aaLarge, aaaLarge, aaUi, grade };
}

function findClosestLightnessForTarget(
  movable: RgbColor,
  fixed: RgbColor,
  targetRatio: number
): { rgb: RgbColor; ratio: number; deltaLightness: number } | null {
  const baseHsl = rgbToHsl(movable);
  let best: { rgb: RgbColor; ratio: number; deltaLightness: number } | null = null;

  // Sweep 0..100 lightness in 1% increments to preserve original hue & saturation as closely as possible
  for (let l = 0; l <= 100; l += 1) {
    const candidate = hslToRgb({ h: baseHsl.h, s: baseHsl.s, l });
    const ratio = getContrastRatio(candidate, fixed);
    if (ratio >= targetRatio) {
      const delta = Math.abs(l - baseHsl.l);
      if (!best || delta < best.deltaLightness || (delta === best.deltaLightness && ratio > best.ratio)) {
        best = { rgb: candidate, ratio, deltaLightness: delta };
      }
    }
  }

  // Fallback to pure black or white if saturation/hue rounding missed edge
  if (!best) {
    const white = { r: 255, g: 255, b: 255 };
    const black = { r: 0, g: 0, b: 0 };
    const wRatio = getContrastRatio(white, fixed);
    const bRatio = getContrastRatio(black, fixed);
    if (wRatio >= bRatio) {
      return { rgb: white, ratio: wRatio, deltaLightness: Math.abs(100 - baseHsl.l) };
    }
    return { rgb: black, ratio: bRatio, deltaLightness: baseHsl.l };
  }

  return best;
}

/**
 * Suggests the closest accessible foreground or background color achieving `targetRatio`
 * while preserving the color's original hue and saturation.
 */
export function suggestContrastFixes(
  fg: RgbColor,
  bg: RgbColor,
  targetRatio = 4.5
): { fgFix: ContrastFixSuggestion | null; bgFix: ContrastFixSuggestion | null } {
  const fgBest = findClosestLightnessForTarget(fg, bg, targetRatio);
  const bgBest = findClosestLightnessForTarget(bg, fg, targetRatio);

  return {
    fgFix: fgBest
      ? {
          target: 'foreground',
          originalHex: rgbToHex(fg),
          suggestedHex: rgbToHex(fgBest.rgb),
          ratio: fgBest.ratio,
          deltaLightness: fgBest.deltaLightness,
        }
      : null,
    bgFix: bgBest
      ? {
          target: 'background',
          originalHex: rgbToHex(bg),
          suggestedHex: rgbToHex(bgBest.rgb),
          ratio: bgBest.ratio,
          deltaLightness: bgBest.deltaLightness,
        }
      : null,
  };
}

function colorDistanceSq(a: RgbColor, b: RgbColor): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
}

/**
 * Extracts up to `count` dominant colors from ImageData locally using deterministic
 * k-means clustering over subsampled opaque pixels, ordered by coverage percentage.
 */
export function extractDominantColors(imageData: ImageData, count = 8): ColorSwatchInfo[] {
  const { data, width, height } = imageData;
  const totalPixels = width * height;
  if (totalPixels <= 0) return [];

  // Target up to ~12,000 samples for fast responsive execution on large photos
  const step = Math.max(1, Math.floor(Math.sqrt(totalPixels / 12000)));
  const samples: RgbColor[] = [];

  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const idx = (y * width + x) * 4;
      if (data[idx + 3] < 128) continue;
      samples.push({ r: data[idx], g: data[idx + 1], b: data[idx + 2] });
    }
  }

  if (samples.length === 0) return [];

  // Build coarse histogram buckets for fast, deterministic k-means++ seeding
  const buckets = new Map<number, { r: number; g: number; b: number; n: number }>();
  for (const p of samples) {
    const key = ((p.r >> 4) << 8) | ((p.g >> 4) << 4) | (p.b >> 4);
    const existing = buckets.get(key);
    if (existing) {
      existing.r += p.r;
      existing.g += p.g;
      existing.b += p.b;
      existing.n += 1;
    } else {
      buckets.set(key, { r: p.r, g: p.g, b: p.b, n: 1 });
    }
  }

  const rankedBuckets = Array.from(buckets.values())
    .map((b) => ({ rgb: { r: b.r / b.n, g: b.g / b.n, b: b.b / b.n }, n: b.n }))
    .sort((a, b) => b.n - a.n);

  const k = Math.min(count, rankedBuckets.length);
  const centroids: RgbColor[] = [rankedBuckets[0].rgb];

  while (centroids.length < k) {
    let bestCandidate = rankedBuckets[0].rgb;
    let bestScore = -1;
    const poolSize = Math.min(rankedBuckets.length, 64);
    for (let i = 0; i < poolSize; i++) {
      const cand = rankedBuckets[i];
      let minDist = Infinity;
      for (const c of centroids) {
        const d = colorDistanceSq(cand.rgb, c);
        if (d < minDist) minDist = d;
      }
      const score = minDist * Math.sqrt(cand.n);
      if (score > bestScore) {
        bestScore = score;
        bestCandidate = cand.rgb;
      }
    }
    centroids.push({ ...bestCandidate });
  }

  // Run 8 quick k-means refinement iterations
  let counts = new Array<number>(k).fill(0);
  for (let iter = 0; iter < 8; iter++) {
    const sumR = new Array<number>(k).fill(0);
    const sumG = new Array<number>(k).fill(0);
    const sumB = new Array<number>(k).fill(0);
    counts = new Array<number>(k).fill(0);

    for (const p of samples) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < k; i++) {
        const d = colorDistanceSq(p, centroids[i]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      sumR[bestIdx] += p.r;
      sumG[bestIdx] += p.g;
      sumB[bestIdx] += p.b;
      counts[bestIdx] += 1;
    }

    for (let i = 0; i < k; i++) {
      if (counts[i] > 0) {
        centroids[i] = {
          r: sumR[i] / counts[i],
          g: sumG[i] / counts[i],
          b: sumB[i] / counts[i],
        };
      }
    }
  }

  const totalSampled = counts.reduce((acc, v) => acc + v, 0) || 1;
  const deduped = new Map<string, { rgb: RgbColor; count: number }>();

  for (let i = 0; i < k; i++) {
    if (counts[i] === 0) continue;
    const hex = rgbToHex(centroids[i]);
    const prev = deduped.get(hex);
    if (prev) {
      prev.count += counts[i];
    } else {
      deduped.set(hex, { rgb: centroids[i], count: counts[i] });
    }
  }

  return Array.from(deduped.values())
    .sort((a, b) => b.count - a.count)
    .map((entry) => buildColorSwatch(entry.rgb, Math.round((entry.count / totalSampled) * 1000) / 10));
}

/**
 * Generates a clean, high-resolution downloadable PNG palette card locally via Canvas.
 */
export function renderPalettePngDataUrl(
  colors: ColorSwatchInfo[],
  options: { title: string; subtitle: string; isDark?: boolean }
): string {
  const width = 1280;
  const height = 720;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const isDark = options.isDark ?? true;
  ctx.fillStyle = isDark ? '#0D0A14' : '#F8F6FB';
  ctx.fillRect(0, 0, width, height);

  // Header accent strip
  const grad = ctx.createLinearGradient(0, 0, width, 0);
  grad.addColorStop(0, '#7C3AED');
  grad.addColorStop(0.5, '#DB2777');
  grad.addColorStop(1, '#06B6D4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, 10);

  // Header text
  ctx.fillStyle = isDark ? '#FFFFFF' : '#0F172A';
  ctx.font = 'bold 34px "IBM Plex Sans Arabic", "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(options.title, 56, 48);

  ctx.fillStyle = isDark ? '#A1A1AA' : '#475569';
  ctx.font = '18px "IBM Plex Sans Arabic", "Segoe UI", system-ui, sans-serif';
  ctx.fillText(options.subtitle, 56, 98);

  // Draw swatches in a balanced 4x2 grid (or single row if <= 4)
  const count = Math.max(1, Math.min(colors.length, 8));
  const cols = count <= 4 ? count : 4;
  const rows = Math.ceil(count / cols);
  const gap = 24;
  const padX = 56;
  const topY = 160;
  const bottomPad = 68;
  const cardW = (width - padX * 2 - gap * (cols - 1)) / cols;
  const cardH = (height - topY - bottomPad - gap * (rows - 1)) / rows;

  colors.slice(0, 8).forEach((color, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = padX + col * (cardW + gap);
    const y = topY + row * (cardH + gap);

    // Card background
    ctx.fillStyle = isDark ? '#181423' : '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 16);
    ctx.fill();
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.1)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Swatch area
    const swatchH = Math.round(cardH * 0.56);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, swatchH, [16, 16, 0, 0]);
    ctx.clip();
    ctx.fillStyle = color.hex;
    ctx.fillRect(x, y, cardW, swatchH);
    ctx.restore();

    // Color text metadata
    ctx.fillStyle = isDark ? '#FFFFFF' : '#0F172A';
    ctx.font = 'bold 20px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(color.hex, x + 16, y + swatchH + 16);

    if (color.share > 0) {
      ctx.fillStyle = isDark ? '#A78BFA' : '#7C3AED';
      ctx.font = 'bold 14px "JetBrains Mono", ui-monospace, monospace';
      const pct = `${color.share.toFixed(1)}%`;
      const pctW = ctx.measureText(pct).width;
      ctx.fillText(pct, x + cardW - pctW - 16, y + swatchH + 20);
    }

    ctx.fillStyle = isDark ? '#CBD5E1' : '#334155';
    ctx.font = '13px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(formatRgb(color.rgb), x + 16, y + swatchH + 46);
    ctx.fillText(formatHsl(color.hsl), x + 16, y + swatchH + 66);
  });

  // Footer mark
  ctx.fillStyle = isDark ? '#71717A' : '#64748B';
  ctx.font = '15px "IBM Plex Sans Arabic", "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Image Solutions — Color & Design Studio', 56, height - 40);

  return canvas.toDataURL('image/png');
}
