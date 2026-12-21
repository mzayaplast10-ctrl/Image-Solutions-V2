import {
  getContrastRatio,
  hexToRgb,
  hslToRgb,
  normalizeHex,
  rgbToCmyk,
  rgbToHex,
  rgbToHsl,
  type CmykColor,
  type HslColor,
  type RgbColor,
} from './colorDesignEngine.ts';

export interface OklchColor {
  l: number; // 0..1
  c: number; // 0..~0.37
  h: number; // 0..360
}

export interface ShadeStop {
  step: number; // 50, 100, ..., 950
  hex: string;
  rgb: RgbColor;
  hsl: HslColor;
  oklch: OklchColor;
  contrastWhite: number;
  contrastDark: number;
  textColor: string;
  isBase: boolean;
}

export interface TailwindMatch {
  name: string; // e.g. 'violet-600'
  family: string; // e.g. 'violet'
  step: number; // e.g. 600
  hex: string;
  distance: number;
  exact: boolean;
}

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/** sRGB (0..255) -> linear sRGB (0..1) */
function srgbToLinear(c: number): number {
  const v = clamp(c, 0, 255) / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/** linear sRGB (0..1) -> sRGB (0..255) */
function linearToSrgb(c: number): number {
  const v = clamp(c, 0, 1);
  const s = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  return clamp(Math.round(s * 255), 0, 255);
}

/**
 * Converts sRGB to perceptually uniform OKLCH using Björn Ottosson's exact OKLab matrices.
 */
export function rgbToOklch(rgb: RgbColor): OklchColor {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);

  const l_ = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m_ = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s_ = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l3 = Math.cbrt(l_);
  const m3 = Math.cbrt(m_);
  const s3 = Math.cbrt(s_);

  const L = 0.2104542553 * l3 + 0.793617785 * m3 - 0.0040720468 * s3;
  const a = 1.9779984951 * l3 - 2.428592205 * m3 + 0.4505937099 * s3;
  const bLab = 0.0259040371 * l3 + 0.7827717662 * m3 - 0.808675766 * s3;

  const C = Math.sqrt(a * a + bLab * bLab);
  let H = (Math.atan2(bLab, a) * 180) / Math.PI;
  if (H < 0) H += 360;

  return {
    l: Number(clamp(L, 0, 1).toFixed(3)),
    c: Number(clamp(C, 0, 0.4).toFixed(3)),
    h: C < 0.0005 ? 0 : Math.round(H) % 360,
  };
}

/**
 * Converts OKLCH back to clamped sRGB.
 */
export function oklchToRgb(oklch: OklchColor): RgbColor {
  const L = clamp(oklch.l, 0, 1);
  const C = clamp(oklch.c, 0, 0.4);
  const rad = (((oklch.h % 360) + 360) % 360) * (Math.PI / 180);
  const a = C * Math.cos(rad);
  const bLab = C * Math.sin(rad);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * bLab;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * bLab;
  const s_ = L - 0.0894841775 * a - 1.291485548 * bLab;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return {
    r: linearToSrgb(r),
    g: linearToSrgb(g),
    b: linearToSrgb(b),
  };
}

/**
 * Parses flexible user color input (HEX, rgb/rgba, hsl/hsla, oklch) into RGB + Alpha (0..100).
 */
export function parseAnyColorInput(raw: string): { rgb: RgbColor; alpha: number } | null {
  const s = raw.trim();
  if (!s) return null;

  // HEX
  const hex = normalizeHex(s);
  if (hex) {
    const rgb = hexToRgb(hex);
    if (rgb) {
      let alpha = 100;
      const clean = s.replace(/^#/, '');
      if (clean.length === 8) {
        alpha = Math.round((parseInt(clean.slice(6, 8), 16) / 255) * 100);
      }
      return { rgb, alpha };
    }
  }

  // RGB / RGBA
  const rgbMatch = s.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)$/i);
  if (rgbMatch) {
    const r = clamp(Math.round(Number(rgbMatch[1])), 0, 255);
    const g = clamp(Math.round(Number(rgbMatch[2])), 0, 255);
    const b = clamp(Math.round(Number(rgbMatch[3])), 0, 255);
    let alpha = 100;
    if (rgbMatch[4]) {
      alpha = rgbMatch[4].endsWith('%')
        ? clamp(Math.round(parseFloat(rgbMatch[4])), 0, 100)
        : clamp(Math.round(parseFloat(rgbMatch[4]) * 100), 0, 100);
    }
    return { rgb: { r, g, b }, alpha };
  }

  // HSL / HSLA
  const hslMatch = s.match(/^hsla?\(\s*([\d.]+)(?:deg)?[,\s]+([\d.]+)%[,\s]+([\d.]+)%(?:[,\s/]+([\d.]+%?))?\s*\)$/i);
  if (hslMatch) {
    const h = Number(hslMatch[1]);
    const sat = clamp(Number(hslMatch[2]), 0, 100);
    const light = clamp(Number(hslMatch[3]), 0, 100);
    let alpha = 100;
    if (hslMatch[4]) {
      alpha = hslMatch[4].endsWith('%')
        ? clamp(Math.round(parseFloat(hslMatch[4])), 0, 100)
        : clamp(Math.round(parseFloat(hslMatch[4]) * 100), 0, 100);
    }
    return { rgb: hslToRgb({ h, s: sat, l: light }), alpha };
  }

  // OKLCH
  const oklchMatch = s.match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?(?:\s*\/\s*([\d.]+%?))?\s*\)$/i);
  if (oklchMatch) {
    const lRaw = parseFloat(oklchMatch[1]);
    const l = oklchMatch[2] === '%' ? clamp(lRaw / 100, 0, 1) : clamp(lRaw, 0, 1);
    const c = clamp(parseFloat(oklchMatch[3]), 0, 0.4);
    const h = parseFloat(oklchMatch[4]);
    let alpha = 100;
    if (oklchMatch[5]) {
      alpha = oklchMatch[5].endsWith('%')
        ? clamp(Math.round(parseFloat(oklchMatch[5])), 0, 100)
        : clamp(Math.round(parseFloat(oklchMatch[5]) * 100), 0, 100);
    }
    return { rgb: oklchToRgb({ l, c, h }), alpha };
  }

  return null;
}

export function formatAllColorStrings(rgb: RgbColor, alphaPercent: number): {
  hex: string;
  rgb: string;
  rgba: string;
  hsl: string;
  hsla: string;
  cmyk: string;
  oklch: string;
  hslObj: HslColor;
  cmykObj: CmykColor;
  oklchObj: OklchColor;
} {
  const hex = rgbToHex(rgb);
  const hslObj = rgbToHsl(rgb);
  const cmykObj = rgbToCmyk(rgb);
  const oklchObj = rgbToOklch(rgb);
  const a = Number((clamp(alphaPercent, 0, 100) / 100).toFixed(2));
  const lPct = Number((oklchObj.l * 100).toFixed(1));

  return {
    hex,
    rgb: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
    rgba: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${a})`,
    hsl: `hsl(${hslObj.h}, ${hslObj.s}%, ${hslObj.l}%)`,
    hsla: `hsla(${hslObj.h}, ${hslObj.s}%, ${hslObj.l}%, ${a})`,
    cmyk: `cmyk(${cmykObj.c}%, ${cmykObj.m}%, ${cmykObj.y}%, ${cmykObj.k}%)`,
    oklch: `oklch(${lPct}% ${oklchObj.c.toFixed(3)} ${oklchObj.h})`,
    hslObj,
    cmykObj,
    oklchObj,
  };
}

/** Curated Tailwind CSS standard color palette (22 families × 11 stops = 242 exact colors) */
const TAILWIND_PALETTE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

const TAILWIND_FAMILIES: Record<string, string[]> = {
  slate:   ['#F8FAFC','#F1F5F9','#E2E8F0','#CBD5E1','#94A3B8','#64748B','#475569','#334155','#1E293B','#0F172A','#020617'],
  gray:    ['#F9FAFB','#F3F4F6','#E5E7EB','#D1D5DB','#9CA3AF','#6B7280','#4B5563','#374151','#1F2937','#111827','#030712'],
  zinc:    ['#FAFAFA','#F4F4F5','#E4E4E7','#D4D4D8','#A1A1AA','#71717A','#52525B','#3F3F46','#27272A','#18181B','#09090B'],
  neutral: ['#FAFAFA','#F5F5F5','#E5E5E5','#D4D4D4','#A3A3A3','#737373','#525252','#404040','#262626','#171717','#0A0A0A'],
  stone:   ['#FAFAF9','#F5F5F4','#E7E5E4','#D6D3D1','#A8A29E','#78716C','#57534E','#44403C','#292524','#1C1917','#0C0A09'],
  red:     ['#FEF2F2','#FEE2E2','#FECACA','#FCA5A5','#F87171','#EF4444','#DC2626','#B91C1C','#991B1B','#7F1D1D','#450A0A'],
  orange:  ['#FFF7ED','#FFEDD5','#FED7AA','#FDBA74','#FB923C','#F97316','#EA580C','#C2410C','#9A3412','#7C2D12','#431407'],
  amber:   ['#FFFBEB','#FEF3C7','#FDE68A','#FCD34D','#FBBF24','#F59E0B','#D97706','#B45309','#92400E','#78350F','#451A03'],
  yellow:  ['#FEFCE8','#FEF9C3','#FEF08A','#FDE047','#FACC15','#EAB308','#CA8A04','#A16207','#854D0E','#713F12','#422006'],
  lime:    ['#F7FEE7','#ECFCCB','#D9F99D','#BEF264','#A3E635','#84CC16','#65A30D','#4D7C0F','#3F6212','#365314','#1A2E05'],
  green:   ['#F0FDF4','#DCFCE7','#BBF7D0','#86EFAC','#4ADE80','#22C55E','#16A34A','#15803D','#166534','#14532D','#052E16'],
  emerald: ['#ECFDF5','#D1FAE5','#A7F3D0','#6EE7B7','#34D399','#10B981','#059669','#047857','#065F46','#064E3B','#022C22'],
  teal:    ['#F0FDFA','#CCFBF1','#99F6E4','#5EEAD4','#2DD4BF','#14B8A6','#0D9488','#0F766E','#115E59','#134E4A','#042F2E'],
  cyan:    ['#ECFEFF','#CFFAFE','#A5F3FC','#67E8F9','#22D3EE','#06B6D4','#0891B2','#0E7490','#155E75','#164E63','#083344'],
  sky:     ['#F0F9FF','#E0F2FE','#BAE6FD','#7DD3FC','#38BDF8','#0EA5E9','#0284C7','#0369A1','#075985','#0C4A6E','#082F49'],
  blue:    ['#EFF6FF','#DBEAFE','#BFDBFE','#93C5FD','#60A5FA','#3B82F6','#2563EB','#1D4ED8','#1E40AF','#1E3A8A','#172554'],
  indigo:  ['#EEF2FF','#E0E7FF','#C7D2FE','#A5B4FC','#818CF8','#6366F1','#4F46E5','#4338CA','#3730A3','#312E81','#1E1B4B'],
  violet:  ['#F5F3FF','#EDE9FE','#DDD6FE','#C4B5FD','#A78BFA','#8B5CF6','#7C3AED','#6D28D9','#5B21B6','#4C1D95','#2E1065'],
  purple:  ['#FAF5FF','#F3E8FF','#E9D5FF','#D8B4FE','#C084FC','#A855F7','#9333EA','#7E22CE','#6B21A8','#581C87','#3B0764'],
  fuchsia: ['#FDF4FF','#FAE8FF','#F5D0FE','#F0ABFC','#E879F9','#D946EF','#C026D3','#A21CAF','#86198F','#701A75','#4A044E'],
  pink:    ['#FDF2F8','#FCE7F3','#FBCFE8','#F9A8D4','#F472B6','#EC4899','#DB2777','#BE185D','#9D174D','#831843','#500724'],
  rose:    ['#FFF1F2','#FFE4E6','#FECDD3','#FDA4AF','#FB7185','#F43F5E','#E11D48','#BE123C','#9F1239','#881337','#4C0519'],
};

/**
 * Finds the closest Tailwind CSS named color swatch using weighted RGB distance.
 */
export function findClosestTailwindColor(rgb: RgbColor): TailwindMatch {
  let best: TailwindMatch = {
    name: 'violet-600',
    family: 'violet',
    step: 600,
    hex: '#7C3AED',
    distance: Infinity,
    exact: false,
  };

  for (const [family, hexList] of Object.entries(TAILWIND_FAMILIES)) {
    for (let i = 0; i < hexList.length; i++) {
      const hex = hexList[i];
      const target = hexToRgb(hex);
      if (!target) continue;
      // Redmean perceptual color distance formula
      const rMean = (rgb.r + target.r) / 2;
      const dr = rgb.r - target.r;
      const dg = rgb.g - target.g;
      const db = rgb.b - target.b;
      const dist = Math.sqrt(
        (2 + rMean / 256) * dr * dr +
          4 * dg * dg +
          (2 + (255 - rMean) / 256) * db * db
      );
      if (dist < best.distance) {
        best = {
          name: `${family}-${TAILWIND_PALETTE_STEPS[i]}`,
          family,
          step: TAILWIND_PALETTE_STEPS[i],
          hex,
          distance: dist,
          exact: dist < 0.5,
        };
      }
    }
  }

  return best;
}

const TARGET_OKLCH_LIGHTNESS: Record<number, { l: number; cScale: number }> = {
  50:  { l: 0.972, cScale: 0.14 },
  100: { l: 0.935, cScale: 0.28 },
  200: { l: 0.872, cScale: 0.48 },
  300: { l: 0.785, cScale: 0.72 },
  400: { l: 0.692, cScale: 0.92 },
  500: { l: 0.605, cScale: 1.0 },
  600: { l: 0.525, cScale: 0.98 },
  700: { l: 0.445, cScale: 0.88 },
  800: { l: 0.365, cScale: 0.74 },
  900: { l: 0.292, cScale: 0.58 },
  950: { l: 0.205, cScale: 0.42 },
};

/**
 * Generates an 11-stop perceptual tint & shade scale (50 -> 950) like Tailwind CSS.
 */
export function generateTailwindScale(baseRgb: RgbColor): ShadeStop[] {
  const baseOklch = rgbToOklch(baseRgb);
  const baseHex = rgbToHex(baseRgb);

  // Pick closest step slot to highlight as the user's input anchor
  let closestStep = 500;
  let minDiff = Infinity;
  for (const step of TAILWIND_PALETTE_STEPS) {
    const diff = Math.abs(TARGET_OKLCH_LIGHTNESS[step].l - baseOklch.l);
    if (diff < minDiff) {
      minDiff = diff;
      closestStep = step;
    }
  }

  return TAILWIND_PALETTE_STEPS.map((step) => {
    const cfg = TARGET_OKLCH_LIGHTNESS[step];
    const isBase = step === closestStep;
    const stopRgb = isBase
      ? baseRgb
      : oklchToRgb({
          l: cfg.l,
          c: clamp(baseOklch.c * cfg.cScale, 0, 0.32),
          h: baseOklch.h,
        });
    const hex = isBase ? baseHex : rgbToHex(stopRgb);
    const hsl = rgbToHsl(stopRgb);
    const oklch = rgbToOklch(stopRgb);
    const contrastWhite = Number(getContrastRatio({ r: 255, g: 255, b: 255 }, stopRgb).toFixed(2));
    const contrastDark = Number(getContrastRatio({ r: 15, g: 23, b: 42 }, stopRgb).toFixed(2));
    const textColor = contrastWhite >= contrastDark ? '#FFFFFF' : '#0F172A';

    return {
      step,
      hex,
      rgb: stopRgb,
      hsl,
      oklch,
      contrastWhite,
      contrastDark,
      textColor,
      isBase,
    };
  });
}

export function buildShadesCssVars(scale: ShadeStop[], tokenName: string): string {
  const safe = tokenName.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'brand';
  const lines = scale.map((s) => `  --color-${safe}-${s.step}: ${s.hex};`);
  return `:root {\n${lines.join('\n')}\n}`;
}

export function buildShadesTailwindConfig(scale: ShadeStop[], tokenName: string): string {
  const safe = tokenName.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'brand';
  const lines = scale.map((s) => `        ${s.step}: '${s.hex}',`);
  return `// tailwind.config.js\nmodule.exports = {\n  theme: {\n    extend: {\n      colors: {\n        '${safe}': {\n${lines.join('\n')}\n        },\n      },\n    },\n  },\n};`;
}

export function buildShadesTailwindV4(scale: ShadeStop[], tokenName: string): string {
  const safe = tokenName.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'brand';
  const lines = scale.map((s) => `  --color-${safe}-${s.step}: ${s.hex};`);
  return `@theme {\n${lines.join('\n')}\n}`;
}

export function buildShadesJson(scale: ShadeStop[], tokenName: string): string {
  const safe = tokenName.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'brand';
  const obj: Record<string, Record<string, string>> = { [safe]: {} };
  for (const s of scale) {
    obj[safe][String(s.step)] = s.hex;
  }
  return JSON.stringify(obj, null, 2);
}
