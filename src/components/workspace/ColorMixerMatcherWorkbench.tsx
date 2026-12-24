import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Plus,
  Search,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  blendMultipleColors,
  interpolateSteps,
  type BlendMode,
  type MixerStopInput,
} from '../../lib/colorMixerEngine.ts';
import {
  findClosestMatches,
  type StandardCatalogId,
} from '../../lib/colorStandardsData.ts';
import {
  getContrastRatio,
  hexToRgb,
  hslToRgb,
  normalizeHex,
  rgbToCmyk,
  rgbToHex,
  rgbToHsl,
} from '../../lib/colorDesignEngine.ts';

const BLEND_MODES: Array<{ id: BlendMode; labelAr: string; labelEn: string }> = [
  { id: 'oklab', labelAr: 'OKLab إدراكي', labelEn: 'OKLab Perceptual' },
  { id: 'linear', labelAr: 'ضوء خطي', labelEn: 'Linear Light' },
  { id: 'rgb', labelAr: 'RGB قياسي', labelEn: 'RGB Additive' },
  { id: 'hsl', labelAr: 'HSL طيفي', labelEn: 'HSL Hue Sweep' },
];

const CATALOG_TABS: Array<{ id: StandardCatalogId | 'all'; labelAr: string; labelEn: string }> = [
  { id: 'all', labelAr: 'كل المعايير', labelEn: 'All Standards' },
  { id: 'css', labelAr: 'CSS Named', labelEn: 'CSS Named' },
  { id: 'ral', labelAr: 'RAL Classic', labelEn: 'RAL Classic' },
  { id: 'design', labelAr: 'ألوان التصميم', labelEn: 'Design / Pantone' },
];

export function ColorMixerMatcherWorkbench() {
  const { t } = useApp();
  const [stops, setStops] = useState<MixerStopInput[]>([
    { id: 'c1', hex: '#7C3AED', weight: 50 },
    { id: 'c2', hex: '#06B6D4', weight: 50 },
  ]);
  const [blendMode, setBlendMode] = useState<BlendMode>('oklab');
  const [stepCount, setStepCount] = useState<number>(7);
  const [catalog, setCatalog] = useState<StandardCatalogId | 'all'>('all');
  const [matchInputHex, setMatchInputHex] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const mixedRgb = useMemo(() => blendMultipleColors(stops, blendMode), [stops, blendMode]);
  const mixedHex = useMemo(() => rgbToHex(mixedRgb), [mixedRgb]);
  const mixedHsl = useMemo(() => rgbToHsl(mixedRgb), [mixedRgb]);
  const mixedCmyk = useMemo(() => rgbToCmyk(mixedRgb), [mixedRgb]);
  const mixedTextColor = useMemo(
    () =>
      getContrastRatio({ r: 255, g: 255, b: 255 }, mixedRgb) >=
      getContrastRatio({ r: 15, g: 23, b: 42 }, mixedRgb)
        ? '#FFFFFF'
        : '#0F172A',
    [mixedRgb]
  );

  const totalWeight = useMemo(
    () => Math.max(1, stops.reduce((sum, s) => sum + s.weight, 0)),
    [stops]
  );

  const interpolationRamp = useMemo(() => {
    const start = stops[0]?.hex ?? '#7C3AED';
    const end = stops[stops.length - 1]?.hex ?? '#06B6D4';
    return interpolateSteps(start, end, stepCount, blendMode);
  }, [stops, stepCount, blendMode]);

  const activeMatchHex = useMemo(() => {
    const parsed = normalizeHex(matchInputHex);
    return parsed ?? mixedHex;
  }, [matchInputHex, mixedHex]);

  const closestMatches = useMemo(() => {
    const targetRgb = hexToRgb(activeMatchHex) ?? mixedRgb;
    return findClosestMatches(targetRgb, catalog, 6);
  }, [activeMatchHex, mixedRgb, catalog]);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 1500);
  };

  const handleAddStop = () => {
    if (stops.length >= 6) return;
    const extras = ['#F43F5E', '#FACC15', '#10B981', '#3B82F6'];
    setStops((prev) => [
      ...prev,
      {
        id: `c-${Date.now()}`,
        hex: extras[prev.length % extras.length],
        weight: 35,
      },
    ]);
  };

  const handleRemoveStop = (id: string) => {
    if (stops.length <= 2) return;
    setStops((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSwapStops = () => {
    setStops((prev) => [...prev].reverse());
  };

  const handleRandomizeStops = () => {
    const baseHue = Math.floor(Math.random() * 360);
    setStops((prev) =>
      prev.map((s, i) => ({
        ...s,
        hex: rgbToHex(
          hslToRgb({
            h: (baseHue + i * Math.round(150 / Math.max(1, prev.length - 1))) % 360,
            s: 74 + Math.floor(Math.random() * 18),
            l: 48 + Math.floor(Math.random() * 16),
          })
        ),
      }))
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Blender Result & Controls */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Mixer Stops */}
        <div className="lg:col-span-7 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {t('ألوان المزج والنسب المئوية', 'Mix Colors & Weight Ratios')}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {t('امزج من 2 إلى 6 ألوان وتحكم بنسبة كل لون في الناتج النهائي', 'Blend 2 to 6 colors with adjustable percentage weights')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleSwapStops}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                {t('عكس', 'Reverse')}
              </button>
              <button
                type="button"
                onClick={handleRandomizeStops}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
              >
                <Shuffle className="h-3.5 w-3.5" />
                {t('عشوائي', 'Random')}
              </button>
              <button
                type="button"
                onClick={handleAddStop}
                disabled={stops.length >= 6}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--btn-primary)] px-2.5 py-1.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                {t('إضافة لون', 'Add Color')}
              </button>
            </div>
          </div>

          {/* Blend Space Selector */}
          <div className="flex flex-wrap gap-1.5">
            {BLEND_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setBlendMode(m.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  blendMode === m.id
                    ? 'bg-[var(--btn-primary)] text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t(m.labelAr, m.labelEn)}
              </button>
            ))}
          </div>

          {/* Individual Color Stops */}
          <div className="space-y-3">
            {stops.map((stop, idx) => {
              const sharePct = Math.round((stop.weight / totalWeight) * 100);
              return (
                <div
                  key={stop.id}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                >
                  <span className="w-6 text-center text-xs font-bold text-[var(--text-secondary)]">
                    #{idx + 1}
                  </span>
                  <input
                    type="color"
                    value={stop.hex}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setStops((prev) => prev.map((s) => (s.id === stop.id ? { ...s, hex: val } : s)));
                    }}
                    className="h-9 w-9 cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-transparent p-0"
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={stop.hex}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setStops((prev) =>
                        prev.map((s) => (s.id === stop.id ? { ...s, hex: raw } : s))
                      );
                    }}
                    className="w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono-tabular text-xs font-bold text-[var(--text-primary)] outline-none focus:border-[var(--btn-primary)]"
                  />
                  <div className="flex-1 min-w-[140px]">
                    <div className="mb-1 flex justify-between text-[11px] font-semibold text-[var(--text-secondary)]">
                      <span>{t('النسبة الفعلية', 'Mix Share')}</span>
                      <span className="font-mono-tabular text-[var(--text-primary)]">{sharePct}%</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={100}
                      value={stop.weight}
                      onChange={(e) => {
                        const w = Number(e.target.value);
                        setStops((prev) => prev.map((s) => (s.id === stop.id ? { ...s, weight: w } : s)));
                      }}
                      className="w-full accent-[var(--btn-primary)]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveStop(stop.id)}
                    disabled={stops.length <= 2}
                    aria-label={t('حذف اللون', 'Remove color')}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-rose-500 hover:border-rose-500 disabled:opacity-35"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Blended Result Showcase */}
        <div className="lg:sticky lg:top-[72px] lg:col-span-5 lg:self-start flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {t('نتيجة المزج النهائية', 'Mixed Result Color')}
            </h2>
            <div
              className="mt-3 flex h-40 flex-col justify-between rounded-2xl border border-[var(--border-subtle)] p-4 shadow-inner transition-colors"
              style={{ backgroundColor: mixedHex, color: mixedTextColor }}
            >
              <span className="w-fit rounded-md bg-black/20 px-2.5 py-0.5 text-[11px] font-bold backdrop-blur-sm">
                {blendMode.toUpperCase()} {t('مزج', 'Blend')}
              </span>
              <div className="flex items-end justify-between gap-2">
                <div className="font-mono-tabular text-2xl font-extrabold" dir="ltr">
                  {mixedHex}
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(mixedHex, 'mixed-hex')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-black/25 px-3 py-1.5 text-xs font-bold hover:bg-black/40 transition-colors"
                >
                  {copiedKey === 'mixed-hex' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {t('نسخ HEX', 'Copy HEX')}
                </button>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-2 text-xs" dir="ltr">
            {[
              { k: 'rgb', label: 'RGB', val: `rgb(${mixedRgb.r}, ${mixedRgb.g}, ${mixedRgb.b})` },
              { k: 'hsl', label: 'HSL', val: `hsl(${mixedHsl.h}, ${mixedHsl.s}%, ${mixedHsl.l}%)` },
              { k: 'cmyk', label: 'CMYK', val: `cmyk(${mixedCmyk.c}%, ${mixedCmyk.m}%, ${mixedCmyk.y}%, ${mixedCmyk.k}%)` },
            ].map((row) => (
              <button
                key={row.k}
                type="button"
                onClick={() => handleCopy(row.val, `res-${row.k}`)}
                className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 font-mono-tabular hover:border-[var(--btn-primary)] transition-colors"
              >
                <span className="font-bold text-[var(--accent-text)]">{row.label}</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {copiedKey === `res-${row.k}` ? 'Copied!' : row.val}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interpolation Steps Ramp */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {t('خطوات التدرج بين اللون الأول والأخير', 'Interpolation Steps Between First & Last Color')}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {t('اضغط على أي خطوة لنسخ كود HEX أو استخدامها في البحث عن أقرب درجة قياسية', 'Click any step to copy HEX or inspect closest standard matches')}
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold text-[var(--text-secondary)]">
            <span>{t('عدد الخطوات:', 'Steps:')}</span>
            <input
              type="range"
              min={3}
              max={11}
              value={stepCount}
              onChange={(e) => setStepCount(Number(e.target.value))}
              className="w-28 accent-[var(--btn-primary)]"
            />
            <span className="font-mono-tabular text-[var(--text-primary)]">{stepCount}</span>
          </div>
        </div>

        <div
          className="mt-4 grid gap-2"
          style={{ gridTemplateColumns: `repeat(${Math.min(stepCount, 11)}, minmax(0, 1fr))` }}
        >
          {interpolationRamp.map((hex, i) => (
            <button
              key={`${hex}-${i}`}
              type="button"
              onClick={() => {
                handleCopy(hex, `step-${i}`);
                setMatchInputHex(hex);
              }}
              className="group overflow-hidden rounded-xl border border-[var(--border-subtle)] transition-transform hover:-translate-y-0.5 hover:border-[var(--btn-primary)]"
            >
              <div className="h-16 w-full" style={{ backgroundColor: hex }} />
              <div
                dir="ltr"
                className="bg-[var(--bg-elevated)] px-1 py-1.5 text-center font-mono-tabular text-[10px] font-bold text-[var(--text-primary)] truncate"
              >
                {copiedKey === `step-${i}` ? '✓' : hex}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Closest Standard Color Matcher (CSS Named / RAL / Pantone-style Design) */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {t('البحث التلقائي عن أقرب درجة قياسية (CSS / RAL / ألوان التصميم)', 'Closest Standard Color Matcher (CSS / RAL / Design)')}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {t('يبحث تلقائياً عن أقرب تطابق لنتيجة المزج أو لأي كود HEX تدخله يدوياً', 'Automatically matches your mixed color or any custom HEX you enter below')}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
              <input
                type="text"
                dir="ltr"
                value={matchInputHex}
                onChange={(e) => setMatchInputHex(e.target.value)}
                placeholder={mixedHex}
                className="w-36 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] ps-8 pe-2.5 py-1.5 font-mono-tabular text-xs font-bold text-[var(--text-primary)] outline-none focus:border-[var(--btn-primary)]"
              />
            </div>
            {matchInputHex && (
              <button
                type="button"
                onClick={() => setMatchInputHex('')}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {t('ناتج المزج', 'Use Mixed')}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATALOG_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCatalog(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                catalog === tab.id
                  ? 'bg-[var(--btn-primary)] text-white'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t(tab.labelAr, tab.labelEn)}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {closestMatches.map((m, i) => (
            <div
              key={`${m.catalog}-${m.code}-${m.name}-${i}`}
              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
            >
              <div className="flex items-center gap-3 min-w-0">
                {/* Split comparison swatch: target vs matched */}
                <div className="flex h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-white/25 shadow-sm">
                  <div className="h-full w-1/2" style={{ backgroundColor: activeMatchHex }} title={t('اللون المستهدف', 'Target')} />
                  <div className="h-full w-1/2" style={{ backgroundColor: m.hex }} title={m.name} />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-extrabold text-[var(--text-primary)]">
                    {m.name}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-semibold text-[var(--accent-text)]">
                    <span>{m.code}</span>
                    <span>·</span>
                    <span className="font-mono-tabular">{m.matchPercent}% {t('تطابق', 'match')}</span>
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[var(--text-secondary)]" dir="ltr">
                    {m.hex}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(m.hex, `match-${i}`)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                aria-label={t(`نسخ ${m.hex}`, `Copy ${m.hex}`)}
              >
                {copiedKey === `match-${i}` ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
