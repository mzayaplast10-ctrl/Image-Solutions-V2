import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SECTIONS, TOOLS } from '../src/registry/tools.ts';
import {
  SEO_TOOLS_CONFIG,
  SEO_TOOLS_LIST,
  getSeoToolByToolId,
} from '../src/config/seo-tools-config.ts';
import {
  buildHomeStructuredData,
  buildRobotsTxt,
  buildSectionStructuredData,
  buildSitemapXml,
  buildToolStructuredData,
} from '../src/lib/seo.ts';

describe('Tool Pages, Uniqueness, FAQs & SEO Integrity (Stage I-8)', () => {
  it('verifies all tools have completely unique identifiers, names, descriptions, and SEO tags', () => {
    assert.ok(TOOLS.length >= 16, `Expected at least 16 tools, found ${TOOLS.length}`);

    const seenIds = new Set<string>();
    const seenSlugs = new Set<string>();
    const seenNamesAr = new Set<string>();
    const seenNamesEn = new Set<string>();
    const seenShortAr = new Set<string>();
    const seenShortEn = new Set<string>();
    const seenLongAr = new Set<string>();
    const seenLongEn = new Set<string>();
    const seenSeoTitlesAr = new Set<string>();
    const seenSeoTitlesEn = new Set<string>();
    const seenSeoDescAr = new Set<string>();
    const seenSeoDescEn = new Set<string>();

    const allIds = new Set(TOOLS.map((t) => t.id));

    for (const tool of TOOLS) {
      assert.ok(!seenIds.has(tool.id), `Duplicate id: ${tool.id}`);
      seenIds.add(tool.id);

      const routeKey = `${tool.section}/${tool.slug}`;
      assert.ok(!seenSlugs.has(routeKey), `Duplicate section/slug: ${routeKey}`);
      seenSlugs.add(routeKey);

      assert.ok(!seenNamesAr.has(tool.nameAr), `Duplicate nameAr: ${tool.nameAr}`);
      seenNamesAr.add(tool.nameAr);

      assert.ok(!seenNamesEn.has(tool.nameEn), `Duplicate nameEn: ${tool.nameEn}`);
      seenNamesEn.add(tool.nameEn);

      assert.ok(!seenShortAr.has(tool.shortDescAr), `Duplicate shortDescAr on ${tool.id}`);
      seenShortAr.add(tool.shortDescAr);

      assert.ok(!seenShortEn.has(tool.shortDescEn), `Duplicate shortDescEn on ${tool.id}`);
      seenShortEn.add(tool.shortDescEn);

      assert.ok(!seenLongAr.has(tool.longDescAr), `Duplicate longDescAr on ${tool.id}`);
      seenLongAr.add(tool.longDescAr);

      assert.ok(!seenLongEn.has(tool.longDescEn), `Duplicate longDescEn on ${tool.id}`);
      seenLongEn.add(tool.longDescEn);

      assert.ok(!seenSeoTitlesAr.has(tool.seo.titleAr), `Duplicate seo.titleAr on ${tool.id}`);
      seenSeoTitlesAr.add(tool.seo.titleAr);

      assert.ok(!seenSeoTitlesEn.has(tool.seo.titleEn), `Duplicate seo.titleEn on ${tool.id}`);
      seenSeoTitlesEn.add(tool.seo.titleEn);

      assert.ok(!seenSeoDescAr.has(tool.seo.descriptionAr), `Duplicate seo.descriptionAr on ${tool.id}`);
      seenSeoDescAr.add(tool.seo.descriptionAr);

      assert.ok(!seenSeoDescEn.has(tool.seo.descriptionEn), `Duplicate seo.descriptionEn on ${tool.id}`);
      seenSeoDescEn.add(tool.seo.descriptionEn);

      for (const relId of tool.relatedToolIds) {
        assert.ok(allIds.has(relId), `Tool ${tool.id} references unknown relatedToolId: ${relId}`);
      }
    }
  });

  it('verifies every tool page has exactly 10 bilingual search-intent FAQs and valid format/step specs', () => {
    for (const tool of TOOLS) {
      assert.equal(tool.faqs.length, 10, `Expected 10 FAQs for ${tool.id}, got ${tool.faqs.length}`);
      const qSet = new Set<string>();
      for (const faq of tool.faqs) {
        assert.ok(faq.questionAr.trim().length > 8, `Short Arabic question on ${tool.id}`);
        assert.ok(faq.questionEn.trim().length > 8, `Short English question on ${tool.id}`);
        assert.ok(faq.answerAr.trim().length > 15, `Short Arabic answer on ${tool.id}`);
        assert.ok(faq.answerEn.trim().length > 15, `Short English answer on ${tool.id}`);
        assert.ok(!qSet.has(faq.questionAr), `Duplicate FAQ question on ${tool.id}`);
        qSet.add(faq.questionAr);
      }

      assert.ok(tool.supportedInputFormats.length > 0, `Missing input formats on ${tool.id}`);
      assert.ok(tool.supportedOutputFormats.length > 0, `Missing output formats on ${tool.id}`);
      assert.ok(tool.limitationsAr.length > 0 && tool.limitationsEn.length > 0, `Missing limitations on ${tool.id}`);

      if (tool.status === 'available') {
        assert.ok(tool.stepsAr.length >= 3, `Expected >= 3 Arabic steps on ${tool.id}`);
        assert.ok(tool.stepsEn.length >= 3, `Expected >= 3 English steps on ${tool.id}`);
        assert.ok(tool.featuresAr.length >= 3, `Expected >= 3 Arabic features on ${tool.id}`);
        assert.ok(tool.featuresEn.length >= 3, `Expected >= 3 English features on ${tool.id}`);
      }
    }
  });

  it('builds consistent Schema.org JSON-LD matching visible FAQs, breadcrumbs, and sections', () => {
    const origin = 'https://image-solutions.example';
    const homeLd = buildHomeStructuredData('ar', origin) as { '@graph': Array<Record<string, unknown>> };
    assert.equal(homeLd['@graph'].length, 2);

    for (const sec of SECTIONS) {
      const secTools = TOOLS.filter((t) => t.section === sec.id);
      const secLd = buildSectionStructuredData(sec, secTools, 'en', origin) as {
        '@graph': Array<Record<string, unknown>>;
      };
      assert.equal(secLd['@graph'].length, 2);
    }

    for (const tool of TOOLS) {
      const sec = SECTIONS.find((s) => s.id === tool.section)!;
      const toolLd = buildToolStructuredData(tool, sec, 'ar', origin) as {
        '@graph': Array<Record<string, unknown>>;
      };
      assert.equal(toolLd['@graph'].length, 3, `Expected WebApplication + BreadcrumbList + FAQPage for ${tool.id}`);
      const faqNode = toolLd['@graph'][2] as { mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }> };
      assert.equal(faqNode.mainEntity.length, tool.faqs.length);
      assert.equal(faqNode.mainEntity[0].name, tool.faqs[0].questionAr);
      assert.equal(faqNode.mainEntity[0].acceptedAnswer.text, tool.faqs[0].answerAr);
    }

    const wordToPdfSeo = SEO_TOOLS_CONFIG['word-to-pdf'];
    const wordTool = TOOLS.find((t) => t.id === wordToPdfSeo.toolId)!;
    const pdfSec = SECTIONS.find((s) => s.id === wordTool.section)!;
    const enrichedLd = buildToolStructuredData(wordTool, pdfSec, 'en', origin, wordToPdfSeo, 'en') as {
      '@graph': Array<Record<string, unknown>>;
    };
    assert.equal(enrichedLd['@graph'].length, 4, 'Expected SoftwareApplication + BreadcrumbList + FAQPage + HowTo');
    assert.equal(enrichedLd['@graph'][0]['url'], `${origin}/en/word-to-pdf`);
    const howToNode = enrichedLd['@graph'][3] as { '@type': string; step: Array<{ text: string }> };
    assert.equal(howToNode['@type'], 'HowTo');
    assert.equal(howToNode.step.length, 3);
    assert.equal(howToNode.step[0].text, wordToPdfSeo.en.steps[0]);
  });

  it('verifies unified bilingual SEO registry covers all 86 active tools + 9 sub-routes cleanly', () => {
    const activeTools = TOOLS.filter((t) => t.status === 'available');
    assert.equal(activeTools.length, 86, `Expected 86 active tools, found ${activeTools.length}`);
    assert.equal(SEO_TOOLS_LIST.length, 95, `Expected 95 SEO routes (86 tools + 9 sub-routes), found ${SEO_TOOLS_LIST.length}`);

    const seenSlugs = new Set<string>();
    const seenPrimaryToolIds = new Set<string>();
    const seenWorkbenchModes = new Set<string>();
    const allToolIds = new Set(TOOLS.map((t) => t.id));

    for (const active of activeTools) {
      assert.ok(active.workbenchMode, `Active tool missing workbenchMode: ${active.id}`);
      assert.ok(
        !seenWorkbenchModes.has(active.workbenchMode),
        `Duplicate workbenchMode across active tools: ${active.workbenchMode} (${active.id})`
      );
      seenWorkbenchModes.add(active.workbenchMode);

      const primary = getSeoToolByToolId(active.id);
      assert.ok(primary, `Missing primary SEO entry for active tool: ${active.id}`);
    }

    for (const entry of SEO_TOOLS_LIST) {
      assert.ok(!seenSlugs.has(entry.slug), `Duplicate SEO slug: ${entry.slug}`);
      seenSlugs.add(entry.slug);
      assert.ok(allToolIds.has(entry.toolId), `Unknown toolId in SEO entry ${entry.slug}: ${entry.toolId}`);

      if (!entry.isSubRoute) {
        assert.ok(
          !seenPrimaryToolIds.has(entry.toolId),
          `Duplicate primary SEO entry for toolId: ${entry.toolId} (${entry.slug})`
        );
        seenPrimaryToolIds.add(entry.toolId);
      }

      if (entry.parentSlug) {
        assert.ok(SEO_TOOLS_CONFIG[entry.parentSlug], `Missing parentSlug ${entry.parentSlug} on ${entry.slug}`);
      }

      assert.equal(entry.relatedSlugs.length, 3, `Expected 3 relatedSlugs on ${entry.slug}`);
      for (const relSlug of entry.relatedSlugs) {
        assert.ok(SEO_TOOLS_CONFIG[relSlug], `Unknown relatedSlug ${relSlug} on ${entry.slug}`);
      }

      for (const localeKey of ['ar', 'en'] as const) {
        const loc = entry[localeKey];
        assert.ok(loc.name.trim().length > 2, `Short name (${localeKey}) on ${entry.slug}`);
        assert.ok(loc.title.trim().length > 10, `Short title (${localeKey}) on ${entry.slug}`);
        assert.ok(loc.description.trim().length > 30, `Short description (${localeKey}) on ${entry.slug}`);
        assert.ok(loc.h1.trim().length > 8, `Short h1 (${localeKey}) on ${entry.slug}`);
        assert.ok(loc.intro.trim().length > 25, `Short intro (${localeKey}) on ${entry.slug}`);
        assert.equal(loc.keywords.length, 5, `Expected 5 keywords (${localeKey}) on ${entry.slug}`);
        assert.equal(loc.steps.length, 3, `Expected 3 steps (${localeKey}) on ${entry.slug}`);
        assert.equal(loc.faqs.length, 3, `Expected 3 FAQs (${localeKey}) on ${entry.slug}`);
      }
    }
  });

  it('builds valid bilingual sitemap.xml and robots.txt covering all sections, SEO routes, and roadmap tools', () => {
    const origin = 'https://image-solutions.example';
    const xml = buildSitemapXml(origin);
    assert.ok(xml.startsWith('<?xml version="1.0"'));
    const locs = Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g)).map((m) => m[1]);
    const unmappedTools = TOOLS.filter((tool) => !getSeoToolByToolId(tool.id));
    const expectedCount = 3 + 3 + SECTIONS.length * 3 + SEO_TOOLS_LIST.length * 3 + unmappedTools.length;
    assert.equal(locs.length, expectedCount);
    assert.equal(new Set(locs).size, expectedCount);

    assert.ok(locs.includes(`${origin}/ai-governance`));
    assert.ok(locs.includes(`${origin}/ar/remove-exif`));
    assert.ok(locs.includes(`${origin}/ar/favicon-generator`));
    assert.ok(locs.includes(`${origin}/en/remove-solid-background`));
    assert.ok(locs.includes(`${origin}/ar/image-shadow-mockup`));
    assert.ok(locs.includes(`${origin}/en/instagram-grid-splitter`));
    assert.ok(locs.includes(`${origin}/ar/image-to-sketch-pixel`));
    assert.ok(locs.includes(`${origin}/en/qr-code-image-generator`));
    assert.ok(locs.includes(`${origin}/ar/image-compare-slider`));
    assert.ok(locs.includes(`${origin}/en/image-to-base64`));
    assert.ok(locs.includes(`${origin}/ar/website-image-savings`));
    assert.ok(locs.includes(`${origin}/ar/image-to-link`));
    assert.ok(locs.includes(`${origin}/ar/word-character-counter`));
    assert.ok(locs.includes(`${origin}/en/text-cleaner-formatter`));
    assert.ok(locs.includes(`${origin}/ar/text-diff-checker`));
    assert.ok(locs.includes(`${origin}/en/text-case-converter`));
    assert.ok(locs.includes(`${origin}/ar/image-to-text-ocr`));
    assert.ok(locs.includes(`${origin}/en/lorem-ipsum-generator`));
    assert.ok(locs.includes(`${origin}/ar/text-encoder-decoder`));
    assert.ok(locs.includes(`${origin}/en/text-data-extractor`));
    assert.ok(locs.includes(`${origin}/en/word-to-pdf`));
    assert.ok(locs.includes(`${origin}/ar/pdf-to-excel`));
    assert.ok(locs.includes(`${origin}/en/csv-to-json`));
    assert.ok(locs.includes(`${origin}/ar/flatten-pdf`));
    assert.ok(locs.includes(`${origin}/en/json-formatter-validator`));
    assert.ok(locs.includes(`${origin}/ar/password-generator-checker`));
    assert.ok(locs.includes(`${origin}/ar/qr-barcode-reader`));
    assert.ok(locs.includes(`${origin}/en/regex-tester`));
    assert.ok(locs.includes(`${origin}/ar/unix-timestamp-converter`));
    assert.ok(locs.includes(`${origin}/en/fake-test-data-generator`));
    assert.ok(locs.includes(`${origin}/ar/invoice-quote-generator`));
    assert.ok(locs.includes(`${origin}/en/cv-resume-builder`));
    assert.ok(locs.includes(`${origin}/ar/csv-list-cleaner`));
    assert.ok(locs.includes(`${origin}/en/live-markdown-editor`));
    assert.ok(locs.includes(`${origin}/ar/video-to-audio`));
    assert.ok(locs.includes(`${origin}/en/url-jwt-inspector`));
    assert.ok(locs.includes(`${origin}/ar/whatsapp-sticker-maker`));
    assert.ok(locs.includes(`${origin}/en/photo-colorizer-restorer`));
    assert.ok(locs.includes(`${origin}/ar/passport-id-photo-maker`));
    assert.ok(locs.includes(`${origin}/en/images-to-gif-maker`));
    assert.ok(locs.includes(`${origin}/ar/electronic-signature-maker`));
    assert.ok(locs.includes(`${origin}/en/audio-trimmer-ringtone-maker`));
    assert.ok(locs.includes(`${origin}/ar/printable-tear-off-flyer-maker`));
    assert.ok(locs.includes(`${origin}/sections/excel`));
    assert.ok(locs.includes(`${origin}/ar/excel-table-studio`));
    assert.ok(locs.includes(`${origin}/split-merge-files`));

    for (const seoEntry of SEO_TOOLS_LIST) {
      assert.ok(locs.includes(`${origin}/${seoEntry.slug}`));
      assert.ok(locs.includes(`${origin}/ar/${seoEntry.slug}`));
      assert.ok(locs.includes(`${origin}/en/${seoEntry.slug}`));
    }

    for (const tool of unmappedTools) {
      assert.ok(locs.includes(`${origin}/tools/${tool.section}/${tool.slug}`));
    }

    const robots = buildRobotsTxt(origin);
    assert.ok(robots.includes(`Sitemap: ${origin}/sitemap.xml`));
    assert.ok(robots.includes('Disallow: /api/'));
  });
});
