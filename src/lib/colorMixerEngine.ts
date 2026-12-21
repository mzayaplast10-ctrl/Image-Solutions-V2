import {
  hexToRgb,
  hslToRgb,
  rgbToHex,
  rgbToHsl,
  type RgbColor,
} from './colorDesignEngine.ts';
import { oklchToRgb, rgbToOklch } from './colorConverterEngine.ts';

export type BlendMode = 'oklab' | 'rgb' | 'linear' | 'hsl';

export interface MixerStopInput {
  id: string;
  hex: string;
  weight: number; // relative percentage weight 1..100
}

const srgbToLin = (v: number) => {
  const n = Math.max(0, Math.min(255, v)) / 255;
  return n <= 0.04045 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
};

const linToSrgb = (v: number) => {
  const n = Math.max(0, Math.min(1, v));
  const s = n <= 0.0031308 ? 12.92 * n : 1.055 * Math.pow(n, 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(s * 255)));
};

/**
 * Weighted multi-color blend across 2 to 6 colors in the chosen interpolation space.
 */
export function blendMultipleColors(stops: MixerStopInput[], mode: BlendMode): RgbColor {
  const valid = stops
    .map((s) => ({ rgb: hexToRgb(s.hex), w: Math.max(0, s.weight) }))
    .filter((item): item is { rgb: RgbColor; w: number } => item.rgb !== null && item.w > 0);

  if (valid.length === 0) return { r: 124, g: 58, b: 237 };
  const totalW = valid.reduce((sum, item) => sum + item.w, 0);

  if (mode === 'rgb') {
    let r = 0, g = 0, b = 0;
    for (const { rgb, w } of valid) {
      const f = w / totalW;
      r += rgb.r * f;
      g += rgb.g * f;
      b += rgb.b * f;
    }
    return { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
  }

  if (mode === 'linear') {
    let r = 0, g = 0, b = 0;
    for (const { rgb, w } of valid) {
      const f = w / totalW;
      r += srgbToLin(rgb.r) * f;
      g += srgbToLin(rgb.g) * f;
      b += srgbToLin(rgb.b) * f;
    }
    return { r: linToSrgb(r), g: linToSrgb(g), b: linToSrgb(b) };
  }

  if (mode === 'hsl') {
    let x = 0, y = 0, s = 0, l = 0;
    for (const { rgb, w } of valid) {
      const f = w / totalW;
      const hsl = rgbToHsl(rgb);
      const rad = (hsl.h * Math.PI) / 180;
      x += Math.cos(rad) * f;
      y += Math.sin(rad) * f;
      s += hsl.s * f;
      l += hsl.l * f;
    }
    const h = (((Math.atan2(y, x) * 180) / Math.PI) + 360) % 360;
    return hslToRgb({ h, s, l });
  }

  // Perceptual OKLab-weighted blend using OKLCH polar->cartesian
  let L = 0, a = 0, bLab = 0;
  for (const { rgb, w } of valid) {
    const f = w / totalW;
    const ok = rgbToOklch(rgb);
    const rad = (ok.h * Math.PI) / 180;
    L += ok.l * f;
    a += ok.c * Math.cos(rad) * f;
    bLab += ok.c * Math.sin(rad) * f;
  }
  const C = Math.sqrt(a * a + bLab * bLab);
  const H = (((Math.atan2(bLab, a) * 180) / Math.PI) + 360) % 360;
  return oklchToRgb({ l: L, c: C, h: H });
}

/**
 * Generates `steps` smooth interpolated swatches between two hex colors in the chosen blend space.
 */
export function interpolateSteps(
  startHex: string,
  endHex: string,
  steps: number,
  mode: BlendMode
): string[] {
  const safeSteps = Math.max(3, Math.min(13, Math.round(steps)));
  const out: string[] = [];
  for (let i = 0; i < safeSteps; i++) {
    const t = i / (safeSteps - 1);
    const rgb = blendMultipleColors(
      [
        { id: 'a', hex: startHex, weight: (1 - t) * 100 },
        { id: 'b', hex: endHex, weight: t * 100 },
      ],
      mode
    );
    out.push(rgbToHex(rgb));
  }
  return out;
}
