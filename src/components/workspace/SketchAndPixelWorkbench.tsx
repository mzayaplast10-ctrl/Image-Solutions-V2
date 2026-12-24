import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Grid,
  Pencil,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { loadImageFromFile, loadImageFromSrc } from '../../lib/imageEngine.ts';
import {
  PIXEL_PALETTES,
  renderPencilSketchRgba,
  renderPixelArtRgba,
  type PixelPaletteId,
  type SketchStylePreset,
} from '../../lib/sketchAndPixelEngine.ts';
import { useHistory } from '../../hooks/useHistory.ts';
import { HistoryControls } from './HistoryControls.tsx';
import { UploadSourceMenu } from '../upload/UploadSourceMenu.tsx';

type ArtMode = 'sketch' | 'pixel';

interface SketchPixelState {
  mode: ArtMode;
  sketchStyle: SketchStylePreset;
  sketchDetail: number;
  sketchContrast: number;
  pixelSize: number;
  paletteId: PixelPaletteId;
  saturationBoost: number;
  showGrid: boolean;
  exportFormat: 'image/png' | 'image/jpeg' | 'image/webp';
}

const DEFAULT_SKETCH_PIXEL_STATE: SketchPixelState = {
  mode: 'sketch',
  sketchStyle: 'graphite',
  sketchDetail: 55,
  sketchContrast: 52,
  pixelSize: 12,
  paletteId: 'pico8-16',
  saturationBoost: 25,
  showGrid: false,
  exportFormat: 'image/png',
};

export function SketchAndPixelWorkbench() {
  const { t } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sourceImageRef = useRef<HTMLImageElement | null>(null);
  const previewPixelsRef = useRef<{ rgba: Uint8ClampedArray; w: number; h: number } | null>(null);
  const currentObjectUrlRef = useRef<string | null>(null);

  const artHistory = useHistory<SketchPixelState>(DEFAULT_SKETCH_PIXEL_STATE, {
    maxSteps: 20,
    debounceMs: 220,
  });
  const art = artHistory.state;
  const {
    mode,
    sketchStyle,
    sketchDetail,
    sketchContrast,
    pixelSize,
    paletteId,
    saturationBoost,
    showGrid,
    exportFormat,
  } = art;

  const setMode = (v: ArtMode) => artHistory.set((p) => ({ ...p, mode: v }), { immediate: true });
  const setSketchStyle = (v: SketchStylePreset) =>
    artHistory.set((p) => ({ ...p, sketchStyle: v }), { immediate: true });
  const setSketchDetail = (v: number) => artHistory.set((p) => ({ ...p, sketchDetail: v }));
  const setSketchContrast = (v: number) => artHistory.set((p) => ({ ...p, sketchContrast: v }));
  const setPixelSize = (v: number) => artHistory.set((p) => ({ ...p, pixelSize: v }));
  const setPaletteId = (v: PixelPaletteId) =>
    artHistory.set((p) => ({ ...p, paletteId: v }), { immediate: true });
  const setSaturationBoost = (v: number) => artHistory.set((p) => ({ ...p, saturationBoost: v }));
  const setShowGrid = (v: boolean) =>
    artHistory.set((p) => ({ ...p, showGrid: v }), { immediate: true });
  const setExportFormat = (v: 'image/png' | 'image/jpeg' | 'image/webp') =>
    artHistory.set((p) => ({ ...p, exportFormat: v }), { immediate: true });

  const [sourceName, setSourceName] = useState('');
  const [sourceDims, setSourceDims] = useState<{ w: number; h: number } | null>(null);
  const [viewMode, setViewMode] = useState<'effect' | 'original'>('effect');
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (currentObjectUrlRef.current) {
        URL.revokeObjectURL(currentObjectUrlRef.current);
      }
    };
  }, []);

  const drawPreviewCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const src = previewPixelsRef.current;
    if (!canvas || !src) return;

    canvas.width = src.w;
    canvas.height = src.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (viewMode === 'original') {
      ctx.putImageData(new ImageData(new Uint8ClampedArray(src.rgba), src.w, src.h), 0, 0);
      return;
    }

    const outRgba =
      mode === 'sketch'
        ? renderPencilSketchRgba(src.rgba, src.w, src.h, {
            detail: sketchDetail,
            contrast: sketchContrast,
            style: sketchStyle,
          })
        : renderPixelArtRgba(src.rgba, src.w, src.h, {
            pixelSize,
            paletteId,
            saturationBoost,
            showGrid,
          });

    ctx.putImageData(new ImageData(new Uint8ClampedArray(outRgba), src.w, src.h), 0, 0);
  }, [
    mode,
    paletteId,
    pixelSize,
    saturationBoost,
    showGrid,
    sketchContrast,
    sketchDetail,
    sketchStyle,
    viewMode,
  ]);

  useEffect(() => {
    drawPreviewCanvas();
  }, [drawPreviewCanvas, sourceDims]);

  const prepareLoadedImage = useCallback((img: HTMLImageElement, filename: string) => {
    const natW = img.naturalWidth || 800;
    const natH = img.naturalHeight || 600;
    // Preview canvas capped at 1100px max edge for instant slider feedback; export runs on full image!
    const maxEdge = 1100;
    const scale = Math.max(natW, natH) > maxEdge ? maxEdge / Math.max(natW, natH) : 1;
    const pw = Math.max(16, Math.round(natW * scale));
    const ph = Math.max(16, Math.round(natH * scale));

    const off = document.createElement('canvas');
    off.width = pw;
    off.height = ph;
    const ctx = off.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, pw, ph);
    const imgData = ctx.getImageData(0, 0, pw, ph);

    sourceImageRef.current = img;
    previewPixelsRef.current = { rgba: imgData.data, w: pw, h: ph };
    setSourceName(filename);
    setSourceDims({ w: natW, h: natH });
  }, []);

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
        prepareLoadedImage(loaded.image, file.name);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('تعذر قراءة ملف الصورة.', 'Failed to decode uploaded photo.')
        );
      }
    },
    [prepareLoadedImage, t]
  );

  const loadSample = useCallback(
    async (kind: 'studio' | 'arch') => {
      setErrorMsg(null);
      try {
        if (currentObjectUrlRef.current) {
          URL.revokeObjectURL(currentObjectUrlRef.current);
          currentObjectUrlRef.current = null;
        }
        const src =
          kind === 'studio'
            ? '/src/assets/images/sample_product_studio_1797357890560.jpg'
            : '/src/assets/images/sample_architecture_photo_1797357888687.jpg';
        const img = await loadImageFromSrc(src);
        prepareLoadedImage(img, kind === 'studio' ? 'studio-sample.jpg' : 'architecture-sample.jpg');
      } catch {
        setErrorMsg(t('تعذر تحميل صورة العينة.', 'Failed to load sample image.'));
      }
    },
    [prepareLoadedImage, t]
  );

  const exportFullResolution = useCallback(
    (mimeType: 'image/png' | 'image/jpeg' | 'image/webp') => {
      const img = sourceImageRef.current;
      if (!img) return;

      const w = img.naturalWidth || 800;
      const h = img.naturalHeight || 600;
      const outCanvas = document.createElement('canvas');
      outCanvas.width = w;
      outCanvas.height = h;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) return;

      outCtx.drawImage(img, 0, 0, w, h);
      const srcData = outCtx.getImageData(0, 0, w, h);

      // Scale pixelSize / detail radius proportionally if source exceeds preview bounds
      const previewW = previewPixelsRef.current?.w || w;
      const scaleRatio = Math.max(1, w / previewW);

      const processed =
        mode === 'sketch'
          ? renderPencilSketchRgba(srcData.data, w, h, {
              detail: sketchDetail,
              contrast: sketchContrast,
              style: sketchStyle,
            })
          : renderPixelArtRgba(srcData.data, w, h, {
              pixelSize: Math.max(2, Math.round(pixelSize * scaleRatio)),
              paletteId,
              saturationBoost,
              showGrid,
            });

      if (mimeType === 'image/jpeg') {
        outCtx.fillStyle = '#FFFFFF';
        outCtx.fillRect(0, 0, w, h);
        const tmp = document.createElement('canvas');
        tmp.width = w;
        tmp.height = h;
        const tmpCtx = tmp.getContext('2d');
        if (tmpCtx) {
          tmpCtx.putImageData(new ImageData(new Uint8ClampedArray(processed), w, h), 0, 0);
          outCtx.drawImage(tmp, 0, 0);
        }
      } else {
        outCtx.putImageData(new ImageData(new Uint8ClampedArray(processed), w, h), 0, 0);
      }

      outCanvas.toBlob(
        (blob) => {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          const stem = sourceName.replace(/\.[^.]+$/, '') || 'artwork';
          const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/jpeg' ? 'jpg' : 'webp';
          a.href = url;
          a.download = `${stem}-${mode}.${ext}`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 1200);
        },
        mimeType,
        0.94
      );
    },
    [
      mode,
      paletteId,
      pixelSize,
      saturationBoost,
      showGrid,
      sketchContrast,
      sketchDetail,
      sketchStyle,
      sourceName,
    ]
  );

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
          {mode === 'sketch' ? <Pencil className="h-6 w-6" /> : <Grid className="h-6 w-6" />}
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('محول الصور إلى رسم بالقلم الرصاص أو فن البيكسل (Pixel Art)', 'Photo to Pencil Sketch & Pixel Art Studio')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'بدّل بضغطة واحدة بين تحويل صورك إلى رسم خطي بالقلم الرصاص أو فن البيكسل ريترو مع التحكم في تفاصيل الخطوط وحجم البكسل ولوحات الألوان محلياً داخل متصفحك.',
            'Switch seamlessly between Pencil Sketch line art (with adjustable edge detail and shading contrast) and Retro Pixel Art (with pixel block size and classic 8-bit color palettes) 100% locally.'
          )}
        </p>

        {/* Quick Mode Switcher */}
        <div className="mt-4 inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
          <button
            type="button"
            onClick={() => setMode('sketch')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 text-xs font-bold transition-colors ${
              mode === 'sketch'
                ? 'brand-gradient text-white'
                : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
            }`}
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>{t('وضع الرسم بالقلم (Pencil Sketch)', 'Pencil Sketch Mode')}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('pixel')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 text-xs font-bold transition-colors ${
              mode === 'pixel'
                ? 'brand-gradient text-white'
                : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
            }`}
          >
            <Grid className="h-3.5 w-3.5" />
            <span>{t('وضع فن البيكسل (Pixel Art)', 'Pixel Art Mode')}</span>
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <UploadSourceMenu
            size="lg"
            primaryLabelAr="اختر صورة للتحويل الفني"
            primaryLabelEn="Choose Image to Transform"
            onFilesSelected={(files) => void handleFilesSelected(files)}
            onError={(msg) => setErrorMsg(msg)}
          />
          <button
            type="button"
            onClick={() => void loadSample('arch')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t('عينة معمارية (ممتازة للرسم)', 'Architecture Sample')}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadSample('studio')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t('صورة منتج عينة', 'Studio Photo Sample')}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-400">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Workspace Grid */}
      <div className={sourceDims ? 'grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start' : 'hidden'}>
        {/* Controls Column */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[var(--accent-text)]" />
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {mode === 'sketch'
                    ? t('ضبط الرسم بالقلم الرصاص', 'Pencil Sketch Controls')
                    : t('ضبط فن البيكسل والألوان', 'Pixel Art & Palette Controls')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() =>
                  artHistory.set(
                    (p) => ({
                      ...DEFAULT_SKETCH_PIXEL_STATE,
                      mode: p.mode,
                    }),
                    { immediate: true }
                  )
                }
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t('ضبط افتراضي', 'Reset')}</span>
              </button>
            </div>

            {mode === 'sketch' ? (
              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-xs font-bold text-[var(--text-primary)]">
                    {t('أسلوب الرسم (Sketch Style)', 'Sketch Medium Style')}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'graphite', ar: 'قلم رصاص جرافيت', en: 'Graphite Pencil' },
                        { id: 'charcoal', ar: 'فحم غامق', en: 'Dark Charcoal' },
                        { id: 'ink-outline', ar: 'تحديد حبر وخطوط', en: 'Ink Line Art' },
                        { id: 'colored-pencil', ar: 'ألوان خشبية ناعمة', en: 'Colored Pencil' },
                      ] as Array<{ id: SketchStylePreset; ar: string; en: string }>
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setSketchStyle(st.id)}
                        className={`min-h-[38px] rounded-lg px-2.5 text-xs font-bold transition-colors ${
                          sketchStyle === st.id
                            ? 'bg-[var(--btn-primary)] text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        {t(st.ar, st.en)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-[var(--text-primary)]">
                      {t('حدة وتفاصيل الخطوط (Detail)', 'Line Sharpness & Detail')}
                    </span>
                    <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                      {sketchDetail}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={sketchDetail}
                    onChange={(e) => setSketchDetail(Number(e.target.value))}
                    className="w-full accent-[var(--btn-primary)]"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-[var(--text-primary)]">
                      {t('عمق التظليل والتباين (Contrast)', 'Stroke Darkness & Contrast')}
                    </span>
                    <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                      {sketchContrast}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={sketchContrast}
                    onChange={(e) => setSketchContrast(Number(e.target.value))}
                    className="w-full accent-[var(--btn-primary)]"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-[var(--text-primary)]">
                      {t('حجم مربع البكسل (Pixel Size)', 'Pixel Block Size')}
                    </span>
                    <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                      {pixelSize} px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={40}
                    value={pixelSize}
                    onChange={(e) => setPixelSize(Number(e.target.value))}
                    className="w-full accent-[var(--btn-primary)]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs font-bold text-[var(--text-primary)]">
                    {t('لوحة ألوان البيكسل (Palette)', 'Color Palette Mode')}
                  </label>
                  <div className="space-y-1.5">
                    {PIXEL_PALETTES.map((pal) => (
                      <button
                        key={pal.id}
                        type="button"
                        onClick={() => setPaletteId(pal.id)}
                        className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg px-3 text-xs font-semibold transition-colors ${
                          paletteId === pal.id
                            ? 'bg-[var(--btn-primary)] text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <span>{t(pal.labelAr, pal.labelEn)}</span>
                        {pal.colors.length > 0 && (
                          <span className="flex items-center gap-0.5">
                            {pal.colors.slice(0, 6).map(([r, g, b], idx) => (
                              <span
                                key={idx}
                                className="inline-block h-2.5 w-2.5 rounded-sm border border-black/20"
                                style={{ backgroundColor: `rgb(${r},${g},${b})` }}
                              />
                            ))}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-[var(--text-primary)]">
                      {t('تشبع الألوان (Color Punch)', 'Color Vibrance')}
                    </span>
                    <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                      +{saturationBoost}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={saturationBoost}
                    onChange={(e) => setSaturationBoost(Number(e.target.value))}
                    className="w-full accent-[var(--btn-primary)]"
                  />
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2.5 text-xs font-semibold text-[var(--text-primary)]">
                  <span>{t('إظهار خطوط شبكة البكسل', 'Show Subtle Pixel Grid Lines')}</span>
                  <input
                    type="checkbox"
                    checked={showGrid}
                    onChange={(e) => setShowGrid(e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                </label>
              </div>
            )}

            {/* Export Actions */}
            <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {t('صيغة التنزيل', 'Export Format')}
                </span>
                <div className="flex overflow-hidden rounded-lg border border-[var(--border-subtle)]">
                  {(
                    [
                      { mime: 'image/png', label: 'PNG' },
                      { mime: 'image/jpeg', label: 'JPG' },
                      { mime: 'image/webp', label: 'WebP' },
                    ] as const
                  ).map((fmt) => (
                    <button
                      key={fmt.mime}
                      type="button"
                      onClick={() => setExportFormat(fmt.mime)}
                      className={`px-3 py-1.5 text-xs font-bold ${
                        exportFormat === fmt.mime
                          ? 'bg-[var(--btn-primary)] text-white'
                          : 'bg-[var(--bg-page)] text-[var(--text-primary)]'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => exportFullResolution(exportFormat)}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl brand-gradient px-4 py-2.5 text-sm font-bold text-white hover:opacity-90"
              >
                <Download className="h-4 w-4" />
                <span>
                  {mode === 'sketch'
                    ? t('تنزيل الرسم بالقلم بالدقة الكاملة', 'Download Pencil Sketch HD')
                    : t('تنزيل صورة Pixel Art بالدقة الكاملة', 'Download Pixel Art HD')}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Live Canvas Preview Column */}
        <div className="space-y-4 lg:sticky lg:top-[72px] lg:col-span-8 lg:self-start">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {mode === 'sketch'
                  ? t('معاينة حية للرسم الخطي بالقلم الرصاص', 'Live Pencil Sketch Preview')
                  : t('معاينة حية لفن البيكسل (Pixel Art)', 'Live Pixel Art Preview')}
              </h3>

              <div className="flex overflow-hidden rounded-lg border border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setViewMode('effect')}
                  className={`px-3 py-1 text-xs font-semibold ${
                    viewMode === 'effect'
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'bg-[var(--bg-page)] text-[var(--text-primary)]'
                  }`}
                >
                  {t('النتيجة', 'Result')}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('original')}
                  className={`px-3 py-1 text-xs font-semibold ${
                    viewMode === 'original'
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'bg-[var(--bg-page)] text-[var(--text-primary)]'
                  }`}
                >
                  {t('الأصلية', 'Original')}
                </button>
              </div>
            </div>

            <div className="flex min-h-[300px] items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
              <canvas
                ref={canvasRef}
                className="max-h-[520px] max-w-full rounded-lg object-contain"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              {sourceDims ? (
                <p className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                  {sourceName} · {sourceDims.w}×{sourceDims.h} px
                </p>
              ) : (
                <span />
              )}
              <HistoryControls
                canUndo={artHistory.canUndo}
                canRedo={artHistory.canRedo}
                onUndo={artHistory.undo}
                onRedo={artHistory.redo}
                historyCount={artHistory.historyCount}
                futureCount={artHistory.futureCount}
                onReset={() =>
                  artHistory.set(
                    (p) => ({
                      ...DEFAULT_SKETCH_PIXEL_STATE,
                      mode: p.mode,
                    }),
                    { immediate: true }
                  )
                }
                compact
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
