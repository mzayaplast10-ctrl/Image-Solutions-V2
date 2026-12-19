import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildImageLinkSnippets,
  detectSafeRasterImage,
  formatRemainingTime,
  normalizeTtlHours,
  parseHostedHistory,
  sanitizeAltText,
} from '../src/lib/imageToLinkEngine.ts';

describe('Image to Link Engine', () => {
  it('detects valid JPEG, PNG, WebP, and GIF headers and rejects SVG/script payloads', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    assert.deepEqual(detectSafeRasterImage(png), {
      mimeType: 'image/png',
      ext: 'png',
      formatLabel: 'PNG',
    });

    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 0x01]);
    assert.deepEqual(detectSafeRasterImage(jpg), {
      mimeType: 'image/jpeg',
      ext: 'jpg',
      formatLabel: 'JPG',
    });

    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ]);
    assert.deepEqual(detectSafeRasterImage(webp), {
      mimeType: 'image/webp',
      ext: 'webp',
      formatLabel: 'WebP',
    });

    const gif = new Uint8Array([
      0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0, 0x01, 0, 0, 0,
    ]);
    assert.deepEqual(detectSafeRasterImage(gif), {
      mimeType: 'image/gif',
      ext: 'gif',
      formatLabel: 'GIF',
    });

    const svgBytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    assert.equal(detectSafeRasterImage(svgBytes), null);
    assert.equal(detectSafeRasterImage(new Uint8Array([1, 2, 3])), null);
  });

  it('normalizes allowed TTL hours safely', () => {
    assert.equal(normalizeTtlHours(1), 1);
    assert.equal(normalizeTtlHours('1'), 1);
    assert.equal(normalizeTtlHours(168), 168);
    assert.equal(normalizeTtlHours('168'), 168);
    assert.equal(normalizeTtlHours(99999), 24);
    assert.equal(normalizeTtlHours(undefined), 24);
  });

  it('builds escaped HTML, Markdown, BBCode, and CSS embed snippets safely', () => {
    assert.equal(sanitizeAltText('Hello <script>"world"</script>\nline2'), 'Hello scriptworld/script line2');

    const snippets = buildImageLinkSnippets(
      'https://example.com/i/abcDEF123456',
      'Product [v2] "Hero"',
      800,
      600
    );

    assert.equal(snippets.directUrl, 'https://example.com/i/abcDEF123456');
    assert.equal(
      snippets.htmlTag,
      '<img src="https://example.com/i/abcDEF123456" alt="Product [v2] Hero" width="800" height="600" loading="lazy" />'
    );
    assert.equal(snippets.markdown, '![Product v2 Hero](https://example.com/i/abcDEF123456)');
    assert.equal(snippets.bbcode, '[img]https://example.com/i/abcDEF123456[/img]');
    assert.equal(
      snippets.cssBackground,
      "background-image: url('https://example.com/i/abcDEF123456');"
    );
  });

  it('filters expired or malformed history items and formats remaining time in AR/EN', () => {
    const now = 1_700_000_000_000;
    const raw = JSON.stringify([
      {
        id: 'AbCdEf1234567890',
        url: 'https://example.com/i/AbCdEf1234567890',
        deleteToken: 'secret-token-12345',
        fileName: 'a.png',
        mimeType: 'image/png',
        formatLabel: 'PNG',
        sizeBytes: 1024,
        altText: 'a',
        createdAt: now - 1000,
        expiresAt: now + 3_600_000,
      },
      {
        id: 'ExpiredId1234567',
        url: 'https://example.com/i/ExpiredId1234567',
        deleteToken: 'secret-token-12345',
        fileName: 'old.png',
        mimeType: 'image/png',
        formatLabel: 'PNG',
        sizeBytes: 1024,
        altText: 'old',
        createdAt: now - 7_200_000,
        expiresAt: now - 1000,
      },
      {
        id: '../bad',
        url: 'https://example.com/i/bad',
        deleteToken: 'x',
        expiresAt: now + 99999,
      },
    ]);

    const parsed = parseHostedHistory(raw, now);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].id, 'AbCdEf1234567890');

    assert.equal(formatRemainingTime(now - 5, now, 'en'), 'Expired');
    assert.equal(formatRemainingTime(now + 20 * 60_000, now, 'en'), '20m left');
    assert.equal(formatRemainingTime(now + 5 * 3_600_000, now, 'ar'), 'متبقي 5 ساعة');
    assert.equal(formatRemainingTime(now + 3 * 86_400_000, now, 'en'), '3d left');
  });
});
