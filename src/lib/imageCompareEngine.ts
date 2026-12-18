export type CompareOrientation = 'horizontal' | 'vertical';

export interface ComparedImageMeta {
  name: string;
  mimeType: string;
  formatLabel: string;
  fileSizeBytes: number;
  width: number;
  height: number;
}

export interface ComparisonMetricsSummary {
  sizeDeltaBytes: number;
  sizeDiffPercent: number;
  compressionRatioText: string;
  dimensionsMatch: boolean;
  aspectA: string;
  aspectB: string;
  megapixelsA: string;
  megapixelsB: string;
  pixelCountDeltaPercent: number;
  formatChanged: boolean;
}

export interface RgbaDiffResult {
  meanAbsoluteDiffPercent: number;
  similarityPercent: number;
  changedPixelRatioPercent: number;
}

export function computeSplitPercent(
  pointerCoord: number,
  rectStart: number,
  rectSpan: number
): number {
  if (!Number.isFinite(rectSpan) || rectSpan <= 0) return 50;
  const raw = ((pointerCoord - rectStart) / rectSpan) * 100;
  return Math.max(0, Math.min(100, Math.round(raw * 10) / 10));
}

export function detectImageFormatLabel(mimeType: string, filename = ''): string {
  const mime = mimeType.toLowerCase();
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'JPG';
  if (mime.includes('png')) return 'PNG';
  if (mime.includes('webp')) return 'WebP';
  if (mime.includes('avif')) return 'AVIF';
  if (mime.includes('svg')) return 'SVG';
  if (mime.includes('gif')) return 'GIF';
  if (mime.includes('bmp')) return 'BMP';
  if (mime.includes('icon') || mime.includes('ico')) return 'ICO';

  const ext = filename.split('.').pop()?.trim().toUpperCase();
  if (ext && ext.length <= 5) {
    return ext === 'JPEG' ? 'JPG' : ext;
  }
  return 'IMAGE';
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function formatAspectRatio(width: number, height: number): string {
  if (width <= 0 || height <= 0) return '—';
  const d = gcd(width, height);
  const rw = Math.round(width / d);
  const rh = Math.round(height / d);
  if (rw > 40 || rh > 40) {
    return `${(width / height).toFixed(2)}:1`;
  }
  return `${rw}:${rh}`;
}

export function computeImageComparisonMetrics(
  imageA: ComparedImageMeta,
  imageB: ComparedImageMeta
): ComparisonMetricsSummary {
  const sizeDeltaBytes = imageB.fileSizeBytes - imageA.fileSizeBytes;
  const sizeDiffPercent =
    imageA.fileSizeBytes > 0
      ? Math.round(((imageB.fileSizeBytes - imageA.fileSizeBytes) / imageA.fileSizeBytes) * 1000) / 10
      : 0;

  let compressionRatioText = '1.00×';
  if (imageA.fileSizeBytes > 0 && imageB.fileSizeBytes > 0) {
    if (imageB.fileSizeBytes <= imageA.fileSizeBytes) {
      compressionRatioText = `${(imageA.fileSizeBytes / imageB.fileSizeBytes).toFixed(2)}×`;
    } else {
      compressionRatioText = `${(imageB.fileSizeBytes / imageA.fileSizeBytes).toFixed(2)}×`;
    }
  }

  const pixelsA = Math.max(0, imageA.width * imageA.height);
  const pixelsB = Math.max(0, imageB.width * imageB.height);
  const pixelCountDeltaPercent =
    pixelsA > 0 ? Math.round(((pixelsB - pixelsA) / pixelsA) * 1000) / 10 : 0;

  return {
    sizeDeltaBytes,
    sizeDiffPercent,
    compressionRatioText,
    dimensionsMatch: imageA.width === imageB.width && imageA.height === imageB.height,
    aspectA: formatAspectRatio(imageA.width, imageA.height),
    aspectB: formatAspectRatio(imageB.width, imageB.height),
    megapixelsA: `${(pixelsA / 1_000_000).toFixed(2)} MP`,
    megapixelsB: `${(pixelsB / 1_000_000).toFixed(2)} MP`,
    pixelCountDeltaPercent,
    formatChanged: imageA.formatLabel.toUpperCase() !== imageB.formatLabel.toUpperCase(),
  };
}

export function computeRgbaDiffStats(
  rgbaA: Uint8ClampedArray,
  rgbaB: Uint8ClampedArray
): RgbaDiffResult {
  const len = Math.min(rgbaA.length, rgbaB.length);
  const pixelCount = Math.floor(len / 4);
  if (pixelCount <= 0) {
    return {
      meanAbsoluteDiffPercent: 0,
      similarityPercent: 100,
      changedPixelRatioPercent: 0,
    };
  }

  let totalChannelDiff = 0;
  let changedPixels = 0;

  for (let i = 0; i < pixelCount * 4; i += 4) {
    const dr = Math.abs(rgbaA[i] - rgbaB[i]);
    const dg = Math.abs(rgbaA[i + 1] - rgbaB[i + 1]);
    const db = Math.abs(rgbaA[i + 2] - rgbaB[i + 2]);
    const da = Math.abs(rgbaA[i + 3] - rgbaB[i + 3]);
    totalChannelDiff += dr + dg + db + da;
    if (dr > 3 || dg > 3 || db > 3 || da > 3) {
      changedPixels += 1;
    }
  }

  const meanAbs = totalChannelDiff / (pixelCount * 4 * 255);
  const meanAbsoluteDiffPercent = Math.round(meanAbs * 10000) / 100;
  const similarityPercent = Math.max(0, Math.min(100, Math.round((1 - meanAbs) * 10000) / 100));
  const changedPixelRatioPercent = Math.round((changedPixels / pixelCount) * 1000) / 10;

  return {
    meanAbsoluteDiffPercent,
    similarityPercent,
    changedPixelRatioPercent,
  };
}
