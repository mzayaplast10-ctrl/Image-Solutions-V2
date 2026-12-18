import type {
  CanvasElement,
  ShapeDesignElement,
  StickerDesignElement,
  StickerKind,
  TextDesignElement,
} from './transformMath.ts';

export type BackgroundMode = 'transparent' | 'solid' | 'linear-gradient' | 'radial-gradient';

export interface CanvasBackgroundConfig {
  mode: BackgroundMode;
  color: string;
  gradientStart: string;
  gradientEnd: string;
  gradientAngle: number; // 0..360 deg
}

export const DEFAULT_CANVAS_BACKGROUND: CanvasBackgroundConfig = {
  mode: 'transparent',
  color: '#111116',
  gradientStart: '#49045F',
  gradientEnd: '#C209C1',
  gradientAngle: 135,
};

export interface BackgroundPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  config: CanvasBackgroundConfig;
}

export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  {
    id: 'transparent',
    nameAr: 'شفاف',
    nameEn: 'Transparent',
    config: { mode: 'transparent', color: '#FFFFFF', gradientStart: '#000000', gradientEnd: '#1C1C1C', gradientAngle: 135 },
  },
  {
    id: 'studio-dark',
    nameAr: 'أسود استوديو',
    nameEn: 'Studio Dark',
    config: { mode: 'solid', color: '#0A0A0C', gradientStart: '#0A0A0C', gradientEnd: '#1E1E24', gradientAngle: 135 },
  },
  {
    id: 'clean-white',
    nameAr: 'أبيض نقي',
    nameEn: 'Clean White',
    config: { mode: 'solid', color: '#FFFFFF', gradientStart: '#FFFFFF', gradientEnd: '#F4F4F5', gradientAngle: 135 },
  },
  {
    id: 'royal-plum',
    nameAr: 'بنفسجي ملكي',
    nameEn: 'Royal Plum',
    config: { mode: 'linear-gradient', color: '#49045F', gradientStart: '#30023F', gradientEnd: '#C209C1', gradientAngle: 135 },
  },
  {
    id: 'cyber-indigo',
    nameAr: 'أزرق سيبراني',
    nameEn: 'Cyber Indigo',
    config: { mode: 'linear-gradient', color: '#1E1B4B', gradientStart: '#0F172A', gradientEnd: '#4338CA', gradientAngle: 120 },
  },
  {
    id: 'sunset-coral',
    nameAr: 'غروب دافئ',
    nameEn: 'Sunset Coral',
    config: { mode: 'linear-gradient', color: '#F97316', gradientStart: '#DC2626', gradientEnd: '#F59E0B', gradientAngle: 45 },
  },
  {
    id: 'emerald-glow',
    nameAr: 'زمردي عميق',
    nameEn: 'Emerald Slate',
    config: { mode: 'radial-gradient', color: '#064E3B', gradientStart: '#10B981', gradientEnd: '#042F2E', gradientAngle: 0 },
  },
  {
    id: 'soft-pearl',
    nameAr: 'لؤلؤي ناعم',
    nameEn: 'Soft Pearl',
    config: { mode: 'linear-gradient', color: '#F5F3F7', gradientStart: '#FDFCFD', gradientEnd: '#E9DFF0', gradientAngle: 160 },
  },
];

export type FontCategory = 'all' | 'ar' | 'en' | 'serif' | 'mono';

export interface DesignFontItem {
  id: string;
  nameAr: string;
  nameEn: string;
  cssFamily: string;
  category: Exclude<FontCategory, 'all'>;
  sampleAr: string;
  sampleEn: string;
  tags: string[];
}

export const DESIGN_FONTS: DesignFontItem[] = [
  {
    id: 'ibm-plex-arabic',
    nameAr: 'آي بي إم بلكس عربي',
    nameEn: 'IBM Plex Sans Arabic',
    cssFamily: '"IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif',
    category: 'ar',
    sampleAr: 'تصميم عربي عصري',
    sampleEn: 'Modern Bilingual',
    tags: ['عربي', 'عصري', 'واضح', 'arabic', 'clean', 'sans', 'modern', 'default'],
  },
  {
    id: 'cairo',
    nameAr: 'القاهرة — هندسي',
    nameEn: 'Cairo',
    cssFamily: '"Cairo", "IBM Plex Sans Arabic", sans-serif',
    category: 'ar',
    sampleAr: 'عناوين قوية ومتوازنة',
    sampleEn: 'Bold Headlines',
    tags: ['عربي', 'القاهرة', 'عنوان', 'عريض', 'cairo', 'arabic', 'headline', 'bold'],
  },
  {
    id: 'tajawal',
    nameAr: 'تجوال — ناعم',
    nameEn: 'Tajawal',
    cssFamily: '"Tajawal", "IBM Plex Sans Arabic", sans-serif',
    category: 'ar',
    sampleAr: 'خط أنيق للمحتوى',
    sampleEn: 'Clean Editorial',
    tags: ['عربي', 'تجوال', 'ناعم', 'محتوى', 'tajawal', 'arabic', 'clean'],
  },
  {
    id: 'changa',
    nameAr: 'تشانجا — إعلاني',
    nameEn: 'Changa',
    cssFamily: '"Changa", "IBM Plex Sans Arabic", sans-serif',
    category: 'ar',
    sampleAr: 'ملصقات وعروض سريعة',
    sampleEn: 'Poster Display',
    tags: ['عربي', 'تشانجا', 'اعلان', 'سميك', 'changa', 'display', 'poster'],
  },
  {
    id: 'almarai',
    nameAr: 'المراعي — تجاري',
    nameEn: 'Almarai',
    cssFamily: '"Almarai", "IBM Plex Sans Arabic", sans-serif',
    category: 'ar',
    sampleAr: 'متاجر ومنصات تواصل',
    sampleEn: 'Storefront Clean',
    tags: ['عربي', 'المراعي', 'متجر', 'عروض', 'almarai', 'ecommerce'],
  },
  {
    id: 'amiri',
    nameAr: 'أميري — تراثي فخم',
    nameEn: 'Amiri',
    cssFamily: '"Amiri", Georgia, serif',
    category: 'serif',
    sampleAr: 'خط نسخ كلاسيكي رفيع',
    sampleEn: 'Classic Arabic Serif',
    tags: ['عربي', 'أميري', 'كلاسيكي', 'اقتباس', 'شعر', 'نسخ', 'amiri', 'serif', 'classic'],
  },
  {
    id: 'plus-jakarta',
    nameAr: 'جاكارتا بلس',
    nameEn: 'Plus Jakarta Sans',
    cssFamily: '"Plus Jakarta Sans", "Inter", sans-serif',
    category: 'en',
    sampleAr: 'إنجليزي حديث',
    sampleEn: 'Crisp UI & Cards',
    tags: ['english', 'sans', 'modern', 'jakarta', 'انجليزي'],
  },
  {
    id: 'inter',
    nameAr: 'إنتر — واجهات',
    nameEn: 'Inter',
    cssFamily: '"Inter", "Plus Jakarta Sans", sans-serif',
    category: 'en',
    sampleAr: 'إنجليزي احترافي',
    sampleEn: 'Clean Geometric',
    tags: ['english', 'inter', 'sans', 'tech', 'انجليزي'],
  },
  {
    id: 'oswald',
    nameAr: 'أوزوالد — مصغرات يوتيوب',
    nameEn: 'Oswald',
    cssFamily: '"Oswald", Impact, sans-serif',
    category: 'en',
    sampleAr: 'عناوين مكثفة',
    sampleEn: 'THUMBNAIL IMPACT',
    tags: ['english', 'oswald', 'youtube', 'thumbnail', 'bold', 'condensed'],
  },
  {
    id: 'playfair',
    nameAr: 'بلاي فير — فاخر',
    nameEn: 'Playfair Display',
    cssFamily: '"Playfair Display", Georgia, serif',
    category: 'serif',
    sampleAr: 'مجلات وعلامات',
    sampleEn: 'Luxury Editorial',
    tags: ['english', 'serif', 'playfair', 'luxury', 'quote', 'كلاسيكي'],
  },
  {
    id: 'jetbrains-mono',
    nameAr: 'جيت برينز أحادي العرض',
    nameEn: 'JetBrains Mono',
    cssFamily: '"JetBrains Mono", monospace',
    category: 'mono',
    sampleAr: 'أكواد وأرقام',
    sampleEn: 'CODE & SPECS 2026',
    tags: ['mono', 'code', 'tech', 'numbers', 'monospace', 'اكواد'],
  },
];

export function searchDesignFonts(query: string, category: FontCategory = 'all'): DesignFontItem[] {
  const normalized = query.trim().toLowerCase();
  return DESIGN_FONTS.filter((f) => {
    if (category !== 'all' && f.category !== category) return false;
    if (!normalized) return true;
    const haystack = [f.nameAr, f.nameEn, f.id, f.category, ...f.tags].join(' ').toLowerCase();
    return haystack.includes(normalized);
  });
}

export interface StickerPreset {
  kind: StickerKind;
  nameAr: string;
  nameEn: string;
  defaultPrimary: string;
  defaultAccent: string;
  defaultLabel?: string;
}

export const STICKER_PRESETS: StickerPreset[] = [
  { kind: 'badge-sale', nameAr: 'شارة خصم', nameEn: 'Sale Badge', defaultPrimary: '#E11D48', defaultAccent: '#FFFFFF', defaultLabel: 'SALE' },
  { kind: 'badge-new', nameAr: 'شارة جديد', nameEn: 'New Badge', defaultPrimary: '#C209C1', defaultAccent: '#FFFFFF', defaultLabel: 'NEW' },
  { kind: 'verified-check', nameAr: 'شارة توثيق', nameEn: 'Verified', defaultPrimary: '#2563EB', defaultAccent: '#FFFFFF' },
  { kind: 'sparkle-burst', nameAr: 'بريق نجمي', nameEn: 'Sparkle', defaultPrimary: '#F59E0B', defaultAccent: '#FEF08A' },
  { kind: 'heart', nameAr: 'قلب بارز', nameEn: 'Heart', defaultPrimary: '#F43F5E', defaultAccent: '#FECDD3' },
  { kind: 'crown', nameAr: 'تاج VIP', nameEn: 'Crown VIP', defaultPrimary: '#EAB308', defaultAccent: '#FEF08A' },
  { kind: 'megaphone', nameAr: 'إعلان هام', nameEn: 'Announce', defaultPrimary: '#8B5CF6', defaultAccent: '#FFFFFF' },
  { kind: 'price-tag', nameAr: 'بطاقة سعر', nameEn: 'Price Tag', defaultPrimary: '#10B981', defaultAccent: '#FFFFFF', defaultLabel: '-30%' },
];

export interface SocialCanvasPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  width: number;
  height: number;
}

export const SOCIAL_CANVAS_PRESETS: SocialCanvasPreset[] = [
  { id: 'ig-square', nameAr: 'منشور إنستقرام 1:1', nameEn: 'Instagram Post', width: 1080, height: 1080 },
  { id: 'ig-portrait', nameAr: 'منشور طولي 4:5', nameEn: 'Instagram 4:5', width: 1080, height: 1350 },
  { id: 'story-9-16', nameAr: 'ستوري / ريلز 9:16', nameEn: 'Story / Reels', width: 1080, height: 1920 },
  { id: 'yt-thumb', nameAr: 'صورة مصغرة يوتيوب', nameEn: 'YouTube Thumb', width: 1280, height: 720 },
  { id: 'x-header', nameAr: 'غلاف X / تويتر', nameEn: 'X / Header', width: 1500, height: 500 },
  { id: 'fb-cover', nameAr: 'غلاف فيسبوك / لينكدإن', nameEn: 'Social Cover', width: 1640, height: 924 },
];

export type TemplateCategory = 'social' | 'promo' | 'youtube' | 'quote';

export interface DesignTemplate {
  id: string;
  category: TemplateCategory;
  nameAr: string;
  nameEn: string;
  subtitleAr: string;
  subtitleEn: string;
  width: number;
  height: number;
  background: CanvasBackgroundConfig;
  buildElements: (hasUserImage: boolean) => CanvasElement[];
}

function makeTemplateShape(
  id: string,
  shapeKind: ShapeDesignElement['shapeKind'],
  nameAr: string,
  nameEn: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fillColor: string,
  strokeColor: string,
  strokeWidth: number,
  cornerRadius: number,
  zIndex: number,
  opacity = 1
): ShapeDesignElement {
  return {
    id,
    type: 'shape',
    nameAr,
    nameEn,
    x,
    y,
    width,
    height,
    rotation: 0,
    flipH: false,
    flipV: false,
    aspectLocked: false,
    visible: true,
    locked: false,
    opacity,
    zIndex,
    groupId: null,
    shapeKind,
    fillColor,
    strokeColor,
    strokeWidth,
    cornerRadius,
  };
}

function makeTemplateText(
  id: string,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fontSize: number,
  color: string,
  fontFamily: string,
  zIndex: number,
  opts?: { bold?: boolean; shadow?: boolean; bgColor?: string | null; rotation?: number }
): TextDesignElement {
  return {
    id,
    type: 'text',
    nameAr: text.slice(0, 18),
    nameEn: text.slice(0, 18),
    x,
    y,
    width,
    height,
    rotation: opts?.rotation ?? 0,
    flipH: false,
    flipV: false,
    aspectLocked: true,
    visible: true,
    locked: false,
    opacity: 1,
    zIndex,
    groupId: null,
    text,
    fontSize,
    fontFamily,
    color,
    bold: opts?.bold ?? true,
    shadow: opts?.shadow ?? false,
    bgColor: opts?.bgColor ?? null,
  };
}

function makeTemplateSticker(
  id: string,
  stickerKind: StickerKind,
  nameAr: string,
  nameEn: string,
  x: number,
  y: number,
  size: number,
  primaryColor: string,
  accentColor: string,
  zIndex: number,
  label?: string,
  rotation = 0
): StickerDesignElement {
  return {
    id,
    type: 'sticker',
    nameAr,
    nameEn,
    x,
    y,
    width: size,
    height: size,
    rotation,
    flipH: false,
    flipV: false,
    aspectLocked: true,
    visible: true,
    locked: false,
    opacity: 1,
    zIndex,
    groupId: null,
    stickerKind,
    primaryColor,
    accentColor,
    label,
  };
}

export const DESIGN_TEMPLATES: DesignTemplate[] = [
  {
    id: 'product-promo-square',
    category: 'promo',
    nameAr: 'بطاقة عرض منتج 1:1',
    nameEn: 'Product Promo Square',
    subtitleAr: 'مناسب للمتاجر وإنستقرام',
    subtitleEn: 'Storefront & Instagram 1080×1080',
    width: 1080,
    height: 1080,
    background: {
      mode: 'linear-gradient',
      color: '#190524',
      gradientStart: '#17041F',
      gradientEnd: '#57076E',
      gradientAngle: 135,
    },
    buildElements: () => [
      makeTemplateShape('tpl-ring-1', 'circle', 'هالة خلفية', 'Accent Halo', 140, 140, 800, 800, 'rgba(255, 71, 255, 0.14)', '#FF47FF', 3, 0, 1),
      makeTemplateShape('tpl-card-1', 'rect', 'بطاقة سفلية', 'Footer Band', 70, 760, 940, 240, 'rgba(10, 10, 14, 0.84)', '#C209C1', 3, 28, 2),
      makeTemplateText('tpl-title-1', 'عرض الإصدار الخاص', 130, 795, 820, 88, 62, '#FFFFFF', '"Cairo", "IBM Plex Sans Arabic", sans-serif', 3, { shadow: true }),
      makeTemplateText('tpl-sub-1', 'توصيل فوري · ضمان سنتين · اطلب الآن', 150, 895, 780, 56, 34, '#E8C5F5', '"Tajawal", "IBM Plex Sans Arabic", sans-serif', 4, { bold: false }),
      makeTemplateSticker('tpl-stk-1', 'badge-sale', 'شارة خصم', 'Sale Badge', 800, 90, 190, '#E11D48', '#FFFFFF', 5, '-35%', -10),
    ],
  },
  {
    id: 'yt-bold-thumbnail',
    category: 'youtube',
    nameAr: 'صورة مصغرة يوتيوب 16:9',
    nameEn: 'YouTube Bold Thumbnail',
    subtitleAr: 'عنوان بارز عالي التباين 1280×720',
    subtitleEn: 'High-contrast 1280×720 cover',
    width: 1280,
    height: 720,
    background: {
      mode: 'linear-gradient',
      color: '#0F172A',
      gradientStart: '#090D16',
      gradientEnd: '#1E293B',
      gradientAngle: 115,
    },
    buildElements: () => [
      makeTemplateShape('tpl-yt-bar', 'rect', 'شريط جانبي', 'Accent Bar', 56, 84, 24, 552, '#FF47FF', '#FFFFFF', 0, 12, 1),
      makeTemplateShape('tpl-yt-pill', 'badge', 'شارة الحلقة', 'Episode Badge', 110, 96, 310, 66, '#C209C1', '#FFFFFF', 2, 16, 2),
      makeTemplateText('tpl-yt-tag', 'الدليل الكامل 2026', 120, 102, 290, 54, 30, '#FFFFFF', '"Cairo", "IBM Plex Sans Arabic", sans-serif', 3),
      makeTemplateText('tpl-yt-h1', 'أسرار التحرير السريع', 108, 210, 860, 128, 86, '#FFFFFF', '"Changa", "IBM Plex Sans Arabic", sans-serif', 4, { shadow: true }),
      makeTemplateText('tpl-yt-h2', 'خطوة بخطوة للمحترفين', 108, 356, 760, 96, 56, '#FDE047', '"Cairo", "IBM Plex Sans Arabic", sans-serif', 5, { bgColor: 'rgba(10,10,14,0.72)' }),
      makeTemplateShape('tpl-yt-arrow', 'arrow', 'سهم توجيه', 'Pointer Arrow', 940, 440, 240, 130, '#FF47FF', '#FFFFFF', 4, 0, 6),
      makeTemplateSticker('tpl-yt-stk', 'sparkle-burst', 'بريق', 'Sparkle', 1040, 96, 150, '#F59E0B', '#FEF08A', 7),
    ],
  },
  {
    id: 'story-vertical-launch',
    category: 'social',
    nameAr: 'ستوري إعلانية عمودية 9:16',
    nameEn: 'Vertical Story Launch',
    subtitleAr: 'تصميم ريلز وإنستقرام ستوري 1080×1920',
    subtitleEn: 'Reels & Story 1080×1920',
    width: 1080,
    height: 1920,
    background: {
      mode: 'linear-gradient',
      color: '#30023F',
      gradientStart: '#0B0A14',
      gradientEnd: '#680580',
      gradientAngle: 165,
    },
    buildElements: () => [
      makeTemplateShape('tpl-st-frame', 'rect', 'إطار داخلي', 'Inner Card', 72, 110, 936, 1700, 'rgba(255,255,255,0.05)', 'rgba(255,255,255,0.28)', 3, 44, 1),
      makeTemplateSticker('tpl-st-new', 'badge-new', 'جديد', 'New', 440, 175, 200, '#C209C1', '#FFFFFF', 2, 'NEW'),
      makeTemplateText('tpl-st-h1', 'تشكيلة الموسم الجديد', 120, 440, 840, 140, 78, '#FFFFFF', '"Cairo", "IBM Plex Sans Arabic", sans-serif', 3, { shadow: true }),
      makeTemplateText('tpl-st-cta', 'اسحب للأعلى للاستكشاف', 180, 1560, 720, 92, 42, '#FFFFFF', '"Almarai", "IBM Plex Sans Arabic", sans-serif', 4, { bgColor: '#C209C1' }),
    ],
  },
  {
    id: 'quote-minimal-editorial',
    category: 'quote',
    nameAr: 'بطاقة اقتباس أنيقة 4:5',
    nameEn: 'Editorial Quote Card',
    subtitleAr: 'بخط أميري أو بلاي فير الكلاسيكي',
    subtitleEn: 'Classic serif typography card',
    width: 1080,
    height: 1350,
    background: {
      mode: 'linear-gradient',
      color: '#F5F3F7',
      gradientStart: '#FAF8FC',
      gradientEnd: '#E7DFEE',
      gradientAngle: 150,
    },
    buildElements: () => [
      makeTemplateShape('tpl-qt-border', 'rect', 'إطار كلاسيكي', 'Classic Border', 68, 68, 944, 1214, 'transparent', '#49045F', 4, 24, 1),
      makeTemplateShape('tpl-qt-line', 'line', 'خط فاصل', 'Divider Line', 340, 320, 400, 8, '#C209C1', '#C209C1', 0, 4, 2),
      makeTemplateText('tpl-qt-body', 'الجودة ليست مصادفة، بل نتيجة عناية بالتفاصيل.', 120, 450, 840, 340, 68, '#190524', '"Amiri", Georgia, serif', 3, { bold: true }),
      makeTemplateText('tpl-qt-author', 'Image Solutions Studio', 240, 1080, 600, 70, 34, '#6E5A7A', '"Playfair Display", Georgia, serif', 4, { bold: false }),
      makeTemplateSticker('tpl-qt-crown', 'crown', 'تاج', 'Crown', 475, 160, 130, '#C209C1', '#FF47FF', 5),
    ],
  },
  {
    id: 'x-brand-header',
    category: 'social',
    nameAr: 'غلاف هوية ويب وسوشيال',
    nameEn: 'Brand Social Header',
    subtitleAr: 'مقاس 1500×500 لمنصة X ولينكدإن',
    subtitleEn: 'Widescreen 1500×500 cover',
    width: 1500,
    height: 500,
    background: {
      mode: 'linear-gradient',
      color: '#0A0A0C',
      gradientStart: '#0D0B14',
      gradientEnd: '#49045F',
      gradientAngle: 95,
    },
    buildElements: () => [
      makeTemplateShape('tpl-xh-hex', 'hexagon', 'سداسي هندسي', 'Hex Accent', 1120, 70, 320, 320, 'rgba(194, 9, 193, 0.25)', '#FF47FF', 4, 0, 1),
      makeTemplateText('tpl-xh-title', 'حلول إبداعية متكاملة', 90, 135, 920, 110, 72, '#FFFFFF', '"Cairo", "IBM Plex Sans Arabic", sans-serif', 2, { shadow: true }),
      makeTemplateText('tpl-xh-sub', 'معالجة الصور · التصميم · أدوات الإنتاجية', 90, 275, 860, 66, 36, '#E4D8EC', '"IBM Plex Sans Arabic", sans-serif', 3, { bold: false }),
      makeTemplateSticker('tpl-xh-ver', 'verified-check', 'موثق', 'Verified', 1225, 175, 110, '#3B82F6', '#FFFFFF', 4),
    ],
  },
];
