import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Compass,
  Copy,
  Moon,
  RotateCcw,
  Shuffle,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  COLOR_PSYCHOLOGY_DATA,
  COLOR_TEMPERATURE_FILTERS,
  findClosestPsychologyColor,
  type ColorPsychologyEntry,
  type ColorTemperature,
} from '../../data/colorPsychologyData.ts';
import {
  hexToRgb,
  hslToRgb,
  normalizeHex,
  rgbToHex,
  rgbToHsl,
  type HslColor,
} from '../../lib/colorDesignEngine.ts';
import {
  WHEEL_HARMONIES,
  buildHarmonyCssVars,
  buildHarmonyJson,
  computeWheelHarmony,
  hueSatToPoint,
  pointToHueSat,
  type WheelHarmonyType,
} from '../../lib/colorWheelEngine.ts';

type ActiveTab = 'wheel' | 'psychology';

const WHEEL_SIZE = 320;
const WHEEL_CENTER = WHEEL_SIZE / 2;
const WHEEL_RADIUS = 148;
const DEFAULT_BASE_HSL: HslColor = { h: 262, s: 82, l: 58 };

export function ColorWheelMeaningsWorkbench() {
  const { lang, theme, t } = useApp();
  const [activeTab, setActiveTab] = useState<ActiveTab>('wheel');

  // Wheel state
  const [baseHsl, setBaseHsl] = useState<HslColor>(DEFAULT_BASE_HSL);
  const [harmonyType, setHarmonyType] = useState<WheelHarmonyType>('triadic');
  const [hexDraft, setHexDraft] = useState<string>(() => rgbToHex(hslToRgb(DEFAULT_BASE_HSL)));
  const [previewDark, setPreviewDark] = useState<boolean>(theme === 'dark');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [dragging, setDragging] = useState<boolean>(false);

  // Psychology state
  const [tempFilter, setTempFilter] = useState<ColorTemperature>('all');
  const [selectedPsychId, setSelectedPsychId] = useState<string>('purple');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wheelBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setPreviewDark(theme === 'dark');
  }, [theme]);

  const baseHex = useMemo(() => rgbToHex(hslToRgb(baseHsl)), [baseHsl]);

  useEffect(() => {
    setHexDraft(baseHex);
  }, [baseHex]);

  const harmonyNodes = useMemo(
    () => computeWheelHarmony(baseHsl, harmonyType),
    [baseHsl, harmonyType]
  );

  const closestPsych = useMemo(
    () => findClosestPsychologyColor(baseHsl.h, baseHsl.s, baseHsl.l),
    [baseHsl]
  );

  // Draw crisp HSL color wheel onto high-DPI canvas whenever lightness changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || activeTab !== 'wheel') return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = WHEEL_SIZE * dpr;
    canvas.height = WHEEL_SIZE * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, WHEEL_SIZE, WHEEL_SIZE);

    const imageData = ctx.createImageData(WHEEL_SIZE, WHEEL_SIZE);
    const data = imageData.data;

    for (let y = 0; y < WHEEL_SIZE; y++) {
      for (let x = 0; x < WHEEL_SIZE; x++) {
        const dx = x - WHEEL_CENTER;
        const dy = y - WHEEL_CENTER;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > WHEEL_RADIUS + 1.5) continue;

        const idx = (y * WHEEL_SIZE + x) * 4;
        const sat = Math.min(100, (dist / WHEEL_RADIUS) * 100);
        const hue = (((Math.atan2(dy, dx) * 180) / Math.PI + 90) % 360 + 360) % 360;
        const rgb = hslToRgb({ h: hue, s: sat, l: baseHsl.l });

        const alpha = dist <= WHEEL_RADIUS ? 255 : Math.max(0, Math.round((WHEEL_RADIUS + 1.5 - dist) / 1.5 * 255));
        data[idx] = rgb.r;
        data[idx + 1] = rgb.g;
        data[idx + 2] = rgb.b;
        data[idx + 3] = alpha;
      }
    }

    // Put pixel data onto an offscreen canvas at 1x then draw scaled cleanly for crisp Retina output
    const off = document.createElement('canvas');
    off.width = WHEEL_SIZE;
    off.height = WHEEL_SIZE;
    const offCtx = off.getContext('2d');
    if (offCtx) {
      offCtx.putImageData(imageData, 0, 0);
      ctx.drawImage(off, 0, 0, WHEEL_SIZE, WHEEL_SIZE);
    }
  }, [baseHsl.l, activeTab]);

  const updateFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const box = wheelBoxRef.current;
      if (!box) return;
      const rect = box.getBoundingClientRect();
      const relX = ((clientX - rect.left) / rect.width) * WHEEL_SIZE;
      const relY = ((clientY - rect.top) / rect.height) * WHEEL_SIZE;
      const { h, s } = pointToHueSat(relX, relY, WHEEL_RADIUS, WHEEL_CENTER);
      setBaseHsl((prev) => ({ ...prev, h, s }));
    },
    []
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setDragging(false);
    }
  };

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

  const handleHexInputChange = (raw: string) => {
    setHexDraft(raw);
    const normalized = normalizeHex(raw);
    if (normalized) {
      const rgb = hexToRgb(normalized);
      if (rgb) setBaseHsl(rgbToHsl(rgb));
    }
  };

  const handleRandomize = () => {
    const h = Math.floor(Math.random() * 360);
    const s = 62 + Math.floor(Math.random() * 32);
    const l = 42 + Math.floor(Math.random() * 24);
    setBaseHsl({ h, s, l });
  };

  const handleApplyHexToWheel = (hex: string) => {
    const rgb = hexToRgb(hex);
    if (!rgb) return;
    setBaseHsl(rgbToHsl(rgb));
    setActiveTab('wheel');
  };

  const filteredPsychList = useMemo(() => {
    if (tempFilter === 'all') return COLOR_PSYCHOLOGY_DATA;
    return COLOR_PSYCHOLOGY_DATA.filter((item) => item.temperature === tempFilter);
  }, [tempFilter]);

  const activePsych: ColorPsychologyEntry = useMemo(() => {
    return (
      COLOR_PSYCHOLOGY_DATA.find((item) => item.id === selectedPsychId) ??
      COLOR_PSYCHOLOGY_DATA[0]
    );
  }, [selectedPsychId]);

  // Mini UI preview tokens derived strictly from active harmony
  const primaryNode = harmonyNodes[0];
  const secondaryNode = harmonyNodes[1] ?? harmonyNodes[0];
  const accentNode = harmonyNodes[2] ?? harmonyNodes[1] ?? harmonyNodes[0];
  const fourthNode = harmonyNodes[3] ?? secondaryNode;

  const polygonPoints = harmonyNodes
    .map((node) => {
      const p = hueSatToPoint(node.hsl.h, node.hsl.s, WHEEL_RADIUS, WHEEL_CENTER);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="space-y-6">
      {/* Main Studio Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('wheel')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
              activeTab === 'wheel'
                ? 'bg-[var(--btn-primary)] text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Compass className="h-4 w-4" />
            {t('عجلة الألوان والتناسقات', 'Interactive Color Wheel')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('psychology')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
              activeTab === 'psychology'
                ? 'bg-[var(--btn-primary)] text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            {t('معاني وسيكولوجية الألوان', 'Color Psychology & Meanings')}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedPsychId(closestPsych.id);
            setTempFilter('all');
            setActiveTab('psychology');
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)] transition-colors"
        >
          <span
            className="h-3.5 w-3.5 rounded-full border border-white/40"
            style={{ backgroundColor: closestPsych.hex }}
          />
          <span>
            {t(`دلالة اللون الحالي: ${closestPsych.nameAr}`, `Meaning: ${closestPsych.nameEn}`)}
          </span>
        </button>
      </div>

      {/* TAB 1: Interactive Color Wheel */}
      {activeTab === 'wheel' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* Left: Interactive Wheel Canvas */}
            <div className="lg:sticky lg:top-[72px] lg:col-span-5 lg:self-start rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    {t('عجلة HSL التفاعلية', 'Interactive HSL Wheel')}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {t('اسحب أو انقر داخل الدائرة لاختيار اللون الأساسي', 'Click or drag inside the wheel to set your base color')}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleRandomize}
                    title={t('لون عشوائي', 'Random color')}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--btn-primary)] transition-colors"
                  >
                    <Shuffle className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setBaseHsl(DEFAULT_BASE_HSL)}
                    title={t('إعادة التعيين', 'Reset')}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--btn-primary)] transition-colors"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex justify-center py-2">
                <div
                  ref={wheelBoxRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  className="relative aspect-square w-full max-w-[320px] select-none touch-none cursor-crosshair rounded-full shadow-lg ring-1 ring-white/15"
                >
                  <canvas
                    ref={canvasRef}
                    className="block h-full w-full rounded-full"
                    aria-label={t('عجلة ألوان HSL تفاعلية', 'Interactive HSL color wheel')}
                  />
                  {/* Geometric Harmony SVG Overlay */}
                  <svg
                    viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`}
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    aria-hidden="true"
                  >
                    {harmonyNodes.length === 2 && (
                      <line
                        x1={hueSatToPoint(harmonyNodes[0].hsl.h, harmonyNodes[0].hsl.s, WHEEL_RADIUS, WHEEL_CENTER).x}
                        y1={hueSatToPoint(harmonyNodes[0].hsl.h, harmonyNodes[0].hsl.s, WHEEL_RADIUS, WHEEL_CENTER).y}
                        x2={hueSatToPoint(harmonyNodes[1].hsl.h, harmonyNodes[1].hsl.s, WHEEL_RADIUS, WHEEL_CENTER).x}
                        y2={hueSatToPoint(harmonyNodes[1].hsl.h, harmonyNodes[1].hsl.s, WHEEL_RADIUS, WHEEL_CENTER).y}
                        stroke="rgba(255,255,255,0.88)"
                        strokeWidth="2"
                        strokeDasharray="4 3"
                      />
                    )}
                    {harmonyNodes.length >= 3 && (
                      <polygon
                        points={polygonPoints}
                        fill="rgba(255,255,255,0.1)"
                        stroke="rgba(255,255,255,0.9)"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                    )}
                    {harmonyNodes.map((node) => {
                      const p = hueSatToPoint(node.hsl.h, node.hsl.s, WHEEL_RADIUS, WHEEL_CENTER);
                      return (
                        <g key={node.index}>
                          <line
                            x1={WHEEL_CENTER}
                            y1={WHEEL_CENTER}
                            x2={p.x}
                            y2={p.y}
                            stroke="rgba(255,255,255,0.35)"
                            strokeWidth="1.2"
                          />
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r={node.isBase ? 11 : 8}
                            fill={node.hex}
                            stroke="#FFFFFF"
                            strokeWidth={node.isBase ? 3 : 2.2}
                          />
                          {node.isBase && (
                            <circle
                              cx={p.x}
                              cy={p.y}
                              r={14}
                              fill="none"
                              stroke="rgba(15,23,42,0.55)"
                              strokeWidth="1.5"
                            />
                          )}
                        </g>
                      );
                    })}
                    <circle cx={WHEEL_CENTER} cy={WHEEL_CENTER} r="3.5" fill="rgba(255,255,255,0.9)" />
                  </svg>
                </div>
              </div>

              {/* Base Color Controls */}
              <div className="mt-5 space-y-4 border-t border-[var(--border-subtle)] pt-4">
                <div className="flex items-center gap-3">
                  <div
                    className="h-11 w-11 shrink-0 rounded-xl border border-[var(--border-subtle)] shadow-inner"
                    style={{ backgroundColor: baseHex }}
                  />
                  <div className="flex-1">
                    <label htmlFor="wheel-base-hex" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                      {t('كود اللون الأساسي (HEX)', 'Base Color (HEX)')}
                    </label>
                    <input
                      id="wheel-base-hex"
                      type="text"
                      value={hexDraft}
                      onChange={(e) => handleHexInputChange(e.target.value)}
                      dir="ltr"
                      className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 font-mono-tabular text-sm font-bold text-[var(--text-primary)] outline-none focus:border-[var(--btn-primary)]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(baseHex, 'base-hex')}
                    className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                  >
                    {copiedKey === 'base-hex' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    {t('نسخ', 'Copy')}
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <div className="mb-1 flex justify-between font-semibold text-[var(--text-secondary)]">
                      <span>{t('الدرجة اللونية (Hue)', 'Hue')}</span>
                      <span className="font-mono-tabular text-[var(--text-primary)]">{baseHsl.h}°</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={359}
                      value={baseHsl.h}
                      onChange={(e) => setBaseHsl((prev) => ({ ...prev, h: Number(e.target.value) }))}
                      className="w-full accent-[var(--btn-primary)]"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between font-semibold text-[var(--text-secondary)]">
                      <span>{t('التشبع (Saturation)', 'Saturation')}</span>
                      <span className="font-mono-tabular text-[var(--text-primary)]">{baseHsl.s}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={baseHsl.s}
                      onChange={(e) => setBaseHsl((prev) => ({ ...prev, s: Number(e.target.value) }))}
                      className="w-full accent-[var(--btn-primary)]"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between font-semibold text-[var(--text-secondary)]">
                      <span>{t('الإضاءة (Lightness)', 'Lightness')}</span>
                      <span className="font-mono-tabular text-[var(--text-primary)]">{baseHsl.l}%</span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={88}
                      value={baseHsl.l}
                      onChange={(e) => setBaseHsl((prev) => ({ ...prev, l: Number(e.target.value) }))}
                      className="w-full accent-[var(--btn-primary)]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Harmony Selector, Swatches, Live Mini UI Preview */}
            <div className="lg:col-span-7 space-y-6">
              {/* Harmony Geometry Selector */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {t('قواعد التناسق الهندسي', 'Geometric Harmony Rules')}
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {WHEEL_HARMONIES.map((item) => {
                    const active = item.id === harmonyType;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setHarmonyType(item.id)}
                        className={`rounded-xl border px-3.5 py-2.5 text-start transition-colors ${
                          active
                            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--text-primary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--btn-primary)]/60 hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <div className="text-xs font-bold">{t(item.labelAr, item.labelEn)}</div>
                        <div className="mt-0.5 text-[11px] opacity-85">{t(item.descAr, item.descEn)}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Extracted Swatches */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    {t('الألوان المستخرجة تلقائياً', 'Extracted Harmony Colors')}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(harmonyNodes.map((n) => n.hex).join(', '), 'all-hex')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                    >
                      {copiedKey === 'all-hex' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      {t('نسخ كل HEX', 'Copy All HEX')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(buildHarmonyCssVars(harmonyNodes, harmonyType), 'css-vars')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                    >
                      {copiedKey === 'css-vars' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      CSS Variables
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(buildHarmonyJson(harmonyNodes, harmonyType), 'json')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                    >
                      {copiedKey === 'json' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      JSON
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {harmonyNodes.map((node) => {
                    const rgbStr = `rgb(${node.rgb.r}, ${node.rgb.g}, ${node.rgb.b})`;
                    const hslStr = `hsl(${node.hsl.h}, ${node.hsl.s}%, ${node.hsl.l}%)`;
                    const cmykStr = `cmyk(${node.cmyk.c}%, ${node.cmyk.m}%, ${node.cmyk.y}%, ${node.cmyk.k}%)`;
                    return (
                      <div
                        key={node.index}
                        className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                      >
                        <div
                          className="flex h-20 items-end justify-between p-2.5"
                          style={{ backgroundColor: node.hex, color: node.readableTextHex }}
                        >
                          <span className="rounded-md bg-black/20 px-1.5 py-0.5 text-[10px] font-bold backdrop-blur-sm">
                            {node.isBase
                              ? t('أساسي', 'Base')
                              : `${node.offsetDeg > 0 ? `+${node.offsetDeg}°` : `${node.offsetDeg}°`}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(node.hex, `hex-${node.index}`)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-black/20 hover:bg-black/35 transition-colors"
                            aria-label={t(`نسخ ${node.hex}`, `Copy ${node.hex}`)}
                          >
                            {copiedKey === `hex-${node.index}` ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                        <div className="space-y-1 p-2.5 text-[11px]" dir="ltr">
                          <button
                            type="button"
                            onClick={() => handleCopy(node.hex, `hex-${node.index}`)}
                            className="flex w-full items-center justify-between font-mono-tabular font-bold text-[var(--text-primary)] hover:text-[var(--accent-text)]"
                          >
                            <span>HEX</span>
                            <span>{node.hex}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy(rgbStr, `rgb-${node.index}`)}
                            className="flex w-full items-center justify-between font-mono-tabular text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          >
                            <span>{copiedKey === `rgb-${node.index}` ? 'Copied!' : 'RGB'}</span>
                            <span>{`${node.rgb.r},${node.rgb.g},${node.rgb.b}`}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy(hslStr, `hsl-${node.index}`)}
                            className="flex w-full items-center justify-between font-mono-tabular text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          >
                            <span>{copiedKey === `hsl-${node.index}` ? 'Copied!' : 'HSL'}</span>
                            <span>{`${node.hsl.h}°,${node.hsl.s}%,${node.hsl.l}%`}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy(cmykStr, `cmyk-${node.index}`)}
                            className="flex w-full items-center justify-between font-mono-tabular text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          >
                            <span>{copiedKey === `cmyk-${node.index}` ? 'Copied!' : 'CMYK'}</span>
                            <span>{`${node.cmyk.c},${node.cmyk.m},${node.cmyk.y},${node.cmyk.k}`}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Mini Live UI Application Preview */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-[var(--text-primary)]">
                      {t('معاينة التطبيق في واجهة مصغرة', 'Mini UI Design Preview')}
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {t('شاهد توازن التناسق اللوني مباشرة على بطاقة وأزرار ومخطط بياني', 'Inspect how your chosen harmony performs across UI controls')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewDark((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                  >
                    {previewDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                    {previewDark ? t('خلفية فاتحة', 'Light Canvas') : t('خلفية داكنة', 'Dark Canvas')}
                  </button>
                </div>

                <div
                  className={`overflow-hidden rounded-xl border p-4 transition-colors ${
                    previewDark
                      ? 'border-white/10 bg-[#0F111A] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-900'
                  }`}
                >
                  {/* Mock Top Nav */}
                  <div
                    className={`mb-4 flex items-center justify-between rounded-lg border px-3 py-2 ${
                      previewDark ? 'border-white/10 bg-white/[0.04]' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-sm"
                        style={{ backgroundColor: primaryNode.hex }}
                      />
                      <span className="text-xs font-bold">
                        {t('واجهة تطبيقك', 'Your App UI')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded-md px-2 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor: secondaryNode.hex,
                          color: secondaryNode.readableTextHex,
                        }}
                      >
                        {t('جديد', 'New')}
                      </span>
                      <span
                        className="h-2.5 w-10 rounded-full opacity-35"
                        style={{ backgroundColor: previewDark ? '#CBD5E1' : '#334155' }}
                      />
                    </div>
                  </div>

                  {/* Mock Hero + Stat Card */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div
                      className="sm:col-span-7 rounded-xl p-4"
                      style={{
                        background: `linear-gradient(135deg, ${primaryNode.hex}, ${secondaryNode.hex})`,
                        color: primaryNode.readableTextHex,
                      }}
                    >
                      <div className="inline-flex items-center gap-1 rounded-md bg-black/20 px-2 py-0.5 text-[10px] font-bold">
                        <Sparkles className="h-3 w-3" />
                        {t('تناسق متوازن', 'Balanced Harmony')}
                      </div>
                      <p className="mt-2 text-sm font-extrabold leading-snug">
                        {t('عنوان البطاقة الرئيسية في تصميمك', 'Primary Feature Headline')}
                      </p>
                      <p className="mt-1 text-[11px] opacity-90">
                        {t('معاينة فورية للألوان الأساسية والثانوية على البطاقات.', 'Real-time contrast & visual hierarchy preview.')}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <span
                          className="rounded-lg px-3 py-1.5 text-[11px] font-bold shadow-sm"
                          style={{
                            backgroundColor: accentNode.hex,
                            color: accentNode.readableTextHex,
                          }}
                        >
                          {t('ابدأ الآن', 'Get Started')}
                        </span>
                        <span className="rounded-lg border border-current/30 bg-black/15 px-3 py-1.5 text-[11px] font-semibold">
                          {t('التفاصيل', 'Learn More')}
                        </span>
                      </div>
                    </div>

                    <div
                      className={`sm:col-span-5 flex flex-col justify-between rounded-xl border p-4 ${
                        previewDark ? 'border-white/10 bg-white/[0.04]' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold opacity-75">
                            {t('مؤشر الأداء', 'Performance')}
                          </span>
                          <span
                            className="font-mono-tabular text-xs font-extrabold"
                            style={{ color: primaryNode.hex }}
                          >
                            +94%
                          </span>
                        </div>
                        <div className="mt-3 flex items-end gap-2 h-16">
                          {[48, 72, 60, 92].map((pct, i) => {
                            const barColor = [primaryNode, secondaryNode, accentNode, fourthNode][i].hex;
                            return (
                              <div key={i} className="flex-1 rounded-t-md" style={{ height: `${pct}%`, backgroundColor: barColor }} />
                            );
                          })}
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-current/10 pt-2 text-[10px]">
                        <span className="opacity-70">{t('الحالة: متناسق', 'Status: Active')}</span>
                        <span
                          className="rounded px-1.5 py-0.5 font-bold"
                          style={{
                            backgroundColor: fourthNode.hex,
                            color: fourthNode.readableTextHex,
                          }}
                        >
                          {harmonyNodes.length} {t('ألوان', 'colors')}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Color Psychology & Meanings */}
      {activeTab === 'psychology' && (
        <div className="space-y-6">
          {/* Temperature Filter + Selector Strip */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {t('اختر لوناً لاستكشاف معانيه وتأثيره النفسي', 'Select a Color to Explore Its Psychology')}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {COLOR_TEMPERATURE_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setTempFilter(f.id);
                      const nextList =
                        f.id === 'all'
                          ? COLOR_PSYCHOLOGY_DATA
                          : COLOR_PSYCHOLOGY_DATA.filter((c) => c.temperature === f.id);
                      if (!nextList.some((c) => c.id === selectedPsychId) && nextList[0]) {
                        setSelectedPsychId(nextList[0].id);
                      }
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      tempFilter === f.id
                        ? 'bg-[var(--btn-primary)] text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {t(f.ar, f.en)}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {filteredPsychList.map((entry) => {
                const active = entry.id === activePsych.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedPsychId(entry.id)}
                    className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-start transition-all ${
                      active
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] shadow-sm'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--btn-primary)]/60'
                    }`}
                  >
                    <span
                      className="h-8 w-8 shrink-0 rounded-lg border border-white/25 shadow-inner"
                      style={{ backgroundColor: entry.hex }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-[var(--text-primary)]">
                        {t(entry.nameAr, entry.nameEn)}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[var(--text-secondary)]" dir="ltr">
                        {entry.hex}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Color Detailed Psychology Card */}
          <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {/* Hero Banner */}
            <div
              className="flex flex-wrap items-center justify-between gap-4 p-6 md:p-8"
              style={{
                background: `linear-gradient(135deg, ${activePsych.hex}, ${activePsych.shades[0]?.hex ?? activePsych.hex})`,
                color: activePsych.id === 'yellow' || activePsych.id === 'white' ? '#0F172A' : '#FFFFFF',
              }}
            >
              <div>
                <span className="inline-block rounded-md bg-black/15 px-2.5 py-1 text-xs font-bold">
                  {activePsych.temperature === 'warm'
                    ? t('لون دافئ', 'Warm Color')
                    : activePsych.temperature === 'cool'
                    ? t('لون بارد', 'Cool Color')
                    : t('لون محايد', 'Neutral Color')}
                </span>
                <h3 className="mt-2.5 text-2xl md:text-3xl font-extrabold">
                  {t(activePsych.nameAr, activePsych.nameEn)}
                </h3>
                <p className="mt-1 text-sm opacity-90">
                  {t(activePsych.taglineAr, activePsych.taglineEn)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(activePsych.hex, 'psych-main-hex')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-black/20 px-4 py-2.5 font-mono-tabular text-xs font-bold hover:bg-black/30 transition-colors"
                >
                  {copiedKey === 'psych-main-hex' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {activePsych.hex}
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyHexToWheel(activePsych.hex)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/95 px-4 py-2.5 text-xs font-bold text-slate-900 shadow-sm hover:bg-white transition-colors"
                >
                  <Compass className="h-4 w-4" />
                  {t('افتح على العجلة', 'Open on Wheel')}
                </button>
              </div>
            </div>

            {/* Body Grid */}
            <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('الدلالات الأساسية للون', 'Core Meanings & Associations')}
                  </h4>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {(lang === 'ar' ? activePsych.meaningsAr : activePsych.meaningsEn).map((kw) => (
                      <span
                        key={kw}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)]"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('التأثير النفسي على المستخدم', 'Psychological Effect')}
                  </h4>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {t(activePsych.psychologyAr, activePsych.psychologyEn)}
                  </p>
                </div>

                <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-4">
                  <h4 className="flex items-center gap-1.5 text-sm font-bold text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="h-4 w-4" />
                    {t('نصيحة وتنبيه مهم للمصممين', 'Design Caution & Balance')}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-primary)]">
                    {t(activePsych.cautionAr, activePsych.cautionEn)}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('أبرز مجالات الاستخدام في العلامات التجارية', 'Branding & Industry Use Cases')}
                  </h4>
                  <ul className="mt-2.5 space-y-2 text-sm text-[var(--text-secondary)]">
                    {(lang === 'ar' ? activePsych.brandingUsesAr : activePsych.brandingUsesEn).map((use) => (
                      <li key={use} className="flex items-start gap-2">
                        <span
                          className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: activePsych.hex }}
                        />
                        <span>{use}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('أشهر الدرجات المستخدمة (اضغط للنسخ أو التطبيق)', 'Popular Shades (Copy or Apply)')}
                  </h4>
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {activePsych.shades.map((shade) => (
                      <div
                        key={shade.hex}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-9 w-9 shrink-0 rounded-lg border border-white/20 shadow-inner"
                            style={{ backgroundColor: shade.hex }}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-[var(--text-primary)]">
                              {t(shade.nameAr, shade.nameEn)}
                            </div>
                            <div className="font-mono-tabular text-[11px] text-[var(--text-secondary)]" dir="ltr">
                              {shade.hex}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopy(shade.hex, `shade-${shade.hex}`)}
                            title={t('نسخ الكود', 'Copy HEX')}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                          >
                            {copiedKey === `shade-${shade.hex}` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApplyHexToWheel(shade.hex)}
                            title={t('تطبيق على العجلة', 'Open on Color Wheel')}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                          >
                            <Compass className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
