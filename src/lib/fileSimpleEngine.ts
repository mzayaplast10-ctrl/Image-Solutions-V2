import JSZip from 'jszip';
import { PDFDocument } from '@cantoo/pdf-lib';
import { containsArabicText } from './pdfExtractEngine.ts';
import { sanitizeHtmlForPdfConversion } from './pdfOfficeEngine.ts';
import {
  attemptMojibakeRepair,
  cleanUnicodeExtractedText,
  decodeTextBytesSmart,
  detectScriptsInText,
  type SmartDecodedTextResult,
} from './multilingualTextEngine.ts';

export type { SmartDecodedTextResult };

export function decodeUploadedTextBytes(bytes: Uint8Array): SmartDecodedTextResult {
  return decodeTextBytesSmart(bytes);
}

function parseCsvRowsWithDelimiter(csvText: string, delimiter: ',' | ';' | '\t'): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csvText[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (csvText[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export type FileSimpleMode = 'csv-json' | 'txt-markdown' | 'metadata';
export type CsvDelimiterOption = 'auto' | ',' | ';' | '\t';

export interface FileConversionAlert {
  severity: 'info' | 'warning';
  code: string;
  messageAr: string;
  messageEn: string;
}

export interface CsvToJsonResult {
  delimiter: ',' | ';' | '\t';
  headers: string[];
  records: Array<Record<string, unknown>>;
  jsonText: string;
  rowCount: number;
  columnCount: number;
  alerts: FileConversionAlert[];
}

export interface JsonToCsvResult {
  headers: string[];
  rows: string[][];
  csvText: string;
  rowCount: number;
  columnCount: number;
  flattenedNestedCount: number;
  formulaGuardedCount: number;
  alerts: FileConversionAlert[];
}

export interface MarkdownHtmlResult {
  sanitizedHtmlFragment: string;
  fullHtmlDocument: string;
  plainText: string;
  isRtl: boolean;
  headingCount: number;
  tableCount: number;
  codeBlockCount: number;
  strippedUnsafeTagsCount: number;
  alerts: FileConversionAlert[];
}

export interface FileMetadataEntry {
  key: string;
  labelAr: string;
  labelEn: string;
  value: string;
}

export interface FileMetadataReport {
  fileName: string;
  extension: string;
  claimedMime: string;
  detectedMime: string;
  detectedFormatLabelAr: string;
  detectedFormatLabelEn: string;
  magicBytesHex: string;
  byteLength: number;
  extensionMatchesSignature: boolean;
  encodingLabel: string;
  hasBom: boolean;
  sha256Hex?: string;
  warnings: FileConversionAlert[];
  properties: FileMetadataEntry[];
  zipEntriesPreview?: Array<{
    name: string;
    compressedSize: number;
    uncompressedSize: number;
    isDirectory: boolean;
    hasUnsafePath: boolean;
  }>;
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeLinkHref(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (/^(https?:\/\/|mailto:|#|\/)/i.test(trimmed)) {
    return trimmed.replace(/"/g, '%22');
  }
  return '#';
}

/**
 * Auto-detects the predominant delimiter across the first non-empty lines while ignoring quoted fields.
 */
export function detectCsvDelimiter(csvText: string): ',' | ';' | '\t' {
  const clean = csvText.replace(/^\uFEFF/, '');
  const lines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 8);

  if (lines.length === 0) return ',';

  const candidates: Array<',' | ';' | '\t'> = [',', ';', '\t'];
  let best: ',' | ';' | '\t' = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    const counts = lines.map((line) => {
      let inQuotes = false;
      let count = 0;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          inQuotes = !inQuotes;
        } else if (!inQuotes && ch === delim) {
          count += 1;
        }
      }
      return count;
    });

    const total = counts.reduce((a, b) => a + b, 0);
    if (total === 0) continue;
    const minCount = Math.min(...counts);
    const maxCount = Math.max(...counts);
    const consistencyBonus = minCount > 0 && maxCount - minCount <= 1 ? 1000 : 0;
    const score = consistencyBonus + total;
    if (score > bestScore) {
      bestScore = score;
      best = delim;
    }
  }

  return best;
}

function inferCellScalar(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed === '') return '';
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;
  // Preserve leading-zero numeric codes (e.g., phone numbers, postal codes, national IDs) as strings!
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(trimmed) && trimmed.length <= 15) {
    const num = Number(trimmed);
    if (Number.isFinite(num)) return num;
  }
  return raw;
}

/**
 * Converts CSV into structured JSON records while checking header uniqueness, ragged rows, and encoding.
 */
export function convertCsvToJson(
  csvText: string,
  options: {
    delimiter?: CsvDelimiterOption;
    inferTypes?: boolean;
    prettyPrint?: boolean;
    repairMojibake?: boolean;
  } = {}
): CsvToJsonResult {
  let working = (csvText ?? '').replace(/^\uFEFF/, '');
  const preAlerts: FileConversionAlert[] = [];
  if (options.repairMojibake !== false) {
    const rep = attemptMojibakeRepair(working);
    if (rep.repaired) {
      working = rep.text;
      preAlerts.push({
        severity: 'info',
        code: 'MOJIBAKE_REPAIRED',
        messageAr: `تم اكتشاف ترميز تالف وإصلاحه تلقائيًا (${rep.repairedFrom}).`,
        messageEn: `Automatically repaired garbled encoding (${rep.repairedFrom}).`,
      });
    }
  }
  const normalizedInput = cleanUnicodeExtractedText(working);
  const cleanText = normalizedInput.text;
  if (normalizedInput.changedPresentationForms) {
    preAlerts.push({
      severity: 'info',
      code: 'ARABIC_FORMS_NORMALIZED',
      messageAr: 'تم توحيد أشكال الحروف العربية المنفصلة (Presentation Forms) إلى حروف قياسية واضحة.',
      messageEn: 'Normalized isolated Arabic Presentation Forms into clean standard Unicode characters.',
    });
  }
  if (!cleanText.trim()) {
    throw new Error('محتوى CSV فارغ؛ أدخل بيانات CSV صالحة للتحويل إلى JSON.');
  }

  const delimiter =
    options.delimiter && options.delimiter !== 'auto'
      ? options.delimiter
      : detectCsvDelimiter(cleanText);

  const rawRows: string[][] = parseCsvRowsWithDelimiter(cleanText, delimiter).filter((row: string[]) =>
    row.some((cell: string) => cell.trim() !== '')
  );

  if (rawRows.length === 0) {
    throw new Error('لم يتم العثور على صفوف قابلة للقراءة داخل ملف CSV.');
  }

  const rawHeaders = rawRows[0];
  const alerts: FileConversionAlert[] = [...preAlerts];
  const seenHeaders = new Map<string, number>();
  const headers: string[] = [];
  let hasDuplicateHeader = false;
  let hasBlankHeader = false;

  for (let i = 0; i < rawHeaders.length; i++) {
    let base = rawHeaders[i].trim();
    if (!base) {
      base = `column_${i + 1}`;
      hasBlankHeader = true;
    }
    const prev = seenHeaders.get(base) ?? 0;
    if (prev > 0) {
      hasDuplicateHeader = true;
      headers.push(`${base}_${prev + 1}`);
    } else {
      headers.push(base);
    }
    seenHeaders.set(base, prev + 1);
  }

  if (hasBlankHeader) {
    alerts.push({
      severity: 'warning',
      code: 'BLANK_HEADER_NAMED',
      messageAr: 'وُجدت أعمدة بلا عنوان في الصف الأول، وتمت تسميتها تلقائيًا (column_N) لمنع فقدان بياناتها.',
      messageEn: 'One or more blank header columns were auto-named (column_N) so no values are dropped.',
    });
  }

  if (hasDuplicateHeader) {
    alerts.push({
      severity: 'warning',
      code: 'DUPLICATE_HEADERS_RENAMED',
      messageAr: 'تكررت أسماء بعض الأعمدة في الترويسة؛ تم تمييزها تلقائيًا برقم لاحق حتى لا تُستبدل القيم.',
      messageEn: 'Duplicate CSV column headers were suffixed automatically to prevent overwriting values.',
    });
  }

  let shortRowCount = 0;
  let extraCellRowCount = 0;
  const records: Array<Record<string, unknown>> = [];

  for (let r = 1; r < rawRows.length; r++) {
    const row = rawRows[r];
    if (row.length < headers.length) shortRowCount += 1;
    if (row.length > headers.length) extraCellRowCount += 1;

    const obj: Record<string, unknown> = {};
    for (let c = 0; c < headers.length; c++) {
      const val = row[c] ?? '';
      obj[headers[c]] = options.inferTypes ? inferCellScalar(val) : val;
    }
    if (row.length > headers.length) {
      obj._extraColumns = row.slice(headers.length);
    }
    records.push(obj);
  }

  if (shortRowCount > 0 || extraCellRowCount > 0) {
    alerts.push({
      severity: 'warning',
      code: 'RAGGED_ROW_WIDTH',
      messageAr: `تنبيه بنية الجدول: ${shortRowCount} صفًا بأعمدة ناقصة و${extraCellRowCount} صفًا بأعمدة إضافية (حُفظت القيم الزائدة في _extraColumns دون حذف).`,
      messageEn: `Schema alert: ${shortRowCount} short rows and ${extraCellRowCount} overflow rows detected; extra values preserved in _extraColumns.`,
    });
  }

  const jsonText = JSON.stringify(records, null, options.prettyPrint === false ? 0 : 2);

  return {
    delimiter,
    headers,
    records,
    jsonText,
    rowCount: records.length,
    columnCount: headers.length,
    alerts,
  };
}

function flattenObjectEntry(
  obj: Record<string, unknown>,
  prefix: string,
  out: Record<string, unknown>,
  state: { flattenedCount: number }
): void {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      state.flattenedCount += 1;
      flattenObjectEntry(v as Record<string, unknown>, key, out, state);
    } else if (Array.isArray(v)) {
      state.flattenedCount += 1;
      out[key] = JSON.stringify(v);
    } else {
      out[key] = v;
    }
  }
}

function neutralizeCsvFormula(cell: string): { value: string; guarded: boolean } {
  if (/^[=+\-@\t\r]/.test(cell) && !/^-\d+(?:\.\d+)?$/.test(cell.trim())) {
    return { value: `'${cell}`, guarded: true };
  }
  return { value: cell, guarded: false };
}

/**
 * Converts JSON (array of objects, single object, or object wrapping a primary array) into RFC-4180 CSV
 * with explicit nested-key handling, union schema coverage, optional UTF-8 BOM, and formula injection shielding.
 */
export function convertJsonToCsv(
  jsonText: string,
  options: {
    delimiter?: ',' | ';' | '\t';
    includeBom?: boolean;
    flattenNested?: boolean;
    escapeFormulas?: boolean;
  } = {}
): JsonToCsvResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON';
    throw new Error(`صيغة JSON غير صالحة: ${msg}`);
  }

  const alerts: FileConversionAlert[] = [];
  let sourceArray: unknown[];

  if (Array.isArray(parsed)) {
    sourceArray = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const entries = Object.entries(parsed as Record<string, unknown>);
    const arrayProp = entries.find(([, val]) => Array.isArray(val) && val.length > 0);
    if (arrayProp) {
      sourceArray = arrayProp[1] as unknown[];
      alerts.push({
        severity: 'info',
        code: 'EXTRACTED_NESTED_ARRAY',
        messageAr: `تم استخراج المصفوفة الرئيسية من المفتاح "${arrayProp[0]}" (${sourceArray.length} سجل) للتحويل إلى جدول CSV.`,
        messageEn: `Extracted primary data array from root key "${arrayProp[0]}" (${sourceArray.length} records).`,
      });
    } else {
      sourceArray = [parsed];
      alerts.push({
        severity: 'info',
        code: 'SINGLE_OBJECT_WRAPPED',
        messageAr: 'كان الإدخال كائن JSON مفردًا؛ تم تحويله إلى صف واحد في جدول CSV.',
        messageEn: 'Input was a single JSON object; wrapped into a 1-row CSV table.',
      });
    }
  } else {
    throw new Error('يتطلب التحويل إلى CSV مصفوفة JSON أو كائنًا يحتوي على بيانات مهيكلة.');
  }

  if (sourceArray.length === 0) {
    throw new Error('مصفوفة JSON فارغة ولا تحتوي على صفوف للتصدير.');
  }

  const flattenNested = options.flattenNested !== false;
  const flattenState = { flattenedCount: 0 };
  const normalizedRecords: Array<Record<string, unknown>> = [];
  const headerSet = new Set<string>();
  const keySignatures = new Set<string>();

  for (let i = 0; i < sourceArray.length; i++) {
    const item = sourceArray[i];
    let flat: Record<string, unknown> = {};
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      if (flattenNested) {
        flattenObjectEntry(item as Record<string, unknown>, '', flat, flattenState);
      } else {
        for (const [k, v] of Object.entries(item as Record<string, unknown>)) {
          if (v !== null && typeof v === 'object') {
            flattenState.flattenedCount += 1;
            flat[k] = JSON.stringify(v);
          } else {
            flat[k] = v;
          }
        }
      }
    } else {
      flat = { value: item };
    }

    const keys = Object.keys(flat);
    keySignatures.add(keys.join('|'));
    for (const key of keys) {
      headerSet.add(key);
    }
    normalizedRecords.push(flat);
  }

  if (flattenState.flattenedCount > 0) {
    alerts.push({
      severity: 'warning',
      code: 'NESTED_JSON_TRANSFORMED',
      messageAr: flattenNested
        ? `تم تسطيح ${flattenState.flattenedCount} حقل/مصفوفة متداخلة (مثل key.subkey أو نص JSON) للحفاظ على كافة البيانات داخل أعمدة CSV.`
        : `تم تحويل ${flattenState.flattenedCount} حقل متداخل إلى نص JSON داخل الخلية دون حذف أي بيانات.`,
      messageEn: `${flattenState.flattenedCount} nested objects/arrays were ${flattenNested ? 'flattened cleanly' : 'serialized'} so zero values were dropped.`,
    });
  }

  if (keySignatures.size > 1) {
    alerts.push({
      severity: 'warning',
      code: 'HETEROGENEOUS_JSON_KEYS',
      messageAr: 'تحتوي عناصر JSON على مفاتيح غير متطابقة؛ تم دمج جميع المفاتيح في ترويسة الجدول وترك القيم غير الموجودة فارغة.',
      messageEn: 'JSON records had varying keys; unified all columns in the header and left absent cells empty.',
    });
  }

  const headers = Array.from(headerSet);
  let formulaGuardedCount = 0;
  const rows: string[][] = [headers];

  for (const rec of normalizedRecords) {
    const row = headers.map((header) => {
      const raw = rec[header];
      let text =
        raw === null || raw === undefined
          ? ''
          : typeof raw === 'object'
          ? JSON.stringify(raw)
          : String(raw);

      if (options.escapeFormulas !== false) {
        const res = neutralizeCsvFormula(text);
        text = res.value;
        if (res.guarded) formulaGuardedCount += 1;
      }
      return text;
    });
    rows.push(row);
  }

  if (formulaGuardedCount > 0) {
    alerts.push({
      severity: 'info',
      code: 'CSV_FORMULA_SHIELDED',
      messageAr: `تم تأمين ${formulaGuardedCount} خلية تبدأ برموز صيغ (= أو + أو @) بعلامة اقتباس مفردة لمنع تنفيذ أوامر داخل Excel.`,
      messageEn: `Protected ${formulaGuardedCount} formula-prefixed cells against Excel CSV injection.`,
    });
  }

  const delimiter = options.delimiter ?? ',';
  const includeBom = options.includeBom !== false;
  const body = rows
    .map((r) =>
      r
        .map((cell) => {
          const escaped = cell.replace(/"/g, '""');
          return /[",\n\r;\t]/.test(cell) || cell.includes(delimiter)
            ? `"${escaped}"`
            : escaped;
        })
        .join(delimiter)
    )
    .join('\r\n');

  const csvText = `${includeBom ? '\uFEFF' : ''}${body}`;

  return {
    headers,
    rows,
    csvText,
    rowCount: normalizedRecords.length,
    columnCount: headers.length,
    flattenedNestedCount: flattenState.flattenedCount,
    formulaGuardedCount,
    alerts,
  };
}

function renderMarkdownInline(raw: string, tracker?: { neutralized: number }): string {
  // Handle inline code spans first so inner markdown characters are untouched
  const placeholders: string[] = [];
  let text = raw.replace(/`([^`]+)`/g, (_, code) => {
    const idx = placeholders.length;
    placeholders.push(`<code>${escapeHtmlText(code)}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  text = escapeHtmlText(text);

  // Links: [text](url)
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
    const safeHref = sanitizeLinkHref(href);
    if (safeHref === '#' && href.trim() !== '#' && tracker) {
      tracker.neutralized += 1;
    }
    return `<a href="${safeHref}" rel="noopener noreferrer">${label}</a>`;
  });

  // Bold + Italic
  text = text
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_]+)__/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/(^|\s)_([^_]+)_/g, '$1<em>$2</em>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>');

  return text.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => placeholders[Number(idx)] ?? '');
}

/**
 * Converts Markdown (including GFM tables, lists, headings, blockquotes, fenced code) OR Plain TXT
 * into strictly sanitized HTML5 fragment + complete standalone document with automatic RTL support.
 */
export function convertTextOrMarkdownToHtml(
  inputText: string,
  options: {
    mode: 'markdown' | 'txt';
    title?: string;
    direction?: 'auto' | 'rtl' | 'ltr';
  }
): MarkdownHtmlResult {
  const rep = attemptMojibakeRepair((inputText ?? '').replace(/^\uFEFF/, ''));
  const cleanedUni = cleanUnicodeExtractedText(rep.text);
  const clean = cleanedUni.text.replace(/\r\n?/g, '\n');
  const title = (options.title ?? (options.mode === 'markdown' ? 'Markdown Document' : 'Text Document')).trim();
  const alerts: FileConversionAlert[] = [];

  if (rep.repaired) {
    alerts.push({
      severity: 'info',
      code: 'MOJIBAKE_REPAIRED',
      messageAr: `تم إصلاح تشوه الترميز (${rep.repairedFrom}) لعرض النص بوضوح.`,
      messageEn: `Repaired garbled text encoding (${rep.repairedFrom}) for clean rendering.`,
    });
  }
  if (cleanedUni.changedPresentationForms) {
    alerts.push({
      severity: 'info',
      code: 'ARABIC_FORMS_NORMALIZED',
      messageAr: 'تم تحويل حروف أشكال العرض العربية المنفصلة إلى Unicode قياسي.',
      messageEn: 'Normalized Arabic Presentation Forms glyphs to standard Unicode text.',
    });
  }

  if (!clean.trim()) {
    alerts.push({
      severity: 'warning',
      code: 'EMPTY_TEXT',
      messageAr: 'النص المدخل فارغ.',
      messageEn: 'Input text is empty.',
    });
  }

  let fragmentHtml = '';
  let headingCount = 0;
  let tableCount = 0;
  let codeBlockCount = 0;
  const linkTracker = { neutralized: 0 };

  if (options.mode === 'txt') {
    const paragraphs = clean
      .split(/\n{2,}/)
      .map((block) => block.trim())
      .filter(Boolean);

    fragmentHtml = paragraphs
      .map((block) => `<p>${escapeHtmlText(block).replace(/\n/g, '<br/>')}</p>`)
      .join('\n');
  } else {
    const lines = clean.split('\n');
    const out: string[] = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i += 1;
        continue;
      }

      // Fenced code block ```
      if (/^```/.test(trimmed)) {
        codeBlockCount += 1;
        const lang = escapeHtmlText(trimmed.slice(3).trim());
        const codeLines: string[] = [];
        i += 1;
        while (i < lines.length && !/^```/.test(lines[i].trim())) {
          codeLines.push(lines[i]);
          i += 1;
        }
        i += 1; // skip closing ```
        out.push(
          `<pre dir="ltr"><code${lang ? ` class="language-${lang}"` : ''}>${escapeHtmlText(
            codeLines.join('\n')
          )}</code></pre>`
        );
        continue;
      }

      // ATX headings (# ... ######)
      const hMatch = line.match(/^\s*(#{1,6})\s+(.+)$/);
      if (hMatch) {
        headingCount += 1;
        const lvl = hMatch[1].length;
        const content = renderMarkdownInline(hMatch[2].replace(/\s+#*\s*$/, ''), linkTracker);
        out.push(`<h${lvl}>${content}</h${lvl}>`);
        i += 1;
        continue;
      }

      // Horizontal rule
      if (/^(\*\s*\*\s*\*|-\s*-\s*-|_\s*_\s*_)\s*$/.test(trimmed)) {
        out.push('<hr/>');
        i += 1;
        continue;
      }

      // GFM Pipe Table
      if (
        trimmed.includes('|') &&
        i + 1 < lines.length &&
        /^\s*\|?\s*:?-{2,}:?(\s*\|\s*:?-{2,}:?)*\s*\|?\s*$/.test(lines[i + 1])
      ) {
        tableCount += 1;
        const splitRow = (r: string) =>
          r
            .trim()
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((c) => c.trim());

        const headers = splitRow(line);
        i += 2; // skip header & separator row
        const bodyRows: string[][] = [];
        while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
          bodyRows.push(splitRow(lines[i]));
          i += 1;
        }

        const thead = `<thead><tr>${headers
          .map((h) => `<th>${renderMarkdownInline(h, linkTracker)}</th>`)
          .join('')}</tr></thead>`;
        const tbody = `<tbody>${bodyRows
          .map(
            (r) =>
              `<tr>${headers
                .map((_, cIdx) => `<td>${renderMarkdownInline(r[cIdx] ?? '', linkTracker)}</td>`)
                .join('')}</tr>`
          )
          .join('')}</tbody>`;
        out.push(`<table>${thead}${tbody}</table>`);
        continue;
      }

      // Blockquote
      if (/^\s*>\s?/.test(line)) {
        const quoteLines: string[] = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
          i += 1;
        }
        out.push(
          `<blockquote><p>${renderMarkdownInline(quoteLines.join(' '), linkTracker)}</p></blockquote>`
        );
        continue;
      }

      // Unordered List
      if (/^\s*[-*+]\s+/.test(line)) {
        const items: string[] = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
          items.push(
            `<li>${renderMarkdownInline(lines[i].replace(/^\s*[-*+]\s+/, ''), linkTracker)}</li>`
          );
          i += 1;
        }
        out.push(`<ul>${items.join('')}</ul>`);
        continue;
      }

      // Ordered List
      if (/^\s*\d+\.\s+/.test(line)) {
        const items: string[] = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          items.push(
            `<li>${renderMarkdownInline(lines[i].replace(/^\s*\d+\.\s+/, ''), linkTracker)}</li>`
          );
          i += 1;
        }
        out.push(`<ol>${items.join('')}</ol>`);
        continue;
      }

      // Regular paragraph lines merged until blank line or block starter
      const pLines: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        !/^\s*(#{1,6}\s+|[-*+]\s+|\d+\.\s+|>\s?|```)/.test(lines[i])
      ) {
        pLines.push(lines[i].trim());
        i += 1;
      }
      out.push(`<p>${renderMarkdownInline(pLines.join(' '), linkTracker)}</p>`);
    }

    fragmentHtml = out.join('\n');
  }

  // Strictly pass through our XSS HTML sanitizer!
  const sanitized = sanitizeHtmlForPdfConversion(fragmentHtml);
  const totalStrippedUnsafe = sanitized.strippedUnsafeTagsCount + linkTracker.neutralized;
  const plainText = sanitized.html
    .replace(/<\/(p|li|tr|h[1-6]|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const isRtl =
    options.direction === 'rtl'
      ? true
      : options.direction === 'ltr'
      ? false
      : sanitized.isRtl || containsArabicText(clean);

  if (totalStrippedUnsafe > 0) {
    alerts.push({
      severity: 'warning',
      code: 'XSS_TAGS_STRIPPED',
      messageAr: `تمت إزالة أو تحييد ${totalStrippedUnsafe} عنصرًا أو رابطًا غير آمن (script / on* / javascript:) قبل المعاينة والتصدير.`,
      messageEn: `Removed or neutralized ${totalStrippedUnsafe} unsafe HTML/link constructs prior to preview and export.`,
    });
  }

  const fullHtmlDocument = `<!DOCTYPE html>
<html lang="${isRtl ? 'ar' : 'en'}" dir="${isRtl ? 'rtl' : 'ltr'}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtmlText(title)}</title>
<style>
  body { font-family: "IBM Plex Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif; max-width: 840px; margin: 2.5rem auto; padding: 0 1.25rem; line-height: 1.75; color: #0f172a; background: #ffffff; }
  h1, h2, h3, h4 { color: #1e1b4b; margin-top: 1.5rem; margin-bottom: 0.75rem; }
  table { width: 100%; border-collapse: collapse; margin: 1.25rem 0; font-size: 0.95rem; }
  th, td { border: 1px solid #cbd5e1; padding: 0.55rem 0.75rem; text-align: start; }
  th { background: #1e1b4b; color: #ffffff; }
  tr:nth-child(even) td { background: #f8fafc; }
  blockquote { border-inline-start: 4px solid #7c3aed; margin: 1rem 0; padding: 0.5rem 1rem; background: #f5f3ff; color: #3b0764; }
  pre { background: #0f172a; color: #e2e8f0; padding: 1rem; border-radius: 8px; overflow-x: auto; direction: ltr; text-align: left; }
  code { font-family: monospace; background: #f1f5f9; padding: 0.15rem 0.35rem; border-radius: 4px; font-size: 0.9em; }
  pre code { background: transparent; padding: 0; }
  hr { border: 0; border-top: 1px solid #e2e8f0; margin: 1.5rem 0; }
</style>
</head>
<body>
${sanitized.html}
</body>
</html>`;

  return {
    sanitizedHtmlFragment: sanitized.html,
    fullHtmlDocument,
    plainText,
    isRtl,
    headingCount,
    tableCount,
    codeBlockCount,
    strippedUnsafeTagsCount: totalStrippedUnsafe,
    alerts,
  };
}

/**
 * Cleanly converts sanitized HTML back into readable Markdown (headings, tables, lists, links, emphasis).
 */
export function convertHtmlToMarkdown(rawHtml: string): {
  markdown: string;
  strippedUnsafeTagsCount: number;
} {
  const sanitized = sanitizeHtmlForPdfConversion(rawHtml);
  let md = sanitized.html
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, '');

  md = md
    .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, lvl, inner) => {
      const text = inner.replace(/<[^>]+>/g, '').trim();
      return `\n${'#'.repeat(Number(lvl))} ${text}\n\n`;
    })
    .replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi, (_, code) => {
      return `\n\`\`\`\n${code.trim()}\n\`\`\`\n\n`;
    })
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**')
    .replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*')
    .replace(/<a[^>]+href=(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi, (_, _q, href, label) => {
      return `[${label.replace(/<[^>]+>/g, '').trim()}](${sanitizeLinkHref(href)})`;
    })
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '- $1\n')
    .replace(/<tr[^>]*>([\s\S]*?)<\/tr>/gi, (_full: string, rowHtml: string) => {
      const matches = Array.from(rowHtml.matchAll(/<(th|td)[^>]*>([\s\S]*?)<\/\1>/gi));
      const cells = matches.map((m) =>
        m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
      );
      const isHeader = matches.length > 0 && matches.every((m) => m[1].toLowerCase() === 'th');
      if (cells.length === 0) return '';
      const rowLine = `| ${cells.join(' | ')} |\n`;
      return isHeader ? `${rowLine}| ${cells.map(() => '---').join(' | ')} |\n` : rowLine;
    })
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|blockquote|ul|ol|table)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');

  md = md
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    markdown: md,
    strippedUnsafeTagsCount: sanitized.strippedUnsafeTagsCount,
  };
}

function bytesToHex(bytes: Uint8Array, limit = 16): string {
  return Array.from(bytes.slice(0, limit))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');
}

function extractXmlTag(xml: string, tagName: string): string {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = xml.match(new RegExp(`<(?:[a-zA-Z0-9_-]+:)?${escaped}\\b[^>]*>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_-]+:)?${escaped}>`, 'i'));
  return m ? m[1].replace(/<[^>]+>/g, '').trim() : '';
}

function parsePngDimensions(bytes: Uint8Array): { width: number; height: number; bitDepth: number } | null {
  if (bytes.length < 26) return null;
  if (bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes[2] !== 0x4e || bytes[3] !== 0x47) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16, false);
  const height = view.getUint32(20, false);
  const bitDepth = bytes[24];
  return { width, height, bitDepth };
}

function parseJpegInfo(bytes: Uint8Array): { width: number; height: number; hasExif: boolean } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  let width = 0;
  let height = 0;
  let hasExif = false;

  while (offset + 4 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = bytes[offset + 1];
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0xe1) hasExif = true;
    const len = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (len < 2) break;

    if (
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf)
    ) {
      if (offset + 8 < bytes.length) {
        height = (bytes[offset + 5] << 8) | bytes[offset + 6];
        width = (bytes[offset + 7] << 8) | bytes[offset + 8];
      }
      break;
    }
    offset += 2 + len;
  }

  return { width, height, hasExif };
}

function parseGifDimensions(bytes: Uint8Array): { width: number; height: number; version: string } | null {
  if (bytes.length < 10) return null;
  const sig = String.fromCharCode(...bytes.slice(0, 6));
  if (sig !== 'GIF87a' && sig !== 'GIF89a') return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    width: view.getUint16(6, true),
    height: view.getUint16(8, true),
    version: sig,
  };
}

function parseBmpDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 26 || bytes[0] !== 0x42 || bytes[1] !== 0x4d) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    width: view.getInt32(18, true),
    height: Math.abs(view.getInt32(22, true)),
  };
}

/**
 * Inspects true binary file signatures (`Magic Bytes`), validates against extension spoofing,
 * detects BOM/UTF encoding, and extracts metadata locally from PDF, OOXML, ODF, ZIP, Images, and Text files.
 */
export async function inspectFileBinaryAndMetadata(
  bytes: Uint8Array,
  fileName: string,
  claimedMime = ''
): Promise<FileMetadataReport> {
  const extMatch = fileName.toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = extMatch ? extMatch[1] : '';
  const magicBytesHex = bytesToHex(bytes, 16);
  const warnings: FileConversionAlert[] = [];
  const properties: FileMetadataEntry[] = [];

  let detectedMime = 'application/octet-stream';
  let detectedFormatLabelAr = 'بيانات ثنائية عامة';
  let detectedFormatLabelEn = 'Binary Data';
  let encodingLabel = 'Binary';
  let hasBom = false;
  let extensionMatchesSignature = true;
  let zipEntriesPreview: FileMetadataReport['zipEntriesPreview'];

  const startsWith = (...sig: number[]) =>
    bytes.length >= sig.length && sig.every((b, idx) => bytes[idx] === b);

  // Check BOM first for text classification
  if (startsWith(0xef, 0xbb, 0xbf)) {
    hasBom = true;
    encodingLabel = 'UTF-8 (with BOM)';
  } else if (startsWith(0xff, 0xfe)) {
    hasBom = true;
    encodingLabel = 'UTF-16 LE BOM';
  } else if (startsWith(0xfe, 0xff)) {
    hasBom = true;
    encodingLabel = 'UTF-16 BE BOM';
  }

  // 1. PDF (%PDF-)
  if (startsWith(0x25, 0x50, 0x44, 0x46, 0x2d)) {
    detectedMime = 'application/pdf';
    detectedFormatLabelAr = 'مستند PDF';
    detectedFormatLabelEn = 'PDF Document';
    extensionMatchesSignature = ext === '' || ext === 'pdf';
    try {
      const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
      properties.push(
        { key: 'pageCount', labelAr: 'عدد الصفحات', labelEn: 'Page Count', value: String(pdfDoc.getPageCount()) },
        { key: 'isEncrypted', labelAr: 'حالة التشفير', labelEn: 'Encrypted', value: pdfDoc.isEncrypted ? 'Yes' : 'No' }
      );
      if (pdfDoc.getTitle()) properties.push({ key: 'title', labelAr: 'العنوان', labelEn: 'Title', value: pdfDoc.getTitle()! });
      if (pdfDoc.getAuthor()) properties.push({ key: 'author', labelAr: 'المؤلف', labelEn: 'Author', value: pdfDoc.getAuthor()! });
      if (pdfDoc.getSubject()) properties.push({ key: 'subject', labelAr: 'الموضوع', labelEn: 'Subject', value: pdfDoc.getSubject()! });
      if (pdfDoc.getCreator()) properties.push({ key: 'creator', labelAr: 'برنامج الإنشاء', labelEn: 'Creator', value: pdfDoc.getCreator()! });
      if (pdfDoc.getProducer()) properties.push({ key: 'producer', labelAr: 'المنتج (Producer)', labelEn: 'Producer', value: pdfDoc.getProducer()! });
      const created = pdfDoc.getCreationDate();
      if (created) properties.push({ key: 'createdAt', labelAr: 'تاريخ الإنشاء', labelEn: 'Creation Date', value: created.toISOString() });
    } catch {
      warnings.push({
        severity: 'warning',
        code: 'PDF_HEADER_CORRUPT',
        messageAr: 'الترويسة %PDF موجودة لكن بنية PDF الداخلية تالفة أو ناقصة.',
        messageEn: 'PDF signature header present, but internal PDF cross-reference structure failed to parse.',
      });
    }
  }
  // 2. ZIP / OOXML / ODF (PK\x03\x04 or empty PK\x05\x06)
  else if (startsWith(0x50, 0x4b, 0x03, 0x04) || startsWith(0x50, 0x4b, 0x05, 0x06)) {
    detectedMime = 'application/zip';
    detectedFormatLabelAr = 'أرشيف مضغوط ZIP';
    detectedFormatLabelEn = 'ZIP Archive';

    try {
      const zip = await JSZip.loadAsync(bytes);
      const entryNames = Object.keys(zip.files);
      const zipEntries: NonNullable<FileMetadataReport['zipEntriesPreview']> = [];
      let unsafePathCount = 0;

      for (const name of entryNames) {
        const zObj = zip.files[name];
        const unsafe = name.includes('..') || name.startsWith('/') || name.startsWith('\\') || name.includes('\0');
        if (unsafe) unsafePathCount += 1;
        const internal = zObj as unknown as {
          _data?: { compressedSize?: number; uncompressedSize?: number };
        };
        zipEntries.push({
          name,
          compressedSize: internal._data?.compressedSize ?? 0,
          uncompressedSize: internal._data?.uncompressedSize ?? 0,
          isDirectory: zObj.dir,
          hasUnsafePath: unsafe,
        });
      }
      zipEntriesPreview = zipEntries.slice(0, 40);

      if (unsafePathCount > 0) {
        warnings.push({
          severity: 'warning',
          code: 'ZIP_SLIP_PATHS_DETECTED',
          messageAr: `تحذير أمني: تم رصد ${unsafePathCount} مسارًا غير آمن (Zip Slip ../) داخل الأرشيف!`,
          messageEn: `Security Alert: Detected ${unsafePathCount} unsafe path traversal entries (../) inside ZIP archive!`,
        });
      }

      const odfMime = (await zip.file('mimetype')?.async('string'))?.trim();

      if (zip.file('word/document.xml')) {
        detectedMime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        detectedFormatLabelAr = 'مستند Word (.docx)';
        detectedFormatLabelEn = 'Microsoft Word (DOCX)';
        extensionMatchesSignature = ext === '' || ext === 'docx';
      } else if (zip.file('xl/workbook.xml')) {
        detectedMime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        detectedFormatLabelAr = 'جدول Excel (.xlsx)';
        detectedFormatLabelEn = 'Microsoft Excel (XLSX)';
        extensionMatchesSignature = ext === '' || ext === 'xlsx';
      } else if (zip.file('ppt/presentation.xml')) {
        detectedMime = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
        detectedFormatLabelAr = 'عرض PowerPoint (.pptx)';
        detectedFormatLabelEn = 'Microsoft PowerPoint (PPTX)';
        extensionMatchesSignature = ext === '' || ext === 'pptx';
      } else if (odfMime === 'application/vnd.oasis.opendocument.text') {
        detectedMime = odfMime;
        detectedFormatLabelAr = 'مستند OpenDocument (.odt)';
        detectedFormatLabelEn = 'OpenDocument Text (ODT)';
        extensionMatchesSignature = ext === '' || ext === 'odt';
      } else if (odfMime === 'application/vnd.oasis.opendocument.spreadsheet') {
        detectedMime = odfMime;
        detectedFormatLabelAr = 'جدول OpenDocument (.ods)';
        detectedFormatLabelEn = 'OpenDocument Spreadsheet (ODS)';
        extensionMatchesSignature = ext === '' || ext === 'ods';
      } else if (odfMime === 'application/vnd.oasis.opendocument.presentation') {
        detectedMime = odfMime;
        detectedFormatLabelAr = 'عرض OpenDocument (.odp)';
        detectedFormatLabelEn = 'OpenDocument Presentation (ODP)';
        extensionMatchesSignature = ext === '' || ext === 'odp';
      } else {
        extensionMatchesSignature = ext === '' || ['zip', 'jar', 'epub', 'apk'].includes(ext);
      }

      properties.push({
        key: 'archiveEntries',
        labelAr: 'عدد الملفات داخل الأرشيف',
        labelEn: 'Archive Entries',
        value: String(entryNames.length),
      });

      const coreXml = await zip.file('docProps/core.xml')?.async('string');
      if (coreXml) {
        const title = extractXmlTag(coreXml, 'title');
        const creator = extractXmlTag(coreXml, 'creator');
        const lastMod = extractXmlTag(coreXml, 'lastModifiedBy');
        const created = extractXmlTag(coreXml, 'created');
        const modified = extractXmlTag(coreXml, 'modified');
        if (title) properties.push({ key: 'title', labelAr: 'عنوان المستند', labelEn: 'Title', value: title });
        if (creator) properties.push({ key: 'creator', labelAr: 'المؤلف', labelEn: 'Author / Creator', value: creator });
        if (lastMod) properties.push({ key: 'lastModifiedBy', labelAr: 'آخر تعديل بواسطة', labelEn: 'Last Modified By', value: lastMod });
        if (created) properties.push({ key: 'created', labelAr: 'تاريخ الإنشاء', labelEn: 'Created', value: created });
        if (modified) properties.push({ key: 'modified', labelAr: 'تاريخ التعديل', labelEn: 'Modified', value: modified });
      }

      const appXml = await zip.file('docProps/app.xml')?.async('string');
      if (appXml) {
        const app = extractXmlTag(appXml, 'Application');
        const pages = extractXmlTag(appXml, 'Pages');
        const slides = extractXmlTag(appXml, 'Slides');
        if (app) properties.push({ key: 'application', labelAr: 'التطبيق المنشئ', labelEn: 'Application', value: app });
        if (pages) properties.push({ key: 'pages', labelAr: 'الصفحات الموثقة', labelEn: 'Documented Pages', value: pages });
        if (slides) properties.push({ key: 'slides', labelAr: 'الشرائح الموثقة', labelEn: 'Documented Slides', value: slides });
      }

      const odfMeta = await zip.file('meta.xml')?.async('string');
      if (odfMeta) {
        const title = extractXmlTag(odfMeta, 'title');
        const generator = extractXmlTag(odfMeta, 'generator');
        const creator = extractXmlTag(odfMeta, 'initial-creator') || extractXmlTag(odfMeta, 'creator');
        const created = extractXmlTag(odfMeta, 'creation-date');
        if (title) properties.push({ key: 'title', labelAr: 'عنوان المستند', labelEn: 'Title', value: title });
        if (creator) properties.push({ key: 'creator', labelAr: 'المؤلف', labelEn: 'Creator', value: creator });
        if (generator) properties.push({ key: 'generator', labelAr: 'المولّد', labelEn: 'Generator', value: generator });
        if (created) properties.push({ key: 'created', labelAr: 'تاريخ الإنشاء', labelEn: 'Created', value: created });
      }
    } catch {
      warnings.push({
        severity: 'warning',
        code: 'ZIP_CONTAINER_DAMAGED',
        messageAr: 'ترويسة ZIP موجودة لكن الفهرس المركزي للأرشيف تالف أو غير مكتمل.',
        messageEn: 'ZIP signature found, but central directory structure failed to load.',
      });
    }
  }
  // 3. PNG
  else if (startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) {
    detectedMime = 'image/png';
    detectedFormatLabelAr = 'صورة PNG';
    detectedFormatLabelEn = 'PNG Image';
    extensionMatchesSignature = ext === '' || ext === 'png';
    const dim = parsePngDimensions(bytes);
    if (dim) {
      properties.push(
        { key: 'dimensions', labelAr: 'الأبعاد (بكسل)', labelEn: 'Dimensions (px)', value: `${dim.width} × ${dim.height}` },
        { key: 'bitDepth', labelAr: 'عمق اللون', labelEn: 'Bit Depth', value: `${dim.bitDepth}-bit` }
      );
    }
  }
  // 4. JPEG
  else if (startsWith(0xff, 0xd8, 0xff)) {
    detectedMime = 'image/jpeg';
    detectedFormatLabelAr = 'صورة JPEG';
    detectedFormatLabelEn = 'JPEG Image';
    extensionMatchesSignature = ext === '' || ext === 'jpg' || ext === 'jpeg';
    const jpg = parseJpegInfo(bytes);
    if (jpg) {
      if (jpg.width > 0) {
        properties.push({ key: 'dimensions', labelAr: 'الأبعاد (بكسل)', labelEn: 'Dimensions (px)', value: `${jpg.width} × ${jpg.height}` });
      }
      properties.push({ key: 'exifPresent', labelAr: 'بيانات EXIF (APP1)', labelEn: 'EXIF APP1 Marker', value: jpg.hasExif ? 'Present' : 'Absent' });
    }
  }
  // 5. GIF
  else if (startsWith(0x47, 0x49, 0x46, 0x38)) {
    detectedMime = 'image/gif';
    detectedFormatLabelAr = 'صورة GIF';
    detectedFormatLabelEn = 'GIF Image';
    extensionMatchesSignature = ext === '' || ext === 'gif';
    const gif = parseGifDimensions(bytes);
    if (gif) {
      properties.push(
        { key: 'dimensions', labelAr: 'الأبعاد (بكسل)', labelEn: 'Dimensions (px)', value: `${gif.width} × ${gif.height}` },
        { key: 'gifVersion', labelAr: 'الإصدار', labelEn: 'GIF Spec', value: gif.version }
      );
    }
  }
  // 6. BMP
  else if (startsWith(0x42, 0x4d)) {
    detectedMime = 'image/bmp';
    detectedFormatLabelAr = 'صورة BMP';
    detectedFormatLabelEn = 'Bitmap Image (BMP)';
    extensionMatchesSignature = ext === '' || ext === 'bmp';
    const bmp = parseBmpDimensions(bytes);
    if (bmp) {
      properties.push({ key: 'dimensions', labelAr: 'الأبعاد (بكسل)', labelEn: 'Dimensions (px)', value: `${bmp.width} × ${bmp.height}` });
    }
  }
  // 7. WebP
  else if (
    bytes.length >= 12 &&
    startsWith(0x52, 0x49, 0x46, 0x46) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    detectedMime = 'image/webp';
    detectedFormatLabelAr = 'صورة WebP';
    detectedFormatLabelEn = 'WebP Image';
    extensionMatchesSignature = ext === '' || ext === 'webp';
  }
  // 8. TIFF
  else if (startsWith(0x49, 0x49, 0x2a, 0x00) || startsWith(0x4d, 0x4d, 0x00, 0x2a)) {
    detectedMime = 'image/tiff';
    detectedFormatLabelAr = 'صورة TIFF';
    detectedFormatLabelEn = 'TIFF Image';
    extensionMatchesSignature = ext === '' || ext === 'tif' || ext === 'tiff';
  }
  // 9. Text-based payloads (UTF-8, UTF-16, Windows-1256 Arabic, ISO-8859-6, Windows-1252, Windows-1251, etc.)
  else {
    const sampleSlice = bytes.slice(0, Math.min(bytes.length, 64 * 1024));
    const smart = decodeTextBytesSmart(sampleSlice);
    const nonPrintableRatio =
      smart.text.length > 0
        ? (smart.text.match(/[\u0000-\u0008\u000E-\u001F\uFFFD]/g) ?? []).length / smart.text.length
        : 1;
    const isValidText = bytes.length === 0 || (!smart.text.includes('\u0000') && nonPrintableRatio < 0.08);

    if (isValidText) {
      encodingLabel = smart.encodingLabel;
      const decoded = smart.text;
      const trimmed = decoded.replace(/^\uFEFF/, '').trim();
      const lines = decoded.split(/\r?\n/).length;
      const words = trimmed ? trimmed.split(/\s+/).length : 0;
      const scriptInfo = detectScriptsInText(trimmed);

      properties.push(
        { key: 'lineCount', labelAr: 'عدد الأسطر (العينة)', labelEn: 'Line Count (sample)', value: String(lines) },
        { key: 'wordCount', labelAr: 'عدد الكلمات (العينة)', labelEn: 'Word Count (sample)', value: String(words) },
        { key: 'detectedScripts', labelAr: 'اللغات المكتشفة', labelEn: 'Detected Scripts', value: scriptInfo.scripts.join(' + ') },
        { key: 'arabicDetected', labelAr: 'اتجاه القراءة السائد', labelEn: 'Reading Direction', value: scriptInfo.dominantDirection === 'rtl' ? 'RTL (عربي)' : 'LTR' }
      );

      if (/^<svg\b/i.test(trimmed)) {
        detectedMime = 'image/svg+xml';
        detectedFormatLabelAr = 'رسوم متجهة SVG';
        detectedFormatLabelEn = 'SVG Vector';
        extensionMatchesSignature = ext === '' || ext === 'svg';
      } else if (/^<!doctype\s+html\b|^<html\b/i.test(trimmed)) {
        detectedMime = 'text/html';
        detectedFormatLabelAr = 'صفحة ويب HTML';
        detectedFormatLabelEn = 'HTML Document';
        extensionMatchesSignature = ext === '' || ['html', 'htm'].includes(ext);
      } else if (
        (trimmed.startsWith('{') || trimmed.startsWith('[')) &&
        (() => {
          try {
            JSON.parse(decodeTextBytesSmart(bytes).text.replace(/^\uFEFF/, ''));
            return true;
          } catch {
            return false;
          }
        })()
      ) {
        detectedMime = 'application/json';
        detectedFormatLabelAr = 'بيانات JSON';
        detectedFormatLabelEn = 'JSON Data';
        extensionMatchesSignature = ext === '' || ext === 'json';
      } else if (ext === 'csv' || ext === 'tsv') {
        detectedMime = 'text/csv';
        detectedFormatLabelAr = `جدول نصي CSV/TSV (${smart.encodingLabel})`;
        detectedFormatLabelEn = `CSV/TSV Table (${smart.encodingLabel})`;
        extensionMatchesSignature = true;
      } else if (ext === 'md' || ext === 'markdown') {
        detectedMime = 'text/markdown';
        detectedFormatLabelAr = `مستند Markdown (${smart.encodingLabel})`;
        detectedFormatLabelEn = `Markdown Document (${smart.encodingLabel})`;
        extensionMatchesSignature = true;
      } else {
        detectedMime = 'text/plain';
        detectedFormatLabelAr = `ملف نصي (${smart.encodingLabel})`;
        detectedFormatLabelEn = `Plain Text (${smart.encodingLabel})`;
        extensionMatchesSignature = ext === '' || ['txt', 'md', 'csv', 'tsv', 'log', 'json', 'html', 'xml', 'yaml', 'yml'].includes(ext);
      }
    } else {
      extensionMatchesSignature = false;
      warnings.push({
        severity: 'warning',
        code: 'UNKNOWN_BINARY_SIGNATURE',
        messageAr: 'لم تتطابق البصمة الثنائية مع الصيغ النصية أو المكتبية أو الصورية المعروفة.',
        messageEn: 'File magic bytes did not match a recognized text, document, archive, or image format.',
      });
    }
  }

  if (!extensionMatchesSignature) {
    warnings.push({
      severity: 'warning',
      code: 'EXTENSION_MISMATCH',
      messageAr: `تعارض امتداد الملف (.${ext || 'none'}) مع البصمة الثنائية الفعلية (${detectedMime})! قد يكون الملف مُعاد تسميته أو تالفًا.`,
      messageEn: `File extension (.${ext || 'none'}) disagrees with actual magic bytes (${detectedMime})!`,
    });
  }

  return {
    fileName,
    extension: ext || '(none)',
    claimedMime: claimedMime || 'unknown',
    detectedMime,
    detectedFormatLabelAr,
    detectedFormatLabelEn,
    magicBytesHex,
    byteLength: bytes.byteLength,
    extensionMatchesSignature,
    encodingLabel,
    hasBom,
    warnings,
    properties,
    zipEntriesPreview,
  };
}

export function buildSampleSimpleFiles(): {
  csvSample: string;
  jsonSample: string;
  markdownSample: string;
  txtSample: string;
} {
  return {
    csvSample: [
      'id,full_name,department,revenue_usd,city',
      '101,"سارة المنصور",التطوير الهندسي,12450,الرياض',
      '102,"خالد العتيبي",الأمن السيبراني,15800,جدة',
      '103,"Omar Hassan",Product Design,9600,Cairo',
      '104,"ليلى الشمري",تحليل البيانات,14200,دبي',
    ].join('\n'),
    jsonSample: JSON.stringify(
      [
        {
          id: 201,
          employee: { name: 'نورة القحطاني', city: 'الرياض' },
          skills: ['TypeScript', 'PDF Engines'],
          quotaUsd: 18500,
        },
        {
          id: 202,
          employee: { name: 'Tariq Ziad', city: 'Alexandria' },
          skills: ['Data Pipelines'],
          quotaUsd: 14200,
        },
      ],
      null,
      2
    ),
    markdownSample: [
      '# تقرير جاهزية منصة حلول الملفات (F-1)',
      '',
      'يدعم المحرك تحويل **Markdown** والنصوص العادية إلى **HTML5** و**PDF** مع دعم كامل للعربية RTL والجداول والكتل البرمجية.',
      '',
      '## جدول الفحوصات المنجزة',
      '',
      '| الوحدة | الصيغ المدعومة | الحالة |',
      '| :--- | :--- | :--- |',
      '| محول CSV ↔ JSON | CSV / TSV / JSON | جاهز ويدعم BOM |',
      '| محول Markdown | MD / TXT → HTML / PDF | جاهز ومنقى ضد XSS |',
      '| فاحص البيانات الوصفية | Magic Bytes + OOXML/PDF | فحص ثنائي كامل |',
      '',
      '> تنبيه أمان: يتم تجريد أي وسوم `<script>` أو أحداث غير موثوقة تلقائيًا قبل التصدير.',
      '',
      '```json',
      '{ "stage": "F-1", "engine": "browser-local", "rtl": true }',
      '```',
    ].join('\n'),
    txtSample: [
      'مذكرة تنفيذ داخلية - المرحلة F-1',
      '',
      'يوضح هذا النص البسيط كيفية تحويل ملفات TXT العربية والإنجليزية إلى مستند PDF منسق أو صفحة HTML جاهزة للطباعة والمشاركة.',
      '',
      '1. يتم اكتشاف اتجاه النص العربي RTL تلقائيًا.',
      '2. تُقسم الفقرات الطويلة بذكاء بين صفحات A4 دون قطع السطور.',
    ].join('\n'),
  };
}
