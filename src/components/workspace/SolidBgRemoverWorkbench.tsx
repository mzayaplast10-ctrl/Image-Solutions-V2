import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Eye,
  Pipette,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { loadImageFromFile, loadImageFromSrc } from '../../lib/imageEngine.ts';
import {
  detectCornerBackgroundColor,
  parseHexToRgb,
  removeSolidBackgroundFromRgba,
  rgbToHex,
  type RgbColor,
} from '../../lib/solidBgRemoverEngine.ts';
import { useHistory } from '../../hooks/useHistory.ts';
import { HistoryControls } from './HistoryControls.tsx';
import { UploadSourceMenu } from '../upload/UploadSourceMenu.tsx';
import { WorkflowHandoffBar } from './WorkflowHandoffBar.tsx';
import { consumeWorkflowHandoff } from '../../lib/workflowHandoff.ts';

interface SolidBgParams {
  targetColor: RgbColor;
  hexInput: string;
  tolerance: number;
  feather: number;
  defringe: number;
  contiguousOnly: boolean;
  seedPoint: { x: number; y: number } | null;
}

const DEFAULT_SOLID_BG_PARAMS: SolidBgParams = {
  targetColor: { r: 255, g: 255, b: 255 },
  hexInput: '#FFFFFF',
  tolerance: 34,
  feather: 12,
  defringe: 35,
  contiguousOnly: true,
  seedPoint: null,
};

function buildStudioWhiteSampleSvg(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560" viewBox="0 0 800 560">
  <rect width="800" height="560" fill="#FFFFFF"/>
  <rect x="230" y="110" width="340" height="340" rx="56" fill="#1E1B4B"/>
  <circle cx="400" cy="240" r="78" fill="#7C3AED"/>
  <circle cx="400" cy="240" r="42" fill="#EC4899"/>
  <rect x="285" y="346" width="230" height="44" rx="22" fill="#F8FAFC"/>
  <circle cx="322" cy="368" r="10" fill="#10B981"/>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildChromaGreenSampleSvg(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560" viewBox="0 0 800 560">
  <rect width="800" height="560" fill="#00B140"/>
  <circle cx="400" cy="260" r="150" fill="#F59E0B"/>
  <circle cx="400" cy="260" r="88" fill="#00B140"/>
  <rect x="250" y="370" width="300" height="62" rx="31" fill="#0F172A"/>
  <circle cx="400" cy="260" r="34" fill="#FFFFFF"/>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function SolidBgRemoverWorkbench() {
  const { t } = useApp();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sourceImageRef = useRef<HTMLImageElement | null>(null);
  const sourceRgbaRef = useRef<Uint8ClampedArray | null>(null);
  const currentObjectUrlRef = useRef<string | null>(null);

  const [imageName, setImageName] = useState('');
  const [imageDims, setImageDims] = useState<{ w: number; h: number } | null>(null);
  const bgHistory = useHistory<SolidBgParams>(DEFAULT_SOLID_BG_PARAMS, {
    maxSteps: 20,
    debounceMs: 220,
  });
  const bgParams = bgHistory.state;
  const { targetColor, hexInput, tolerance, feather, defringe, contiguousOnly, seedPoint } = bgParams;

  const setTargetColor = (v: RgbColor) => bgHistory.set((p) => ({ ...p, targetColor: v }));
  const setHexInput = (v: string) => bgHistory.set((p) => ({ ...p, hexInput: v }));
  const setTolerance = (v: number) => bgHistory.set((p) => ({ ...p, tolerance: v }));
  const setFeather = (v: number) => bgHistory.set((p) => ({ ...p, feather: v }));
  const setDefringe = (v: number) => bgHistory.set((p) => ({ ...p, defringe: v }));
  const setContiguousOnly = (v: boolean) =>
    bgHistory.set((p) => ({ ...p, contiguousOnly: v }), { immediate: true });
  const setSeedPoint = (v: { x: number; y: number } | null) =>
    bgHistory.set((p) => ({ ...p, seedPoint: v }), { immediate: true });

  const [viewMode, setViewMode] = useState<'cutout' | 'original'>('cutout');
  const [previewBackdrop, setPreviewBackdrop] = useState<'checker' | 'light' | 'dark'>('checker');
  const [hoverHex, setHoverHex] = useState<string | null>(null);
  const [removedPercent, setRemovedPercent] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (currentObjectUrlRef.current) {
        URL.revokeObjectURL(currentObjectUrlRef.current);
      }
    };
  }, []);

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const rgba = sourceRgbaRef.current;
    if (!canvas || !rgba || !imageDims) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    if (viewMode === 'original') {
      const imgData = new ImageData(new Uint8ClampedArray(rgba), imageDims.w, imageDims.h);
      ctx.putImageData(imgData, 0, 0);
      return;
    }

    const res = removeSolidBackgroundFromRgba(rgba, imageDims.w, imageDims.h, {
      targetColor,
      tolerance,
      feather,
      defringeStrength: defringe,
      contiguousOnly,
      seedPoint,
    });
    const outImgData = new ImageData(new Uint8ClampedArray(res.outputRgba), imageDims.w, imageDims.h);
    ctx.putImageData(outImgData, 0, 0);
    setRemovedPercent(res.removedPercent);
  }, [contiguousOnly, defringe, feather, imageDims, seedPoint, targetColor, tolerance, viewMode]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  const loadImageElement = useCallback(
    (img: HTMLImageElement, fileName: string, initialContiguous?: boolean) => {
      const natW = img.naturalWidth || 800;
      const natH = img.naturalHeight || 600;
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = natW;
      canvas.height = natH;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.clearRect(0, 0, natW, natH);
      ctx.drawImage(img, 0, 0, natW, natH);
      const fullData = ctx.getImageData(0, 0, natW, natH).data;
      sourceRgbaRef.current = new Uint8ClampedArray(fullData);
      sourceImageRef.current = img;

      const autoColor = detectCornerBackgroundColor(fullData, natW, natH);
      bgHistory.reset({
        ...DEFAULT_SOLID_BG_PARAMS,
        targetColor: autoColor,
        hexInput: rgbToHex(autoColor.r, autoColor.g, autoColor.b),
        contiguousOnly: initialContiguous ?? bgParams.contiguousOnly,
      });
      setViewMode('cutout');
      setImageName(fileName);
      setImageDims({ w: natW, h: natH });
    },
    [bgHistory.reset, bgParams.contiguousOnly]
  );

  const handleFilesSelected = useCallback(
    async (files: File[]) => {
      const file = files[0];
      if (!file) return;
      setErrorMsg(null);
      try {
        if (currentObjectUrlRef.current) {
          URL.revokeObjectURL(currentObjectUrlRef.current);
          currentObjectUrlRef.current = null;
        }
        const loaded = await loadImageFromFile(file);
        currentObjectUrlRef.current = loaded.objectUrl;
        loadImageElement(loaded.image, file.name);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('تعذر تحميل الصورة للمعالجة.', 'Failed to decode image.')
        );
      }
    },
    [loadImageElement, t]
  );

  useEffect(() => {
    const workflow = consumeWorkflowHandoff('image', 'remove-solid-background');
    if (workflow?.files[0]) {
      void handleFilesSelected(workflow.files);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadBuiltInSample = useCallback(
    async (kind: 'white' | 'green') => {
      setErrorMsg(null);
      try {
        if (currentObjectUrlRef.current) {
          URL.revokeObjectURL(currentObjectUrlRef.current);
          currentObjectUrlRef.current = null;
        }
        const src = kind === 'white' ? buildStudioWhiteSampleSvg() : buildChromaGreenSampleSvg();
        const img = await loadImageFromSrc(src);
        loadImageElement(
          img,
          kind === 'white' ? 'white-backdrop-sample.png' : 'green-screen-sample.png',
          kind === 'white'
        );
      } catch {
        setErrorMsg(t('تعذر تحميل عينة التجربة.', 'Failed to load sample image.'));
      }
    },
    [loadImageElement, t]
  );

  const getPointerCoords = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.width <= 0 || canvas.height <= 0) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.max(0, Math.min(canvas.width - 1, Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width)));
    const y = Math.max(0, Math.min(canvas.height - 1, Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height)));
    return { x, y };
  }, []);

  const readOriginalPixelAt = useCallback(
    (x: number, y: number): RgbColor | null => {
      const rgba = sourceRgbaRef.current;
      if (!rgba || !imageDims) return null;
      const idx = (y * imageDims.w + x) * 4;
      if (rgba[idx + 3] < 8) return null;
      return { r: rgba[idx], g: rgba[idx + 1], b: rgba[idx + 2] };
    },
    [imageDims]
  );

  const handleCanvasMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const pt = getPointerCoords(e);
      if (!pt) {
        setHoverHex(null);
        return;
      }
      const rgb = readOriginalPixelAt(pt.x, pt.y);
      setHoverHex(rgb ? rgbToHex(rgb.r, rgb.g, rgb.b) : null);
    },
    [getPointerCoords, readOriginalPixelAt]
  );

  const handleCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const pt = getPointerCoords(e);
      if (!pt) return;
      const rgb = readOriginalPixelAt(pt.x, pt.y);
      if (!rgb) return;
      bgHistory.set(
        (p) => ({
          ...p,
          targetColor: rgb,
          hexInput: rgbToHex(rgb.r, rgb.g, rgb.b),
          seedPoint: pt,
        }),
        { immediate: true }
      );
    },
    [bgHistory.set, getPointerCoords, readOriginalPixelAt]
  );

  const applyAutoCornerColor = useCallback(() => {
    const rgba = sourceRgbaRef.current;
    if (!rgba || !imageDims) return;
    const auto = detectCornerBackgroundColor(rgba, imageDims.w, imageDims.h);
    bgHistory.set(
      (p) => ({
        ...p,
        targetColor: auto,
        hexInput: rgbToHex(auto.r, auto.g, auto.b),
        seedPoint: null,
      }),
      { immediate: true }
    );
  }, [bgHistory.set, imageDims]);

  const exportTransparentImage = useCallback(
    (mimeType: 'image/png' | 'image/webp') => {
      const rgba = sourceRgbaRef.current;
      if (!rgba || !imageDims) return;
      const res = removeSolidBackgroundFromRgba(rgba, imageDims.w, imageDims.h, {
        targetColor,
        tolerance,
        feather,
        defringeStrength: defringe,
        contiguousOnly,
        seedPoint,
      });

      const outCanvas = document.createElement('canvas');
      outCanvas.width = imageDims.w;
      outCanvas.height = imageDims.h;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) return;
      outCtx.putImageData(
        new ImageData(new Uint8ClampedArray(res.outputRgba), imageDims.w, imageDims.h),
        0,
        0
      );

      outCanvas.toBlob(
        (blob) => {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          const stem = imageName.replace(/\.[^.]+$/, '') || 'cutout';
          a.href = url;
          a.download = `${stem}-transparent.${mimeType === 'image/png' ? 'png' : 'webp'}`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 1200);
        },
        mimeType,
        0.96
      );
    },
    [contiguousOnly, defringe, feather, imageDims, imageName, seedPoint, targetColor, tolerance]
  );

  const backdropClass =
    previewBackdrop === 'checker'
      ? '[background-image:repeating-conic-gradient(#334155_0%_25%,#1e293b_0%_50%)] [background-size:18px_18px]'
      : previewBackdrop === 'light'
      ? 'bg-white'
      : 'bg-slate-950';

  return (
    <div className="space-y-6">
      {/* Upload & Sample Header */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const dropped = Array.from(e.dataTransfer.files || []);
          void handleFilesSelected(dropped);
        }}
        className={`rounded-2xl border-2 border-dashed p-6 md:p-8 text-center transition-colors ${
          isDragging
            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
        }`}
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
          <Wand2 className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('إزالة الخلفية ذات اللون الواحد (Magic Wand / Chroma Key)', 'Solid Background Remover (Magic Wand & Chroma Key)')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'انقر على لون الخلفية المراد إزالته (أبيض أو أخضر كروما أو أي لون موحد) مع ضبط درجة التسامح وتنعيم الحواف ومعاينة فورية على خلفية شفافة.',
            'Click any solid background hue (white studio backdrop, chroma green screen, or uniform fill) to strip it locally with adjustable tolerance, edge feathering, and transparent PNG export.'
          )}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <UploadSourceMenu
            size="lg"
            primaryLabelAr="اختر صورة لإزالة خلفيتها"
            primaryLabelEn="Choose Image to Cut Out"
            onFilesSelected={(files) => void handleFilesSelected(files)}
            onError={(msg) => setErrorMsg(msg)}
          />
          <button
            type="button"
            onClick={() => void loadBuiltInSample('white')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t('عينة خلفية بيضاء', 'White Studio Sample')}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadBuiltInSample('green')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Sparkles className="h-4 w-4 text-emerald-500" />
            <span>{t('عينة شاشة خضراء (Chroma)', 'Chroma Green Sample')}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-400">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Interactive Workspace (Canvas stays mounted for ref stability) */}
      <div className={imageDims ? 'grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start' : 'hidden'}>
        {/* Preview Canvas */}
        <div className="space-y-4 lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                <Pipette className="h-4 w-4 text-[var(--accent-text)]" />
                <span>{t('انقر فوق لون الخلفية على الصورة لتحديده وإزالته', 'Click background color on canvas to pick & remove')}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {hoverHex && (
                  <div className="flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1 text-xs font-mono-tabular">
                    <span
                      className="inline-block h-3.5 w-3.5 rounded border border-white/20"
                      style={{ backgroundColor: hoverHex }}
                    />
                    <span className="font-bold text-[var(--text-primary)]">{hoverHex}</span>
                  </div>
                )}

                <div className="flex overflow-hidden rounded-lg border border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setViewMode('cutout')}
                    className={`px-2.5 py-1 text-xs font-semibold ${
                      viewMode === 'cutout'
                        ? 'bg-[var(--btn-primary)] text-white'
                        : 'bg-[var(--bg-page)] text-[var(--text-primary)]'
                    }`}
                  >
                    {t('النتيجة', 'Cutout')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('original')}
                    className={`px-2.5 py-1 text-xs font-semibold ${
                      viewMode === 'original'
                        ? 'bg-[var(--btn-primary)] text-white'
                        : 'bg-[var(--bg-page)] text-[var(--text-primary)]'
                    }`}
                  >
                    {t('الأصلية', 'Original')}
                  </button>
                </div>
              </div>
            </div>

            <div className={`flex min-h-[280px] items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] ${backdropClass}`}>
              <canvas
                ref={canvasRef}
                onMouseMove={handleCanvasMouseMove}
                onMouseLeave={() => setHoverHex(null)}
                onClick={handleCanvasClick}
                className="max-h-[440px] w-full cursor-crosshair object-contain"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              {imageDims ? (
                <p className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                  {imageName} · {imageDims.w}×{imageDims.h} px · {t(`مزال: ${removedPercent}%`, `Removed: ${removedPercent}%`)}
                </p>
              ) : (
                <span />
              )}

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 text-xs">
                  <Eye className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                  {(
                    [
                      { id: 'checker', ar: 'شفاف', en: 'Checker' },
                      { id: 'light', ar: 'أبيض', en: 'White' },
                      { id: 'dark', ar: 'داكن', en: 'Dark' },
                    ] as const
                  ).map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setPreviewBackdrop(bg.id)}
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold ${
                        previewBackdrop === bg.id
                          ? 'bg-[var(--purple-panel)] text-[var(--accent-text)]'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {t(bg.ar, bg.en)}
                    </button>
                  ))}
                </div>
                <HistoryControls
                  canUndo={bgHistory.canUndo}
                  canRedo={bgHistory.canRedo}
                  onUndo={bgHistory.undo}
                  onRedo={bgHistory.redo}
                  historyCount={bgHistory.historyCount}
                  futureCount={bgHistory.futureCount}
                  onReset={applyAutoCornerColor}
                  compact
                />
              </div>
            </div>
          </div>
        </div>

        {/* Tolerance, Feather & Export Controls */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[var(--accent-text)]" />
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {t('ضبط لون الإزالة وتنعيم الحواف', 'Removal Mode, Tolerance & Feathering')}
                </h3>
              </div>
              <button
                type="button"
                onClick={applyAutoCornerColor}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <RotateCcw className="h-3 w-3 text-[var(--accent-text)]" />
                <span>{t('تلقائي من الحواف', 'Auto Edge Color')}</span>
              </button>
            </div>

            {/* Selected Color + Quick Swatches */}
            <div>
              <label className="mb-2 block text-xs font-bold text-[var(--text-primary)]">
                {t('اللون المستهدف للإزالة', 'Target Color to Remove')}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label={t('اللون المستهدف', 'Target background color')}
                  value={rgbToHex(targetColor.r, targetColor.g, targetColor.b)}
                  onChange={(e) => {
                    const parsed = parseHexToRgb(e.target.value);
                    if (parsed) {
                      setTargetColor(parsed);
                      setHexInput(e.target.value.toUpperCase());
                    }
                  }}
                  className="h-10 w-12 cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-transparent p-0.5"
                />
                <input
                  type="text"
                  value={hexInput}
                  onChange={(e) => {
                    setHexInput(e.target.value);
                    const parsed = parseHexToRgb(e.target.value);
                    if (parsed) setTargetColor(parsed);
                  }}
                  className="min-h-[40px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 font-mono-tabular text-xs font-bold text-[var(--text-primary)]"
                />
              </div>

              <div className="mt-2.5 flex flex-wrap gap-2">
                {[
                  { hex: '#FFFFFF', ar: 'أبيض', en: 'White' },
                  { hex: '#00B140', ar: 'أخضر كروما', en: 'Green Screen' },
                  { hex: '#0047BB', ar: 'أزرق كروما', en: 'Blue Screen' },
                  { hex: '#000000', ar: 'أسود', en: 'Black' },
                ].map((preset) => (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => {
                      const rgb = parseHexToRgb(preset.hex);
                      if (rgb) {
                        setTargetColor(rgb);
                        setHexInput(preset.hex);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                  >
                    <span
                      className="h-3 w-3 rounded-sm border border-white/25"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span>{t(preset.ar, preset.en)}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Detection Mode */}
            <div>
              <label className="mb-2 block text-xs font-bold text-[var(--text-primary)]">
                {t('نطاق الإزالة', 'Removal Algorithm')}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setContiguousOnly(true)}
                  className={`min-h-[38px] rounded-lg px-3 text-xs font-bold transition-colors ${
                    contiguousOnly
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {t('عصا سحرية (متصل)', 'Magic Wand (Contiguous)')}
                </button>
                <button
                  type="button"
                  onClick={() => setContiguousOnly(false)}
                  className={`min-h-[38px] rounded-lg px-3 text-xs font-bold transition-colors ${
                    !contiguousOnly
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {t('كروما شاملة (كل الصورة)', 'Chroma Key (Global)')}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                {contiguousOnly
                  ? t(
                      'يزيل الخلفية المتصلة بالحواف أو بنقطة النقر فقط دون المساس بالأجزاء البيضاء داخل العنصر.',
                      'Flood-fills connected backdrop pixels from borders or your click point—keeping matching inner details safe.'
                    )
                  : t(
                      'يزيل كل بكسلات هذا اللون في كامل الصورة، مثالي للشاشة الخضراء والفراغات المغلقة داخل الحروف.',
                      'Removes all matching color pixels anywhere in the image—ideal for green screens and enclosed letter loops.'
                    )}
              </p>
            </div>

            {/* Sliders */}
            <div className="space-y-4">
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--text-primary)]">
                    {t('درجة التسامح (Tolerance)', 'Color Tolerance')}
                  </span>
                  <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                    {tolerance}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={150}
                  value={tolerance}
                  onChange={(e) => setTolerance(Number(e.target.value))}
                  className="w-full accent-[var(--btn-primary)]"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--text-primary)]">
                    {t('تنعيم الحواف (Feathering)', 'Edge Feathering')}
                  </span>
                  <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                    {feather}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={45}
                  value={feather}
                  onChange={(e) => setFeather(Number(e.target.value))}
                  className="w-full accent-[var(--btn-primary)]"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--text-primary)]">
                    {t('تخفيف هالة الحواف (Edge Defringe)', 'Edge Halo Defringe')}
                  </span>
                  <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                    {defringe}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={defringe}
                  onChange={(e) => setDefringe(Number(e.target.value))}
                  className="w-full accent-[var(--btn-primary)]"
                />
              </div>
            </div>

            {/* Export Buttons */}
            <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
              <button
                type="button"
                onClick={() => exportTransparentImage('image/png')}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl brand-gradient px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
              >
                <Download className="h-4 w-4" />
                <span>{t('تنزيل صورة PNG شفافة', 'Download Transparent PNG')}</span>
              </button>

              <button
                type="button"
                onClick={() => exportTransparentImage('image/webp')}
                className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Download className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>{t('تنزيل WebP شفاف خفيف الحجم', 'Download Transparent WebP')}</span>
              </button>

              {imageDims && (
                <WorkflowHandoffBar
                  kind="image"
                  sourceLabel={imageName || 'cutout'}
                  getFiles={async () => {
                    const canvas = canvasRef.current;
                    if (!canvas) return [];
                    const blob = await new Promise<Blob | null>((resolve) =>
                      canvas.toBlob((b) => resolve(b), 'image/png')
                    );
                    if (!blob) return [];
                    const stem = (imageName || 'cutout').replace(/\.[^.]+$/, '');
                    return [new File([blob], `${stem}-nobg.png`, { type: 'image/png' })];
                  }}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
