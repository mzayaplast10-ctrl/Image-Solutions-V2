export type HostedTtlHours = 1 | 24 | 168;

export const ALLOWED_TTL_HOURS: readonly HostedTtlHours[] = [1, 24, 168] as const;
export const MAX_HOSTED_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const HOSTED_ID_REGEX = /^[A-Za-z0-9_-]{12,32}$/;

export interface DetectedRasterFormat {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
  ext: 'jpg' | 'png' | 'webp' | 'gif';
  formatLabel: 'JPG' | 'PNG' | 'WebP' | 'GIF';
}

export interface ImageLinkSnippets {
  directUrl: string;
  htmlTag: string;
  markdown: string;
  bbcode: string;
  cssBackground: string;
}

export interface HostedImageHistoryItem {
  id: string;
  url: string;
  deleteToken: string;
  fileName: string;
  mimeType: string;
  formatLabel: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  altText: string;
  createdAt: number;
  expiresAt: number;
}

/**
 * Inspects actual file header magic bytes and permits ONLY safe raster image formats
 * (JPEG, PNG, WebP, GIF). Rejects SVG and arbitrary binaries to prevent XSS on public URLs.
 */
export function detectSafeRasterImage(bytes: Uint8Array): DetectedRasterFormat | null {
  if (!bytes || bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg', formatLabel: 'JPG' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: 'png', formatLabel: 'PNG' };
  }

  // GIF: GIF87a or GIF89a
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return { mimeType: 'image/gif', ext: 'gif', formatLabel: 'GIF' };
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mimeType: 'image/webp', ext: 'webp', formatLabel: 'WebP' };
  }

  return null;
}

export function normalizeTtlHours(value: unknown): HostedTtlHours {
  if (value === 1 || value === '1') return 1;
  if (value === 168 || value === '168') return 168;
  return 24;
}

export function sanitizeAltText(raw: string): string {
  return raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[<>"'\\]/g, '')
    .trim()
    .slice(0, 120);
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeMarkdownAlt(value: string): string {
  return value.replace(/[[\]()\\]/g, '');
}

function sanitizeSafeHttpUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function buildImageLinkSnippets(
  rawUrl: string,
  altText = 'image',
  width?: number,
  height?: number
): ImageLinkSnippets {
  const safeUrl = sanitizeSafeHttpUrl(rawUrl) || rawUrl.trim();
  const cleanAlt = sanitizeAltText(altText) || 'image';
  const safeHtmlUrl = escapeHtmlAttr(safeUrl);
  const safeHtmlAlt = escapeHtmlAttr(cleanAlt);
  const dimAttrs =
    typeof width === 'number' &&
    typeof height === 'number' &&
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width > 0 &&
    height > 0
      ? ` width="${Math.round(width)}" height="${Math.round(height)}"`
      : '';

  return {
    directUrl: safeUrl,
    htmlTag: `<img src="${safeHtmlUrl}" alt="${safeHtmlAlt}"${dimAttrs} loading="lazy" />`,
    markdown: `![${escapeMarkdownAlt(cleanAlt)}](${safeUrl})`,
    bbcode: `[img]${safeUrl}[/img]`,
    cssBackground: `background-image: url('${safeUrl.replace(/'/g, '%27')}');`,
  };
}

export function parseHostedHistory(raw: string | null, nowMs = Date.now()): HostedImageHistoryItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is HostedImageHistoryItem => {
        return (
          Boolean(entry) &&
          typeof entry.id === 'string' &&
          HOSTED_ID_REGEX.test(entry.id) &&
          typeof entry.url === 'string' &&
          typeof entry.deleteToken === 'string' &&
          typeof entry.expiresAt === 'number' &&
          entry.expiresAt > nowMs
        );
      })
      .slice(0, 15);
  } catch {
    return [];
  }
}

export function formatRemainingTime(expiresAtMs: number, nowMs: number, lang: 'ar' | 'en'): string {
  const diffMs = Math.max(0, expiresAtMs - nowMs);
  if (diffMs === 0) return lang === 'ar' ? 'منتهي الصلاحية' : 'Expired';
  const totalMinutes = Math.ceil(diffMs / 60_000);
  if (totalMinutes < 60) {
    return lang === 'ar' ? `متبقي ${totalMinutes} دقيقة` : `${totalMinutes}m left`;
  }
  const totalHours = Math.ceil(totalMinutes / 60);
  if (totalHours < 24) {
    return lang === 'ar' ? `متبقي ${totalHours} ساعة` : `${totalHours}h left`;
  }
  const days = Math.ceil(totalHours / 24);
  return lang === 'ar' ? `متبقي ${days} أيام` : `${days}d left`;
}
