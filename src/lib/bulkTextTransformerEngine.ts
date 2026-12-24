/**
 * Bulk Text & List Transformer Engine — 100% client-side.
 * Supports list sorting, dedupe, empty-line removal, prefix/suffix, numbering,
 * find/replace, joining/splitting, and automatic email/URL/phone/number/hashtag extraction.
 */

export type SortMode = 'none' | 'asc' | 'desc' | 'len-asc' | 'len-desc' | 'reverse' | 'shuffle';

export interface ListTransformOptions {
  sortMode: SortMode;
  trimLines: boolean;
  collapseSpaces: boolean;
  removeEmpty: boolean;
  removeDuplicates: boolean;
  dedupeIgnoreCase: boolean;
  dedupeNormalizeArabic: boolean;
  prefix: string;
  suffix: string;
  addLineNumbers: boolean;
  numberFormat: 'dot' | 'dash' | 'paren';
  findText: string;
  replaceText: string;
  findIgnoreCase: boolean;
  joinSeparator: '' | ', ' | '; ' | ' | ' | ' '; // '' means keep newlines
}

export interface ListTransformResult {
  output: string;
  inputLines: number;
  outputLines: number;
  removedEmptyCount: number;
  removedDuplicateCount: number;
}

export type ExtractEntityType = 'emails' | 'urls' | 'phones' | 'hashtags' | 'numbers';

export interface ExtractedEntities {
  emails: string[];
  urls: string[];
  phones: string[];
  hashtags: string[];
  numbers: string[];
}

const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u0640]/g;

function normalizeArabicKey(s: string): string {
  return s
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function transformBulkList(input: string, opts: ListTransformOptions): ListTransformResult {
  const normalizedInput = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  let lines = normalizedInput === '' ? [] : normalizedInput.split('\n');
  const inputLines = lines.length;

  // Find & Replace before line cleanup
  if (opts.findText) {
    const flags = opts.findIgnoreCase ? 'gi' : 'g';
    const re = new RegExp(escapeRegExp(opts.findText), flags);
    lines = lines.map((line) => line.replace(re, opts.replaceText));
  }

  if (opts.trimLines) {
    lines = lines.map((l) => l.trim());
  }
  if (opts.collapseSpaces) {
    lines = lines.map((l) => l.replace(/[ \t]{2,}/g, ' '));
  }

  let removedEmptyCount = 0;
  if (opts.removeEmpty) {
    const before = lines.length;
    lines = lines.filter((l) => l.trim().length > 0);
    removedEmptyCount = before - lines.length;
  }

  let removedDuplicateCount = 0;
  if (opts.removeDuplicates) {
    const seen = new Set<string>();
    const unique: string[] = [];
    for (const line of lines) {
      let key = line;
      if (opts.dedupeNormalizeArabic) key = normalizeArabicKey(key);
      if (opts.dedupeIgnoreCase) key = key.toLowerCase();
      key = key.trim();
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(line);
      } else {
        removedDuplicateCount++;
      }
    }
    lines = unique;
  }

  const collator = new Intl.Collator(['ar', 'en'], { numeric: true, sensitivity: 'base' });
  switch (opts.sortMode) {
    case 'asc':
      lines = [...lines].sort((a, b) => collator.compare(a, b));
      break;
    case 'desc':
      lines = [...lines].sort((a, b) => collator.compare(b, a));
      break;
    case 'len-asc':
      lines = [...lines].sort((a, b) => a.length - b.length || collator.compare(a, b));
      break;
    case 'len-desc':
      lines = [...lines].sort((a, b) => b.length - a.length || collator.compare(a, b));
      break;
    case 'reverse':
      lines = [...lines].reverse();
      break;
    case 'shuffle': {
      const arr = [...lines];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      lines = arr;
      break;
    }
    default:
      break;
  }

  const padWidth = Math.max(1, String(lines.length).length);
  lines = lines.map((line, idx) => {
    let out = line;
    if (opts.prefix || opts.suffix) {
      out = `${opts.prefix}${out}${opts.suffix}`;
    }
    if (opts.addLineNumbers) {
      const num = String(idx + 1).padStart(padWidth > 1 ? padWidth : 1, '0');
      const sep = opts.numberFormat === 'dash' ? ' - ' : opts.numberFormat === 'paren' ? ') ' : '. ';
      out = `${num}${sep}${out}`;
    }
    return out;
  });

  const output = opts.joinSeparator ? lines.join(opts.joinSeparator) : lines.join('\n');

  return {
    output,
    inputLines,
    outputLines: lines.length,
    removedEmptyCount,
    removedDuplicateCount,
  };
}

function dedupeStrings(items: string[], ignoreCase = true): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = ignoreCase ? clean.toLowerCase() : clean;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

export function extractEntitiesFromText(text: string): ExtractedEntities {
  if (!text.trim()) {
    return { emails: [], urls: [], phones: [], hashtags: [], numbers: [] };
  }

  // Convert Arabic-Indic digits to Latin for consistent phone/number matching
  const normalizedDigits = text.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

  const emailMatches =
    normalizedDigits.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) ?? [];

  const urlMatches =
    normalizedDigits.match(/https?:\/\/[^\s<>"{}|\\^`[\]،؛]+|www\.[^\s<>"{}|\\^`[\]،؛]+/gi) ?? [];

  // Strip trailing sentence punctuation from URLs
  const cleanUrls = urlMatches.map((u) => u.replace(/[.,;:!?)'"]+$/, ''));

  const phoneMatches =
    normalizedDigits.match(/(?:\+|00)?\d[\d\s().-]{7,18}\d/g)?.filter((candidate) => {
      const digitsOnly = candidate.replace(/\D/g, '');
      return digitsOnly.length >= 8 && digitsOnly.length <= 15;
    }) ?? [];

  const hashtagMatches = normalizedDigits.match(/#[\p{L}\p{N}_]+/gu) ?? [];

  const numberMatches = normalizedDigits.match(/\b\d+(?:[.,]\d+)?\b/g) ?? [];

  return {
    emails: dedupeStrings(emailMatches, true),
    urls: dedupeStrings(cleanUrls, false),
    phones: dedupeStrings(
      phoneMatches.map((p) => p.replace(/\s+/g, ' ').trim()),
      false
    ),
    hashtags: dedupeStrings(hashtagMatches, true),
    numbers: dedupeStrings(numberMatches, false),
  };
}

export function buildEntitiesCsv(
  entities: ExtractedEntities,
  selectedTypes: ExtractEntityType[]
): string {
  const rows: string[] = ['\uFEFFType,Value'];
  const escapeCsv = (s: string) => `"${s.replace(/"/g, '""')}"`;
  for (const type of selectedTypes) {
    for (const val of entities[type]) {
      rows.push(`${type},${escapeCsv(val)}`);
    }
  }
  return rows.join('\n');
}

export function buildListCsv(output: string, headerLabel = 'Item'): string {
  const escapeCsv = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const lines = output === '' ? [] : output.split('\n');
  return ['\uFEFF' + escapeCsv(headerLabel), ...lines.map((l) => escapeCsv(l))].join('\n');
}

export function getSampleBulkList(isArabic: boolean, mode: 'transform' | 'extract'): string {
  if (mode === 'extract') {
    if (isArabic) {
      return [
        'تواصل معنا عبر البريد: support@imagesolutions.app أو المبيعات sales@company-eg.com',
        'موقعنا الرسمي: https://imagesolutions.app/ar ورابط المدونة www.blog-example.com/seo',
        'للاستفسار اتصل على: +20 100 555 0198 أو 01123456789 أو +966 55 432 1098',
        'تابع الهاشتاجات: #حلول_الصور #تطوير_الويب #سيو #تحسين_النصوص',
        'رقم الطلب: 48291 | الإجمالي: 1250.50 | بريد مكرر: support@imagesolutions.app',
      ].join('\n');
    }
    return [
      'Contact our team at support@imagesolutions.app or sales@example-corp.com',
      'Visit https://imagesolutions.app/en and docs at www.docs-example.io/guide',
      'Call +1 (555) 234-5678, +44 20 7946 0958, or +20 100 555 0198 for details',
      'Follow us: #TextTools #Productivity #SEO #WebApps',
      'Order ID: 48291 | Total: 1250.50 | Duplicate: support@imagesolutions.app',
    ].join('\n');
  }

  if (isArabic) {
    return [
      '  القاهرة   ',
      'الإسكندرية',
      '',
      'المنصورة',
      'الاسكندرية',
      'أسوان',
      '  القاهرة',
      '',
      'طنطا',
      'الأقصر',
      'الغردقة',
      'بورسعيد',
    ].join('\n');
  }
  return [
    '  Banana   ',
    'Apple',
    '',
    'Orange',
    'apple',
    'Mango',
    '  Banana',
    '',
    'Cherry',
    'Grape',
    'Strawberry',
    'Blueberry',
  ].join('\n');
}
