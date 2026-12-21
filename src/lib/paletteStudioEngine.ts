import {
  formatHsl,
  formatRgb,
  getRelativeLuminance,
  hexToRgb,
  hslToRgb,
  rgbToHex,
  rgbToHsl,
  type RgbColor,
} from './colorDesignEngine.ts';

export type HarmonyMode =
  | 'auto'
  | 'analogous'
  | 'complementary'
  | 'triadic'
  | 'split-complementary'
  | 'monochromatic'
  | 'tetradic';

export type ColorBlindnessType =
  | 'normal'
  | 'protanopia'
  | 'deuteranopia'
  | 'tritanopia'
  | 'achromatopsia';

export interface PaletteColumn {
  id: string;
  hex: string;
  locked: boolean;
}

const randBetween = (min: number, max: number) => min + Math.random() * (max - min);
const pickRandom = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)];
const wrapHue = (h: number) => ((h % 360) + 360) % 360;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

const HARMONY_CHOICES: Array<Exclude<HarmonyMode, 'auto'>> = [
  'analogous',
  'complementary',
  'triadic',
  'split-complementary',
  'monochromatic',
  'tetradic',
];

function buildHueSeries(baseHue: number, count: number, mode: Exclude<HarmonyMode, 'auto'>): number[] {
  const hues: number[] = [];
  for (let i = 0; i < count; i++) {
    switch (mode) {
      case 'analogous':
        hues.push(wrapHue(baseHue + (i - Math.floor(count / 2)) * 28));
        break;
      case 'complementary':
        hues.push(wrapHue(baseHue + (i % 2 === 0 ? i * 8 : 180 + (i - 1) * 10)));
        break;
      case 'triadic':
        hues.push(wrapHue(baseHue + (i % 3) * 120 + Math.floor(i / 3) * 18));
        break;
      case 'split-complementary': {
        const offsets = [0, 150, 210, 18, 185];
        hues.push(wrapHue(baseHue + offsets[i % offsets.length]));
        break;
      }
      case 'monochromatic':
        hues.push(wrapHue(baseHue + (i - 2) * 3));
        break;
      case 'tetradic':
        hues.push(wrapHue(baseHue + (i % 4) * 90 + Math.floor(i / 4) * 20));
        break;
    }
  }
  return hues;
}

/**
 * Generates harmonious colors for all unlocked columns while keeping locked
 * colors intact and anchoring around the first locked color when available.
 */
export function generateHarmoniousColumns(
  current: PaletteColumn[],
  mode: HarmonyMode = 'auto',
  baseColorHex?: string
): PaletteColumn[] {
  const resolvedMode = mode === 'auto' ? pickRandom(HARMONY_CHOICES) : mode;
  const lockedAnchor = current.find((col) => col.locked);
  const explicitRgb = baseColorHex ? hexToRgb(baseColorHex) : null;
  const anchorRgb = explicitRgb ?? (lockedAnchor ? hexToRgb(lockedAnchor.hex) : null);
  const anchorHsl = anchorRgb ? rgbToHsl(anchorRgb) : null;

  const baseHue = anchorHsl ? anchorHsl.h : Math.floor(Math.random() * 360);
  const baseSat = anchorHsl ? clamp(anchorHsl.s, 28, 92) : Math.round(randBetween(48, 86));
  const hues = buildHueSeries(baseHue, current.length, resolvedMode);

  // Build an ordered pleasant lightness arc (dark -> mid -> light) for readability
  const lightnessStops =
    resolvedMode === 'monochromatic'
      ? current.map((_, i) => clamp(Math.round(16 + (i / Math.max(1, current.length - 1)) * 70), 12, 92))
      : current.map((_, i) => {
          const base = 18 + (i / Math.max(1, current.length - 1)) * 64;
          return clamp(Math.round(base + randBetween(-9, 9)), 12, 92);
        });

  return current.map((col, idx) => {
    if (col.locked) return col;
    const h = hues[idx];
    const s =
      resolvedMode === 'monochromatic'
        ? clamp(Math.round(baseSat + randBetween(-12, 10)), 18, 95)
        : clamp(Math.round(baseSat + randBetween(-18, 14)), 25, 95);
    const l = lightnessStops[idx];
    return { ...col, hex: rgbToHex(hslToRgb({ h, s, l })) };
  });
}

/**
 * Generates a single harmonious neighbor color when adding a new column.
 */
export function generateExtraColorHex(existing: PaletteColumn[]): string {
  const seed = existing[existing.length - 1]?.hex ?? '#7C3AED';
  const rgb = hexToRgb(seed) ?? { r: 124, g: 58, b: 237 };
  const hsl = rgbToHsl(rgb);
  const next = {
    h: wrapHue(hsl.h + Math.round(randBetween(28, 62))),
    s: clamp(Math.round(hsl.s + randBetween(-12, 14)), 28, 92),
    l: clamp(Math.round(hsl.l > 55 ? randBetween(24, 48) : randBetween(56, 82)), 16, 90),
  };
  return rgbToHex(hslToRgb(next));
}

/**
 * Returns crisp dark or white text color for readable overlays on any swatch.
 */
export function getReadableOnColor(hex: string): '#FFFFFF' | '#0F172A' {
  const rgb = hexToRgb(hex) ?? { r: 15, g: 23, b: 42 };
  return getRelativeLuminance(rgb) > 0.38 ? '#0F172A' : '#FFFFFF';
}

/**
 * Standard RGB linear color vision deficiency simulation matrices (Viénot 1999 / Machado approximations).
 */
const CVD_MATRICES: Record<Exclude<ColorBlindnessType, 'normal' | 'achromatopsia'>, [
  [number, number, number],
  [number, number, number],
  [number, number, number]
]> = {
  protanopia: [
    [0.56667, 0.43333, 0.0],
    [0.55833, 0.44167, 0.0],
    [0.0, 0.24167, 0.75833],
  ],
  deuteranopia: [
    [0.625, 0.375, 0.0],
    [0.7, 0.3, 0.0],
    [0.0, 0.3, 0.7],
  ],
  tritanopia: [
    [0.95, 0.05, 0.0],
    [0.0, 0.43333, 0.56667],
    [0.0, 0.475, 0.525],
  ],
};

function toLinear(c: number): number {
  const s = clamp(c, 0, 255) / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function fromLinear(v: number): number {
  const c = clamp(v, 0, 1);
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(clamp(s, 0, 1) * 255);
}

export function simulateColorBlindness(hex: string, mode: ColorBlindnessType): string {
  if (mode === 'normal') return hex;
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;

  const r = toLinear(rgb.r);
  const g = toLinear(rgb.g);
  const b = toLinear(rgb.b);

  if (mode === 'achromatopsia') {
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const v = fromLinear(lum);
    return rgbToHex({ r: v, g: v, b: v });
  }

  const m = CVD_MATRICES[mode];
  const simRgb: RgbColor = {
    r: fromLinear(m[0][0] * r + m[0][1] * g + m[0][2] * b),
    g: fromLinear(m[1][0] * r + m[1][1] * g + m[1][2] * b),
    b: fromLinear(m[2][0] * r + m[2][1] * g + m[2][2] * b),
  };
  return rgbToHex(simRgb);
}

export function exportPaletteAsCss(hexes: string[], prefix = 'palette'): string {
  const lines = hexes.map((hex, i) => `  --${prefix}-${i + 1}: ${hex.toUpperCase()};`);
  return `:root {\n${lines.join('\n')}\n}`;
}

export function exportPaletteAsTailwind(hexes: string[], key = 'brandPalette'): string {
  const lines = hexes.map((hex, i) => `        ${(i + 1) * 100}: '${hex.toUpperCase()}',`);
  return `// tailwind.config.js\nmodule.exports = {\n  theme: {\n    extend: {\n      colors: {\n        ${key}: {\n${lines.join('\n')}\n        },\n      },\n    },\n  },\n};`;
}

export function exportPaletteAsJson(hexes: string[], name: string): string {
  const payload = {
    name,
    count: hexes.length,
    colors: hexes.map((hex, index) => {
      const rgb = hexToRgb(hex) ?? { r: 0, g: 0, b: 0 };
      const hsl = rgbToHsl(rgb);
      return {
        index: index + 1,
        hex: hex.toUpperCase(),
        rgb: formatRgb(rgb),
        hsl: formatHsl(hsl),
      };
    }),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Renders a crisp high-resolution horizontal palette poster PNG locally via Canvas.
 */
export function renderStudioPalettePng(
  hexes: string[],
  options: { title: string; subtitle: string; isDark?: boolean }
): string {
  const width = 1400;
  const height = 760;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const isDark = options.isDark ?? true;
  ctx.fillStyle = isDark ? '#0D0A14' : '#F8F6FB';
  ctx.fillRect(0, 0, width, height);

  // Subtle top brand bar
  const grad = ctx.createLinearGradient(0, 0, width, 0);
  grad.addColorStop(0, '#7C3AED');
  grad.addColorStop(0.5, '#DB2777');
  grad.addColorStop(1, '#06B6D4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, 10);

  // Title & subtitle
  ctx.fillStyle = isDark ? '#FFFFFF' : '#0F172A';
  ctx.font = 'bold 34px "IBM Plex Sans Arabic", "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(options.title, 52, 42);

  ctx.fillStyle = isDark ? '#A1A1AA' : '#475569';
  ctx.font = '18px "IBM Plex Sans Arabic", "Segoe UI", system-ui, sans-serif';
  ctx.fillText(options.subtitle, 52, 90);

  // Horizontal palette columns
  const count = Math.max(1, hexes.length);
  const padX = 52;
  const topY = 148;
  const stripH = 520;
  const stripW = width - padX * 2;
  const colW = stripW / count;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(padX, topY, stripW, stripH, 24);
  ctx.clip();

  hexes.forEach((rawHex, idx) => {
    const hex = rawHex.toUpperCase();
    const x = padX + idx * colW;
    ctx.fillStyle = hex;
    ctx.fillRect(x, topY, colW + 1, stripH);

    const onColor = getReadableOnColor(hex);
    const rgb = hexToRgb(hex) ?? { r: 0, g: 0, b: 0 };
    const hsl = rgbToHsl(rgb);

    ctx.fillStyle = onColor;
    ctx.textAlign = 'center';
    ctx.font = `bold ${count > 6 ? 20 : 26}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.fillText(hex, x + colW / 2, topY + stripH - 122);

    ctx.font = `${count > 6 ? 12 : 14}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.globalAlpha = 0.85;
    ctx.fillText(formatRgb(rgb), x + colW / 2, topY + stripH - 80);
    ctx.fillText(formatHsl(hsl), x + colW / 2, topY + stripH - 54);
    ctx.globalAlpha = 1;
  });

  ctx.restore();

  // Footer
  ctx.textAlign = 'left';
  ctx.fillStyle = isDark ? '#71717A' : '#64748B';
  ctx.font = '15px "IBM Plex Sans Arabic", "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Image Solutions — Color Palette Generator & Library', 52, height - 48);

  return canvas.toDataURL('image/png');
}
