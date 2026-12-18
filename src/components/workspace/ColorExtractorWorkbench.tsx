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
  const imageRef = useRef<HTMLImageElement | null>(null);
  const currentObjectUrlRef = useRef<string | null>(null);

  const [imageName, setImageName] = useState<string>('');
  const [imageDims, setImageDims] = useState<{ w: number; h: number } | null>(null);
  const [paletteCount, setPaletteCount] = useState<number>(6);
  const [swatches, setSwatches] = useState<ExtractedColorSwatch[]>([]);
  const [pickedSwatches, setPickedSwatches] = useState<ExtractedColorSwatch[]>([]);
  const [hoverColor, setHoverColor] = useState<ExtractedColorSwatch | null>(null);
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
        setImageName(file.name);
        setPickedSwatches([]);
        setHoverColor(null);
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
        analyzeImageElement(img, paletteCount);
      } catch {
        setErrorMsg(t('تعذر تحميل صورة العينة.', 'Failed to load sample image.'));
      }
    },
    [analyzeImageElement, paletteCount, t]
  );

  const readPixelAtPointer = useCallback((e: React.MouseEvent<HTMLCanvasElement>): ExtractedColorSwatch | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.max(0, Math.min(canvas.width - 1, Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width)));
    const y = Math.max(0, Math.min(canvas.height - 1, Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height)));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    const px = ctx.getImageData(x, y, 1, 1).data;
    if (px[3] < 8) return null;
    return buildColorSwatch(px[0], px[1], px[2], 0);
  }, []);

  const handleCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const swatch = readPixelAtPointer(e);
      if (!swatch) return;
      setPickedSwatches((prev) => {
        if (prev.some((s) => s.hex === swatch.hex)) return prev;
        return [swatch, ...prev].slice(0, 12);
      });
      copyText(swatch.hex, `pick-${swatch.hex}`);
    },
    [copyText, readPixelAtPointer]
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
            'حلّل أي صورة أو شعار لاستخراج أبرز الألوان السائدة ونسبها وفحص التباين مع قطارة ألوان تفاعلية بدقة البكسل وتصدير CSS/Tailwind/SVG.',
            'Analyze any photo or logo locally using Median-Cut quantization, live pixel-accurate eyedropper picking, WCAG contrast scoring, and instant CSS/Tailwind/SVG export.'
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
      <div className={imageDims ? 'grid grid-cols-1 gap-6 lg:grid-cols-12' : 'hidden'}>
        {/* Interactive Canvas + Eyedropper */}
        <div className="space-y-4 lg:col-span-5">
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

            <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]">
              <canvas
                ref={canvasRef}
                onMouseMove={(e) => setHoverColor(readPixelAtPointer(e))}
                onMouseLeave={() => setHoverColor(null)}
                onClick={handleCanvasClick}
                className="w-full cursor-crosshair object-contain max-h-[380px]"
              />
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
