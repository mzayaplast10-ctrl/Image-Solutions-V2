import { hexToRgb, hslToRgb, rgbToHex } from './colorDesignEngine.ts';

export interface MeshBlobNode {
  id: string;
  hex: string;
  x: number; // 0..100 (%)
  y: number; // 0..100 (%)
  radius: number; // 25..95 (%)
  opacity: number; // 20..100 (%)
}

export interface MeshGradientConfig {
  baseHex: string;
  blur: number; // 0..120 (px scaled)
  grain: number; // 0..60 (%)
  blobs: MeshBlobNode[];
}

export interface GlassConfig {
  blur: number; // 0..40 px
  opacity: number; // 4..80 %
  tintHex: string; // e.g. #FFFFFF or #0F172A
  borderOpacity: number; // 0..80 %
  radius: number; // 0..40 px
  saturation: number; // 80..220 %
  shadowStrength: number; // 0..80 %
}

export interface MeshPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  baseHex: string;
  blur: number;
  grain: number;
  blobs: Array<Omit<MeshBlobNode, 'id'>>;
}

export const MESH_PRESETS: MeshPreset[] = [
  {
    id: 'apple-aurora',
    nameAr: 'شفق آبل',
    nameEn: 'Apple Aurora',
    baseHex: '#0F1024',
    blur: 48,
    grain: 14,
    blobs: [
      { hex: '#7C3AED', x: 18, y: 22, radius: 66, opacity: 92 },
      { hex: '#06B6D4', x: 82, y: 24, radius: 62, opacity: 88 },
      { hex: '#EC4899', x: 64, y: 78, radius: 64, opacity: 86 },
      { hex: '#3B82F6', x: 24, y: 80, radius: 56, opacity: 78 },
    ],
  },
  {
    id: 'stripe-midnight',
    nameAr: 'سترايب الليلي',
    nameEn: 'Stripe Midnight',
    baseHex: '#0A0E27',
    blur: 44,
    grain: 10,
    blobs: [
      { hex: '#635BFF', x: 15, y: 18, radius: 70, opacity: 95 },
      { hex: '#00D4FF', x: 88, y: 30, radius: 58, opacity: 85 },
      { hex: '#FF5370', x: 48, y: 88, radius: 68, opacity: 88 },
      { hex: '#FBBF24', x: 84, y: 86, radius: 46, opacity: 72 },
    ],
  },
  {
    id: 'pastel-silk',
    nameAr: 'حرير الباستيل',
    nameEn: 'Pastel Silk',
    baseHex: '#FFF8F4',
    blur: 56,
    grain: 8,
    blobs: [
      { hex: '#FBCFE8', x: 20, y: 24, radius: 68, opacity: 95 },
      { hex: '#C4B5FD', x: 78, y: 22, radius: 66, opacity: 90 },
      { hex: '#BAE6FD', x: 72, y: 82, radius: 65, opacity: 92 },
      { hex: '#FDE68A', x: 22, y: 78, radius: 58, opacity: 86 },
    ],
  },
  {
    id: 'emerald-mist',
    nameAr: 'ضباب الزمرد',
    nameEn: 'Emerald Mist',
    baseHex: '#052323',
    blur: 50,
    grain: 12,
    blobs: [
      { hex: '#10B981', x: 22, y: 26, radius: 68, opacity: 90 },
      { hex: '#06B6D4', x: 78, y: 28, radius: 60, opacity: 82 },
      { hex: '#84CC16', x: 35, y: 82, radius: 54, opacity: 64 },
      { hex: '#0F766E', x: 76, y: 82, radius: 66, opacity: 88 },
    ],
  },
  {
    id: 'sunset-bloom',
    nameAr: 'إشراق الغروب',
    nameEn: 'Sunset Bloom',
    baseHex: '#230B1D',
    blur: 52,
    grain: 15,
    blobs: [
      { hex: '#F97316', x: 18, y: 28, radius: 68, opacity: 92 },
      { hex: '#EC4899', x: 72, y: 22, radius: 64, opacity: 90 },
      { hex: '#FACC15', x: 48, y: 84, radius: 52, opacity: 75 },
      { hex: '#7C3AED', x: 86, y: 78, radius: 60, opacity: 86 },
    ],
  },
  {
    id: 'cyber-neon',
    nameAr: 'نيون مستقبلي',
    nameEn: 'Cyber Neon',
    baseHex: '#070312',
    blur: 40,
    grain: 18,
    blobs: [
      { hex: '#F43F5E', x: 16, y: 72, radius: 62, opacity: 92 },
      { hex: '#22D3EE', x: 84, y: 20, radius: 64, opacity: 94 },
      { hex: '#A855F7', x: 46, y: 28, radius: 56, opacity: 84 },
      { hex: '#4F46E5', x: 78, y: 80, radius: 58, opacity: 80 },
    ],
  },
  {
    id: 'obsidian-gold',
    nameAr: 'أوبسيديان وذهب',
    nameEn: 'Obsidian Gold',
    baseHex: '#0A0A0D',
    blur: 54,
    grain: 16,
    blobs: [
      { hex: '#D97706', x: 24, y: 28, radius: 58, opacity: 82 },
      { hex: '#F59E0B', x: 78, y: 72, radius: 54, opacity: 66 },
      { hex: '#581C87', x: 80, y: 22, radius: 62, opacity: 74 },
      { hex: '#78350F', x: 20, y: 84, radius: 58, opacity: 72 },
    ],
  },
  {
    id: 'arctic-glass',
    nameAr: 'زجاج قطبي',
    nameEn: 'Arctic Glass',
    baseHex: '#EEF6FF',
    blur: 60,
    grain: 6,
    blobs: [
      { hex: '#38BDF8', x: 18, y: 22, radius: 66, opacity: 68 },
      { hex: '#818CF8', x: 80, y: 26, radius: 64, opacity: 62 },
      { hex: '#2DD4BF', x: 26, y: 82, radius: 62, opacity: 58 },
      { hex: '#F472B6', x: 82, y: 82, radius: 56, opacity: 44 },
    ],
  },
];

function hexAlphaRgba(hex: string, opacityPercent: number): string {
  const rgb = hexToRgb(hex) ?? { r: 124, g: 58, b: 237 };
  const alpha = Math.max(0, Math.min(100, opacityPercent)) / 100;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Number(alpha.toFixed(2))})`;
}

export function buildMeshBackgroundImage(blobs: MeshBlobNode[]): string {
  return blobs
    .map(
      (b) =>
        `radial-gradient(at ${Math.round(b.x)}% ${Math.round(b.y)}%, ${hexAlphaRgba(
          b.hex,
          b.opacity
        )} 0px, transparent ${Math.round(b.radius)}%)`
    )
    .join(',\n  ');
}

export function buildMeshCssSnippet(config: MeshGradientConfig): string {
  const layers = buildMeshBackgroundImage(config.blobs);
  const lines = [
    `background-color: ${config.baseHex.toUpperCase()};`,
    `background-image:\n  ${layers};`,
  ];
  if (config.blur > 0) {
    lines.push(`/* Optional ambient blur layer */\nfilter: blur(${Math.round(config.blur * 0.5)}px) saturate(118%);`);
  }
  return lines.join('\n');
}

export function buildGlassCssSnippet(glass: GlassConfig): string {
  const bg = hexAlphaRgba(glass.tintHex, glass.opacity);
  const border = hexAlphaRgba('#FFFFFF', glass.borderOpacity);
  const shadowAlpha = Number((glass.shadowStrength / 100 * 0.45).toFixed(2));
  return [
    `background: ${bg};`,
    `backdrop-filter: blur(${glass.blur}px) saturate(${glass.saturation}%);`,
    `-webkit-backdrop-filter: blur(${glass.blur}px) saturate(${glass.saturation}%);`,
    `border-radius: ${glass.radius}px;`,
    `border: 1px solid ${border};`,
    `box-shadow: 0 20px 50px rgba(0, 0, 0, ${shadowAlpha});`,
  ].join('\n');
}

export function generateRandomMesh(): MeshGradientConfig {
  const baseHue = Math.floor(Math.random() * 360);
  const dark = Math.random() > 0.28;
  const baseHex = rgbToHex(hslToRgb({ h: baseHue, s: dark ? 42 : 45, l: dark ? 9 : 95 }));
  const count = 4;
  const coords = [
    [16 + Math.random() * 18, 16 + Math.random() * 20],
    [66 + Math.random() * 20, 16 + Math.random() * 20],
    [62 + Math.random() * 22, 66 + Math.random() * 20],
    [14 + Math.random() * 20, 66 + Math.random() * 20],
  ];
  const offsets = [0, 55, 130, 210];
  const blobs: MeshBlobNode[] = coords.map(([x, y], i) => ({
    id: `blob-${Date.now()}-${i}`,
    hex: rgbToHex(
      hslToRgb({
        h: (baseHue + offsets[i]) % 360,
        s: dark ? 82 + Math.floor(Math.random() * 14) : 78 + Math.floor(Math.random() * 14),
        l: dark ? 52 + Math.floor(Math.random() * 14) : 74 + Math.floor(Math.random() * 12),
      })
    ),
    x: Math.round(x),
    y: Math.round(y),
    radius: 56 + Math.floor(Math.random() * 18),
    opacity: dark ? 84 + Math.floor(Math.random() * 14) : 70 + Math.floor(Math.random() * 22),
  }));
  return {
    baseHex,
    blur: 48,
    grain: 12,
    blobs,
  };
}

/**
 * Renders the mesh gradient with genuine blur and optional monochrome film grain
 * onto an offscreen canvas and returns a crisp PNG data URL (default 1920x1080).
 */
export function renderMeshToPngDataUrl(
  config: MeshGradientConfig,
  width = 1920,
  height = 1080
): string {
  const safeW = Math.max(200, Math.min(3840, Math.round(width)));
  const safeH = Math.max(200, Math.min(3840, Math.round(height)));

  const canvas = document.createElement('canvas');
  canvas.width = safeW;
  canvas.height = safeH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Base fill
  ctx.fillStyle = config.baseHex;
  ctx.fillRect(0, 0, safeW, safeH);

  // Draw blurred radial blobs into an intermediate canvas so edge falloff feels buttery
  const layer = document.createElement('canvas');
  layer.width = safeW;
  layer.height = safeH;
  const lCtx = layer.getContext('2d');
  if (lCtx) {
    const diag = Math.hypot(safeW, safeH);
    for (const blob of config.blobs) {
      const cx = (blob.x / 100) * safeW;
      const cy = (blob.y / 100) * safeH;
      const r = (blob.radius / 100) * diag * 0.62;
      const rgb = hexToRgb(blob.hex) ?? { r: 124, g: 58, b: 237 };
      const alpha = Math.max(0, Math.min(1, blob.opacity / 100));

      const grad = lCtx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`);
      grad.addColorStop(0.5, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha * 0.45})`);
      grad.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);
      lCtx.fillStyle = grad;
      lCtx.fillRect(0, 0, safeW, safeH);
    }

    const blurPx = Math.round((config.blur / 100) * (safeW / 18));
    if (blurPx > 0) {
      ctx.filter = `blur(${blurPx}px)`;
    }
    ctx.drawImage(layer, -blurPx, -blurPx, safeW + blurPx * 2, safeH + blurPx * 2);
    ctx.filter = 'none';
  }

  // Optional subtle monochrome grain / film noise
  if (config.grain > 0) {
    const tile = document.createElement('canvas');
    tile.width = 256;
    tile.height = 256;
    const tCtx = tile.getContext('2d');
    if (tCtx) {
      const img = tCtx.createImageData(256, 256);
      const d = img.data;
      const strength = Math.round((config.grain / 100) * 58);
      for (let i = 0; i < d.length; i += 4) {
        const v = Math.random() > 0.5 ? 255 : 0;
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = v;
        d[i + 3] = Math.floor(Math.random() * strength);
      }
      tCtx.putImageData(img, 0, 0);
      const pattern = ctx.createPattern(tile, 'repeat');
      if (pattern) {
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, safeW, safeH);
      }
    }
  }

  return canvas.toDataURL('image/png');
}
