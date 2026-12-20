export type PassportPresetId =
  | 'saudi-eu'
  | 'us-visa'
  | 'uae-id'
  | 'uk-passport'
  | 'canada-visa'
  | 'cv-square';

export type PrintSheetId = '4x6' | '5x7' | 'a4';

export interface PassportPreset {
  id: PassportPresetId;
  labelAr: string;
  labelEn: string;
  widthMm: number;
  heightMm: number;
  recommendedBgHex: string;
  eyeRatioFromTop: number; // standard biometric guideline (approx 0.42–0.46)
}

export interface PrintSheetPreset {
  id: PrintSheetId;
  labelAr: string;
  labelEn: string;
  widthMm: number;
  heightMm: number;
}

export interface BackgroundSwatch {
  id: string;
  labelAr: string;
  labelEn: string;
  hex: string;
}

export const PASSPORT_BG_SWATCHES: BackgroundSwatch[] = [
  { id: 'white', labelAr: 'أبيض قياسي', labelEn: 'Official White', hex: '#FFFFFF' },
  { id: 'light-blue', labelAr: 'أزرق فاتح', labelEn: 'Light Blue', hex: '#D0E4F7' },
  { id: 'light-gray', labelAr: 'رمادي فاتح', labelEn: 'Light Gray', hex: '#E5E7EB' },
  { id: 'royal-blue', labelAr: 'أزرق رسمي', labelEn: 'Official Blue', hex: '#1D4ED8' },
];

export const PASSPORT_PRESETS: PassportPreset[] = [
  {
    id: 'saudi-eu',
    labelAr: 'جواز سعودي / شنغن / أوروبي (35×45 مم)',
    labelEn: 'Saudi / Schengen / EU Passport (35×45 mm)',
    widthMm: 35,
    heightMm: 45,
    recommendedBgHex: '#FFFFFF',
    eyeRatioFromTop: 0.44,
  },
  {
    id: 'us-visa',
    labelAr: 'جواز وتأشيرة أمريكية (51×51 مم / 2×2 إنش)',
    labelEn: 'US Passport & Visa (2×2 in / 51×51 mm)',
    widthMm: 50.8,
    heightMm: 50.8,
    recommendedBgHex: '#FFFFFF',
    eyeRatioFromTop: 0.42,
  },
  {
    id: 'uae-id',
    labelAr: 'هوية إماراتية / خليجية (40×60 مم)',
    labelEn: 'UAE / Gulf ID (40×60 mm)',
    widthMm: 40,
    heightMm: 60,
    recommendedBgHex: '#FFFFFF',
    eyeRatioFromTop: 0.43,
  },
  {
    id: 'uk-passport',
    labelAr: 'جواز بريطاني (35×45 مم)',
    labelEn: 'UK Passport (35×45 mm)',
    widthMm: 35,
    heightMm: 45,
    recommendedBgHex: '#E5E7EB',
    eyeRatioFromTop: 0.45,
  },
  {
    id: 'canada-visa',
    labelAr: 'تأشيرة وجواز كندي (50×70 مم)',
    labelEn: 'Canada Passport & Visa (50×70 mm)',
    widthMm: 50,
    heightMm: 70,
    recommendedBgHex: '#FFFFFF',
    eyeRatioFromTop: 0.43,
  },
  {
    id: 'cv-square',
    labelAr: 'صورة شخصية / سيرة ذاتية (50×50 مم)',
    labelEn: 'Profile / CV Square (50×50 mm)',
    widthMm: 50,
    heightMm: 50,
    recommendedBgHex: '#D0E4F7',
    eyeRatioFromTop: 0.42,
  },
];

export const PRINT_SHEET_PRESETS: PrintSheetPreset[] = [
  { id: '4x6', labelAr: 'ورق 4×6 إنش (10×15 سم)', labelEn: '4×6 in (10×15 cm)', widthMm: 152.4, heightMm: 101.6 },
  { id: '5x7', labelAr: 'ورق 5×7 إنش (13×18 سم)', labelEn: '5×7 in (13×18 cm)', widthMm: 177.8, heightMm: 127 },
  { id: 'a4', labelAr: 'ورق A4 (210×297 مم)', labelEn: 'A4 Sheet (210×297 mm)', widthMm: 210, heightMm: 297 },
];

export function mmToPx(mm: number, dpi = 300): number {
  const safeMm = Math.max(1, mm);
  const safeDpi = Math.max(72, Math.min(600, dpi));
  return Math.round((safeMm / 25.4) * safeDpi);
}

export interface PrintSlot {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PrintSheetLayout {
  sheetWidthPx: number;
  sheetHeightPx: number;
  photoWidthPx: number;
  photoHeightPx: number;
  cols: number;
  rows: number;
  totalCopies: number;
  slots: PrintSlot[];
}

export function computePrintSheetLayout(
  photoWmm: number,
  photoHmm: number,
  sheetWmm: number,
  sheetHmm: number,
  dpi = 300,
  gapMm = 3,
  marginMm = 4
): PrintSheetLayout {
  const sheetWidthPx = mmToPx(sheetWmm, dpi);
  const sheetHeightPx = mmToPx(sheetHmm, dpi);
  const photoWidthPx = mmToPx(photoWmm, dpi);
  const photoHeightPx = mmToPx(photoHmm, dpi);
  const gapPx = Math.round((gapMm / 25.4) * dpi);
  const marginPx = Math.round((marginMm / 25.4) * dpi);

  const availW = Math.max(photoWidthPx, sheetWidthPx - marginPx * 2);
  const availH = Math.max(photoHeightPx, sheetHeightPx - marginPx * 2);

  const cols = Math.max(1, Math.floor((availW + gapPx) / (photoWidthPx + gapPx)));
  const rows = Math.max(1, Math.floor((availH + gapPx) / (photoHeightPx + gapPx)));

  const gridW = cols * photoWidthPx + (cols - 1) * gapPx;
  const gridH = rows * photoHeightPx + (rows - 1) * gapPx;
  const startX = Math.round((sheetWidthPx - gridW) / 2);
  const startY = Math.round((sheetHeightPx - gridH) / 2);

  const slots: PrintSlot[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      slots.push({
        x: startX + c * (photoWidthPx + gapPx),
        y: startY + r * (photoHeightPx + gapPx),
        w: photoWidthPx,
        h: photoHeightPx,
      });
    }
  }

  return {
    sheetWidthPx,
    sheetHeightPx,
    photoWidthPx,
    photoHeightPx,
    cols,
    rows,
    totalCopies: slots.length,
    slots,
  };
}

export interface DrawRect {
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

export function computeFramingDrawRect(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  zoom = 1,
  offsetXNorm = 0,
  offsetYNorm = 0
): DrawRect {
  const safeSrcW = Math.max(1, srcW);
  const safeSrcH = Math.max(1, srcH);
  const safeZoom = Math.max(0.6, Math.min(3.0, zoom));
  const coverScale = Math.max(dstW / safeSrcW, dstH / safeSrcH) * safeZoom;
  const dw = safeSrcW * coverScale;
  const dh = safeSrcH * coverScale;
  const dx = (dstW - dw) / 2 + offsetXNorm * dstW * 0.45;
  const dy = (dstH - dh) / 2 + offsetYNorm * dstH * 0.45;
  return { dx, dy, dw, dh };
}

export function computeBiometricGuides(heightPx: number, eyeRatioFromTop = 0.44): {
  crownLineY: number;
  eyeLineY: number;
  chinLineY: number;
  headHeightPx: number;
} {
  const crownLineY = Math.round(heightPx * 0.11);
  const chinLineY = Math.round(heightPx * 0.80);
  const eyeLineY = Math.round(heightPx * eyeRatioFromTop);
  return {
    crownLineY,
    eyeLineY,
    chinLineY,
    headHeightPx: chinLineY - crownLineY,
  };
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [255, 255, 255];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * Replaces solid border-connected background pixels (e.g. a wall or off-white photo backdrop)
 * with a clean official passport background color using feathered border flood-fill.
 */
export function replaceSolidBorderBackgroundRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  targetHex: string,
  tolerance = 34
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  if (width <= 0 || height <= 0 || tolerance <= 0) return out;

  const [tr, tg, tb] = parseHexRgb(targetHex);

  // Sample average reference color along top/side corners
  const samples = [
    [0, 0],
    [width - 1, 0],
    [Math.floor(width * 0.08), 0],
    [Math.floor(width * 0.92), 0],
  ];
  let refR = 0;
  let refG = 0;
  let refB = 0;
  let count = 0;
  for (const [sx, sy] of samples) {
    const i = (sy * width + sx) * 4;
    if (out[i + 3] > 200) {
      refR += out[i];
      refG += out[i + 1];
      refB += out[i + 2];
      count++;
    }
  }
  if (count === 0) return out;
  refR /= count;
  refG /= count;
  refB /= count;

  const threshSq = tolerance * tolerance * 3;
  const featherSq = (tolerance + 20) * (tolerance + 20) * 3;
  const visited = new Uint8Array(width * height);
  const stack: number[] = [];

  const seed = (x: number, y: number) => {
    const p = y * width + x;
    if (visited[p]) return;
    const i = p * 4;
    if (out[i + 3] < 20) {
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
    seed(x, 0);
  }
  for (let y = 0; y < Math.floor(height * 0.85); y++) {
    seed(0, y);
    seed(width - 1, y);
  }

  while (stack.length > 0) {
    const p = stack.pop()!;
    const x = p % width;
    const y = (p / width) | 0;
    const i = p * 4;
    out[i] = tr;
    out[i + 1] = tg;
    out[i + 2] = tb;
    out[i + 3] = 255;

    const neighbors = [
      x > 0 ? p - 1 : -1,
      x < width - 1 ? p + 1 : -1,
      y > 0 ? p - width : -1,
      y < height - 1 ? p + width : -1,
    ];
    for (const np of neighbors) {
      if (np < 0 || visited[np]) continue;
      const ni = np * 4;
      if (out[ni + 3] < 20) {
        visited[np] = 1;
        stack.push(np);
        continue;
      }
      const dr = out[ni] - refR;
      const dg = out[ni + 1] - refG;
      const db = out[ni + 2] - refB;
      const dSq = dr * dr + dg * dg + db * db;
      if (dSq <= threshSq) {
        visited[np] = 1;
        stack.push(np);
      } else if (dSq <= featherSq) {
        visited[np] = 1;
        const mix = (dSq - threshSq) / (featherSq - threshSq); // 0 -> bg, 1 -> original
        out[ni] = Math.round(tr * (1 - mix) + out[ni] * mix);
        out[ni + 1] = Math.round(tg * (1 - mix) + out[ni + 1] * mix);
        out[ni + 2] = Math.round(tb * (1 - mix) + out[ni + 2] * mix);
        out[ni + 3] = 255;
      }
    }
  }

  return out;
}

export function renderPassportSheetToCanvas(
  sheetCanvas: HTMLCanvasElement,
  singlePhotoCanvas: HTMLCanvasElement,
  layout: PrintSheetLayout,
  drawCutGuides = true
): void {
  sheetCanvas.width = layout.sheetWidthPx;
  sheetCanvas.height = layout.sheetHeightPx;
  const ctx = sheetCanvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, layout.sheetWidthPx, layout.sheetHeightPx);

  for (const slot of layout.slots) {
    ctx.drawImage(singlePhotoCanvas, slot.x, slot.y, slot.w, slot.h);
    if (drawCutGuides) {
      ctx.save();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = Math.max(1, Math.round(layout.sheetWidthPx / 900));
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(slot.x, slot.y, slot.w, slot.h);
      ctx.restore();
    }
  }
}
