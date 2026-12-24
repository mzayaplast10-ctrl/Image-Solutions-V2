import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Brush,
  Check,
  Copy,
  Download,
  Eraser,
  Eye,
  ImagePlus,
  Layers,
  Loader2,
  Paintbrush,
  RotateCcw,
  Scissors,
  Sparkles,
  SplitSquareHorizontal,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { AI_BG_REMOVER_UI } from '../../i18n/aiBgRemoverStrings.ts';
import {
  applyMatteAndDecontaminate,
  DEFAULT_BG_REMOVER_SETTINGS,
  DEFAULT_BG_REPLACE_OPTIONS,
  GRADIENT_BG_PRESETS,
  renderSampleSubjectCanvas,
  segmentForegroundMask,
  SOLID_BG_PRESETS,
  type BgHintMode,
  type BgRemoverSettings,
  type BgReplaceMode,
  type BgReplaceOptions,
} from '../../lib/aiBgRemoverEngine.ts';
import { QuickShortcutsStrip, StickyActionToolbar } from './ExcelWorkspaceChrome.tsx';

type RightTab = 'segment' | 'replace' | 'brush';
type BrushMode = 'none' | 'keep' | 'erase';

const MAX_WORKING_EDGE = 1280;

function drawGradientRect(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  start: string,
  end: string,
  angleDeg: number
) {
  const rad = (angleDeg * Math.PI) / 180;
  const cx = w / 2;
  const cy = h / 2;
  const half = Math.hypot(w, h) / 2;
  const x0 = cx - Math.cos(rad) * half;
  const y0 = cy - Math.sin(rad) * half;
  const x1 = cx + Math.cos(rad) * half;
  const y1 = cy + Math.sin(rad) * half;
  const grad = ctx.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0, start);
  grad.addColorStop(1, end);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  blurPx: number
) {
  ctx.save();
  if (blurPx > 0) ctx.filter = `blur(${blurPx}px)`;
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;
  const dx = (w - drawW) / 2;
  const dy = (h - drawH) / 2;
  ctx.drawImage(img, dx - blurPx, dy - blurPx, drawW + blurPx * 2, drawH + blurPx * 2);
  ctx.restore();
}

export function AiBackgroundRemoverWorkbench() {
  const { lang } = useApp();
  const ui = AI_BG_REMOVER_UI[lang] || AI_BG_REMOVER_UI.en;
  const isRtl = lang === 'ar';

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bgImageInputRef = useRef<HTMLInputElement | null>(null);
  const outputCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cutoutCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const srcImageDataRef = useRef<ImageData | null>(null);
  const baseAlphaRef = useRef<Uint8ClampedArray | null>(null);
  const userMaskRef = useRef<Int8Array | null>(null);
  const maskHistoryRef = useRef<Int8Array[]>([]);
  const bgImageElRef = useRef<HTMLImageElement | null>(null);
  const isDrawingRef = useRef(false);

  const [sourceName, setSourceName] = useState('');
  const [sourceDims, setSourceDims] = useState<{ w: number; h: number } | null>(null);
  const [originalDataUrl, setOriginalDataUrl] = useState<string | null>(null);
  const [resultDataUrl, setResultDataUrl] = useState<string | null>(null);
  const [bgCustomUrl, setBgCustomUrl] = useState<string | null>(null);

  const [settings, setSettings] = useState<BgRemoverSettings>(DEFAULT_BG_REMOVER_SETTINGS);
  const [replaceOpts, setReplaceOpts] = useState<BgReplaceOptions>(DEFAULT_BG_REPLACE_OPTIONS);
  const [rightTab, setRightTab] = useState<RightTab>('segment');
  const [brushMode, setBrushMode] = useState<BrushMode>('none');
  const [brushSize, setBrushSize] = useState(28);
  const [compareMode, setCompareMode] = useState(false);
  const [comparePos, setComparePos] = useState(50);

  const [isProcessing, setIsProcessing] = useState(false);
  const [fgRatio, setFgRatio] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [undoCount, setUndoCount] = useState(0);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const renderComposite = useCallback(() => {
    const src = srcImageDataRef.current;
    const baseAlpha = baseAlphaRef.current;
    const outCanvas = outputCanvasRef.current;
    if (!src || !baseAlpha || !outCanvas) return;

    const { width: w, height: h } = src;
    if (outCanvas.width !== w) outCanvas.width = w;
    if (outCanvas.height !== h) outCanvas.height = h;

    // Build decontaminated cutout on offscreen canvas
    const cutoutBytes = applyMatteAndDecontaminate(
      src.data,
      baseAlpha,
      userMaskRef.current,
      w,
      h,
      settings.dehalo
    );
    let fgCanvas = cutoutCanvasRef.current;
    if (!fgCanvas) {
      fgCanvas = document.createElement('canvas');
      cutoutCanvasRef.current = fgCanvas;
    }
    if (fgCanvas.width !== w) fgCanvas.width = w;
    if (fgCanvas.height !== h) fgCanvas.height = h;
    const fgCtx = fgCanvas.getContext('2d');
    if (fgCtx) {
      fgCtx.putImageData(new ImageData(cutoutBytes, w, h), 0, 0);
    }

    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    // Background layer
    if (replaceOpts.mode === 'solid') {
      ctx.fillStyle = replaceOpts.solidColor;
      ctx.fillRect(0, 0, w, h);
    } else if (replaceOpts.mode === 'gradient') {
      drawGradientRect(ctx, w, h, replaceOpts.gradientStart, replaceOpts.gradientEnd, replaceOpts.gradientAngle);
    } else if (replaceOpts.mode === 'image' && bgImageElRef.current) {
      drawCoverImage(ctx, bgImageElRef.current, w, h, replaceOpts.bgBlur);
    }

    // Foreground cutout layer (with optional studio shadow)
    ctx.save();
    if (replaceOpts.shadowEnabled) {
      ctx.shadowColor = `rgba(15, 23, 42, ${replaceOpts.shadowOpacity})`;
      ctx.shadowBlur = replaceOpts.shadowBlur;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.round(replaceOpts.shadowBlur * 0.45);
    }
    ctx.drawImage(fgCanvas, 0, 0);
    ctx.restore();

    setResultDataUrl(outCanvas.toDataURL('image/png'));
  }, [replaceOpts, settings.dehalo]);

  const runSegmentation = useCallback(
    (nextSettings: BgRemoverSettings) => {
      const src = srcImageDataRef.current;
      if (!src) return;
      setIsProcessing(true);
      requestAnimationFrame(() => {
        try {
          const seg = segmentForegroundMask(src.data, src.width, src.height, nextSettings);
          baseAlphaRef.current = seg.alpha;
          setFgRatio(seg.foregroundRatio);
          setElapsedMs(seg.elapsedMs);
          renderComposite();
        } finally {
          setIsProcessing(false);
        }
      });
    },
    [renderComposite]
  );

  // Re-run composite whenever background replacement or dehalo changes
  useEffect(() => {
    if (srcImageDataRef.current && baseAlphaRef.current) {
      renderComposite();
    }
  }, [replaceOpts, renderComposite]);

  const loadCanvasSource = useCallback(
    (canvas: HTMLCanvasElement, label: string) => {
      const scale = Math.min(1, MAX_WORKING_EDGE / Math.max(canvas.width, canvas.height));
      const w = Math.max(2, Math.round(canvas.width * scale));
      const h = Math.max(2, Math.round(canvas.height * scale));
      const work = document.createElement('canvas');
      work.width = w;
      work.height = h;
      const wCtx = work.getContext('2d');
      if (!wCtx) return;
      wCtx.drawImage(canvas, 0, 0, w, h);

      srcImageDataRef.current = wCtx.getImageData(0, 0, w, h);
      userMaskRef.current = new Int8Array(w * h);
      maskHistoryRef.current = [];
      setUndoCount(0);
      setSourceName(label);
      setSourceDims({ w, h });
      setOriginalDataUrl(work.toDataURL('image/png'));
      setError(null);
      setCompareMode(false);
      setBrushMode('none');
      runSegmentation(settings);
    },
    [runSegmentation, settings]
  );

  const handleImageFile = useCallback(
    (file: File) => {
      setError(null);
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        c.getContext('2d')?.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);
        loadCanvasSource(c, file.name);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        setError(ui.errorLoad);
      };
      img.src = url;
    },
    [loadCanvasSource, ui.errorLoad]
  );

  const handleBgImageFile = useCallback((file: File) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      bgImageElRef.current = img;
      setBgCustomUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setReplaceOpts((prev) => ({ ...prev, mode: 'image' }));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }, []);

  const updateSegmentSetting = useCallback(
    <K extends keyof BgRemoverSettings>(key: K, value: BgRemoverSettings[K]) => {
      setSettings((prev) => {
        const next = { ...prev, [key]: value };
        if (key !== 'dehalo') {
          runSegmentation(next);
        } else {
          // dehalo only recomposites without re-clustering
          requestAnimationFrame(() => renderComposite());
        }
        return next;
      });
    },
    [renderComposite, runSegmentation]
  );

  const paintAtPointer = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (brushMode === 'none' || !srcImageDataRef.current || !userMaskRef.current) return;
      const canvas = e.currentTarget;
      const rect = canvas.getBoundingClientRect();
      const { width: w, height: h } = srcImageDataRef.current;
      const cx = ((e.clientX - rect.left) / rect.width) * w;
      const cy = ((e.clientY - rect.top) / rect.height) * h;
      const r = Math.max(4, Math.round((brushSize / Math.max(1, rect.width)) * w));
      const rSq = r * r;
      const val = brushMode === 'keep' ? 1 : -1;
      const mask = userMaskRef.current;

      const minY = Math.max(0, Math.floor(cy - r));
      const maxY = Math.min(h - 1, Math.ceil(cy + r));
      const minX = Math.max(0, Math.floor(cx - r));
      const maxX = Math.min(w - 1, Math.ceil(cx + r));
      for (let y = minY; y <= maxY; y++) {
        const dy = y - cy;
        for (let x = minX; x <= maxX; x++) {
          const dx = x - cx;
          if (dx * dx + dy * dy <= rSq) {
            mask[y * w + x] = val;
          }
        }
      }
      renderComposite();
    },
    [brushMode, brushSize, renderComposite]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (brushMode === 'none' || !userMaskRef.current) return;
      maskHistoryRef.current.push(new Int8Array(userMaskRef.current));
      if (maskHistoryRef.current.length > 15) maskHistoryRef.current.shift();
      setUndoCount(maskHistoryRef.current.length);
      isDrawingRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      paintAtPointer(e);
    },
    [brushMode, paintAtPointer]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDrawingRef.current) return;
      paintAtPointer(e);
    },
    [paintAtPointer]
  );

  const handlePointerUp = useCallback(() => {
    isDrawingRef.current = false;
  }, []);

  const handleUndoBrush = useCallback(() => {
    const prev = maskHistoryRef.current.pop();
    if (!prev) return;
    userMaskRef.current = prev;
    setUndoCount(maskHistoryRef.current.length);
    renderComposite();
  }, [renderComposite]);

  const handleClearBrush = useCallback(() => {
    if (!userMaskRef.current) return;
    maskHistoryRef.current = [];
    userMaskRef.current.fill(0);
    setUndoCount(0);
    renderComposite();
  }, [renderComposite]);

  const handleDownload = useCallback(
    (format: 'png' | 'webp') => {
      const canvas = outputCanvasRef.current;
      if (!canvas) return;
      const mime = format === 'png' ? 'image/png' : 'image/webp';
      canvas.toBlob(
        (blob) => {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          const base = sourceName.replace(/\.[^.]+$/, '') || 'cutout';
          a.href = url;
          a.download = `${base}-no-bg.${format}`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        },
        mime,
        format === 'webp' ? 0.94 : undefined
      );
    },
    [sourceName]
  );

  const handleCopy = useCallback(() => {
    const canvas = outputCanvasRef.current;
    if (!canvas || !navigator.clipboard?.write || typeof ClipboardItem === 'undefined') return;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } catch {
        // clipboard permission denied silently
      }
    }, 'image/png');
  }, []);

  const handleResetAll = useCallback(() => {
    srcImageDataRef.current = null;
    baseAlphaRef.current = null;
    userMaskRef.current = null;
    maskHistoryRef.current = [];
    setUndoCount(0);
    setSourceName('');
    setSourceDims(null);
    setOriginalDataUrl(null);
    setResultDataUrl(null);
    setCompareMode(false);
    setBrushMode('none');
    setSettings(DEFAULT_BG_REMOVER_SETTINGS);
    setReplaceOpts(DEFAULT_BG_REPLACE_OPTIONS);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  const applyQuickPreset = useCallback(
    (preset: 'transparent' | 'id-white' | 'ecommerce') => {
      if (preset === 'transparent') {
        setReplaceOpts((prev) => ({ ...prev, mode: 'transparent', shadowEnabled: false }));
      } else if (preset === 'id-white') {
        setReplaceOpts((prev) => ({
          ...prev,
          mode: 'solid',
          solidColor: '#ffffff',
          shadowEnabled: false,
        }));
      } else {
        setReplaceOpts((prev) => ({
          ...prev,
          mode: 'solid',
          solidColor: '#f8fafc',
          shadowEnabled: true,
          shadowBlur: 22,
          shadowOpacity: 0.34,
        }));
      }
    },
    []
  );

  const hasImage = Boolean(originalDataUrl);

  const checkerboardStyle = useMemo(
    () => ({
      backgroundImage:
        'linear-gradient(45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.22) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.22) 75%)',
      backgroundSize: '20px 20px',
      backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
    }),
    []
  );

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImageFile(f);
        }}
      />
      <input
        ref={bgImageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleBgImageFile(f);
        }}
      />

      <StickyActionToolbar
        title={isRtl ? 'مُزيل ومُغيّر خلفية الصور الذكي' : 'Smart Background Remover & Replacer'}
        localBadge={isRtl ? 'محلي 100%' : '100% Local'}
        privacyNote={ui.privacyNote}
        secondaryActions={
          <>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <Upload className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>{ui.uploadBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => loadCanvasSource(renderSampleSubjectCanvas('product'), 'aura-product.png')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>{ui.sampleProduct}</span>
            </button>
            <button
              type="button"
              onClick={() => loadCanvasSource(renderSampleSubjectCanvas('portrait'), 'studio-portrait.png')}
              className="hidden min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] sm:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5 text-pink-500" />
              <span>{ui.samplePortrait}</span>
            </button>
          </>
        }
        primaryActions={
          <>
            <button
              type="button"
              disabled={!hasImage}
              onClick={handleCopy}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{copied ? ui.copied : ui.copyImage}</span>
            </button>
            <button
              type="button"
              disabled={!hasImage}
              onClick={() => handleDownload('webp')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{ui.downloadWebp}</span>
              <span className="md:hidden">WebP</span>
            </button>
            <button
              type="button"
              disabled={!hasImage}
              onClick={() => handleDownload('png')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg brand-gradient px-3.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{ui.downloadPng}</span>
            </button>
          </>
        }
      />

      <QuickShortcutsStrip label={ui.quickLabel}>
        <button
          type="button"
          onClick={() => applyQuickPreset('transparent')}
          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
            replaceOpts.mode === 'transparent'
              ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
          }`}
        >
          {ui.transparentPreset}
        </button>
        <button
          type="button"
          onClick={() => applyQuickPreset('id-white')}
          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
            replaceOpts.mode === 'solid' && replaceOpts.solidColor === '#ffffff' && !replaceOpts.shadowEnabled
              ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
          }`}
        >
          {ui.idWhitePreset}
        </button>
        <button
          type="button"
          onClick={() => applyQuickPreset('ecommerce')}
          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
            replaceOpts.mode === 'solid' && replaceOpts.shadowEnabled
              ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
          }`}
        >
          {ui.ecommercePreset}
        </button>
        {hasImage && (
          <button
            type="button"
            onClick={() => {
              setCompareMode((v) => !v);
              setBrushMode('none');
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              compareMode
                ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            {compareMode ? <Eye className="h-3 w-3" /> : <SplitSquareHorizontal className="h-3 w-3" />}
            <span>{compareMode ? ui.resultView : ui.compareView}</span>
          </button>
        )}
      </QuickShortcutsStrip>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-600 dark:text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!hasImage ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) handleImageFile(f);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-16 text-center transition-colors hover:border-[var(--btn-primary)] hover:bg-[var(--bg-elevated)] lg:col-span-8"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
              <Scissors className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-[var(--text-primary)]">{ui.dropTitle}</h2>
            <p className="mt-1.5 max-w-md text-xs text-[var(--text-secondary)]">{ui.dropHint}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  loadCanvasSource(renderSampleSubjectCanvas('product'), 'aura-product.png');
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Sparkles className="h-4 w-4 text-amber-500" />
                <span>{ui.sampleProduct}</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  loadCanvasSource(renderSampleSubjectCanvas('portrait'), 'studio-portrait.png');
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Sparkles className="h-4 w-4 text-pink-500" />
                <span>{ui.samplePortrait}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
              <Layers className="h-4 w-4 text-[var(--accent-text)]" />
              <span>{ui.tabReplace}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {SOLID_BG_PRESETS.slice(0, 4).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setReplaceOpts((prev) => ({ ...prev, mode: 'solid', solidColor: p.hex }));
                    loadCanvasSource(renderSampleSubjectCanvas('product'), 'aura-product.png');
                  }}
                  className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                >
                  <span
                    className="h-5 w-5 shrink-0 rounded-md border border-slate-300"
                    style={{ backgroundColor: p.hex }}
                  />
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {GRADIENT_BG_PRESETS.slice(0, 4).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setReplaceOpts((prev) => ({
                      ...prev,
                      mode: 'gradient',
                      gradientStart: g.start,
                      gradientEnd: g.end,
                      gradientAngle: g.angle,
                    }));
                    loadCanvasSource(renderSampleSubjectCanvas('portrait'), 'studio-portrait.png');
                  }}
                  className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                >
                  <span
                    className="h-5 w-5 shrink-0 rounded-md"
                    style={{ background: `linear-gradient(${g.angle}deg, ${g.start}, ${g.end})` }}
                  />
                  <span>{g.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {/* Live Split-View Preview Canvas */}
          <div className="space-y-3 lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start">
            <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-2.5 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate font-bold text-[var(--text-primary)]">{sourceName}</span>
                  {sourceDims && (
                    <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                      {sourceDims.w}×{sourceDims.h}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono-tabular text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    {ui.fgRatio}: {fgRatio}% · {elapsedMs}ms
                  </span>
                  <button
                    type="button"
                    onClick={handleResetAll}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{ui.newImage}</span>
                  </button>
                </div>
              </div>

              <div className="relative flex min-h-[360px] items-center justify-center p-4" style={checkerboardStyle}>
                {isProcessing && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-black/40 text-white backdrop-blur-xs">
                    <Loader2 className="h-7 w-7 animate-spin" />
                    <span className="text-xs font-semibold">{ui.processing}</span>
                  </div>
                )}

                {compareMode && originalDataUrl && resultDataUrl ? (
                  <div className="relative max-h-[520px] w-full overflow-hidden rounded-xl shadow-md">
                    <img
                      src={resultDataUrl}
                      alt={ui.cutoutLabel}
                      className="block max-h-[520px] w-full object-contain select-none"
                    />
                    <div
                      className="absolute inset-0 overflow-hidden"
                      style={{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }}
                    >
                      <img
                        src={originalDataUrl}
                        alt={ui.originalLabel}
                        className="block max-h-[520px] w-full object-contain select-none"
                      />
                    </div>
                    <div
                      className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-white shadow"
                      style={{ left: `${comparePos}%` }}
                    />
                    <span className="absolute start-3 top-3 rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-bold text-white">
                      {ui.originalLabel}
                    </span>
                    <span className="absolute end-3 top-3 rounded-md bg-emerald-600/85 px-2 py-0.5 text-[10px] font-bold text-white">
                      {ui.cutoutLabel}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={comparePos}
                      onChange={(e) => setComparePos(Number(e.target.value))}
                      aria-label={ui.compareView}
                      className="absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0"
                    />
                    {/* Keep offscreen canvas mounted for downloads/copy */}
                    <canvas ref={outputCanvasRef} className="hidden" />
                  </div>
                ) : (
                  <canvas
                    ref={outputCanvasRef}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp}
                    className={`max-h-[520px] max-w-full rounded-xl object-contain shadow-md touch-none ${
                      brushMode === 'none'
                        ? 'cursor-default'
                        : brushMode === 'keep'
                        ? 'cursor-cell'
                        : 'cursor-crosshair'
                    }`}
                  />
                )}
              </div>

              {brushMode !== 'none' && !compareMode && (
                <div className="border-t border-[var(--border-subtle)] bg-[var(--purple-panel)]/40 px-4 py-2 text-[11px] font-medium text-[var(--text-primary)]">
                  {ui.brushHint}
                </div>
              )}
            </div>
          </div>

          {/* Right Controls Column */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              {/* Control Tabs */}
              <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--bg-page)] p-1">
                {(
                  [
                    { id: 'segment', label: ui.tabSegment, Icon: Scissors },
                    { id: 'replace', label: ui.tabReplace, Icon: Layers },
                    { id: 'brush', label: ui.tabBrush, Icon: Brush },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setRightTab(id);
                      if (id !== 'brush') setBrushMode('none');
                      else {
                        setCompareMode(false);
                        if (brushMode === 'none') setBrushMode('erase');
                      }
                    }}
                    className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition-colors ${
                      rightTab === id
                        ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-sm'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>

              {rightTab === 'segment' && (
                <div className="space-y-4">
                  {/* Hint Mode */}
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {(
                      [
                        { id: 'auto', label: ui.hintAuto },
                        { id: 'light', label: ui.hintLight },
                        { id: 'dark', label: ui.hintDark },
                        { id: 'vivid', label: ui.hintVivid },
                      ] as Array<{ id: BgHintMode; label: string }>
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => updateSegmentSetting('hintMode', m.id)}
                        className={`rounded-lg border px-2 py-2 text-[11px] font-bold transition-colors ${
                          settings.hintMode === m.id
                            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {/* Sliders */}
                  <div className="space-y-3.5 text-xs">
                    <div>
                      <div className="mb-1 flex justify-between font-semibold text-[var(--text-primary)]">
                        <span>{ui.sensitivity}</span>
                        <span className="font-mono-tabular text-[var(--accent-text)]">{settings.sensitivity}%</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={95}
                        value={settings.sensitivity}
                        onChange={(e) => updateSegmentSetting('sensitivity', Number(e.target.value))}
                        className="w-full accent-[var(--btn-primary)]"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between font-semibold text-[var(--text-primary)]">
                        <span>{ui.edgeSmooth}</span>
                        <span className="font-mono-tabular text-[var(--accent-text)]">{settings.edgeSmoothness} px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={8}
                        value={settings.edgeSmoothness}
                        onChange={(e) => updateSegmentSetting('edgeSmoothness', Number(e.target.value))}
                        className="w-full accent-[var(--btn-primary)]"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between font-semibold text-[var(--text-primary)]">
                        <span>{ui.subjectFocus}</span>
                        <span className="font-mono-tabular text-[var(--accent-text)]">{settings.subjectFocus}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={settings.subjectFocus}
                        onChange={(e) => updateSegmentSetting('subjectFocus', Number(e.target.value))}
                        className="w-full accent-[var(--btn-primary)]"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between font-semibold text-[var(--text-primary)]">
                        <span>{ui.dehalo}</span>
                        <span className="font-mono-tabular text-[var(--accent-text)]">{settings.dehalo}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={settings.dehalo}
                        onChange={(e) => updateSegmentSetting('dehalo', Number(e.target.value))}
                        className="w-full accent-[var(--btn-primary)]"
                      />
                    </div>

                    <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 font-medium text-[var(--text-primary)]">
                      <input
                        type="checkbox"
                        checked={settings.keepEnclosed}
                        onChange={(e) => updateSegmentSetting('keepEnclosed', e.target.checked)}
                        className="h-4 w-4 accent-[var(--btn-primary)]"
                      />
                      <span>{ui.keepEnclosed}</span>
                    </label>
                  </div>
                </div>
              )}

              {rightTab === 'replace' && (
                <div className="space-y-4">
                  {/* Mode buttons */}
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {(
                      [
                        { id: 'transparent', label: ui.bgTransparent },
                        { id: 'solid', label: ui.bgSolid },
                        { id: 'gradient', label: ui.bgGradient },
                        { id: 'image', label: ui.bgImage },
                      ] as Array<{ id: BgReplaceMode; label: string }>
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setReplaceOpts((prev) => ({ ...prev, mode: m.id }))}
                        className={`rounded-lg border px-2 py-2 text-[11px] font-bold transition-colors ${
                          replaceOpts.mode === m.id
                            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {replaceOpts.mode === 'solid' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-4 gap-2">
                        {SOLID_BG_PRESETS.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setReplaceOpts((prev) => ({ ...prev, solidColor: p.hex }))}
                            className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-[10px] font-semibold transition-colors ${
                              replaceOpts.solidColor === p.hex
                                ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-page)]'
                            }`}
                          >
                            <span
                              className="h-6 w-full rounded-md border border-slate-300"
                              style={{ backgroundColor: p.hex }}
                            />
                            <span className="truncate text-[var(--text-primary)]">{p.label}</span>
                          </button>
                        ))}
                      </div>
                      <label className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
                        <span>{ui.solidColorLabel}</span>
                        <input
                          type="color"
                          value={replaceOpts.solidColor}
                          onChange={(e) => setReplaceOpts((prev) => ({ ...prev, solidColor: e.target.value }))}
                          className="h-7 w-12 cursor-pointer rounded border-0 bg-transparent"
                        />
                      </label>
                    </div>
                  )}

                  {replaceOpts.mode === 'gradient' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-2">
                        {GRADIENT_BG_PRESETS.map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() =>
                              setReplaceOpts((prev) => ({
                                ...prev,
                                gradientStart: g.start,
                                gradientEnd: g.end,
                                gradientAngle: g.angle,
                              }))
                            }
                            className="flex flex-col items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2 text-[10px] font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                          >
                            <span
                              className="h-6 w-full rounded-md"
                              style={{ background: `linear-gradient(${g.angle}deg, ${g.start}, ${g.end})` }}
                            />
                            <span>{g.label}</span>
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-2 font-semibold">
                          <span>{ui.gradientStart}</span>
                          <input
                            type="color"
                            value={replaceOpts.gradientStart}
                            onChange={(e) =>
                              setReplaceOpts((prev) => ({ ...prev, gradientStart: e.target.value }))
                            }
                            className="h-6 w-9 cursor-pointer bg-transparent"
                          />
                        </label>
                        <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-2 font-semibold">
                          <span>{ui.gradientEnd}</span>
                          <input
                            type="color"
                            value={replaceOpts.gradientEnd}
                            onChange={(e) =>
                              setReplaceOpts((prev) => ({ ...prev, gradientEnd: e.target.value }))
                            }
                            className="h-6 w-9 cursor-pointer bg-transparent"
                          />
                        </label>
                      </div>
                      <div className="text-xs">
                        <div className="mb-1 flex justify-between font-semibold">
                          <span>{ui.gradientAngle}</span>
                          <span className="font-mono-tabular text-[var(--accent-text)]">
                            {replaceOpts.gradientAngle}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={360}
                          value={replaceOpts.gradientAngle}
                          onChange={(e) =>
                            setReplaceOpts((prev) => ({ ...prev, gradientAngle: Number(e.target.value) }))
                          }
                          className="w-full accent-[var(--btn-primary)]"
                        />
                      </div>
                    </div>
                  )}

                  {replaceOpts.mode === 'image' && (
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => bgImageInputRef.current?.click()}
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                      >
                        <ImagePlus className="h-4 w-4 text-[var(--accent-text)]" />
                        <span>{ui.uploadBgImage}</span>
                      </button>
                      {bgCustomUrl && (
                        <img
                          src={bgCustomUrl}
                          alt="bg"
                          className="h-24 w-full rounded-xl border border-[var(--border-subtle)] object-cover"
                        />
                      )}
                      <div className="text-xs">
                        <div className="mb-1 flex justify-between font-semibold">
                          <span>{ui.bgBlur}</span>
                          <span className="font-mono-tabular text-[var(--accent-text)]">{replaceOpts.bgBlur} px</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={20}
                          value={replaceOpts.bgBlur}
                          onChange={(e) =>
                            setReplaceOpts((prev) => ({ ...prev, bgBlur: Number(e.target.value) }))
                          }
                          className="w-full accent-[var(--btn-primary)]"
                        />
                      </div>
                    </div>
                  )}

                  {/* Drop Shadow */}
                  <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-3 text-xs">
                    <label className="flex cursor-pointer items-center gap-2.5 font-semibold text-[var(--text-primary)]">
                      <input
                        type="checkbox"
                        checked={replaceOpts.shadowEnabled}
                        onChange={(e) =>
                          setReplaceOpts((prev) => ({ ...prev, shadowEnabled: e.target.checked }))
                        }
                        className="h-4 w-4 accent-[var(--btn-primary)]"
                      />
                      <span>{ui.shadowToggle}</span>
                    </label>
                    {replaceOpts.shadowEnabled && (
                      <div>
                        <div className="mb-1 flex justify-between font-medium text-[var(--text-secondary)]">
                          <span>{ui.shadowBlur}</span>
                          <span className="font-mono-tabular">{replaceOpts.shadowBlur} px</span>
                        </div>
                        <input
                          type="range"
                          min={4}
                          max={48}
                          value={replaceOpts.shadowBlur}
                          onChange={(e) =>
                            setReplaceOpts((prev) => ({ ...prev, shadowBlur: Number(e.target.value) }))
                          }
                          className="w-full accent-[var(--btn-primary)]"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {rightTab === 'brush' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCompareMode(false);
                        setBrushMode('keep');
                      }}
                      className={`inline-flex min-h-[40px] flex-col items-center justify-center gap-1 rounded-xl border p-2 text-[11px] font-bold ${
                        brushMode === 'keep'
                          ? 'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                      }`}
                    >
                      <Paintbrush className="h-4 w-4" />
                      <span>{ui.brushKeep}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCompareMode(false);
                        setBrushMode('erase');
                      }}
                      className={`inline-flex min-h-[40px] flex-col items-center justify-center gap-1 rounded-xl border p-2 text-[11px] font-bold ${
                        brushMode === 'erase'
                          ? 'border-rose-500 bg-rose-500/12 text-rose-700 dark:text-rose-300'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                      }`}
                    >
                      <Eraser className="h-4 w-4" />
                      <span>{ui.brushErase}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBrushMode('none')}
                      className={`inline-flex min-h-[40px] flex-col items-center justify-center gap-1 rounded-xl border p-2 text-[11px] font-bold ${
                        brushMode === 'none'
                          ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                      }`}
                    >
                      <Eye className="h-4 w-4" />
                      <span>{ui.brushNone}</span>
                    </button>
                  </div>

                  <div className="text-xs">
                    <div className="mb-1 flex justify-between font-semibold text-[var(--text-primary)]">
                      <span>{ui.brushSize}</span>
                      <span className="font-mono-tabular text-[var(--accent-text)]">{brushSize} px</span>
                    </div>
                    <input
                      type="range"
                      min={8}
                      max={96}
                      value={brushSize}
                      onChange={(e) => setBrushSize(Number(e.target.value))}
                      className="w-full accent-[var(--btn-primary)]"
                    />
                  </div>

                  <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {ui.brushHint}
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={undoCount === 0}
                      onClick={handleUndoBrush}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      <span>{ui.undoBrush}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClearBrush}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{ui.clearBrush}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
