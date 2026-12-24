import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ImagePlus,
  RotateCcw,
  Scissors,
  Sparkles,
  Sticker,
  Type,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { useHistory } from '../../hooks/useHistory.ts';
import { formatBytes } from '../../lib/imageEngine.ts';
import { HistoryControls } from './HistoryControls.tsx';
import {
  evaluateStickerFileLimits,
  exportStickerCanvasBlob,
  renderStickerToCanvas,
  STICKER_CANVAS_SIZE,
  type StickerFormat,
  type StickerOptions,
  type StickerShape,
  type StickerTextPosition,
} from '../../lib/whatsappStickerEngine.ts';

const DEFAULT_OPTIONS: StickerOptions = {
  shape: 'rounded',
  fitMode: 'contain',
  outlineEnabled: true,
  outlineColor: '#FFFFFF',
  outlineWidthPx: 14,
  removeEdgeBg: false,
  bgTolerance: 34,
  captionText: '',
  captionPosition: 'bottom',
  captionColor: '#FFFFFF',
  captionStrokeColor: '#0F172A',
  captionFontSize: 48,
  paddingPx: 12,
  format: 'webp',
  webpQuality: 0.86,
  shadowEnabled: true,
};

function createSampleStickerDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#8b5cf6"/>
        <stop offset="100%" stop-color="#ec4899"/>
      </linearGradient>
    </defs>
    <circle cx="300" cy="300" r="215" fill="url(#g)"/>
    <circle cx="230" cy="255" r="28" fill="#1e1b4b"/>
    <circle cx="370" cy="255" r="28" fill="#1e1b4b"/>
    <circle cx="222" cy="245" r="9" fill="#ffffff"/>
    <circle cx="362" cy="245" r="9" fill="#ffffff"/>
    <path d="M 210 340 Q 300 430 390 340" fill="none" stroke="#1e1b4b" stroke-width="26" stroke-linecap="round"/>
    <ellipse cx="185" cy="315" rx="28" ry="16" fill="#fda4af" opacity="0.7"/>
    <ellipse cx="415" cy="315" rx="28" ry="16" fill="#fda4af" opacity="0.7"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function WhatsAppStickerWorkbench() {
  const { lang, t } = useApp();
  const isRtl = lang === 'ar';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [fileName, setFileName] = useState('sticker');
  const {
    state: options,
    set: setOptionsHistory,
    undo: undoOptions,
    redo: redoOptions,
    reset: resetOptionsHistory,
    canUndo,
    canRedo,
    historyCount,
    futureCount,
  } = useHistory<StickerOptions>(DEFAULT_OPTIONS, { maxSteps: 20, debounceMs: 220 });
  const [exportedBytes, setExportedBytes] = useState<number>(0);
  const [isExporting, setIsExporting] = useState(false);

  const loadImageFromUrl = useCallback((url: string, label: string) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      setSourceImg(img);
      setFileName(label.replace(/\.[^/.]+$/, '') || 'sticker');
    };
    img.src = url;
  }, []);

  const handleFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          loadImageFromUrl(reader.result, file.name);
        }
      };
      reader.readAsDataURL(file);
    },
    [loadImageFromUrl]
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

  // Live render + measure output size
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceImg) return;
    renderStickerToCanvas(canvas, sourceImg, options);

    let cancelled = false;
    const timer = window.setTimeout(() => {
      exportStickerCanvasBlob(canvas, options.format, options.webpQuality)
        .then((blob) => {
          if (!cancelled) setExportedBytes(blob.size);
        })
        .catch(() => {});
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [options, sourceImg]);

  const handleDownload = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceImg) return;
    setIsExporting(true);
    try {
      const blob = await exportStickerCanvasBlob(canvas, options.format, options.webpQuality);
      setExportedBytes(blob.size);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName}-512x512.${options.format}`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setIsExporting(false);
    }
  }, [fileName, options.format, options.webpQuality, sourceImg]);

  const limits = evaluateStickerFileLimits(exportedBytes, options.format);
  const update = <K extends keyof StickerOptions>(key: K, value: StickerOptions[K]) => {
    const immediate = key === 'shape' || key === 'fitMode' || key === 'outlineEnabled' || key === 'removeEdgeBg' || key === 'shadowEnabled' || key === 'format' || key === 'captionPosition';
    setOptionsHistory((prev) => ({ ...prev, [key]: value }), { immediate });
  };

  const shapes: Array<{ id: StickerShape; ar: string; en: string }> = [
    { id: 'original', ar: 'أصلي', en: 'Original' },
    { id: 'rounded', ar: 'مربع ناعم', en: 'Rounded' },
    { id: 'circle', ar: 'دائري', en: 'Circle' },
    { id: 'heart', ar: 'قلب', en: 'Heart' },
    { id: 'star', ar: 'نجمة', en: 'Star' },
  ];

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-secondary)]">
        <div className="flex items-center gap-2">
          <Sticker className="h-4 w-4 text-[var(--accent-text)] shrink-0" />
          <span>
            {t(
              'تصميم ملصقات بمقاس 512×512 بكسل متوافق مع واتساب وتيليجرام محليًا 100% — يدعم اللصق بـ Ctrl+V.',
              '100% local 512×512 sticker studio ready for WhatsApp & Telegram — supports Ctrl+V paste.'
            )}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadImageFromUrl(createSampleStickerDataUrl(), 'sample-emoji')}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <span>{t('تجربة مثال', 'Load Sample')}</span>
          </button>
          {sourceImg && (
            <button
              type="button"
              onClick={() => {
                setSourceImg(null);
                resetOptionsHistory(DEFAULT_OPTIONS);
                setExportedBytes(0);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t('صورة جديدة', 'Reset')}</span>
            </button>
          )}
        </div>
      </div>

      {!sourceImg ? (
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
            {t('ارفع صورة أو الصقها (Ctrl+V) لصنع ملصقك', 'Upload or paste (Ctrl+V) an image to build your sticker')}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--text-secondary)]">
            {t(
              'يدعم PNG الشفاف وJPG وWebP ويحولها تلقائيًا لمقاس 512×512 بكسل مع حدود بيضاء ونص مخصص.',
              'Accepts transparent PNG, JPG, or WebP and outputs a crisp 512×512 sticker with die-cut outline and text.'
            )}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Preview Panel */}
          <div className="space-y-4 lg:sticky lg:top-[72px] lg:col-span-6 lg:self-start">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="mb-3 flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span className="font-semibold text-[var(--text-primary)]">
                  {t('معاينة الملصق (512×512)', 'Live Preview (512×512)')}
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 text-[var(--accent-text)] font-semibold hover:underline"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{t('تغيير الصورة', 'Change Image')}</span>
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

              <div
                className="mx-auto flex aspect-square max-w-[420px] items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)]"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.22) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.22) 75%)',
                  backgroundSize: '20px 20px',
                  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                }}
              >
                <canvas
                  ref={canvasRef}
                  width={STICKER_CANVAS_SIZE}
                  height={STICKER_CANVAS_SIZE}
                  className="h-full w-full object-contain"
                />
              </div>

              {/* Size compliance readout */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
                <span className="font-mono-tabular font-bold text-[var(--text-primary)]">
                  512×512 · {options.format.toUpperCase()} · {formatBytes(exportedBytes)}
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      limits.withinWhatsApp ? 'text-emerald-500' : 'text-amber-500'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {limits.withinWhatsApp
                      ? t('واتساب (≤ 100 KB)', 'WhatsApp OK (≤ 100 KB)')
                      : t('واتساب (قلّل الجودة)', 'WhatsApp (> 100 KB)')}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      limits.withinTelegram ? 'text-emerald-500' : 'text-amber-500'
                    }`}
                  >
                    {limits.withinTelegram
                      ? t('تيليجرام (≤ 512 KB)', 'Telegram OK (≤ 512 KB)')
                      : t('تيليجرام (> 512 KB)', 'Telegram (> 512 KB)')}
                  </span>
                </div>
              </div>
              {/* History Controls bar directly below preview */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                <HistoryControls
                  canUndo={canUndo}
                  canRedo={canRedo}
                  onUndo={undoOptions}
                  onRedo={redoOptions}
                  historyCount={historyCount}
                  futureCount={futureCount}
                  onReset={() => setOptionsHistory(DEFAULT_OPTIONS, { immediate: true })}
                  resetLabelAr="إعادة الضبط"
                  resetLabelEn="Reset"
                />
              </div>
            </div>
          </div>

          {/* Controls Panel */}
          <div className="space-y-4 lg:col-span-6">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
              {/* Shape & Fit */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold text-[var(--text-primary)]">
                  {t('شكل الملصق', 'Sticker Shape')}
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {shapes.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => update('shape', s.id)}
                      className={`rounded-lg border px-2 py-2 text-[11px] font-bold transition-colors ${
                        options.shape === s.id
                          ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      {t(s.ar, s.en)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Remove Solid Edge Background */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 space-y-2.5">
                <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-bold text-[var(--text-primary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Scissors className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    {t('حذف الخلفية الموحّدة حول الصورة', 'Remove solid background from borders')}
                  </span>
                  <input
                    type="checkbox"
                    checked={options.removeEdgeBg}
                    onChange={(e) => update('removeEdgeBg', e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                </label>
                {options.removeEdgeBg && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[var(--text-secondary)]">
                      <span>{t('درجة حساسية إزالة الخلفية', 'Tolerance')}</span>
                      <span className="font-mono-tabular">{options.bgTolerance}</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={90}
                      value={options.bgTolerance}
                      onChange={(e) => update('bgTolerance', Number(e.target.value))}
                      className="w-full accent-[var(--btn-primary)]"
                    />
                  </div>
                )}
              </div>

              {/* Outline Controls */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 space-y-3">
                <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-[var(--text-primary)]">
                  <span>{t('حدود الملصق الخارجية (Outline)', 'Die-Cut Sticker Outline')}</span>
                  <input
                    type="checkbox"
                    checked={options.outlineEnabled}
                    onChange={(e) => update('outlineEnabled', e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                </label>
                {options.outlineEnabled && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <div className="flex justify-between text-[11px] text-[var(--text-secondary)]">
                        <span>{t('سُمك الحدود', 'Width')}</span>
                        <span className="font-mono-tabular">{options.outlineWidthPx}px</span>
                      </div>
                      <input
                        type="range"
                        min={2}
                        max={24}
                        value={options.outlineWidthPx}
                        onChange={(e) => update('outlineWidthPx', Number(e.target.value))}
                        className="mt-1 w-full accent-[var(--btn-primary)]"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--text-secondary)]">{t('لون الحدود', 'Color')}</span>
                      <div className="flex items-center gap-1.5">
                        {['#FFFFFF', '#FDE047', '#0F172A', '#EC4899'].map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => update('outlineColor', hex)}
                            aria-label={hex}
                            className={`h-6 w-6 rounded-full border-2 ${
                              options.outlineColor.toUpperCase() === hex
                                ? 'border-[var(--btn-primary)]'
                                : 'border-[var(--border-subtle)]'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                        <input
                          type="color"
                          value={options.outlineColor}
                          onChange={(e) => update('outlineColor', e.target.value)}
                          className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent"
                        />
                      </div>
                    </div>
                  </div>
                )}
                <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={options.shadowEnabled}
                    onChange={(e) => update('shadowEnabled', e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                  <span>{t('ظل خفيف خلف الحدود لإبراز الملصق', 'Subtle drop shadow behind outline')}</span>
                </label>
              </div>

              {/* Caption Text */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                  <Type className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span>{t('نص مخصص على الملصق (اختياري)', 'Custom Sticker Caption (optional)')}</span>
                </div>
                <input
                  type="text"
                  value={options.captionText}
                  onChange={(e) => update('captionText', e.target.value)}
                  placeholder={t('مثال: صباح الخير أو تمام 👍', 'e.g. Awesome! or Good Morning')}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)]"
                />
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <select
                    value={options.captionPosition}
                    onChange={(e) => update('captionPosition', e.target.value as StickerTextPosition)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    <option value="bottom">{t('أسفل', 'Bottom')}</option>
                    <option value="top">{t('أعلى', 'Top')}</option>
                  </select>
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                    <span>{t('اللون', 'Fill')}</span>
                    <input
                      type="color"
                      value={options.captionColor}
                      onChange={(e) => update('captionColor', e.target.value)}
                      className="h-6 w-7 cursor-pointer bg-transparent"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                    <span>{t('إطار', 'Stroke')}</span>
                    <input
                      type="color"
                      value={options.captionStrokeColor}
                      onChange={(e) => update('captionStrokeColor', e.target.value)}
                      className="h-6 w-7 cursor-pointer bg-transparent"
                    />
                  </div>
                  <input
                    type="number"
                    min={24}
                    max={80}
                    value={options.captionFontSize}
                    onChange={(e) => update('captionFontSize', Number(e.target.value) || 48)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 font-mono-tabular text-xs text-[var(--text-primary)]"
                  />
                </div>
              </div>

              {/* Export Format & Quality */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="grid grid-cols-2 gap-1.5">
                  {(['webp', 'png'] as StickerFormat[]).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => update('format', fmt)}
                      className={`rounded-lg border px-3 py-2 text-xs font-bold uppercase ${
                        options.format === fmt
                          ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
                {options.format === 'webp' && (
                  <div>
                    <div className="flex justify-between text-[11px] text-[var(--text-secondary)]">
                      <span>{t('جودة WebP', 'WebP Quality')}</span>
                      <span className="font-mono-tabular">{Math.round(options.webpQuality * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.4}
                      max={1}
                      step={0.02}
                      value={options.webpQuality}
                      onChange={(e) => update('webpQuality', Number(e.target.value))}
                      className="w-full accent-[var(--btn-primary)]"
                    />
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleDownload()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl brand-gradient px-5 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                <span>
                  {t(
                    `تحميل الملصق 512×512 (${options.format.toUpperCase()})`,
                    `Download 512×512 Sticker (${options.format.toUpperCase()})`
                  )}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
