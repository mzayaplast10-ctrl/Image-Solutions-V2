import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Code2,
  Copy,
  Download,
  Library,
  Maximize2,
  Plus,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { normalizeHex } from '../../lib/colorDesignEngine.ts';
import {
  CURATED_GRADIENTS,
  GRADIENT_CATEGORIES,
  type CuratedGradient,
  type GradientCategoryId,
  type GradientType,
} from '../../data/gradientsLibrary.ts';
import {
  buildCssGradientValue,
  buildCssSnippet,
  buildTailwindClassSnippet,
  generateRandomGradientStops,
  renderGradientToImageDataUrl,
  reverseGradientStops,
  type GradientConfig,
  type GradientStopItem,
} from '../../lib/gradientStudioEngine.ts';

type WorkbenchTab = 'generator' | 'library';

const INITIAL_STOPS: GradientStopItem[] = [
  { id: 'gs1', hex: '#6F0DC0', position: 0, opacity: 100 },
  { id: 'gs2', hex: '#DB2777', position: 52, opacity: 100 },
  { id: 'gs3', hex: '#06B6D4', position: 100, opacity: 100 },
];

const DIMENSION_PRESETS = [
  { labelAr: 'سطح المكتب', labelEn: 'Desktop HD', size: '1920×1080', w: 1920, h: 1080 },
  { labelAr: 'منشور مربع', labelEn: 'Square Post', size: '1080×1080', w: 1080, h: 1080 },
  { labelAr: 'ستوري / ريلز', labelEn: 'Story / Reels', size: '1080×1920', w: 1080, h: 1920 },
  { labelAr: 'بطاقة سوشيال', labelEn: 'Social Card', size: '1200×630', w: 1200, h: 630 },
  { labelAr: 'خلفية 4K', labelEn: '4K Wallpaper', size: '3840×2160', w: 3840, h: 2160 },
];

const QUICK_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

let stopSeq = 200;
const makeStopId = () => `gs-${++stopSeq}`;

const CHECKERBOARD_STYLE = {
  backgroundImage:
    'linear-gradient(45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.22) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.22) 75%)',
  backgroundSize: '20px 20px',
  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
};

export function CssGradientGeneratorWorkbench() {
  const { lang, t } = useApp();

  const [activeTab, setActiveTab] = useState<WorkbenchTab>('generator');
  const [type, setType] = useState<GradientType>('linear');
  const [angle, setAngle] = useState(135);
  const [radialShape, setRadialShape] = useState<'circle' | 'ellipse'>('circle');
  const [centerX, setCenterX] = useState(50);
  const [centerY, setCenterY] = useState(50);
  const [repeating, setRepeating] = useState(false);
  const [stops, setStops] = useState<GradientStopItem[]>(INITIAL_STOPS);

  const [libraryCategory, setLibraryCategory] = useState<GradientCategoryId>('all');
  const [fullscreen, setFullscreen] = useState(false);

  const [exportFormat, setExportFormat] = useState<'png' | 'jpg'>('png');
  const [exportW, setExportW] = useState(1920);
  const [exportH, setExportH] = useState(1080);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeLabel, setActiveLabel] = useState('Custom Gradient');

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  const config = useMemo<GradientConfig>(
    () => ({ type, angle, radialShape, centerX, centerY, repeating, stops }),
    [type, angle, radialShape, centerX, centerY, repeating, stops]
  );

  const cssValue = useMemo(() => buildCssGradientValue(config), [config]);
  const cssSnippet = useMemo(() => buildCssSnippet(config), [config]);
  const tailwindSnippet = useMemo(() => buildTailwindClassSnippet(config), [config]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAddStop = () => {
    if (stops.length >= 10) return;
    const midHex = stops[stops.length - 1]?.hex ?? '#22D3EE';
    const nextPos = 50;
    setStops((prev) =>
      [...prev, { id: makeStopId(), hex: midHex, position: nextPos, opacity: 100 }].sort(
        (a, b) => a.position - b.position
      )
    );
  };

  const handleRemoveStop = (id: string) => {
    if (stops.length <= 2) return;
    setStops((prev) => prev.filter((s) => s.id !== id));
  };

  const handleUpdateStop = (id: string, patch: Partial<GradientStopItem>) => {
    setStops((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const nextHex = patch.hex !== undefined ? normalizeHex(patch.hex) ?? s.hex : s.hex;
        return { ...s, ...patch, hex: nextHex };
      })
    );
  };

  const handleReverse = () => {
    setStops((prev) => reverseGradientStops(prev));
  };

  const handleRandomize = () => {
    const count = 2 + Math.floor(Math.random() * 2); // 2 or 3 crisp stops
    setStops(generateRandomGradientStops(count, makeStopId));
    setAngle(Math.floor(Math.random() * 360));
    setActiveLabel(t('تدرج عشوائي', 'Random Gradient'));
  };

  const applyCuratedGradient = (grad: CuratedGradient) => {
    setType(grad.type);
    setAngle(grad.angle);
    setRadialShape('circle');
    setCenterX(50);
    setCenterY(50);
    setRepeating(false);
    setStops(grad.stops.map((s) => ({ id: makeStopId(), ...s })));
    setActiveLabel(lang === 'ar' ? grad.nameAr : grad.nameEn);
    setActiveTab('generator');
  };

  const handleDownloadImage = () => {
    const dataUrl = renderGradientToImageDataUrl(config, exportW, exportH, exportFormat);
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `gradient-${exportW}x${exportH}.${exportFormat}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const filteredLibrary = useMemo(
    () =>
      libraryCategory === 'all'
        ? CURATED_GRADIENTS
        : CURATED_GRADIENTS.filter((g) => g.category === libraryCategory),
    [libraryCategory]
  );

  return (
    <div className="space-y-6">
      {/* Top Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 md:p-4">
        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('generator')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'generator'
                ? 'brand-gradient text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>{t('مولد التدرجات', 'Gradient Studio')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('library')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'library'
                ? 'brand-gradient text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Library className="h-4 w-4" />
            <span>{t('مكتبة التدرجات الجاهزة (36)', 'Curated Library (36)')}</span>
          </button>
        </div>

        {activeTab === 'generator' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleReverse}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] cursor-pointer"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>{t('عكس التدرج', 'Reverse')}</span>
            </button>
            <button
              type="button"
              onClick={handleRandomize}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg brand-gradient px-4 py-1.5 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>{t('تدرج عشوائي', 'Randomize')}</span>
            </button>
          </div>
        )}
      </div>

      {activeTab === 'generator' ? (
        <>
          {/* Live Full-Width Preview Canvas */}
          <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] shadow-sm">
            <div className="relative h-64 w-full md:h-80" style={CHECKERBOARD_STYLE}>
              <div className="absolute inset-0" style={{ background: cssValue }} />
              <div className="absolute inset-x-4 bottom-4 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-lg bg-black/55 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-xs">
                  {activeLabel} · {type.toUpperCase()}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy('preview-css', cssSnippet)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-black/60 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-xs hover:bg-black/80 cursor-pointer"
                  >
                    {copiedKey === 'preview-css' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedKey === 'preview-css' ? t('تم النسخ!', 'Copied!') : t('نسخ CSS', 'Copy CSS')}</span>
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

          {/* Controls Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* Left: Type, Geometry & Color Stops */}
            <div className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6 lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
                  {(['linear', 'radial', 'conic'] as GradientType[]).map((gt) => (
                    <button
                      key={gt}
                      type="button"
                      onClick={() => setType(gt)}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-bold uppercase transition-colors cursor-pointer ${
                        type === gt ? 'brand-gradient text-white' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {gt}
                    </button>
                  ))}
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={repeating}
                    onChange={(e) => setRepeating(e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                  <span>{t('تدرج متكرر (Repeating)', 'Repeating Pattern')}</span>
                </label>
              </div>

              {/* Geometry Controls by Type */}
              {type === 'linear' && (
                <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                  <div className="flex items-center justify-between text-xs font-bold text-[var(--text-secondary)]">
                    <span>{t('زاوية التدرج', 'Gradient Angle')}</span>
                    <span className="font-mono-tabular text-[var(--text-primary)]">{angle}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={angle}
                    onChange={(e) => setAngle(Number(e.target.value))}
                    className="w-full accent-[var(--btn-primary)]"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_ANGLES.map((deg) => (
                      <button
                        key={deg}
                        type="button"
                        onClick={() => setAngle(deg)}
                        className={`rounded-md px-2.5 py-1 font-mono-tabular text-[11px] font-bold cursor-pointer ${
                          angle === deg
                            ? 'brand-gradient text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--btn-primary)]'
                        }`}
                      >
                        {deg}°
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {type === 'radial' && (
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 sm:grid-cols-3">
                  <div>
                    <span className="block text-xs font-bold text-[var(--text-secondary)]">
                      {t('الشكل', 'Shape')}
                    </span>
                    <div className="mt-1.5 inline-flex w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-xs font-bold">
                      {(['circle', 'ellipse'] as const).map((shape) => (
                        <button
                          key={shape}
                          type="button"
                          onClick={() => setRadialShape(shape)}
                          className={`flex-1 rounded-md py-1.5 capitalize cursor-pointer ${
                            radialShape === shape ? 'brand-gradient text-white' : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {shape}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="block text-xs font-bold text-[var(--text-secondary)]">
                    {t('المركز X', 'Center X')} ({centerX}%)
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={centerX}
                      onChange={(e) => setCenterX(Number(e.target.value))}
                      className="mt-3 w-full accent-[var(--btn-primary)]"
                    />
                  </label>
                  <label className="block text-xs font-bold text-[var(--text-secondary)]">
                    {t('المركز Y', 'Center Y')} ({centerY}%)
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={centerY}
                      onChange={(e) => setCenterY(Number(e.target.value))}
                      className="mt-3 w-full accent-[var(--btn-primary)]"
                    />
                  </label>
                </div>
              )}

              {type === 'conic' && (
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 sm:grid-cols-3">
                  <label className="block text-xs font-bold text-[var(--text-secondary)]">
                    {t('زاوية البدء', 'Start Angle')} ({angle}°)
                    <input
                      type="range"
                      min={0}
                      max={360}
                      value={angle}
                      onChange={(e) => setAngle(Number(e.target.value))}
                      className="mt-3 w-full accent-[var(--btn-primary)]"
                    />
                  </label>
                  <label className="block text-xs font-bold text-[var(--text-secondary)]">
                    {t('المركز X', 'Center X')} ({centerX}%)
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={centerX}
                      onChange={(e) => setCenterX(Number(e.target.value))}
                      className="mt-3 w-full accent-[var(--btn-primary)]"
                    />
                  </label>
                  <label className="block text-xs font-bold text-[var(--text-secondary)]">
                    {t('المركز Y', 'Center Y')} ({centerY}%)
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={centerY}
                      onChange={(e) => setCenterY(Number(e.target.value))}
                      className="mt-3 w-full accent-[var(--btn-primary)]"
                    />
                  </label>
                </div>
              )}

              {/* Color Stops List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    {t(`نقاط الألوان (${stops.length}/10)`, `Color Stops (${stops.length}/10)`)}
                  </h2>
                  <button
                    type="button"
                    onClick={handleAddStop}
                    disabled={stops.length >= 10}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1 text-xs font-bold text-[var(--accent-text)] hover:border-[var(--btn-primary)] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t('إضافة نقطة لون', 'Add Stop')}</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {stops.map((stop, idx) => (
                    <div
                      key={stop.id}
                      className="grid grid-cols-1 items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 sm:grid-cols-[auto_110px_1fr_1fr_auto]"
                    >
                      <input
                        type="color"
                        aria-label={t(`لون النقطة ${idx + 1}`, `Stop ${idx + 1} color`)}
                        value={stop.hex}
                        onChange={(e) => handleUpdateStop(stop.id, { hex: e.target.value })}
                        className="h-9 w-10 cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-transparent p-0.5"
                      />
                      <input
                        dir="ltr"
                        type="text"
                        defaultValue={stop.hex}
                        key={`${stop.id}-${stop.hex}`}
                        onBlur={(e) => handleUpdateStop(stop.id, { hex: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleUpdateStop(stop.id, { hex: e.currentTarget.value });
                        }}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono-tabular text-xs font-bold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                      />
                      <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                        {t('الموقع', 'Pos')}: <span className="font-mono-tabular text-[var(--text-primary)]">{stop.position}%</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={stop.position}
                          onChange={(e) => handleUpdateStop(stop.id, { position: Number(e.target.value) })}
                          className="mt-1 w-full accent-[var(--btn-primary)]"
                        />
                      </label>
                      <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                        {t('الشفافية', 'Alpha')}: <span className="font-mono-tabular text-[var(--text-primary)]">{stop.opacity}%</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={stop.opacity}
                          onChange={(e) => handleUpdateStop(stop.id, { opacity: Number(e.target.value) })}
                          className="mt-1 w-full accent-[var(--btn-primary)]"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => handleRemoveStop(stop.id)}
                        disabled={stops.length <= 2}
                        aria-label={t('حذف نقطة اللون', 'Remove stop')}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-rose-500/50 hover:text-rose-500 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Code Copy & Image Export */}
            <div className="space-y-5 lg:col-span-5">
              {/* CSS Snippet Box */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Code2 className="h-4 w-4 text-[var(--accent-text)]" />
                    <h2 className="text-sm font-bold text-[var(--text-primary)]">
                      {t('كود CSS الجاهز', 'Ready CSS Code')}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('box-css', cssSnippet)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg brand-gradient px-3 py-1 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
                  >
                    {copiedKey === 'box-css' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedKey === 'box-css' ? t('تم النسخ!', 'Copied!') : t('نسخ CSS', 'Copy CSS')}</span>
                  </button>
                </div>
                <pre
                  dir="ltr"
                  className="mt-3 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)]"
                >
                  {cssSnippet}
                </pre>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="truncate font-mono-tabular text-[11px] text-[var(--text-secondary)]" dir="ltr">
                    {tailwindSnippet}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('tw-class', tailwindSnippet)}
                    className="shrink-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] cursor-pointer"
                  >
                    {copiedKey === 'tw-class' ? t('تم!', 'Copied!') : 'Tailwind'}
                  </button>
                </div>
              </div>

              {/* Export Image Box (PNG / JPG with custom dimensions) */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('تحميل التدرج كصورة', 'Download as Image')}
                  </h2>
                  <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-0.5 text-xs font-bold uppercase">
                    {(['png', 'jpg'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setExportFormat(fmt)}
                        className={`rounded-md px-3 py-1 cursor-pointer ${
                          exportFormat === fmt ? 'brand-gradient text-white' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {DIMENSION_PRESETS.map((preset) => (
                    <button
                      key={preset.size}
                      type="button"
                      onClick={() => {
                        setExportW(preset.w);
                        setExportH(preset.h);
                      }}
                      className={`rounded-md px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                        exportW === preset.w && exportH === preset.h
                          ? 'brand-gradient text-white'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--btn-primary)]'
                      }`}
                    >
                      <span>{t(preset.labelAr, preset.labelEn)}</span>{' '}
                      <span className="font-mono-tabular opacity-80">{preset.size}</span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('العرض (px)', 'Width (px)')}
                    <input
                      type="number"
                      min={100}
                      max={4096}
                      value={exportW}
                      onChange={(e) => setExportW(Math.max(100, Math.min(4096, Number(e.target.value) || 1920)))}
                      className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 font-mono-tabular text-sm font-bold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('الارتفاع (px)', 'Height (px)')}
                    <input
                      type="number"
                      min={100}
                      max={4096}
                      value={exportH}
                      onChange={(e) => setExportH(Math.max(100, Math.min(4096, Number(e.target.value) || 1080)))}
                      className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 font-mono-tabular text-sm font-bold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadImage}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl brand-gradient px-4 py-2 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>
                    {t(
                      `تحميل الصورة (${exportW}×${exportH} ${exportFormat.toUpperCase()})`,
                      `Download ${exportFormat.toUpperCase()} (${exportW}×${exportH})`
                    )}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* 36 Curated Gradients Library Tab */
        <section className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                {t('مكتبة التدرجات الجاهزة (36 تدرجاً فريداً)', 'Curated Gradient Library (36 Unique Gradients)')}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {t('اضغط على أي تدرج لتطبيقه فوراً داخل المولد أو نسخ كود CSS مباشرة.', 'Click any gradient to edit it live in the studio or copy its CSS directly.')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {GRADIENT_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setLibraryCategory(cat.id)}
                  className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    libraryCategory === cat.id
                      ? 'brand-gradient text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--btn-primary)]'
                  }`}
                >
                  {t(cat.ar, cat.en)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredLibrary.map((grad) => {
              const previewCss = buildCssGradientValue({
                type: grad.type,
                angle: grad.angle,
                radialShape: 'circle',
                centerX: 50,
                centerY: 50,
                repeating: false,
                stops: grad.stops.map((s, idx) => ({ id: `${grad.id}-${idx}`, ...s })),
              });
              const snippet = `background: ${previewCss};`;
              const copyId = `lib-${grad.id}`;
              return (
                <div
                  key={grad.id}
                  className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] transition-colors hover:border-[var(--btn-primary)]"
                >
                  <button
                    type="button"
                    onClick={() => applyCuratedGradient(grad)}
                    className="h-32 w-full cursor-pointer transition-transform hover:scale-[1.02]"
                    style={{ background: previewCss }}
                    aria-label={t(grad.nameAr, grad.nameEn)}
                  />
                  <div className="flex items-center justify-between gap-2 p-3.5">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-[var(--text-primary)]">
                        {t(grad.nameAr, grad.nameEn)}
                      </h3>
                      <p className="font-mono-tabular text-[10px] uppercase text-[var(--text-secondary)]">
                        {grad.type} · {grad.stops.length} stops
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopy(copyId, snippet)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] cursor-pointer"
                      >
                        {copiedKey === copyId ? t('تم!', 'Copied!') : 'CSS'}
                      </button>
                      <button
                        type="button"
                        onClick={() => applyCuratedGradient(grad)}
                        className="rounded-lg border border-[var(--btn-primary)]/40 bg-[var(--purple-panel)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--accent-text)] hover:opacity-90 cursor-pointer"
                      >
                        {t('تعديل', 'Edit')}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Fullscreen Live Gradient Modal */}
      {fullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex flex-col justify-between p-6"
          style={{ background: cssValue }}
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
          <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-center gap-3 rounded-2xl bg-black/55 px-5 py-3 text-xs text-white backdrop-blur-xs">
            <span className="font-mono-tabular">{cssSnippet}</span>
            <button
              type="button"
              onClick={() => handleCopy('fs-css', cssSnippet)}
              className="rounded-lg bg-white px-3 py-1.5 font-bold text-slate-900 hover:bg-slate-100 cursor-pointer"
            >
              {copiedKey === 'fs-css' ? t('تم النسخ!', 'Copied!') : t('نسخ CSS', 'Copy CSS')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
