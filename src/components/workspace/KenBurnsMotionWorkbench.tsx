import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  GripVertical,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  KEN_BURNS_UI,
  type AspectFitMode,
  type ColorFilterId,
  type ConcreteMotionPreset,
  type FocusPosition,
  type MotionPreset,
  type SlideDuration,
  type TransitionType,
  type VideoAspect,
} from '../../i18n/kenBurnsStrings.ts';
import {
  CONCRETE_MOTIONS,
  MAX_SLIDES,
  VIDEO_DIMENSIONS,
  buildTimelineLayout,
  clearBlurCacheForSlide,
  createDemoSlides,
  createSlideFromFile,
  renderTimelineFrame,
  resolveSlideMotion,
  resolveTimelineAt,
  selectBestRecorderMime,
  type SlideItem,
} from '../../lib/kenBurnsStudioEngine.ts';

const BACKDROP_SWATCHES = ['#0B1020', '#000000', '#1E1B4B', '#3B0764', '#FFFFFF', '#F3F4F6'];
const MOTION_ORDER: MotionPreset[] = ['auto', ...CONCRETE_MOTIONS];
const TRANSITION_ORDER: TransitionType[] = ['crossfade', 'flash', 'fade-black', 'slide'];
const FILTER_ORDER: ColorFilterId[] = ['natural', 'warm-cinema', 'bw', 'vivid'];
const SLIDE_DURATIONS: SlideDuration[] = [2, 3, 4, 5];
const TRANSITION_DURATIONS = [0.3, 0.5, 0.8, 1.0] as const;

export function KenBurnsMotionWorkbench() {
  const { lang } = useApp();
  const ui = KEN_BURNS_UI[lang] ?? KEN_BURNS_UI.en;
  const isRtl = lang === 'ar';

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const timeSecRef = useRef<number>(0);
  const lastUiSyncRef = useRef<number>(0);

  const [slides, setSlides] = useState<SlideItem[]>([]);
  const [selectedSlideId, setSelectedSlideId] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState<boolean>(true);
  const [isLoadingFiles, setIsLoadingFiles] = useState<boolean>(false);
  const [limitNotice, setLimitNotice] = useState<boolean>(false);

  // Studio Settings
  const [aspect, setAspect] = useState<VideoAspect>('9:16');
  const [fitMode, setFitMode] = useState<AspectFitMode>('blur-fill');
  const [globalFocus, setGlobalFocus] = useState<FocusPosition>('center');
  const [backdropColor, setBackdropColor] = useState<string>('#0B1020');
  const [globalMotion, setGlobalMotion] = useState<MotionPreset>('auto');
  const [transitionType, setTransitionType] = useState<TransitionType>('crossfade');
  const [transitionDur, setTransitionDur] = useState<number>(0.6);
  const [colorFilter, setColorFilter] = useState<ColorFilterId>('natural');
  const [intensity, setIntensity] = useState<number>(0.65);
  const [vignette, setVignette] = useState<boolean>(true);

  // Playback & Export State
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [displayTimeSec, setDisplayTimeSec] = useState<number>(0);
  const [activeSlideIdx, setActiveSlideIdx] = useState<number>(0);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordPct, setRecordPct] = useState<number>(0);
  const [exportedUrl, setExportedUrl] = useState<string | null>(null);
  const [exportedExt, setExportedExt] = useState<'mp4' | 'webm'>('webm');
  const [exportedSizeMB, setExportedSizeMB] = useState<string>('0');
  const [exportedDuration, setExportedDuration] = useState<number>(0);
  const [recordError, setRecordError] = useState<string | null>(null);

  // Drag & Drop State
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [dragSlideIdx, setDragSlideIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const bestMime = useMemo(() => selectBestRecorderMime(), []);
  const dims = VIDEO_DIMENSIONS[aspect];
  const layout = useMemo(
    () => buildTimelineLayout(slides, transitionDur),
    [slides, transitionDur]
  );
  const totalDuration = layout.totalDuration;

  const renderOpts = useMemo(
    () => ({
      cw: dims.w,
      ch: dims.h,
      fitMode,
      globalFocus,
      backdropColor,
      globalMotion,
      transitionType,
      colorFilter,
      intensity,
      vignette,
    }),
    [
      dims.w,
      dims.h,
      fitMode,
      globalFocus,
      backdropColor,
      globalMotion,
      transitionType,
      colorFilter,
      intensity,
      vignette,
    ]
  );

  // Load 3 built-in demo scenes (including a tall portrait) so the studio feels alive immediately
  const loadDemoScenes = useCallback(async () => {
    setIsLoadingFiles(true);
    setLimitNotice(false);
    try {
      clearBlurCacheForSlide();
      const demos = await createDemoSlides();
      setSlides(demos);
      setSelectedSlideId(demos[0]?.id ?? null);
      setIsDemo(true);
      setExportedUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return null;
      });
      timeSecRef.current = 0;
      setDisplayTimeSec(0);
      setActiveSlideIdx(0);
      setIsPlaying(true);
    } finally {
      setIsLoadingFiles(false);
    }
  }, []);

  useEffect(() => {
    void loadDemoScenes();
    return () => {
      clearBlurCacheForSlide();
    };
  }, [loadDemoScenes]);

  useEffect(() => {
    return () => {
      if (exportedUrl) URL.revokeObjectURL(exportedUrl);
    };
  }, [exportedUrl]);

  // Keep current time clamped whenever slides or duration change
  useEffect(() => {
    if (totalDuration > 0 && timeSecRef.current > totalDuration) {
      timeSecRef.current = 0;
      setDisplayTimeSec(0);
    }
  }, [totalDuration]);

  const invalidateExport = useCallback(() => {
    setExportedUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
  }, []);

  const addFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const incoming = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
      if (incoming.length === 0) return;

      setIsLoadingFiles(true);
      try {
        const baseSlides = isDemo ? [] : slides;
        const remaining = MAX_SLIDES - baseSlides.length;
        if (remaining <= 0) {
          setLimitNotice(true);
          return;
        }
        const slice = incoming.slice(0, remaining);
        setLimitNotice(incoming.length > remaining);

        const loaded: SlideItem[] = [];
        for (const f of slice) {
          const item = await createSlideFromFile(f);
          if (item) loaded.push(item);
        }
        if (loaded.length === 0) return;

        if (isDemo) {
          clearBlurCacheForSlide();
          setIsDemo(false);
          setSlides(loaded);
          setSelectedSlideId(loaded[0].id);
          timeSecRef.current = 0;
          setDisplayTimeSec(0);
          setActiveSlideIdx(0);
        } else {
          setSlides((prev) => [...prev, ...loaded]);
          setSelectedSlideId(loaded[0].id);
        }
        invalidateExport();
        setIsPlaying(true);
      } finally {
        setIsLoadingFiles(false);
      }
    },
    [isDemo, slides, invalidateExport]
  );

  const removeSlide = (id: string) => {
    clearBlurCacheForSlide(id);
    setSlides((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (selectedSlideId === id) {
        setSelectedSlideId(next[0]?.id ?? null);
      }
      return next;
    });
    invalidateExport();
  };

  const moveSlide = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= slides.length || fromIdx === toIdx) return;
    setSlides((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
    invalidateExport();
  };

  const updateSlide = (id: string, patch: Partial<SlideItem>) => {
    setSlides((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    invalidateExport();
  };

  const applyDurationToAll = (dur: SlideDuration) => {
    setSlides((prev) => prev.map((s) => ({ ...s, duration: dur })));
    invalidateExport();
  };

  const clearAllSlides = () => {
    clearBlurCacheForSlide();
    setSlides([]);
    setSelectedSlideId(null);
    setIsDemo(false);
    setIsPlaying(false);
    timeSecRef.current = 0;
    setDisplayTimeSec(0);
    setActiveSlideIdx(0);
    invalidateExport();
  };

  const jumpToSlide = (idx: number) => {
    const seg = layout.segments[idx];
    if (!seg) return;
    timeSecRef.current = seg.start + Math.min(0.05, seg.duration * 0.05);
    setDisplayTimeSec(timeSecRef.current);
    setActiveSlideIdx(idx);
    setSelectedSlideId(seg.slide.id);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const resolved = resolveTimelineAt(timeSecRef.current, layout);
    if (ctx && resolved) renderTimelineFrame(ctx, resolved, renderOpts);
  };

  // Continuous live canvas preview loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || isRecording) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (layout.segments.length === 0 || totalDuration <= 0) {
      ctx.fillStyle = '#05070D';
      ctx.fillRect(0, 0, dims.w, dims.h);
      return;
    }

    const drawAt = (sec: number) => {
      const resolved = resolveTimelineAt(sec, layout);
      if (resolved) {
        renderTimelineFrame(ctx, resolved, renderOpts);
        const idx =
          resolved.kind === 'single' ? resolved.segment.index : resolved.toSeg.index;
        return idx;
      }
      return 0;
    };

    if (!isPlaying) {
      const idx = drawAt(timeSecRef.current);
      setActiveSlideIdx(idx);
      return;
    }

    let lastFrameTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastFrameTime) / 1000);
      lastFrameTime = now;
      let nextSec = timeSecRef.current + dt;
      if (nextSec >= totalDuration) nextSec = nextSec % totalDuration;
      timeSecRef.current = nextSec;
      const idx = drawAt(nextSec);

      if (now - lastUiSyncRef.current > 60) {
        lastUiSyncRef.current = now;
        setDisplayTimeSec(nextSec);
        setActiveSlideIdx(idx);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [layout, totalDuration, renderOpts, dims.w, dims.h, isPlaying, isRecording]);

  // Direct Client-Side Video Export via Canvas + MediaRecorder
  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || slides.length === 0 || totalDuration <= 0 || isRecording) return;
    if (typeof MediaRecorder === 'undefined' || !('captureStream' in canvas)) {
      setRecordError(ui.unsupportedBrowser);
      return;
    }

    setRecordError(null);
    setIsRecording(true);
    setIsPlaying(false);
    setRecordPct(0);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setIsRecording(false);
      return;
    }

    try {
      const fps = 30;
      const stream = canvas.captureStream(fps);
      const options: MediaRecorderOptions = bestMime.mimeType
        ? { mimeType: bestMime.mimeType, videoBitsPerSecond: 5_500_000 }
        : { videoBitsPerSecond: 5_500_000 };
      const recorder = new MediaRecorder(stream, options);
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          const outMime = bestMime.mimeType || 'video/webm';
          resolve(new Blob(chunks, { type: outMime }));
        };
      });

      const firstFrame = resolveTimelineAt(0, layout);
      if (firstFrame) renderTimelineFrame(ctx, firstFrame, renderOpts);
      recorder.start(150);

      const startTime = performance.now();
      const totalMs = totalDuration * 1000;

      await new Promise<void>((resolve) => {
        const step = (now: number) => {
          const elapsedMs = Math.min(totalMs, now - startTime);
          const sec = elapsedMs / 1000;
          const resolved = resolveTimelineAt(sec, layout);
          if (resolved) renderTimelineFrame(ctx, resolved, renderOpts);
          const pct = Math.round((elapsedMs / totalMs) * 100);
          setRecordPct(pct);
          timeSecRef.current = sec;
          setDisplayTimeSec(sec);
          if (elapsedMs < totalMs) {
            requestAnimationFrame(step);
          } else {
            resolve();
          }
        };
        requestAnimationFrame(step);
      });

      recorder.stop();
      stream.getTracks().forEach((track) => track.stop());

      const blob = await done;
      const url = URL.createObjectURL(blob);
      setExportedUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return url;
      });
      setExportedExt(bestMime.ext);
      setExportedSizeMB((blob.size / (1024 * 1024)).toFixed(2));
      setExportedDuration(Number(totalDuration.toFixed(1)));
    } catch (err) {
      setRecordError(err instanceof Error ? err.message : ui.exportFailed);
    } finally {
      setIsRecording(false);
    }
  };

  const handleDownloadVideo = () => {
    if (!exportedUrl) return;
    const baseName = slides.length === 1 ? slides[0].name : `ken-burns-${slides.length}photos`;
    const a = document.createElement('a');
    a.href = exportedUrl;
    a.download = `${baseName}-${aspect.replace(':', 'x')}.${exportedExt}`;
    a.click();
  };

  const selectedSlideIndex = useMemo(
    () => slides.findIndex((s) => s.id === selectedSlideId),
    [slides, selectedSlideId]
  );
  const selectedSlide = selectedSlideIndex >= 0 ? slides[selectedSlideIndex] : null;
  const PrevArrow = isRtl ? ChevronRight : ChevronLeft;
  const NextArrow = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div className="space-y-6">
      {/* Top Upload & Summary Bar */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (e.dataTransfer.types.includes('Files')) setIsDraggingFile(true);
        }}
        onDragLeave={() => setIsDraggingFile(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFile(false);
          if (e.dataTransfer.files?.length) {
            void addFiles(e.dataTransfer.files);
          }
        }}
        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-dashed p-4 transition-colors ${
          isDraggingFile
            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
            <Film className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--accent-text)]">
              <span>{ui.studioTag}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-[var(--text-primary)]">
                {ui.photosCount(slides.length, MAX_SLIDES)}
              </span>
              {totalDuration > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-[var(--text-secondary)]">
                    {ui.totalDurationLabel(totalDuration.toFixed(1))}
                  </span>
                </>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
              {isDemo ? ui.demoBanner : `${ui.directExportLabel} ${bestMime.label}`}
            </p>
            {limitNotice && (
              <p className="mt-1 text-xs font-semibold text-amber-500">{ui.maxReachedWarning}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) void addFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={isRecording || isLoadingFiles || (!isDemo && slides.length >= MAX_SLIDES)}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg brand-gradient px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {isLoadingFiles ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{ui.addPhotos}</span>
          </button>

          <button
            type="button"
            disabled={isRecording || isLoadingFiles}
            onClick={() => void loadDemoScenes()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{ui.loadDemo}</span>
          </button>

          {slides.length > 0 && (
            <button
              type="button"
              disabled={isRecording}
              onClick={clearAllSlides}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{ui.clearAll}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Controls Column */}
        <div className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
          {/* 1. Aspect Ratio */}
          <div>
            <span className="block text-xs font-bold text-[var(--text-primary)]">
              {ui.aspectRatioTitle}
            </span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  { id: '9:16', label: ui.ratioReels },
                  { id: '16:9', label: ui.ratioYoutube },
                  { id: '1:1', label: ui.ratioSquare },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  disabled={isRecording}
                  onClick={() => setAspect(r.id)}
                  className={`rounded-xl border px-2 py-2 text-center transition-colors cursor-pointer disabled:opacity-50 ${
                    aspect === r.id
                      ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/70 text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div className="font-mono-tabular text-xs font-bold">{r.id}</div>
                  <div className="mt-0.5 text-[10px] text-[var(--text-secondary)]">{r.label}</div>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Smart Portrait & Aspect Fit Mode */}
          <div className="border-t border-[var(--border-subtle)] pt-4">
            <span className="block text-xs font-bold text-[var(--text-primary)]">
              {ui.fitModeTitle}
            </span>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(
                [
                  { id: 'blur-fill', label: ui.fitBlur, desc: ui.fitBlurDesc },
                  { id: 'cover-focus', label: ui.fitCover, desc: ui.fitCoverDesc },
                  { id: 'contain-color', label: ui.fitContain, desc: ui.fitContainDesc },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={isRecording}
                  onClick={() => setFitMode(m.id)}
                  className={`rounded-xl border p-2.5 text-start transition-colors cursor-pointer disabled:opacity-50 ${
                    fitMode === m.id
                      ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/70 text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div className="text-[11px] font-bold leading-snug">{m.label}</div>
                  <div className="mt-0.5 text-[10px] text-[var(--text-secondary)] leading-tight">
                    {m.desc}
                  </div>
                </button>
              ))}
            </div>

            {fitMode === 'cover-focus' && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2.5">
                <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  {ui.focusPointLabel}
                </span>
                <div className="flex items-center gap-1.5">
                  {(['top', 'center', 'bottom'] as const).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      disabled={isRecording}
                      onClick={() => setGlobalFocus(pos)}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                        globalFocus === pos
                          ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      }`}
                    >
                      {pos === 'top' ? ui.focusTop : pos === 'center' ? ui.focusCenter : ui.focusBottom}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {fitMode === 'contain-color' && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2.5">
                <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  {ui.backdropColorLabel}
                </span>
                <div className="flex items-center gap-1.5">
                  {BACKDROP_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={hex}
                      onClick={() => setBackdropColor(hex)}
                      className={`h-6 w-6 rounded-md border cursor-pointer ${
                        backdropColor.toUpperCase() === hex
                          ? 'ring-2 ring-[var(--btn-primary)] border-white'
                          : 'border-[var(--border-subtle)]'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={backdropColor}
                    onChange={(e) => setBackdropColor(e.target.value)}
                    className="h-6 w-8 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 3. Rich Motion Library (10 + Auto) */}
          <div className="border-t border-[var(--border-subtle)] pt-4">
            <span className="block text-xs font-bold text-[var(--text-primary)]">
              {ui.motionTitle}
            </span>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{ui.motionHint}</p>
            <div className="mt-2.5 grid max-h-[250px] grid-cols-1 gap-2 overflow-y-auto pe-1 sm:grid-cols-2">
              {MOTION_ORDER.map((id) => {
                const info = ui.motions[id];
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={isRecording}
                    onClick={() => setGlobalMotion(id)}
                    className={`rounded-xl border px-3 py-2 text-start transition-colors cursor-pointer disabled:opacity-50 ${
                      globalMotion === id
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/70 text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                    } ${id === 'auto' ? 'sm:col-span-2' : ''}`}
                  >
                    <div className="text-xs font-bold">{info.label}</div>
                    <div className="mt-0.5 text-[10px] text-[var(--text-secondary)]">{info.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Transitions */}
          <div className="border-t border-[var(--border-subtle)] pt-4 space-y-2.5">
            <span className="block text-xs font-bold text-[var(--text-primary)]">
              {ui.transitionTitle}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {TRANSITION_ORDER.map((tid) => (
                <button
                  key={tid}
                  type="button"
                  disabled={isRecording}
                  onClick={() => setTransitionType(tid)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                    transitionType === tid
                      ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {ui.transitions[tid]}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                {ui.transitionDurationLabel}
              </span>
              <div className="flex items-center gap-1.5">
                {TRANSITION_DURATIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={isRecording}
                    onClick={() => setTransitionDur(sec)}
                    className={`rounded-md border px-2 py-0.5 font-mono-tabular text-[11px] font-bold cursor-pointer ${
                      Math.abs(transitionDur - sec) < 0.05
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 5. Color Filter, Intensity & Vignette */}
          <div className="border-t border-[var(--border-subtle)] pt-4 space-y-3">
            <div>
              <span className="block text-xs font-bold text-[var(--text-primary)]">
                {ui.filterTitle}
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {FILTER_ORDER.map((fid) => (
                  <button
                    key={fid}
                    type="button"
                    disabled={isRecording}
                    onClick={() => setColorFilter(fid)}
                    className={`rounded-lg border px-2 py-1.5 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                      colorFilter === fid
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/80 text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    {ui.filters[fid]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
                <span>{ui.intensityLabel}</span>
                <span className="font-mono-tabular">{Math.round(intensity * 100)}%</span>
              </label>
              <input
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={intensity}
                onChange={(e) => setIntensity(Number(e.target.value))}
                className="mt-1 w-full accent-[var(--btn-primary)]"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={vignette}
                onChange={(e) => setVignette(e.target.checked)}
                className="accent-[var(--btn-primary)]"
              />
              <span>{ui.vignetteLabel}</span>
            </label>
          </div>

          {/* 6. Export Button */}
          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              disabled={slides.length === 0 || isRecording}
              onClick={() => void handleExportVideo()}
              className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl brand-gradient px-5 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-55 cursor-pointer"
            >
              {isRecording ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span className="font-mono-tabular">{ui.renderingBtn(recordPct)}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>{ui.exportBtn(bestMime.ext)}</span>
                </>
              )}
            </button>

            {isRecording && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-page)]">
                <div
                  className="h-full brand-gradient transition-[width] duration-100"
                  style={{ width: `${recordPct}%` }}
                />
              </div>
            )}

            {recordError && <p className="text-xs font-semibold text-rose-500">{recordError}</p>}
          </div>
        </div>

        {/* Live Canvas Preview & Exported Result Column */}
        <div className="space-y-4 lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-[var(--text-primary)]">
                {ui.livePreviewTitle} ·{' '}
                <span className="font-mono-tabular text-[var(--text-secondary)]">
                  {dims.w}×{dims.h} · {totalDuration.toFixed(1)}s
                </span>
                {slides.length > 0 && (
                  <span className="ms-2 rounded-md bg-[var(--purple-panel)] px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-[var(--accent-text)]">
                    {ui.slideIndicator(Math.min(activeSlideIdx + 1, slides.length), slides.length)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isRecording || slides.length < 2}
                  onClick={() => jumpToSlide((activeSlideIdx - 1 + slides.length) % slides.length)}
                  aria-label={ui.movePrev}
                  className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40 cursor-pointer"
                >
                  <SkipBack className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isRecording || slides.length === 0}
                  onClick={() => setIsPlaying((p) => !p)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50 cursor-pointer"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPlaying ? ui.pause : ui.play}</span>
                </button>
                <button
                  type="button"
                  disabled={isRecording || slides.length < 2}
                  onClick={() => jumpToSlide((activeSlideIdx + 1) % slides.length)}
                  aria-label={ui.moveNext}
                  className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40 cursor-pointer"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isRecording || slides.length === 0}
                  onClick={() => {
                    timeSecRef.current = 0;
                    setDisplayTimeSec(0);
                    setActiveSlideIdx(0);
                    setIsPlaying(true);
                  }}
                  aria-label={ui.replay}
                  title={ui.replay}
                  className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="relative flex min-h-[260px] items-center justify-center rounded-xl bg-black p-3">
              {slides.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 px-4 py-12 text-center">
                  <Film className="h-10 w-10 text-zinc-500" />
                  <p className="max-w-sm text-sm text-zinc-300">{ui.emptyPrompt}</p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-lg brand-gradient px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <Upload className="h-4 w-4" />
                    <span>{ui.addPhotos}</span>
                  </button>
                </div>
              ) : (
                <canvas
                  ref={canvasRef}
                  width={dims.w}
                  height={dims.h}
                  className="max-h-[480px] w-auto max-w-full rounded-lg shadow-2xl"
                />
              )}
            </div>

            {/* Scrubber with slide tick marks */}
            {totalDuration > 0 && (
              <div className="mt-3 flex items-center gap-3">
                <div className="relative flex-1">
                  <input
                    type="range"
                    min={0}
                    max={totalDuration}
                    step={0.05}
                    value={Math.min(displayTimeSec, totalDuration)}
                    disabled={isRecording}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setIsPlaying(false);
                      timeSecRef.current = val;
                      setDisplayTimeSec(val);
                      const ctx = canvasRef.current?.getContext('2d');
                      const resolved = resolveTimelineAt(val, layout);
                      if (ctx && resolved) {
                        renderTimelineFrame(ctx, resolved, renderOpts);
                        setActiveSlideIdx(
                          resolved.kind === 'single' ? resolved.segment.index : resolved.toSeg.index
                        );
                      }
                    }}
                    className="relative z-10 w-full accent-[var(--btn-primary)]"
                  />
                  <div className="pointer-events-none flex justify-between px-1 text-[9px] font-mono-tabular text-[var(--text-secondary)]">
                    <span>0.0s</span>
                    <span>{totalDuration.toFixed(1)}s</span>
                  </div>
                </div>
                <span className="w-12 text-end font-mono-tabular text-xs font-semibold text-[var(--text-secondary)]">
                  {displayTimeSec.toFixed(1)}s
                </span>
              </div>
            )}
          </div>

          {exportedUrl && (
            <div className="rounded-2xl border border-emerald-500/35 bg-[var(--bg-surface)] p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    {ui.videoReadyTitle}
                  </h3>
                  <p className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                    {exportedExt.toUpperCase()} · {exportedSizeMB} MB · {exportedDuration}s · {dims.w}×{dims.h}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadVideo}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg brand-gradient px-4 py-2 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{ui.downloadVideo(exportedExt)}</span>
                </button>
              </div>
              <video
                src={exportedUrl}
                controls
                loop
                playsInline
                className="mx-auto max-h-[380px] w-auto max-w-full rounded-xl border border-[var(--border-subtle)] bg-black"
              />
            </div>
          )}
        </div>
      </div>

      {/* Multi-Image Storyboard / Timeline Strip */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">{ui.timelineTitle}</h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{ui.timelineSubtitle}</p>
          </div>
          <div className="font-mono-tabular text-xs font-bold text-[var(--accent-text)]">
            {ui.photosCount(slides.length, MAX_SLIDES)} · {ui.totalDurationLabel(totalDuration.toFixed(1))}
          </div>
        </div>

        {/* Scrollable Filmstrip */}
        <div className="flex gap-3 overflow-x-auto pb-2">
          {slides.map((slide, idx) => {
            const isSelected = slide.id === selectedSlideId;
            const isActivePlay = idx === activeSlideIdx && slides.length > 0;
            const effectiveMotion = resolveSlideMotion(slide, idx, globalMotion);
            return (
              <div
                key={slide.id}
                draggable={!isRecording}
                onDragStart={() => setDragSlideIdx(idx)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverIdx(idx);
                }}
                onDragLeave={() => setDragOverIdx((curr) => (curr === idx ? null : curr))}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragSlideIdx !== null && dragSlideIdx !== idx) {
                    moveSlide(dragSlideIdx, idx);
                  }
                  setDragSlideIdx(null);
                  setDragOverIdx(null);
                }}
                onDragEnd={() => {
                  setDragSlideIdx(null);
                  setDragOverIdx(null);
                }}
                onClick={() => jumpToSlide(idx)}
                className={`group relative w-36 shrink-0 rounded-xl border p-2 transition-colors cursor-pointer ${
                  dragOverIdx === idx
                    ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/50'
                    : isSelected
                    ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/35'
                    : isActivePlay
                    ? 'border-emerald-500/60 bg-[var(--bg-page)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-page)] hover:border-[var(--btn-primary)]/45'
                }`}
              >
                <div className="relative h-24 w-full overflow-hidden rounded-lg bg-black">
                  <img
                    src={slide.thumbUrl}
                    alt={slide.name}
                    draggable={false}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute start-1.5 top-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-white">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="absolute bottom-1.5 end-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-emerald-300">
                    {slide.duration}s
                  </span>
                  <span className="absolute end-1.5 top-1.5 rounded bg-black/60 p-0.5 text-white/80">
                    <GripVertical className="h-3 w-3" />
                  </span>
                </div>

                <p className="mt-1.5 truncate text-[10px] font-semibold text-[var(--text-primary)]">
                  {ui.motions[effectiveMotion].label}
                </p>

                <div
                  className="mt-1.5 flex items-center justify-between gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={isRecording || idx === 0}
                      onClick={() => moveSlide(idx, idx - 1)}
                      aria-label={ui.movePrev}
                      title={ui.movePrev}
                      className="flex h-6 w-6 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-35 cursor-pointer"
                    >
                      <PrevArrow className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isRecording || idx === slides.length - 1}
                      onClick={() => moveSlide(idx, idx + 1)}
                      aria-label={ui.moveNext}
                      title={ui.moveNext}
                      className="flex h-6 w-6 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-35 cursor-pointer"
                    >
                      <NextArrow className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={isRecording}
                    onClick={() => removeSlide(slide.id)}
                    aria-label={ui.removeSlide}
                    title={ui.removeSlide}
                    className="flex h-6 w-6 items-center justify-center rounded border border-rose-500/25 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 disabled:opacity-35 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}

          {slides.length < MAX_SLIDES && (
            <button
              type="button"
              disabled={isRecording || isLoadingFiles}
              onClick={() => fileInputRef.current?.click()}
              className="flex h-[158px] w-28 shrink-0 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] transition-colors hover:border-[var(--btn-primary)] hover:text-[var(--accent-text)] disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-6 w-6" />
              <span className="text-[11px] font-bold">{ui.addMoreTile}</span>
            </button>
          )}
        </div>

        {/* Selected Slide Inspector Bar */}
        {selectedSlide && (
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
            <div className="text-xs font-bold text-[var(--accent-text)]">
              {ui.selectedSlideLabel(selectedSlideIndex + 1)}
            </div>

            {/* Per-slide Duration */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                {ui.slideDurationLabel}:
              </span>
              {SLIDE_DURATIONS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  disabled={isRecording}
                  onClick={() => updateSlide(selectedSlide.id, { duration: sec })}
                  className={`rounded-md border px-2 py-0.5 font-mono-tabular text-[11px] font-bold cursor-pointer ${
                    selectedSlide.duration === sec
                      ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  }`}
                >
                  {sec}s
                </button>
              ))}
              {slides.length > 1 && (
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => applyDurationToAll(selectedSlide.duration)}
                  className="ms-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-text)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  {ui.applyAllDuration}
                </button>
              )}
            </div>

            {/* Per-slide Motion Override */}
            <div className="flex items-center gap-1.5">
              <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
                {ui.slideMotionOverride}:
              </label>
              <select
                disabled={isRecording}
                value={selectedSlide.motionOverride ?? ''}
                onChange={(e) =>
                  updateSlide(selectedSlide.id, {
                    motionOverride: e.target.value
                      ? (e.target.value as ConcreteMotionPreset)
                      : undefined,
                  })
                }
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)]"
              >
                <option value="">{ui.useGlobalMotion}</option>
                {CONCRETE_MOTIONS.map((m) => (
                  <option key={m} value={m}>
                    {ui.motions[m].label}
                  </option>
                ))}
              </select>
            </div>

            {/* Per-slide Focus Override (shown in Smart Cover mode) */}
            {fitMode === 'cover-focus' && (
              <div className="flex items-center gap-1.5">
                <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  {ui.slideFocusOverride}:
                </label>
                <select
                  disabled={isRecording}
                  value={selectedSlide.focusOverride ?? ''}
                  onChange={(e) =>
                    updateSlide(selectedSlide.id, {
                      focusOverride: e.target.value
                        ? (e.target.value as FocusPosition)
                        : undefined,
                    })
                  }
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)]"
                >
                  <option value="">{ui.useGlobalFocus}</option>
                  <option value="top">{ui.focusTop}</option>
                  <option value="center">{ui.focusCenter}</option>
                  <option value="bottom">{ui.focusBottom}</option>
                </select>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
