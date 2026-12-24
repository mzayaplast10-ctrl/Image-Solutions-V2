import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  ImagePlus,
  Pipette,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  DUOTONE_PRESETS,
  applyColorReplacerToImageData,
  applyDuotoneToImageData,
  buildSampleStudioCanvas,
  samplePixelHexFromImageData,
  type ColorSwapRule,
} from '../../lib/colorReplacerDuotoneEngine.ts';

type ModeTab = 'replace' | 'duotone';
type PreviewLayout = 'split' | 'after' | 'before';
type ExportFmt = 'png' | 'jpeg';

const MAX_PREVIEW_DIM = 1100;

export function ColorReplacerDuotoneWorkbench() {
  const { t } = useApp();
  const [modeTab, setModeTab] = useState<ModeTab>('replace');
  const [layout, setLayout] = useState<PreviewLayout>('split');
  const [splitPct, setSplitPct] = useState<number>(52);
  const [fileName, setFileName] = useState<string>('sample-scene');
  const [originalDims, setOriginalDims] = useState<{ w: number; h: number }>({ w: 960, h: 640 });
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);

  // Replacer state
  const [rules, setRules] = useState<ColorSwapRule[]>([
    { id: 'r1', sourceHex: '#EF4444', targetHex: '#7C3AED', enabled: true },
  ]);
  const [pickingRuleId, setPickingRuleId] = useState<string | null>(null);
  const [tolerance, setTolerance] = useState<number>(36);
  const [softness, setSoftness] = useState<number>(45);
  const [intensity, setIntensity] = useState<number>(100);
  const [preserveLuminance, setPreserveLuminance] = useState<boolean>(true);

  // Duotone state
  const [shadowHex, setShadowHex] = useState<string>(DUOTONE_PRESETS[0].shadowHex);
  const [highlightHex, setHighlightHex] = useState<string>(DUOTONE_PRESETS[0].highlightHex);
  const [duotoneContrast, setDuotoneContrast] = useState<number>(115);
  const [duotoneStrength, setDuotoneStrength] = useState<number>(100);

  // Export state
  const [exportFmt, setExportFmt] = useState<ExportFmt>('png');
  const [jpgQuality, setJpgQuality] = useState<number>(92);
  const [exporting, setExporting] = useState<boolean>(false);

  // Backing image refs (full-res for crisp export + scaled preview for instant live sliders)
  const fullCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewSrcDataRef = useRef<ImageData | null>(null);
  const beforeDataUrlRef = useRef<string>('');
  const afterDataUrlRef = useRef<string>('');
  const [beforeUrl, setBeforeUrl] = useState<string>('');
  const [afterUrl, setAfterUrl] = useState<string>('');
  const [sourceTick, setSourceTick] = useState<number>(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewBoxRef = useRef<HTMLDivElement | null>(null);
  const draggingSplitRef = useRef<boolean>(false);

  const ingestSourceCanvas = useCallback((sourceCanvas: HTMLCanvasElement, baseName: string) => {
    fullCanvasRef.current = sourceCanvas;
    setFileName(baseName);
    setOriginalDims({ w: sourceCanvas.width, h: sourceCanvas.height });

    // Create scaled preview canvas for snappy real-time pixel processing
    const scale = Math.min(1, MAX_PREVIEW_DIM / Math.max(sourceCanvas.width, sourceCanvas.height));
    const pw = Math.max(1, Math.round(sourceCanvas.width * scale));
    const ph = Math.max(1, Math.round(sourceCanvas.height * scale));
    const pCanvas = document.createElement('canvas');
    pCanvas.width = pw;
    pCanvas.height = ph;
    const pCtx = pCanvas.getContext('2d');
    if (pCtx) {
      pCtx.drawImage(sourceCanvas, 0, 0, pw, ph);
      previewSrcDataRef.current = pCtx.getImageData(0, 0, pw, ph);
      const url = pCanvas.toDataURL('image/png');
      beforeDataUrlRef.current = url;
      setBeforeUrl(url);
    }
    setSourceTick((n) => n + 1);
  }, []);

  // Load crisp built-in sample scene on first mount so user can interact immediately
  useEffect(() => {
    const sample = buildSampleStudioCanvas(960, 640);
    ingestSourceCanvas(sample, 'sample-scene');
  }, [ingestSourceCanvas]);

  const handleLoadFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const cleanName = file.name.replace(/\.[^/.]+$/, '') || 'image';
        ingestSourceCanvas(c, cleanName);
      }
      URL.revokeObjectURL(objectUrl);
    };
    img.onerror = () => URL.revokeObjectURL(objectUrl);
    img.src = objectUrl;
  };

  // Re-render processed preview whenever options or source image change
  useEffect(() => {
    const srcData = previewSrcDataRef.current;
    if (!srcData) return;

    const processed =
      modeTab === 'replace'
        ? applyColorReplacerToImageData(srcData, {
            rules,
            tolerance,
            softness,
            intensity,
            preserveLuminance,
          })
        : applyDuotoneToImageData(srcData, {
            shadowHex,
            highlightHex,
            contrast: duotoneContrast,
            strength: duotoneStrength,
          });

    const outCanvas = document.createElement('canvas');
    outCanvas.width = processed.width;
    outCanvas.height = processed.height;
    const outCtx = outCanvas.getContext('2d');
    if (outCtx) {
      outCtx.putImageData(processed, 0, 0);
      const url = outCanvas.toDataURL('image/png');
      afterDataUrlRef.current = url;
      setAfterUrl(url);
    }
  }, [
    sourceTick,
    modeTab,
    rules,
    tolerance,
    softness,
    intensity,
    preserveLuminance,
    shadowHex,
    highlightHex,
    duotoneContrast,
    duotoneStrength,
  ]);

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pickingRuleId || !previewSrcDataRef.current || !previewBoxRef.current) return;
    const rect = previewBoxRef.current.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;
    const hex = samplePixelHexFromImageData(previewSrcDataRef.current, normX, normY);
    setRules((prev) =>
      prev.map((r) => (r.id === pickingRuleId ? { ...r, sourceHex: hex } : r))
    );
    setPickingRuleId(null);
  };

  const handleExport = () => {
    const full = fullCanvasRef.current;
    if (!full) return;
    setExporting(true);
    window.setTimeout(() => {
      try {
        const ctx = full.getContext('2d');
        if (!ctx) return;
        const fullData = ctx.getImageData(0, 0, full.width, full.height);
        const processed =
          modeTab === 'replace'
            ? applyColorReplacerToImageData(fullData, {
                rules,
                tolerance,
                softness,
                intensity,
                preserveLuminance,
              })
            : applyDuotoneToImageData(fullData, {
                shadowHex,
                highlightHex,
                contrast: duotoneContrast,
                strength: duotoneStrength,
              });

        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = full.width;
        exportCanvas.height = full.height;
        const eCtx = exportCanvas.getContext('2d');
        if (!eCtx) return;

        if (exportFmt === 'jpeg') {
          eCtx.fillStyle = '#FFFFFF';
          eCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
          const tmp = document.createElement('canvas');
          tmp.width = full.width;
          tmp.height = full.height;
          tmp.getContext('2d')?.putImageData(processed, 0, 0);
          eCtx.drawImage(tmp, 0, 0);
        } else {
          eCtx.putImageData(processed, 0, 0);
        }

        const mime = exportFmt === 'jpeg' ? 'image/jpeg' : 'image/png';
        const dataUrl = exportCanvas.toDataURL(mime, exportFmt === 'jpeg' ? jpgQuality / 100 : undefined);
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `${fileName}-${modeTab}.${exportFmt === 'jpeg' ? 'jpg' : 'png'}`;
        link.click();
      } finally {
        setExporting(false);
      }
    }, 30);
  };

  const handleAddRule = () => {
    if (rules.length >= 4) return;
    setRules((prev) => [
      ...prev,
      { id: `r-${Date.now()}`, sourceHex: '#22D3EE', targetHex: '#F59E0B', enabled: true },
    ]);
  };

  return (
    <div className="space-y-6">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleLoadFile(f);
          e.target.value = '';
        }}
      />

      {/* Mode Tabs & Upload Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setModeTab('replace');
              setPickingRuleId(null);
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
              modeTab === 'replace'
                ? 'bg-[var(--btn-primary)] text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Pipette className="h-4 w-4" />
            {t('تبديل الألوان الذكي', 'Color Replacer')}
          </button>
          <button
            type="button"
            onClick={() => {
              setModeTab('duotone');
              setPickingRuleId(null);
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
              modeTab === 'duotone'
                ? 'bg-[var(--btn-primary)] text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            {t('تأثير Duotone (16 فلتر)', 'Duotone Effect (16)')}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--btn-primary)] px-4 py-2 text-xs font-bold text-white hover:opacity-90"
          >
            <Upload className="h-3.5 w-3.5" />
            {t('رفع صورة', 'Upload Image')}
          </button>
          <button
            type="button"
            onClick={() => ingestSourceCanvas(buildSampleStudioCanvas(960, 640), 'sample-scene')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            {t('صورة تجريبية', 'Sample')}
          </button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Interactive Before/After Preview Stage */}
        <div className="lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start space-y-3">
          {/* View Toggle Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex gap-1.5">
              {(
                [
                  { id: 'split', ar: 'قبل / بعد (منزلق)', en: 'Before / After Split' },
                  { id: 'after', ar: 'النتيجة فقط', en: 'After Only' },
                  { id: 'before', ar: 'الأصلية فقط', en: 'Original Only' },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setLayout(v.id)}
                  className={`rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                    layout === v.id
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t(v.ar, v.en)}
                </button>
              ))}
            </div>
            <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
              {originalDims.w}×{originalDims.h} px
            </span>
          </div>

          {pickingRuleId && (
            <div className="rounded-xl border border-[var(--btn-primary)] bg-[var(--purple-panel)] px-3.5 py-2 text-xs font-bold text-[var(--text-primary)]">
              {t(
                'انقر فوق أي لون داخل الصورة لاختياره كلون مستهدف للاستبدال.',
                'Click any pixel on the image below to sample your source color.'
              )}
            </div>
          )}

          {/* Drag-drop + Split Comparison Stage */}
          <div
            ref={previewBoxRef}
            onClick={handleStageClick}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
              const f = e.dataTransfer.files?.[0];
              if (f) handleLoadFile(f);
            }}
            onPointerMove={(e) => {
              if (!draggingSplitRef.current || !previewBoxRef.current) return;
              const rect = previewBoxRef.current.getBoundingClientRect();
              const pct = Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100));
              setSplitPct(pct);
            }}
            onPointerUp={() => {
              draggingSplitRef.current = false;
            }}
            onPointerLeave={() => {
              draggingSplitRef.current = false;
            }}
            className={`relative aspect-[3/2] w-full overflow-hidden rounded-2xl border bg-[#0E1018] shadow-lg select-none ${
              pickingRuleId ? 'cursor-crosshair border-[var(--btn-primary)] ring-2 ring-[var(--btn-primary)]/40' : ''
            } ${
              isDraggingFile ? 'border-[var(--btn-primary)] border-dashed ring-4 ring-[var(--btn-primary)]/30' : 'border-[var(--border-subtle)]'
            }`}
          >
            {/* Base layer: After (or Before if layout==='before') */}
            {beforeUrl && (
              <img
                src={layout === 'before' ? beforeUrl : afterUrl || beforeUrl}
                alt={t('معاينة الصورة', 'Image preview')}
                draggable={false}
                className="block h-full w-full object-contain pointer-events-none"
              />
            )}

            {/* Split Before Overlay */}
            {layout === 'split' && beforeUrl && (
              <>
                <div
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                >
                  <img
                    src={beforeUrl}
                    alt={t('الصورة الأصلية', 'Original image')}
                    draggable={false}
                    className="block h-full w-full object-contain"
                  />
                </div>
                {!pickingRuleId && (
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      draggingSplitRef.current = true;
                    }}
                    style={{ left: `${splitPct}%` }}
                    className="absolute inset-y-0 w-0.5 -translate-x-1/2 cursor-ew-resize bg-white shadow-[0_0_12px_rgba(0,0,0,0.65)]"
                  >
                    <span className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-black/70 text-white shadow-lg backdrop-blur-sm">
                      <ArrowLeftRight className="h-4 w-4" />
                    </span>
                  </div>
                )}
                <span className="pointer-events-none absolute start-3 top-3 rounded-md bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                  {t('قبل', 'Before')}
                </span>
                <span className="pointer-events-none absolute end-3 top-3 rounded-md bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                  {t('بعد', 'After')}
                </span>
              </>
            )}
          </div>

          <p className="text-center text-[11px] text-[var(--text-secondary)]">
            {t(
              'اسحب أي صورة وأفلتها فوق المعاينة، أو حرّك الخط الفاصل للمقارنة بين قبل وبعد — جميع العمليات محلية 100%',
              'Drop any image right onto the stage, or drag the divider to compare Before vs After — 100% browser-local'
            )}
          </p>
        </div>

        {/* Right: Controls Column */}
        <div className="lg:col-span-5 space-y-4">
          {modeTab === 'replace' ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {t(`قواعد تبديل الألوان (${rules.length}/4)`, `Swap Rules (${rules.length}/4)`)}
                </h2>
                <button
                  type="button"
                  onClick={handleAddRule}
                  disabled={rules.length >= 4}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('إضافة لون', 'Add Rule')}
                </button>
              </div>

              <div className="space-y-2.5">
                {rules.map((rule, idx) => (
                  <div
                    key={rule.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-[var(--text-secondary)]">#{idx + 1}</span>
                      <input
                        type="color"
                        value={rule.sourceHex}
                        title={t('اللون الأصلي', 'Source color')}
                        onChange={(e) =>
                          setRules((prev) =>
                            prev.map((r) => (r.id === rule.id ? { ...r, sourceHex: e.target.value.toUpperCase() } : r))
                          )
                        }
                        className="h-8 w-8 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0"
                      />
                      <button
                        type="button"
                        onClick={() => setPickingRuleId(pickingRuleId === rule.id ? null : rule.id)}
                        title={t('التقاط من الصورة', 'Pick from image')}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                          pickingRuleId === rule.id
                            ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--btn-primary)]'
                        }`}
                      >
                        <Pipette className="h-3.5 w-3.5" />
                      </button>
                      <span className="text-xs font-bold text-[var(--text-secondary)]">→</span>
                      <input
                        type="color"
                        value={rule.targetHex}
                        title={t('اللون الجديد', 'Replacement color')}
                        onChange={(e) =>
                          setRules((prev) =>
                            prev.map((r) => (r.id === rule.id ? { ...r, targetHex: e.target.value.toUpperCase() } : r))
                          )
                        }
                        className="h-8 w-8 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setRules((prev) => prev.filter((r) => r.id !== rule.id))}
                      disabled={rules.length <= 1}
                      aria-label={t('حذف القاعدة', 'Delete rule')}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-rose-500 hover:border-rose-500 disabled:opacity-35"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
                <div>
                  <div className="mb-1 flex justify-between text-xs font-semibold text-[var(--text-secondary)]">
                    <span>{t('درجة الحساسية (Tolerance)', 'Tolerance / Sensitivity')}</span>
                    <span className="font-mono-tabular text-[var(--text-primary)]">{tolerance}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={tolerance}
                    onChange={(e) => setTolerance(Number(e.target.value))}
                    className="w-full accent-[var(--btn-primary)]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs font-semibold text-[var(--text-secondary)]">
                    <span>{t('نعومة الحواف (Edge Softness)', 'Edge Softness / Feather')}</span>
                    <span className="font-mono-tabular text-[var(--text-primary)]">{softness}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={softness}
                    onChange={(e) => setSoftness(Number(e.target.value))}
                    className="w-full accent-[var(--btn-primary)]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs font-semibold text-[var(--text-secondary)]">
                    <span>{t('شدة الاستبدال (Intensity)', 'Replacement Strength')}</span>
                    <span className="font-mono-tabular text-[var(--text-primary)]">{intensity}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={intensity}
                    onChange={(e) => setIntensity(Number(e.target.value))}
                    className="w-full accent-[var(--btn-primary)]"
                  />
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)]">
                  <span>{t('الحفاظ على الظلال والإضاءة الطبيعية', 'Preserve Shadows & Shading')}</span>
                  <input
                    type="checkbox"
                    checked={preserveLuminance}
                    onChange={(e) => setPreserveLuminance(e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                </label>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {t('ألوان وإعدادات Duotone', 'Duotone Colors & Controls')}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    const prevShadow = shadowHex;
                    setShadowHex(highlightHex);
                    setHighlightHex(prevShadow);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  {t('عكس', 'Swap')}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                  <div className="mb-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t('لون الظلال (Shadows)', 'Shadows Color')}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={shadowHex}
                      onChange={(e) => setShadowHex(e.target.value.toUpperCase())}
                      className="h-8 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <span className="font-mono-tabular text-xs font-bold text-[var(--text-primary)]" dir="ltr">
                      {shadowHex}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                  <div className="mb-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t('لون الإضاءة (Highlights)', 'Highlights Color')}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={highlightHex}
                      onChange={(e) => setHighlightHex(e.target.value.toUpperCase())}
                      className="h-8 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <span className="font-mono-tabular text-xs font-bold text-[var(--text-primary)]" dir="ltr">
                      {highlightHex}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="mb-1 flex justify-between text-xs font-semibold text-[var(--text-secondary)]">
                    <span>{t('تباين الصورة (Contrast)', 'Contrast')}</span>
                    <span className="font-mono-tabular text-[var(--text-primary)]">{duotoneContrast}%</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={180}
                    value={duotoneContrast}
                    onChange={(e) => setDuotoneContrast(Number(e.target.value))}
                    className="w-full accent-[var(--btn-primary)]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs font-semibold text-[var(--text-secondary)]">
                    <span>{t('شدة التأثير (Strength)', 'Blend Strength')}</span>
                    <span className="font-mono-tabular text-[var(--text-primary)]">{duotoneStrength}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={duotoneStrength}
                    onChange={(e) => setDuotoneStrength(Number(e.target.value))}
                    className="w-full accent-[var(--btn-primary)]"
                  />
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-bold text-[var(--text-primary)]">
                  {t('16 فلتر Duotone جاهز (أسلوب Spotify)', '16 Curated Spotify-Style Presets')}
                </h3>
                <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pe-1">
                  {DUOTONE_PRESETS.map((preset) => {
                    const active =
                      shadowHex.toUpperCase() === preset.shadowHex.toUpperCase() &&
                      highlightHex.toUpperCase() === preset.highlightHex.toUpperCase();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setShadowHex(preset.shadowHex);
                          setHighlightHex(preset.highlightHex);
                        }}
                        className={`flex items-center gap-2 rounded-xl border p-2 text-start transition-colors ${
                          active
                            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--btn-primary)]/60'
                        }`}
                      >
                        <span
                          className="h-7 w-7 shrink-0 rounded-lg border border-white/25"
                          style={{
                            background: `linear-gradient(135deg, ${preset.shadowHex}, ${preset.highlightHex})`,
                          }}
                        />
                        <span className="truncate text-[11px] font-bold text-[var(--text-primary)]">
                          {t(preset.nameAr, preset.nameEn)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Export Download Card */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {t('تحميل الصورة النهائية', 'Download Processed Image')}
              </h3>
              <div className="flex gap-1.5">
                {(['png', 'jpeg'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setExportFmt(fmt)}
                    className={`rounded-lg px-3 py-1 text-xs font-bold uppercase ${
                      exportFmt === fmt
                        ? 'bg-[var(--btn-primary)] text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {fmt === 'jpeg' ? 'JPG' : 'PNG'}
                  </button>
                ))}
              </div>
            </div>

            {exportFmt === 'jpeg' && (
              <div>
                <div className="mb-1 flex justify-between text-xs font-semibold text-[var(--text-secondary)]">
                  <span>{t('جودة JPG', 'JPG Quality')}</span>
                  <span className="font-mono-tabular text-[var(--text-primary)]">{jpgQuality}%</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={100}
                  value={jpgQuality}
                  onChange={(e) => setJpgQuality(Number(e.target.value))}
                  className="w-full accent-[var(--btn-primary)]"
                />
              </div>
            )}

            <button
              type="button"
              onClick={handleExport}
              disabled={exporting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--btn-primary)] px-4 py-3 text-sm font-bold text-white hover:opacity-90 disabled:opacity-60 transition-opacity"
            >
              <Download className="h-4 w-4" />
              {exporting
                ? t('جارٍ التصدير بالدقة الكاملة...', 'Rendering Full Resolution...')
                : t(
                    `تحميل ${exportFmt === 'jpeg' ? 'JPG' : 'PNG'} (${originalDims.w}×${originalDims.h})`,
                    `Download ${exportFmt === 'jpeg' ? 'JPG' : 'PNG'} (${originalDims.w}×${originalDims.h})`
                  )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
