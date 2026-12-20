import { Mp3Encoder } from '@breezystack/lamejs';

export type AudioExportFormat = 'mp3' | 'wav';
export type AudioSampleRate = 48000 | 44100 | 22050 | 16000;
export type Mp3BitrateKbps = 64 | 96 | 128 | 192 | 256 | 320;

export interface AudioExtractOptions {
  format: AudioExportFormat;
  sampleRate: AudioSampleRate;
  mp3BitrateKbps: Mp3BitrateKbps;
  mono: boolean;
  normalize: boolean;
  startSec?: number;
  endSec?: number;
  onProgress?: (percent: number, stage: 'decoding' | 'resampling' | 'encoding' | 'done') => void;
}

export interface ExtractedAudioResult {
  bytes: Uint8Array;
  mimeType: string;
  extension: AudioExportFormat;
  durationSec: number;
  sampleRate: number;
  channels: number;
  peakDb: number;
  suggestedFileName: string;
}

function clampSample(sample: number): number {
  if (!Number.isFinite(sample)) return 0;
  return Math.max(-1, Math.min(1, sample));
}

export function computePeakAmplitude(channels: Float32Array[]): number {
  let peak = 0;
  for (const ch of channels) {
    for (let i = 0; i < ch.length; i++) {
      const abs = Math.abs(ch[i]);
      if (abs > peak) peak = abs;
    }
  }
  return peak;
}

export function computeNormalizationGain(channels: Float32Array[], targetPeak = 0.95): number {
  const peak = computePeakAmplitude(channels);
  if (peak < 1e-6) return 1;
  return Math.min(8, targetPeak / peak);
}

export function amplitudeToDb(amp: number): number {
  if (amp <= 1e-6) return -96;
  return Math.round(20 * Math.log10(amp) * 10) / 10;
}

export function sliceAndMixChannels(
  channels: Float32Array[],
  sampleRate: number,
  opts: { startSec?: number; endSec?: number; mono?: boolean } = {}
): Float32Array[] {
  if (channels.length === 0) return [new Float32Array(0)];
  const totalLen = channels[0].length;
  const startIdx = Math.max(0, Math.min(totalLen, Math.round((opts.startSec ?? 0) * sampleRate)));
  const rawEndIdx =
    typeof opts.endSec === 'number' && Number.isFinite(opts.endSec) && opts.endSec > 0
      ? Math.round(opts.endSec * sampleRate)
      : totalLen;
  const endIdx = Math.max(startIdx, Math.min(totalLen, rawEndIdx));
  const outLen = Math.max(0, endIdx - startIdx);

  if (opts.mono && channels.length > 1) {
    const mixed = new Float32Array(outLen);
    const inv = 1 / channels.length;
    for (let i = 0; i < outLen; i++) {
      let sum = 0;
      for (let c = 0; c < channels.length; c++) {
        sum += channels[c][startIdx + i] ?? 0;
      }
      mixed[i] = sum * inv;
    }
    return [mixed];
  }

  // Keep up to stereo (2 channels) for broad WAV/MP3 compatibility
  const keepCount = Math.min(2, channels.length);
  const out: Float32Array[] = [];
  for (let c = 0; c < keepCount; c++) {
    out.push(channels[c].slice(startIdx, endIdx));
  }
  return out;
}

function floatToInt16Pcm(input: Float32Array, gain: number): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const s = clampSample(input[i] * gain);
    out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
  }
  return out;
}

/**
 * Pure TypeScript 16-bit PCM RIFF/WAVE encoder (zero DOM dependency).
 */
export function encodePcmChannelsToWav(
  channels: Float32Array[],
  sampleRate: number,
  normalize = false
): Uint8Array {
  const numChannels = Math.max(1, Math.min(2, channels.length));
  const frameCount = channels[0]?.length ?? 0;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = frameCount * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format = 1
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);

  const activeChannels = channels.slice(0, numChannels);
  const gain = normalize ? computeNormalizationGain(activeChannels) : 1;

  let offset = 44;
  for (let i = 0; i < frameCount; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = clampSample((activeChannels[c][i] ?? 0) * gain);
      const pcm = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
      view.setInt16(offset, pcm, true);
      offset += 2;
    }
  }

  return new Uint8Array(buffer);
}

/**
 * Pure JS/ESM MP3 encoder powered by @breezystack/lamejs (works locally without WASM/CDN).
 */
export function encodePcmChannelsToMp3(
  channels: Float32Array[],
  sampleRate: number,
  bitrateKbps: Mp3BitrateKbps = 128,
  normalize = false,
  onProgress?: (ratio: number) => void
): Uint8Array {
  const numChannels = Math.max(1, Math.min(2, channels.length));
  const activeChannels = channels.slice(0, numChannels);
  const gain = normalize ? computeNormalizationGain(activeChannels) : 1;

  const leftPcm = floatToInt16Pcm(activeChannels[0] ?? new Float32Array(0), gain);
  const rightPcm = numChannels === 2 ? floatToInt16Pcm(activeChannels[1], gain) : undefined;

  const encoder = new Mp3Encoder(numChannels, sampleRate, bitrateKbps);
  const frameSize = 1152;
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  for (let i = 0; i < leftPcm.length; i += frameSize) {
    const end = Math.min(i + frameSize, leftPcm.length);
    const leftChunk = leftPcm.subarray(i, end);
    const encoded = rightPcm
      ? encoder.encodeBuffer(leftChunk, rightPcm.subarray(i, end))
      : encoder.encodeBuffer(leftChunk);
    if (encoded.length > 0) {
      const copy = new Uint8Array(encoded);
      chunks.push(copy);
      totalBytes += copy.length;
    }
    if (onProgress && leftPcm.length > 0 && (i / frameSize) % 40 === 0) {
      onProgress(Math.min(0.98, end / leftPcm.length));
    }
  }

  const tail = encoder.flush();
  if (tail.length > 0) {
    const copy = new Uint8Array(tail);
    chunks.push(copy);
    totalBytes += copy.length;
  }

  const out = new Uint8Array(totalBytes);
  let cursor = 0;
  for (const chunk of chunks) {
    out.set(chunk, cursor);
    cursor += chunk.length;
  }
  onProgress?.(1);
  return out;
}

export function formatAudioDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const totalSec = Math.floor(seconds);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function estimateAudioSizeBytes(
  durationSec: number,
  format: AudioExportFormat,
  sampleRate: number,
  channels: number,
  mp3BitrateKbps: Mp3BitrateKbps
): number {
  const safeDur = Math.max(0, Number.isFinite(durationSec) ? durationSec : 0);
  if (format === 'wav') {
    return Math.round(44 + safeDur * sampleRate * channels * 2);
  }
  return Math.round((safeDur * mp3BitrateKbps * 1000) / 8);
}

async function decodeFileToAudioBuffer(file: File): Promise<AudioBuffer> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('المتصفح الحالي لا يدعم Web Audio API لفك ترميز الصوت.');
  }
  const ctx = new AudioCtx();
  try {
    return await ctx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    await ctx.close().catch(() => {});
  }
}

async function resampleAudioBuffer(
  source: AudioBuffer,
  targetRate: number,
  targetChannels: number
): Promise<AudioBuffer> {
  if (source.sampleRate === targetRate && source.numberOfChannels === targetChannels) {
    return source;
  }
  const targetLength = Math.max(1, Math.ceil(source.duration * targetRate));
  const offline = new OfflineAudioContext(targetChannels, targetLength, targetRate);
  const srcNode = offline.createBufferSource();
  srcNode.buffer = source;
  srcNode.connect(offline.destination);
  srcNode.start(0);
  return offline.startRendering();
}

export async function inspectMediaAudioTrack(file: File): Promise<{
  durationSec: number;
  sampleRate: number;
  channels: number;
  peakDb: number;
  waveformPeaks: number[];
}> {
  const decoded = await decodeFileToAudioBuffer(file);
  const ch0 = decoded.getChannelData(0);
  const peakAmp = computePeakAmplitude([ch0]);
  const buckets = 96;
  const step = Math.max(1, Math.floor(ch0.length / buckets));
  const waveformPeaks: number[] = [];
  for (let b = 0; b < buckets; b++) {
    let maxVal = 0;
    const start = b * step;
    const end = Math.min(ch0.length, start + step);
    for (let i = start; i < end; i += Math.max(1, Math.floor((end - start) / 64))) {
      const a = Math.abs(ch0[i]);
      if (a > maxVal) maxVal = a;
    }
    waveformPeaks.push(Math.max(0.05, Math.min(1, maxVal)));
  }

  return {
    durationSec: decoded.duration,
    sampleRate: decoded.sampleRate,
    channels: decoded.numberOfChannels,
    peakDb: amplitudeToDb(peakAmp),
    waveformPeaks,
  };
}

export async function extractAudioFromMediaFile(
  file: File,
  opts: AudioExtractOptions
): Promise<ExtractedAudioResult> {
  opts.onProgress?.(10, 'decoding');
  const decoded = await decodeFileToAudioBuffer(file);
  const outChannels = opts.mono ? 1 : Math.min(2, decoded.numberOfChannels);

  opts.onProgress?.(35, 'resampling');
  const resampled = await resampleAudioBuffer(decoded, opts.sampleRate, outChannels);

  const rawChannels: Float32Array[] = [];
  for (let c = 0; c < resampled.numberOfChannels; c++) {
    rawChannels.push(resampled.getChannelData(c));
  }

  const trimmed = sliceAndMixChannels(rawChannels, opts.sampleRate, {
    startSec: opts.startSec,
    endSec: opts.endSec,
    mono: opts.mono,
  });

  if ((trimmed[0]?.length ?? 0) === 0) {
    throw new Error('النطاق الزمني المحدد فارغ — تأكد من أن وقت البداية أقل من وقت النهاية.');
  }

  const peakAmp = computePeakAmplitude(trimmed);
  opts.onProgress?.(55, 'encoding');

  let bytes: Uint8Array;
  let mimeType: string;
  if (opts.format === 'wav') {
    bytes = encodePcmChannelsToWav(trimmed, opts.sampleRate, opts.normalize);
    mimeType = 'audio/wav';
    opts.onProgress?.(100, 'done');
  } else {
    bytes = encodePcmChannelsToMp3(trimmed, opts.sampleRate, opts.mp3BitrateKbps, opts.normalize, (ratio) => {
      opts.onProgress?.(55 + Math.round(ratio * 44), ratio >= 1 ? 'done' : 'encoding');
    });
    mimeType = 'audio/mpeg';
  }

  const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[^\w\u0600-\u06FF-]+/g, '_') || 'extracted_audio';
  return {
    bytes,
    mimeType,
    extension: opts.format,
    durationSec: trimmed[0].length / opts.sampleRate,
    sampleRate: opts.sampleRate,
    channels: trimmed.length,
    peakDb: amplitudeToDb(peakAmp),
    suggestedFileName: `${baseName}.${opts.format}`,
  };
}
