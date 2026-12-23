import type {
  CarouselAspect,
  CarouselFilterId,
  CarouselFitMode,
  SwipePosition,
  SwipeStyle,
  WatermarkCorner,
} from '../i18n/carouselStrings.ts';

export const SLIDE_DIMENSIONS: Record<CarouselAspect, { w: number; h: number }> = {
  '1:1': { w: 1080, h: 1080 },
  '4:5': { w: 1080, h: 1350 },
};

export interface CollagePhoto {
  id: string;
  name: string;
  img: HTMLImageElement;
  thumbUrl: string;
}

export interface SwipeIndicatorConfig {
  enabled: boolean;
  style: SwipeStyle;
  position: SwipePosition;
  color: string;
  size: number; // 0.7..1.4
  rtl: boolean;
  badgeText: string;
}

export interface WatermarkConfig {
  text: string;
  corner: WatermarkCorner;
  opacity: number; // 0.2..1
}

export interface CarouselStyleConfig {
  filter: CarouselFilterId;
  brightness: number; // 70..130
  sharpness: number; // 0..100
  watermark: WatermarkConfig;
  swipe: SwipeIndicatorConfig;
}

export const FILTER_CSS_BASE: Record<CarouselFilterId, string> = {
  natural: '',
  'warm-cinema': 'sepia(0.24) contrast(1.08) saturate(1.18)',
  'high-contrast': 'contrast(1.32) saturate(1.12)',
  bw: 'grayscale(1) contrast(1.22)',
};

export function buildCanvasFilterString(filterId: CarouselFilterId, brightnessPct: number): string {
  const b = Math.max(0.5, Math.min(1.6, brightnessPct / 100));
  const base = FILTER_CSS_BASE[filterId];
  const parts: string[] = [];
  if (base) parts.push(base);
  if (Math.abs(b - 1) > 0.01) parts.push(`brightness(${b.toFixed(2)})`);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function createDemoPanoramaCanvas(slides: number, aspect: CarouselAspect): HTMLCanvasElement {
  const slideW = 640;
  const slideH = aspect === '4:5' ? 800 : 640;
  const width = Math.max(1920, slideW * Math.min(4, slides));
  const height = slideH;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#0F172A');
  grad.addColorStop(0.28, '#3B0764');
  grad.addColorStop(0.58, '#BE185D');
  grad.addColorStop(0.84, '#0284C7');
  grad.addColorStop(1, '#0F172A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  for (let w = 0; w < 3; w++) {
    ctx.save();
    ctx.beginPath();
    const baseY = height * (0.48 + w * 0.14);
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= width; x += 24) {
      const y = baseY + Math.sin((x / width) * Math.PI * (3 + w) + w) * (55 + w * 18);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fillStyle =
      w === 0
        ? 'rgba(192, 132, 252, 0.24)'
        : w === 1
        ? 'rgba(56, 189, 248, 0.22)'
        : 'rgba(15, 23, 42, 0.42)';
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let x = 0; x <= width; x += 16) {
    const y = height * 0.44 + Math.sin((x / width) * Math.PI * 4) * 70;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();

  for (let i = 0; i < 9; i++) {
    const cx = ((i + 0.5) / 9) * width;
    const cy = height * (0.28 + (i % 3) * 0.12);
    const r = 24 + (i % 3) * 14;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(253,224,71,0.16)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 92px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SWIPE  →  SEAMLESS  →  STORY', width / 2, height * 0.34);

  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = '600 32px system-ui, -apple-system, sans-serif';
  ctx.fillText('IMAGE SOLUTIONS · INSTAGRAM & LINKEDIN CAROUSEL', width / 2, height * 0.62);

  return canvas;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawBlurredCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetX: number,
  targetY: number,
  targetW: number,
  targetH: number
) {
  // Fast downscaled blur canvas so Safari/Chrome/Mobile all produce soft Gaussian fill cleanly
  const bw = Math.max(48, Math.round(targetW * 0.08));
  const bh = Math.max(48, Math.round(targetH * 0.08));
  const small = document.createElement('canvas');
  small.width = bw;
  small.height = bh;
  const sctx = small.getContext('2d');
  if (!sctx) return;

  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const targetRatio = bw / bh;
  let dw = bw;
  let dh = bh;
  if (imgRatio > targetRatio) {
    dh = bh * 1.15;
    dw = dh * imgRatio;
  } else {
    dw = bw * 1.15;
    dh = dw / imgRatio;
  }
  try {
    sctx.filter = 'blur(4px) brightness(0.66) saturate(1.18)';
  } catch {
    // Graceful fallback if ctx.filter unavailable
  }
  sctx.drawImage(img, (bw - dw) / 2, (bh - dh) / 2, dw, dh);
  sctx.filter = 'none';
  sctx.fillStyle = 'rgba(0,0,0,0.18)';
  sctx.fillRect(0, 0, bw, bh);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, targetX, targetY, targetW, targetH);
  ctx.restore();
}

export function renderPanoramaMasterCanvas(params: {
  sourceImg: HTMLImageElement;
  totalOutW: number;
  totalOutH: number;
  fitMode: CarouselFitMode;
  padColor: string;
  zoom: number;
  panX: number;
  panY: number;
  filterId: CarouselFilterId;
  brightness: number;
}): HTMLCanvasElement {
  const { sourceImg, totalOutW, totalOutH, fitMode, padColor, zoom, panX, panY, filterId, brightness } = params;
  const master = document.createElement('canvas');
  master.width = totalOutW;
  master.height = totalOutH;
  const ctx = master.getContext('2d');
  if (!ctx) return master;

  const imgRatio = sourceImg.naturalWidth / Math.max(1, sourceImg.naturalHeight);
  const targetRatio = totalOutW / totalOutH;

  let baseW = totalOutW;
  let baseH = totalOutH;
  if (fitMode === 'cover') {
    if (imgRatio > targetRatio) {
      baseH = totalOutH;
      baseW = totalOutH * imgRatio;
    } else {
      baseW = totalOutW;
      baseH = totalOutW / imgRatio;
    }
  } else {
    if (imgRatio > targetRatio) {
      baseW = totalOutW;
      baseH = totalOutW / imgRatio;
    } else {
      baseH = totalOutH;
      baseW = totalOutH * imgRatio;
    }
  }

  const drawW = baseW * zoom;
  const drawH = baseH * zoom;
  const maxOffsetX = Math.max(0, (drawW - totalOutW) / 2);
  const maxOffsetY = Math.max(0, (drawH - totalOutH) / 2);
  const drawX = (totalOutW - drawW) / 2 - (panX / 100) * maxOffsetX;
  const drawY = (totalOutH - drawH) / 2 - (panY / 100) * maxOffsetY;

  const filterStr = buildCanvasFilterString(filterId, brightness);

  if (fitMode === 'blur-fill') {
    drawBlurredCover(ctx, sourceImg, 0, 0, totalOutW, totalOutH);
  } else {
    ctx.fillStyle = padColor;
    ctx.fillRect(0, 0, totalOutW, totalOutH);
  }

  ctx.save();
  if (filterStr !== 'none') {
    try {
      ctx.filter = filterStr;
    } catch {
      ctx.filter = 'none';
    }
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sourceImg, drawX, drawY, drawW, drawH);
  ctx.filter = 'none';
  ctx.restore();

  return master;
}

export function renderCollageMasterCanvas(params: {
  photos: CollagePhoto[];
  totalOutW: number;
  totalOutH: number;
  gapPx: number;
  bgColor: string;
  fitMode: CarouselFitMode;
  filterId: CarouselFilterId;
  brightness: number;
}): HTMLCanvasElement {
  const { photos, totalOutW, totalOutH, gapPx, bgColor, fitMode, filterId, brightness } = params;
  const master = document.createElement('canvas');
  master.width = totalOutW;
  master.height = totalOutH;
  const ctx = master.getContext('2d');
  if (!ctx) return master;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, totalOutW, totalOutH);

  if (photos.length === 0) return master;

  // Smart full-bleed blurred background if blur-fill selected
  if (fitMode === 'blur-fill' && photos[0]) {
    drawBlurredCover(ctx, photos[0].img, 0, 0, totalOutW, totalOutH);
  }

  const gap = Math.max(0, gapPx);
  const count = photos.length;
  const totalGaps = gap * (count + 1);
  const slotW = Math.max(60, (totalOutW - totalGaps) / count);
  const slotH = Math.max(60, totalOutH - gap * 2);
  const filterStr = buildCanvasFilterString(filterId, brightness);

  photos.forEach((photo, idx) => {
    const sx = gap + idx * (slotW + gap);
    const sy = gap;
    const img = photo.img;
    if (!img.naturalWidth || !img.naturalHeight) return;

    ctx.save();
    if (gap > 0) {
      drawRoundedRectPath(ctx, sx, sy, slotW, slotH, Math.min(24, gap * 0.8));
      ctx.clip();
    } else {
      ctx.beginPath();
      ctx.rect(sx, sy, slotW, slotH);
      ctx.clip();
    }

    if (fitMode === 'blur-fill') {
      drawBlurredCover(ctx, img, sx, sy, slotW, slotH);
    } else {
      ctx.fillStyle = bgColor;
      ctx.fillRect(sx, sy, slotW, slotH);
    }

    const imgRatio = img.naturalWidth / img.naturalHeight;
    const slotRatio = slotW / slotH;
    let dw = slotW;
    let dh = slotH;
    if (fitMode === 'cover') {
      if (imgRatio > slotRatio) {
        dh = slotH;
        dw = slotH * imgRatio;
      } else {
        dw = slotW;
        dh = slotW / imgRatio;
      }
    } else {
      if (imgRatio > slotRatio) {
        dw = slotW;
        dh = slotW / imgRatio;
      } else {
        dh = slotH;
        dw = slotH * imgRatio;
      }
    }

    if (filterStr !== 'none') {
      try {
        ctx.filter = filterStr;
      } catch {
        ctx.filter = 'none';
      }
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx + (slotW - dw) / 2, sy + (slotH - dh) / 2, dw, dh);
    ctx.filter = 'none';
    ctx.restore();
  });

  return master;
}

/** Lightweight unsharp-style 3x3 sharpening pass for individual 1080px slides */
export function applySharpnessToCanvas(canvas: HTMLCanvasElement, amountPct: number) {
  if (amountPct <= 1) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const src = ctx.getImageData(0, 0, w, h);
  const dst = ctx.createImageData(w, h);
  const d = src.data;
  const out = dst.data;

  // Map 0..100 -> strength 0..0.95
  const k = (amountPct / 100) * 0.95;
  const center = 1 + 4 * k;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (y === 0 || y === h - 1 || x === 0 || x === w - 1) {
        out[idx] = d[idx];
        out[idx + 1] = d[idx + 1];
        out[idx + 2] = d[idx + 2];
        out[idx + 3] = d[idx + 3];
        continue;
      }
      const up = idx - w * 4;
      const dn = idx + w * 4;
      const lf = idx - 4;
      const rt = idx + 4;
      for (let c = 0; c < 3; c++) {
        const val = center * d[idx + c] - k * (d[up + c] + d[dn + c] + d[lf + c] + d[rt + c]);
        out[idx + c] = val < 0 ? 0 : val > 255 ? 255 : val;
      }
      out[idx + 3] = d[idx + 3];
    }
  }
  ctx.putImageData(dst, 0, 0);
}

function getContrastingTextColor(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#111827';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? '#0F172A' : '#FFFFFF';
}

export function drawSwipeIndicatorOnSlide(
  ctx: CanvasRenderingContext2D,
  slideW: number,
  slideH: number,
  slideIdx: number,
  totalSlides: number,
  config: SwipeIndicatorConfig
) {
  if (!config.enabled) return;
  const isLast = slideIdx >= totalSlides - 1;
  // Auto-hide swipe arrow / pill from the last slide per spec!
  if (isLast && (config.style === 'circle-arrow' || config.style === 'pill-badge')) {
    return;
  }

  const s = config.size;
  const pad = 44;
  const color = config.color || '#FFFFFF';
  const fg = getContrastingTextColor(color);
  const isRtl = config.rtl;

  let anchorX = slideW - pad;
  let anchorY = slideH - pad;
  if (config.position === 'bottom-left') {
    anchorX = pad;
    anchorY = slideH - pad;
  } else if (config.position === 'middle-edge') {
    anchorX = isRtl ? pad : slideW - pad;
    anchorY = slideH / 2;
  }

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.32)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 4;

  if (config.style === 'circle-arrow') {
    const r = Math.round(36 * s);
    const cx =
      config.position === 'bottom-left' || (config.position === 'middle-edge' && isRtl)
        ? anchorX + r
        : anchorX - r;
    const cy = config.position === 'middle-edge' ? anchorY : anchorY - r;

    ctx.globalAlpha = 0.24;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.92;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2.5, 3 * s);
    ctx.stroke();

    // Crisp directional chevron
    const dir = isRtl ? -1 : 1;
    const aw = 10 * s;
    const ah = 13 * s;
    ctx.beginPath();
    ctx.moveTo(cx - dir * aw * 0.6, cy - ah);
    ctx.lineTo(cx + dir * aw * 0.9, cy);
    ctx.lineTo(cx - dir * aw * 0.6, cy + ah);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(3.5, 4.5 * s);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  } else if (config.style === 'pill-badge') {
    const fontSize = Math.round(28 * s);
    ctx.font = `700 ${fontSize}px system-ui, "Cairo", -apple-system, sans-serif`;
    const arrow = isRtl ? '←' : '→';
    const text = isRtl ? `${arrow}  ${config.badgeText}` : `${config.badgeText}  ${arrow}`;
    const textW = ctx.measureText(text).width;
    const ph = Math.round(62 * s);
    const pw = Math.round(textW + 52 * s);
    const x =
      config.position === 'bottom-left' || (config.position === 'middle-edge' && isRtl)
        ? anchorX
        : anchorX - pw;
    const y = config.position === 'middle-edge' ? anchorY - ph / 2 : anchorY - ph;

    ctx.fillStyle = color;
    ctx.globalAlpha = 0.94;
    drawRoundedRectPath(ctx, x, y, pw, ph, ph / 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + pw / 2, y + ph / 2 + 1);
  } else if (config.style === 'progress-dots') {
    const dotR = Math.round(8 * s);
    const gap = Math.round(14 * s);
    const activeW = Math.round(30 * s);
    const totalW = (totalSlides - 1) * (dotR * 2 + gap) + activeW;
    let startX = (slideW - totalW) / 2;
    if (config.position === 'bottom-left') startX = pad;
    else if (config.position === 'bottom-right') startX = slideW - pad - totalW;
    const cy = config.position === 'middle-edge' ? slideH - pad - 24 : slideH - pad - 18;

    let x = startX;
    for (let i = 0; i < totalSlides; i++) {
      const displayIdx = isRtl ? totalSlides - 1 - i : i;
      const isCurrent = displayIdx === slideIdx;
      const w = isCurrent ? activeW : dotR * 2;
      ctx.globalAlpha = isCurrent ? 0.98 : 0.42;
      ctx.fillStyle = color;
      drawRoundedRectPath(ctx, x, cy - dotR, w, dotR * 2, dotR);
      ctx.fill();
      x += w + gap;
    }
  } else if (config.style === 'page-counter') {
    const fontSize = Math.round(26 * s);
    ctx.font = `700 ${fontSize}px ui-monospace, "JetBrains Mono", monospace`;
    const label = `${slideIdx + 1} / ${totalSlides}`;
    const tw = ctx.measureText(label).width;
    const ph = Math.round(52 * s);
    const pw = Math.round(tw + 38 * s);
    const x =
      config.position === 'bottom-left' || (config.position === 'middle-edge' && isRtl)
        ? anchorX
        : anchorX - pw;
    const y = config.position === 'middle-edge' ? anchorY - ph / 2 : anchorY - ph;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    drawRoundedRectPath(ctx, x, y, pw, ph, ph / 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.98;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + pw / 2, y + ph / 2 + 1);
  }

  ctx.restore();
}

export function drawWatermarkOnSlide(
  ctx: CanvasRenderingContext2D,
  slideW: number,
  slideH: number,
  wm: WatermarkConfig
) {
  const clean = wm.text.trim();
  if (!clean) return;

  const pad = 42;
  ctx.save();
  ctx.font = '700 26px system-ui, "Cairo", -apple-system, sans-serif';
  ctx.globalAlpha = Math.max(0.2, Math.min(1, wm.opacity));
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 10;

  let x = pad;
  let y = pad + 18;
  ctx.textBaseline = 'middle';

  if (wm.corner === 'top-left') {
    x = pad;
    y = pad + 18;
    ctx.textAlign = 'left';
  } else if (wm.corner === 'top-right') {
    x = slideW - pad;
    y = pad + 18;
    ctx.textAlign = 'right';
  } else if (wm.corner === 'bottom-left') {
    x = pad;
    y = slideH - pad - 14;
    ctx.textAlign = 'left';
  } else {
    x = slideW - pad;
    y = slideH - pad - 14;
    ctx.textAlign = 'right';
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(clean, x, y);
  ctx.restore();
}

export async function loadImageFromFile(file: File): Promise<{ img: HTMLImageElement; dataUrl: string } | null> {
  if (!file.type.startsWith('image/')) return null;
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = (e) => reject(e);
    el.src = dataUrl;
  });
  return { img, dataUrl };
}
