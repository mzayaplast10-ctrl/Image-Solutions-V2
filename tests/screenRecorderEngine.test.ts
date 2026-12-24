import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDisplayMediaConstraints,
  buildRecordingFilename,
  computeCanvasDimensions,
  computePipRect,
  formatDuration,
  formatFileSize,
  getRecommendedBitrateBps,
  pickSupportedMimeType,
  resolveAudioMixMode,
  toEvenDimension,
} from '../src/lib/screenRecorderEngine.ts';

describe('Screen, Audio & Webcam Recorder Engine', () => {
  it('computes even canvas dimensions preserving aspect ratio', () => {
    assert.equal(toEvenDimension(1281), 1280);
    assert.equal(toEvenDimension(720), 720);
    const scaled = computeCanvasDimensions(1920, 1080, '720p');
    assert.equal(scaled.height, 720);
    assert.equal(scaled.width, 1280);
    assert.equal(scaled.width % 2, 0);
    assert.equal(scaled.height % 2, 0);

    const noUpscale = computeCanvasDimensions(1280, 720, '1080p');
    assert.deepEqual(noUpscale, { width: 1280, height: 720 });

    const source = computeCanvasDimensions(1441, 901, 'source');
    assert.equal(source.width % 2, 0);
    assert.equal(source.height % 2, 0);
  });

  it('computes webcam PiP rectangles for all corners and shapes', () => {
    const br = computePipRect(1280, 720, 1280, 720, 'bottom-right', 'md', 'rounded');
    assert.ok(br.x > 640);
    assert.ok(br.y > 360);
    assert.ok(br.radius > 0);

    const tl = computePipRect(1280, 720, 640, 480, 'top-left', 'sm', 'circle');
    assert.equal(tl.w, tl.h);
    assert.equal(tl.radius, tl.w / 2);
    assert.ok(tl.x < 100 && tl.y < 100);

    const lg = computePipRect(1280, 720, 1280, 720, 'bottom-left', 'lg', 'rect');
    assert.equal(lg.radius, 0);
    assert.ok(lg.w > br.w);
  });

  it('selects supported MIME types with clean MP4 fallback to WebM', () => {
    const mp4Native = pickSupportedMimeType('mp4', (m) => m === 'video/mp4;codecs=avc1.42E01E,mp4a.40.2');
    assert.equal(mp4Native.extension, 'mp4');
    assert.equal(mp4Native.isFallback, false);

    const mp4Fallback = pickSupportedMimeType('mp4', (m) => m === 'video/webm;codecs=vp9,opus');
    assert.equal(mp4Fallback.extension, 'webm');
    assert.equal(mp4Fallback.isFallback, true);

    const webmOk = pickSupportedMimeType('webm', (m) => m.includes('vp8'));
    assert.equal(webmOk.extension, 'webm');
    assert.equal(webmOk.isFallback, false);
  });

  it('formats durations, file sizes, filenames, constraints, and audio mix mode', () => {
    assert.equal(formatDuration(0), '00:00');
    assert.equal(formatDuration(65), '01:05');
    assert.equal(formatDuration(3661), '01:01:01');

    assert.equal(formatFileSize(512), '512 B');
    assert.equal(formatFileSize(2048), '2.0 KB');
    assert.equal(formatFileSize(5 * 1024 * 1024), '5.00 MB');

    const dt = new Date(2026, 11, 24, 9, 5, 7);
    assert.equal(
      buildRecordingFilename('webm', dt),
      'image-solutions-recording-2026-12-24_09-05-07.webm'
    );

    const constraints = buildDisplayMediaConstraints('browser', true, '1080p', 30);
    assert.equal((constraints.video as MediaTrackConstraints & { displaySurface?: string }).displaySurface, 'browser');
    assert.equal(constraints.systemAudio, 'include');

    assert.equal(resolveAudioMixMode(false, false), 'none');
    assert.equal(resolveAudioMixMode(true, false), 'direct-system');
    assert.equal(resolveAudioMixMode(false, true), 'direct-mic');
    assert.equal(resolveAudioMixMode(true, true), 'mix-both');

    assert.ok(getRecommendedBitrateBps('1080p', 60) > getRecommendedBitrateBps('1080p', 30));
  });
});
