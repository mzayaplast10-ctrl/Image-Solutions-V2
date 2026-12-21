import { hexToRgb, hslToRgb, rgbToHex, rgbToHsl, type RgbColor } from './colorDesignEngine.ts';

export interface ColorSwapRule {
  id: string;
  sourceHex: string;
  targetHex: string;
  enabled: boolean;
}

export interface ColorReplacerOptions {
  rules: ColorSwapRule[];
  tolerance: number; // 1..100
  softness: number; // 0..100
  intensity: number; // 0..100
  preserveLuminance: boolean;
}

export interface DuotonePreset {
  id: string;
  nameAr: string;
  nameEn: string;
  shadowHex: string;
  highlightHex: string;
}

export interface DuotoneOptions {
  shadowHex: string;
  highlightHex: string;
  contrast: number; // 50..180 (%)
  strength: number; // 0..100 (%)
}

/**
 * 16 curated Spotify-style & cinema Duotone filter presets (unique pairs).
 */
export const DUOTONE_PRESETS: DuotonePreset[] = [
  { id: 'spotify-mint', nameAr: 'سبوتيفاي نعناعي', nameEn: 'Spotify Mint', shadowHex: '#0B1F1E', highlightHex: '#1DB954' },
  { id: 'electric-sunset', nameAr: 'غروب كهربائي', nameEn: 'Electric Sunset', shadowHex: '#2B0B3F', highlightHex: '#FF7A18' },
  { id: 'neon-vice', nameAr: 'نيون فايس', nameEn: 'Neon Vice', shadowHex: '#16083B', highlightHex: '#F43F5E' },
  { id: 'arctic-cyan', nameAr: 'سيان قطبي', nameEn: 'Arctic Cyan', shadowHex: '#0C1B33', highlightHex: '#22D3EE' },
  { id: 'midnight-gold', nameAr: 'ذهب منتصف الليل', nameEn: 'Midnight Gold', shadowHex: '#12101A', highlightHex: '#FACC15' },
  { id: 'royal-velvet', nameAr: 'مخمل ملكي', nameEn: 'Royal Velvet', shadowHex: '#1E1145', highlightHex: '#C084FC' },
  { id: 'acid-lime', nameAr: 'ليمون نيون', nameEn: 'Acid Lime', shadowHex: '#102124', highlightHex: '#A3E635' },
  { id: 'deep-crimson', nameAr: 'قرمزي عميق', nameEn: 'Deep Crimson', shadowHex: '#1F0A14', highlightHex: '#FB7185' },
  { id: 'oceanic-teal', nameAr: 'تيل محيطي', nameEn: 'Oceanic Teal', shadowHex: '#082026', highlightHex: '#2DD4BF' },
  { id: 'vintage-sepia', nameAr: 'سيبيا كلاسيك', nameEn: 'Vintage Sepia', shadowHex: '#2A1B12', highlightHex: '#F5D0A9' },
  { id: 'candy-pop', nameAr: 'كاندي بوب', nameEn: 'Candy Pop', shadowHex: '#3B0764', highlightHex: '#F9A8D4' },
  { id: 'emerald-noir', nameAr: 'زمرد ليلي', nameEn: 'Emerald Noir', shadowHex: '#071412', highlightHex: '#34D399' },
  { id: 'cobalt-peach', nameAr: 'كوبالت وخوخ', nameEn: 'Cobalt Peach', shadowHex: '#1E3A8A', highlightHex: '#FDBA74' },
  { id: 'cyber-violet', nameAr: 'سايبر بنفسجي', nameEn: 'Cyber Violet', shadowHex: '#0F0A2E', highlightHex: '#38BDF8' },
  { id: 'terracotta-cream', nameAr: 'طوبي وكريم', nameEn: 'Terracotta Cream', shadowHex: '#431407', highlightHex: '#FEF3C7' },
  { id: 'mono-silver', nameAr: 'فضي سينمائي', nameEn: 'Cinema Silver', shadowHex: '#0F172A', highlightHex: '#E2E8F0' },
];

const clamp255 = (n: number) => Math.max(0, Math.min(255, Math.round(n)));

function redmeanDistance(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const rMean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db
  );
}

/**
 * Applies multi-rule smart color replacement onto cloned ImageData with feathered tolerance
 * and optional luminance/shading preservation.
 */
export function applyColorReplacerToImageData(
  source: ImageData,
  options: ColorReplacerOptions
): ImageData {
  const output = new ImageData(new Uint8ClampedArray(source.data), source.width, source.height);
  const data = output.data;

  const activeRules = options.rules
    .filter((r) => r.enabled)
    .map((r) => {
      const src = hexToRgb(r.sourceHex);
      const tgt = hexToRgb(r.targetHex);
      if (!src || !tgt) return null;
      return {
        src,
        tgt,
        tgtHsl: rgbToHsl(tgt),
      };
    })
    .filter((x): x is { src: RgbColor; tgt: RgbColor; tgtHsl: ReturnType<typeof rgbToHsl> } => x !== null);

  if (activeRules.length === 0 || options.intensity <= 0) {
    return output;
  }

  // Max perceptual redmean distance is ~765; map tolerance slider (1..100) gracefully
  const maxThreshold = (options.tolerance / 100) * 420;
  const featherWidth = Math.max(2, (options.softness / 100) * Math.max(25, maxThreshold * 0.9));
  const innerRadius = Math.max(0, maxThreshold - featherWidth * 0.5);
  const outerRadius = maxThreshold + featherWidth * 0.5;
  const baseStrength = Math.max(0, Math.min(1, options.intensity / 100));

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a === 0) continue;

    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    for (const rule of activeRules) {
      const dist = redmeanDistance(r, g, b, rule.src.r, rule.src.g, rule.src.b);
      if (dist >= outerRadius) continue;

      let blend = 1;
      if (dist > innerRadius) {
        const t = (dist - innerRadius) / Math.max(1, outerRadius - innerRadius);
        // Smoothstep easing for clean feathering
        blend = 1 - t * t * (3 - 2 * t);
      }
      blend *= baseStrength;

      let outR = rule.tgt.r;
      let outG = rule.tgt.g;
      let outB = rule.tgt.b;

      if (options.preserveLuminance) {
        const pxHsl = rgbToHsl({ r, g, b });
        const srcHsl = rgbToHsl(rule.src);
        const lDelta = pxHsl.l - srcHsl.l;
        const shiftedL = Math.max(4, Math.min(96, rule.tgtHsl.l + lDelta * 0.92));
        const shiftedS = Math.max(0, Math.min(100, rule.tgtHsl.s + (pxHsl.s - srcHsl.s) * 0.25));
        const shaded = hslToRgb({ h: rule.tgtHsl.h, s: shiftedS, l: shiftedL });
        outR = shaded.r;
        outG = shaded.g;
        outB = shaded.b;
      }

      r = r + (outR - r) * blend;
      g = g + (outG - g) * blend;
      b = b + (outB - b) * blend;
    }

    data[i] = clamp255(r);
    data[i + 1] = clamp255(g);
    data[i + 2] = clamp255(b);
  }

  return output;
}

/**
 * Applies Spotify-style Duotone gradient mapping onto cloned ImageData.
 */
export function applyDuotoneToImageData(
  source: ImageData,
  options: DuotoneOptions
): ImageData {
  const output = new ImageData(new Uint8ClampedArray(source.data), source.width, source.height);
  const data = output.data;

  const shadow = hexToRgb(options.shadowHex) ?? { r: 11, g: 31, b: 30 };
  const highlight = hexToRgb(options.highlightHex) ?? { r: 29, g: 185, b: 84 };
  const contrastFactor = Math.max(0.5, Math.min(1.8, options.contrast / 100));
  const strength = Math.max(0, Math.min(1, options.strength / 100));

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    // Rec. 709 perceived luminance normalized 0..1
    let lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    // Center-pivoted contrast curve
    lum = Math.max(0, Math.min(1, (lum - 0.5) * contrastFactor + 0.5));

    const duoR = shadow.r + (highlight.r - shadow.r) * lum;
    const duoG = shadow.g + (highlight.g - shadow.g) * lum;
    const duoB = shadow.b + (highlight.b - shadow.b) * lum;

    data[i] = clamp255(r + (duoR - r) * strength);
    data[i + 1] = clamp255(g + (duoG - g) * strength);
    data[i + 2] = clamp255(b + (duoB - b) * strength);
  }

  return output;
}

/**
 * Generates a vibrant built-in sample illustration so users can test color replacement
 * and duotone filters immediately without uploading a file first.
 */
export function buildSampleStudioCanvas(width = 960, height = 640): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, width, height);
  sky.addColorStop(0, '#0F172A');
  sky.addColorStop(0.55, '#1E3A8A');
  sky.addColorStop(1, '#3B82F6');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Bright sun disc
  const sun = ctx.createRadialGradient(width * 0.74, height * 0.28, 12, width * 0.74, height * 0.28, 120);
  sun.addColorStop(0, '#FEF08A');
  sun.addColorStop(0.6, '#F59E0B');
  sun.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(width * 0.74, height * 0.28, 120, 0, Math.PI * 2);
  ctx.fill();

  // Solid sun core
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(width * 0.74, height * 0.28, 52, 0, Math.PI * 2);
  ctx.fill();

  // Distant mountain
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(0, height * 0.76);
  ctx.lineTo(width * 0.28, height * 0.42);
  ctx.lineTo(width * 0.54, height * 0.66);
  ctx.lineTo(width * 0.78, height * 0.38);
  ctx.lineTo(width, height * 0.72);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // Focal jacket/shape silhouette with clear vivid color to replace easily
  const cardGrad = ctx.createLinearGradient(width * 0.16, height * 0.35, width * 0.46, height * 0.85);
  cardGrad.addColorStop(0, '#EF4444');
  cardGrad.addColorStop(1, '#991B1B');
  ctx.fillStyle = cardGrad;
  ctx.beginPath();
  ctx.arc(width * 0.31, height * 0.58, 128, 0, Math.PI * 2);
  ctx.fill();

  // Secondary geometric teal shape
  const tealGrad = ctx.createLinearGradient(width * 0.52, height * 0.48, width * 0.76, height * 0.9);
  tealGrad.addColorStop(0, '#22D3EE');
  tealGrad.addColorStop(1, '#0F766E');
  ctx.fillStyle = tealGrad;
  ctx.beginPath();
  ctx.roundRect(width * 0.48, height * 0.5, 220, 220, 44);
  ctx.fill();

  // Subtle highlight sphere
  ctx.fillStyle = '#FFFFFF';
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.arc(width * 0.27, height * 0.52, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Soft foreground wave
  ctx.fillStyle = '#0B1120';
  ctx.beginPath();
  ctx.moveTo(0, height * 0.82);
  ctx.quadraticCurveTo(width * 0.3, height * 0.74, width * 0.55, height * 0.84);
  ctx.quadraticCurveTo(width * 0.8, height * 0.92, width, height * 0.78);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  return canvas;
}

export function samplePixelHexFromImageData(
  imageData: ImageData,
  normX: number,
  normY: number
): string {
  const x = Math.max(0, Math.min(imageData.width - 1, Math.floor(normX * imageData.width)));
  const y = Math.max(0, Math.min(imageData.height - 1, Math.floor(normY * imageData.height)));
  const idx = (y * imageData.width + x) * 4;
  return rgbToHex({
    r: imageData.data[idx],
    g: imageData.data[idx + 1],
    b: imageData.data[idx + 2],
  });
}
