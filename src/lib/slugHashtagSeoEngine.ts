/**
 * Slug, Hashtag & SEO Text Optimizer Engine — 100% client-side.
 * Supports Arabic & English URL slugs (keep Arabic or phonetic transliteration),
 * automatic keyword & hashtag extraction, Keyword Density %, and reading/speaking time.
 */

export type SlugMode = 'transliterate' | 'keep-arabic';
export type SlugSeparator = '-' | '_';

export interface SlugOptions {
  mode: SlugMode;
  separator: SlugSeparator;
  lowercase: boolean;
  removeStopWords: boolean;
  maxLength: number; // 0 = unlimited
}

export interface KeywordEntry {
  term: string;
  count: number;
  densityPercent: number;
  isBigram: boolean;
}

export interface SeoTextAnalysis {
  slug: string;
  slugLength: number;
  wordCount: number;
  uniqueWordCount: number;
  charCount: number;
  charNoSpaceCount: number;
  sentenceCount: number;
  readingTimeMinutes: number;
  readingTimeSeconds: number;
  speakingTimeMinutes: number;
  keywords: KeywordEntry[];
  bigrams: KeywordEntry[];
  hashtags: string[];
  hashtagsCamel: string[];
}

const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u0640]/g;

const ARABIC_STOP_WORDS = new Set([
  'في', 'من', 'على', 'إلى', 'الى', 'عن', 'مع', 'هذا', 'هذه', 'هؤلاء', 'ذلك', 'تلك',
  'التي', 'الذي', 'الذين', 'اللذان', 'اللتان', 'ما', 'لا', 'لم', 'لن', 'قد', 'لقد',
  'إن', 'ان', 'أن', 'كان', 'كانت', 'يكون', 'تكون', 'هو', 'هي', 'هم', 'هن', 'نحن',
  'أنا', 'انا', 'أنت', 'انت', 'أنتم', 'او', 'أو', 'أم', 'ثم', 'بل', 'لكن', 'و',
  'ف', 'ب', 'ل', 'ك', 'كل', 'بعض', 'غير', 'بين', 'عند', 'حول', 'خلال', 'بعد',
  'قبل', 'فوق', 'تحت', 'منذ', 'حتى', 'إذا', 'اذا', 'لو', 'كما', 'مثل', 'جدا',
  'جداً', 'فقط', 'أكثر', 'اكثر', 'أي', 'اي', 'هناك', 'هنا', 'ليست', 'ليس', 'تم',
  'عبر', 'ضد', 'نحو', 'ضمن', 'دون', 'بشكل', 'بسبب', 'حيث', 'ال', 'ولا', 'وما',
]);

const ENGLISH_STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'at', 'by',
  'for', 'with', 'about', 'against', 'between', 'into', 'through', 'during', 'before',
  'after', 'above', 'below', 'to', 'from', 'up', 'down', 'in', 'out', 'on', 'off',
  'over', 'under', 'again', 'further', 'once', 'here', 'there', 'where', 'why', 'how',
  'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no',
  'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'can', 'will',
  'just', 'should', 'now', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have',
  'has', 'had', 'do', 'does', 'did', 'of', 'it', 'its', 'this', 'that', 'these',
  'those', 'as', 'your', 'our', 'their', 'we', 'you', 'they', 'he', 'she', 'i', 'me',
  'my', 'us', 'them', 'also', 'would', 'could', 'which', 'what', 'who', 'whom',
]);

const ARABIC_CHAR_MAP: Record<string, string> = {
  'ا': 'a', 'أ': 'a', 'إ': 'i', 'آ': 'aa', 'ٱ': 'a',
  'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'h',
  'خ': 'kh', 'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z',
  'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't',
  'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q',
  'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h',
  'ة': 'a', 'و': 'w', 'ؤ': 'o', 'ي': 'y', 'ى': 'a',
  'ئ': 'e', 'ء': '', 'لا': 'la',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
};

const COMMON_AR_WORD_MAP: Record<string, string> = {
  'ال': 'al',
  'حلول': 'holool',
  'الصور': 'al-sowar',
  'صور': 'sowar',
  'النصوص': 'al-nosoos',
  'نص': 'nass',
  'تحسين': 'tahseen',
  'محركات': 'muharrikat',
  'البحث': 'al-bahth',
  'سيو': 'seo',
  'دليل': 'daleel',
  'شامل': 'shamel',
  'افضل': 'afdal',
  'أفضل': 'afdal',
  'طريقة': 'tariqa',
  'كيفية': 'kayfiyat',
  'مقال': 'maqal',
  'جديد': 'jadeed',
  'مجاني': 'majani',
  'اونلاين': 'online',
  'متصفح': 'mutasafih',
  'الذكاء': 'al-thakaa',
  'الاصطناعي': 'al-istinaai',
  'موقع': 'mawqea',
  'ادوات': 'adawat',
  'أدوات': 'adawat',
  'روابط': 'rawabit',
  'كلمات': 'kalimat',
  'مفتاحية': 'miftahiyya',
  'محتوى': 'muhtawa',
  'تسويق': 'tasweeq',
  'تصميم': 'tasmeem',
  'برمجة': 'barmaja',
  'تطوير': 'tatweer',
  'عربي': 'arabi',
  'عربية': 'arabiyya',
};

export function transliterateArabicToLatin(text: string): string {
  const cleaned = text.replace(ARABIC_DIACRITICS_RE, '');
  // Replace word-by-word first for readable Arabic SEO transliterations
  const tokens = cleaned.split(/(\s+|[^\p{L}\p{N}]+)/u);
  return tokens
    .map((tok) => {
      if (!tok || !/[\u0600-\u06FF]/.test(tok)) return tok;
      const mappedWord = COMMON_AR_WORD_MAP[tok];
      if (mappedWord) return mappedWord;

      let work = tok;
      let prefix = '';
      if (work.length > 3 && work.startsWith('ال')) {
        prefix = 'al-';
        work = work.slice(2);
      }
      work = work.replace(/لا/g, 'la');
      let out = '';
      for (const ch of work) {
        out += ARABIC_CHAR_MAP[ch] ?? ch;
      }
      return prefix + out;
    })
    .join('');
}

function isStopWord(word: string): boolean {
  const norm = word
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();
  return (
    ARABIC_STOP_WORDS.has(word.toLowerCase()) ||
    ARABIC_STOP_WORDS.has(norm) ||
    ENGLISH_STOP_WORDS.has(norm)
  );
}

export function generateSlug(title: string, opts: SlugOptions): string {
  let s = title.trim().replace(ARABIC_DIACRITICS_RE, '');
  if (!s) return '';

  if (opts.mode === 'transliterate') {
    s = transliterateArabicToLatin(s);
    // Remove diacritics from accented Latin letters (é -> e, ñ -> n, etc.)
    s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  if (opts.lowercase) {
    s = s.toLowerCase();
  }

  // Split into Unicode letter/number tokens
  const allowedTokens = s
    .split(opts.mode === 'transliterate' ? /[^a-zA-Z0-9]+/ : /[^\p{L}\p{N}]+/u)
    .map((t) => t.trim())
    .filter(Boolean);

  const filtered = opts.removeStopWords
    ? allowedTokens.filter((t) => !isStopWord(t) || allowedTokens.length <= 2)
    : allowedTokens;

  let slug = filtered.join(opts.separator);

  if (opts.maxLength > 0 && slug.length > opts.maxLength) {
    slug = slug.slice(0, opts.maxLength);
    const lastSep = slug.lastIndexOf(opts.separator);
    if (lastSep > opts.maxLength * 0.5) {
      slug = slug.slice(0, lastSep);
    }
    slug = slug.replace(new RegExp(`[${opts.separator}]+$`), '');
  }

  return slug;
}

function extractWords(text: string): string[] {
  const cleaned = text.replace(ARABIC_DIACRITICS_RE, '');
  return cleaned.match(/[\p{L}\p{N}]+/gu) ?? [];
}

function toCamelHashtag(term: string): string {
  const parts = term.split(/\s+/).filter(Boolean);
  return (
    '#' +
    parts
      .map((p) => {
        if (/[\u0600-\u06FF]/.test(p)) return p;
        return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
      })
      .join(parts.some((p) => /[\u0600-\u06FF]/.test(p)) ? '_' : '')
  );
}

export function analyzeSeoText(
  title: string,
  body: string,
  slugOpts: SlugOptions,
  maxHashtags = 12
): SeoTextAnalysis {
  const combined = [title.trim(), body.trim()].filter(Boolean).join('\n');
  const slugSource = title.trim() || body.trim().split('\n')[0] || '';
  const slug = generateSlug(slugSource, slugOpts);

  const allWords = extractWords(combined);
  const wordCount = allWords.length;
  const charCount = combined.length;
  const charNoSpaceCount = combined.replace(/\s+/g, '').length;
  const sentenceCount = combined
    .split(/[.!؟?;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean).length;

  const readingSecTotal = wordCount > 0 ? Math.max(5, Math.ceil((wordCount / 200) * 60)) : 0;
  const readingTimeMinutes = Math.floor(readingSecTotal / 60);
  const readingTimeSeconds = readingSecTotal % 60;
  const speakingTimeMinutes = wordCount > 0 ? Math.max(1, Math.ceil(wordCount / 130)) : 0;

  const freqMap = new Map<string, number>();
  const uniqueSet = new Set<string>();
  const meaningfulWords: string[] = [];

  for (const w of allWords) {
    const key = w.toLowerCase();
    uniqueSet.add(key);
    if (key.length < 2 || /^\d+$/.test(key) || isStopWord(key)) continue;
    freqMap.set(key, (freqMap.get(key) ?? 0) + 1);
    meaningfulWords.push(key);
  }

  const keywords: KeywordEntry[] = [...freqMap.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 18)
    .map(([term, count]) => ({
      term,
      count,
      densityPercent: wordCount > 0 ? Math.round((count / wordCount) * 10000) / 100 : 0,
      isBigram: false,
    }));

  // 2-word phrase extraction (bigrams)
  const bigramMap = new Map<string, number>();
  for (let i = 0; i < meaningfulWords.length - 1; i++) {
    const pair = `${meaningfulWords[i]} ${meaningfulWords[i + 1]}`;
    bigramMap.set(pair, (bigramMap.get(pair) ?? 0) + 1);
  }
  const bigrams: KeywordEntry[] = [...bigramMap.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([term, count]) => ({
      term,
      count,
      densityPercent: wordCount > 0 ? Math.round((count / wordCount) * 10000) / 100 : 0,
      isBigram: true,
    }));

  const tagSeeds = [
    ...keywords.slice(0, maxHashtags).map((k) => k.term),
    ...bigrams.slice(0, 4).map((b) => b.term),
  ].slice(0, maxHashtags);

  const hashtags = tagSeeds.map((t) => `#${t.replace(/\s+/g, '_')}`);
  const hashtagsCamel = tagSeeds.map((t) => {
    if (/[\u0600-\u06FF]/.test(t)) {
      return toCamelHashtag(t);
    }
    return toCamelHashtag(t);
  });

  return {
    slug,
    slugLength: slug.length,
    wordCount,
    uniqueWordCount: uniqueSet.size,
    charCount,
    charNoSpaceCount,
    sentenceCount,
    readingTimeMinutes,
    readingTimeSeconds,
    speakingTimeMinutes,
    keywords,
    bigrams,
    hashtags,
    hashtagsCamel,
  };
}

export function getSampleSeoText(isArabic: boolean): { title: string; body: string } {
  if (isArabic) {
    return {
      title: 'أفضل دليل شامل لتحسين محركات البحث السيو وكتابة محتوى عربي احترافي 2026',
      body: [
        'يُعد تحسين محركات البحث (السيو) ركيزة أساسية لنجاح أي موقع إلكتروني أو مدونة عربية. عندما تكتب محتوى عربي احترافي، فإن اختيار الكلمات المفتاحية المناسبة وتنسيق الروابط الذكية يساعد محركات البحث على فهم مقالك بسرعة.',
        'احرص دائماً على قياس كثافة الكلمات المفتاحية داخل المقال بحيث تبقى طبيعية بين 1% و3% دون حشو، مع استخدام عناوين واضحة وهاشتاجات دقيقة ترفع معدل النقر والمشاركة عبر منصات التواصل الاجتماعي.',
        'كما يمكنك استخدام الروابط القصيرة الصديقة لمحركات البحث (URL Slugs) لتجربة مستخدم أفضل وترتيب أعلى في نتائج البحث العضوية.',
      ].join('\n\n'),
    };
  }
  return {
    title: 'Complete Guide to Modern SEO Content Optimization and Smart URL Slugs 2026',
    body: [
      'Search engine optimization starts with clear content optimization, clean URL slugs, and well-researched keywords. When you publish helpful articles, readable slugs and focused hashtags make your content easier for both readers and search engines to discover.',
      'Monitor your keyword density carefully to keep it natural between 1% and 3%. Strong content optimization combines concise titles, relevant keywords, and readable structure that boosts organic search rankings and social engagement.',
      'Short SEO-friendly slugs improve click-through rates and make links effortless to share across newsletters and social media.',
    ].join('\n\n'),
  };
}
