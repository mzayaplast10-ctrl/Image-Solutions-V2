import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractImageRefsFromHtml,
  inferFormatFromUrlAndMime,
  estimateImageSavings,
  computeSiteAuditSummary,
  formatAuditReportCsv,
  formatAuditReportJson,
} from '../src/lib/siteImageAuditEngine.ts';

describe('Site Image Audit Engine', () => {
  it('extracts img, srcset, og:image, inline CSS background, and favicon URLs while skipping unsafe schemes', () => {
    const html = `
      <html>
        <head>
          <meta property="og:image" content="/social/cover.jpg" />
          <link rel="icon" href="/favicon.png" />
        </head>
        <body>
          <img src="/hero.png" alt="Hero banner" width="1200" height="600" loading="lazy" />
          <img data-src="https://cdn.example.com/photo.jpg" />
          <img src="data:image/png;base64,iVBORw0KGgo=" alt="inline" />
          <img src="javascript:alert(1)" alt="bad" />
          <img src="blob:https://example.com/123" alt="blob" />
          <picture>
            <source type="image/webp" srcset="/small.webp 400w, /large.webp 1200w" />
          </picture>
          <div style="background-image: url('/bg/pattern.png')"></div>
        </body>
      </html>
    `;

    const refs = extractImageRefsFromHtml(html, 'https://example.com/blog/post');
    const urls = refs.map((r) => r.url);

    assert.ok(urls.includes('https://example.com/hero.png'));
    assert.ok(urls.includes('https://cdn.example.com/photo.jpg'));
    assert.ok(urls.includes('https://example.com/large.webp'));
    assert.ok(urls.includes('https://example.com/social/cover.jpg'));
    assert.ok(urls.includes('https://example.com/bg/pattern.png'));
    assert.ok(urls.includes('https://example.com/favicon.png'));

    assert.ok(!urls.some((u) => u.startsWith('data:') || u.startsWith('javascript:') || u.startsWith('blob:')));

    const hero = refs.find((r) => r.url.endsWith('/hero.png'))!;
    assert.equal(hero.hasAltAttribute, true);
    assert.equal(hero.hasLazyLoading, true);
    assert.equal(hero.hasExplicitDimensions, true);

    const lazyMissing = refs.find((r) => r.url.includes('cdn.example.com/photo.jpg'))!;
    assert.equal(lazyMissing.hasAltAttribute, false);
    assert.equal(lazyMissing.hasLazyLoading, false);
    assert.equal(lazyMissing.hasExplicitDimensions, false);
  });

  it('infers format cleanly from MIME header and falls back to URL extension', () => {
    assert.deepEqual(inferFormatFromUrlAndMime('https://example.com/img?id=1', 'image/webp; charset=utf-8'), {
      formatLabel: 'WebP',
      mimeType: 'image/webp',
    });
    assert.deepEqual(inferFormatFromUrlAndMime('https://example.com/a.JPG?v=2', ''), {
      formatLabel: 'JPG',
      mimeType: 'image/jpeg',
    });
    assert.deepEqual(inferFormatFromUrlAndMime('https://example.com/vector.svg', ''), {
      formatLabel: 'SVG',
      mimeType: 'image/svg+xml',
    });
    assert.deepEqual(inferFormatFromUrlAndMime('https://example.com/unknown', ''), {
      formatLabel: 'IMAGE',
      mimeType: 'image/unknown',
    });
  });

  it('estimates image savings and flags legacy, oversized, missing-lazy, missing-dims, and missing-alt issues', () => {
    const legacy = estimateImageSavings(
      {
        url: 'https://example.com/banner.png',
        sourceKind: 'img',
        altText: '',
        hasAltAttribute: false,
        hasLazyLoading: false,
        hasExplicitDimensions: false,
      },
      'PNG',
      'image/png',
      300 * 1024,
      true
    );

    assert.equal(legacy.isModernFormat, false);
    assert.ok(legacy.estimatedSavedBytes > 0);
    assert.ok(legacy.estimatedWebpBytes !== null && legacy.estimatedWebpBytes < 300 * 1024);
    assert.ok(legacy.estimatedAvifBytes !== null && legacy.estimatedAvifBytes < legacy.estimatedWebpBytes!);
    assert.ok(legacy.issues.includes('legacy-format'));
    assert.ok(legacy.issues.includes('oversized'));
    assert.ok(legacy.issues.includes('missing-lazy'));
    assert.ok(legacy.issues.includes('missing-dims'));
    assert.ok(legacy.issues.includes('missing-alt'));

    const modern = estimateImageSavings(
      {
        url: 'https://example.com/card.webp',
        sourceKind: 'img',
        altText: 'Card',
        hasAltAttribute: true,
        hasLazyLoading: true,
        hasExplicitDimensions: true,
      },
      'WebP',
      'image/webp',
      50 * 1024,
      true
    );

    assert.equal(modern.isModernFormat, true);
    assert.equal(modern.estimatedSavedBytes, 0);
    assert.equal(modern.issues.length, 0);
  });

  it('computes aggregate summary score and exports valid CSV and JSON reports', () => {
    const itemA = estimateImageSavings(
      {
        url: 'https://example.com/hero,banner.jpg',
        sourceKind: 'img',
        altText: 'Hero',
        hasAltAttribute: true,
        hasLazyLoading: false,
        hasExplicitDimensions: true,
      },
      'JPG',
      'image/jpeg',
      250 * 1024,
      true
    );
    const itemB = estimateImageSavings(
      {
        url: 'https://example.com/logo.svg',
        sourceKind: 'img',
        altText: 'Logo',
        hasAltAttribute: true,
        hasLazyLoading: true,
        hasExplicitDimensions: true,
      },
      'SVG',
      'image/svg+xml',
      10 * 1024,
      true
    );

    const summary = computeSiteAuditSummary([itemA, itemB]);
    assert.equal(summary.totalDiscovered, 2);
    assert.equal(summary.knownSizeCount, 2);
    assert.equal(summary.totalCurrentBytes, 260 * 1024);
    assert.ok(summary.totalSavedBytes > 0);
    assert.ok(summary.savingsPercent > 0);
    assert.ok(summary.performanceScore >= 10 && summary.performanceScore <= 100);
    assert.equal(summary.legacyFormatCount, 1);
    assert.equal(summary.oversizedCount, 1);
    assert.equal(summary.missingLazyCount, 1);
    assert.ok(summary.estimated3gSavedSeconds > summary.estimated4gSavedSeconds);

    const csv = formatAuditReportCsv([itemA, itemB]);
    assert.ok(csv.startsWith('URL,Source,Format,'));
    assert.ok(csv.includes('"https://example.com/hero,banner.jpg"'));

    const parsedJson = JSON.parse(formatAuditReportJson('https://example.com', summary, [itemA, itemB]));
    assert.equal(parsedJson.targetUrl, 'https://example.com');
    assert.equal(parsedJson.images.length, 2);
    assert.equal(parsedJson.summary.totalDiscovered, 2);
  });
});
