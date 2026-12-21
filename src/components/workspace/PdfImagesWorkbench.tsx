import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Download,
  FileImage,
  FileText,
  GripVertical,
  ImagePlus,
  Loader2,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes } from '../../lib/imageEngine.ts';
import { consumeWorkflowHandoff } from '../../lib/workflowHandoff.ts';
import {
  buildPdfFromImages,
  computePdfRenderDimensionsForDpi,
  packageConvertedImagesToZip,
  reorderImageToPdfItems,
  type ImageToPdfInputItem,
  type PdfExportDpi,
  type PdfImageExportFormat,
  type PdfImageFitMode,
  type PdfMarginPreset,
  type PdfPageOrientation,
  type PdfPageSizePreset,
} from '../../lib/pdfImagesEngine.ts';
import {
  inspectPdfDocument,
  parsePageRangesExpression,
  type PdfPagePlanItem,
} from '../../lib/pdfPagesEngine.ts';
import { renderPdfThumbnails } from '../../lib/pdfThumbnails.ts';
import {
  normalizeBrowserImageForPdf,
  renderPdfPagesToImages,
  type RenderedPdfPageImage,
} from '../../lib/pdfToImagesBrowser.ts';
import { UploadSourceMenu } from '../upload/UploadSourceMenu.tsx';

export type PdfImagesWorkbenchTab = 'images-to-pdf' | 'pdf-to-images';

interface PdfImagesWorkbenchProps {
  initialTab?: PdfImagesWorkbenchTab;
}

interface ImageQueueEntry extends ImageToPdfInputItem {
  previewUrl: string;
  fileSizeBytes: number;
}

const SAMPLE_IMAGE_ASSETS = [
  { src: '/src/assets/images/sample_product_studio_1797357890560.jpg', name: 'studio-product-01.jpg' },
  { src: '/src/assets/images/sample_architecture_photo_1797357888687.jpg', name: 'modern-architecture-02.jpg' },
  { src: '/src/assets/images/sample_portrait_editorial_1797357891679.jpg', name: 'editorial-portrait-03.jpg' },
];

const MAX_PDF_FILE_BYTES = 100 * 1024 * 1024;
const MAX_IMAGE_FILE_BYTES = 25 * 1024 * 1024;

let uidCounter = 1;
function nextUid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${uidCounter}`;
}

function triggerBytesDownload(bytes: Uint8Array, mimeType: string, filename: string) {
  const safeCopy = new Uint8Array(bytes);
  const blob = new Blob([safeCopy], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function generateSampleFourPagePdf(): Promise<File> {
  const doc = await PDFDocument.create();
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);

  const cards: Array<{ title: string; note: string; color: [number, number, number]; w: number; h: number }> = [
    {
      title: 'PDF TO IMAGES - SAMPLE PAGE 1 (COVER)',
      note: 'A4 Portrait · Export as crisp PNG or adjustable JPG at 72, 150, or 300 DPI',
      color: [0.76, 0.04, 0.76],
      w: 595.28,
      h: 841.89,
    },
    {
      title: 'SAMPLE PAGE 2 (DATA SUMMARY)',
      note: 'Select specific pages or render the full document into one ZIP bundle',
      color: [0.36, 0.13, 0.65],
      w: 595.28,
      h: 841.89,
    },
    {
      title: 'SAMPLE PAGE 3 (LANDSCAPE CHART)',
      note: 'Landscape orientation A4 sheet preserved accurately during raster export',
      color: [0.06, 0.56, 0.41],
      w: 841.89,
      h: 595.28,
    },
    {
      title: 'SAMPLE PAGE 4 (FINAL APPENDIX)',
      note: '100% Client-Side PDF.js Canvas Rendering · Original File Untouched',
      color: [0.12, 0.42, 0.72],
      w: 595.28,
      h: 841.89,
    },
  ];

  for (let i = 0; i < cards.length; i += 1) {
    const c = cards[i];
    const page = doc.addPage([c.w, c.h]);
    page.drawRectangle({ x: 32, y: c.h - 96, width: c.w - 64, height: 64, color: rgb(...c.color) });
    page.drawText(c.title, { x: 48, y: c.h - 70, size: 15, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText(c.note, { x: 48, y: c.h - 130, size: 11, font: fontRegular, color: rgb(0.2, 0.2, 0.25) });
    page.drawRectangle({
      x: 48,
      y: 72,
      width: c.w - 96,
      height: c.h - 230,
      borderWidth: 2,
      borderColor: rgb(...c.color),
      color: rgb(0.97, 0.97, 0.99),
    });
    page.drawText(`Page ${i + 1} / 4`, {
      x: c.w / 2 - 42,
      y: c.h / 2,
      size: 22,
      font: fontBold,
      color: rgb(...c.color),
    });
  }

  const saved = await doc.save();
  return new File([new Uint8Array(saved)], 'sample-brochure-4pages.pdf', { type: 'application/pdf' });
}

export function PdfImagesWorkbench({ initialTab = 'images-to-pdf' }: PdfImagesWorkbenchProps) {
  const { lang, t } = useApp();

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const imgDropZoneRef = useRef<HTMLDivElement>(null);
  const thumbAbortRef = useRef<AbortController | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const imageItemsRef = useRef<ImageQueueEntry[]>([]);
  const renderedPagesRef = useRef<RenderedPdfPageImage[]>([]);

  const [activeTab, setActiveTab] = useState<PdfImagesWorkbenchTab>(initialTab);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ title: string; detail: string } | null>(null);

  // ---------------- TAB 1: IMAGES -> PDF STATE ----------------
  const [imageItems, setImageItems] = useState<ImageQueueEntry[]>([]);
  const [isLoadingImages, setIsLoadingImages] = useState(false);
  const [isBuildingPdf, setIsBuildingPdf] = useState(false);
  const [isImgDragOver, setIsImgDragOver] = useState(false);
  const [draggedImgIdx, setDraggedImgIdx] = useState<number | null>(null);
  const [dropTargetImgIdx, setDropTargetImgIdx] = useState<number | null>(null);

  const [pageSize, setPageSize] = useState<PdfPageSizePreset>('a4');
  const [orientation, setOrientation] = useState<PdfPageOrientation>('auto');
  const [margin, setMargin] = useState<PdfMarginPreset>('normal');
  const [fitMode, setFitMode] = useState<PdfImageFitMode>('contain');
  const [pdfOutputName, setPdfOutputName] = useState('images-to-document.pdf');

  // ---------------- TAB 2: PDF -> IMAGES STATE ----------------
  const [pdfSourceName, setPdfSourceName] = useState<string>('');
  const [pdfSourceBytes, setPdfSourceBytes] = useState<Uint8Array | null>(null);
  const [pdfPages, setPdfPages] = useState<PdfPagePlanItem[]>([]);
  const [pdfThumbs, setPdfThumbs] = useState<Record<number, string>>({});
  const [checkedPages, setCheckedPages] = useState<Set<number>>(new Set());
  const [pageFilterMode, setPageFilterMode] = useState<'all' | 'selected' | 'range'>('all');
  const [rangeExpr, setRangeExpr] = useState('1-2');

  const [exportFormat, setExportFormat] = useState<PdfImageExportFormat>('jpeg');
  const [exportDpi, setExportDpi] = useState<PdfExportDpi>(150);
  const [jpgQuality, setJpgQuality] = useState<number>(0.9);
  const [isLoadingPdf, setIsLoadingPdf] = useState(false);
  const [isPdfDragOver, setIsPdfDragOver] = useState(false);
  const [isRasterizing, setIsRasterizing] = useState(false);
  const [rasterProgress, setRasterProgress] = useState<{ done: number; total: number } | null>(null);
  const [renderedImages, setRenderedImages] = useState<RenderedPdfPageImage[]>([]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    imageItemsRef.current = imageItems;
  }, [imageItems]);

  useEffect(() => {
    renderedPagesRef.current = renderedImages;
  }, [renderedImages]);

  useEffect(() => {
    return () => {
      thumbAbortRef.current?.abort();
      exportAbortRef.current?.abort();
      for (const item of imageItemsRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
      for (const out of renderedPagesRef.current) {
        URL.revokeObjectURL(out.previewUrl);
      }
    };
  }, []);

  // ---------------- TAB 1 HANDLERS ----------------
  const ingestImageFiles = useCallback(
    async (files: File[]) => {
      const validFiles = files.filter(
        (f) =>
          f.type.startsWith('image/') ||
          /\.(png|jpe?g|webp|bmp|gif|svg|ico|avif)$/i.test(f.name)
      );
      if (validFiles.length === 0) {
        setErrorMsg(
          t(
            'يرجى اختيار ملفات صور صالحة (PNG, JPG, WebP, BMP, GIF, SVG).',
            'Please choose valid image files (PNG, JPG, WebP, BMP, GIF, SVG).'
          )
        );
        return;
      }

      setErrorMsg(null);
      setIsLoadingImages(true);
      try {
        const loaded: ImageQueueEntry[] = [];
        for (const file of validFiles) {
          if (file.size > MAX_IMAGE_FILE_BYTES) {
            throw new Error(
              t(
                `الصورة «${file.name}» تتجاوز 25 ميجابايت.`,
                `Image "${file.name}" exceeds the 25 MB per-image limit.`
              )
            );
          }
          const entry = await normalizeBrowserImageForPdf(file, nextUid('img'));
          loaded.push(entry);
        }

        setImageItems((prev) => [...prev, ...loaded]);
        setStatusBanner({
          title: t('تمت إضافة الصور إلى قائمة التحويل', 'Images Added to PDF Queue'),
          detail: t(
            `أضيفت ${loaded.length} صورة بنجاح. يمكنك سحبها لترتيب الصفحات ثم إنشاء ملف PDF جديد.`,
            `Added ${loaded.length} image(s). Drag cards to reorder pages, then build your new PDF.`
          ),
        });
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : t('تعذر قراءة إحدى الصور.', 'Failed to load an image.')
        );
      } finally {
        setIsLoadingImages(false);
      }
    },
    [t]
  );

  const handleLoadSampleImages = async () => {
    setErrorMsg(null);
    setIsLoadingImages(true);
    try {
      const sampleFiles: File[] = [];
      for (const sample of SAMPLE_IMAGE_ASSETS) {
        const resp = await fetch(sample.src);
        if (!resp.ok) throw new Error(`Failed loading ${sample.name}`);
        const blob = await resp.blob();
        sampleFiles.push(new File([blob], sample.name, { type: blob.type || 'image/jpeg' }));
      }
      await ingestImageFiles(sampleFiles);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t('تعذر تحميل الصور النموذجية.', 'Failed loading samples.')
      );
      setIsLoadingImages(false);
    }
  };

  const handleRemoveImageItem = (id: string) => {
    setImageItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleClearImageQueue = () => {
    for (const item of imageItems) {
      URL.revokeObjectURL(item.previewUrl);
    }
    setImageItems([]);
    setErrorMsg(null);
    setStatusBanner(null);
  };

  const handleBuildImagesToPdf = async () => {
    if (imageItems.length === 0 || isBuildingPdf) return;
    setErrorMsg(null);
    setIsBuildingPdf(true);
    try {
      const bytes = await buildPdfFromImages(imageItems, {
        pageSize,
        orientation,
        margin,
        fitMode,
      });
      const cleanName = pdfOutputName.trim().toLowerCase().endsWith('.pdf')
        ? pdfOutputName.trim()
        : `${pdfOutputName.trim() || 'images-to-document'}.pdf`;

      triggerBytesDownload(bytes, 'application/pdf', cleanName);
      setStatusBanner({
        title: t('تم إنشاء وتنزيل ملف PDF بنجاح', 'PDF Created & Downloaded'),
        detail: t(
          `تم دمج ${imageItems.length} صورة في «${cleanName}» (${formatBytes(bytes.byteLength)}) دون تعديل صورك الأصلية.`,
          `Merged ${imageItems.length} image(s) into "${cleanName}" (${formatBytes(bytes.byteLength)}). Original images untouched.`
        ),
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t('تعذر إنشاء ملف PDF من الصور.', 'Failed creating PDF.')
      );
    } finally {
      setIsBuildingPdf(false);
    }
  };

  // ---------------- TAB 2 HANDLERS ----------------
  const revokeRenderedResults = useCallback((list: RenderedPdfPageImage[]) => {
    for (const item of list) {
      URL.revokeObjectURL(item.previewUrl);
    }
  }, []);

  const ingestPdfForExport = useCallback(
    async (file: File) => {
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        setErrorMsg(t('يرجى رفع ملف PDF صالح.', 'Please select a valid .pdf file.'));
        return;
      }
      if (file.size > MAX_PDF_FILE_BYTES) {
        setErrorMsg(
          t(
            `حجم الملف «${file.name}» يتجاوز الحد المسموح (100 ميجابايت).`,
            `File "${file.name}" exceeds the 100 MB limit.`
          )
        );
        return;
      }

      thumbAbortRef.current?.abort();
      exportAbortRef.current?.abort();
      revokeRenderedResults(renderedPagesRef.current);
      setRenderedImages([]);
      setRasterProgress(null);
      setErrorMsg(null);
      setIsLoadingPdf(true);

      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const inspected = await inspectPdfDocument(bytes, file.name, nextUid('pdf2img'));

        setPdfSourceName(file.name);
        setPdfSourceBytes(bytes);
        setPdfPages(inspected.pages);
        setPdfThumbs({});
        setCheckedPages(new Set(inspected.pages.map((_, idx) => idx)));
        setPageFilterMode('all');
        setRangeExpr(inspected.pages.length > 1 ? `1-${Math.min(2, inspected.pages.length)}` : '1');

        const ctrl = new AbortController();
        thumbAbortRef.current = ctrl;
        void renderPdfThumbnails(bytes, {
          targetWidthPx: 220,
          signal: ctrl.signal,
          onPageRendered: (pageIdx, dataUrl) => {
            setPdfThumbs((prev) => ({ ...prev, [pageIdx]: dataUrl }));
          },
        }).catch(() => {});

        setStatusBanner({
          title: t('تم تحميل ملف PDF بنجاح', 'PDF Loaded for Image Export'),
          detail: t(
            `الملف «${file.name}» يحتوي على ${inspected.pages.length} صفحة. اختر الصيغة والدقة والصفحات المطلوبة.`,
            `"${file.name}" has ${inspected.pages.length} page(s). Choose output format, DPI, and target pages.`
          ),
        });
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : t('تعذر فتح ملف PDF.', 'Failed reading PDF.'));
      } finally {
        setIsLoadingPdf(false);
      }
    },
    [revokeRenderedResults, t]
  );

  useEffect(() => {
    if (initialTab === 'images-to-pdf') {
      const workflow = consumeWorkflowHandoff('image', 'images-to-pdf');
      if (workflow?.files.length) {
        void ingestImageFiles(workflow.files);
      }
    } else {
      const workflow = consumeWorkflowHandoff('pdf', 'pdf-to-images');
      if (workflow?.files[0]) {
        void ingestPdfForExport(workflow.files[0]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLoadSamplePdf = async () => {
    setErrorMsg(null);
    setIsLoadingPdf(true);
    try {
      const sampleFile = await generateSampleFourPagePdf();
      await ingestPdfForExport(sampleFile);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed creating sample PDF');
      setIsLoadingPdf(false);
    }
  };

  const toggleCheckedPage = (zeroIdx: number) => {
    setCheckedPages((prev) => {
      const next = new Set(prev);
      if (next.has(zeroIdx)) next.delete(zeroIdx);
      else next.add(zeroIdx);
      return next;
    });
    setPageFilterMode('selected');
  };

  const estimatedFirstPagePx = useMemo(() => {
    if (pdfPages.length === 0) return null;
    const first = pdfPages[0];
    return computePdfRenderDimensionsForDpi(first.widthPt, first.heightPt, exportDpi);
  }, [exportDpi, pdfPages]);

  const handleConvertPdfPagesToImages = async () => {
    if (!pdfSourceBytes || pdfPages.length === 0 || isRasterizing) return;
    setErrorMsg(null);

    let targetIndices: number[] = [];
    try {
      if (pageFilterMode === 'all') {
        targetIndices = pdfPages.map((_, idx) => idx);
      } else if (pageFilterMode === 'selected') {
        targetIndices = pdfPages
          .map((_, idx) => idx)
          .filter((idx) => checkedPages.has(idx));
        if (targetIndices.length === 0) {
          throw new Error(t('حدد صفحة واحدة على الأقل لتحويلها.', 'Select at least one page to convert.'));
        }
      } else {
        targetIndices = parsePageRangesExpression(rangeExpr, pdfPages.length);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('نطاق الصفحات غير صالح.', 'Invalid page selection.'));
      return;
    }

    exportAbortRef.current?.abort();
    const ctrl = new AbortController();
    exportAbortRef.current = ctrl;

    revokeRenderedResults(renderedImages);
    setRenderedImages([]);
    setIsRasterizing(true);
    setRasterProgress({ done: 0, total: targetIndices.length });

    try {
      const outputs = await renderPdfPagesToImages({
        pdfBytes: pdfSourceBytes,
        baseName: pdfSourceName || 'document',
        pageIndices: targetIndices,
        format: exportFormat,
        dpi: exportDpi,
        jpegQuality: jpgQuality,
        signal: ctrl.signal,
        onProgress: (completed, total) => {
          setRasterProgress({ done: completed, total });
        },
      });
      setRenderedImages(outputs);
      const totalBytes = outputs.reduce((acc, item) => acc + item.bytes.byteLength, 0);
      const clampedNote = outputs.some((o) => o.clamped)
        ? t(' (تم ضبط أقصى أبعاد لحماية ذاكرة المتصفح)', ' (oversized sheet safely clamped to browser memory limit)')
        : '';
      setStatusBanner({
        title: t('اكتمل تحويل صفحات PDF إلى صور', 'PDF Pages Converted to Images'),
        detail: t(
          `تم تحويل ${outputs.length} صفحة بصيغة ${exportFormat.toUpperCase()} بدقة ${exportDpi} DPI (${formatBytes(totalBytes)})${clampedNote}.`,
          `Converted ${outputs.length} page(s) to ${exportFormat.toUpperCase()} at ${exportDpi} DPI (${formatBytes(totalBytes)})${clampedNote}.`
        ),
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t('حدث خطأ أثناء تصيير صفحات PDF.', 'PDF rasterization failed.')
      );
    } finally {
      setIsRasterizing(false);
    }
  };

  const handleDownloadAllImagesZip = () => {
    if (renderedImages.length === 0) return;
    const zipBytes = packageConvertedImagesToZip(
      renderedImages.map((img) => ({ name: img.fileName, bytes: img.bytes }))
    );
    const cleanBase =
      (pdfSourceName || 'document')
        .replace(/\.pdf$/i, '')
        .replace(/[^a-zA-Z0-9\u0600-\u06FF._-]/g, '-') || 'document';
    triggerBytesDownload(zipBytes, 'application/zip', `${cleanBase}-${exportFormat}-${exportDpi}dpi.zip`);
  };

  const PrevIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const NextIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <section
      aria-label={t('مساحة عمل تحويل الصور وPDF', 'Images and PDF Conversion Workbench')}
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-6 shadow-sm"
    >
      {/* Hidden PDF File Input for Tab 2 */}
      <input
        ref={pdfInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files[0]) void ingestPdfForExport(files[0]);
          e.target.value = '';
        }}
      />

      {/* Mode Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('images-to-pdf');
              setErrorMsg(null);
            }}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 text-xs font-bold transition-colors ${
              activeTab === 'images-to-pdf'
                ? 'brand-gradient text-white shadow-sm'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <ImagePlus className="h-4 w-4" />
            <span>{t('صور متعددة إلى PDF', 'Images to PDF')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('pdf-to-images');
              setErrorMsg(null);
            }}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 text-xs font-bold transition-colors ${
              activeTab === 'pdf-to-images'
                ? 'brand-gradient text-white shadow-sm'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <FileImage className="h-4 w-4" />
            <span>{t('تحويل PDF إلى JPG / PNG', 'PDF to JPG / PNG')}</span>
          </button>
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          {t(
            'معالجة محلية 100% داخل متصفحك — دون رفع أي صورة أو مستند لخادم خارجي.',
            '100% local in-browser conversion — zero server uploads.'
          )}
        </p>
      </div>

      {/* Feedback Alerts */}
      {errorMsg && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs leading-relaxed text-red-400"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusBanner && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs leading-relaxed text-emerald-400">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-bold">{statusBanner.title}</p>
            <p className="mt-0.5 opacity-90">{statusBanner.detail}</p>
          </div>
        </div>
      )}

      {/* ==================== TAB 1: MULTIPLE IMAGES -> SINGLE PDF ==================== */}
      {activeTab === 'images-to-pdf' ? (
        <div className="mt-5 space-y-5">
          {/* Upload & Sample Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <UploadSourceMenu
                multiple
                onFilesSelected={(files) => void ingestImageFiles(files)}
                onTriggerDropHint={() => imgDropZoneRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                onError={(msg) => setErrorMsg(msg)}
                primaryLabelAr={imageItems.length === 0 ? 'اختيار صور من الجهاز' : 'إضافة صور أخرى'}
                primaryLabelEn={imageItems.length === 0 ? 'Choose Images' : 'Add More Images'}
              />

              <button
                type="button"
                disabled={isLoadingImages}
                onClick={() => void handleLoadSampleImages()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
              >
                {isLoadingImages ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileImage className="h-4 w-4 text-[var(--accent-text)]" />}
                <span>{t('تحميل 3 صور للتجربة', 'Load 3 Sample Images')}</span>
              </button>
            </div>

            {imageItems.length > 0 && (
              <button
                type="button"
                onClick={handleClearImageQueue}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t('إفراغ القائمة', 'Clear Queue')}</span>
              </button>
            )}
          </div>

          {/* Empty Dropzone or Image Grid + Settings */}
          {imageItems.length === 0 ? (
            <div
              ref={imgDropZoneRef}
              onDragOver={(e) => {
                e.preventDefault();
                setIsImgDragOver(true);
              }}
              onDragLeave={() => setIsImgDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsImgDragOver(false);
                const dropped = Array.from(e.dataTransfer.files);
                if (dropped.length > 0) void ingestImageFiles(dropped);
              }}
              className={`flex min-h-[280px] flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
                isImgDragOver
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)]'
              }`}
            >
              <ImagePlus className="h-12 w-12 text-[var(--accent-text)]" />
              <h2 className="mt-4 text-lg font-bold text-[var(--text-primary)]">
                {t('اسحب صورك هنا لتحويلها إلى ملف PDF واحد مرتب', 'Drag Images Here to Combine into One PDF')}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
                {t(
                  'يدعم PNG وJPG وWebP وBMP وGIF وSVG. رتّب الصور بالسحب والإفلات، واختر مقاس الورق (A4، Letter، A5 أو مطابق لأبعاد الصورة)، والاتجاه، والهوامش، وملاءمة الصفحة قبل التصدير.',
                  'Supports PNG, JPG, WebP, BMP, GIF, and SVG. Reorder photos with drag-and-drop and customize page size, orientation, margins, and image fit.'
                )}
              </p>
            </div>
          ) : (
            <div
              ref={imgDropZoneRef}
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes('Files')) {
                  e.preventDefault();
                  setIsImgDragOver(true);
                }
              }}
              onDragLeave={() => setIsImgDragOver(false)}
              onDrop={(e) => {
                if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                  e.preventDefault();
                  setIsImgDragOver(false);
                  void ingestImageFiles(Array.from(e.dataTransfer.files));
                }
              }}
              className="space-y-5"
            >
              {/* Sortable Image Preview Cards */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">
                    {t(
                      'اسحب بطاقات الصور لإعادة ترتيب صفحات ملف PDF الناتج، أو استخدم أسهم الترتيب أسفل كل صورة.',
                      'Drag and drop cards to reorder PDF pages, or use the step arrows below each card.'
                    )}
                  </p>
                  <span className="font-mono-tabular text-xs font-bold text-[var(--text-primary)]">
                    {t(`${imageItems.length} صفحة/صورة`, `${imageItems.length} page(s)`)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {imageItems.map((item, idx) => {
                    const isDropTarget = dropTargetImgIdx === idx && draggedImgIdx !== idx;
                    return (
                      <div
                        key={item.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggedImgIdx(idx);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', String(idx));
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (draggedImgIdx !== null && dropTargetImgIdx !== idx) {
                            setDropTargetImgIdx(idx);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (draggedImgIdx !== null && draggedImgIdx !== idx) {
                            setImageItems((prev) => reorderImageToPdfItems(prev, draggedImgIdx, idx));
                          }
                          setDraggedImgIdx(null);
                          setDropTargetImgIdx(null);
                        }}
                        onDragEnd={() => {
                          setDraggedImgIdx(null);
                          setDropTargetImgIdx(null);
                        }}
                        className={`flex flex-col rounded-xl border bg-[var(--bg-surface)] p-2.5 transition-all ${
                          isDropTarget
                            ? 'border-2 border-dashed border-[var(--btn-primary)] scale-[1.02]'
                            : 'border-[var(--border-subtle)] hover:border-[var(--text-secondary)]'
                        }`}
                      >
                        <div className="mb-2 flex items-center justify-between text-xs">
                          <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                            #{idx + 1}
                          </span>
                          <span
                            title={t('اسحب للترتيب', 'Drag to reorder')}
                            className="cursor-grab text-[var(--text-secondary)] active:cursor-grabbing"
                          >
                            <GripVertical className="h-4 w-4" />
                          </span>
                        </div>

                        <div className="flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[#141418] p-1.5">
                          <img
                            src={item.previewUrl}
                            alt={item.fileName}
                            draggable={false}
                            className="max-h-full max-w-full rounded object-contain select-none"
                          />
                        </div>

                        <p className="mt-2 truncate text-[11px] font-semibold text-[var(--text-primary)]" title={item.fileName}>
                          {item.fileName}
                        </p>
                        <p className="font-mono-tabular text-[10px] text-[var(--text-secondary)]">
                          {item.widthPx}×{item.heightPx} px · {formatBytes(item.fileSizeBytes)}
                        </p>

                        <div className="mt-2 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2">
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => setImageItems((prev) => reorderImageToPdfItems(prev, idx, idx - 1))}
                              aria-label={t('نقل للخلف', 'Move earlier')}
                              className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] disabled:opacity-30"
                            >
                              <PrevIcon className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === imageItems.length - 1}
                              onClick={() => setImageItems((prev) => reorderImageToPdfItems(prev, idx, idx + 1))}
                              aria-label={t('نقل للأمام', 'Move later')}
                              className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] disabled:opacity-30"
                            >
                              <NextIcon className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveImageItem(item.id)}
                            aria-label={t('حذف الصورة', 'Remove image')}
                            className="rounded p-1 text-[var(--text-secondary)] hover:bg-red-500/15 hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* PDF Page Layout & Export Controls */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 md:p-5 space-y-4">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {t('إعدادات صفحة PDF وتنسيق الصور', 'PDF Page Layout & Fit Settings')}
                </h3>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label htmlFor="img2pdf-pagesize" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                      {t('حجم الصفحة', 'Page Size')}
                    </label>
                    <select
                      id="img2pdf-pagesize"
                      value={pageSize}
                      onChange={(e) => setPageSize(e.target.value as PdfPageSizePreset)}
                      className="min-h-[40px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
                    >
                      <option value="a4">{t('A4 قياسي (210×297 mm)', 'A4 Standard (210×297 mm)')}</option>
                      <option value="letter">{t('US Letter (8.5×11 in)', 'US Letter (8.5×11 in)')}</option>
                      <option value="a5">{t('A5 مدمج (148×210 mm)', 'A5 Compact (148×210 mm)')}</option>
                      <option value="fit-image">{t('مطابق لأبعاد كل صورة', 'Fit to Each Image')}</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="img2pdf-orientation" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                      {t('اتجاه الصفحة', 'Orientation')}
                    </label>
                    <select
                      id="img2pdf-orientation"
                      disabled={pageSize === 'fit-image'}
                      value={orientation}
                      onChange={(e) => setOrientation(e.target.value as PdfPageOrientation)}
                      className="min-h-[40px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] disabled:opacity-50"
                    >
                      <option value="auto">{t('تلقائي حسب اتجاه كل صورة', 'Auto (Match Image Aspect)')}</option>
                      <option value="portrait">{t('عمودي (Portrait)', 'Portrait')}</option>
                      <option value="landscape">{t('أفقي (Landscape)', 'Landscape')}</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="img2pdf-margin" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                      {t('الهوامش البيضاء', 'Margins')}
                    </label>
                    <select
                      id="img2pdf-margin"
                      disabled={pageSize === 'fit-image'}
                      value={margin}
                      onChange={(e) => setMargin(e.target.value as PdfMarginPreset)}
                      className="min-h-[40px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] disabled:opacity-50"
                    >
                      <option value="none">{t('بدون هوامش (0 mm)', 'No Margins (Full Bleed)')}</option>
                      <option value="narrow">{t('هامش ضيق (6 mm)', 'Narrow (6 mm)')}</option>
                      <option value="normal">{t('هامش عادي (12 mm)', 'Normal (12 mm)')}</option>
                      <option value="wide">{t('هامش واسع (19 mm)', 'Wide (19 mm)')}</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="img2pdf-fit" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                      {t('ملاءمة الصورة في الصفحة', 'Image Placement')}
                    </label>
                    <select
                      id="img2pdf-fit"
                      disabled={pageSize === 'fit-image'}
                      value={fitMode}
                      onChange={(e) => setFitMode(e.target.value as PdfImageFitMode)}
                      className="min-h-[40px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] disabled:opacity-50"
                    >
                      <option value="contain">{t('ملاءمة كاملة دون قص (Contain)', 'Contain (Fit Inside Margins)')}</option>
                      <option value="cover">{t('ملء إطار الصفحة كاملًا (Cover)', 'Cover (Fill Frame & Crop Overflow)')}</option>
                      <option value="original">{t('الحجم النسبي الأصلي (Original)', 'Original Scale (96 DPI to PDF pt)')}</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-end justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
                  <div className="min-w-[240px] flex-1">
                    <label htmlFor="img2pdf-filename" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                      {t('اسم ملف PDF الناتج', 'Output PDF Filename')}
                    </label>
                    <input
                      id="img2pdf-filename"
                      type="text"
                      dir="ltr"
                      value={pdfOutputName}
                      onChange={(e) => setPdfOutputName(e.target.value)}
                      className="min-h-[42px] w-full max-w-md rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 font-mono-tabular text-xs text-[var(--text-primary)]"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={isBuildingPdf || imageItems.length === 0}
                    onClick={() => void handleBuildImagesToPdf()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg brand-gradient px-6 text-sm font-bold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
                  >
                    {isBuildingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                    <span>
                      {t(`إنشاء وتنزيل PDF (${imageItems.length} صفحة)`, `Build & Download PDF (${imageItems.length} Pages)`)}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ==================== TAB 2: PDF -> JPG / PNG IMAGES ==================== */
        <div className="mt-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isLoadingPdf}
                onClick={() => pdfInputRef.current?.click()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg brand-gradient px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
              >
                {isLoadingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                <span>
                  {pdfPages.length === 0
                    ? t('اختر ملف PDF من جهازك', 'Choose PDF File')
                    : t('استبدال ملف PDF', 'Choose Another PDF')}
                </span>
              </button>

              <button
                type="button"
                disabled={isLoadingPdf}
                onClick={() => void handleLoadSamplePdf()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
              >
                <FileText className="h-4 w-4 text-[var(--accent-text)]" />
                <span>{t('تحميل ملف PDF نموذجي (4 صفحات)', 'Load Sample 4-Page PDF')}</span>
              </button>
            </div>

            {pdfSourceName && (
              <span className="font-mono-tabular text-xs font-semibold text-[var(--text-secondary)]">
                {pdfSourceName} · {t(`${pdfPages.length} صفحة`, `${pdfPages.length} page(s)`)}
              </span>
            )}
          </div>

          {pdfPages.length === 0 ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsPdfDragOver(true);
              }}
              onDragLeave={() => setIsPdfDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsPdfDragOver(false);
                const dropped = Array.from(e.dataTransfer.files);
                if (dropped[0]) void ingestPdfForExport(dropped[0]);
              }}
              className={`flex min-h-[280px] flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
                isPdfDragOver
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)]'
              }`}
            >
              <FileImage className="h-12 w-12 text-[var(--accent-text)]" />
              <h2 className="mt-4 text-lg font-bold text-[var(--text-primary)]">
                {t('اسحب وأفلت ملف PDF لتحويل صفحاته إلى صور JPG أو PNG', 'Drag & Drop a PDF to Export Pages as JPG or PNG')}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
                {t(
                  'عاين مصغرات الصفحات، واختر كل الصفحات أو صفحات محددة فقط، وحدد دقة التصيير (72 / 150 / 300 DPI)، ثم نزّل كل صورة بمفردها أو جميعًا في ملف ZIP.',
                  'Preview visual thumbnails, convert all or specific pages, choose 72 / 150 / 300 DPI resolution, and download individual images or one bundled ZIP.'
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Page Selector Thumbnails */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPageFilterMode('all');
                        setCheckedPages(new Set(pdfPages.map((_, i) => i)));
                      }}
                      className={`min-h-[34px] rounded-lg px-3 text-xs font-bold ${
                        pageFilterMode === 'all'
                          ? 'brand-gradient text-white'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      }`}
                    >
                      {t(`كل الصفحات (${pdfPages.length})`, `All Pages (${pdfPages.length})`)}
                    </button>

                    <button
                      type="button"
                      onClick={() => setPageFilterMode('selected')}
                      className={`min-h-[34px] rounded-lg px-3 text-xs font-bold ${
                        pageFilterMode === 'selected'
                          ? 'brand-gradient text-white'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      }`}
                    >
                      {t(`الصفحات المحددة (${checkedPages.size})`, `Checked Only (${checkedPages.size})`)}
                    </button>

                    <button
                      type="button"
                      onClick={() => setPageFilterMode('range')}
                      className={`min-h-[34px] rounded-lg px-3 text-xs font-bold ${
                        pageFilterMode === 'range'
                          ? 'brand-gradient text-white'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      }`}
                    >
                      {t('نطاق صفحات محدد', 'Page Range')}
                    </button>
                  </div>

                  {pageFilterMode === 'range' && (
                    <div className="flex items-center gap-2">
                      <label htmlFor="pdf2img-range" className="text-xs font-semibold text-[var(--text-secondary)]">
                        {t('النطاق:', 'Range:')}
                      </label>
                      <input
                        id="pdf2img-range"
                        type="text"
                        dir="ltr"
                        value={rangeExpr}
                        onChange={(e) => setRangeExpr(e.target.value)}
                        placeholder="1, 3-4"
                        className="min-h-[34px] w-36 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono-tabular text-xs text-[var(--text-primary)]"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                  {pdfPages.map((pg, idx) => {
                    const isChecked =
                      pageFilterMode === 'all' ? true : checkedPages.has(idx);
                    const thumbUrl = pdfThumbs[idx];
                    return (
                      <button
                        key={pg.id}
                        type="button"
                        onClick={() => toggleCheckedPage(idx)}
                        className={`flex flex-col rounded-xl border bg-[var(--bg-surface)] p-2 text-start transition-all ${
                          isChecked && pageFilterMode === 'selected'
                            ? 'border-[var(--btn-primary)] ring-2 ring-[var(--btn-primary)]/35'
                            : 'border-[var(--border-subtle)] hover:border-[var(--text-secondary)]'
                        }`}
                      >
                        <div className="mb-1.5 flex w-full items-center justify-between text-xs font-bold">
                          <span className="font-mono-tabular text-[var(--text-primary)]">#{idx + 1}</span>
                          {checkedPages.has(idx) ? (
                            <CheckSquare className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                          ) : (
                            <Square className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                          )}
                        </div>
                        <div className="flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded border border-[var(--border-subtle)] bg-[#141418] p-1">
                          {thumbUrl ? (
                            <img src={thumbUrl} alt={`Page ${idx + 1}`} className="max-h-full max-w-full object-contain" />
                          ) : (
                            <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-text)]" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Raster Export Controls (Format, Quality, DPI) */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 md:p-5 space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <label htmlFor="pdf2img-format" className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]">
                      {t('صيغة الصور الناتجة', 'Output Image Format')}
                    </label>
                    <select
                      id="pdf2img-format"
                      value={exportFormat}
                      onChange={(e) => setExportFormat(e.target.value as PdfImageExportFormat)}
                      className="min-h-[40px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
                    >
                      <option value="jpeg">{t('JPG (مضغوط وخفيف للمشاركة)', 'JPG (Compact Photo Format)')}</option>
                      <option value="png">{t('PNG (بدون فقد جودة — حاد للنصوص)', 'PNG (Lossless Sharp Text)')}</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="pdf2img-dpi" className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]">
                      {t('الدقة (DPI)', 'Render Resolution (DPI)')}
                    </label>
                    <select
                      id="pdf2img-dpi"
                      value={exportDpi}
                      onChange={(e) => setExportDpi(Number(e.target.value) as PdfExportDpi)}
                      className="min-h-[40px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
                    >
                      <option value={72}>{t('72 DPI (معاينة سريعة للويب)', '72 DPI (Fast Screen / Web)')}</option>
                      <option value={150}>{t('150 DPI (قياسي واضح للمستندات)', '150 DPI (Standard Crisp Docs)')}</option>
                      <option value={300}>{t('300 DPI (دقة عالية للطباعة)', '300 DPI (High Print Detail)')}</option>
                    </select>
                    {estimatedFirstPagePx && (
                      <p className="mt-1 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                        {t(
                          `أبعاد الصفحة الأولى التقريبية: ${estimatedFirstPagePx.widthPx}×${estimatedFirstPagePx.heightPx} px`,
                          `Page 1 output: ~${estimatedFirstPagePx.widthPx}×${estimatedFirstPagePx.heightPx} px`
                        )}
                      </p>
                    )}
                  </div>

                  {exportFormat === 'jpeg' ? (
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
                        <label htmlFor="pdf2img-quality">{t('جودة ضغط JPG', 'JPG Quality')}</label>
                        <span className="font-mono-tabular text-[var(--accent-text)]">
                          {Math.round(jpgQuality * 100)}%
                        </span>
                      </div>
                      <input
                        id="pdf2img-quality"
                        type="range"
                        min={0.65}
                        max={1}
                        step={0.05}
                        value={jpgQuality}
                        onChange={(e) => setJpgQuality(Number(e.target.value))}
                        className="mt-2 w-full accent-[var(--btn-primary)]"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center text-xs text-[var(--text-secondary)]">
                      {t(
                        'صيغة PNG تحفظ تفاصيل الحروف والجداول دون تشويش ضغط JPG.',
                        'PNG export saves sharp text and line art without JPEG compression artifacts.'
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                  <button
                    type="button"
                    disabled={isRasterizing}
                    onClick={() => void handleConvertPdfPagesToImages()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg brand-gradient px-6 text-sm font-bold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
                  >
                    {isRasterizing ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileImage className="h-4 w-4" />}
                    <span>
                      {isRasterizing && rasterProgress
                        ? t(
                            `جارٍ التحويل (${rasterProgress.done}/${rasterProgress.total})...`,
                            `Converting (${rasterProgress.done}/${rasterProgress.total})...`
                          )
                        : t(`تحويل إلى ${exportFormat.toUpperCase()} الآن`, `Convert to ${exportFormat.toUpperCase()}`)}
                    </span>
                  </button>

                  {renderedImages.length > 0 && (
                    <button
                      type="button"
                      onClick={handleDownloadAllImagesZip}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-5 text-xs font-bold text-emerald-400 hover:bg-emerald-500/25"
                    >
                      <Archive className="h-4 w-4" />
                      <span>
                        {t(
                          `تنزيل جميع الصور في ملف ZIP (${renderedImages.length})`,
                          `Download All as ZIP (${renderedImages.length})`
                        )}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Exported Images Gallery */}
              {renderedImages.length > 0 && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                  <h3 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
                    {t('الصور الجاهزة للتنزيل', 'Converted Page Images Ready')}
                  </h3>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                    {renderedImages.map((img) => (
                      <div
                        key={img.pageIndex}
                        className="flex flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                      >
                        <div className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[#141418] p-1.5">
                          <img
                            src={img.previewUrl}
                            alt={img.fileName}
                            className="max-h-full max-w-full rounded object-contain"
                          />
                        </div>
                        <p className="mt-2 truncate font-mono-tabular text-xs font-bold text-[var(--text-primary)]" title={img.fileName}>
                          {img.fileName}
                        </p>
                        <p className="mt-0.5 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                          {img.widthPx}×{img.heightPx} px · {formatBytes(img.bytes.byteLength)}
                        </p>
                        <button
                          type="button"
                          onClick={() => triggerBytesDownload(img.bytes, img.mimeType, img.fileName)}
                          className="mt-3 inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-bold text-[var(--accent-text)] hover:border-[var(--btn-primary)] hover:bg-[var(--bg-elevated)]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{t(`تنزيل ${exportFormat.toUpperCase()}`, `Download ${exportFormat.toUpperCase()}`)}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
