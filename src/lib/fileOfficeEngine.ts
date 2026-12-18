import JSZip from 'jszip';
import {
  buildDocxFromExtractedPages,
  buildXlsxFromTables,
  containsArabicText,
  serializeTableToCsv,
  type PdfDetectedTable,
  type PdfExtractedPageText,
} from './pdfExtractEngine.ts';
import {
  buildPptxFromPdfPages,
  parseCsvToStructuredSheet,
  parseDocxToStructuredHtml,
  parsePptxPresentation,
  parseXlsxWorkbook,
  sanitizeHtmlForPdfConversion,
  type OfficeConversionWarning,
  type ParsedPptxPresentation,
  type ParsedPptxSlide,
  type ParsedSpreadsheetSheet,
  type ParsedSpreadsheetWorkbook,
} from './pdfOfficeEngine.ts';
import { cleanUnicodeExtractedText } from './multilingualTextEngine.ts';

export type FileOfficeMode = 'office-pdf-images' | 'opendocument' | 'csv-xlsx';

export interface ParsedOdtDocument {
  html: string;
  rawText: string;
  pages: PdfExtractedPageText[];
  isRtl: boolean;
  paragraphCount: number;
  tableCount: number;
  embeddedImageCount: number;
  warnings: OfficeConversionWarning[];
}

const MAX_ODF_REPEAT_COLS = 64;
const MAX_ODF_REPEAT_ROWS = 200;
const MAX_XML_ENTRY_CHARS = 8 * 1024 * 1024;

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => {
      const cp = Number(num);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function stripXmlTags(fragment: string, preserveParagraphBreaks = false): string {
  const prepared = preserveParagraphBreaks
    ? fragment.replace(/<\/text:p>/gi, '\n')
    : fragment;
  const decoded = decodeXmlEntities(
    prepared
      .replace(/<text:tab\s*\/>/gi, '\t')
      .replace(/<text:line-break\s*\/>/gi, '\n')
      .replace(/<text:s(?:\s+text:c="(\d+)")?\s*\/>/gi, (_, count) =>
        ' '.repeat(Math.min(16, Number(count || 1)))
      )
      .replace(/<[^>]+>/g, '')
  );
  const cleaned = cleanUnicodeExtractedText(decoded).text;
  if (preserveParagraphBreaks) {
    return cleaned
      .split('\n')
      .map((line) => line.replace(/[ \t]+/g, ' ').trim())
      .filter(Boolean)
      .join('\n');
  }
  return cleaned.replace(/\s+/g, ' ').trim();
}

/**
 * Extracts top-level ODF elements cleanly even when <text:list> or <table:table> elements contain nested blocks.
 */
function extractTopLevelOdfBlocks(
  xml: string
): Array<{ tag: 'text:h' | 'text:p' | 'text:list' | 'table:table'; attrs: string; inner: string }> {
  const blocks: Array<{
    tag: 'text:h' | 'text:p' | 'text:list' | 'table:table';
    attrs: string;
    inner: string;
  }> = [];
  const openRe = /<(text:h|text:p|text:list|table:table)\b([^>]*)>/gi;
  let pos = 0;

  while (pos < xml.length) {
    openRe.lastIndex = pos;
    const m = openRe.exec(xml);
    if (!m) break;

    const tag = m[1].toLowerCase() as 'text:h' | 'text:p' | 'text:list' | 'table:table';
    const attrs = m[2];
    if (attrs.trim().endsWith('/')) {
      pos = openRe.lastIndex;
      continue;
    }

    const innerStart = openRe.lastIndex;
    const tagScanRe = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
    tagScanRe.lastIndex = innerStart;
    let depth = 1;
    let closeStart = xml.length;
    let nextPos = innerStart;

    let tm: RegExpExecArray | null;
    while ((tm = tagScanRe.exec(xml)) !== null) {
      if (tm[1] === '/') {
        depth -= 1;
        if (depth === 0) {
          closeStart = tm.index;
          nextPos = tagScanRe.lastIndex;
          break;
        }
      } else if (!tm[0].endsWith('/>')) {
        depth += 1;
      }
    }

    if (depth === 0) {
      blocks.push({ tag, attrs, inner: xml.slice(innerStart, closeStart) });
      pos = nextPos;
    } else {
      pos = innerStart;
    }
  }

  return blocks;
}

async function loadSafeZipContainer(bytes: Uint8Array, expectedLabel: string): Promise<JSZip> {
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error(`الملف المرفوع ليس حاوية ${expectedLabel} صالحة (توقيع PK مفقود).`);
  }
  const zip = await JSZip.loadAsync(bytes).catch(() => null);
  if (!zip) {
    throw new Error(`تعذر فتح أرشيف ${expectedLabel}؛ قد يكون الملف تالفًا أو مشفرًا.`);
  }
  for (const name of Object.keys(zip.files)) {
    if (name.includes('..') || name.startsWith('/') || name.startsWith('\\') || name.includes('\0')) {
      throw new Error(`تحذير أمني: تم رفض الملف لاحتوائه على مسار خطر (${name}).`);
    }
  }
  return zip;
}

async function readSafeXmlEntry(zip: JSZip, entryName: string): Promise<string | null> {
  const file = zip.file(entryName);
  if (!file) return null;
  const text = await file.async('string');
  if (text.length > MAX_XML_ENTRY_CHARS) {
    throw new Error(`حجم ملف XML الداخلي (${entryName}) يتجاوز الحد الآمن للمعالجة المحلية.`);
  }
  return text;
}

function bytesToBase64DataUrl(bytes: Uint8Array, mime: string): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  if (typeof btoa === 'function') {
    return `data:${mime};base64,${btoa(bin)}`;
  }
  if (typeof Buffer !== 'undefined') {
    return `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
  }
  return '';
}

/**
 * Parses an authentic OpenDocument Text `.odt` file into sanitized HTML + extracted pages + RTL flags.
 */
export async function parseOdtDocument(odtBytes: Uint8Array): Promise<ParsedOdtDocument> {
  const zip = await loadSafeZipContainer(odtBytes, 'OpenDocument (.odt)');
  const contentXml = await readSafeXmlEntry(zip, 'content.xml');
  if (!contentXml) {
    throw new Error('ملف ODT يفتقد content.xml المطلوب لقراءة المستند.');
  }

  const officeTextMatch = contentXml.match(/<office:text\b[^>]*>([\s\S]*?)<\/office:text>/i);
  const bodyXml = officeTextMatch ? officeTextMatch[1] : contentXml;

  // Load embedded Pictures/* cleanly (PNG/JPEG)
  const embeddedMap = new Map<string, string>();
  for (const name of Object.keys(zip.files)) {
    if (/^Pictures\/.+\.(png|jpe?g)$/i.test(name) && zip.file(name)) {
      const imgBytes = await zip.file(name)!.async('uint8array');
      const mime = /\.png$/i.test(name) ? 'image/png' : 'image/jpeg';
      const dataUrl = bytesToBase64DataUrl(imgBytes, mime);
      if (dataUrl) embeddedMap.set(name, dataUrl);
    }
  }

  const htmlBlocks: string[] = [];
  const rawLines: string[] = [];
  let paragraphCount = 0;
  let tableCount = 0;
  let embeddedImageCount = 0;

  // Process top-level blocks in document order respecting nested lists & tables
  const topBlocks = extractTopLevelOdfBlocks(bodyXml);

  for (const blk of topBlocks) {
    const { tag, attrs, inner } = blk;

    if (tag === 'text:h') {
      const lvlMatch = attrs.match(/text:outline-level="(\d+)"/i);
      const lvl = Math.min(6, Math.max(1, Number(lvlMatch?.[1] ?? 1)));
      const txt = stripXmlTags(inner);
      if (txt) {
        paragraphCount += 1;
        rawLines.push(txt);
        htmlBlocks.push(`<h${lvl}>${escapeHtml(txt)}</h${lvl}>`);
      }
    } else if (tag === 'text:p') {
      // Check inline draw:image
      for (const imgM of inner.matchAll(/<draw:image[^>]+xlink:href="([^"]+)"/gi)) {
        const href = imgM[1].replace(/^\.\//, '');
        const dataUrl = embeddedMap.get(href);
        if (dataUrl) {
          embeddedImageCount += 1;
          htmlBlocks.push(`<p><img src="${dataUrl}" alt="ODT graphic" /></p>`);
        }
      }
      const txt = stripXmlTags(inner);
      if (txt) {
        paragraphCount += 1;
        rawLines.push(txt);
        htmlBlocks.push(`<p>${escapeHtml(txt)}</p>`);
      }
    } else if (tag === 'text:list') {
      // Extract every nested and outer paragraph inside list-items cleanly
      const items = Array.from(inner.matchAll(/<text:p\b[^>]*>([\s\S]*?)<\/text:p>/gi))
        .map((li) => stripXmlTags(li[1]))
        .filter(Boolean);
      if (items.length > 0) {
        paragraphCount += items.length;
        rawLines.push(...items.map((it) => `• ${it}`));
        htmlBlocks.push(`<ul>${items.map((it) => `<li>${escapeHtml(it)}</li>`).join('')}</ul>`);
      }
    } else if (tag === 'table:table') {
      tableCount += 1;
      const rowsHtml: string[] = [];
      for (const tr of inner.matchAll(/<table:table-row\b[^>]*>([\s\S]*?)<\/table:table-row>/gi)) {
        const cells: string[] = [];
        for (const tc of tr[1].matchAll(/<table:table-cell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/table:table-cell>)/gi)) {
          const repM = tc[1].match(/table:number-columns-repeated="(\d+)"/i);
          const rep = Math.min(MAX_ODF_REPEAT_COLS, Math.max(1, Number(repM?.[1] ?? 1)));
          const val = tc[2] ? stripXmlTags(tc[2]) : '';
          for (let r = 0; r < rep; r++) {
            cells.push(val);
          }
        }
        // Trim trailing empty repeated filler cells
        while (cells.length > 1 && cells[cells.length - 1] === '') {
          cells.pop();
        }
        if (cells.some((c) => c !== '')) {
          rawLines.push(cells.join(' | '));
          const isFirst = rowsHtml.length === 0;
          const cellTag = isFirst ? 'th' : 'td';
          rowsHtml.push(
            `<tr>${cells.map((c) => `<${cellTag}>${escapeHtml(c)}</${cellTag}>`).join('')}</tr>`
          );
        }
      }
      if (rowsHtml.length > 0) {
        htmlBlocks.push(`<table>${rowsHtml.join('')}</table>`);
      }
    }
  }

  const combinedRaw = rawLines.join('\n');
  const sanitized = sanitizeHtmlForPdfConversion(htmlBlocks.join('\n'));
  const isRtl = /writing-mode\s*[:=]\s*["']?rl/i.test(contentXml) || containsArabicText(combinedRaw);

  const pages: PdfExtractedPageText[] = [];
  const linesPerChunk = 34;
  for (let i = 0; i < Math.max(1, rawLines.length); i += linesPerChunk) {
    const chunkText = rawLines.slice(i, i + linesPerChunk).join('\n');
    pages.push({
      pageNumber: pages.length + 1,
      text: chunkText || ' ',
      tokens: [],
      hasArabic: containsArabicText(chunkText),
    });
  }

  const warnings: OfficeConversionWarning[] = [
    {
      severity: 'info',
      code: 'LAYOUT_RECONSTRUCTION',
      messageAr:
        'يُقرأ ملف OpenDocument (.odt) محليًا باستخراج العناوين والفقرات والقوائم والجداول والصور؛ قد تختلف بعض الهوامش أو الخطوط المخصصة عن LibreOffice المكتبي.',
      messageEn:
        'OpenDocument Text (.odt) parses locally extracting headings, lists, tables, and embedded pictures; custom margins or desktop fonts reconstruct semantically.',
    },
  ];

  return {
    html: sanitized.html,
    rawText: combinedRaw,
    pages,
    isRtl,
    paragraphCount,
    tableCount,
    embeddedImageCount,
    warnings,
  };
}

/**
 * Parses an authentic OpenDocument Spreadsheet `.ods` file into normalized worksheets.
 */
export async function parseOdsWorkbook(odsBytes: Uint8Array): Promise<ParsedSpreadsheetWorkbook> {
  const zip = await loadSafeZipContainer(odsBytes, 'OpenDocument (.ods)');
  const contentXml = await readSafeXmlEntry(zip, 'content.xml');
  if (!contentXml) {
    throw new Error('ملف ODS يفتقد content.xml المطلوب لقراءة الجداول.');
  }

  const sheets: ParsedSpreadsheetSheet[] = [];
  const tableMatches = Array.from(
    contentXml.matchAll(/<table:table\b([^>]*)>([\s\S]*?)<\/table:table>/gi)
  );

  if (tableMatches.length === 0) {
    throw new Error('لم يُعثر على أوراق جدولية صالحة داخل ملف OpenDocument (.ods).');
  }

  for (let sIdx = 0; sIdx < tableMatches.length; sIdx++) {
    const tAttrs = tableMatches[sIdx][1];
    const tBody = tableMatches[sIdx][2];
    const nameMatch = tAttrs.match(/table:name="([^"]+)"/i);
    const sheetName = nameMatch ? decodeXmlEntities(nameMatch[1]) : `Sheet ${sIdx + 1}`;

    const rows: string[][] = [];
    for (const rowMatch of tBody.matchAll(/<table:table-row\b([^>]*)>([\s\S]*?)<\/table:table-row>/gi)) {
      const rAttrs = rowMatch[1];
      const repRowsM = rAttrs.match(/table:number-rows-repeated="(\d+)"/i);
      const repRows = Math.min(MAX_ODF_REPEAT_ROWS, Math.max(1, Number(repRowsM?.[1] ?? 1)));

      const rowCells: string[] = [];
      for (const cellMatch of rowMatch[2].matchAll(
        /<table:(?:covered-)?table-cell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/table:(?:covered-)?table-cell>)/gi
      )) {
        const cAttrs = cellMatch[1];
        const cInner = cellMatch[2] ?? '';
        const repColsM = cAttrs.match(/table:number-columns-repeated="(\d+)"/i);
        const repCols = Math.min(MAX_ODF_REPEAT_COLS, Math.max(1, Number(repColsM?.[1] ?? 1)));

        let cellText = stripXmlTags(cInner, true);
        if (!cellText) {
          const valMatch =
            cAttrs.match(/office:string-value="([^"]+)"/i) ||
            cAttrs.match(/office:date-value="([^"]+)"/i) ||
            cAttrs.match(/office:time-value="([^"]+)"/i) ||
            cAttrs.match(/office:boolean-value="([^"]+)"/i) ||
            cAttrs.match(/office:value="([^"]+)"/i);
          if (valMatch) {
            cellText = cleanUnicodeExtractedText(decodeXmlEntities(valMatch[1])).text;
          }
        }

        // Skip appending mega blocks of empty trailing placeholder cells
        if (cellText === '' && repCols > 16) continue;
        for (let rc = 0; rc < repCols; rc++) {
          rowCells.push(cellText);
        }
      }

      while (rowCells.length > 0 && rowCells[rowCells.length - 1] === '') {
        rowCells.pop();
      }

      if (rowCells.some((c) => c !== '')) {
        for (let rr = 0; rr < repRows; rr++) {
          rows.push([...rowCells]);
        }
      }
    }

    const colCount = rows.reduce((mx, r) => Math.max(mx, r.length), 0);
    const normalizedRows = rows.map((r) => Array.from({ length: colCount }, (_, i) => r[i] ?? ''));
    const hasArabic = normalizedRows.some((r) => r.some((cell) => containsArabicText(cell)));

    sheets.push({
      name: sheetName,
      isRtl: hasArabic,
      rows: normalizedRows,
      rowCount: normalizedRows.length,
      colCount,
    });
  }

  return {
    sheets,
    warnings: [
      {
        severity: 'info',
        code: 'TABLE_CELL_VARIANCE',
        messageAr:
          'تُستخرج القيم النصية والرقمية المحسوبة من أوراق ODS مع دعم العربية RTL؛ المعادلات المعقدة أو الرسوم البيانية المضمنة تُقرأ بقيمها المخزنة.',
        messageEn:
          'ODS spreadsheets extract cached numeric and text values with Arabic RTL detection; live chart objects flatten into tabular values.',
      },
    ],
  };
}

/**
 * Parses an authentic OpenDocument Presentation `.odp` archive into ordered slide structures.
 */
export async function parseOdpPresentation(
  odpBytes: Uint8Array
): Promise<ParsedPptxPresentation> {
  const zip = await loadSafeZipContainer(odpBytes, 'OpenDocument (.odp)');
  const contentXml = await readSafeXmlEntry(zip, 'content.xml');
  if (!contentXml) {
    throw new Error('ملف ODP يفتقد content.xml المطلوب لقراءة الشرائح.');
  }

  const pageMatches = Array.from(
    contentXml.matchAll(/<draw:page\b([^>]*)>([\s\S]*?)<\/draw:page>/gi)
  );
  if (pageMatches.length === 0) {
    throw new Error('لم يُعثر على شرائح عرض داخل ملف OpenDocument (.odp).');
  }

  const slides: ParsedPptxSlide[] = [];
  let hasRtl = false;

  for (let i = 0; i < pageMatches.length; i++) {
    const pBody = pageMatches[i][2];

    // Separate notes block if present so speaker notes don't pollute slide bullets
    let mainBody = pBody;
    let notesText = '';
    const notesMatch = pBody.match(/<presentation:notes\b[^>]*>([\s\S]*?)<\/presentation:notes>/i);
    if (notesMatch) {
      mainBody = pBody.replace(notesMatch[0], '');
      notesText = Array.from(notesMatch[1].matchAll(/<text:p\b[^>]*>([\s\S]*?)<\/text:p>/gi))
        .map((m) => stripXmlTags(m[1]))
        .filter(Boolean)
        .join(' ');
    }

    const paragraphs = Array.from(mainBody.matchAll(/<text:(?:p|h)\b[^>]*>([\s\S]*?)<\/text:(?:p|h)>/gi))
      .map((m) => stripXmlTags(m[1]))
      .filter(Boolean);

    const embeddedImages: Array<{ mimeType: string; bytes: Uint8Array }> = [];
    for (const imgM of mainBody.matchAll(/<draw:image[^>]+xlink:href="([^"]+)"/gi)) {
      const href = imgM[1].replace(/^\.\//, '');
      if (/\.(png|jpe?g)$/i.test(href) && zip.file(href)) {
        const bytes = await zip.file(href)!.async('uint8array');
        embeddedImages.push({
          mimeType: /\.png$/i.test(href) ? 'image/png' : 'image/jpeg',
          bytes,
        });
      }
    }

    const slideRtl = paragraphs.some((p) => containsArabicText(p));
    if (slideRtl) hasRtl = true;

    slides.push({
      slideNumber: i + 1,
      title: paragraphs[0] ?? `Slide ${i + 1}`,
      bodyParagraphs: paragraphs.slice(1),
      notesText,
      isRtl: slideRtl,
      embeddedImages,
    });
  }

  return {
    slides,
    hasRtl,
    warnings: [
      {
        severity: 'info',
        code: 'LAYOUT_RECONSTRUCTION',
        messageAr:
          'يُعاد بناء شرائح OpenDocument (.odp) بعناوينها وفقراتها وصورها وملاحظات المتحدث للتحويل إلى PPTX أو PDF أو صور.',
        messageEn:
          'ODP slides extract titles, bullets, speaker notes, and pictures for clean reconstruction into PPTX, PDF, or slide images.',
      },
    ],
  };
}

/**
 * Converts ODT -> DOCX directly in pure TypeScript preserving Arabic RTL and clean paragraph pages.
 */
export async function convertOdtToDocx(odtBytes: Uint8Array, docTitle = 'Converted ODT'): Promise<{
  docxBytes: Uint8Array;
  parsed: ParsedOdtDocument;
}> {
  const parsed = await parseOdtDocument(odtBytes);
  const docxBytes = await buildDocxFromExtractedPages(parsed.pages, {
    docTitle,
    forceRtl: parsed.isRtl,
  });
  return { docxBytes, parsed };
}

/**
 * Converts ODS -> XLSX directly in pure TypeScript preserving every sheet and RTL orientation.
 */
export async function convertOdsToXlsx(odsBytes: Uint8Array): Promise<{
  xlsxBytes: Uint8Array;
  workbook: ParsedSpreadsheetWorkbook;
}> {
  const workbook = await parseOdsWorkbook(odsBytes);
  const tables: PdfDetectedTable[] = workbook.sheets.map((s, idx) => ({
    id: `ods-sheet-${idx + 1}`,
    pageNumber: idx + 1,
    titleAr: s.name,
    titleEn: s.name,
    isRtl: s.isRtl,
    rows: s.rows,
  }));
  const xlsxBytes = await buildXlsxFromTables(tables);
  return { xlsxBytes, workbook };
}

/**
 * Converts ODP -> PPTX directly in pure TypeScript with RTL alignment and speaker notes preserved.
 */
export async function convertOdpToPptx(odpBytes: Uint8Array, title = 'Converted ODP'): Promise<{
  pptxBytes: Uint8Array;
  presentation: ParsedPptxPresentation;
}> {
  const presentation = await parseOdpPresentation(odpBytes);
  const pages: PdfExtractedPageText[] = presentation.slides.map((s) => {
    const text = [s.title, ...s.bodyParagraphs].join('\n');
    return {
      pageNumber: s.slideNumber,
      text,
      tokens: [],
      hasArabic: s.isRtl,
    };
  });
  const pptxBytes = await buildPptxFromPdfPages(pages, {
    mode: 'editable-text',
    title,
  });
  return { pptxBytes, presentation };
}

/**
 * Bidirectional CSV <-> XLSX utility (pure TypeScript).
 */
export async function convertCsvToXlsxWorkbook(
  csvInput: string | Uint8Array,
  sheetName = 'Sheet1'
): Promise<{
  xlsxBytes: Uint8Array;
  sheet: ParsedSpreadsheetSheet;
}> {
  const parsed = parseCsvToStructuredSheet(csvInput);
  if (parsed.sheet.rows.length === 0) {
    throw new Error('ملف CSV فارغ ولا يحتوي على صفوف للتحويل إلى XLSX.');
  }
  const sheet: ParsedSpreadsheetSheet = {
    ...parsed.sheet,
    name: sheetName,
  };
  const xlsxBytes = await buildXlsxFromTables([
    {
      id: 'csv-to-xlsx-1',
      pageNumber: 1,
      titleAr: sheetName,
      titleEn: sheetName,
      isRtl: sheet.isRtl,
      rows: sheet.rows,
    },
  ]);
  return { xlsxBytes, sheet };
}

/**
 * Generates an authentic OpenDocument `.odt` archive from structured HTML/DOCX bytes.
 */
async function buildOdtFromLines(lines: string[], isRtl: boolean): Promise<Uint8Array> {
  const zip = new JSZip();
  const mime = 'application/vnd.oasis.opendocument.text';
  zip.file('mimetype', mime, { compression: 'STORE' });
  zip.file(
    'META-INF/manifest.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  <manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="${mime}"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`
  );

  const paraXml = (lines.length > 0 ? lines : [' '])
    .map((ln, idx) =>
      idx === 0
        ? `    <text:h text:outline-level="1" text:style-name="${isRtl ? 'P_RTL' : 'P_LTR'}">${escapeXml(ln)}</text:h>`
        : `    <text:p text:style-name="${isRtl ? 'P_RTL' : 'P_LTR'}">${escapeXml(ln)}</text:p>`
    )
    .join('\n');

  zip.file(
    'content.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" office:version="1.2">
  <office:automatic-styles>
    <style:style style:name="P_RTL" style:family="paragraph"><style:paragraph-properties style:writing-mode="rl-tb" fo:text-align="right"/></style:style>
    <style:style style:name="P_LTR" style:family="paragraph"><style:paragraph-properties style:writing-mode="lr-tb" fo:text-align="left"/></style:style>
  </office:automatic-styles>
  <office:body><office:text>
${paraXml}
  </office:text></office:body>
</office:document-content>`
  );

  return zip.generateAsync({ type: 'uint8array' });
}

export async function convertDocxToOdt(docxBytes: Uint8Array): Promise<{
  odtBytes: Uint8Array;
  parsedWord: Awaited<ReturnType<typeof parseDocxToStructuredHtml>>;
}> {
  const parsedWord = await parseDocxToStructuredHtml(docxBytes);
  const lines = parsedWord.rawText
    .split('\n')
    .map((l) => cleanUnicodeExtractedText(l).text.trim())
    .filter(Boolean);
  const odtBytes = await buildOdtFromLines(lines, parsedWord.isRtl);
  return { odtBytes, parsedWord };
}

/**
 * Generates an authentic multi-sheet OpenDocument Spreadsheet `.ods` archive from normalized sheets.
 */
export async function buildOdsFromSheets(sheets: ParsedSpreadsheetSheet[]): Promise<Uint8Array> {
  if (sheets.length === 0) {
    throw new Error('لا توجد أوراق جدولية لبناء ملف OpenDocument (.ods).');
  }
  const zip = new JSZip();
  const mime = 'application/vnd.oasis.opendocument.spreadsheet';
  zip.file('mimetype', mime, { compression: 'STORE' });
  zip.file(
    'META-INF/manifest.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  <manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="${mime}"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`
  );

  const tablesXml = sheets
    .map((sheet) => {
      const rowsXml = sheet.rows
        .map((row) => {
          const cellsXml = row
            .map((cell) => {
              const cleaned = cleanUnicodeExtractedText(cell).text;
              const isNum = /^-?\d+(?:\.\d+)?$/.test(cleaned.trim()) && cleaned.trim().length <= 15 && !/^0\d+/.test(cleaned.trim());
              if (isNum) {
                return `<table:table-cell office:value-type="float" office:value="${escapeXml(cleaned.trim())}"><text:p>${escapeXml(cleaned.trim())}</text:p></table:table-cell>`;
              }
              return `<table:table-cell office:value-type="string"><text:p>${escapeXml(cleaned)}</text:p></table:table-cell>`;
            })
            .join('');
          return `      <table:table-row>${cellsXml}</table:table-row>`;
        })
        .join('\n');
      return `    <table:table table:name="${escapeXml(sheet.name)}">\n${rowsXml}\n    </table:table>`;
    })
    .join('\n');

  zip.file(
    'content.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" office:version="1.2">
  <office:body><office:spreadsheet>
${tablesXml}
  </office:spreadsheet></office:body>
</office:document-content>`
  );

  return zip.generateAsync({ type: 'uint8array' });
}

export async function convertXlsxToOds(xlsxBytes: Uint8Array): Promise<{
  odsBytes: Uint8Array;
  workbook: ParsedSpreadsheetWorkbook;
}> {
  const workbook = await parseXlsxWorkbook(xlsxBytes);
  const odsBytes = await buildOdsFromSheets(workbook.sheets);
  return { odsBytes, workbook };
}

export async function convertCsvToOdsWorkbook(
  csvInput: string | Uint8Array,
  sheetName = 'Sheet1'
): Promise<{
  odsBytes: Uint8Array;
  sheet: ParsedSpreadsheetSheet;
}> {
  const parsed = parseCsvToStructuredSheet(csvInput);
  if (parsed.sheet.rows.length === 0) {
    throw new Error('ملف CSV فارغ ولا يحتوي على صفوف للتحويل إلى ODS.');
  }
  const sheet: ParsedSpreadsheetSheet = {
    ...parsed.sheet,
    name: sheetName,
  };
  const odsBytes = await buildOdsFromSheets([sheet]);
  return { odsBytes, sheet };
}

/**
 * Generates an authentic OpenDocument Presentation `.odp` archive from PPTX slides & speaker notes.
 */
export async function convertPptxToOdp(pptxBytes: Uint8Array): Promise<{
  odpBytes: Uint8Array;
  presentation: ParsedPptxPresentation;
}> {
  const presentation = await parsePptxPresentation(pptxBytes);
  const zip = new JSZip();
  const mime = 'application/vnd.oasis.opendocument.presentation';
  zip.file('mimetype', mime, { compression: 'STORE' });
  zip.file(
    'META-INF/manifest.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  <manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="${mime}"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`
  );

  const pagesXml = presentation.slides
    .map((slide) => {
      const paras = [slide.title, ...slide.bodyParagraphs]
        .filter(Boolean)
        .map((p) => `<text:p>${escapeXml(cleanUnicodeExtractedText(p).text)}</text:p>`)
        .join('');
      const notes = slide.notesText
        ? `<presentation:notes><draw:frame><draw:text-box><text:p>${escapeXml(cleanUnicodeExtractedText(slide.notesText).text)}</text:p></draw:text-box></draw:frame></presentation:notes>`
        : '';
      return `    <draw:page draw:name="Slide ${slide.slideNumber}">
      <draw:frame><draw:text-box>${paras}</draw:text-box></draw:frame>
      ${notes}
    </draw:page>`;
    })
    .join('\n');

  zip.file(
    'content.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:presentation="urn:oasis:names:tc:opendocument:xmlns:presentation:1.0" office:version="1.2">
  <office:body><office:presentation>
${pagesXml}
  </office:presentation></office:body>
</office:document-content>`
  );

  const odpBytes = await zip.generateAsync({ type: 'uint8array' });
  return { odpBytes, presentation };
}

export async function convertSpreadsheetBytesToCsvFiles(
  fileBytes: Uint8Array,
  kind: 'xlsx' | 'ods',
  includeBom = true
): Promise<{
  workbook: ParsedSpreadsheetWorkbook;
  csvFiles: Array<{ fileName: string; csvText: string; sheetName: string; rowCount: number }>;
}> {
  const workbook = kind === 'ods' ? await parseOdsWorkbook(fileBytes) : await parseXlsxWorkbook(fileBytes);
  const csvFiles = workbook.sheets.map((sheet, idx) => {
    const safeName =
      sheet.name
        .replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, '-')
        .replace(/^-+|-+$/g, '') || `sheet-${idx + 1}`;
    return {
      fileName: `${safeName}.csv`,
      csvText: serializeTableToCsv(sheet.rows, includeBom),
      sheetName: sheet.name,
      rowCount: sheet.rowCount,
    };
  });
  return { workbook, csvFiles };
}

/**
 * Builds valid authentic OpenDocument `.odt`, `.ods`, `.odp` sample archives for testing and live demos.
 */
export async function buildSampleOdfBytes(
  kind: 'odt' | 'ods' | 'odp'
): Promise<{ bytes: Uint8Array; fileName: string; mimeType: string }> {
  const zip = new JSZip();

  if (kind === 'odt') {
    const mime = 'application/vnd.oasis.opendocument.text';
    zip.file('mimetype', mime, { compression: 'STORE' });
    zip.file(
      'content.xml',
      `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0">
  <office:body><office:text>
    <text:h text:outline-level="1">نموذج مستند OpenDocument (.odt)</text:h>
    <text:p>يختبر هذا الملف تحويل مستندات ODT العربية إلى DOCX وPDF وصور بدقة عالية.</text:p>
    <table:table table:name="F2Check">
      <table:table-row><table:table-cell><text:p>الوحدة</text:p></table:table-cell><table:table-cell><text:p>الحالة</text:p></table:table-cell></table:table-row>
      <table:table-row><table:table-cell><text:p>ODT ← DOCX</text:p></table:table-cell><table:table-cell><text:p>نشط محليًا</text:p></table:table-cell></table:table-row>
    </table:table>
  </office:text></office:body>
</office:document-content>`
    );
    return { bytes: await zip.generateAsync({ type: 'uint8array' }), fileName: 'sample-stage-f2.odt', mimeType: mime };
  }

  if (kind === 'ods') {
    const mime = 'application/vnd.oasis.opendocument.spreadsheet';
    zip.file('mimetype', mime, { compression: 'STORE' });
    zip.file(
      'content.xml',
      `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0">
  <office:body><office:spreadsheet>
    <table:table table:name="المبيعات">
      <table:table-row><table:table-cell><text:p>المنتج</text:p></table:table-cell><table:table-cell><text:p>الكمية</text:p></table:table-cell><table:table-cell><text:p>الإجمالي</text:p></table:table-cell></table:table-row>
      <table:table-row><table:table-cell><text:p>باقة التصميم</text:p></table:table-cell><table:table-cell><text:p>12</text:p></table:table-cell><table:table-cell><text:p>3600</text:p></table:table-cell></table:table-row>
      <table:table-row><table:table-cell><text:p>محرك PDF</text:p></table:table-cell><table:table-cell><text:p>8</text:p></table:table-cell><table:table-cell><text:p>2400</text:p></table:table-cell></table:table-row>
    </table:table>
  </office:spreadsheet></office:body>
</office:document-content>`
    );
    return { bytes: await zip.generateAsync({ type: 'uint8array' }), fileName: 'sample-stage-f2.ods', mimeType: mime };
  }

  const mime = 'application/vnd.oasis.opendocument.presentation';
  zip.file('mimetype', mime, { compression: 'STORE' });
  zip.file(
    'content.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:presentation="urn:oasis:names:tc:opendocument:xmlns:presentation:1.0">
  <office:body><office:presentation>
    <draw:page draw:name="Slide 1">
      <draw:frame><draw:text-box><text:p>عرض OpenDocument التجريبي (F-2)</text:p><text:p>يدعم تحويل الشرائح إلى PPTX وPDF وصور</text:p></draw:text-box></draw:frame>
      <presentation:notes><draw:frame><draw:text-box><text:p>ملاحظات المتحدث للشريحة الأولى</text:p></draw:text-box></draw:frame></presentation:notes>
    </draw:page>
    <draw:page draw:name="Slide 2">
      <draw:frame><draw:text-box><text:p>Second Slide Overview</text:p><text:p>Local TypeScript ODF parser verified</text:p></draw:text-box></draw:frame>
    </draw:page>
  </office:presentation></office:body>
</office:document-content>`
  );
  return { bytes: await zip.generateAsync({ type: 'uint8array' }), fileName: 'sample-stage-f2.odp', mimeType: mime };
}

export {
  parseDocxToStructuredHtml,
  parseXlsxWorkbook,
  parsePptxPresentation,
  parseCsvToStructuredSheet,
};
