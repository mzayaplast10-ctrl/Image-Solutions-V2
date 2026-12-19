// Pure client-side engine for Text Solutions Stage 1 (4 tools, 100% browser-local)

export interface TextKeywordEntry {
  word: string;
  count: number;
  percent: number;
}

export interface TextStatsResult {
  words: number;
  charactersWithSpaces: number;
  charactersWithoutSpaces: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  readingTimeMinutes: number;
  speakingTimeMinutes: number;
  readingTimeLabelAr: string;
  readingTimeLabelEn: string;
  speakingTimeLabelAr: string;
  speakingTimeLabelEn: string;
  uniqueWords: number;
  topKeywords: TextKeywordEntry[];
}

const ARABIC_STOP_WORDS = new Set([
  'في', 'من', 'على', 'إلى', 'الى', 'عن', 'مع', 'هذا', 'هذه', 'هؤلاء', 'ذلك', 'تلك',
  'التي', 'الذي', 'الذين', 'اللتي', 'اللواتي', 'ما', 'لا', 'لم', 'لن', 'إن', 'ان',
  'أن', 'كان', 'كانت', 'يكون', 'تكون', 'هو', 'هي', 'هم', 'هن', 'نحن', 'أنا', 'انا',
  'أنت', 'انت', 'أنتم', 'او', 'أو', 'ثم', 'بل', 'لكن', 'و', 'ف', 'ب', 'ك', 'ل',
  'قد', 'كل', 'بعض', 'غير', 'بين', 'عند', 'بعد', 'قبل', 'حتى', 'منذ', 'خلال', 'حول',
  'ضد', 'نحو', 'فوق', 'تحت', 'كما', 'لأن', 'لان', 'إذا', 'اذا', 'لو', 'حيث', 'كيف',
  'متى', 'أين', 'اين', 'لماذا', 'أي', 'اي', 'هناك', 'هنا', 'وهو', 'وهي', 'وأن', 'وان',
]);

const ENGLISH_STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'at', 'by',
  'for', 'with', 'about', 'against', 'between', 'into', 'through', 'during', 'before',
  'after', 'above', 'below', 'to', 'from', 'up', 'down', 'in', 'out', 'on', 'off',
  'over', 'under', 'again', 'further', 'once', 'here', 'there', 'where', 'why', 'how',
  'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no',
  'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'can', 'will',
  'just', 'should', 'now', 'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'it', 'its', 'this', 'that', 'these',
  'those', 'he', 'him', 'his', 'she', 'her', 'hers', 'they', 'them', 'their', 'we',
  'our', 'us', 'you', 'your', 'i', 'me', 'my', 'of', 'as',
]);

function formatDurationMinutes(totalSeconds: number, lang: 'ar' | 'en'): string {
  if (totalSeconds <= 0) {
    return lang === 'ar' ? '0 ثانية' : '0 sec';
  }
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.round(totalSeconds % 60);
  if (mins === 0) {
    return lang === 'ar' ? `${secs} ثانية` : `${secs} sec`;
  }
  if (secs === 0) {
    return lang === 'ar' ? `${mins} دقيقة` : `${mins} min`;
  }
  return lang === 'ar' ? `${mins} د ${secs} ث` : `${mins}m ${secs}s`;
}

function tokenizeWords(text: string): string[] {
  const cleaned = text.replace(/[\u064B-\u065F\u0670\u0640]/g, '');
  const matches = cleaned.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
  return matches ? matches.map((w) => w.trim()).filter(Boolean) : [];
}

export function analyzeTextStats(
  text: string,
  options: { excludeStopWords?: boolean; maxKeywords?: number } = {}
): TextStatsResult {
  const excludeStopWords = options.excludeStopWords ?? true;
  const maxKeywords = options.maxKeywords ?? 15;

  const charactersWithSpaces = text.length;
  const charactersWithoutSpaces = text.replace(/\s+/g, '').length;
  const wordList = tokenizeWords(text);
  const words = wordList.length;

  const trimmed = text.trim();
  const lines = text.length === 0 ? 0 : text.split(/\r?\n/).length;
  const paragraphs = trimmed
    ? trimmed
        .split(/\r?\n\s*\r?\n/)
        .map((p) => p.trim())
        .filter(Boolean).length
    : 0;
  const sentences = trimmed
    ? trimmed
        .split(/[.!؟?۔;\n]+/)
        .map((s) => s.trim())
        .filter((s) => /[\p{L}\p{N}]/u.test(s)).length
    : 0;

  const readingSeconds = words > 0 ? Math.max(1, Math.round((words / 200) * 60)) : 0;
  const speakingSeconds = words > 0 ? Math.max(1, Math.round((words / 130) * 60)) : 0;

  const freq = new Map<string, number>();
  let countedTotal = 0;
  for (const rawWord of wordList) {
    const normalized = rawWord.toLowerCase();
    if (normalized.length < 2 && !/^\p{N}$/u.test(normalized)) {
      continue;
    }
    if (excludeStopWords && (ARABIC_STOP_WORDS.has(normalized) || ENGLISH_STOP_WORDS.has(normalized))) {
      continue;
    }
    countedTotal += 1;
    freq.set(normalized, (freq.get(normalized) ?? 0) + 1);
  }

  const denominator = countedTotal > 0 ? countedTotal : Math.max(1, words);
  const topKeywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, maxKeywords)
    .map(([word, count]) => ({
      word,
      count,
      percent: Math.round((count / denominator) * 1000) / 10,
    }));

  return {
    words,
    charactersWithSpaces,
    charactersWithoutSpaces,
    sentences,
    paragraphs,
    lines,
    readingTimeMinutes: Math.round((readingSeconds / 60) * 100) / 100,
    speakingTimeMinutes: Math.round((speakingSeconds / 60) * 100) / 100,
    readingTimeLabelAr: formatDurationMinutes(readingSeconds, 'ar'),
    readingTimeLabelEn: formatDurationMinutes(readingSeconds, 'en'),
    speakingTimeLabelAr: formatDurationMinutes(speakingSeconds, 'ar'),
    speakingTimeLabelEn: formatDurationMinutes(speakingSeconds, 'en'),
    uniqueWords: new Set(wordList.map((w) => w.toLowerCase())).size,
    topKeywords,
  };
}

// ---------- Text Cleaner & Formatter ----------

export type TextCleanAction =
  | 'remove-diacritics'
  | 'remove-extra-spaces'
  | 'remove-empty-lines'
  | 'remove-duplicate-lines'
  | 'unify-arabic-letters'
  | 'remove-punctuation'
  | 'remove-urls'
  | 'clean-all';

export function removeArabicDiacriticsAndTatweel(text: string): string {
  return text.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');
}

export function unifyArabicLetters(text: string): string {
  return text
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

export function removeExtraSpaces(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t\f\v]+/g, ' ').trim())
    .join('\n');
}

export function removeEmptyLines(text: string): string {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .join('\n');
}

export function removeDuplicateLines(text: string): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const key = line.trim();
    if (key.length === 0) {
      out.push(line);
      continue;
    }
    if (!seen.has(key)) {
      seen.add(key);
      out.push(line);
    }
  }
  return out.join('\n');
}

export function removePunctuationAndSymbols(text: string): string {
  return text
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .replace(/[ \t]+/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .join('\n');
}

export function removeUrls(text: string): string {
  return text.replace(/\b(?:https?:\/\/|www\.)[^\s<>"']+/gi, '');
}

export function applyTextCleanAction(text: string, action: TextCleanAction): string {
  switch (action) {
    case 'remove-diacritics':
      return removeArabicDiacriticsAndTatweel(text);
    case 'remove-extra-spaces':
      return removeExtraSpaces(text);
    case 'remove-empty-lines':
      return removeEmptyLines(text);
    case 'remove-duplicate-lines':
      return removeDuplicateLines(text);
    case 'unify-arabic-letters':
      return unifyArabicLetters(text);
    case 'remove-punctuation':
      return removePunctuationAndSymbols(text);
    case 'remove-urls':
      return removeUrls(text);
    case 'clean-all':
      return removeDuplicateLines(
        removeEmptyLines(
          removeExtraSpaces(
            removeArabicDiacriticsAndTatweel(unifyArabicLetters(removeUrls(text)))
          )
        )
      );
  }
}

// ---------- Text Diff Checker ----------

export type DiffMode = 'lines' | 'words';

export interface DiffChunk {
  kind: 'equal' | 'added' | 'removed';
  value: string;
}

export interface TextDiffResult {
  chunks: DiffChunk[];
  addedCount: number;
  removedCount: number;
  unchangedCount: number;
}

function normalizeDiffToken(token: string, ignoreWhitespace: boolean, ignoreCase: boolean): string {
  let out = token;
  if (ignoreWhitespace) {
    out = out.trim().replace(/\s+/g, ' ');
  }
  if (ignoreCase) {
    out = out.toLowerCase();
  }
  return out;
}

function computeLcsDiff(
  a: string[],
  b: string[],
  ignoreWhitespace: boolean,
  ignoreCase: boolean
): DiffChunk[] {
  const m = a.length;
  const n = b.length;

  // Guard huge inputs against O(m*n) memory blowup by falling back to prefix/suffix diffing
  if (m * n > 250_000) {
    let prefix = 0;
    while (
      prefix < m &&
      prefix < n &&
      normalizeDiffToken(a[prefix], ignoreWhitespace, ignoreCase) ===
        normalizeDiffToken(b[prefix], ignoreWhitespace, ignoreCase)
    ) {
      prefix += 1;
    }
    let suffix = 0;
    while (
      suffix < m - prefix &&
      suffix < n - prefix &&
      normalizeDiffToken(a[m - 1 - suffix], ignoreWhitespace, ignoreCase) ===
        normalizeDiffToken(b[n - 1 - suffix], ignoreWhitespace, ignoreCase)
    ) {
      suffix += 1;
    }
    const result: DiffChunk[] = [];
    for (let i = 0; i < prefix; i++) result.push({ kind: 'equal', value: b[i] });
    for (let i = prefix; i < m - suffix; i++) result.push({ kind: 'removed', value: a[i] });
    for (let i = prefix; i < n - suffix; i++) result.push({ kind: 'added', value: b[i] });
    for (let i = n - suffix; i < n; i++) result.push({ kind: 'equal', value: b[i] });
    return result;
  }

  const dp: Int32Array[] = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
  const normA = a.map((item) => normalizeDiffToken(item, ignoreWhitespace, ignoreCase));
  const normB = b.map((item) => normalizeDiffToken(item, ignoreWhitespace, ignoreCase));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (normA[i] === normB[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const chunks: DiffChunk[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (normA[i] === normB[j]) {
      chunks.push({ kind: 'equal', value: b[j] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      chunks.push({ kind: 'removed', value: a[i] });
      i += 1;
    } else {
      chunks.push({ kind: 'added', value: b[j] });
      j += 1;
    }
  }
  while (i < m) {
    chunks.push({ kind: 'removed', value: a[i++] });
  }
  while (j < n) {
    chunks.push({ kind: 'added', value: b[j++] });
  }
  return chunks;
}

export function diffTexts(
  original: string,
  modified: string,
  options: { mode?: DiffMode; ignoreWhitespace?: boolean; ignoreCase?: boolean } = {}
): TextDiffResult {
  const mode = options.mode ?? 'lines';
  const ignoreWhitespace = options.ignoreWhitespace ?? false;
  const ignoreCase = options.ignoreCase ?? false;

  const tokenize = (input: string): string[] => {
    if (mode === 'lines') {
      if (input.length === 0) return [];
      const rawLines = input.split(/\r?\n/);
      return ignoreWhitespace ? rawLines.filter((l) => l.trim().length > 0) : rawLines;
    }
    const tokens = input.match(/\S+|\s+/g) ?? [];
    return ignoreWhitespace ? tokens.filter((t) => t.trim().length > 0) : tokens;
  };

  const chunks = computeLcsDiff(tokenize(original), tokenize(modified), ignoreWhitespace, ignoreCase);

  let addedCount = 0;
  let removedCount = 0;
  let unchangedCount = 0;
  for (const ch of chunks) {
    if (ch.kind === 'added') addedCount += 1;
    else if (ch.kind === 'removed') removedCount += 1;
    else unchangedCount += 1;
  }

  return { chunks, addedCount, removedCount, unchangedCount };
}

export function formatDiffAsPlainText(result: TextDiffResult, mode: DiffMode): string {
  if (mode === 'lines') {
    return result.chunks
      .map((ch) => (ch.kind === 'added' ? `+ ${ch.value}` : ch.kind === 'removed' ? `- ${ch.value}` : `  ${ch.value}`))
      .join('\n');
  }
  return result.chunks
    .map((ch) => (ch.kind === 'added' ? `[+${ch.value}+]` : ch.kind === 'removed' ? `[-${ch.value}-]` : ch.value))
    .join('');
}

// ---------- Text Case & Ordering Converter ----------

export type TextCaseAction =
  | 'uppercase'
  | 'lowercase'
  | 'title'
  | 'sentence'
  | 'camel'
  | 'snake'
  | 'kebab'
  | 'reverse-text'
  | 'reverse-lines'
  | 'sort-asc'
  | 'sort-desc';

function splitIdentifierWords(text: string): string[] {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function convertTextCase(text: string, action: TextCaseAction): string {
  switch (action) {
    case 'uppercase':
      return text.toUpperCase();
    case 'lowercase':
      return text.toLowerCase();
    case 'title':
      return text.replace(/\S+/g, (word) => {
        const lower = word.toLowerCase();
        return lower.charAt(0).toUpperCase() + lower.slice(1);
      });
    case 'sentence': {
      const lower = text.toLowerCase();
      return lower.replace(/(^|[.!?؟\n]\s+)([a-z])/g, (_match, prefix: string, ch: string) => {
        return prefix + ch.toUpperCase();
      });
    }
    case 'camel':
      return text
        .split(/\r?\n/)
        .map((line) => {
          const words = splitIdentifierWords(line);
          if (words.length === 0) return '';
          return words
            .map((w, idx) => {
              const low = w.toLowerCase();
              return idx === 0 ? low : low.charAt(0).toUpperCase() + low.slice(1);
            })
            .join('');
        })
        .join('\n');
    case 'snake':
      return text
        .split(/\r?\n/)
        .map((line) => splitIdentifierWords(line).map((w) => w.toLowerCase()).join('_'))
        .join('\n');
    case 'kebab':
      return text
        .split(/\r?\n/)
        .map((line) => splitIdentifierWords(line).map((w) => w.toLowerCase()).join('-'))
        .join('\n');
    case 'reverse-text':
      return Array.from(text).reverse().join('');
    case 'reverse-lines':
      return text.split(/\r?\n/).reverse().join('\n');
    case 'sort-asc':
      return text
        .split(/\r?\n/)
        .sort((a, b) => a.localeCompare(b, ['ar', 'en']))
        .join('\n');
    case 'sort-desc':
      return text
        .split(/\r?\n/)
        .sort((a, b) => b.localeCompare(a, ['ar', 'en']))
        .join('\n');
  }
}
