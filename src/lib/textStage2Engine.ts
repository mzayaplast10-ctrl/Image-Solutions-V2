// Pure client-side engine for Text Solutions Stage 2 (Lorem Ipsum, Encoder/Decoder, Data Extractor)

export const TEXT_HANDOFF_KEY = 'image_solutions_text_handoff_v1';

/* ---------- 1. Placeholder Text (Lorem Ipsum AR/EN) ---------- */

export type PlaceholderLang = 'ar' | 'en';
export type PlaceholderUnit = 'paragraphs' | 'sentences' | 'words';

const ARABIC_CLASSIC_OPENING =
  'في عالم التصميم وتطوير الواجهات الرقمية، يُعدّ النص التجريبي الموزون خطوةً أساسيةً لاختبار تناسق الخطوط وجمال التنسيق قبل اعتماد المحتوى النهائي.';

const ARABIC_SENTENCE_POOL: readonly string[] = [
  'تساعد المساحات المتوازنة والألوان الهادئة القارئ على تصفح الأفكار الرئيسية بوضوح وسرعة دون أي تشتيت بصري.',
  'يعتمد المصمم المحترف على محاكاة طول الفقرات الحقيقي لضمان انسجام العناوين مع القوائم والأزرار على مختلف الشاشات.',
  'كلما كان اختيار الخط العربي دقيقاً ومتناسقاً مع حجم السطر، أصبحت تجربة القراءة أكثر راحةً وسلاسةً على الهواتف والحواسيب.',
  'تجمع المنصات الحديثة بين الأداء السريع والبساطة في الاستخدام لتوفير أدوات عملية تنجز المهام اليومية بأقل جهد ممكن.',
  'من المهم مراجعة التباين بين لون النص والخلفية في الوضعين الليلي والنهاري للحفاظ على سهولة القراءة للجميع.',
  'عند بناء صفحة هبوط جديدة، يُنصح بتجربة أكثر من نموذج للنص للتأكد من ثبات البطاقات وتوازن الجداول والأعمدة.',
  'تسهم المعالجة المحلية داخل المتصفح في حماية خصوصية البيانات وتقديم استجابة فورية لا تعتمد على سرعة الرفع للشبكة.',
  'الاهتمام بالتفاصيل الصغيرة مثل المسافات الداخلية وترتيب العناصر يصنع فرقاً حقيقياً في جودة المنتج الرقمي النهائي.',
  'تتيح المعاينة المباشرة قبل النشر اكتشاف أي قصور في تنسيق العناوين الطويلة أو التفاف الأسطر في الشاشات الصغيرة.',
  'يمكنك استخدام هذا النص المؤقت لاختبار المقالات والرسائل الإخبارية ونماذج العروض التقديمية بكل ثقة ومرونة.',
];

const ENGLISH_CLASSIC_OPENING =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';

const ENGLISH_SENTENCE_POOL: readonly string[] = [
  'Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
  'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.',
  'Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.',
  'Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam.',
  'Eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt explicabo.',
  'Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit, sed quia consequuntur magni dolores.',
  'Neque porro quisquam est, qui dolorem ipsum quia dolor sit amet, consectetur, adipisci velit, sed quia non numquam.',
  'Ut enim ad minima veniam, quis nostrum exercitationem ullam corporis suscipit laboriosam, nisi ut aliquid ex ea commodi.',
  'Quis autem vel eum iure reprehenderit qui in ea voluptate velit esse quam nihil molestiae consequatur.',
  'At vero eos et accusamus et iusto odio dignissimos ducimus qui blanditiis praesentium voluptatum deleniti atque corrupti.',
];

export interface PlaceholderOptions {
  lang: PlaceholderLang;
  unit: PlaceholderUnit;
  count: number;
  startWithClassic: boolean;
  seedOffset?: number;
}

export function generatePlaceholderText(options: PlaceholderOptions): string {
  const safeCount = Math.max(1, Math.min(options.unit === 'words' ? 500 : 30, Math.round(options.count || 1)));
  const pool = options.lang === 'ar' ? ARABIC_SENTENCE_POOL : ENGLISH_SENTENCE_POOL;
  const classic = options.lang === 'ar' ? ARABIC_CLASSIC_OPENING : ENGLISH_CLASSIC_OPENING;
  const offset = Math.max(0, Math.round(options.seedOffset ?? 0));

  const pickSentence = (index: number): string => {
    if (index === 0 && options.startWithClassic) return classic;
    const poolIdx = (index + offset + (options.startWithClassic ? -1 : 0) + pool.length) % pool.length;
    return pool[poolIdx];
  };

  if (options.unit === 'sentences') {
    const out: string[] = [];
    for (let i = 0; i < safeCount; i += 1) {
      out.push(pickSentence(i));
    }
    return out.join(' ');
  }

  if (options.unit === 'words') {
    const collected: string[] = [];
    let idx = 0;
    while (collected.length < safeCount && idx < 200) {
      const words = pickSentence(idx).split(/\s+/).filter(Boolean);
      collected.push(...words);
      idx += 1;
    }
    return collected.slice(0, safeCount).join(' ');
  }

  // paragraphs (3-4 balanced sentences each)
  const paragraphs: string[] = [];
  let cursor = 0;
  for (let p = 0; p < safeCount; p += 1) {
    const sentenceCount = 3 + ((p + offset) % 2);
    const sentences: string[] = [];
    for (let s = 0; s < sentenceCount; s += 1) {
      sentences.push(pickSentence(cursor));
      cursor += 1;
    }
    paragraphs.push(sentences.join(' '));
  }
  return paragraphs.join('\n\n');
}

/* ---------- 2. Text Encoder / Decoder ---------- */

export type TextCodecKind = 'base64' | 'url' | 'html-entities' | 'rot13';
export type TextCodecDirection = 'encode' | 'decode';

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUtf8(encoded: string): string {
  const clean = encoded.replace(/\s+/g, '');
  if (!clean) return '';
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 === 1) {
    throw new Error('INVALID_BASE64');
  }
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

function encodeHtmlEntities(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decodeHtmlEntities(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = parseInt(entity.slice(2), 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : full;
    }
    if (entity.startsWith('#')) {
      const code = parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : full;
    }
    const lower = entity.toLowerCase();
    return Object.prototype.hasOwnProperty.call(NAMED_HTML_ENTITIES, lower)
      ? NAMED_HTML_ENTITIES[lower]
      : full;
  });
}

export function applyRot13(text: string): string {
  return text.replace(/[A-Za-z]/g, (ch) => {
    const code = ch.charCodeAt(0);
    const base = code >= 97 ? 97 : 65;
    return String.fromCharCode(((code - base + 13) % 26) + base);
  });
}

export function transformEncodedText(
  input: string,
  codec: TextCodecKind,
  direction: TextCodecDirection
): { ok: true; output: string } | { ok: false; errorCode: 'invalid-base64' | 'invalid-url' } {
  if (input.length === 0) {
    return { ok: true, output: '' };
  }

  try {
    if (codec === 'base64') {
      return {
        ok: true,
        output: direction === 'encode' ? utf8ToBase64(input) : base64ToUtf8(input),
      };
    }
    if (codec === 'url') {
      return {
        ok: true,
        output: direction === 'encode' ? encodeURIComponent(input) : decodeURIComponent(input),
      };
    }
    if (codec === 'html-entities') {
      return {
        ok: true,
        output: direction === 'encode' ? encodeHtmlEntities(input) : decodeHtmlEntities(input),
      };
    }
    return { ok: true, output: applyRot13(input) };
  } catch {
    return {
      ok: false,
      errorCode: codec === 'url' ? 'invalid-url' : 'invalid-base64',
    };
  }
}

/* ---------- 3. Structured Data Extractor ---------- */

export type ExtractorKind = 'urls' | 'emails' | 'phones' | 'hashtags';

export interface ExtractionResult {
  items: string[];
  totalFound: number;
  uniqueCount: number;
  duplicatesRemoved: number;
}

const EXTRACTOR_REGEX: Record<ExtractorKind, RegExp> = {
  urls: /(?:https?:\/\/|www\.)[^\s<>"'`)\]]+/gi,
  emails: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
  phones: /(?:\+|00)?\d[\d\s().-]{6,}\d/g,
  hashtags: /#[\p{L}\p{N}_]+/gu,
};

function cleanExtractedToken(raw: string, kind: ExtractorKind): string {
  const trimmed = raw.trim();
  if (kind === 'urls') {
    return trimmed.replace(/[.,;:!?'"»)]+$/g, '');
  }
  if (kind === 'phones') {
    return trimmed.replace(/\s+/g, ' ').trim();
  }
  return trimmed;
}

export function extractStructuredData(
  text: string,
  kind: ExtractorKind,
  options: { deduplicate?: boolean; sort?: boolean } = {}
): ExtractionResult {
  const deduplicate = options.deduplicate ?? true;
  const sort = options.sort ?? true;

  if (!text.trim()) {
    return { items: [], totalFound: 0, uniqueCount: 0, duplicatesRemoved: 0 };
  }

  const pattern = new RegExp(EXTRACTOR_REGEX[kind].source, EXTRACTOR_REGEX[kind].flags);
  const rawMatches = text.match(pattern) ?? [];
  const cleaned: string[] = [];

  for (const m of rawMatches) {
    const val = cleanExtractedToken(m, kind);
    if (!val) continue;
    if (kind === 'phones') {
      const digitsOnly = val.replace(/\D/g, '');
      if (digitsOnly.length < 7 || digitsOnly.length > 15) continue;
      // Avoid matching ISO dates like 2026-12-18
      if (/^\d{4}-\d{2}-\d{2}$/.test(val)) continue;
    }
    cleaned.push(val);
  }

  const uniqueKeys = new Set<string>();
  const deduped: string[] = [];
  for (const item of cleaned) {
    const key = kind === 'emails' || kind === 'urls' || kind === 'hashtags' ? item.toLowerCase() : item.replace(/\D/g, '');
    if (!uniqueKeys.has(key)) {
      uniqueKeys.add(key);
      deduped.push(item);
    }
  }

  const working = deduplicate ? [...deduped] : [...cleaned];
  if (sort) {
    working.sort((a, b) => a.localeCompare(b, ['ar', 'en']));
  }

  return {
    items: working,
    totalFound: cleaned.length,
    uniqueCount: deduped.length,
    duplicatesRemoved: Math.max(0, cleaned.length - deduped.length),
  };
}

export function formatExtractedCsv(items: string[], kind: ExtractorKind): string {
  const label =
    kind === 'urls'
      ? 'URL'
      : kind === 'emails'
      ? 'Email'
      : kind === 'phones'
      ? 'Phone'
      : 'Hashtag';
  const rows = items.map((item) => {
    if (item.includes(',') || item.includes('"') || item.includes('\n')) {
      return `"${item.replace(/"/g, '""')}"`;
    }
    return item;
  });
  return [label, ...rows].join('\n');
}
