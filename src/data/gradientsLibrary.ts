export type GradientType = 'linear' | 'radial' | 'conic';

export type GradientCategoryId = 'all' | 'sunset' | 'ocean' | 'neon' | 'violet' | 'pastel' | 'dark';

export interface CuratedGradientStop {
  hex: string;
  position: number; // 0..100
  opacity: number; // 0..100
}

export interface CuratedGradient {
  id: string;
  category: Exclude<GradientCategoryId, 'all'>;
  nameAr: string;
  nameEn: string;
  type: GradientType;
  angle: number;
  stops: CuratedGradientStop[];
}

export const GRADIENT_CATEGORIES: Array<{
  id: GradientCategoryId;
  ar: string;
  en: string;
}> = [
  { id: 'all', ar: 'الكل (36)', en: 'All (36)' },
  { id: 'sunset', ar: 'غروب', en: 'Sunset' },
  { id: 'ocean', ar: 'محيط', en: 'Ocean' },
  { id: 'neon', ar: 'نيون', en: 'Neon' },
  { id: 'violet', ar: 'بنفسجي', en: 'Violet' },
  { id: 'pastel', ar: 'باستيل', en: 'Pastel' },
  { id: 'dark', ar: 'داكنة', en: 'Dark' },
];

/**
 * 36 unique, handcrafted gradients (6 per category) across Linear, Radial, and Conic types.
 */
export const CURATED_GRADIENTS: CuratedGradient[] = [
  // Sunset (6)
  { id: 'sunset-01', category: 'sunset', nameAr: 'شفق الصحراء', nameEn: 'Desert Dusk', type: 'linear', angle: 135, stops: [{ hex: '#FF512F', position: 0, opacity: 100 }, { hex: '#F09819', position: 100, opacity: 100 }] },
  { id: 'sunset-02', category: 'sunset', nameAr: 'غروب المرجان', nameEn: 'Coral Horizon', type: 'linear', angle: 120, stops: [{ hex: '#FF6B6B', position: 0, opacity: 100 }, { hex: '#FFA94D', position: 52, opacity: 100 }, { hex: '#FFE066', position: 100, opacity: 100 }] },
  { id: 'sunset-03', category: 'sunset', nameAr: 'لهب الأفق', nameEn: 'Horizon Flame', type: 'linear', angle: 45, stops: [{ hex: '#C31432', position: 0, opacity: 100 }, { hex: '#F37335', position: 60, opacity: 100 }, { hex: '#FDC830', position: 100, opacity: 100 }] },
  { id: 'sunset-04', category: 'sunset', nameAr: 'خوخ دافئ', nameEn: 'Warm Apricot', type: 'linear', angle: 160, stops: [{ hex: '#FF9A8B', position: 0, opacity: 100 }, { hex: '#FF6A88', position: 55, opacity: 100 }, { hex: '#FF99AC', position: 100, opacity: 100 }] },
  { id: 'sunset-05', category: 'sunset', nameAr: 'هالة الشمس', nameEn: 'Solar Flare', type: 'radial', angle: 90, stops: [{ hex: '#FDE047', position: 0, opacity: 100 }, { hex: '#F97316', position: 55, opacity: 100 }, { hex: '#7C2D12', position: 100, opacity: 100 }] },
  { id: 'sunset-06', category: 'sunset', nameAr: 'ذهب المساء', nameEn: 'Amber Twilight', type: 'linear', angle: 140, stops: [{ hex: '#4A0E4E', position: 0, opacity: 100 }, { hex: '#C84B31', position: 55, opacity: 100 }, { hex: '#ECDBBA', position: 100, opacity: 100 }] },

  // Ocean (6)
  { id: 'ocean-01', category: 'ocean', nameAr: 'أمواج السماء', nameEn: 'Azure Wave', type: 'linear', angle: 135, stops: [{ hex: '#0284C7', position: 0, opacity: 100 }, { hex: '#06B6D4', position: 50, opacity: 100 }, { hex: '#67E8F9', position: 100, opacity: 100 }] },
  { id: 'ocean-02', category: 'ocean', nameAr: 'أعماق المحيط', nameEn: 'Abyssal Deep', type: 'linear', angle: 180, stops: [{ hex: '#0F172A', position: 0, opacity: 100 }, { hex: '#0369A1', position: 58, opacity: 100 }, { hex: '#38BDF8', position: 100, opacity: 100 }] },
  { id: 'ocean-03', category: 'ocean', nameAr: 'بحيرة زمردية', nameEn: 'Emerald Lagoon', type: 'linear', angle: 110, stops: [{ hex: '#0F766E', position: 0, opacity: 100 }, { hex: '#14B8A6', position: 50, opacity: 100 }, { hex: '#5EEAD4', position: 100, opacity: 100 }] },
  { id: 'ocean-04', category: 'ocean', nameAr: 'مد القطب', nameEn: 'Arctic Current', type: 'linear', angle: 145, stops: [{ hex: '#1D4ED8', position: 0, opacity: 100 }, { hex: '#0EA5E9', position: 55, opacity: 100 }, { hex: '#CCFBF1', position: 100, opacity: 100 }] },
  { id: 'ocean-05', category: 'ocean', nameAr: 'مرجان الفيروز', nameEn: 'Turquoise Reef', type: 'radial', angle: 90, stops: [{ hex: '#99F6E4', position: 0, opacity: 100 }, { hex: '#0891B2', position: 55, opacity: 100 }, { hex: '#0C4A6E', position: 100, opacity: 100 }] },
  { id: 'ocean-06', category: 'ocean', nameAr: 'شاطئ السافير', nameEn: 'Sapphire Cove', type: 'linear', angle: 90, stops: [{ hex: '#0052D4', position: 0, opacity: 100 }, { hex: '#4364F7', position: 50, opacity: 100 }, { hex: '#6FB1FC', position: 100, opacity: 100 }] },

  // Neon (6)
  { id: 'neon-01', category: 'neon', nameAr: 'نبض السايبر', nameEn: 'Cyber Pulse', type: 'linear', angle: 135, stops: [{ hex: '#FF007F', position: 0, opacity: 100 }, { hex: '#7928CA', position: 50, opacity: 100 }, { hex: '#00F5D4', position: 100, opacity: 100 }] },
  { id: 'neon-02', category: 'neon', nameAr: 'ليزر سماوي', nameEn: 'Laser Cyan', type: 'linear', angle: 120, stops: [{ hex: '#00F5A0', position: 0, opacity: 100 }, { hex: '#00D9F5', position: 100, opacity: 100 }] },
  { id: 'neon-03', category: 'neon', nameAr: 'طيف البلازما', nameEn: 'Plasma Spectrum', type: 'conic', angle: 45, stops: [{ hex: '#00F5D4', position: 0, opacity: 100 }, { hex: '#8B5CF6', position: 35, opacity: 100 }, { hex: '#FF007F', position: 70, opacity: 100 }, { hex: '#00F5D4', position: 100, opacity: 100 }] },
  { id: 'neon-04', category: 'neon', nameAr: 'توهج أركيد', nameEn: 'Arcade Glow', type: 'linear', angle: 100, stops: [{ hex: '#F72585', position: 0, opacity: 100 }, { hex: '#7209B7', position: 48, opacity: 100 }, { hex: '#4CC9F0', position: 100, opacity: 100 }] },
  { id: 'neon-05', category: 'neon', nameAr: 'كهرباء الليمون', nameEn: 'Electric Lime', type: 'linear', angle: 130, stops: [{ hex: '#39FF14', position: 0, opacity: 100 }, { hex: '#00C2FF', position: 55, opacity: 100 }, { hex: '#5E17EB', position: 100, opacity: 100 }] },
  { id: 'neon-06', category: 'neon', nameAr: 'فلاش الماجنتا', nameEn: 'Magenta Flash', type: 'conic', angle: 180, stops: [{ hex: '#FF3366', position: 0, opacity: 100 }, { hex: '#FFCC00', position: 33, opacity: 100 }, { hex: '#00E5FF', position: 66, opacity: 100 }, { hex: '#FF3366', position: 100, opacity: 100 }] },

  // Violet (6)
  { id: 'violet-01', category: 'violet', nameAr: 'أوركيد ملكي', nameEn: 'Royal Orchid', type: 'linear', angle: 135, stops: [{ hex: '#4C1D95', position: 0, opacity: 100 }, { hex: '#9333EA', position: 52, opacity: 100 }, { hex: '#E879F9', position: 100, opacity: 100 }] },
  { id: 'violet-02', category: 'violet', nameAr: 'جمشت ناعم', nameEn: 'Velvet Amethyst', type: 'linear', angle: 145, stops: [{ hex: '#6F0DC0', position: 0, opacity: 100 }, { hex: '#CD27E5', position: 100, opacity: 100 }] },
  { id: 'violet-03', category: 'violet', nameAr: 'سديم النيلي', nameEn: 'Indigo Nebula', type: 'radial', angle: 90, stops: [{ hex: '#C084FC', position: 0, opacity: 100 }, { hex: '#6366F1', position: 48, opacity: 100 }, { hex: '#1E1B4B', position: 100, opacity: 100 }] },
  { id: 'violet-04', category: 'violet', nameAr: 'ضوء الفجر', nameEn: 'Violet Dawn', type: 'linear', angle: 120, stops: [{ hex: '#3B0764', position: 0, opacity: 100 }, { hex: '#7C3AED', position: 50, opacity: 100 }, { hex: '#22D3EE', position: 100, opacity: 100 }] },
  { id: 'violet-05', category: 'violet', nameAr: 'برقوقي فاخر', nameEn: 'Imperial Plum', type: 'linear', angle: 155, stops: [{ hex: '#2E1065', position: 0, opacity: 100 }, { hex: '#86198F', position: 55, opacity: 100 }, { hex: '#F472B6', position: 100, opacity: 100 }] },
  { id: 'violet-06', category: 'violet', nameAr: 'دوامة البنفسج', nameEn: 'Ultraviolet Swirl', type: 'conic', angle: 0, stops: [{ hex: '#6D28D9', position: 0, opacity: 100 }, { hex: '#DB2777', position: 50, opacity: 100 }, { hex: '#6D28D9', position: 100, opacity: 100 }] },

  // Pastel (6)
  { id: 'pastel-01', category: 'pastel', nameAr: 'غيمة القطن', nameEn: 'Cotton Cloud', type: 'linear', angle: 135, stops: [{ hex: '#FBCFE8', position: 0, opacity: 100 }, { hex: '#DDD6FE', position: 50, opacity: 100 }, { hex: '#BAE6FD', position: 100, opacity: 100 }] },
  { id: 'pastel-02', category: 'pastel', nameAr: 'نعناع وليمون', nameEn: 'Mint Lemonade', type: 'linear', angle: 120, stops: [{ hex: '#D1FAE5', position: 0, opacity: 100 }, { hex: '#FEF3C7', position: 100, opacity: 100 }] },
  { id: 'pastel-03', category: 'pastel', nameAr: 'ندى الورد', nameEn: 'Rosewater Mist', type: 'linear', angle: 160, stops: [{ hex: '#FFE4E6', position: 0, opacity: 100 }, { hex: '#F5D0FE', position: 55, opacity: 100 }, { hex: '#E0E7FF', position: 100, opacity: 100 }] },
  { id: 'pastel-04', category: 'pastel', nameAr: 'صباح الخوخ', nameEn: 'Peach Sorbet', type: 'linear', angle: 90, stops: [{ hex: '#FFEDD5', position: 0, opacity: 100 }, { hex: '#FECDD3', position: 50, opacity: 100 }, { hex: '#FBCFE8', position: 100, opacity: 100 }] },
  { id: 'pastel-05', category: 'pastel', nameAr: 'شروق اللؤلؤ', nameEn: 'Pearl Bloom', type: 'radial', angle: 90, stops: [{ hex: '#FFFFFF', position: 0, opacity: 100 }, { hex: '#E9D5FF', position: 55, opacity: 100 }, { hex: '#CFFAFE', position: 100, opacity: 100 }] },
  { id: 'pastel-06', category: 'pastel', nameAr: 'نسيم اللافندر', nameEn: 'Soft Lavender', type: 'linear', angle: 140, stops: [{ hex: '#C7D2FE', position: 0, opacity: 100 }, { hex: '#E0C3FC', position: 50, opacity: 100 }, { hex: '#FDE68A', position: 100, opacity: 100 }] },

  // Dark (6)
  { id: 'dark-01', category: 'dark', nameAr: 'مخمل منتصف الليل', nameEn: 'Midnight Velvet', type: 'linear', angle: 160, stops: [{ hex: '#09090B', position: 0, opacity: 100 }, { hex: '#271336', position: 55, opacity: 100 }, { hex: '#0C0A18', position: 100, opacity: 100 }] },
  { id: 'dark-02', category: 'dark', nameAr: 'كربون عميق', nameEn: 'Deep Carbon', type: 'linear', angle: 135, stops: [{ hex: '#0D1117', position: 0, opacity: 100 }, { hex: '#1F2937', position: 50, opacity: 100 }, { hex: '#111827', position: 100, opacity: 100 }] },
  { id: 'dark-03', category: 'dark', nameAr: 'فحم وذهب', nameEn: 'Obsidian Ember', type: 'linear', angle: 145, stops: [{ hex: '#0A0A0A', position: 0, opacity: 100 }, { hex: '#3B2314', position: 55, opacity: 100 }, { hex: '#1C1917', position: 100, opacity: 100 }] },
  { id: 'dark-04', category: 'dark', nameAr: 'بترول ليلي', nameEn: 'Noir Petrol', type: 'radial', angle: 90, stops: [{ hex: '#134E4A', position: 0, opacity: 100 }, { hex: '#0F172A', position: 58, opacity: 100 }, { hex: '#020617', position: 100, opacity: 100 }] },
  { id: 'dark-05', category: 'dark', nameAr: 'ظلام الياقوت', nameEn: 'Crimson Shadow', type: 'linear', angle: 125, stops: [{ hex: '#0F070A', position: 0, opacity: 100 }, { hex: '#4C0519', position: 50, opacity: 100 }, { hex: '#18181B', position: 100, opacity: 100 }] },
  { id: 'dark-06', category: 'dark', nameAr: 'ليلة الفضاء', nameEn: 'Cosmic Slate', type: 'conic', angle: 120, stops: [{ hex: '#020617', position: 0, opacity: 100 }, { hex: '#1E1B4B', position: 38, opacity: 100 }, { hex: '#0F172A', position: 72, opacity: 100 }, { hex: '#020617', position: 100, opacity: 100 }] },
];
