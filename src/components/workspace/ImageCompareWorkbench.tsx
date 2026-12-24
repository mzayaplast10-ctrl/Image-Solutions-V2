import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  GitCompare,
  Hand,
  ImagePlus,
  MoveHorizontal,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes, loadImageFromFile, loadImageFromSrc } from '../../lib/imageEngine.ts';
import {
  computeImageComparisonMetrics,
  computeRgbaDiffStats,
  computeSplitPercent,
  detectImageFormatLabel,
  type CompareOrientation,
  type ComparedImageMeta,
  type RgbaDiffResult,
} from '../../lib/imageCompareEngine.ts';
import { UploadSourceMenu } from '../upload/UploadSourceMenu.tsx';

interface LoadedSlot {
  src: string;
  objectUrl: string | null;
  image: HTMLImageElement;
  meta: ComparedImageMeta;
}

function sampleRgbaBuffer(img: HTMLImageElement, maxEdge = 256): Uint8ClampedArray | null {
  const natW = img.naturalWidth || 1;
  const natH = img.naturalHeight || 1;
  const scale = Math.min(1, maxEdge / Math.max(natW, natH));
  const w = Math.max(8, Math.round(natW * scale));
  const h = Math.max(8, Math.round(natH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h).data;
}

export function ImageCompareWorkbench() {
  const { t } = useApp();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingSplitRef = useRef(false);
  const panningRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });
  const slotARef = useRef<LoadedSlot | null>(null);
  const slotBRef = useRef<LoadedSlot | null>(null);

  const [slotA, setSlotA] = useState<LoadedSlot | null>(null);
  const [slotB, setSlotB] = useState<LoadedSlot | null>(null);
  const [orientation, setOrientation] = useState<CompareOrientation>('horizontal');
  const [splitPercent, setSplitPercent] = useState(50);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [stageDragMode, setStageDragMode] = useState<'split' | 'pan'>('split');
  const [diffStats, setDiffStats] = useState<RgbaDiffResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  slotARef.current = slotA;
  slotBRef.current = slotB;

  useEffect(() => {
    return () => {
      if (slotARef.current?.objectUrl) URL.revokeObjectURL(slotARef.current.objectUrl);
      if (slotBRef.current?.objectUrl) URL.revokeObjectURL(slotBRef.current.objectUrl);
    };
  }, []);

  useEffect(() => {
    if (!slotA || !slotB) {
      setDiffStats(null);
      return;
    }
    const bufA = sampleRgbaBuffer(slotA.image);
    const bufB = sampleRgbaBuffer(slotB.image);
    if (bufA && bufB && bufA.length === bufB.length) {
      setDiffStats(computeRgbaDiffStats(bufA, bufB));
    } else if (bufA && bufB) {
      // Normalize slotB onto slotA's sampled dimensions for comparison
      const w = Math.max(8, Math.round((slotA.meta.width || 1) * Math.min(1, 256 / Math.max(slotA.meta.width, slotA.meta.height))));
      const h = Math.max(8, Math.round((slotA.meta.height || 1) * Math.min(1, 256 / Math.max(slotA.meta.width, slotA.meta.height))));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(slotB.image, 0, 0, w, h);
        const scaledB = ctx.getImageData(0, 0, w, h).data;
        setDiffStats(computeRgbaDiffStats(bufA, scaledB));
      } else {
        setDiffStats(null);
      }
    }
  }, [slotA, slotB]);

  const assignSlotFromFile = useCallback(
    async (target: 'A' | 'B', files: File[]) => {
      const file = files[0];
      if (!file) return;
      setErrorMsg(null);
      try {
        const loaded = await loadImageFromFile(file);
        const nextSlot: LoadedSlot = {
          src: loaded.objectUrl,
          objectUrl: loaded.objectUrl,
          image: loaded.image,
          meta: {
            name: file.name,
            mimeType: file.type || 'image/*',
            formatLabel: detectImageFormatLabel(file.type, file.name),
            fileSizeBytes: file.size,
            width: loaded.image.naturalWidth || 0,
            height: loaded.image.naturalHeight || 0,
          },
        };
        if (target === 'A') {
          if (slotARef.current?.objectUrl) URL.revokeObjectURL(slotARef.current.objectUrl);
          setSlotA(nextSlot);
        } else {
          if (slotBRef.current?.objectUrl) URL.revokeObjectURL(slotBRef.current.objectUrl);
          setSlotB(nextSlot);
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('تعذر قراءة ملف الصورة.', 'Failed to decode selected image.')
        );
      }
    },
    [t]
  );

  const loadComparisonSample = useCallback(async () => {
    setErrorMsg(null);
    try {
      const sampleUrl = '/src/assets/images/sample_product_studio_1797357890560.jpg';
      const [resp, origImg] = await Promise.all([fetch(sampleUrl), loadImageFromSrc(sampleUrl)]);
      const origBlob = await resp.blob();

      // Create a locally compressed + warmer grade After image for realistic comparison
      const w = origImg.naturalWidth || 800;
      const h = origImg.naturalHeight || 600;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.filter = 'contrast(1.16) saturate(1.22) brightness(1.04)';
      ctx.drawImage(origImg, 0, 0, w, h);

      const compressedBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Blob encode failed'))),
          'image/webp',
          0.74
        );
      });

      const urlA = URL.createObjectURL(origBlob);
      const urlB = URL.createObjectURL(compressedBlob);
      const [imgA, imgB] = await Promise.all([loadImageFromSrc(urlA), loadImageFromSrc(urlB)]);

      if (slotARef.current?.objectUrl) URL.revokeObjectURL(slotARef.current.objectUrl);
      if (slotBRef.current?.objectUrl) URL.revokeObjectURL(slotBRef.current.objectUrl);

      setSlotA({
        src: urlA,
        objectUrl: urlA,
        image: imgA,
        meta: {
          name: 'studio-original.jpg',
          mimeType: origBlob.type || 'image/jpeg',
          formatLabel: 'JPG',
          fileSizeBytes: origBlob.size,
          width: imgA.naturalWidth,
          height: imgA.naturalHeight,
        },
      });
      setSlotB({
        src: urlB,
        objectUrl: urlB,
        image: imgB,
        meta: {
          name: 'studio-optimized.webp',
          mimeType: 'image/webp',
          formatLabel: 'WebP',
          fileSizeBytes: compressedBlob.size,
          width: imgB.naturalWidth,
          height: imgB.naturalHeight,
        },
      });
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setSplitPercent(50);
    } catch {
      setErrorMsg(t('تعذر تحميل عينة المقارنة.', 'Failed to load sample comparison pair.'));
    }
  }, [t]);

  const swapImages = useCallback(() => {
    setSlotA(slotB);
    setSlotB(slotA);
  }, [slotA, slotB]);

  const updateSplitFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (orientation === 'horizontal') {
        setSplitPercent(computeSplitPercent(clientX, rect.left, rect.width));
      } else {
        setSplitPercent(computeSplitPercent(clientY, rect.top, rect.height));
      }
    },
    [orientation]
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (draggingSplitRef.current) {
        updateSplitFromPointer(e.clientX, e.clientY);
      } else if (panningRef.current.active) {
        const dx = e.clientX - panningRef.current.startX;
        const dy = e.clientY - panningRef.current.startY;
        setPan({
          x: panningRef.current.origX + dx,
          y: panningRef.current.origY + dy,
        });
      }
    };
    const onUp = () => {
      draggingSplitRef.current = false;
      panningRef.current.active = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [updateSplitFromPointer]);

  const metrics = useMemo(() => {
    if (!slotA || !slotB) return null;
    return computeImageComparisonMetrics(slotA.meta, slotB.meta);
  }, [slotA, slotB]);

  const bothReady = Boolean(slotA && slotB);

  return (
    <div className="space-y-6">
      {/* Dual Upload Slots */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
              <GitCompare className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {t('ارفع صورتين للمقارنة المباشرة (قبل وبعد)', 'Upload Two Images to Compare (Before & After)')}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {t(
                  'مقارنة تفاعلية أفقيًا أو عموديًا مع تكبير حتى 400% وجدول فروقات الحجم والأبعاد محليًا.',
                  'Interactive horizontal/vertical split slider with up to 400% zoom and technical byte/dimension table.'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadComparisonSample()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
              <span>{t('تحميل عينة مقارنة جاهزة', 'Load Sample Comparison')}</span>
            </button>
            {bothReady && (
              <button
                type="button"
                onClick={swapImages}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>{t('تبديل الصورتين', 'Swap A ↔ B')}</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Slot A: Before */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void assignSlotFromFile('A', Array.from(e.dataTransfer.files || []));
            }}
            className="flex flex-col justify-between rounded-xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                {t('1. الصورة الأولى (الأصلية / قبل)', '1. Image A (Original / Before)')}
              </span>
              {slotA && (
                <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                  {slotA.meta.formatLabel} · {formatBytes(slotA.meta.fileSizeBytes)}
                </span>
              )}
            </div>

            {slotA ? (
              <div className="mt-3 flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                <img
                  src={slotA.src}
                  alt={slotA.meta.name}
                  className="h-14 w-14 shrink-0 rounded-md object-cover bg-[var(--bg-page)]"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-[var(--text-primary)]">{slotA.meta.name}</p>
                  <p className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                    {slotA.meta.width}×{slotA.meta.height} px · {formatBytes(slotA.meta.fileSizeBytes)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="my-4 flex flex-col items-center text-center text-xs text-[var(--text-secondary)]">
                <ImagePlus className="mb-1.5 h-6 w-6 text-[var(--accent-text)]" />
                <span>{t('اسحب الصورة الأولى هنا أو اخترها', 'Drop Image A here or browse')}</span>
              </div>
            )}

            <div className="mt-3">
              <UploadSourceMenu
                size="md"
                primaryLabelAr={slotA ? 'تغيير الصورة الأولى' : 'اختيار الصورة الأولى'}
                primaryLabelEn={slotA ? 'Replace Image A' : 'Choose Image A'}
                onFilesSelected={(files) => void assignSlotFromFile('A', files)}
                onError={(msg) => setErrorMsg(msg)}
              />
            </div>
          </div>

          {/* Slot B: After */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void assignSlotFromFile('B', Array.from(e.dataTransfer.files || []));
            }}
            className="flex flex-col justify-between rounded-xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--accent-text)]">
                {t('2. الصورة الثانية (المعدّلة / بعد)', '2. Image B (Edited / After)')}
              </span>
              {slotB && (
                <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                  {slotB.meta.formatLabel} · {formatBytes(slotB.meta.fileSizeBytes)}
                </span>
              )}
            </div>

            {slotB ? (
              <div className="mt-3 flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                <img
                  src={slotB.src}
                  alt={slotB.meta.name}
                  className="h-14 w-14 shrink-0 rounded-md object-cover bg-[var(--bg-page)]"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-[var(--text-primary)]">{slotB.meta.name}</p>
                  <p className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                    {slotB.meta.width}×{slotB.meta.height} px · {formatBytes(slotB.meta.fileSizeBytes)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="my-4 flex flex-col items-center text-center text-xs text-[var(--text-secondary)]">
                <ImagePlus className="mb-1.5 h-6 w-6 text-[var(--accent-text)]" />
                <span>{t('اسحب الصورة الثانية هنا أو اخترها', 'Drop Image B here or browse')}</span>
              </div>
            )}

            <div className="mt-3">
              <UploadSourceMenu
                size="md"
                primaryLabelAr={slotB ? 'تغيير الصورة الثانية' : 'اختيار الصورة الثانية'}
                primaryLabelEn={slotB ? 'Replace Image B' : 'Choose Image B'}
                onFilesSelected={(files) => void assignSlotFromFile('B', files)}
                onError={(msg) => setErrorMsg(msg)}
              />
            </div>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-400">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Interactive Slider & Technical Table */}
      {bothReady && slotA && slotB && metrics && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-5 xl:sticky xl:top-[72px] xl:col-span-8 xl:self-start">
            {/* Toolbar: Orientation, Zoom, Drag Mode */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)]">
                  <button
                    type="button"
                    onClick={() => setOrientation('horizontal')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold ${
                      orientation === 'horizontal'
                        ? 'bg-[var(--btn-primary)] text-white'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    <span>{t('انقسام أفقي', 'Horizontal Split')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrientation('vertical')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold ${
                      orientation === 'vertical'
                        ? 'bg-[var(--btn-primary)] text-white'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    <ArrowUpDown className="h-3.5 w-3.5" />
                    <span>{t('انقسام عمودي', 'Vertical Split')}</span>
                  </button>
                </div>

                {zoom > 1 && (
                  <div className="inline-flex overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)]">
                    <button
                      type="button"
                      onClick={() => setStageDragMode('split')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold ${
                        stageDragMode === 'split'
                          ? 'bg-[var(--btn-primary)] text-white'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      <MoveHorizontal className="h-3.5 w-3.5" />
                      <span>{t('تحريك الفاصل', 'Move Split')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStageDragMode('pan')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold ${
                        stageDragMode === 'pan'
                          ? 'bg-[var(--btn-primary)] text-white'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      <Hand className="h-3.5 w-3.5" />
                      <span>{t('تحريك العدسة (Pan)', 'Pan View')}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-label={t('تصغير العرض', 'Zoom out')}
                  onClick={() => {
                    const next = Math.max(1, Math.round((zoom - 0.5) * 10) / 10);
                    setZoom(next);
                    if (next === 1) {
                      setPan({ x: 0, y: 0 });
                      setStageDragMode('split');
                    }
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <input
                  type="range"
                  min={100}
                  max={400}
                  step={10}
                  value={Math.round(zoom * 100)}
                  onChange={(e) => {
                    const next = Number(e.target.value) / 100;
                    setZoom(next);
                    if (next === 1) {
                      setPan({ x: 0, y: 0 });
                      setStageDragMode('split');
                    }
                  }}
                  className="w-24 accent-[var(--btn-primary)]"
                />
                <button
                  type="button"
                  aria-label={t('تكبير العرض', 'Zoom in')}
                  onClick={() => setZoom((z) => Math.min(4, Math.round((z + 0.5) * 10) / 10))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono-tabular min-w-[44px] text-center text-xs font-bold text-[var(--accent-text)]">
                  {Math.round(zoom * 100)}%
                </span>

                {(zoom > 1 || pan.x !== 0 || pan.y !== 0 || splitPercent !== 50) && (
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setPan({ x: 0, y: 0 });
                      setSplitPercent(50);
                      setStageDragMode('split');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{t('إعادة ضبط', 'Reset')}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Interactive Stage */}
            <div
              ref={stageRef}
              dir="ltr"
              onPointerDown={(e) => {
                e.preventDefault();
                if (zoom > 1 && stageDragMode === 'pan') {
                  panningRef.current = {
                    active: true,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: pan.x,
                    origY: pan.y,
                  };
                } else {
                  draggingSplitRef.current = true;
                  updateSplitFromPointer(e.clientX, e.clientY);
                }
              }}
              className={`relative mx-auto h-[420px] sm:h-[500px] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] select-none touch-none ${
                zoom > 1 && stageDragMode === 'pan'
                  ? 'cursor-grab active:cursor-grabbing'
                  : orientation === 'horizontal'
                  ? 'cursor-ew-resize'
                  : 'cursor-ns-resize'
              }`}
              style={{
                backgroundImage:
                  'linear-gradient(45deg, rgba(148,163,184,0.12) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.12) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.12) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.12) 75%)',
                backgroundSize: '20px 20px',
                backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
              }}
            >
              {/* Layer B: After */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <img
                  src={slotB.src}
                  alt={slotB.meta.name}
                  draggable={false}
                  style={{
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  }}
                  className="max-h-full max-w-full object-contain transition-transform duration-75"
                />
              </div>

              {/* Layer A: Before (Clipped to splitPercent) */}
              <div
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
                style={{
                  clipPath:
                    orientation === 'horizontal'
                      ? `inset(0 ${100 - splitPercent}% 0 0)`
                      : `inset(0 0 ${100 - splitPercent}% 0)`,
                }}
              >
                <img
                  src={slotA.src}
                  alt={slotA.meta.name}
                  draggable={false}
                  style={{
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  }}
                  className="max-h-full max-w-full object-contain transition-transform duration-75"
                />
              </div>

              {/* Labels */}
              <span className="pointer-events-none absolute top-3 left-3 z-20 rounded bg-black/75 px-2.5 py-1 text-[11px] font-bold text-white shadow">
                {t('قبل:', 'Before:')} {slotA.meta.formatLabel} · {formatBytes(slotA.meta.fileSizeBytes)}
              </span>
              <span
                className={`pointer-events-none absolute z-20 rounded bg-[#C209C1]/90 px-2.5 py-1 text-[11px] font-bold text-white shadow ${
                  orientation === 'horizontal' ? 'top-3 right-3' : 'bottom-3 right-3'
                }`}
              >
                {t('بعد:', 'After:')} {slotB.meta.formatLabel} · {formatBytes(slotB.meta.fileSizeBytes)}
              </span>

              {/* Split Line & Handle */}
              <div
                role="slider"
                tabIndex={0}
                aria-label={t('مؤشر المقارنة بين الصورتين', 'Image comparison split slider')}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(splitPercent)}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  draggingSplitRef.current = true;
                  updateSplitFromPointer(e.clientX, e.clientY);
                }}
                onKeyDown={(e) => {
                  const step = e.shiftKey ? 10 : 2;
                  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSplitPercent((p) => Math.max(0, Math.round((p - step) * 10) / 10));
                  } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSplitPercent((p) => Math.min(100, Math.round((p + step) * 10) / 10));
                  }
                }}
                style={
                  orientation === 'horizontal'
                    ? { left: `${splitPercent}%`, top: 0, bottom: 0 }
                    : { top: `${splitPercent}%`, left: 0, right: 0 }
                }
                className={`absolute z-30 focus:outline-none ${
                  orientation === 'horizontal'
                    ? '-translate-x-1/2 cursor-ew-resize'
                    : '-translate-y-1/2 cursor-ns-resize'
                }`}
              >
                <div
                  className={
                    orientation === 'horizontal'
                      ? 'mx-auto h-full w-0.5 bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.55),0_0_12px_rgba(255,71,255,0.85)]'
                      : 'my-auto h-0.5 w-full bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.55),0_0_12px_rgba(255,71,255,0.85)]'
                  }
                />
                <div className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#C209C1] text-white shadow-[0_4px_16px_rgba(0,0,0,0.45)] transition-transform hover:scale-110">
                  {orientation === 'horizontal' ? (
                    <>
                      <ChevronLeft className="h-4 w-4 -me-0.5" />
                      <ChevronRight className="h-4 w-4 -ms-0.5" />
                    </>
                  ) : (
                    <div className="flex flex-col items-center">
                      <ChevronUp className="h-3.5 w-3.5 -mb-1" />
                      <ChevronDown className="h-3.5 w-3.5 -mt-1" />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Split Bar */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                {[0, 25, 50, 75, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setSplitPercent(pct)}
                    className={`rounded-md px-2.5 py-1 font-mono-tabular font-semibold ${
                      Math.round(splitPercent) === pct
                        ? 'bg-[var(--btn-primary)] text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
              <span className="font-mono-tabular text-[var(--text-secondary)]">
                {t('نسبة الانقسام:', 'Split Position:')} <strong className="text-[var(--text-primary)]">{splitPercent}%</strong>
              </span>
            </div>
          </div>

          {/* Technical Comparison Table */}
          <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] xl:col-span-4">
            <div className="border-b border-[var(--border-subtle)] px-5 py-4">
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {t('جدول المقارنة التقنية بين الصورتين', 'Technical Image Comparison Table')}
              </h3>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {t(
                  'مقارنة دقيقة للأبعاد والصيغ وحجم الملف ونسبة الفرق الفعلي المحسوبة محلياً.',
                  'Detailed breakdown of dimensions, formats, file weight savings, and local pixel similarity.'
                )}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-4 py-3 text-start font-bold">{t('المعيار التقني', 'Technical Metric')}</th>
                    <th className="px-4 py-3 text-start font-bold">{t('الصورة الأولى (قبل)', 'Image A (Before)')}</th>
                    <th className="px-4 py-3 text-start font-bold">{t('الصورة الثانية (بعد)', 'Image B (After)')}</th>
                    <th className="px-4 py-3 text-start font-bold">{t('الفرق والنسبة', 'Difference / Delta')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  <tr>
                    <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">{t('اسم الملف', 'File Name')}</td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-[var(--text-secondary)]">{slotA.meta.name}</td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-[var(--text-secondary)]">{slotB.meta.name}</td>
                    <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">—</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">{t('الصيغة (Format)', 'Image Format')}</td>
                    <td className="px-4 py-3 font-mono-tabular font-bold text-[var(--text-primary)]">{slotA.meta.formatLabel}</td>
                    <td className="px-4 py-3 font-mono-tabular font-bold text-[var(--text-primary)]">{slotB.meta.formatLabel}</td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      {metrics.formatChanged ? (
                        <span className="text-[var(--accent-text)]">
                          {slotA.meta.formatLabel} → {slotB.meta.formatLabel}
                        </span>
                      ) : (
                        <span className="text-[var(--text-secondary)]">{t('نفس الصيغة', 'Same format')}</span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">{t('الأبعاد والنسبة', 'Dimensions & Aspect')}</td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-[var(--text-primary)]">
                      {slotA.meta.width} × {slotA.meta.height} px ({metrics.aspectA})
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-[var(--text-primary)]">
                      {slotB.meta.width} × {slotB.meta.height} px ({metrics.aspectB})
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-xs font-bold">
                      {metrics.dimensionsMatch ? (
                        <span className="text-emerald-500">{t('أبعاد متطابقة 100%', 'Exact Match')}</span>
                      ) : (
                        <span className="text-amber-500">
                          {metrics.pixelCountDeltaPercent > 0 ? `+${metrics.pixelCountDeltaPercent}%` : `${metrics.pixelCountDeltaPercent}%`} px
                        </span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">{t('حجم الملف', 'File Size')}</td>
                    <td className="px-4 py-3 font-mono-tabular font-bold text-[var(--text-primary)]">
                      {formatBytes(slotA.meta.fileSizeBytes)}
                    </td>
                    <td className="px-4 py-3 font-mono-tabular font-bold text-[var(--text-primary)]">
                      {formatBytes(slotB.meta.fileSizeBytes)}
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-xs font-bold">
                      {metrics.sizeDeltaBytes < 0 ? (
                        <span className="text-emerald-500">
                          -{formatBytes(Math.abs(metrics.sizeDeltaBytes))} ({metrics.sizeDiffPercent}% · {metrics.compressionRatioText})
                        </span>
                      ) : metrics.sizeDeltaBytes > 0 ? (
                        <span className="text-amber-500">
                          +{formatBytes(metrics.sizeDeltaBytes)} (+{metrics.sizeDiffPercent}%)
                        </span>
                      ) : (
                        <span className="text-[var(--text-secondary)]">{t('متطابق (0%)', 'Identical (0%)')}</span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">{t('إجمالي البكسلات', 'Resolution (MP)')}</td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-[var(--text-secondary)]">{metrics.megapixelsA}</td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-[var(--text-secondary)]">{metrics.megapixelsB}</td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-[var(--text-secondary)]">
                      {metrics.dimensionsMatch
                        ? t('دقة متساوية', 'Equal pixel density')
                        : `${metrics.pixelCountDeltaPercent > 0 ? '+' : ''}${metrics.pixelCountDeltaPercent}%`}
                    </td>
                  </tr>
                  {diffStats && (
                    <tr>
                      <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">
                        {t('نسبة التطابق البصري', 'Visual Pixel Similarity')}
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-xs text-[var(--text-secondary)]">
                        {t('مرجع المقارنة', 'Baseline')}
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-xs font-bold text-emerald-500">
                        {diffStats.similarityPercent}%
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-xs text-[var(--text-secondary)]">
                        {t(
                          `متوسط فرق الألوان: ${diffStats.meanAbsoluteDiffPercent}%`,
                          `Mean channel diff: ${diffStats.meanAbsoluteDiffPercent}%`
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
