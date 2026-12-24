import { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Eye,
  EyeOff,
  Layers,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  SHADOW_PRESETS,
  buildMultiLayerBoxShadowCss,
  buildMultiLayerBoxShadowValue,
  buildNeumorphismStyles,
  type LightSourceCorner,
  type NeumorphismShape,
  type ShadowLayer,
} from '../../lib/boxShadowNeumorphismEngine.ts';

type WorkbenchTab = 'shadows' | 'neumorphism';

let layerSeq = 100;
const makeLayerId = () => `sh-${++layerSeq}`;

const INITIAL_LAYERS: ShadowLayer[] = [
  { id: 'sh-1', x: 0, y: 2, blur: 6, spread: 0, colorHex: '#0F172A', opacity: 8, inset: false, enabled: true },
  { id: 'sh-2', x: 0, y: 14, blur: 30, spread: -6, colorHex: '#6D28D9', opacity: 26, inset: false, enabled: true },
  { id: 'sh-3', x: 0, y: 32, blur: 54, spread: -12, colorHex: '#0F172A', opacity: 18, inset: false, enabled: true },
];

const NEU_SHAPES: Array<{ id: NeumorphismShape; ar: string; en: string }> = [
  { id: 'flat', ar: 'مسطح (Flat)', en: 'Flat' },
  { id: 'convex', ar: 'بارز (Convex)', en: 'Convex / Raised' },
  { id: 'concave', ar: 'مقعر (Concave)', en: 'Concave' },
  { id: 'pressed', ar: 'غائر (Pressed)', en: 'Pressed / Inset' },
];

const LIGHT_CORNERS: Array<{ id: LightSourceCorner; ar: string; en: string }> = [
  { id: 'tl', ar: 'أعلى اليسار', en: 'Top Left' },
  { id: 'tr', ar: 'أعلى اليمين', en: 'Top Right' },
  { id: 'bl', ar: 'أسفل اليسار', en: 'Bottom Left' },
  { id: 'br', ar: 'أسفل اليمين', en: 'Bottom Right' },
];

export function BoxShadowNeumorphismWorkbench() {
  const { theme, t } = useApp();

  const [activeTab, setActiveTab] = useState<WorkbenchTab>('shadows');
  const [layers, setLayers] = useState<ShadowLayer[]>(INITIAL_LAYERS);
  const [activeLayerId, setActiveLayerId] = useState<string>('sh-2');
  const [cardRadius, setCardRadius] = useState(20);
  const [cardBg, setCardBg] = useState(theme === 'dark' ? '#1E1B2E' : '#FFFFFF');
  const [stageBg, setStageBg] = useState(theme === 'dark' ? '#0D0A14' : '#EEF2F7');

  // Neumorphism tab state
  const [neuBaseColor, setNeuBaseColor] = useState(theme === 'dark' ? '#252136' : '#E0E5EC');
  const [neuShape, setNeuShape] = useState<NeumorphismShape>('convex');
  const [neuDistance, setNeuDistance] = useState(14);
  const [neuBlur, setNeuBlur] = useState(28);
  const [neuIntensity, setNeuIntensity] = useState(0.16);
  const [neuRadius, setNeuRadius] = useState(28);
  const [neuLight, setNeuLight] = useState<LightSourceCorner>('tl');

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const shadowValue = useMemo(() => buildMultiLayerBoxShadowValue(layers), [layers]);
  const shadowCss = useMemo(() => buildMultiLayerBoxShadowCss(layers), [layers]);

  const neuStyles = useMemo(
    () =>
      buildNeumorphismStyles({
        baseColor: neuBaseColor,
        shape: neuShape,
        distance: neuDistance,
        blur: neuBlur,
        intensity: neuIntensity,
        size: 200,
        radius: neuRadius,
        lightSource: neuLight,
      }),
    [neuBaseColor, neuShape, neuDistance, neuBlur, neuIntensity, neuRadius, neuLight]
  );

  const activeLayer = layers.find((l) => l.id === activeLayerId) ?? layers[0];

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAddLayer = () => {
    if (layers.length >= 6) return;
    const next: ShadowLayer = {
      id: makeLayerId(),
      x: 0,
      y: 8 + layers.length * 6,
      blur: 16 + layers.length * 8,
      spread: -2,
      colorHex: '#0F172A',
      opacity: 14,
      inset: false,
      enabled: true,
    };
    setLayers((prev) => [...prev, next]);
    setActiveLayerId(next.id);
  };

  const handleRemoveLayer = (id: string) => {
    if (layers.length <= 1) return;
    const next = layers.filter((l) => l.id !== id);
    setLayers(next);
    if (activeLayerId === id) setActiveLayerId(next[0].id);
  };

  const updateLayer = (id: string, patch: Partial<ShadowLayer>) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const applyPreset = (presetLayers: Omit<ShadowLayer, 'id'>[]) => {
    const next = presetLayers.map((l) => ({ ...l, id: makeLayerId() }));
    setLayers(next);
    setActiveLayerId(next[0].id);
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 md:p-4">
        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('shadows')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'shadows'
                ? 'brand-gradient text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>{t('الظلال المتعددة (Layers)', 'Multi-Layered Shadows')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('neumorphism')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'neumorphism'
                ? 'brand-gradient text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>{t('النيومورفيزم (Neumorphism)', 'Neumorphism')}</span>
          </button>
        </div>

        {activeTab === 'shadows' && (
          <button
            type="button"
            onClick={handleAddLayer}
            disabled={layers.length >= 6}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg brand-gradient px-4 py-1.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{t(`إضافة طبقة (${layers.length}/6)`, `Add Layer (${layers.length}/6)`)}</span>
          </button>
        )}
      </div>

      {activeTab === 'shadows' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Controls Column */}
          <div className="space-y-5 lg:col-span-5">
            {/* Layers List */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                {t('طبقات الظل', 'Shadow Layers')}
              </h2>
              <div className="space-y-2">
                {layers.map((layer, idx) => (
                  <div
                    key={layer.id}
                    onClick={() => setActiveLayerId(layer.id)}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 cursor-pointer transition-colors ${
                      layer.id === activeLayer?.id
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/50'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] hover:border-[var(--btn-primary)]/40'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-5 w-5 shrink-0 rounded-md border border-white/20"
                        style={{ backgroundColor: layer.colorHex }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--text-primary)]">
                          {t(`طبقة ${idx + 1}`, `Layer ${idx + 1}`)}{' '}
                          {layer.inset && (
                            <span className="text-[10px] text-[var(--accent-text)]">(inset)</span>
                          )}
                        </p>
                        <p dir="ltr" className="truncate font-mono-tabular text-[10px] text-[var(--text-secondary)]">
                          {layer.x}px {layer.y}px {layer.blur}px {layer.spread}px · {layer.opacity}%
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateLayer(layer.id, { enabled: !layer.enabled });
                        }}
                        aria-label={t('إظهار أو إخفاء الطبقة', 'Toggle layer')}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] cursor-pointer"
                      >
                        {layer.enabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 opacity-50" />}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveLayer(layer.id);
                        }}
                        disabled={layers.length <= 1}
                        aria-label={t('حذف الطبقة', 'Remove layer')}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-rose-500 hover:bg-rose-500/10 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Active Layer Sliders */}
            {activeLayer && (
              <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('ضبط الطبقة المحددة', 'Edit Selected Layer')}
                  </h2>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeLayer.inset}
                      onChange={(e) => updateLayer(activeLayer.id, { inset: e.target.checked })}
                      className="accent-[var(--btn-primary)]"
                    />
                    <span>{t('ظل داخلي (Inset)', 'Inset')}</span>
                  </label>
                </div>

                <div className="space-y-3">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('الإزاحة الأفقية (X)', 'Horizontal Offset (X)')}: <span className="font-mono-tabular text-[var(--text-primary)]">{activeLayer.x}px</span>
                    <input type="range" min={-80} max={80} value={activeLayer.x} onChange={(e) => updateLayer(activeLayer.id, { x: Number(e.target.value) })} className="mt-1 w-full accent-[var(--btn-primary)]" />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('الإزاحة العمودية (Y)', 'Vertical Offset (Y)')}: <span className="font-mono-tabular text-[var(--text-primary)]">{activeLayer.y}px</span>
                    <input type="range" min={-80} max={80} value={activeLayer.y} onChange={(e) => updateLayer(activeLayer.id, { y: Number(e.target.value) })} className="mt-1 w-full accent-[var(--btn-primary)]" />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('التمويه (Blur)', 'Blur Radius')}: <span className="font-mono-tabular text-[var(--text-primary)]">{activeLayer.blur}px</span>
                    <input type="range" min={0} max={120} value={activeLayer.blur} onChange={(e) => updateLayer(activeLayer.id, { blur: Number(e.target.value) })} className="mt-1 w-full accent-[var(--btn-primary)]" />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('الانتشار (Spread)', 'Spread Radius')}: <span className="font-mono-tabular text-[var(--text-primary)]">{activeLayer.spread}px</span>
                    <input type="range" min={-40} max={60} value={activeLayer.spread} onChange={(e) => updateLayer(activeLayer.id, { spread: Number(e.target.value) })} className="mt-1 w-full accent-[var(--btn-primary)]" />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('الشفافية (Opacity)', 'Opacity')}: <span className="font-mono-tabular text-[var(--text-primary)]">{activeLayer.opacity}%</span>
                    <input type="range" min={1} max={100} value={activeLayer.opacity} onChange={(e) => updateLayer(activeLayer.id, { opacity: Number(e.target.value) })} className="mt-1 w-full accent-[var(--btn-primary)]" />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-3">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
                    <input
                      type="color"
                      value={activeLayer.colorHex}
                      onChange={(e) => updateLayer(activeLayer.id, { colorHex: e.target.value.toUpperCase() })}
                      className="h-9 w-11 cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-transparent p-0.5"
                    />
                    <span className="font-mono-tabular text-[var(--text-primary)]">{activeLayer.colorHex}</span>
                  </label>
                  <label className="ms-auto flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
                    <span>{t('الزوايا', 'Radius')}: {cardRadius}px</span>
                    <input type="range" min={0} max={64} value={cardRadius} onChange={(e) => setCardRadius(Number(e.target.value))} className="w-20 accent-[var(--btn-primary)]" />
                  </label>
                </div>
              </section>
            )}
          </div>

          {/* Preview + Presets + Code Column */}
          <div className="space-y-5 lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start">
            {/* Live Preview Stage */}
            <div
              className="relative flex min-h-[340px] items-center justify-center rounded-2xl border border-[var(--border-subtle)] p-8 transition-colors"
              style={{ backgroundColor: stageBg }}
            >
              <div className="absolute end-3 top-3 flex items-center gap-2 rounded-xl border border-white/15 bg-black/40 p-1.5 backdrop-blur-xs">
                <label className="flex items-center gap-1 text-[10px] font-bold text-white" title={t('لون الخلفية', 'Canvas BG')}>
                  <span>BG</span>
                  <input type="color" value={stageBg} onChange={(e) => setStageBg(e.target.value)} className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0" />
                </label>
                <label className="flex items-center gap-1 text-[10px] font-bold text-white" title={t('لون البطاقة', 'Card BG')}>
                  <span>Card</span>
                  <input type="color" value={cardBg} onChange={(e) => setCardBg(e.target.value)} className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0" />
                </label>
              </div>

              <div
                className="flex h-48 w-full max-w-[290px] flex-col items-center justify-center border border-black/5 p-6 text-center transition-all"
                style={{
                  backgroundColor: cardBg,
                  borderRadius: `${cardRadius}px`,
                  boxShadow: shadowValue.replace(/\n\s*/g, ' '),
                }}
              >
                <div className="h-3 w-20 rounded-full bg-gradient-to-r from-violet-500 to-cyan-400" />
                <p
                  className="mt-4 text-sm font-bold"
                  style={{ color: theme === 'dark' && cardBg.toLowerCase() === '#1e1b2e' ? '#FFFFFF' : undefined }}
                >
                  {t('معاينة الظل المباشرة', 'Live Shadow Card')}
                </p>
                <p className="mt-1 font-mono-tabular text-[11px] opacity-65">
                  {layers.filter((l) => l.enabled).length} {t('طبقات نشطة', 'active layers')}
                </p>
              </div>
            </div>

            {/* Presets Strip */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <h2 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
                {t('قوالب ظلال جاهزة (8 أنماط)', 'Curated Shadow Presets (8)')}
              </h2>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {SHADOW_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.layers)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2.5 text-xs font-bold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)] hover:text-[var(--accent-text)] cursor-pointer"
                  >
                    {t(preset.nameAr, preset.nameEn)}
                  </button>
                ))}
              </div>
            </section>

            {/* CSS Code Output */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Code2 className="h-4 w-4 text-[var(--accent-text)]" />
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('كود CSS الجاهز', 'Ready CSS Code')}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('shadow-css', shadowCss)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
                >
                  {copiedKey === 'shadow-css' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedKey === 'shadow-css' ? t('تم النسخ!', 'Copied!') : t('نسخ CSS', 'Copy CSS')}</span>
                </button>
              </div>
              <pre
                dir="ltr"
                className="mt-3 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)]"
              >
                {shadowCss}
              </pre>
            </section>
          </div>
        </div>
      ) : (
        /* Neumorphism Tab */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              {t('إعدادات النيومورفيزم (Neumorphism)', 'Neumorphism Settings')}
            </h2>

            <div>
              <span className="block text-xs font-bold text-[var(--text-secondary)]">
                {t('نوع الشكل', 'Surface Shape')}
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {NEU_SHAPES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setNeuShape(s.id)}
                    className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      neuShape === s.id
                        ? 'brand-gradient text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--btn-primary)]'
                    }`}
                  >
                    {t(s.ar, s.en)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold text-[var(--text-secondary)]">
                {t('اتجاه مصدر الضوء', 'Light Source Direction')}
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {LIGHT_CORNERS.map((lc) => (
                  <button
                    key={lc.id}
                    type="button"
                    onClick={() => setNeuLight(lc.id)}
                    className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold cursor-pointer ${
                      neuLight === lc.id
                        ? 'border border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {t(lc.ar, lc.en)}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)]">
                <span>{t('لون السطح', 'Surface Color')}</span>
                <input
                  type="color"
                  value={neuBaseColor}
                  onChange={(e) => setNeuBaseColor(e.target.value.toUpperCase())}
                  className="h-9 w-11 cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-transparent p-0.5"
                />
                <span className="font-mono-tabular text-[var(--text-primary)]">{neuBaseColor}</span>
              </label>
            </div>

            <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                {t('المسافة (Distance)', 'Distance')}: <span className="font-mono-tabular text-[var(--text-primary)]">{neuDistance}px</span>
                <input type="range" min={2} max={36} value={neuDistance} onChange={(e) => setNeuDistance(Number(e.target.value))} className="mt-1 w-full accent-[var(--btn-primary)]" />
              </label>
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                {t('التمويه (Blur)', 'Blur')}: <span className="font-mono-tabular text-[var(--text-primary)]">{neuBlur}px</span>
                <input type="range" min={4} max={72} value={neuBlur} onChange={(e) => setNeuBlur(Number(e.target.value))} className="mt-1 w-full accent-[var(--btn-primary)]" />
              </label>
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                {t('حدة التباين (Intensity)', 'Intensity')}: <span className="font-mono-tabular text-[var(--text-primary)]">{Math.round(neuIntensity * 100)}%</span>
                <input type="range" min={0.05} max={0.4} step={0.01} value={neuIntensity} onChange={(e) => setNeuIntensity(Number(e.target.value))} className="mt-1 w-full accent-[var(--btn-primary)]" />
              </label>
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                {t('تدوير الزوايا (Radius)', 'Border Radius')}: <span className="font-mono-tabular text-[var(--text-primary)]">{neuRadius}px</span>
                <input type="range" min={0} max={96} value={neuRadius} onChange={(e) => setNeuRadius(Number(e.target.value))} className="mt-1 w-full accent-[var(--btn-primary)]" />
              </label>
            </div>
          </section>

          <div className="space-y-5 lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start">
            <div
              className="flex min-h-[340px] flex-col items-center justify-center gap-8 rounded-2xl border border-[var(--border-subtle)] p-10 transition-colors"
              style={{ backgroundColor: neuBaseColor }}
            >
              <div
                className="flex h-48 w-48 items-center justify-center text-center text-xs font-bold tracking-wide"
                style={{
                  background: neuStyles.background,
                  borderRadius: neuStyles.borderRadius,
                  boxShadow: neuStyles.boxShadow.replace(/\n\s*/g, ' '),
                }}
              >
                <span className="opacity-70 mix-blend-difference text-white">
                  {t('نيومورفيزم حي', 'Soft UI Preview')}
                </span>
              </div>
            </div>

            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Code2 className="h-4 w-4 text-[var(--accent-text)]" />
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('كود CSS للنيومورفيزم', 'Neumorphism CSS Snippet')}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('neu-css', neuStyles.cssSnippet)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
                >
                  {copiedKey === 'neu-css' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedKey === 'neu-css' ? t('تم النسخ!', 'Copied!') : t('نسخ CSS', 'Copy CSS')}</span>
                </button>
              </div>
              <pre
                dir="ltr"
                className="mt-3 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)]"
              >
                {neuStyles.cssSnippet}
              </pre>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
