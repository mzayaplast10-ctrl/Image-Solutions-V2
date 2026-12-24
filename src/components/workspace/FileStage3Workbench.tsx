import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowLeftRight,
  BookOpen,
  Braces,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileArchive,
  FileCode2,
  FileText,
  Folder,
  Info,
  PackagePlus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes } from '../../lib/imageEngine.ts';
import { decodeTextBytesSmart } from '../../lib/multilingualTextEngine.ts';
import {
  buildEpubFromContent,
  type ArchiveEntryInfo,
  type ArchiveExportTarget,
  type ArchiveInspectionResult,
  type ArchivePackResult,
  type BuiltEpubResult,
  type DataFormatKind,
  type FileStage3Mode,
  type ParsedEpubResult,
  type StructuredDataConvertResult,
} from '../../lib/fileStage3Engine.ts';
import {
  buildEpubFromPdfFileBrowser,
  buildSampleArchiveFileBrowser,
  buildSampleEpubFileBrowser,
  bundleFilesToArchiveBrowser,
  convertArchiveFileBrowser,
  convertDataFileOrTextBrowser,
  convertEpubToPdfBrowser,
  parseEpubFileBrowser,
  processArchiveFileBrowser,
  type EpubToPdfBrowserResult,
} from '../../lib/fileStage3Browser.ts';

interface FileStage3WorkbenchProps {
  initialMode?: FileStage3Mode;
}

function downloadBytes(bytes: Uint8Array, mimeType: string, fileName: string) {
  const blob = new Blob([new Uint8Array(bytes)], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function downloadText(content: string, mimeType: string, fileName: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

const SAMPLE_MD_FOR_EPUB = `# الفصل الأول: مقدمة في الأرشفة والنشر الإلكتروني

مرحبًا بك في أداة بناء وتحويل الكتب الإلكترونية **EPUB 3.0**. تدعم هذه الأداة الكتب العربية من اليمين إلى اليسار (\`RTL\`) والإنجليزية (\`LTR\`) مع توليد تلقائي لملف الفهرس.

> يمكنك إضافة أكثر من فصل عبر استخدام عنوان رئيسي \`#\` أو خط فاصل \`---\`.

# Chapter 2: Open Publishing Workflow

1. Write structured chapters in Markdown, TXT, or HTML5.
2. Compile spec-compliant \`EPUB 3.0\` bundles locally inside your browser.
3. Convert existing \`.epub\` files back into A4 paginated PDF, HTML5, or Markdown.`;

const SAMPLE_DATA_BY_FORMAT: Record<DataFormatKind, string> = {
  json: JSON.stringify(
    {
      platform: 'Image Solutions – حلول الصور',
      stage: 'F-3',
      rtlEnabled: true,
      supportedLanguages: ['العربية', 'English', 'Français', 'Русский'],
      settings: {
        maxSizeMB: 50,
        encoding: 'UTF-8',
        preserveComments: false,
      },
    },
    null,
    2
  ),
  yaml: `platform: "Image Solutions – حلول الصور"
stage: F-3
rtlEnabled: true
supportedLanguages:
  - العربية
  - English
  - Français
  - Русский
settings:
  maxSizeMB: 50
  encoding: UTF-8`,
  xml: `<?xml version="1.0" encoding="UTF-8"?>
<platformConfig env="production">
  <name>Image Solutions – حلول الصور</name>
  <stage>F-3</stage>
  <rtlEnabled>true</rtlEnabled>
  <settings>
    <maxSizeMB>50</maxSizeMB>
    <encoding>UTF-8</encoding>
  </settings>
</platformConfig>`,
  ini: `platform="Image Solutions – حلول الصور"
stage=F-3
rtlEnabled=true

[settings]
maxSizeMB=50
encoding=UTF-8`,
};

export function FileStage3Workbench({ initialMode = 'archive-manager' }: FileStage3WorkbenchProps) {
  const { lang, t } = useApp();
  const [mode, setMode] = useState<FileStage3Mode>(initialMode);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setErrorMsg(null);
  }, [initialMode]);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setErrorMsg(t('تعذر النسخ التلقائي إلى الحافظة.', 'Automatic clipboard copy failed.'));
    }
  };

  // ==================== TAB 1: ARCHIVE MANAGER ====================
  const [archiveSubMode, setArchiveSubMode] = useState<'inspect-convert' | 'create-pack'>('inspect-convert');
  const [archiveFile, setArchiveFile] = useState<File | null>(null);
  const [archiveInspect, setArchiveInspect] = useState<ArchiveInspectionResult | null>(null);
  const [archiveConvertTarget, setArchiveConvertTarget] = useState<ArchiveExportTarget>('zip');
  const [isBusyArchive, setIsBusyArchive] = useState<boolean>(false);
  const [archivePackRes, setArchivePackRes] = useState<ArchivePackResult | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<ArchiveEntryInfo | null>(null);
  const [selectedImgUrl, setSelectedImgUrl] = useState<string | null>(null);
  const [packFiles, setPackFiles] = useState<File[]>([]);
  const [packTarget, setPackTarget] = useState<ArchiveExportTarget>('zip');
  const [packStem, setPackStem] = useState<string>('my-archive-bundle');

  useEffect(() => {
    return () => {
      if (selectedImgUrl) URL.revokeObjectURL(selectedImgUrl);
    };
  }, [selectedImgUrl]);

  const handleInspectArchive = async (file: File) => {
    setErrorMsg(null);
    setArchivePackRes(null);
    setSelectedEntry(null);
    if (selectedImgUrl) {
      URL.revokeObjectURL(selectedImgUrl);
      setSelectedImgUrl(null);
    }
    if (file.size > 80 * 1024 * 1024) {
      setErrorMsg(t('الحد الأقصى لحجم الأرشيف في المتصفح 80 ميجابايت.', 'Maximum browser archive size is 80 MB.'));
      return;
    }
    setIsBusyArchive(true);
    try {
      const inspected = await processArchiveFileBrowser(file);
      setArchiveFile(file);
      setArchiveInspect(inspected);
      setArchiveConvertTarget(inspected.sourceFormat === 'zip' ? 'tar.gz' : 'zip');
      const firstPreview = inspected.entries.find((e) => !e.isDirectory && e.previewKind === 'text');
      setSelectedEntry(firstPreview ?? null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر قراءة الأرشيف.', 'Could not read archive.'));
    } finally {
      setIsBusyArchive(false);
    }
  };

  const handleSelectEntryPreview = (entry: ArchiveEntryInfo) => {
    if (selectedImgUrl) {
      URL.revokeObjectURL(selectedImgUrl);
      setSelectedImgUrl(null);
    }
    setSelectedEntry(entry);
    if (entry.previewKind === 'image' && entry.bytes.length > 0) {
      const mime =
        entry.extension === 'png'
          ? 'image/png'
          : entry.extension === 'webp'
          ? 'image/webp'
          : entry.extension === 'gif'
          ? 'image/gif'
          : 'image/jpeg';
      setSelectedImgUrl(URL.createObjectURL(new Blob([new Uint8Array(entry.bytes)], { type: mime })));
    }
  };

  const handleConvertLoadedArchive = async () => {
    if (!archiveFile) return;
    setErrorMsg(null);
    setIsBusyArchive(true);
    try {
      const res = await convertArchiveFileBrowser(archiveFile, archiveConvertTarget);
      setArchivePackRes(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('فشل تحويل الأرشيف.', 'Archive conversion failed.'));
    } finally {
      setIsBusyArchive(false);
    }
  };

  const handlePackNewArchive = async () => {
    if (packFiles.length === 0) return;
    setErrorMsg(null);
    setIsBusyArchive(true);
    try {
      const res = await bundleFilesToArchiveBrowser(packFiles, packTarget, packStem);
      setArchivePackRes(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('فشل إنشاء الأرشيف.', 'Archive bundling failed.'));
    } finally {
      setIsBusyArchive(false);
    }
  };

  // ==================== TAB 2: EPUB CONVERTER ====================
  const [epubDir, setEpubDir] = useState<'epub-to-out' | 'text-to-epub'>('epub-to-out');
  const [epubFile, setEpubFile] = useState<File | null>(null);
  const [epubParsed, setEpubParsed] = useState<ParsedEpubResult | null>(null);
  const [epubPdfResult, setEpubPdfResult] = useState<EpubToPdfBrowserResult | null>(null);
  const [epubExportKind, setEpubExportKind] = useState<'pdf' | 'html' | 'markdown' | 'txt'>('pdf');
  const [selectedChapterIdx, setSelectedChapterIdx] = useState<number | 'all'>('all');
  const [epubPreviewFormat, setEpubPreviewFormat] = useState<'markdown' | 'txt'>('markdown');
  const [isBusyEpub, setIsBusyEpub] = useState<boolean>(false);

  // Text/PDF -> EPUB state
  const [srcEpubMode, setSrcEpubMode] = useState<'markdown' | 'txt' | 'html'>('markdown');
  const [srcEpubText, setSrcEpubText] = useState<string>(SAMPLE_MD_FOR_EPUB);
  const [bookTitle, setBookTitle] = useState<string>('دليل النشر الرقمي العربي');
  const [bookAuthor, setBookAuthor] = useState<string>('Image Solutions Studio');
  const [bookLang, setBookLang] = useState<string>('ar');
  const [bookDir, setBookDir] = useState<'auto' | 'rtl' | 'ltr'>('auto');
  const [builtEpub, setBuiltEpub] = useState<BuiltEpubResult | null>(null);
  const [pdfOcrForEpub, setPdfOcrForEpub] = useState<boolean>(true);

  const handleUploadEpub = async (file: File) => {
    setErrorMsg(null);
    setEpubPdfResult(null);
    setSelectedChapterIdx('all');
    setIsBusyEpub(true);
    try {
      const parsed = await parseEpubFileBrowser(file);
      setEpubFile(file);
      setEpubParsed(parsed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر قراءة ملف EPUB.', 'Failed to inspect EPUB.'));
    } finally {
      setIsBusyEpub(false);
    }
  };

  const handleRunEpubExport = async () => {
    if (!epubParsed) return;
    setErrorMsg(null);
    if (epubExportKind === 'pdf') {
      setIsBusyEpub(true);
      try {
        const res = await convertEpubToPdfBrowser(epubParsed);
        setEpubPdfResult(res);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : t('تعذر تصدير PDF.', 'PDF rendering failed.'));
      } finally {
        setIsBusyEpub(false);
      }
      return;
    }

    const stem =
      (epubParsed.metadata.title || 'ebook').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 48) ||
      'ebook';

    if (epubExportKind === 'html') {
      downloadText(epubParsed.fullHtmlDocument, 'text/html;charset=utf-8', `${stem}.html`);
    } else if (epubExportKind === 'markdown') {
      downloadText(epubParsed.markdownText, 'text/markdown;charset=utf-8', `${stem}.md`);
    } else {
      downloadText(epubParsed.plainText, 'text/plain;charset=utf-8', `${stem}.txt`);
    }
  };

  const handleBuildEpubFromInput = async () => {
    setErrorMsg(null);
    setIsBusyEpub(true);
    try {
      const res = await buildEpubFromContent(srcEpubText, {
        mode: srcEpubMode,
        title: bookTitle,
        author: bookAuthor,
        language: bookLang,
        direction: bookDir,
      });
      setBuiltEpub(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('فشل إنشاء كتاب EPUB.', 'EPUB build failed.'));
    } finally {
      setIsBusyEpub(false);
    }
  };

  const handleUploadSourceForEpub = async (file: File) => {
    setErrorMsg(null);
    setIsBusyEpub(true);
    try {
      if (/\.pdf$/i.test(file.name)) {
        const res = await buildEpubFromPdfFileBrowser(file, {
          title: bookTitle || file.name.replace(/\.pdf$/i, ''),
          author: bookAuthor,
          language: bookLang,
          direction: bookDir,
          runOcrIfScanned: pdfOcrForEpub,
        });
        setBuiltEpub(res);
        setIsBusyEpub(false);
        return;
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const decoded = decodeTextBytesSmart(bytes);
      setSrcEpubText(decoded.text);
      if (/\.html?$/i.test(file.name)) setSrcEpubMode('html');
      else if (/\.md$/i.test(file.name)) setSrcEpubMode('markdown');
      else setSrcEpubMode('txt');
      if (!bookTitle) setBookTitle(file.name.replace(/\.[^.]+$/, ''));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر قراءة الملف المصدر.', 'Source read failed.'));
    } finally {
      setIsBusyEpub(false);
    }
  };

  // ==================== TAB 3: DATA FORMATS CONVERTER ====================
  const [dataSourceFormat, setDataSourceFormat] = useState<'auto' | DataFormatKind>('auto');
  const [dataTargetFormat, setDataTargetFormat] = useState<DataFormatKind>('yaml');
  const [dataInputText, setDataInputText] = useState<string>(SAMPLE_DATA_BY_FORMAT.json);
  const [dataFileBytes, setDataFileBytes] = useState<Uint8Array | null>(null);
  const [rootXmlName, setRootXmlName] = useState<string>('config');
  const [dataResult, setDataResult] = useState<StructuredDataConvertResult | null>(null);

  const handleConvertData = async (overrideText?: string, overrideBytes?: Uint8Array | null) => {
    setErrorMsg(null);
    try {
      const bytesToUse = overrideBytes !== undefined ? overrideBytes : dataFileBytes;
      const textToUse = overrideText !== undefined ? overrideText : dataInputText;
      const res = await convertDataFileOrTextBrowser(
        bytesToUse ? new File([new Uint8Array(bytesToUse)], 'input.dat') : textToUse,
        {
          sourceFormat: dataSourceFormat,
          targetFormat: dataTargetFormat,
          rootXmlName,
        }
      );
      setDataResult(res);
    } catch (err) {
      setDataResult(null);
      setErrorMsg(err instanceof Error ? err.message : t('فشل تحويل صيغة البيانات.', 'Conversion error.'));
    }
  };

  const handleUploadDataFile = async (file: File) => {
    setErrorMsg(null);
    if (file.size > 20 * 1024 * 1024) {
      setErrorMsg(t('الحد الأقصى لحجم ملف البيانات 20 ميجابايت.', 'Maximum data file size is 20 MB.'));
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const decoded = decodeTextBytesSmart(bytes);
      setDataFileBytes(bytes);
      setDataInputText(decoded.text);
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (ext === 'json') setDataSourceFormat('json');
      else if (ext === 'yaml' || ext === 'yml') setDataSourceFormat('yaml');
      else if (ext === 'xml') setDataSourceFormat('xml');
      else if (ext === 'ini' || ext === 'env') setDataSourceFormat('ini');
      else setDataSourceFormat('auto');

      await handleConvertData(decoded.text, bytes);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر قراءة الملف.', 'File read failed.'));
    }
  };

  const renderAlertsList = (alerts: ArchiveInspectionResult['alerts']) => {
    if (!alerts || alerts.length === 0) return null;
    return (
      <div className="space-y-2">
        {alerts.map((al, idx) => (
          <div
            key={`${al.code}-${idx}`}
            className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${
              al.severity === 'warning'
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            {al.severity === 'warning' ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            ) : (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" />
            )}
            <span className="leading-relaxed">{lang === 'ar' ? al.messageAr : al.messageEn}</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-6">
      {/* Top Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('archive-manager');
              setErrorMsg(null);
            }}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              mode === 'archive-manager'
                ? 'brand-gradient text-white shadow-sm'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <FileArchive className="h-4 w-4" />
            {t('مدير الأرشيف ZIP / TAR / GZ', 'ZIP · TAR · TAR.GZ Manager')}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('epub-converter');
              setErrorMsg(null);
            }}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              mode === 'epub-converter'
                ? 'brand-gradient text-white shadow-sm'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            {t('محول الكتب EPUB ↔ PDF / HTML / MD', 'EPUB ↔ PDF / HTML / MD')}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('data-formats');
              setErrorMsg(null);
            }}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              mode === 'data-formats'
                ? 'brand-gradient text-white shadow-sm'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Braces className="h-4 w-4" />
            {t('JSON ↔ XML ↔ YAML ↔ INI', 'JSON ↔ XML ↔ YAML ↔ INI')}
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          <span>{t('معالجة محلية 100% · UTF-8 متعدد اللغات', '100% Browser-Local · UTF-8 Multilingual')}</span>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm text-rose-600 dark:text-rose-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ===================== TAB 1: ARCHIVE MANAGER ===================== */}
      {mode === 'archive-manager' && (
        <div className="mt-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setArchiveSubMode('inspect-convert');
                  setArchivePackRes(null);
                }}
                className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold ${
                  archiveSubMode === 'inspect-convert'
                    ? 'bg-[var(--btn-primary)] text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                }`}
              >
                {t('استعراض وفك وتحويل أرشيف (ZIP / TAR / GZ)', 'Inspect, Extract & Convert Archive')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setArchiveSubMode('create-pack');
                  setArchivePackRes(null);
                }}
                className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold ${
                  archiveSubMode === 'create-pack'
                    ? 'bg-[var(--btn-primary)] text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                }`}
              >
                {t('إنشاء أرشيف جديد من ملفاتك', 'Create New ZIP / TAR / TAR.GZ')}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  const sample = await buildSampleArchiveFileBrowser('zip');
                  await handleInspectArchive(sample);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                {t('نموذج ZIP عربي', 'Sample Arabic ZIP')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const sample = await buildSampleArchiveFileBrowser('tar.gz');
                  await handleInspectArchive(sample);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                {t('نموذج TAR.GZ', 'Sample TAR.GZ')}
              </button>
            </div>
          </div>

          {archiveSubMode === 'inspect-convert' ? (
            <div className="space-y-4">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-8 text-center transition-colors hover:border-[var(--btn-primary)]">
                <Upload className="h-7 w-7 text-[var(--accent-text)]" />
                <span className="mt-2.5 text-sm font-semibold text-[var(--text-primary)]">
                  {archiveFile
                    ? archiveFile.name
                    : t('اختر أو اسحب ملف .zip أو .tar أو .tar.gz أو .tgz أو .gz', 'Drop or choose a .zip, .tar, .tar.gz, .tgz, or .gz file')}
                </span>
                <span className="mt-1 text-xs text-[var(--text-secondary)]">
                  {t('فك الضغط والمعاينة والتحويل الآمن مع حماية Zip-Slip وأسماء عربية UTF-8/PAX', 'Safe extraction with Zip-Slip sanitization & Arabic UTF-8/PAX names')}
                </span>
                <input
                  type="file"
                  accept=".zip,.tar,.gz,.tgz,.tar.gz,application/zip,application/x-tar,application/gzip"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleInspectArchive(f);
                  }}
                />
              </label>

              {isBusyArchive && (
                <div className="flex items-center gap-2 text-sm text-[var(--accent-text)]">
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>{t('جارٍ تحليل الأرشيف محليًا...', 'Inspecting archive locally...')}</span>
                </div>
              )}

              {archiveInspect && (
                <div className="space-y-4">
                  {/* Quiet inline metadata row (zero pills) */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-3 text-xs text-[var(--text-secondary)]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[var(--text-primary)] uppercase">{archiveInspect.sourceFormat}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t(`${archiveInspect.fileCount} ملف`, `${archiveInspect.fileCount} files`)}
                        {archiveInspect.directoryCount > 0
                          ? t(` / ${archiveInspect.directoryCount} مجلد`, ` / ${archiveInspect.directoryCount} folders`)
                          : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{t(`الحجم المضغوط: ${formatBytes(archiveInspect.totalCompressedBytes)}`, `Compressed: ${formatBytes(archiveInspect.totalCompressedBytes)}`)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t(`الحجم المفكوك: ${formatBytes(archiveInspect.totalUncompressedBytes)}`, `Unpacked: ${formatBytes(archiveInspect.totalUncompressedBytes)}`)}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={archiveConvertTarget}
                        onChange={(e) => setArchiveConvertTarget(e.target.value as ArchiveExportTarget)}
                        aria-label={t('صيغة التحويل المطلوبة', 'Target archive format')}
                        className="min-h-[40px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                      >
                        <option value="zip">{t('تحويل إلى ZIP', 'Convert to .ZIP')}</option>
                        <option value="tar">{t('تحويل إلى TAR', 'Convert to .TAR')}</option>
                        <option value="tar.gz">{t('تحويل إلى TAR.GZ', 'Convert to .TAR.GZ')}</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleConvertLoadedArchive}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg brand-gradient px-4 text-xs font-semibold text-white"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                        {t('تحويل الأرشيف بالكامل', 'Convert Full Archive')}
                      </button>
                    </div>
                  </div>

                  {renderAlertsList(archiveInspect.alerts)}

                  {archivePackRes && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3">
                      <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>
                          {t(
                            `تم تحويل الأرشيف إلى ${archivePackRes.outputFileName} (${formatBytes(archivePackRes.outputBytes.length)})`,
                            `Converted archive to ${archivePackRes.outputFileName} (${formatBytes(archivePackRes.outputBytes.length)})`
                          )}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          downloadBytes(
                            archivePackRes.outputBytes,
                            archivePackRes.outputMimeType,
                            archivePackRes.outputFileName
                          )
                        }
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {t('تنزيل الأرشيف المحوّل', 'Download Converted Archive')}
                      </button>
                    </div>
                  )}

                  {/* Entry list + inline preview */}
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
                    <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] lg:col-span-7">
                      <table className="w-full text-start text-xs">
                        <thead>
                          <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                            <th className="px-3 py-2.5 text-start font-semibold">{t('المسار والاسم', 'Entry Path')}</th>
                            <th className="px-3 py-2.5 text-start font-semibold">{t('الحجم', 'Size')}</th>
                            <th className="px-3 py-2.5 text-end font-semibold">{t('إجراء', 'Action')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)]">
                          {archiveInspect.entries.map((entry) => (
                            <tr
                              key={`${entry.index}-${entry.safeName}`}
                              className={`transition-colors hover:bg-[var(--bg-elevated)]/60 ${
                                selectedEntry?.index === entry.index ? 'bg-[var(--bg-elevated)]' : ''
                              }`}
                            >
                              <td className="px-3 py-2.5">
                                <div className="flex items-center gap-2">
                                  {entry.isDirectory ? (
                                    <Folder className="h-4 w-4 shrink-0 text-amber-500" />
                                  ) : (
                                    <FileText className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                                  )}
                                  <span dir="auto" className="break-all font-medium text-[var(--text-primary)]">
                                    {entry.safeName}
                                  </span>
                                  {entry.hasUnsafePath && (
                                    <span className="text-[11px] font-semibold text-amber-500">
                                      {t('مسار مُطهّر', 'Sanitized')}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-3 py-2.5 text-[var(--text-secondary)]">
                                {entry.isDirectory ? '—' : formatBytes(entry.size)}
                              </td>
                              <td className="px-3 py-2.5 text-end">
                                {!entry.isDirectory && (
                                  <div className="inline-flex items-center gap-1.5">
                                    {(entry.previewKind === 'text' || entry.previewKind === 'image') && (
                                      <button
                                        type="button"
                                        onClick={() => handleSelectEntryPreview(entry)}
                                        className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                                      >
                                        <Eye className="h-3.5 w-3.5" />
                                        {t('معاينة', 'View')}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const leaf = entry.safeName.split('/').pop() || 'file';
                                        downloadBytes(entry.bytes, 'application/octet-stream', leaf);
                                      }}
                                      className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-semibold text-[var(--accent-text)] hover:bg-[var(--bg-elevated)]"
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                      {t('تنزيل', 'Save')}
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 lg:sticky lg:top-[72px] lg:col-span-5 lg:self-start">
                      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                        <h3 className="text-xs font-bold text-[var(--text-primary)]">
                          {t('معاينة الملف المحدد', 'Selected Entry Preview')}
                        </h3>
                        {selectedEntry?.encodingLabel && (
                          <span className="text-[11px] text-[var(--text-secondary)]">
                            {selectedEntry.encodingLabel}
                          </span>
                        )}
                      </div>

                      {!selectedEntry ? (
                        <p className="py-10 text-center text-xs text-[var(--text-secondary)]">
                          {t('اختر ملفًا نصيًا أو صورة من القائمة لمعاينته محليًا.', 'Select a text or image entry from the list to inspect its contents.')}
                        </p>
                      ) : selectedEntry.previewKind === 'image' && selectedImgUrl ? (
                        <div className="mt-3 flex flex-col items-center">
                          <img
                            src={selectedImgUrl}
                            alt={selectedEntry.safeName}
                            className="max-h-[300px] rounded-lg border border-[var(--border-subtle)] object-contain"
                          />
                        </div>
                      ) : selectedEntry.previewKind === 'text' ? (
                        <div className="mt-3 space-y-2">
                          <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                            <span dir="auto" className="truncate font-semibold text-[var(--text-primary)]">
                              {selectedEntry.safeName}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(selectedEntry.textPreview ?? '', 'entry-preview')}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded border border-[var(--border-subtle)] px-2 text-[11px] hover:bg-[var(--bg-elevated)]"
                            >
                              <Copy className="h-3 w-3" />
                              {copiedKey === 'entry-preview' ? t('تم النسخ', 'Copied') : t('نسخ', 'Copy')}
                            </button>
                          </div>
                          <pre
                            dir="auto"
                            className="max-h-[320px] overflow-auto whitespace-pre-wrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 font-mono text-xs text-[var(--text-primary)]"
                          >
                            {selectedEntry.textPreview}
                          </pre>
                        </div>
                      ) : (
                        <p className="py-10 text-center text-xs text-[var(--text-secondary)]">
                          {t('ملف ثنائي (Binary) جاهز للتنزيل المباشر عبر زر الحفظ.', 'Binary file ready for direct extraction via the Save button.')}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-5">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-7 text-center hover:border-[var(--btn-primary)]">
                <PackagePlus className="h-7 w-7 text-[var(--accent-text)]" />
                <span className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                  {packFiles.length > 0
                    ? t(`تم اختيار ${packFiles.length} ملف للضغط`, `${packFiles.length} files queued for archiving`)
                    : t('اختر عدة ملفات لضغطها معًا في ZIP أو TAR أو TAR.GZ', 'Select multiple files to bundle into ZIP, TAR, or TAR.GZ')}
                </span>
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const list = Array.from(e.target.files ?? []);
                    if (list.length > 0) {
                      setPackFiles((prev) => [...prev, ...list]);
                      setArchivePackRes(null);
                    }
                  }}
                />
              </label>

              {packFiles.length > 0 && (
                <div className="space-y-3">
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {t(`الملفات المختارة (${packFiles.length})`, `Queued Files (${packFiles.length})`)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPackFiles([]);
                          setArchivePackRes(null);
                        }}
                        className="text-xs font-semibold text-rose-500 hover:underline"
                      >
                        {t('تفريغ القائمة', 'Clear All')}
                      </button>
                    </div>
                    <div className="max-h-[150px] space-y-1.5 overflow-y-auto text-xs">
                      {packFiles.map((pf, idx) => (
                        <div
                          key={`${pf.name}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5"
                        >
                          <span dir="auto" className="truncate text-[var(--text-primary)]">
                            {pf.name} · {formatBytes(pf.size)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setPackFiles((prev) => prev.filter((_, i) => i !== idx));
                              setArchivePackRes(null);
                            }}
                            className="shrink-0 text-[11px] font-semibold text-rose-500 hover:underline"
                          >
                            {t('حذف', 'Remove')}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                        {t('اسم الأرشيف', 'Output Archive Name')}
                      </label>
                      <input
                        type="text"
                        dir="auto"
                        value={packStem}
                        onChange={(e) => setPackStem(e.target.value)}
                        className="min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                        {t('صيغة الضغط', 'Archive Format')}
                      </label>
                      <select
                        value={packTarget}
                        onChange={(e) => setPackTarget(e.target.value as ArchiveExportTarget)}
                        className="min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                      >
                        <option value="zip">ZIP (DEFLATE + UTF-8)</option>
                        <option value="tar">TAR (USTAR + PAX UTF-8)</option>
                        <option value="tar.gz">TAR.GZ (GZIP + TAR)</option>
                      </select>
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={handlePackNewArchive}
                        disabled={isBusyArchive}
                        className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg brand-gradient px-4 text-sm font-semibold text-white"
                      >
                        <Archive className="h-4 w-4" />
                        {t('ضغط وإنشاء الأرشيف', 'Create Archive')}
                      </button>
                    </div>
                  </div>

                  {archivePackRes && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3">
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        {t(
                          `جاهز: ${archivePackRes.outputFileName} (${formatBytes(archivePackRes.outputBytes.length)})`,
                          `Ready: ${archivePackRes.outputFileName} (${formatBytes(archivePackRes.outputBytes.length)})`
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          downloadBytes(
                            archivePackRes.outputBytes,
                            archivePackRes.outputMimeType,
                            archivePackRes.outputFileName
                          )
                        }
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {t('تنزيل الأرشيف', 'Download Archive')}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================== TAB 2: EPUB CONVERTER ===================== */}
      {mode === 'epub-converter' && (
        <div className="mt-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setEpubDir('epub-to-out')}
                className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold ${
                  epubDir === 'epub-to-out'
                    ? 'bg-[var(--btn-primary)] text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                }`}
              >
                {t('EPUB ← PDF / HTML5 / Markdown / TXT', 'EPUB → PDF / HTML5 / Markdown / TXT')}
              </button>
              <button
                type="button"
                onClick={() => setEpubDir('text-to-epub')}
                className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold ${
                  epubDir === 'text-to-epub'
                    ? 'bg-[var(--btn-primary)] text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                }`}
              >
                {t('Markdown / TXT / HTML / PDF → EPUB 3.0', 'Markdown / TXT / HTML / PDF → EPUB 3.0')}
              </button>
            </div>

            {epubDir === 'epub-to-out' && (
              <button
                type="button"
                onClick={async () => {
                  const sample = await buildSampleEpubFileBrowser();
                  await handleUploadEpub(sample);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                {t('تحميل كتاب EPUB عربي تجريبي', 'Load Sample Arabic EPUB')}
              </button>
            )}
          </div>

          {epubDir === 'epub-to-out' ? (
            <div className="space-y-4">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-8 text-center hover:border-[var(--btn-primary)]">
                <BookOpen className="h-7 w-7 text-[var(--accent-text)]" />
                <span className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                  {epubFile
                    ? epubFile.name
                    : t('اختر أو اسحب كتابًا إلكترونيًا بصيغة .epub', 'Drop or choose an .epub eBook file')}
                </span>
                <span className="mt-1 text-xs text-[var(--text-secondary)]">
                  {t('يدعم EPUB 2 وEPUB 3 والكتب العربية RTL وفصول XHTML والصور المضمّنة', 'Supports EPUB 2/3, Arabic RTL progression, XHTML spine, & embedded images')}
                </span>
                <input
                  type="file"
                  accept=".epub,application/epub+zip"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadEpub(f);
                  }}
                />
              </label>

              {isBusyEpub && (
                <div className="flex items-center gap-2 text-sm text-[var(--accent-text)]">
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>{t('جارٍ معالجة الكتاب الإلكتروني...', 'Processing EPUB chapters...')}</span>
                </div>
              )}

              {epubParsed && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-3 text-xs text-[var(--text-secondary)]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span dir="auto" className="font-bold text-[var(--text-primary)]">
                        {epubParsed.metadata.title}
                      </span>
                      {epubParsed.metadata.author && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span dir="auto">{epubParsed.metadata.author}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{t(`${epubParsed.chapters.length} فصل`, `${epubParsed.chapters.length} chapters`)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{epubParsed.isRtl ? 'RTL' : 'LTR'}</span>
                      {epubParsed.extractedImagesCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{t(`${epubParsed.extractedImagesCount} صورة`, `${epubParsed.extractedImagesCount} images`)}</span>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={epubExportKind}
                        onChange={(e) => setEpubExportKind(e.target.value as 'pdf' | 'html' | 'markdown' | 'txt')}
                        aria-label={t('صيغة تصدير الكتاب', 'EPUB export target')}
                        className="min-h-[40px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                      >
                        <option value="pdf">{t('تصدير كملف PDF مقسّم', 'Export Paginated PDF')}</option>
                        <option value="html">{t('تصدير كصفحة HTML5 مستقلة', 'Export Standalone HTML5')}</option>
                        <option value="markdown">{t('تصدير كملف Markdown (.md)', 'Export Markdown (.md)')}</option>
                        <option value="txt">{t('تصدير كنص عادي (.txt)', 'Export Plain Text (.txt)')}</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleRunEpubExport}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg brand-gradient px-4 text-xs font-semibold text-white"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {t('تحويل وتنزيل', 'Convert & Export')}
                      </button>
                    </div>
                  </div>

                  {renderAlertsList(epubParsed.alerts)}

                  {epubPdfResult && (
                    <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          {t(
                            `تم بناء ${epubPdfResult.outputFileName} (${epubPdfResult.pdfBundle.pageCount} صفحات A4)`,
                            `Generated ${epubPdfResult.outputFileName} (${epubPdfResult.pdfBundle.pageCount} A4 pages)`
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            downloadBytes(
                              epubPdfResult.pdfBundle.pdfBytes,
                              'application/pdf',
                              epubPdfResult.outputFileName
                            )
                          }
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {t('تنزيل PDF', 'Download PDF')}
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {epubPdfResult.pdfBundle.previewPageDataUrls.slice(0, 8).map((src, idx) => (
                          <img
                            key={idx}
                            src={src}
                            alt={`Page ${idx + 1}`}
                            className="rounded-lg border border-[var(--border-subtle)] bg-white shadow-sm"
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-[var(--text-primary)]">
                          {t('فصول الكتاب المستخرجة', 'Extracted Spine Chapters')}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setSelectedChapterIdx('all')}
                          className={`min-h-[30px] rounded px-2.5 text-[11px] font-semibold ${
                            selectedChapterIdx === 'all'
                              ? 'bg-[var(--btn-primary)] text-white'
                              : 'border border-[var(--border-subtle)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {t('كامل الكتاب', 'All Chapters')}
                        </button>
                      </div>
                      <div className="max-h-[300px] space-y-2 overflow-y-auto">
                        {epubParsed.chapters.map((ch, idx) => (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => setSelectedChapterIdx(idx)}
                            className={`w-full rounded-lg border px-3 py-2.5 text-start text-xs transition-colors ${
                              selectedChapterIdx === idx
                                ? 'border-[var(--btn-primary)] bg-[var(--bg-elevated)]'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]/60'
                            }`}
                          >
                            <div dir="auto" className="font-bold text-[var(--text-primary)]">
                              {ch.index}. {ch.title}
                            </div>
                            <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
                              {t(`${ch.wordCount} كلمة`, `${ch.wordCount} words`)} · {ch.isRtl ? 'RTL' : 'LTR'}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                      {(() => {
                        const activeChapter =
                          selectedChapterIdx === 'all'
                            ? null
                            : epubParsed.chapters[selectedChapterIdx] ?? null;
                        const previewContent =
                          epubPreviewFormat === 'markdown'
                            ? activeChapter
                              ? activeChapter.markdownText
                              : epubParsed.markdownText
                            : activeChapter
                            ? activeChapter.plainText
                            : epubParsed.plainText;

                        return (
                          <>
                            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                              <h3 className="text-xs font-bold text-[var(--text-primary)]">
                                {activeChapter
                                  ? activeChapter.title
                                  : t('معاينة النص المستخرج', 'Extracted Content Preview')}
                              </h3>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEpubPreviewFormat('markdown')}
                                  className={`min-h-[30px] rounded px-2 text-[11px] font-semibold ${
                                    epubPreviewFormat === 'markdown'
                                      ? 'bg-[var(--btn-primary)] text-white'
                                      : 'border border-[var(--border-subtle)] text-[var(--text-secondary)]'
                                  }`}
                                >
                                  MD
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEpubPreviewFormat('txt')}
                                  className={`min-h-[30px] rounded px-2 text-[11px] font-semibold ${
                                    epubPreviewFormat === 'txt'
                                      ? 'bg-[var(--btn-primary)] text-white'
                                      : 'border border-[var(--border-subtle)] text-[var(--text-secondary)]'
                                  }`}
                                >
                                  TXT
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(previewContent, 'epub-md')}
                                  className="inline-flex min-h-[30px] items-center gap-1 rounded border border-[var(--border-subtle)] px-2.5 text-[11px] hover:bg-[var(--bg-elevated)]"
                                >
                                  <Copy className="h-3 w-3" />
                                  {copiedKey === 'epub-md' ? t('تم النسخ', 'Copied') : t('نسخ', 'Copy')}
                                </button>
                              </div>
                            </div>
                            <pre
                              dir="auto"
                              className="max-h-[280px] overflow-auto whitespace-pre-wrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 font-mono text-xs text-[var(--text-primary)]"
                            >
                              {previewContent.slice(0, 8000)}
                            </pre>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]">
                  <Upload className="h-4 w-4 text-[var(--accent-text)]" />
                  {t('استيراد ملف .md أو .txt أو .html أو .pdf لبناء EPUB', 'Import .md, .txt, .html, or .pdf to build EPUB')}
                  <input
                    type="file"
                    accept=".md,.markdown,.txt,.html,.htm,.pdf,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadSourceForEpub(f);
                    }}
                  />
                </label>

                <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={pdfOcrForEpub}
                    onChange={(e) => setPdfOcrForEpub(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  {t('تفعيل OCR تلقائيًا لملفات PDF المصوّرة', 'Enable Arabic/English OCR for scanned PDFs')}
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('عنوان الكتاب', 'Book Title')}
                  </label>
                  <input
                    type="text"
                    dir="auto"
                    value={bookTitle}
                    onChange={(e) => setBookTitle(e.target.value)}
                    className="min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('المؤلف', 'Author')}
                  </label>
                  <input
                    type="text"
                    dir="auto"
                    value={bookAuthor}
                    onChange={(e) => setBookAuthor(e.target.value)}
                    className="min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('نوع الإدخال', 'Source Syntax')}
                  </label>
                  <select
                    value={srcEpubMode}
                    onChange={(e) => setSrcEpubMode(e.target.value as 'markdown' | 'txt' | 'html')}
                    className="min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                  >
                    <option value="markdown">Markdown (.md)</option>
                    <option value="txt">Plain Text (.txt)</option>
                    <option value="html">HTML5 (.html)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('اتجاه الصفحات', 'Reading Direction')}
                  </label>
                  <select
                    value={bookDir}
                    onChange={(e) => {
                      const v = e.target.value as 'auto' | 'rtl' | 'ltr';
                      setBookDir(v);
                      if (v === 'rtl') setBookLang('ar');
                      if (v === 'ltr') setBookLang('en');
                    }}
                    className="min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                  >
                    <option value="auto">{t('تلقائي حسب اللغة', 'Auto Detect')}</option>
                    <option value="rtl">{t('عربي RTL (من اليمين لليسار)', 'RTL (Arabic / Right-to-Left)')}</option>
                    <option value="ltr">{t('إنجليزي LTR (من اليسار لليمين)', 'LTR (Left-to-Right)')}</option>
                  </select>
                </div>
              </div>

              <textarea
                dir="auto"
                rows={10}
                value={srcEpubText}
                onChange={(e) => setSrcEpubText(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)]"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleBuildEpubFromInput}
                  disabled={isBusyEpub}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg brand-gradient px-5 text-sm font-semibold text-white"
                >
                  <BookOpen className="h-4 w-4" />
                  {t('توليد كتاب EPUB 3.0 الآن', 'Compile EPUB 3.0 Book')}
                </button>

                {builtEpub && (
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {t(
                        `${builtEpub.fileName} · ${builtEpub.chapterCount} فصول (${builtEpub.isRtl ? 'RTL' : 'LTR'})`,
                        `${builtEpub.fileName} · ${builtEpub.chapterCount} chapters (${builtEpub.isRtl ? 'RTL' : 'LTR'})`
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        downloadBytes(builtEpub.epubBytes, 'application/epub+zip', builtEpub.fileName)
                      }
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {t('تنزيل .epub', 'Download .epub')}
                    </button>
                  </div>
                )}
              </div>
              {builtEpub && renderAlertsList(builtEpub.alerts)}
            </div>
          )}
        </div>
      )}

      {/* ===================== TAB 3: JSON <-> XML <-> YAML <-> INI ===================== */}
      {mode === 'data-formats' && (
        <div className="mt-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['json', 'yaml', 'xml', 'ini'] as DataFormatKind[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    setDataFileBytes(null);
                    setDataSourceFormat(fmt);
                    const nextTarget: DataFormatKind = fmt === 'json' ? 'yaml' : 'json';
                    setDataTargetFormat(nextTarget);
                    const sample = SAMPLE_DATA_BY_FORMAT[fmt];
                    setDataInputText(sample);
                    handleConvertData(sample, null);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  {t(`نموذج ${fmt.toUpperCase()}`, `Sample ${fmt.toUpperCase()}`)}
                </button>
              ))}
            </div>

            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]">
              <Upload className="h-4 w-4 text-[var(--accent-text)]" />
              {t('رفع ملف .json / .yaml / .xml / .ini / .env', 'Upload .json / .yaml / .xml / .ini / .env')}
              <input
                type="file"
                accept=".json,.yaml,.yml,.xml,.ini,.env,.conf,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadDataFile(f);
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                {t('صيغة المصدر', 'Source Format')}
              </label>
              <select
                value={dataSourceFormat}
                onChange={(e) => setDataSourceFormat(e.target.value as 'auto' | DataFormatKind)}
                className="min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
              >
                <option value="auto">{t('كشف تلقائي ذكي', 'Auto Detect')}</option>
                <option value="json">JSON</option>
                <option value="yaml">YAML (.yaml / .yml)</option>
                <option value="xml">XML (.xml)</option>
                <option value="ini">INI / .env</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                {t('الصيغة الهدف', 'Target Format')}
              </label>
              <select
                value={dataTargetFormat}
                onChange={(e) => setDataTargetFormat(e.target.value as DataFormatKind)}
                className="min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
              >
                <option value="json">JSON (.json)</option>
                <option value="yaml">YAML (.yaml)</option>
                <option value="xml">XML (.xml)</option>
                <option value="ini">INI / .env (.ini)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                {t('العنصر الجذري لـ XML', 'XML Root Tag')}
              </label>
              <input
                type="text"
                dir="ltr"
                value={rootXmlName}
                onChange={(e) => setRootXmlName(e.target.value)}
                disabled={dataTargetFormat !== 'xml'}
                className="min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] disabled:opacity-50"
              />
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={() => handleConvertData(dataInputText, dataFileBytes)}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg brand-gradient px-4 text-sm font-semibold text-white"
              >
                <FileCode2 className="h-4 w-4" />
                {t('تحويل الصيغة الآن', 'Convert Format')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
                <span>{t('البيانات المصدر', 'Source Input')}</span>
                <button
                  type="button"
                  onClick={() => {
                    if (dataResult?.outputText) {
                      const prevTarget = dataResult.targetFormat;
                      setDataFileBytes(null);
                      setDataInputText(dataResult.outputText);
                      setDataSourceFormat(prevTarget);
                      setDataTargetFormat(dataResult.sourceFormat);
                    }
                  }}
                  disabled={!dataResult}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded border border-[var(--border-subtle)] px-2.5 text-[11px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  {t('عكس الاتجاه', 'Swap')}
                </button>
              </div>
              <textarea
                dir="auto"
                rows={13}
                value={dataInputText}
                onChange={(e) => {
                  setDataFileBytes(null);
                  setDataInputText(e.target.value);
                }}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)]"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
                <span>
                  {dataResult
                    ? t(
                        `المخرَج (${dataResult.targetFormat.toUpperCase()} ← من ${dataResult.sourceFormat.toUpperCase()})`,
                        `Output (${dataResult.sourceFormat.toUpperCase()} → ${dataResult.targetFormat.toUpperCase()})`
                      )
                    : t('النتيجة المحوّلة', 'Converted Output')}
                </span>
                {dataResult && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(dataResult.outputText, 'data-out')}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded border border-[var(--border-subtle)] px-2.5 text-[11px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      <Copy className="h-3 w-3" />
                      {copiedKey === 'data-out' ? t('تم النسخ', 'Copied') : t('نسخ', 'Copy')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadText(
                          dataResult.outputText,
                          'text/plain;charset=utf-8',
                          `converted.${dataResult.targetFormat}`
                        )
                      }
                      className="inline-flex min-h-[32px] items-center gap-1 rounded bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                    >
                      <Download className="h-3 w-3" />
                      {t('تنزيل', 'Save')}
                    </button>
                  </div>
                )}
              </div>

              <textarea
                readOnly
                dir="auto"
                rows={13}
                value={dataResult?.outputText ?? ''}
                placeholder={t('اضغط «تحويل الصيغة الآن» لعرض النتيجة...', 'Click "Convert Format" to render converted output...')}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)]"
              />
            </div>
          </div>

          {dataResult && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                <span>
                  {t(`العناصر الرئيسية: ${dataResult.topLevelKeysCount}`, `Root keys/items: ${dataResult.topLevelKeysCount}`)}
                </span>
                {dataResult.detectedScripts.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t('اللغات/الخطوط المكتشفة:', 'Scripts:')}{' '}
                      <strong className="text-[var(--text-primary)]">{dataResult.detectedScripts.join(' · ')}</strong>
                    </span>
                  </>
                )}
                {dataResult.sourceDecoding && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{dataResult.sourceDecoding.encodingLabel}</span>
                  </>
                )}
              </div>
              {renderAlertsList(dataResult.alerts)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
