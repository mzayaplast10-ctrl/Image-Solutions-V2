import { inspectPdfTextAndTokensBrowser, recoverPdfPagesViaOcrBrowser } from './pdfExtractBrowser.ts';
import { renderHtmlToPaginatedPdfBrowser, type RenderedPdfOutputBundle } from './pdfOfficeBrowser.ts';
import type { FileConversionAlert } from './fileSimpleEngine.ts';
import {
  buildEpubFromContent,
  buildSampleEpubBytes,
  buildSampleStage3Archive,
  convertArchiveFormat,
  convertStructuredDataFormat,
  createArchiveFromEntries,
  inspectArchiveBytes,
  parseEpubArchive,
  type ArchiveExportTarget,
  type ArchiveInspectionResult,
  type ArchivePackResult,
  type BuiltEpubResult,
  type DataFormatKind,
  type ParsedEpubResult,
  type StructuredDataConvertResult,
} from './fileStage3Engine.ts';

export interface EpubToPdfBrowserResult {
  parsed: ParsedEpubResult;
  pdfBundle: RenderedPdfOutputBundle;
  outputFileName: string;
}

export async function processArchiveFileBrowser(file: File): Promise<ArchiveInspectionResult> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return inspectArchiveBytes(bytes, file.name);
}

export async function convertArchiveFileBrowser(
  file: File,
  targetFormat: ArchiveExportTarget
): Promise<ArchivePackResult> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return convertArchiveFormat(bytes, file.name, targetFormat);
}

export async function bundleFilesToArchiveBrowser(
  files: File[],
  targetFormat: ArchiveExportTarget,
  baseStem = 'archive-bundle'
): Promise<ArchivePackResult> {
  const entries = await Promise.all(
    files.map(async (f) => ({
      name: (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name,
      bytes: new Uint8Array(await f.arrayBuffer()),
      mtimeMs: f.lastModified,
    }))
  );
  return createArchiveFromEntries(entries, targetFormat, baseStem);
}

export async function buildSampleArchiveFileBrowser(format: ArchiveExportTarget = 'zip'): Promise<File> {
  const sample = await buildSampleStage3Archive(format);
  return new File([new Uint8Array(sample.bytes)], sample.fileName, {
    type: sample.mimeType,
  });
}

export async function parseEpubFileBrowser(file: File): Promise<ParsedEpubResult> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return parseEpubArchive(bytes);
}

export async function convertEpubToPdfBrowser(fileOrParsed: File | ParsedEpubResult): Promise<EpubToPdfBrowserResult> {
  const parsed =
    fileOrParsed instanceof File
      ? await parseEpubFileBrowser(fileOrParsed)
      : fileOrParsed;

  const pdfBundle = await renderHtmlToPaginatedPdfBrowser(parsed.combinedHtmlFragment, {
    isRtl: parsed.isRtl,
    documentTitle: parsed.metadata.title,
  });

  const stem =
    (parsed.metadata.title || 'ebook')
      .replace(/[\\/:*?"<>|]/g, '')
      .trim()
      .slice(0, 48) || 'ebook';

  return {
    parsed,
    pdfBundle,
    outputFileName: `${stem}.pdf`,
  };
}

export async function buildEpubFromPdfFileBrowser(
  pdfFile: File,
  options: {
    title?: string;
    author?: string;
    language?: string;
    direction?: 'auto' | 'rtl' | 'ltr';
    runOcrIfScanned?: boolean;
  } = {}
): Promise<BuiltEpubResult & { usedOcr: boolean; extractedPagesCount: number }> {
  const pdfBytes = new Uint8Array(await pdfFile.arrayBuffer());
  const inspected = await inspectPdfTextAndTokensBrowser(pdfBytes.slice());
  let pages = inspected.pages;
  let usedOcr = false;

  if (options.runOcrIfScanned && (inspected.isLikelyScanned || inspected.hasGarbledEncoding)) {
    const recovered = await recoverPdfPagesViaOcrBrowser(
      pdfBytes.slice(),
      inspected.rawTokensByPage
    );
    if (recovered.pages.some((p) => p.text.trim().length > 0)) {
      pages = recovered.pages;
      usedOcr = true;
    }
  }

  const mdChapters = pages
    .filter((p) => p.text.trim().length > 0)
    .map((p) => `# Page ${p.pageNumber}\n\n${p.text.trim()}`)
    .join('\n\n---\n\n');

  if (!mdChapters.trim()) {
    throw new Error(
      'لم يتم العثور على نص قابل للاستخراج داخل PDF. فعّل خيار OCR أو الصق النص يدويًا.'
    );
  }

  const stem = pdfFile.name.replace(/\.pdf$/i, '') || 'ebook-from-pdf';
  const built = await buildEpubFromContent(mdChapters, {
    mode: 'markdown',
    title: options.title?.trim() || stem,
    author: options.author,
    language: options.language,
    direction: options.direction ?? 'auto',
  });

  if (usedOcr) {
    built.alerts.push({
      severity: 'info',
      code: 'PDF_OCR_RECOVERED',
      messageAr: `تم استخراج فصول PDF المصوّر عبر محرك OCR العربي/الإنجليزي (${pages.length} صفحات).`,
      messageEn: `Recovered scanned PDF chapters using Arabic/English OCR (${pages.length} pages).`,
    });
  }

  return {
    ...built,
    usedOcr,
    extractedPagesCount: pages.length,
  };
}

export async function buildSampleEpubFileBrowser(): Promise<File> {
  const sample = await buildSampleEpubBytes();
  return new File([new Uint8Array(sample.bytes)], sample.fileName, {
    type: 'application/epub+zip',
  });
}

export async function convertDataFileOrTextBrowser(
  input: File | string,
  options: {
    sourceFormat?: 'auto' | DataFormatKind;
    targetFormat: DataFormatKind;
    indent?: number;
    rootXmlName?: string;
  }
): Promise<StructuredDataConvertResult & { sourceRawText?: string; alerts: FileConversionAlert[] }> {
  if (input instanceof File) {
    const bytes = new Uint8Array(await input.arrayBuffer());
    const result = convertStructuredDataFormat(bytes, options);
    return {
      ...result,
      sourceRawText: result.sourceDecoding?.text,
    };
  }
  return convertStructuredDataFormat(input, options);
}
