export interface DiscoveredImageRef {
  url: string;
  sourceKind: 'img' | 'srcset' | 'css-bg' | 'og-image' | 'icon';
  altText: string;
  hasAltAttribute: boolean;
  hasLazyLoading: boolean;
  hasExplicitDimensions: boolean;
}

export interface AuditedImageItem extends DiscoveredImageRef {
  formatLabel: string;
  mimeType: string;
  sizeBytes: number | null;
  sizeKnown: boolean;
  estimatedWebpBytes: number | null;
  estimatedAvifBytes: number | null;
  estimatedSavedBytes: number;
  estimatedSavedPercent: number;
  isModernFormat: boolean;
  issues: Array<'legacy-format' | 'oversized' | 'missing-lazy' | 'missing-dims' | 'missing-alt'>;
  statusOk: boolean;
}

export interface SiteAuditSummary {
  totalDiscovered: number;
  inspectedCount: number;
  knownSizeCount: number;
  totalCurrentBytes: number;
  totalEstimatedWebpBytes: number;
  totalEstimatedAvifBytes: number;
  totalSavedBytes: number;
  savingsPercent: number;
  performanceScore: number;
  legacyFormatCount: number;
  oversizedCount: number;
  missingLazyCount: number;
  missingDimsCount: number;
  missingAltCount: number;
  estimated3gSavedSeconds: number;
  estimated4gSavedSeconds: number;
}

const MAX_EXTRACTED_URLS = 40;
const OVERSIZED_THRESHOLD_BYTES = 180 * 1024; // 180 KB

function parseHtmlAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z0-9:-]+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(tag)) !== null) {
    const key = match[1].toLowerCase();
    if (key === 'img' || key === 'source' || key === 'link' || key === 'meta') continue;
    const val = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[key] = val.trim();
  }
  return attrs;
}

function safeResolveHttpUrl(rawCandidate: string, baseUrl: string): string | null {
  const cleaned = rawCandidate.trim().replace(/&amp;/g, '&');
  if (
    !cleaned ||
    cleaned.startsWith('data:') ||
    cleaned.startsWith('blob:') ||
    cleaned.startsWith('javascript:') ||
    cleaned.startsWith('vbscript:') ||
    cleaned.startsWith('#')
  ) {
    return null;
  }
  try {
    const resolved = new URL(cleaned, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return null;
    }
    return resolved.toString();
  } catch {
    return null;
  }
}

function pickBestSrcsetCandidate(srcset: string): string | null {
  const parts = srcset
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;

  let bestUrl = parts[0].split(/\s+/)[0] || null;
  let bestScore = -1;

  for (const part of parts) {
    const tokens = part.split(/\s+/);
    const candidate = tokens[0];
    if (!candidate) continue;
    const descriptor = tokens[1] || '';
    let score = 1;
    if (descriptor.endsWith('w')) {
      score = parseFloat(descriptor) || 1;
    } else if (descriptor.endsWith('x')) {
      score = (parseFloat(descriptor) || 1) * 800;
    }
    if (score >= bestScore) {
      bestScore = score;
      bestUrl = candidate;
    }
  }
  return bestUrl;
}

export function extractImageRefsFromHtml(
  html: string,
  baseUrl: string,
  limit = MAX_EXTRACTED_URLS
): DiscoveredImageRef[] {
  const results: DiscoveredImageRef[] = [];
  const seen = new Set<string>();

  const pushRef = (ref: DiscoveredImageRef) => {
    if (results.length >= limit) return;
    if (seen.has(ref.url)) return;
    seen.add(ref.url);
    results.push(ref);
  };

  // 1. <img> tags
  const imgRegex = /<img\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = imgRegex.exec(html)) !== null && results.length < limit) {
    const attrs = parseHtmlAttributes(match[0]);
    const rawSrc =
      attrs.src ||
      attrs['data-src'] ||
      attrs['data-original'] ||
      attrs['data-lazy-src'] ||
      (attrs.srcset ? pickBestSrcsetCandidate(attrs.srcset) : null) ||
      '';
    const resolved = safeResolveHttpUrl(rawSrc, baseUrl);
    if (!resolved) continue;

    const hasAltAttribute = Object.prototype.hasOwnProperty.call(attrs, 'alt');
    const loadingVal = (attrs.loading || '').toLowerCase();
    const hasExplicitDimensions = Boolean(
      (attrs.width && attrs.height) || (attrs.style && /aspect-ratio|width\s*:.*height\s*:/i.test(attrs.style))
    );

    pushRef({
      url: resolved,
      sourceKind: 'img',
      altText: attrs.alt || '',
      hasAltAttribute,
      hasLazyLoading: loadingVal === 'lazy',
      hasExplicitDimensions,
    });
  }

  // 2. <picture><source srcset="...">
  const sourceRegex = /<source\b[^>]*>/gi;
  while ((match = sourceRegex.exec(html)) !== null && results.length < limit) {
    const attrs = parseHtmlAttributes(match[0]);
    const typeVal = (attrs.type || '').toLowerCase();
    if (typeVal && !typeVal.startsWith('image/')) continue;
    const candidate = attrs.srcset ? pickBestSrcsetCandidate(attrs.srcset) : '';
    const resolved = candidate ? safeResolveHttpUrl(candidate, baseUrl) : null;
    if (!resolved) continue;

    pushRef({
      url: resolved,
      sourceKind: 'srcset',
      altText: '',
      hasAltAttribute: true,
      hasLazyLoading: true,
      hasExplicitDimensions: true,
    });
  }

  // 3. OpenGraph og:image
  const metaRegex = /<meta\b[^>]*>/gi;
  while ((match = metaRegex.exec(html)) !== null && results.length < limit) {
    const attrs = parseHtmlAttributes(match[0]);
    const prop = (attrs.property || attrs.name || '').toLowerCase();
    if (prop !== 'og:image' && prop !== 'twitter:image') continue;
    const resolved = attrs.content ? safeResolveHttpUrl(attrs.content, baseUrl) : null;
    if (!resolved) continue;

    pushRef({
      url: resolved,
      sourceKind: 'og-image',
      altText: 'Social preview image',
      hasAltAttribute: true,
      hasLazyLoading: true,
      hasExplicitDimensions: true,
    });
  }

  // 4. Inline CSS background-image: url(...)
  const bgRegex = /background(?:-image)?\s*:[^;"'{}]*url\(\s*(['"]?)([^'")]+)\1\s*\)/gi;
  while ((match = bgRegex.exec(html)) !== null && results.length < limit) {
    const resolved = safeResolveHttpUrl(match[2], baseUrl);
    if (!resolved) continue;

    pushRef({
      url: resolved,
      sourceKind: 'css-bg',
      altText: '',
      hasAltAttribute: true,
      hasLazyLoading: false,
      hasExplicitDimensions: true,
    });
  }

  // 5. Favicons / Apple Touch Icons
  const linkRegex = /<link\b[^>]*>/gi;
  while ((match = linkRegex.exec(html)) !== null && results.length < limit) {
    const attrs = parseHtmlAttributes(match[0]);
    const rel = (attrs.rel || '').toLowerCase();
    if (!rel.includes('icon')) continue;
    const resolved = attrs.href ? safeResolveHttpUrl(attrs.href, baseUrl) : null;
    if (!resolved) continue;

    pushRef({
      url: resolved,
      sourceKind: 'icon',
      altText: 'Site icon',
      hasAltAttribute: true,
      hasLazyLoading: true,
      hasExplicitDimensions: true,
    });
  }

  return results;
}

export function inferFormatFromUrlAndMime(url: string, contentType = ''): {
  formatLabel: string;
  mimeType: string;
} {
  const mime = contentType.split(';')[0].trim().toLowerCase();
  if (mime.includes('avif')) return { formatLabel: 'AVIF', mimeType: 'image/avif' };
  if (mime.includes('webp')) return { formatLabel: 'WebP', mimeType: 'image/webp' };
  if (mime.includes('png')) return { formatLabel: 'PNG', mimeType: 'image/png' };
  if (mime.includes('jpeg') || mime.includes('jpg')) return { formatLabel: 'JPG', mimeType: 'image/jpeg' };
  if (mime.includes('svg')) return { formatLabel: 'SVG', mimeType: 'image/svg+xml' };
  if (mime.includes('gif')) return { formatLabel: 'GIF', mimeType: 'image/gif' };
  if (mime.includes('bmp')) return { formatLabel: 'BMP', mimeType: 'image/bmp' };
  if (mime.includes('icon') || mime.includes('ico')) return { formatLabel: 'ICO', mimeType: 'image/x-icon' };

  try {
    const pathname = new URL(url).pathname.toLowerCase();
    if (pathname.endsWith('.avif')) return { formatLabel: 'AVIF', mimeType: 'image/avif' };
    if (pathname.endsWith('.webp')) return { formatLabel: 'WebP', mimeType: 'image/webp' };
    if (pathname.endsWith('.png')) return { formatLabel: 'PNG', mimeType: 'image/png' };
    if (pathname.endsWith('.jpg') || pathname.endsWith('.jpeg')) {
      return { formatLabel: 'JPG', mimeType: 'image/jpeg' };
    }
    if (pathname.endsWith('.svg')) return { formatLabel: 'SVG', mimeType: 'image/svg+xml' };
    if (pathname.endsWith('.gif')) return { formatLabel: 'GIF', mimeType: 'image/gif' };
    if (pathname.endsWith('.bmp')) return { formatLabel: 'BMP', mimeType: 'image/bmp' };
    if (pathname.endsWith('.ico')) return { formatLabel: 'ICO', mimeType: 'image/x-icon' };
  } catch {
    // Fallback below
  }

  return { formatLabel: 'IMAGE', mimeType: mime || 'image/unknown' };
}

export function estimateImageSavings(
  ref: DiscoveredImageRef,
  formatLabel: string,
  mimeType: string,
  sizeBytes: number | null,
  statusOk = true
): AuditedImageItem {
  const fmt = formatLabel.toUpperCase();
  const isModernFormat = fmt === 'WEBP' || fmt === 'AVIF' || fmt === 'SVG';

  let webpRatio = 1;
  let avifRatio = 1;

  if (fmt === 'BMP') {
    webpRatio = 0.12;
    avifRatio = 0.08;
  } else if (fmt === 'PNG') {
    // Large PNG assets usually save heavily on WebP/AVIF; tiny icons save less.
    webpRatio = sizeBytes !== null && sizeBytes > 80 * 1024 ? 0.34 : 0.62;
    avifRatio = sizeBytes !== null && sizeBytes > 80 * 1024 ? 0.25 : 0.5;
  } else if (fmt === 'JPG' || fmt === 'JPEG') {
    webpRatio = 0.68;
    avifRatio = 0.5;
  } else if (fmt === 'GIF') {
    webpRatio = 0.5;
    avifRatio = 0.42;
  } else if (fmt === 'ICO') {
    webpRatio = 0.55;
    avifRatio = 0.5;
  } else if (fmt === 'WEBP') {
    webpRatio = sizeBytes !== null && sizeBytes > OVERSIZED_THRESHOLD_BYTES ? 0.8 : 1;
    avifRatio = 0.72;
  } else if (fmt === 'AVIF' || fmt === 'SVG') {
    webpRatio = 1;
    avifRatio = 1;
  } else {
    webpRatio = 0.65;
    avifRatio = 0.5;
  }

  const sizeKnown = typeof sizeBytes === 'number' && Number.isFinite(sizeBytes) && sizeBytes >= 0;
  const estimatedWebpBytes = sizeKnown ? Math.round(sizeBytes * webpRatio) : null;
  const estimatedAvifBytes = sizeKnown ? Math.round(sizeBytes * avifRatio) : null;
  const estimatedSavedBytes =
    sizeKnown && estimatedWebpBytes !== null ? Math.max(0, sizeBytes - estimatedWebpBytes) : 0;
  const estimatedSavedPercent =
    sizeKnown && sizeBytes > 0 ? Math.round((estimatedSavedBytes / sizeBytes) * 100) : 0;

  const issues: AuditedImageItem['issues'] = [];
  if (!isModernFormat && fmt !== 'ICO' && (!sizeKnown || sizeBytes > 12 * 1024)) {
    issues.push('legacy-format');
  }
  if (sizeKnown && sizeBytes > OVERSIZED_THRESHOLD_BYTES) {
    issues.push('oversized');
  }
  if (ref.sourceKind === 'img' && !ref.hasLazyLoading) {
    issues.push('missing-lazy');
  }
  if (ref.sourceKind === 'img' && !ref.hasExplicitDimensions) {
    issues.push('missing-dims');
  }
  if (ref.sourceKind === 'img' && !ref.hasAltAttribute) {
    issues.push('missing-alt');
  }

  return {
    ...ref,
    formatLabel: fmt,
    mimeType,
    sizeBytes: sizeKnown ? sizeBytes : null,
    sizeKnown,
    estimatedWebpBytes,
    estimatedAvifBytes,
    estimatedSavedBytes,
    estimatedSavedPercent,
    isModernFormat,
    issues,
    statusOk,
  };
}

export function computeSiteAuditSummary(items: AuditedImageItem[]): SiteAuditSummary {
  let knownSizeCount = 0;
  let totalCurrentBytes = 0;
  let totalEstimatedWebpBytes = 0;
  let totalEstimatedAvifBytes = 0;
  let legacyFormatCount = 0;
  let oversizedCount = 0;
  let missingLazyCount = 0;
  let missingDimsCount = 0;
  let missingAltCount = 0;

  for (const item of items) {
    if (item.sizeKnown && item.sizeBytes !== null) {
      knownSizeCount += 1;
      totalCurrentBytes += item.sizeBytes;
      totalEstimatedWebpBytes += item.estimatedWebpBytes ?? item.sizeBytes;
      totalEstimatedAvifBytes += item.estimatedAvifBytes ?? item.sizeBytes;
    }
    if (item.issues.includes('legacy-format')) legacyFormatCount += 1;
    if (item.issues.includes('oversized')) oversizedCount += 1;
    if (item.issues.includes('missing-lazy')) missingLazyCount += 1;
    if (item.issues.includes('missing-dims')) missingDimsCount += 1;
    if (item.issues.includes('missing-alt')) missingAltCount += 1;
  }

  const totalSavedBytes = Math.max(0, totalCurrentBytes - totalEstimatedWebpBytes);
  const savingsPercent =
    totalCurrentBytes > 0 ? Math.round((totalSavedBytes / totalCurrentBytes) * 100) : 0;

  // Estimate download time saved (bytes -> bits / bandwidth bps)
  const savedBits = totalSavedBytes * 8;
  const estimated3gSavedSeconds = Math.round((savedBits / 1_600_000) * 100) / 100;
  const estimated4gSavedSeconds = Math.round((savedBits / 10_000_000) * 100) / 100;

  // Score (0-100): penalize savings waste, oversized files, legacy formats, missing lazy/dims/alt
  const total = Math.max(1, items.length);
  const penalty =
    savingsPercent * 0.45 +
    (oversizedCount / total) * 20 +
    (legacyFormatCount / total) * 15 +
    (missingLazyCount / total) * 10 +
    (missingDimsCount / total) * 6 +
    (missingAltCount / total) * 4;
  const performanceScore = Math.max(10, Math.min(100, Math.round(100 - penalty)));

  return {
    totalDiscovered: items.length,
    inspectedCount: items.length,
    knownSizeCount,
    totalCurrentBytes,
    totalEstimatedWebpBytes,
    totalEstimatedAvifBytes,
    totalSavedBytes,
    savingsPercent,
    performanceScore,
    legacyFormatCount,
    oversizedCount,
    missingLazyCount,
    missingDimsCount,
    missingAltCount,
    estimated3gSavedSeconds,
    estimated4gSavedSeconds,
  };
}

function escapeCsvCell(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function formatAuditReportCsv(items: AuditedImageItem[]): string {
  const header = [
    'URL',
    'Source',
    'Format',
    'Current Bytes',
    'Estimated WebP Bytes',
    'Estimated AVIF Bytes',
    'Estimated Saved Bytes',
    'Estimated Saved %',
    'Issues',
  ].join(',');

  const rows = items.map((item) =>
    [
      escapeCsvCell(item.url),
      item.sourceKind,
      item.formatLabel,
      item.sizeBytes !== null ? String(item.sizeBytes) : 'unknown',
      item.estimatedWebpBytes !== null ? String(item.estimatedWebpBytes) : 'unknown',
      item.estimatedAvifBytes !== null ? String(item.estimatedAvifBytes) : 'unknown',
      String(item.estimatedSavedBytes),
      `${item.estimatedSavedPercent}%`,
      escapeCsvCell(item.issues.join(' | ')),
    ].join(',')
  );

  return [header, ...rows].join('\n');
}

export function formatAuditReportJson(
  targetUrl: string,
  summary: SiteAuditSummary,
  items: AuditedImageItem[]
): string {
  return JSON.stringify(
    {
      analyzedAt: new Date().toISOString(),
      targetUrl,
      summary,
      images: items,
    },
    null,
    2
  );
}
