import JSZip from 'jszip';
import {
  buildSampleOdfBytes,
  convertCsvToOdsWorkbook,
  convertCsvToXlsxWorkbook,
  convertDocxToOdt,
  convertOdpToPptx,
  convertOdsToXlsx,
  convertOdtToDocx,
  convertPptxToOdp,
  convertSpreadsheetBytesToCsvFiles,
  convertXlsxToOds,
  parseCsvToStructuredSheet,
  parseDocxToStructuredHtml,
  parseOdpPresentation,
  parseOdsWorkbook,
  parseOdtDocument,
  parsePptxPresentation,
  parseXlsxWorkbook,
} from './fileOfficeEngine.ts';
import { decodeTextBytesSmart } from './multilingualTextEngine.ts';
import {
  renderHtmlToPaginatedPdfBrowser,
  renderPptxSlidesToPdfBrowser,
  renderSheetsToPaginatedPdfBrowser,
  type RenderedPdfOutputBundle,
} from './pdfOfficeBrowser.ts';
import {
  buildSampleOfficeFileByPair,
  type OfficeConversionWarning,
  type ParsedPptxPresentation,
  type ParsedSpreadsheetSheet,
  type ParsedSpreadsheetWorkbook,
} from './pdfOfficeEngine.ts';
import { buildZipArchive, type ZipEntryInput } from './zipArchive.ts';

export type OfficeOrOdfKind = 'docx' | 'odt' | 'xlsx' | 'ods' | 'pptx' | 'odp' | 'csv';
export type OfficeExportTargetFormat = 'pdf' | 'png' | 'jpg' | 'html';

export interface OfficeExportImagePage {
  pageNumber: number;
  fileName: string;
  mimeType: string;
  dataUrl: string;
  bytes: Uint8Array;
}

export interface OfficeOrOdfConversionResult {
  sourceKind: OfficeOrOdfKind;
  targetFormat: OfficeExportTargetFormat;
  outputBytes: Uint8Array;
  outputFileName: string;
  outputMimeType: string;
  pageCount: number;
  previewDataUrls: string[];
  imagePages: OfficeExportImagePage[];
  previewHtml?: string;
  warnings: OfficeConversionWarning[];
  isRtl: boolean;
}

export interface OdfCrossConvertResult {
  sourceKind: 'odt' | 'ods' | 'odp' | 'docx' | 'xlsx' | 'pptx';
  targetFormat: 'docx' | 'xlsx' | 'pptx' | 'odt' | 'ods' | 'odp' | 'csv' | 'pdf';
  outputBytes: Uint8Array;
  outputFileName: string;
  outputMimeType: string;
  pageOrSheetCount: number;
  previewDataUrls: string[];
  previewTextLines: string[];
  previewSheets?: ParsedSpreadsheetSheet[];
  warnings: OfficeConversionWarning[];
  isRtl: boolean;
}

export interface CsvToXlsxBrowserResult {
  outputBytes: Uint8Array;
  outputFileName: string;
  outputMimeType: string;
  targetFormat: 'xlsx' | 'ods';
  sheet: ParsedSpreadsheetSheet;
  delimiterUsed: ',' | ';' | '\t';
  detectedScripts?: string[];
  encodingInfo?: string;
}

export interface SpreadsheetToCsvBrowserResult {
  workbook: ParsedSpreadsheetWorkbook;
  csvFiles: Array<{ fileName: string; csvText: string; sheetName: string; rowCount: number }>;
  zipBytes: Uint8Array | null;
  zipFileName: string | null;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function base64DataUrlToBytes(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  const b64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function convertPngDataUrlFormat(
  pngDataUrl: string,
  target: 'png' | 'jpg',
  jpgQuality = 0.9
): Promise<{ dataUrl: string; bytes: Uint8Array; mimeType: string }> {
  if (target === 'png') {
    return {
      dataUrl: pngDataUrl,
      bytes: base64DataUrlToBytes(pngDataUrl),
      mimeType: 'image/png',
    };
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('تعذر تحويل الصفحة إلى JPEG.'));
    el.src = pngDataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('تعذر تهيئة Canvas للتصدير إلى JPG.');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);

  const jpgUrl = canvas.toDataURL('image/jpeg', Math.min(0.98, Math.max(0.5, jpgQuality)));
  return {
    dataUrl: jpgUrl,
    bytes: base64DataUrlToBytes(jpgUrl),
    mimeType: 'image/jpeg',
  };
}

function buildStyledHtmlDocument(bodyHtml: string, title: string, isRtl: boolean): string {
  return `<!DOCTYPE html>
<html lang="${isRtl ? 'ar' : 'en'}" dir="${isRtl ? 'rtl' : 'ltr'}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: "IBM Plex Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif; color: #0F172A; line-height: 1.7; padding: 32px; max-width: 960px; margin: 0 auto; background: #FFFFFF; }
    h1, h2, h3 { color: #1E1B4B; margin-top: 1.2em; }
    table { border-collapse: collapse; width: 100%; margin: 16px 0; font-size: 14px; }
    th, td { border: 1px solid #CBD5E1; padding: 8px 10px; text-align: ${isRtl ? 'right' : 'left'}; }
    th { background: #EDE9FE; color: #312E81; font-weight: 700; }
    img { max-width: 100%; height: auto; border-radius: 8px; }
    section.slide-card { border: 1px solid #E2E8F0; border-radius: 12px; padding: 20px; margin-bottom: 20px; background: #F8FAFC; }
  </style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

function buildHtmlFromSheets(sheets: ParsedSpreadsheetSheet[], title: string): { html: string; isRtl: boolean } {
  const isRtl = sheets.some((s) => s.isRtl);
  const body = sheets
    .map((sheet) => {
      const rowsHtml = sheet.rows
        .map((row, rIdx) => {
          const tag = rIdx === 0 ? 'th' : 'td';
          return `<tr>${row.map((cell) => `<${tag}>${escapeHtml(cell)}</${tag}>`).join('')}</tr>`;
        })
        .join('');
      return `<h2>${escapeHtml(sheet.name)}</h2><table>${rowsHtml}</table>`;
    })
    .join('\n');
  return { html: buildStyledHtmlDocument(body, title, isRtl), isRtl };
}

function buildHtmlFromSlides(pres: ParsedPptxPresentation, title: string): { html: string; isRtl: boolean } {
  const body = pres.slides
    .map((slide) => {
      const bullets = slide.bodyParagraphs.map((b) => `<li>${escapeHtml(b)}</li>`).join('');
      const notes = slide.notesText
        ? `<p><strong>Notes:</strong> ${escapeHtml(slide.notesText)}</p>`
        : '';
      return `<section class="slide-card" dir="${slide.isRtl ? 'rtl' : 'ltr'}">
        <h2>${slide.slideNumber}. ${escapeHtml(slide.title)}</h2>
        ${bullets ? `<ul>${bullets}</ul>` : ''}
        ${notes}
      </section>`;
    })
    .join('\n');
  return { html: buildStyledHtmlDocument(body, title, pres.hasRtl), isRtl: pres.hasRtl };
}

/**
 * Inspects both binary signatures and ZIP entry structure to classify Office & OpenDocument files reliably.
 */
export async function detectOfficeOrOdfKind(bytes: Uint8Array, fileName: string): Promise<OfficeOrOdfKind> {
  const lower = fileName.toLowerCase();
  if (bytes.length >= 4 && bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
    throw new Error(
      'صيغ Office الثنائية القديمة (.doc / .xls / .ppt) غير مدعومة محليًا؛ يرجى حفظ الملف كـ DOCX / XLSX / PPTX أو ODT / ODS / ODP ثم إعادة المحاولة.'
    );
  }

  const isPkZip = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (!isPkZip) {
    if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
      return 'csv';
    }
    throw new Error('صيغة الملف غير مدعومة. الصيغ المدعومة: DOCX, XLSX, PPTX, ODT, ODS, ODP, CSV.');
  }

  const zip = await JSZip.loadAsync(bytes).catch(() => null);
  if (!zip) {
    throw new Error('تعذر قراءة حاوية ZIP للملف؛ قد يكون الملف تالفًا أو محميًا بكلمة مرور.');
  }

  const mimeEntry = await zip.file('mimetype')?.async('string').catch(() => '');
  const cleanMime = (mimeEntry || '').trim().toLowerCase();
  if (cleanMime.includes('opendocument.text')) return 'odt';
  if (cleanMime.includes('opendocument.spreadsheet')) return 'ods';
  if (cleanMime.includes('opendocument.presentation')) return 'odp';

  if (zip.file('word/document.xml')) return 'docx';
  if (zip.file('xl/workbook.xml')) return 'xlsx';
  if (zip.file('ppt/presentation.xml')) return 'pptx';

  if (lower.endsWith('.odt')) return 'odt';
  if (lower.endsWith('.ods')) return 'ods';
  if (lower.endsWith('.odp')) return 'odp';
  if (lower.endsWith('.docx')) return 'docx';
  if (lower.endsWith('.xlsx')) return 'xlsx';
  if (lower.endsWith('.pptx')) return 'pptx';

  throw new Error('الأرشيف المضغوط لا يطابق بنية Word / Excel / PowerPoint أو OpenDocument (.odt/.ods/.odp).');
}

/**
 * Converts DOCX, ODT, XLSX, ODS, PPTX, ODP, or CSV locally into PDF, crisp page PNG/JPG images (with ZIP), or HTML.
 */
export async function convertOfficeOrOdfFileBrowser(
  file: File,
  options: {
    targetFormat: OfficeExportTargetFormat;
    orientation?: 'landscape' | 'portrait';
    jpgQuality?: number;
  }
): Promise<OfficeOrOdfConversionResult> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const sourceKind = await detectOfficeOrOdfKind(bytes, file.name);
  const stem = file.name.replace(/\.[^.]+$/, '') || 'converted-office';

  let renderedBundle: RenderedPdfOutputBundle | null = null;
  let warnings: OfficeConversionWarning[] = [];
  let isRtl = false;
  let standaloneHtml = '';

  if (sourceKind === 'docx' || sourceKind === 'odt') {
    const doc = sourceKind === 'docx' ? await parseDocxToStructuredHtml(bytes) : await parseOdtDocument(bytes);
    warnings = doc.warnings;
    isRtl = doc.isRtl;
    standaloneHtml = buildStyledHtmlDocument(doc.html, stem, doc.isRtl);
    if (options.targetFormat !== 'html') {
      renderedBundle = await renderHtmlToPaginatedPdfBrowser(doc.html, {
        isRtl: doc.isRtl,
        documentTitle: stem,
      });
    }
  } else if (sourceKind === 'xlsx' || sourceKind === 'ods' || sourceKind === 'csv') {
    let sheets: ParsedSpreadsheetSheet[] = [];
    if (sourceKind === 'xlsx') {
      const wb = await parseXlsxWorkbook(bytes);
      sheets = wb.sheets;
      warnings = wb.warnings;
    } else if (sourceKind === 'ods') {
      const wb = await parseOdsWorkbook(bytes);
      sheets = wb.sheets;
      warnings = wb.warnings;
    } else {
      const parsedCsv = parseCsvToStructuredSheet(bytes);
      sheets = [parsedCsv.sheet];
      warnings = parsedCsv.warnings;
    }
    isRtl = sheets.some((s) => s.isRtl);
    if (options.targetFormat === 'html') {
      standaloneHtml = buildHtmlFromSheets(sheets, stem).html;
    } else {
      renderedBundle = await renderSheetsToPaginatedPdfBrowser(sheets, {
        orientation: options.orientation ?? 'landscape',
      });
    }
  } else {
    const pres =
      sourceKind === 'pptx' ? await parsePptxPresentation(bytes) : await parseOdpPresentation(bytes);
    warnings = pres.warnings;
    isRtl = pres.hasRtl;
    if (options.targetFormat === 'html') {
      standaloneHtml = buildHtmlFromSlides(pres, stem).html;
    } else {
      renderedBundle = await renderPptxSlidesToPdfBrowser(pres.slides);
    }
  }

  if (options.targetFormat === 'html') {
    const htmlBytes = new TextEncoder().encode(standaloneHtml);
    return {
      sourceKind,
      targetFormat: 'html',
      outputBytes: htmlBytes,
      outputFileName: `${stem}.html`,
      outputMimeType: 'text/html;charset=utf-8',
      pageCount: 1,
      previewDataUrls: [],
      imagePages: [],
      previewHtml: standaloneHtml,
      warnings,
      isRtl,
    };
  }

  if (!renderedBundle) {
    throw new Error('تعذر توليد صفحات الإخراج للملف.');
  }

  if (options.targetFormat === 'pdf') {
    return {
      sourceKind,
      targetFormat: 'pdf',
      outputBytes: renderedBundle.pdfBytes,
      outputFileName: `${stem}.pdf`,
      outputMimeType: 'application/pdf',
      pageCount: renderedBundle.pageCount,
      previewDataUrls: renderedBundle.previewPageDataUrls,
      imagePages: [],
      warnings,
      isRtl,
    };
  }

  // PNG or JPG page images (+ automatic multi-page ZIP packaging)
  const imagePages: OfficeExportImagePage[] = [];
  for (let idx = 0; idx < renderedBundle.previewPageDataUrls.length; idx++) {
    const pngUrl = renderedBundle.previewPageDataUrls[idx];
    const converted = await convertPngDataUrlFormat(
      pngUrl,
      options.targetFormat,
      options.jpgQuality ?? 0.9
    );
    const numStr = String(idx + 1).padStart(2, '0');
    imagePages.push({
      pageNumber: idx + 1,
      fileName: `${stem}-page-${numStr}.${options.targetFormat}`,
      mimeType: converted.mimeType,
      dataUrl: converted.dataUrl,
      bytes: converted.bytes,
    });
  }

  if (imagePages.length === 1) {
    return {
      sourceKind,
      targetFormat: options.targetFormat,
      outputBytes: imagePages[0].bytes,
      outputFileName: imagePages[0].fileName,
      outputMimeType: imagePages[0].mimeType,
      pageCount: 1,
      previewDataUrls: [imagePages[0].dataUrl],
      imagePages,
      warnings,
      isRtl,
    };
  }

  const zipEntries: ZipEntryInput[] = imagePages.map((p) => ({
    name: p.fileName,
    data: p.bytes,
  }));
  const zipBytes = buildZipArchive(zipEntries);

  return {
    sourceKind,
    targetFormat: options.targetFormat,
    outputBytes: zipBytes,
    outputFileName: `${stem}-${options.targetFormat}-pages.zip`,
    outputMimeType: 'application/zip',
    pageCount: imagePages.length,
    previewDataUrls: imagePages.map((p) => p.dataUrl),
    imagePages,
    warnings,
    isRtl,
  };
}

/**
 * Bidirectional OpenDocument & Office converter:
 * ODT <-> DOCX / PDF, ODS <-> XLSX / CSV / PDF, ODP <-> PPTX / PDF.
 */
export async function convertOdfToTargetBrowser(
  file: File,
  target: 'docx' | 'xlsx' | 'pptx' | 'odt' | 'ods' | 'odp' | 'csv' | 'pdf'
): Promise<OdfCrossConvertResult> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = await detectOfficeOrOdfKind(bytes, file.name);
  if (
    detected !== 'odt' &&
    detected !== 'ods' &&
    detected !== 'odp' &&
    detected !== 'docx' &&
    detected !== 'xlsx' &&
    detected !== 'pptx'
  ) {
    throw new Error('يرجى رفع ملف .odt/.ods/.odp أو .docx/.xlsx/.pptx للتحويل المتبادل.');
  }

  const stem = file.name.replace(/\.[^.]+$/, '') || 'opendocument';

  if (detected === 'docx') {
    if (target === 'pdf') {
      const parsed = await parseDocxToStructuredHtml(bytes);
      const bundle = await renderHtmlToPaginatedPdfBrowser(parsed.html, {
        isRtl: parsed.isRtl,
        documentTitle: stem,
      });
      return {
        sourceKind: 'docx',
        targetFormat: 'pdf',
        outputBytes: bundle.pdfBytes,
        outputFileName: `${stem}.pdf`,
        outputMimeType: 'application/pdf',
        pageOrSheetCount: bundle.pageCount,
        previewDataUrls: bundle.previewPageDataUrls,
        previewTextLines: parsed.rawText.split('\n').slice(0, 14),
        warnings: parsed.warnings,
        isRtl: parsed.isRtl,
      };
    }
    const { odtBytes, parsedWord } = await convertDocxToOdt(bytes);
    return {
      sourceKind: 'docx',
      targetFormat: 'odt',
      outputBytes: odtBytes,
      outputFileName: `${stem}.odt`,
      outputMimeType: 'application/vnd.oasis.opendocument.text',
      pageOrSheetCount: Math.max(1, parsedWord.paragraphCount),
      previewDataUrls: [],
      previewTextLines: parsedWord.rawText.split('\n').slice(0, 14),
      warnings: parsedWord.warnings,
      isRtl: parsedWord.isRtl,
    };
  }

  if (detected === 'xlsx') {
    if (target === 'pdf') {
      const wb = await parseXlsxWorkbook(bytes);
      const bundle = await renderSheetsToPaginatedPdfBrowser(wb.sheets, {
        orientation: 'landscape',
      });
      return {
        sourceKind: 'xlsx',
        targetFormat: 'pdf',
        outputBytes: bundle.pdfBytes,
        outputFileName: `${stem}.pdf`,
        outputMimeType: 'application/pdf',
        pageOrSheetCount: bundle.pageCount,
        previewDataUrls: bundle.previewPageDataUrls,
        previewTextLines: wb.sheets.map((s) => `${s.name} (${s.rowCount}×${s.colCount})`),
        previewSheets: wb.sheets,
        warnings: wb.warnings,
        isRtl: wb.sheets.some((s) => s.isRtl),
      };
    }
    if (target === 'csv') {
      const { workbook, csvFiles } = await convertSpreadsheetBytesToCsvFiles(bytes, 'xlsx', true);
      if (csvFiles.length === 1) {
        return {
          sourceKind: 'xlsx',
          targetFormat: 'csv',
          outputBytes: new TextEncoder().encode(csvFiles[0].csvText),
          outputFileName: `${stem}.csv`,
          outputMimeType: 'text/csv;charset=utf-8',
          pageOrSheetCount: 1,
          previewDataUrls: [],
          previewTextLines: csvFiles[0].csvText.split('\n').slice(0, 12),
          previewSheets: workbook.sheets,
          warnings: workbook.warnings,
          isRtl: workbook.sheets.some((s) => s.isRtl),
        };
      }
      const zipBytes = buildZipArchive(
        csvFiles.map((f) => ({ name: f.fileName, data: new TextEncoder().encode(f.csvText) }))
      );
      return {
        sourceKind: 'xlsx',
        targetFormat: 'csv',
        outputBytes: zipBytes,
        outputFileName: `${stem}-sheets-csv.zip`,
        outputMimeType: 'application/zip',
        pageOrSheetCount: csvFiles.length,
        previewDataUrls: [],
        previewTextLines: csvFiles.map((f) => `${f.fileName} · ${f.rowCount} صف`),
        previewSheets: workbook.sheets,
        warnings: workbook.warnings,
        isRtl: workbook.sheets.some((s) => s.isRtl),
      };
    }
    const { odsBytes, workbook } = await convertXlsxToOds(bytes);
    return {
      sourceKind: 'xlsx',
      targetFormat: 'ods',
      outputBytes: odsBytes,
      outputFileName: `${stem}.ods`,
      outputMimeType: 'application/vnd.oasis.opendocument.spreadsheet',
      pageOrSheetCount: workbook.sheets.length,
      previewDataUrls: [],
      previewTextLines: workbook.sheets.map((s) => `${s.name} (${s.rowCount}×${s.colCount})`),
      previewSheets: workbook.sheets,
      warnings: workbook.warnings,
      isRtl: workbook.sheets.some((s) => s.isRtl),
    };
  }

  if (detected === 'pptx') {
    if (target === 'pdf') {
      const pres = await parsePptxPresentation(bytes);
      const bundle = await renderPptxSlidesToPdfBrowser(pres.slides);
      return {
        sourceKind: 'pptx',
        targetFormat: 'pdf',
        outputBytes: bundle.pdfBytes,
        outputFileName: `${stem}.pdf`,
        outputMimeType: 'application/pdf',
        pageOrSheetCount: bundle.pageCount,
        previewDataUrls: bundle.previewPageDataUrls,
        previewTextLines: pres.slides.map((s) => `#${s.slideNumber}: ${s.title}`),
        warnings: pres.warnings,
        isRtl: pres.hasRtl,
      };
    }
    const { odpBytes, presentation } = await convertPptxToOdp(bytes);
    return {
      sourceKind: 'pptx',
      targetFormat: 'odp',
      outputBytes: odpBytes,
      outputFileName: `${stem}.odp`,
      outputMimeType: 'application/vnd.oasis.opendocument.presentation',
      pageOrSheetCount: presentation.slides.length,
      previewDataUrls: [],
      previewTextLines: presentation.slides.map((s) => `#${s.slideNumber}: ${s.title}`),
      warnings: presentation.warnings,
      isRtl: presentation.hasRtl,
    };
  }

  if (detected === 'odt') {
    if (target === 'pdf') {
      const parsed = await parseOdtDocument(bytes);
      const bundle = await renderHtmlToPaginatedPdfBrowser(parsed.html, {
        isRtl: parsed.isRtl,
        documentTitle: stem,
      });
      return {
        sourceKind: 'odt',
        targetFormat: 'pdf',
        outputBytes: bundle.pdfBytes,
        outputFileName: `${stem}.pdf`,
        outputMimeType: 'application/pdf',
        pageOrSheetCount: bundle.pageCount,
        previewDataUrls: bundle.previewPageDataUrls,
        previewTextLines: parsed.rawText.split('\n').slice(0, 14),
        warnings: parsed.warnings,
        isRtl: parsed.isRtl,
      };
    }

    const { docxBytes, parsed } = await convertOdtToDocx(bytes, stem);
    return {
      sourceKind: 'odt',
      targetFormat: 'docx',
      outputBytes: docxBytes,
      outputFileName: `${stem}.docx`,
      outputMimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      pageOrSheetCount: parsed.pages.length,
      previewDataUrls: [],
      previewTextLines: parsed.rawText.split('\n').slice(0, 14),
      warnings: parsed.warnings,
      isRtl: parsed.isRtl,
    };
  }

  if (detected === 'ods') {
    if (target === 'pdf') {
      const wb = await parseOdsWorkbook(bytes);
      const bundle = await renderSheetsToPaginatedPdfBrowser(wb.sheets, {
        orientation: 'landscape',
      });
      return {
        sourceKind: 'ods',
        targetFormat: 'pdf',
        outputBytes: bundle.pdfBytes,
        outputFileName: `${stem}.pdf`,
        outputMimeType: 'application/pdf',
        pageOrSheetCount: bundle.pageCount,
        previewDataUrls: bundle.previewPageDataUrls,
        previewTextLines: wb.sheets.map((s) => `${s.name} (${s.rowCount}×${s.colCount})`),
        previewSheets: wb.sheets,
        warnings: wb.warnings,
        isRtl: wb.sheets.some((s) => s.isRtl),
      };
    }

    if (target === 'csv') {
      const { workbook, csvFiles } = await convertSpreadsheetBytesToCsvFiles(bytes, 'ods', true);
      if (csvFiles.length === 1) {
        return {
          sourceKind: 'ods',
          targetFormat: 'csv',
          outputBytes: new TextEncoder().encode(csvFiles[0].csvText),
          outputFileName: `${stem}.csv`,
          outputMimeType: 'text/csv;charset=utf-8',
          pageOrSheetCount: 1,
          previewDataUrls: [],
          previewTextLines: csvFiles[0].csvText.split('\n').slice(0, 12),
          previewSheets: workbook.sheets,
          warnings: workbook.warnings,
          isRtl: workbook.sheets.some((s) => s.isRtl),
        };
      }
      const zipBytes = buildZipArchive(
        csvFiles.map((f) => ({ name: f.fileName, data: new TextEncoder().encode(f.csvText) }))
      );
      return {
        sourceKind: 'ods',
        targetFormat: 'csv',
        outputBytes: zipBytes,
        outputFileName: `${stem}-sheets-csv.zip`,
        outputMimeType: 'application/zip',
        pageOrSheetCount: csvFiles.length,
        previewDataUrls: [],
        previewTextLines: csvFiles.map((f) => `${f.fileName} · ${f.rowCount} صف`),
        previewSheets: workbook.sheets,
        warnings: workbook.warnings,
        isRtl: workbook.sheets.some((s) => s.isRtl),
      };
    }

    const { xlsxBytes, workbook } = await convertOdsToXlsx(bytes);
    return {
      sourceKind: 'ods',
      targetFormat: 'xlsx',
      outputBytes: xlsxBytes,
      outputFileName: `${stem}.xlsx`,
      outputMimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      pageOrSheetCount: workbook.sheets.length,
      previewDataUrls: [],
      previewTextLines: workbook.sheets.map((s) => `${s.name} (${s.rowCount}×${s.colCount})`),
      previewSheets: workbook.sheets,
      warnings: workbook.warnings,
      isRtl: workbook.sheets.some((s) => s.isRtl),
    };
  }

  // ODP
  if (target === 'pdf') {
    const pres = await parseOdpPresentation(bytes);
    const bundle = await renderPptxSlidesToPdfBrowser(pres.slides);
    return {
      sourceKind: 'odp',
      targetFormat: 'pdf',
      outputBytes: bundle.pdfBytes,
      outputFileName: `${stem}.pdf`,
      outputMimeType: 'application/pdf',
      pageOrSheetCount: bundle.pageCount,
      previewDataUrls: bundle.previewPageDataUrls,
      previewTextLines: pres.slides.map((s) => `#${s.slideNumber}: ${s.title}`),
      warnings: pres.warnings,
      isRtl: pres.hasRtl,
    };
  }

  const { pptxBytes, presentation } = await convertOdpToPptx(bytes, stem);
  return {
    sourceKind: 'odp',
    targetFormat: 'pptx',
    outputBytes: pptxBytes,
    outputFileName: `${stem}.pptx`,
    outputMimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    pageOrSheetCount: presentation.slides.length,
    previewDataUrls: [],
    previewTextLines: presentation.slides.map((s) => `#${s.slideNumber}: ${s.title}`),
    warnings: presentation.warnings,
    isRtl: presentation.hasRtl,
  };
}

/**
 * Bidirectional CSV -> XLSX or ODS browser wrapper with explicit delimiter and smart encoding info.
 */
export async function convertCsvToXlsxBrowser(
  csvInput: string | Uint8Array,
  fileNameStem: string,
  sheetName = 'Sheet1',
  options: { delimiter?: 'auto' | ',' | ';' | '\t'; targetFormat?: 'xlsx' | 'ods' } = {}
): Promise<CsvToXlsxBrowserResult> {
  const smartDecoded = typeof csvInput === 'string' ? null : decodeTextBytesSmart(csvInput);
  const textToParse = smartDecoded ? smartDecoded.text : (csvInput as string);
  const parsed = parseCsvToStructuredSheet(textToParse, options.delimiter ?? 'auto');
  const cleanStem = fileNameStem.replace(/\.[^.]+$/, '') || 'table-export';
  const target = options.targetFormat ?? 'xlsx';

  if (target === 'ods') {
    const { odsBytes, sheet } = await convertCsvToOdsWorkbook(textToParse, sheetName || 'Sheet1');
    return {
      outputBytes: odsBytes,
      outputFileName: `${cleanStem}.ods`,
      outputMimeType: 'application/vnd.oasis.opendocument.spreadsheet',
      targetFormat: 'ods',
      sheet,
      delimiterUsed: parsed.delimiter,
      detectedScripts: smartDecoded?.detectedScripts,
      encodingInfo: smartDecoded?.encodingLabel,
    };
  }

  const { xlsxBytes, sheet } = await convertCsvToXlsxWorkbook(textToParse, sheetName || 'Sheet1');
  return {
    outputBytes: xlsxBytes,
    outputFileName: `${cleanStem}.xlsx`,
    outputMimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    targetFormat: 'xlsx',
    sheet,
    delimiterUsed: parsed.delimiter,
    detectedScripts: smartDecoded?.detectedScripts,
    encodingInfo: smartDecoded?.encodingLabel,
  };
}

/**
 * Bidirectional XLSX/ODS -> CSV browser wrapper (packages multi-sheet workbooks into ZIP cleanly).
 */
export async function convertSpreadsheetToCsvBundleBrowser(
  file: File,
  includeBom = true
): Promise<SpreadsheetToCsvBrowserResult> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = await detectOfficeOrOdfKind(bytes, file.name);
  if (detected !== 'xlsx' && detected !== 'ods') {
    throw new Error('يرجى رفع ملف جدول Excel (.xlsx) أو OpenDocument (.ods) للاستخراج إلى CSV.');
  }
  const stem = file.name.replace(/\.[^.]+$/, '') || 'workbook';
  const { workbook, csvFiles } = await convertSpreadsheetBytesToCsvFiles(bytes, detected, includeBom);
  const enc = new TextEncoder();
  const zipBytes =
    csvFiles.length > 1
      ? buildZipArchive(csvFiles.map((f) => ({ name: f.fileName, data: enc.encode(f.csvText) })))
      : null;
  return {
    workbook,
    csvFiles,
    zipBytes,
    zipFileName: zipBytes ? `${stem}-csv-sheets.zip` : null,
  };
}

/**
 * Builds instant sample DOCX/XLSX/PPTX/CSV or ODT/ODS/ODP files directly in browser memory.
 */
export async function buildSampleOfficeOrOdfFileBrowser(kind: OfficeOrOdfKind): Promise<File> {
  if (kind === 'odt' || kind === 'ods' || kind === 'odp') {
    const sample = await buildSampleOdfBytes(kind);
    return new File([new Uint8Array(sample.bytes)], sample.fileName, { type: sample.mimeType });
  }
  const pairMap = {
    docx: 'word',
    xlsx: 'excel',
    pptx: 'powerpoint',
    csv: 'csv',
  } as const;
  const sample = await buildSampleOfficeFileByPair(pairMap[kind]);
  return new File([new Uint8Array(sample.bytes)], sample.fileName, { type: sample.mimeType });
}
