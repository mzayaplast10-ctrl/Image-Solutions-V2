/**
 * 100% Client-Side Smart Foreground Segmentation & Alpha Matting Engine.
 * Runs completely offline inside the browser with zero external model downloads
 * and zero server uploads. Combines CIELAB multi-cluster border modeling,
 * Sobel edge saliency, spatial foreground prior, border-connected flood fill,
 * soft alpha feathering, halo color decontamination, and interactive Keep/Erase
 * refinement masks.
 */

export type BgHintMode = 'auto' | 'light' | 'dark' | 'vivid';
export type BgReplaceMode = 'transparent' | 'solid' | 'gradient' | 'image';

export interface BgRemoverSettings {
  sensitivity: number; // 10..95 (higher removes more border-like pixels)
  edgeSmoothness: number; // 0..10 (feather radius)
  subjectFocus: number; // 0..100 (center spatial prior strength)
  dehalo: number; // 0..100 (edge color decontamination strength)
  hintMode: BgHintMode;
  keepEnclosed: boolean; // flood-fill from borders so interior pockets stay intact
}

export interface BgReplaceOptions {
  mode: BgReplaceMode;
  solidColor: string;
  gradientStart: string;
  gradientEnd: string;
  gradientAngle: number;
  bgBlur: number; // 0..24 px (for custom image backdrop)
  shadowEnabled: boolean;
  shadowBlur: number;
  shadowOpacity: number; // 0..1
}

export interface LabColor {
  L: number;
  a: number;
  b: number;
}

export interface SegmentationResult {
  width: number;
  height: number;
  /** Soft alpha matte per pixel [0..255]. */
  alpha: Uint8ClampedArray;
  /** Detected dominant background clusters in LAB space. */
  clusters: LabColor[];
  /** Percentage of pixels classified as foreground (0..100). */
  foregroundRatio: number;
  /** Elapsed processing time in ms. */
  elapsedMs: number;
}

export const DEFAULT_BG_REMOVER_SETTINGS: BgRemoverSettings = {
  sensitivity: 46,
  edgeSmoothness: 2,
  subjectFocus: 48,
  dehalo: 55,
  hintMode: 'auto',
  keepEnclosed: true,
};

export const DEFAULT_BG_REPLACE_OPTIONS: BgReplaceOptions = {
  mode: 'transparent',
  solidColor: '#ffffff',
  gradientStart: '#4f46e5',
  gradientEnd: '#ec4899',
  gradientAngle: 135,
  bgBlur: 0,
  shadowEnabled: false,
  shadowBlur: 18,
  shadowOpacity: 0.35,
};

export const SOLID_BG_PRESETS: Array<{ id: string; hex: string; label: string }> = [
  { id: 'white', hex: '#ffffff', label: 'White' },
  { id: 'studio-gray', hex: '#f1f5f9', label: 'Studio' },
  { id: 'passport-blue', hex: '#dbeafe', label: 'ID Blue' },
  { id: 'passport-sky', hex: '#38bdf8', label: 'Sky' },
  { id: 'slate', hex: '#0f172a', label: 'Dark' },
  { id: 'emerald', hex: '#ecfdf5', label: 'Mint' },
  { id: 'warm-cream', hex: '#fef3c7', label: 'Cream' },
  { id: 'rose', hex: '#ffe4e6', label: 'Blush' },
];

export const GRADIENT_BG_PRESETS: Array<{
  id: string;
  start: string;
  end: string;
  angle: number;
  label: string;
}> = [
  { id: 'indigo-pink', start: '#4f46e5', end: '#ec4899', angle: 135, label: 'Aurora' },
  { id: 'ocean', start: '#0ea5e9', end: '#1e3a8a', angle: 135, label: 'Ocean' },
  { id: 'sunset', start: '#f97316', end: '#be185d', angle: 135, label: 'Sunset' },
  { id: 'studio-silver', start: '#f8fafc', end: '#cbd5e1', angle: 180, label: 'Silver' },
  { id: 'forest', start: '#10b981', end: '#064e3b', angle: 135, label: 'Emerald' },
  { id: 'obsidian', start: '#334155', end: '#020617', angle: 135, label: 'Noir' },
];

function srgbToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** Fast sRGB (0..255) to CIE L*a*b* conversion for perceptual color distance. */
export function rgbToLab(r: number, g: number, b: number): LabColor {
  const rl = srgbToLinear(r);
  const gl = srgbToLinear(g);
  const bl = srgbToLinear(b);

  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175;
  const z = (rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

function labDistSq(c1: LabColor, c2: LabColor): number {
  const dL = c1.L - c2.L;
  const da = c1.a - c2.a;
  const db = c1.b - c2.b;
  // Slightly de-emphasize luminance so shadows on a uniform backdrop still match
  return dL * dL * 0.68 + da * da * 1.15 + db * db * 1.15;
}

/** Sample pixels from image perimeter strips and corners for background modeling. */
function sampleBorderColors(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  hintMode: BgHintMode
): LabColor[] {
  const samples: LabColor[] = [];
  const strip = Math.max(2, Math.min(12, Math.round(Math.min(width, height) * 0.03)));
  const stepX = Math.max(1, Math.floor(width / 48));
  const stepY = Math.max(1, Math.floor(height / 48));

  const pushPx = (x: number, y: number, weight = 1) => {
    const idx = (y * width + x) * 4;
    if (rgba[idx + 3] < 40) return;
    const lab = rgbToLab(rgba[idx], rgba[idx + 1], rgba[idx + 2]);
    if (hintMode === 'light' && lab.L < 55) return;
    if (hintMode === 'dark' && lab.L > 52) return;
    for (let w = 0; w < weight; w++) samples.push(lab);
  };

  for (let x = 0; x < width; x += stepX) {
    for (let d = 0; d < strip; d += Math.max(1, Math.floor(strip / 2))) {
      pushPx(x, d, 1);
      pushPx(x, height - 1 - d, 1);
    }
  }
  for (let y = strip; y < height - strip; y += stepY) {
    for (let d = 0; d < strip; d += Math.max(1, Math.floor(strip / 2))) {
      pushPx(d, y, 1);
      pushPx(width - 1 - d, y, 1);
    }
  }

  // Emphasize the 4 outer corners since subjects rarely touch corners
  const cornerSize = Math.max(3, Math.min(14, Math.round(Math.min(width, height) * 0.04)));
  for (let cy = 0; cy < cornerSize; cy += 2) {
    for (let cx = 0; cx < cornerSize; cx += 2) {
      pushPx(cx, cy, 2);
      pushPx(width - 1 - cx, cy, 2);
      pushPx(cx, height - 1 - cy, 2);
      pushPx(width - 1 - cx, height - 1 - cy, 2);
    }
  }

  // Fallback if hint filter removed everything
  if (samples.length < 8 && hintMode !== 'auto') {
    return sampleBorderColors(rgba, width, height, 'auto');
  }
  return samples.length > 0 ? samples : [rgbToLab(255, 255, 255)];
}

/** Deterministic K-means++ lite clustering in LAB space for multi-tone backgrounds. */
function clusterBackgroundColors(samples: LabColor[], maxClusters = 4): LabColor[] {
  const k = Math.min(maxClusters, Math.max(1, Math.floor(samples.length / 8)));
  const centers: LabColor[] = [{ ...samples[0] }];

  while (centers.length < k) {
    let bestIdx = 0;
    let bestDist = -1;
    for (let i = 0; i < samples.length; i++) {
      let minD = Infinity;
      for (const c of centers) {
        const d = labDistSq(samples[i], c);
        if (d < minD) minD = d;
      }
      if (minD > bestDist) {
        bestDist = minD;
        bestIdx = i;
      }
    }
    if (bestDist < 16) break;
    centers.push({ ...samples[bestIdx] });
  }

  for (let iter = 0; iter < 6; iter++) {
    const sumL = new Float64Array(centers.length);
    const sumA = new Float64Array(centers.length);
    const sumB = new Float64Array(centers.length);
    const counts = new Int32Array(centers.length);

    for (const s of samples) {
      let best = 0;
      let minD = labDistSq(s, centers[0]);
      for (let c = 1; c < centers.length; c++) {
        const d = labDistSq(s, centers[c]);
        if (d < minD) {
          minD = d;
          best = c;
        }
      }
      sumL[best] += s.L;
      sumA[best] += s.a;
      sumB[best] += s.b;
      counts[best]++;
    }

    for (let c = 0; c < centers.length; c++) {
      if (counts[c] > 0) {
        centers[c] = {
          L: sumL[c] / counts[c],
          a: sumA[c] / counts[c],
          b: sumB[c] / counts[c],
        };
      }
    }
  }

  return centers;
}

/** Fast separable box blur on a 0..255 alpha buffer for smooth feathered edges. */
function blurAlphaBuffer(
  alpha: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number
): Uint8ClampedArray<ArrayBuffer> {
  const r = Math.max(0, Math.min(10, Math.round(radius)));
  if (r === 0) {
    const copy = new Uint8ClampedArray(new ArrayBuffer(alpha.length));
    copy.set(alpha);
    return copy;
  }

  const temp = new Float32Array(width * height);
  const out = new Uint8ClampedArray(new ArrayBuffer(width * height));
  const win = r * 2 + 1;

  for (let y = 0; y < height; y++) {
    let sum = 0;
    const row = y * width;
    for (let x = -r; x <= r; x++) {
      const cx = Math.max(0, Math.min(width - 1, x));
      sum += alpha[row + cx];
    }
    for (let x = 0; x < width; x++) {
      temp[row + x] = sum / win;
      const outX = Math.max(0, Math.min(width - 1, x - r));
      const inX = Math.max(0, Math.min(width - 1, x + r + 1));
      sum += alpha[row + inX] - alpha[row + outX];
    }
  }

  for (let x = 0; x < width; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) {
      const cy = Math.max(0, Math.min(height - 1, y));
      sum += temp[cy * width + x];
    }
    for (let y = 0; y < height; y++) {
      out[y * width + x] = Math.round(sum / win);
      const outY = Math.max(0, Math.min(height - 1, y - r));
      const inY = Math.max(0, Math.min(height - 1, y + r + 1));
      sum += temp[inY * width + x] - temp[outY * width + x];
    }
  }

  return out;
}

/**
 * Pure segmentation function operating on RGBA image bytes.
 * Safe to run in both browser and Node unit tests.
 */
export function segmentForegroundMask(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  settings: BgRemoverSettings = DEFAULT_BG_REMOVER_SETTINGS
): SegmentationResult {
  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const total = width * height;
  const samples = sampleBorderColors(rgba, width, height, settings.hintMode);
  const clusters = clusterBackgroundColors(samples, settings.hintMode === 'vivid' ? 5 : 4);

  // Convert sensitivity (10..95) to LAB ΔE thresholds
  const tLow = 6 + (settings.sensitivity / 100) * 34; // clearly background below this
  const tHigh = tLow + 14 + (1 - settings.sensitivity / 100) * 14; // clearly foreground above this
  const tLowSq = tLow * tLow;
  const tHighSq = tHigh * tHigh;

  const distField = new Float32Array(total);
  const luma = new Float32Array(total);
  const rawBgProb = new Float32Array(total);

  const cx = width * 0.5;
  const cy = height * 0.48; // slightly higher center favors human portraits
  const invRx = 1 / Math.max(1, width * 0.52);
  const invRy = 1 / Math.max(1, height * 0.52);
  const focusStrength = Math.max(0, Math.min(1, settings.subjectFocus / 100));

  for (let y = 0; y < height; y++) {
    const dy = (y - cy) * invRy;
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const i = row + x;
      const idx = i * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const a = rgba[idx + 3];

      luma[i] = 0.299 * r + 0.587 * g + 0.114 * b;
      if (a < 16) {
        rawBgProb[i] = 1;
        distField[i] = 0;
        continue;
      }

      const lab = rgbToLab(r, g, b);
      let minDSq = labDistSq(lab, clusters[0]);
      for (let c = 1; c < clusters.length; c++) {
        const d = labDistSq(lab, clusters[c]);
        if (d < minDSq) minDSq = d;
      }
      distField[i] = minDSq;

      const dx = (x - cx) * invRx;
      const radialSq = dx * dx + dy * dy;
      const spatialBgBias = focusStrength * Math.max(0, Math.min(1, (radialSq - 0.55) / 1.15));
      const colorBgScore =
        minDSq <= tLowSq ? 1 : minDSq >= tHighSq ? 0 : 1 - (Math.sqrt(minDSq) - tLow) / (tHigh - tLow);

      // Blend perceptual color similarity with mild outer-border spatial bias
      const combined =
        minDSq >= tHighSq * 1.45 ? 0 : Math.min(1, Math.max(0, colorBgScore * 0.88 + spatialBgBias * 0.34));
      rawBgProb[i] = combined;
    }
  }

  // Sobel edge saliency helps lock onto sharp subject boundaries
  const isStrongEdge = new Uint8Array(total);
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const i = row + x;
      const gx =
        -luma[i - width - 1] +
        luma[i - width + 1] -
        2 * luma[i - 1] +
        2 * luma[i + 1] -
        luma[i + width - 1] +
        luma[i + width + 1];
      const gy =
        -luma[i - width - 1] -
        2 * luma[i - width] -
        luma[i - width + 1] +
        luma[i + width - 1] +
        2 * luma[i + width] +
        luma[i + width + 1];
      if (gx * gx + gy * gy > 1800) {
        isStrongEdge[i] = 1;
      }
    }
  }

  let alpha = new Uint8ClampedArray(total);

  if (settings.keepEnclosed) {
    // Border-connected BFS flood fill marks only background regions reachable from image edges
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const trySeed = (i: number) => {
      if (!visited[i] && rawBgProb[i] >= 0.42) {
        visited[i] = 1;
        queue[tail++] = i;
      }
    };

    for (let x = 0; x < width; x++) {
      trySeed(x);
      trySeed((height - 1) * width + x);
    }
    for (let y = 1; y < height - 1; y++) {
      trySeed(y * width);
      trySeed(y * width + (width - 1));
    }

    while (head < tail) {
      const curr = queue[head++];
      const x = curr % width;
      const y = (curr - x) / width;

      const neighbors = [
        x > 0 ? curr - 1 : -1,
        x < width - 1 ? curr + 1 : -1,
        y > 0 ? curr - width : -1,
        y < height - 1 ? curr + width : -1,
      ];

      for (const n of neighbors) {
        if (n < 0 || visited[n]) continue;
        const threshold = isStrongEdge[n] ? 0.68 : 0.44;
        if (rawBgProb[n] >= threshold) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
    }

    for (let i = 0; i < total; i++) {
      if (rgba[i * 4 + 3] < 16) {
        alpha[i] = 0;
      } else if (visited[i]) {
        // Soft edge transition on pixels bordering foreground
        const soft = Math.max(0, Math.min(1, 1 - rawBgProb[i]));
        alpha[i] = soft > 0.32 ? Math.round(soft * 120) : 0;
      } else {
        alpha[i] = 255;
      }
    }
  } else {
    for (let i = 0; i < total; i++) {
      if (rgba[i * 4 + 3] < 16) {
        alpha[i] = 0;
      } else {
        const fg = Math.max(0, Math.min(1, 1 - rawBgProb[i]));
        // Crisp S-curve matte
        const curved = fg < 0.2 ? 0 : fg > 0.78 ? 1 : (fg - 0.2) / 0.58;
        alpha[i] = Math.round(curved * 255);
      }
    }
  }

  // Smooth jagged boundary transitions
  if (settings.edgeSmoothness > 0) {
    alpha = blurAlphaBuffer(alpha, width, height, settings.edgeSmoothness);
    // Re-tighten interior/exterior so subject stays opaque and backdrop stays clean
    for (let i = 0; i < total; i++) {
      const a = alpha[i];
      if (a < 26) alpha[i] = 0;
      else if (a > 232) alpha[i] = 255;
    }
  }

  let fgCount = 0;
  for (let i = 0; i < total; i++) {
    if (alpha[i] >= 128) fgCount++;
  }

  const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    width,
    height,
    alpha,
    clusters,
    foregroundRatio: total > 0 ? Math.round((fgCount / total) * 1000) / 10 : 0,
    elapsedMs: Math.max(1, Math.round(endMs - startMs)),
  };
}

/**
 * Applies user Keep (+1) / Erase (-1) refinement strokes and edge color
 * decontamination onto source RGBA bytes to produce cutout RGBA bytes.
 */
export function applyMatteAndDecontaminate(
  srcRgba: Uint8ClampedArray,
  baseAlpha: Uint8ClampedArray,
  userMask: Int8Array | null,
  width: number,
  height: number,
  dehaloPercent = 55
): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(new ArrayBuffer(srcRgba.length));
  const strength = Math.max(0, Math.min(1, dehaloPercent / 100));
  const total = width * height;

  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    let a = baseAlpha[i];
    if (userMask) {
      const u = userMask[i];
      if (u === 1) a = 255;
      else if (u === -1) a = 0;
    }
    const origA = srcRgba[idx + 3];
    const finalA = Math.round((a * origA) / 255);

    let r = srcRgba[idx];
    let g = srcRgba[idx + 1];
    let b = srcRgba[idx + 2];

    // Edge halo color decontamination for semi-transparent rim pixels
    if (strength > 0 && finalA > 8 && finalA < 238) {
      const x = i % width;
      const y = (i - x) / width;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let count = 0;

      for (let dy = -2; dy <= 2; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const ni = ny * width + nx;
          const na = userMask?.[ni] === 1 ? 255 : userMask?.[ni] === -1 ? 0 : baseAlpha[ni];
          if (na >= 242) {
            const nIdx = ni * 4;
            sumR += srcRgba[nIdx];
            sumG += srcRgba[nIdx + 1];
            sumB += srcRgba[nIdx + 2];
            count++;
          }
        }
      }

      if (count > 0) {
        const edgeMix = strength * (1 - finalA / 255) * 0.85;
        r = Math.round(r * (1 - edgeMix) + (sumR / count) * edgeMix);
        g = Math.round(g * (1 - edgeMix) + (sumG / count) * edgeMix);
        b = Math.round(b * (1 - edgeMix) + (sumB / count) * edgeMix);
      }
    }

    out[idx] = r;
    out[idx + 1] = g;
    out[idx + 2] = b;
    out[idx + 3] = finalA;
  }

  return out;
}

/** Draw a studio demo portrait/product image on an offscreen canvas so users can test instantly. */
export function renderSampleSubjectCanvas(kind: 'product' | 'portrait' = 'product'): HTMLCanvasElement {
  const w = 720;
  const h = 720;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'product') {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#eef2ff');
    bg.addColorStop(1, '#dbeafe');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle table shadow
    ctx.fillStyle = 'rgba(15,23,42,0.12)';
    ctx.beginPath();
    ctx.ellipse(360, 568, 165, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Perfume/cosmetic bottle body
    const bodyGrad = ctx.createLinearGradient(255, 240, 465, 560);
    bodyGrad.addColorStop(0, '#1e293b');
    bodyGrad.addColorStop(0.45, '#0f172a');
    bodyGrad.addColorStop(1, '#334155');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(245, 255, 230, 300, 38);
    ctx.fill();

    // Gold label
    const gold = ctx.createLinearGradient(280, 340, 440, 470);
    gold.addColorStop(0, '#fef08a');
    gold.addColorStop(0.5, '#eab308');
    gold.addColorStop(1, '#ca8a04');
    ctx.fillStyle = gold;
    ctx.beginPath();
    ctx.roundRect(285, 345, 150, 128, 14);
    ctx.fill();

    // Inner label text
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AURA', 360, 405);
    ctx.font = '600 13px sans-serif';
    ctx.fillText('STUDIO EDITION', 360, 435);

    // Neck & cap
    ctx.fillStyle = '#eab308';
    ctx.fillRect(326, 208, 68, 52);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(306, 130, 108, 86, 18);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(272, 275, 16, 260);
  } else {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#ecfdf5');
    bg.addColorStop(1, '#ccfbf1');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Shoulders
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.ellipse(360, 665, 220, 195, 0, Math.PI, 0, false);
    ctx.lineTo(580, 720);
    ctx.lineTo(140, 720);
    ctx.closePath();
    ctx.fill();

    // White collar shirt V
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(318, 495);
    ctx.lineTo(360, 585);
    ctx.lineTo(402, 495);
    ctx.closePath();
    ctx.fill();

    // Neck
    ctx.fillStyle = '#e6b89c';
    ctx.beginPath();
    ctx.roundRect(322, 420, 76, 95, 20);
    ctx.fill();

    // Hair back
    ctx.fillStyle = '#271a14';
    ctx.beginPath();
    ctx.ellipse(360, 295, 118, 132, 0, 0, Math.PI * 2);
    ctx.fill();

    // Face
    ctx.fillStyle = '#f1c6ab';
    ctx.beginPath();
    ctx.ellipse(360, 315, 96, 122, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hair top swoop
    ctx.fillStyle = '#271a14';
    ctx.beginPath();
    ctx.ellipse(360, 222, 108, 62, 0, Math.PI, 0, false);
    ctx.fill();

    // Eyes & smile
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(325, 308, 9, 0, Math.PI * 2);
    ctx.arc(395, 308, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(360, 345, 34, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }

  return canvas;
}
