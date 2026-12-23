import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Crop,
  Download,
  FileCheck2,
  FileText,
  Hash,
  Layers,
  Loader2,
  Minimize2,
  ShieldCheck,
  Sparkles,
  Stamp,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes } from '../../lib/imageEngine.ts';
import { buildZipBlob, type ZipEntryInput } from '../../lib/zipArchive.ts';
import { consumeWorkflowHandoff, uint8ArrayToPdfFile } from '../../lib/workflowHandoff.ts';
import { WorkflowHandoffBar } from './WorkflowHandoffBar.tsx';
import { runPdfCompressionAndOrganizeBrowser } from '../../lib/pdfOptimizeBrowser.ts';
import {
  detectBlankPageNumbers,
  loadPdfResilient,
  mmToPdfPoints,
  type PdfCompressionLevel,
  type PdfOptimizationReport,
  type PdfStampPosition,
} from '../../lib/pdfOptimizeEngine.ts';
import { normalizeBrowserImageForPdf } from '../../lib/pdfToImagesBrowser.ts';
import { renderPdfThumbnails } from '../../lib/pdfThumbnails.ts';

export type PdfOptimizeWorkbenchTab = 'compress' | 'stamp-crop';

interface PdfOptimizeWorkbenchProps {
  initialTab?: PdfOptimizeWorkbenchTab;
}

const MAX_PDF_FILE_BYTES = 100 * 1024 * 1024;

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

/**
 * Generates a realistic 4-page PDF with embedded studio image + form field + blank page 3
 * so users can immediately test compression savings, blank-page detection, flattening,
 * numbering, Arabic/English watermarks, and margin cropping.
 */
async function generateSampleOptimizePdf(): Promise<File> {
  const doc = await PDFDocument.create();
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);

  // Create a sample high-res bitmap canvas -> PNG to embed inside Page 1 & Page 2
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 680;
  const ctx = canvas.getContext('2d');
  let embeddedPng: Awaited<ReturnType<PDFDocument['embedPng']>> | null = null;
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 1000, 680);
    grad.addColorStop(0, '#1E1B4B');
    grad.addColorStop(0.55, '#7C3AED');
    grad.addColorStop(1, '#C209C1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1000, 680);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(760, 200, 140, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText('IMAGE SOLUTIONS REPORT', 70, 140);
    ctx.font = '24px sans-serif';
    ctx.fillText('Embedded Raster Graphic for Real Compression Testing', 70, 200);
    // Add subtle deterministic texture so PNG isn't trivial 1KB flat color
    for (let y = 260; y < 620; y += 6) {
      ctx.fillStyle = `rgba(255,255,255,${((y % 18) + 4) / 140})`;
      ctx.fillRect(70, y, 860, 3);
    }
    const pngBlob = await new Promise<Blob | null>((r) => canvas.toBlob((b) => r(b), 'image/png'));
    if (pngBlob) {
      embeddedPng = await doc.embedPng(new Uint8Array(await pngBlob.arrayBuffer()));
    }
  }

  // Page 1: Cover + Embedded Artwork + Generous Margins
  const p1 = doc.addPage([595.28, 841.89]);
  p1.drawText('STAGE P-3 OPTIMIZE & ORGANIZE SAMPLE (PAGE 1)', {
    x: 64,
    y: 770,
    size: 14,
    font: fontBold,
    color: rgb(0.2, 0.1, 0.35),
  });
  if (embeddedPng) {
    p1.drawImage(embeddedPng, { x: 64, y: 390, width: 467, height: 317 });
  }
  p1.drawText('Generous 64pt margins can be trimmed cleanly with Margin Crop.', {
    x: 64,
    y: 340,
    size: 11,
    font: fontRegular,
    color: rgb(0.25, 0.25, 0.3),
  });

  // Page 2: Interactive Form Fields + Content
  const p2 = doc.addPage([595.28, 841.89]);
  p2.drawText('PAGE 2 - INTERACTIVE APPROVAL FORM', {
    x: 64,
    y: 770,
    size: 14,
    font: fontBold,
    color: rgb(0.1, 0.3, 0.5),
  });
  p2.drawText('Toggle "Flatten Form Fields" to bake this field into static content:', {
    x: 64,
    y: 735,
    size: 11,
    font: fontRegular,
  });
  const form = doc.getForm();
  const f1 = form.createTextField('reviewer.name');
  f1.setText('Mady Studio QA Approved');
  f1.addToPage(p2, { x: 64, y: 675, width: 280, height: 34 });

  // Page 3: Intentionally Blank Page (detectable by P-3 Blank Page Cleaner)
  doc.addPage([595.28, 841.89]);

  // Page 4: Summary Sheet
  const p4 = doc.addPage([595.28, 841.89]);
  p4.drawText('PAGE 4 - FINAL SUMMARY (AFTER BLANK PAGE 3)', {
    x: 64,
    y: 770,
    size: 14,
    font: fontBold,
    color: rgb(0.05, 0.45, 0.35),
  });
  p4.drawRectangle({
    x: 64,
    y: 440,
    width: 467,
    height: 260,
    borderWidth: 2,
    borderColor: rgb(0.05, 0.45, 0.35),
    color: rgb(0.95, 0.99, 0.97),
  });
  p4.drawText('Try adding page numbers, Arabic watermark, and margin trim!', {
    x: 92,
    y: 570,
    size: 12,
    font: fontBold,
    color: rgb(0.05, 0.45, 0.35),
  });

  const saved = await doc.save({ useObjectStreams: false });
  return new File([new Uint8Array(saved)], 'sample-optimize-report.pdf', {
    type: 'application/pdf',
  });
}

export function PdfOptimizeWorkbench({ initialTab = 'compress' }: PdfOptimizeWorkbenchProps) {
  const { t } = useApp();

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const wmImageInputRef = useRef<HTMLInputElement>(null);
  const thumbAbortRef = useRef<AbortController | null>(null);

  const [activeTab, setActiveTab] = useState<PdfOptimizeWorkbenchTab>(initialTab);
  const [sourceFileName, setSourceFileName] = useState('');
  const [sourceBytes, setSourceBytes] = useState<Uint8Array | null>(null);
  const [sourcePageCount, setSourcePageCount] = useState(0);
  const [detectedBlankPages, setDetectedBlankPages] = useState<number[]>([]);
  const [detectedFormFields, setDetectedFormFields] = useState(0);
  const [wasRepairedOnLoad, setWasRepairedOnLoad] = useState(false);
  const [thumbs, setThumbs] = useState<Record<number, string>>({});

  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressNote, setProgressNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Result state
  const [outputBytes, setOutputBytes] = useState<Uint8Array | null>(null);
  const [outputReport, setOutputReport] = useState<PdfOptimizationReport | null>(null);
  const [usedRasterPass, setUsedRasterPass] = useState(false);
  const [outputThumbs, setOutputThumbs] = useState<Record<number, string>>({});

  // ---------------- BATCH MULTI-PDF QUEUE ----------------
  type BatchPdfItem = {
    id: string;
    file: File;
    status: 'pending' | 'processing' | 'done' | 'error';
    progress: number;
    outputBytes?: Uint8Array;
    outputSize?: number;
    error?: string;
  };
  const [batchItems, setBatchItems] = useState<BatchPdfItem[]>([]);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [isBatchZipping, setIsBatchZipping] = useState(false);

  // ---------------- COMPRESSION & CLEANUP CONTROLS ----------------
  const [compressionLevel, setCompressionLevel] = useState<PdfCompressionLevel>('structural');
  const [removeBlankPages, setRemoveBlankPages] = useState(true);
  const [flattenForms, setFlattenForms] = useState(true);
  const [repairStructure, setRepairStructure] = useState(true);

  // ---------------- PAGE NUMBERS ----------------
  const [numEnabled, setNumEnabled] = useState(initialTab === 'stamp-crop');
  const [numPosition, setNumPosition] = useState<PdfStampPosition>('bottom-center');
  const [numTemplate, setNumTemplate] = useState('صفحة {n} من {total}');
  const [numStartPage, setNumStartPage] = useState(1);
  const [numFontSize, setNumFontSize] = useState(11);
  const [numColor, setNumColor] = useState('#18181B');

  // ---------------- HEADER & FOOTER ----------------
  const [hfEnabled, setHfEnabled] = useState(false);
  const [headerText, setHeaderText] = useState('مستند صادر عبر Image Solutions');
  const [footerText, setFooterText] = useState('نسخة رسمية للمراجعة');
  const [hfFontSize, setHfFontSize] = useState(10);
  const [hfColor, setHfColor] = useState('#3F3F46');

  // ---------------- WATERMARK (TEXT OR IMAGE) ----------------
  const [wmEnabled, setWmEnabled] = useState(initialTab === 'stamp-crop');
  const [wmKind, setWmKind] = useState<'text' | 'image'>('text');
  const [wmText, setWmText] = useState('سري - للمراجعة');
  const [wmFontSize, setWmFontSize] = useState(34);
  const [wmColor, setWmColor] = useState('#C209C1');
  const [wmOpacity, setWmOpacity] = useState(0.24);
  const [wmAngle, setWmAngle] = useState(-35);
  const [wmTiled, setWmTiled] = useState(false);
  const [wmImageName, setWmImageName] = useState('');
  const [wmImageBytes, setWmImageBytes] = useState<Uint8Array | undefined>(undefined);
  const [wmImageMime, setWmImageMime] = useState<'image/png' | 'image/jpeg'>('image/png');
  const [wmImageFraction, setWmImageFraction] = useState(0.38);

  // ---------------- MARGIN CROP (MM) ----------------
  const [cropTopMm, setCropTopMm] = useState(0);
  const [cropRightMm, setCropRightMm] = useState(0);
  const [cropBottomMm, setCropBottomMm] = useState(0);
  const [cropLeftMm, setCropLeftMm] = useState(0);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    return () => {
      thumbAbortRef.current?.abort();
    };
  }, []);

  const loadPdfFile = useCallback(
    async (file: File) => {
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        setErrorMsg(t('يرجى اختيار ملف PDF صالح.', 'Please select a valid .pdf file.'));
        return;
      }
      if (file.size > MAX_PDF_FILE_BYTES) {
        setErrorMsg(
          t(
            `الملف «${file.name}» يتجاوز الحد الأقصى 100 ميجابايت.`,
            `File "${file.name}" exceeds the 100 MB per-file limit.`
          )
        );
        return;
      }

      thumbAbortRef.current?.abort();
      setErrorMsg(null);
      setOutputBytes(null);
      setOutputReport(null);
      setOutputThumbs({});
      setThumbs({});
      setIsLoadingFile(true);

      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const { doc, repairedModeUsed } = await loadPdfResilient(bytes, true);
        const pageCount = doc.getPageCount();
        if (pageCount === 0) {
          throw new Error(t('ملف PDF فارغ من الصفحات.', 'PDF has zero pages.'));
        }
        const blanks = detectBlankPageNumbers(doc);
        let formCount = 0;
        try {
          formCount = doc.getForm().getFields().length;
        } catch {
          formCount = 0;
        }

        setSourceFileName(file.name);
        setSourceBytes(bytes);
        setSourcePageCount(pageCount);
        setDetectedBlankPages(blanks);
        setDetectedFormFields(formCount);
        setWasRepairedOnLoad(repairedModeUsed);

        const ctrl = new AbortController();
        thumbAbortRef.current = ctrl;
        void renderPdfThumbnails(bytes, {
          targetWidthPx: 200,
          signal: ctrl.signal,
          onPageRendered: (idx, url) => {
            setThumbs((prev) => ({ ...prev, [idx]: url }));
          },
        }).catch(() => {});
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : t('تعذر قراءة ملف PDF.', 'Could not read PDF file.')
        );
      } finally {
        setIsLoadingFile(false);
      }
    },
    [t]
  );

  useEffect(() => {
    const workflow = consumeWorkflowHandoff('pdf', 'compress-pdf');
    if (workflow?.files[0]) {
      void loadPdfFile(workflow.files[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLoadSamplePdf = async () => {
    setErrorMsg(null);
    setIsLoadingFile(true);
    try {
      const sample = await generateSampleOptimizePdf();
      await loadPdfFile(sample);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sample PDF generation failed');
      setIsLoadingFile(false);
    }
  };

  const handleWatermarkImagePick = async (file: File) => {
    setErrorMsg(null);
    try {
      const norm = await normalizeBrowserImageForPdf(file, 'wm');
      URL.revokeObjectURL(norm.previewUrl);
      setWmImageBytes(norm.bytes);
      setWmImageMime(norm.mimeType);
      setWmImageName(file.name);
      setWmKind('image');
      setWmEnabled(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t('تعذر قراءة صورة العلامة المائية.', 'Failed reading watermark image.')
      );
    }
  };

  const applyMarginPresetMm = (mm: number) => {
    setCropTopMm(mm);
    setCropRightMm(mm);
    setCropBottomMm(mm);
    setCropLeftMm(mm);
  };

  const handleRunOptimize = async () => {
    if (!sourceBytes || isProcessing) return;
    setErrorMsg(null);
    setIsProcessing(true);
    setProgressNote(t('جارٍ التحضير...', 'Preparing...'));
    setOutputThumbs({});

    try {
      const result = await runPdfCompressionAndOrganizeBrowser({
        sourceBytes,
        baseName: sourceFileName || 'document.pdf',
        compressionLevel,
        optimizeOptions: {
          removeBlankPages,
          flattenForms,
          repairStructure,
          marginCrop: {
            topPt: mmToPdfPoints(cropTopMm),
            rightPt: mmToPdfPoints(cropRightMm),
            bottomPt: mmToPdfPoints(cropBottomMm),
            leftPt: mmToPdfPoints(cropLeftMm),
          },
          pageNumbers: {
            enabled: numEnabled,
            position: numPosition,
            template: numTemplate,
            startPage: numStartPage,
            fontSize: numFontSize,
            colorHex: numColor,
          },
          headerFooter: {
            enabled: hfEnabled,
            headerText,
            footerText,
            fontSize: hfFontSize,
            colorHex: hfColor,
          },
          watermark: {
            enabled: wmEnabled,
            kind: wmKind,
            text: wmText,
            fontSize: wmFontSize,
            colorHex: wmColor,
            opacity: wmOpacity,
            angleDeg: wmAngle,
            tiled: wmTiled,
            imageBytes: wmImageBytes,
            imageMimeType: wmImageMime,
            imageWidthFraction: wmImageFraction,
          },
        },
        onPhase: (ar, en) => setProgressNote(t(ar, en)),
      });

      setOutputBytes(result.bytes);
      setOutputReport(result.report);
      setUsedRasterPass(result.usedRasterRecompression);

      const ctrl = new AbortController();
      void renderPdfThumbnails(result.bytes, {
        targetWidthPx: 200,
        signal: ctrl.signal,
        onPageRendered: (idx, url) => {
          setOutputThumbs((prev) => ({ ...prev, [idx]: url }));
        },
      }).catch(() => {});
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t('حدث خطأ أثناء معالجة PDF.', 'Failed optimizing PDF.')
      );
    } finally {
      setIsProcessing(false);
      setProgressNote(null);
    }
  };

  const buildOutputDownloadName = () => {
    const base = (sourceFileName || 'document.pdf').replace(/\.pdf$/i, '');
    return `${base}-optimized.pdf`;
  };

  const handleAddMultiplePdfs = useCallback(
    (files: File[]) => {
      const pdfs = files.filter(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
      );
      if (pdfs.length === 0) {
        setErrorMsg(t('يرجى اختيار ملفات PDF صالحة.', 'Please select valid .pdf files.'));
        return;
      }
      if (pdfs.length === 1 && batchItems.length === 0) {
        void loadPdfFile(pdfs[0]);
        return;
      }
      setErrorMsg(null);
      const next: BatchPdfItem[] = pdfs.map((file, idx) => ({
        id: `pdf-batch-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        status: 'pending',
        progress: 0,
      }));
      setBatchItems((prev) => [...prev, ...next]);
    },
    [batchItems.length, loadPdfFile, t]
  );

  const handleRunBatchCompress = async () => {
    if (isBatchRunning || batchItems.length === 0) return;
    setIsBatchRunning(true);
    setErrorMsg(null);
    for (const item of batchItems) {
      if (item.status === 'done') continue;
      setBatchItems((prev) =>
        prev.map((row) => (row.id === item.id ? { ...row, status: 'processing', progress: 25, error: undefined } : row))
      );
      try {
        const buf = await item.file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        setBatchItems((prev) =>
          prev.map((row) => (row.id === item.id ? { ...row, progress: 55 } : row))
        );
        const result = await runPdfCompressionAndOrganizeBrowser({
          sourceBytes: bytes,
          baseName: item.file.name,
          compressionLevel,
          optimizeOptions: {
            removeBlankPages,
            flattenForms,
            repairStructure,
            marginCrop: {
              topPt: mmToPdfPoints(cropTopMm),
              rightPt: mmToPdfPoints(cropRightMm),
              bottomPt: mmToPdfPoints(cropBottomMm),
              leftPt: mmToPdfPoints(cropLeftMm),
            },
            pageNumbers: {
              enabled: numEnabled,
              position: numPosition,
              template: numTemplate,
              startPage: numStartPage,
              fontSize: numFontSize,
              colorHex: numColor,
            },
            headerFooter: {
              enabled: hfEnabled,
              headerText,
              footerText,
              fontSize: hfFontSize,
              colorHex: hfColor,
            },
            watermark: {
              enabled: wmEnabled,
              kind: wmKind,
              text: wmText,
              fontSize: wmFontSize,
              colorHex: wmColor,
              opacity: wmOpacity,
              angleDeg: wmAngle,
              tiled: wmTiled,
              imageBytes: wmImageBytes,
              imageMimeType: wmImageMime,
              imageWidthFraction: wmImageFraction,
            },
          },
        });
        setBatchItems((prev) =>
          prev.map((row) =>
            row.id === item.id
              ? { ...row, status: 'done', progress: 100, outputBytes: result.bytes, outputSize: result.bytes.byteLength }
              : row
          )
        );
      } catch (err) {
        setBatchItems((prev) =>
          prev.map((row) =>
            row.id === item.id
              ? {
                  ...row,
                  status: 'error',
                  progress: 100,
                  error: err instanceof Error ? err.message : t('فشلت المعالجة', 'Failed'),
                }
              : row
          )
        );
      }
    }
    setIsBatchRunning(false);
  };

  const handleDownloadBatchZip = () => {
    const done = batchItems.filter((item) => item.status === 'done' && item.outputBytes);
    if (done.length === 0 || isBatchZipping) return;
    setIsBatchZipping(true);
    try {
      const usedNames = new Set<string>();
      const entries: ZipEntryInput[] = done.map((item) => {
        const cleanBase = item.file.name.replace(/[/\\:*?"<>|]/g, '-');
        const safeName = cleanBase.toLowerCase().endsWith('.pdf') ? cleanBase : `${cleanBase}.pdf`;
        let finalName = safeName;
        let counter = 2;
        while (usedNames.has(finalName)) {
          finalName = safeName.replace(/\.pdf$/i, `-${counter}.pdf`);
          counter += 1;
        }
        usedNames.add(finalName);
        return { name: finalName, data: item.outputBytes! };
      });
      const blob = buildZipBlob(entries);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'image-solutions-compressed-pdfs.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } finally {
      setIsBatchZipping(false);
    }
  };

  return (
    <section
      aria-label={t('مساحة ضغط وتنظيم PDF', 'PDF Optimize & Stamp Workbench')}
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-6 shadow-sm"
    >
      <input
        ref={pdfInputRef}
        type="file"
        multiple
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length > 0) handleAddMultiplePdfs(files);
          e.target.value = '';
        }}
      />
      <input
        ref={wmImageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files[0]) void handleWatermarkImagePick(files[0]);
          e.target.value = '';
        }}
      />

      {/* Mode Switcher + Upload Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('compress')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 text-xs font-bold transition-colors ${
              activeTab === 'compress'
                ? 'brand-gradient text-white shadow-sm'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Minimize2 className="h-4 w-4" />
            <span>{t('ضغط PDF وتنظيف الصفحات', 'Compress & Clean PDF')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('stamp-crop')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 text-xs font-bold transition-colors ${
              activeTab === 'stamp-crop'
                ? 'brand-gradient text-white shadow-sm'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Stamp className="h-4 w-4" />
            <span>{t('ترقيم وعلامة مائية وقص هوامش', 'Numbers, Watermark & Crop')}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isLoadingFile}
            onClick={() => pdfInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg brand-gradient px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
          >
            {isLoadingFile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            <span>{sourceBytes ? t('اختيار ملف PDF آخر', 'Replace PDF') : t('اختر ملف PDF', 'Choose PDF')}</span>
          </button>

          <button
            type="button"
            disabled={isLoadingFile}
            onClick={() => void handleLoadSamplePdf()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
          >
            <FileText className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t('تحميل ملف PDF للتجربة (4 صفحات)', 'Load Sample 4-Page PDF')}</span>
          </button>
        </div>
      </div>

      {/* Errors */}
      {errorMsg && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs leading-relaxed text-red-400"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Multi-PDF Batch Queue Panel */}
      {batchItems.length > 0 && (
        <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {t(
                  `المعالجة الجماعية لملفات PDF (${batchItems.length} ملفات)`,
                  `Batch PDF Queue (${batchItems.length} files)`
                )}
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {t(
                  'تُعالج الملفات محلياً واحداً تلو الآخر مع الحفاظ على الأسماء الأصلية داخل ملف ZIP.',
                  'Processed locally one by one while preserving original filenames inside the ZIP.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isBatchRunning}
                onClick={() => void handleRunBatchCompress()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg brand-gradient px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {isBatchRunning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Minimize2 className="h-3.5 w-3.5" />}
                <span>{t('ضغط الكل الآن', 'Compress All')}</span>
              </button>
              {batchItems.some((item) => item.status === 'done') && (
                <button
                  type="button"
                  disabled={isBatchZipping || isBatchRunning}
                  onClick={handleDownloadBatchZip}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--btn-primary)] bg-[var(--purple-panel)]/35 px-4 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--purple-panel)] disabled:opacity-50 cursor-pointer"
                >
                  <Archive className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span>
                    {isBatchZipping
                      ? t('جارٍ التجميع...', 'Zipping...')
                      : t(
                          `تحميل الكل في ملف ZIP (${batchItems.filter((i) => i.status === 'done').length})`,
                          `Download All as ZIP (${batchItems.filter((i) => i.status === 'done').length})`
                        )}
                  </span>
                </button>
              )}
              <button
                type="button"
                disabled={isBatchRunning}
                onClick={() => setBatchItems([])}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t('تفريغ', 'Clear')}</span>
              </button>
            </div>
          </div>

          <div className="max-h-[280px] space-y-2 overflow-y-auto pe-1">
            {batchItems.map((item) => {
              const savedPct =
                item.outputSize && item.file.size > 0
                  ? Math.round(((item.file.size - item.outputSize) / item.file.size) * 100)
                  : null;
              return (
                <div
                  key={item.id}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-[var(--text-primary)] max-w-[60%]">
                      {item.file.name}
                    </span>
                    <div className="flex items-center gap-2 font-mono-tabular">
                      <span className="text-[var(--text-secondary)]">{formatBytes(item.file.size)}</span>
                      {typeof item.outputSize === 'number' && (
                        <>
                          <span>→</span>
                          <span className="font-bold text-emerald-500">{formatBytes(item.outputSize)}</span>
                          {savedPct !== null && savedPct > 0 && (
                            <span className="text-emerald-500">(-{savedPct}%)</span>
                          )}
                        </>
                      )}
                      {item.status === 'done' && item.outputBytes && (
                        <button
                          type="button"
                          onClick={() => triggerBytesDownload(item.outputBytes!, 'application/pdf', item.file.name)}
                          className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-text)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                        >
                          <Download className="h-3 w-3" />
                          <span>PDF</span>
                        </button>
                      )}
                      {item.status === 'error' && (
                        <span className="text-red-400">{item.error || t('فشل', 'Error')}</span>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                    <div
                      className={`h-full transition-all duration-300 ${
                        item.status === 'done'
                          ? 'bg-emerald-500'
                          : item.status === 'error'
                          ? 'bg-red-500'
                          : 'brand-gradient'
                      }`}
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty State */}
      {!sourceBytes ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            const dropped = Array.from(e.dataTransfer.files);
            if (dropped.length > 0) handleAddMultiplePdfs(dropped);
          }}
          className={`mt-5 flex min-h-[290px] flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
            isDragOver
              ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
              : 'border-[var(--border-subtle)] bg-[var(--bg-page)]'
          }`}
        >
          <Minimize2 className="h-12 w-12 text-[var(--accent-text)]" />
          <h2 className="mt-4 text-lg font-bold text-[var(--text-primary)]">
            {t('اسحب وأفلت ملف PDF أو عدة ملفات لضغطها وتنظيمها محليًا', 'Drag & Drop One or Multiple PDFs to Compress & Organize Locally')}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
            {t(
              'يدعم 3 مستويات للضغط مع مقارنة الحجم الفعلي قبل وبعد، وإزالة الصفحات الفارغة، وترميم البنية، وتسوية حقول النماذج، وإضافة الترقيم والرأس والتذييل والعلامة المائية النصية أو الصورية وقص الهوامش.',
              'Includes multi-level compression with honest byte comparisons, blank-page detection & cleanup, structure repair, AcroForm flattening, numbering, headers/footers, text/image watermarks, and margin cropping.'
            )}
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {/* Document Diagnostic Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                <FileCheck2 className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>{t('الملف وحجمه الأصلي', 'Source File & Size')}</span>
              </div>
              <p className="mt-1 truncate font-mono-tabular text-xs font-bold text-[var(--text-primary)]" title={sourceFileName}>
                {sourceFileName} · {formatBytes(sourceBytes.byteLength)}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                <span>{t('الصفحات الفارغة المكتشفة', 'Detected Blank Pages')}</span>
              </div>
              <p className="mt-1 font-mono-tabular text-xs font-bold text-[var(--text-primary)]">
                {detectedBlankPages.length > 0
                  ? t(
                      `${detectedBlankPages.length} صفحة فارغة (#${detectedBlankPages.join(', #')})`,
                      `${detectedBlankPages.length} blank (#${detectedBlankPages.join(', #')})`
                    )
                  : t(`لا توجد صفحات فارغة (${sourcePageCount} صفحة)`, `None across ${sourcePageCount} page(s)`)}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                <Layers className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>{t('حقول النماذج (AcroForm)', 'Interactive Form Fields')}</span>
              </div>
              <p className="mt-1 font-mono-tabular text-xs font-bold text-[var(--text-primary)]">
                {detectedFormFields > 0
                  ? t(`${detectedFormFields} حقل قابل للتسوية`, `${detectedFormFields} field(s) flattenable`)
                  : t('لا توجد حقول نماذج', '0 form fields detected')}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                <Wrench className="h-3.5 w-3.5 text-emerald-500" />
                <span>{t('سلامة بنية PDF', 'PDF Structure Status')}</span>
              </div>
              <p className="mt-1 text-xs font-bold text-[var(--text-primary)]">
                {wasRepairedOnLoad
                  ? t('تم تجاوز أخطاء طفيفة بنجاح (وضع الترميم)', 'Recovered minor corruption cleanly')
                  : t('بنية سليمة وجاهزة للمعالجة', 'Valid structure ready')}
              </p>
            </div>
          </div>

          {/* Original Page Thumbnails Strip */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span className="font-bold text-[var(--text-primary)]">
                {t(`معاينة صفحات المصدر (${sourcePageCount})`, `Source Pages Preview (${sourcePageCount})`)}
              </span>
              {detectedBlankPages.length > 0 && (
                <span className="font-semibold text-amber-500">
                  {t('ملاحظة: الصفحات المميزة بإطار أصفر مكتشفة كصفحات فارغة', 'Amber-bordered cards are detected empty pages')}
                </span>
              )}
            </div>
            <div className="flex gap-3 overflow-x-auto pb-1">
              {Array.from({ length: sourcePageCount }, (_, idx) => {
                const isBlank = detectedBlankPages.includes(idx + 1);
                return (
                  <div
                    key={idx}
                    className={`w-24 shrink-0 rounded-lg border p-1.5 ${
                      isBlank
                        ? 'border-amber-500 bg-amber-500/10'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between text-[10px] font-bold">
                      <span className="font-mono-tabular">#{idx + 1}</span>
                      {isBlank && <span className="text-amber-500">{t('فارغة', 'Blank')}</span>}
                    </div>
                    <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded bg-[#141418]">
                      {thumbs[idx] ? (
                        <img src={thumbs[idx]} alt={`Page ${idx + 1}`} className="max-h-full max-w-full object-contain" />
                      ) : (
                        <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-text)]" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Primary Settings Grid */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* 1. Compression Level & Structural Hygiene */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 space-y-4">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                  <Minimize2 className="h-4 w-4 text-[var(--accent-text)]" />
                  <span>{t('1. مستوى الضغط وتنظيف البنية', '1. Compression Level & Cleanup')}</span>
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {t(
                    'تعتمد نسبة تصغير الحجم الفعلية على طبيعة الملف (صور غير مضغوطة أم نصوص متجهة)؛ سنعرض لك الحجم الحقيقي قبل وبعد.',
                    'Actual size savings depend strictly on embedded raster images vs compact vector text—exact before/after bytes are reported honestly.'
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(
                  [
                    {
                      id: 'structural',
                      titleAr: 'بنيوي (نص حاد)',
                      titleEn: 'Structural (Vector)',
                      descAr: 'Object Streams وتنظيف الكائنات دون المساس بوضوح النص.',
                      descEn: 'Object streams & dead-object purge keeping vector text crisp.',
                    },
                    {
                      id: 'balanced',
                      titleAr: 'متوازن (150 DPI)',
                      titleEn: 'Balanced (150 DPI)',
                      descAr: 'إعادة ضغط الصفحات الثقيلة بالصور بجودة 78% أو إبقاء البنيوي إن كان أصغر.',
                      descEn: 'Re-compresses heavy image sheets at 150 DPI (keeps smaller file).',
                    },
                    {
                      id: 'strong',
                      titleAr: 'أقصى ضغط (72 DPI)',
                      titleEn: 'Strong (72 DPI)',
                      descAr: 'ضغط JPEG أعلى (58%) للمستندات الممسوحة ضوئيًا كبيرة الحجم.',
                      descEn: 'Compact 72 DPI / 58% JPEG optimization for bulky scanned PDFs.',
                    },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setCompressionLevel(preset.id)}
                    className={`rounded-xl border p-3 text-start transition-colors ${
                      compressionLevel === preset.id
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/50'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <p className="text-xs font-bold text-[var(--text-primary)]">{t(preset.titleAr, preset.titleEn)}</p>
                    <p className="mt-1 text-[11px] leading-snug text-[var(--text-secondary)]">
                      {t(preset.descAr, preset.descEn)}
                    </p>
                  </button>
                ))}
              </div>

              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
                <label className="flex cursor-pointer items-center gap-2.5 text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={removeBlankPages}
                    onChange={(e) => setRemoveBlankPages(e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                  <span>
                    {t(
                      'إزالة الصفحات الفارغة المكتشفة تلقائيًا (مع الإبقاء على صفحة واحدة على الأقل)',
                      'Automatically remove detected blank pages (keeps at least 1 page)'
                    )}
                  </span>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={flattenForms}
                    onChange={(e) => setFlattenForms(e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                  <span>
                    {t(
                      'تسوية حقول النماذج والتعليقات القابلة للتسطيح (Flatten Forms & Widgets)',
                      'Flatten interactive AcroForm fields & widgets into static content'
                    )}
                  </span>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={repairStructure}
                    onChange={(e) => setRepairStructure(e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                  <span>
                    {t(
                      'إعادة بناء الجداول المرجعية ومحاولة إصلاح ملفات PDF ذات التلف البسيط',
                      'Rebuild cross-reference tables & attempt recovery of minor PDF corruption'
                    )}
                  </span>
                </label>
              </div>
            </div>

            {/* 2. Margin Cropping (mm) */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                  <Crop className="h-4 w-4 text-[var(--accent-text)]" />
                  <span>{t('2. قص هوامش الصفحات (بالمليمتر)', '2. Crop Page Margins (mm)')}</span>
                </h3>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[0, 8, 15, 22].map((mm) => (
                    <button
                      key={mm}
                      type="button"
                      onClick={() => applyMarginPresetMm(mm)}
                      className="min-h-[28px] rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px] font-mono-tabular font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                    >
                      {mm === 0 ? t('بدون قص', 'Reset 0') : `${mm}mm`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t('أعلى (mm)', 'Top (mm)')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    value={cropTopMm}
                    onChange={(e) => setCropTopMm(Math.max(0, Number(e.target.value) || 0))}
                    className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono-tabular text-xs text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t('يمين (mm)', 'Right (mm)')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    value={cropRightMm}
                    onChange={(e) => setCropRightMm(Math.max(0, Number(e.target.value) || 0))}
                    className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono-tabular text-xs text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t('أسفل (mm)', 'Bottom (mm)')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    value={cropBottomMm}
                    onChange={(e) => setCropBottomMm(Math.max(0, Number(e.target.value) || 0))}
                    className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono-tabular text-xs text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t('يسار (mm)', 'Left (mm)')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    value={cropLeftMm}
                    onChange={(e) => setCropLeftMm(Math.max(0, Number(e.target.value) || 0))}
                    className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono-tabular text-xs text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {t(
                  'يُحدّث القص إطارَي CropBox وMediaBox معًا ليتطابق العرض والطباعة، وتوضع الأرقام والرؤوس داخل الإطار الجديد بعد القص.',
                  'Updates both CropBox and MediaBox so viewers and printers align, and anchors numbering/headers inside the trimmed frame.'
                )}
              </p>
            </div>

            {/* 3. Page Numbers & Header/Footer */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                  <Hash className="h-4 w-4 text-[var(--accent-text)]" />
                  <span>{t('3. ترقيم الصفحات والرأس والتذييل', '3. Page Numbers, Header & Footer')}</span>
                </h3>
              </div>

              {/* Page Numbers Block */}
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={numEnabled}
                    onChange={(e) => setNumEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                  <span>{t('تفعيل ترقيم الصفحات', 'Enable Page Numbering')}</span>
                </label>

                {numEnabled && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-[var(--text-secondary)]">
                        {t('قالب الترقيم ({n} و {total})', 'Format ({n}, {total})')}
                      </label>
                      <input
                        type="text"
                        value={numTemplate}
                        onChange={(e) => setNumTemplate(e.target.value)}
                        className="min-h-[34px] w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-[var(--text-secondary)]">
                        {t('الموضع', 'Position')}
                      </label>
                      <select
                        value={numPosition}
                        onChange={(e) => setNumPosition(e.target.value as PdfStampPosition)}
                        className="min-h-[34px] w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                      >
                        <option value="bottom-center">{t('أسفل المنتصف', 'Bottom Center')}</option>
                        <option value="bottom-right">{t('أسفل اليمين', 'Bottom Right')}</option>
                        <option value="bottom-left">{t('أسفل اليسار', 'Bottom Left')}</option>
                        <option value="top-center">{t('أعلى المنتصف', 'Top Center')}</option>
                        <option value="top-right">{t('أعلى اليمين', 'Top Right')}</option>
                        <option value="top-left">{t('أعلى اليسار', 'Top Left')}</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <label className="mb-1 block text-[11px] text-[var(--text-secondary)]">
                          {t('البدء من صفحة', 'Start Page #')}
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={numStartPage}
                          onChange={(e) => setNumStartPage(Math.max(1, Number(e.target.value) || 1))}
                          className="min-h-[34px] w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 font-mono-tabular text-xs text-[var(--text-primary)]"
                        />
                      </div>
                      <div className="flex-1">
                        <label className="mb-1 block text-[11px] text-[var(--text-secondary)]">
                          {t('حجم الخط', 'Font px')}
                        </label>
                        <input
                          type="number"
                          min={8}
                          max={28}
                          value={numFontSize}
                          onChange={(e) => setNumFontSize(Math.max(8, Number(e.target.value) || 11))}
                          className="min-h-[34px] w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 font-mono-tabular text-xs text-[var(--text-primary)]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-[var(--text-secondary)]">
                        {t('لون الترقيم', 'Text Color')}
                      </label>
                      <input
                        type="color"
                        value={numColor}
                        onChange={(e) => setNumColor(e.target.value)}
                        className="h-[34px] w-full cursor-pointer rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] p-0.5"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Header & Footer Block */}
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={hfEnabled}
                    onChange={(e) => setHfEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                  <span>{t('تفعيل الرأس والتذييل (Header & Footer)', 'Enable Header & Footer Text')}</span>
                </label>

                {hfEnabled && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-[var(--text-secondary)]">
                        {t('نص الرأس العلوي (عربي/إنجليزي)', 'Header Text (AR/EN)')}
                      </label>
                      <input
                        type="text"
                        value={headerText}
                        onChange={(e) => setHeaderText(e.target.value)}
                        className="min-h-[34px] w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-[var(--text-secondary)]">
                        {t('نص التذييل السفلي (عربي/إنجليزي)', 'Footer Text (AR/EN)')}
                      </label>
                      <input
                        type="text"
                        value={footerText}
                        onChange={(e) => setFooterText(e.target.value)}
                        className="min-h-[34px] w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-[var(--text-secondary)]">
                        {t('حجم الخط', 'Font Size')}
                      </label>
                      <input
                        type="number"
                        min={8}
                        max={22}
                        value={hfFontSize}
                        onChange={(e) => setHfFontSize(Math.max(8, Number(e.target.value) || 10))}
                        className="min-h-[34px] w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 font-mono-tabular text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-[var(--text-secondary)]">
                        {t('اللون', 'Color')}
                      </label>
                      <input
                        type="color"
                        value={hfColor}
                        onChange={(e) => setHfColor(e.target.value)}
                        className="h-[34px] w-full cursor-pointer rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] p-0.5"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 4. Text or Image Watermark */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                  <Stamp className="h-4 w-4 text-[var(--accent-text)]" />
                  <span>{t('4. العلامة المائية (نصية أو صورية)', '4. Text or Image Watermark')}</span>
                </h3>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={wmEnabled}
                    onChange={(e) => setWmEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                  <span>{t('تفعيل', 'Enable')}</span>
                </label>
              </div>

              {wmEnabled ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setWmKind('text')}
                      className={`min-h-[34px] flex-1 rounded-lg text-xs font-bold ${
                        wmKind === 'text'
                          ? 'brand-gradient text-white'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      }`}
                    >
                      {t('علامة مائية نصية (عربي/إنجليزي)', 'Text Watermark')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setWmKind('image')}
                      className={`min-h-[34px] flex-1 rounded-lg text-xs font-bold ${
                        wmKind === 'image'
                          ? 'brand-gradient text-white'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      }`}
                    >
                      {t('علامة مائية صورية (شعار)', 'Image / Logo Stamp')}
                    </button>
                  </div>

                  {wmKind === 'text' ? (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] text-[var(--text-secondary)]">
                          {t('نص العلامة المائية', 'Watermark Text')}
                        </label>
                        <input
                          type="text"
                          value={wmText}
                          onChange={(e) => setWmText(e.target.value)}
                          className="min-h-[36px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-[var(--text-secondary)]">
                          {t('حجم الخط', 'Font Size')}
                        </label>
                        <input
                          type="number"
                          min={14}
                          max={80}
                          value={wmFontSize}
                          onChange={(e) => setWmFontSize(Math.max(14, Number(e.target.value) || 34))}
                          className="min-h-[34px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono-tabular text-xs text-[var(--text-primary)]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-[var(--text-secondary)]">
                          {t('اللون', 'Color')}
                        </label>
                        <input
                          type="color"
                          value={wmColor}
                          onChange={(e) => setWmColor(e.target.value)}
                          className="h-[34px] w-full cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
                        />
                      </div>
                      <label className="sm:col-span-2 flex cursor-pointer items-center gap-2 text-xs text-[var(--text-primary)]">
                        <input
                          type="checkbox"
                          checked={wmTiled}
                          onChange={(e) => setWmTiled(e.target.checked)}
                          className="h-4 w-4 accent-[var(--btn-primary)]"
                        />
                        <span>{t('تكرار العلامة شبكيًا عبر كامل الصفحة (Tiled Grid)', 'Tile Watermark Across Entire Page')}</span>
                      </label>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => wmImageInputRef.current?.click()}
                        className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border border-[var(--btn-primary)] bg-[var(--purple-panel)]/40 px-4 text-xs font-bold text-[var(--accent-text)] hover:opacity-90"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>
                          {wmImageName
                            ? t(`تغيير الشعار (${wmImageName})`, `Change Logo (${wmImageName})`)
                            : t('اختر صورة شعار PNG أو JPG', 'Select PNG / JPG Watermark Logo')}
                        </span>
                      </button>
                      <div>
                        <div className="mb-1 flex justify-between text-[11px] text-[var(--text-secondary)]">
                          <span>{t('نسبة عرض الشعار من الصفحة', 'Logo Width Fraction')}</span>
                          <span className="font-mono-tabular">{Math.round(wmImageFraction * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.15}
                          max={0.8}
                          step={0.05}
                          value={wmImageFraction}
                          onChange={(e) => setWmImageFraction(Number(e.target.value))}
                          className="w-full accent-[var(--btn-primary)]"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 border-t border-[var(--border-subtle)] pt-2.5">
                    <div>
                      <div className="mb-1 flex justify-between text-[11px] text-[var(--text-secondary)]">
                        <span>{t('الشفافية', 'Opacity')}</span>
                        <span className="font-mono-tabular">{Math.round(wmOpacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.08}
                        max={0.9}
                        step={0.04}
                        value={wmOpacity}
                        onChange={(e) => setWmOpacity(Number(e.target.value))}
                        className="w-full accent-[var(--btn-primary)]"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-[11px] text-[var(--text-secondary)]">
                        <span>{t('زاوية الميلان', 'Angle')}</span>
                        <span className="font-mono-tabular">{wmAngle}°</span>
                      </div>
                      <input
                        type="range"
                        min={-60}
                        max={60}
                        step={5}
                        value={wmAngle}
                        onChange={(e) => setWmAngle(Number(e.target.value))}
                        className="w-full accent-[var(--btn-primary)]"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[var(--text-secondary)]">
                  {t(
                    'فعّل العلامة المائية لحماية مستندك بنص عربي/إنجليزي مائل أو شعار PNG/JPG شفاف فوق جميع الصفحات.',
                    'Enable Watermark to overlay diagonal Arabic/English text or a transparent PNG/JPG logo across pages.'
                  )}
                </p>
              )}
            </div>
          </div>

          {/* Primary Execute Action */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
            <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />
              <span>
                {progressNote ??
                  t(
                    'يعمل محليًا 100% دون رفع ملفاتك وبدون تعديل الملف الأصلي.',
                    '100% client-side execution — source file never overwritten.'
                  )}
              </span>
            </div>

            <button
              type="button"
              disabled={isProcessing}
              onClick={() => void handleRunOptimize()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg brand-gradient px-6 text-sm font-bold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
            >
              {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Minimize2 className="h-4 w-4" />}
              <span>{t('تنفيذ الضغط والتنظيم وعرض النتيجة', 'Process PDF & Compare Result')}</span>
            </button>
          </div>

          {/* Honest Before / After Comparison Report & Download */}
          {outputBytes && outputReport && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-4 md:p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-emerald-400">
                    <CheckCircle2 className="h-5 w-5" />
                    <h3 className="text-base font-bold">
                      {t('اكتملت المعالجة بنجاح — إليك المقارنة الفعلية قبل / بعد', 'Processing Complete — Honest Before / After Report')}
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {usedRasterPass
                      ? t(
                          'تم تقليل الحجم عبر إعادة ضغط الصفحات الثقيلة بالصور مع الحفاظ على أفضل نسبة وضوح.',
                          'Achieved size reduction via calibrated image-layer recompression.'
                        )
                      : t(
                          'تم التطبيق البنيوي مع الحفاظ الكامل على النصوص المتجهة القابلة للتحديد.',
                          'Applied structurally preserving selectable vector text.'
                        )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => triggerBytesDownload(outputBytes, 'application/pdf', buildOutputDownloadName())}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg brand-gradient px-6 text-sm font-bold text-white shadow-sm hover:opacity-90"
                >
                  <Download className="h-4 w-4" />
                  <span>{t('تنزيل ملف PDF المعالج', 'Download Processed PDF')}</span>
                </button>
              </div>

              <WorkflowHandoffBar
                kind="pdf"
                sourceLabel={buildOutputDownloadName()}
                getFiles={() => [uint8ArrayToPdfFile(outputBytes, buildOutputDownloadName())]}
              />

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                  <span className="text-[11px] text-[var(--text-secondary)]">{t('الحجم قبل', 'Before Size')}</span>
                  <p className="mt-1 font-mono-tabular text-sm font-bold text-[var(--text-primary)]">
                    {formatBytes(outputReport.originalBytes)}
                  </p>
                </div>

                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                  <span className="text-[11px] text-[var(--text-secondary)]">{t('الحجم بعد', 'After Size')}</span>
                  <p className="mt-1 font-mono-tabular text-sm font-bold text-emerald-400">
                    {formatBytes(outputReport.outputBytes)}
                  </p>
                </div>

                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                  <span className="text-[11px] text-[var(--text-secondary)]">{t('فرق الحجم الفعلي', 'Net Size Delta')}</span>
                  <p
                    className={`mt-1 font-mono-tabular text-sm font-bold ${
                      outputReport.savedBytes > 0 ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {outputReport.savedBytes > 0
                      ? `-${outputReport.savedPercent}% (${formatBytes(outputReport.savedBytes)})`
                      : outputReport.savedBytes === 0
                      ? '0% (مطابق)'
                      : `+${formatBytes(Math.abs(outputReport.savedBytes))} (إضافة طوابع)`}
                  </p>
                </div>

                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                  <span className="text-[11px] text-[var(--text-secondary)]">{t('الصفحات', 'Pages')}</span>
                  <p className="mt-1 font-mono-tabular text-sm font-bold text-[var(--text-primary)]">
                    {outputReport.originalPageCount} → {outputReport.outputPageCount}
                  </p>
                </div>

                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                  <span className="text-[11px] text-[var(--text-secondary)]">{t('التنظيف والتسوية', 'Cleaned & Flattened')}</span>
                  <p className="mt-1 font-mono-tabular text-xs font-bold text-[var(--text-primary)]">
                    {t(
                      `فارغ: ${outputReport.removedBlankPageNumbers.length} · حقول: ${outputReport.flattenedFieldCount}`,
                      `Blanks: ${outputReport.removedBlankPageNumbers.length} · Fields: ${outputReport.flattenedFieldCount}`
                    )}
                  </p>
                </div>
              </div>

              {Object.keys(outputThumbs).length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-bold text-[var(--text-primary)]">
                    {t('معاينة الناتج النهائي بعد الترقيم والقص والعلامة المائية:', 'Processed Output Preview:')}
                  </p>
                  <div className="flex gap-3 overflow-x-auto pb-1">
                    {Array.from({ length: outputReport.outputPageCount }, (_, idx) => (
                      <div
                        key={idx}
                        className="w-28 shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5"
                      >
                        <div className="mb-1 text-[10px] font-mono-tabular font-bold text-[var(--accent-text)]">
                          #{idx + 1}
                        </div>
                        <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded bg-[#141418]">
                          {outputThumbs[idx] ? (
                            <img src={outputThumbs[idx]} alt={`Output page ${idx + 1}`} className="max-h-full max-w-full object-contain" />
                          ) : (
                            <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-text)]" />
                          )}
                        </div>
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
