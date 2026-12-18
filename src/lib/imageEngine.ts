import {
  analyzeAutoColorAdjustments,
  applyEdgePreservingDenoise,
  applyPixelToneInPlace,
  applySharpenConvolution,
  hasActivePixelTone,
  type AutoColorSuggestion,
} from './pixelFilters.ts';
import {
  type PaintStroke,
  type SelectionRegion,
  type StrokePoint,
} from './drawAndSelection.ts';
import {
  DEFAULT_CANVAS_BACKGROUND,
  type CanvasBackgroundConfig,
} from './designStudio.ts';
import {
  type BaseImageElement,
  type CanvasElement,
  type OverlayImageElement,
  type ShapeDesignElement,
  type ShapeKind,
  type StickerDesignElement,
  type StickerKind,
  type TextDesignElement,
  type WatermarkDesignElement,
} from './transformMath.ts';

export type FilterPreset =
  | 'none'
  | 'vivid'
  | 'warm'
  | 'cool'
  | 'bw'
  | 'sepia'
  | 'vintage'
  | 'dramatic';

export type ExportFormat = 'image/png' | 'image/jpeg' | 'image/webp';

export interface CropRect {
  x: number; // normalized 0..1
  y: number;
  width: number;
  height: number;
}

export interface TextLayer {
  id: string;
  text: string;
  x: number;
  y: number;
  fontSize: number;
  color: string;
  bold: boolean;
  shadow: boolean;
  bgColor: string | null;
}

export interface WatermarkConfig {
  enabled: boolean;
  text: string;
  opacity: number; // 0.1..1
  angle: number; // -60..60
  scale: number; // 0.5..2
  tiled: boolean;
  position: 'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  color: string;
}

export interface FrameConfig {
  width: number; // 0..120
  color: string;
  radius: number; // 0..160
  innerBorderWidth: number; // 0..24
  innerBorderColor: string;
  shadowBlur: number; // 0..64
  shadowOffsetY: number; // 0..40
  shadowOpacity: number; // 0..0.85
  shadowColor: string;
}

export interface ImageEditState {
  targetWidth: number;
  targetHeight: number;
  lockAspect: boolean;
  rotate90: 0 | 90 | 180 | 270;
  fineAngle: number; // -45..45
  flipH: boolean;
  flipV: boolean;
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  exposure: number; // -100..100
  highlights: number; // -100..100
  shadows: number; // -100..100
  temperature: number; // -100..100
  tint: number; // -100..100
  vibrance: number; // -100..100
  grayscale: number; // 0..100
  blur: number; // 0..20
  sharpen: number; // 0..100
  denoise: number; // 0..100
  filterPreset: FilterPreset;
  filterIntensity: number; // 0..100
  elements: CanvasElement[];
  paintStrokes: PaintStroke[];
  imageMask: SelectionRegion | null;
  background: CanvasBackgroundConfig;
  watermark: WatermarkConfig;
  frame: FrameConfig;
  exportFormat: ExportFormat;
  exportQuality: number; // 0.1..1
  bgFallback: string;
}

export function createBaseImageElement(width: number, height: number): BaseImageElement {
  return {
    id: 'base-image',
    type: 'base-image',
    nameAr: 'الصورة الأساسية',
    nameEn: 'Base Image',
    x: 0,
    y: 0,
    width: Math.max(1, width),
    height: Math.max(1, height),
    rotation: 0,
    flipH: false,
    flipV: false,
    aspectLocked: true,
    visible: true,
    locked: false,
    opacity: 1,
    zIndex: 0,
    groupId: null,
  };
}

export function estimateTextBoxDimensions(
  text: string,
  fontSize: number,
  canvasWidth: number
): { width: number; height: number } {
  const scaled = Math.max(18, Math.round((fontSize / 1000) * Math.max(canvasWidth, 400)));
  const charCount = Math.max(3, text.trim().length);
  const w = Math.max(120, Math.round(charCount * scaled * 0.62 + scaled * 0.9));
  const h = Math.max(44, Math.round(scaled * 1.55));
  return { width: w, height: h };
}

export function createTextDesignElement(
  text: string,
  canvasW: number,
  canvasH: number,
  zIndex: number
): TextDesignElement {
  const fontSize = 56;
  const dims = estimateTextBoxDimensions(text, fontSize, canvasW);
  return {
    id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'text',
    nameAr: text.slice(0, 18) || 'طبقة نص',
    nameEn: text.slice(0, 18) || 'Text Layer',
    x: Math.round(canvasW / 2 - dims.width / 2),
    y: Math.round(canvasH / 2 - dims.height / 2),
    width: dims.width,
    height: dims.height,
    rotation: 0,
    flipH: false,
    flipV: false,
    aspectLocked: true,
    visible: true,
    locked: false,
    opacity: 1,
    zIndex,
    groupId: null,
    text,
    fontSize,
    fontFamily: '"IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif',
    color: '#FFFFFF',
    bold: true,
    shadow: true,
    bgColor: null,
  };
}

export function createShapeDesignElement(
  shapeKind: ShapeKind,
  canvasW: number,
  canvasH: number,
  zIndex: number
): ShapeDesignElement {
  const size = Math.max(96, Math.round(Math.min(canvasW, canvasH) * 0.24));
  const labels: Record<ShapeKind, { ar: string; en: string }> = {
    rect: { ar: 'مستطيل', en: 'Rectangle' },
    circle: { ar: 'دائرة', en: 'Circle' },
    triangle: { ar: 'مثلث', en: 'Triangle' },
    star: { ar: 'نجمة', en: 'Star' },
    arrow: { ar: 'سهم', en: 'Arrow' },
    hexagon: { ar: 'سداسي', en: 'Hexagon' },
    line: { ar: 'خط فاصل', en: 'Divider Line' },
    badge: { ar: 'شارة', en: 'Badge' },
  };
  const lbl = labels[shapeKind];
  const width = shapeKind === 'line' ? Math.max(160, Math.round(size * 1.6)) : shapeKind === 'badge' ? Math.round(size * 1.4) : size;
  const height =
    shapeKind === 'arrow'
      ? Math.round(size * 0.55)
      : shapeKind === 'line'
        ? Math.max(8, Math.round(size * 0.08))
        : shapeKind === 'badge'
          ? Math.round(size * 0.48)
          : size;
  return {
    id: `shp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'shape',
    nameAr: lbl.ar,
    nameEn: lbl.en,
    x: Math.round(canvasW / 2 - width / 2),
    y: Math.round(canvasH / 2 - height / 2),
    width,
    height,
    rotation: 0,
    flipH: false,
    flipV: false,
    aspectLocked: shapeKind === 'circle' || shapeKind === 'star' || shapeKind === 'hexagon',
    visible: true,
    locked: false,
    opacity: 0.92,
    zIndex,
    groupId: null,
    shapeKind,
    fillColor: '#C209C1',
    strokeColor: '#FFFFFF',
    strokeWidth: shapeKind === 'line' ? 0 : 3,
    cornerRadius: shapeKind === 'badge' ? 999 : 16,
  };
}

export function createStickerDesignElement(
  stickerKind: StickerKind,
  nameAr: string,
  nameEn: string,
  primaryColor: string,
  accentColor: string,
  canvasW: number,
  canvasH: number,
  zIndex: number,
  label?: string
): StickerDesignElement {
  const size = Math.max(110, Math.round(Math.min(canvasW, canvasH) * 0.22));
  return {
    id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'sticker',
    nameAr,
    nameEn,
    x: Math.round(canvasW / 2 - size / 2),
    y: Math.round(canvasH / 2 - size / 2),
    width: size,
    height: size,
    rotation: 0,
    flipH: false,
    flipV: false,
    aspectLocked: true,
    visible: true,
    locked: false,
    opacity: 1,
    zIndex,
    groupId: null,
    stickerKind,
    primaryColor,
    accentColor,
    label,
  };
}

export function createBlankDesignCanvas(width = 2, height = 2): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

export function createOverlayImageElement(
  src: string,
  name: string,
  naturalWidth: number,
  naturalHeight: number,
  canvasW: number,
  canvasH: number,
  zIndex: number
): OverlayImageElement {
  const maxDim = Math.max(100, Math.round(Math.min(canvasW, canvasH) * 0.35));
  const ratio = naturalHeight > 0 ? naturalWidth / naturalHeight : 1;
  const w = ratio >= 1 ? maxDim : Math.round(maxDim * ratio);
  const h = ratio >= 1 ? Math.round(maxDim / ratio) : maxDim;
  return {
    id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'overlay-image',
    nameAr: name || 'صورة مضافة',
    nameEn: name || 'Added Image',
    x: Math.round(canvasW / 2 - w / 2),
    y: Math.round(canvasH / 2 - h / 2),
    width: Math.max(24, w),
    height: Math.max(24, h),
    rotation: 0,
    flipH: false,
    flipV: false,
    aspectLocked: true,
    visible: true,
    locked: false,
    opacity: 1,
    zIndex,
    groupId: null,
    src,
    naturalWidth,
    naturalHeight,
  };
}

export function createWatermarkDesignElement(
  cfg: WatermarkConfig,
  canvasW: number,
  canvasH: number,
  zIndex: number
): WatermarkDesignElement {
  const wmSize = Math.max(20, Math.round(Math.min(canvasW, canvasH) * 0.055 * cfg.scale));
  const w = Math.max(140, Math.round((cfg.text.trim().length || 8) * wmSize * 0.65));
  const h = Math.max(40, Math.round(wmSize * 1.5));
  const margin = Math.max(20, Math.round(wmSize * 0.7));

  let x = Math.round(canvasW / 2 - w / 2);
  let y = Math.round(canvasH / 2 - h / 2);
  if (cfg.position === 'top-left') {
    x = margin;
    y = margin;
  } else if (cfg.position === 'top-right') {
    x = Math.max(margin, canvasW - w - margin);
    y = margin;
  } else if (cfg.position === 'bottom-left') {
    x = margin;
    y = Math.max(margin, canvasH - h - margin);
  } else if (cfg.position === 'bottom-right') {
    x = Math.max(margin, canvasW - w - margin);
    y = Math.max(margin, canvasH - h - margin);
  }

  return {
    id: 'watermark-main',
    type: 'watermark',
    nameAr: 'العلامة المائية',
    nameEn: 'Watermark',
    x,
    y,
    width: w,
    height: h,
    rotation: cfg.angle,
    flipH: false,
    flipV: false,
    aspectLocked: true,
    visible: true,
    locked: false,
    opacity: cfg.opacity,
    zIndex,
    groupId: null,
    text: cfg.text,
    color: cfg.color,
    tiled: cfg.tiled,
  };
}

export function createInitialEditState(
  width: number,
  height: number,
  defaultFormat: ExportFormat = 'image/png'
): ImageEditState {
  return {
    targetWidth: width,
    targetHeight: height,
    lockAspect: true,
    rotate90: 0,
    fineAngle: 0,
    flipH: false,
    flipV: false,
    brightness: 0,
    contrast: 0,
    saturation: 0,
    exposure: 0,
    highlights: 0,
    shadows: 0,
    temperature: 0,
    tint: 0,
    vibrance: 0,
    grayscale: 0,
    blur: 0,
    sharpen: 0,
    denoise: 0,
    filterPreset: 'none',
    filterIntensity: 100,
    elements: [createBaseImageElement(width, height)],
    paintStrokes: [],
    imageMask: null,
    background: { ...DEFAULT_CANVAS_BACKGROUND },
    watermark: {
      enabled: false,
      text: 'Image Solutions',
      opacity: 0.3,
      angle: -30,
      scale: 1,
      tiled: false,
      position: 'bottom-right',
      color: '#FFFFFF',
    },
    frame: {
      width: 0,
      color: '#FFFFFF',
      radius: 0,
      innerBorderWidth: 0,
      innerBorderColor: '#1C1C1C',
      shadowBlur: 0,
      shadowOffsetY: 12,
      shadowOpacity: 0.35,
      shadowColor: '#000000',
    },
    exportFormat: defaultFormat,
    exportQuality: 0.88,
    bgFallback: '#FFFFFF',
  };
}

export function computeAspectDimensions(
  originalWidth: number,
  originalHeight: number,
  changedAxis: 'width' | 'height',
  value: number,
  lockAspect: boolean,
  currentWidth: number,
  currentHeight: number
): { width: number; height: number } {
  const safeVal = Math.max(1, Math.min(12000, Math.round(value) || 1));
  if (!lockAspect || originalWidth <= 0 || originalHeight <= 0) {
    return changedAxis === 'width'
      ? { width: safeVal, height: currentHeight }
      : { width: currentWidth, height: safeVal };
  }
  const ratio = originalWidth / originalHeight;
  if (changedAxis === 'width') {
    return { width: safeVal, height: Math.max(1, Math.round(safeVal / ratio)) };
  }
  return { width: Math.max(1, Math.round(safeVal * ratio)), height: safeVal };
}

export function clampCropRect(rect: CropRect): CropRect {
  const minSize = 0.05;
  const x = Math.max(0, Math.min(1 - minSize, rect.x));
  const y = Math.max(0, Math.min(1 - minSize, rect.y));
  const width = Math.max(minSize, Math.min(1 - x, rect.width));
  const height = Math.max(minSize, Math.min(1 - y, rect.height));
  return { x, y, width, height };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function buildCanvasFilterString(state: ImageEditState): string {
  const brightness = 100 + state.brightness;
  const contrast = 100 + state.contrast;
  const saturate = 100 + state.saturation;
  const parts: string[] = [];

  let pBright = brightness;
  let pContrast = contrast;
  let pSaturate = saturate;
  let pSepia = 0;
  let pGray = state.grayscale;
  let pHue = 0;

  const intensity = state.filterIntensity / 100;
  switch (state.filterPreset) {
    case 'vivid':
      pSaturate += 35 * intensity;
      pContrast += 12 * intensity;
      break;
    case 'warm':
      pSepia += 22 * intensity;
      pSaturate += 15 * intensity;
      pBright += 5 * intensity;
      break;
    case 'cool':
      pHue -= 18 * intensity;
      pSaturate += 10 * intensity;
      break;
    case 'bw':
      pGray = Math.max(pGray, 100 * intensity);
      pContrast += 15 * intensity;
      break;
    case 'sepia':
      pSepia += 85 * intensity;
      pContrast += 6 * intensity;
      break;
    case 'vintage':
      pSepia += 42 * intensity;
      pContrast -= 8 * intensity;
      pBright += 8 * intensity;
      break;
    case 'dramatic':
      pContrast += 38 * intensity;
      pSaturate -= 20 * intensity;
      break;
    case 'none':
    default:
      break;
  }

  parts.push(`brightness(${Math.max(10, pBright)}%)`);
  parts.push(`contrast(${Math.max(10, pContrast)}%)`);
  parts.push(`saturate(${Math.max(0, pSaturate)}%)`);
  if (pGray > 0) parts.push(`grayscale(${Math.min(100, Math.max(0, pGray))}%)`);
  if (pSepia > 0) parts.push(`sepia(${Math.min(100, Math.max(0, pSepia))}%)`);
  if (Math.abs(pHue) > 0.5) parts.push(`hue-rotate(${pHue.toFixed(1)}deg)`);
  if (state.blur > 0) parts.push(`blur(${state.blur}px)`);

  return parts.join(' ');
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawShapeElement(ctx: CanvasRenderingContext2D, el: ShapeDesignElement) {
  const hw = el.width / 2;
  const hh = el.height / 2;
  ctx.fillStyle = el.fillColor;
  ctx.strokeStyle = el.strokeColor;
  ctx.lineWidth = el.strokeWidth;

  if (el.shapeKind === 'rect' || el.shapeKind === 'line' || el.shapeKind === 'badge') {
    drawRoundedRectPath(ctx, -hw, -hh, el.width, el.height, el.cornerRadius);
    ctx.fill();
    if (el.strokeWidth > 0) ctx.stroke();
    return;
  }

  if (el.shapeKind === 'hexagon') {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2;
      const px = Math.cos(a) * hw;
      const py = Math.sin(a) * hh;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    if (el.strokeWidth > 0) ctx.stroke();
    return;
  }

  if (el.shapeKind === 'circle') {
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(1, hw), Math.max(1, hh), 0, 0, Math.PI * 2);
    ctx.fill();
    if (el.strokeWidth > 0) ctx.stroke();
    return;
  }

  if (el.shapeKind === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(0, -hh);
    ctx.lineTo(hw, hh);
    ctx.lineTo(-hw, hh);
    ctx.closePath();
    ctx.fill();
    if (el.strokeWidth > 0) ctx.stroke();
    return;
  }

  if (el.shapeKind === 'star') {
    const spikes = 5;
    const outerR = Math.min(hw, hh);
    const innerR = outerR * 0.45;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / spikes - Math.PI / 2;
      const px = Math.cos(angle) * r * (hw / outerR);
      const py = Math.sin(angle) * r * (hh / outerR);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    if (el.strokeWidth > 0) ctx.stroke();
    return;
  }

  // arrow
  const shaftH = el.height * 0.36;
  const headW = Math.min(el.width * 0.42, el.height * 0.9);
  ctx.beginPath();
  ctx.moveTo(-hw, -shaftH / 2);
  ctx.lineTo(hw - headW, -shaftH / 2);
  ctx.lineTo(hw - headW, -hh);
  ctx.lineTo(hw, 0);
  ctx.lineTo(hw - headW, hh);
  ctx.lineTo(hw - headW, shaftH / 2);
  ctx.lineTo(-hw, shaftH / 2);
  ctx.closePath();
  ctx.fill();
  if (el.strokeWidth > 0) ctx.stroke();
}

function drawStickerElement(ctx: CanvasRenderingContext2D, el: StickerDesignElement) {
  const hw = el.width / 2;
  const hh = el.height / 2;
  const size = Math.min(el.width, el.height);

  if (el.stickerKind === 'badge-sale' || el.stickerKind === 'badge-new') {
    // Scalloped burst circle + crisp label
    const teeth = 14;
    const outerR = Math.min(hw, hh);
    const innerR = outerR * 0.84;
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / teeth;
      const px = Math.cos(a) * r * (hw / outerR);
      const py = Math.sin(a) * r * (hh / outerR);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = el.primaryColor;
    ctx.fill();
    ctx.lineWidth = Math.max(2, size * 0.03);
    ctx.strokeStyle = el.accentColor;
    ctx.stroke();

    ctx.fillStyle = el.accentColor;
    ctx.font = `800 ${Math.round(size * 0.28)}px "Cairo", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.label || (el.stickerKind === 'badge-sale' ? 'SALE' : 'NEW'), 0, 2, el.width * 0.72);
    return;
  }

  if (el.stickerKind === 'verified-check') {
    ctx.beginPath();
    ctx.ellipse(0, 0, hw * 0.92, hh * 0.92, 0, 0, Math.PI * 2);
    ctx.fillStyle = el.primaryColor;
    ctx.fill();
    ctx.lineWidth = Math.max(3, size * 0.06);
    ctx.strokeStyle = el.accentColor;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-hw * 0.36, hh * 0.02);
    ctx.lineTo(-hw * 0.08, hh * 0.32);
    ctx.lineTo(hw * 0.4, -hw * 0.28);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, size * 0.12);
    ctx.strokeStyle = el.accentColor;
    ctx.stroke();
    return;
  }

  if (el.stickerKind === 'heart') {
    ctx.beginPath();
    ctx.moveTo(0, hh * 0.75);
    ctx.bezierCurveTo(-hw * 1.05, hh * 0.15, -hw * 0.95, -hh * 0.72, 0, -hh * 0.25);
    ctx.bezierCurveTo(hw * 0.95, -hh * 0.72, hw * 1.05, hh * 0.15, 0, hh * 0.75);
    ctx.closePath();
    ctx.fillStyle = el.primaryColor;
    ctx.fill();
    ctx.lineWidth = Math.max(2, size * 0.04);
    ctx.strokeStyle = el.accentColor;
    ctx.stroke();
    return;
  }

  if (el.stickerKind === 'sparkle-burst') {
    const drawStar4 = (cx: number, cy: number, rOuter: number, color: string) => {
      const rInner = rOuter * 0.26;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? rOuter : rInner;
        const a = (i * Math.PI) / 4;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    drawStar4(-hw * 0.1, 0, Math.min(hw, hh) * 0.85, el.primaryColor);
    drawStar4(hw * 0.48, -hh * 0.48, Math.min(hw, hh) * 0.34, el.accentColor);
    return;
  }

  if (el.stickerKind === 'crown') {
    ctx.beginPath();
    ctx.moveTo(-hw * 0.78, hh * 0.55);
    ctx.lineTo(-hw * 0.88, -hh * 0.45);
    ctx.lineTo(-hw * 0.36, hh * 0.02);
    ctx.lineTo(0, -hh * 0.65);
    ctx.lineTo(hw * 0.36, hh * 0.02);
    ctx.lineTo(hw * 0.88, -hh * 0.45);
    ctx.lineTo(hw * 0.78, hh * 0.55);
    ctx.closePath();
    ctx.fillStyle = el.primaryColor;
    ctx.fill();
    ctx.lineWidth = Math.max(2, size * 0.04);
    ctx.strokeStyle = el.accentColor;
    ctx.stroke();
    return;
  }

  if (el.stickerKind === 'price-tag') {
    ctx.beginPath();
    ctx.moveTo(-hw * 0.85, -hh * 0.1);
    ctx.lineTo(-hw * 0.35, -hh * 0.72);
    ctx.lineTo(hw * 0.82, -hh * 0.72);
    ctx.lineTo(hw * 0.82, hh * 0.72);
    ctx.lineTo(-hw * 0.35, hh * 0.72);
    ctx.closePath();
    ctx.fillStyle = el.primaryColor;
    ctx.fill();
    ctx.lineWidth = Math.max(2, size * 0.04);
    ctx.strokeStyle = el.accentColor;
    ctx.stroke();
    ctx.fillStyle = el.accentColor;
    ctx.beginPath();
    ctx.arc(-hw * 0.42, 0, size * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `800 ${Math.round(size * 0.25)}px "Cairo", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.label || '-30%', hw * 0.16, 2, el.width * 0.75);
    return;
  }

  // megaphone
  ctx.beginPath();
  ctx.moveTo(-hw * 0.75, -hh * 0.25);
  ctx.lineTo(hw * 0.55, -hh * 0.75);
  ctx.lineTo(hw * 0.55, hh * 0.55);
  ctx.lineTo(-hw * 0.75, hh * 0.18);
  ctx.closePath();
  ctx.fillStyle = el.primaryColor;
  ctx.fill();
  ctx.lineWidth = Math.max(2, size * 0.04);
  ctx.strokeStyle = el.accentColor;
  ctx.stroke();
  ctx.fillStyle = el.accentColor;
  ctx.fillRect(-hw * 0.55, hh * 0.22, hw * 0.28, hh * 0.46);
}

export function getCanvasContentDimensions(state: ImageEditState): { width: number; height: number } {
  const isRotatedQuarter = state.rotate90 === 90 || state.rotate90 === 270;
  return {
    width: Math.max(1, isRotatedQuarter ? state.targetHeight : state.targetWidth),
    height: Math.max(1, isRotatedQuarter ? state.targetWidth : state.targetHeight),
  };
}

export function sampleAutoColorFromSource(
  source: HTMLImageElement | HTMLCanvasElement
): AutoColorSuggestion {
  const natW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const natH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const maxSample = 240;
  const scale = Math.min(1, maxSample / Math.max(1, natW, natH));
  const w = Math.max(8, Math.round(natW * scale));
  const h = Math.max(8, Math.round(natH * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) {
    return analyzeAutoColorAdjustments(new Uint8ClampedArray(0));
  }
  ctx.drawImage(source, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  return analyzeAutoColorAdjustments(imgData.data);
}

function buildPixelProcessedBaseSource(
  source: HTMLImageElement | HTMLCanvasElement,
  drawW: number,
  drawH: number,
  state: ImageEditState
): HTMLImageElement | HTMLCanvasElement {
  const toneOpts = {
    exposure: state.exposure,
    highlights: state.highlights,
    shadows: state.shadows,
    temperature: state.temperature,
    tint: state.tint,
    vibrance: state.vibrance,
  };
  const needsPixelPass = hasActivePixelTone(toneOpts) || state.sharpen > 0 || state.denoise > 0;
  if (!needsPixelPass) return source;

  const targetW = Math.max(1, Math.min(4096, Math.round(drawW)));
  const targetH = Math.max(1, Math.min(4096, Math.round(drawH)));
  const work = document.createElement('canvas');
  work.width = targetW;
  work.height = targetH;
  const wCtx = work.getContext('2d');
  if (!wCtx) return source;

  wCtx.drawImage(source, 0, 0, targetW, targetH);
  const imageData = wCtx.getImageData(0, 0, targetW, targetH);
  let pixels: Uint8ClampedArray = imageData.data;

  if (state.denoise > 0) {
    pixels = applyEdgePreservingDenoise(pixels, targetW, targetH, state.denoise);
  }
  if (hasActivePixelTone(toneOpts)) {
    applyPixelToneInPlace(pixels, toneOpts);
  }
  if (state.sharpen > 0) {
    pixels = applySharpenConvolution(pixels, targetW, targetH, state.sharpen);
  }

  imageData.data.set(pixels);
  wCtx.putImageData(imageData, 0, 0);
  return work;
}

export function getFrameShadowMargin(frame: FrameConfig): number {
  if (frame.shadowBlur <= 0 || frame.shadowOpacity <= 0) return 0;
  return Math.max(0, Math.round(frame.shadowBlur * 1.4 + Math.abs(frame.shadowOffsetY)));
}

function drawStrokePolyline(ctx: CanvasRenderingContext2D, points: StrokePoint[]) {
  if (points.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  if (points.length === 1) {
    ctx.lineTo(points[0].x + 0.05, points[0].y + 0.05);
  } else if (points.length === 2) {
    ctx.lineTo(points[1].x, points[1].y);
  } else {
    for (let i = 1; i < points.length - 1; i++) {
      const midX = (points[i].x + points[i + 1].x) / 2;
      const midY = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
  }
  ctx.stroke();
}

function fillSelectionShape(ctx: CanvasRenderingContext2D, mask: SelectionRegion) {
  if (mask.kind === 'rect' && mask.bounds) {
    ctx.fillRect(mask.bounds.x, mask.bounds.y, mask.bounds.width, mask.bounds.height);
    return;
  }
  if (mask.kind === 'ellipse' && mask.bounds) {
    const b = mask.bounds;
    ctx.beginPath();
    ctx.ellipse(
      b.x + b.width / 2,
      b.y + b.height / 2,
      Math.max(1, b.width / 2),
      Math.max(1, b.height / 2),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    return;
  }
  if (mask.kind === 'lasso' && mask.points && mask.points.length >= 3) {
    ctx.beginPath();
    ctx.moveTo(mask.points[0].x, mask.points[0].y);
    for (let i = 1; i < mask.points.length; i++) {
      ctx.lineTo(mask.points[i].x, mask.points[i].y);
    }
    ctx.closePath();
    ctx.fill();
    return;
  }
  if (mask.kind === 'brush-mask' && mask.points && mask.points.length > 0) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, (mask.brushRadius ?? 28) * 2);
    drawStrokePolyline(ctx, mask.points);
  }
}

function buildSelectionMaskCanvas(mask: SelectionRegion, width: number, height: number): HTMLCanvasElement {
  const shapeCanvas = document.createElement('canvas');
  shapeCanvas.width = Math.max(1, width);
  shapeCanvas.height = Math.max(1, height);
  const sCtx = shapeCanvas.getContext('2d');
  if (sCtx) {
    sCtx.fillStyle = '#000000';
    sCtx.strokeStyle = '#000000';
    if (mask.feather > 0) {
      sCtx.filter = `blur(${mask.feather}px)`;
    }
    fillSelectionShape(sCtx, mask);
    sCtx.filter = 'none';
  }

  if (!mask.inverted) return shapeCanvas;

  const invCanvas = document.createElement('canvas');
  invCanvas.width = Math.max(1, width);
  invCanvas.height = Math.max(1, height);
  const iCtx = invCanvas.getContext('2d');
  if (iCtx) {
    iCtx.fillStyle = '#000000';
    iCtx.fillRect(0, 0, invCanvas.width, invCanvas.height);
    iCtx.globalCompositeOperation = 'destination-out';
    iCtx.drawImage(shapeCanvas, 0, 0);
  }
  return invCanvas;
}

export function renderEditedImageToCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  state: ImageEditState,
  targetCanvas?: HTMLCanvasElement,
  loadedAssets?: Map<string, HTMLImageElement | HTMLCanvasElement>
): HTMLCanvasElement {
  const canvas = targetCanvas ?? document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const { width: contentW, height: contentH } = getCanvasContentDimensions(state);
  const framePad = Math.max(0, state.frame.width);
  const shadowMargin = getFrameShadowMargin(state.frame);
  const innerCardW = contentW + framePad * 2;
  const innerCardH = contentH + framePad * 2;
  const outW = innerCardW + shadowMargin * 2;
  const outH = innerCardH + shadowMargin * 2;

  canvas.width = outW;
  canvas.height = outH;
  ctx.clearRect(0, 0, outW, outH);

  // Fill JPEG background fallback
  if (state.exportFormat === 'image/jpeg') {
    ctx.fillStyle = state.bgFallback || '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);
  }

  // Draw outer drop shadow under the framed card if enabled
  if (shadowMargin > 0) {
    ctx.save();
    ctx.shadowColor = state.frame.shadowColor || '#000000';
    ctx.shadowBlur = state.frame.shadowBlur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = state.frame.shadowOffsetY;
    ctx.globalAlpha = Math.max(0, Math.min(1, state.frame.shadowOpacity));
    ctx.fillStyle = framePad > 0 ? state.frame.color : '#000000';
    if (state.frame.radius > 0) {
      drawRoundedRectPath(ctx, shadowMargin, shadowMargin, innerCardW, innerCardH, state.frame.radius);
      ctx.fill();
    } else {
      ctx.fillRect(shadowMargin, shadowMargin, innerCardW, innerCardH);
    }
    ctx.restore();
  }

  // Draw outer frame background if enabled
  if (framePad > 0) {
    ctx.save();
    if (state.frame.radius > 0) {
      drawRoundedRectPath(ctx, shadowMargin, shadowMargin, innerCardW, innerCardH, state.frame.radius);
      ctx.clip();
    }
    ctx.fillStyle = state.frame.color;
    ctx.fillRect(shadowMargin, shadowMargin, innerCardW, innerCardH);
    ctx.restore();
  }

  const originX = shadowMargin + framePad;
  const originY = shadowMargin + framePad;

  // Clip inner canvas region with rounded corners if specified
  ctx.save();
  const innerRadius = Math.max(0, state.frame.radius - Math.round(framePad * 0.5));
  if (innerRadius > 0) {
    drawRoundedRectPath(ctx, originX, originY, contentW, contentH, innerRadius);
    ctx.clip();
  } else if (framePad > 0 || shadowMargin > 0) {
    ctx.beginPath();
    ctx.rect(originX, originY, contentW, contentH);
    ctx.clip();
  }

  // Fill stage canvas background (solid / linear-gradient / radial-gradient)
  if (state.background && state.background.mode !== 'transparent') {
    ctx.save();
    if (state.background.mode === 'solid') {
      ctx.fillStyle = state.background.color;
    } else if (state.background.mode === 'linear-gradient') {
      const rad = (state.background.gradientAngle * Math.PI) / 180;
      const halfDiag = Math.hypot(contentW, contentH) / 2;
      const cx = originX + contentW / 2;
      const cy = originY + contentH / 2;
      const grad = ctx.createLinearGradient(
        cx - Math.cos(rad) * halfDiag,
        cy - Math.sin(rad) * halfDiag,
        cx + Math.cos(rad) * halfDiag,
        cy + Math.sin(rad) * halfDiag
      );
      grad.addColorStop(0, state.background.gradientStart);
      grad.addColorStop(1, state.background.gradientEnd);
      ctx.fillStyle = grad;
    } else {
      const cx = originX + contentW / 2;
      const cy = originY + contentH / 2;
      const r = Math.max(contentW, contentH) * 0.65;
      const grad = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r);
      grad.addColorStop(0, state.background.gradientStart);
      grad.addColorStop(1, state.background.gradientEnd);
      ctx.fillStyle = grad;
    }
    ctx.fillRect(originX, originY, contentW, contentH);
    ctx.restore();
  }

  const ordered = [...state.elements].sort((a, b) => a.zIndex - b.zIndex);
  const prePaintElements = ordered.filter((el) => el.visible && (el.type === 'base-image' || el.type === 'overlay-image' || el.type === 'shape'));
  const postPaintElements = ordered.filter((el) => el.visible && (el.type === 'text' || el.type === 'watermark' || el.type === 'sticker'));

  const imageEraserStrokes = state.paintStrokes.filter((s) => s.tool === 'image-eraser');
  const retouchStrokes = state.paintStrokes.filter((s) => s.tool === 'blur-brush' || s.tool === 'mosaic-brush');
  const paintLayerStrokes = state.paintStrokes.filter(
    (s) => s.tool === 'brush' || s.tool === 'pen' || s.tool === 'eraser'
  );

  for (const el of prePaintElements) {
    if (el.type === 'base-image') {
      const needsOffscreenMask = Boolean(state.imageMask) || imageEraserStrokes.length > 0;
      const drawBaseIntoCtx = (targetCtx: CanvasRenderingContext2D, baseOffsetX: number, baseOffsetY: number) => {
        targetCtx.save();
        targetCtx.globalAlpha = el.opacity;
        const cx = baseOffsetX + el.x + el.width / 2;
        const cy = baseOffsetY + el.y + el.height / 2;
        targetCtx.translate(cx, cy);
        const totalRad = ((state.rotate90 + state.fineAngle + el.rotation) * Math.PI) / 180;
        targetCtx.rotate(totalRad);
        const sx = (state.flipH ? -1 : 1) * (el.flipH ? -1 : 1);
        const sy = (state.flipV ? -1 : 1) * (el.flipV ? -1 : 1);
        targetCtx.scale(sx, sy);
        targetCtx.filter = buildCanvasFilterString(state);

        const isQuarter = state.rotate90 === 90 || state.rotate90 === 270;
        const drawW = isQuarter ? el.height : el.width;
        const drawH = isQuarter ? el.width : el.height;
        const processedBase = buildPixelProcessedBaseSource(source, drawW, drawH, state);
        targetCtx.drawImage(processedBase, -drawW / 2, -drawH / 2, drawW, drawH);
        targetCtx.restore();
      };

      if (!needsOffscreenMask) {
        drawBaseIntoCtx(ctx, originX, originY);
      } else {
        const baseLayer = document.createElement('canvas');
        baseLayer.width = Math.max(1, contentW);
        baseLayer.height = Math.max(1, contentH);
        const bCtx = baseLayer.getContext('2d');
        if (bCtx) {
          drawBaseIntoCtx(bCtx, 0, 0);

          if (imageEraserStrokes.length > 0) {
            bCtx.save();
            bCtx.globalCompositeOperation = 'destination-out';
            bCtx.lineCap = 'round';
            bCtx.lineJoin = 'round';
            bCtx.strokeStyle = '#000000';
            for (const stroke of imageEraserStrokes) {
              bCtx.globalAlpha = Math.max(0.05, Math.min(1, stroke.opacity));
              bCtx.lineWidth = Math.max(2, stroke.size);
              drawStrokePolyline(bCtx, stroke.points);
            }
            bCtx.restore();
          }

          if (state.imageMask) {
            const maskCanvas = buildSelectionMaskCanvas(state.imageMask, baseLayer.width, baseLayer.height);
            bCtx.save();
            bCtx.globalCompositeOperation = 'destination-in';
            bCtx.drawImage(maskCanvas, 0, 0);
            bCtx.restore();
          }

          ctx.drawImage(baseLayer, originX, originY);
        }
      }
      continue;
    }

    if (el.type === 'overlay-image') {
      const asset = loadedAssets?.get(el.src);
      if (!asset) continue;
      ctx.save();
      ctx.globalAlpha = el.opacity;
      ctx.translate(originX + el.x + el.width / 2, originY + el.y + el.height / 2);
      ctx.rotate((el.rotation * Math.PI) / 180);
      ctx.scale(el.flipH ? -1 : 1, el.flipV ? -1 : 1);
      ctx.drawImage(asset, -el.width / 2, -el.height / 2, el.width, el.height);
      ctx.restore();
      continue;
    }

    if (el.type === 'shape') {
      ctx.save();
      ctx.globalAlpha = el.opacity;
      ctx.translate(originX + el.x + el.width / 2, originY + el.y + el.height / 2);
      ctx.rotate((el.rotation * Math.PI) / 180);
      ctx.scale(el.flipH ? -1 : 1, el.flipV ? -1 : 1);
      drawShapeElement(ctx, el);
      ctx.restore();
      continue;
    }
  }

  // Apply local blur & mosaic retouch brushes over rendered imagery
  if (retouchStrokes.length > 0) {
    const snap = document.createElement('canvas');
    snap.width = Math.max(1, contentW);
    snap.height = Math.max(1, contentH);
    const snapCtx = snap.getContext('2d');
    if (snapCtx) {
      snapCtx.drawImage(canvas, originX, originY, contentW, contentH, 0, 0, contentW, contentH);

      for (const stroke of retouchStrokes) {
        if (stroke.points.length === 0) continue;
        const fxCanvas = document.createElement('canvas');
        fxCanvas.width = snap.width;
        fxCanvas.height = snap.height;
        const fxCtx = fxCanvas.getContext('2d');
        if (!fxCtx) continue;

        if (stroke.tool === 'blur-brush') {
          const radius = Math.max(4, Math.min(36, stroke.blurStrength ?? 14));
          fxCtx.filter = `blur(${radius}px)`;
          fxCtx.drawImage(snap, 0, 0);
          fxCtx.filter = 'none';
        } else {
          const tilePx = Math.max(6, Math.min(48, stroke.blurStrength ?? 16));
          const smallW = Math.max(4, Math.round(snap.width / tilePx));
          const smallH = Math.max(4, Math.round(snap.height / tilePx));
          const tiny = document.createElement('canvas');
          tiny.width = smallW;
          tiny.height = smallH;
          const tCtx = tiny.getContext('2d');
          if (tCtx) {
            tCtx.drawImage(snap, 0, 0, smallW, smallH);
            fxCtx.imageSmoothingEnabled = false;
            fxCtx.drawImage(tiny, 0, 0, snap.width, snap.height);
          }
        }

        const maskCanvas = document.createElement('canvas');
        maskCanvas.width = snap.width;
        maskCanvas.height = snap.height;
        const mCtx = maskCanvas.getContext('2d');
        if (mCtx) {
          mCtx.strokeStyle = '#000000';
          mCtx.lineCap = 'round';
          mCtx.lineJoin = 'round';
          mCtx.lineWidth = Math.max(4, stroke.size);
          drawStrokePolyline(mCtx, stroke.points);

          fxCtx.globalCompositeOperation = 'destination-in';
          fxCtx.drawImage(maskCanvas, 0, 0);

          ctx.save();
          ctx.globalAlpha = Math.max(0.05, Math.min(1, stroke.opacity));
          ctx.drawImage(fxCanvas, originX, originY);
          ctx.restore();
        }
      }
    }
  }

  // Apply dedicated freehand Paint & Paint-Eraser Layer
  if (paintLayerStrokes.length > 0) {
    const paintCanvas = document.createElement('canvas');
    paintCanvas.width = Math.max(1, contentW);
    paintCanvas.height = Math.max(1, contentH);
    const pCtx = paintCanvas.getContext('2d');
    if (pCtx) {
      pCtx.lineCap = 'round';
      pCtx.lineJoin = 'round';
      for (const stroke of paintLayerStrokes) {
        if (stroke.points.length === 0) continue;
        pCtx.save();
        if (stroke.tool === 'eraser') {
          pCtx.globalCompositeOperation = 'destination-out';
          pCtx.strokeStyle = '#000000';
          pCtx.shadowBlur = 0;
          pCtx.lineWidth = Math.max(2, stroke.size);
        } else if (stroke.tool === 'pen') {
          pCtx.globalCompositeOperation = 'source-over';
          pCtx.strokeStyle = stroke.color;
          pCtx.shadowBlur = 0;
          pCtx.lineWidth = Math.max(1, stroke.size);
        } else {
          pCtx.globalCompositeOperation = 'source-over';
          pCtx.strokeStyle = stroke.color;
          pCtx.shadowColor = stroke.color;
          pCtx.shadowBlur = Math.max(1, Math.round(stroke.size * 0.14));
          pCtx.lineWidth = Math.max(2, stroke.size);
        }
        pCtx.globalAlpha = Math.max(0.05, Math.min(1, stroke.opacity));
        drawStrokePolyline(pCtx, stroke.points);
        pCtx.restore();
      }
      ctx.drawImage(paintCanvas, originX, originY);
    }
  }

  for (const el of postPaintElements) {
    if (el.type === 'sticker') {
      ctx.save();
      ctx.globalAlpha = el.opacity;
      ctx.translate(originX + el.x + el.width / 2, originY + el.y + el.height / 2);
      ctx.rotate((el.rotation * Math.PI) / 180);
      ctx.scale(el.flipH ? -1 : 1, el.flipV ? -1 : 1);
      drawStickerElement(ctx, el);
      ctx.restore();
      continue;
    }

    if (el.type === 'text') {
      if (!el.text.trim()) continue;
      ctx.save();
      ctx.globalAlpha = el.opacity;
      ctx.translate(originX + el.x + el.width / 2, originY + el.y + el.height / 2);
      ctx.rotate((el.rotation * Math.PI) / 180);
      ctx.scale(el.flipH ? -1 : 1, el.flipV ? -1 : 1);

      const fontPx = Math.max(12, Math.round(el.height * 0.62));
      const family = el.fontFamily || '"IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif';
      ctx.font = `${el.bold ? '700' : '500'} ${fontPx}px ${family}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (el.bgColor) {
        ctx.fillStyle = el.bgColor;
        drawRoundedRectPath(ctx, -el.width / 2, -el.height / 2, el.width, el.height, Math.round(fontPx * 0.25));
        ctx.fill();
      }

      if (el.shadow) {
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = Math.max(4, Math.round(fontPx * 0.16));
        ctx.shadowOffsetY = 2;
      }

      ctx.fillStyle = el.color;
      ctx.fillText(el.text, 0, 0, Math.max(20, el.width * 0.94));
      ctx.restore();
      continue;
    }

    if (el.type === 'watermark' && !state.watermark.tiled && el.text.trim()) {
      ctx.save();
      ctx.globalAlpha = el.opacity;
      ctx.translate(originX + el.x + el.width / 2, originY + el.y + el.height / 2);
      ctx.rotate((el.rotation * Math.PI) / 180);
      ctx.scale(el.flipH ? -1 : 1, el.flipV ? -1 : 1);
      const wmSize = Math.max(14, Math.round(el.height * 0.65));
      ctx.font = `700 ${wmSize}px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = el.color;
      ctx.fillText(el.text, 0, 0, Math.max(20, el.width * 0.96));
      ctx.restore();
    }
  }

  // Tiled Watermark mode covers whole canvas
  if (state.watermark.enabled && state.watermark.tiled && state.watermark.text.trim()) {
    ctx.save();
    ctx.globalAlpha = state.watermark.opacity;
    ctx.fillStyle = state.watermark.color;
    const wmSize = Math.max(14, Math.round(Math.min(contentW, contentH) * 0.045 * state.watermark.scale));
    ctx.font = `700 ${wmSize}px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const stepX = Math.max(wmSize * 5.5, contentW / 3.2);
    const stepY = Math.max(wmSize * 3.5, contentH / 3.5);
    const rad = (state.watermark.angle * Math.PI) / 180;
    for (let y = -contentH * 0.2; y <= contentH * 1.2; y += stepY) {
      for (let x = -contentW * 0.2; x <= contentW * 1.2; x += stepX) {
        ctx.save();
        ctx.translate(originX + x, originY + y);
        ctx.rotate(rad);
        ctx.fillText(state.watermark.text, 0, 0);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  ctx.restore();

  // Optional inner hairline border between content and outer frame
  if (state.frame.innerBorderWidth > 0) {
    ctx.save();
    ctx.strokeStyle = state.frame.innerBorderColor || '#1C1C1C';
    ctx.lineWidth = state.frame.innerBorderWidth;
    if (innerRadius > 0) {
      drawRoundedRectPath(ctx, originX, originY, contentW, contentH, innerRadius);
      ctx.stroke();
    } else {
      ctx.strokeRect(originX, originY, contentW, contentH);
    }
    ctx.restore();
  }

  return canvas;
}

export async function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode image'));
          return;
        }
        resolve(blob);
      },
      format,
      format === 'image/png' ? undefined : quality
    );
  });
}

export async function cropSourceImage(
  source: HTMLImageElement | HTMLCanvasElement,
  crop: CropRect
): Promise<HTMLCanvasElement> {
  const clamped = clampCropRect(crop);
  const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;

  const sx = Math.round(clamped.x * srcW);
  const sy = Math.round(clamped.y * srcH);
  const sw = Math.max(1, Math.round(clamped.width * srcW));
  const sh = Math.max(1, Math.round(clamped.height * srcH));

  const out = document.createElement('canvas');
  out.width = sw;
  out.height = sh;
  const ctx = out.getContext('2d');
  if (ctx) {
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
  }
  return out;
}

export function loadImageFromSrc(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unable to decode image'));
    img.src = src;
  });
}

export async function loadImageFromFile(file: File): Promise<{
  image: HTMLImageElement;
  objectUrl: string;
  width: number;
  height: number;
}> {
  const validMime = file.type.startsWith('image/');
  const validExt = /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(file.name);
  if (!validMime && !validExt) {
    throw new Error('صيغة الملف غير مدعومة كصورة / Unsupported image format');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadImageFromSrc(objectUrl);
    return {
      image,
      objectUrl,
      width: image.naturalWidth || 800,
      height: image.naturalHeight || 600,
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}
