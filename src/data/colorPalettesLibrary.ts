export type PaletteCategoryId = 'all' | 'modern' | 'pastel' | 'neon' | 'dark' | 'nature' | 'brand';

export interface CuratedPalette {
  id: string;
  category: Exclude<PaletteCategoryId, 'all' | 'brand'>;
  nameAr: string;
  nameEn: string;
  colors: [string, string, string, string, string];
  isBrand?: boolean;
}

export const PALETTE_CATEGORIES: Array<{
  id: PaletteCategoryId;
  ar: string;
  en: string;
}> = [
  { id: 'all', ar: 'الكل (40)', en: 'All (40)' },
  { id: 'modern', ar: 'عصرية', en: 'Modern' },
  { id: 'pastel', ar: 'باستيل', en: 'Pastel' },
  { id: 'neon', ar: 'نيون', en: 'Neon' },
  { id: 'dark', ar: 'داكنة', en: 'Dark' },
  { id: 'nature', ar: 'طبيعة', en: 'Nature' },
  { id: 'brand', ar: 'هوية تجارية', en: 'Brand' },
];

/**
 * 40 unique, hand-crafted 5-color palettes (8 per category) with zero duplicates.
 */
export const CURATED_PALETTES: CuratedPalette[] = [
  // Modern (8)
  { id: 'modern-01', category: 'modern', nameAr: 'أفق الكوبالت', nameEn: 'Cobalt Horizon', colors: ['#0F172A', '#1D4ED8', '#38BDF8', '#E0F2FE', '#F8FAFC'], isBrand: true },
  { id: 'modern-02', category: 'modern', nameAr: 'استوديو المرجان', nameEn: 'Coral Studio', colors: ['#1F2937', '#FF6B6B', '#FFD166', '#06D6A0', '#FFF8F0'], isBrand: true },
  { id: 'modern-03', category: 'modern', nameAr: 'إسكندنافيا الدافئة', nameEn: 'Warm Nordic', colors: ['#2B2D42', '#8D99AE', '#EDF2F4', '#D97757', '#3D405B'] },
  { id: 'modern-04', category: 'modern', nameAr: 'تقنية البنفسج', nameEn: 'Violet SaaS', colors: ['#1E1B4B', '#6D28D9', '#A855F7', '#22D3EE', '#F5F3FF'], isBrand: true },
  { id: 'modern-05', category: 'modern', nameAr: 'تيراكوتا حضرية', nameEn: 'Urban Terracotta', colors: ['#264653', '#2A9D8F', '#E9C46A', '#F4A261', '#E76F51'] },
  { id: 'modern-06', category: 'modern', nameAr: 'حداثة الزمرد', nameEn: 'Emerald Modern', colors: ['#064E3B', '#059669', '#34D399', '#A7F3D0', '#F0FDF4'], isBrand: true },
  { id: 'modern-07', category: 'modern', nameAr: 'جرافيت وكهرمان', nameEn: 'Graphite Amber', colors: ['#18181B', '#3F3F46', '#F59E0B', '#FDE68A', '#FAFAFA'], isBrand: true },
  { id: 'modern-08', category: 'modern', nameAr: 'بحر السافير', nameEn: 'Sapphire Tide', colors: ['#102A43', '#243B53', '#0077B6', '#00B4D8', '#CAF0F8'], isBrand: true },

  // Pastel (8)
  { id: 'pastel-01', category: 'pastel', nameAr: 'صباح اللافندر', nameEn: 'Lavender Morning', colors: ['#E0C3FC', '#C7D2FE', '#FBCFE8', '#FEF3C7', '#F5F3FF'] },
  { id: 'pastel-02', category: 'pastel', nameAr: 'نسيم الخوخ', nameEn: 'Peach Breeze', colors: ['#FFCAD4', '#F4ACB7', '#FFE5D9', '#D8E2DC', '#9D8189'] },
  { id: 'pastel-03', category: 'pastel', nameAr: 'حلوى النعناع', nameEn: 'Mint Sorbet', colors: ['#B5EAD7', '#C7CEEA', '#E2F0CB', '#FFDAC1', '#FFB7B2'] },
  { id: 'pastel-04', category: 'pastel', nameAr: 'سحابة الربيع', nameEn: 'Spring Cloud', colors: ['#A8DADC', '#F1FAEE', '#FFD6E0', '#FFF1C1', '#CDB4DB'] },
  { id: 'pastel-05', category: 'pastel', nameAr: 'فانيليا الورد', nameEn: 'Rose Vanilla', colors: ['#F9DCC4', '#FEC89A', '#FCD5CE', '#FAE1DD', '#D8B4E2'] },
  { id: 'pastel-06', category: 'pastel', nameAr: 'شاطئ السماء', nameEn: 'Sky Sherbet', colors: ['#BDE0FE', '#A2D2FF', '#FFAFCC', '#FFC8DD', '#E0FBFC'] },
  { id: 'pastel-07', category: 'pastel', nameAr: 'فستق كريمي', nameEn: 'Pistachio Cream', colors: ['#DDE5B6', '#ADC178', '#F0EAD2', '#F3D5B5', '#D4A373'] },
  { id: 'pastel-08', category: 'pastel', nameAr: 'حلم الماكرون', nameEn: 'Macaron Dream', colors: ['#FDE2E4', '#E2ECE9', '#DFE7FD', '#FFF1E6', '#BEE1E6'] },

  // Neon (8)
  { id: 'neon-01', category: 'neon', nameAr: 'سايبربانك ليلي', nameEn: 'Cyberpunk Pulse', colors: ['#0B0014', '#FF007F', '#8B5CF6', '#00F5D4', '#FEE440'] },
  { id: 'neon-02', category: 'neon', nameAr: 'إلكترون أزرق', nameEn: 'Electric Synth', colors: ['#090422', '#3A0CA3', '#4361EE', '#4CC9F0', '#F72585'] },
  { id: 'neon-03', category: 'neon', nameAr: 'ليزر الليمون', nameEn: 'Acid Lime', colors: ['#0A0F0D', '#00FF87', '#60EFFF', '#B8F2E6', '#FF3366'] },
  { id: 'neon-04', category: 'neon', nameAr: 'موجة الغروب الرقمية', nameEn: 'Vaporwave Glow', colors: ['#120458', '#7A04EB', '#FE75FE', '#FF124F', '#00E5FF'] },
  { id: 'neon-05', category: 'neon', nameAr: 'طاقة الماجنتا', nameEn: 'Hyper Magenta', colors: ['#11001C', '#6A00F4', '#E500A4', '#FF8FA3', '#00BBF9'] },
  { id: 'neon-06', category: 'neon', nameAr: 'رادار النيون', nameEn: 'Laser Grid', colors: ['#070D14', '#00F0FF', '#39FF14', '#FFEA00', '#FF1744'] },
  { id: 'neon-07', category: 'neon', nameAr: 'توهج أركيد', nameEn: 'Arcade Lights', colors: ['#160B2D', '#9B5DE5', '#F15BB5', '#00F5D4', '#FF9E00'] },
  { id: 'neon-08', category: 'neon', nameAr: 'بلازما كهربائية', nameEn: 'Plasma Surge', colors: ['#0C0F1F', '#5E17EB', '#00C2FF', '#FF5400', '#FFD60A'] },

  // Dark (8)
  { id: 'dark-01', category: 'dark', nameAr: 'مخمل الليل', nameEn: 'Midnight Velvet', colors: ['#0A0A0F', '#1A1329', '#3B2859', '#9B5DE5', '#E2D4F0'] },
  { id: 'dark-02', category: 'dark', nameAr: 'أوبسيديان وذهب', nameEn: 'Obsidian Gold', colors: ['#0C0C0C', '#1F1F1F', '#332C1E', '#C8A15A', '#F5E6C4'], isBrand: true },
  { id: 'dark-03', category: 'dark', nameAr: 'غابة الظلام', nameEn: 'Deep Canopy', colors: ['#071412', '#0D2B27', '#194A43', '#3E8E7E', '#B8D8D1'] },
  { id: 'dark-04', category: 'dark', nameAr: 'كربون وتيتانيوم', nameEn: 'Carbon Titanium', colors: ['#0D1117', '#161B22', '#30363D', '#58A6FF', '#C9D1D9'] },
  { id: 'dark-05', category: 'dark', nameAr: 'ياقوت داكن', nameEn: 'Dark Crimson', colors: ['#12080A', '#2D0D14', '#5E1726', '#B22234', '#F3D8DC'] },
  { id: 'dark-06', category: 'dark', nameAr: 'فحم وأزرق بترولي', nameEn: 'Charcoal Petrol', colors: ['#0A1014', '#16242D', '#213B47', '#3E7C94', '#D2E6EE'] },
  { id: 'dark-07', category: 'dark', nameAr: 'نبيذ المساء', nameEn: 'Plum Noir', colors: ['#130B14', '#2A162C', '#512854', '#A64D79', '#F0DCE8'] },
  { id: 'dark-08', category: 'dark', nameAr: 'بركان هادئ', nameEn: 'Basalt Ember', colors: ['#100E0D', '#241E1B', '#4A3728', '#E06D3B', '#F7DFD2'] },

  // Nature (8)
  { id: 'nature-01', category: 'nature', nameAr: 'غابة الصنوبر', nameEn: 'Pine Forest', colors: ['#1B4332', '#2D6A4F', '#40916C', '#74C69D', '#D8F3DC'], isBrand: true },
  { id: 'nature-02', category: 'nature', nameAr: 'رمال الصحراء', nameEn: 'Desert Dunes', colors: ['#5C3D2E', '#9C6644', '#B08968', '#DDB892', '#EDE0D4'] },
  { id: 'nature-03', category: 'nature', nameAr: 'أعماق المحيط', nameEn: 'Ocean Reef', colors: ['#023047', '#0E5A7A', '#219EBC', '#8ECAE6', '#F1FAEE'] },
  { id: 'nature-04', category: 'nature', nameAr: 'خريف القيقب', nameEn: 'Autumn Maple', colors: ['#4A1C16', '#9B2226', '#CA6702', '#EE9B00', '#E9D8A6'] },
  { id: 'nature-05', category: 'nature', nameAr: 'زهور الكرز', nameEn: 'Sakura Meadow', colors: ['#4A5759', '#6B9080', '#F2BAC9', '#F7D6E0', '#FFF0F3'] },
  { id: 'nature-06', category: 'nature', nameAr: 'سافانا الصباح', nameEn: 'Morning Savanna', colors: ['#283618', '#606C38', '#BC6C25', '#DDA15E', '#FEFAE0'] },
  { id: 'nature-07', category: 'nature', nameAr: 'شفق القطب', nameEn: 'Arctic Aurora', colors: ['#0B3954', '#087E8B', '#57CC99', '#A8E6CF', '#E8F7F2'] },
  { id: 'nature-08', category: 'nature', nameAr: 'حقول الزيتون', nameEn: 'Olive Grove', colors: ['#333D29', '#414833', '#656D4A', '#A4AC86', '#C2C5AA'] },
];
