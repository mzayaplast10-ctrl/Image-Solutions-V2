import {
  getContrastRatio,
  hexToRgb,
  hslToRgb,
  rgbToHex,
  rgbToHsl,
} from './colorDesignEngine.ts';

export interface ThemeTokens {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  success: string;
  warning: string;
  error: string;
}

export interface DualThemeSystem {
  name: string;
  light: ThemeTokens;
  dark: ThemeTokens;
}

export interface ThemePresetSeed {
  id: string;
  labelAr: string;
  labelEn: string;
  seedHex: string;
  secondaryOffset: number; // hue offset
  accentOffset: number;
}

export const THEME_PRESET_SEEDS: ThemePresetSeed[] = [
  { id: 'saas-indigo', labelAr: 'SaaS بنفسجي', labelEn: 'SaaS Indigo', seedHex: '#6366F1', secondaryOffset: 185, accentOffset: 330 },
  { id: 'emerald-fintech', labelAr: 'مالي زمردي', labelEn: 'Fintech Emerald', seedHex: '#10B981', secondaryOffset: 205, accentOffset: 38 },
  { id: 'ocean-analytics', labelAr: 'تحليلات محيطي', labelEn: 'Ocean Analytics', seedHex: '#0284C7', secondaryOffset: 165, accentOffset: 265 },
  { id: 'sunset-creator', labelAr: 'إبداعي غروب', labelEn: 'Creator Sunset', seedHex: '#F97316', secondaryOffset: 335, accentOffset: 260 },
  { id: 'rose-boutique', labelAr: 'متجر وردي', labelEn: 'Rose Boutique', seedHex: '#E11D48', secondaryOffset: 275, accentOffset: 42 },
  { id: 'royal-ai', labelAr: 'ذكاء ملكي', labelEn: 'Royal AI', seedHex: '#7C3AED', secondaryOffset: 192, accentOffset: 325 },
  { id: 'slate-minimal', labelAr: 'بسيط رمادي', labelEn: 'Minimal Slate', seedHex: '#334155', secondaryOffset: 215, accentOffset: 18 },
  { id: 'teal-health', labelAr: 'صحي فيروزي', labelEn: 'Health Teal', seedHex: '#0D9488', secondaryOffset: 212, accentOffset: 14 },
];

export const TOKEN_META: Array<{
  key: keyof ThemeTokens;
  labelAr: string;
  labelEn: string;
  roleAr: string;
  roleEn: string;
}> = [
  { key: 'primary', labelAr: 'الأساسي (Primary)', labelEn: 'Primary', roleAr: 'أزرار الإجراء الرئيسية والروابط', roleEn: 'Main CTAs & brand highlights' },
  { key: 'secondary', labelAr: 'الثانوي (Secondary)', labelEn: 'Secondary', roleAr: 'العناصر المساندة والشارات', roleEn: 'Supporting UI & pills' },
  { key: 'accent', labelAr: 'التمييز (Accent)', labelEn: 'Accent', roleAr: 'نقاط جذب الانتباه والتفاصيل', roleEn: 'Focus highlights & micro-accents' },
  { key: 'background', labelAr: 'الخلفية (Background)', labelEn: 'Background', roleAr: 'لون أرضية الصفحة الأساسية', roleEn: 'Root page canvas' },
  { key: 'surface', labelAr: 'البطاقات (Surface)', labelEn: 'Surface', roleAr: 'خلفية البطاقات والقوائم', roleEn: 'Elevated cards & modals' },
  { key: 'text', labelAr: 'النص (Text)', labelEn: 'Text', roleAr: 'العناوين والمحتوى المقروء', roleEn: 'Body & heading typography' },
  { key: 'success', labelAr: 'النجاح (Success)', labelEn: 'Success', roleAr: 'رسائل التأكيد والإنجاز', roleEn: 'Confirmations & positive stats' },
  { key: 'warning', labelAr: 'التحذير (Warning)', labelEn: 'Warning', roleAr: 'التنبيهات والملاحظات', roleEn: 'Caution banners & pending states' },
  { key: 'error', labelAr: 'الخطأ (Error)', labelEn: 'Error', roleAr: 'رسائل الفشل والحذف', roleEn: 'Validation errors & destructive actions' },
];

const wrapHue = (h: number) => ((Math.round(h) % 360) + 360) % 360;

export function getAccessibleOnColor(bgHex: string): string {
  const bg = hexToRgb(bgHex);
  if (!bg) return '#FFFFFF';
  return getContrastRatio({ r: 255, g: 255, b: 255 }, bg) >=
    getContrastRatio({ r: 15, g: 23, b: 42 }, bg)
    ? '#FFFFFF'
    : '#0F172A';
}

/**
 * Generates a cohesive dual Light & Dark 9-token semantic design system from a single brand seed color.
 */
export function generateDualThemeFromSeed(
  seedHex: string,
  options?: { secondaryOffset?: number; accentOffset?: number; name?: string }
): DualThemeSystem {
  const rgb = hexToRgb(seedHex) ?? { r: 99, g: 102, b: 241 };
  const base = rgbToHsl(rgb);
  const secOffset = options?.secondaryOffset ?? 185;
  const accOffset = options?.accentOffset ?? 328;
  const isNeutral = base.s < 18;

  const primaryLight = rgbToHex(
    hslToRgb({ h: base.h, s: isNeutral ? base.s : Math.max(58, Math.min(88, base.s)), l: Math.max(32, Math.min(54, base.l)) })
  );
  const primaryDark = rgbToHex(
    hslToRgb({ h: base.h, s: isNeutral ? base.s : Math.max(64, Math.min(92, base.s)), l: isNeutral ? 72 : Math.max(58, Math.min(72, base.l + 10)) })
  );

  const secH = wrapHue(base.h + secOffset);
  const accH = wrapHue(base.h + accOffset);

  const light: ThemeTokens = {
    primary: primaryLight,
    secondary: rgbToHex(hslToRgb({ h: secH, s: 68, l: 42 })),
    accent: rgbToHex(hslToRgb({ h: accH, s: 78, l: 52 })),
    background: rgbToHex(hslToRgb({ h: base.h, s: 26, l: 97 })),
    surface: '#FFFFFF',
    text: rgbToHex(hslToRgb({ h: base.h, s: 32, l: 12 })),
    success: '#059669',
    warning: '#D97706',
    error: '#DC2626',
  };

  const dark: ThemeTokens = {
    primary: primaryDark,
    secondary: rgbToHex(hslToRgb({ h: secH, s: 74, l: 58 })),
    accent: rgbToHex(hslToRgb({ h: accH, s: 82, l: 64 })),
    background: rgbToHex(hslToRgb({ h: base.h, s: 28, l: 7 })),
    surface: rgbToHex(hslToRgb({ h: base.h, s: 24, l: 12 })),
    text: rgbToHex(hslToRgb({ h: base.h, s: 22, l: 95 })),
    success: '#34D399',
    warning: '#FBBF24',
    error: '#F87171',
  };

  return {
    name: options?.name ?? 'custom-theme',
    light,
    dark,
  };
}

export function buildThemeCssSnippet(system: DualThemeSystem): string {
  const fmt = (tokens: ThemeTokens) =>
    Object.entries(tokens)
      .map(([k, v]) => `  --color-${k}: ${v};`)
      .join('\n');

  return `/* Light Mode Tokens */\n:root {\n${fmt(system.light)}\n}\n\n/* Dark Mode Tokens */\n.dark {\n${fmt(system.dark)}\n}`;
}

export function buildThemeJsonSnippet(system: DualThemeSystem): string {
  return JSON.stringify(
    {
      name: system.name,
      light: system.light,
      dark: system.dark,
    },
    null,
    2
  );
}
