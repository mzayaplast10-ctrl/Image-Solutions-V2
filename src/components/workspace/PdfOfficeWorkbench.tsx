import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Code2,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Info,
  Loader2,
  Presentation,
  RefreshCw,
  Sparkles,
  Table2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes } from '../../lib/imageEngine.ts';
import {
  buildSamplePdfForOfficeBrowser,
  convertPdfToOfficeBrowser,
  renderHtmlToPaginatedPdfBrowser,
  renderPptxSlidesToPdfBrowser,
  renderSheetsToPaginatedPdfBrowser,
  type PdfToOfficeConversionResult,
  type RenderedPdfOutputBundle,
} from '../../lib/pdfOfficeBrowser.ts';
import {
  buildSampleOfficeFileByPair,
  buildXlsxFromTables,
  parseCsvToStructuredSheet,
  parseDocxToStructuredHtml,
  parsePptxPresentation,
  parseXlsxWorkbook,
  sanitizeHtmlForPdfConversion,
  serializeTableToCsv,
  type OfficeConversionDirection,
  type OfficeConversionWarning,
  type OfficePairId,
  type ParsedPptxSlide,
  type ParsedSpreadsheetSheet,
  type PptxReconstructionMode,
} from '../../lib/pdfOfficeEngine.ts';
import type { PdfDetectedTable } from '../../lib/pdfExtractEngine.ts';
import { consumeWorkflowHandoff } from '../../lib/workflowHandoff.ts';

interface PdfOfficeWorkbenchProps {
  initialPair?: OfficePairId;
  initialDirection?: OfficeConversionDirection;
}

const MAX_OFFICE_FILE_BYTES = 100 * 1024 * 1024;

function triggerBytesDownload(bytes: Uint8Array, mimeType: string, filename: string) {
  const safe = new Uint8Array(bytes);
  const blob = new Blob([safe], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const PAIR_META: Array<{
  id: OfficePairId;
  labelAr: string;
  labelEn: string;
  officeExt: string;
  officeLabelAr: string;
  officeLabelEn: string;
  acceptAttr: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'word',
    labelAr: 'Word ↔ PDF',
    labelEn: 'Word ↔ PDF',
    officeExt: '.docx',
    officeLabelAr: 'مستند Word (.docx)',
    officeLabelEn: 'Word (.docx)',
    acceptAttr: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    icon: FileText,
  },
  {
    id: 'excel',
    labelAr: 'Excel ↔ PDF',
    labelEn: 'Excel ↔ PDF',
    officeExt: '.xlsx',
    officeLabelAr: 'جدول Excel (.xlsx)',
    officeLabelEn: 'Excel (.xlsx)',
    acceptAttr: '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    icon: FileSpreadsheet,
  },
  {
    id: 'powerpoint',
    labelAr: 'PowerPoint ↔ PDF',
    labelEn: 'PowerPoint ↔ PDF',
    officeExt: '.pptx',
    officeLabelAr: 'عرض PowerPoint (.pptx)',
    officeLabelEn: 'PowerPoint (.pptx)',
    acceptAttr: '.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation',
    icon: Presentation,
  },
  {
    id: 'csv',
    labelAr: 'CSV ↔ PDF',
    labelEn: 'CSV ↔ PDF',
    officeExt: '.csv',
    officeLabelAr: 'جدول بيانات (.csv)',
    officeLabelEn: 'CSV (.csv)',
    acceptAttr: '.csv,text/csv',
    icon: Table2,
  },
  {
    id: 'html',
    labelAr: 'HTML ↔ PDF',
    labelEn: 'HTML ↔ PDF',
    officeExt: '.html',
    officeLabelAr: 'صفحة ويب (.html)',
    officeLabelEn: 'HTML (.html)',
    acceptAttr: '.html,.htm,text/html',
    icon: FileCode2,
  },
];

export function PdfOfficeWorkbench({
  initialPair = 'word',
  initialDirection = 'office-to-pdf',
}: PdfOfficeWorkbenchProps) {
  const { lang, t } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activePair, setActivePair] = useState<OfficePairId>(initialPair);
  const [direction, setDirection] = useState<OfficeConversionDirection>(initialDirection);

  const [sourceFile, setSourceFile] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [htmlInputCode, setHtmlInputCode] = useState(
    '<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<body>\n  <h1>تقرير HTML إلى PDF</h1>\n  <p>ألصق كود HTML أو ارفع ملفًا لتحويله محليًا إلى PDF.</p>\n</body>\n</html>'
  );

  // Options
  const [sheetOrientation, setSheetOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [runOcrIfScanned, setRunOcrIfScanned] = useState(true);
  const [pptxMode, setPptxMode] = useState<PptxReconstructionMode>('visual-slides');
  const [forceRtl, setForceRtl] = useState(lang === 'ar');

  // Previews & Outputs
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<OfficeConversionWarning[]>([]);

  // Office -> PDF results
  const [parsedDocxPreview, setParsedDocxPreview] = useState<{
    text: string;
    isRtl: boolean;
    paragraphs: number;
    tables: number;
  } | null>(null);
  const [parsedSheets, setParsedSheets] = useState<ParsedSpreadsheetSheet[]>([]);
  const [parsedSlides, setParsedSlides] = useState<ParsedPptxSlide[]>([]);
  const [pdfBundleOutput, setPdfBundleOutput] = useState<{
    bundle: RenderedPdfOutputBundle;
    filename: string;
  } | null>(null);

  // PDF -> Office results
  const [pdfToOfficeResult, setPdfToOfficeResult] = useState<PdfToOfficeConversionResult | null>(null);
  const [editedTables, setEditedTables] = useState<PdfDetectedTable[]>([]);

  const pairMeta = PAIR_META.find((p) => p.id === activePair) ?? PAIR_META[0];

  const resetResults = () => {
    setErrorMsg(null);
    setWarnings([]);
    setParsedDocxPreview(null);
    setParsedSheets([]);
    setParsedSlides([]);
    setPdfBundleOutput(null);
    setPdfToOfficeResult(null);
    setEditedTables([]);
  };

  useEffect(() => {
    setActivePair(initialPair);
    setDirection(initialDirection);
    resetResults();
    const workflow = consumeWorkflowHandoff('pdf', 'word-pdf-converter');
    if (workflow?.files[0]) {
      const f = workflow.files[0];
      setActivePair('word');
      setDirection('pdf-to-office');
      void f.arrayBuffer().then((buf) => {
        void processPdfToOffice('word', f.name, new Uint8Array(buf));
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPair, initialDirection]);

  const processOfficeToPdf = async (
    pair: OfficePairId,
    fileName: string,
    bytes: Uint8Array,
    orientationOverride?: 'landscape' | 'portrait'
  ) => {
    resetResults();
    setSourceFile({ name: fileName, bytes });
    setBusyMessage(t('جارٍ تحليل الملف وتجهيز المعاينة وتكوين PDF...', 'Parsing Office file & rendering paginated PDF...'));

    try {
      const stem = fileName.replace(/\.[^.]+$/, '') || 'converted';
      const orient = orientationOverride ?? sheetOrientation;

      if (pair === 'word') {
        const parsed = await parseDocxToStructuredHtml(bytes);
        setWarnings(parsed.warnings);
        setParsedDocxPreview({
          text: parsed.rawText,
          isRtl: parsed.isRtl,
          paragraphs: parsed.paragraphCount,
          tables: parsed.tableCount,
        });
        const bundle = await renderHtmlToPaginatedPdfBrowser(parsed.html, {
          isRtl: parsed.isRtl,
          documentTitle: stem,
        });
        setPdfBundleOutput({ bundle, filename: `${stem}.pdf` });
      } else if (pair === 'excel') {
        const wb = await parseXlsxWorkbook(bytes);
        setWarnings(wb.warnings);
        setParsedSheets(wb.sheets);
        const bundle = await renderSheetsToPaginatedPdfBrowser(wb.sheets, {
          orientation: orient,
        });
        setPdfBundleOutput({ bundle, filename: `${stem}.pdf` });
      } else if (pair === 'powerpoint') {
        const deck = await parsePptxPresentation(bytes);
        setWarnings(deck.warnings);
        setParsedSlides(deck.slides);
        const bundle = await renderPptxSlidesToPdfBrowser(deck.slides);
        setPdfBundleOutput({ bundle, filename: `${stem}.pdf` });
      } else if (pair === 'csv') {
        const csv = parseCsvToStructuredSheet(bytes);
        setWarnings([
          {
            severity: 'info',
            code: 'TABLE_CELL_VARIANCE',
            messageAr: `تم اكتشاف الفاصل (${csv.delimiter === '\t' ? 'Tab' : csv.delimiter}) وتنسيق ${csv.sheet.rowCount} صف × ${csv.sheet.colCount} عمود.`,
            messageEn: `Detected delimiter (${csv.delimiter === '\t' ? 'Tab' : csv.delimiter}) with ${csv.sheet.rowCount} rows × ${csv.sheet.colCount} columns.`,
          },
        ]);
        setParsedSheets([csv.sheet]);
        const bundle = await renderSheetsToPaginatedPdfBrowser([csv.sheet], {
          orientation: orient,
        });
        setPdfBundleOutput({ bundle, filename: `${stem}.pdf` });
      } else {
        const rawHtml = new TextDecoder('utf-8').decode(bytes);
        setHtmlInputCode(rawHtml);
        const sanitized = sanitizeHtmlForPdfConversion(rawHtml);
        const nextWarnings: OfficeConversionWarning[] = [];
        if (sanitized.strippedUnsafeTagsCount > 0) {
          nextWarnings.push({
            severity: 'info',
            code: 'LAYOUT_RECONSTRUCTION',
            messageAr: `تم تجريد ${sanitized.strippedUnsafeTagsCount} عنصر غير آمن (<script> أو أحداث نشطة) تلقائيًا قبل التحويل.`,
            messageEn: `Safely stripped ${sanitized.strippedUnsafeTagsCount} executable script/event item(s) prior to PDF rendering.`,
          });
        }
        setWarnings(nextWarnings);
        const bundle = await renderHtmlToPaginatedPdfBrowser(sanitized.html, {
          isRtl: forceRtl || sanitized.isRtl,
          documentTitle: sanitized.title,
        });
        setPdfBundleOutput({ bundle, filename: `${stem}.pdf` });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t('تعذر تحويل الملف المرفوع إلى PDF.', 'Failed converting Office file to PDF.')
      );
    } finally {
      setBusyMessage(null);
    }
  };

  const processPdfToOffice = async (pair: OfficePairId, fileName: string, bytes: Uint8Array) => {
    resetResults();
    setSourceFile({ name: fileName, bytes });
    setBusyMessage(
      t(
        'جارٍ تحليل PDF واستخراج النصوص/الجداول وتجهيز المعاينة...',
        'Analyzing PDF content, tables & building preview...'
      )
    );
    try {
      const res = await convertPdfToOfficeBrowser(bytes, pair, {
        baseFileName: fileName,
        runOcrIfScanned,
        pptxMode,
        forceRtl,
      });
      setPdfToOfficeResult(res);
      setEditedTables(res.detectedTables.map((tbl) => ({ ...tbl, rows: tbl.rows.map((r) => [...r]) })));
      setWarnings(res.warnings);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t('تعذر تحويل ملف PDF إلى الصيغة المطلوبة.', 'PDF conversion failed.')
      );
    } finally {
      setBusyMessage(null);
    }
  };

  const handleFileUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (file.size > MAX_OFFICE_FILE_BYTES) {
      setErrorMsg(t('الحد الأقصى لحجم الملف هو 100 ميجابايت.', 'Maximum file size is 100 MB.'));
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (direction === 'office-to-pdf') {
      await processOfficeToPdf(activePair, file.name, bytes);
    } else {
      await processPdfToOffice(activePair, file.name, bytes);
    }
  };

  const handleLoadBuiltInSample = async () => {
    setErrorMsg(null);
    setBusyMessage(t('جارٍ تجهيز ملف الاختبار...', 'Generating sample file...'));
    try {
      if (direction === 'office-to-pdf') {
        const sample = await buildSampleOfficeFileByPair(activePair);
        await processOfficeToPdf(activePair, sample.fileName, sample.bytes);
      } else {
        const samplePdf = await buildSamplePdfForOfficeBrowser();
        const bytes = new Uint8Array(await samplePdf.arrayBuffer());
        await processPdfToOffice(activePair, samplePdf.name, bytes);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر إنشاء النموذج.', 'Sample failed.'));
      setBusyMessage(null);
    }
  };

  const handleConvertPastedHtml = async () => {
    const enc = new TextEncoder();
    const bytes = enc.encode(htmlInputCode);
    await processOfficeToPdf('html', 'custom-html-document.html', bytes);
  };

  const handleDownloadPdfToOffice = () => {
    if (!pdfToOfficeResult) return;
    // If Excel or CSV and user edited cells in preview, rebuild fresh bytes cleanly
    if (pdfToOfficeResult.targetFormat === 'excel' && editedTables.length > 0) {
      const rebuilt = buildXlsxFromTables(editedTables);
      triggerBytesDownload(rebuilt, pdfToOfficeResult.outputMimeType, pdfToOfficeResult.outputFileName);
      return;
    }
    if (pdfToOfficeResult.targetFormat === 'csv' && editedTables.length > 0) {
      const matrix = editedTables.flatMap((tbl, idx) =>
        idx === 0 ? tbl.rows : [[`--- ${tbl.titleEn} ---`], ...tbl.rows]
      );
      const csvBytes = new TextEncoder().encode(serializeTableToCsv(matrix, true));
      triggerBytesDownload(csvBytes, pdfToOfficeResult.outputMimeType, pdfToOfficeResult.outputFileName);
      return;
    }
    triggerBytesDownload(
      pdfToOfficeResult.outputBytes,
      pdfToOfficeResult.outputMimeType,
      pdfToOfficeResult.outputFileName
    );
  };

  return (
    <div className="space-y-6">
      {/* Format Pair Switcher (Word / Excel / PowerPoint / CSV / HTML) */}
      <div className="flex flex-wrap gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2">
        {PAIR_META.map((pair) => {
          const Icon = pair.icon;
          const active = activePair === pair.id;
          return (
            <button
              key={pair.id}
              type="button"
              onClick={() => {
                setActivePair(pair.id);
                setSourceFile(null);
                resetResults();
              }}
              className={`flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                active
                  ? 'brand-gradient text-white shadow-sm'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{t(pair.labelAr, pair.labelEn)}</span>
            </button>
          );
        })}
      </div>

      {/* Explicit Uncertainty & Limitations Notice (Stage P-7 Requirement) */}
      <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs leading-relaxed text-[var(--text-primary)]">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <div>
            <p className="font-bold">
              {t(
                'إشعار الدقة وإعادة بناء التنسيق قبل التحويل:',
                'Important Conversion Fidelity & Uncertainty Notice:'
              )}
            </p>
            <p className="mt-1 text-[var(--text-secondary)]">
              {t(
                'التحويل من PDF إلى Office (Word / Excel / PowerPoint / HTML) يعتمد على إعادة بناء التنسيق منطقيًا؛ كما أن ملفات PDF المصوّرة تحتاج OCR (يتوفر محليًا بالزر أدناه)، وتحويل الجداول قد ينتج عنه اختلاف طفيف في الخلايا أو فواصل الصفحات. راجع المعاينة وعدّل أي خلية قبل التنزيل.',
                'Converting PDF to Office formats reconstructs layout logically and may shift margins; image-only scanned PDFs require OCR (available locally below); and PDF table extraction can differ on merged cells or page breaks. Always review the live preview before downloading.'
              )}
            </p>
          </div>
        </div>
      </div>

      <div className={(direction === 'office-to-pdf' && pdfBundleOutput) || (direction === 'pdf-to-office' && pdfToOfficeResult) ? 'grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start' : 'space-y-6'}>
      <div className={(direction === 'office-to-pdf' && pdfBundleOutput) || (direction === 'pdf-to-office' && pdfToOfficeResult) ? 'space-y-4 xl:sticky xl:top-[72px] xl:col-span-5 xl:self-start' : 'space-y-6'}>
      {/* Direction Selector + Upload Zone */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
            <button
              type="button"
              onClick={() => {
                setDirection('office-to-pdf');
                setSourceFile(null);
                resetResults();
              }}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-3.5 text-xs font-bold ${
                direction === 'office-to-pdf'
                  ? 'brand-gradient text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>
                {t(
                  `من ${pairMeta.officeExt.toUpperCase()} إلى PDF`,
                  `${pairMeta.officeExt.toUpperCase()} → PDF`
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDirection('pdf-to-office');
                setSourceFile(null);
                resetResults();
              }}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-3.5 text-xs font-bold ${
                direction === 'pdf-to-office'
                  ? 'brand-gradient text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>
                {t(
                  `من PDF إلى ${pairMeta.officeExt.toUpperCase()}`,
                  `PDF → ${pairMeta.officeExt.toUpperCase()}`
                )}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept={direction === 'office-to-pdf' ? pairMeta.acceptAttr : 'application/pdf,.pdf'}
              className="hidden"
              onChange={(e) => {
                void handleFileUpload(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg brand-gradient px-4 py-2 text-sm font-semibold text-white"
            >
              <Upload className="h-4 w-4" />
              <span>
                {direction === 'office-to-pdf'
                  ? t(`رفع ملف ${pairMeta.officeLabelAr}`, `Upload ${pairMeta.officeLabelEn}`)
                  : t('رفع ملف PDF', 'Upload PDF')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void handleLoadBuiltInSample()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
              <span>
                {direction === 'office-to-pdf'
                  ? t(`تجربة نموذج ${pairMeta.officeExt.toUpperCase()}`, `Load Sample ${pairMeta.officeExt.toUpperCase()}`)
                  : t('تجربة نموذج PDF جاهز', 'Load Sample PDF')}
              </span>
            </button>
          </div>
        </div>

        {/* Pair-specific Conversion Options */}
        <div className="flex flex-wrap items-center gap-4 border-t border-[var(--border-subtle)] pt-3 text-xs">
          {(activePair === 'excel' || activePair === 'csv') && direction === 'office-to-pdf' && (
            <div className="flex items-center gap-2">
              <span className="font-bold text-[var(--text-primary)]">
                {t('اتجاه صفحة PDF:', 'PDF Page Orientation:')}
              </span>
              {(['landscape', 'portrait'] as const).map((ori) => (
                <button
                  key={ori}
                  type="button"
                  onClick={() => {
                    setSheetOrientation(ori);
                    if (sourceFile) {
                      void processOfficeToPdf(activePair, sourceFile.name, sourceFile.bytes, ori);
                    }
                  }}
                  className={`rounded-md border px-2.5 py-1 font-semibold ${
                    sheetOrientation === ori
                      ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {ori === 'landscape' ? t('أفقي (عرضي)', 'Landscape') : t('عمودي (طولي)', 'Portrait')}
                </button>
              ))}
            </div>
          )}

          {direction === 'pdf-to-office' && (
            <>
              <label className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={runOcrIfScanned}
                  onChange={(e) => setRunOcrIfScanned(e.target.checked)}
                  className="h-4 w-4 rounded accent-[var(--btn-primary)]"
                />
                <span>
                  {t(
                    'تشغيل OCR تلقائيًا (عربي + إنجليزي) إذا كان PDF مصوّرًا',
                    'Auto-run offline Arabic+English OCR on scanned PDFs'
                  )}
                </span>
              </label>

              {activePair === 'powerpoint' && (
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[var(--text-primary)]">
                    {t('وضع الشرائح:', 'Slide Mode:')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPptxMode('visual-slides')}
                    className={`rounded-md border px-2.5 py-1 font-semibold ${
                      pptxMode === 'visual-slides'
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {t('مطابقة بصرية + ملاحظات', 'Visual Slides + Notes')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPptxMode('editable-text')}
                    className={`rounded-md border px-2.5 py-1 font-semibold ${
                      pptxMode === 'editable-text'
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {t('نصوص قابلة للتحرير', 'Editable Text Boxes')}
                  </button>
                </div>
              )}
            </>
          )}

          <label className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={forceRtl}
              onChange={(e) => setForceRtl(e.target.checked)}
              className="h-4 w-4 rounded accent-[var(--btn-primary)]"
            />
            <span>{t('فرض اتجاه الكتابة العربي (RTL)', 'Prefer Arabic RTL Direction')}</span>
          </label>

          {sourceFile && direction === 'pdf-to-office' && (
            <button
              type="button"
              onClick={() => void processPdfToOffice(activePair, sourceFile.name, sourceFile.bytes)}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2.5 py-1 font-semibold hover:bg-[var(--bg-elevated)]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t('إعادة المعالجة بالإعدادات الحالية', 'Re-run with Options')}</span>
            </button>
          )}
        </div>

        {/* Direct HTML Editor when HTML -> PDF is selected */}
        {activePair === 'html' && direction === 'office-to-pdf' && (
          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                <Code2 className="h-4 w-4 text-[var(--accent-text)]" />
                <span>{t('أو حرّر كود HTML مباشرة وحوّله إلى PDF:', 'Or paste/edit HTML directly and convert to PDF:')}</span>
              </span>
              <button
                type="button"
                onClick={() => void handleConvertPastedHtml()}
                className="rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-bold text-white"
              >
                {t('تحويل HTML إلى PDF', 'Convert HTML to PDF')}
              </button>
            </div>
            <textarea
              dir="ltr"
              value={htmlInputCode}
              onChange={(e) => setHtmlInputCode(e.target.value)}
              rows={5}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 font-mono-tabular text-xs text-[var(--text-primary)]"
            />
          </div>
        )}
      </div>

      {/* Busy & Error Banners */}
      {busyMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-[var(--btn-primary)]/40 bg-[var(--purple-panel)] px-4 py-3 text-sm font-semibold text-[var(--text-primary)]">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-text)]" />
          <span>{busyMessage}</span>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Warnings emitted by Engine */}
      {warnings.length > 0 && (
        <div className="space-y-2">
          {warnings.map((w, i) => (
            <div
              key={`${w.code}-${i}`}
              className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-xs ${
                w.severity === 'warning'
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" />
              <span>{t(w.messageAr, w.messageEn)}</span>
            </div>
          ))}
        </div>
      )}

      </div>

      {/* ==================== OFFICE -> PDF OUTPUT & PAGINATED PREVIEW ==================== */}
      {direction === 'office-to-pdf' && pdfBundleOutput && (
        <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {t(
                    `معاينة ملف PDF الناتج (${pdfBundleOutput.bundle.pageCount} صفحات)`,
                    `Generated PDF Preview (${pdfBundleOutput.bundle.pageCount} page(s))`
                  )}
                </h3>
                <p className="text-xs font-mono-tabular text-[var(--text-secondary)]">
                  {pdfBundleOutput.filename} · {formatBytes(pdfBundleOutput.bundle.pdfBytes.length)}
                  {parsedDocxPreview
                    ? ` · ${parsedDocxPreview.paragraphs} paragraphs · ${parsedDocxPreview.tables} tables`
                    : parsedSheets.length > 0
                    ? ` · ${parsedSheets.length} sheet(s)`
                    : parsedSlides.length > 0
                    ? ` · ${parsedSlides.length} slide(s)`
                    : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                triggerBytesDownload(
                  pdfBundleOutput.bundle.pdfBytes,
                  'application/pdf',
                  pdfBundleOutput.filename
                )
              }
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg brand-gradient px-5 py-2 text-sm font-bold text-white"
            >
              <Download className="h-4 w-4" />
              <span>{t('تنزيل ملف PDF', 'Download PDF')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {pdfBundleOutput.bundle.previewPageDataUrls.map((url, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white p-2 shadow-sm"
              >
                <div className="mb-1.5 text-center font-mono-tabular text-xs font-bold text-slate-600">
                  {t(`صفحة ${idx + 1}`, `Page ${idx + 1}`)}
                </div>
                <img src={url} alt={`PDF Page ${idx + 1}`} className="w-full h-auto rounded border border-slate-200" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== PDF -> OFFICE OUTPUT & EDITABLE PREVIEW ==================== */}
      {direction === 'pdf-to-office' && pdfToOfficeResult && (
        <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {t('نتيجة ومعاينة التحويل جاهزة للتنزيل', 'Converted Output & Pre-Download Preview Ready')}
                </h3>
                <p className="text-xs font-mono-tabular text-[var(--text-secondary)]">
                  {pdfToOfficeResult.outputFileName} · {formatBytes(pdfToOfficeResult.outputBytes.length)} ·{' '}
                  {pdfToOfficeResult.pageCount} {t('صفحات', 'page(s)')}
                  {pdfToOfficeResult.usedOcr ? t(' · (مُعالج بـ OCR)', ' · (OCR Applied)') : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadPdfToOffice}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg brand-gradient px-5 py-2 text-sm font-bold text-white"
            >
              <Download className="h-4 w-4" />
              <span>
                {t(
                  `تنزيل ${pdfToOfficeResult.outputFileName}`,
                  `Download ${pdfToOfficeResult.outputFileName}`
                )}
              </span>
            </button>
          </div>

          {/* Interactive Table Grid Preview & Editing for Excel / CSV */}
          {(pdfToOfficeResult.targetFormat === 'excel' || pdfToOfficeResult.targetFormat === 'csv') &&
            editedTables.length > 0 && (
              <div className="space-y-4">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  {t(
                    'يمكنك مراجعة وتعديل أي خلية أدناه قبل تنزيل ملف Excel/CSV:',
                    'Review and edit any cell inline below prior to downloading Excel/CSV:'
                  )}
                </p>
                {editedTables.map((tbl, tIdx) => (
                  <div
                    key={tbl.id}
                    className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3"
                  >
                    <div className="mb-2 text-xs font-bold text-[var(--accent-text)]">
                      {t(tbl.titleAr, tbl.titleEn)}
                    </div>
                    <table dir={tbl.isRtl ? 'rtl' : 'ltr'} className="w-full border-collapse text-xs">
                      <tbody>
                        {tbl.rows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="border border-[var(--border-subtle)] p-1">
                                <input
                                  type="text"
                                  value={cell}
                                  onChange={(e) => {
                                    const nextVal = e.target.value;
                                    setEditedTables((prev) =>
                                      prev.map((candidate, ti) =>
                                        ti !== tIdx
                                          ? candidate
                                          : {
                                              ...candidate,
                                              rows: candidate.rows.map((rw, ri) =>
                                                ri !== rIdx
                                                  ? rw
                                                  : rw.map((cv, ci) => (ci === cIdx ? nextVal : cv))
                                              ),
                                            }
                                      )
                                    );
                                  }}
                                  className={`w-full min-w-[90px] rounded bg-transparent px-1.5 py-1 text-[var(--text-primary)] ${
                                    rIdx === 0 ? 'font-bold' : ''
                                  }`}
                                />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            )}

          {/* Extracted Page Text / Structure Preview for Word, PowerPoint, HTML */}
          {(pdfToOfficeResult.targetFormat === 'word' ||
            pdfToOfficeResult.targetFormat === 'powerpoint' ||
            pdfToOfficeResult.targetFormat === 'html') && (
            <div className="space-y-3">
              {pdfToOfficeResult.extractedPages.map((pg) => (
                <div
                  key={pg.pageNumber}
                  dir={pg.hasArabic ? 'rtl' : 'ltr'}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-xs"
                >
                  <div className="mb-1.5 font-bold text-[var(--accent-text)]">
                    {pdfToOfficeResult.targetFormat === 'powerpoint'
                      ? t(`شريحة ${pg.pageNumber}`, `Slide ${pg.pageNumber}`)
                      : t(`صفحة ${pg.pageNumber}`, `Page ${pg.pageNumber}`)}
                  </div>
                  <pre className="whitespace-pre-wrap font-sans leading-relaxed text-[var(--text-primary)]">
                    {pg.text.trim() || t('(صفحة مصورة بدون نص مستخرج)', '(Image-only page without text layer)')}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
}
