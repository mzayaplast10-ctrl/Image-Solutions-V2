import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  Download,
  FileJson2,
  Palette,
  Pipette,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { loadImageFromFile, loadImageFromSrc } from '../../lib/imageEngine.ts';
import {
  buildColorSwatch,
  buildPaletteSvgCard,
  extractDominantColorsFromRgba,
  formatPaletteAsCssVariables,
  formatPaletteAsJson,
  formatPaletteAsTailwindConfig,
  type ExtractedColorSwatch,
} from '../../lib/colorExtractorEngine.ts';
import { UploadSourceMenu } from '../upload/UploadSourceMenu.tsx';

const SAMPLE_COLOR_IMAGES = [
  {
    src: '/src/assets/images/sample_product_studio_1797357890560.jpg',
    name: 'product-studio-palette.jpg',
    labelAr: 'عينة استوديو منتج',
    labelEn: 'Product Studio Sample',
  },
  {
    src: '/src/assets/images/sample_architecture_photo_1797357888687.jpg',
    name: 'architecture-palette.jpg',
    labelAr: 'عينة معمارية',
    labelEn: 'Architecture Sample',
  },
];

function triggerTextDownload(text: string, mimeType: string, filename: string) {
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ColorExtractorWorkbench() {
  const { t } = useApp();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loupeCanvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const currentObjectUrlRef = useRef<string | null>(null);

  const [imageName, setImageName] = useState<string>('');
  const [imageDims, setImageDims] = useState<{ w: number; h: number } | null>(null);
  const [paletteCount, setPaletteCount] = useState<number>(6);
  const [swatches, setSwatches] = useState<ExtractedColorSwatch[]>([]);
  const [pickedSwatches, setPickedSwatches] = useState<ExtractedColorSwatch[]>([]);
  const [hoverColor, setHoverColor] = useState<ExtractedColorSwatch | null>(null);
  const [loupeState, setLoupeState] = useState<{
    visible: boolean;
    x: number;
    y: number;
    clientLeft: number;
    clientTop: number;
    color: ExtractedColorSwatch | null;
  }>({ visible: false, x: 0, y: 0, clientLeft: 0, clientTop: 0, color: null });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (currentObjectUrlRef.current) {
        URL.revokeObjectURL(currentObjectUrlRef.current);
      }
    };
  }, []);

  const copyText = useCallback((value: string, key: string) => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
  }, []);

  const analyzeImageElement = useCallback((img: HTMLImageElement, count: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const maxEdge = 900;
    const natW = img.naturalWidth || 800;
    const natH = img.naturalHeight || 600;
    const scale = Math.min(1, maxEdge / Math.max(natW, natH));
    canvas.width = Math.max(1, Math.round(natW * scale));
    canvas.height = Math.max(1, Math.round(natH * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const result = extractDominantColorsFromRgba(data, count);
    setSwatches(result.swatches);
    setImageDims({ w: natW, h: natH });
  }, []);

  useEffect(() => {
    if (imageRef.current) {
      analyzeImageElement(imageRef.current, paletteCount);
    }
  }, [paletteCount, analyzeImageElement]);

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
        imageRef.current = loaded.image;
        setImageName(file.name || 'pasted-image.png');
        setPickedSwatches([]);
        setHoverColor(null);
        setLoupeState((prev) => ({ ...prev, visible: false }));
        analyzeImageElement(loaded.image, paletteCount);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('تعذر تحميل الصورة للتحليل.', 'Failed to decode image for color extraction.')
        );
      }
    },
    [analyzeImageElement, paletteCount, t]
  );

  // Support direct Ctrl+V / Cmd+V image paste from clipboard
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            const ext = blob.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
            const pastedFile = new File([blob], `clipboard-palette.${ext}`, { type: blob.type });
            void handleFilesSelected([pastedFile]);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handleFilesSelected]);

  const loadSampleImage = useCallback(
    async (sample: (typeof SAMPLE_COLOR_IMAGES)[number]) => {
      setErrorMsg(null);
      try {
        if (currentObjectUrlRef.current) {
          URL.revokeObjectURL(currentObjectUrlRef.current);
          currentObjectUrlRef.current = null;
        }
        const img = await loadImageFromSrc(sample.src);
        imageRef.current = img;
        setImageName(sample.name);
        setPickedSwatches([]);
        setHoverColor(null);
        setLoupeState((prev) => ({ ...prev, visible: false }));
        analyzeImageElement(img, paletteCount);
      } catch {
        setErrorMsg(t('تعذر تحميل صورة العينة.', 'Failed to load sample image.'));
      }
    },
    [analyzeImageElement, paletteCount, t]
  );

  const inspectClientPoint = useCallback(
    (clientX: number, clientY: number): { color: ExtractedColorSwatch | null; x: number; y: number; left: number; top: number } | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const relX = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const relY = Math.max(0, Math.min(rect.height, clientY - rect.top));
      const x = Math.max(0, Math.min(canvas.width - 1, Math.floor((relX / rect.width) * canvas.width)));
      const y = Math.max(0, Math.min(canvas.height - 1, Math.floor((relY / rect.height) * canvas.height)));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      const px = ctx.getImageData(x, y, 1, 1).data;
      const color = px[3] < 8 ? null : buildColorSwatch(px[0], px[1], px[2], 0);
      return { color, x, y, left: relX, top: relY };
    },
    []
  );

  // Render crisp 11x11 zoomed pixel grid inside the Magnifier Loupe
  useEffect(() => {
    if (!loupeState.visible) return;
    const srcCanvas = canvasRef.current;
    const loupeCanvas = loupeCanvasRef.current;
    if (!srcCanvas || !loupeCanvas) return;
    const lCtx = loupeCanvas.getContext('2d');
    if (!lCtx) return;

    const sampleSize = 11; // odd number so exact pixel sits in center
    const half = Math.floor(sampleSize / 2);
    const cell = loupeCanvas.width / sampleSize;

    lCtx.imageSmoothingEnabled = false;
    lCtx.clearRect(0, 0, loupeCanvas.width, loupeCanvas.height);

    // Checkerboard background for transparent pixels
    for (let gy = 0; gy < sampleSize; gy++) {
      for (let gx = 0; gx < sampleSize; gx++) {
        lCtx.fillStyle = (gx + gy) % 2 === 0 ? '#1f2937' : '#374151';
        lCtx.fillRect(gx * cell, gy * cell, cell, cell);
      }
    }

    const sx = loupeState.x - half;
    const sy = loupeState.y - half;
    lCtx.drawImage(
      srcCanvas,
      sx,
      sy,
      sampleSize,
      sampleSize,
      0,
      0,
      loupeCanvas.width,
      loupeCanvas.height
    );

    // Subtle pixel grid
    lCtx.strokeStyle = 'rgba(255,255,255,0.16)';
    lCtx.lineWidth = 0.75;
    for (let i = 1; i < sampleSize; i++) {
      const pos = Math.round(i * cell) + 0.5;
      lCtx.beginPath();
      lCtx.moveTo(pos, 0);
      lCtx.lineTo(pos, loupeCanvas.height);
      lCtx.stroke();
      lCtx.beginPath();
      lCtx.moveTo(0, pos);
      lCtx.lineTo(loupeCanvas.width, pos);
      lCtx.stroke();
    }

    // Center crosshair box
    const cx = half * cell;
    const cy = half * cell;
    lCtx.strokeStyle = '#000000';
    lCtx.lineWidth = 2.5;
    lCtx.strokeRect(cx + 0.5, cy + 0.5, cell - 1, cell - 1);
    lCtx.strokeStyle = '#FFFFFF';
    lCtx.lineWidth = 1.25;
    lCtx.strokeRect(cx + 0.5, cy + 0.5, cell - 1, cell - 1);
  }, [loupeState]);

  const commitPickedSwatch = useCallback(
    (swatch: ExtractedColorSwatch | null) => {
      if (!swatch) return;
      setPickedSwatches((prev) => {
        if (prev.some((s) => s.hex === swatch.hex)) return prev;
        return [swatch, ...prev].slice(0, 12);
      });
      copyText(swatch.hex, `pick-${swatch.hex}`);
    },
    [copyText]
  );

  const handlePointerInspect = useCallback(
    (clientX: number, clientY: number) => {
      const hit = inspectClientPoint(clientX, clientY);
      if (!hit) return;
      setHoverColor(hit.color);
      setLoupeState({
        visible: true,
        x: hit.x,
        y: hit.y,
        clientLeft: hit.left,
        clientTop: hit.top,
        color: hit.color,
      });
    },
    [inspectClientPoint]
  );

  const handleCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const hit = inspectClientPoint(e.clientX, e.clientY);
      commitPickedSwatch(hit?.color ?? null);
    },
    [commitPickedSwatch, inspectClientPoint]
  );

  const handleTouchInspect = useCallback(
    (e: React.TouchEvent<HTMLCanvasElement>, shouldPick = false) => {
      const touch = e.touches[0] ?? e.changedTouches[0];
      if (!touch) return;
      const hit = inspectClientPoint(touch.clientX, touch.clientY);
      if (!hit) return;
      setHoverColor(hit.color);
      setLoupeState({
        visible: true,
        x: hit.x,
        y: hit.y,
        clientLeft: hit.left,
        clientTop: hit.top,
        color: hit.color,
      });
      if (shouldPick) {
        commitPickedSwatch(hit.color);
      }
    },
    [commitPickedSwatch, inspectClientPoint]
  );

  const exportPngPaletteCard = useCallback(() => {
    if (swatches.length === 0) return;
    const width = Math.max(720, swatches.length * 140 + 48);
    const height = 260;
    const card = document.createElement('canvas');
    card.width = width;
    card.height = height;
    const ctx = card.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(imageName || 'Color Palette', 24, 38);

    const cardW = (width - 48 - (swatches.length - 1) * 12) / swatches.length;
    swatches.forEach((swatch, i) => {
      const x = 24 + i * (cardW + 12);
      ctx.fillStyle = swatch.hex;
      ctx.fillRect(x, 62, cardW, 128);
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(swatch.hex, x, 214);
      ctx.fillStyle = '#6B7280';
      ctx.font = '12px sans-serif';
      ctx.fillText(`${swatch.percentage}%`, x, 234);
    });

    card.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'extracted-color-palette.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  }, [imageName, swatches]);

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
          <Palette className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('استخراج لوحة الألوان وقطارة البكسل', 'Extract Color Palette & Interactive Eyedropper')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'حلّل أي صورة أو شعار (أو الصقها مباشرة عبر Ctrl+V) لاستخراج أبرز الألوان السائدة ونسبها وفحص التباين مع قطارة ألوان وعدسة مكبرة تفاعلية وتصدير CSS/Tailwind/SVG/PNG.',
            'Analyze any photo or logo (or paste directly with Ctrl+V) locally using Median-Cut quantization, a live magnifying-loupe eyedropper, WCAG contrast scoring, and instant CSS/Tailwind/SVG/PNG export.'
          )}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <UploadSourceMenu
            size="lg"
            primaryLabelAr="اختر صورة لاستخراج ألوانها"
            primaryLabelEn="Choose Image to Analyze"
            onFilesSelected={(files) => void handleFilesSelected(files)}
            onError={(msg) => setErrorMsg(msg)}
          />
          {SAMPLE_COLOR_IMAGES.map((sample) => (
            <button
              key={sample.name}
              type="button"
              onClick={() => void loadSampleImage(sample)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
              <span>{t(sample.labelAr, sample.labelEn)}</span>
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-400">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Workspace Grid (Canvas stays mounted for ref stability) */}
      <div className={imageDims ? 'grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start' : 'hidden'}>
        {/* Interactive Canvas + Eyedropper */}
        <div className="space-y-4 lg:sticky lg:top-[72px] lg:col-span-5 lg:self-start">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                <Pipette className="h-4 w-4 text-[var(--accent-text)]" />
                <span>{t('انقر على أي نقطة لالتقاط لونها', 'Click any pixel to pick color')}</span>
              </div>
              {hoverColor && (
                <div className="flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1 text-xs font-mono-tabular">
                  <span
                    className="inline-block h-3.5 w-3.5 rounded border border-white/20"
                    style={{ backgroundColor: hoverColor.hex }}
                  />
                  <span className="font-bold text-[var(--text-primary)]">{hoverColor.hex}</span>
                </div>
              )}
            </div>

            <div className="relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]">
              <canvas
                ref={canvasRef}
                onMouseMove={(e) => handlePointerInspect(e.clientX, e.clientY)}
                onMouseLeave={() => {
                  setHoverColor(null);
                  setLoupeState((prev) => ({ ...prev, visible: false }));
                }}
                onTouchStart={(e) => handleTouchInspect(e, false)}
                onTouchMove={(e) => handleTouchInspect(e, false)}
                onTouchEnd={(e) => {
                  handleTouchInspect(e, true);
                  setLoupeState((prev) => ({ ...prev, visible: false }));
                }}
                onClick={handleCanvasClick}
                className="w-full cursor-crosshair touch-none object-contain max-h-[380px]"
              />

              {loupeState.visible && (
                <div
                  className="pointer-events-none absolute z-20 flex flex-col items-center rounded-xl border-2 border-white/90 bg-slate-950/90 p-1.5 shadow-2xl"
                  style={{
                    left: `${Math.max(8, loupeState.clientLeft - 54)}px`,
                    top: `${loupeState.clientTop > 136 ? loupeState.clientTop - 134 : loupeState.clientTop + 18}px`,
                  }}
                >
                  <canvas
                    ref={loupeCanvasRef}
                    width={99}
                    height={99}
                    className="h-[99px] w-[99px] rounded-lg border border-white/25"
                  />
                  {loupeState.color && (
                    <div className="mt-1 flex items-center gap-1.5 px-1 font-mono-tabular text-[10px] font-bold text-white">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm border border-white/40"
                        style={{ backgroundColor: loupeState.color.hex }}
                      />
                      <span>{loupeState.color.hex}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {imageDims && (
              <p className="mt-2.5 text-xs text-[var(--text-secondary)] font-mono-tabular">
                {imageName} · {imageDims.w}×{imageDims.h} px
              </p>
            )}
          </div>

          {/* Picked Eyedropper Swatches */}
          {pickedSwatches.length > 0 && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-bold text-[var(--text-primary)]">
                  {t(`الألوان الملتقطة بالقطارة (${pickedSwatches.length})`, `Picked Pixel Swatches (${pickedSwatches.length})`)}
                </h3>
                <button
                  type="button"
                  onClick={() => setPickedSwatches([])}
                  className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t('مسح', 'Clear')}</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {pickedSwatches.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => copyText(swatch.hex, `picked-${swatch.hex}`)}
                    className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2 text-start hover:border-[var(--btn-primary)]"
                  >
                    <span
                      className="h-7 w-7 shrink-0 rounded-md border border-white/15"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <div className="min-w-0">
                      <p className="font-mono-tabular text-xs font-bold text-[var(--text-primary)]">
                        {copiedKey === `picked-${swatch.hex}` ? t('نُسخ!', 'Copied!') : swatch.hex}
                      </p>
                      <p className="truncate font-mono-tabular text-[10px] text-[var(--text-secondary)]">
                        {swatch.rgbString}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Dominant Swatches + Developer Exports */}
        <div className="space-y-5 lg:col-span-7">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {t('لوحة الألوان السائدة المستخرجة', 'Dominant Extracted Color Palette')}
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {t('اضغط على أي كود لنسخه فوراً إلى الحافظة', 'Click any color format below to copy directly')}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                {[4, 6, 8, 10, 12].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setPaletteCount(count)}
                    className={`min-h-[34px] rounded-lg px-2.5 py-1 font-mono-tabular text-xs font-bold transition-colors ${
                      paletteCount === count
                        ? 'bg-[var(--btn-primary)] text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>

            {/* Proportional Palette Bar */}
            {swatches.length > 0 && (
              <div className="mt-4 flex h-12 overflow-hidden rounded-xl border border-[var(--border-subtle)]">
                {swatches.map((s) => (
                  <button
                    key={s.hex}
                    type="button"
                    title={`${s.hex} (${s.percentage}%)`}
                    onClick={() => copyText(s.hex, `bar-${s.hex}`)}
                    className="h-full transition-all hover:opacity-90"
                    style={{ backgroundColor: s.hex, width: `${Math.max(4, s.percentage)}%` }}
                  />
                ))}
              </div>
            )}

            {/* Swatch Cards */}
            <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {swatches.map((swatch, idx) => (
                <div
                  key={swatch.hex}
                  className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]"
                >
                  <div
                    className="flex h-20 items-end justify-between px-3.5 py-2.5"
                    style={{ backgroundColor: swatch.hex, color: swatch.recommendedTextColor }}
                  >
                    <span className="font-mono-tabular text-base font-bold">{swatch.hex}</span>
                    <span className="font-mono-tabular text-xs font-semibold opacity-90">
                      #{idx + 1} · {swatch.percentage}%
                    </span>
                  </div>

                  <div className="space-y-1.5 p-3 text-xs">
                    {[
                      { label: 'HEX', val: swatch.hex },
                      { label: 'RGB', val: swatch.rgbString },
                      { label: 'HSL', val: swatch.hslString },
                      { label: 'CMYK', val: swatch.cmykString },
                    ].map((row) => {
                      const key = `${swatch.hex}-${row.label}`;
                      const isCopied = copiedKey === key;
                      return (
                        <button
                          key={row.label}
                          type="button"
                          onClick={() => copyText(row.val, key)}
                          className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-start hover:bg-[var(--bg-elevated)]"
                        >
                          <span className="font-semibold text-[var(--text-secondary)]">{row.label}</span>
                          <span className="flex items-center gap-1.5 font-mono-tabular text-[var(--text-primary)]">
                            <span>{row.val}</span>
                            {isCopied ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3 w-3 text-[var(--text-secondary)]" />
                            )}
                          </span>
                        </button>
                      );
                    })}

                    <div className="mt-2 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-secondary)] font-mono-tabular">
                      <span>{t('تباين أبيض / أسود:', 'WCAG W / B:')}</span>
                      <span>
                        {swatch.contrastWithWhite}:1 / {swatch.contrastWithBlack}:1
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Export & Developer Format Actions */}
            {swatches.length > 0 && (
              <div className="mt-6 border-t border-[var(--border-subtle)] pt-4">
                <p className="mb-3 text-xs font-bold text-[var(--text-primary)]">
                  {t('تصدير ونسخ لوحة الألوان للمطورين والمصممين', 'Export Palette for Developers & Designers')}
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => copyText(formatPaletteAsCssVariables(swatches), 'export-css')}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <Code2 className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    <span>{copiedKey === 'export-css' ? t('تم نسخ CSS!', 'CSS Copied!') : t('نسخ متغيرات CSS', 'Copy CSS Variables')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => copyText(formatPaletteAsTailwindConfig(swatches), 'export-tw')}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <Code2 className="h-3.5 w-3.5 text-sky-400" />
                    <span>{copiedKey === 'export-tw' ? t('تم نسخ Tailwind!', 'Tailwind Copied!') : t('نسخ ألوان Tailwind', 'Copy Tailwind Config')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerTextDownload(formatPaletteAsJson(swatches), 'application/json', 'color-palette.json')}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <FileJson2 className="h-3.5 w-3.5 text-amber-400" />
                    <span>{t('تنزيل JSON', 'Download JSON')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      triggerTextDownload(
                        buildPaletteSvgCard(swatches, imageName || 'Extracted Color Palette'),
                        'image/svg+xml',
                        'color-palette-card.svg'
                      )
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-500" />
                    <span>{t('تنزيل بطاقة SVG', 'Download SVG Card')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={exportPngPaletteCard}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg brand-gradient px-4 py-1.5 text-xs font-bold text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t('تنزيل بطاقة PNG', 'Download PNG Card')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
