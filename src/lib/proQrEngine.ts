import QRCode from 'qrcode';
import { computeLogoCutoutBounds, isFinderModule, type QrDotStyle, type QrEccLevel, type QrEyeStyle } from './qrCodeLogoEngine.ts';

export type ProQrPayloadType = 'url' | 'wifi' | 'whatsapp' | 'vcard' | 'text';

export interface ProQrPayloadData {
  type: ProQrPayloadType;
  url: string;
  text: string;
  wifiSsid: string;
  wifiPassword: string;
  wifiEncryption: 'WPA' | 'WEP' | 'nopass';
  wifiHidden: boolean;
  waPhone: string;
  waMessage: string;
  vcFirstName: string;
  vcLastName: string;
  vcOrg: string;
  vcTitle: string;
  vcPhone: string;
  vcEmail: string;
  vcWebsite: string;
}

export interface ProQrStyleOptions {
  fgColor: string;
  useGradient: boolean;
  gradientColor2: string;
  gradientAngle: number;
  bgColor: string;
  transparentBg: boolean;
  dotStyle: QrDotStyle;
  eyeStyle: QrEyeStyle;
  eccLevel: QrEccLevel;
  marginModules: number;
  logoDataUrl: string | null;
  logoScalePercent: number;
  logoPaddingPercent: number;
  logoCornerRadiusPercent: number;
}

export const DEFAULT_PRO_QR_PAYLOAD: ProQrPayloadData = {
  type: 'url',
  url: 'https://imagesolutions.app',
  text: 'Welcome to Image Solutions',
  wifiSsid: 'Office-WiFi-5G',
  wifiPassword: 'ChangeMe2026',
  wifiEncryption: 'WPA',
  wifiHidden: false,
  waPhone: '+201001234567',
  waMessage: 'Hello! I would like to inquire about your services.',
  vcFirstName: 'Omar',
  vcLastName: 'Hassan',
  vcOrg: 'Image Solutions',
  vcTitle: 'Product Lead',
  vcPhone: '+201001234567',
  vcEmail: 'hello@example.com',
  vcWebsite: 'https://imagesolutions.app',
};

export const DEFAULT_PRO_QR_STYLE: ProQrStyleOptions = {
  fgColor: '#6d28d9',
  useGradient: true,
  gradientColor2: '#c209c1',
  gradientAngle: 135,
  bgColor: '#ffffff',
  transparentBg: false,
  dotStyle: 'rounded',
  eyeStyle: 'rounded',
  eccLevel: 'H',
  marginModules: 2,
  logoDataUrl: null,
  logoScalePercent: 22,
  logoPaddingPercent: 12,
  logoCornerRadiusPercent: 24,
};

function escapeWifi(val: string): string {
  return val.replace(/([\\;,:"])/g, '\\$1');
}

export function buildProQrPayload(data: ProQrPayloadData): string {
  switch (data.type) {
    case 'url': {
      const trimmed = data.url.trim();
      if (!trimmed) return 'https://imagesolutions.app';
      if (/^[a-z]+:\/\//i.test(trimmed)) return trimmed;
      return `https://${trimmed}`;
    }
    case 'wifi': {
      const ssid = escapeWifi(data.wifiSsid.trim() || 'WiFi');
      const enc = data.wifiEncryption;
      const pwd = enc === 'nopass' ? '' : `P:${escapeWifi(data.wifiPassword)};`;
      const hidden = data.wifiHidden ? 'H:true;' : '';
      return `WIFI:T:${enc};S:${ssid};${pwd}${hidden};`;
    }
    case 'whatsapp': {
      const digits = data.waPhone.replace(/\D/g, '');
      const msg = data.waMessage.trim();
      return msg
        ? `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/${digits}`;
    }
    case 'vcard': {
      const fn = `${data.vcFirstName.trim()} ${data.vcLastName.trim()}`.trim() || 'Contact';
      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${data.vcLastName.trim()};${data.vcFirstName.trim()};;;`,
        `FN:${fn}`,
      ];
      if (data.vcOrg.trim()) lines.push(`ORG:${data.vcOrg.trim()}`);
      if (data.vcTitle.trim()) lines.push(`TITLE:${data.vcTitle.trim()}`);
      if (data.vcPhone.trim()) lines.push(`TEL;TYPE=CELL:${data.vcPhone.trim()}`);
      if (data.vcEmail.trim()) lines.push(`EMAIL:${data.vcEmail.trim()}`);
      if (data.vcWebsite.trim()) lines.push(`URL:${data.vcWebsite.trim()}`);
      lines.push('END:VCARD');
      return lines.join('\n');
    }
    case 'text':
      return data.text.trim() || 'Hello!';
  }
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderFinderSvg(ox: number, oy: number, mod: number, eyeStyle: QrEyeStyle, fillAttr: string): string {
  const outer = mod * 7;
  const inner = mod * 3;
  const innerOffset = mod * 2;
  if (eyeStyle === 'circle') {
    const cx = ox + outer / 2;
    const cy = oy + outer / 2;
    return `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(mod * 3).toFixed(2)}" fill="none" stroke="${fillAttr}" stroke-width="${mod.toFixed(2)}"/><circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(inner / 2).toFixed(2)}" fill="${fillAttr}"/>`;
  }
  const rxOut = eyeStyle === 'rounded' ? mod * 1.4 : 0;
  const rxIn = eyeStyle === 'rounded' ? mod * 0.7 : 0;
  const strokeW = mod;
  return `<rect x="${(ox + strokeW / 2).toFixed(2)}" y="${(oy + strokeW / 2).toFixed(2)}" width="${(outer - strokeW).toFixed(2)}" height="${(outer - strokeW).toFixed(2)}" rx="${rxOut.toFixed(2)}" fill="none" stroke="${fillAttr}" stroke-width="${strokeW.toFixed(2)}"/><rect x="${(ox + innerOffset).toFixed(2)}" y="${(oy + innerOffset).toFixed(2)}" width="${inner.toFixed(2)}" height="${inner.toFixed(2)}" rx="${rxIn.toFixed(2)}" fill="${fillAttr}"/>`;
}

export function buildProQrSvg(
  payload: string,
  style: ProQrStyleOptions,
  sizePx = 1024
): string {
  const safeText = payload.trim() || 'https://imagesolutions.app';
  const qr = QRCode.create(safeText, { errorCorrectionLevel: style.eccLevel });
  const size = qr.modules.size;
  const margin = Math.max(0, Math.min(8, Math.round(style.marginModules)));
  const totalModules = size + margin * 2;
  const mod = sizePx / totalModules;

  const hasLogo = Boolean(style.logoDataUrl);
  const cutout = hasLogo
    ? computeLogoCutoutBounds(size, margin, sizePx, style.logoScalePercent, style.logoPaddingPercent)
    : null;

  const rad = ((style.gradientAngle % 360) * Math.PI) / 180;
  const x1 = (50 - Math.cos(rad) * 50).toFixed(1);
  const y1 = (50 - Math.sin(rad) * 50).toFixed(1);
  const x2 = (50 + Math.cos(rad) * 50).toFixed(1);
  const y2 = (50 + Math.sin(rad) * 50).toFixed(1);

  const defs = style.useGradient
    ? `<defs><linearGradient id="proQrGrad" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%"><stop offset="0%" stop-color="${escapeXmlAttr(style.fgColor)}"/><stop offset="100%" stop-color="${escapeXmlAttr(style.gradientColor2)}"/></linearGradient></defs>`
    : '';
  const fillAttr = style.useGradient ? 'url(#proQrGrad)' : escapeXmlAttr(style.fgColor);

  const bgRect = style.transparentBg
    ? ''
    : `<rect width="${sizePx}" height="${sizePx}" fill="${escapeXmlAttr(style.bgColor)}"/>`;

  const shapes: string[] = [];
  const off = margin * mod;
  shapes.push(renderFinderSvg(off, off, mod, style.eyeStyle, fillAttr));
  shapes.push(renderFinderSvg(off + (size - 7) * mod, off, mod, style.eyeStyle, fillAttr));
  shapes.push(renderFinderSvg(off, off + (size - 7) * mod, mod, style.eyeStyle, fillAttr));

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!qr.modules.get(r, c)) continue;
      if (isFinderModule(r, c, size)) continue;
      if (
        cutout &&
        r >= cutout.moduleCoverStart &&
        r <= cutout.moduleCoverEnd &&
        c >= cutout.moduleCoverStart &&
        c <= cutout.moduleCoverEnd
      ) {
        continue;
      }
      const x = (c + margin) * mod;
      const y = (r + margin) * mod;
      if (style.dotStyle === 'dots') {
        shapes.push(`<circle cx="${(x + mod / 2).toFixed(2)}" cy="${(y + mod / 2).toFixed(2)}" r="${(mod * 0.44).toFixed(2)}" fill="${fillAttr}"/>`);
      } else if (style.dotStyle === 'rounded') {
        shapes.push(`<rect x="${(x + mod * 0.05).toFixed(2)}" y="${(y + mod * 0.05).toFixed(2)}" width="${(mod * 0.9).toFixed(2)}" height="${(mod * 0.9).toFixed(2)}" rx="${(mod * 0.28).toFixed(2)}" fill="${fillAttr}"/>`);
      } else if (style.dotStyle === 'diamond') {
        const cx = x + mod / 2;
        const cy = y + mod / 2;
        const h = mod * 0.48;
        shapes.push(`<polygon points="${cx.toFixed(2)},${(cy - h).toFixed(2)} ${(cx + h).toFixed(2)},${cy.toFixed(2)} ${cx.toFixed(2)},${(cy + h).toFixed(2)} ${(cx - h).toFixed(2)},${cy.toFixed(2)}" fill="${fillAttr}"/>`);
      } else {
        shapes.push(`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(mod + 0.35).toFixed(2)}" height="${(mod + 0.35).toFixed(2)}" fill="${fillAttr}"/>`);
      }
    }
  }

  let logoEl = '';
  if (hasLogo && cutout && style.logoDataUrl) {
    const rxBox = (cutout.boxSize * style.logoCornerRadiusPercent) / 100;
    const rxLogo = (cutout.logoSize * style.logoCornerRadiusPercent) / 100;
    const clipId = 'proQrLogoClip';
    logoEl = `<rect x="${cutout.boxX.toFixed(2)}" y="${cutout.boxY.toFixed(2)}" width="${cutout.boxSize.toFixed(2)}" height="${cutout.boxSize.toFixed(2)}" rx="${rxBox.toFixed(2)}" fill="#ffffff"/>
<clipPath id="${clipId}"><rect x="${cutout.logoX.toFixed(2)}" y="${cutout.logoY.toFixed(2)}" width="${cutout.logoSize.toFixed(2)}" height="${cutout.logoSize.toFixed(2)}" rx="${rxLogo.toFixed(2)}"/></clipPath>
<image href="${escapeXmlAttr(style.logoDataUrl)}" x="${cutout.logoX.toFixed(2)}" y="${cutout.logoY.toFixed(2)}" width="${cutout.logoSize.toFixed(2)}" height="${cutout.logoSize.toFixed(2)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 ${sizePx} ${sizePx}">${defs}${bgRect}${shapes.join('')}${logoEl}</svg>`;
}
