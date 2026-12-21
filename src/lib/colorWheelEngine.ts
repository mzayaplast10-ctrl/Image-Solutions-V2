import {
  getContrastRatio,
  hexToRgb,
  hslToRgb,
  rgbToCmyk,
  rgbToHex,
  type CmykColor,
  type HslColor,
  type RgbColor,
} from './colorDesignEngine.ts';

export type WheelHarmonyType =
  | 'complementary'
  | 'analogous'
  | 'triadic'
  | 'tetradic'
  | 'split-complementary';

export interface WheelHarmonyOption {
  id: WheelHarmonyType;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  offsets: number[]; // degree offsets from base hue
}

export const WHEEL_HARMONIES: WheelHarmonyOption[] = [
  {
    id: 'complementary',
    labelAr: 'متكامل (Complementary)',
    labelEn: 'Complementary',
    descAr: 'تباين قوي بين لونين متقابلين (180°)',
    descEn: 'Bold contrast between opposite hues (180°)',
    offsets: [0, 180],
  },
  {
    id: 'analogous',
    labelAr: 'متجاور (Analogous)',
    labelEn: 'Analogous',
    descAr: 'انسجام ناعم بين 3 ألوان متقاربة (±30°)',
    descEn: 'Serene blend of 3 adjacent hues (±30°)',
    offsets: [0, -30, 30],
  },
  {
    id: 'triadic',
    labelAr: 'ثلاثي (Triadic)',
    labelEn: 'Triadic',
    descAr: 'توازن حيوي بزاوية متساوية (120°)',
    descEn: 'Vibrant triangle spaced 120° apart',
    offsets: [0, 120, 240],
  },
  {
    id: 'tetradic',
    labelAr: 'رباعي (Tetradic)',
    labelEn: 'Tetradic',
    descAr: 'تنوع غني من 4 ألوان متعامدة (90°)',
    descEn: 'Rich square scheme spaced 90° apart',
    offsets: [0, 90, 180, 270],
  },
  {
    id: 'split-complementary',
    labelAr: 'مكمل منقسم (Split)',
    labelEn: 'Split-Complementary',
    descAr: 'تباين أنيق وأقل حدة (150° / 210°)',
    descEn: 'Refined contrast without harsh tension (150° / 210°)',
    offsets: [0, 150, 210],
  },
];

export interface WheelSwatchNode {
  index: number;
  isBase: boolean;
  offsetDeg: number;
  hsl: HslColor;
  hex: string;
  rgb: RgbColor;
  cmyk: CmykColor;
  readableTextHex: string;
}

export function normalizeHue(h: number): number {
  return ((Math.round(h) % 360) + 360) % 360;
}

export function getReadableTextColor(bgHex: string): string {
  const bgRgb = hexToRgb(bgHex);
  if (!bgRgb) return '#FFFFFF';
  const whiteRatio = getContrastRatio({ r: 255, g: 255, b: 255 }, bgRgb);
  const darkRatio = getContrastRatio({ r: 15, g: 23, b: 42 }, bgRgb);
  return whiteRatio >= darkRatio ? '#FFFFFF' : '#0F172A';
}

export function computeWheelHarmony(
  baseHsl: HslColor,
  harmonyType: WheelHarmonyType
): WheelSwatchNode[] {
  const meta = WHEEL_HARMONIES.find((item) => item.id === harmonyType) ?? WHEEL_HARMONIES[0];
  return meta.offsets.map((offsetDeg, index) => {
    const h = normalizeHue(baseHsl.h + offsetDeg);
    const s = Math.max(0, Math.min(100, Math.round(baseHsl.s)));
    const l = Math.max(5, Math.min(95, Math.round(baseHsl.l)));
    const hsl: HslColor = { h, s, l };
    const rgb = hslToRgb(hsl);
    const hex = rgbToHex(rgb);
    const cmyk = rgbToCmyk(rgb);
    return {
      index,
      isBase: index === 0,
      offsetDeg,
      hsl,
      hex,
      rgb,
      cmyk,
      readableTextHex: getReadableTextColor(hex),
    };
  });
}

/**
 * Converts (hue, saturation) into normalized (x, y) coords within a circle of radius `radius`.
 * Hue 0° is at the top (12 o'clock) going clockwise, matching standard designer color wheels.
 */
export function hueSatToPoint(
  hue: number,
  sat: number,
  radius: number,
  center: number
): { x: number; y: number } {
  const rad = ((hue - 90) * Math.PI) / 180;
  const dist = (Math.max(0, Math.min(100, sat)) / 100) * radius;
  return {
    x: center + Math.cos(rad) * dist,
    y: center + Math.sin(rad) * dist,
  };
}

/**
 * Converts pointer (x, y) relative to wheel center back to (hue 0..360, sat 0..100).
 */
export function pointToHueSat(
  x: number,
  y: number,
  radius: number,
  center: number
): { h: number; s: number } {
  const dx = x - center;
  const dy = y - center;
  const dist = Math.min(radius, Math.sqrt(dx * dx + dy * dy));
  const rawAngle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  return {
    h: normalizeHue(rawAngle),
    s: Math.round((dist / radius) * 100),
  };
}

export function buildHarmonyCssVars(nodes: WheelSwatchNode[], harmonyType: WheelHarmonyType): string {
  const lines = nodes.map((n, i) => `  --wheel-${i === 0 ? 'primary' : `harmony-${i}`}: ${n.hex};`);
  return `/* ${harmonyType} harmony */\n:root {\n${lines.join('\n')}\n}`;
}

export function buildHarmonyJson(nodes: WheelSwatchNode[], harmonyType: WheelHarmonyType): string {
  return JSON.stringify(
    {
      harmony: harmonyType,
      colors: nodes.map((n) => ({
        role: n.isBase ? 'base' : `harmony-${n.index}`,
        hex: n.hex,
        rgb: `rgb(${n.rgb.r}, ${n.rgb.g}, ${n.rgb.b})`,
        hsl: `hsl(${n.hsl.h}, ${n.hsl.s}%, ${n.hsl.l}%)`,
      })),
    },
    null,
    2
  );
}
