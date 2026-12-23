import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, ScanLine, ShieldCheck, Upload, X } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  buildExcelStateFromOcrPayload,
  buildTablePayloadFromBboxWords,
  extractWordsFromTesseractBlocks,
  type TesseractBlockLike,
} from '../../lib/excelTableOcrEngine.ts';
import { preprocessOcrBlob } from '../../lib/ocrProcessing.ts';
import {
  OCR_CORE_PATH,
  OCR_LOCAL_LANG_PATH,
  OCR_WORKER_PATH,
} from '../../lib/ocrLanguages.ts';
import type { ExcelTableState, TableDirection } from '../../lib/excelTableStudioEngine.ts';

interface ExcelTableOcrModalProps {
  open: boolean;
  onClose: () => void;
  onImport: (table: ExcelTableState, meta: { mergesCount: number; sourceName: string }) => void;
}

type OcrLangChoice = 'ara+eng' | 'ara' | 'eng';

const ALLOWED_MIME_REGEX = /^image\/(png|jpeg|jpg|webp|gif|bmp)$/i;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ExcelTableOcrModal({ open, onClose, onImport }: ExcelTableOcrModalProps) {
  const { lang, t } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [preview, setPreview] = useState<{
    file: File;
    dataUrl: string;
    width: number;
    height: number;
    byteSize: number;
    name: string;
  } | null>(null);
  const [ocrLang, setOcrLang] = useState<OcrLangChoice>('ara+eng');
  const [preferredDirection, setPreferredDirection] = useState<'auto' | TableDirection>('auto');
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setError(null);
      setProgressPct(0);
      setProgressLabel('');

      if (!ALLOWED_MIME_REGEX.test(file.type)) {
        setError(
          t(
            'صيغة الصورة غير مدعومة. يرجى اختيار صورة PNG أو JPG أو WebP أو GIF أو BMP.',
            'Unsupported image format. Please choose a PNG, JPG, WebP, GIF, or BMP image.'
          )
        );
        return;
      }

      if (file.size > 25 * 1024 * 1024) {
        setError(
          t(
            'حجم الملف كبير جداً (الحد الأقصى 25 ميجابايت).',
            'File is too large (max 25 MB).'
          )
        );
        return;
      }

      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Failed to read image'));
          reader.readAsDataURL(file);
        });

        const dims = await new Promise<{ w: number; h: number }>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
          img.onerror = () => reject(new Error('Invalid image'));
          img.src = dataUrl;
        });

        setPreview({
          file,
          dataUrl,
          width: dims.w,
          height: dims.h,
          byteSize: file.size,
          name: file.name || 'table-image.png',
        });
      } catch {
        setError(
          t(
            'تعذّرت قراءة ملف الصورة. تأكد من سلامة الصورة وأعد المحاولة.',
            'Could not read the image file. Please verify the file and retry.'
          )
        );
      }
    },
    [t]
  );

  // Support Ctrl+V pasting screenshots directly while modal is open
  useEffect(() => {
    if (!open) return;

    const onPaste = (e: ClipboardEvent) => {
      if (isAnalyzing) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void handleFile(blob);
            return;
          }
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isAnalyzing) {
        onClose();
      }
    };

    window.addEventListener('paste', onPaste);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, isAnalyzing, handleFile, onClose]);

  if (!open) return null;

  const handleAnalyze = async () => {
    if (!preview || isAnalyzing) return;
    setError(null);
    setIsAnalyzing(true);
    setProgressPct(5);
    setProgressLabel(t('جاري تجهيز الصورة وتحسين التباين...', 'Preparing image & enhancing contrast...'));

    let worker: import('tesseract.js').Worker | null = null;

    try {
      // 1. Soft non-destructive preprocessing for sharp OCR accuracy
      let sourceBlob: Blob = preview.file;
      try {
        const preprocessed = await preprocessOcrBlob(preview.file);
        sourceBlob = preprocessed.blob;
      } catch {
        sourceBlob = preview.file;
      }

      setProgressPct(12);
      setProgressLabel(t('جاري تحميل محرك OCR محلياً داخل المتصفح...', 'Loading local OCR engine dynamically...'));

      // 2. Lazy-load Tesseract.js dynamically ONLY on click so initial page load stays fast
      const { createWorker, PSM } = await import('tesseract.js');
      const langsToLoad = ocrLang === 'ara+eng' ? ['ara', 'eng'] : [ocrLang];

      worker = await createWorker(langsToLoad, 1, {
        workerPath: OCR_WORKER_PATH,
        corePath: OCR_CORE_PATH,
        langPath: OCR_LOCAL_LANG_PATH,
        gzip: true,
        cacheMethod: 'write',
        logger: (msg: { status?: string; progress?: number }) => {
          const pct = Math.round((msg.progress ?? 0) * 100);
          if (msg.status === 'loading tesseract core') {
            setProgressPct(Math.max(12, Math.min(28, 12 + Math.round(pct * 0.16))));
            setProgressLabel(t('جاري تحميل نواة المحرك محلياً...', 'Loading local OCR core...'));
          } else if (msg.status === 'loading language traineddata') {
            setProgressPct(Math.max(28, Math.min(58, 28 + Math.round(pct * 0.3))));
            setProgressLabel(
              t(
                'جاري تجهيز حزمة اللغة العربية/الإنجليزية محلياً...',
                'Loading local Arabic/English language data...'
              )
            );
          } else if (msg.status === 'initializing api') {
            setProgressPct(62);
            setProgressLabel(t('جاري تهيئة قراءة الجدول...', 'Initializing table recognition...'));
          } else if (msg.status === 'recognizing text') {
            setProgressPct(Math.max(62, Math.min(96, 62 + Math.round(pct * 0.34))));
            setProgressLabel(
              t(`جاري استخراج النصوص وإحداثيات الخلايا... ${pct}%`, `Extracting text & cell coordinates... ${pct}%`)
            );
          }
        },
      });

      await worker.setParameters({
        tessedit_pageseg_mode: PSM.AUTO,
        preserve_interword_spaces: '1',
      });

      const result = await worker.recognize(sourceBlob, {}, { text: true, blocks: true });

      setProgressPct(98);
      setProgressLabel(t('جاري ترتيب الصفوف والأعمدة...', 'Aligning rows & columns...'));

      const words = extractWordsFromTesseractBlocks(result.data.blocks as TesseractBlockLike[] | null);
      const uiLang: 'ar' | 'en' = lang === 'ar' ? 'ar' : 'en';
      const payload = buildTablePayloadFromBboxWords(words, {
        fallbackLang: uiLang,
        preferredDirection,
        fallbackRawText: result.data.text || '',
        title:
          preview.name.replace(/\.[^.]+$/, '').slice(0, 31) ||
          (lang === 'ar' ? 'جدول من صورة' : 'Image Table'),
      });

      const nextState = buildExcelStateFromOcrPayload(payload, uiLang, preferredDirection);
      setProgressPct(100);
      onImport(nextState, {
        mergesCount: nextState.merges.length,
        sourceName: preview.name,
      });
      setPreview(null);
      setError(null);
      setProgressPct(0);
      setProgressLabel('');
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(
              'تعذّر تحليل الصورة محلياً. جرّب صورة أوضح أو تحديد اللغة المناسبة.',
              'Failed to analyze the image locally. Try a clearer image or select the matching language.'
            )
      );
    } finally {
      if (worker) {
        await worker.terminate().catch(() => {});
      }
      setIsAnalyzing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (isAnalyzing) return;
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="excel-ocr-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isAnalyzing) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl">
        {/* Pinned Modal Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
              <ScanLine className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="excel-ocr-modal-title"
                className="text-base font-bold text-[var(--text-primary)]"
              >
                {t(
                  'استيراد جدول من صورة (OCR محلي 100%)',
                  'Import Table from Image (100% Local OCR)'
                )}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {t(
                  'يعمل محلياً بالكامل داخل متصفحك عبر Tesseract.js دون إرسال صورك لأي خادم، ويرتّب الكلمات إلى صفوف وأعمدة تلقائياً حسب إحداثياتها.',
                  'Runs 100% locally in your browser with lazy-loaded Tesseract.js — zero external APIs. Automatically arranges words into rows & columns from bounding boxes.'
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isAnalyzing}
            aria-label={t('إغلاق', 'Close')}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Internally Scrollable Modal Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {/* Privacy Badge */}
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              {t(
                'خصوصية تامة: تتم قراءة الصورة وتحليل الجدول محلياً داخل جهازك دون مفتاح API ودون رفع خارجي.',
                'Private & Offline-Ready: Image recognition runs locally in your browser with no API key required.'
              )}
            </span>
          </div>

          {/* Dropzone / Preview */}
          {!preview ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`flex min-h-[190px] cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                isDragging
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)] hover:border-[var(--btn-primary)]'
              }`}
            >
              <Upload className="h-9 w-9 text-[var(--accent-text)]" />
              <div>
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  {t(
                    'اضغط لاختيار صورة الجدول أو اسحبها وأفلتها هنا',
                    'Click to choose a table image or drag & drop it here'
                  )}
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {t(
                    'يمكنك أيضاً لصق لقطة شاشة مباشرة عبر Ctrl+V (PNG / JPG / WebP / GIF / BMP)',
                    'You can also paste a screenshot directly with Ctrl+V (PNG / JPG / WebP / GIF / BMP)'
                  )}
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
                onChange={(e) => {
                  void handleFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
                className="sr-only"
              />
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]">
              <div className="flex max-h-[240px] items-center justify-center overflow-hidden bg-slate-900/5 p-3 dark:bg-slate-950/50">
                <img
                  src={preview.dataUrl}
                  alt={t('معاينة صورة الجدول المرفوعة', 'Uploaded table image preview')}
                  className="max-h-[216px] w-auto rounded-lg object-contain shadow-xs"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-3.5 py-2 text-xs">
                <span className="truncate font-semibold text-[var(--text-primary)]">
                  {preview.name}
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-mono-tabular text-[var(--text-secondary)]">
                    {preview.width}×{preview.height} px · {formatBytes(preview.byteSize)}
                  </span>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => {
                      setPreview(null);
                      setError(null);
                      setProgressPct(0);
                      setProgressLabel('');
                    }}
                    className="font-bold text-rose-600 hover:underline disabled:opacity-40 cursor-pointer"
                  >
                    {t('تغيير الصورة', 'Change Image')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Language Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              {t('لغة النص في الصورة:', 'Recognition language:')}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ara+eng', ar: 'عربي + إنجليزي', en: 'Arabic + English' },
                  { id: 'ara', ar: 'عربي فقط', en: 'Arabic Only' },
                  { id: 'eng', ar: 'إنجليزي فقط', en: 'English Only' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => setOcrLang(opt.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                    ocrLang === opt.id
                      ? 'brand-gradient text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {t(opt.ar, opt.en)}
                </button>
              ))}
            </div>
          </div>

          {/* Direction Hint Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              {t('اتجاه أعمدة الجدول:', 'Table column direction:')}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'auto', ar: 'اكتشاف تلقائي', en: 'Auto Detect' },
                  { id: 'rtl', ar: 'عربي (RTL)', en: 'Arabic (RTL)' },
                  { id: 'ltr', ar: 'يسار لليمين (LTR)', en: 'Left-to-Right (LTR)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => setPreferredDirection(opt.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                    preferredDirection === opt.id
                      ? 'brand-gradient text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {t(opt.ar, opt.en)}
                </button>
              ))}
            </div>
          </div>

          {/* Live Progress Bar while Tesseract runs */}
          {isAnalyzing && (
            <div className="space-y-2 rounded-xl border border-[var(--btn-primary)]/40 bg-[var(--purple-panel)]/40 p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--accent-text)]">
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                  <span>{progressLabel}</span>
                </span>
                <span className="font-mono-tabular shrink-0">{progressPct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-page)]">
                <div
                  className="h-full rounded-full brand-gradient transition-all duration-200"
                  style={{ width: `${Math.max(4, Math.min(100, progressPct))}%` }}
                />
              </div>
            </div>
          )}

          <p className="text-[11px] text-[var(--text-secondary)]">
            {t(
              'ملاحظة: عند الاستيراد سيُفتح الجدول المستخرج داخل الورقة الحالية، ويمكنك دائماً التراجع بخطوة واحدة عبر زر «تراجع» (Ctrl+Z).',
              'Note: Importing loads the extracted table onto the active sheet; you can always revert with Undo (Ctrl+Z).'
            )}
          </p>

          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Pinned Modal Footer (Always Visible on Every Screen) */}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isAnalyzing}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40 cursor-pointer"
          >
            {t('إلغاء', 'Cancel')}
          </button>
          <button
            type="button"
            onClick={() => void handleAnalyze()}
            disabled={!preview || isAnalyzing}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-lg brand-gradient px-5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>
                  {t(
                    `جارٍ التحليل... ${progressPct}%`,
                    `Analyzing... ${progressPct}%`
                  )}
                </span>
              </>
            ) : (
              <>
                <ScanLine className="h-4 w-4" />
                <span>
                  {t('تحليل واستيراد الجدول', 'Analyze & Import Table')}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
