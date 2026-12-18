import { PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream } from 'pdf-lib';
import { buildZipArchive, type ZipEntryInput } from './zipArchive.ts';

export interface PdfPositionedTextToken {
  pageNumber: number; // 1-based
  str: string;
  /** Normalized 0..1 coordinates from top-left of page */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PdfExtractedPageText {
  pageNumber: number;
  text: string;
  tokens: PdfPositionedTextToken[];
  hasArabic: boolean;
}

export interface PdfSearchMatch {
  id: string;
  pageNumber: number;
  matchIndexInPage: number;
  matchedText: string;
  snippet: string;
  /** Matching token boxes on the page so UI can highlight hits visually */
  boxes: Array<{ x: number; y: number; width: number; height: number }>;
}

export interface PdfDetectedTable {
  id: string;
  pageNumber: number;
  titleAr: string;
  titleEn: string;
  isRtl: boolean;
  rows: string[][];
}

export interface PdfRawExtractedImage {
  id: string;
  pageNumber: number;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png';
  widthPx: number;
  heightPx: number;
  bytes: Uint8Array;
  extractionMethod: 'raw-dct-jpeg' | 'decoded-flate-png' | 'pdfjs-paint-png';
}

const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\uFE70-\uFEFF]/;

const ARCHAIC_GREEK_SHIFTED_RE = /[\u03D8-\u03FF]/;
const GREEK_COPTIC_SHIFTED_CHAR_RE = /[\u0380-\u03FC]/;
const COMBINING_DIGIT_SHIFTED_CHAR_RE = /[\u02F9-\u0302]/;
const SHIFTED_TATWEEL_CHAR_RE = /\u02F0/;
const GARBLED_EXOTIC_GID_CHAR_RE = /[\u08A0-\u0FFF\uE000-\uF8FF\uFFFD]/;

// Isolated or final forms of dual-joining Arabic letters + ة/ى whose boundary marks end-of-word
const ARABIC_WORD_END_FORMS = new Set<number>([
  0xfe8f, 0xfe90, 0xfe93, 0xfe94, 0xfe95, 0xfe96, 0xfe99, 0xfe9a, 0xfe9d, 0xfe9e,
  0xfea1, 0xfea2, 0xfea5, 0xfea6, 0xfeb1, 0xfeb2, 0xfeb5, 0xfeb6, 0xfeb9, 0xfeba,
  0xfebd, 0xfebe, 0xfec1, 0xfec2, 0xfec5, 0xfec6, 0xfec9, 0xfeca, 0xfecd, 0xfece,
  0xfed1, 0xfed2, 0xfed5, 0xfed6, 0xfed9, 0xfeda, 0xfedd, 0xfede, 0xfee1, 0xfee2,
  0xfee5, 0xfee6, 0xfee9, 0xfeea, 0xfeef, 0xfef0, 0xfef1, 0xfef2,
]);

// Initial or isolated forms of Arabic Presentation-B letters that start a new word cleanly
const ARABIC_WORD_START_FORMS = new Set<number>([
  0xfe81, 0xfe83, 0xfe85, 0xfe87, 0xfe89, 0xfe8b, 0xfe8d, 0xfe8f, 0xfe91, 0xfe95,
  0xfe97, 0xfe99, 0xfe9b, 0xfe9d, 0xfe9f, 0xfea1, 0xfea3, 0xfea5, 0xfea7, 0xfea9,
  0xfeab, 0xfead, 0xfeaf, 0xfeb1, 0xfeb3, 0xfeb5, 0xfeb7, 0xfeb9, 0xfebb, 0xfebd,
  0xfebf, 0xfec1, 0xfec3, 0xfec5, 0xfec7, 0xfec9, 0xfecb, 0xfecd, 0xfecf, 0xfed1,
  0xfed3, 0xfed5, 0xfed7, 0xfed9, 0xfedb, 0xfedd, 0xfedf, 0xfee1, 0xfee3, 0xfee5,
  0xfee7, 0xfee9, 0xfeeb, 0xfeed, 0xfef1, 0xfef3, 0xfef5, 0xfef7, 0xfef9, 0xfefb,
]);

export interface GarbledEncodingReport {
  isGarbled: boolean;
  suspectChars: number;
  totalNonSpace: number;
}

/**
 * Detects whether extracted PDF text comes from a broken/missing `/ToUnicode` CMap
 * or raw TrueType Glyph IDs mapped into Greek/Coptic, Combining Marks, Devanagari, Thai, Oriya, Tibetan, or PUA.
 */
export function detectGarbledPdfEncoding(text: string): GarbledEncodingReport {
  const compact = text.replace(/\s+/g, '');
  if (!compact) {
    return { isGarbled: false, suspectChars: 0, totalNonSpace: 0 };
  }

  let suspectChars = 0;
  let hasArchaicOrExotic = false;

  for (const ch of compact) {
    const code = ch.charCodeAt(0);
    if (
      code === 0x02f0 ||
      (code >= 0x02f9 && code <= 0x0302) ||
      (code >= 0x0384 && code <= 0x03ff) ||
      (code >= 0x08a0 && code <= 0x0fff) ||
      (code >= 0xe000 && code <= 0xf8ff) ||
      code === 0xfffd
    ) {
      suspectChars += 1;
      if (
        ARCHAIC_GREEK_SHIFTED_RE.test(ch) ||
        GARBLED_EXOTIC_GID_CHAR_RE.test(ch) ||
        code === 0x02f0 ||
        (code >= 0x02f9 && code <= 0x0302)
      ) {
        hasArchaicOrExotic = true;
      }
    }
  }

  const ratio = suspectChars / compact.length;
  const isGarbled =
    (hasArchaicOrExotic && suspectChars >= 2) ||
    (suspectChars >= 4 && ratio >= 0.08);

  return {
    isGarbled,
    suspectChars,
    totalNonSpace: compact.length,
  };
}

/**
 * Repairs deterministic offset-shifted Arabic Presentation Forms (`+0xFB00` from U+0380..03FC),
 * shifted tatweel (`0x02F0` -> `\u0640`), and shifted Arabic-Indic digits (`+0x0367` from U+02F9..0302),
 * restoring logical RTL reading order and Arabic typographic word boundaries.
 */
export function repairCorruptPdfTokenText(raw: string): {
  text: string;
  wasRepaired: boolean;
  stillGarbled: boolean;
} {
  if (!raw) return { text: '', wasRepaired: false, stillGarbled: false };

  let shiftedDigitsCount = 0;
  let shiftedArabicCount = 0;
  let exoticGidCount = 0;

  for (const ch of raw) {
    if (COMBINING_DIGIT_SHIFTED_CHAR_RE.test(ch)) shiftedDigitsCount += 1;
    else if (GREEK_COPTIC_SHIFTED_CHAR_RE.test(ch) || SHIFTED_TATWEEL_CHAR_RE.test(ch)) shiftedArabicCount += 1;
    else if (GARBLED_EXOTIC_GID_CHAR_RE.test(ch)) exoticGidCount += 1;
  }

  // If raw token uses un-invertible exotic GID blocks (U+08A0..0FFF etc.), flag for visual OCR
  if (exoticGidCount > 0) {
    return { text: raw, wasRepaired: false, stillGarbled: true };
  }

  if (shiftedDigitsCount === 0 && shiftedArabicCount === 0) {
    return { text: raw, wasRepaired: false, stillGarbled: false };
  }

  let mapped = '';
  let mappedArabicChars = 0;
  for (const ch of raw) {
    const cp = ch.charCodeAt(0);
    if (cp === 0x02f0) {
      mapped += '\u0640';
      mappedArabicChars += 1;
    } else if (cp >= 0x02f9 && cp <= 0x0302) {
      mapped += String.fromCharCode(cp + 0x0367);
    } else if (cp >= 0x0380 && cp <= 0x03fc) {
      const restored = String.fromCharCode(cp + 0xfb00);
      if (cp + 0xfb00 >= 0xfe70 && cp + 0xfb00 <= 0xfefc) {
        mappedArabicChars += 1;
      }
      mapped += restored;
    } else {
      mapped += ch;
    }
  }

  // Reverse visual-LTR Arabic Presentation-Form runs (including internal spaces/tatweel) into logical RTL order
  let logical = mapped;
  if (mappedArabicChars > 0) {
    logical = mapped.replace(/[\uFE70-\uFEFC\u0640][\uFE70-\uFEFC\u0640\s]*/g, (run) =>
      Array.from(run).reverse().join('')
    );
  }

  // Restore missing word boundaries cleanly when a final/isolated letter is immediately followed by an initial/isolated start form
  let withSpaces = '';
  const chars = Array.from(logical);
  for (let i = 0; i < chars.length; i += 1) {
    const cur = chars[i];
    withSpaces += cur;
    if (i + 1 < chars.length) {
      const curCp = cur.charCodeAt(0);
      const nextCp = chars[i + 1].charCodeAt(0);
      if (ARABIC_WORD_END_FORMS.has(curCp) && ARABIC_WORD_START_FORMS.has(nextCp)) {
        withSpaces += ' ';
      }
    }
  }

  const normalized = withSpaces.normalize('NFKC').replace(/\s+/g, ' ').trim();
  const postCheck = detectGarbledPdfEncoding(normalized);
  return {
    text: normalized,
    wasRepaired: normalized !== raw,
    stillGarbled: postCheck.isGarbled,
  };
}

export function containsArabicText(text: string): boolean {
  return ARABIC_CHAR_RE.test(text);
}

/**
 * Normalizes Arabic diacritics, tatweel, alef forms, teh marbuta, and Eastern Arabic digits for lenient search matching.
 */
export function normalizePdfSearchText(input: string, caseSensitive = false): string {
  let out = input
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // diacritics + tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\s+/g, ' ')
    .trim();
  if (!caseSensitive) {
    out = out.toLowerCase();
  }
  return out;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Searches across extracted PDF page texts and locates matching visual token boxes.
 */
export function searchAcrossExtractedPages(
  pages: PdfExtractedPageText[],
  rawQuery: string,
  options: { caseSensitive?: boolean; normalizeArabic?: boolean } = {}
): PdfSearchMatch[] {
  const query = rawQuery.trim();
  if (!query) return [];

  const useArabicNorm = options.normalizeArabic ?? true;
  const caseSensitive = options.caseSensitive ?? false;

  const normQuery = useArabicNorm
    ? normalizePdfSearchText(query, caseSensitive)
    : caseSensitive
      ? query
      : query.toLowerCase();

  if (!normQuery) return [];

  const matches: PdfSearchMatch[] = [];

  for (const page of pages) {
    const rawText = page.text;
    const normPage = useArabicNorm
      ? normalizePdfSearchText(rawText, caseSensitive)
      : caseSensitive
        ? rawText
        : rawText.toLowerCase();

    if (!normPage) continue;

    // Collect token boxes whose normalized text overlaps tokens of query
    const queryWords = normQuery.split(/\s+/).filter(Boolean);
    const matchingTokenBoxes: Array<{ x: number; y: number; width: number; height: number }> = [];
    for (const tok of page.tokens) {
      const nt = useArabicNorm
        ? normalizePdfSearchText(tok.str, caseSensitive)
        : caseSensitive
          ? tok.str
          : tok.str.toLowerCase();
      if (!nt) continue;
      if (nt.includes(normQuery) || queryWords.some((qw) => qw.length >= 2 && nt.includes(qw))) {
        matchingTokenBoxes.push({
          x: tok.x,
          y: tok.y,
          width: tok.width,
          height: tok.height,
        });
      }
    }

    let searchStart = 0;
    let countOnPage = 0;
    while (searchStart <= normPage.length - normQuery.length) {
      const idx = normPage.indexOf(normQuery, searchStart);
      if (idx === -1) break;

      countOnPage += 1;
      const snippetStart = Math.max(0, idx - 36);
      const snippetEnd = Math.min(normPage.length, idx + normQuery.length + 44);
      const prefix = snippetStart > 0 ? '...' : '';
      const suffix = snippetEnd < normPage.length ? '...' : '';
      const snippet = `${prefix}${normPage.slice(snippetStart, snippetEnd)}${suffix}`;

      matches.push({
        id: `hit-${page.pageNumber}-${countOnPage}`,
        pageNumber: page.pageNumber,
        matchIndexInPage: countOnPage,
        matchedText: normPage.slice(idx, idx + normQuery.length),
        snippet,
        boxes: countOnPage === 1 ? matchingTokenBoxes : [],
      });

      searchStart = idx + Math.max(1, normQuery.length);
    }
  }

  return matches;
}

/**
 * Joins extracted pages cleanly into TXT with optional page dividers and RTL support.
 */
export function buildPlainTextFromPages(
  pages: PdfExtractedPageText[],
  options: { includePageHeaders?: boolean } = {}
): string {
  const includeHeaders = options.includePageHeaders ?? true;
  return pages
    .map((p) => {
      const body = p.text.trim();
      if (!includeHeaders) return body;
      return `=== Page ${p.pageNumber} ===\n${body}`;
    })
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Builds an authentic Microsoft Word OOXML (.docx) package purely in TypeScript
 * with explicit `<w:bidi/>` and `<w:rtl/>` direction tags for Arabic RTL paragraphs.
 */
export function buildDocxFromExtractedPages(
  pages: PdfExtractedPageText[],
  options: { docTitle?: string; forceRtl?: boolean } = {}
): Uint8Array {
  const enc = new TextEncoder();
  const paragraphsXml: string[] = [];

  if (options.docTitle?.trim()) {
    const titleIsRtl = options.forceRtl || containsArabicText(options.docTitle);
    paragraphsXml.push(
      `<w:p><w:pPr>${titleIsRtl ? '<w:bidi/>' : ''}<w:spacing w:after="200"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="32"/>${titleIsRtl ? '<w:rtl/>' : ''}</w:rPr><w:t xml:space="preserve">${escapeXml(options.docTitle.trim())}</w:t></w:r></w:p>`
    );
  }

  pages.forEach((pg, idx) => {
    const pgLabel = `Page ${pg.pageNumber}`;
    paragraphsXml.push(
      `<w:p><w:pPr><w:spacing w:before="180" w:after="80"/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="6D28D9"/><w:sz w:val="20"/></w:rPr><w:t>${escapeXml(pgLabel)}</w:t></w:r></w:p>`
    );

    const lines = pg.text.split(/\r?\n/);
    for (const rawLine of lines) {
      const trimmed = rawLine.trimEnd();
      if (!trimmed) continue;
      const isRtl = options.forceRtl || containsArabicText(trimmed);
      paragraphsXml.push(
        `<w:p><w:pPr>${isRtl ? '<w:bidi/>' : ''}<w:spacing w:after="100"/></w:pPr><w:r><w:rPr>${isRtl ? '<w:rtl/>' : ''}<w:sz w:val="22"/></w:rPr><w:t xml:space="preserve">${escapeXml(trimmed)}</w:t></w:r></w:p>`
      );
    }

    if (idx < pages.length - 1) {
      paragraphsXml.push(`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`);
    }
  });

  if (paragraphsXml.length === 0) {
    paragraphsXml.push('<w:p><w:r><w:t>(Empty PDF text extraction)</w:t></w:r></w:p>');
  }

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphsXml.join('\n    ')}
    <w:sectPr/>
  </w:body>
</w:document>`;

  const entries: ZipEntryInput[] = [
    { name: '[Content_Types].xml', data: enc.encode(contentTypesXml) },
    { name: '_rels/.rels', data: enc.encode(rootRelsXml) },
    { name: 'word/document.xml', data: enc.encode(documentXml) },
  ];

  return buildZipArchive(entries);
}

/**
 * Clusters positioned PDF tokens into structured multi-column tables per page
 * using 2D Y-row clustering and X-column gap grouping. Supports RTL and LTR tables cleanly.
 */
export function detectTablesFromTokens(
  tokens: PdfPositionedTextToken[],
  options: {
    direction?: 'auto' | 'rtl' | 'ltr';
    rowToleranceNorm?: number;
    colGapNorm?: number;
  } = {}
): PdfDetectedTable[] {
  if (tokens.length === 0) return [];

  const rowTol = options.rowToleranceNorm ?? 0.014;
  const colGapTol = options.colGapNorm ?? 0.025;

  // Group tokens by page
  const byPage = new Map<number, PdfPositionedTextToken[]>();
  for (const tok of tokens) {
    if (!tok.str.trim()) continue;
    const arr = byPage.get(tok.pageNumber) ?? [];
    arr.push(tok);
    byPage.set(tok.pageNumber, arr);
  }

  const tables: PdfDetectedTable[] = [];

  for (const [pageNumber, pageTokens] of Array.from(byPage.entries()).sort((a, b) => a[0] - b[0])) {
    // 1. Cluster tokens into horizontal rows by Y coordinate
    const sortedY = [...pageTokens].sort((a, b) => a.y - b.y || a.x - b.x);
    const rowsRaw: Array<{ avgY: number; items: PdfPositionedTextToken[] }> = [];

    for (const tok of sortedY) {
      const target = rowsRaw.find((r) => Math.abs(r.avgY - tok.y) <= rowTol);
      if (target) {
        target.items.push(tok);
        target.avgY =
          target.items.reduce((acc, item) => acc + item.y, 0) / target.items.length;
      } else {
        rowsRaw.push({ avgY: tok.y, items: [tok] });
      }
    }

    // Determine reading direction for this page
    const joinedText = pageTokens.map((t) => t.str).join(' ');
    const pageIsRtl =
      options.direction === 'rtl'
        ? true
        : options.direction === 'ltr'
          ? false
          : containsArabicText(joinedText);

    // 2. Inside each row, group adjacent tokens into visual cells separated by gap > colGapTol
    const splitRows = rowsRaw.map((row) => {
      const ordered = [...row.items].sort((a, b) => a.x - b.x);
      const cellGroups: Array<{ xStart: number; xEnd: number; items: PdfPositionedTextToken[] }> = [];

      for (const item of ordered) {
        const prev = cellGroups[cellGroups.length - 1];
        if (prev && item.x - prev.xEnd <= colGapTol) {
          prev.items.push(item);
          prev.xEnd = Math.max(prev.xEnd, item.x + item.width);
        } else {
          cellGroups.push({
            xStart: item.x,
            xEnd: item.x + item.width,
            items: [item],
          });
        }
      }

      const cells = cellGroups.map((cg) => {
        const combinedSample = cg.items.map((i) => i.str).join(' ');
        const isCellRtl =
          containsArabicText(combinedSample) || (pageIsRtl && !/[A-Za-z]/.test(combinedSample));
        const orderedWords = [...cg.items].sort((a, b) => (isCellRtl ? b.x - a.x : a.x - b.x));
        return {
          xStart: cg.xStart,
          xEnd: cg.xEnd,
          text: orderedWords
            .map((i) => i.str.trim())
            .filter(Boolean)
            .join(' '),
        };
      });

      return {
        avgY: row.avgY,
        cells,
      };
    });

    // 3. Collect contiguous runs of rows that each have >= 2 distinct columns
    let run: typeof splitRows = [];
    const flushRun = () => {
      if (run.length < 2) {
        run = [];
        return;
      }

      // Build canonical X column anchors supporting both right-aligned RTL cells (xEnd) and left-aligned cells (xStart)
      const allCellsFlat = run.flatMap((r) => r.cells);
      const sortedCellsForAnchors = [...allCellsFlat].sort((a, b) =>
        pageIsRtl ? b.xEnd - a.xEnd : a.xStart - b.xStart
      );

      const anchorTol = colGapTol * 1.6;
      const anchors: Array<{ start: number; end: number; center: number }> = [];
      for (const c of sortedCellsForAnchors) {
        const match = anchors.find(
          (ax) =>
            (pageIsRtl ? Math.abs(ax.end - c.xEnd) <= anchorTol : Math.abs(ax.start - c.xStart) <= anchorTol) ||
            Math.abs(ax.start - c.xStart) <= anchorTol * 0.8 ||
            Math.abs(ax.end - c.xEnd) <= anchorTol * 0.8
        );
        if (!match) {
          anchors.push({
            start: c.xStart,
            end: c.xEnd,
            center: (c.xStart + c.xEnd) * 0.5,
          });
        }
      }

      // Keep column ordering aligned with text direction (RTL orders rightmost column first)
      const orderedAnchors = pageIsRtl
        ? [...anchors].sort((a, b) => b.end - a.end)
        : [...anchors].sort((a, b) => a.start - b.start);
      const colCount = orderedAnchors.length;
      if (colCount < 2) {
        run = [];
        return;
      }

      const rawMatrix: string[][] = run.map((r) => {
        const rowOut = Array.from({ length: colCount }, () => '');
        for (const cell of r.cells) {
          const cellCenter = (cell.xStart + cell.xEnd) * 0.5;
          let bestIdx = 0;
          let bestDist = Infinity;
          orderedAnchors.forEach((ax, idx) => {
            const primaryDist = pageIsRtl
              ? Math.min(Math.abs(ax.end - cell.xEnd), Math.abs(ax.start - cell.xStart))
              : Math.min(Math.abs(ax.start - cell.xStart), Math.abs(ax.end - cell.xEnd));
            const dist = primaryDist + Math.abs(ax.center - cellCenter) * 0.15;
            if (dist < bestDist) {
              bestDist = dist;
              bestIdx = idx;
            }
          });
          rowOut[bestIdx] = rowOut[bestIdx]
            ? `${rowOut[bestIdx]} ${cell.text}`.trim()
            : cell.text;
        }
        return rowOut;
      });

      // Prune completely empty columns
      const nonEmptyColIndices = Array.from({ length: colCount }, (_, cIdx) => cIdx).filter((cIdx) =>
        rawMatrix.some((row) => row[cIdx].trim().length > 0)
      );
      if (nonEmptyColIndices.length < 2) {
        run = [];
        return;
      }
      const matrix = rawMatrix.map((row) => nonEmptyColIndices.map((cIdx) => row[cIdx]));

      const tableNum = tables.length + 1;
      tables.push({
        id: `tbl-${pageNumber}-${tableNum}`,
        pageNumber,
        titleAr: `جدول ${tableNum} (صفحة ${pageNumber})`,
        titleEn: `Table ${tableNum} (Page ${pageNumber})`,
        isRtl: pageIsRtl,
        rows: matrix,
      });

      run = [];
    };

    for (const r of splitRows) {
      if (r.cells.length >= 2) {
        run.push(r);
      } else {
        flushRun();
      }
    }
    flushRun();
  }

  return tables;
}

/**
 * Serializes a 2D table array into RFC-4180 compliant CSV with optional UTF-8 BOM for Arabic Excel support.
 */
export function serializeTableToCsv(rows: string[][], includeUtf8Bom = true): string {
  const escapeCell = (val: string): string => {
    const clean = val ?? '';
    if (/[",\r\n]/.test(clean)) {
      return `"${clean.replace(/"/g, '""')}"`;
    }
    return clean;
  };
  const body = rows.map((row) => row.map(escapeCell).join(',')).join('\r\n');
  return includeUtf8Bom ? `\uFEFF${body}` : body;
}

function colIndexToExcelLetter(colIndexZero: number): string {
  let col = colIndexZero + 1;
  let letters = '';
  while (col > 0) {
    const rem = (col - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    col = Math.floor((col - 1) / 26);
  }
  return letters;
}

/**
 * Builds an authentic multi-sheet Microsoft Excel Workbook (.xlsx) purely in TypeScript
 * via buildZipArchive, adding `rightToLeft="1"` on worksheets with Arabic content.
 */
export function buildXlsxFromTables(tables: PdfDetectedTable[]): Uint8Array {
  if (tables.length === 0) {
    throw new Error('لا توجد جداول لتصديرها إلى Excel. / No tables available for XLSX export.');
  }

  const enc = new TextEncoder();
  const sheetOverrides: string[] = [];
  const workbookSheets: string[] = [];
  const workbookRels: string[] = [];
  const entries: ZipEntryInput[] = [];

  tables.forEach((tbl, idx) => {
    const sheetIdx = idx + 1;
    const sheetNameSafe = escapeXml(`Page_${tbl.pageNumber}_T${sheetIdx}`).slice(0, 31);
    sheetOverrides.push(
      `<Override PartName="/xl/worksheets/sheet${sheetIdx}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    );
    workbookSheets.push(`<sheet name="${sheetNameSafe}" sheetId="${sheetIdx}" r:id="rId${sheetIdx}"/>`);
    workbookRels.push(
      `<Relationship Id="rId${sheetIdx}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${sheetIdx}.xml"/>`
    );

    const rowsXml = tbl.rows
      .map((row, rIdx) => {
        const rowNum = rIdx + 1;
        const cellsXml = row
          .map((cellVal, cIdx) => {
            const ref = `${colIndexToExcelLetter(cIdx)}${rowNum}`;
            const trimmed = (cellVal ?? '').trim();
            const isPureNumeric = /^-?\d+(?:\.\d+)?$/.test(trimmed) && !trimmed.startsWith('00');
            if (isPureNumeric) {
              return `<c r="${ref}"><v>${trimmed}</v></c>`;
            }
            return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(cellVal ?? '')}</t></is></c>`;
          })
          .join('');
        return `<row r="${rowNum}">${cellsXml}</row>`;
      })
      .join('');

    const rtlAttr = tbl.isRtl ? ' rightToLeft="1"' : '';
    const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView workbookViewId="0"${rtlAttr}/></sheetViews>
  <sheetData>${rowsXml}</sheetData>
</worksheet>`;

    entries.push({
      name: `xl/worksheets/sheet${sheetIdx}.xml`,
      data: enc.encode(sheetXml),
    });
  });

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${sheetOverrides.join('\n  ')}
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${workbookSheets.join('\n    ')}
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${workbookRels.join('\n  ')}
</Relationships>`;

  entries.push(
    { name: '[Content_Types].xml', data: enc.encode(contentTypesXml) },
    { name: '_rels/.rels', data: enc.encode(rootRelsXml) },
    { name: 'xl/workbook.xml', data: enc.encode(workbookXml) },
    { name: 'xl/_rels/workbook.xml.rels', data: enc.encode(workbookRelsXml) }
  );

  return buildZipArchive(entries);
}

/**
 * Extracts raw `/DCTDecode` (JPEG) XObject image assets losslessly directly from a PDF structure.
 * Returns exact binary bytes along with dimensions and page index.
 */
export async function extractRawJpegXObjectsFromPdf(
  pdfBytes: Uint8Array
): Promise<PdfRawExtractedImage[]> {
  const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true, throwOnInvalidObject: false });
  const pages = doc.getPages();
  const out: PdfRawExtractedImage[] = [];
  const seenRefs = new Set<string>();
  let imgCounter = 0;

  const seenFormRefs = new Set<string>();

  const scanXObjects = (xObjects: PDFDict, pageNumber: number, depth: number) => {
    if (depth > 5) return;
    for (const key of xObjects.keys()) {
      const rawVal = xObjects.get(key);
      const refKey = rawVal ? rawVal.toString() : `${pageNumber}-${key.asString()}`;
      if (seenRefs.has(refKey)) continue;

      const resolved = doc.context.lookup(rawVal);
      if (!(resolved instanceof PDFRawStream)) continue;

      const subType = resolved.dict.get(PDFName.of('Subtype'));
      if (subType === PDFName.of('Form')) {
        if (!seenFormRefs.has(refKey)) {
          seenFormRefs.add(refKey);
          const formRes = resolved.dict.lookupMaybe(PDFName.of('Resources'), PDFDict);
          const nestedXObj = formRes?.lookupMaybe(PDFName.of('XObject'), PDFDict);
          if (nestedXObj) {
            scanXObjects(nestedXObj, pageNumber, depth + 1);
          }
        }
        continue;
      }

      if (subType !== PDFName.of('Image')) continue;

      const filterObj = resolved.dict.get(PDFName.of('Filter'));
      const filterStr = filterObj ? filterObj.toString() : '';
      if (!filterStr.includes('DCTDecode')) continue;

      const widthObj = doc.context.lookup(resolved.dict.get(PDFName.of('Width')));
      const heightObj = doc.context.lookup(resolved.dict.get(PDFName.of('Height')));
      const widthPx = widthObj instanceof PDFNumber ? widthObj.asNumber() : 0;
      const heightPx = heightObj instanceof PDFNumber ? heightObj.asNumber() : 0;

      const rawContents = resolved.contents;
      if (!rawContents || rawContents.byteLength < 12) continue;

      seenRefs.add(refKey);
      imgCounter += 1;
      out.push({
        id: `raw-img-${imgCounter}`,
        pageNumber,
        fileName: `pdf-page-${String(pageNumber).padStart(2, '0')}-img-${String(imgCounter).padStart(2, '0')}.jpg`,
        mimeType: 'image/jpeg',
        widthPx,
        heightPx,
        bytes: rawContents.slice(),
        extractionMethod: 'raw-dct-jpeg',
      });
    }
  };

  for (let pIdx = 0; pIdx < pages.length; pIdx += 1) {
    const page = pages[pIdx];
    const resources = page.node.Resources();
    if (!resources) continue;

    const xObjects = resources.lookupMaybe(PDFName.of('XObject'), PDFDict);
    if (!xObjects) continue;
    scanXObjects(xObjects, pIdx + 1, 0);
  }

  return out;
}
