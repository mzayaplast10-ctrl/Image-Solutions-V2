import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SECTIONS, TOOLS } from '../src/registry/tools.ts';
import { SEO_TOOLS_LIST, getSeoToolByToolId } from '../src/config/seo-tools-config.ts';
import {
  buildHomeStructuredData,
  buildRobotsTxt,
  buildSitemapXml,
  buildToolStructuredData,
} from '../src/lib/seo.ts';
import { searchTools } from '../src/lib/search.ts';

const ROOT = process.cwd();

describe('Production Technical SEO, Bilingual Parity & Performance Audit', () => {
  it('matches active registry counts (86) with seo-tools-config.ts (95) and sitemap.xml (309)', () => {
    const active = TOOLS.filter((t) => t.status === 'available');
    const upcoming = TOOLS.filter((t) => t.status !== 'available');
    assert.equal(active.length, 86);
    assert.equal(upcoming.length, 3);
    assert.equal(SEO_TOOLS_LIST.length, 95);
    assert.equal(SEO_TOOLS_LIST.filter((e) => e.isSubRoute).length, 9);

    const bySection = active.reduce<Record<string, number>>((acc, t) => {
      acc[t.section] = (acc[t.section] ?? 0) + 1;
      return acc;
    }, {});
    assert.deepEqual(bySection, { image: 35, pdf: 20, file: 19, text: 11, excel: 1 });

    for (const tool of active) {
      assert.ok(getSeoToolByToolId(tool.id), `Missing SEO entry for active tool: ${tool.id}`);
    }

    const origin = 'https://image-solutions.example';
    const xml = buildSitemapXml(origin);
    const urlBlocks = Array.from(xml.matchAll(/<url>([\s\S]*?)<\/url>/g)).map((m) => m[1]);
    const expectedTotal = 3 + 3 + SECTIONS.length * 3 + SEO_TOOLS_LIST.length * 3 + upcoming.length;
    assert.equal(urlBlocks.length, expectedTotal);

    const locs = new Set<string>();
    for (const block of urlBlocks) {
      const loc = block.match(/<loc>(.*?)<\/loc>/)?.[1];
      const lastmod = block.match(/<lastmod>(.*?)<\/lastmod>/)?.[1];
      const changefreq = block.match(/<changefreq>(.*?)<\/changefreq>/)?.[1];
      const priority = block.match(/<priority>(.*?)<\/priority>/)?.[1];

      assert.ok(loc && !locs.has(loc), `Duplicate or missing <loc>: ${loc}`);
      locs.add(loc);
      assert.match(lastmod ?? '', /^\d{4}-\d{2}-\d{2}$/, `Invalid <lastmod> for ${loc}`);
      assert.ok(
        ['daily', 'weekly', 'monthly'].includes(changefreq ?? ''),
        `Missing/invalid <changefreq> for ${loc}: ${changefreq}`
      );

      const rel = loc.replace(origin, '') || '/';
      if (rel === '/' || rel === '/ar' || rel === '/en') {
        assert.equal(priority, '1.0', `Home priority should be 1.0 for ${loc}`);
      } else if (/^\/(?:(ar|en)\/)?sections\/(image|pdf|file|text|excel)$/.test(rel)) {
        assert.equal(priority, '0.9', `Section priority should be 0.9 for ${loc}`);
      } else if (rel.includes('/ai-governance')) {
        assert.equal(priority, '0.7', `AI governance priority should be 0.7 for ${loc}`);
      } else if (rel.startsWith('/tools/')) {
        assert.equal(priority, '0.4', `Upcoming tool priority should be 0.4 for ${loc}`);
      } else {
        assert.equal(priority, '0.8', `Tool priority should be 0.8 for ${loc}`);
      }
    }

    const robots = buildRobotsTxt(origin);
    assert.ok(robots.includes('Allow: /'));
    assert.ok(robots.includes('Disallow: /api/'));
    assert.ok(robots.includes(`Sitemap: ${origin}/sitemap.xml`));
  });

  it('emits valid SearchAction on Home and SoftwareApplication + FAQPage on every active tool', () => {
    const origin = 'https://image-solutions.example';
    const homeLd = buildHomeStructuredData('ar', origin) as {
      '@graph': Array<Record<string, unknown>>;
    };
    const website = homeLd['@graph'].find((n) => n['@type'] === 'WebSite');
    assert.ok(website, 'Home JSON-LD must include WebSite');
    const action = website.potentialAction as Record<string, unknown>;
    assert.equal(action?.['@type'], 'SearchAction');

    for (const tool of TOOLS.filter((t) => t.status === 'available')) {
      const section = SECTIONS.find((s) => s.id === tool.section)!;
      const seo = getSeoToolByToolId(tool.id)!;
      const ld = buildToolStructuredData(tool, section, 'en', origin, seo, 'en') as {
        '@graph': Array<Record<string, unknown>>;
      };
      const types = ld['@graph'].map((n) => n['@type']);
      assert.ok(types.includes('SoftwareApplication'), `Missing SoftwareApplication for ${tool.id}`);
      assert.ok(types.includes('FAQPage'), `Missing FAQPage for ${tool.id}`);
      assert.ok(types.includes('BreadcrumbList'), `Missing BreadcrumbList for ${tool.id}`);
    }
  });

  it('keeps English SEO titles free of Arabic brand leaks and enforces 1:1 category parity', () => {
    for (const tool of TOOLS) {
      assert.ok(
        !/[\u0600-\u06FF]/.test(tool.seo.titleEn),
        `Arabic text leaked into seo.titleEn for ${tool.id}: ${tool.seo.titleEn}`
      );
      assert.ok(
        !/[\u0600-\u06FF]/.test(tool.nameEn),
        `Arabic text leaked into nameEn for ${tool.id}: ${tool.nameEn}`
      );
      assert.ok(
        !/[\u0600-\u06FF]/.test(tool.categoryEn),
        `Arabic text leaked into categoryEn for ${tool.id}: ${tool.categoryEn}`
      );
    }

    for (const sec of SECTIONS) {
      const secTools = TOOLS.filter((t) => t.status === 'available' && t.section === sec.id);
      const arCats = new Set(secTools.map((t) => t.categoryAr));
      const enCats = new Set(secTools.map((t) => t.categoryEn));
      assert.equal(
        arCats.size,
        enCats.size,
        `Category count mismatch in section ${sec.id}: AR=${arCats.size}, EN=${enCats.size}`
      );
    }
  });

  it('retrieves all 86 active tools via Arabic name, English name, and alternative keywords', () => {
    for (const tool of TOOLS.filter((t) => t.status === 'available')) {
      assert.ok(
        searchTools(tool.nameAr, { limit: 5 }).some((r) => r.tool.id === tool.id),
        `Search missed tool by Arabic name: ${tool.id} (${tool.nameAr})`
      );
      assert.ok(
        searchTools(tool.nameEn, { limit: 5 }).some((r) => r.tool.id === tool.id),
        `Search missed tool by English name: ${tool.id} (${tool.nameEn})`
      );
      const firstAlt = tool.altNamesAr[0];
      if (firstAlt) {
        assert.ok(
          searchTools(firstAlt, { limit: 8 }).some((r) => r.tool.id === tool.id),
          `Search missed tool by altNamesAr[0]: ${tool.id} (${firstAlt})`
        );
      }
    }
  });

  it('verifies navbar lists all 5 sections, OG hero asset exists, and routes/workbenches are lazy-loaded', () => {
    const header = fs.readFileSync(path.join(ROOT, 'src/components/layout/Header.tsx'), 'utf8');
    for (const route of ['/sections/image', '/sections/pdf', '/sections/file', '/sections/text', '/sections/excel', '/search']) {
      assert.ok(header.includes(`'${route}'`), `Navbar missing link to ${route}`);
    }

    const ogHero = path.join(ROOT, 'src/assets/images/hero_madymax_studio_1797357889781.jpg');
    assert.ok(fs.existsSync(ogHero), 'Default OG hero image asset is missing');

    const seoFile = fs.readFileSync(path.join(ROOT, 'src/lib/seo.ts'), 'utf8');
    assert.ok(seoFile.includes('/src/assets/images/hero_madymax_studio_1797357889781.jpg'));

    const appFile = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
    assert.ok(appFile.includes('Suspense') && appFile.includes('lazy('), 'App.tsx should lazy-load routes');

    const toolPage = fs.readFileSync(path.join(ROOT, 'src/pages/ToolPage.tsx'), 'utf8');
    assert.ok(toolPage.includes('Suspense') && toolPage.includes('lazy('), 'ToolPage.tsx should lazy-load workbenches');
    assert.ok(!toolPage.includes("t('ar', 'en')"), 'ToolPage.tsx should use lang === \'ar\' instead of t(\'ar\', \'en\')');
    assert.ok(
      !toolPage.includes("from '../components/workspace/TextStage2Workbench.tsx'"),
      'Heavy OCR workbench must not be statically imported in ToolPage.tsx'
    );
  });
});
