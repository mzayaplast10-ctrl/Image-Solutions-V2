export type CaptureSurface = 'monitor' | 'window' | 'browser';
export type PipPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
export type PipSize = 'sm' | 'md' | 'lg';
export type PipShape = 'circle' | 'rounded' | 'rect';
export type OutputFormat = 'webm' | 'mp4';
export type VideoQuality = '720p' | '1080p' | 'source';
export type FrameRateOption = 24 | 30 | 60;
export type CountdownOption = 0 | 3 | 5;
export type RecorderStatus =
  | 'idle'
  | 'preparing'
  | 'countdown'
  | 'recording'
  | 'paused'
  | 'stopped';

export interface PipRect {
  x: number;
  y: number;
  w: number;
  h: number;
  radius: number;
}

export interface MimePickResult {
  mimeType: string;
  extension: 'webm' | 'mp4';
  actualFormat: OutputFormat;
  isFallback: boolean;
}

export interface RecordingClip {
  id: string;
  url: string;
  blob: Blob;
  filename: string;
  mimeType: string;
  extension: 'webm' | 'mp4';
  actualFormat: OutputFormat;
  durationSec: number;
  sizeBytes: number;
  width: number;
  height: number;
  createdAt: number;
}

export const PIP_SIZE_RATIO: Record<PipSize, number> = {
  sm: 0.16,
  md: 0.22,
  lg: 0.29,
};

export const QUALITY_TARGET_HEIGHT: Record<Exclude<VideoQuality, 'source'>, number> = {
  '720p': 720,
  '1080p': 1080,
};

export function toEvenDimension(value: number, min = 2): number {
  const safe = Math.max(min, Math.round(Number.isFinite(value) ? value : min));
  return safe % 2 === 0 ? safe : safe - 1;
}

export function computeCanvasDimensions(
  srcW: number,
  srcH: number,
  quality: VideoQuality
): { width: number; height: number } {
  const rawW = srcW > 0 && Number.isFinite(srcW) ? srcW : 1280;
  const rawH = srcH > 0 && Number.isFinite(srcH) ? srcH : 720;

  if (quality === 'source') {
    return {
      width: toEvenDimension(rawW, 320),
      height: toEvenDimension(rawH, 180),
    };
  }

  const targetH = QUALITY_TARGET_HEIGHT[quality];
  if (rawH <= targetH) {
    return {
      width: toEvenDimension(rawW, 320),
      height: toEvenDimension(rawH, 180),
    };
  }

  const scale = targetH / rawH;
  return {
    width: toEvenDimension(rawW * scale, 320),
    height: toEvenDimension(targetH, 180),
  };
}

export function computePipRect(
  canvasW: number,
  canvasH: number,
  camW: number,
  camH: number,
  position: PipPosition,
  size: PipSize,
  shape: PipShape,
  marginRatio = 0.03
): PipRect {
  const safeCW = Math.max(100, canvasW);
  const safeCH = Math.max(100, canvasH);
  const margin = Math.round(Math.min(safeCW, safeCH) * Math.max(0.01, Math.min(0.08, marginRatio)));
  const ratio = PIP_SIZE_RATIO[size] ?? PIP_SIZE_RATIO.md;

  if (shape === 'circle') {
    const diameter = Math.max(64, Math.round(Math.min(safeCW, safeCH) * (ratio * 1.15)));
    const x = position.endsWith('right') ? safeCW - diameter - margin : margin;
    const y = position.startsWith('bottom') ? safeCH - diameter - margin : margin;
    return { x, y, w: diameter, h: diameter, radius: diameter / 2 };
  }

  const aspect = camW > 0 && camH > 0 ? camW / camH : 16 / 9;
  const w = Math.max(80, Math.round(safeCW * ratio));
  const h = Math.max(60, Math.round(w / Math.max(0.6, Math.min(2.4, aspect))));
  const clampedH = Math.min(h, Math.round(safeCH * 0.45));
  const x = position.endsWith('right') ? safeCW - w - margin : margin;
  const y = position.startsWith('bottom') ? safeCH - clampedH - margin : margin;
  const radius = shape === 'rounded' ? Math.round(Math.min(w, clampedH) * 0.1) : 0;

  return { x, y, w, h: clampedH, radius };
}

const MP4_MIME_CANDIDATES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1.4D401F,mp4a.40.2',
  'video/mp4;codecs=h264,aac',
  'video/mp4',
];

const WEBM_MIME_CANDIDATES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
];

export function pickSupportedMimeType(
  preferredFormat: OutputFormat,
  isSupported?: (mime: string) => boolean
): MimePickResult {
  const check =
    isSupported ??
    ((mime: string) =>
      typeof MediaRecorder !== 'undefined' &&
      typeof MediaRecorder.isTypeSupported === 'function' &&
      MediaRecorder.isTypeSupported(mime));

  if (preferredFormat === 'mp4') {
    for (const mime of MP4_MIME_CANDIDATES) {
      if (check(mime)) {
        return { mimeType: mime, extension: 'mp4', actualFormat: 'mp4', isFallback: false };
      }
    }
    for (const mime of WEBM_MIME_CANDIDATES) {
      if (check(mime)) {
        return { mimeType: mime, extension: 'webm', actualFormat: 'webm', isFallback: true };
      }
    }
    return { mimeType: '', extension: 'webm', actualFormat: 'webm', isFallback: true };
  }

  for (const mime of WEBM_MIME_CANDIDATES) {
    if (check(mime)) {
      return { mimeType: mime, extension: 'webm', actualFormat: 'webm', isFallback: false };
    }
  }
  for (const mime of MP4_MIME_CANDIDATES) {
    if (check(mime)) {
      return { mimeType: mime, extension: 'mp4', actualFormat: 'mp4', isFallback: true };
    }
  }
  return { mimeType: '', extension: 'webm', actualFormat: 'webm', isFallback: false };
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatFileSize(bytes: number): string {
  const safe = Math.max(0, Number.isFinite(bytes) ? bytes : 0);
  if (safe < 1024) return `${Math.round(safe)} B`;
  if (safe < 1024 * 1024) return `${(safe / 1024).toFixed(1)} KB`;
  if (safe < 1024 * 1024 * 1024) return `${(safe / (1024 * 1024)).toFixed(2)} MB`;
  return `${(safe / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function buildRecordingFilename(
  extension: 'webm' | 'mp4',
  date: Date = new Date(),
  prefix = 'image-solutions-recording'
): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join('-');
  const time = [pad(date.getHours()), pad(date.getMinutes()), pad(date.getSeconds())].join('-');
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'recording';
  return `${safePrefix}-${stamp}_${time}.${extension}`;
}

export function buildDisplayMediaConstraints(
  surface: CaptureSurface,
  includeSystemAudio: boolean,
  quality: VideoQuality,
  fps: FrameRateOption
): DisplayMediaStreamOptions & {
  preferCurrentTab?: boolean;
  selfBrowserSurface?: 'include' | 'exclude';
  systemAudio?: 'include' | 'exclude';
} {
  const videoConstraints: MediaTrackConstraints & { displaySurface?: CaptureSurface } = {
    displaySurface: surface,
    frameRate: { ideal: fps, max: 60 },
  };
  if (quality === '720p') {
    videoConstraints.height = { ideal: 720, max: 720 };
  } else if (quality === '1080p') {
    videoConstraints.height = { ideal: 1080, max: 1080 };
  }

  return {
    video: videoConstraints,
    audio: includeSystemAudio
      ? {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        }
      : false,
    preferCurrentTab: false,
    selfBrowserSurface: 'exclude',
    systemAudio: includeSystemAudio ? 'include' : 'exclude',
  };
}

export function getRecommendedBitrateBps(quality: VideoQuality, fps: FrameRateOption): number {
  const base = quality === '720p' ? 3_000_000 : quality === '1080p' ? 5_500_000 : 6_500_000;
  if (fps === 60) return Math.round(base * 1.35);
  if (fps === 24) return Math.round(base * 0.85);
  return base;
}

export function resolveAudioMixMode(
  hasSystemAudio: boolean,
  hasMicAudio: boolean
): 'none' | 'direct-system' | 'direct-mic' | 'mix-both' {
  if (hasSystemAudio && hasMicAudio) return 'mix-both';
  if (hasSystemAudio) return 'direct-system';
  if (hasMicAudio) return 'direct-mic';
  return 'none';
}

export function isScreenCaptureSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices !== 'undefined' &&
    typeof navigator.mediaDevices.getDisplayMedia === 'function' &&
    typeof MediaRecorder !== 'undefined'
  );
}
