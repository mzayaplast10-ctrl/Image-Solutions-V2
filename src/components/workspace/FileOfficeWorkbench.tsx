import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  Info,
  Presentation,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes } from '../../lib/imageEngine.ts';
import type { FileOfficeMode } from '../../lib/fileOfficeEngine.ts';
import { decodeTextBytesSmart } from '../../lib/multilingualTextEngine.ts';
import {
  buildSampleOfficeOrOdfFileBrowser,
  convertCsvToXlsxBrowser,
  convertOdfToTargetBrowser,
  convertOfficeOrOdfFileBrowser,
  convertSpreadsheetToCsvBundleBrowser,
  detectOfficeOrOdfKind,
  type CsvToXlsxBrowserResult,
  type OdfCrossConvertResult,
  type OfficeExportTargetFormat,
  type OfficeOrOdfConversionResult,
  type OfficeOrOdfKind,
  type SpreadsheetToCsvBrowserResult,
} from '../../lib/fileOfficeBrowser.ts';

interface FileOfficeWorkbenchProps {
  initialMode?: FileOfficeMode;
}

function downloadBytes(bytes: Uint8Array, mimeType: string, fileName: string) {
  const blob = new Blob([new Uint8Array(bytes)], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadText(content: string, mimeType: string, fileName: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const DEFAULT_CSV_FOR_XLSX =
  'رقم الطلب,اسم العميل,المدينة,المبلغ\nORD-101,شركة النخبة للتصميم,الرياض,2450\nORD-102,دار الأفق الرقمية,جدة,1890\nORD-103,Apex Vision Lab,Cairo,3120';

export function FileOfficeWorkbench({ initialMode = 'office-pdf-images' }: FileOfficeWorkbenchProps) {
  const { lang, t } = useApp();
  const [mode, setMode] = useState<FileOfficeMode>(initialMode);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setErrorMsg(null);
  }, [initialMode]);

  // ---------------- TAB 1: Office & OpenDocument -> PDF / Images / HTML ----------------
  const officeFileRef = useRef<HTMLInputElement>(null);
  const [officeFile, setOfficeFile] = useState<File | null>(null);
  const [detectedKind, setDetectedKind] = useState<OfficeOrOdfKind | null>(null);
  const [targetFormat, setTargetFormat] = useState<OfficeExportTargetFormat>('pdf');
  const [sheetOrientation, setSheetOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [jpgQuality, setJpgQuality] = useState<number>(0.9);
  const [isConvertingOffice, setIsConvertingOffice] = useState<boolean>(false);
  const [officeResult, setOfficeResult] = useState<OfficeOrOdfConversionResult | null>(null);

  // ---------------- TAB 2: OpenDocument <-> Office Converter ----------------
  const odfFileRef = useRef<HTMLInputElement>(null);
  const [odfFile, setOdfFile] = useState<File | null>(null);
  const [odfKind, setOdfKind] = useState<'odt' | 'ods' | 'odp' | 'docx' | 'xlsx' | 'pptx' | null>(null);
  const [odfTarget, setOdfTarget] = useState<'docx' | 'xlsx' | 'pptx' | 'odt' | 'ods' | 'odp' | 'csv' | 'pdf'>('docx');
  const [isConvertingOdf, setIsConvertingOdf] = useState<boolean>(false);
  const [odfResult, setOdfResult] = useState<OdfCrossConvertResult | null>(null);

  // ---------------- TAB 3: Bidirectional CSV <-> Excel / ODS ----------------
  const csvXlsxFileRef = useRef<HTMLInputElement>(null);
  const [csvXlsxDir, setCsvXlsxDir] = useState<'csv-to-xlsx' | 'xlsx-to-csv'>('csv-to-xlsx');
  const [csvInputText, setCsvInputText] = useState<string>(DEFAULT_CSV_FOR_XLSX);
  const [csvRawBytes, setCsvRawBytes] = useState<Uint8Array | null>(null);
  const [csvDelimiterOpt, setCsvDelimiterOpt] = useState<'auto' | ',' | ';' | '\t'>('auto');
  const [csvTargetFormat, setCsvTargetFormat] = useState<'xlsx' | 'ods'>('xlsx');
  const [csvFileStem, setCsvFileStem] = useState<string>('sales-workbook');
  const [xlsxSheetName, setXlsxSheetName] = useState<string>('البيانات');
  const [includeBom, setIncludeBom] = useState<boolean>(true);
  const [isProcessingCsvXlsx, setIsProcessingCsvXlsx] = useState<boolean>(false);
  const [csvToXlsxRes, setCsvToXlsxRes] = useState<CsvToXlsxBrowserResult | null>(null);
  const [sheetToCsvRes, setSheetToCsvRes] = useState<SpreadsheetToCsvBrowserResult | null>(null);
  const [activeSheetIdx, setActiveSheetIdx] = useState<number>(0);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setErrorMsg(t('تعذر النسخ التلقائي إلى الحافظة.', 'Clipboard copy failed.'));
    }
  };

  // ---------------- TAB 1 HANDLERS ----------------
  const handleSelectOfficeFile = async (file: File) => {
    setErrorMsg(null);
    setOfficeResult(null);
    if (file.size > 50 * 1024 * 1024) {
      setErrorMsg(t('الحد الأقصى لحجم الملف في المتصفح هو 50 ميجابايت.', 'Maximum local file size is 50 MB.'));
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const kind = await detectOfficeOrOdfKind(bytes, file.name);
      setOfficeFile(file);
      setDetectedKind(kind);
    } catch (err) {
      setOfficeFile(null);
      setDetectedKind(null);
      setErrorMsg(err instanceof Error ? err.message : t('تعذر قراءة الملف.', 'Could not inspect file.'));
    }
  };

  const handleLoadOfficeSample = async (kind: OfficeOrOdfKind) => {
    setErrorMsg(null);
    try {
      const sampleFile = await buildSampleOfficeOrOdfFileBrowser(kind);
      setOfficeFile(sampleFile);
      setDetectedKind(kind);
      setOfficeResult(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر إنشاء النموذج.', 'Sample creation failed.'));
    }
  };

  const handleRunOfficeConversion = async () => {
    if (!officeFile) return;
    setErrorMsg(null);
    setIsConvertingOffice(true);
    try {
      const res = await convertOfficeOrOdfFileBrowser(officeFile, {
        targetFormat,
        orientation: sheetOrientation,
        jpgQuality,
      });
      setOfficeResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('فشل تحويل الملف.', 'Conversion failed.'));
    } finally {
      setIsConvertingOffice(false);
    }
  };

  // ---------------- TAB 2 HANDLERS ----------------
  const getDefaultOdfTargetFor = (
    kind: 'odt' | 'ods' | 'odp' | 'docx' | 'xlsx' | 'pptx'
  ): 'docx' | 'xlsx' | 'pptx' | 'odt' | 'ods' | 'odp' => {
    if (kind === 'odt') return 'docx';
    if (kind === 'ods') return 'xlsx';
    if (kind === 'odp') return 'pptx';
    if (kind === 'docx') return 'odt';
    if (kind === 'xlsx') return 'ods';
    return 'odp';
  };

  const handleSelectOdfFile = async (file: File) => {
    setErrorMsg(null);
    setOdfResult(null);
    if (file.size > 50 * 1024 * 1024) {
      setErrorMsg(t('الحد الأقصى لحجم الملف هو 50 ميجابايت.', 'Max file size is 50 MB.'));
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const kind = await detectOfficeOrOdfKind(bytes, file.name);
      if (kind === 'csv') {
        setErrorMsg(
          t(
            'يرجى اختيار ملف OpenDocument (.odt/.ods/.odp) أو Office (.docx/.xlsx/.pptx) للتحويل المتبادل.',
            'Please upload an OpenDocument (.odt/.ods/.odp) or Office (.docx/.xlsx/.pptx) file in this tab.'
          )
        );
        return;
      }
      setOdfFile(file);
      setOdfKind(kind);
      setOdfTarget(getDefaultOdfTargetFor(kind));
    } catch (err) {
      setOdfFile(null);
      setOdfKind(null);
      setErrorMsg(err instanceof Error ? err.message : t('ملف غير صالح أو تالف.', 'Invalid document archive.'));
    }
  };

  const handleLoadOdfSample = async (kind: 'odt' | 'ods' | 'odp' | 'docx' | 'xlsx' | 'pptx') => {
    setErrorMsg(null);
    try {
      const sample = await buildSampleOfficeOrOdfFileBrowser(kind);
      setOdfFile(sample);
      setOdfKind(kind);
      setOdfTarget(getDefaultOdfTargetFor(kind));
      setOdfResult(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر إنشاء النموذج.', 'Could not build sample file.'));
    }
  };

  const handleRunOdfConversion = async () => {
    if (!odfFile || !odfKind) return;
    setErrorMsg(null);
    setIsConvertingOdf(true);
    try {
      const res = await convertOdfToTargetBrowser(odfFile, odfTarget);
      setOdfResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('فشل التحويل المتبادل للملف.', 'Cross-format conversion failed.'));
    } finally {
      setIsConvertingOdf(false);
    }
  };

  // ---------------- TAB 3 HANDLERS ----------------
  const handleRunCsvToXlsx = async (
    overrideInput?: string | Uint8Array,
    overrideStem?: string,
    overrideDelimiter?: 'auto' | ',' | ';' | '\t',
    overrideTarget?: 'xlsx' | 'ods'
  ) => {
    setErrorMsg(null);
    setIsProcessingCsvXlsx(true);
    try {
      const payload = overrideInput ?? csvRawBytes ?? csvInputText;
      const res = await convertCsvToXlsxBrowser(
        payload,
        overrideStem ?? csvFileStem,
        xlsxSheetName,
        {
          delimiter: overrideDelimiter ?? csvDelimiterOpt,
          targetFormat: overrideTarget ?? csvTargetFormat,
        }
      );
      setCsvToXlsxRes(res);
      setSheetToCsvRes(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر تحويل CSV إلى جدول البيانات.', 'CSV conversion failed.'));
    } finally {
      setIsProcessingCsvXlsx(false);
    }
  };

  useEffect(() => {
    if (mode === 'csv-xlsx' && csvXlsxDir === 'csv-to-xlsx' && !csvToXlsxRes && !sheetToCsvRes) {
      handleRunCsvToXlsx(csvInputText, csvFileStem).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, csvXlsxDir]);

  const handleUploadSpreadsheetOrCsv = async (file: File) => {
    setErrorMsg(null);
    if (file.size > 40 * 1024 * 1024) {
      setErrorMsg(t('الحد الأقصى لحجم الملف الجدولي هو 40 ميجابايت.', 'Max spreadsheet size is 40 MB.'));
      return;
    }
    const stem = file.name.replace(/\.[^.]+$/, '') || 'table-data';
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const kind = await detectOfficeOrOdfKind(bytes, file.name);
      if (kind === 'xlsx' || kind === 'ods') {
        setCsvXlsxDir('xlsx-to-csv');
        setIsProcessingCsvXlsx(true);
        const bundle = await convertSpreadsheetToCsvBundleBrowser(file, includeBom);
        setSheetToCsvRes(bundle);
        setCsvToXlsxRes(null);
        setActiveSheetIdx(0);
      } else if (kind === 'csv') {
        const smart = decodeTextBytesSmart(bytes);
        setCsvXlsxDir('csv-to-xlsx');
        setCsvRawBytes(bytes);
        setCsvInputText(smart.text);
        setCsvFileStem(stem);
        await handleRunCsvToXlsx(bytes, stem);
      } else {
        setErrorMsg(
          t(
            'يرجى رفع ملف .csv أو .xlsx أو .ods في محول الجداول.',
            'Please upload a .csv, .xlsx, or .ods spreadsheet in this converter.'
          )
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر قراءة الملف الجدولي.', 'Failed to read spreadsheet.'));
    } finally {
      setIsProcessingCsvXlsx(false);
    }
  };

  const handleLoadSpreadsheetSample = async (kind: 'xlsx' | 'ods' | 'csv') => {
    setErrorMsg(null);
    try {
      const sampleFile = await buildSampleOfficeOrOdfFileBrowser(kind);
      await handleUploadSpreadsheetOrCsv(sampleFile);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر تحميل النموذج.', 'Failed to load sample.'));
    }
  };

  const tabs: Array<{ id: FileOfficeMode; icon: typeof FileCode2; labelAr: string; labelEn: string }> = [
    {
      id: 'office-pdf-images',
      icon: FileImage,
      labelAr: 'تحويل Office وODF → PDF وصور',
      labelEn: 'Office & ODF → PDF / Images',
    },
    {
      id: 'opendocument',
      icon: Presentation,
      labelAr: 'محول OpenDocument ↔ Office',
      labelEn: 'OpenDocument ↔ Office Converter',
    },
    {
      id: 'csv-xlsx',
      icon: FileSpreadsheet,
      labelAr: 'محول الجداول (CSV ↔ Excel / ODS)',
      labelEn: 'CSV ↔ Excel (.xlsx / .ods)',
    },
  ];

  const availableOdfTargets: Array<{
    id: 'docx' | 'xlsx' | 'pptx' | 'odt' | 'ods' | 'odp' | 'csv' | 'pdf';
    label: string;
  }> =
    odfKind === 'odt'
      ? [
          { id: 'docx', label: 'Word (.docx)' },
          { id: 'pdf', label: 'PDF (.pdf)' },
        ]
      : odfKind === 'docx'
      ? [
          { id: 'odt', label: 'OpenDocument (.odt)' },
          { id: 'pdf', label: 'PDF (.pdf)' },
        ]
      : odfKind === 'ods'
      ? [
          { id: 'xlsx', label: 'Excel (.xlsx)' },
          { id: 'csv', label: 'CSV / ZIP' },
          { id: 'pdf', label: 'PDF (.pdf)' },
        ]
      : odfKind === 'xlsx'
      ? [
          { id: 'ods', label: 'OpenDocument (.ods)' },
          { id: 'csv', label: 'CSV / ZIP' },
          { id: 'pdf', label: 'PDF (.pdf)' },
        ]
      : odfKind === 'pptx'
      ? [
          { id: 'odp', label: 'OpenDocument (.odp)' },
          { id: 'pdf', label: 'PDF (.pdf)' },
        ]
      : [
          { id: 'pptx', label: 'PowerPoint (.pptx)' },
          { id: 'pdf', label: 'PDF (.pdf)' },
        ];

  return (
    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-6">
      {/* Navigation Sub-Tabs */}
      <div className="flex flex-wrap gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id);
                setErrorMsg(null);
              }}
              className={`flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors sm:text-sm ${
                active
                  ? 'brand-gradient text-white'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{t(tab.labelAr, tab.labelEn)}</span>
            </button>
          );
        })}
      </div>

      {/* Honest Fidelity & Security Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
        <div>
          <strong className="text-[var(--text-primary)]">
            {t(
              'معالجة مكتبية محلية 100% داخل متصفحك (بدون رفع ملفات): ',
              '100% Local In-Browser Document Engine (Zero File Uploads): '
            )}
          </strong>
          {t(
            'يقرأ المحرك صيغ Office الحديثة (.docx / .xlsx / .pptx) وصيغ OpenDocument (.odt / .ods / .odp) وجداول CSV مع دعم العربية RTL وفحص مسارات ZIP الخطرة. يعيد المحرك بناء العناوين والفقرات والجداول والشرائح دلاليًا، وقد تختلف بعض الخطوط المخصصة أو المعادلات المعقدة قليلًا عن حزم سطح المكتب.',
            'Parses OOXML (.docx/.xlsx/.pptx), OpenDocument (.odt/.ods/.odp), and CSV locally with Arabic RTL support and Zip-Slip checks. Reconstructs typography, tables, and slides semantically—specialized proprietary fonts or complex macros may simplify cleanly.'
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-400">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ==================== TAB 1: OFFICE & ODF -> PDF / IMAGES / HTML ==================== */}
      {mode === 'office-pdf-images' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:sticky lg:top-[72px] lg:col-span-5 lg:self-start">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {t('1. اختر مستند المكتب أو OpenDocument', '1. Upload Office or OpenDocument File')}
            </h2>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files[0];
                if (f) handleSelectOfficeFile(f);
              }}
              onClick={() => officeFileRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] p-6 text-center transition-colors hover:border-[var(--btn-primary)]"
            >
              <Upload className="h-8 w-8 text-[var(--accent-text)]" />
              <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                {t('اسحب الملف هنا أو انقر للاختيار', 'Drop document here or click to browse')}
              </p>
              <p className="mt-1 text-xs font-mono-tabular text-[var(--text-secondary)]">
                DOCX · ODT · XLSX · ODS · PPTX · ODP · CSV
              </p>
              <input
                ref={officeFileRef}
                type="file"
                accept=".docx,.odt,.xlsx,.ods,.pptx,.odp,.csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleSelectOfficeFile(f);
                  e.target.value = '';
                }}
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                {t('أو جرّب مباشرة بنماذج اختبارية عربية جاهزة:', 'Or test instantly with bilingual samples:')}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['docx', 'odt', 'xlsx', 'ods', 'pptx', 'odp'] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => handleLoadOfficeSample(kind)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-bold uppercase text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                  >
                    <Sparkles className="h-3 w-3 text-[var(--accent-text)]" />
                    .{kind}
                  </button>
                ))}
              </div>
            </div>

            {officeFile && detectedKind && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-bold text-[var(--text-primary)]">{officeFile.name}</span>
                  <span className="font-mono-tabular font-bold uppercase text-emerald-500">{detectedKind}</span>
                </div>
                <div className="mt-1 font-mono-tabular text-[var(--text-secondary)]">
                  {t('الحجم:', 'Size:')} {formatBytes(officeFile.size)}
                </div>
              </div>
            )}

            <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
              <label className="block text-xs font-bold text-[var(--text-primary)]">
                {t('2. صيغة التصدير المطلوبة:', '2. Output Target Format:')}
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    { id: 'pdf', label: 'PDF' },
                    { id: 'png', label: 'PNG' },
                    { id: 'jpg', label: 'JPG' },
                    { id: 'html', label: 'HTML5' },
                  ] as const
                ).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setTargetFormat(fmt.id)}
                    className={`min-h-[38px] rounded-lg border text-xs font-bold transition-colors ${
                      targetFormat === fmt.id
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>

              {(detectedKind === 'xlsx' || detectedKind === 'ods' || detectedKind === 'csv') &&
                targetFormat !== 'html' && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-xs">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {t('اتجاه صفحات الجدول:', 'Sheet Page Orientation:')}
                    </span>
                    <div className="flex gap-1.5">
                      {(['landscape', 'portrait'] as const).map((ori) => (
                        <button
                          key={ori}
                          type="button"
                          onClick={() => setSheetOrientation(ori)}
                          className={`rounded px-2.5 py-1 text-xs font-semibold ${
                            sheetOrientation === ori
                              ? 'bg-[var(--btn-primary)] text-white'
                              : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {ori === 'landscape' ? t('أفقي', 'Landscape') : t('عمودي', 'Portrait')}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

              {targetFormat === 'jpg' && (
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-xs">
                  <div className="flex items-center justify-between font-semibold text-[var(--text-primary)]">
                    <span>{t('جودة صور JPG:', 'JPEG Export Quality:')}</span>
                    <span className="font-mono-tabular">{Math.round(jpgQuality * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={55}
                    max={98}
                    value={Math.round(jpgQuality * 100)}
                    onChange={(e) => setJpgQuality(Number(e.target.value) / 100)}
                    className="mt-2 w-full accent-[var(--btn-primary)]"
                  />
                </div>
              )}

              <button
                type="button"
                disabled={!officeFile || isConvertingOffice}
                onClick={handleRunOfficeConversion}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg brand-gradient px-4 py-2.5 text-sm font-bold text-white disabled:opacity-45"
              >
                <RefreshCw className={`h-4 w-4 ${isConvertingOffice ? 'animate-spin' : ''}`} />
                <span>
                  {isConvertingOffice
                    ? t('جارٍ التصيير والتحويل محليًا...', 'Rendering & Converting Locally...')
                    : t(`تحويل إلى ${targetFormat.toUpperCase()}`, `Convert to ${targetFormat.toUpperCase()}`)}
                </span>
              </button>
            </div>
          </div>

          {/* Result & Preview Panel */}
          <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {t('المعاينة والتنزيل', 'Preview & Download')}
              </h2>
              {officeResult && (
                <button
                  type="button"
                  onClick={() =>
                    downloadBytes(
                      officeResult.outputBytes,
                      officeResult.outputMimeType,
                      officeResult.outputFileName
                    )
                  }
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg brand-gradient px-4 py-2 text-xs font-bold text-white"
                >
                  <Download className="h-4 w-4" />
                  <span>
                    {t('تنزيل', 'Download')} {officeResult.outputFileName} (
                    {formatBytes(officeResult.outputBytes.byteLength)})
                  </span>
                </button>
              )}
            </div>

            {!officeResult ? (
              <div className="flex min-h-[300px] flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] p-8 text-center">
                <FileText className="h-10 w-10 text-[var(--text-secondary)] opacity-60" />
                <p className="mt-3 text-sm text-[var(--text-secondary)]">
                  {t(
                    'ارفع ملف Word / Excel / PowerPoint أو OpenDocument (.odt/.ods/.odp) أو اختر نموذجًا جاهزًا ثم اضغط تحويل.',
                    'Upload any DOCX/XLSX/PPTX/ODT/ODS/ODP/CSV file or pick a sample to generate PDF, PNG, JPG, or HTML outputs.'
                  )}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    {t(
                      `تم التحويل بنجاح من ${officeResult.sourceKind.toUpperCase()} إلى ${officeResult.targetFormat.toUpperCase()} (${officeResult.pageCount} صفحة) · الاتجاه: ${officeResult.isRtl ? 'عربي RTL' : 'LTR'}`,
                      `Converted ${officeResult.sourceKind.toUpperCase()} → ${officeResult.targetFormat.toUpperCase()} (${officeResult.pageCount} page(s)) · Direction: ${officeResult.isRtl ? 'RTL' : 'LTR'}`
                    )}
                  </span>
                </div>

                {officeResult.warnings.length > 0 && (
                  <div className="space-y-1.5">
                    {officeResult.warnings.map((w, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-xs text-[var(--text-secondary)]"
                      >
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                        <span>{t(w.messageAr, w.messageEn)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {officeResult.previewHtml ? (
                  <iframe
                    title="Sanitized HTML Preview"
                    sandbox=""
                    srcDoc={officeResult.previewHtml}
                    className="h-[360px] w-full rounded-xl border border-[var(--border-subtle)] bg-white"
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {officeResult.previewDataUrls.map((url, idx) => {
                      const imgItem = officeResult.imagePages[idx];
                      return (
                        <div
                          key={idx}
                          className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]"
                        >
                          <img
                            src={url}
                            alt={`Page ${idx + 1}`}
                            className="w-full border-b border-[var(--border-subtle)] bg-white object-contain"
                          />
                          <div className="flex items-center justify-between px-3 py-2 text-xs">
                            <span className="font-mono-tabular text-[var(--text-secondary)]">
                              {t('صفحة', 'Page')} {idx + 1} / {officeResult.pageCount}
                            </span>
                            {imgItem && (
                              <button
                                type="button"
                                onClick={() =>
                                  downloadBytes(imgItem.bytes, imgItem.mimeType, imgItem.fileName)
                                }
                                className="inline-flex items-center gap-1 font-semibold text-[var(--accent-text)] hover:underline"
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span>{imgItem.fileName}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: OPENDOCUMENT <-> OFFICE CONVERTER ==================== */}
      {mode === 'opendocument' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:sticky lg:top-[72px] lg:col-span-5 lg:self-start">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {t('التحويل المتبادل بين OpenDocument وOffice', 'Bidirectional OpenDocument ↔ Office Converter')}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {t(
                'يدعم التحويل في الاتجاهين: ODT ↔ DOCX، وODS ↔ XLSX/CSV، وODP ↔ PPTX، بالإضافة إلى التصدير المباشر إلى PDF بكامل دعم العربية واللغات العالمية.',
                'Supports true two-way conversion: ODT ↔ DOCX, ODS ↔ XLSX/CSV, and ODP ↔ PPTX plus PDF export across Arabic, Latin, Cyrillic, and CJK scripts.'
              )}
            </p>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files[0];
                if (f) handleSelectOdfFile(f);
              }}
              onClick={() => odfFileRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] p-6 text-center transition-colors hover:border-[var(--btn-primary)]"
            >
              <Upload className="h-8 w-8 text-[var(--accent-text)]" />
              <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                {t('ارفع .odt / .ods / .odp أو .docx / .xlsx / .pptx', 'Drop .odt/.ods/.odp or .docx/.xlsx/.pptx here')}
              </p>
              <input
                ref={odfFileRef}
                type="file"
                accept=".odt,.ods,.odp,.docx,.xlsx,.pptx"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleSelectOdfFile(f);
                  e.target.value = '';
                }}
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['odt', 'ods', 'odp', 'docx', 'xlsx', 'pptx'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => handleLoadOdfSample(kind)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-bold uppercase text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                >
                  <Sparkles className="h-3 w-3 text-[var(--accent-text)]" />
                  <span>.{kind}</span>
                </button>
              ))}
            </div>

            {odfFile && odfKind && (
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="truncate font-bold text-[var(--text-primary)]">{odfFile.name}</span>
                    <span className="font-mono-tabular font-bold uppercase text-emerald-500">.{odfKind}</span>
                  </div>
                </div>

                <label className="block text-xs font-bold text-[var(--text-primary)]">
                  {t('صيغة المخرَج المستهدفة:', 'Target Format:')}
                </label>
                <div className="flex flex-wrap gap-2">
                  {availableOdfTargets.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setOdfTarget(opt.id)}
                      className={`min-h-[38px] flex-1 rounded-lg border px-3 text-xs font-bold ${
                        odfTarget === opt.id
                          ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={isConvertingOdf}
                  onClick={handleRunOdfConversion}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg brand-gradient px-4 py-2.5 text-sm font-bold text-white disabled:opacity-45"
                >
                  <RefreshCw className={`h-4 w-4 ${isConvertingOdf ? 'animate-spin' : ''}`} />
                  <span>
                    {isConvertingOdf
                      ? t('جارٍ التحويل...', 'Converting...')
                      : t(`تحويل ${odfKind.toUpperCase()} ← ${odfTarget.toUpperCase()}`, `Convert ${odfKind.toUpperCase()} → ${odfTarget.toUpperCase()}`)}
                  </span>
                </button>
              </div>
            )}
          </div>

          <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {t('معاينة المستند المحوّل', 'Converted Document Output')}
              </h2>
              {odfResult && (
                <button
                  type="button"
                  onClick={() =>
                    downloadBytes(odfResult.outputBytes, odfResult.outputMimeType, odfResult.outputFileName)
                  }
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg brand-gradient px-4 py-2 text-xs font-bold text-white"
                >
                  <Download className="h-4 w-4" />
                  <span>
                    {t('تنزيل', 'Download')} {odfResult.outputFileName} (
                    {formatBytes(odfResult.outputBytes.byteLength)})
                  </span>
                </button>
              )}
            </div>

            {!odfResult ? (
              <div className="flex min-h-[280px] flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] p-8 text-center">
                <Presentation className="h-10 w-10 text-[var(--text-secondary)] opacity-60" />
                <p className="mt-3 text-sm text-[var(--text-secondary)]">
                  {t(
                    'ارفع أي مستند LibreOffice/OpenDocument أو جرّب النماذج الثلاثة لاستعراض التحويل المباشر.',
                    'Upload an ODT, ODS, or ODP file or pick any sample to inspect cross-format conversion.'
                  )}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    {t(
                      `تم التحويل بنجاح: ${odfResult.sourceKind.toUpperCase()} ← ${odfResult.targetFormat.toUpperCase()} (${odfResult.pageOrSheetCount} عناصر) · ${odfResult.isRtl ? 'RTL عربي' : 'LTR'}`,
                      `Converted ${odfResult.sourceKind.toUpperCase()} → ${odfResult.targetFormat.toUpperCase()} (${odfResult.pageOrSheetCount} items) · ${odfResult.isRtl ? 'RTL' : 'LTR'}`
                    )}
                  </span>
                </div>

                {odfResult.previewDataUrls.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {odfResult.previewDataUrls.map((url, i) => (
                      <img
                        key={i}
                        src={url}
                        alt={`ODF Page ${i + 1}`}
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-white object-contain"
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                    <div className="mb-2 text-xs font-bold text-[var(--text-secondary)]">
                      {t('ملخص البنية المستخرجة:', 'Extracted Structure Summary:')}
                    </div>
                    <ul className="space-y-1.5 text-xs font-mono-tabular text-[var(--text-primary)]">
                      {odfResult.previewTextLines.map((line, i) => (
                        <li key={i} dir="auto" className="truncate rounded bg-[var(--bg-surface)] px-2.5 py-1.5">
                          {line}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: CSV <-> EXCEL / ODS ==================== */}
      {mode === 'csv-xlsx' && (
        <div className="space-y-5">
          {/* Direction & Upload Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setCsvXlsxDir('csv-to-xlsx')}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 text-xs font-bold ${
                  csvXlsxDir === 'csv-to-xlsx'
                    ? 'brand-gradient text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                }`}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>{t('CSV ← Excel (.xlsx)', 'CSV → Excel (.xlsx)')}</span>
              </button>
              <button
                type="button"
                onClick={() => setCsvXlsxDir('xlsx-to-csv')}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 text-xs font-bold ${
                  csvXlsxDir === 'xlsx-to-csv'
                    ? 'brand-gradient text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                }`}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>{t('Excel (.xlsx) / ODS ← CSV', 'Excel (.xlsx) / ODS → CSV')}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleLoadSpreadsheetSample('xlsx')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>{t('نموذج XLSX', 'Sample XLSX')}</span>
              </button>
              <button
                type="button"
                onClick={() => handleLoadSpreadsheetSample('ods')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>{t('نموذج ODS', 'Sample ODS')}</span>
              </button>
              <button
                type="button"
                onClick={() => csvXlsxFileRef.current?.click()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--btn-primary)] bg-[var(--purple-panel)] px-3 text-xs font-bold text-[var(--accent-text)]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t('رفع CSV / XLSX / ODS', 'Upload CSV / XLSX / ODS')}</span>
              </button>
              <input
                ref={csvXlsxFileRef}
                type="file"
                accept=".csv,.tsv,.txt,.xlsx,.ods"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadSpreadsheetOrCsv(f);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {csvXlsxDir === 'csv-to-xlsx' ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:sticky lg:top-[72px] lg:col-span-5 lg:self-start">
                <label className="block text-sm font-bold text-[var(--text-primary)]">
                  {t('بيانات CSV المدخلة (أو عدّل النص مباشرة):', 'CSV Input Data:')}
                </label>
                <textarea
                  dir="auto"
                  rows={8}
                  value={csvInputText}
                  onChange={(e) => {
                    setCsvInputText(e.target.value);
                    setCsvRawBytes(null);
                  }}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 font-mono-tabular text-xs text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                      {t('الفاصل في CSV:', 'CSV Delimiter:')}
                    </label>
                    <select
                      value={csvDelimiterOpt}
                      onChange={(e) => setCsvDelimiterOpt(e.target.value as 'auto' | ',' | ';' | '\t')}
                      className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                    >
                      <option value="auto">{t('اكتشاف تلقائي', 'Auto Detect')}</option>
                      <option value=",">{t('فاصلة (,)', 'Comma (,)')}</option>
                      <option value=";">{t('فاصلة منقوطة (;)', 'Semicolon (;)')}</option>
                      <option value={'\t'}>{t('جدولة (Tab)', 'Tab (\\t)')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                      {t('صيغة الجدول الناتج:', 'Target Workbook Format:')}
                    </label>
                    <select
                      value={csvTargetFormat}
                      onChange={(e) => setCsvTargetFormat(e.target.value as 'xlsx' | 'ods')}
                      className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                    >
                      <option value="xlsx">Excel (.xlsx)</option>
                      <option value="ods">OpenDocument (.ods)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                      {t('اسم ورقة العمل:', 'Worksheet Title:')}
                    </label>
                    <input
                      type="text"
                      value={xlsxSheetName}
                      onChange={(e) => setXlsxSheetName(e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                      {t('اسم الملف الناتج:', 'Output File Name:')}
                    </label>
                    <input
                      type="text"
                      value={csvFileStem}
                      onChange={(e) => setCsvFileStem(e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 font-mono-tabular text-xs text-[var(--text-primary)]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isProcessingCsvXlsx}
                  onClick={() => handleRunCsvToXlsx()}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg brand-gradient px-4 text-sm font-bold text-white"
                >
                  <RefreshCw className={`h-4 w-4 ${isProcessingCsvXlsx ? 'animate-spin' : ''}`} />
                  <span>
                    {csvTargetFormat === 'ods'
                      ? t('بناء ملف OpenDocument (.ods)', 'Build OpenDocument (.ods) Sheet')
                      : t('بناء ملف Excel (.xlsx)', 'Build Excel (.xlsx) Workbook')}
                  </span>
                </button>
              </div>

              <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {csvToXlsxRes?.targetFormat === 'ods'
                      ? t('معاينة ورقة OpenDocument الناتجة', 'Generated ODS Preview')
                      : t('معاينة ورقة Excel الناتجة', 'Generated XLSX Preview')}
                  </h3>
                  {csvToXlsxRes && (
                    <button
                      type="button"
                      onClick={() =>
                        downloadBytes(
                          csvToXlsxRes.outputBytes,
                          csvToXlsxRes.outputMimeType,
                          csvToXlsxRes.outputFileName
                        )
                      }
                      className="inline-flex min-h-[38px] items-center gap-2 rounded-lg brand-gradient px-4 text-xs font-bold text-white"
                    >
                      <Download className="h-4 w-4" />
                      <span>
                        {t('تنزيل', 'Download')} {csvToXlsxRes.outputFileName} (
                        {formatBytes(csvToXlsxRes.outputBytes.byteLength)})
                      </span>
                    </button>
                  )}
                </div>

                {csvToXlsxRes && (
                  <>
                    <div className="flex flex-wrap gap-3 text-xs font-mono-tabular text-[var(--text-secondary)]">
                      <span>
                        {t('الفاصل المكتشف:', 'Detected Delimiter:')}{' '}
                        {csvToXlsxRes.delimiterUsed === '\t' ? 'TAB' : csvToXlsxRes.delimiterUsed}
                      </span>
                      <span>·</span>
                      <span>
                        {csvToXlsxRes.sheet.rowCount} × {csvToXlsxRes.sheet.colCount}
                      </span>
                      <span>·</span>
                      <span>{csvToXlsxRes.sheet.isRtl ? 'RTL عربي' : 'LTR'}</span>
                      {csvToXlsxRes.encodingInfo && (
                        <>
                          <span>·</span>
                          <span>{csvToXlsxRes.encodingInfo}</span>
                        </>
                      )}
                      {csvToXlsxRes.detectedScripts && csvToXlsxRes.detectedScripts.length > 0 && (
                        <>
                          <span>·</span>
                          <span>{csvToXlsxRes.detectedScripts.join(', ')}</span>
                        </>
                      )}
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                      <table className="w-full border-collapse text-xs">
                        <tbody>
                          {csvToXlsxRes.sheet.rows.slice(0, 15).map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className={
                                rIdx === 0
                                  ? 'bg-[var(--purple-panel)] font-bold text-[var(--accent-text)]'
                                  : 'border-t border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                              }
                            >
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} dir="auto" className="border-e border-[var(--border-subtle)] px-3 py-2">
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={includeBom}
                    onChange={(e) => setIncludeBom(e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                  <span>
                    {t(
                      'تضمين UTF-8 BOM في ملف CSV (لضمان قراءة العربية في Excel)',
                      'Include UTF-8 BOM for Arabic Excel compatibility'
                    )}
                  </span>
                </label>

                {sheetToCsvRes?.zipBytes && sheetToCsvRes.zipFileName && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadBytes(
                        sheetToCsvRes.zipBytes!,
                        'application/zip',
                        sheetToCsvRes.zipFileName!
                      )
                    }
                    className="inline-flex min-h-[38px] items-center gap-2 rounded-lg brand-gradient px-4 text-xs font-bold text-white"
                  >
                    <Download className="h-4 w-4" />
                    <span>
                      {t('تنزيل جميع الأوراق (ZIP)', 'Download All Sheets (ZIP)')}
                    </span>
                  </button>
                )}
              </div>

              {!sheetToCsvRes ? (
                <div className="flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] p-8 text-center">
                  <FileSpreadsheet className="h-10 w-10 text-[var(--text-secondary)] opacity-60" />
                  <p className="mt-3 text-sm text-[var(--text-secondary)]">
                    {t(
                      'ارفع ملف .xlsx أو .ods أو انقر على «نموذج XLSX / ODS» أعلاه لاستخراج جميع أوراقه إلى ملفات CSV نظيفة.',
                      'Upload an .xlsx or .ods file or pick a sample above to extract every sheet cleanly into UTF-8 BOM CSV.'
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {sheetToCsvRes.workbook.sheets.map((sh, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveSheetIdx(idx)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                          activeSheetIdx === idx
                            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {sh.name} ({sh.rowCount}×{sh.colCount})
                      </button>
                    ))}
                  </div>

                  {sheetToCsvRes.csvFiles[activeSheetIdx] && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-tabular text-xs font-bold text-[var(--text-primary)]">
                          {sheetToCsvRes.csvFiles[activeSheetIdx].fileName}
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(sheetToCsvRes.csvFiles[activeSheetIdx].csvText, `csv-${activeSheetIdx}`)
                            }
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>
                              {copiedKey === `csv-${activeSheetIdx}`
                                ? t('تم النسخ', 'Copied')
                                : t('نسخ CSV', 'Copy CSV')}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              downloadText(
                                sheetToCsvRes.csvFiles[activeSheetIdx].csvText,
                                'text/csv;charset=utf-8',
                                sheetToCsvRes.csvFiles[activeSheetIdx].fileName
                              )
                            }
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg brand-gradient px-3 text-xs font-bold text-white"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>{t('تنزيل CSV', 'Download CSV')}</span>
                          </button>
                        </div>
                      </div>

                      <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                        <table className="w-full border-collapse text-xs">
                          <tbody>
                            {sheetToCsvRes.workbook.sheets[activeSheetIdx]?.rows.slice(0, 15).map((row, rIdx) => (
                              <tr
                                key={rIdx}
                                className={
                                  rIdx === 0
                                    ? 'bg-[var(--purple-panel)] font-bold text-[var(--accent-text)]'
                                    : 'border-t border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                                }
                              >
                                {row.map((cell, cIdx) => (
                                  <td key={cIdx} dir="auto" className="border-e border-[var(--border-subtle)] px-3 py-2">
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
