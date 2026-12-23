import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FolderArchive,
  Grid,
  Heart,
  ImagePlus,
  Loader2,
  MessageCircle,
  MoveHorizontal,
  Plus,
  Repeat2,
  RotateCcw,
  Send,
  ThumbsUp,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  CAROUSEL_UI,
  type BoardMode,
  type CarouselAspect,
  type CarouselFilterId,
  type CarouselFitMode,
  type ExportFormat,
  type MockupPreviewMode,
  type SwipePosition,
  type SwipeStyle,
  type WatermarkCorner,
} from '../../i18n/carouselStrings.ts';
import {
  SLIDE_DIMENSIONS,
  applySharpnessToCanvas,
  createDemoPanoramaCanvas,
  drawSwipeIndicatorOnSlide,
  drawWatermarkOnSlide,
  loadImageFromFile,
  renderCollageMasterCanvas,
  renderPanoramaMasterCanvas,
  type CollagePhoto,
} from '../../lib/carouselStudioEngine.ts';
import { WorkflowHandoffBar } from './WorkflowHandoffBar.tsx';

interface SlideOutput {
  index: number;
  dataUrl: string;
  blob: Blob;
  filename: string;
  width: number;
  height: number;
}

const SWIPE_COLORS = ['#FFFFFF', '#0F172A', '#FDE047', '#EC4899', '#38BDF8', '#A855F7'];
const BG_SWATCHES = ['#0F172A', '#000000', '#FFFFFF', '#F3F4F6', '#3B0764'];
const FILTER_ORDER: CarouselFilterId[] = ['natural', 'warm-cinema', 'high-contrast', 'bw'];
const SWIPE_STYLE_ORDER: SwipeStyle[] = ['circle-arrow', 'pill-badge', 'progress-dots', 'page-counter'];
const SWIPE_POS_ORDER: SwipePosition[] = ['bottom-right', 'bottom-left', 'middle-edge'];
const WM_CORNER_ORDER: WatermarkCorner[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

export function CarouselSplitterWorkbench() {
  const { lang } = useApp();
  const ui = CAROUSEL_UI[lang] ?? CAROUSEL_UI.en;
  const appIsRtl = lang === 'ar';

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const collageInputRef = useRef<HTMLInputElement | null>(null);
  const pointerStartX = useRef<number | null>(null);

  // Source & Board Mode
  const [boardMode, setBoardMode] = useState<BoardMode>('panorama');
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [sourceName, setSourceName] = useState<string>('carousel-story');
  const [isDemo, setIsDemo] = useState<boolean>(true);
  const [collagePhotos, setCollagePhotos] = useState<CollagePhoto[]>([]);
  const [collageGap, setCollageGap] = useState<number>(24);
  const [collageBg, setCollageBg] = useState<string>('#0F172A');

  // Slicing & Framing
  const [slideCount, setSlideCount] = useState<number>(3);
  const [aspect, setAspect] = useState<CarouselAspect>('4:5');
  const [fitMode, setFitMode] = useState<CarouselFitMode>('cover');
  const [padColor, setPadColor] = useState<string>('#0F172A');
  const [zoom, setZoom] = useState<number>(1);
  const [panX, setPanX] = useState<number>(0);
  const [panY, setPanY] = useState<number>(0);
  const [showGrid, setShowGrid] = useState<boolean>(true);

  // Smart Swipe Indicators
  const [swipeEnabled, setSwipeEnabled] = useState<boolean>(true);
  const [swipeStyle, setSwipeStyle] = useState<SwipeStyle>('pill-badge');
  const [swipePosition, setSwipePosition] = useState<SwipePosition>(
    appIsRtl ? 'bottom-left' : 'bottom-right'
  );
  const [swipeColor, setSwipeColor] = useState<string>('#FFFFFF');
  const [swipeSize, setSwipeSize] = useState<number>(1);
  const [swipeRtl, setSwipeRtl] = useState<boolean>(appIsRtl);

  // Styling & Branding
  const [filterId, setFilterId] = useState<CarouselFilterId>('natural');
  const [brightness, setBrightness] = useState<number>(100);
  const [sharpness, setSharpness] = useState<number>(0);
  const [watermarkText, setWatermarkText] = useState<string>('');
  const [watermarkCorner, setWatermarkCorner] = useState<WatermarkCorner>('top-left');
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(0.78);

  // Export & Previews
  const [format, setFormat] = useState<ExportFormat>('png');
  const [jpgQuality, setJpgQuality] = useState<number>(92);
  const [mockupMode, setMockupMode] = useState<MockupPreviewMode>('instagram');
  const [showPanoramaSeams, setShowPanoramaSeams] = useState<boolean>(true);
  const [activeSlide, setActiveSlide] = useState<number>(0);
  const [copiedSizes, setCopiedSizes] = useState<boolean>(false);

  // Outputs
  const [masterPreviewUrl, setMasterPreviewUrl] = useState<string | null>(null);
  const [slides, setSlides] = useState<SlideOutput[]>([]);
  const [isExportingZip, setIsExportingZip] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [dragCollageIdx, setDragCollageIdx] = useState<number | null>(null);

  // Keep default swipe direction aligned with app language switches
  useEffect(() => {
    setSwipeRtl(lang === 'ar');
  }, [lang]);

  // Built-in panoramic demo canvas on mount
  useEffect(() => {
    if (!isDemo || boardMode !== 'panorama') return;
    const canvas = createDemoPanoramaCanvas(slideCount, aspect);
    const img = new Image();
    img.onload = () => setSourceImg(img);
    img.src = canvas.toDataURL('image/png');
  }, [isDemo, boardMode, aspect, slideCount]);

  useEffect(() => {
    setActiveSlide((prev) => Math.min(prev, Math.max(0, slideCount - 1)));
  }, [slideCount]);

  const handleLoadPanorama = useCallback(async (file: File) => {
    const loaded = await loadImageFromFile(file);
    if (!loaded) return;
    setIsDemo(false);
    setBoardMode('panorama');
    setSourceName(file.name.replace(/\.[^.]+$/, '') || 'carousel');
    setSourceImg(loaded.img);
    setZoom(1);
    setPanX(0);
    setPanY(0);
    setActiveSlide(0);
  }, []);

  const handleAddCollageFiles = useCallback(async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;
    const nextPhotos: CollagePhoto[] = [];
    for (const f of files) {
      const loaded = await loadImageFromFile(f);
      if (!loaded) continue;
      nextPhotos.push({
        id: `col-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: f.name.replace(/\.[^.]+$/, '') || 'photo',
        img: loaded.img,
        thumbUrl: loaded.dataUrl,
      });
    }
    if (nextPhotos.length === 0) return;
    setBoardMode('collage');
    setCollagePhotos((prev) => [...prev, ...nextPhotos].slice(0, 12));
    setIsDemo(false);
  }, []);

  const moveCollagePhoto = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= collagePhotos.length || fromIdx === toIdx) return;
    setCollagePhotos((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, item);
      return copy;
    });
  };

  const removeCollagePhoto = (id: string) => {
    setCollagePhotos((prev) => prev.filter((p) => p.id !== id));
  };

  // Debounced full-resolution slicing pipeline (master + swipe indicators + sharpness + watermark)
  useEffect(() => {
    if (boardMode === 'panorama' && !sourceImg) {
      setSlides([]);
      setMasterPreviewUrl(null);
      return;
    }
    if (boardMode === 'collage' && collagePhotos.length === 0) {
      setSlides([]);
      setMasterPreviewUrl(null);
      return;
    }

    let cancelled = false;
    setIsGenerating(true);

    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      const { w: slideW, h: slideH } = SLIDE_DIMENSIONS[aspect];
      const totalOutW = slideW * slideCount;
      const totalOutH = slideH;

      const master =
        boardMode === 'collage'
          ? renderCollageMasterCanvas({
              photos: collagePhotos,
              totalOutW,
              totalOutH,
              gapPx: collageGap,
              bgColor: collageBg,
              fitMode,
              filterId,
              brightness,
            })
          : renderPanoramaMasterCanvas({
              sourceImg: sourceImg!,
              totalOutW,
              totalOutH,
              fitMode,
              padColor,
              zoom,
              panX,
              panY,
              filterId,
              brightness,
            });

      // Downscaled preview URL for the interactive grid overlay
      const previewMaxW = 1600;
      const pScale = Math.min(1, previewMaxW / totalOutW);
      const pCanvas = document.createElement('canvas');
      pCanvas.width = Math.round(totalOutW * pScale);
      pCanvas.height = Math.round(totalOutH * pScale);
      const pCtx = pCanvas.getContext('2d');
      if (pCtx) {
        pCtx.drawImage(master, 0, 0, pCanvas.width, pCanvas.height);
        setMasterPreviewUrl(pCanvas.toDataURL('image/jpeg', 0.86));
      }

      const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
      const ext = format === 'jpg' ? 'jpg' : 'png';
      const quality = format === 'jpg' ? jpgQuality / 100 : undefined;

      const generated: SlideOutput[] = [];
      for (let i = 0; i < slideCount; i++) {
        if (cancelled) return;
        const sCanvas = document.createElement('canvas');
        sCanvas.width = slideW;
        sCanvas.height = slideH;
        const sCtx = sCanvas.getContext('2d');
        if (!sCtx) continue;

        sCtx.drawImage(master, i * slideW, 0, slideW, slideH, 0, 0, slideW, slideH);

        if (sharpness > 1) {
          applySharpnessToCanvas(sCanvas, sharpness);
        }

        if (swipeEnabled) {
          drawSwipeIndicatorOnSlide(sCtx, slideW, slideH, i, slideCount, {
            enabled: swipeEnabled,
            style: swipeStyle,
            position: swipePosition,
            color: swipeColor,
            size: swipeSize,
            rtl: swipeRtl,
            badgeText: ui.swipeTextBadge,
          });
        }

        if (watermarkText.trim()) {
          drawWatermarkOnSlide(sCtx, slideW, slideH, {
            text: watermarkText,
            corner: watermarkCorner,
            opacity: watermarkOpacity,
          });
        }

        const blob = await new Promise<Blob>((resolve) =>
          sCanvas.toBlob((b) => resolve(b ?? new Blob()), mime, quality)
        );
        if (cancelled) return;
        const dataUrl = sCanvas.toDataURL(mime, quality);
        generated.push({
          index: i + 1,
          dataUrl,
          blob,
          filename: `${sourceName}-slide-${String(i + 1).padStart(2, '0')}.${ext}`,
          width: slideW,
          height: slideH,
        });
      }

      if (!cancelled) {
        setSlides(generated);
        setIsGenerating(false);
      }
    }, 130);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    boardMode,
    sourceImg,
    sourceName,
    collagePhotos,
    collageGap,
    collageBg,
    aspect,
    slideCount,
    fitMode,
    padColor,
    zoom,
    panX,
    panY,
    filterId,
    brightness,
    sharpness,
    swipeEnabled,
    swipeStyle,
    swipePosition,
    swipeColor,
    swipeSize,
    swipeRtl,
    ui.swipeTextBadge,
    watermarkText,
    watermarkCorner,
    watermarkOpacity,
    format,
    jpgQuality,
  ]);

  const totalSizeKB = useMemo(
    () => Math.round(slides.reduce((acc, s) => acc + s.blob.size, 0) / 1024),
    [slides]
  );

  const downloadSlide = (slide: SlideOutput) => {
    const a = document.createElement('a');
    a.href = slide.dataUrl;
    a.download = slide.filename;
    a.click();
  };

  const downloadAllAsZip = async () => {
    if (slides.length === 0 || isExportingZip) return;
    setIsExportingZip(true);
    try {
      const zip = new JSZip();
      slides.forEach((s) => zip.file(s.filename, s.blob));
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${sourceName}-carousel-${slides.length}slides.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } finally {
      setIsExportingZip(false);
    }
  };

  const handleCopySizes = async () => {
    try {
      await navigator.clipboard.writeText(ui.recommendText);
      setCopiedSizes(true);
      setTimeout(() => setCopiedSizes(false), 2200);
    } catch {
      // Clipboard blocked fallback silently
    }
  };

  const handleHandoffFiles = useCallback(async (): Promise<File[]> => {
    return slides.map(
      (s) =>
        new File([s.blob], s.filename, {
          type: format === 'jpg' ? 'image/jpeg' : 'image/png',
        })
    );
  }, [slides, format]);

  const slideDims = SLIDE_DIMENSIONS[aspect];
  const handleDisplay = watermarkText.trim() || '@imagesolutions';
  const PrevIcon = appIsRtl ? ChevronRight : ChevronLeft;
  const NextIcon = appIsRtl ? ChevronLeft : ChevronRight;

  return (
    <div className="space-y-6">
      {/* Top Upload & Board Mode Bar */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (e.dataTransfer.types.includes('Files')) setIsDraggingFile(true);
        }}
        onDragLeave={() => setIsDraggingFile(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFile(false);
          const dropped = e.dataTransfer.files;
          if (!dropped || dropped.length === 0) return;
          if (boardMode === 'collage' || dropped.length > 1) {
            void handleAddCollageFiles(dropped);
          } else {
            void handleLoadPanorama(dropped[0]);
          }
        }}
        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-dashed p-4 transition-colors ${
          isDraggingFile
            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
        }`}
      >
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
            <button
              type="button"
              onClick={() => setBoardMode('panorama')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                boardMode === 'panorama'
                  ? 'bg-[var(--btn-primary)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {ui.modePanorama}
            </button>
            <button
              type="button"
              onClick={() => setBoardMode('collage')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                boardMode === 'collage'
                  ? 'bg-[var(--btn-primary)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {ui.modeCollage}
            </button>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[var(--accent-text)]">{ui.studioTag}</p>
            <p className="truncate text-xs text-[var(--text-secondary)]">
              {isDemo ? ui.demoBanner : `${sourceName} · ${slideDims.w * slideCount}×${slideDims.h}px`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleLoadPanorama(f);
              e.target.value = '';
            }}
          />
          <input
            ref={collageInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) void handleAddCollageFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{ui.uploadPanorama}</span>
          </button>
          <button
            type="button"
            onClick={() => collageInputRef.current?.click()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--btn-primary)]/45 bg-[var(--purple-panel)]/55 px-3.5 py-1.5 text-xs font-bold text-[var(--accent-text)] hover:bg-[var(--purple-panel)] cursor-pointer"
          >
            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{ui.addCollagePhotos}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setBoardMode('panorama');
              setIsDemo(true);
              setSourceName('carousel-story');
              setZoom(1);
              setPanX(0);
              setPanY(0);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{ui.resetDemo}</span>
          </button>
        </div>
      </div>

      {/* Collage Board Manager (Visible in Multi-Photo Collage mode) */}
      {boardMode === 'collage' && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">{ui.collageTitle}</h3>
              <p className="text-xs text-[var(--text-secondary)]">{ui.collageHint}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <span>{ui.collageGapLabel}</span>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={4}
                  value={collageGap}
                  onChange={(e) => setCollageGap(Number(e.target.value))}
                  className="w-24 accent-[var(--btn-primary)]"
                />
                <span className="font-mono-tabular w-9">{collageGap}px</span>
              </div>
              <div className="flex items-center gap-1.5">
                {BG_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={hex}
                    onClick={() => setCollageBg(hex)}
                    className={`h-5 w-5 rounded border cursor-pointer ${
                      collageBg.toUpperCase() === hex ? 'ring-2 ring-[var(--btn-primary)] border-white' : 'border-[var(--border-subtle)]'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <input
                  type="color"
                  value={collageBg}
                  onChange={(e) => setCollageBg(e.target.value)}
                  className="h-5 w-7 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0"
                />
              </div>
            </div>
          </div>

          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {collagePhotos.map((p, idx) => (
              <div
                key={p.id}
                draggable
                onDragStart={() => setDragCollageIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragCollageIdx !== null && dragCollageIdx !== idx) {
                    moveCollagePhoto(dragCollageIdx, idx);
                  }
                  setDragCollageIdx(null);
                }}
                className="w-28 shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1.5 cursor-grab"
              >
                <div className="relative h-20 w-full overflow-hidden rounded-lg bg-black">
                  <img src={p.thumbUrl} alt={p.name} draggable={false} className="h-full w-full object-cover" />
                  <span className="absolute start-1 top-1 rounded bg-black/75 px-1 font-mono-tabular text-[9px] font-bold text-white">
                    {idx + 1}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveCollagePhoto(idx, idx - 1)}
                      aria-label={ui.collageMovePrev}
                      className="flex h-6 w-6 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] disabled:opacity-35 cursor-pointer"
                    >
                      <PrevIcon className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === collagePhotos.length - 1}
                      onClick={() => moveCollagePhoto(idx, idx + 1)}
                      aria-label={ui.collageMoveNext}
                      className="flex h-6 w-6 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] disabled:opacity-35 cursor-pointer"
                    >
                      <NextIcon className="h-3 w-3" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeCollagePhoto(p.id)}
                    aria-label={ui.collageRemove}
                    className="flex h-6 w-6 items-center justify-center rounded bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => collageInputRef.current?.click()}
              className="flex h-[118px] w-24 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--btn-primary)] hover:text-[var(--accent-text)] cursor-pointer"
            >
              <Plus className="h-5 w-5" />
              <span className="text-[10px] font-bold">{ui.collageAddBtn}</span>
            </button>
          </div>
          {collagePhotos.length === 0 && (
            <p className="mt-2 text-xs text-[var(--text-secondary)]">{ui.collageEmpty}</p>
          )}
        </section>
      )}

      {/* Main Split Controls Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Card 1: Slides, Aspect & Framing */}
        <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
              <span>{ui.slideCountLabel}</span>
              <span className="rounded-md bg-[var(--purple-panel)] px-2 py-0.5 font-mono-tabular text-[var(--accent-text)]">
                {slideCount}
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={10}
              step={1}
              value={slideCount}
              onChange={(e) => setSlideCount(Number(e.target.value))}
              className="mt-2 w-full accent-[var(--btn-primary)]"
            />
            <div className="flex justify-between text-[10px] font-mono-tabular text-[var(--text-secondary)]">
              <span>2</span>
              <span>6</span>
              <span>10</span>
            </div>
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-3">
            <span className="block text-xs font-bold text-[var(--text-primary)]">{ui.aspectLabel}</span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(
                [
                  { id: '1:1', desc: ui.ratioSquareDesc },
                  { id: '4:5', desc: ui.ratioPortraitDesc },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setAspect(r.id)}
                  className={`rounded-xl border px-2.5 py-2 text-start transition-colors cursor-pointer ${
                    aspect === r.id
                      ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/70 text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                  }`}
                >
                  <div className="font-mono-tabular text-xs font-bold">{r.id}</div>
                  <div className="text-[10px] text-[var(--text-secondary)]">{r.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-3">
            <span className="block text-xs font-bold text-[var(--text-primary)]">{ui.fitModeLabel}</span>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'cover', label: ui.fitCover },
                  { id: 'blur-fill', label: ui.fitBlur },
                  { id: 'contain', label: ui.fitContain },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setFitMode(m.id)}
                  className={`rounded-lg border px-1.5 py-1.5 text-[10px] font-bold transition-colors cursor-pointer ${
                    fitMode === m.id
                      ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {fitMode === 'contain' && (
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                <span>{ui.padColorLabel}</span>
                <div className="flex items-center gap-1">
                  {BG_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setPadColor(hex)}
                      className={`h-5 w-5 rounded border cursor-pointer ${padColor.toUpperCase() === hex ? 'ring-2 ring-[var(--btn-primary)]' : 'border-[var(--border-subtle)]'}`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={padColor}
                    onChange={(e) => setPadColor(e.target.value)}
                    className="h-5 w-7 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0"
                  />
                </div>
              </div>
            )}
          </div>

          {boardMode === 'panorama' && (
            <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-secondary)]">
                <span>{ui.zoomLabel}: <span className="font-mono-tabular">{Math.round(zoom * 100)}%</span></span>
                <button
                  type="button"
                  onClick={() => { setZoom(1); setPanX(0); setPanY(0); }}
                  className="text-[10px] font-bold text-[var(--accent-text)] hover:underline cursor-pointer"
                >
                  {ui.resetFraming}
                </button>
              </div>
              <input type="range" min={1} max={2.4} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-full accent-[var(--btn-primary)]" />
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[10px] text-[var(--text-secondary)]">
                  {ui.panXLabel}
                  <input type="range" min={-100} max={100} step={2} value={panX} onChange={(e) => setPanX(Number(e.target.value))} className="mt-0.5 w-full accent-[var(--btn-primary)]" />
                </label>
                <label className="text-[10px] text-[var(--text-secondary)]">
                  {ui.panYLabel}
                  <input type="range" min={-100} max={100} step={2} value={panY} onChange={(e) => setPanY(Number(e.target.value))} className="mt-0.5 w-full accent-[var(--btn-primary)]" />
                </label>
              </div>
            </div>
          )}

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer">
            <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} className="accent-[var(--btn-primary)]" />
            <Grid className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <span>{ui.showGridLabel}</span>
          </label>
        </div>

        {/* Card 2: Smart Swipe Indicators & Badges */}
        <div className="space-y-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-primary)]">{ui.swipeSectionTitle}</span>
            <input
              type="checkbox"
              checked={swipeEnabled}
              onChange={(e) => setSwipeEnabled(e.target.checked)}
              aria-label={ui.swipeEnableLabel}
              className="h-4 w-4 accent-[var(--btn-primary)] cursor-pointer"
            />
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">{ui.swipeHiddenLastNote}</p>

          <div className={`space-y-3 ${!swipeEnabled ? 'opacity-45 pointer-events-none' : ''}`}>
            <div>
              <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">{ui.swipeStyleLabel}</span>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {SWIPE_STYLE_ORDER.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSwipeStyle(st)}
                    className={`rounded-lg border px-2 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                      swipeStyle === st
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/75 text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                    }`}
                  >
                    {ui.swipeStyles[st]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">{ui.swipePositionLabel}</span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {SWIPE_POS_ORDER.map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setSwipePosition(pos)}
                    className={`rounded-lg border px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
                      swipePosition === pos
                        ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                    }`}
                  >
                    {ui.swipePositions[pos]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">{ui.swipeColorLabel}</span>
              <div className="flex items-center gap-1.5">
                {SWIPE_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setSwipeColor(hex)}
                    className={`h-5 w-5 rounded-full border cursor-pointer ${
                      swipeColor.toUpperCase() === hex ? 'ring-2 ring-[var(--btn-primary)] border-white' : 'border-[var(--border-subtle)]'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <input
                  type="color"
                  value={swipeColor}
                  onChange={(e) => setSwipeColor(e.target.value)}
                  className="h-5 w-7 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 items-center">
              <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
                {ui.swipeSizeLabel}: <span className="font-mono-tabular">{Math.round(swipeSize * 100)}%</span>
                <input type="range" min={0.7} max={1.4} step={0.05} value={swipeSize} onChange={(e) => setSwipeSize(Number(e.target.value))} className="mt-1 w-full accent-[var(--btn-primary)]" />
              </label>
              <div>
                <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">{ui.swipeDirectionLabel}</span>
                <div className="mt-1 flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setSwipeRtl(true)}
                    className={`flex-1 rounded py-1 text-[10px] font-bold cursor-pointer ${swipeRtl ? 'bg-[var(--btn-primary)] text-white' : 'text-[var(--text-secondary)]'}`}
                  >
                    RTL ⬅
                  </button>
                  <button
                    type="button"
                    onClick={() => setSwipeRtl(false)}
                    className={`flex-1 rounded py-1 text-[10px] font-bold cursor-pointer ${!swipeRtl ? 'bg-[var(--btn-primary)] text-white' : 'text-[var(--text-secondary)]'}`}
                  >
                    LTR ➔
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Styling, Branding & Export */}
        <div className="space-y-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <span className="block text-xs font-bold text-[var(--text-primary)]">{ui.stylingTitle}</span>

          <div className="grid grid-cols-2 gap-1.5">
            {FILTER_ORDER.map((fid) => (
              <button
                key={fid}
                type="button"
                onClick={() => setFilterId(fid)}
                className={`rounded-lg border px-2 py-1.5 text-[11px] font-bold cursor-pointer ${
                  filterId === fid
                    ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/75 text-[var(--accent-text)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                }`}
              >
                {ui.filters[fid]}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
              {ui.brightnessLabel}: <span className="font-mono-tabular">{brightness}%</span>
              <input type="range" min={70} max={130} step={2} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="mt-0.5 w-full accent-[var(--btn-primary)]" />
            </label>
            <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
              {ui.sharpnessLabel}: <span className="font-mono-tabular">{sharpness}%</span>
              <input type="range" min={0} max={100} step={5} value={sharpness} onChange={(e) => setSharpness(Number(e.target.value))} className="mt-0.5 w-full accent-[var(--btn-primary)]" />
            </label>
          </div>

          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
            <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
              {ui.watermarkLabel}
              <input
                type="text"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                placeholder={ui.watermarkPlaceholder}
                dir="ltr"
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60"
              />
            </label>
            <div className="grid grid-cols-2 gap-2 items-center">
              <select
                value={watermarkCorner}
                onChange={(e) => setWatermarkCorner(e.target.value as WatermarkCorner)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)]"
              >
                {WM_CORNER_ORDER.map((c) => (
                  <option key={c} value={c}>{ui.watermarkCorners[c]}</option>
                ))}
              </select>
              <label className="text-[10px] text-[var(--text-secondary)]">
                {ui.watermarkOpacityLabel}: {Math.round(watermarkOpacity * 100)}%
                <input type="range" min={0.25} max={1} step={0.05} value={watermarkOpacity} onChange={(e) => setWatermarkOpacity(Number(e.target.value))} className="w-full accent-[var(--btn-primary)]" />
              </label>
            </div>
          </div>

          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">{ui.formatLabel}</span>
              <div className="flex gap-1.5">
                {(['png', 'jpg'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormat(fmt)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-bold uppercase cursor-pointer ${
                      format === fmt
                        ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>
            {format === 'jpg' && (
              <label className="block text-[10px] text-[var(--text-secondary)]">
                {ui.qualityLabel}: <span className="font-mono-tabular">{jpgQuality}%</span>
                <input type="range" min={60} max={100} step={2} value={jpgQuality} onChange={(e) => setJpgQuality(Number(e.target.value))} className="w-full accent-[var(--btn-primary)]" />
              </label>
            )}

            <button
              type="button"
              disabled={slides.length === 0 || isExportingZip || isGenerating}
              onClick={() => void downloadAllAsZip()}
              className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl brand-gradient px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-55 cursor-pointer"
            >
              {isExportingZip || isGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FolderArchive className="h-4 w-4" />
              )}
              <span>{isExportingZip ? ui.exportingZip : ui.downloadAllZip(slideCount)}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopySizes()}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              {copiedSizes ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedSizes ? ui.copiedSizesMsg : ui.copySizesBtn}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Cut Grid Overlay */}
      {masterPreviewUrl && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">{ui.gridSectionTitle}</h3>
              <p className="text-xs text-[var(--text-secondary)]">{ui.gridSectionHint}</p>
            </div>
            <div className="font-mono-tabular text-xs font-semibold text-[var(--accent-text)]">
              {slideCount} × ({slideDims.w}×{slideDims.h}) · {format.toUpperCase()}
              {totalSizeKB > 0 ? ` · ~${(totalSizeKB / 1024).toFixed(2)} MB` : ''}
            </div>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-black">
            <img src={masterPreviewUrl} alt="Panorama master" className="block h-auto w-full select-none" />
            {showGrid && (
              <div className="pointer-events-none absolute inset-0 flex">
                {Array.from({ length: slideCount }).map((_, i) => (
                  <div
                    key={i}
                    className={`relative flex-1 ${
                      i > 0 ? 'border-s-2 border-dashed border-cyan-300/90' : ''
                    } ${activeSlide === i ? 'bg-fuchsia-500/12' : ''}`}
                  >
                    <span className="absolute start-2 top-2 rounded-md bg-black/75 px-1.5 py-0.5 font-mono-tabular text-[11px] font-bold text-white">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Realistic Social Mockup Previews (Instagram / LinkedIn / Panoramic Strip) */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MoveHorizontal className="h-4 w-4 text-[var(--accent-text)]" />
            <h3 className="text-sm font-bold text-[var(--text-primary)]">{ui.previewSectionTitle}</h3>
          </div>

          <div className="flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
            {(
              [
                { id: 'instagram', label: ui.mockupInstagram },
                { id: 'linkedin', label: ui.mockupLinkedin },
                { id: 'panoramic', label: ui.mockupPanoramic },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMockupMode(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  mockupMode === tab.id
                    ? 'bg-[var(--btn-primary)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Instagram Mobile Post Mockup */}
        {mockupMode === 'instagram' && slides.length > 0 && (
          <div className="mx-auto max-w-[380px] overflow-hidden rounded-[26px] border border-[var(--border-subtle)] bg-[var(--bg-page)] shadow-xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-amber-400 via-fuchsia-500 to-cyan-400 p-[2px]">
                  <div className="flex h-full w-full items-center justify-center rounded-full bg-[var(--bg-surface)] text-[10px] font-black text-[var(--text-primary)]">
                    IS
                  </div>
                </div>
                <div>
                  <div className="text-xs font-bold text-[var(--text-primary)]" dir="ltr">
                    {handleDisplay}
                  </div>
                  <div className="text-[10px] text-[var(--text-secondary)]">{ui.instagramSubtitle}</div>
                </div>
              </div>
              <span className="font-mono-tabular text-[11px] font-bold text-[var(--text-secondary)]">
                {activeSlide + 1}/{slides.length}
              </span>
            </div>

            <div
              className="relative overflow-hidden bg-black touch-pan-y select-none"
              style={{ aspectRatio: aspect === '4:5' ? '4 / 5' : '1 / 1' }}
              onPointerDown={(e) => { pointerStartX.current = e.clientX; }}
              onPointerUp={(e) => {
                if (pointerStartX.current === null) return;
                const dx = e.clientX - pointerStartX.current;
                pointerStartX.current = null;
                if (Math.abs(dx) > 40) {
                  if (dx < 0) setActiveSlide((p) => Math.min(slides.length - 1, p + 1));
                  else setActiveSlide((p) => Math.max(0, p - 1));
                }
              }}
            >
              <div
                className="flex h-full transition-transform duration-300 ease-out"
                dir="ltr"
                style={{
                  width: `${slides.length * 100}%`,
                  transform: `translateX(-${(activeSlide * 100) / slides.length}%)`,
                }}
              >
                {slides.map((s) => (
                  <img
                    key={s.index}
                    src={s.dataUrl}
                    alt={s.filename}
                    draggable={false}
                    className="h-full w-full object-cover"
                    style={{ width: `${100 / slides.length}%` }}
                  />
                ))}
              </div>

              <button
                type="button"
                disabled={activeSlide === 0}
                onClick={() => setActiveSlide((p) => Math.max(0, p - 1))}
                className="absolute start-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white disabled:opacity-25 cursor-pointer"
                aria-label="Previous"
              >
                <PrevIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={activeSlide === slides.length - 1}
                onClick={() => setActiveSlide((p) => Math.min(slides.length - 1, p + 1))}
                className="absolute end-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white disabled:opacity-25 cursor-pointer"
                aria-label="Next"
              >
                <NextIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 text-[var(--text-primary)]">
                  <Heart className="h-5 w-5" />
                  <MessageCircle className="h-5 w-5" />
                  <Send className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-1" dir="ltr">
                  {slides.map((s, idx) => (
                    <button
                      key={s.index}
                      type="button"
                      onClick={() => setActiveSlide(idx)}
                      aria-label={`Slide ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        idx === activeSlide ? 'w-3.5 bg-sky-500' : 'w-1.5 bg-[var(--text-secondary)]/40'
                      }`}
                    />
                  ))}
                </div>
                <Bookmark className="h-5 w-5 text-[var(--text-primary)]" />
              </div>
              <p className="text-xs text-[var(--text-primary)]">
                <strong dir="ltr" className="me-1.5">{handleDisplay}</strong>
                <span className="text-[var(--text-secondary)]">{ui.instagramCaption}</span>
              </p>
            </div>
          </div>
        )}

        {/* LinkedIn Document Carousel Mockup */}
        {mockupMode === 'linkedin' && slides.length > 0 && (
          <div className="mx-auto max-w-[560px] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] shadow-lg">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-600 text-xs font-black text-white">
                  IN
                </div>
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]" dir="ltr">{handleDisplay}</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">{ui.linkedinRole}</div>
                </div>
              </div>
              <span className="rounded bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-500">
                {ui.linkedinDocLabel}
              </span>
            </div>

            <div className="relative bg-neutral-950">
              <img
                src={slides[activeSlide]?.dataUrl}
                alt={`Slide ${activeSlide + 1}`}
                className="mx-auto block max-h-[520px] w-auto max-w-full object-contain"
              />
              <button
                type="button"
                disabled={activeSlide === 0}
                onClick={() => setActiveSlide((p) => Math.max(0, p - 1))}
                className="absolute start-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-black/65 text-white border border-white/20 disabled:opacity-30 cursor-pointer"
                aria-label="Previous"
              >
                <PrevIcon className="h-5 w-5" />
              </button>
              <button
                type="button"
                disabled={activeSlide === slides.length - 1}
                onClick={() => setActiveSlide((p) => Math.min(slides.length - 1, p + 1))}
                className="absolute end-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-black/65 text-white border border-white/20 disabled:opacity-30 cursor-pointer"
                aria-label="Next"
              >
                <NextIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1"><ThumbsUp className="h-3.5 w-3.5" /> Like</span>
                <span className="inline-flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5" /> Comment</span>
                <span className="inline-flex items-center gap-1"><Repeat2 className="h-3.5 w-3.5" /> Repost</span>
              </div>
              <span className="font-mono-tabular font-bold text-[var(--text-primary)]">
                {activeSlide + 1} / {slides.length}
              </span>
            </div>
          </div>
        )}

        {/* Full Panoramic Strip Mockup */}
        {mockupMode === 'panoramic' && slides.length > 0 && (
          <div className="space-y-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={showPanoramaSeams}
                onChange={(e) => setShowPanoramaSeams(e.target.checked)}
                className="accent-[var(--btn-primary)]"
              />
              <span>{ui.panoramicSeamsToggle}</span>
            </label>
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-black p-2">
              <div className="flex w-max" dir="ltr">
                {slides.map((s, idx) => (
                  <div
                    key={s.index}
                    className={`relative w-56 shrink-0 ${
                      showPanoramaSeams && idx > 0 ? 'border-s border-dashed border-cyan-300/80' : ''
                    }`}
                  >
                    <img src={s.dataUrl} alt={s.filename} className="block h-auto w-full" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Export Summary & Individual Slide Downloads */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">{ui.slidesGalleryTitle}</h3>
            <p className="mt-0.5 font-mono-tabular text-xs text-[var(--text-secondary)]">
              {ui.exportSummaryTitle}: {slides.length} × {slideDims.w}×{slideDims.h}px · {format.toUpperCase()}
              {format === 'jpg' ? ` (${jpgQuality}%)` : ''} · {ui.totalEstimatedLabel}:{' '}
              {(totalSizeKB / 1024).toFixed(2)} MB
            </p>
          </div>
          <button
            type="button"
            disabled={slides.length === 0 || isExportingZip || isGenerating}
            onClick={() => void downloadAllAsZip()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg brand-gradient px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-55 cursor-pointer"
          >
            <FolderArchive className="h-4 w-4" aria-hidden="true" />
            <span>{isExportingZip ? ui.exportingZip : ui.downloadAllZip(slideCount)}</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {slides.map((slide) => (
            <div
              key={slide.index}
              className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]"
            >
              <div
                className="relative bg-black/10"
                style={{ aspectRatio: aspect === '4:5' ? '4 / 5' : '1 / 1' }}
              >
                <img src={slide.dataUrl} alt={slide.filename} className="h-full w-full object-cover" />
                <span className="absolute start-2 top-2 rounded-md bg-black/75 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-white">
                  #{String(slide.index).padStart(2, '0')}
                </span>
              </div>
              <div className="p-2">
                <button
                  type="button"
                  onClick={() => downloadSlide(slide)}
                  className="flex w-full items-center justify-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)] hover:text-[var(--accent-text)] cursor-pointer"
                >
                  <Download className="h-3 w-3" aria-hidden="true" />
                  <span>{ui.downloadSlide(slide.index)}</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {slides.length > 0 && (
          <WorkflowHandoffBar
            kind="image"
            getFiles={handleHandoffFiles}
            sourceLabel={slides[activeSlide]?.filename}
            className="mt-5"
          />
        )}
      </section>
    </div>
  );
}
