export interface SignaturePoint {
  x: number;
  y: number;
  pressure?: number;
}

export interface SignatureStroke {
  id: string;
  points: SignaturePoint[];
  color: string;
  width: number;
}

export type SignatureMode = 'draw' | 'type';

export type SignatureFontId =
  | 'great-vibes'
  | 'dancing-script'
  | 'caveat'
  | 'aref-ruqaa'
  | 'amiri';

export interface SignatureFontOption {
  id: SignatureFontId;
  labelAr: string;
  labelEn: string;
  fontFamily: string;
  sampleAr: string;
  sampleEn: string;
  scriptLang: 'both' | 'ar' | 'en';
  defaultSlant: number;
}

export const SIGNATURE_FONTS: SignatureFontOption[] = [
  {
    id: 'aref-ruqaa',
    labelAr: 'رقعة كلاسيكية (عربي)',
    labelEn: 'Aref Ruqaa (Arabic Calligraphy)',
    fontFamily: '"Aref Ruqaa", "Amiri", cursive, serif',
    sampleAr: 'أحمد العلي',
    sampleEn: 'Ahmed Al-Ali',
    scriptLang: 'ar',
    defaultSlant: 0,
  },
  {
    id: 'amiri',
    labelAr: 'أميري رسمي (عربي)',
    labelEn: 'Amiri Formal (Arabic)',
    fontFamily: '"Amiri", serif',
    sampleAr: 'سارة المنصور',
    sampleEn: 'Sara Al-Mansour',
    scriptLang: 'ar',
    defaultSlant: -6,
  },
  {
    id: 'great-vibes',
    labelAr: 'توقيع ملكي انسيابي',
    labelEn: 'Great Vibes (Signature Script)',
    fontFamily: '"Great Vibes", cursive',
    sampleAr: 'Khalid Hassan',
    sampleEn: 'Khalid Hassan',
    scriptLang: 'en',
    defaultSlant: 0,
  },
  {
    id: 'dancing-script',
    labelAr: 'خط يد أنيق',
    labelEn: 'Dancing Script (Flowing)',
    fontFamily: '"Dancing Script", cursive',
    sampleAr: 'Laila Nassar',
    sampleEn: 'Laila Nassar',
    scriptLang: 'en',
    defaultSlant: 0,
  },
  {
    id: 'caveat',
    labelAr: 'قلم يومي سريع',
    labelEn: 'Caveat (Natural Pen)',
    fontFamily: '"Caveat", cursive',
    sampleAr: 'Omar Darwish',
    sampleEn: 'Omar Darwish',
    scriptLang: 'en',
    defaultSlant: -4,
  },
];

export const SIGNATURE_INK_COLORS = [
  { hex: '#0F172A', labelAr: 'أسود حبر رسمي', labelEn: 'Official Black' },
  { hex: '#1D4ED8', labelAr: 'أزرق ملكي', labelEn: 'Royal Blue' },
  { hex: '#3B0764', labelAr: 'بنفسجي داكن', labelEn: 'Deep Plum' },
  { hex: '#065F46', labelAr: 'أخضر زمردي', labelEn: 'Emerald Ink' },
  { hex: '#B91C1C', labelAr: 'أحمر اعتماد', labelEn: 'Approval Red' },
  { hex: '#FFFFFF', labelAr: 'أبيض (للخلفيات الداكنة)', labelEn: 'White Ink' },
];

export interface SignatureDocumentState {
  mode: SignatureMode;
  strokes: SignatureStroke[];
  inkColor: string;
  strokeWidth: number;
  smoothing: boolean;
  typedText: string;
  fontId: SignatureFontId;
  fontSize: number;
  slantDeg: number;
  addFlourish: boolean;
  autoTrim: boolean;
  trimPadding: number;
  showGuideLine: boolean;
}

export const DEFAULT_SIGNATURE_STATE: SignatureDocumentState = {
  mode: 'draw',
  strokes: [],
  inkColor: '#0F172A',
  strokeWidth: 4,
  smoothing: true,
  typedText: 'خالد المنصور',
  fontId: 'aref-ruqaa',
  fontSize: 96,
  slantDeg: -4,
  addFlourish: true,
  autoTrim: true,
  trimPadding: 28,
  showGuideLine: true,
};

export interface SignatureBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export function getSignatureFont(fontId: SignatureFontId): SignatureFontOption {
  return SIGNATURE_FONTS.find((f) => f.id === fontId) ?? SIGNATURE_FONTS[0];
}

/**
 * Computes a smooth quadratic Bezier SVG path string for a stroke.
 */
export function buildSmoothStrokePath(points: SignaturePoint[], smoothing = true): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x.toFixed(2)} ${p.y.toFixed(2)} L ${(p.x + 0.1).toFixed(2)} ${(p.y + 0.1).toFixed(2)}`;
  }
  if (!smoothing || points.length === 2) {
    return points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
      .join(' ');
  }

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x.toFixed(2)} ${points[i].y.toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x.toFixed(2)} ${last.y.toFixed(2)}`;
  return d;
}

/**
 * Computes bounding box covering all strokes including stroke half-widths.
 */
export function computeStrokesBounds(strokes: SignatureStroke[]): SignatureBounds | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue;
    const pad = Math.max(1, stroke.width / 2);
    for (const p of stroke.points) {
      if (p.x - pad < minX) minX = p.x - pad;
      if (p.y - pad < minY) minY = p.y - pad;
      if (p.x + pad > maxX) maxX = p.x + pad;
      if (p.y + pad > maxY) maxY = p.y + pad;
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(maxX)) return null;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

/**
 * Computes the bounding box of non-transparent pixels in an RGBA ImageData buffer.
 */
export function computeAlphaBounds(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  alphaThreshold = 8
): SignatureBounds | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (data[rowOffset + x * 4 + 3] > alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  return {
    minX,
    minY,
    maxX: maxX + 1,
    maxY: maxY + 1,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

export function escapeSvgText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Detects whether text contains Arabic characters to set RTL rendering cleanly.
 */
export function hasArabicText(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text);
}

/**
 * Exports the current signature state as a clean standalone SVG string.
 */
export function buildSignatureSvg(
  state: SignatureDocumentState,
  canvasWidth = 880,
  canvasHeight = 320
): string {
  const padding = Math.max(4, Math.min(80, Math.round(state.trimPadding)));

  if (state.mode === 'draw') {
    const bounds = state.autoTrim ? computeStrokesBounds(state.strokes) : null;
    const vx = bounds ? bounds.minX - padding : 0;
    const vy = bounds ? bounds.minY - padding : 0;
    const vw = bounds ? bounds.width + padding * 2 : canvasWidth;
    const vh = bounds ? bounds.height + padding * 2 : canvasHeight;

    const paths = state.strokes
      .filter((s) => s.points.length > 0)
      .map((s) => {
        const d = buildSmoothStrokePath(s.points, state.smoothing);
        return `  <path d="${d}" fill="none" stroke="${escapeSvgText(s.color)}" stroke-width="${s.width.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`;
      })
      .join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}" width="${Math.round(vw)}" height="${Math.round(vh)}">
${paths}
</svg>`;
  }

  const font = getSignatureFont(state.fontId);
  const text = state.typedText.trim();
  const isArabic = hasArabicText(text);
  const cx = canvasWidth / 2;
  const cy = canvasHeight * 0.54;
  const flourishY = cy + state.fontSize * 0.42;
  const flourishHalfW = Math.min(canvasWidth * 0.36, Math.max(90, text.length * state.fontSize * 0.24));

  const flourishSvg = state.addFlourish
    ? `  <path d="M ${(cx - flourishHalfW).toFixed(1)} ${flourishY.toFixed(1)} Q ${cx.toFixed(1)} ${(flourishY - 10).toFixed(1)} ${(cx + flourishHalfW).toFixed(1)} ${(flourishY + 2).toFixed(1)}" fill="none" stroke="${escapeSvgText(state.inkColor)}" stroke-width="${Math.max(2, state.fontSize * 0.032).toFixed(1)}" stroke-linecap="round" opacity="0.88"/>\n`
    : '';

  const slantRad = Math.tan((state.slantDeg * Math.PI) / 180);
  const transformAttr =
    Math.abs(state.slantDeg) > 0.2
      ? ` transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) matrix(1 0 ${(-slantRad).toFixed(3)} 1 0 0)"`
      : ` transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})"`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvasWidth} ${canvasHeight}" width="${canvasWidth}" height="${canvasHeight}">
  <text${transformAttr} text-anchor="middle" dominant-baseline="middle" direction="${isArabic ? 'rtl' : 'ltr'}" fill="${escapeSvgText(state.inkColor)}" font-family="${escapeSvgText(font.fontFamily)}" font-size="${state.fontSize}" font-weight="600">${escapeSvgText(text)}</text>
${flourishSvg}</svg>`;
}

/**
 * Renders strokes or typed text onto a target 2D canvas context.
 */
export function renderSignatureToContext(
  ctx: CanvasRenderingContext2D,
  state: SignatureDocumentState,
  width: number,
  height: number,
  options?: { transparent?: boolean; backgroundHex?: string; includeGuide?: boolean }
): void {
  const transparent = options?.transparent ?? true;
  ctx.clearRect(0, 0, width, height);

  if (!transparent) {
    ctx.fillStyle = options?.backgroundHex ?? '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
  }

  if (options?.includeGuide && state.showGuideLine) {
    const guideY = Math.round(height * 0.72);
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(width * 0.08, guideY);
    ctx.lineTo(width * 0.92, guideY);
    ctx.stroke();
    ctx.restore();
  }

  if (state.mode === 'draw') {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stroke of state.strokes) {
      if (stroke.points.length === 0) continue;
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.beginPath();
      if (stroke.points.length === 1) {
        const p = stroke.points[0];
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + 0.1, p.y + 0.1);
      } else if (!state.smoothing || stroke.points.length === 2) {
        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
      } else {
        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length - 1; i++) {
          const midX = (stroke.points[i].x + stroke.points[i + 1].x) / 2;
          const midY = (stroke.points[i].y + stroke.points[i + 1].y) / 2;
          ctx.quadraticCurveTo(stroke.points[i].x, stroke.points[i].y, midX, midY);
        }
        const last = stroke.points[stroke.points.length - 1];
        ctx.lineTo(last.x, last.y);
      }
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  const text = state.typedText.trim();
  if (!text) return;
  const font = getSignatureFont(state.fontId);
  const isArabic = hasArabicText(text);
  const cx = width / 2;
  const cy = height * 0.54;

  ctx.save();
  ctx.fillStyle = state.inkColor;
  ctx.font = `600 ${state.fontSize}px ${font.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = isArabic ? 'rtl' : 'ltr';

  ctx.translate(cx, cy);
  if (Math.abs(state.slantDeg) > 0.2) {
    const shear = -Math.tan((state.slantDeg * Math.PI) / 180);
    ctx.transform(1, 0, shear, 1, 0, 0);
  }
  ctx.fillText(text, 0, 0);
  ctx.restore();

  if (state.addFlourish) {
    const measured = (() => {
      ctx.save();
      ctx.font = `600 ${state.fontSize}px ${font.fontFamily}`;
      const w = ctx.measureText(text).width;
      ctx.restore();
      return w;
    })();
    const halfW = Math.min(width * 0.42, Math.max(85, measured * 0.54));
    const flourishY = cy + state.fontSize * 0.44;
    ctx.save();
    ctx.strokeStyle = state.inkColor;
    ctx.globalAlpha = 0.88;
    ctx.lineWidth = Math.max(2, state.fontSize * 0.032);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - halfW, flourishY + 2);
    ctx.quadraticCurveTo(cx, flourishY - 12, cx + halfW, flourishY);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Exports a crisp 2x DPI PNG blob (transparent or white-paper), optionally auto-trimmed.
 */
export async function exportSignaturePngBlob(
  state: SignatureDocumentState,
  logicalWidth = 880,
  logicalHeight = 320,
  options?: { transparent?: boolean; scale?: number; backgroundHex?: string }
): Promise<{ blob: Blob; width: number; height: number } | null> {
  const scale = options?.scale ?? 2;
  const transparent = options?.transparent ?? true;

  const workCanvas = document.createElement('canvas');
  workCanvas.width = logicalWidth * scale;
  workCanvas.height = logicalHeight * scale;
  const ctx = workCanvas.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.scale(scale, scale);
  renderSignatureToContext(ctx, state, logicalWidth, logicalHeight, {
    transparent: true,
    includeGuide: false,
  });
  ctx.restore();

  let srcX = 0;
  let srcY = 0;
  let srcW = workCanvas.width;
  let srcH = workCanvas.height;

  if (state.autoTrim) {
    const imgData = ctx.getImageData(0, 0, workCanvas.width, workCanvas.height);
    const bounds = computeAlphaBounds(imgData.data, workCanvas.width, workCanvas.height);
    if (bounds) {
      const pad = Math.round(state.trimPadding * scale);
      srcX = Math.max(0, bounds.minX - pad);
      srcY = Math.max(0, bounds.minY - pad);
      const maxX = Math.min(workCanvas.width, bounds.maxX + pad);
      const maxY = Math.min(workCanvas.height, bounds.maxY + pad);
      srcW = Math.max(1, maxX - srcX);
      srcH = Math.max(1, maxY - srcY);
    }
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = srcW;
  outCanvas.height = srcH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return null;

  if (!transparent) {
    outCtx.fillStyle = options?.backgroundHex ?? '#FFFFFF';
    outCtx.fillRect(0, 0, srcW, srcH);
  }
  outCtx.drawImage(workCanvas, srcX, srcY, srcW, srcH, 0, 0, srcW, srcH);

  const blob = await new Promise<Blob | null>((resolve) =>
    outCanvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return null;
  return { blob, width: srcW, height: srcH };
}
