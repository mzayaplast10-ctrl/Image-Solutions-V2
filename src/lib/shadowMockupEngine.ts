export type MockupFrameStyle =
  | 'none'
  | 'macos-dark'
  | 'macos-light'
  | 'browser-light'
  | 'browser-dark';

export type MockupAspectPreset = 'auto' | '16:9' | '4:3' | '1:1' | '4:5';

export interface MockupBackgroundPreset {
  id: string;
  labelAr: string;
  labelEn: string;
  kind: 'gradient' | 'solid' | 'transparent' | 'custom-solid' | 'custom-gradient';
  color1: string;
  color2?: string;
  angleDeg?: number;
}

export const SHADOW_MOCKUP_BACKGROUNDS: MockupBackgroundPreset[] = [
  {
    id: 'sunset-violet',
    labelAr: 'تدرج بنفسجي غروب',
    labelEn: 'Violet Sunset',
    kind: 'gradient',
    color1: '#7C3AED',
    color2: '#EC4899',
    angleDeg: 135,
  },
  {
    id: 'ocean-indigo',
    labelAr: 'محيط أزرق نيون',
    labelEn: 'Ocean Indigo',
    kind: 'gradient',
    color1: '#0EA5E9',
    color2: '#4F46E5',
    angleDeg: 135,
  },
  {
    id: 'emerald-mint',
    labelAr: 'أخضر زمردي ناعم',
    labelEn: 'Emerald Mint',
    kind: 'gradient',
    color1: '#10B981',
    color2: '#0D9488',
    angleDeg: 120,
  },
  {
    id: 'amber-peach',
    labelAr: 'خوخي دافئ',
    labelEn: 'Warm Peach',
    kind: 'gradient',
    color1: '#F59E0B',
    color2: '#EF4444',
    angleDeg: 135,
  },
  {
    id: 'midnight-slate',
    labelAr: 'ليلي داكن احترافي',
    labelEn: 'Midnight Slate',
    kind: 'gradient',
    color1: '#0F172A',
    color2: '#1E1B4B',
    angleDeg: 145,
  },
  {
    id: 'soft-studio',
    labelAr: 'رمادي استوديو فاتح',
    labelEn: 'Soft Studio',
    kind: 'gradient',
    color1: '#F1F5F9',
    color2: '#CBD5E1',
    angleDeg: 135,
  },
  {
    id: 'pure-white',
    labelAr: 'أبيض نقي',
    labelEn: 'Pure White',
    kind: 'solid',
    color1: '#FFFFFF',
  },
  {
    id: 'transparent',
    labelAr: 'خلفية شفافة (PNG)',
    labelEn: 'Transparent (PNG)',
    kind: 'transparent',
    color1: 'transparent',
  },
  {
    id: 'custom-gradient',
    labelAr: 'تدرج مخصص',
    labelEn: 'Custom Gradient',
    kind: 'custom-gradient',
    color1: '#6366F1',
    color2: '#EC4899',
    angleDeg: 135,
  },
  {
    id: 'custom-solid',
    labelAr: 'لون صلب مخصص',
    labelEn: 'Custom Solid',
    kind: 'custom-solid',
    color1: '#1E293B',
  },
];

export interface ShadowMockupSettings {
  padding: number; // px around card (scaled proportionally)
  borderRadius: number; // px 0..64
  shadowSize: number; // 0..100
  shadowOpacity: number; // 0..1
  frameStyle: MockupFrameStyle;
  browserUrl: string;
  backgroundId: string;
  customColor1: string;
  customColor2: string;
  gradientAngle: number;
  aspectPreset: MockupAspectPreset;
}

export const DEFAULT_SHADOW_MOCKUP_SETTINGS: ShadowMockupSettings = {
  padding: 72,
  borderRadius: 18,
  shadowSize: 48,
  shadowOpacity: 0.42,
  frameStyle: 'macos-dark',
  browserUrl: 'https://imagesolutions.app/showcase',
  backgroundId: 'sunset-violet',
  customColor1: '#6366F1',
  customColor2: '#EC4899',
  gradientAngle: 135,
  aspectPreset: 'auto',
};

export interface MockupLayoutResult {
  canvasWidth: number;
  canvasHeight: number;
  cardX: number;
  cardY: number;
  cardWidth: number;
  cardHeight: number;
  titleBarHeight: number;
  imageX: number;
  imageY: number;
  imageWidth: number;
  imageHeight: number;
  effectiveRadius: number;
  shadowBlur: number;
  shadowOffsetY: number;
}

function parseAspectRatio(preset: MockupAspectPreset): number | null {
  switch (preset) {
    case '16:9':
      return 16 / 9;
    case '4:3':
      return 4 / 3;
    case '1:1':
      return 1;
    case '4:5':
      return 4 / 5;
    default:
      return null;
  }
}

export function computeTitleBarHeight(imgWidth: number, frameStyle: MockupFrameStyle): number {
  if (frameStyle === 'none') return 0;
  const base = Math.max(360, imgWidth);
  if (frameStyle === 'browser-light' || frameStyle === 'browser-dark') {
    return Math.round(Math.max(40, Math.min(76, base * 0.056)));
  }
  return Math.round(Math.max(32, Math.min(62, base * 0.044)));
}

export function computeMockupLayout(
  imgWidth: number,
  imgHeight: number,
  settings: ShadowMockupSettings
): MockupLayoutResult {
  const safeImgW = Math.max(16, Math.round(imgWidth));
  const safeImgH = Math.max(16, Math.round(imgHeight));

  const scaleFactor = Math.max(0.65, Math.min(2.5, Math.max(safeImgW, safeImgH) / 1000));
  const scaledPadding = Math.max(0, Math.round(settings.padding * scaleFactor));
  const titleBarHeight = computeTitleBarHeight(safeImgW, settings.frameStyle);

  const cardWidth = safeImgW;
  const cardHeight = safeImgH + titleBarHeight;

  let canvasWidth = cardWidth + scaledPadding * 2;
  let canvasHeight = cardHeight + scaledPadding * 2;

  const targetRatio = parseAspectRatio(settings.aspectPreset);
  if (targetRatio !== null) {
    const currentRatio = canvasWidth / canvasHeight;
    if (currentRatio < targetRatio) {
      canvasWidth = Math.round(canvasHeight * targetRatio);
    } else if (currentRatio > targetRatio) {
      canvasHeight = Math.round(canvasWidth / targetRatio);
    }
  }

  // Ensure even dimensions cleanly
  canvasWidth = Math.max(cardWidth, canvasWidth);
  canvasHeight = Math.max(cardHeight, canvasHeight);

  const cardX = Math.round((canvasWidth - cardWidth) / 2);
  const cardY = Math.round((canvasHeight - cardHeight) / 2);

  const clampedShadow = Math.max(0, Math.min(100, settings.shadowSize));
  const shadowBlur = Math.round(clampedShadow * 1.45 * scaleFactor);
  const shadowOffsetY = Math.round(clampedShadow * 0.48 * scaleFactor);

  const maxRadius = Math.floor(Math.min(cardWidth, cardHeight) / 2);
  const effectiveRadius = Math.max(
    0,
    Math.min(maxRadius, Math.round(settings.borderRadius * scaleFactor))
  );

  return {
    canvasWidth,
    canvasHeight,
    cardX,
    cardY,
    cardWidth,
    cardHeight,
    titleBarHeight,
    imageX: cardX,
    imageY: cardY + titleBarHeight,
    imageWidth: safeImgW,
    imageHeight: safeImgH,
    effectiveRadius,
    shadowBlur,
    shadowOffsetY,
  };
}

export function getLinearGradientPoints(
  width: number,
  height: number,
  angleDeg: number
): { x0: number; y0: number; x1: number; y1: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const cx = width / 2;
  const cy = height / 2;
  const len = Math.abs(width * dx) / 2 + Math.abs(height * dy) / 2;
  return {
    x0: cx - dx * len,
    y0: cy - dy * len,
    x1: cx + dx * len,
    y1: cy + dy * len,
  };
}

export function resolveMockupBackground(settings: ShadowMockupSettings): {
  kind: 'transparent' | 'solid' | 'gradient';
  color1: string;
  color2: string;
  angleDeg: number;
} {
  const preset =
    SHADOW_MOCKUP_BACKGROUNDS.find((bg) => bg.id === settings.backgroundId) ??
    SHADOW_MOCKUP_BACKGROUNDS[0];

  if (preset.kind === 'transparent') {
    return { kind: 'transparent', color1: 'transparent', color2: 'transparent', angleDeg: 0 };
  }
  if (preset.kind === 'custom-solid') {
    return { kind: 'solid', color1: settings.customColor1, color2: settings.customColor1, angleDeg: 0 };
  }
  if (preset.kind === 'custom-gradient') {
    return {
      kind: 'gradient',
      color1: settings.customColor1,
      color2: settings.customColor2,
      angleDeg: settings.gradientAngle,
    };
  }
  if (preset.kind === 'solid') {
    return { kind: 'solid', color1: preset.color1, color2: preset.color1, angleDeg: 0 };
  }
  return {
    kind: 'gradient',
    color1: preset.color1,
    color2: preset.color2 ?? preset.color1,
    angleDeg: preset.angleDeg ?? 135,
  };
}
