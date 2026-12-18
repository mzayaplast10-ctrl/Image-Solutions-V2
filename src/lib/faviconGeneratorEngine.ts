import { encodePngBlobsToIco } from './imageCodecBinary.ts';
import { buildZipArchive } from './zipArchive.ts';

export const FAVICON_PRESET_SIZES = [16, 32, 48, 180, 192, 512] as const;

export interface FaviconIconSpec {
  size: number;
  fileName: string;
  labelAr: string;
  labelEn: string;
  purposeAr: string;
  purposeEn: string;
}

export const FAVICON_ICON_SPECS: FaviconIconSpec[] = [
  {
    size: 16,
    fileName: 'favicon-16x16.png',
    labelAr: 'أيقونة تبويب المتصفح 16×16',
    labelEn: 'Browser Tab 16×16',
    purposeAr: 'شريط تبويبات المتصفح والإشارات المرجعية',
    purposeEn: 'Standard desktop browser tabs & bookmarks',
  },
  {
    size: 32,
    fileName: 'favicon-32x32.png',
    labelAr: 'أيقونة المتصفح عالية الكثافة 32×32',
    labelEn: 'Retina Favicon 32×32',
    purposeAr: 'شاشات Retina ونتائج محركات البحث',
    purposeEn: 'HiDPI browser tabs & search result snippets',
  },
  {
    size: 48,
    fileName: 'favicon-48x48.png',
    labelAr: 'أيقونة سطح المكتب 48×48',
    labelEn: 'Desktop Shortcut 48×48',
    purposeAr: 'اختصارات ويندوز وتضمين favicon.ico',
    purposeEn: 'Desktop shortcuts & multi-res favicon.ico',
  },
  {
    size: 180,
    fileName: 'apple-touch-icon.png',
    labelAr: 'أيقونة Apple Touch 180×180',
    labelEn: 'Apple Touch Icon 180×180',
    purposeAr: 'شاشة iPhone وiPad الرئيسية (iOS / Safari)',
    purposeEn: 'iOS Home Screen & Safari pinned icon',
  },
  {
    size: 192,
    fileName: 'android-chrome-192x192.png',
    labelAr: 'أيقونة Android / PWA 192×192',
    labelEn: 'Android / PWA 192×192',
    purposeAr: 'أيقونة تثبيت تطبيق الويب على أندرويد',
    purposeEn: 'Android Chrome home screen & PWA manifest',
  },
  {
    size: 512,
    fileName: 'android-chrome-512x512.png',
    labelAr: 'أيقونة Splash / PWA 512×512',
    labelEn: 'PWA Splash 512×512',
    purposeAr: 'شاشة بدء تطبيقات PWA ومتاجر الويب',
    purposeEn: 'PWA splash screen & store listing icon',
  },
];

export interface ContainDrawRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function computeContainSquareRect(
  sourceWidth: number,
  sourceHeight: number,
  targetSize: number,
  paddingPercent = 0
): ContainDrawRect {
  const safeW = Math.max(1, sourceWidth);
  const safeH = Math.max(1, sourceHeight);
  const clampedPad = Math.max(0, Math.min(40, paddingPercent)) / 100;
  const innerSize = Math.max(1, targetSize * (1 - clampedPad * 2));
  const scale = Math.min(innerSize / safeW, innerSize / safeH);
  const drawW = Math.max(1, safeW * scale);
  const drawH = Math.max(1, safeH * scale);
  return {
    x: (targetSize - drawW) / 2,
    y: (targetSize - drawH) / 2,
    width: drawW,
    height: drawH,
  };
}

export interface FaviconHtmlOptions {
  appName?: string;
  themeColor?: string;
  basePath?: string;
  includeManifest?: boolean;
}

function normalizeBasePath(basePath?: string): string {
  const raw = (basePath ?? '/').trim();
  if (!raw || raw === '/') return '/';
  const withLead = raw.startsWith('/') ? raw : `/${raw}`;
  return withLead.endsWith('/') ? withLead : `${withLead}/`;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function generateFaviconHtmlSnippet(options: FaviconHtmlOptions = {}): string {
  const base = normalizeBasePath(options.basePath);
  const themeColor = /^#[0-9a-fA-F]{3,8}$/.test((options.themeColor ?? '').trim())
    ? options.themeColor!.trim()
    : '#7c3aed';
  const appName = (options.appName ?? 'My Web App').trim() || 'My Web App';
  const includeManifest = options.includeManifest !== false;

  const lines = [
    `<link rel="icon" type="image/x-icon" href="${base}favicon.ico" />`,
    `<link rel="icon" type="image/png" sizes="16x16" href="${base}favicon-16x16.png" />`,
    `<link rel="icon" type="image/png" sizes="32x32" href="${base}favicon-32x32.png" />`,
    `<link rel="icon" type="image/png" sizes="48x48" href="${base}favicon-48x48.png" />`,
    `<link rel="apple-touch-icon" sizes="180x180" href="${base}apple-touch-icon.png" />`,
  ];

  if (includeManifest) {
    lines.push(`<link rel="manifest" href="${base}site.webmanifest" />`);
  }

  lines.push(`<meta name="theme-color" content="${escapeHtmlAttr(themeColor)}" />`);
  lines.push(`<meta name="apple-mobile-web-app-title" content="${escapeHtmlAttr(appName)}" />`);

  return lines.join('\n');
}

export function generateWebManifestJson(options: {
  appName?: string;
  shortName?: string;
  themeColor?: string;
  backgroundColor?: string;
  basePath?: string;
}): string {
  const base = normalizeBasePath(options.basePath);
  const name = (options.appName ?? 'My Web App').trim() || 'My Web App';
  const shortName = (options.shortName ?? name.slice(0, 16)).trim() || name;
  const themeColor = (options.themeColor ?? '#7c3aed').trim() || '#7c3aed';
  const backgroundColor = (options.backgroundColor ?? '#0f172a').trim() || '#0f172a';

  return JSON.stringify(
    {
      name,
      short_name: shortName,
      icons: [
        {
          src: `${base}android-chrome-192x192.png`,
          sizes: '192x192',
          type: 'image/png',
        },
        {
          src: `${base}android-chrome-512x512.png`,
          sizes: '512x512',
          type: 'image/png',
        },
      ],
      theme_color: themeColor,
      background_color: backgroundColor,
      display: 'standalone',
    },
    null,
    2
  );
}

export function buildFaviconIcoFromPngs(pngBySize: Map<number, Uint8Array>): Uint8Array {
  const icoSizes = [16, 32, 48];
  const entries: Array<{ size: number; pngBytes: Uint8Array }> = [];

  for (const size of icoSizes) {
    const bytes = pngBySize.get(size);
    if (bytes && bytes.length > 0) {
      entries.push({ size, pngBytes: bytes });
    }
  }

  if (entries.length === 0) {
    for (const [size, bytes] of pngBySize.entries()) {
      if (size >= 16 && size <= 256 && bytes.length > 0) {
        entries.push({ size, pngBytes: bytes });
      }
    }
  }

  return encodePngBlobsToIco(entries);
}

export function buildFaviconZipPackage(options: {
  pngBySize: Map<number, Uint8Array>;
  appName?: string;
  themeColor?: string;
  backgroundColor?: string;
  basePath?: string;
}): { zipBytes: Uint8Array; icoBytes: Uint8Array; htmlSnippet: string; manifestJson: string } {
  const icoBytes = buildFaviconIcoFromPngs(options.pngBySize);
  const htmlSnippet = generateFaviconHtmlSnippet({
    appName: options.appName,
    themeColor: options.themeColor,
    basePath: options.basePath,
    includeManifest: true,
  });
  const manifestJson = generateWebManifestJson({
    appName: options.appName,
    themeColor: options.themeColor,
    backgroundColor: options.backgroundColor,
    basePath: options.basePath,
  });

  const enc = new TextEncoder();
  const files: Array<{ name: string; data: Uint8Array }> = [];

  for (const spec of FAVICON_ICON_SPECS) {
    const bytes = options.pngBySize.get(spec.size);
    if (bytes && bytes.length > 0) {
      files.push({ name: spec.fileName, data: bytes });
    }
  }

  files.push({ name: 'favicon.ico', data: icoBytes });
  files.push({ name: 'site.webmanifest', data: enc.encode(manifestJson) });
  files.push({
    name: 'favicon-snippet.html',
    data: enc.encode(`<!-- Paste inside your <head> tag -->\n${htmlSnippet}\n`),
  });

  return {
    zipBytes: buildZipArchive(files),
    icoBytes,
    htmlSnippet,
    manifestJson,
  };
}
