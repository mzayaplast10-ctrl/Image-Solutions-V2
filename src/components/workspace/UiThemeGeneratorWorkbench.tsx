import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Moon,
  Shuffle,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  THEME_PRESET_SEEDS,
  TOKEN_META,
  buildThemeCssSnippet,
  buildThemeJsonSnippet,
  generateDualThemeFromSeed,
  getAccessibleOnColor,
  type DualThemeSystem,
  type ThemeTokens,
} from '../../lib/uiThemeEngine.ts';
import { getContrastRatio, hexToRgb, hslToRgb, rgbToHex } from '../../lib/colorDesignEngine.ts';

type PreviewMode = 'light' | 'dark';
type ExportTab = 'css' | 'json';

export function UiThemeGeneratorWorkbench() {
  const { theme, t } = useApp();
  const [seedHex, setSeedHex] = useState<string>('#6366F1');
  const [system, setSystem] = useState<DualThemeSystem>(() =>
    generateDualThemeFromSeed('#6366F1', { name: 'saas-indigo' })
  );
  const [previewMode, setPreviewMode] = useState<PreviewMode>(theme === 'dark' ? 'dark' : 'light');
  const [exportTab, setExportTab] = useState<ExportTab>('css');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const activeTokens: ThemeTokens = previewMode === 'dark' ? system.dark : system.light;

  const exportSnippet = useMemo(
    () => (exportTab === 'json' ? buildThemeJsonSnippet(system) : buildThemeCssSnippet(system)),
    [exportTab, system]
  );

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

  const handlePreset = (presetId: string) => {
    const preset = THEME_PRESET_SEEDS.find((p) => p.id === presetId);
    if (!preset) return;
    setSeedHex(preset.seedHex);
    setSystem(
      generateDualThemeFromSeed(preset.seedHex, {
        secondaryOffset: preset.secondaryOffset,
        accentOffset: preset.accentOffset,
        name: preset.id,
      })
    );
  };

  const handleRandomize = () => {
    const h = Math.floor(Math.random() * 360);
    const s = 68 + Math.floor(Math.random() * 22);
    const l = 46 + Math.floor(Math.random() * 14);
    const nextSeed = rgbToHex(hslToRgb({ h, s, l }));
    const secOff = [150, 180, 210][Math.floor(Math.random() * 3)];
    const accOff = [30, 315, 340][Math.floor(Math.random() * 3)];
    setSeedHex(nextSeed);
    setSystem(
      generateDualThemeFromSeed(nextSeed, {
        secondaryOffset: secOff,
        accentOffset: accOff,
        name: `theme-${h}`,
      })
    );
  };

  const handleUpdateToken = (key: keyof ThemeTokens, hex: string) => {
    const upper = hex.toUpperCase();
    setSystem((prev) => ({
      ...prev,
      [previewMode]: {
        ...prev[previewMode],
        [key]: upper,
      },
    }));
  };

  const textBgContrast = useMemo(() => {
    const tRgb = hexToRgb(activeTokens.text);
    const bgRgb = hexToRgb(activeTokens.background);
    if (!tRgb || !bgRgb) return 0;
    return Number(getContrastRatio(tRgb, bgRgb).toFixed(2));
  }, [activeTokens.text, activeTokens.background]);

  const onPrimary = useMemo(() => getAccessibleOnColor(activeTokens.primary), [activeTokens.primary]);
  const onSecondary = useMemo(() => getAccessibleOnColor(activeTokens.secondary), [activeTokens.secondary]);
  const onAccent = useMemo(() => getAccessibleOnColor(activeTokens.accent), [activeTokens.accent]);

  const cardBorder = previewMode === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.10)';

  return (
    <div className="space-y-6">
      {/* Top Seed Generator Bar */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-bold text-[var(--text-primary)]">
              <input
                type="color"
                value={seedHex}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  setSeedHex(val);
                  setSystem(generateDualThemeFromSeed(val, { name: 'brand-system' }));
                }}
                className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
              />
              <span className="font-mono-tabular" dir="ltr">{seedHex}</span>
            </label>

            <button
              type="button"
              onClick={handleRandomize}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--btn-primary)] px-4 py-2 text-xs font-bold text-white hover:opacity-90"
            >
              <Shuffle className="h-3.5 w-3.5" />
              {t('توليد نظام ألوان جديد', 'Generate New Theme')}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--text-primary)]">
              {t('تباين النص/الخلفية:', 'Text/Bg:')} <span className="font-mono-tabular text-[var(--accent-text)]">{textBgContrast}:1</span>
            </span>
            <button
              type="button"
              onClick={() => setPreviewMode((m) => (m === 'light' ? 'dark' : 'light'))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
            >
              {previewMode === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {previewMode === 'dark' ? t('معاينة النهاري', 'Preview Light') : t('معاينة الليلي', 'Preview Dark')}
            </button>
          </div>
        </div>

        {/* 8 Quick Theme Presets */}
        <div className="flex flex-wrap gap-2">
          {THEME_PRESET_SEEDS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handlePreset(preset.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
            >
              <span
                className="h-3.5 w-3.5 rounded-full border border-white/30"
                style={{ backgroundColor: preset.seedHex }}
              />
              <span>{t(preset.labelAr, preset.labelEn)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: 9 Semantic Tokens + Live Website Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: 9 Editable Semantic Tokens */}
        <div className="lg:sticky lg:top-[72px] lg:col-span-5 lg:self-start rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {previewMode === 'dark'
                ? t('متغيرات الوضع الليلي (9 عناصر)', 'Dark Mode Tokens (9)')
                : t('متغيرات الوضع النهاري (9 عناصر)', 'Light Mode Tokens (9)')}
            </h2>
            <span className="text-[11px] font-semibold text-[var(--accent-text)]">
              {t('قابل للتعديل الفوري', 'Live Editable')}
            </span>
          </div>

          <div className="space-y-2.5">
            {TOKEN_META.map((meta) => {
              const hex = activeTokens[meta.key];
              return (
                <div
                  key={meta.key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="color"
                      value={hex}
                      onChange={(e) => handleUpdateToken(meta.key, e.target.value)}
                      className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-transparent p-0"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-[var(--text-primary)]">
                        {t(meta.labelAr, meta.labelEn)}
                      </div>
                      <div className="truncate text-[10px] text-[var(--text-secondary)]">
                        {t(meta.roleAr, meta.roleEn)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(hex, `tok-${meta.key}`)}
                    dir="ltr"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono-tabular text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                  >
                    {copiedKey === `tok-${meta.key}` ? (
                      <Check className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {hex}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Complete Interactive Website UI Mockup */}
        <div className="lg:col-span-7 space-y-6">
          <div
            className="overflow-hidden rounded-2xl border shadow-lg transition-colors"
            style={{
              backgroundColor: activeTokens.background,
              color: activeTokens.text,
              borderColor: cardBorder,
            }}
          >
            {/* Mock Website Navbar */}
            <div
              className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5"
              style={{
                backgroundColor: activeTokens.surface,
                borderColor: cardBorder,
              }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-xs font-extrabold"
                  style={{ backgroundColor: activeTokens.primary, color: onPrimary }}
                >
                  U
                </span>
                <span className="text-sm font-extrabold">{t('منصتك الرقمية', 'BrandApp')}</span>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold opacity-80">
                <span>{t('المزايا', 'Features')}</span>
                <span>{t('الأسعار', 'Pricing')}</span>
                <span
                  className="rounded-lg px-3 py-1.5 font-bold opacity-100"
                  style={{ backgroundColor: activeTokens.primary, color: onPrimary }}
                >
                  {t('ابدأ الآن', 'Get Started')}
                </span>
              </div>
            </div>

            {/* Mock Website Hero */}
            <div className="p-5 md:p-6 space-y-5">
              <div
                className="rounded-2xl border p-5"
                style={{
                  backgroundColor: activeTokens.surface,
                  borderColor: cardBorder,
                }}
              >
                <span
                  className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[10px] font-bold"
                  style={{ backgroundColor: activeTokens.accent, color: onAccent }}
                >
                  <Sparkles className="h-3 w-3" />
                  {t('إصدار جديد متاح الآن', 'New Release Live')}
                </span>
                <h3 className="mt-3 text-xl font-extrabold leading-snug">
                  {t('معاينة حية لنظام ألوان موقعك وتطبيقك', 'Live Preview of Your Brand Theme')}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed opacity-75">
                  {t(
                    'يتغير كل زر وبطاقة وإشعار فوراً عند تعديل أي متغير لوني أو التبديل بين الوضع الليلي والنهاري.',
                    'Every button, card, and notification adapts instantly as you tune tokens or switch Light/Dark mode.'
                  )}
                </p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <span
                    className="rounded-xl px-4 py-2 text-xs font-bold shadow-sm"
                    style={{ backgroundColor: activeTokens.primary, color: onPrimary }}
                  >
                    {t('زر الإجراء الأساسي', 'Primary Action')}
                  </span>
                  <span
                    className="rounded-xl px-4 py-2 text-xs font-bold"
                    style={{ backgroundColor: activeTokens.secondary, color: onSecondary }}
                  >
                    {t('زر ثانوي', 'Secondary Button')}
                  </span>
                  <span
                    className="rounded-xl border px-4 py-2 text-xs font-bold"
                    style={{ borderColor: cardBorder }}
                  >
                    {t('زر محايد', 'Outline')}
                  </span>
                </div>
              </div>

              {/* 3-Card Row */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  { labelAr: 'الطلبات النشطة', labelEn: 'Active Users', val: '12,480', color: activeTokens.primary },
                  { labelAr: 'معدل التحويل', labelEn: 'Conversion', val: '8.4%', color: activeTokens.secondary },
                  { labelAr: 'التقييم العام', labelEn: 'Satisfaction', val: '4.9/5', color: activeTokens.accent },
                ].map((stat) => (
                  <div
                    key={stat.labelEn}
                    className="rounded-xl border p-3.5"
                    style={{
                      backgroundColor: activeTokens.surface,
                      borderColor: cardBorder,
                    }}
                  >
                    <div className="text-[11px] font-semibold opacity-70">
                      {t(stat.labelAr, stat.labelEn)}
                    </div>
                    <div
                      className="mt-1 font-mono-tabular text-lg font-extrabold"
                      style={{ color: stat.color }}
                    >
                      {stat.val}
                    </div>
                  </div>
                ))}
              </div>

              {/* Semantic Notifications Trio */}
              <div className="space-y-2">
                <div
                  className="flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
                  style={{
                    backgroundColor: activeTokens.surface,
                    borderColor: activeTokens.success,
                    color: activeTokens.success,
                  }}
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{t('تم حفظ إعدادات نظام الألوان بنجاح (Success)', 'Theme settings saved successfully (Success)')}</span>
                </div>
                <div
                  className="flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
                  style={{
                    backgroundColor: activeTokens.surface,
                    borderColor: activeTokens.warning,
                    color: activeTokens.warning,
                  }}
                >
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{t('تحقق من تباين النصوص الصغيرة فوق الأزرار الفاتحة (Warning)', 'Review contrast on small captions over bright fills (Warning)')}</span>
                </div>
                <div
                  className="flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
                  style={{
                    backgroundColor: activeTokens.surface,
                    borderColor: activeTokens.error,
                    color: activeTokens.error,
                  }}
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{t('تعذّر إرسال النموذج — يرجى مراجعة الحقول (Error)', 'Submission failed — please review required fields (Error)')}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Export CSS Variables / JSON Panel */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setExportTab('css')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    exportTab === 'css'
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  CSS Variables (Light + Dark)
                </button>
                <button
                  type="button"
                  onClick={() => setExportTab('json')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    exportTab === 'json'
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  JSON Tokens
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(exportSnippet, 'theme-export')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--btn-primary)] px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90"
              >
                {copiedKey === 'theme-export' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    {t('تم النسخ!', 'Copied!')}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    {t('نسخ الثيم بالكامل', 'Copy Full Theme')}
                  </>
                )}
              </button>
            </div>
            <pre
              dir="ltr"
              className="mt-3 max-h-56 overflow-auto rounded-xl bg-[var(--bg-elevated)] p-3 font-mono-tabular text-[11px] leading-relaxed text-[var(--text-primary)]"
            >
              <code>{exportSnippet}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
