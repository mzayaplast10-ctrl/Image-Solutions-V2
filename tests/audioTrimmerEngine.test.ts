import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyFadeAndGain,
  buildDemoToneChannels,
  clampTrimRange,
  computeWaveformBuckets,
  DEFAULT_AUDIO_TRIM_OPTIONS,
  exportTrimmedPcm,
  formatTimePrecise,
} from '../src/lib/audioTrimmerEngine.ts';

describe('Audio Trimmer & Ringtone Maker Engine', () => {
  it('formats precise timestamps with tenths of a second', () => {
    assert.equal(formatTimePrecise(0), '00:00.0');
    assert.equal(formatTimePrecise(12.34), '00:12.3');
    assert.equal(formatTimePrecise(75.96), '01:16.0');
  });

  it('clamps start and end trim ranges safely within audio duration', () => {
    assert.deepEqual(clampTrimRange(-5, 100, 20), { startSec: 0, endSec: 20 });
    assert.deepEqual(clampTrimRange(12, 12.05, 20, 0.5), { startSec: 12, endSec: 12.5 });
    assert.deepEqual(clampTrimRange(19.9, 25, 20, 0.5), { startSec: 19.5, endSec: 20 });
  });

  it('computes symmetric min/max waveform buckets', () => {
    const empty = computeWaveformBuckets(new Float32Array(0), 20);
    assert.equal(empty.length, 20);

    const wave = new Float32Array(1000);
    for (let i = 0; i < wave.length; i++) {
      wave[i] = Math.sin((i / 100) * Math.PI * 2) * 0.8;
    }
    const buckets = computeWaveformBuckets(wave, 25);
    assert.equal(buckets.length, 25);
    assert.ok(buckets.every((b) => b.max > 0 && b.min < 0 && b.max <= 1 && b.min >= -1));
  });

  it('applies smooth and linear fade-in/fade-out envelopes and volume scaling accurately', () => {
    const sampleRate = 1000;
    const ones = new Float32Array(2000).fill(0.5);
    const [faded] = applyFadeAndGain([ones], sampleRate, {
      fadeInSec: 0.5,
      fadeOutSec: 0.5,
      fadeCurve: 'smooth',
      volumePercent: 100,
    });
    assert.equal(faded[0], 0);
    assert.ok(faded[250] > 0.3 && faded[250] < 0.45, 'Mid fade-in should ramp smoothly');
    assert.ok(Math.abs(faded[1000] - 0.5) < 1e-4, 'Middle region stays at unity gain');
    assert.ok(faded[faded.length - 1] < 0.01, 'End sample fades cleanly to near zero');

    const [louder] = applyFadeAndGain([ones], sampleRate, {
      fadeInSec: 0,
      fadeOutSec: 0,
      fadeCurve: 'linear',
      volumePercent: 150,
    });
    assert.ok(Math.abs(louder[500] - 0.75) < 1e-4);
  });

  it('generates demo audio and exports valid WAV and MP3 trimmed clips', () => {
    const demo = buildDemoToneChannels(4, 22050);
    assert.equal(demo.left.length, 4 * 22050);
    assert.equal(demo.right.length, 4 * 22050);

    const wavRes = exportTrimmedPcm([demo.left, demo.right], demo.sampleRate, 'demo.wav', {
      ...DEFAULT_AUDIO_TRIM_OPTIONS,
      startSec: 0.5,
      endSec: 2.0,
      fadeInSec: 0.2,
      fadeOutSec: 0.3,
      format: 'wav',
      sampleRate: 22050,
    });
    assert.equal(wavRes.extension, 'wav');
    assert.equal(wavRes.mimeType, 'audio/wav');
    assert.equal(String.fromCharCode(...wavRes.bytes.subarray(0, 4)), 'RIFF');
    assert.equal(String.fromCharCode(...wavRes.bytes.subarray(8, 12)), 'WAVE');
    assert.ok(wavRes.durationSec > 1.4 && wavRes.durationSec < 1.6);

    const mp3Res = exportTrimmedPcm([demo.left, demo.right], demo.sampleRate, 'demo.wav', {
      ...DEFAULT_AUDIO_TRIM_OPTIONS,
      startSec: 0,
      endSec: 1.5,
      fadeInSec: 0.1,
      fadeOutSec: 0.2,
      format: 'mp3',
      sampleRate: 22050,
      mp3BitrateKbps: 128,
    });
    assert.equal(mp3Res.extension, 'mp3');
    assert.equal(mp3Res.mimeType, 'audio/mpeg');
    assert.ok(mp3Res.bytes.length > 5000);
  });
});
