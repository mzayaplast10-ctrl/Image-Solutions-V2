import {
  amplitudeToDb,
  computePeakAmplitude,
  encodePcmChannelsToMp3,
  encodePcmChannelsToWav,
  formatAudioDuration,
  sliceAndMixChannels,
  type AudioExportFormat,
  type AudioSampleRate,
  type Mp3BitrateKbps,
} from './videoToAudioEngine.ts';

export type FadeCurve = 'linear' | 'smooth';

export interface AudioTrimOptions {
  startSec: number;
  endSec: number;
  fadeInSec: number;
  fadeOutSec: number;
  fadeCurve: FadeCurve;
  volumePercent: number;
  normalize: boolean;
  mono: boolean;
  format: AudioExportFormat;
  sampleRate: AudioSampleRate;
  mp3BitrateKbps: Mp3BitrateKbps;
}

export const DEFAULT_AUDIO_TRIM_OPTIONS: AudioTrimOptions = {
  startSec: 0,
  endSec: 15,
  fadeInSec: 0.5,
  fadeOutSec: 1.0,
  fadeCurve: 'smooth',
  volumePercent: 100,
  normalize: false,
  mono: false,
  format: 'mp3',
  sampleRate: 44100,
  mp3BitrateKbps: 192,
};

export interface TrimExportResult {
  bytes: Uint8Array;
  mimeType: string;
  extension: AudioExportFormat;
  durationSec: number;
  sampleRate: number;
  channels: number;
  peakDb: number;
  suggestedFileName: string;
}

export interface WaveformBucket {
  min: number;
  max: number;
}

/**
 * Formats seconds cleanly with tenths for precise ringtone cutting (e.g. "01:12.4").
 */
export function formatTimePrecise(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00.0';
  const tenths = Math.round(seconds * 10);
  const wholeSec = Math.floor(tenths / 10);
  const frac = tenths % 10;
  return `${formatAudioDuration(wholeSec)}.${frac}`;
}

/**
 * Clamps start/end range safely inside [0, totalDuration] with a minimum clip length.
 */
export function clampTrimRange(
  startSec: number,
  endSec: number,
  totalDurationSec: number,
  minClipSec = 0.2
): { startSec: number; endSec: number } {
  const safeTotal = Math.max(minClipSec, Number.isFinite(totalDurationSec) ? totalDurationSec : minClipSec);
  const rawStart = Number.isFinite(startSec) ? startSec : 0;
  const rawEnd = Number.isFinite(endSec) ? endSec : safeTotal;
  const start = Math.max(0, Math.min(safeTotal - minClipSec, rawStart));
  const end = Math.max(start + minClipSec, Math.min(safeTotal, rawEnd));
  return {
    startSec: Math.round(start * 100) / 100,
    endSec: Math.round(end * 100) / 100,
  };
}

/**
 * Computes symmetric min/max waveform buckets for crisp high-resolution canvas rendering.
 */
export function computeWaveformBuckets(samples: Float32Array, bucketCount = 160): WaveformBucket[] {
  const count = Math.max(8, Math.min(512, Math.floor(bucketCount)));
  if (samples.length === 0) {
    return Array.from({ length: count }, () => ({ min: -0.02, max: 0.02 }));
  }

  const buckets: WaveformBucket[] = [];
  const step = samples.length / count;
  for (let b = 0; b < count; b++) {
    const start = Math.floor(b * step);
    const end = Math.max(start + 1, Math.min(samples.length, Math.floor((b + 1) * step)));
    const stride = Math.max(1, Math.floor((end - start) / 128));
    let min = 0;
    let max = 0;
    for (let i = start; i < end; i += stride) {
      const v = samples[i];
      if (v < min) min = v;
      if (v > max) max = v;
    }
    buckets.push({
      min: Math.max(-1, Math.min(-0.02, min)),
      max: Math.max(0.02, Math.min(1, max)),
    });
  }
  return buckets;
}

/**
 * Applies fade-in, fade-out, and linear volume gain in-place on cloned PCM channels.
 */
export function applyFadeAndGain(
  channels: Float32Array[],
  sampleRate: number,
  opts: { fadeInSec: number; fadeOutSec: number; fadeCurve: FadeCurve; volumePercent: number }
): Float32Array[] {
  const frameCount = channels[0]?.length ?? 0;
  if (frameCount === 0) return channels.map((c) => new Float32Array(c));

  const clipDuration = frameCount / sampleRate;
  const maxFadeEach = clipDuration / 2;
  const fadeInSamples = Math.min(
    Math.floor(frameCount / 2),
    Math.max(0, Math.round(Math.min(opts.fadeInSec, maxFadeEach) * sampleRate))
  );
  const fadeOutSamples = Math.min(
    Math.floor(frameCount / 2),
    Math.max(0, Math.round(Math.min(opts.fadeOutSec, maxFadeEach) * sampleRate))
  );
  const volumeGain = Math.max(0, Math.min(3, opts.volumePercent / 100));

  const curveFactor = (t: number) => {
    const clamped = Math.max(0, Math.min(1, t));
    if (opts.fadeCurve === 'smooth') {
      return Math.sin((clamped * Math.PI) / 2);
    }
    return clamped;
  };

  return channels.map((source) => {
    const out = new Float32Array(source.length);
    for (let i = 0; i < source.length; i++) {
      let g = volumeGain;
      if (fadeInSamples > 0 && i < fadeInSamples) {
        g *= curveFactor(i / fadeInSamples);
      }
      if (fadeOutSamples > 0 && i >= source.length - fadeOutSamples) {
        const remaining = source.length - 1 - i;
        g *= curveFactor(remaining / fadeOutSamples);
      }
      const val = source[i] * g;
      out[i] = val > 1 ? 1 : val < -1 ? -1 : val;
    }
    return out;
  });
}

/**
 * Generates a pleasant synthetic stereo demo chime loop (zero external files required).
 */
export function buildDemoToneChannels(durationSec = 20, sampleRate = 44100): {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  durationSec: number;
} {
  const length = Math.round(durationSec * sampleRate);
  const left = new Float32Array(length);
  const right = new Float32Array(length);

  // Pentatonic melody frequencies (Hz)
  const notes = [261.63, 329.63, 392.0, 493.88, 523.25, 493.88, 392.0, 329.63];
  const noteDur = 0.625;

  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const noteIdx = Math.floor(t / noteDur) % notes.length;
    const localT = t % noteDur;
    const freq = notes[noteIdx];
    const env = Math.min(1, localT / 0.02) * Math.exp(-localT * 3.8);
    const pad = 0.14 * Math.sin(2 * Math.PI * (freq / 2) * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 0.25 * t));
    const leadL = 0.42 * env * Math.sin(2 * Math.PI * freq * t);
    const leadR = 0.42 * env * Math.sin(2 * Math.PI * (freq * 1.003) * t);
    const chime = 0.16 * env * Math.sin(2 * Math.PI * (freq * 2) * t);
    left[i] = Math.max(-0.95, Math.min(0.95, leadL + pad + chime * 0.7));
    right[i] = Math.max(-0.95, Math.min(0.95, leadR + pad + chime));
  }

  return { left, right, sampleRate, durationSec };
}

/**
 * Exports trimmed PCM channels with fade envelopes to MP3 or WAV bytes.
 */
export function exportTrimmedPcm(
  rawChannels: Float32Array[],
  sampleRate: number,
  sourceFileName: string,
  opts: AudioTrimOptions,
  onProgress?: (ratio: number) => void
): TrimExportResult {
  const sliced = sliceAndMixChannels(rawChannels, sampleRate, {
    startSec: opts.startSec,
    endSec: opts.endSec,
    mono: opts.mono,
  });

  if ((sliced[0]?.length ?? 0) === 0) {
    throw new Error('Selected time range is empty.');
  }

  const processed = applyFadeAndGain(sliced, sampleRate, {
    fadeInSec: opts.fadeInSec,
    fadeOutSec: opts.fadeOutSec,
    fadeCurve: opts.fadeCurve,
    volumePercent: opts.volumePercent,
  });

  const peakAmp = computePeakAmplitude(processed);
  let bytes: Uint8Array;
  let mimeType: string;

  if (opts.format === 'wav') {
    bytes = encodePcmChannelsToWav(processed, sampleRate, opts.normalize);
    mimeType = 'audio/wav';
    onProgress?.(1);
  } else {
    bytes = encodePcmChannelsToMp3(processed, sampleRate, opts.mp3BitrateKbps, opts.normalize, onProgress);
    mimeType = 'audio/mpeg';
  }

  const stem = sourceFileName.replace(/\.[^/.]+$/, '').replace(/[^\w\u0600-\u06FF-]+/g, '_') || 'ringtone';
  return {
    bytes,
    mimeType,
    extension: opts.format,
    durationSec: processed[0].length / sampleRate,
    sampleRate,
    channels: processed.length,
    peakDb: amplitudeToDb(peakAmp),
    suggestedFileName: `${stem}-trimmed.${opts.format}`,
  };
}
