import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNormalizationGain,
  computePeakAmplitude,
  encodePcmChannelsToMp3,
  encodePcmChannelsToWav,
  estimateAudioSizeBytes,
  formatAudioDuration,
  sliceAndMixChannels,
} from '../src/lib/videoToAudioEngine.ts';
import {
  buildSampleJwt,
  encodeUtf8ToBase64Url,
  inspectJwtToken,
  parseUrlDetails,
  rebuildUrlWithParams,
  SAMPLE_URL_WITH_UTM,
  stripAllUtmParams,
} from '../src/lib/urlJwtInspectorEngine.ts';

describe('Video to Audio Extractor Engine', () => {
  it('slices, mono-downmixes, and encodes valid 16-bit PCM WAV headers', () => {
    const sampleRate = 44100;
    const len = sampleRate; // 1 second
    const left = new Float32Array(len);
    const right = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      left[i] = 0.25 * Math.sin((2 * Math.PI * 440 * i) / sampleRate);
      right[i] = 0.25 * Math.sin((2 * Math.PI * 440 * i) / sampleRate);
    }

    const trimmedMono = sliceAndMixChannels([left, right], sampleRate, {
      startSec: 0.2,
      endSec: 0.7,
      mono: true,
    });
    assert.equal(trimmedMono.length, 1);
    assert.equal(trimmedMono[0].length, 22050);

    const wav = encodePcmChannelsToWav(trimmedMono, sampleRate, true);
    assert.equal(new TextDecoder().decode(wav.slice(0, 4)), 'RIFF');
    assert.equal(new TextDecoder().decode(wav.slice(8, 12)), 'WAVE');
    assert.equal(wav.length, 44 + 22050 * 2);

    const peak = computePeakAmplitude(trimmedMono);
    assert.ok(Math.abs(peak - 0.25) < 0.01);
    const gain = computeNormalizationGain(trimmedMono, 0.95);
    assert.ok(gain > 3.5 && gain < 4.0);
  });

  it('encodes PCM audio into valid MP3 bytes locally via @breezystack/lamejs', () => {
    const sampleRate = 44100;
    const len = sampleRate / 2; // 0.5 sec
    const ch = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      ch[i] = 0.5 * Math.sin((2 * Math.PI * 440 * i) / sampleRate);
    }

    const mp3 = encodePcmChannelsToMp3([ch], sampleRate, 128, false);
    assert.ok(mp3.length > 2000, `Expected non-empty MP3 output, got ${mp3.length} bytes`);
    // Valid MPEG frame sync bits: first byte 0xFF and top 3 bits of second byte set (0xE0)
    assert.equal(mp3[0], 0xff);
    assert.ok((mp3[1] & 0xe0) === 0xe0);

    assert.equal(formatAudioDuration(3661), '1:01:01');
    assert.equal(formatAudioDuration(65), '01:05');
    assert.ok(estimateAudioSizeBytes(10, 'wav', 44100, 2, 128) > estimateAudioSizeBytes(10, 'mp3', 44100, 2, 128));
  });
});

describe('URL/UTM Inspector & JWT Decoder Engine', () => {
  it('parses URLs, highlights UTM params, edits/rebuilds, and strips UTM cleanly', () => {
    const parsed = parseUrlDetails(SAMPLE_URL_WITH_UTM);
    assert.equal(parsed.valid, true);
    assert.equal(parsed.protocol, 'https');
    assert.equal(parsed.hostname, 'example.com');
    assert.equal(parsed.hash, 'pricing');
    assert.equal(parsed.utmParams.length, 4);
    assert.equal(parsed.params.length, 6);

    const stripped = stripAllUtmParams(parsed.params);
    assert.equal(stripped.length, 2);
    const rebuilt = rebuildUrlWithParams(parsed, stripped, 'docs');
    assert.ok(rebuilt.includes('ref=studio'));
    assert.ok(rebuilt.includes('lang=ar'));
    assert.ok(!rebuilt.includes('utm_source'));
    assert.ok(rebuilt.endsWith('#docs'));

    const unsafe = parseUrlDetails('javascript:alert(1)');
    assert.equal(unsafe.valid, true);
    assert.equal(unsafe.isUnsafeProtocol, true);
  });

  it('decodes JWT headers/payloads (including Arabic UTF-8), timestamps, expiry, and alg:none warnings', () => {
    const now = 1766000000;
    const sample = buildSampleJwt(now);
    const info = inspectJwtToken(`Bearer ${sample}`, now);
    assert.equal(info.valid, true);
    assert.equal(info.algorithm, 'HS256');
    assert.equal(info.expiryStatus, 'valid');
    assert.equal(info.secondsUntilExp, 7200);
    assert.equal(info.isUnsignedWarning, false);
    assert.equal(info.timestamps.length, 2);

    const expired = inspectJwtToken(sample, now + 9000);
    assert.equal(expired.expiryStatus, 'expired');

    const arHeader = encodeUtf8ToBase64Url(JSON.stringify({ alg: 'none', typ: 'JWT' }));
    const arPayload = encodeUtf8ToBase64Url(JSON.stringify({ name: 'أحمد منصور', nbf: now + 500, exp: now + 5000 }));
    const unsigned = inspectJwtToken(`${arHeader}.${arPayload}.`, now);
    assert.equal(unsigned.valid, true);
    assert.equal(unsigned.isUnsignedWarning, true);
    assert.equal(unsigned.expiryStatus, 'not-yet-valid');
    assert.equal(unsigned.payload?.name, 'أحمد منصور');
    assert.ok(unsigned.warnings.includes('alg_none'));
    assert.ok(unsigned.warnings.includes('missing_signature'));

    assert.equal(inspectJwtToken('not-a-jwt').error, 'invalid_format');
  });
});
