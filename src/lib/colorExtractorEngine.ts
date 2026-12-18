export interface ExtractedColorSwatch {
  hex: string;
  rgb: { r: number; g: number; b: number };
  hsl: { h: number; s: number; l: number };
  cmyk: { c: number; m: number; y: number; k: number };
  rgbString: string;
  hslString: string;
  cmykString: string;
  percentage: number;
  contrastWithWhite: number;
  contrastWithBlack: number;
  recommendedTextColor: '#FFFFFF' | '#000000';
}

export interface PaletteExtractionResult {
  swatches: ExtractedColorSwatch[];
  sampledPixelCount: number;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => clampByte(v).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function rgbToCmyk(
  r: number,
  g: number,
  b: number
): { c: number; m: number; y: number; k: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 0.999) {
    return { c: 0, m: 0, y: 0, k: 100 };
  }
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

function relativeLuminance(r: number, g: number, b: number): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function computeWcagContrast(
  rgbA: { r: number; g: number; b: number },
  rgbB: { r: number; g: number; b: number }
): number {
  const l1 = relativeLuminance(rgbA.r, rgbA.g, rgbA.b);
  const l2 = relativeLuminance(rgbB.r, rgbB.g, rgbB.b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function buildColorSwatch(
  r: number,
  g: number,
  b: number,
  percentage = 0
): ExtractedColorSwatch {
  const cr = clampByte(r);
  const cg = clampByte(g);
  const cb = clampByte(b);
  const hex = rgbToHex(cr, cg, cb);
  const hsl = rgbToHsl(cr, cg, cb);
  const cmyk = rgbToCmyk(cr, cg, cb);
  const contrastWithWhite = computeWcagContrast({ r: cr, g: cg, b: cb }, { r: 255, g: 255, b: 255 });
  const contrastWithBlack = computeWcagContrast({ r: cr, g: cg, b: cb }, { r: 0, g: 0, b: 0 });

  return {
    hex,
    rgb: { r: cr, g: cg, b: cb },
    hsl,
    cmyk,
    rgbString: `rgb(${cr}, ${cg}, ${cb})`,
    hslString: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
    cmykString: `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`,
    percentage: Number(percentage.toFixed(1)),
    contrastWithWhite,
    contrastWithBlack,
    recommendedTextColor: contrastWithWhite >= contrastWithBlack ? '#FFFFFF' : '#000000',
  };
}

interface ColorBucket {
  pixels: Array<[number, number, number]>;
}

function getBucketColorStats(bucket: ColorBucket) {
  let minR = 255;
  let maxR = 0;
  let minG = 255;
  let maxG = 0;
  let minB = 255;
  let maxB = 0;

  for (const [r, g, b] of bucket.pixels) {
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
    if (g < minG) minG = g;
    if (g > maxG) maxG = g;
    if (b < minB) minB = b;
    if (b > maxB) maxB = b;
  }

  const rRange = maxR - minR;
  const gRange = maxG - minG;
  const bRange = maxB - minB;
  const channel: 0 | 1 | 2 = rRange >= gRange && rRange >= bRange ? 0 : gRange >= bRange ? 1 : 2;
  const maxSpan = Math.max(rRange, gRange, bRange);
  const midVal =
    channel === 0
      ? (minR + maxR) / 2
      : channel === 1
      ? (minG + maxG) / 2
      : (minB + maxB) / 2;

  return { channel, maxSpan, midVal };
}

function splitMedianCutBucket(bucket: ColorBucket): [ColorBucket, ColorBucket] {
  const { channel, maxSpan, midVal } = getBucketColorStats(bucket);
  if (maxSpan === 0) {
    return [bucket, { pixels: [] }];
  }

  const left: Array<[number, number, number]> = [];
  const right: Array<[number, number, number]> = [];
  for (const px of bucket.pixels) {
    if (px[channel] <= midVal) {
      left.push(px);
    } else {
      right.push(px);
    }
  }

  if (left.length > 0 && right.length > 0) {
    return [{ pixels: left }, { pixels: right }];
  }

  const sorted = [...bucket.pixels].sort((a, b) => a[channel] - b[channel]);
  const mid = Math.floor(sorted.length / 2);
  return [{ pixels: sorted.slice(0, mid) }, { pixels: sorted.slice(mid) }];
}

function colorDistanceSq(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
}

/**
 * Extracts dominant color swatches from an RGBA pixel buffer using Median-Cut quantization
 * followed by perceptual near-duplicate merging.
 */
export function extractDominantColorsFromRgba(
  rgba: Uint8ClampedArray,
  targetCount = 6,
  options: { stride?: number; minAlpha?: number } = {}
): PaletteExtractionResult {
  const desiredCount = Math.max(2, Math.min(16, Math.round(targetCount)));
  const stride = Math.max(1, options.stride ?? 1);
  const minAlpha = options.minAlpha ?? 32;

  const pixels: Array<[number, number, number]> = [];
  for (let i = 0; i + 3 < rgba.length; i += 4 * stride) {
    if (rgba[i + 3] < minAlpha) continue;
    pixels.push([rgba[i], rgba[i + 1], rgba[i + 2]]);
  }

  if (pixels.length === 0) {
    return { swatches: [], sampledPixelCount: 0 };
  }

  const step = pixels.length > 18000 ? Math.ceil(pixels.length / 18000) : 1;
  const sampled = step === 1 ? pixels : pixels.filter((_, idx) => idx % step === 0);

  const buckets: ColorBucket[] = [{ pixels: sampled }];
  const oversampleTarget = Math.min(sampled.length, desiredCount * 2);

  while (buckets.length < oversampleTarget) {
    let bestIdx = -1;
    let bestScore = 0;
    for (let i = 0; i < buckets.length; i++) {
      if (buckets[i].pixels.length <= 1) continue;
      const { maxSpan } = getBucketColorStats(buckets[i]);
      if (maxSpan <= 0) continue;
      const score = maxSpan * Math.log2(buckets[i].pixels.length + 1);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) break;
    const chosen = buckets[bestIdx];
    const [left, right] = splitMedianCutBucket(chosen);
    if (left.pixels.length === 0 || right.pixels.length === 0) break;
    buckets.splice(bestIdx, 1, left, right);
  }

  const rawClusters = buckets
    .filter((b) => b.pixels.length > 0)
    .map((b) => {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      for (const [r, g, bVal] of b.pixels) {
        sr += r;
        sg += g;
        sb += bVal;
      }
      const n = b.pixels.length;
      return {
        rgb: [Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)] as [number, number, number],
        count: n,
      };
    })
    .sort((a, b) => b.count - a.count);

  const merged: Array<{ rgb: [number, number, number]; count: number }> = [];
  for (const cluster of rawClusters) {
    const existing = merged.find((m) => colorDistanceSq(m.rgb, cluster.rgb) < 420);
    if (existing && merged.length >= desiredCount) {
      const total = existing.count + cluster.count;
      existing.rgb = [
        Math.round((existing.rgb[0] * existing.count + cluster.rgb[0] * cluster.count) / total),
        Math.round((existing.rgb[1] * existing.count + cluster.rgb[1] * cluster.count) / total),
        Math.round((existing.rgb[2] * existing.count + cluster.rgb[2] * cluster.count) / total),
      ];
      existing.count = total;
    } else {
      merged.push({ ...cluster });
    }
  }

  const uniqueMap = new Map<string, { rgb: [number, number, number]; count: number }>();
  for (const item of merged) {
    const hex = rgbToHex(item.rgb[0], item.rgb[1], item.rgb[2]);
    const prev = uniqueMap.get(hex);
    if (prev) {
      prev.count += item.count;
    } else {
      uniqueMap.set(hex, { ...item });
    }
  }

  const finalClusters = Array.from(uniqueMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, desiredCount);

  const totalUsed = finalClusters.reduce((sum, c) => sum + c.count, 0) || 1;
  const swatches = finalClusters.map((c) =>
    buildColorSwatch(c.rgb[0], c.rgb[1], c.rgb[2], (c.count / totalUsed) * 100)
  );

  return {
    swatches,
    sampledPixelCount: sampled.length,
  };
}

export function formatPaletteAsCssVariables(swatches: ExtractedColorSwatch[]): string {
  const lines = swatches.map((s, idx) => `  --palette-color-${idx + 1}: ${s.hex}; /* ${s.rgbString} */`);
  return `:root {\n${lines.join('\n')}\n}`;
}

export function formatPaletteAsTailwindConfig(swatches: ExtractedColorSwatch[]): string {
  const entries = swatches.map((s, idx) => `        'brand-${idx + 1}': '${s.hex}',`).join('\n');
  return `// tailwind.config.js\nexport default {\n  theme: {\n    extend: {\n      colors: {\n${entries}\n      },\n    },\n  },\n};`;
}

export function formatPaletteAsJson(swatches: ExtractedColorSwatch[]): string {
  return JSON.stringify(
    swatches.map((s, idx) => ({
      index: idx + 1,
      hex: s.hex,
      rgb: s.rgbString,
      hsl: s.hslString,
      cmyk: s.cmykString,
      percentage: s.percentage,
    })),
    null,
    2
  );
}

export function buildPaletteSvgCard(swatches: ExtractedColorSwatch[], title = 'Extracted Color Palette'): string {
  const width = Math.max(640, swatches.length * 130 + 40);
  const height = 250;
  const cardW = (width - 40 - (swatches.length - 1) * 12) / Math.max(1, swatches.length);

  const rects = swatches
    .map((s, i) => {
      const x = 20 + i * (cardW + 12);
      return `
  <g>
    <rect x="${x.toFixed(1)}" y="64" width="${cardW.toFixed(1)}" height="122" rx="10" fill="${s.hex}" />
    <text x="${(x + cardW / 2).toFixed(1)}" y="208" text-anchor="middle" font-family="monospace" font-size="13" font-weight="700" fill="#111827">${s.hex}</text>
    <text x="${(x + cardW / 2).toFixed(1)}" y="228" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#6B7280">${s.percentage}%</text>
  </g>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" rx="16" fill="#FFFFFF" />
  <text x="20" y="38" font-family="sans-serif" font-size="18" font-weight="700" fill="#111827">${title.replace(/[<>&"]/g, '')}</text>${rects}
</svg>`;
}
