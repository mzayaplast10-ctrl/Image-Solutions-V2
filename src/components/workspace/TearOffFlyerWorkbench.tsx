import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Download,
  FileDown,
  ImagePlus,
  Loader2,
  Megaphone,
  Scissors,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { useHistory } from '../../hooks/useHistory.ts';
import { formatBytes } from '../../lib/imageEngine.ts';
import {
  buildFlyerPdfBytes,
  createDefaultFlyerState,
  exportFlyerPngBlob,
  FLYER_A4_HEIGHT,
  FLYER_A4_WIDTH,
  FLYER_ACCENT_COLORS,
  FLYER_PRESETS,
  getFlyerPreset,
  renderTearOffFlyerToContext,
  type FlyerPresetId,
  type FlyerStripDirection,
  type TearOffFlyerState,
} from '../../lib/tearOffFlyerEngine.ts';
import { HistoryControls } from './HistoryControls.tsx';

function createSampleProductSvgDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="480" viewBox="0 0 800 480">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f1f5f9"/>
        <stop offset="100%" stop-color="#e2e8f0"/>
      </linearGradient>
    </defs>
    <rect width="800" height="480" fill="url(#bg)"/>
    <circle cx="400" cy="240" r="145" fill="#b91c1c" opacity="0.12"/>
    <g fill="none" stroke="#1e293b" stroke-width="14" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="275" cy="300" r="76" stroke="#b91c1c"/>
      <circle cx="525" cy="300" r="76" stroke="#b91c1c"/>
      <path d="M275 300 L370 190 H475 L525 300"/>
      <path d="M370 190 L405 300 H275"/>
      <path d="M350 165 H395"/>
      <path d="M460 155 H505 L525 300"/>
    </g>
    <circle cx="405" cy="300" r="16" fill="#0f172a"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function TearOffFlyerWorkbench() {
  const { lang, t } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const photoImgRef = useRef<HTMLImageElement | null>(null);

  const [photoLoadedTick, setPhotoLoadedTick] = useState(0);
  const [fontsTick, setFontsTick] = useState(0);
  const [isExporting, setIsExporting] = useState<'png' | 'pdf' | null>(null);
  const [lastExportInfo, setLastExportInfo] = useState<{ label: string; bytes: number } | null>(null);

  const initialFlyer = createDefaultFlyerState(lang === 'ar' ? 'ar' : 'en');
  const {
    state: flyer,
    set: setFlyer,
    undo,
    redo,
    reset: resetFlyer,
    canUndo,
    canRedo,
    historyCount,
    futureCount,
  } = useHistory<TearOffFlyerState>(initialFlyer, {
    maxSteps: 20,
    debounceMs: 220,
    enableShortcuts: true,
    allowInTextInputs: false,
  });

  // Sync photo image element whenever photoDataUrl changes (including Undo/Redo!)
  useEffect(() => {
    if (!flyer.photoDataUrl) {
      photoImgRef.current = null;
      setPhotoLoadedTick((v) => v + 1);
      return;
    }
    let active = true;
    const img = new Image();
    img.onload = () => {
      if (!active) return;
      photoImgRef.current = img;
      setPhotoLoadedTick((v) => v + 1);
    };
    img.onerror = () => {
      if (!active) return;
      photoImgRef.current = null;
      setPhotoLoadedTick((v) => v + 1);
    };
    img.src = flyer.photoDataUrl;
    return () => {
      active = false;
    };
  }, [flyer.photoDataUrl]);

  // Re-render once web fonts finish loading for crisp Arabic typography on canvas
  useEffect(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) return;
    let active = true;
    void document.fonts.ready.then(() => {
      if (active) setFontsTick((v) => v + 1);
    });
    return () => {
      active = false;
    };
  }, [flyer.fontFamily]);

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1.5);
    const targetW = Math.round(FLYER_A4_WIDTH * dpr);
    const targetH = Math.round(FLYER_A4_HEIGHT * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderTearOffFlyerToContext(ctx, flyer, photoImgRef.current, FLYER_A4_WIDTH, FLYER_A4_HEIGHT);
    ctx.restore();
  }, [flyer]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas, photoLoadedTick, fontsTick]);

  const applyPreset = (presetId: FlyerPresetId) => {
    const p = getFlyerPreset(presetId);
    setFlyer(
      (prev) => ({
        ...prev,
        presetId,
        accentColor: p.accentHex,
        badgeText: prev.lang === 'ar' ? p.badgeAr : p.badgeEn,
        headline: prev.lang === 'ar' ? p.sampleTitleAr : p.sampleTitleEn,
        priceTag: prev.lang === 'ar' ? p.samplePriceAr : p.samplePriceEn,
        details: prev.lang === 'ar' ? p.sampleDetailsAr : p.sampleDetailsEn,
        location: prev.lang === 'ar' ? p.sampleLocationAr : p.sampleLocationEn,
      }),
      { immediate: true }
    );
  };

  const switchFlyerLang = (nextLang: 'ar' | 'en') => {
    const p = getFlyerPreset(flyer.presetId);
    setFlyer(
      (prev) => ({
        ...prev,
        lang: nextLang,
        badgeText: nextLang === 'ar' ? p.badgeAr : p.badgeEn,
        headline: nextLang === 'ar' ? p.sampleTitleAr : p.sampleTitleEn,
        priceTag: nextLang === 'ar' ? p.samplePriceAr : p.samplePriceEn,
        details: nextLang === 'ar' ? p.sampleDetailsAr : p.sampleDetailsEn,
        location: nextLang === 'ar' ? p.sampleLocationAr : p.sampleLocationEn,
        contactLabel: nextLang === 'ar' ? 'أحمد — للتواصل' : 'Call / Text Alex',
        fontFamily:
          nextLang === 'ar'
            ? '"Cairo", "IBM Plex Sans Arabic", sans-serif'
            : '"Inter", "Plus Jakarta Sans", sans-serif',
      }),
      { immediate: true }
    );
  };

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFlyer((prev) => ({ ...prev, photoDataUrl: reader.result as string }), { immediate: true });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleExportPng = async () => {
    setIsExporting('png');
    try {
      const res = await exportFlyerPngBlob(flyer, photoImgRef.current, 2);
      if (!res) return;
      setLastExportInfo({ label: 'PNG A4 (2x)', bytes: res.blob.size });
      downloadBlob(res.blob, `tear-off-flyer-${flyer.presetId}.png`);
    } finally {
      setIsExporting(null);
    }
  };

  const handleExportPdf = async () => {
    setIsExporting('pdf');
    try {
      const res = await exportFlyerPngBlob(flyer, photoImgRef.current, 2);
      if (!res) return;
      const pngBytes = new Uint8Array(await res.blob.arrayBuffer());
      const pdfBytes = await buildFlyerPdfBytes(pngBytes);
      const copy = new Uint8Array(pdfBytes.byteLength);
      copy.set(pdfBytes);
      const pdfBlob = new Blob([copy.buffer], { type: 'application/pdf' });
      setLastExportInfo({ label: 'PDF A4', bytes: pdfBlob.size });
      downloadBlob(pdfBlob, `tear-off-flyer-${flyer.presetId}.pdf`);
    } finally {
      setIsExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
            <Megaphone className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {t('صانع إعلانات الورق بأشرطة أرقام قابلة للقص (A4)', 'Printable A4 Tear-Off Flyer Maker')}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {t(
                'صمم إعلاناً ورقياً جاهزاً للطباعة مع أشرطة سفلية عمودية تحمل رقم الهاتف وخطوط قص بالمقص — تصدير PDF أو PNG محلياً.',
                'Design print-ready A4 flyers with vertical tear-off phone strips and dashed cut guides — export crisp PDF or PNG locally.'
              )}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
          <button
            type="button"
            onClick={() => switchFlyerLang('ar')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
              flyer.lang === 'ar'
                ? 'brand-gradient text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t('ملصق عربي (RTL)', 'Arabic (RTL)')}
          </button>
          <button
            type="button"
            onClick={() => switchFlyerLang('en')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
              flyer.lang === 'en'
                ? 'brand-gradient text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t('ملصق إنجليزي (LTR)', 'English (LTR)')}
          </button>
        </div>
      </div>

      {/* Category Presets */}
      <div className="flex flex-wrap items-center gap-2">
        {FLYER_PRESETS.map((preset) => {
          const active = flyer.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                active
                  ? 'border-transparent text-white shadow-sm'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
              }`}
              style={active ? { backgroundColor: preset.accentHex } : undefined}
            >
              {t(preset.labelAr, preset.labelEn)}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Live A4 Preview Stage */}
        <div className="space-y-4 lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="mx-auto max-w-[560px] overflow-hidden rounded-lg border border-slate-300 bg-white shadow-lg">
              <canvas
                ref={canvasRef}
                width={FLYER_A4_WIDTH}
                height={FLYER_A4_HEIGHT}
                className="block h-auto w-full aspect-[794/1123]"
                aria-label={t('معاينة الإعلان الورقي A4 بأشرطة الأرقام', 'Live A4 printable tear-off flyer preview')}
              />
            </div>

            {/* Unified Undo/Redo Bar Directly Below A4 Preview */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border-subtle)] pt-3">
              <HistoryControls
                canUndo={canUndo}
                canRedo={canRedo}
                onUndo={undo}
                onRedo={redo}
                onReset={() => resetFlyer(createDefaultFlyerState(flyer.lang))}
                historyCount={historyCount}
                futureCount={futureCount}
                compact
              />
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                <Scissors className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>A4 · 210×297 mm · {flyer.stripCount} {t('أشرطة قص', 'strips')}</span>
              </span>
            </div>
          </div>

          {/* Export Actions */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isExporting !== null}
                onClick={() => void handleExportPdf()}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl brand-gradient px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
              >
                {isExporting === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
                <span>{t('تصدير PDF جاهز للطباعة (A4)', 'Download Printable A4 PDF')}</span>
              </button>

              <button
                type="button"
                disabled={isExporting !== null}
                onClick={() => void handleExportPng()}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-5 py-2.5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
              >
                {isExporting === 'png' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                <span>{t('تصدير PNG عالي الدقة (2x)', 'Download 2x PNG')}</span>
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                <span>{t('تصميم وتصدير محلي 100% — بدون علامة مائية.', '100% local generation — zero watermarks.')}</span>
              </div>
              {lastExportInfo && (
                <span className="font-mono-tabular text-[var(--text-muted)]">
                  {lastExportInfo.label} · {formatBytes(lastExportInfo.bytes)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Form Controls Sidebar */}
        <aside className="space-y-4 lg:col-span-5">
          {/* Flyer Text Content */}
          <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <h3 className="text-xs font-bold text-[var(--text-primary)]">
              {t('محتوى الإعلان', 'Flyer Content')}
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="flyer-badge" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                  {t('الشريط العلوي (التصنيف)', 'Top Banner Label')}
                </label>
                <input
                  id="flyer-badge"
                  type="text"
                  value={flyer.badgeText}
                  onChange={(e) => setFlyer((prev) => ({ ...prev, badgeText: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-bold text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label htmlFor="flyer-price" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                  {t('السعر / المكافأة / الوسم', 'Price / Badge / Reward')}
                </label>
                <input
                  id="flyer-price"
                  type="text"
                  value={flyer.priceTag}
                  onChange={(e) => setFlyer((prev) => ({ ...prev, priceTag: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-bold text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="flyer-headline" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                {t('العنوان الرئيسي', 'Main Headline')}
              </label>
              <input
                id="flyer-headline"
                type="text"
                value={flyer.headline}
                onChange={(e) => setFlyer((prev) => ({ ...prev, headline: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-bold text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label htmlFor="flyer-details" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                {t('التفاصيل والمميزات (كل نقطة في سطر)', 'Details & Highlights (one bullet per line)')}
              </label>
              <textarea
                id="flyer-details"
                rows={4}
                value={flyer.details}
                onChange={(e) => setFlyer((prev) => ({ ...prev, details: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label htmlFor="flyer-location" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                {t('الموقع / الحي (اختياري)', 'Location / Area (Optional)')}
              </label>
              <input
                id="flyer-location"
                type="text"
                value={flyer.location}
                onChange={(e) => setFlyer((prev) => ({ ...prev, location: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs text-[var(--text-primary)]"
              />
            </div>
          </div>

          {/* Photo Upload Card */}
          <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <h3 className="text-xs font-bold text-[var(--text-primary)]">
              {t('صورة الإعلان (اختياري)', 'Flyer Photo (Optional)')}
            </h3>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-bold text-white"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{flyer.photoDataUrl ? t('تغيير الصورة', 'Change Photo') : t('رفع صورة', 'Upload Photo')}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setFlyer((prev) => ({ ...prev, photoDataUrl: createSampleProductSvgDataUrl() }), { immediate: true })
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>{t('صورة نموذجية', 'Sample Photo')}</span>
              </button>
              {flyer.photoDataUrl && (
                <button
                  type="button"
                  onClick={() => setFlyer((prev) => ({ ...prev, photoDataUrl: null }), { immediate: true })}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t('حذف', 'Remove')}</span>
                </button>
              )}
            </div>
            {flyer.photoDataUrl && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[var(--text-secondary)]">{t('طريقة الاحتواء:', 'Image Fit:')}</span>
                {(['cover', 'contain'] as const).map((fit) => (
                  <button
                    key={fit}
                    type="button"
                    onClick={() => setFlyer((prev) => ({ ...prev, photoFit: fit }), { immediate: true })}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                      flyer.photoFit === fit
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {fit === 'cover' ? t('ملء الإطار (Cover)', 'Cover') : t('إظهار كامل (Contain)', 'Contain')}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Tear-Off Contact Strips Settings */}
          <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <h3 className="text-xs font-bold text-[var(--text-primary)]">
              {t('أشرطة الأرقام السفلية القابلة للقص', 'Bottom Tear-Off Contact Strips')}
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="strip-phone" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                  {t('رقم الهاتف في كل شريط', 'Phone Number')}
                </label>
                <input
                  id="strip-phone"
                  type="text"
                  dir="ltr"
                  value={flyer.contactPhone}
                  onChange={(e) => setFlyer((prev) => ({ ...prev, contactPhone: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 font-mono-tabular text-xs font-bold text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label htmlFor="strip-name" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                  {t('الاسم / الوصف القصير', 'Contact Name / Label')}
                </label>
                <input
                  id="strip-name"
                  type="text"
                  value={flyer.contactLabel}
                  onChange={(e) => setFlyer((prev) => ({ ...prev, contactLabel: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-bold text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="strip-count" className="text-[var(--text-secondary)]">
                  {t('عدد أشرطة القص', 'Number of Tear-Off Strips')}
                </label>
                <span className="font-mono-tabular font-bold text-[var(--text-primary)]">{flyer.stripCount}</span>
              </div>
              <input
                id="strip-count"
                type="range"
                min={4}
                max={10}
                step={1}
                value={flyer.stripCount}
                onChange={(e) => setFlyer((prev) => ({ ...prev, stripCount: Number(e.target.value) }))}
                className="mt-1.5 w-full accent-[var(--btn-primary)]"
              />
            </div>

            <div className="flex items-center gap-2">
              {(['up', 'down'] as FlyerStripDirection[]).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setFlyer((prev) => ({ ...prev, stripDirection: dir }), { immediate: true })}
                  className={`flex-1 rounded-lg border px-3 py-1.5 text-[11px] font-semibold ${
                    flyer.stripDirection === dir
                      ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                  }`}
                >
                  {dir === 'up' ? t('اتجاه النص: لأعلى ↑', 'Rotate Text Up ↑') : t('اتجاه النص: لأسفل ↓', 'Rotate Text Down ↓')}
                </button>
              ))}
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[var(--text-primary)]">
              <span>{t('إظهار خطوط القص المنقّطة', 'Show dashed cut lines')}</span>
              <input
                type="checkbox"
                checked={flyer.showCutGuides}
                onChange={(e) => setFlyer((prev) => ({ ...prev, showCutGuides: e.target.checked }), { immediate: true })}
                className="h-4 w-4 rounded accent-[var(--btn-primary)]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[var(--text-primary)]">
              <span>{t('إظهار رموز المقص ✂', 'Show scissors cut icons ✂')}</span>
              <input
                type="checkbox"
                checked={flyer.showScissorsIcons}
                onChange={(e) => setFlyer((prev) => ({ ...prev, showScissorsIcons: e.target.checked }), { immediate: true })}
                className="h-4 w-4 rounded accent-[var(--btn-primary)]"
              />
            </label>
          </div>

          {/* Accent Color */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <h3 className="text-xs font-bold text-[var(--text-primary)]">
              {t('اللون المميز للإعلان', 'Flyer Accent Color')}
            </h3>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {FLYER_ACCENT_COLORS.map((hex) => {
                const selected = flyer.accentColor.toUpperCase() === hex.toUpperCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    aria-label={hex}
                    onClick={() => setFlyer((prev) => ({ ...prev, accentColor: hex }), { immediate: true })}
                    className={`h-7 w-7 rounded-full border-2 transition-transform ${
                      selected
                        ? 'scale-110 border-white ring-2 ring-[var(--btn-primary)]'
                        : 'border-[var(--border-subtle)] hover:scale-105'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
              <input
                type="color"
                value={flyer.accentColor}
                onChange={(e) => setFlyer((prev) => ({ ...prev, accentColor: e.target.value }))}
                className="h-7 w-9 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0"
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
