import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Pipette,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  buildColorSwatch,
  extractDominantColors,
  formatCmyk,
  formatHsl,
  formatRgb,
  renderPalettePngDataUrl,
  type ColorSwatchInfo,
} from '../../lib/colorDesignEngine.ts';
import { consumeWorkflowHandoff } from '../../lib/workflowHandoff.ts';

const SAMPLE_IMAGES = [
  {
    src: '/src/assets/images/sample_product_studio_1797357890560.jpg',
    ar: 'صورة استوديو منتج',
    en: 'Studio Product Sample',
  },
  {
    src: '/src/assets/images/sample_architecture_photo_1797357888687.jpg',
    ar: 'صورة معمارية',
    en: 'Architecture Sample',
  },
];

const LOUPE_GRID = 11; // 11x11 pixels zoomed
const LOUPE_SIZE = 154; // 14px per pixel

declare global {
  interface Window {
    EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
  }
}

export function ImageColorPickerWorkbench() {
  const { t, theme } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loupeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string>('palette');
  const [imageSize, setImageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const [hoverColor, setHoverColor] = useState<ColorSwatchInfo | null>(null);
  const [hoverPos, setHoverPos] = useState<{ clientX: number; clientY: number; imgX: number; imgY: number; canvasX: number; canvasY: number } | null>(null);
  const [activeColor, setActiveColor] = useState<ColorSwatchInfo>(() =>
    buildColorSwatch({ r: 124, g: 58, b: 237 })
  );
  const [pickedHistory, setPickedHistory] = useState<ColorSwatchInfo[]>([]);
  const [dominantPalette, setDominantPalette] = useState<ColorSwatchInfo[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);

  const drawImageToCanvas = useCallback((img: HTMLImageElement) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    setImageSize({ w: img.naturalWidth, h: img.naturalHeight });
  }, []);

  const loadImageUrl = useCallback(
    (src: string, name = 'image') => {
      setErrorMsg(null);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        imageRef.current = img;
        setImageSrc(src);
        setImageName(name.replace(/\.[^.]+$/, '') || 'palette');
        setHoverPos(null);
        setHoverColor(null);
        setDominantPalette([]);
        window.requestAnimationFrame(() => drawImageToCanvas(img));
      };
      img.onerror = () => {
        setErrorMsg(t('تعذّر تحميل الصورة. يرجى اختيار ملف PNG أو JPG أو WebP صالح.', 'Unable to load image. Please choose a valid PNG, JPG, or WebP file.'));
      };
      img.src = src;
    },
    [drawImageToCanvas, t]
  );

  useEffect(() => {
    if (imageSrc && imageRef.current) {
      drawImageToCanvas(imageRef.current);
    }
  }, [imageSrc, drawImageToCanvas]);

  // Revoke object URLs on change/unmount
  useEffect(() => {
    return () => {
      if (imageSrc && imageSrc.startsWith('blob:')) {
        URL.revokeObjectURL(imageSrc);
      }
    };
  }, [imageSrc]);

  const handleFile = useCallback(
    (file: File | null | undefined) => {
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        setErrorMsg(t('يرجى رفع ملف صورة فقط (PNG / JPG / WebP / GIF).', 'Please upload an image file (PNG / JPG / WebP / GIF).'));
        return;
      }
      const blobUrl = URL.createObjectURL(file);
      loadImageUrl(blobUrl, file.name);
    },
    [loadImageUrl, t]
  );

  useEffect(() => {
    const workflow = consumeWorkflowHandoff('image', 'image-color-picker');
    if (workflow?.files[0]) {
      handleFile(workflow.files[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sampleCanvasAtEvent = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const imgX = Math.max(0, Math.min(canvas.width - 1, Math.floor((event.clientX - rect.left) * scaleX)));
    const imgY = Math.max(0, Math.min(canvas.height - 1, Math.floor((event.clientY - rect.top) * scaleY)));

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    const pixel = ctx.getImageData(imgX, imgY, 1, 1).data;
    const swatch = buildColorSwatch({ r: pixel[0], g: pixel[1], b: pixel[2] });

    // Draw zoomed pixel grid inside loupe canvas
    const loupe = loupeCanvasRef.current;
    if (loupe) {
      const lctx = loupe.getContext('2d');
      if (lctx) {
        lctx.imageSmoothingEnabled = false;
        lctx.clearRect(0, 0, LOUPE_SIZE, LOUPE_SIZE);
        lctx.fillStyle = '#0B0B12';
        lctx.fillRect(0, 0, LOUPE_SIZE, LOUPE_SIZE);

        const half = Math.floor(LOUPE_GRID / 2);
        const cell = LOUPE_SIZE / LOUPE_GRID;
        lctx.drawImage(
          canvas,
          imgX - half,
          imgY - half,
          LOUPE_GRID,
          LOUPE_GRID,
          0,
          0,
          LOUPE_SIZE,
          LOUPE_SIZE
        );

        // Subtle pixel grid lines
        lctx.strokeStyle = 'rgba(255,255,255,0.16)';
        lctx.lineWidth = 1;
        for (let i = 1; i < LOUPE_GRID; i++) {
          const p = i * cell;
          lctx.beginPath();
          lctx.moveTo(p, 0);
          lctx.lineTo(p, LOUPE_SIZE);
          lctx.stroke();
          lctx.beginPath();
          lctx.moveTo(0, p);
          lctx.lineTo(LOUPE_SIZE, p);
          lctx.stroke();
        }

        // Crosshair box on center pixel
        const centerOffset = half * cell;
        lctx.strokeStyle = '#FFFFFF';
        lctx.lineWidth = 2;
        lctx.strokeRect(centerOffset, centerOffset, cell, cell);
        lctx.strokeStyle = '#0F172A';
        lctx.lineWidth = 1;
        lctx.strokeRect(centerOffset - 1, centerOffset - 1, cell + 2, cell + 2);
      }
    }

    return {
      swatch,
      imgX,
      imgY,
      canvasX: event.clientX - rect.left,
      canvasY: event.clientY - rect.top,
      clientX: event.clientX,
      clientY: event.clientY,
    };
  };

  const handleCanvasMove = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const sample = sampleCanvasAtEvent(event);
    if (!sample) return;
    setHoverColor(sample.swatch);
    setHoverPos({
      clientX: sample.clientX,
      clientY: sample.clientY,
      imgX: sample.imgX,
      imgY: sample.imgY,
      canvasX: sample.canvasX,
      canvasY: sample.canvasY,
    });
  };

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const sample = sampleCanvasAtEvent(event);
    if (!sample) return;
    setActiveColor(sample.swatch);
    setPickedHistory((prev) => {
      const filtered = prev.filter((item) => item.hex !== sample.swatch.hex);
      return [sample.swatch, ...filtered].slice(0, 12);
    });
  };

  const handleNativeEyedropper = async () => {
    if (!window.EyeDropper) return;
    try {
      const picker = new window.EyeDropper();
      const result = await picker.open();
      const hex = result.sRGBHex.toUpperCase();
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      const swatch = buildColorSwatch({ r, g, b });
      setActiveColor(swatch);
      setPickedHistory((prev) => [swatch, ...prev.filter((c) => c.hex !== swatch.hex)].slice(0, 12));
    } catch {
      // cancelled by user
    }
  };

  const handleExtractDominant = () => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.width === 0 || canvas.height === 0) return;
    setExtracting(true);
    window.setTimeout(() => {
      try {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const extracted = extractDominantColors(data, 8);
        setDominantPalette(extracted);
        if (extracted.length > 0) {
          setActiveColor(extracted[0]);
        }
      } finally {
        setExtracting(false);
      }
    }, 20);
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportPalettePng = () => {
    const colorsToExport = dominantPalette.length > 0 ? dominantPalette : pickedHistory;
    if (colorsToExport.length === 0) return;
    const dataUrl = renderPalettePngDataUrl(colorsToExport, {
      title: t(`باليتة الألوان — ${imageName}`, `Color Palette — ${imageName}`),
      subtitle: t(
        `تم الاستخراج محلياً داخل المتصفح (${colorsToExport.length} ألوان)`,
        `Extracted locally in browser (${colorsToExport.length} swatches)`
      ),
      isDark: theme === 'dark',
    });
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${imageName}-palette.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const formatRows = [
    { key: 'hex', label: 'HEX', value: activeColor.hex },
    { key: 'rgb', label: 'RGB', value: formatRgb(activeColor.rgb) },
    { key: 'hsl', label: 'HSL', value: formatHsl(activeColor.hsl) },
    { key: 'cmyk', label: 'CMYK', value: formatCmyk(activeColor.cmyk) },
  ];

  const exportableColors = dominantPalette.length > 0 ? dominantPalette : pickedHistory;
  const hasNativeEyeDropper = typeof window !== 'undefined' && Boolean(window.EyeDropper);

  return (
    <div className="space-y-6">
      {/* Top Toolbar & Dropzone */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Interactive Canvas Area */}
        <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6 lg:sticky lg:top-[72px] lg:col-span-8 lg:self-start">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                {t('منطقة الصورة والقطارة التفاعلية', 'Interactive Image & Eyedropper Canvas')}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {t(
                  'مرّر المؤشر لإظهار العدسة المكبرة الدقيقة واضغط على أي بكسل لالتقاط لونه.',
                  'Hover to magnify exact pixels and click anywhere to sample a color.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {hasNativeEyeDropper && (
                <button
                  type="button"
                  onClick={handleNativeEyedropper}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] cursor-pointer"
                >
                  <Pipette className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span>{t('قطارة الشاشة', 'Screen Picker')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                <span>{imageSrc ? t('تغيير الصورة', 'Change Image') : t('رفع صورة', 'Upload Image')}</span>
              </button>
              {imageSrc && (
                <button
                  type="button"
                  onClick={handleExtractDominant}
                  disabled={extracting}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--btn-primary)] bg-[var(--purple-panel)] px-3.5 py-1.5 text-xs font-bold text-[var(--accent-text)] hover:opacity-90 disabled:opacity-60 cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {extracting
                      ? t('جاري الاستخراج...', 'Extracting...')
                      : t('استخراج أبرز 8 ألوان', 'Extract Top 8 Colors')}
                  </span>
                </button>
              )}
              {imageSrc && (
                <button
                  type="button"
                  onClick={() => {
                    setImageSrc(null);
                    setHoverColor(null);
                    setHoverPos(null);
                    setDominantPalette([]);
                  }}
                  aria-label={t('إزالة الصورة', 'Clear image')}
                  className="flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-rose-500/50 hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
            className="hidden"
          />

          {errorMsg && (
            <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-500">
              {errorMsg}
            </p>
          )}

          {!imageSrc ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFile(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`flex min-h-[340px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
                isDragging
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)] hover:border-[var(--btn-primary)]/70'
              }`}
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
                <UploadCloud className="h-7 w-7" />
              </div>
              <p className="mt-4 text-base font-bold text-[var(--text-primary)]">
                {t('اسحب الصورة وأفلتها هنا أو اضغط للاختيار', 'Drag & drop an image here, or click to browse')}
              </p>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                {t('PNG · JPG · WebP · GIF — تتم المعالجة محلياً 100% دون رفع الصورة', 'PNG · JPG · WebP · GIF — 100% local processing, zero uploads')}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2" onClick={(e) => e.stopPropagation()}>
                {SAMPLE_IMAGES.map((sample) => (
                  <button
                    key={sample.src}
                    type="button"
                    onClick={() => loadImageUrl(sample.src, sample.en)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)] cursor-pointer"
                  >
                    {t(`جرّب: ${sample.ar}`, `Try: ${sample.en}`)}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2">
              <div className="relative flex items-center justify-center">
                <canvas
                  ref={canvasRef}
                  onMouseMove={handleCanvasMove}
                  onMouseLeave={() => {
                    setHoverPos(null);
                    setHoverColor(null);
                  }}
                  onClick={handleCanvasClick}
                  className="max-h-[480px] w-auto max-w-full cursor-crosshair rounded-xl object-contain"
                />

                {/* Pixel Magnifier Loupe */}
                {hoverPos && hoverColor && (
                  <div
                    className="pointer-events-none fixed z-50 hidden flex-col items-center gap-1.5 rounded-2xl border-2 border-white/80 bg-[#0B0B12]/92 p-1.5 shadow-2xl md:flex"
                    style={{
                      left: hoverPos.clientX + 24,
                      top: Math.max(12, hoverPos.clientY - LOUPE_SIZE - 44),
                    }}
                  >
                    <canvas
                      ref={loupeCanvasRef}
                      width={LOUPE_SIZE}
                      height={LOUPE_SIZE}
                      className="rounded-xl"
                      style={{ imageRendering: 'pixelated' }}
                    />
                    <div className="flex w-full items-center justify-between gap-2 px-1.5 pb-0.5 text-[11px] font-mono-tabular text-white">
                      <span className="inline-flex items-center gap-1.5 font-bold">
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white/60"
                          style={{ backgroundColor: hoverColor.hex }}
                        />
                        {hoverColor.hex}
                      </span>
                      <span className="text-[10px] text-white/70">
                        {hoverPos.imgX},{hoverPos.imgY}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-2 text-[11px] font-mono-tabular text-[var(--text-secondary)]">
                <span>{imageName}</span>
                <span>{imageSize.w} × {imageSize.h} px</span>
              </div>
            </div>
          )}
        </div>

        {/* Right: Active Sampled Color & Formats */}
        <div className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6 lg:col-span-4">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {t('اللون الملتقط حالياً', 'Selected Color')}
            </h2>
            <div
              className="mt-3 flex h-28 items-end justify-between rounded-2xl border border-white/15 p-4 shadow-inner transition-colors"
              style={{ backgroundColor: activeColor.hex }}
            >
              <span className="rounded-lg bg-black/55 px-2.5 py-1 font-mono-tabular text-sm font-bold text-white backdrop-blur-xs">
                {activeColor.hex}
              </span>
              {activeColor.share > 0 && (
                <span className="rounded-lg bg-black/55 px-2 py-1 font-mono-tabular text-xs font-bold text-white/90 backdrop-blur-xs">
                  {activeColor.share.toFixed(1)}%
                </span>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            {formatRows.map((row) => (
              <div
                key={row.key}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    {row.label}
                  </span>
                  <span dir="ltr" className="block truncate font-mono-tabular text-xs font-bold text-[var(--text-primary)]">
                    {row.value}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(`active-${row.key}`, row.value)}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--btn-primary)] hover:text-[var(--text-primary)] cursor-pointer"
                  aria-label={t(`نسخ كود ${row.label}`, `Copy ${row.label}`)}
                >
                  {copiedKey === `active-${row.key}` ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>

          {pickedHistory.length > 0 && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--text-secondary)]">
                  {t('الألوان الملتقطة بالقطارة', 'Picked Colors')}
                </span>
                <button
                  type="button"
                  onClick={() => setPickedHistory([])}
                  className="text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {t('مسح', 'Clear')}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {pickedHistory.map((item) => (
                  <button
                    key={item.hex}
                    type="button"
                    onClick={() => setActiveColor(item)}
                    title={item.hex}
                    className={`h-8 w-8 rounded-lg border-2 transition-transform hover:scale-110 cursor-pointer ${
                      activeColor.hex === item.hex ? 'border-[var(--btn-primary)] scale-105' : 'border-white/25'
                    }`}
                    style={{ backgroundColor: item.hex }}
                  />
                ))}
              </div>
            </div>
          )}

          {exportableColors.length > 0 && (
            <button
              type="button"
              onClick={handleExportPalettePng}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl brand-gradient px-4 py-2 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>{t('تصدير الألوان كصورة باليتة PNG', 'Export Palette as PNG')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Extracted 8 Dominant Colors Palette */}
      {dominantPalette.length > 0 && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                {t('أبرز 8 ألوان سائدة في الصورة', 'Top 8 Dominant Colors')}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {t('اضغط على أي كود لنسخه فوراً بصيغة HEX أو RGB أو HSL أو CMYK.', 'Click any format chip to copy HEX, RGB, HSL, or CMYK instantly.')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    'all-hex',
                    dominantPalette.map((c) => c.hex).join(', ')
                  )
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] cursor-pointer"
              >
                {copiedKey === 'all-hex' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'all-hex' ? t('تم النسخ!', 'Copied!') : t('نسخ كل HEX', 'Copy All HEX')}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    'all-css',
                    dominantPalette.map((c, idx) => `--palette-${idx + 1}: ${c.hex};`).join('\n')
                  )
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] cursor-pointer"
              >
                {copiedKey === 'all-css' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'all-css' ? t('تم النسخ!', 'Copied!') : t('نسخ CSS Variables', 'Copy CSS Vars')}</span>
              </button>
              <button
                type="button"
                onClick={handleExportPalettePng}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t('تصدير باليتة PNG', 'Export PNG')}</span>
              </button>
            </div>
          </div>

          {/* Proportional Coverage Bar */}
          <div className="mt-4 flex h-5 w-full overflow-hidden rounded-full border border-[var(--border-subtle)]">
            {dominantPalette.map((c) => (
              <button
                key={c.hex}
                type="button"
                onClick={() => setActiveColor(c)}
                title={`${c.hex} (${c.share.toFixed(1)}%)`}
                style={{ width: `${Math.max(4, c.share)}%`, backgroundColor: c.hex }}
                className="h-full transition-opacity hover:opacity-90 cursor-pointer"
              />
            ))}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {dominantPalette.map((swatch) => (
              <div
                key={swatch.hex}
                className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] transition-colors hover:border-[var(--btn-primary)]"
              >
                <button
                  type="button"
                  onClick={() => setActiveColor(swatch)}
                  className="flex h-20 w-full items-end justify-between p-2.5 cursor-pointer"
                  style={{ backgroundColor: swatch.hex }}
                  aria-label={swatch.hex}
                >
                  <span className="rounded-md bg-black/55 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-white">
                    {swatch.hex}
                  </span>
                  <span className="rounded-md bg-black/55 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-white/90">
                    {swatch.share.toFixed(1)}%
                  </span>
                </button>
                <div className="grid grid-cols-2 gap-1.5 p-2.5 text-[11px] font-mono-tabular">
                  {[
                    { code: 'hex', text: swatch.hex },
                    { code: 'rgb', text: formatRgb(swatch.rgb) },
                    { code: 'hsl', text: formatHsl(swatch.hsl) },
                    { code: 'cmyk', text: formatCmyk(swatch.cmyk) },
                  ].map((fmt) => {
                    const copyId = `${swatch.hex}-${fmt.code}`;
                    return (
                      <button
                        key={fmt.code}
                        type="button"
                        onClick={() => handleCopy(copyId, fmt.text)}
                        className="inline-flex items-center justify-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-1 text-[10px] font-bold uppercase text-[var(--text-primary)] hover:border-[var(--btn-primary)] cursor-pointer"
                      >
                        {copiedKey === copyId ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <Copy className="h-2.5 w-2.5 text-[var(--text-secondary)]" />
                        )}
                        <span>{fmt.code}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
