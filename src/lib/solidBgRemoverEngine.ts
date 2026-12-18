export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface SolidBgRemovalOptions {
  targetColor: RgbColor;
  /** Color distance threshold (0..180 Euclidean RGB distance). */
  tolerance: number;
  /** Soft edge transition width in Euclidean RGB distance (0..60). */
  feather: number;
  /** Optional edge color decontamination strength (0..100). */
  defringeStrength?: number;
  /** Magic Wand connected flood-fill mode vs global Chroma Key replacement. */
  contiguousOnly: boolean;
  /** Optional seed pixel coordinates for Magic Wand flood-fill (defaults to image borders). */
  seedPoint?: { x: number; y: number } | null;
}

export interface SolidBgRemovalResult {
  outputRgba: Uint8ClampedArray;
  removedPixelCount: number;
  softEdgePixelCount: number;
  totalPixelCount: number;
  removedPercent: number;
  targetHex: string;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function rgbToHex(r: number, g: number, b: number): string {
  const hex = (v: number) => clampByte(v).toString(16).padStart(2, '0').toUpperCase();
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

export function parseHexToRgb(hex: string): RgbColor | null {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  return null;
}

export function detectCornerBackgroundColor(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): RgbColor {
  if (width <= 0 || height <= 0 || rgba.length < 4) {
    return { r: 255, g: 255, b: 255 };
  }

  const samplePoints = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
    [Math.floor(width / 2), 0],
    [Math.floor(width / 2), height - 1],
  ];

  const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
  for (const [px, py] of samplePoints) {
    const idx = (py * width + px) * 4;
    if (rgba[idx + 3] < 20) continue;
    const qr = Math.round(rgba[idx] / 12) * 12;
    const qg = Math.round(rgba[idx + 1] / 12) * 12;
    const qb = Math.round(rgba[idx + 2] / 12) * 12;
    const key = `${qr},${qg},${qb}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.r += rgba[idx];
      existing.g += rgba[idx + 1];
      existing.b += rgba[idx + 2];
      existing.count += 1;
    } else {
      buckets.set(key, { r: rgba[idx], g: rgba[idx + 1], b: rgba[idx + 2], count: 1 });
    }
  }

  let best: { r: number; g: number; b: number; count: number } | null = null;
  for (const item of buckets.values()) {
    if (!best || item.count > best.count) best = item;
  }

  if (!best) return { r: 255, g: 255, b: 255 };
  return {
    r: clampByte(best.r / best.count),
    g: clampByte(best.g / best.count),
    b: clampByte(best.b / best.count),
  };
}

function colorDistance(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Removes either contiguous (Magic Wand flood-fill) or global (Chroma Key) solid-color
 * background regions from an RGBA pixel buffer with smooth edge feathering and optional
 * halo color decontamination.
 */
export function removeSolidBackgroundFromRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: SolidBgRemovalOptions
): SolidBgRemovalResult {
  const totalPixels = Math.max(0, width * height);
  const out = new Uint8ClampedArray(rgba);
  const target = options.targetColor;
  const tol = Math.max(0, Math.min(200, options.tolerance));
  const feather = Math.max(0, Math.min(80, options.feather));
  const defringe = Math.max(0, Math.min(100, options.defringeStrength ?? 35)) / 100;
  const targetHex = rgbToHex(target.r, target.g, target.b);

  if (totalPixels === 0 || out.length < totalPixels * 4) {
    return {
      outputRgba: out,
      removedPixelCount: 0,
      softEdgePixelCount: 0,
      totalPixelCount: totalPixels,
      removedPercent: 0,
      targetHex,
    };
  }

  const maxDist = tol + feather;
  let removedPixelCount = 0;
  let softEdgePixelCount = 0;

  // Mask values: 0 = untouched, 1 = inside contiguous/matched core, 2 = feather boundary
  const visited = new Uint8Array(totalPixels);

  if (options.contiguousOnly) {
    const queue = new Int32Array(totalPixels);
    let head = 0;
    let tail = 0;

    const tryEnqueue = (x: number, y: number) => {
      if (x < 0 || x >= width || y < 0 || y >= height) return;
      const pIdx = y * width + x;
      if (visited[pIdx] !== 0) return;
      const cIdx = pIdx * 4;
      if (out[cIdx + 3] === 0) {
        visited[pIdx] = 1;
        queue[tail++] = pIdx;
        return;
      }
      const dist = colorDistance(out[cIdx], out[cIdx + 1], out[cIdx + 2], target.r, target.g, target.b);
      if (dist <= tol) {
        visited[pIdx] = 1;
        queue[tail++] = pIdx;
      } else if (feather > 0 && dist <= maxDist) {
        visited[pIdx] = 2;
      }
    };

    if (
      options.seedPoint &&
      options.seedPoint.x >= 0 &&
      options.seedPoint.x < width &&
      options.seedPoint.y >= 0 &&
      options.seedPoint.y < height
    ) {
      const sx = Math.floor(options.seedPoint.x);
      const sy = Math.floor(options.seedPoint.y);
      const sIdx = sy * width + sx;
      visited[sIdx] = 1;
      queue[tail++] = sIdx;
    } else {
      for (let x = 0; x < width; x++) {
        tryEnqueue(x, 0);
        tryEnqueue(x, height - 1);
      }
      for (let y = 1; y < height - 1; y++) {
        tryEnqueue(0, y);
        tryEnqueue(width - 1, y);
      }
    }

    while (head < tail) {
      const cur = queue[head++];
      const cx = cur % width;
      const cy = (cur - cx) / width;
      tryEnqueue(cx + 1, cy);
      tryEnqueue(cx - 1, cy);
      tryEnqueue(cx, cy + 1);
      tryEnqueue(cx, cy - 1);
    }

    // Also evaluate 1-pixel rim next to cleared core for smooth feathering
    if (feather > 0) {
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const pIdx = y * width + x;
          if (visited[pIdx] !== 0) continue;
          const hasClearedNeighbor =
            (x > 0 && visited[pIdx - 1] === 1) ||
            (x + 1 < width && visited[pIdx + 1] === 1) ||
            (y > 0 && visited[pIdx - width] === 1) ||
            (y + 1 < height && visited[pIdx + width] === 1);
          if (hasClearedNeighbor) {
            const cIdx = pIdx * 4;
            const dist = colorDistance(out[cIdx], out[cIdx + 1], out[cIdx + 2], target.r, target.g, target.b);
            if (dist <= maxDist) {
              visited[pIdx] = 2;
            }
          }
        }
      }
    }
  } else {
    for (let pIdx = 0; pIdx < totalPixels; pIdx++) {
      const cIdx = pIdx * 4;
      if (out[cIdx + 3] === 0) continue;
      const dist = colorDistance(out[cIdx], out[cIdx + 1], out[cIdx + 2], target.r, target.g, target.b);
      if (dist <= tol) {
        visited[pIdx] = 1;
      } else if (feather > 0 && dist <= maxDist) {
        visited[pIdx] = 2;
      }
    }
  }

  for (let pIdx = 0; pIdx < totalPixels; pIdx++) {
    const state = visited[pIdx];
    if (state === 0) continue;
    const cIdx = pIdx * 4;
    const origAlpha = out[cIdx + 3];
    if (origAlpha === 0) continue;

    if (state === 1) {
      out[cIdx + 3] = 0;
      removedPixelCount += 1;
    } else if (state === 2 && feather > 0) {
      const dist = colorDistance(out[cIdx], out[cIdx + 1], out[cIdx + 2], target.r, target.g, target.b);
      const t = Math.max(0, Math.min(1, (dist - tol) / feather));
      // Smoothstep feather falloff
      const alphaFactor = t * t * (3 - 2 * t);
      out[cIdx + 3] = clampByte(origAlpha * alphaFactor);
      softEdgePixelCount += 1;

      if (defringe > 0 && alphaFactor > 0.05 && alphaFactor < 0.98) {
        const pull = (1 - alphaFactor) * defringe * 0.65;
        const denom = Math.max(0.2, 1 - pull);
        out[cIdx] = clampByte((out[cIdx] - target.r * pull) / denom);
        out[cIdx + 1] = clampByte((out[cIdx + 1] - target.g * pull) / denom);
        out[cIdx + 2] = clampByte((out[cIdx + 2] - target.b * pull) / denom);
      }
    }
  }

  return {
    outputRgba: out,
    removedPixelCount,
    softEdgePixelCount,
    totalPixelCount: totalPixels,
    removedPercent:
      totalPixels > 0 ? Math.round((removedPixelCount / totalPixels) * 1000) / 10 : 0,
    targetHex,
  };
}
