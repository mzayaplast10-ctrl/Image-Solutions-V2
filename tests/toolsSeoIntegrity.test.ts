import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SECTIONS, TOOLS } from '../src/registry/tools.ts';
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
  });

  it('builds valid sitemap.xml and robots.txt covering all sections and tools without duplicates', () => {
    const origin = 'https://image-solutions.example';
    const xml = buildSitemapXml(origin);
    assert.ok(xml.startsWith('<?xml version="1.0"'));
    const locs = Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g)).map((m) => m[1]);
    const expectedCount = 2 + SECTIONS.length + TOOLS.length;
    assert.equal(locs.length, expectedCount);
    assert.equal(new Set(locs).size, expectedCount);
    assert.ok(locs.includes(`${origin}/ai-governance`));

    for (const tool of TOOLS) {
      assert.ok(locs.includes(`${origin}/tools/${tool.section}/${tool.slug}`));
    }

    const robots = buildRobotsTxt(origin);
    assert.ok(robots.includes(`Sitemap: ${origin}/sitemap.xml`));
    assert.ok(robots.includes('Disallow: /api/'));
  });
});
