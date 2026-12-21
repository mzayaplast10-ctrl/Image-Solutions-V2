import { hexToRgb, hslToRgb, rgbToHex } from './colorDesignEngine.ts';
import type { GradientType } from '../data/gradientsLibrary.ts';

export interface GradientStopItem {
  id: string;
  hex: string;
  position: number; // 0..100
  opacity: number; // 0..100
}

export interface GradientConfig {
  type: GradientType;
  angle: number; // 0..360 (linear / conic)
  radialShape: 'circle' | 'ellipse';
  centerX: number; // 0..100 (%)
  centerY: number; // 0..100 (%)
  repeating: boolean;
  stops: GradientStopItem[];
}

export function hexWithAlphaToRgba(hex: string, opacityPercent: number): string {
  const rgb = hexToRgb(hex) ?? { r: 124, g: 58, b: 237 };
  const alpha = Math.max(0, Math.min(100, opacityPercent)) / 100;
  if (alpha >= 1) return hex.toUpperCase();
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Number(alpha.toFixed(2))})`;
}

export function getSortedStops(stops: GradientStopItem[]): GradientStopItem[] {
  return [...stops].sort((a, b) => a.position - b.position);
}

/**
 * Generates exact CSS gradient function string for live preview and copy.
 */
export function buildCssGradientValue(config: GradientConfig): string {
  const sorted = getSortedStops(config.stops);
  const stopList = sorted
    .map((s) => `${hexWithAlphaToRgba(s.hex, s.opacity)} ${Math.round(s.position)}%`)
    .join(', ');

  const prefix = config.repeating ? 'repeating-' : '';

  if (config.type === 'radial') {
    return `${prefix}radial-gradient(${config.radialShape} at ${Math.round(config.centerX)}% ${Math.round(config.centerY)}%, ${stopList})`;
  }

  if (config.type === 'conic') {
    return `${prefix}conic-gradient(from ${Math.round(config.angle)}deg at ${Math.round(config.centerX)}% ${Math.round(config.centerY)}%, ${stopList})`;
  }

  return `${prefix}linear-gradient(${Math.round(config.angle)}deg, ${stopList})`;
}

export function buildCssSnippet(config: GradientConfig): string {
  const val = buildCssGradientValue(config);
  return `background: ${val};`;
}

export function buildTailwindClassSnippet(config: GradientConfig): string {
  const val = buildCssGradientValue(config).replace(/\s+/g, '_');
  return `bg-[${val}]`;
}

export function reverseGradientStops(stops: GradientStopItem[]): GradientStopItem[] {
  return stops
    .map((s) => ({ ...s, position: Math.round(100 - s.position) }))
    .sort((a, b) => a.position - b.position);
}

export function generateRandomGradientStops(count: number, makeId: () => string): GradientStopItem[] {
  const baseHue = Math.floor(Math.random() * 360);
  const stepHue = 32 + Math.floor(Math.random() * 68);
  const n = Math.max(2, Math.min(5, count));

  const list: GradientStopItem[] = [];
  for (let i = 0; i < n; i++) {
    const h = (baseHue + i * stepHue) % 360;
    const s = 66 + Math.floor(Math.random() * 28);
    const l = 38 + Math.floor(Math.random() * 34);
    list.push({
      id: makeId(),
      hex: rgbToHex(hslToRgb({ h, s, l })),
      position: Math.round((i / (n - 1)) * 100),
      opacity: 100,
    });
  }
  return list;
}

/**
 * Renders any Linear, Radial, or Conic gradient with RGBA alpha stops directly
 * to an HTML5 Canvas and exports a crisp PNG or JPEG data URL at custom dimensions.
 */
export function renderGradientToImageDataUrl(
  config: GradientConfig,
  width: number,
  height: number,
  format: 'png' | 'jpg'
): string {
  const w = Math.max(100, Math.min(4096, Math.round(width)));
  const h = Math.max(100, Math.min(4096, Math.round(height)));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // For JPG (no alpha support), paint a clean white backdrop behind translucent stops
  if (format === 'jpg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
  }

  const sorted = getSortedStops(config.stops);
  let gradient: CanvasGradient;

  if (config.type === 'radial') {
    const cx = (config.centerX / 100) * w;
    const cy = (config.centerY / 100) * h;
    const maxDx = Math.max(cx, w - cx);
    const maxDy = Math.max(cy, h - cy);
    const isEllipse = config.radialShape === 'ellipse' && w !== h;
    const baseRadius = isEllipse ? Math.max(1, Math.hypot(maxDx, maxDy * (w / h))) : Math.max(1, Math.hypot(maxDx, maxDy));

    if (isEllipse) {
      ctx.save();
      const scaleY = h / w;
      ctx.translate(cx, cy);
      ctx.scale(1, scaleY);
      gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, baseRadius);
      const safeStops = sorted.length >= 2 ? sorted : [
        { id: 'f0', hex: '#7C3AED', position: 0, opacity: 100 },
        { id: 'f1', hex: '#06B6D4', position: 100, opacity: 100 },
      ];
      for (const stop of safeStops) {
        gradient.addColorStop(
          Math.max(0, Math.min(1, stop.position / 100)),
          hexWithAlphaToRgba(stop.hex, stop.opacity)
        );
      }
      ctx.fillStyle = gradient;
      ctx.fillRect(-cx, -cy / scaleY, w, h / scaleY);
      ctx.restore();
      return format === 'jpg' ? canvas.toDataURL('image/jpeg', 0.94) : canvas.toDataURL('image/png');
    }
    gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, baseRadius);
  } else if (config.type === 'conic' && typeof ctx.createConicGradient === 'function') {
    const cx = (config.centerX / 100) * w;
    const cy = (config.centerY / 100) * h;
    // CSS conic-gradient 0deg starts at 12 o'clock (-PI/2 rad in canvas)
    const startRad = ((config.angle - 90) * Math.PI) / 180;
    gradient = ctx.createConicGradient(startRad, cx, cy);
  } else {
    // CSS linear-gradient angle math: 0deg goes bottom->top, 90deg goes left->right
    const rad = ((config.angle - 90) * Math.PI) / 180;
    const halfLen = (Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad))) / 2;
    const cx = w / 2;
    const cy = h / 2;
    gradient = ctx.createLinearGradient(
      cx - Math.cos(rad) * halfLen,
      cy - Math.sin(rad) * halfLen,
      cx + Math.cos(rad) * halfLen,
      cy + Math.sin(rad) * halfLen
    );
  }

  const safeStops = sorted.length >= 2 ? sorted : [
    { id: 'f0', hex: '#7C3AED', position: 0, opacity: 100 },
    { id: 'f1', hex: '#06B6D4', position: 100, opacity: 100 },
  ];

  for (const stop of safeStops) {
    gradient.addColorStop(
      Math.max(0, Math.min(1, stop.position / 100)),
      hexWithAlphaToRgba(stop.hex, stop.opacity)
    );
  }

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);

  if (format === 'jpg') {
    return canvas.toDataURL('image/jpeg', 0.94);
  }
  return canvas.toDataURL('image/png');
}
