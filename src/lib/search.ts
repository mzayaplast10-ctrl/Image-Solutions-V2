import { TOOLS } from '../registry/tools.ts';
import type { SectionId, ToolDefinition } from '../types/tools.ts';

export interface SearchResultItem {
  tool: ToolDefinition;
  score: number;
  matchedFields: string[];
}

export interface SearchOptions {
  section?: SectionId | 'all';
  category?: string;
  onlyAvailable?: boolean;
  limit?: number;
}

const SYNONYM_GROUPS: string[][] = [
  ['تصغير', 'تقليل', 'تكبير', 'تغيير الحجم', 'ابعاد', 'مقاس', 'مقاسات', 'تعديل الحجم', 'resize', 'scale', 'dimensions', 'size', 'shrink', 'reduce', 'smaller'],
  ['قص', 'اقتطاع', 'تقطيع', 'حذف اطراف', 'قص الصورة', 'crop', 'trim', 'cut'],
  ['تدوير', 'لف', 'قلب', 'عكس', 'مراة', 'rotate', 'flip', 'mirror', 'orientation'],
  ['ضبط', 'سطوع', 'تباين', 'تشبع', 'الوان', 'اضاءة', 'حرارة', 'brightness', 'contrast', 'saturation', 'color', 'exposure'],
  ['فلتر', 'فلاتر', 'تاثير', 'تاثيرات', 'سيبيا', 'فينتاج', 'filter', 'filters', 'effect', 'preset'],
  ['نص', 'كتابة', 'عنوان', 'خط', 'جملة', 'text', 'caption', 'write', 'typography'],
  ['علامة مائية', 'حقوق', 'شعار', 'ختم', 'watermark', 'copyright', 'protect'],
  ['اطار', 'برواز', 'حدود', 'زوايا دائرية', 'frame', 'border', 'rounded'],
  ['ضغط', 'تخفيف', 'تصغير', 'تقليل', 'تخفيض', 'كيلوبايت', 'ميجابايت', 'تقليل الحجم', 'تصغير الحجم', 'compress', 'compression', 'optimize', 'shrink', 'reduce', 'smaller', 'minify', 'lighter', 'tiny'],
  ['تحويل', 'صيغة', 'امتداد', 'محول', 'convert', 'converter', 'format', 'webp', 'png', 'jpg', 'jpeg', 'svg'],
  ['جماعي', 'جماعية', 'متعدد', 'دفعة', 'مجموعة', 'batch', 'bulk', 'multiple', 'zip'],
  ['توليد', 'رسم', 'انشاء صورة', 'ذكاء اصطناعي', 'generate', 'ai', '4k', '2k', '1k', 'nano banana'],
  ['خلفية', 'تفريغ', 'شفاف', 'ازالة الخلفية', 'حذف الخلفية', 'مسح الخلفية', 'background', 'remove bg', 'remove background', 'cutout', 'transparent'],
  ['pdf', 'بي دي اف', 'مستند', 'دمج', 'تقسيم', 'تعديل pdf', 'تحرير pdf', 'merge', 'split', 'combine'],
  ['كلمات', 'حروف', 'عداد', 'ocr', 'استخراج نص', 'word count', 'extract text'],
  ['csv', 'json', 'جدول بيانات', 'bom', 'tsv', 'ملفات بيانات', 'schema'],
  ['markdown', 'md', 'txt', 'html', 'ماركداون', 'نص عادي', 'صفحة ويب'],
  ['بيانات وصفية', 'ميتاداتا', 'بصمة', 'توقيع الملف', 'sha256', 'metadata', 'magic bytes', 'exif', 'mime'],
  ['opendocument', 'odt', 'ods', 'odp', 'libreoffice', 'openoffice', 'اوبن دوكيومنت', 'ليبر اوفيس'],
  ['excel', 'xlsx', 'ods', 'csv', 'اكسل', 'جدول', 'شيت', 'ورقة عمل'],
  ['zip', 'tar', 'tar.gz', 'tgz', 'gzip', 'gz', 'archive', 'ارشيف', 'ضغط ملفات', 'فك الضغط'],
  ['epub', 'ebook', 'كتاب الكتروني', 'epub3', 'epub to pdf', 'markdown to epub'],
  ['xml', 'yaml', 'yml', 'ini', 'env', 'config', 'structured data', 'اعدادات'],
  ['sql', 'mysql', 'postgresql', 'sqlite', 'create table', 'insert into', 'استعلامات', 'قاعدة بيانات', 'جداول sql'],
  ['srt', 'vtt', 'webvtt', 'ass', 'ssa', 'lrc', 'subtitle', 'subtitles', 'ترجمة فيديو', 'مزامنة الترجمة', 'تايم شيفت'],
  ['md5', 'sha256', 'sha512', 'crc32', 'checksum', 'hash', 'split', 'merge', 'binary diff', 'بصمة الملف', 'تجزئة', 'تقسيم الملفات', 'مقارنة ثنائية'],
  ['wcag', 'contrast', 'eyedropper', 'color picker', 'palette', 'hex', 'rgb', 'hsl', 'cmyk', 'تباين الالوان', 'مدقق التباين', 'قطارة', 'منتقي الالوان', 'باليتة', 'اكواد الالوان'],
  ['gradient', 'linear-gradient', 'radial-gradient', 'conic-gradient', 'css gradient', 'تدرج لوني', 'تدرجات', 'تدرجات لونية', 'جريدينت', 'خلفية متدرجة'],
  ['color wheel', 'harmony', 'complementary', 'analogous', 'triadic', 'tetradic', 'split-complementary', 'color psychology', 'color meanings', 'عجلة الالوان', 'دائرة الالوان', 'معاني الالوان', 'سيكولوجية الالوان', 'تناسق لوني'],
  ['oklch', 'rgba', 'hsla', 'color converter', 'tailwind color', 'shades', '50-950', 'محول صيغ الالوان', 'درجات التظليل', 'سلم الالوان'],
  ['mesh gradient', 'glassmorphism', 'frosted glass', 'blur', 'grain', 'noise', 'apple gradient', 'stripe gradient', 'خلفية ميش', 'الزجاج الشفاف', 'بطاقة زجاجية'],
  ['color mixer', 'color blender', 'mix colors', 'ral', 'pantone', 'css named', 'مزج الالوان', 'دمج الالوان', 'اقرب درجة'],
  ['ui theme', 'design system', 'theme generator', 'primary secondary', 'light dark theme', 'ثيم مواقع', 'نظام الوان', 'الوان واجهات'],
  ['color replacer', 'replace color', 'recolor', 'duotone', 'spotify filter', 'تبديل الالوان', 'اعادة تلوين', 'تغيير لون الصورة', 'ديوتون'],
  ['box shadow', 'shadow generator', 'neumorphism', 'soft ui', 'elevation', 'ظلال css', 'مولد الظلال', 'نيومورفيزم', 'ظل متعدد الطبقات'],
  ['svg pattern', 'css pattern', 'background pattern', 'dots', 'stripes', 'hexagons', 'waves', 'grid', 'انماط خلفيات', 'خلفيات هندسية', 'باترن svg', 'خلفية نقاط'],
];

/**
 * Normalizes Arabic and English text purely for search matching without altering displayed strings.
 */
export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    // Remove Arabic diacritics (Tashkeel) and Tatweel
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    // Normalize Alef variants -> ا
    .replace(/[أإآٱ]/g, 'ا')
    // Normalize Alef Maksura -> ي
    .replace(/ى/g, 'ي')
    // Normalize Teh Marbuta -> ه
    .replace(/ة/g, 'ه')
    // Normalize Waw/Yeh Hamza
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    // Replace punctuation with spaces
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(input: string): string[] {
  const norm = normalizeSearchText(input);
  return norm ? norm.split(' ') : [];
}

function expandTokenWithSynonyms(token: string): string[] {
  const expanded = new Set<string>([token]);
  for (const group of SYNONYM_GROUPS) {
    const normalizedGroup = group.map(normalizeSearchText);
    if (normalizedGroup.some((item) => item === token || (token.length >= 3 && item.includes(token)))) {
      for (const item of normalizedGroup) {
        expanded.add(item);
      }
    }
  }
  return Array.from(expanded);
}

function boundedEditDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dp: number[][] = Array.from({ length: rows }, () => new Array(cols).fill(0));
  for (let i = 0; i < rows; i++) dp[i][0] = i;
  for (let j = 0; j < cols; j++) dp[0][j] = j;

  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
    }
  }
  return dp[rows - 1][cols - 1];
}

function matchesWithTolerance(queryTerm: string, haystackWords: string[], haystackFull: string): 'exact' | 'substring' | 'fuzzy' | null {
  if (!queryTerm) return null;
  if (haystackWords.includes(queryTerm)) return 'exact';
  if (haystackFull.includes(queryTerm)) return 'substring';
  if (queryTerm.length >= 4) {
    const maxDist = queryTerm.length >= 7 ? 2 : 1;
    for (const word of haystackWords) {
      if (word.length >= 4 && boundedEditDistance(queryTerm, word) <= maxDist) {
        return 'fuzzy';
      }
    }
  }
  return null;
}

export function searchTools(query: string, options: SearchOptions = {}): SearchResultItem[] {
  const { section = 'all', category = 'all', onlyAvailable = false, limit } = options;

  const filteredPool = TOOLS.filter((tool) => {
    if (section !== 'all' && tool.section !== section) return false;
    if (category !== 'all' && tool.categoryAr !== category && tool.categoryEn !== category) return false;
    if (onlyAvailable && tool.status !== 'available') return false;
    return true;
  });

  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) {
    const sorted = [...filteredPool].sort((a, b) => {
      if (a.status === 'available' && b.status !== 'available') return -1;
      if (a.status !== 'available' && b.status === 'available') return 1;
      return 0;
    });
    const result = sorted.map((tool) => ({ tool, score: tool.status === 'available' ? 10 : 1, matchedFields: [] }));
    return typeof limit === 'number' ? result.slice(0, limit) : result;
  }

  const tokens = tokenize(normalizedQuery);

  const scored: SearchResultItem[] = [];

  for (const tool of filteredPool) {
    const nameArNorm = normalizeSearchText(tool.nameAr);
    const nameEnNorm = normalizeSearchText(tool.nameEn);
    const altNamesNorm = [...tool.altNamesAr, ...tool.altNamesEn].map(normalizeSearchText);
    const shortDescNorm = normalizeSearchText(`${tool.shortDescAr} ${tool.shortDescEn}`);
    const longDescNorm = normalizeSearchText(`${tool.longDescAr} ${tool.longDescEn}`);
    const categoryNorm = normalizeSearchText(`${tool.categoryAr} ${tool.categoryEn}`);
    const keywordsNorm = [...tool.keywords, ...tool.synonyms, ...tool.searchPhrases].map(normalizeSearchText);
    const featuresNorm = normalizeSearchText([...tool.featuresAr, ...tool.featuresEn].join(' '));
    const relatedNorm = normalizeSearchText(tool.relatedToolIds.join(' '));

    const titleWords = [...nameArNorm.split(' '), ...nameEnNorm.split(' ')].filter(Boolean);
    const keywordWords = keywordsNorm.flatMap((k) => k.split(' ')).filter(Boolean);
    const descWords = `${shortDescNorm} ${longDescNorm} ${featuresNorm}`.split(' ').filter(Boolean);

    let score = 0;
    const matchedFields = new Set<string>();

    // Full phrase bonus
    if (nameArNorm === normalizedQuery || nameEnNorm === normalizedQuery) {
      score += 120;
      matchedFields.add('title');
    } else if (nameArNorm.includes(normalizedQuery) || nameEnNorm.includes(normalizedQuery)) {
      score += 75;
      matchedFields.add('title');
    }

    if (altNamesNorm.some((a) => a.includes(normalizedQuery))) {
      score += 60;
      matchedFields.add('altName');
    }

    if (keywordsNorm.some((k) => k.includes(normalizedQuery))) {
      score += 50;
      matchedFields.add('keywords');
    }

    let tokenHits = 0;
    for (const token of tokens) {
      const variants = expandTokenWithSynonyms(token);
      let bestTokenScore = 0;

      for (const variant of variants) {
        const isPrimary = variant === token;
        const multiplier = isPrimary ? 1 : 0.65;

        const titleHit = matchesWithTolerance(variant, titleWords, `${nameArNorm} ${nameEnNorm}`);
        if (titleHit === 'exact') bestTokenScore = Math.max(bestTokenScore, 42 * multiplier);
        else if (titleHit === 'substring') bestTokenScore = Math.max(bestTokenScore, 30 * multiplier);
        else if (titleHit === 'fuzzy') bestTokenScore = Math.max(bestTokenScore, 20 * multiplier);

        if (altNamesNorm.some((a) => a.includes(variant))) {
          bestTokenScore = Math.max(bestTokenScore, 32 * multiplier);
          matchedFields.add('altName');
        }

        const kwHit = matchesWithTolerance(variant, keywordWords, keywordsNorm.join(' '));
        if (kwHit === 'exact') {
          bestTokenScore = Math.max(bestTokenScore, 28 * multiplier);
          matchedFields.add('keywords');
        } else if (kwHit === 'substring') {
          bestTokenScore = Math.max(bestTokenScore, 20 * multiplier);
          matchedFields.add('keywords');
        } else if (kwHit === 'fuzzy') {
          bestTokenScore = Math.max(bestTokenScore, 14 * multiplier);
          matchedFields.add('keywords');
        }

        if (categoryNorm.includes(variant)) {
          bestTokenScore = Math.max(bestTokenScore, 16 * multiplier);
          matchedFields.add('category');
        }

        const descHit = matchesWithTolerance(variant, descWords, `${shortDescNorm} ${longDescNorm}`);
        if (descHit === 'exact' || descHit === 'substring') {
          bestTokenScore = Math.max(bestTokenScore, 14 * multiplier);
          matchedFields.add('description');
        } else if (descHit === 'fuzzy') {
          bestTokenScore = Math.max(bestTokenScore, 9 * multiplier);
          matchedFields.add('description');
        }

        if (relatedNorm.includes(variant)) {
          bestTokenScore = Math.max(bestTokenScore, 8 * multiplier);
          matchedFields.add('related');
        }
      }

      if (bestTokenScore > 0) {
        tokenHits += 1;
        score += bestTokenScore;
      }
    }

    if (score > 0) {
      // Multi-token completeness bonus
      if (tokens.length > 1 && tokenHits === tokens.length) {
        score += 25;
      }
      // Prioritize available tools clearly over upcoming tools
      if (tool.status === 'available') {
        score += 35;
      }
      scored.push({
        tool,
        score,
        matchedFields: Array.from(matchedFields),
      });
    }
  }

  scored.sort((a, b) => {
    if (a.tool.status === 'available' && b.tool.status !== 'available') {
      if (b.score - a.score < 50) return -1;
    }
    if (b.tool.status === 'available' && a.tool.status !== 'available') {
      if (a.score - b.score < 50) return 1;
    }
    return b.score - a.score;
  });

  return typeof limit === 'number' ? scored.slice(0, limit) : scored;
}

export function suggestNearbyTools(section: SectionId | 'all' = 'all', count = 4): ToolDefinition[] {
  return TOOLS.filter((t) => t.status === 'available' && (section === 'all' || t.section === section)).slice(0, count);
}
