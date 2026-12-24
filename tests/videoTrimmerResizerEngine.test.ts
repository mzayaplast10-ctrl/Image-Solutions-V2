import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTrimmedFilename,
  clampTrimRange,
  computeDrawGeometry,
  computeTargetDimensions,
  estimateTrimmedBytes,
  formatFileSize,
  formatTimecode,
  getVideoBitrateBps,
  pickVideoExportMime,
  toEvenPx,
} from '../src/lib/videoTrimmerResizerEngine.ts';

describe('Video Trimmer & Aspect Ratio Resizer Engine', () => {
  it('computes even target dimensions for all social presets', () => {
    assert.equal(toEvenPx(721), 720);
    const yt = computeTargetDimensions(1920, 1080, '16:9');
    assert.deepEqual(yt, { width: 1280, height: 720 });

    const reels = computeTargetDimensions(1920, 1080, '9:16');
    assert.deepEqual(reels, { width: 720, height: 1280 });

    const sq = computeTargetDimensions(1920, 1080, '1:1');
    assert.equal(sq.width, sq.height);
    assert.equal(sq.width % 2, 0);

    const ig45 = computeTargetDimensions(1920, 1080, '4:5', 0, 0, 1350);
    assert.deepEqual(ig45, { width: 1080, height: 1350 });

    const custom = computeTargetDimensions(1920, 1080, 'custom', 801, 601);
    assert.deepEqual(custom, { width: 800, height: 600 });
  });

  it('computes exact draw geometry for blur, color pad, and cover crop', () => {
    const blur = computeDrawGeometry(1920, 1080, 720, 1280, 'blur');
    assert.ok(blur.bgCover);
    assert.equal(blur.fg.dw, 720);
    assert.ok(blur.fg.dh < 1280);
    assert.ok(blur.fg.dy > 0);

    const pad = computeDrawGeometry(1920, 1080, 720, 1280, 'color');
    assert.equal(pad.bgCover, undefined);
    assert.equal(pad.fg.dx, 0);

    const cover = computeDrawGeometry(1920, 1080, 720, 1280, 'cover');
    assert.equal(cover.fg.dw, 720);
    assert.equal(cover.fg.dh, 1280);
    assert.ok(cover.fg.sx > 0);
    assert.ok(cover.fg.sw < 1920);
  });

  it('clamps trim ranges safely and formats timecodes and filenames', () => {
    assert.deepEqual(clampTrimRange(-5, 100, 12), { start: 0, end: 12 });
    assert.deepEqual(clampTrimRange(5, 5, 10, 0.5), { start: 5, end: 5.5 });
    assert.deepEqual(clampTrimRange(9.9, 10, 10, 0.5), { start: 9.5, end: 10 });

    assert.equal(formatTimecode(0), '00:00.0');
    assert.equal(formatTimecode(65.4), '01:05.4');
    assert.equal(formatTimecode(3661.2), '01:01:01.2');

    assert.equal(formatFileSize(1536), '1.5 KB');
    assert.equal(estimateTrimmedBytes(10_000_000, 20, 5), 2_500_000);
    assert.equal(buildTrimmedFilename('my trip.mp4', '9:16', 'webm'), 'my-trip-9x16.webm');
    assert.equal(buildTrimmedFilename('demo.webm', 'original', 'mp4'), 'demo-trimmed.mp4');
  });

  it('picks supported export MIME types with clean fallback', () => {
    const mp4 = pickVideoExportMime('mp4', (m) => m === 'video/mp4');
    assert.equal(mp4.extension, 'mp4');
    assert.equal(mp4.isFallback, false);

    const fallback = pickVideoExportMime('mp4', (m) => m === 'video/webm;codecs=vp9,opus');
    assert.equal(fallback.extension, 'webm');
    assert.equal(fallback.isFallback, true);

    assert.ok(getVideoBitrateBps(1920, 1080) > getVideoBitrateBps(720, 720));
  });
});
