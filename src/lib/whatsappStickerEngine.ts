export const STICKER_CANVAS_SIZE = 512;
export const WHATSAPP_MAX_STATIC_BYTES = 100 * 1024; // 100 KB static WebP guideline
export const TELEGRAM_MAX_STATIC_BYTES = 512 * 1024; // 512 KB PNG/WebP guideline

export type StickerShape = 'original' | 'circle' | 'rounded' | 'heart' | 'star';
export type StickerFormat = 'webp' | 'png';
export type StickerTextPosition = 'bottom' | 'top';

export interface StickerOptions {
  shape: StickerShape;
  fitMode: 'contain' | 'cover';
  outlineEnabled: boolean;
  outlineColor: string;
  outlineWidthPx: number;
  removeEdgeBg: boolean;
  bgTolerance: number;
  captionText: string;
  captionPosition: StickerTextPosition;
  captionColor: string;
  captionStrokeColor: string;
  captionFontSize: number;
  paddingPx: number;
  format: StickerFormat;
  webpQuality: number;
  shadowEnabled: boolean;
}

export interface StickerFitRect {
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

export function computeStickerFitRect(
  srcW: number,
  srcH: number,
  canvasSize: number,
  marginPx: number,
  fitMode: 'contain' | 'cover'
): StickerFitRect {
  const safeW = Math.max(1, srcW);
  const safeH = Math.max(1, srcH);
  const safeMargin = Math.max(0, Math.min(canvasSize / 3, marginPx));
  const boxSize = Math.max(1, canvasSize - safeMargin * 2);
  const scale =
    fitMode === 'cover' ? Math.max(boxSize / safeW, boxSize / safeH) : Math.min(boxSize / safeW, boxSize / safeH);
  const dw = safeW * scale;
  const dh = safeH * scale;
  return {
    dx: (canvasSize - dw) / 2,
    dy: (canvasSize - dh) / 2,
    dw,
    dh,
  };
}

/**
 * Flood-fills solid background pixels connected to image borders so photos on plain white/solid
 * backgrounds quickly convert into clean transparent stickers.
 */
export function removeBorderBackgroundRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  tolerance = 32
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  if (width <= 0 || height <= 0 || tolerance <= 0) return out;

  // Sample average color from the 4 corners
  const corners = [
    0,
    (width - 1) * 4,
    (height - 1) * width * 4,
    ((height - 1) * width + (width - 1)) * 4,
  ];
  let refR = 0;
  let refG = 0;
  let refB = 0;
  let validCount = 0;
  for (const idx of corners) {
    if (out[idx + 3] > 200) {
      refR += out[idx];
      refG += out[idx + 1];
      refB += out[idx + 2];
      validCount++;
    }
  }
  if (validCount === 0) return out;
  refR /= validCount;
  refG /= validCount;
  refB /= validCount;

  const threshSq = tolerance * tolerance * 3;
  const featherSq = (tolerance + 16) * (tolerance + 16) * 3;
  const visited = new Uint8Array(width * height);
  const stack: number[] = [];

  const pushIfSeed = (x: number, y: number) => {
    const p = y * width + x;
    if (visited[p]) return;
    const i = p * 4;
    if (out[i + 3] === 0) {
      visited[p] = 1;
      stack.push(p);
      return;
    }
    const dr = out[i] - refR;
    const dg = out[i + 1] - refG;
    const db = out[i + 2] - refB;
    if (dr * dr + dg * dg + db * db <= threshSq) {
      visited[p] = 1;
      stack.push(p);
    }
  };

  for (let x = 0; x < width; x++) {
    pushIfSeed(x, 0);
    pushIfSeed(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    pushIfSeed(0, y);
    pushIfSeed(width - 1, y);
  }

  while (stack.length > 0) {
    const p = stack.pop()!;
    const x = p % width;
    const y = (p / width) | 0;
    const i = p * 4;
    out[i + 3] = 0;

    const neighbors = [
      x > 0 ? p - 1 : -1,
      x < width - 1 ? p + 1 : -1,
      y > 0 ? p - width : -1,
      y < height - 1 ? p + width : -1,
    ];
    for (const np of neighbors) {
      if (np < 0 || visited[np]) continue;
      const ni = np * 4;
      const dr = out[ni] - refR;
      const dg = out[ni + 1] - refG;
      const db = out[ni + 2] - refB;
      const dSq = dr * dr + dg * dg + db * db;
      if (dSq <= threshSq) {
        visited[np] = 1;
        stack.push(np);
      } else if (dSq <= featherSq) {
        visited[np] = 1;
        const alphaRatio = (dSq - threshSq) / (featherSq - threshSq);
        out[ni + 3] = Math.round(out[ni + 3] * alphaRatio);
      }
    }
  }

  return out;
}

/**
 * Generates a circular-dilated silhouette mask used to draw crisp die-cut sticker outlines.
 */
export function buildDilatedOutlineMask(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  radiusPx: number
): Uint8Array {
  const mask = new Uint8Array(width * height);
  const r = Math.max(0, Math.min(28, Math.round(radiusPx)));
  if (r === 0) return mask;

  const offsets: Array<[number, number]> = [];
  const rSq = r * r;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy <= rSq) {
        offsets.push([dx, dy]);
      }
    }
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = rgba[(y * width + x) * 4 + 3];
      if (a < 100) continue;
      for (let k = 0; k < offsets.length; k++) {
        const nx = x + offsets[k][0];
        const ny = y + offsets[k][1];
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
          mask[ny * width + nx] = 255;
        }
      }
    }
  }
  return mask;
}

export function evaluateStickerFileLimits(byteSize: number, format: StickerFormat): {
  withinWhatsApp: boolean;
  withinTelegram: boolean;
} {
  return {
    withinWhatsApp: format === 'webp' ? byteSize <= WHATSAPP_MAX_STATIC_BYTES : byteSize <= WHATSAPP_MAX_STATIC_BYTES,
    withinTelegram: byteSize <= TELEGRAM_MAX_STATIC_BYTES,
  };
}

export function drawStickerShapeClip(
  ctx: CanvasRenderingContext2D,
  shape: StickerShape,
  rect: StickerFitRect
): void {
  const { dx, dy, dw, dh } = rect;
  const cx = dx + dw / 2;
  const cy = dy + dh / 2;
  const size = Math.min(dw, dh);
  const r = size / 2;

  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  } else if (shape === 'rounded') {
    const rad = Math.min(dw, dh) * 0.2;
    ctx.roundRect(dx, dy, dw, dh, rad);
  } else if (shape === 'heart') {
    const topY = cy - r * 0.3;
    ctx.moveTo(cx, cy + r * 0.85);
    ctx.bezierCurveTo(cx - r * 1.15, cy + r * 0.15, cx - r * 1.05, topY - r * 0.7, cx, topY);
    ctx.bezierCurveTo(cx + r * 1.05, topY - r * 0.7, cx + r * 1.15, cy + r * 0.15, cx, cy + r * 0.85);
  } else if (shape === 'star') {
    const spikes = 5;
    const outer = r;
    const inner = r * 0.48;
    for (let i = 0; i < spikes * 2; i++) {
      const rad = i % 2 === 0 ? outer : inner;
      const angle = (Math.PI / spikes) * i - Math.PI / 2;
      const x = cx + Math.cos(angle) * rad;
      const y = cy + Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  } else {
    ctx.rect(0, 0, STICKER_CANVAS_SIZE, STICKER_CANVAS_SIZE);
  }
  ctx.closePath();
}

function parseHexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [255, 255, 255];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function renderStickerToCanvas(
  canvas: HTMLCanvasElement,
  sourceImage: HTMLImageElement,
  opts: StickerOptions
): void {
  const size = STICKER_CANVAS_SIZE;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, size, size);

  const outlineReserve = opts.outlineEnabled ? opts.outlineWidthPx + 4 : 0;
  const shadowReserve = opts.shadowEnabled ? 8 : 0;
  const textReserve = opts.captionText.trim() ? Math.round(opts.captionFontSize * 0.55) : 0;
  const margin = Math.max(8, opts.paddingPx + outlineReserve + shadowReserve);

  const workCanvas = document.createElement('canvas');
  workCanvas.width = size;
  workCanvas.height = size;
  const wCtx = workCanvas.getContext('2d');
  if (!wCtx) return;

  const fitRect = computeStickerFitRect(
    sourceImage.naturalWidth || sourceImage.width,
    sourceImage.naturalHeight || sourceImage.height,
    size,
    margin,
    opts.fitMode
  );

  // Offset slightly away from caption text so caption doesn't crowd faces
  const yShift = textReserve
    ? opts.captionPosition === 'bottom'
      ? -Math.min(18, textReserve * 0.5)
      : Math.min(18, textReserve * 0.5)
    : 0;
  const shiftedRect: StickerFitRect = { ...fitRect, dy: fitRect.dy + yShift };

  wCtx.save();
  if (opts.shape !== 'original') {
    drawStickerShapeClip(wCtx, opts.shape, shiftedRect);
    wCtx.clip();
  }
  wCtx.drawImage(sourceImage, shiftedRect.dx, shiftedRect.dy, shiftedRect.dw, shiftedRect.dh);
  wCtx.restore();

  const imgData = wCtx.getImageData(0, 0, size, size);
  const fgRgba = opts.removeEdgeBg
    ? removeBorderBackgroundRgba(imgData.data, size, size, opts.bgTolerance)
    : imgData.data;

  // Draw dilated die-cut outline behind foreground
  if (opts.outlineEnabled && opts.outlineWidthPx > 0) {
    const mask = buildDilatedOutlineMask(fgRgba, size, size, opts.outlineWidthPx);
    const [or, og, ob] = parseHexToRgb(opts.outlineColor);
    const outlineCanvas = document.createElement('canvas');
    outlineCanvas.width = size;
    outlineCanvas.height = size;
    const oCtx = outlineCanvas.getContext('2d');
    if (oCtx) {
      const oData = oCtx.createImageData(size, size);
      for (let p = 0; p < mask.length; p++) {
        if (mask[p] > 0) {
          const i = p * 4;
          oData.data[i] = or;
          oData.data[i + 1] = og;
          oData.data[i + 2] = ob;
          oData.data[i + 3] = 255;
        }
      }
      oCtx.putImageData(oData, 0, 0);

      ctx.save();
      if (opts.shadowEnabled) {
        ctx.shadowColor = 'rgba(0,0,0,0.28)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 4;
      }
      ctx.drawImage(outlineCanvas, 0, 0);
      ctx.restore();
    }
  }

  // Composite foreground sticker image
  const fgCanvas = document.createElement('canvas');
  fgCanvas.width = size;
  fgCanvas.height = size;
  const fgCtx = fgCanvas.getContext('2d');
  if (fgCtx) {
    fgCtx.putImageData(new ImageData(new Uint8ClampedArray(fgRgba), size, size), 0, 0);
    ctx.drawImage(fgCanvas, 0, 0);
  }

  // Custom caption text (Arabic RTL / English LTR aware)
  const text = opts.captionText.trim();
  if (text) {
    const isArabic = /[\u0600-\u06FF]/.test(text);
    const fSize = Math.max(20, Math.min(84, opts.captionFontSize));
    ctx.save();
    ctx.font = `800 ${fSize}px "Cairo", "IBM Plex Sans Arabic", "Inter", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = isArabic ? 'rtl' : 'ltr';
    const yPos = opts.captionPosition === 'top' ? Math.max(fSize * 0.72, 46) : size - Math.max(fSize * 0.72, 48);

    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = Math.max(6, Math.round(fSize * 0.22));
    ctx.strokeStyle = opts.captionStrokeColor;
    ctx.strokeText(text, size / 2, yPos, size - 32);

    ctx.fillStyle = opts.captionColor;
    ctx.fillText(text, size / 2, yPos, size - 32);
    ctx.restore();
  }
}

export async function exportStickerCanvasBlob(
  canvas: HTMLCanvasElement,
  format: StickerFormat,
  webpQuality = 0.88
): Promise<Blob> {
  const mime = format === 'webp' ? 'image/webp' : 'image/png';
  const quality = format === 'webp' ? Math.max(0.3, Math.min(1, webpQuality)) : undefined;
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Failed to export sticker image'));
        else resolve(blob);
      },
      mime,
      quality
    );
  });
}
