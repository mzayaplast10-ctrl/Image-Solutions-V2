import JSZip from 'jszip';
import * as mammothNs from 'mammoth';
import PptxGenJS from 'pptxgenjs';
import {
  buildDocxFromExtractedPages,
  buildXlsxFromTables,
  containsArabicText,
  detectTablesFromTokens,
  serializeTableToCsv,
  type PdfDetectedTable,
  type PdfExtractedPageText,
} from './pdfExtractEngine.ts';
import {
  attemptMojibakeRepair,
  cleanUnicodeExtractedText,
  decodeTextBytesSmart,
} from './multilingualTextEngine.ts';

export type OfficePairId = 'word' | 'excel' | 'powerpoint' | 'csv' | 'html';
export type OfficeConversionDirection = 'office-to-pdf' | 'pdf-to-office';
export type PptxReconstructionMode = 'visual-slides' | 'editable-text';

export interface OfficeConversionWarning {
  severity: 'info' | 'warning';
  code:
    | 'LAYOUT_RECONSTRUCTION'
    | 'SCANNED_OCR_NEEDED'
    | 'TABLE_CELL_VARIANCE'
    | 'FONT_SUBSTITUTION'
    | 'EMPTY_CONTENT';
  messageAr: string;
  messageEn: string;
}

export interface ParsedWordDocument {
  html: string;
  rawText: string;
  isRtl: boolean;
  paragraphCount: number;
  tableCount: number;
  warnings: OfficeConversionWarning[];
}

export interface ParsedSpreadsheetSheet {
  name: string;
  isRtl: boolean;
  rows: string[][];
  rowCount: number;
  colCount: number;
}

export interface ParsedSpreadsheetWorkbook {
  sheets: ParsedSpreadsheetSheet[];
  warnings: OfficeConversionWarning[];
}

export interface ParsedPptxSlide {
  slideNumber: number;
  title: string;
  bodyParagraphs: string[];
  notesText: string;
  isRtl: boolean;
  embeddedImages: Array<{ mimeType: string; bytes: Uint8Array }>;
}

export interface ParsedPptxPresentation {
  slides: ParsedPptxSlide[];
  hasRtl: boolean;
  warnings: OfficeConversionWarning[];
}

export interface ParsedCsvDocument {
  delimiter: ',' | ';' | '\t';
  sheet: ParsedSpreadsheetSheet;
  warnings: OfficeConversionWarning[];
}

export interface SanitizedHtmlResult {
  html: string;
  title: string;
  isRtl: boolean;
  strippedUnsafeTagsCount: number;
}

function resolveMammothModule() {
  const mod = mammothNs as unknown as {
    convertToHtml?: typeof mammothNs.convertToHtml;
    default?: { convertToHtml?: typeof mammothNs.convertToHtml };
  };
  return mod.convertToHtml ? mod : mod.default ?? mammothNs;
}

function resolvePptxConstructor(): typeof PptxGenJS {
  const raw = PptxGenJS as unknown as {
    default?: typeof PptxGenJS;
  };
  return raw.default ?? PptxGenJS;
}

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

/**
 * Strips potentially dangerous HTML elements, inline handlers, and javascript: URIs
 * while keeping semantic layout tags (`h1..h6`, `p`, `table`, `ul`, `ol`, `li`, `img[src^=data:]`).
 */
export function sanitizeHtmlForPdfConversion(rawHtml: string): SanitizedHtmlResult {
  let strippedCount = 0;
  let cleaned = rawHtml ?? '';

  const dangerousBlockTags = ['script', 'iframe', 'object', 'embed', 'noscript', 'svg'];
  for (const tag of dangerousBlockTags) {
    const re = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi');
    cleaned = cleaned.replace(re, () => {
      strippedCount += 1;
      return '';
    });
    const selfRe = new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi');
    cleaned = cleaned.replace(selfRe, () => {
      strippedCount += 1;
      return '';
    });
  }

  // Strip event handlers (onclick=, onload=, etc.) and javascript: URIs
  cleaned = cleaned.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, () => {
    strippedCount += 1;
    return '';
  });
  cleaned = cleaned.replace(/(href|src)\s*=\s*(["'])\s*javascript:[\s\S]*?\2/gi, '$1=$2#$2');

  const titleMatch = cleaned.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeXmlEntities(titleMatch[1].trim()) : 'HTML Document';
  const dirRtl = /dir\s*=\s*["']?rtl["']?/i.test(cleaned);
  const isRtl = dirRtl || containsArabicText(cleaned.replace(/<[^>]+>/g, ' '));

  return {
    html: cleaned,
    title,
    isRtl,
    strippedUnsafeTagsCount: strippedCount,
  };
}

/**
 * Parses an authentic Word `.docx` file into clean HTML + RTL/structure inspection
 * using Mammoth + OOXML `<w:bidi/>` inspection via JSZip. Works in both Node and Browser.
 */
export async function parseDocxToStructuredHtml(
  docxBytes: Uint8Array
): Promise<ParsedWordDocument> {
  const warnings: OfficeConversionWarning[] = [
    {
      severity: 'info',
      code: 'FONT_SUBSTITUTION',
      messageAr:
        'يتم تحويل مستند Word محليًا داخل المتصفح مع الحفاظ على العناوين والجداول والاتجاه العربي RTL؛ قد تختلف بعض الخطوط المخصصة قليلًا عن تطبيق Microsoft Word المكتبي.',
      messageEn:
        'Word conversion executes 100% locally in-browser preserving headings, tables, and Arabic RTL direction; proprietary Office fonts substitute cleanly.',
    },
  ];

  // Inspect OOXML RTL flags cleanly before running Mammoth
  let hasXmlBidi = false;
  try {
    const zip = await JSZip.loadAsync(docxBytes);
    const docXml = await zip.file('word/document.xml')?.async('string');
    if (docXml && (/<w:bidi\b/.test(docXml) || /<w:rtl\b/.test(docXml))) {
      hasXmlBidi = true;
    }
  } catch {
    throw new Error(
      'الملف المرفوع ليس أرشيف Word (.docx) صالحًا. يرجى التأكد من صيغة DOCX (الملفات القديمة .doc غير مدعومة محليًا).'
    );
  }

  const mammoth = resolveMammothModule();
  if (!mammoth.convertToHtml) {
    throw new Error('تعذر تهيئة محلل Word (.docx).');
  }
  const hasNodeBuffer = typeof Buffer !== 'undefined';
  const inputArg = hasNodeBuffer
    ? { buffer: Buffer.from(docxBytes) }
    : { arrayBuffer: docxBytes.slice().buffer };

  const result = await mammoth.convertToHtml(inputArg as { arrayBuffer: ArrayBuffer });
  const sanitized = sanitizeHtmlForPdfConversion(result.value || '');
  const plainText = sanitized.html
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();

  const paragraphCount = (sanitized.html.match(/<(p|h[1-6]|li)\b/gi) ?? []).length;
  const tableCount = (sanitized.html.match(/<table\b/gi) ?? []).length;
  const isRtl = hasXmlBidi || containsArabicText(plainText);

  if (paragraphCount === 0 && !plainText) {
    warnings.push({
      severity: 'warning',
      code: 'EMPTY_CONTENT',
      messageAr: 'لم يُعثر على نصوص مقروءة داخل ملف Word.',
      messageEn: 'No readable paragraphs were found inside the Word document.',
    });
  }

  return {
    html: sanitized.html,
    rawText: plainText,
    isRtl,
    paragraphCount,
    tableCount,
    warnings,
  };
}

function excelColRefToIndex(ref: string): number {
  const letters = ref.replace(/[^A-Z]/gi, '').toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

/**
 * Pure-TS OOXML `.xlsx` parser via JSZip supporting sharedStrings, inlineStr, numeric values,
 * worksheet order, and Arabic `rightToLeft="1"` detection.
 */
export async function parseXlsxWorkbook(
  xlsxBytes: Uint8Array
): Promise<ParsedSpreadsheetWorkbook> {
  const zip = await JSZip.loadAsync(xlsxBytes).catch(() => null);
  if (!zip) {
    throw new Error('ملف Excel غير صالح (.xlsx). تأكد من أن الملف بصيغة XLSX الحديثة.');
  }

  const workbookXml = await zip.file('xl/workbook.xml')?.async('string');
  if (!workbookXml) {
    throw new Error('تعذر قراءة بنية أوراق العمل داخل ملف Excel (.xlsx).');
  }

  const relsXml = (await zip.file('xl/_rels/workbook.xml.rels')?.async('string')) ?? '';
  const sharedStringsXml = (await zip.file('xl/sharedStrings.xml')?.async('string')) ?? '';

  // Parse shared strings (<si> ... <t>), stripping CJK phonetic ruby (<rPh>) so furigana never pollutes cell text
  const sharedStrings: string[] = [];
  if (sharedStringsXml) {
    const siMatches = sharedStringsXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g);
    for (const si of siMatches) {
      const cleanSi = si[1].replace(/<rPh\b[^>]*>[\s\S]*?<\/rPh>/gi, '');
      const tPieces = Array.from(cleanSi.matchAll(/<t(?:\s+[^>]*)?>([\s\S]*?)<\/t>/g)).map((m) =>
        decodeXmlEntities(m[1])
      );
      sharedStrings.push(cleanUnicodeExtractedText(tPieces.join('')).text);
    }
  }

  // Map rId -> Target worksheet path
  const relMap = new Map<string, string>();
  for (const m of relsXml.matchAll(/<Relationship\b([^>]+?)\/?>(?:<\/Relationship>)?/g)) {
    const attrs = m[1];
    const idMatch = attrs.match(/\bId="([^"]+)"/);
    const targetMatch = attrs.match(/\bTarget="([^"]+)"/);
    if (idMatch && targetMatch) {
      let target = targetMatch[1].replace(/^\/+/, '');
      if (!target.startsWith('xl/')) {
        target = `xl/${target.replace(/^\.\//, '')}`;
      }
      relMap.set(idMatch[1], target);
    }
  }

  // Enumerate workbook sheets
  const sheetDefs: Array<{ name: string; path: string }> = [];
  for (const m of workbookXml.matchAll(/<sheet\b([^>]+?)\/?>(?:<\/sheet>)?/g)) {
    const attrs = m[1];
    const nameMatch = attrs.match(/\bname="([^"]+)"/);
    const ridMatch = attrs.match(/\br:id="([^"]+)"/);
    const name = nameMatch ? decodeXmlEntities(nameMatch[1]) : `Sheet ${sheetDefs.length + 1}`;
    const targetPath = ridMatch ? relMap.get(ridMatch[1]) : undefined;
    if (targetPath && zip.file(targetPath)) {
      sheetDefs.push({ name, path: targetPath });
    }
  }

  // Fallback if workbook relationships omitted r:id
  if (sheetDefs.length === 0) {
    const fallbackFiles = Object.keys(zip.files)
      .filter((p) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(p))
      .sort();
    fallbackFiles.forEach((p, idx) => sheetDefs.push({ name: `Sheet ${idx + 1}`, path: p }));
  }

  const sheets: ParsedSpreadsheetSheet[] = [];
  const warnings: OfficeConversionWarning[] = [
    {
      severity: 'info',
      code: 'TABLE_CELL_VARIANCE',
      messageAr:
        'تُحوّل جداول Excel إلى صفحات PDF مقسّمة بوضوح مع الإبقاء على النصوص العربية RTL؛ قد تُقسم الجداول العريضة جدًا أو ذات الدمج المعقد على عدة صفحات.',
      messageEn:
        'Excel sheets render into cleanly bordered PDF pages preserving RTL direction; ultra-wide sheets scale or wrap cleanly across pages.',
    },
  ];

  for (const def of sheetDefs) {
    const sheetXml = (await zip.file(def.path)?.async('string')) ?? '';
    const sheetViewRtl = /rightToLeft\s*=\s*"1"/.test(sheetXml);

    const rowMap = new Map<number, Map<number, string>>();
    let maxRowIdx = 0;
    let maxColIdx = 0;

    for (const rowMatch of sheetXml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
      const rowAttrs = rowMatch[1];
      const rAttrMatch = rowAttrs.match(/\br="(\d+)"/);
      const rowIdx = rAttrMatch ? Math.max(0, Number(rAttrMatch[1]) - 1) : rowMap.size;
      const cellMap = rowMap.get(rowIdx) ?? new Map<number, string>();

      let sequentialCol = 0;
      for (const cellMatch of rowMatch[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const cAttrs = cellMatch[1];
        const cBody = cellMatch[2] ?? '';
        const refMatch = cAttrs.match(/\br="([A-Z]+\d+)"/i);
        const typeMatch = cAttrs.match(/\bt="([^"]+)"/);
        const cType = typeMatch ? typeMatch[1] : '';
        const colIdx = refMatch ? excelColRefToIndex(refMatch[1]) : sequentialCol;
        sequentialCol = colIdx + 1;

        let val = '';
        if (cType === 'inlineStr') {
          const rawInline = Array.from(cBody.matchAll(/<t(?:\s+[^>]*)?>([\s\S]*?)<\/t>/g))
            .map((tm) => decodeXmlEntities(tm[1]))
            .join('');
          val = cleanUnicodeExtractedText(rawInline).text;
        } else {
          const vMatch = cBody.match(/<v[^>]*>([\s\S]*?)<\/v>/);
          const rawV = vMatch ? cleanUnicodeExtractedText(decodeXmlEntities(vMatch[1])).text : '';
          if (cType === 's') {
            val = sharedStrings[Number(rawV)] ?? '';
          } else if (cType === 'b') {
            val = rawV === '1' ? 'TRUE' : 'FALSE';
          } else {
            val = rawV;
          }
        }

        if (val !== '') {
          cellMap.set(colIdx, val);
          if (colIdx > maxColIdx) maxColIdx = colIdx;
        }
      }

      if (cellMap.size > 0) {
        rowMap.set(rowIdx, cellMap);
        if (rowIdx > maxRowIdx) maxRowIdx = rowIdx;
      }
    }

    const rowCount = rowMap.size === 0 ? 0 : maxRowIdx + 1;
    const colCount = rowMap.size === 0 ? 0 : maxColIdx + 1;
    const rows: string[][] = [];
    for (let r = 0; r < rowCount; r++) {
      const cellMap = rowMap.get(r);
      const rowArr: string[] = [];
      for (let c = 0; c < colCount; c++) {
        rowArr.push(cellMap?.get(c) ?? '');
      }
      rows.push(rowArr);
    }

    const hasArabic = rows.some((r) => r.some((cell) => containsArabicText(cell)));
    sheets.push({
      name: def.name,
      isRtl: sheetViewRtl || hasArabic,
      rows,
      rowCount,
      colCount,
    });
  }

  return { sheets, warnings };
}

/**
 * Parses an authentic PowerPoint `.pptx` file via JSZip extracting ordered slides,
 * slide titles, RTL/LTR paragraphs, speaker notes, and embedded media images.
 */
export async function parsePptxPresentation(
  pptxBytes: Uint8Array
): Promise<ParsedPptxPresentation> {
  const zip = await JSZip.loadAsync(pptxBytes).catch(() => null);
  if (!zip) {
    throw new Error('ملف PowerPoint غير صالح (.pptx). يرجى استخدام صيغة PPTX.');
  }

  const slidePaths = Object.keys(zip.files)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      return na - nb;
    });

  if (slidePaths.length === 0) {
    throw new Error('لم يُعثر على شرائح عرض داخل ملف PowerPoint المرفوع.');
  }

  const slides: ParsedPptxSlide[] = [];
  let anyRtl = false;

  for (let i = 0; i < slidePaths.length; i++) {
    const sPath = slidePaths[i];
    const sXml = (await zip.file(sPath)?.async('string')) ?? '';
    const slideNum = Number(sPath.match(/slide(\d+)\.xml/i)?.[1] ?? i + 1);

    const paragraphs: string[] = [];
    for (const pMatch of sXml.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g)) {
      const joined = Array.from(pMatch[1].matchAll(/<a:t(?:\s+[^>]*)?>([\s\S]*?)<\/a:t>/g))
        .map((tm) => decodeXmlEntities(tm[1]))
        .join('');
      const line = cleanUnicodeExtractedText(joined).text.trim();
      if (line) paragraphs.push(line);
    }

    const title = paragraphs[0] ?? `Slide ${slideNum}`;
    const bodyParagraphs = paragraphs.slice(1);
    const hasSlideRtlAttr = /\brtl="1"/.test(sXml);
    const isRtl = hasSlideRtlAttr || paragraphs.some((p) => containsArabicText(p));
    if (isRtl) anyRtl = true;

    // Optional speaker notes
    let notesText = '';
    const slideRelsPath = `ppt/slides/_rels/slide${slideNum}.xml.rels`;
    const slideRelsXml = (await zip.file(slideRelsPath)?.async('string')) ?? '';
    const embeddedImages: Array<{ mimeType: string; bytes: Uint8Array }> = [];

    for (const rel of slideRelsXml.matchAll(/<Relationship\b([^>]+?)\/?>(?:<\/Relationship>)?/g)) {
      const attrs = rel[1];
      const targetMatch = attrs.match(/\bTarget="([^"]+)"/);
      if (!targetMatch) continue;
      const target = targetMatch[1].replace(/^\.\.\//, 'ppt/');
      if (/notesSlide\d+\.xml$/i.test(target) && zip.file(target)) {
        const nXml = await zip.file(target)!.async('string');
        notesText = Array.from(nXml.matchAll(/<a:t(?:\s+[^>]*)?>([\s\S]*?)<\/a:t>/g))
          .map((m) => decodeXmlEntities(m[1]))
          .join(' ')
          .trim();
      } else if (/\.(png|jpe?g)$/i.test(target) && zip.file(target)) {
        const imgBytes = await zip.file(target)!.async('uint8array');
        const mimeType = /\.png$/i.test(target) ? 'image/png' : 'image/jpeg';
        embeddedImages.push({ mimeType, bytes: imgBytes });
      }
    }

    slides.push({
      slideNumber: slideNum,
      title,
      bodyParagraphs,
      notesText,
      isRtl,
      embeddedImages,
    });
  }

  return {
    slides,
    hasRtl: anyRtl,
    warnings: [
      {
        severity: 'info',
        code: 'LAYOUT_RECONSTRUCTION',
        messageAr:
          'يُعاد بناء شرائح PowerPoint في المتصفح كصفحات عرض 16:9 بنصوصها وصورها المضمنة؛ الرسوم المتحركة والتأثيرات الانتقالية لا تنتقل لصيغة PDF الثابتة.',
        messageEn:
          'PowerPoint slides render as 16:9 widescreen PDF pages preserving titles, bullets, RTL text, and embedded media; slide animations flatten statically.',
      },
    ],
  };
}

/**
 * Pure-TS RFC-4180 CSV parser supporting UTF-8 BOM, auto delimiter detection (`,` `;` `\t`),
 * quoted multiline cells, and Arabic RTL direction detection.
 */
export function parseCsvToStructuredSheet(
  input: string | Uint8Array,
  overrideDelimiter: 'auto' | ',' | ';' | '\t' = 'auto'
): ParsedCsvDocument {
  const warnings: OfficeConversionWarning[] = [];
  let text = '';

  if (typeof input === 'string') {
    const repaired = attemptMojibakeRepair(input);
    const cleaned = cleanUnicodeExtractedText(repaired.text);
    text = cleaned.text;
    if (repaired.repaired) {
      warnings.push({
        severity: 'info',
        code: 'FONT_SUBSTITUTION',
        messageAr: `تم إصلاح تشوه الترميز تلقائيًا (${repaired.repairedFrom}) لإظهار الحروف بوضوح.`,
        messageEn: `Automatically repaired garbled mojibake (${repaired.repairedFrom}).`,
      });
    }
  } else {
    const smart = decodeTextBytesSmart(input);
    text = smart.text;
    if (smart.encodingLabel !== 'UTF-8' && smart.encodingLabel !== 'UTF-8 BOM') {
      warnings.push({
        severity: 'info',
        code: 'FONT_SUBSTITUTION',
        messageAr: `تم التعرف تلقائيًا على ترميز الملف (${smart.encodingLabel}) وتحويله إلى Unicode واضح.`,
        messageEn: `Auto-detected source text encoding (${smart.encodingLabel}) and normalized to clean Unicode.`,
      });
    }
  }

  text = text.replace(/^\uFEFF/, '');
  const firstLine = text.split(/\r?\n/)[0] ?? '';
  const commaCount = (firstLine.match(/,/g) ?? []).length;
  const semiCount = (firstLine.match(/;/g) ?? []).length;
  const tabCount = (firstLine.match(/\t/g) ?? []).length;
  const delimiter: ',' | ';' | '\t' =
    overrideDelimiter !== 'auto'
      ? overrideDelimiter
      : tabCount > commaCount && tabCount >= semiCount
      ? '\t'
      : semiCount > commaCount
      ? ';'
      : ',';

  const rows: string[][] = [];
  let curRow: string[] = [];
  let curField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          curField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        curField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      curRow.push(curField);
      curField = '';
    } else if (ch === '\r' && text[i + 1] === '\n') {
      curRow.push(curField);
      rows.push(curRow);
      curRow = [];
      curField = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      curRow.push(curField);
      rows.push(curRow);
      curRow = [];
      curField = '';
    } else {
      curField += ch;
    }
  }

  if (curField.length > 0 || curRow.length > 0) {
    curRow.push(curField);
    rows.push(curRow);
  }

  const nonEmptyRows = rows.filter((r) => r.some((cell) => cell.trim().length > 0));
  const colCount = nonEmptyRows.reduce((mx, r) => Math.max(mx, r.length), 0);
  const normalized = nonEmptyRows.map((r) =>
    Array.from({ length: colCount }, (_, idx) => r[idx] ?? '')
  );
  const isRtl = normalized.some((r) => r.some((cell) => containsArabicText(cell)));

  return {
    delimiter,
    sheet: {
      name: 'CSV Sheet',
      isRtl,
      rows: normalized,
      rowCount: normalized.length,
      colCount,
    },
    warnings,
  };
}

/**
 * Generates an authentic `.pptx` PowerPoint deck from extracted PDF pages using PptxGenJS.
 * Supports Visual Fidelity mode (embedded page images + searchable speaker notes)
 * or Editable Text mode (structured RTL-aware text boxes per slide).
 */
export async function buildPptxFromPdfPages(
  pages: PdfExtractedPageText[],
  options: {
    mode: PptxReconstructionMode;
    pageImagesDataUrls?: Record<number, string>;
    title?: string;
  }
): Promise<Uint8Array> {
  if (pages.length === 0) {
    throw new Error('لا توجد صفحات متاحة لإنشاء عرض PowerPoint.');
  }

  const PptxCtor = resolvePptxConstructor();
  const pres = new PptxCtor();
  pres.layout = 'LAYOUT_16x9';
  pres.title = options.title || 'Converted PDF Presentation';

  for (const page of pages) {
    const slide = pres.addSlide();
    const imgData = options.pageImagesDataUrls?.[page.pageNumber];

    if (options.mode === 'visual-slides' && imgData) {
      slide.addImage({
        data: imgData,
        x: 0.25,
        y: 0.2,
        w: 9.5,
        h: 5.22,
        sizing: { type: 'contain', w: 9.5, h: 5.22 },
      });
      if (page.text.trim()) {
        slide.addNotes(page.text.trim());
      }
    } else {
      const lines = page.text
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const heading = lines[0] ?? `Page ${page.pageNumber}`;
      const body = lines.slice(1).join('\n') || '(No embedded text extracted on this page)';

      slide.addText(heading, {
        x: 0.6,
        y: 0.35,
        w: 8.8,
        h: 0.75,
        fontSize: 20,
        bold: true,
        color: '1E1B4B',
        align: page.hasArabic ? 'right' : 'left',
        rtlMode: page.hasArabic,
      });

      slide.addText(body, {
        x: 0.6,
        y: 1.25,
        w: 8.8,
        h: 3.9,
        fontSize: 13,
        color: '1F2937',
        valign: 'top',
        align: page.hasArabic ? 'right' : 'left',
        rtlMode: page.hasArabic,
      });
    }
  }

  const out = await pres.write({ outputType: 'uint8array' });
  return out instanceof Uint8Array ? out : new Uint8Array(out as ArrayBuffer);
}

/**
 * Generates a self-contained semantic HTML5 document from extracted PDF pages and tables
 * preserving Arabic RTL reading direction cleanly without external scripts or dependencies.
 */
export function buildHtmlFromExtractedPages(
  pages: PdfExtractedPageText[],
  tables: PdfDetectedTable[],
  options?: { title?: string }
): string {
  const anyArabic = pages.some((p) => p.hasArabic);
  const title = escapeHtml(options?.title || 'Converted PDF Document');
  const tablesByPage = new Map<number, PdfDetectedTable[]>();
  for (const tbl of tables) {
    const arr = tablesByPage.get(tbl.pageNumber) ?? [];
    arr.push(tbl);
    tablesByPage.set(tbl.pageNumber, arr);
  }

  const sectionsHtml = pages
    .map((page) => {
      const dir = page.hasArabic ? 'rtl' : 'ltr';
      const paragraphs = page.text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => `<p>${escapeHtml(line)}</p>`)
        .join('\n      ');

      const pageTables = tablesByPage.get(page.pageNumber) ?? [];
      const tablesHtml = pageTables
        .map((tbl) => {
          const rowsHtml = tbl.rows
            .map((row, rIdx) => {
              const tag = rIdx === 0 ? 'th' : 'td';
              const cells = row.map((cell) => `<${tag}>${escapeHtml(cell)}</${tag}>`).join('');
              return `<tr>${cells}</tr>`;
            })
            .join('\n        ');
          return `<table dir="${tbl.isRtl ? 'rtl' : 'ltr'}">\n        ${rowsHtml}\n      </table>`;
        })
        .join('\n      ');

      return `  <section class="pdf-page" dir="${dir}">
    <h2>Page ${page.pageNumber}</h2>
    ${paragraphs || '<p class="empty">(No embedded text layer)</p>'}
    ${tablesHtml}
  </section>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="${anyArabic ? 'ar' : 'en'}" dir="${anyArabic ? 'rtl' : 'ltr'}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <style>
    body { font-family: "IBM Plex Sans Arabic", "Segoe UI", Tahoma, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 2rem; line-height: 1.7; }
    main { max-width: 900px; margin: 0 auto; display: grid; gap: 1.5rem; }
    .pdf-page { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 1.5rem 2rem; box-shadow: 0 1px 3px rgba(15,23,42,0.06); }
    .pdf-page h2 { margin-top: 0; font-size: 1rem; color: #7c3aed; border-bottom: 1px solid #e2e8f0; padding-bottom: 0.5rem; }
    .pdf-page p { margin: 0.45rem 0; }
    .empty { color: #64748b; font-style: italic; }
    table { width: 100%; border-collapse: collapse; margin-top: 1rem; font-size: 0.92rem; }
    th, td { border: 1px solid #cbd5e1; padding: 0.5rem 0.75rem; text-align: start; }
    th { background: #f1f5f9; font-weight: 700; }
  </style>
</head>
<body>
  <main>
${sectionsHtml}
  </main>
</body>
</html>`;
}

/**
 * Computes uncertainty warnings honestly before PDF -> Office download.
 */
export function buildPdfToOfficeWarnings(params: {
  targetFormat: OfficePairId;
  isLikelyScanned: boolean;
  hasGarbledEncoding: boolean;
  detectedTablesCount: number;
}): OfficeConversionWarning[] {
  const out: OfficeConversionWarning[] = [
    {
      severity: 'info',
      code: 'LAYOUT_RECONSTRUCTION',
      messageAr:
        'تحويل PDF إلى صيغ Office يعيد بناء النصوص والجداول منطقيًا وقد يحتاج لمراجعة أو ضبط التخطيط مقارنةً بالتصميم الأصلي.',
      messageEn:
        'Converting PDF back to Office formats reconstructs logical text and tables; complex DTP layouts may require minor manual alignment.',
    },
  ];

  if (params.isLikelyScanned || params.hasGarbledEncoding) {
    out.push({
      severity: 'warning',
      code: 'SCANNED_OCR_NEEDED',
      messageAr:
        'تحذير عدم يقين: هذا الملف مصوّر أو بترميز غير قياسي ويحتاج تشغيل OCR (عربي + إنجليزي) لاستخراج النص بدقة قبل التحويل.',
      messageEn:
        'Uncertainty warning: This PDF appears scanned or lacks clean Unicode glyphs. Run offline OCR first for accurate extraction.',
    });
  }

  if (params.targetFormat === 'excel' || params.targetFormat === 'csv') {
    out.push({
      severity: 'warning',
      code: 'TABLE_CELL_VARIANCE',
      messageAr:
        params.detectedTablesCount === 0
          ? 'لم يُكتشف جدول منظم تلقائيًا في هذا الملف؛ يُرجى مراجعة المعاينة أو تشغيل OCR إذا كان الجدول مصورًا.'
          : 'تحويل الجداول قد ينتج عنه اختلاف في دمج الخلايا أو فواصل الأعمدة أو تقسيم الصفحات؛ راجع الشبكة التفاعلية وعدّلها قبل التنزيل.',
      messageEn:
        params.detectedTablesCount === 0
          ? 'No structured multi-column tables were detected cleanly; verify preview or run OCR for scanned tables.'
          : 'Table conversion can shift merged cells or column splits; inspect and adjust cells in the live preview grid before downloading.',
    });
  }

  return out;
}

/**
 * Generates authentic sample files for every Stage P-7 Office format (DOCX, XLSX, PPTX, CSV, HTML)
 * so both users and automated tests can verify every pair independently.
 */
export async function buildSampleOfficeFileByPair(
  pair: OfficePairId
): Promise<{ fileName: string; mimeType: string; bytes: Uint8Array }> {
  const enc = new TextEncoder();

  if (pair === 'word') {
    const pages: PdfExtractedPageText[] = [
      {
        pageNumber: 1,
        hasArabic: true,
        tokens: [],
        text: [
          'تقرير مشروع التحول الرقمي - حلول الصور',
          'المرحلة P-7: تحويل مستندات Word إلى PDF باحترافية',
          'يدعم هذا النموذج النصوص العربية من اليمين إلى اليسار RTL مع الإنجليزية English Text.',
          'البند الأول: توثيق المتطلبات الفنية ومراجعة جودة المخرجات قبل التسليم.',
          'البند الثاني: الحفاظ على الخصوصية ومعالجة المستندات داخل متصفح المستخدم.',
        ].join('\n'),
      },
    ];
    const bytes = buildDocxFromExtractedPages(pages, {
      forceRtl: true,
      docTitle: 'تقرير مشروع التحول الرقمي - حلول الصور',
    });
    return {
      fileName: 'sample-word-report.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      bytes,
    };
  }

  if (pair === 'excel') {
    const tables: PdfDetectedTable[] = [
      {
        id: 'sample-xlsx-1',
        pageNumber: 1,
        titleAr: 'جدول المبيعات الربع سنوية',
        titleEn: 'Quarterly Sales Sheet',
        isRtl: true,
        rows: [
          ['البند / الخدمة', 'الكمية', 'سعر الوحدة', 'الإجمالي (USD)'],
          ['باقة معالجة الصور', '12', '150', '1800'],
          ['حزمة أمان PDF', '8', '220', '1760'],
          ['تحويلات المكتب', '15', '120', '1800'],
        ],
      },
    ];
    const bytes = buildXlsxFromTables(tables);
    return {
      fileName: 'sample-sales-workbook.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      bytes,
    };
  }

  if (pair === 'powerpoint') {
    const PptxCtor = resolvePptxConstructor();
    const pres = new PptxCtor();
    pres.layout = 'LAYOUT_16x9';
    const s1 = pres.addSlide();
    s1.addText('عرض تقديمي تجريبي - Stage P-7', {
      x: 0.7,
      y: 0.6,
      w: 8.6,
      h: 0.8,
      fontSize: 24,
      bold: true,
      align: 'right',
      rtlMode: true,
    });
    s1.addText('تحويل شرائح PowerPoint إلى PDF مع دعم العربية واتجاه RTL.\nيدعم العناوين والنقاط الرئيسية والملاحظات.', {
      x: 0.7,
      y: 1.7,
      w: 8.6,
      h: 2.5,
      fontSize: 15,
      align: 'right',
      rtlMode: true,
    });
    const s2 = pres.addSlide();
    s2.addText('Quarterly Architecture Summary', {
      x: 0.7,
      y: 0.6,
      w: 8.6,
      h: 0.8,
      fontSize: 24,
      bold: true,
      align: 'left',
    });
    s2.addText('Client-side local processing preserves privacy while turning PPTX decks into clean PDF pages.', {
      x: 0.7,
      y: 1.7,
      w: 8.6,
      h: 2.0,
      fontSize: 15,
    });
    const raw = await pres.write({ outputType: 'uint8array' });
    const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw as ArrayBuffer);
    return {
      fileName: 'sample-deck.pptx',
      mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      bytes,
    };
  }

  if (pair === 'csv') {
    const csvStr = serializeTableToCsv(
      [
        ['رقم الفاتورة', 'العميل', 'الحالة', 'المبلغ'],
        ['INV-2026-01', 'شركة النور للتقنية', 'مدفوعة', '2450'],
        ['INV-2026-02', 'مؤسسة الأفق للحلول', 'قيد المراجعة', '3100'],
        ['INV-2026-03', 'Apex Digital Studio', 'Paid', '1920'],
      ],
      true
    );
    return {
      fileName: 'sample-invoices.csv',
      mimeType: 'text/csv;charset=utf-8',
      bytes: enc.encode(csvStr),
    };
  }

  const sampleHtml = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><title>نموذج فاتورة وتقرير HTML</title></head>
<body>
  <h1>ملخص التقرير الشهري - حلول الصور</h1>
  <p>هذا نموذج HTML جاهز للتحويل المباشر إلى مستند PDF منسق مع دعم العربية الكامل وجداول البيانات.</p>
  <h2>النتائج الرئيسية</h2>
  <ul>
    <li>دقة تصيير عالية للنصوص العربية RTL والإنجليزية.</li>
    <li>دعم الجداول والعناوين والقوائم المرقمة.</li>
  </ul>
  <table>
    <tr><th>المؤشر</th><th>القيمة</th><th>الحالة</th></tr>
    <tr><td>سرعة المعالجة</td><td>محلي 100%</td><td>ممتاز</td></tr>
    <tr><td>دقة التصدير</td><td>A4 Crisp PDF</td><td>معتمد</td></tr>
  </table>
</body>
</html>`;
  return {
    fileName: 'sample-report.html',
    mimeType: 'text/html;charset=utf-8',
    bytes: enc.encode(sampleHtml),
  };
}

export { detectTablesFromTokens, serializeTableToCsv, buildXlsxFromTables, buildDocxFromExtractedPages };
