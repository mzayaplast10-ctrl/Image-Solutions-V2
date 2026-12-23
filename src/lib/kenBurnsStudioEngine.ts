import type {
  AspectFitMode,
  ColorFilterId,
  ConcreteMotionPreset,
  FocusPosition,
  MotionPreset,
  SlideDuration,
  TransitionType,
  VideoAspect,
} from '../i18n/kenBurnsStrings.ts';

export const MAX_SLIDES = 20;

export const VIDEO_DIMENSIONS: Record<VideoAspect, { w: number; h: number }> = {
  '9:16': { w: 720, h: 1280 },
  '16:9': { w: 1280, h: 720 },
  '1:1': { w: 1080, h: 1080 },
};

export const CONCRETE_MOTIONS: ConcreteMotionPreset[] = [
  'zoom-in',
  'zoom-out',
  'pan-left',
  'pan-right',
  'tilt-up',
  'tilt-down',
  'tilt-3d',
  'pulse',
  'diagonal-drift',
  'zoom-pan-combo',
];

export const COLOR_FILTER_CSS: Record<ColorFilterId, string> = {
  natural: 'none',
  'warm-cinema': 'sepia(0.24) contrast(1.08) saturate(1.2) brightness(0.98)',
  bw: 'grayscale(1) contrast(1.18) brightness(1.02)',
  vivid: 'saturate(1.38) contrast(1.1) brightness(1.03)',
};

export interface SlideItem {
  id: string;
  name: string;
  img: HTMLImageElement;
  thumbUrl: string;
  duration: SlideDuration;
  motionOverride?: ConcreteMotionPreset;
  focusOverride?: FocusPosition;
}

export interface TimelineSegment {
  slide: SlideItem;
  index: number;
  start: number;
  end: number;
  duration: number;
  overlapAfter: number;
}

export interface TimelineLayout {
  segments: TimelineSegment[];
  totalDuration: number;
}

export function easeInOutSine(x: number): number {
  return -(Math.cos(Math.PI * x) - 1) / 2;
}

export function resolveSlideMotion(
  slide: SlideItem,
  index: number,
  globalMotion: MotionPreset
): ConcreteMotionPreset {
  if (slide.motionOverride) return slide.motionOverride;
  if (globalMotion !== 'auto') return globalMotion;
  return CONCRETE_MOTIONS[index % CONCRETE_MOTIONS.length];
}

export function resolveSlideFocus(slide: SlideItem, globalFocus: FocusPosition): FocusPosition {
  return slide.focusOverride ?? globalFocus;
}

export function buildTimelineLayout(slides: SlideItem[], transitionDur: number): TimelineLayout {
  if (slides.length === 0) {
    return { segments: [], totalDuration: 0 };
  }
  const segments: TimelineSegment[] = [];
  let cursor = 0;
  for (let i = 0; i < slides.length; i++) {
    const s = slides[i];
    const next = slides[i + 1];
    const overlapAfter = next
      ? Math.min(transitionDur, s.duration * 0.42, next.duration * 0.42)
      : 0;
    const start = cursor;
    const end = start + s.duration;
    segments.push({
      slide: s,
      index: i,
      start,
      end,
      duration: s.duration,
      overlapAfter,
    });
    cursor = end - overlapAfter;
  }
  const last = segments[segments.length - 1];
  return {
    segments,
    totalDuration: last ? last.end : 0,
  };
}

export type ResolvedTimelineFrame =
  | {
      kind: 'single';
      segment: TimelineSegment;
      progress: number;
    }
  | {
      kind: 'transition';
      fromSeg: TimelineSegment;
      fromProgress: number;
      toSeg: TimelineSegment;
      toProgress: number;
      t: number; // 0..1 across overlap
    };

export function resolveTimelineAt(
  timeSec: number,
  layout: TimelineLayout
): ResolvedTimelineFrame | null {
  const { segments, totalDuration } = layout;
  if (segments.length === 0) return null;
  const clamped = Math.max(0, Math.min(totalDuration, timeSec));

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const next = segments[i + 1];
    if (next && seg.overlapAfter > 0 && clamped >= next.start && clamped <= seg.end) {
      const t = (clamped - next.start) / seg.overlapAfter;
      return {
        kind: 'transition',
        fromSeg: seg,
        fromProgress: Math.max(0, Math.min(1, (clamped - seg.start) / seg.duration)),
        toSeg: next,
        toProgress: Math.max(0, Math.min(1, (clamped - next.start) / next.duration)),
        t: Math.max(0, Math.min(1, t)),
      };
    }
    if (clamped <= seg.end || i === segments.length - 1) {
      return {
        kind: 'single',
        segment: seg,
        progress: Math.max(0, Math.min(1, (clamped - seg.start) / seg.duration)),
      };
    }
  }
  const last = segments[segments.length - 1];
  return { kind: 'single', segment: last, progress: 1 };
}

export function selectBestRecorderMime(): { mimeType: string; ext: 'mp4' | 'webm'; label: string } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: '', ext: 'webm', label: 'WebM' };
  }
  const candidates: Array<{ mime: string; ext: 'mp4' | 'webm'; label: string }> = [
    { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4', label: 'MP4 (H.264)' },
    { mime: 'video/mp4', ext: 'mp4', label: 'MP4' },
    { mime: 'video/webm;codecs=vp9', ext: 'webm', label: 'WebM (VP9)' },
    { mime: 'video/webm;codecs=vp8', ext: 'webm', label: 'WebM (VP8)' },
    { mime: 'video/webm', ext: 'webm', label: 'WebM' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mime)) {
      return { mimeType: c.mime, ext: c.ext, label: c.label };
    }
  }
  return { mimeType: '', ext: 'webm', label: 'WebM' };
}

// Cache pre-blurred background canvases for smooth 60fps playback across Safari/Chrome/Mobile
const blurCache = new Map<string, HTMLCanvasElement>();

export function clearBlurCacheForSlide(slideId?: string) {
  if (!slideId) {
    blurCache.clear();
    return;
  }
  for (const key of blurCache.keys()) {
    if (key.startsWith(`${slideId}:`)) blurCache.delete(key);
  }
}

function getBlurredBackdrop(
  slide: SlideItem,
  cw: number,
  ch: number,
  filterId: ColorFilterId
): HTMLCanvasElement {
  const key = `${slide.id}:${cw}x${ch}:${filterId}`;
  const cached = blurCache.get(key);
  if (cached) return cached;

  // Keep cache bounded
  if (blurCache.size > 48) {
    const firstKey = blurCache.keys().next().value;
    if (firstKey) blurCache.delete(firstKey);
  }

  // Render onto a small buffer and upscale for buttery Gaussian blur even without ctx.filter support
  const scale = 0.14;
  const bw = Math.max(64, Math.round(cw * scale));
  const bh = Math.max(64, Math.round(ch * scale));
  const small = document.createElement('canvas');
  small.width = bw;
  small.height = bh;
  const sctx = small.getContext('2d');

  if (sctx) {
    const img = slide.img;
    const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
    const bufRatio = bw / bh;
    let dw = bw;
    let dh = bh;
    if (imgRatio > bufRatio) {
      dh = bh * 1.18;
      dw = dh * imgRatio;
    } else {
      dw = bw * 1.18;
      dh = dw / imgRatio;
    }
    try {
      const baseFilter = COLOR_FILTER_CSS[filterId];
      sctx.filter =
        baseFilter === 'none'
          ? 'blur(5px) brightness(0.68) saturate(1.15)'
          : `${baseFilter} blur(5px) brightness(0.68)`;
    } catch {
      // Fallback if filter property throws
    }
    sctx.drawImage(img, (bw - dw) / 2, (bh - dh) / 2, dw, dh);
    sctx.filter = 'none';
    sctx.fillStyle = 'rgba(0,0,0,0.22)';
    sctx.fillRect(0, 0, bw, bh);
  }

  blurCache.set(key, small);
  return small;
}

function getFocusYFactor(focus: FocusPosition): number {
  if (focus === 'top') return 0.1;
  if (focus === 'bottom') return 0.9;
  return 0.5;
}

export interface RenderOptions {
  cw: number;
  ch: number;
  fitMode: AspectFitMode;
  globalFocus: FocusPosition;
  backdropColor: string;
  globalMotion: MotionPreset;
  transitionType: TransitionType;
  colorFilter: ColorFilterId;
  intensity: number;
  vignette: boolean;
}

function renderSingleSlideToContext(
  ctx: CanvasRenderingContext2D,
  slide: SlideItem,
  slideIndex: number,
  rawProgress: number,
  opts: RenderOptions
) {
  const { cw, ch, fitMode, globalFocus, backdropColor, globalMotion, colorFilter, intensity } = opts;
  const img = slide.img;
  if (!img.naturalWidth || !img.naturalHeight) return;

  const motion = resolveSlideMotion(slide, slideIndex, globalMotion);
  const focus = resolveSlideFocus(slide, globalFocus);
  const t = easeInOutSine(Math.max(0, Math.min(1, rawProgress)));
  const amp = 0.08 + intensity * 0.22; // 0.08..0.30

  ctx.save();

  // 1) Draw Background layer according to fit mode
  if (fitMode === 'blur-fill') {
    const bgCanvas = getBlurredBackdrop(slide, cw, ch, colorFilter);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // Gentle counter-drift on backdrop for subtle parallax richness
    const bgScale = 1.04 + t * 0.04;
    const bgW = cw * bgScale;
    const bgH = ch * bgScale;
    ctx.drawImage(bgCanvas, (cw - bgW) / 2, (ch - bgH) / 2, bgW, bgH);
  } else if (fitMode === 'contain-color') {
    ctx.fillStyle = backdropColor || '#0B1020';
    ctx.fillRect(0, 0, cw, ch);
  } else {
    ctx.fillStyle = '#05070D';
    ctx.fillRect(0, 0, cw, ch);
  }

  // 2) Compute base dimensions for foreground photo
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const canvasRatio = cw / ch;
  let baseW = cw;
  let baseH = ch;

  if (fitMode === 'cover-focus') {
    if (imgRatio > canvasRatio) {
      baseH = ch;
      baseW = ch * imgRatio;
    } else {
      baseW = cw;
      baseH = cw / imgRatio;
    }
  } else {
    // blur-fill & contain-color display the ENTIRE image without cropping
    const padFactor = fitMode === 'blur-fill' ? 0.94 : 0.96;
    if (imgRatio > canvasRatio) {
      baseW = cw * padFactor;
      baseH = baseW / imgRatio;
    } else {
      baseH = ch * padFactor;
      baseW = baseH * imgRatio;
    }
  }

  // 3) Compute motion transform
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;
  let skewX = 0;
  let rotateRad = 0;

  if (motion === 'zoom-in') {
    scale = 1 + t * amp;
  } else if (motion === 'zoom-out') {
    scale = 1 + (1 - t) * amp;
  } else if (motion === 'pan-left') {
    scale = 1.06 + amp * 0.5;
    const maxPanX =
      fitMode === 'cover-focus'
        ? Math.max(cw * 0.06, (baseW * scale - cw) * 0.42)
        : cw * 0.055 * (0.5 + intensity * 0.6);
    offsetX = (t - 0.5) * 2 * maxPanX;
  } else if (motion === 'pan-right') {
    scale = 1.06 + amp * 0.5;
    const maxPanX =
      fitMode === 'cover-focus'
        ? Math.max(cw * 0.06, (baseW * scale - cw) * 0.42)
        : cw * 0.055 * (0.5 + intensity * 0.6);
    offsetX = (0.5 - t) * 2 * maxPanX;
  } else if (motion === 'tilt-up') {
    scale = 1.08 + amp * 0.45;
    const maxPanY =
      fitMode === 'cover-focus'
        ? Math.max(ch * 0.05, (baseH * scale - ch) * 0.44)
        : ch * 0.055 * (0.5 + intensity * 0.6);
    offsetY = (t - 0.5) * 2 * maxPanY;
  } else if (motion === 'tilt-down') {
    scale = 1.08 + amp * 0.45;
    const maxPanY =
      fitMode === 'cover-focus'
        ? Math.max(ch * 0.05, (baseH * scale - ch) * 0.44)
        : ch * 0.055 * (0.5 + intensity * 0.6);
    offsetY = (0.5 - t) * 2 * maxPanY;
  } else if (motion === 'tilt-3d') {
    scale = 1.06 + Math.sin(t * Math.PI) * (amp * 0.48) + t * (amp * 0.35);
    const maxPanY =
      fitMode === 'cover-focus'
        ? Math.max(ch * 0.035, (baseH * scale - ch) * 0.32)
        : ch * 0.03 * intensity;
    offsetY = (0.5 - t) * 2 * maxPanY;
    offsetX = Math.sin(t * Math.PI * 2) * (cw * 0.025 * intensity);
    skewX = Math.sin(t * Math.PI - Math.PI / 2) * (0.042 * intensity);
    rotateRad = Math.sin(t * Math.PI - Math.PI / 2) * (0.032 * intensity);
  } else if (motion === 'pulse') {
    const wave = Math.sin(t * Math.PI * 2) * 0.5 + 0.5;
    scale = 1 + t * (amp * 0.35) + wave * (amp * 0.42);
  } else if (motion === 'diagonal-drift') {
    scale = 1.08 + t * (amp * 0.45);
    const dx =
      fitMode === 'cover-focus'
        ? Math.max(cw * 0.04, (baseW * scale - cw) * 0.32)
        : cw * 0.04 * intensity;
    const dy =
      fitMode === 'cover-focus'
        ? Math.max(ch * 0.04, (baseH * scale - ch) * 0.32)
        : ch * 0.04 * intensity;
    offsetX = (t - 0.5) * 2 * dx;
    offsetY = (t - 0.5) * 2 * dy;
  } else if (motion === 'zoom-pan-combo') {
    scale = 1.02 + t * (amp * 0.85);
    const dx =
      fitMode === 'cover-focus'
        ? Math.max(cw * 0.03, (baseW * scale - cw) * 0.28)
        : cw * 0.032 * intensity;
    offsetX = (0.5 - t) * 2 * dx;
    offsetY = (t - 0.5) * ch * 0.02 * intensity;
  }

  // Apply smart focus anchor only in cover-focus mode so faces stay protected
  let drawAnchorY = -baseH / 2;
  if (fitMode === 'cover-focus' && baseH > ch) {
    const overflowY = baseH - ch;
    const fFactor = getFocusYFactor(focus); // 0.1 = top, 0.5 = center, 0.9 = bottom
    drawAnchorY = -baseH / 2 + (0.5 - fFactor) * overflowY;
  }

  // Foreground drop shadow when framed inside blur-fill
  ctx.translate(cw / 2 + offsetX, ch / 2 + offsetY);
  if (rotateRad !== 0) ctx.rotate(rotateRad);
  if (skewX !== 0) ctx.transform(1, 0, skewX, 1, 0, 0);
  ctx.scale(scale, scale);

  const filterCss = COLOR_FILTER_CSS[colorFilter];
  if (filterCss !== 'none') {
    try {
      ctx.filter = filterCss;
    } catch {
      ctx.filter = 'none';
    }
  }

  if (fitMode === 'blur-fill') {
    ctx.shadowColor = 'rgba(0,0,0,0.42)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 8;
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, -baseW / 2, drawAnchorY, baseW, baseH);
  ctx.filter = 'none';
  ctx.shadowColor = 'transparent';
  ctx.restore();
}

// Reusable temp canvas for slide transitions
let scratchCanvas: HTMLCanvasElement | null = null;
function getScratchCanvas(cw: number, ch: number): HTMLCanvasElement {
  if (!scratchCanvas || scratchCanvas.width !== cw || scratchCanvas.height !== ch) {
    scratchCanvas = document.createElement('canvas');
    scratchCanvas.width = cw;
    scratchCanvas.height = ch;
  }
  return scratchCanvas;
}

export function renderTimelineFrame(
  ctx: CanvasRenderingContext2D,
  frame: ResolvedTimelineFrame,
  opts: RenderOptions
) {
  const { cw, ch, transitionType, vignette } = opts;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cw, ch);

  if (frame.kind === 'single') {
    renderSingleSlideToContext(ctx, frame.segment.slide, frame.segment.index, frame.progress, opts);
  } else {
    const t = easeInOutSine(frame.t);
    if (transitionType === 'crossfade') {
      renderSingleSlideToContext(ctx, frame.fromSeg.slide, frame.fromSeg.index, frame.fromProgress, opts);
      const temp = getScratchCanvas(cw, ch);
      const tctx = temp.getContext('2d');
      if (tctx) {
        tctx.clearRect(0, 0, cw, ch);
        renderSingleSlideToContext(tctx, frame.toSeg.slide, frame.toSeg.index, frame.toProgress, opts);
        ctx.save();
        ctx.globalAlpha = t;
        ctx.drawImage(temp, 0, 0);
        ctx.restore();
      }
    } else if (transitionType === 'flash' || transitionType === 'fade-black') {
      const dipColor = transitionType === 'flash' ? '#FFFFFF' : '#000000';
      if (t < 0.5) {
        renderSingleSlideToContext(ctx, frame.fromSeg.slide, frame.fromSeg.index, frame.fromProgress, opts);
        ctx.save();
        ctx.globalAlpha = t * 2;
        ctx.fillStyle = dipColor;
        ctx.fillRect(0, 0, cw, ch);
        ctx.restore();
      } else {
        renderSingleSlideToContext(ctx, frame.toSeg.slide, frame.toSeg.index, frame.toProgress, opts);
        ctx.save();
        ctx.globalAlpha = (1 - t) * 2;
        ctx.fillStyle = dipColor;
        ctx.fillRect(0, 0, cw, ch);
        ctx.restore();
      }
    } else if (transitionType === 'slide') {
      const temp = getScratchCanvas(cw, ch);
      const tctx = temp.getContext('2d');
      ctx.save();
      ctx.translate(-t * cw, 0);
      renderSingleSlideToContext(ctx, frame.fromSeg.slide, frame.fromSeg.index, frame.fromProgress, opts);
      ctx.restore();
      if (tctx) {
        tctx.clearRect(0, 0, cw, ch);
        renderSingleSlideToContext(tctx, frame.toSeg.slide, frame.toSeg.index, frame.toProgress, opts);
        ctx.drawImage(temp, (1 - t) * cw, 0);
      }
    }
  }

  // Optional subtle cinematic vignette
  if (vignette) {
    const vGrad = ctx.createRadialGradient(
      cw / 2,
      ch / 2,
      Math.min(cw, ch) * 0.3,
      cw / 2,
      ch / 2,
      Math.max(cw, ch) * 0.74
    );
    vGrad.addColorStop(0, 'rgba(0,0,0,0)');
    vGrad.addColorStop(1, 'rgba(0,0,0,0.48)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, cw, ch);
  }

  ctx.restore();
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function makeScene1Sunset(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 1066;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const sky = ctx.createLinearGradient(0, 0, 0, 1066);
  sky.addColorStop(0, '#0B1120');
  sky.addColorStop(0.45, '#312E81');
  sky.addColorStop(0.75, '#DB2777');
  sky.addColorStop(1, '#F59E0B');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1600, 1066);

  const sun = ctx.createRadialGradient(800, 560, 40, 800, 560, 310);
  sun.addColorStop(0, 'rgba(254, 240, 138, 0.98)');
  sun.addColorStop(0.35, 'rgba(251, 146, 60, 0.65)');
  sun.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(800, 560, 310, 0, Math.PI * 2);
  ctx.fill();

  const drawRange = (baseY: number, amp: number, freq: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 1066);
    for (let x = 0; x <= 1600; x += 36) {
      const y = baseY - Math.abs(Math.sin(x * freq)) * amp - Math.cos(x * freq * 0.5) * (amp * 0.3);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(1600, 1066);
    ctx.closePath();
    ctx.fill();
  };
  drawRange(720, 160, 0.0042, '#4C1D95');
  drawRange(800, 145, 0.0058, '#1E1B4B');
  drawRange(890, 115, 0.0068, '#090D16');

  return canvas.toDataURL('image/jpeg', 0.9);
}

function makeScene2PortraitAurora(): string {
  // Intentionally tall portrait (860×1400) to showcase Blurred Fill & Smart Cover + Focus Point!
  const canvas = document.createElement('canvas');
  canvas.width = 860;
  canvas.height = 1400;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const bg = ctx.createLinearGradient(0, 0, 860, 1400);
  bg.addColorStop(0, '#042F2E');
  bg.addColorStop(0.35, '#0F766E');
  bg.addColorStop(0.68, '#6366F1');
  bg.addColorStop(1, '#1E1B4B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 860, 1400);

  // Stylized glowing aurora ribbons
  for (let r = 0; r < 3; r++) {
    ctx.save();
    ctx.strokeStyle = r === 0 ? 'rgba(52, 211, 153, 0.55)' : r === 1 ? 'rgba(34, 211, 238, 0.45)' : 'rgba(192, 132, 252, 0.38)';
    ctx.lineWidth = 68 - r * 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = -60; x <= 920; x += 40) {
      const y = 320 + r * 95 + Math.sin(x * 0.006 + r) * 90;
      if (x === -60) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Silhouette arch framing upper focal area
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.beginPath();
  ctx.arc(430, 480, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(430, 470, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(430, 565, 76, 62, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Foreground hills
  ctx.fillStyle = '#0B1120';
  ctx.beginPath();
  ctx.moveTo(0, 1400);
  ctx.lineTo(0, 1080);
  ctx.quadraticCurveTo(430, 960, 860, 1100);
  ctx.lineTo(860, 1400);
  ctx.closePath();
  ctx.fill();

  return canvas.toDataURL('image/jpeg', 0.9);
}

function makeScene3GoldenDunes(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1400;
  canvas.height = 1050;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const sky = ctx.createLinearGradient(0, 0, 0, 700);
  sky.addColorStop(0, '#1E3A8A');
  sky.addColorStop(0.55, '#F97316');
  sky.addColorStop(1, '#FDE047');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1400, 1050);

  const orb = ctx.createRadialGradient(1040, 410, 20, 1040, 410, 180);
  orb.addColorStop(0, 'rgba(255,255,255,0.98)');
  orb.addColorStop(0.45, 'rgba(253,224,71,0.7)');
  orb.addColorStop(1, 'rgba(251,146,60,0)');
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(1040, 410, 180, 0, Math.PI * 2);
  ctx.fill();

  const drawDune = (y0: number, curve: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 1050);
    ctx.lineTo(0, y0);
    ctx.bezierCurveTo(450, y0 - curve, 920, y0 + curve * 0.9, 1400, y0 - curve * 0.45);
    ctx.lineTo(1400, 1050);
    ctx.closePath();
    ctx.fill();
  };
  drawDune(660, 110, '#EA580C');
  drawDune(760, -100, '#C2410C');
  drawDune(870, 95, '#7C2D12');

  return canvas.toDataURL('image/jpeg', 0.9);
}

export async function createDemoSlides(): Promise<SlideItem[]> {
  const defs = [
    { name: 'sunset-mountains', url: makeScene1Sunset(), duration: 3 as SlideDuration },
    { name: 'aurora-portrait', url: makeScene2PortraitAurora(), duration: 3 as SlideDuration },
    { name: 'golden-dunes', url: makeScene3GoldenDunes(), duration: 3 as SlideDuration },
  ];
  const results: SlideItem[] = [];
  for (let i = 0; i < defs.length; i++) {
    const img = await loadImageElement(defs[i].url);
    results.push({
      id: `demo-${i}-${Date.now()}`,
      name: defs[i].name,
      img,
      thumbUrl: defs[i].url,
      duration: defs[i].duration,
    });
  }
  return results;
}

export async function createSlideFromFile(file: File): Promise<SlideItem | null> {
  if (!file.type.startsWith('image/')) return null;
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  const img = await loadImageElement(dataUrl);
  return {
    id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name.replace(/\.[^.]+$/, '') || 'photo',
    img,
    thumbUrl: dataUrl,
    duration: 3,
  };
}
