import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Code2,
  Copy,
  Download,
  Maximize2,
  Shuffle,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  PATTERN_PRESETS,
  PATTERN_TYPES,
  buildPatternCssSnippet,
  buildPatternDataUri,
  buildPatternStandaloneSvg,
  buildPatternSvgTile,
  renderPatternPngDataUrl,
  type BgPatternConfig,
  type PatternType,
} from '../../lib/bgPatternEngine.ts';

const EXPORT_SIZES = [
  { label: '1920×1080', w: 1920, h: 1080 },
  { label: '1080×1080', w: 1080, h: 1080 },
  { label: '1080×1920', w: 1080, h: 1920 },
  { label: '1200×630', w: 1200, h: 630 },
];

export function BgPatternGeneratorWorkbench() {
  const { theme, t } = useApp();

  const [config, setConfig] = useState<BgPatternConfig>({
    type: 'dots',
    fgColor: '#8B5CF6',
    bgColor: theme === 'dark' ? '#0F172A' : '#F8FAFC',
    size: 32,
    strokeWidth: 3,
    opacity: 45,
  });

  const [exportW, setExportW] = useState(1920);
  const [exportH, setExportH] = useState(1080);
  const [fullscreen, setFullscreen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  const dataUri = useMemo(() => buildPatternDataUri(config), [config]);
  const cssSnippet = useMemo(() => buildPatternCssSnippet(config), [config]);
  const tileSvg = useMemo(() => buildPatternSvgTile(config), [config]);

  const update = (patch: Partial<BgPatternConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleSwapColors = () => {
    setConfig((prev) => ({ ...prev, fgColor: prev.bgColor, bgColor: prev.fgColor }));
  };

  const handleRandomize = () => {
    const preset = PATTERN_PRESETS[Math.floor(Math.random() * PATTERN_PRESETS.length)];
    const type = PATTERN_TYPES[Math.floor(Math.random() * PATTERN_TYPES.length)].id;
    setConfig({
      ...preset.config,
      type,
      size: 20 + Math.floor(Math.random() * 52),
      opacity: 25 + Math.floor(Math.random() * 50),
    });
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadSvg = () => {
    const content = buildPatternStandaloneSvg(config, exportW, exportH);
    const blob = new Blob([content], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pattern-${config.type}-${exportW}x${exportH}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = async () => {
    setIsExporting(true);
    try {
      const dataUrl = await renderPatternPngDataUrl(config, exportW, exportH);
      if (!dataUrl) return;
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `pattern-${config.type}-${exportW}x${exportH}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Full-Width Preview Canvas */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] shadow-sm">
        <div
          className="relative h-64 w-full md:h-80 transition-colors"
          style={{
            backgroundColor: config.bgColor,
            backgroundImage: dataUri,
          }}
        >
          <div className="absolute inset-x-4 bottom-4 flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-lg bg-black/55 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-xs">
              {t(
                PATTERN_TYPES.find((p) => p.id === config.type)?.ar ?? config.type,
                PATTERN_TYPES.find((p) => p.id === config.type)?.en ?? config.type
              )}{' '}
              · {config.size}px
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRandomize}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-black/60 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-xs hover:bg-black/80 cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>{t('نمط عشوائي', 'Randomize')}</span>
              </button>
              <button
                type="button"
                onClick={() => setFullscreen(true)}
                aria-label={t('معاينة بملء الشاشة', 'Fullscreen preview')}
                className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-lg bg-black/60 text-white backdrop-blur-xs hover:bg-black/80 cursor-pointer"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Controls Column */}
        <section className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-6">
          <div>
            <h2 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
              {t('اختر النمط الهندسي (8 أشكال)', 'Geometric Pattern Type (8)')}
            </h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PATTERN_TYPES.map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => update({ type: pt.id as PatternType })}
                  className={`min-h-[40px] rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    config.type === pt.id
                      ? 'brand-gradient text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--btn-primary)]'
                  }`}
                >
                  {t(pt.ar, pt.en)}
                </button>
              ))}
            </div>
          </div>

          {/* Colors & Swap */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
            <label className="block text-xs font-bold text-[var(--text-secondary)]">
              {t('لون النمط', 'Foreground Color')}
              <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1.5">
                <input
                  type="color"
                  value={config.fgColor}
                  onChange={(e) => update({ fgColor: e.target.value.toUpperCase() })}
                  className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span dir="ltr" className="font-mono-tabular text-xs font-bold text-[var(--text-primary)]">
                  {config.fgColor}
                </span>
              </div>
            </label>

            <button
              type="button"
              onClick={handleSwapColors}
              aria-label={t('تبديل اللونين', 'Swap colors')}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--btn-primary)] cursor-pointer"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>

            <label className="block text-xs font-bold text-[var(--text-secondary)]">
              {t('لون الخلفية', 'Background Color')}
              <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1.5">
                <input
                  type="color"
                  value={config.bgColor}
                  onChange={(e) => update({ bgColor: e.target.value.toUpperCase() })}
                  className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span dir="ltr" className="font-mono-tabular text-xs font-bold text-[var(--text-primary)]">
                  {config.bgColor}
                </span>
              </div>
            </label>
          </div>

          {/* Sliders */}
          <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">
              {t('الحجم والتباعد (Tile Size)', 'Pattern Size & Spacing')}:{' '}
              <span className="font-mono-tabular text-[var(--text-primary)]">{config.size}px</span>
              <input
                type="range"
                min={16}
                max={140}
                value={config.size}
                onChange={(e) => update({ size: Number(e.target.value) })}
                className="mt-1 w-full accent-[var(--btn-primary)]"
              />
            </label>
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">
              {t('السماكة / نصف القطر (Stroke / Radius)', 'Stroke / Dot Size')}:{' '}
              <span className="font-mono-tabular text-[var(--text-primary)]">{config.strokeWidth}px</span>
              <input
                type="range"
                min={1}
                max={12}
                step={0.5}
                value={config.strokeWidth}
                onChange={(e) => update({ strokeWidth: Number(e.target.value) })}
                className="mt-1 w-full accent-[var(--btn-primary)]"
              />
            </label>
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">
              {t('شفافية النمط (Opacity)', 'Pattern Opacity')}:{' '}
              <span className="font-mono-tabular text-[var(--text-primary)]">{config.opacity}%</span>
              <input
                type="range"
                min={5}
                max={100}
                value={config.opacity}
                onChange={(e) => update({ opacity: Number(e.target.value) })}
                className="mt-1 w-full accent-[var(--btn-primary)]"
              />
            </label>
          </div>

          {/* Curated Presets */}
          <div className="border-t border-[var(--border-subtle)] pt-4">
            <h3 className="mb-2.5 text-xs font-bold text-[var(--text-secondary)]">
              {t('أنماط جاهزة للاستخدام الفوري (8)', 'Curated Presets (8)')}
            </h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PATTERN_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setConfig(preset.config)}
                  className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] text-center transition-colors hover:border-[var(--btn-primary)] cursor-pointer"
                >
                  <div
                    className="h-10 w-full"
                    style={{
                      backgroundColor: preset.config.bgColor,
                      backgroundImage: buildPatternDataUri(preset.config),
                    }}
                  />
                  <span className="block truncate px-1.5 py-1.5 text-[11px] font-bold text-[var(--text-primary)]">
                    {t(preset.nameAr, preset.nameEn)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Export & Code Column */}
        <div className="space-y-5 lg:sticky lg:top-[72px] lg:col-span-6 lg:self-start">
          {/* CSS Code */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Code2 className="h-4 w-4 text-[var(--accent-text)]" />
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  {t('كود CSS الجاهز (SVG Data URI)', 'Ready CSS Snippet')}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy('svg-raw', tileSvg)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] cursor-pointer"
                >
                  {copiedKey === 'svg-raw' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedKey === 'svg-raw' ? t('تم!', 'Copied!') : 'SVG'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy('pat-css', cssSnippet)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-1 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
                >
                  {copiedKey === 'pat-css' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedKey === 'pat-css' ? t('تم النسخ!', 'Copied!') : t('نسخ CSS', 'Copy CSS')}</span>
                </button>
              </div>
            </div>
            <pre
              dir="ltr"
              className="mt-3 max-h-[160px] overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono-tabular text-[11px] leading-relaxed text-[var(--text-primary)]"
            >
              {cssSnippet}
            </pre>
          </section>

          {/* Download SVG & High-Res PNG */}
          <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              {t('تحميل النمط كملف SVG أو PNG عالي الدقة', 'Export as SVG or High-Res PNG')}
            </h2>

            <div className="flex flex-wrap gap-1.5">
              {EXPORT_SIZES.map((sz) => (
                <button
                  key={sz.label}
                  type="button"
                  onClick={() => {
                    setExportW(sz.w);
                    setExportH(sz.h);
                  }}
                  className={`rounded-md px-2.5 py-1.5 font-mono-tabular text-[11px] font-bold cursor-pointer ${
                    exportW === sz.w && exportH === sz.h
                      ? 'brand-gradient text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--btn-primary)]'
                  }`}
                >
                  {sz.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--btn-primary)] bg-[var(--bg-page)] px-4 py-2 text-xs font-bold text-[var(--accent-text)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>{t('تحميل SVG متجهي', 'Download SVG')}</span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleDownloadPng()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl brand-gradient px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>
                  {isExporting
                    ? t('جارٍ التصدير...', 'Rendering...')
                    : t(`تحميل PNG (${exportW}×${exportH})`, `Download PNG (${exportW}×${exportH})`)}
                </span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Fullscreen Live Pattern Modal */}
      {fullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex flex-col justify-between p-6"
          style={{ backgroundColor: config.bgColor, backgroundImage: dataUri }}
        >
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setFullscreen(false)}
              aria-label={t('إغلاق المعاينة الكاملة', 'Close fullscreen preview')}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-black/55 text-white backdrop-blur-xs hover:bg-black/80 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="mx-auto flex items-center gap-3 rounded-2xl bg-black/60 px-5 py-3 text-xs text-white backdrop-blur-xs">
            <span>{t('معاينة بملء الشاشة', 'Fullscreen Pattern Preview')}</span>
            <button
              type="button"
              onClick={() => handleCopy('fs-pat-css', cssSnippet)}
              className="rounded-lg bg-white px-3 py-1.5 font-bold text-slate-900 hover:bg-slate-100 cursor-pointer"
            >
              {copiedKey === 'fs-pat-css' ? t('تم النسخ!', 'Copied!') : t('نسخ CSS', 'Copy CSS')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
