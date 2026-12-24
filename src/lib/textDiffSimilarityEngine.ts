/**
 * Smart Text Diff & Similarity Comparator Engine — 100% client-side.
 * Supports Inline Word/Character Diff, Side-by-Side Line Diff, Arabic normalization,
 * similarity scoring, counts, and TXT/HTML report exports.
 */

export interface DiffIgnoreOptions {
  ignoreWhitespace: boolean;
  ignoreCase: boolean;
  ignoreArabicDiacritics: boolean;
  normalizeArabicForms: boolean; // أ/إ/آ -> ا , ة -> ه , ى -> ي
}

export type DiffGranularity = 'word' | 'char';
export type DiffViewMode = 'inline' | 'side-by-side';

export interface DiffToken {
  type: 'equal' | 'insert' | 'delete';
  value: string;
}

export interface SideBySideRow {
  type: 'equal' | 'insert' | 'delete' | 'replace';
  leftNum: number | null;
  rightNum: number | null;
  leftText: string;
  rightText: string;
  leftTokens?: DiffToken[];
  rightTokens?: DiffToken[];
}

export interface DiffResult {
  similarityPercent: number;
  addedWords: number;
  removedWords: number;
  unchangedWords: number;
  addedChars: number;
  removedChars: number;
  addedLines: number;
  removedLines: number;
  changedLines: number;
  totalLinesLeft: number;
  totalLinesRight: number;
  inlineTokens: DiffToken[];
  sideBySideRows: SideBySideRow[];
}

const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u0640]/g;

export function normalizeForDiff(input: string, opts: DiffIgnoreOptions): string {
  let out = input;
  if (opts.ignoreArabicDiacritics) {
    out = out.replace(ARABIC_DIACRITICS_RE, '');
  }
  if (opts.normalizeArabicForms) {
    out = out
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي');
  }
  if (opts.ignoreCase) {
    out = out.toLowerCase();
  }
  if (opts.ignoreWhitespace) {
    out = out.replace(/[ \t]+/g, ' ').trim();
  }
  return out;
}

function tokenizeWords(text: string): string[] {
  if (!text) return [];
  // Keep whitespace tokens separate so original spacing is preserved cleanly
  return text.match(/\S+|\s+/g) ?? [];
}

function tokenizeChars(text: string): string[] {
  if (!text) return [];
  return Array.from(text);
}

/**
 * Myers-like prefix/suffix trimmed LCS diff for fast client-side execution.
 * Falls back to chunked comparison for very large inputs to avoid UI stalls.
 */
function lcsDiff(
  rawA: string[],
  rawB: string[],
  keyFn: (s: string) => string
): DiffToken[] {
  const n = rawA.length;
  const m = rawB.length;

  // Fast trim matching prefix & suffix
  let start = 0;
  while (start < n && start < m && keyFn(rawA[start]) === keyFn(rawB[start])) {
    start++;
  }
  let endA = n - 1;
  let endB = m - 1;
  while (endA >= start && endB >= start && keyFn(rawA[endA]) === keyFn(rawB[endB])) {
    endA--;
    endB--;
  }

  const prefix: DiffToken[] = rawA.slice(0, start).map((v) => ({ type: 'equal', value: v }));
  const suffix: DiffToken[] = rawA.slice(endA + 1).map((v) => ({ type: 'equal', value: v }));

  const midA = rawA.slice(start, endA + 1);
  const midB = rawB.slice(start, endB + 1);
  const la = midA.length;
  const lb = midB.length;

  if (la === 0 && lb === 0) return prefix.concat(suffix);
  if (la === 0) {
    return prefix.concat(
      midB.map((v) => ({ type: 'insert' as const, value: v })),
      suffix
    );
  }
  if (lb === 0) {
    return prefix.concat(
      midA.map((v) => ({ type: 'delete' as const, value: v })),
      suffix
    );
  }

  // Guard DP memory for huge inputs (e.g. > 2500 x 2500 middle section)
  if (la * lb > 2_500_000) {
    return prefix.concat(
      midA.map((v) => ({ type: 'delete' as const, value: v })),
      midB.map((v) => ({ type: 'insert' as const, value: v })),
      suffix
    );
  }

  const keysA = midA.map(keyFn);
  const keysB = midB.map(keyFn);

  // Use Uint32Array flat DP matrix for speed & low memory
  const cols = lb + 1;
  const dp = new Uint32Array((la + 1) * cols);

  for (let i = la - 1; i >= 0; i--) {
    const rowOff = i * cols;
    const nextOff = (i + 1) * cols;
    const ka = keysA[i];
    for (let j = lb - 1; j >= 0; j--) {
      if (ka === keysB[j]) {
        dp[rowOff + j] = dp[nextOff + j + 1] + 1;
      } else {
        const down = dp[nextOff + j];
        const right = dp[rowOff + j + 1];
        dp[rowOff + j] = down >= right ? down : right;
      }
    }
  }

  const middle: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < la && j < lb) {
    if (keysA[i] === keysB[j]) {
      middle.push({ type: 'equal', value: midA[i] });
      i++;
      j++;
    } else if (dp[(i + 1) * cols + j] >= dp[i * cols + j + 1]) {
      middle.push({ type: 'delete', value: midA[i] });
      i++;
    } else {
      middle.push({ type: 'insert', value: midB[j] });
      j++;
    }
  }
  while (i < la) {
    middle.push({ type: 'delete', value: midA[i++] });
  }
  while (j < lb) {
    middle.push({ type: 'insert', value: midB[j++] });
  }

  return prefix.concat(middle, suffix);
}

function mergeAdjacentTokens(tokens: DiffToken[]): DiffToken[] {
  const merged: DiffToken[] = [];
  for (const tok of tokens) {
    if (!tok.value) continue;
    const prev = merged[merged.length - 1];
    if (prev && prev.type === tok.type) {
      prev.value += tok.value;
    } else {
      merged.push({ type: tok.type, value: tok.value });
    }
  }
  return merged;
}

function countNonWsWords(text: string): number {
  const m = text.match(/\S+/g);
  return m ? m.length : 0;
}

function computeLineSimilarity(a: string, b: string, opts: DiffIgnoreOptions): number {
  const na = normalizeForDiff(a, opts);
  const nb = normalizeForDiff(b, opts);
  if (!na && !nb) return 1;
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const maxLen = Math.max(na.length, nb.length);
  if (maxLen === 0) return 1;
  // Character bigram Dice similarity for smooth human-friendly score
  const bigrams = (s: string) => {
    const map = new Map<string, number>();
    if (s.length < 2) {
      map.set(s, 1);
      return map;
    }
    for (let i = 0; i < s.length - 1; i++) {
      const g = s.slice(i, i + 2);
      map.set(g, (map.get(g) ?? 0) + 1);
    }
    return map;
  };
  const ga = bigrams(na);
  const gb = bigrams(nb);
  let overlap = 0;
  for (const [k, countA] of ga) {
    const countB = gb.get(k) ?? 0;
    overlap += Math.min(countA, countB);
  }
  const totalA = [...ga.values()].reduce((acc, v) => acc + v, 0);
  const totalB = [...gb.values()].reduce((acc, v) => acc + v, 0);
  return totalA + totalB > 0 ? (2 * overlap) / (totalA + totalB) : 0;
}

export function compareTexts(
  leftRaw: string,
  rightRaw: string,
  opts: DiffIgnoreOptions,
  granularity: DiffGranularity = 'word'
): DiffResult {
  const normalizeLine = (s: string) => normalizeForDiff(s.replace(/\r$/, ''), opts);

  const leftClean = leftRaw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rightClean = rightRaw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  const keyToken = (s: string) => {
    if (opts.ignoreWhitespace && /^\s+$/.test(s)) return ' ';
    return normalizeForDiff(s, { ...opts, ignoreWhitespace: false });
  };

  // Word-level counts are always computed accurately for KPI stats
  const wordTokensA = tokenizeWords(leftClean);
  const wordTokensB = tokenizeWords(rightClean);
  const wordDiffRaw = lcsDiff(wordTokensA, wordTokensB, keyToken);

  let addedWords = 0;
  let removedWords = 0;
  let unchangedWords = 0;
  for (const tok of wordDiffRaw) {
    const wc = countNonWsWords(tok.value);
    if (tok.type === 'insert') addedWords += wc;
    else if (tok.type === 'delete') removedWords += wc;
    else unchangedWords += wc;
  }

  // Inline display tokens follow selected granularity
  const inlineRaw =
    granularity === 'char'
      ? lcsDiff(tokenizeChars(leftClean), tokenizeChars(rightClean), keyToken)
      : wordDiffRaw;
  const inlineTokens = mergeAdjacentTokens(inlineRaw);

  let addedChars = 0;
  let removedChars = 0;
  for (const tok of inlineTokens) {
    if (tok.type === 'insert') addedChars += tok.value.length;
    else if (tok.type === 'delete') removedChars += tok.value.length;
  }

  // Side-by-side line diff
  const leftLines = leftClean === '' ? [] : leftClean.split('\n');
  const rightLines = rightClean === '' ? [] : rightClean.split('\n');
  const lineDiff = lcsDiff(leftLines, rightLines, normalizeLine);

  const sideBySideRows: SideBySideRow[] = [];
  let leftIdx = 0;
  let rightIdx = 0;
  let addedLines = 0;
  let removedLines = 0;
  let changedLines = 0;

  let p = 0;
  while (p < lineDiff.length) {
    const tok = lineDiff[p];
    if (tok.type === 'equal') {
      leftIdx++;
      rightIdx++;
      sideBySideRows.push({
        type: 'equal',
        leftNum: leftIdx,
        rightNum: rightIdx,
        leftText: tok.value,
        rightText: lineDiff[p].value,
      });
      // Use right line's exact original text for rightText by indexing rightLines
      sideBySideRows[sideBySideRows.length - 1].rightText = rightLines[rightIdx - 1] ?? tok.value;
      p++;
      continue;
    }

    // Group contiguous delete/insert runs to pair modified lines cleanly
    const deletes: string[] = [];
    const inserts: string[] = [];
    while (p < lineDiff.length && lineDiff[p].type !== 'equal') {
      if (lineDiff[p].type === 'delete') deletes.push(lineDiff[p].value);
      else inserts.push(lineDiff[p].value);
      p++;
    }

    const pairCount = Math.max(deletes.length, inserts.length);
    for (let k = 0; k < pairCount; k++) {
      const hasL = k < deletes.length;
      const hasR = k < inserts.length;
      if (hasL && hasR) {
        leftIdx++;
        rightIdx++;
        changedLines++;
        const lt = deletes[k];
        const rt = inserts[k];
        const subDiff =
          granularity === 'char'
            ? lcsDiff(tokenizeChars(lt), tokenizeChars(rt), keyToken)
            : lcsDiff(tokenizeWords(lt), tokenizeWords(rt), keyToken);
        const leftTokens = mergeAdjacentTokens(subDiff.filter((t) => t.type !== 'insert'));
        const rightTokens = mergeAdjacentTokens(subDiff.filter((t) => t.type !== 'delete'));
        sideBySideRows.push({
          type: 'replace',
          leftNum: leftIdx,
          rightNum: rightIdx,
          leftText: lt,
          rightText: rt,
          leftTokens,
          rightTokens,
        });
      } else if (hasL) {
        leftIdx++;
        removedLines++;
        sideBySideRows.push({
          type: 'delete',
          leftNum: leftIdx,
          rightNum: null,
          leftText: deletes[k],
          rightText: '',
        });
      } else {
        rightIdx++;
        addedLines++;
        sideBySideRows.push({
          type: 'insert',
          leftNum: null,
          rightNum: rightIdx,
          leftText: '',
          rightText: inserts[k],
        });
      }
    }
  }

  // Compute balanced similarity % (blend word overlap and char bigram Dice)
  const wordDenom = 2 * unchangedWords + addedWords + removedWords;
  const wordSim = wordDenom > 0 ? (2 * unchangedWords) / wordDenom : leftClean === rightClean ? 1 : 0;
  const charSim = computeLineSimilarity(leftClean, rightClean, opts);
  const rawSim =
    leftClean.trim() === '' && rightClean.trim() === ''
      ? 1
      : normalizeForDiff(leftClean, opts) === normalizeForDiff(rightClean, opts)
        ? 1
        : 0.65 * wordSim + 0.35 * charSim;
  const similarityPercent = Math.round(rawSim * 1000) / 10;

  return {
    similarityPercent,
    addedWords,
    removedWords,
    unchangedWords,
    addedChars,
    removedChars,
    addedLines,
    removedLines,
    changedLines,
    totalLinesLeft: leftLines.length,
    totalLinesRight: rightLines.length,
    inlineTokens,
    sideBySideRows,
  };
}

export function buildDiffTextReport(
  result: DiffResult,
  labels: {
    title: string;
    similarity: string;
    addedWords: string;
    removedWords: string;
    changedLines: string;
    addedLines: string;
    removedLines: string;
    diffHeader: string;
  }
): string {
  const lines: string[] = [
    labels.title,
    '='.repeat(48),
    `${labels.similarity}: ${result.similarityPercent.toFixed(1)}%`,
    `${labels.addedWords}: +${result.addedWords}`,
    `${labels.removedWords}: -${result.removedWords}`,
    `${labels.changedLines}: ${result.changedLines}`,
    `${labels.addedLines}: +${result.addedLines}`,
    `${labels.removedLines}: -${result.removedLines}`,
    '',
    labels.diffHeader,
    '-'.repeat(48),
  ];

  for (const row of result.sideBySideRows) {
    if (row.type === 'equal') {
      lines.push(`  [=${row.leftNum}] ${row.leftText}`);
    } else if (row.type === 'delete') {
      lines.push(`- [-${row.leftNum}] ${row.leftText}`);
    } else if (row.type === 'insert') {
      lines.push(`+ [+${row.rightNum}] ${row.rightText}`);
    } else {
      lines.push(`- [-${row.leftNum}] ${row.leftText}`);
      lines.push(`+ [+${row.rightNum}] ${row.rightText}`);
    }
  }
  return lines.join('\n');
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildDiffHtmlReport(result: DiffResult, title: string, dir: 'rtl' | 'ltr'): string {
  const inlineHtml = result.inlineTokens
    .map((tok) => {
      const safe = escapeHtml(tok.value);
      if (tok.type === 'insert') return `<ins class="ins">${safe}</ins>`;
      if (tok.type === 'delete') return `<del class="del">${safe}</del>`;
      return safe;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="${dir === 'rtl' ? 'ar' : 'en'}" dir="${dir}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; margin: 24px; background: #f8fafc; color: #0f172a; line-height: 1.7; }
  .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; max-width: 960px; margin: 0 auto; }
  .stats { display: flex; gap: 16px; flex-wrap: wrap; margin: 12px 0 20px; font-weight: 600; font-size: 14px; }
  .sim { color: #4f46e5; } .add { color: #059669; } .rem { color: #dc2626; }
  .diff { white-space: pre-wrap; padding: 16px; border: 1px solid #e2e8f0; border-radius: 8px; background: #fcfcfd; }
  ins.ins { background: #dcfce7; color: #166534; text-decoration: none; padding: 0 2px; border-radius: 3px; }
  del.del { background: #fee2e2; color: #991b1b; text-decoration: line-through; padding: 0 2px; border-radius: 3px; }
</style>
</head>
<body>
  <div class="card">
    <h1>${escapeHtml(title)}</h1>
    <div class="stats">
      <span class="sim">${result.similarityPercent.toFixed(1)}%</span>
      <span class="add">+${result.addedWords}</span>
      <span class="rem">-${result.removedWords}</span>
    </div>
    <div class="diff">${inlineHtml}</div>
  </div>
</body>
</html>`;
}

export function getSampleDiffTexts(isArabic: boolean): { left: string; right: string } {
  if (isArabic) {
    return {
      left: [
        'تُقدِّم منصة حلول الصور أدوات مجانية وسريعة لتحرير النصوص والصور داخل المتصفح.',
        'جميع البيانات تُعالج بأمان على جهازك دون رفعها إلى أي خادم خارجي.',
        'النسخة الأولى تدعم العربية والإنجليزية فقط مع واجهة بسيطة.',
        'تاريخ التحديث: 2025-10-15',
      ].join('\n'),
      right: [
        'تقدم منصة حلول الصور ادوات احترافية وسريعة لتحرير النصوص والصور والملفات داخل المتصفح.',
        'جميع البيانات تعالج بامان تام محلياً على جهازك دون رفعها إلى أي خادم خارجي.',
        'النسخة الحديثة تدعم 15 لغة عالمية مع واجهة متجاوبة ووضعين ليلي ونهاري.',
        'تاريخ التحديث: 2026-12-23',
      ].join('\n'),
    };
  }
  return {
    left: [
      'Image Solutions provides fast, free browser tools for editing images and text.',
      'All your data stays safely on your device without uploading to any server.',
      'The first release supported English and Arabic with a simple layout.',
      'Last updated: 2025-10-15',
    ].join('\n'),
    right: [
      'Image Solutions provides fast, professional browser tools for editing images, text, and files.',
      'All your data stays 100% private locally on your device with zero server uploads.',
      'The latest release supports 15 global languages with responsive dark and light themes.',
      'Last updated: 2026-12-23',
    ].join('\n'),
  };
}
