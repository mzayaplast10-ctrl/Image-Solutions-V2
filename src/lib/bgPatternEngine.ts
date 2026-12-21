export type PatternType =
  | 'dots'
  | 'diagonal-stripes'
  | 'grid'
  | 'waves'
  | 'hexagons'
  | 'circles'
  | 'chevrons'
  | 'plus';

export interface BgPatternConfig {
  type: PatternType;
  fgColor: string;
  bgColor: string;
  size: number; // 16..160 px tile
  strokeWidth: number; // 1..16 px
  opacity: number; // 5..100 %
}

export interface PatternPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  config: BgPatternConfig;
}

export const PATTERN_TYPES: Array<{ id: PatternType; ar: string; en: string }> = [
  { id: 'dots', ar: 'نقاط', en: 'Dots' },
  { id: 'diagonal-stripes', ar: 'خطوط مائلة', en: 'Diagonal Lines' },
  { id: 'grid', ar: 'شبكة', en: 'Grid' },
  { id: 'waves', ar: 'موجات', en: 'Waves' },
  { id: 'hexagons', ar: 'أشكال سداسية', en: 'Hexagons' },
  { id: 'circles', ar: 'دوائر', en: 'Circles' },
  { id: 'chevrons', ar: 'أقواس متعرجة', en: 'Chevrons' },
  { id: 'plus', ar: 'علامات +', en: 'Plus' },
];

export const PATTERN_PRESETS: PatternPreset[] = [
  {
    id: 'midnight-dots',
    nameAr: 'نقاط الليل',
    nameEn: 'Midnight Dots',
    config: { type: 'dots', fgColor: '#8B5CF6', bgColor: '#0F172A', size: 28, strokeWidth: 3, opacity: 45 },
  },
  {
    id: 'paper-grid',
    nameAr: 'شبكة هندسية',
    nameEn: 'Blueprint Grid',
    config: { type: 'grid', fgColor: '#0EA5E9', bgColor: '#F0F9FF', size: 32, strokeWidth: 1.5, opacity: 35 },
  },
  {
    id: 'diagonal-gold',
    nameAr: 'خطوط ذهبية',
    nameEn: 'Golden Stripes',
    config: { type: 'diagonal-stripes', fgColor: '#F59E0B', bgColor: '#18181B', size: 24, strokeWidth: 3, opacity: 42 },
  },
  {
    id: 'ocean-waves',
    nameAr: 'موجات البحر',
    nameEn: 'Ocean Waves',
    config: { type: 'waves', fgColor: '#06B6D4', bgColor: '#ECFEFF', size: 48, strokeWidth: 2.5, opacity: 50 },
  },
  {
    id: 'cyber-hex',
    nameAr: 'خلايا سداسية',
    nameEn: 'Cyber Hex',
    config: { type: 'hexagons', fgColor: '#22D3EE', bgColor: '#0B1120', size: 44, strokeWidth: 1.6, opacity: 40 },
  },
  {
    id: 'pastel-circles',
    nameAr: 'دوائر ناعمة',
    nameEn: 'Soft Rings',
    config: { type: 'circles', fgColor: '#EC4899', bgColor: '#FDF2F8', size: 52, strokeWidth: 2, opacity: 35 },
  },
  {
    id: 'slate-chevron',
    nameAr: 'تعرج عصري',
    nameEn: 'Modern Chevron',
    config: { type: 'chevrons', fgColor: '#A855F7', bgColor: '#1E1B4B', size: 36, strokeWidth: 2.5, opacity: 42 },
  },
  {
    id: 'minimal-plus',
    nameAr: 'علامات بسيطة',
    nameEn: 'Minimal Plus',
    config: { type: 'plus', fgColor: '#10B981', bgColor: '#F0FDF4', size: 34, strokeWidth: 2, opacity: 45 },
  },
];

function getTileInner(config: BgPatternConfig): { w: number; h: number; body: string } {
  const s = Math.max(16, Math.min(160, Math.round(config.size)));
  const sw = Math.max(0.8, Math.min(16, config.strokeWidth));
  const op = Number((Math.max(5, Math.min(100, config.opacity)) / 100).toFixed(2));
  const c = config.fgColor;

  switch (config.type) {
    case 'dots': {
      const r = Math.max(1, Math.min(s * 0.4, sw * 1.1));
      return {
        w: s,
        h: s,
        body: `<circle cx="${s / 2}" cy="${s / 2}" r="${r.toFixed(1)}" fill="${c}" fill-opacity="${op}"/>`,
      };
    }
    case 'diagonal-stripes':
      return {
        w: s,
        h: s,
        body: `<path d="M-4 ${s + 4} L${s + 4} -4 M${-s - 4} ${s + 4} L4 -4 M${s - 4} ${s + 4} L${s * 2 + 4} -4" stroke="${c}" stroke-width="${sw}" stroke-opacity="${op}" fill="none"/>`,
      };
    case 'grid':
      return {
        w: s,
        h: s,
        body: `<path d="M ${s} 0 L 0 0 0 ${s}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-opacity="${op}"/>`,
      };
    case 'waves': {
      const h = Math.round(s * 0.6);
      const mid = h / 2;
      const amp = h * 0.34;
      return {
        w: s,
        h,
        body: `<path d="M0 ${mid} Q ${s * 0.25} ${mid - amp} ${s * 0.5} ${mid} T ${s} ${mid}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-opacity="${op}"/>`,
      };
    }
    case 'hexagons': {
      const w = s;
      const h = Math.round(s * 0.866);
      const q = w / 4;
      const hh = h / 2;
      return {
        w,
        h,
        body: `<path d="M0 ${hh} L${q} 0 L${q * 3} 0 L${w} ${hh} L${q * 3} ${h} L${q} ${h} Z" fill="none" stroke="${c}" stroke-width="${sw}" stroke-opacity="${op}"/>`,
      };
    }
    case 'circles': {
      const r1 = (s * 0.44).toFixed(1);
      const r2 = (s * 0.22).toFixed(1);
      const half = s / 2;
      return {
        w: s,
        h: s,
        body: `<circle cx="${half}" cy="${half}" r="${r1}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-opacity="${op}"/><circle cx="${half}" cy="${half}" r="${r2}" fill="none" stroke="${c}" stroke-width="${Math.max(0.8, sw * 0.8).toFixed(1)}" stroke-opacity="${op}"/>`,
      };
    }
    case 'chevrons': {
      const h = Math.round(s * 0.65);
      const y1 = (h * 0.72).toFixed(1);
      const y2 = (h * 0.24).toFixed(1);
      return {
        w: s,
        h,
        body: `<path d="M0 ${y1} L${s / 2} ${y2} L${s} ${y1}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="square" stroke-opacity="${op}"/>`,
      };
    }
    case 'plus': {
      const half = s / 2;
      const arm = Math.max(3, s * 0.18);
      return {
        w: s,
        h: s,
        body: `<path d="M${half - arm} ${half} H${half + arm} M${half} ${half - arm} V${half + arm}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-opacity="${op}"/>`,
      };
    }
  }
}

/**
 * Generates the repeating tile SVG string used in CSS background-image data URIs.
 */
export function buildPatternSvgTile(config: BgPatternConfig): string {
  const { w, h, body } = getTileInner(config);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
}

/**
 * Generates a full-size standalone SVG wallpaper file for download.
 */
export function buildPatternStandaloneSvg(config: BgPatternConfig, width = 1920, height = 1080): string {
  const { w, h, body } = getTileInner(config);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <pattern id="bg-pat" width="${w}" height="${h}" patternUnits="userSpaceOnUse">
      ${body}
    </pattern>
  </defs>
  <rect width="${width}" height="${height}" fill="${config.bgColor}"/>
  <rect width="${width}" height="${height}" fill="url(#bg-pat)"/>
</svg>`;
}

export function buildPatternDataUri(config: BgPatternConfig): string {
  const svg = buildPatternSvgTile(config);
  const encoded = encodeURIComponent(svg).replace(/'/g, '%27').replace(/"/g, '%22');
  return `url("data:image/svg+xml,${encoded}")`;
}

export function buildPatternCssSnippet(config: BgPatternConfig): string {
  const dataUri = buildPatternDataUri(config);
  return `background-color: ${config.bgColor.toUpperCase()};\nbackground-image: ${dataUri};`;
}

/**
 * Rasterizes the SVG pattern onto a high-resolution PNG via HTML5 Canvas.
 */
export function renderPatternPngDataUrl(
  config: BgPatternConfig,
  width = 1920,
  height = 1080
): Promise<string> {
  return new Promise((resolve) => {
    const svgString = buildPatternStandaloneSvg(config, width, height);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/png'));
      } else {
        URL.revokeObjectURL(url);
        resolve('');
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve('');
    };
    img.src = url;
  });
}
