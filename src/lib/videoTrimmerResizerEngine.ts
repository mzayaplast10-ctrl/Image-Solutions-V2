export type AspectPresetId = 'original' | '16:9' | '9:16' | '1:1' | '4:5' | 'custom';
export type FitMode = 'blur' | 'color' | 'cover';
export type VideoOutputFormat = 'webm' | 'mp4';

export interface AspectPresetMeta {
  id: AspectPresetId;
  ratio: number | null;
  defaultW: number;
  defaultH: number;
  badge: string;
}

export const ASPECT_PRESETS: readonly AspectPresetMeta[] = [
  { id: '16:9', ratio: 16 / 9, defaultW: 1280, defaultH: 720, badge: 'YouTube' },
  { id: '9:16', ratio: 9 / 16, defaultW: 720, defaultH: 1280, badge: 'Reels · TikTok' },
  { id: '1:1', ratio: 1, defaultW: 1080, defaultH: 1080, badge: 'Instagram' },
  { id: '4:5', ratio: 4 / 5, defaultW: 1080, defaultH: 1350, badge: 'IG Feed' },
  { id: 'original', ratio: null, defaultW: 1280, defaultH: 720, badge: 'Source' },
  { id: 'custom', ratio: null, defaultW: 1280, defaultH: 720, badge: 'Custom' },
] as const;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DrawGeometry {
  fg: { sx: number; sy: number; sw: number; sh: number; dx: number; dy: number; dw: number; dh: number };
  bgCover?: { sx: number; sy: number; sw: number; sh: number; dx: number; dy: number; dw: number; dh: number };
}

export interface VideoMimeResult {
  mimeType: string;
  extension: 'webm' | 'mp4';
  actualFormat: VideoOutputFormat;
  isFallback: boolean;
}

export function toEvenPx(value: number, min = 128, max = 3840): number {
  const clamped = Math.max(min, Math.min(max, Math.round(Number.isFinite(value) ? value : min)));
  return clamped % 2 === 0 ? clamped : clamped - 1;
}

export function computeTargetDimensions(
  srcW: number,
  srcH: number,
  preset: AspectPresetId,
  customW = 1280,
  customH = 720,
  maxLongEdge = 1280
): { width: number; height: number } {
  const safeSW = srcW > 0 && Number.isFinite(srcW) ? srcW : 1280;
  const safeSH = srcH > 0 && Number.isFinite(srcH) ? srcH : 720;

  if (preset === 'original') {
    const longest = Math.max(safeSW, safeSH);
    const scale = longest > maxLongEdge ? maxLongEdge / longest : 1;
    return {
      width: toEvenPx(safeSW * scale, 128, 3840),
      height: toEvenPx(safeSH * scale, 128, 3840),
    };
  }

  if (preset === 'custom') {
    return {
      width: toEvenPx(customW, 128, 3840),
      height: toEvenPx(customH, 128, 3840),
    };
  }

  const meta = ASPECT_PRESETS.find((p) => p.id === preset);
  const w = meta?.defaultW ?? 1280;
  const h = meta?.defaultH ?? 720;
  const longest = Math.max(w, h);
  const scale = longest > maxLongEdge ? maxLongEdge / longest : 1;
  return {
    width: toEvenPx(w * scale, 128, 3840),
    height: toEvenPx(h * scale, 128, 3840),
  };
}

function computeCoverCrop(srcW: number, srcH: number, dstW: number, dstH: number) {
  const srcAspect = srcW / srcH;
  const dstAspect = dstW / dstH;
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (srcAspect > dstAspect) {
    sw = srcH * dstAspect;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / dstAspect;
    sy = (srcH - sh) / 2;
  }
  return { sx, sy, sw, sh, dx: 0, dy: 0, dw: dstW, dh: dstH };
}

function computeContainFit(srcW: number, srcH: number, dstW: number, dstH: number) {
  const scale = Math.min(dstW / srcW, dstH / srcH);
  const dw = srcW * scale;
  const dh = srcH * scale;
  const dx = (dstW - dw) / 2;
  const dy = (dstH - dh) / 2;
  return { sx: 0, sy: 0, sw: srcW, sh: srcH, dx, dy, dw, dh };
}

export function computeDrawGeometry(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  mode: FitMode
): DrawGeometry {
  const safeSW = Math.max(1, srcW);
  const safeSH = Math.max(1, srcH);
  const safeDW = Math.max(1, dstW);
  const safeDH = Math.max(1, dstH);

  if (mode === 'cover') {
    return {
      fg: computeCoverCrop(safeSW, safeSH, safeDW, safeDH),
    };
  }

  const fg = computeContainFit(safeSW, safeSH, safeDW, safeDH);
  if (mode === 'blur') {
    return {
      fg,
      bgCover: computeCoverCrop(safeSW, safeSH, safeDW, safeDH),
    };
  }

  return { fg };
}

export function clampTrimRange(
  startSec: number,
  endSec: number,
  durationSec: number,
  minDurationSec = 0.3
): { start: number; end: number } {
  const dur = Math.max(0, Number.isFinite(durationSec) ? durationSec : 0);
  if (dur <= 0) return { start: 0, end: 0 };
  const minGap = Math.min(minDurationSec, dur);
  let s = Math.max(0, Math.min(dur - minGap, Number.isFinite(startSec) ? startSec : 0));
  let e = Math.max(s + minGap, Math.min(dur, Number.isFinite(endSec) ? endSec : dur));
  if (e - s < minGap) {
    s = Math.max(0, e - minGap);
  }
  return {
    start: Number(s.toFixed(2)),
    end: Number(e.toFixed(2)),
  };
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalTenths = Math.round(safe * 10);
  const tenths = totalTenths % 10;
  const totalSecs = Math.floor(totalTenths / 10);
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}.${tenths}`;
  }
  return `${pad(mins)}:${pad(secs)}.${tenths}`;
}

export function formatFileSize(bytes: number): string {
  const safe = Math.max(0, Number.isFinite(bytes) ? bytes : 0);
  if (safe < 1024) return `${Math.round(safe)} B`;
  if (safe < 1024 * 1024) return `${(safe / 1024).toFixed(1)} KB`;
  if (safe < 1024 * 1024 * 1024) return `${(safe / (1024 * 1024)).toFixed(2)} MB`;
  return `${(safe / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function estimateTrimmedBytes(
  originalBytes: number,
  originalDurationSec: number,
  trimmedDurationSec: number
): number {
  if (originalBytes <= 0 || originalDurationSec <= 0 || trimmedDurationSec <= 0) return 0;
  const ratio = Math.min(1.5, trimmedDurationSec / originalDurationSec);
  return Math.round(originalBytes * ratio);
}

const MP4_CANDIDATES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1.4D401F,mp4a.40.2',
  'video/mp4;codecs=h264,aac',
  'video/mp4',
];

const MP4_VIDEO_ONLY_CANDIDATES = [
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4;codecs=avc1.4D401F',
  'video/mp4;codecs=h264',
  'video/mp4',
];

const WEBM_CANDIDATES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
];

const WEBM_VIDEO_ONLY_CANDIDATES = [
  'video/webm;codecs=vp8',
  'video/webm;codecs=vp9',
  'video/webm',
];

export function pickVideoExportMime(
  preferredFormat: VideoOutputFormat,
  isSupported?: (mime: string) => boolean,
  hasAudio = true
): VideoMimeResult {
  const check =
    isSupported ??
    ((mime: string) =>
      typeof MediaRecorder !== 'undefined' &&
      typeof MediaRecorder.isTypeSupported === 'function' &&
      MediaRecorder.isTypeSupported(mime));

  const primaryList =
    preferredFormat === 'mp4'
      ? hasAudio
        ? MP4_CANDIDATES
        : MP4_VIDEO_ONLY_CANDIDATES
      : hasAudio
        ? WEBM_CANDIDATES
        : WEBM_VIDEO_ONLY_CANDIDATES;
  const fallbackList =
    preferredFormat === 'mp4'
      ? hasAudio
        ? WEBM_CANDIDATES
        : WEBM_VIDEO_ONLY_CANDIDATES
      : hasAudio
        ? MP4_CANDIDATES
        : MP4_VIDEO_ONLY_CANDIDATES;
  const fallbackFormat: VideoOutputFormat = preferredFormat === 'mp4' ? 'webm' : 'mp4';

  for (const mime of primaryList) {
    if (check(mime)) {
      return { mimeType: mime, extension: preferredFormat, actualFormat: preferredFormat, isFallback: false };
    }
  }
  for (const mime of fallbackList) {
    if (check(mime)) {
      return { mimeType: mime, extension: fallbackFormat, actualFormat: fallbackFormat, isFallback: true };
    }
  }
  return { mimeType: '', extension: 'webm', actualFormat: 'webm', isFallback: preferredFormat === 'mp4' };
}

export function buildTrimmedFilename(
  originalName: string,
  preset: AspectPresetId,
  extension: 'webm' | 'mp4'
): string {
  const base = originalName
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'video';
  const ratioTag = preset === 'original' ? 'trimmed' : preset.replace(':', 'x');
  return `${base}-${ratioTag}.${extension}`;
}

export function getVideoBitrateBps(width: number, height: number): number {
  const pixels = width * height;
  if (pixels >= 1920 * 1080 * 0.9) return 5_500_000;
  if (pixels >= 1280 * 720 * 0.8) return 3_500_000;
  return 2_200_000;
}
