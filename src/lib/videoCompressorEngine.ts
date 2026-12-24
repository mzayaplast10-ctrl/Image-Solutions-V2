/**
 * 100% Client-Side Light Video Compressor Engine.
 * Uses HTML5 <video> + offscreen <canvas> + captureStream() + MediaRecorder
 * with optional Web Audio track muxing so MP4/WebM/MOV files can be resized
 * and re-encoded for WhatsApp/Email directly inside the browser with zero uploads.
 */

export type VideoPresetId = 'whatsapp' | 'email' | 'balanced' | 'hd' | 'ultra-small' | 'custom';

export interface VideoCompressionPreset {
  id: Exclude<VideoPresetId, 'custom'>;
  maxShortSide: number | null; // null = original
  videoBitrateKbps: number;
  audioBitrateKbps: number;
  fps: number;
}

export interface VideoCompressionOptions {
  preset: VideoPresetId;
  maxShortSide: number | null;
  videoBitrateKbps: number;
  audioBitrateKbps: number;
  fps: number;
  muteAudio: boolean;
  preferMp4: boolean;
}

export interface CompressedVideoResult {
  blob: Blob;
  mimeType: string;
  extension: 'mp4' | 'webm';
  width: number;
  height: number;
  durationSec: number;
  originalBytes: number;
  compressedBytes: number;
  savedPercent: number;
  suggestedFileName: string;
}

export const VIDEO_COMPRESSION_PRESETS: Record<Exclude<VideoPresetId, 'custom'>, VideoCompressionPreset> = {
  'ultra-small': { id: 'ultra-small', maxShortSide: 360, videoBitrateKbps: 450, audioBitrateKbps: 64, fps: 18 },
  whatsapp: { id: 'whatsapp', maxShortSide: 480, videoBitrateKbps: 850, audioBitrateKbps: 96, fps: 24 },
  email: { id: 'email', maxShortSide: 720, videoBitrateKbps: 1500, audioBitrateKbps: 96, fps: 24 },
  balanced: { id: 'balanced', maxShortSide: 720, videoBitrateKbps: 2400, audioBitrateKbps: 128, fps: 30 },
  hd: { id: 'hd', maxShortSide: 1080, videoBitrateKbps: 4000, audioBitrateKbps: 128, fps: 30 },
};

export const DEFAULT_VIDEO_COMPRESSION_OPTIONS: VideoCompressionOptions = {
  preset: 'whatsapp',
  maxShortSide: 480,
  videoBitrateKbps: 850,
  audioBitrateKbps: 96,
  fps: 24,
  muteAudio: false,
  preferMp4: true,
};

/** Compute even-numbered output dimensions preserving aspect ratio without upscaling. */
export function computeScaledVideoDimensions(
  srcWidth: number,
  srcHeight: number,
  maxShortSide: number | null
): { width: number; height: number } {
  const safeW = Math.max(2, Math.round(srcWidth));
  const safeH = Math.max(2, Math.round(srcHeight));
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

  if (!maxShortSide || maxShortSide <= 0) {
    return { width: even(safeW), height: even(safeH) };
  }

  const shortSide = Math.min(safeW, safeH);
  if (shortSide <= maxShortSide) {
    return { width: even(safeW), height: even(safeH) };
  }

  const scale = maxShortSide / shortSide;
  return {
    width: even(safeW * scale),
    height: even(safeH * scale),
  };
}

/** Estimate output size in bytes from duration and bitrates (+3% container overhead). */
export function estimateCompressedVideoBytes(
  durationSec: number,
  videoBitrateKbps: number,
  audioBitrateKbps: number,
  muteAudio: boolean
): number {
  const dur = Math.max(0, durationSec);
  const totalKbps = Math.max(100, videoBitrateKbps) + (muteAudio ? 0 : Math.max(0, audioBitrateKbps));
  return Math.round(((totalKbps * 1000) / 8) * dur * 1.03);
}

/** Pick the best browser-supported MediaRecorder MIME type. */
export function pickSupportedVideoMimeType(preferMp4 = true): {
  mimeType: string;
  extension: 'mp4' | 'webm';
} {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', extension: 'webm' };
  }

  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1.4d002a,mp4a.40.2',
    'video/mp4',
  ];
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];

  const order = preferMp4 ? [...mp4Candidates, ...webmCandidates] : [...webmCandidates, ...mp4Candidates];
  for (const candidate of order) {
    try {
      if (MediaRecorder.isTypeSupported(candidate)) {
        return {
          mimeType: candidate,
          extension: candidate.startsWith('video/mp4') ? 'mp4' : 'webm',
        };
      }
    } catch {
      // ignore unsupported check errors
    }
  }
  return { mimeType: 'video/webm', extension: 'webm' };
}

export function buildCompressedVideoFileName(originalName: string, extension: 'mp4' | 'webm'): string {
  const base = originalName.replace(/\.[^.]+$/, '').replace(/[^\w\u0600-\u06FF-]+/g, '-').replace(/^-+|-+$/g, '') || 'video';
  return `${base}-compressed.${extension}`;
}

/**
 * Compresses a video file locally in real time via <video> + <canvas> + MediaRecorder.
 * Throws cleanly if aborted or if browser lacks MediaRecorder/captureStream support.
 */
export async function compressVideoInBrowser(
  file: File,
  options: VideoCompressionOptions,
  onProgress?: (pct: number, elapsedSec: number, durationSec: number) => void,
  signal?: AbortSignal
): Promise<CompressedVideoResult> {
  if (typeof document === 'undefined' || typeof MediaRecorder === 'undefined') {
    throw new Error('Video compression requires a modern browser supporting MediaRecorder.');
  }

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.src = objectUrl;
  video.playsInline = true;
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';
  video.muted = false;

  let audioCtx: AudioContext | null = null;
  let canvasStream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;

  const cleanup = () => {
    try {
      video.pause();
      video.removeAttribute('src');
      video.load();
    } catch {
      // noop
    }
    canvasStream?.getTracks().forEach((t) => t.stop());
    if (audioCtx && audioCtx.state !== 'closed') {
      void audioCtx.close().catch(() => {});
    }
    URL.revokeObjectURL(objectUrl);
  };

  try {
    await new Promise<void>((resolve, reject) => {
      const onLoaded = () => {
        video.removeEventListener('loadedmetadata', onLoaded);
        video.removeEventListener('error', onErr);
        resolve();
      };
      const onErr = () => {
        video.removeEventListener('loadedmetadata', onLoaded);
        video.removeEventListener('error', onErr);
        reject(new Error('Could not decode video metadata in this browser. Try MP4 (H.264) or WebM.'));
      };
      video.addEventListener('loadedmetadata', onLoaded);
      video.addEventListener('error', onErr);
    });

    const durationSec = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    const { width, height } = computeScaledVideoDimensions(
      video.videoWidth || 1280,
      video.videoHeight || 720,
      options.maxShortSide
    );

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D context unavailable.');

    const fps = Math.max(10, Math.min(60, Math.round(options.fps || 24)));
    canvasStream = canvas.captureStream(fps);

    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    if (!options.muteAudio) {
      try {
        const AudioContextCtor =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioContextCtor) {
          audioCtx = new AudioContextCtor();
          const source = audioCtx.createMediaElementSource(video);
          const dest = audioCtx.createMediaStreamDestination();
          // Keep audio silent to speakers while piping directly into the recorder stream
          source.connect(dest);
          dest.stream.getAudioTracks().forEach((t) => tracks.push(t));
        }
      } catch {
        // Fallback: proceed video-only if audio graph cannot attach
        video.muted = true;
      }
    } else {
      video.muted = true;
    }

    const combinedStream = new MediaStream(tracks);
    const { mimeType, extension } = pickSupportedVideoMimeType(options.preferMp4);
    const recorderOpts: MediaRecorderOptions = {
      mimeType,
      videoBitsPerSecond: Math.max(150_000, Math.round(options.videoBitrateKbps * 1000)),
    };
    if (!options.muteAudio && options.audioBitrateKbps > 0) {
      recorderOpts.audioBitsPerSecond = Math.max(32_000, Math.round(options.audioBitrateKbps * 1000));
    }

    recorder = new MediaRecorder(combinedStream, recorderOpts);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const donePromise = new Promise<Blob>((resolve, reject) => {
      if (!recorder) return reject(new Error('MediaRecorder unavailable'));
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      recorder.onerror = () => reject(new Error('Browser video encoder encountered an error.'));
    });

    if (signal?.aborted) {
      throw new Error('Compression cancelled.');
    }

    const onAbort = () => {
      try {
        video.pause();
        if (recorder && recorder.state !== 'inactive') recorder.stop();
      } catch {
        // noop
      }
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    let rafId = 0;
    const renderFrame = () => {
      ctx.drawImage(video, 0, 0, width, height);
      if (durationSec > 0) {
        const pct = Math.min(99, Math.round((video.currentTime / durationSec) * 100));
        onProgress?.(pct, video.currentTime, durationSec);
      }
      if (!video.paused && !video.ended) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    recorder.start(250);
    video.currentTime = 0;
    if (audioCtx && audioCtx.state === 'suspended') {
      await audioCtx.resume().catch(() => {});
    }
    await video.play();
    rafId = requestAnimationFrame(renderFrame);

    await new Promise<void>((resolve) => {
      const stopNow = () => {
        cancelAnimationFrame(rafId);
        video.removeEventListener('ended', stopNow);
        video.removeEventListener('pause', onPauseCheck);
        resolve();
      };
      const onPauseCheck = () => {
        if (signal?.aborted || video.ended) stopNow();
      };
      video.addEventListener('ended', stopNow, { once: true });
      video.addEventListener('pause', onPauseCheck);
    });

    ctx.drawImage(video, 0, 0, width, height);
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }

    const blob = await donePromise;
    signal?.removeEventListener('abort', onAbort);

    if (signal?.aborted) {
      throw new Error('Compression cancelled.');
    }

    onProgress?.(100, durationSec, durationSec);
    const savedPercent =
      file.size > 0 ? Math.round(((file.size - blob.size) / file.size) * 1000) / 10 : 0;

    return {
      blob,
      mimeType,
      extension,
      width,
      height,
      durationSec,
      originalBytes: file.size,
      compressedBytes: blob.size,
      savedPercent,
      suggestedFileName: buildCompressedVideoFileName(file.name, extension),
    };
  } finally {
    cleanup();
  }
}
