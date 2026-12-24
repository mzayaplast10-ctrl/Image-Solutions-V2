import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCheck2,
  Layers,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes } from '../../lib/imageEngine.ts';
import { flattenPdfAcroFormAndAnnotations } from '../../lib/pdfSecurityEngine.ts';
import {
  burnAnnotationsAndFlattenBrowser,
  generateSecuritySamplePdfBrowser,
} from '../../lib/pdfSecurityBrowser.ts';

type FlattenMode = 'standard' | 'rasterize';
type RasterDpi = 150 | 300;

interface FlattenOutputSummary {
  bytes: Uint8Array;
  url: string;
  filename: string;
  mode: FlattenMode;
  dpi: RasterDpi | null;
  pageCount: number;
  originalSize: number;
  outputSize: number;
  flattenedFormFields: number;
  clearedAnnotations: number;
}

export function FlattenPdfWorkbench() {
  const { t } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceBytes, setSourceBytes] = useState<Uint8Array | null>(null);
  const [mode, setMode] = useState<FlattenMode>('standard');
  const [dpi, setDpi] = useState<RasterDpi>(150);
  const [stripAnnotations, setStripAnnotations] = useState<boolean>(true);
  const [password, setPassword] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<FlattenOutputSummary | null>(null);

  useEffect(() => {
    return () => {
      if (result?.url) {
        URL.revokeObjectURL(result.url);
      }
    };
  }, [result?.url]);

  const loadPdfFile = useCallback(
    async (file: File) => {
      setErrorMsg(null);
      if (
        file.type &&
        file.type !== 'application/pdf' &&
        !file.name.toLowerCase().endsWith('.pdf')
      ) {
        setErrorMsg(
          t(
            'يرجى اختيار ملف PDF صالح بامتداد .pdf فقط.',
            'Please select a valid .pdf document file.'
          )
        );
        return;
      }

      try {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        if (bytes.length < 5) {
          throw new Error(
            t('الملف فارغ أو تالف ولا يمكن قراءته.', 'The file appears empty or corrupted.')
          );
        }
        setResult((prev) => {
          if (prev?.url) URL.revokeObjectURL(prev.url);
          return null;
        });
        setSourceFile(file);
        setSourceBytes(bytes);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('تعذر قراءة ملف PDF.', 'Unable to read the selected PDF file.')
        );
      }
    },
    [t]
  );

  const handleLoadSample = useCallback(async () => {
    setErrorMsg(null);
    setIsProcessing(true);
    try {
      const sampleFile = await generateSecuritySamplePdfBrowser();
      await loadPdfFile(sampleFile);
    } catch {
      setErrorMsg(
        t('تعذر توليد نموذج PDF التجريبي.', 'Could not generate the sample PDF.')
      );
    } finally {
      setIsProcessing(false);
    }
  }, [loadPdfFile, t]);

  const handleFlatten = useCallback(async () => {
    if (!sourceBytes || !sourceFile) return;
    setErrorMsg(null);
    setIsProcessing(true);

    try {
      const cleanName = sourceFile.name.replace(/\.pdf$/i, '') || 'document';
      let outBytes: Uint8Array;
      let pageCount = 0;
      let flattenedFormFields = 0;
      let clearedAnnotations = 0;

      if (mode === 'standard') {
        const res = await flattenPdfAcroFormAndAnnotations(sourceBytes.slice(), {
          flattenForms: true,
          stripRemainingAnnotations: stripAnnotations,
          password: password.trim() || undefined,
        });
        outBytes = res.pdfBytes;
        pageCount = res.pageCount;
        flattenedFormFields = res.flattenedFormFields;
        clearedAnnotations = res.clearedAnnotations;
      } else {
        // Convert DPI relative to standard 72 pt/in PDF viewport scale
        const dpiScale = dpi === 300 ? 300 / 72 : 150 / 72;
        const res = await burnAnnotationsAndFlattenBrowser(sourceBytes.slice(), {
          password: password.trim() || undefined,
          dpiScale,
        });
        outBytes = res.pdfBytes;
        pageCount = res.pageCount;
      }

      const blob = new Blob([outBytes as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);

      setResult((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return {
          bytes: outBytes,
          url,
          filename: `${cleanName}-flattened.pdf`,
          mode,
          dpi: mode === 'rasterize' ? dpi : null,
          pageCount,
          originalSize: sourceBytes.byteLength,
          outputSize: outBytes.byteLength,
          flattenedFormFields,
          clearedAnnotations,
        };
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/password|encrypt/i.test(msg)) {
        setErrorMsg(
          t(
            'الملف محمي بكلمة مرور. أدخل كلمة المرور الصحيحة في الحقل المخصص ثم أعد المحاولة.',
            'This PDF is password-protected. Enter the correct password below and try again.'
          )
        );
      } else {
        setErrorMsg(
          t(
            'تعذر تسطيح الملف — قد يكون الملف تالفًا أو غير مدعوم. تأكد من سلامة PDF وحاول مجددًا.',
            'Failed to flatten this PDF — the file may be corrupted or unsupported.'
          )
        );
      }
    } finally {
      setIsProcessing(false);
    }
  }, [dpi, mode, password, sourceBytes, sourceFile, stripAnnotations, t]);

  const sizeDelta = result ? result.outputSize - result.originalSize : 0;
  const sizeDeltaPct =
    result && result.originalSize > 0
      ? Math.round((Math.abs(sizeDelta) / result.originalSize) * 100)
      : 0;

  return (
    <div className={sourceFile && sourceBytes ? 'grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start' : 'space-y-6'}>
      {/* Left/Main Column: Upload Dropzone & Result */}
      <div className={sourceFile && sourceBytes ? 'space-y-5 lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start' : 'space-y-6'}>
      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) void loadPdfFile(file);
        }}
        className={`rounded-2xl border-2 border-dashed p-6 md:p-8 text-center transition-colors ${
          isDragging
            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void loadPdfFile(file);
            e.target.value = '';
          }}
        />

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
          <Lock className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('تسطيح وقفل ملفات PDF لمنع التعديل', 'Flatten & Lock PDF Forms and Annotations')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'ادمج حقول النماذج التفاعلية والتعليقات والتواقيع نهائيًا داخل الصفحات لتصبح جاهزة للمشاركة كعقود وفواتير غير قابلة للتعديل — محليًا 100% دون رفع أي ملف.',
            'Permanently bake interactive form fields, signatures, and annotations into PDF pages so contracts and invoices cannot be altered — 100% locally with zero uploads.'
          )}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg brand-gradient px-5 py-2.5 text-sm font-bold text-white"
          >
            <Upload className="h-4 w-4" />
            <span>{t('اختر ملف PDF', 'Choose PDF File')}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleLoadSample()}
            disabled={isProcessing}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t('تحميل نموذج PDF تجريبي', 'Load Sample Form PDF')}</span>
          </button>
        </div>

        {sourceFile && sourceBytes && (
          <p className="mt-4 text-xs font-mono-tabular text-[var(--text-secondary)]">
            {sourceFile.name} · {formatBytes(sourceBytes.byteLength)}
          </p>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-400"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      </div>

      {/* Right Column: Flatten Options & Action */}
      {sourceFile && sourceBytes && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6 space-y-5 lg:col-span-5">
          <div>
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {t('اختر وضع التسطيح والقفل', 'Select Flatten & Lock Mode')}
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {t(
                'الوضع القياسي يحافظ على النصوص القابلة للنسخ والطباعة، بينما الوضع الكامل يحوّل كل صفحة لصورة غير قابلة للتعديل.',
                'Standard mode keeps selectable vector text, while Full Rasterize converts every page into flat non-editable image pages.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode('standard')}
              className={`rounded-xl border p-4 text-start transition-colors ${
                mode === 'standard'
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <Layers className="h-4 w-4 text-[var(--accent-text)]" />
                <span>{t('تسطيح قياسي (Vector Flatten)', 'Standard Vector Flatten')}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {t(
                  'يدمج حقول النماذج التفاعلية AcroForm ويزيل عناصر التحرير مع إبقاء حجم الملف صغيرًا والنصوص واضحة للبحث والنسخ.',
                  'Flattens interactive AcroForm fields and clears widget annotations while preserving crisp searchable text and compact file size.'
                )}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('rasterize')}
              className={`rounded-xl border p-4 text-start transition-colors ${
                mode === 'rasterize'
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                <span>{t('تسطيح وقفل كامل (Full Rasterize)', 'Full Rasterize Lock')}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {t(
                  'يحوّل كل صفحة مع تواقيعها وتعليقاتها ورسوماتها إلى طبقة صورة ثابتة تمامًا بدقة 150 أو 300 DPI لمنع أي تعديل لاحق.',
                  'Renders every page including visible annotations and signatures into permanently locked raster pages at 150 or 300 DPI.'
                )}
              </p>
            </button>
          </div>

          {mode === 'standard' ? (
            <label className="flex items-center gap-2.5 text-sm text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={stripAnnotations}
                onChange={(e) => setStripAnnotations(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border-subtle)] accent-[var(--btn-primary)]"
              />
              <span>
                {t(
                  'إزالة التعليقات والملاحظات التفاعلية المتبقية (/Annots) بعد تسطيح النماذج',
                  'Also clear remaining interactive annotations (/Annots) after flattening forms'
                )}
              </span>
            </label>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                {t('دقة التحويل:', 'Output Resolution:')}
              </span>
              {([150, 300] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setDpi(option)}
                  className={`min-h-[38px] rounded-lg px-4 py-1.5 font-mono-tabular text-xs font-bold transition-colors ${
                    dpi === option
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {option} DPI ·{' '}
                  {option === 150
                    ? t('مشاركة سريعة', 'Web / Fast')
                    : t('طباعة فائقة', 'Print Quality')}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-end">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                {t('كلمة مرور الفتح (اختياري للملفات المحمية)', 'PDF Open Password (optional if encrypted)')}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('اتركه فارغًا إن لم يكن محميًا', 'Leave blank if unlocked')}
                className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => void handleFlatten()}
              disabled={isProcessing}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg brand-gradient px-6 py-2.5 text-sm font-bold text-white disabled:opacity-60"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t('جاري تسطيح وقفل الملف...', 'Flattening & locking PDF...')}</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  <span>{t('تنفيذ التسطيح والقفل الآن', 'Flatten & Lock PDF Now')}</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Result Comparison & Download */}
      {result && (
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/5 p-5 md:p-6 space-y-5 lg:col-span-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-6 w-6 text-emerald-500 shrink-0" />
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {t('تم تسطيح وقفل ملف PDF بنجاح', 'PDF Flattened & Locked Successfully')}
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {result.mode === 'standard'
                    ? t('وضع التسطيح القياسي مع الحفاظ على النص المتجهي.', 'Standard Vector Flatten keeping selectable text.')
                    : t(`وضع القفل الكامل بدقة ${result.dpi} DPI (صفحات غير قابلة للتعديل).`, `Full Rasterize Lock at ${result.dpi} DPI (non-editable flat pages).`)}
                </p>
              </div>
            </div>

            <a
              href={result.url}
              download={result.filename}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg brand-gradient px-5 py-2.5 text-sm font-bold text-white"
            >
              <Download className="h-4 w-4" />
              <span>{t('تنزيل PDF المسطّح', 'Download Flattened PDF')}</span>
            </a>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
              <p className="text-xs text-[var(--text-secondary)]">{t('عدد الصفحات', 'Pages')}</p>
              <p className="mt-1 font-mono-tabular text-lg font-bold text-[var(--text-primary)]">
                {result.pageCount}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
              <p className="text-xs text-[var(--text-secondary)]">{t('الحجم قبل التسطيح', 'Original Size')}</p>
              <p className="mt-1 font-mono-tabular text-lg font-bold text-[var(--text-primary)]">
                {formatBytes(result.originalSize)}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
              <p className="text-xs text-[var(--text-secondary)]">{t('الحجم بعد التسطيح', 'Output Size')}</p>
              <p className="mt-1 font-mono-tabular text-lg font-bold text-[var(--text-primary)]">
                {formatBytes(result.outputSize)}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
              <p className="text-xs text-[var(--text-secondary)]">
                {result.mode === 'standard'
                  ? t('الحقول / التعليقات المسطّحة', 'Fields / Annots')
                  : t('فرق الحجم', 'Size Change')}
              </p>
              <p className="mt-1 font-mono-tabular text-lg font-bold text-[var(--text-primary)]">
                {result.mode === 'standard'
                  ? `${result.flattenedFormFields} / ${result.clearedAnnotations}`
                  : `${sizeDelta <= 0 ? '-' : '+'}${sizeDeltaPct}%`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <FileCheck2 className="h-4 w-4 text-emerald-500 shrink-0" />
            <span>{result.filename}</span>
          </div>
        </div>
      )}
    </div>
  );
}
