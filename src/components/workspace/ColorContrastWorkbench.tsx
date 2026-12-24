import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Copy,
  RefreshCw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  evaluateWcag,
  formatHsl,
  formatRgb,
  getContrastRatio,
  hexToRgb,
  hslToRgb,
  normalizeHex,
  parseHslString,
  parseRgbString,
  rgbToHex,
  rgbToHsl,
  suggestContrastFixes,
  type RgbColor,
} from '../../lib/colorDesignEngine.ts';

type InputFormat = 'hex' | 'rgb' | 'hsl';

const CURATED_PRESETS: Array<{ fg: string; bg: string; ar: string; en: string }> = [
  { fg: '#FFFFFF', bg: '#4C1D95', ar: 'بنفسجي ملكي', en: 'Royal Violet' },
  { fg: '#0F172A', bg: '#F8FAFC', ar: 'حبر داكن / فاتح', en: 'Dark Ink / Light' },
  { fg: '#22D3EE', bg: '#0A0F1F', ar: 'سماوي نيون / ليلي', en: 'Neon Cyan / Dark' },
  { fg: '#FDE68A', bg: '#1F2937', ar: 'ذهبي ناعم / فحمي', en: 'Soft Gold / Slate' },
  { fg: '#94A3B8', bg: '#FFFFFF', ar: 'تباين ضعيف للتجربة', en: 'Low Contrast Test' },
];

export function ColorContrastWorkbench() {
  const { t } = useApp();

  const [fgHex, setFgHex] = useState('#FFFFFF');
  const [bgHex, setBgHex] = useState('#4C1D95');
  const [format, setFormat] = useState<InputFormat>('hex');
  const [fgText, setFgText] = useState('#FFFFFF');
  const [bgText, setBgText] = useState('#4C1D95');
  const [targetLevel, setTargetLevel] = useState<'AA' | 'AAA'>('AA');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [sampleAr, setSampleAr] = useState('حلول الألوان والتصميم — وضوح مثالي لكل مستخدم');
  const [sampleEn, setSampleEn] = useState('Color & Design — Accessible contrast for everyone');

  const fgRgb = useMemo<RgbColor>(() => hexToRgb(fgHex) ?? { r: 255, g: 255, b: 255 }, [fgHex]);
  const bgRgb = useMemo<RgbColor>(() => hexToRgb(bgHex) ?? { r: 76, g: 29, b: 149 }, [bgHex]);

  const ratio = useMemo(() => getContrastRatio(fgRgb, bgRgb), [fgRgb, bgRgb]);
  const wcag = useMemo(() => evaluateWcag(ratio), [ratio]);

  const targetRatio = targetLevel === 'AAA' ? 7.0 : 4.5;
  const fixes = useMemo(
    () => (ratio < targetRatio ? suggestContrastFixes(fgRgb, bgRgb, targetRatio) : { fgFix: null, bgFix: null }),
    [fgRgb, bgRgb, ratio, targetRatio]
  );

  const formatColorByMode = (rgb: RgbColor, mode: InputFormat) => {
    if (mode === 'rgb') return formatRgb(rgb);
    if (mode === 'hsl') return formatHsl(rgbToHsl(rgb));
    return rgbToHex(rgb);
  };

  const applyFormat = (nextFormat: InputFormat) => {
    setFormat(nextFormat);
    setFgText(formatColorByMode(fgRgb, nextFormat));
    setBgText(formatColorByMode(bgRgb, nextFormat));
  };

  const applyFgHex = (hex: string) => {
    const norm = normalizeHex(hex);
    if (!norm) return;
    setFgHex(norm);
    const rgb = hexToRgb(norm);
    if (rgb) setFgText(formatColorByMode(rgb, format));
  };

  const applyBgHex = (hex: string) => {
    const norm = normalizeHex(hex);
    if (!norm) return;
    setBgHex(norm);
    const rgb = hexToRgb(norm);
    if (rgb) setBgText(formatColorByMode(rgb, format));
  };

  const handleTextInput = (side: 'fg' | 'bg', raw: string) => {
    if (side === 'fg') setFgText(raw);
    else setBgText(raw);

    let parsed: RgbColor | null = null;
    if (format === 'hex') {
      parsed = hexToRgb(raw);
    } else if (format === 'rgb') {
      parsed = parseRgbString(raw);
    } else {
      const hsl = parseHslString(raw);
      parsed = hsl ? hslToRgb(hsl) : null;
    }

    // Fallback smart parse if user pastes another format
    if (!parsed) {
      parsed = hexToRgb(raw) ?? parseRgbString(raw);
      if (!parsed) {
        const hsl = parseHslString(raw);
        if (hsl) parsed = hslToRgb(hsl);
      }
    }

    if (parsed) {
      const hex = rgbToHex(parsed);
      if (side === 'fg') setFgHex(hex);
      else setBgHex(hex);
    }
  };

  const handleSwap = () => {
    const nextFg = bgHex;
    const nextBg = fgHex;
    setFgHex(nextFg);
    setBgHex(nextBg);
    setFgText(formatColorByMode(bgRgb, format));
    setBgText(formatColorByMode(fgRgb, format));
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAutoFix = (target: 'foreground' | 'background') => {
    if (target === 'foreground' && fixes.fgFix) {
      applyFgHex(fixes.fgFix.suggestedHex);
    } else if (target === 'background' && fixes.bgFix) {
      applyBgHex(fixes.bgFix.suggestedHex);
    }
  };

  const bestFix = useMemo(() => {
    if (!fixes.fgFix && !fixes.bgFix) return null;
    if (fixes.fgFix && !fixes.bgFix) return fixes.fgFix;
    if (!fixes.fgFix && fixes.bgFix) return fixes.bgFix;
    return (fixes.fgFix!.deltaLightness <= fixes.bgFix!.deltaLightness) ? fixes.fgFix : fixes.bgFix;
  }, [fixes]);

  const gradeBadge = {
    AAA: { ar: 'ممتاز — AAA', en: 'Excellent — AAA', cls: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/35' },
    AA: { ar: 'ناجح — AA', en: 'Pass — AA', cls: 'bg-cyan-500/15 text-cyan-500 border-cyan-500/35' },
    'AA-LARGE': { ar: 'مقبول للنص الكبير فقط', en: 'Pass Large Text Only', cls: 'bg-amber-500/15 text-amber-500 border-amber-500/35' },
    FAIL: { ar: 'ضعيف — غير مطابق', en: 'Fail — Too Low', cls: 'bg-rose-500/15 text-rose-500 border-rose-500/35' },
  }[wcag.grade];

  const meterPercent = Math.min(100, Math.round((ratio / 21) * 100));

  const complianceChecks = [
    { id: 'aa-normal', labelAr: 'نص عادي (AA)', labelEn: 'Normal Text (AA)', req: '≥ 4.5:1', pass: wcag.aaNormal },
    { id: 'aaa-normal', labelAr: 'نص عادي (AAA)', labelEn: 'Normal Text (AAA)', req: '≥ 7.0:1', pass: wcag.aaaNormal },
    { id: 'aa-large', labelAr: 'نص كبير (AA)', labelEn: 'Large Text (AA)', req: '≥ 3.0:1', pass: wcag.aaLarge },
    { id: 'aaa-large', labelAr: 'نص كبير (AAA)', labelEn: 'Large Text (AAA)', req: '≥ 4.5:1', pass: wcag.aaaLarge },
    { id: 'aa-ui', labelAr: 'أزرار وعناصر واجهة', labelEn: 'UI Components', req: '≥ 3.0:1', pass: wcag.aaUi },
  ];

  const cssSnippet = `color: ${fgHex};\nbackground-color: ${bgHex}; /* WCAG ${wcag.grade} (${ratio.toFixed(2)}:1) */`;

  return (
    <div className="space-y-6">
      {/* Main Controls + Score Card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Color Pickers & Formats */}
        <div className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                {t('اختر لوني النص والخلفية', 'Select Text & Background Colors')}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {t('يدعم الإدخال والنسخ بصيغ HEX وRGB وHSL مع التبديل الفوري.', 'Supports HEX, RGB, and HSL input and instant swapping.')}
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
              {(['hex', 'rgb', 'hsl'] as InputFormat[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => applyFormat(m)}
                  className={`rounded-md px-3 py-1.5 text-xs font-bold uppercase transition-colors cursor-pointer ${
                    format === m
                      ? 'brand-gradient text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[1fr_auto_1fr]">
            {/* Foreground Picker */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
              <label htmlFor="contrast-fg-input" className="block text-xs font-bold text-[var(--text-secondary)]">
                {t('لون النص (الأمامية)', 'Text Color (Foreground)')}
              </label>
              <div className="mt-2.5 flex items-center gap-3">
                <input
                  type="color"
                  aria-label={t('منتقي لون النص', 'Foreground color picker')}
                  value={fgHex}
                  onChange={(e) => applyFgHex(e.target.value)}
                  className="h-11 w-12 shrink-0 cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-transparent p-0.5"
                />
                <input
                  id="contrast-fg-input"
                  dir="ltr"
                  type="text"
                  value={fgText}
                  onChange={(e) => handleTextInput('fg', e.target.value)}
                  className="w-full min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 font-mono-tabular text-sm font-semibold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                />
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-mono-tabular text-[var(--text-secondary)]">
                <button
                  type="button"
                  onClick={() => handleCopy('fg-hex', fgHex)}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 hover:border-[var(--btn-primary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {copiedKey === 'fg-hex' ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  {fgHex}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy('fg-rgb', formatRgb(fgRgb))}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 hover:border-[var(--btn-primary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {copiedKey === 'fg-rgb' ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  RGB
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy('fg-hsl', formatHsl(rgbToHsl(fgRgb)))}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 hover:border-[var(--btn-primary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {copiedKey === 'fg-hsl' ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  HSL
                </button>
              </div>
            </div>

            {/* Swap Button */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleSwap}
                title={t('تبديل لوني النص والخلفية فوراً', 'Swap text and background colors')}
                aria-label={t('تبديل لوني النص والخلفية فوراً', 'Swap text and background colors')}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--accent-text)] transition-transform hover:scale-105 hover:border-[var(--btn-primary)] hover:bg-[var(--purple-panel)] cursor-pointer"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>
            </div>

            {/* Background Picker */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
              <label htmlFor="contrast-bg-input" className="block text-xs font-bold text-[var(--text-secondary)]">
                {t('لون الخلفية', 'Background Color')}
              </label>
              <div className="mt-2.5 flex items-center gap-3">
                <input
                  type="color"
                  aria-label={t('منتقي لون الخلفية', 'Background color picker')}
                  value={bgHex}
                  onChange={(e) => applyBgHex(e.target.value)}
                  className="h-11 w-12 shrink-0 cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-transparent p-0.5"
                />
                <input
                  id="contrast-bg-input"
                  dir="ltr"
                  type="text"
                  value={bgText}
                  onChange={(e) => handleTextInput('bg', e.target.value)}
                  className="w-full min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 font-mono-tabular text-sm font-semibold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                />
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-mono-tabular text-[var(--text-secondary)]">
                <button
                  type="button"
                  onClick={() => handleCopy('bg-hex', bgHex)}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 hover:border-[var(--btn-primary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {copiedKey === 'bg-hex' ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  {bgHex}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy('bg-rgb', formatRgb(bgRgb))}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 hover:border-[var(--btn-primary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {copiedKey === 'bg-rgb' ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  RGB
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy('bg-hsl', formatHsl(rgbToHsl(bgRgb)))}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 hover:border-[var(--btn-primary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {copiedKey === 'bg-hsl' ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  HSL
                </button>
              </div>
            </div>
          </div>

          {/* Curated Presets */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              {t('تركيبات جاهزة:', 'Presets:')}
            </span>
            {CURATED_PRESETS.map((preset) => (
              <button
                key={`${preset.fg}-${preset.bg}`}
                type="button"
                onClick={() => {
                  applyFgHex(preset.fg);
                  applyBgHex(preset.bg);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)] cursor-pointer"
              >
                <span className="inline-flex h-4 w-4 overflow-hidden rounded-full border border-white/20">
                  <span className="h-full w-1/2" style={{ backgroundColor: preset.fg }} />
                  <span className="h-full w-1/2" style={{ backgroundColor: preset.bg }} />
                </span>
                <span>{t(preset.ar, preset.en)}</span>
              </button>
            ))}
          </div>

          {/* Auto-Fix Panel */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
                <span className="text-sm font-bold text-[var(--text-primary)]">
                  {t('إصلاح التباين تلقائياً', 'Auto-Fix Contrast')}
                </span>
              </div>
              <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-xs font-bold">
                {(['AA', 'AAA'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setTargetLevel(lvl)}
                    className={`rounded-md px-2.5 py-1 cursor-pointer ${
                      targetLevel === lvl ? 'brand-gradient text-white' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {lvl} ({lvl === 'AAA' ? '7:1' : '4.5:1'})
                  </button>
                ))}
              </div>
            </div>

            {ratio >= targetRatio ? (
              <p className="mt-2.5 flex items-center gap-2 text-xs font-semibold text-emerald-500">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {t(
                    `التباين الحالي (${ratio.toFixed(2)}:1) يجتاز معيار ${targetLevel} بالفعل ولا يحتاج إلى تعديل.`,
                    `Current contrast (${ratio.toFixed(2)}:1) already passes WCAG ${targetLevel}.`
                  )}
                </span>
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                <p className="text-xs text-[var(--text-secondary)]">
                  {t(
                    `النسبة الحالية ${ratio.toFixed(2)}:1 أقل من المطلوب (${targetRatio}:1). اختر أقرب درجة لون ناجحة مع الحفاظ على درجة اللون الأساسية:`,
                    `Current ratio ${ratio.toFixed(2)}:1 is below target (${targetRatio}:1). Apply the closest accessible hue-preserving shade:`
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  {bestFix && (
                    <button
                      type="button"
                      onClick={() => handleAutoFix(bestFix.target)}
                      className="inline-flex min-h-[38px] items-center gap-2 rounded-lg brand-gradient px-4 py-2 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>
                        {t(
                          `إصلاح تلقائي (${bestFix.suggestedHex} · ${bestFix.ratio.toFixed(2)}:1)`,
                          `Auto-Fix (${bestFix.suggestedHex} · ${bestFix.ratio.toFixed(2)}:1)`
                        )}
                      </span>
                    </button>
                  )}
                  {fixes.fgFix && (
                    <button
                      type="button"
                      onClick={() => handleAutoFix('foreground')}
                      className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)] cursor-pointer"
                    >
                      <span className="h-3.5 w-3.5 rounded-full border border-white/30" style={{ backgroundColor: fixes.fgFix.suggestedHex }} />
                      <span>
                        {t('تعديل النص:', 'Fix Text:')} <span className="font-mono-tabular">{fixes.fgFix.suggestedHex}</span>
                      </span>
                    </button>
                  )}
                  {fixes.bgFix && (
                    <button
                      type="button"
                      onClick={() => handleAutoFix('background')}
                      className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)] cursor-pointer"
                    >
                      <span className="h-3.5 w-3.5 rounded-full border border-white/30" style={{ backgroundColor: fixes.bgFix.suggestedHex }} />
                      <span>
                        {t('تعديل الخلفية:', 'Fix Bg:')} <span className="font-mono-tabular">{fixes.bgFix.suggestedHex}</span>
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Contrast Ratio Score & WCAG 2.1 Matrix */}
        <div className="flex flex-col justify-between gap-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6 lg:sticky lg:top-[72px] lg:col-span-5 lg:self-start">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                {t('نسبة التباين (WCAG 2.1)', 'Contrast Ratio (WCAG 2.1)')}
              </span>
              <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${gradeBadge.cls}`}>
                {t(gradeBadge.ar, gradeBadge.en)}
              </span>
            </div>

            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-mono-tabular text-5xl font-bold text-[var(--text-primary)]">
                {ratio.toFixed(2)}
              </span>
              <span className="font-mono-tabular text-2xl font-bold text-[var(--text-secondary)]">: 1</span>
            </div>

            {/* Visual Scale Meter */}
            <div className="mt-4">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-page)]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${meterPercent}%`,
                    background:
                      wcag.aaaNormal
                        ? 'linear-gradient(90deg, #10B981, #22D3EE)'
                        : wcag.aaNormal
                        ? 'linear-gradient(90deg, #06B6D4, #8B5CF6)'
                        : wcag.aaLarge
                        ? 'linear-gradient(90deg, #F59E0B, #F97316)'
                        : 'linear-gradient(90deg, #F43F5E, #E11D48)',
                  }}
                />
              </div>
              <div className="mt-1.5 flex justify-between font-mono-tabular text-[10px] text-[var(--text-secondary)]">
                <span>1:1</span>
                <span>3.0 (AA Large)</span>
                <span>4.5 (AA)</span>
                <span>7.0 (AAA)</span>
                <span>21:1</span>
              </div>
            </div>

            {/* WCAG Checklist */}
            <div className="mt-6 space-y-2.5">
              {complianceChecks.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {t(item.labelAr, item.labelEn)}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">{item.req}</p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                      item.pass
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-rose-500/15 text-rose-500'
                    }`}
                  >
                    {item.pass ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                    <span>{item.pass ? t('ناجح', 'Pass') : t('راسب', 'Fail')}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleCopy('css', cssSnippet)}
            className="inline-flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-xs font-bold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)] hover:text-[var(--accent-text)] cursor-pointer"
          >
            {copiedKey === 'css' ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
            <span>{copiedKey === 'css' ? t('تم نسخ كود CSS!', 'CSS Copied!') : t('نسخ كود CSS جاهز للاستخدام', 'Copy Ready CSS Snippet')}</span>
          </button>
        </div>
      </div>

      {/* Live Bilingual & UI Preview */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            {t('معاينة حية للنصوص العربية والإنجليزية والأزرار', 'Live Arabic, English & UI Preview')}
          </h2>
          <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
            {fgHex} / {bgHex}
          </span>
        </div>

        <div
          className="grid grid-cols-1 gap-6 rounded-2xl border border-[var(--border-subtle)] p-6 transition-colors md:grid-cols-2 md:p-8"
          style={{ backgroundColor: bgHex, color: fgHex }}
        >
          {/* Arabic Preview */}
          <div dir="rtl" className="space-y-4 text-right">
            <span className="inline-block text-xs font-bold opacity-80">معاينة اللغة العربية (RTL)</span>
            <h3 className="text-2xl font-bold leading-snug md:text-3xl">{sampleAr}</h3>
            <p className="text-sm leading-relaxed opacity-95 md:text-base">
              هذا نص عادي بحجم القراءة اليومي (16px) لاختبار مدى سهولة قراءة الفقرات والروابط والملاحظات داخل واجهتك أو تصميمك الطباعي.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <span
                className="inline-flex min-h-[40px] items-center rounded-lg px-5 text-sm font-bold"
                style={{ backgroundColor: fgHex, color: bgHex }}
              >
                زر أساسي
              </span>
              <span
                className="inline-flex min-h-[40px] items-center rounded-lg border-2 px-5 text-sm font-bold"
                style={{ borderColor: fgHex, color: fgHex }}
              >
                زر بإطار
              </span>
            </div>
          </div>

          {/* English Preview */}
          <div dir="ltr" className="space-y-4 text-left md:border-s md:border-current/20 md:ps-6">
            <span className="inline-block text-xs font-bold opacity-80">English Preview (LTR)</span>
            <h3 className="text-2xl font-bold leading-snug md:text-3xl">{sampleEn}</h3>
            <p className="text-sm leading-relaxed opacity-95 md:text-base">
              Normal body text (16px) lets you immediately judge visual comfort, legibility, and WCAG accessibility across paragraphs and buttons.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <span
                className="inline-flex min-h-[40px] items-center rounded-lg px-5 text-sm font-bold"
                style={{ backgroundColor: fgHex, color: bgHex }}
              >
                Primary Button
              </span>
              <span
                className="inline-flex min-h-[40px] items-center rounded-lg border-2 px-5 text-sm font-bold"
                style={{ borderColor: fgHex, color: fgHex }}
              >
                Outline Action
              </span>
            </div>
          </div>
        </div>

        {/* Editable Sample Text */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <input
            type="text"
            dir="rtl"
            value={sampleAr}
            onChange={(e) => setSampleAr(e.target.value)}
            aria-label={t('تعديل نص المعاينة العربي', 'Edit Arabic preview text')}
            placeholder={t('اكتب نصاً عربياً للمعاينة...', 'Edit Arabic sample text...')}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
          />
          <input
            type="text"
            dir="ltr"
            value={sampleEn}
            onChange={(e) => setSampleEn(e.target.value)}
            aria-label={t('تعديل نص المعاينة الإنجليزي', 'Edit English preview text')}
            placeholder="Edit English sample text..."
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}
