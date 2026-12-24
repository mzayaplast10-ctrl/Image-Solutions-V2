import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  ImagePlus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { useHistory } from '../../hooks/useHistory.ts';
import { HistoryControls } from './HistoryControls.tsx';
import {
  analyzePhotoLuma,
  PHOTO_RESTORE_PRESETS,
  restoreAndColorizeRgba,
  type LumaAnalysis,
  type PhotoRestoreOptions,
} from '../../lib/photoColorizerEngine.ts';

const DEFAULT_OPTS: PhotoRestoreOptions = {
  presetId: 'natural-warm',
  colorizeStrength: 78,
  autoLevels: true,
  contrast: 12,
  brightness: 4,
  warmth: 8,
  sharpness: 32,
  denoise: 25,
  saturation: 112,
};

function createSampleFadedBwCanvas(): string {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 440;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  // Faded sky/background
  const bg = ctx.createLinearGradient(0, 0, 0, 440);
  bg.addColorStop(0, '#c8c8c8');
  bg.addColorStop(0.65, '#9d9d9d');
  bg.addColorStop(1, '#686868');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 640, 440);

  // Soft hills & old archway silhouette
  ctx.fillStyle = '#808080';
  ctx.beginPath();
  ctx.moveTo(0, 320);
  ctx.quadraticCurveTo(180, 210, 360, 290);
  ctx.quadraticCurveTo(520, 230, 640, 310);
  ctx.lineTo(640, 440);
  ctx.lineTo(0, 440);
  ctx.closePath();
  ctx.fill();

  // Sun glow
  ctx.fillStyle = '#dcdcdc';
  ctx.beginPath();
  ctx.arc(490, 120, 48, 0, Math.PI * 2);
  ctx.fill();

  // Classic building blocks
  ctx.fillStyle = '#5e5e5e';
  ctx.fillRect(140, 210, 120, 140);
  ctx.fillStyle = '#b4b4b4';
  ctx.fillRect(160, 235, 28, 36);
  ctx.fillRect(210, 235, 28, 36);
  ctx.fillRect(184, 292, 34, 58);

  // Subtle vintage film grain
  const img = ctx.getImageData(0, 0, 640, 440);
  for (let i = 0; i < img.data.length; i += 4) {
    const noise = ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 18 - 9;
    img.data[i] = Math.min(255, Math.max(0, img.data[i] + noise));
    img.data[i + 1] = Math.min(255, Math.max(0, img.data[i + 1] + noise));
    img.data[i + 2] = Math.min(255, Math.max(0, img.data[i + 2] + noise));
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

export function PhotoColorizerWorkbench() {
  const { lang, t } = useApp();
  const isRtl = lang === 'ar';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fullSourceRef = useRef<HTMLImageElement | null>(null);

  const [fileName, setFileName] = useState('restored-photo');
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [processedUrl, setProcessedUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<LumaAnalysis | null>(null);
  const {
    state: opts,
    set: setOptsHistory,
    undo: undoOpts,
    redo: redoOpts,
    canUndo,
    canRedo,
    historyCount,
    futureCount,
  } = useHistory<PhotoRestoreOptions>(DEFAULT_OPTS, { maxSteps: 20, debounceMs: 250 });
  const [splitPct, setSplitPct] = useState(50);
  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg' | 'webp'>('jpeg');
  const [isProcessing, setIsProcessing] = useState(false);

  const processPreview = useCallback((img: HTMLImageElement, settings: PhotoRestoreOptions) => {
    const maxDim = 1080;
    const nw = img.naturalWidth || img.width;
    const nh = img.naturalHeight || img.height;
    const scale = Math.min(1, maxDim / Math.max(nw, nh));
    const pw = Math.max(1, Math.round(nw * scale));
    const ph = Math.max(1, Math.round(nh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = pw;
    canvas.height = ph;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, pw, ph);
    const imgData = ctx.getImageData(0, 0, pw, ph);
    setAnalysis(analyzePhotoLuma(imgData.data));

    const restored = restoreAndColorizeRgba(imgData.data, pw, ph, settings);
    ctx.putImageData(new ImageData(new Uint8ClampedArray(restored), pw, ph), 0, 0);
    setProcessedUrl(canvas.toDataURL('image/png'));
  }, []);

  const loadFromUrl = useCallback(
    (url: string, label: string) => {
      const img = new Image();
      img.onload = () => {
        fullSourceRef.current = img;
        setFileName(label.replace(/\.[^/.]+$/, '') || 'restored-photo');
        setSourceUrl(url);
        processPreview(img, opts);
      };
      img.src = url;
    },
    [opts, processPreview]
  );

  const handleFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          loadFromUrl(reader.result, file.name);
        }
      };
      reader.readAsDataURL(file);
    },
    [loadFromUrl]
  );

  // Support Ctrl+V image paste
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) handleFile(f);
          break;
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleFile]);

  // Re-run restoration debounced on option change
  useEffect(() => {
    const img = fullSourceRef.current;
    if (!img) return;
    setIsProcessing(true);
    const timer = window.setTimeout(() => {
      processPreview(img, opts);
      setIsProcessing(false);
    }, 90);
    return () => window.clearTimeout(timer);
  }, [opts, processPreview]);

  const handleDownload = useCallback(() => {
    const img = fullSourceRef.current;
    if (!img) return;
    // Cap full export at 2400px max side to prevent browser memory stalls
    const maxDim = 2400;
    const nw = img.naturalWidth || img.width;
    const nh = img.naturalHeight || img.height;
    const scale = Math.min(1, maxDim / Math.max(nw, nh));
    const ew = Math.max(1, Math.round(nw * scale));
    const eh = Math.max(1, Math.round(nh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = ew;
    canvas.height = eh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, ew, eh);
    const data = ctx.getImageData(0, 0, ew, eh);
    const restored = restoreAndColorizeRgba(data.data, ew, eh, opts);
    ctx.putImageData(new ImageData(new Uint8ClampedArray(restored), ew, eh), 0, 0);

    const mime = exportFormat === 'png' ? 'image/png' : exportFormat === 'webp' ? 'image/webp' : 'image/jpeg';
    const ext = exportFormat === 'jpeg' ? 'jpg' : exportFormat;
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fileName}-restored.${ext}`;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      mime,
      0.92
    );
  }, [exportFormat, fileName, opts]);

  const update = <K extends keyof PhotoRestoreOptions>(key: K, value: PhotoRestoreOptions[K]) => {
    const immediate = key === 'presetId' || key === 'autoLevels';
    setOptsHistory((prev) => ({ ...prev, [key]: value }), { immediate });
  };

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-secondary)]">
        <div className="flex items-center gap-2">
          <Wand2 className="h-4 w-4 text-[var(--accent-text)] shrink-0" />
          <span>
            {t(
              'ترميم وتلوين فني محلي 100% عبر موازنة الإضاءة والتدرج اللوني الذكي (دون رفع الصور لأي خادم).',
              '100% local luminance-guided photo restoration & split-tone colorization — zero server uploads.'
            )}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadFromUrl(createSampleFadedBwCanvas(), 'vintage-sample')}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <span>{t('تجربة صورة قديمة', 'Try Vintage Sample')}</span>
          </button>
          {sourceUrl && (
            <button
              type="button"
              onClick={() => setOptsHistory(DEFAULT_OPTS, { immediate: true })}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t('إعادة الضبط', 'Reset Sliders')}</span>
            </button>
          )}
        </div>
      </div>

      {!sourceUrl ? (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) handleFile(f);
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
          className="cursor-pointer rounded-2xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-14 text-center transition-colors hover:border-[var(--btn-primary)] hover:bg-[var(--bg-elevated)]"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
            <Upload className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[var(--text-primary)]">
            {t('ارفع صورة قديمة بالأبيض والأسود أو باهتة', 'Upload an old B&W or faded photo')}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--text-secondary)]">
            {t(
              'يدعم JPG وPNG وWebP واللصق المباشر (Ctrl+V) مع مقارنة تفاعلية قبل وبعد.',
              'Supports JPG, PNG, WebP, and Ctrl+V paste with an interactive before/after slider.'
            )}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Before / After Preview */}
          <div className="space-y-4 lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 text-[var(--text-secondary)]">
                  <span className="font-bold text-[var(--text-primary)]">
                    {t('مقارنة قبل / بعد', 'Before / After Compare')}
                  </span>
                  {analysis && (
                    <span>
                      ·{' '}
                      {analysis.isLikelyGrayscale
                        ? t('أبيض وأسود', 'Grayscale B&W')
                        : t('صورة ملونة', 'Color Photo')}
                      {analysis.isFaded ? t(' · باهتة (يُنصح بـ Auto Levels)', ' · Faded (Auto Levels active)') : ''}
                    </span>
                  )}
                  {isProcessing && (
                    <span className="text-[var(--accent-text)]">{t('جاري التحديث...', 'Updating...')}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 font-semibold text-[var(--accent-text)] hover:underline"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{t('تغيير الصورة', 'Change Photo')}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFile(f);
                  }}
                />
              </div>

              <div className="relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-black/80 select-none">
                {/* Base: Restored / Colorized */}
                {processedUrl && (
                  <img
                    src={processedUrl}
                    alt={t('الصورة بعد التلوين والتحسين', 'Restored and colorized photo')}
                    className="block max-h-[460px] w-full object-contain"
                  />
                )}
                {/* Overlay: Original clipped by slider */}
                <img
                  src={sourceUrl}
                  alt={t('الصورة الأصلية', 'Original photo')}
                  className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                  style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                />
                {/* Divider line */}
                <div
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white shadow"
                  style={{ left: `${splitPct}%` }}
                />
                <span className="pointer-events-none absolute top-3 left-3 rounded bg-black/65 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {t('قبل', 'Before')}
                </span>
                <span className="pointer-events-none absolute top-3 right-3 rounded bg-[var(--btn-primary)]/85 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {t('بعد', 'After')}
                </span>
              </div>

              <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
                <span>{t('موضع المقارنة', 'Split Slider')}</span>
                <input
                  dir="ltr"
                  type="range"
                  min={0}
                  max={100}
                  value={splitPct}
                  onChange={(e) => setSplitPct(Number(e.target.value))}
                  aria-label={t('شريط مقارنة قبل وبعد', 'Before and after split slider')}
                  className="flex-1 accent-[var(--btn-primary)]"
                />
                <span className="font-mono-tabular">{splitPct}%</span>
              </div>
              {/* History Controls bar directly below preview */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                <HistoryControls
                  canUndo={canUndo}
                  canRedo={canRedo}
                  onUndo={undoOpts}
                  onRedo={redoOpts}
                  historyCount={historyCount}
                  futureCount={futureCount}
                  onReset={() => setOptsHistory(DEFAULT_OPTS, { immediate: true })}
                  resetLabelAr="إعادة الضبط"
                  resetLabelEn="Reset"
                />
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <SlidersHorizontal className="h-4 w-4 text-[var(--accent-text)]" />
                <span>{t('قوالب التلوين والترميم', 'Colorization & Restoration Controls')}</span>
              </div>

              {/* Presets */}
              <div className="grid grid-cols-2 gap-2">
                {PHOTO_RESTORE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => update('presetId', preset.id)}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                      opts.presetId === preset.id
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border border-white/40"
                      style={{
                        background: `linear-gradient(135deg, rgb(${preset.shadow.r},${preset.shadow.g},${preset.shadow.b}), rgb(${preset.midtone.r},${preset.midtone.g},${preset.midtone.b}), rgb(${preset.highlight.r},${preset.highlight.g},${preset.highlight.b}))`,
                      }}
                    />
                    <span className="truncate">{t(preset.labelAr, preset.labelEn)}</span>
                  </button>
                ))}
              </div>

              {/* Auto Levels toggle */}
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-xs font-bold text-[var(--text-primary)]">
                <span>{t('استعادة البهتان والتباين تلقائيًا (Auto Levels)', 'Auto Fade Recovery (Auto Levels)')}</span>
                <input
                  type="checkbox"
                  checked={opts.autoLevels}
                  onChange={(e) => update('autoLevels', e.target.checked)}
                  className="h-4 w-4 accent-[var(--btn-primary)]"
                />
              </label>

              {/* Sliders */}
              <div className="space-y-3 text-xs">
                {[
                  { key: 'colorizeStrength' as const, label: t('قوة التلوين', 'Colorize Strength'), min: 0, max: 100 },
                  { key: 'contrast' as const, label: t('التباين', 'Contrast'), min: -40, max: 50 },
                  { key: 'brightness' as const, label: t('السطوع', 'Brightness'), min: -40, max: 40 },
                  { key: 'warmth' as const, label: t('الدفء اللوني', 'Warmth'), min: -40, max: 40 },
                  { key: 'saturation' as const, label: t('التشبع اللوني', 'Saturation'), min: 0, max: 180 },
                  { key: 'denoise' as const, label: t('تنعيم الحبيبات القديمة', 'Film Grain Denoise'), min: 0, max: 100 },
                  { key: 'sharpness' as const, label: t('تعزيز الوضوح والحدّة', 'Clarity & Sharpness'), min: 0, max: 100 },
                ].map((s) => (
                  <div key={s.key} className="space-y-1">
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <span>{s.label}</span>
                      <span className="font-mono-tabular font-bold text-[var(--text-primary)]">{opts[s.key]}</span>
                    </div>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      value={opts[s.key]}
                      onChange={(e) => update(s.key, Number(e.target.value))}
                      className="w-full accent-[var(--btn-primary)]"
                    />
                  </div>
                ))}
              </div>

              {/* Export format */}
              <div className="flex items-center gap-2 pt-1">
                {(['jpeg', 'png', 'webp'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setExportFormat(fmt)}
                    className={`flex-1 rounded-lg border px-2 py-2 text-xs font-bold uppercase ${
                      exportFormat === fmt
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                    }`}
                  >
                    {fmt === 'jpeg' ? 'JPG' : fmt}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl brand-gradient px-5 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
              >
                <Download className="h-4 w-4" />
                <span>{t('تحميل الصورة المُرمّمة والملوّنة', 'Download Restored Photo')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
