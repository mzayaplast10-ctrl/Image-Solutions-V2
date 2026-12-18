import QRCode from 'qrcode';

export type QrDotStyle = 'square' | 'rounded' | 'dots' | 'diamond';
export type QrEyeStyle = 'square' | 'rounded' | 'circle';
export type QrEccLevel = 'L' | 'M' | 'Q' | 'H';

export interface QrRenderOptions {
  text: string;
  fgColor: string;
  bgColor: string;
  transparentBg: boolean;
  dotStyle: QrDotStyle;
  eyeStyle: QrEyeStyle;
  eccLevel: QrEccLevel;
  marginModules: number;
  logoDataUrl: string | null;
  logoScalePercent: number; // 12..30 (% of inner QR matrix width)
  logoPaddingPercent: number; // 4..20 (% of logo size)
  logoCornerRadiusPercent: number; // 0..50
  logoBackdropColor: string;
}

export const DEFAULT_QR_OPTIONS: QrRenderOptions = {
  text: 'https://imagesolutions.app',
  fgColor: '#0F172A',
  bgColor: '#FFFFFF',
  transparentBg: false,
  dotStyle: 'rounded',
  eyeStyle: 'rounded',
  eccLevel: 'H',
  marginModules: 2,
  logoDataUrl: null,
  logoScalePercent: 22,
  logoPaddingPercent: 12,
  logoCornerRadiusPercent: 20,
  logoBackdropColor: '#FFFFFF',
};

export interface QrMatrixResult {
  size: number;
  modules: boolean[][];
}

export function generateQrMatrix(text: string, eccLevel: QrEccLevel): QrMatrixResult {
  const safeText = text.trim() || 'https://imagesolutions.app';
  const qr = QRCode.create(safeText, {
    errorCorrectionLevel: eccLevel,
  });
  const size = qr.modules.size;
  const modules: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      row.push(Boolean(qr.modules.get(r, c)));
    }
    modules.push(row);
  }
  return { size, modules };
}

export function isFinderModule(row: number, col: number, size: number): boolean {
  if (row < 7 && col < 7) return true;
  if (row < 7 && col >= size - 7) return true;
  if (row >= size - 7 && col < 7) return true;
  return false;
}

export function computeLogoCutoutBounds(
  matrixSize: number,
  marginModules: number,
  totalPx: number,
  logoScalePercent: number,
  logoPaddingPercent: number
): {
  boxX: number;
  boxY: number;
  boxSize: number;
  logoX: number;
  logoY: number;
  logoSize: number;
  moduleCoverStart: number;
  moduleCoverEnd: number;
} {
  const fullModules = matrixSize + marginModules * 2;
  const modulePx = totalPx / fullModules;
  const matrixPx = matrixSize * modulePx;
  const clampedScale = Math.max(10, Math.min(32, logoScalePercent)) / 100;
  const logoSize = matrixPx * clampedScale;
  const pad = logoSize * (Math.max(0, Math.min(30, logoPaddingPercent)) / 100);
  const boxSize = logoSize + pad * 2;
  const boxX = (totalPx - boxSize) / 2;
  const boxY = (totalPx - boxSize) / 2;
  const logoX = (totalPx - logoSize) / 2;
  const logoY = (totalPx - logoSize) / 2;

  const boxModules = boxSize / modulePx;
  const halfCover = boxModules / 2;
  const centerMod = matrixSize / 2;

  return {
    boxX,
    boxY,
    boxSize,
    logoX,
    logoY,
    logoSize,
    moduleCoverStart: Math.floor(centerMod - halfCover),
    moduleCoverEnd: Math.ceil(centerMod + halfCover) - 1,
  };
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderFinderPatternSvg(
  originX: number,
  originY: number,
  mod: number,
  fg: string,
  eyeStyle: QrEyeStyle
): string {
  const outer = mod * 7;
  const inner = mod * 3;
  const innerOffset = mod * 2;

  if (eyeStyle === 'circle') {
    const cx = originX + outer / 2;
    const cy = originY + outer / 2;
    return [
      `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(mod * 3).toFixed(2)}" fill="none" stroke="${fg}" stroke-width="${mod.toFixed(2)}"/>`,
      `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(inner / 2).toFixed(2)}" fill="${fg}"/>`,
    ].join('');
  }

  const outerRx = eyeStyle === 'rounded' ? (mod * 1.45).toFixed(2) : '0';
  const innerRx = eyeStyle === 'rounded' ? (mod * 0.75).toFixed(2) : '0';
  return [
    `<rect x="${(originX + mod * 0.5).toFixed(2)}" y="${(originY + mod * 0.5).toFixed(2)}" width="${(mod * 6).toFixed(2)}" height="${(mod * 6).toFixed(2)}" rx="${outerRx}" fill="none" stroke="${fg}" stroke-width="${mod.toFixed(2)}"/>`,
    `<rect x="${(originX + innerOffset).toFixed(2)}" y="${(originY + innerOffset).toFixed(2)}" width="${inner.toFixed(2)}" height="${inner.toFixed(2)}" rx="${innerRx}" fill="${fg}"/>`,
  ].join('');
}

export function buildQrSvgString(options: QrRenderOptions, svgSize = 600): string {
  const matrix = generateQrMatrix(options.text, options.eccLevel);
  const margin = Math.max(0, Math.min(8, Math.round(options.marginModules)));
  const totalModules = matrix.size + margin * 2;
  const mod = svgSize / totalModules;
  const hasLogo = Boolean(options.logoDataUrl);

  const cutout = hasLogo
    ? computeLogoCutoutBounds(
        matrix.size,
        margin,
        svgSize,
        options.logoScalePercent,
        options.logoPaddingPercent
      )
    : null;

  const shapes: string[] = [];

  if (!options.transparentBg) {
    shapes.push(`<rect width="${svgSize}" height="${svgSize}" fill="${escapeXmlAttr(options.bgColor)}"/>`);
  }

  // Three Finder Eyes
  const fg = escapeXmlAttr(options.fgColor);
  const finderOrigins: Array<[number, number]> = [
    [margin * mod, margin * mod],
    [(margin + matrix.size - 7) * mod, margin * mod],
    [margin * mod, (margin + matrix.size - 7) * mod],
  ];
  for (const [fx, fy] of finderOrigins) {
    shapes.push(renderFinderPatternSvg(fx, fy, mod, fg, options.eyeStyle));
  }

  // Data Modules
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (!matrix.modules[r][c]) continue;
      if (isFinderModule(r, c, matrix.size)) continue;
      if (
        cutout &&
        r >= cutout.moduleCoverStart &&
        r <= cutout.moduleCoverEnd &&
        c >= cutout.moduleCoverStart &&
        c <= cutout.moduleCoverEnd
      ) {
        continue;
      }

      const x = (margin + c) * mod;
      const y = (margin + r) * mod;

      if (options.dotStyle === 'dots') {
        const cx = x + mod / 2;
        const cy = y + mod / 2;
        shapes.push(
          `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(mod * 0.43).toFixed(2)}" fill="${fg}"/>`
        );
      } else if (options.dotStyle === 'rounded') {
        const inset = mod * 0.06;
        const w = mod - inset * 2;
        shapes.push(
          `<rect x="${(x + inset).toFixed(2)}" y="${(y + inset).toFixed(2)}" width="${w.toFixed(2)}" height="${w.toFixed(2)}" rx="${(mod * 0.28).toFixed(2)}" fill="${fg}"/>`
        );
      } else if (options.dotStyle === 'diamond') {
        const cx = x + mod / 2;
        const cy = y + mod / 2;
        const h = mod * 0.48;
        shapes.push(
          `<polygon points="${cx.toFixed(2)},${(cy - h).toFixed(2)} ${(cx + h).toFixed(2)},${cy.toFixed(2)} ${cx.toFixed(2)},${(cy + h).toFixed(2)} ${(cx - h).toFixed(2)},${cy.toFixed(2)}" fill="${fg}"/>`
        );
      } else {
        shapes.push(
          `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(mod + 0.3).toFixed(2)}" height="${(mod + 0.3).toFixed(2)}" fill="${fg}"/>`
        );
      }
    }
  }

  // Optional Centered Logo
  if (hasLogo && options.logoDataUrl && cutout) {
    const boxRadius =
      (Math.max(0, Math.min(50, options.logoCornerRadiusPercent)) / 100) * cutout.boxSize;
    const imgRadius =
      (Math.max(0, Math.min(50, options.logoCornerRadiusPercent)) / 100) * cutout.logoSize;
    const clipId = 'qrLogoClip';

    shapes.push(
      `<defs><clipPath id="${clipId}"><rect x="${cutout.logoX.toFixed(2)}" y="${cutout.logoY.toFixed(2)}" width="${cutout.logoSize.toFixed(2)}" height="${cutout.logoSize.toFixed(2)}" rx="${imgRadius.toFixed(2)}"/></clipPath></defs>`
    );

    if (!options.transparentBg) {
      shapes.push(
        `<rect x="${cutout.boxX.toFixed(2)}" y="${cutout.boxY.toFixed(2)}" width="${cutout.boxSize.toFixed(2)}" height="${cutout.boxSize.toFixed(2)}" rx="${boxRadius.toFixed(2)}" fill="${escapeXmlAttr(options.logoBackdropColor)}"/>`
      );
    }

    shapes.push(
      `<image href="${escapeXmlAttr(options.logoDataUrl)}" x="${cutout.logoX.toFixed(2)}" y="${cutout.logoY.toFixed(2)}" width="${cutout.logoSize.toFixed(2)}" height="${cutout.logoSize.toFixed(2)}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${clipId})"/>`
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${svgSize}" height="${svgSize}" viewBox="0 0 ${svgSize} ${svgSize}">${shapes.join('')}</svg>`;
}

export function formatWifiQrString(params: {
  ssid: string;
  password: string;
  encryption: 'WPA' | 'WEP' | 'nopass';
  hidden?: boolean;
}): string {
  const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
  return `WIFI:T:${params.encryption};S:${esc(params.ssid)};P:${
    params.encryption === 'nopass' ? '' : esc(params.password)
  };H:${params.hidden ? 'true' : 'false'};;`;
}
