import { buildDocxFromExtractedPages } from './pdfExtractEngine.ts';
import {
  renderHtmlToPaginatedPdfBrowser,
  type RenderedPdfOutputBundle,
} from './pdfOfficeBrowser.ts';
import {
  convertTextOrMarkdownToHtml,
  inspectFileBinaryAndMetadata,
  type FileMetadataReport,
  type MarkdownHtmlResult,
} from './fileSimpleEngine.ts';

const MAX_FILE_INSPECT_BYTES = 50 * 1024 * 1024;

export interface TextMarkdownPdfBundle {
  htmlResult: MarkdownHtmlResult;
  pdfBundle: RenderedPdfOutputBundle;
  pdfFileName: string;
  htmlFileName: string;
}

/**
 * Computes lowercase SHA-256 hex digest using Web Crypto API when available in browser.
 */
async function computeSha256HexBrowser(bytes: Uint8Array): Promise<string | undefined> {
  try {
    if (typeof crypto === 'undefined' || !crypto.subtle) return undefined;
    const digest = await crypto.subtle.digest('SHA-256', bytes.slice());
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return undefined;
  }
}

/**
 * Converts Plain TXT or Markdown into sanitized HTML5 AND crisp paginated RTL/LTR A4 PDF bytes.
 */
export async function convertTextOrMarkdownToPdfBrowser(
  inputText: string,
  options: {
    mode: 'markdown' | 'txt';
    title?: string;
    direction?: 'auto' | 'rtl' | 'ltr';
    fileNameStem?: string;
  }
): Promise<TextMarkdownPdfBundle> {
  const htmlResult = convertTextOrMarkdownToHtml(inputText, {
    mode: options.mode,
    title: options.title,
    direction: options.direction,
  });

  const pdfBundle = await renderHtmlToPaginatedPdfBrowser(htmlResult.sanitizedHtmlFragment, {
    isRtl: htmlResult.isRtl,
    documentTitle: options.title,
  });

  const stem = (options.fileNameStem || options.mode || 'document')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'document';

  return {
    htmlResult,
    pdfBundle,
    pdfFileName: `${stem}.pdf`,
    htmlFileName: `${stem}.html`,
  };
}

/**
 * Reads a browser File up to 50 MB, computes SHA-256 locally, and inspects magic bytes + embedded metadata.
 */
export async function inspectUploadedFileBrowser(file: File): Promise<FileMetadataReport> {
  if (file.size > MAX_FILE_INSPECT_BYTES) {
    throw new Error('الحد الأقصى لفحص الملف محليًا هو 50 ميجابايت لتفادي استهلاك الذاكرة.');
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const report = await inspectFileBinaryAndMetadata(bytes, file.name, file.type);
  const sha256Hex = await computeSha256HexBrowser(bytes);
  return {
    ...report,
    sha256Hex,
  };
}

/**
 * Builds a real bilingual DOCX sample file locally for instant metadata & container signature testing.
 */
export async function buildSampleDocxForInspectorBrowser(): Promise<File> {
  const docxBytes = await buildDocxFromExtractedPages(
    [
      {
        pageNumber: 1,
        text: 'مستند اختبار البيانات الوصفية - المرحلة F-1\nImage Solutions Metadata Audit Sample\nيحتوي هذا الملف على ترويسة OOXML حقيقية وبصمة PK.',
        tokens: [],
        hasArabic: true,
      },
    ],
    {
      docTitle: 'F-1 Metadata Sample DOCX',
      forceRtl: true,
    }
  );
  return new File([new Uint8Array(docxBytes)], 'sample-metadata-audit.docx', {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}
