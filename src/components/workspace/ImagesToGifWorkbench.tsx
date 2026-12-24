import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Film,
  Pause,
  Play,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { useHistory } from '../../hooks/useHistory.ts';
import { formatBytes } from '../../lib/imageEngine.ts';
import { HistoryControls } from './HistoryControls.tsx';
import {
  buildGif89aBytes,
  computeGifFrameFitRect,
  msToCentiseconds,
  type GifFitMode,
  type GifFrameInput,
} from '../../lib/gifEncoderEngine.ts';

interface LoadedFrame {
  id: string;
  name: string;
  dataUrl: string;
  img: HTMLImageElement;
}

function buildSampleAnimationFrames(): Array<{ name: string; dataUrl: string }> {
  const frames: Array<{ name: string; dataUrl: string }> = [];
  const palette = ['#4C1D95', '#6D28D9', '#7C3AED', '#9333EA', '#C026D3', '#4F46E5'];
  for (let i = 0; i < 6; i++) {
    const c = document.createElement('canvas');
    c.width = 480;
    c.height = 360;
    const ctx = c.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = palette[i];
    ctx.fillRect(0, 0, 480, 360);

    // Subtle moving circle wave
    const t = (i / 6) * Math.PI * 2;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(240 + Math.cos(t) * 110, 180 + Math.sin(t) * 55, 86, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 54px "Inter", "Cairo", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`0${i + 1}`, 240, 158);

    ctx.font = '700 22px "Inter", "Cairo", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('GIF89a LOCAL FRAME', 240, 224);

    // Progress dots
    for (let d = 0; d < 6; d++) {
      ctx.fillStyle = d === i ? '#FFFFFF' : 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(170 + d * 28, 290, d === i ? 8 : 5, 0, Math.PI * 2);
      ctx.fill();
    }

    frames.push({ name: `frame-${i + 1}.png`, dataUrl: c.toDataURL('image/png') });
  }
  return frames;
}

export function ImagesToGifWorkbench() {
  const { t } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [frames, setFrames] = useState<LoadedFrame[]>([]);
  const initialGifOpts = {
    widthPx: 480,
    heightPx: 360,
    frameDelayMs: 350,
    fitMode: 'cover' as GifFitMode,
    boomerang: false,
    loopCount: 0,
    maxColors: 128,
    bgFill: '#FFFFFF',
  };
  const {
    state: gifOpts,
    set: setGifOpts,
    undo: undoGif,
    redo: redoGif,
    canUndo,
    canRedo,
    historyCount,
    futureCount,
  } = useHistory(initialGifOpts, { maxSteps: 20, debounceMs: 220 });
  const { widthPx, heightPx, frameDelayMs, fitMode, boomerang, loopCount, maxColors, bgFill } = gifOpts;

  const setWidthPx = (v: number) => setGifOpts((p) => ({ ...p, widthPx: v }));
  const setHeightPx = (v: number) => setGifOpts((p) => ({ ...p, heightPx: v }));
  const setFrameDelayMs = (v: number) => setGifOpts((p) => ({ ...p, frameDelayMs: v }));
  const setFitMode = (v: GifFitMode) => setGifOpts((p) => ({ ...p, fitMode: v }), { immediate: true });
  const setBoomerang = (v: boolean) => setGifOpts((p) => ({ ...p, boomerang: v }), { immediate: true });
  const setLoopCount = (v: number) => setGifOpts((p) => ({ ...p, loopCount: v }), { immediate: true });
  const setMaxColors = (v: number) => setGifOpts((p) => ({ ...p, maxColors: v }));
  const setBgFill = (v: string) => setGifOpts((p) => ({ ...p, bgFill: v }));

  const [isPlaying, setIsPlaying] = useState(true);
  const [playIndex, setPlayIndex] = useState(0);

  const [isEncoding, setIsEncoding] = useState(false);
  const [gifUrl, setGifUrl] = useState<string | null>(null);
  const [gifBytes, setGifBytes] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadDataUrl = (name: string, dataUrl: string): Promise<LoadedFrame | null> =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        resolve({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name,
          dataUrl,
          img,
        });
      };
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    });

  const loadSamples = async () => {
    setErrorMsg(null);
    const sampleSpecs = buildSampleAnimationFrames();
    const loaded: LoadedFrame[] = [];
    for (const s of sampleSpecs) {
      const f = await loadDataUrl(s.name, s.dataUrl);
      if (f) loaded.push(f);
    }
    setFrames(loaded);
    setGifUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setGifBytes(0);
    setPlayIndex(0);
  };

  useEffect(() => {
    void loadSamples();
    return () => {
      setGifUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
  }, []);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    const additions: LoadedFrame[] = [];
    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith('image/')) continue;
      const dataUrl = await new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });
      if (dataUrl) {
        const f = await loadDataUrl(file.name, dataUrl);
        if (f) additions.push(f);
      }
    }
    if (additions.length > 0) {
      setFrames((prev) => [...prev, ...additions]);
    }
  };

  // Preview playback loop
  useEffect(() => {
    if (!isPlaying || frames.length <= 1) return;
    const seqLen = boomerang && frames.length > 2 ? frames.length * 2 - 2 : frames.length;
    const id = window.setInterval(() => {
      setPlayIndex((prev) => (prev + 1) % seqLen);
    }, Math.max(40, frameDelayMs));
    return () => window.clearInterval(id);
  }, [isPlaying, frames.length, frameDelayMs, boomerang]);

  const currentPreviewFrame = (() => {
    if (frames.length === 0) return null;
    if (!boomerang || frames.length <= 2) {
      return frames[playIndex % frames.length];
    }
    const seqLen = frames.length * 2 - 2;
    const idx = playIndex % seqLen;
    return idx < frames.length ? frames[idx] : frames[seqLen - idx];
  })();

  const moveFrame = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= frames.length) return;
    setFrames((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const removeFrame = (id: string) => {
    setFrames((prev) => prev.filter((f) => f.id !== id));
    setPlayIndex(0);
  };

  const clearFrames = () => {
    setFrames([]);
    if (gifUrl) URL.revokeObjectURL(gifUrl);
    setGifUrl(null);
    setGifBytes(0);
    setPlayIndex(0);
  };

  const generateGif = async () => {
    if (frames.length === 0) {
      setErrorMsg(t('أضف صورة واحدة على الأقل قبل إنشاء ملف GIF.', 'Add at least one image frame first.'));
      return;
    }
    setIsEncoding(true);
    setErrorMsg(null);
    try {
      // Allow UI spinner paint before encoding
      await new Promise((r) => setTimeout(r, 20));
      const w = Math.max(64, Math.min(960, Math.round(widthPx)));
      const h = Math.max(64, Math.min(960, Math.round(heightPx)));
      const work = document.createElement('canvas');
      work.width = w;
      work.height = h;
      const ctx = work.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas unavailable');

      const delayCs = msToCentiseconds(frameDelayMs);
      const inputs: GifFrameInput[] = frames.map((f) => {
        ctx.fillStyle = bgFill;
        ctx.fillRect(0, 0, w, h);
        const rect = computeGifFrameFitRect(
          f.img.naturalWidth || f.img.width,
          f.img.naturalHeight || f.img.height,
          w,
          h,
          fitMode
        );
        ctx.drawImage(f.img, rect.dx, rect.dy, rect.dw, rect.dh);
        const imgData = ctx.getImageData(0, 0, w, h);
        return {
          rgba: imgData.data,
          width: w,
          height: h,
          delayCs,
        };
      });

      const bytes = buildGif89aBytes(inputs, {
        width: w,
        height: h,
        loopCount,
        boomerang,
        maxColors,
      });

      const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
        type: 'image/gif',
      });
      const url = URL.createObjectURL(blob);
      setGifUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setGifBytes(blob.size);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر إنشاء ملف GIF.', 'Failed to encode GIF.'));
    } finally {
      setIsEncoding(false);
    }
  };

  const handleDownloadGif = () => {
    if (!gifUrl) return;
    const a = document.createElement('a');
    a.href = gifUrl;
    a.download = `animated-${widthPx}x${heightPx}.gif`;
    a.click();
  };

  return (
    <div className="space-y-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg brand-gradient px-4 py-2 text-sm font-semibold text-white cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            <span>{t('إضافة صور (إطارات)', 'Add Image Frames')}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadSamples()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t('إطارات نموذجية', 'Sample Frames')}</span>
          </button>
          {frames.length > 0 && (
            <button
              type="button"
              onClick={clearFrames}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm font-semibold text-rose-500 hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>{t('مسح الكل', 'Clear All')}</span>
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => void handleFiles(e.target.files)}
          />
        </div>

        <span className="font-mono-tabular text-xs font-semibold text-[var(--text-secondary)]">
          {t(`${frames.length} إطار محمّل`, `${frames.length} frames loaded`)}
        </span>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-500">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Live Preview & Export */}
        <div className="flex flex-col gap-4 lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start">
          <div className="relative flex min-h-[280px] flex-col items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-5">
            {gifUrl ? (
              <img
                src={gifUrl}
                alt={t('معاينة GIF النهائية', 'Generated GIF Preview')}
                className="max-h-[340px] w-auto rounded-lg border border-[var(--border-subtle)] shadow-sm"
              />
            ) : currentPreviewFrame ? (
              <img
                src={currentPreviewFrame.dataUrl}
                alt={currentPreviewFrame.name}
                className="max-h-[340px] w-auto rounded-lg border border-[var(--border-subtle)] shadow-sm"
                style={{
                  aspectRatio: `${widthPx} / ${heightPx}`,
                  objectFit: fitMode,
                  backgroundColor: bgFill,
                }}
              />
            ) : (
              <div className="text-center text-sm text-[var(--text-secondary)]">
                <Film className="mx-auto mb-2 h-8 w-8 text-[var(--accent-text)]" />
                <p>{t('أضف صورتين أو أكثر لإنشاء صورة متحركة GIF.', 'Add two or more images to animate a GIF.')}</p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? t('إيقاف المعاينة', 'Pause Preview') : t('تشغيل المعاينة', 'Play Preview')}</span>
            </button>

            <div className="font-mono-tabular text-xs text-[var(--text-secondary)]">
              {gifUrl ? (
                <span className="font-semibold text-emerald-500">
                  {t(`جاهز: ${formatBytes(gifBytes)}`, `Ready: ${formatBytes(gifBytes)}`)}
                </span>
              ) : (
                <span>{`${widthPx}×${heightPx} px · ${frameDelayMs} ms/frame`}</span>
              )}
            </div>
          </div>

          {/* History Controls bar directly below preview */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
            <HistoryControls
              canUndo={canUndo}
              canRedo={canRedo}
              onUndo={undoGif}
              onRedo={redoGif}
              historyCount={historyCount}
              futureCount={futureCount}
              onReset={() => setGifOpts(initialGifOpts, { immediate: true })}
              resetLabelAr="إعادة الضبط"
              resetLabelEn="Reset"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void generateGif()}
              disabled={isEncoding || frames.length === 0}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg brand-gradient px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
            >
              <Film className="h-4 w-4" />
              <span>
                {isEncoding
                  ? t('جارٍ إنشاء GIF محلياً...', 'Encoding GIF locally...')
                  : t('إنشاء ملف GIF المتحرك', 'Generate Animated GIF')}
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadGif}
              disabled={!gifUrl}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[var(--btn-primary)] bg-[var(--bg-page)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-text)] hover:bg-[var(--bg-elevated)] disabled:opacity-45 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>{t('تحميل ملف GIF', 'Download GIF')}</span>
            </button>
          </div>
        </div>

        {/* Settings Panel */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 space-y-3">
            <h3 className="text-xs font-bold text-[var(--text-primary)]">
              {t('إعدادات الأبعاد والحركة', 'Dimensions & Timing')}
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[var(--text-secondary)]">{t('العرض (بكسل)', 'Width (px)')}</label>
                <input
                  type="number"
                  min={64}
                  max={960}
                  step={10}
                  value={widthPx}
                  onChange={(e) => setWidthPx(Number(e.target.value) || 480)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono-tabular text-sm text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--text-secondary)]">{t('الارتفاع (بكسل)', 'Height (px)')}</label>
                <input
                  type="number"
                  min={64}
                  max={960}
                  step={10}
                  value={heightPx}
                  onChange={(e) => setHeightPx(Number(e.target.value) || 360)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono-tabular text-sm text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs text-[var(--text-secondary)]">
                <span>{t('مدة كل إطار (سرعة الحركة)', 'Frame Delay')}</span>
                <span className="font-mono-tabular">{frameDelayMs} ms ({(1000 / Math.max(40, frameDelayMs)).toFixed(1)} FPS)</span>
              </div>
              <input
                type="range"
                min={60}
                max={2000}
                step={20}
                value={frameDelayMs}
                onChange={(e) => setFrameDelayMs(Number(e.target.value))}
                className="mt-1 w-full accent-[var(--btn-primary)]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-[var(--text-secondary)]">
                <span>{t('عدد الألوان (الحجم مقابل الدقة)', 'Color Palette Size')}</span>
                <span className="font-mono-tabular">{maxColors}</span>
              </div>
              <input
                type="range"
                min={32}
                max={256}
                step={32}
                value={maxColors}
                onChange={(e) => setMaxColors(Number(e.target.value))}
                className="mt-1 w-full accent-[var(--btn-primary)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs text-[var(--text-secondary)]">{t('طريقة الملاءمة', 'Fit Mode')}</label>
                <select
                  value={fitMode}
                  onChange={(e) => setFitMode(e.target.value as GifFitMode)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value="cover">{t('ملء الإطار (Cover)', 'Cover / Crop')}</option>
                  <option value="contain">{t('إظهار كامل (Contain)', 'Contain / Pad')}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[var(--text-secondary)]">{t('عدد التكرارات', 'Loop Count')}</label>
                <select
                  value={loopCount}
                  onChange={(e) => setLoopCount(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value={0}>{t('تكرار لا نهائي', 'Infinite Loop')}</option>
                  <option value={1}>{t('مرة واحدة', '1 Loop')}</option>
                  <option value={3}>{t('3 مرات', '3 Loops')}</option>
                  <option value={5}>{t('5 مرات', '5 Loops')}</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={boomerang}
                  onChange={(e) => setBoomerang(e.target.checked)}
                  className="accent-[var(--btn-primary)]"
                />
                <span>{t('تأثير ذهاب وإياب (Boomerang)', 'Boomerang Reverse Loop')}</span>
              </label>

              {fitMode === 'contain' && (
                <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                  <span>{t('لون الخلفية', 'Pad Color')}</span>
                  <input
                    type="color"
                    value={bgFill}
                    onChange={(e) => setBgFill(e.target.value)}
                    className="h-6 w-8 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent"
                  />
                </label>
              )}
            </div>
          </div>

          {/* Frame Sequence Strip */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
            <h3 className="mb-3 text-xs font-bold text-[var(--text-primary)]">
              {t('ترتيب الإطارات', 'Frame Sequence')} ({frames.length})
            </h3>
            <div className="max-h-[240px] space-y-2 overflow-y-auto pe-1">
              {frames.map((frame, idx) => (
                <div
                  key={frame.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="font-mono-tabular text-xs font-bold text-[var(--accent-text)]">
                      {idx + 1}
                    </span>
                    <img
                      src={frame.dataUrl}
                      alt={frame.name}
                      className="h-9 w-12 shrink-0 rounded border border-[var(--border-subtle)] object-cover"
                    />
                    <span className="truncate text-xs text-[var(--text-primary)]">{frame.name}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveFrame(idx, -1)}
                      disabled={idx === 0}
                      className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] disabled:opacity-30 cursor-pointer"
                      aria-label={t('تحريك لأعلى', 'Move up')}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveFrame(idx, 1)}
                      disabled={idx === frames.length - 1}
                      className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] disabled:opacity-30 cursor-pointer"
                      aria-label={t('تحريك لأسفل', 'Move down')}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFrame(frame.id)}
                      className="rounded p-1 text-rose-500 hover:bg-[var(--bg-elevated)] cursor-pointer"
                      aria-label={t('حذف الإطار', 'Delete frame')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {frames.length === 0 && (
                <p className="py-4 text-center text-xs text-[var(--text-secondary)]">
                  {t('لا توجد إطارات بعد.', 'No frames added yet.')}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
