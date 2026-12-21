import { useMemo, useState } from 'react';
import { Check, Copy, Shuffle, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  buildShadesCssVars,
  buildShadesJson,
  buildShadesTailwindConfig,
  buildShadesTailwindV4,
  findClosestTailwindColor,
  formatAllColorStrings,
  generateTailwindScale,
  parseAnyColorInput,
} from '../../lib/colorConverterEngine.ts';
import { hexToRgb, hslToRgb, type RgbColor } from '../../lib/colorDesignEngine.ts';

type ExportFormat = 'css' | 'tailwind-v3' | 'tailwind-v4' | 'json';

const DEFAULT_RGB: RgbColor = { r: 124, g: 58, b: 237 }; // #7C3AED

export function ColorConverterShadesWorkbench() {
  const { t } = useApp();
  const [rgb, setRgb] = useState<RgbColor>(DEFAULT_RGB);
  const [alpha, setAlpha] = useState<number>(100);
  const [rawInput, setRawInput] = useState<string>('#7C3AED');
  const [inputError, setInputError] = useState<boolean>(false);
  const [tokenName, setTokenName] = useState<string>('brand');
  const [exportTab, setExportTab] = useState<ExportFormat>('css');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const formatted = useMemo(() => formatAllColorStrings(rgb, alpha), [rgb, alpha]);
  const tailwindMatch = useMemo(() => findClosestTailwindColor(rgb), [rgb]);
  const shades = useMemo(() => generateTailwindScale(rgb), [rgb]);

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

  const handleRawInput = (value: string) => {
    setRawInput(value);
    const parsed = parseAnyColorInput(value);
    if (parsed) {
      setRgb(parsed.rgb);
      setAlpha(parsed.alpha);
      setInputError(false);
    } else {
      setInputError(value.trim().length > 0);
    }
  };

  const handlePickerChange = (hex: string) => {
    const parsed = hexToRgb(hex);
    if (!parsed) return;
    setRgb(parsed);
    setRawInput(hex.toUpperCase());
    setInputError(false);
  };

  const handleRandomColor = () => {
    const h = Math.floor(Math.random() * 360);
    const s = 62 + Math.floor(Math.random() * 30);
    const l = 42 + Math.floor(Math.random() * 20);
    const nextRgb = hslToRgb({ h, s, l });
    const nextFmt = formatAllColorStrings(nextRgb, alpha);
    setRgb(nextRgb);
    setRawInput(nextFmt.hex);
    setInputError(false);
  };

  const handleSelectSwatch = (hex: string) => {
    const nextRgb = hexToRgb(hex);
    if (!nextRgb) return;
    setRgb(nextRgb);
    setRawInput(hex.toUpperCase());
    setInputError(false);
  };

  const exportSnippet = useMemo(() => {
    if (exportTab === 'tailwind-v3') return buildShadesTailwindConfig(shades, tokenName);
    if (exportTab === 'tailwind-v4') return buildShadesTailwindV4(shades, tokenName);
    if (exportTab === 'json') return buildShadesJson(shades, tokenName);
    return buildShadesCssVars(shades, tokenName);
  }, [exportTab, shades, tokenName]);

  const formatRows = [
    { key: 'hex', label: 'HEX', value: formatted.hex, hintAr: 'كود الويب السداسي', hintEn: 'Web hex code' },
    { key: 'rgb', label: 'RGB', value: formatted.rgb, hintAr: 'أحمر / أخضر / أزرق', hintEn: 'Standard RGB' },
    { key: 'rgba', label: 'RGBA', value: formatted.rgba, hintAr: 'مع درجة الشفافية', hintEn: 'RGB with alpha' },
    { key: 'hsl', label: 'HSL', value: formatted.hsl, hintAr: 'درجة / تشبع / إضاءة', hintEn: 'Hue / Sat / Light' },
    { key: 'hsla', label: 'HSLA', value: formatted.hsla, hintAr: 'HSL مع الشفافية', hintEn: 'HSL with alpha' },
    { key: 'cmyk', label: 'CMYK', value: formatted.cmyk, hintAr: 'صيغة الطباعة الاحترافية', hintEn: 'Print color model' },
    { key: 'oklch', label: 'OKLCH', value: formatted.oklch, hintAr: 'مساحة إدراكية حديثة', hintEn: 'Perceptual CSS Color 4' },
    {
      key: 'tailwind',
      label: 'Tailwind',
      value: tailwindMatch.name,
      hintAr: tailwindMatch.exact ? 'مطابقة تامة 100%' : `أقرب درجة (${tailwindMatch.hex})`,
      hintEn: tailwindMatch.exact ? 'Exact match' : `Closest match (${tailwindMatch.hex})`,
      swatch: tailwindMatch.hex,
    },
  ];

  const previewCheckerStyle = {
    backgroundImage:
      'linear-gradient(45deg, rgba(148,163,184,0.28) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.28) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.28) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.28) 75%)',
    backgroundSize: '14px 14px',
    backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0',
  };

  return (
    <div className="space-y-6">
      {/* Top Converter Input Panel */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
          {/* Live Swatch Preview with Alpha Checkerboard */}
          <div className="lg:col-span-3">
            <div
              className="relative h-28 w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] shadow-inner"
              style={previewCheckerStyle}
            >
              <div
                className="flex h-full w-full items-end justify-between p-3"
                style={{ backgroundColor: formatted.rgba }}
              >
                <span className="rounded-md bg-black/30 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-white backdrop-blur-sm">
                  {formatted.hex}
                </span>
                <span className="rounded-md bg-black/30 px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-white backdrop-blur-sm">
                  {alpha}%
                </span>
              </div>
            </div>
          </div>

          {/* Universal Input Field + Picker + Alpha */}
          <div className="lg:col-span-9 space-y-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[220px]">
                <label
                  htmlFor="universal-color-input"
                  className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]"
                >
                  {t(
                    'أدخل اللون بأي صيغة (HEX / RGB / RGBA / HSL / HSLA / OKLCH)',
                    'Enter any color format (HEX / RGB / RGBA / HSL / HSLA / OKLCH)'
                  )}
                </label>
                <input
                  id="universal-color-input"
                  type="text"
                  value={rawInput}
                  onChange={(e) => handleRawInput(e.target.value)}
                  dir="ltr"
                  placeholder="#7C3AED · rgb(124, 58, 237) · oklch(54% 0.24 293)"
                  className={`w-full rounded-xl border bg-[var(--bg-elevated)] px-3.5 py-2.5 font-mono-tabular text-sm font-bold text-[var(--text-primary)] outline-none transition-colors ${
                    inputError
                      ? 'border-rose-500'
                      : 'border-[var(--border-subtle)] focus:border-[var(--btn-primary)]'
                  }`}
                />
                {inputError && (
                  <p className="mt-1 text-[11px] font-medium text-rose-500">
                    {t(
                      'تعذّرت قراءة الصيغة. جرّب مثل #0EA5E9 أو rgb(14,165,233) أو oklch(68% 0.15 237)',
                      'Unrecognized format. Try #0EA5E9, rgb(14,165,233), or oklch(68% 0.15 237)'
                    )}
                  </p>
                )}
              </div>

              <label
                className="inline-flex h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                title={t('منتقي الألوان', 'Color Picker')}
              >
                <input
                  type="color"
                  value={formatted.hex}
                  onChange={(e) => handlePickerChange(e.target.value)}
                  className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span>{t('اختر', 'Pick')}</span>
              </label>

              <button
                type="button"
                onClick={handleRandomColor}
                className="inline-flex h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] transition-colors"
              >
                <Shuffle className="h-4 w-4" />
                {t('عشوائي', 'Random')}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex-1 min-w-[180px]">
                <div className="mb-1 flex justify-between text-[11px] font-semibold text-[var(--text-secondary)]">
                  <span>{t('الشفافية (Alpha)', 'Opacity / Alpha')}</span>
                  <span className="font-mono-tabular text-[var(--text-primary)]">{alpha}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={alpha}
                  onChange={(e) => setAlpha(Number(e.target.value))}
                  className="w-full accent-[var(--btn-primary)]"
                />
              </div>

              {/* Quick Sample Pills */}
              <div className="flex items-center gap-1.5">
                {['#7C3AED', '#06B6D4', '#F43F5E', '#10B981', '#F59E0B'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => handleSelectSwatch(sample)}
                    aria-label={sample}
                    className="h-7 w-7 rounded-lg border border-white/30 shadow-sm transition-transform hover:scale-110"
                    style={{ backgroundColor: sample }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 8 Converted Color Formats Grid */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            {t('التحويل الفوري لجميع صيغ الألوان (8 صيغ)', 'Instant Multi-Format Conversions (8 Formats)')}
          </h2>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)]">
            <Sparkles className="h-3.5 w-3.5" />
            {t('دقة حسابية محلية', 'Exact Local Math')}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {formatRows.map((row) => (
            <div
              key={row.key}
              className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 transition-colors hover:border-[var(--btn-primary)]/60"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {row.swatch && (
                    <span
                      className="h-4 w-4 shrink-0 rounded border border-white/30 shadow-sm"
                      style={{ backgroundColor: row.swatch }}
                    />
                  )}
                  <span className="text-xs font-extrabold tracking-wide text-[var(--accent-text)]">
                    {row.label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(row.value, `fmt-${row.key}`)}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                >
                  {copiedKey === `fmt-${row.key}` ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-500" />
                      {t('نُسخ', 'Copied')}
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      {t('نسخ', 'Copy')}
                    </>
                  )}
                </button>
              </div>
              <div
                dir="ltr"
                className="mt-2.5 truncate rounded-lg bg-[var(--bg-surface)] px-2.5 py-2 font-mono-tabular text-xs font-bold text-[var(--text-primary)]"
                title={row.value}
              >
                {row.value}
              </div>
              <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                {t(row.hintAr, row.hintEn)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Automatic 11-Stop Shades & Tints Scale (50 -> 950) */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {t('درجات التظليل والتفتيح التلقائية (50 → 950)', 'Automatic 11-Stop Shade Scale (50 → 950)')}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {t(
                'سلم لوني إدراكي متدرج مثل نظام Tailwind CSS — اضغط على أي درجة لنسخ كود HEX',
                'Perceptual OKLCH scale inspired by Tailwind CSS — click any swatch to copy HEX'
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="shade-token-name" className="text-xs font-semibold text-[var(--text-secondary)]">
              {t('اسم المتغير:', 'Token Name:')}
            </label>
            <input
              id="shade-token-name"
              type="text"
              dir="ltr"
              value={tokenName}
              onChange={(e) => setTokenName(e.target.value)}
              placeholder="brand"
              className="w-28 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 font-mono-tabular text-xs font-bold text-[var(--text-primary)] outline-none focus:border-[var(--btn-primary)]"
            />
          </div>
        </div>

        {/* Visual 11-Column Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-11">
          {shades.map((stop) => (
            <button
              key={stop.step}
              type="button"
              onClick={() => handleCopy(stop.hex, `stop-${stop.step}`)}
              className={`group flex flex-col justify-between overflow-hidden rounded-xl border text-start transition-transform hover:-translate-y-0.5 ${
                stop.isBase
                  ? 'border-[var(--btn-primary)] ring-2 ring-[var(--btn-primary)]/40'
                  : 'border-[var(--border-subtle)]'
              }`}
            >
              <div
                className="flex h-20 w-full flex-col justify-between p-2"
                style={{ backgroundColor: stop.hex, color: stop.textColor }}
              >
                <div className="flex items-center justify-between text-[10px] font-extrabold">
                  <span>{stop.step}</span>
                  {stop.isBase && (
                    <span className="rounded bg-black/25 px-1 text-[9px]">
                      {t('الأصل', 'Base')}
                    </span>
                  )}
                </div>
                <span className="self-end text-[10px] font-bold opacity-0 transition-opacity group-hover:opacity-100">
                  {copiedKey === `stop-${stop.step}` ? '✓' : t('نسخ', 'Copy')}
                </span>
              </div>
              <div className="w-full bg-[var(--bg-elevated)] px-2 py-1.5 text-center font-mono-tabular text-[10px] font-bold text-[var(--text-primary)]" dir="ltr">
                {copiedKey === `stop-${stop.step}` ? t('نُسخ!', 'Copied!') : stop.hex}
              </div>
            </button>
          ))}
        </div>

        {/* Export Scale Code Panel */}
        <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'css', label: 'CSS Variables' },
                  { id: 'tailwind-v3', label: 'Tailwind Config' },
                  { id: 'tailwind-v4', label: 'Tailwind v4 @theme' },
                  { id: 'json', label: 'JSON' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setExportTab(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                    exportTab === tab.id
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleCopy(exportSnippet, 'export-scale')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--btn-primary)] px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90 transition-opacity"
            >
              {copiedKey === 'export-scale' ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  {t('تم النسخ!', 'Copied!')}
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  {t('نسخ الكود بالكامل', 'Copy Full Code')}
                </>
              )}
            </button>
          </div>

          <pre
            dir="ltr"
            className="mt-3 max-h-60 overflow-auto rounded-lg bg-[var(--bg-surface)] p-3 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)]"
          >
            <code>{exportSnippet}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
