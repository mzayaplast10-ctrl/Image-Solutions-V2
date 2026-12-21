import { hexToRgb, hslToRgb, rgbToHex, rgbToHsl } from './colorDesignEngine.ts';

export interface ShadowLayer {
  id: string;
  x: number;
  y: number;
  blur: number;
  spread: number;
  colorHex: string;
  opacity: number; // 0..100
  inset: boolean;
  enabled: boolean;
}

export interface ShadowPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  layers: Omit<ShadowLayer, 'id'>[];
}

export type NeumorphismShape = 'flat' | 'convex' | 'concave' | 'pressed';
export type LightSourceCorner = 'tl' | 'tr' | 'bl' | 'br';

export interface NeumorphismConfig {
  baseColor: string;
  shape: NeumorphismShape;
  distance: number; // 2..40
  blur: number; // 4..80
  intensity: number; // 0.05..0.5
  size: number; // 120..300
  radius: number; // 0..100
  lightSource: LightSourceCorner;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function hexToRgba(hex: string, opacityPercent: number): string {
  const rgb = hexToRgb(hex) ?? { r: 15, g: 23, b: 42 };
  const alpha = clamp(opacityPercent, 0, 100) / 100;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Number(alpha.toFixed(2))})`;
}

/**
 * Lightens or darkens a hex color by delta (-1..+1) preserving hue cleanly for Neumorphism pairs.
 */
export function shiftHexBrightness(hex: string, delta: number): string {
  const rgb = hexToRgb(hex) ?? { r: 224, g: 229, b: 236 };
  const factor = 1 + delta;
  const r = clamp(Math.round(rgb.r * factor), 0, 255);
  const g = clamp(Math.round(rgb.g * factor), 0, 255);
  const b = clamp(Math.round(rgb.b * factor), 0, 255);
  // If lightening a very dark color, nudge upward using HSL lightness too
  if (delta > 0 && r === rgb.r && g === rgb.g && b === rgb.b) {
    const hsl = rgbToHsl(rgb);
    return rgbToHex(hslToRgb({ ...hsl, l: clamp(Math.round(hsl.l + delta * 100), 0, 100) }));
  }
  return rgbToHex({ r, g, b });
}

export function buildMultiLayerBoxShadowValue(layers: ShadowLayer[]): string {
  const active = layers.filter((l) => l.enabled);
  if (active.length === 0) return 'none';
  return active
    .map((l) => {
      const prefix = l.inset ? 'inset ' : '';
      return `${prefix}${l.x}px ${l.y}px ${l.blur}px ${l.spread}px ${hexToRgba(l.colorHex, l.opacity)}`;
    })
    .join(',\n  ');
}

export function buildMultiLayerBoxShadowCss(layers: ShadowLayer[]): string {
  const val = buildMultiLayerBoxShadowValue(layers);
  return `box-shadow:\n  ${val};`;
}

export function buildNeumorphismStyles(config: NeumorphismConfig): {
  background: string;
  boxShadow: string;
  borderRadius: string;
  cssSnippet: string;
} {
  const d = Math.round(clamp(config.distance, 2, 40));
  const b = Math.round(clamp(config.blur, 4, 80));
  const intensity = clamp(config.intensity, 0.05, 0.5);
  const darkHex = shiftHexBrightness(config.baseColor, -intensity);
  const lightHex = shiftHexBrightness(config.baseColor, intensity);

  // Determine signed offsets from light source corner
  let x = d;
  let y = d;
  let gradAngle = 145;
  switch (config.lightSource) {
    case 'tl':
      x = d;
      y = d;
      gradAngle = 145;
      break;
    case 'tr':
      x = -d;
      y = d;
      gradAngle = 225;
      break;
    case 'bl':
      x = d;
      y = -d;
      gradAngle = 45;
      break;
    case 'br':
      x = -d;
      y = -d;
      gradAngle = 315;
      break;
  }

  let background = config.baseColor.toUpperCase();
  let boxShadow = `${x}px ${y}px ${b}px ${darkHex},\n  ${-x}px ${-y}px ${b}px ${lightHex}`;

  if (config.shape === 'concave') {
    const g1 = shiftHexBrightness(config.baseColor, -0.1);
    const g2 = shiftHexBrightness(config.baseColor, 0.07);
    background = `linear-gradient(${gradAngle}deg, ${g1}, ${g2})`;
  } else if (config.shape === 'convex') {
    const g1 = shiftHexBrightness(config.baseColor, 0.07);
    const g2 = shiftHexBrightness(config.baseColor, -0.1);
    background = `linear-gradient(${gradAngle}deg, ${g1}, ${g2})`;
  } else if (config.shape === 'pressed') {
    boxShadow = `inset ${x}px ${y}px ${b}px ${darkHex},\n  inset ${-x}px ${-y}px ${b}px ${lightHex}`;
  }

  const borderRadius = `${Math.round(clamp(config.radius, 0, 100))}px`;
  const cssSnippet = `border-radius: ${borderRadius};\nbackground: ${background};\nbox-shadow:\n  ${boxShadow};`;
  return { background, boxShadow, borderRadius, cssSnippet };
}

export const SHADOW_PRESETS: ShadowPreset[] = [
  {
    id: 'soft-float',
    nameAr: 'طفو ناعم',
    nameEn: 'Soft Float',
    layers: [
      { x: 0, y: 2, blur: 4, spread: 0, colorHex: '#0F172A', opacity: 6, inset: false, enabled: true },
      { x: 0, y: 12, blur: 24, spread: -4, colorHex: '#0F172A', opacity: 12, inset: false, enabled: true },
      { x: 0, y: 32, blur: 48, spread: -8, colorHex: '#0F172A', opacity: 14, inset: false, enabled: true },
    ],
  },
  {
    id: 'stripe-card',
    nameAr: 'بطاقة Stripe',
    nameEn: 'Stripe Card',
    layers: [
      { x: 0, y: 13, blur: 27, spread: -5, colorHex: '#32325D', opacity: 25, inset: false, enabled: true },
      { x: 0, y: 8, blur: 16, spread: -8, colorHex: '#000000', opacity: 30, inset: false, enabled: true },
    ],
  },
  {
    id: 'ambient-purple',
    nameAr: 'توهج بنفسجي',
    nameEn: 'Violet Glow',
    layers: [
      { x: 0, y: 4, blur: 12, spread: 0, colorHex: '#7C3AED', opacity: 22, inset: false, enabled: true },
      { x: 0, y: 20, blur: 42, spread: -6, colorHex: '#A855F7', opacity: 35, inset: false, enabled: true },
    ],
  },
  {
    id: 'layered-paper',
    nameAr: 'ورق متدرج',
    nameEn: 'Layered Paper',
    layers: [
      { x: 0, y: 1, blur: 1, spread: 0, colorHex: '#000000', opacity: 8, inset: false, enabled: true },
      { x: 0, y: 4, blur: 4, spread: 0, colorHex: '#000000', opacity: 6, inset: false, enabled: true },
      { x: 0, y: 8, blur: 8, spread: 0, colorHex: '#000000', opacity: 6, inset: false, enabled: true },
      { x: 0, y: 16, blur: 16, spread: 0, colorHex: '#000000', opacity: 6, inset: false, enabled: true },
    ],
  },
  {
    id: 'crisp-elevation',
    nameAr: 'ارتفاع حاد',
    nameEn: 'Crisp Elevation',
    layers: [
      { x: 0, y: 0, blur: 0, spread: 1, colorHex: '#0F172A', opacity: 10, inset: false, enabled: true },
      { x: 0, y: 6, blur: 14, spread: -2, colorHex: '#0F172A', opacity: 16, inset: false, enabled: true },
    ],
  },
  {
    id: 'deep-modal',
    nameAr: 'نافذة عميقة',
    nameEn: 'Deep Modal',
    layers: [
      { x: 0, y: 25, blur: 50, spread: -12, colorHex: '#020617', opacity: 45, inset: false, enabled: true },
      { x: 0, y: 8, blur: 20, spread: -4, colorHex: '#020617', opacity: 22, inset: false, enabled: true },
    ],
  },
  {
    id: 'neon-cyan',
    nameAr: 'هالة نيون سماوية',
    nameEn: 'Cyan Halo',
    layers: [
      { x: 0, y: 0, blur: 16, spread: 0, colorHex: '#06B6D4', opacity: 45, inset: false, enabled: true },
      { x: 0, y: 12, blur: 40, spread: -4, colorHex: '#3B82F6', opacity: 38, inset: false, enabled: true },
    ],
  },
  {
    id: 'inner-well',
    nameAr: 'تجويف داخلي',
    nameEn: 'Inner Well',
    layers: [
      { x: 0, y: 3, blur: 8, spread: 0, colorHex: '#0F172A', opacity: 22, inset: true, enabled: true },
      { x: 0, y: -1, blur: 2, spread: 0, colorHex: '#FFFFFF', opacity: 35, inset: true, enabled: true },
    ],
  },
];
