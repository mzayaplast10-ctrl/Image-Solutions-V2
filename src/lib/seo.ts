import {
  SEO_TOOLS_LIST,
  getSeoToolByToolId,
  type SeoToolConfigEntry,
} from '../config/seo-tools-config.ts';
import { SECTIONS, TOOLS } from '../registry/tools.ts';
import type { Language, SectionDefinition, ToolDefinition } from '../types/tools.ts';

export interface HreflangPaths {
  ar: string;
  en: string;
  xDefault: string;
}

export interface PageSeoPayload {
  title: string;
  description: string;
  keywords?: string[];
  canonicalPath: string;
  hreflangPaths?: HreflangPaths;
  lang: Language;
  robots?: string;
  ogImagePath?: string;
  structuredData?: Record<string, unknown>;
}

const SITE_NAME_AR = 'Image Solutions – حلول الصور';
const SITE_NAME_EN = 'Image Solutions';
const DEFAULT_OG_IMAGE = '/src/assets/images/hero_madymax_studio_1797357889781.jpg';

function normalizeOrigin(origin?: string): string {
  const raw = (origin ?? '').trim().replace(/\/+$/, '');
  if (!raw) return 'https://image-solutions.app';
  return raw;
}

export function buildAbsoluteUrl(origin: string, routePath: string): string {
  const cleanOrigin = normalizeOrigin(origin);
  const cleanPath = routePath.startsWith('/') ? routePath : `/${routePath}`;
  return `${cleanOrigin}${cleanPath}`;
}

export function buildHomeStructuredData(lang: Language, origin: string): Record<string, unknown> {
  const baseUrl = normalizeOrigin(origin);
  const activeToolsCount = TOOLS.filter((tool) => tool.status === 'available').length;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${baseUrl}/#website`,
        url: `${baseUrl}/`,
        name: lang === 'ar' ? SITE_NAME_AR : SITE_NAME_EN,
        inLanguage: lang === 'ar' ? 'ar' : 'en',
        description:
          lang === 'ar'
            ? `منصة حلول الصور والملفات والنصوص — ${activeToolsCount} أداة نشطة لمعالجة الصور ومستندات PDF والملفات محليًا في متصفحك بسرعة وخصوصية.`
            : `Image, PDF, file, and text utilities suite featuring ${activeToolsCount} active fast client-side Image, PDF, and File tools.`,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${baseUrl}/search?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'WebApplication',
        '@id': `${baseUrl}/#app`,
        name: lang === 'ar' ? SITE_NAME_AR : SITE_NAME_EN,
        url: `${baseUrl}/`,
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'All',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
    ],
  };
}

export function buildSectionStructuredData(
  section: SectionDefinition,
  sectionTools: ToolDefinition[],
  lang: Language,
  origin: string,
  langPrefix?: Language
): Record<string, unknown> {
  const baseUrl = normalizeOrigin(origin);
  const prefix = langPrefix ? `/${langPrefix}` : '';
  const sectionUrl = buildAbsoluteUrl(baseUrl, `${prefix}/sections/${section.id}`);
  const homeUrl = buildAbsoluteUrl(baseUrl, langPrefix ? `/${langPrefix}` : '/');
  const homeLabel = lang === 'ar' ? 'الرئيسية' : 'Home';
  const sectionName = lang === 'ar' ? section.nameAr : section.nameEn;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${sectionUrl}#collection`,
        url: sectionUrl,
        name: sectionName,
        description: lang === 'ar' ? section.descriptionAr : section.descriptionEn,
        inLanguage: lang === 'ar' ? 'ar' : 'en',
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: sectionTools.length,
          itemListElement: sectionTools.map((tool, index) => {
            const seo = getSeoToolByToolId(tool.id);
            return {
              '@type': 'ListItem',
              position: index + 1,
              name: lang === 'ar' ? tool.nameAr : tool.nameEn,
              url: buildAbsoluteUrl(
                baseUrl,
                seo ? `${prefix}/${seo.slug}` : `/tools/${tool.section}/${tool.slug}`
              ),
            };
          }),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: homeLabel,
            item: homeUrl,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: sectionName,
            item: sectionUrl,
          },
        ],
      },
    ],
  };
}

export function buildToolStructuredData(
  tool: ToolDefinition,
  section: SectionDefinition,
  lang: Language,
  origin: string,
  seoConfig?: SeoToolConfigEntry,
  langPrefix?: Language
): Record<string, unknown> {
  const baseUrl = normalizeOrigin(origin);
  const prefix = langPrefix ? `/${langPrefix}` : '';
  const canonicalSlugPath = seoConfig ? `${prefix}/${seoConfig.slug}` : `/tools/${tool.section}/${tool.slug}`;
  const toolUrl = buildAbsoluteUrl(baseUrl, canonicalSlugPath);
  const sectionUrl = buildAbsoluteUrl(baseUrl, `${prefix}/sections/${section.id}`);
  const homeUrl = buildAbsoluteUrl(baseUrl, langPrefix ? `/${langPrefix}` : '/');
  const homeLabel = lang === 'ar' ? 'الرئيسية' : 'Home';
  const sectionLabel = lang === 'ar' ? section.nameAr : section.nameEn;
  const seoLocale = seoConfig ? (lang === 'ar' ? seoConfig.ar : seoConfig.en) : null;
  const toolLabel = seoLocale ? seoLocale.h1 : lang === 'ar' ? tool.nameAr : tool.nameEn;
  const description = seoLocale
    ? seoLocale.description
    : lang === 'ar'
    ? tool.longDescAr
    : tool.longDescEn;

  const faqEntities = seoLocale
    ? seoLocale.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      }))
    : tool.faqs.map((faq) => ({
        '@type': 'Question',
        name: lang === 'ar' ? faq.questionAr : faq.questionEn,
        acceptedAnswer: {
          '@type': 'Answer',
          text: lang === 'ar' ? faq.answerAr : faq.answerEn,
        },
      }));

  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'SoftwareApplication',
      '@id': `${toolUrl}#app`,
      name: seoLocale ? seoLocale.name : toolLabel,
      headline: toolLabel,
      url: toolUrl,
      inLanguage: lang === 'ar' ? 'ar' : 'en',
      applicationCategory:
        section.id === 'image'
          ? 'MultimediaApplication'
          : section.id === 'color-design'
          ? 'DesignApplication'
          : 'UtilitiesApplication',
      operatingSystem: 'Web, All',
      browserRequirements:
        tool.engineLocation === 'browser'
          ? 'Requires HTML5 Canvas in a modern browser'
          : tool.engineLocation === 'server'
          ? 'Requires modern web browser and server connectivity'
          : 'Scheduled roadmap utility',
      description,
      ...(seoLocale ? { keywords: seoLocale.keywords.join(', ') } : {}),
      featureList: lang === 'ar' ? tool.featuresAr : tool.featuresEn,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: homeLabel,
          item: homeUrl,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: sectionLabel,
          item: sectionUrl,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: seoLocale ? seoLocale.name : toolLabel,
          item: toolUrl,
        },
      ],
    },
  ];

  // Emit FAQPage schema strictly matching the visible FAQ items rendered on the page.
  if (faqEntities.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${toolUrl}#faq`,
      mainEntity: faqEntities,
    });
  }

  // Emit HowTo schema matching the visible 3 numbered steps on SEO tool pages.
  if (seoLocale && seoLocale.steps.length > 0) {
    graph.push({
      '@type': 'HowTo',
      '@id': `${toolUrl}#howto`,
      name:
        lang === 'ar'
          ? `طريقة استخدام ${seoLocale.name} في ${seoLocale.steps.length} خطوات`
          : `How to Use ${seoLocale.name} in ${seoLocale.steps.length} Steps`,
      description: seoLocale.intro,
      inLanguage: lang === 'ar' ? 'ar' : 'en',
      step: seoLocale.steps.map((stepText, idx) => ({
        '@type': 'HowToStep',
        position: idx + 1,
        text: stepText,
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSitemapXml(origin: string): string {
  const baseUrl = normalizeOrigin(origin);
  const seen = new Set<string>();
  const urls: Array<{
    loc: string;
    lastmod: string;
    changefreq: 'daily' | 'weekly' | 'monthly';
    priority: string;
  }> = [];

  const pushUrl = (
    routePath: string,
    lastmod: string,
    changefreq: 'daily' | 'weekly' | 'monthly',
    priority: string
  ) => {
    const loc = buildAbsoluteUrl(baseUrl, routePath);
    if (seen.has(loc)) return;
    seen.add(loc);
    urls.push({ loc, lastmod, changefreq, priority });
  };

  pushUrl('/', '2026-12-18', 'daily', '1.0');
  pushUrl('/ar', '2026-12-18', 'daily', '1.0');
  pushUrl('/en', '2026-12-18', 'daily', '1.0');

  pushUrl('/ai-governance', '2026-12-18', 'monthly', '0.7');
  pushUrl('/ar/ai-governance', '2026-12-18', 'monthly', '0.7');
  pushUrl('/en/ai-governance', '2026-12-18', 'monthly', '0.7');

  for (const section of SECTIONS) {
    pushUrl(`/sections/${section.id}`, '2026-12-18', 'weekly', '0.9');
    pushUrl(`/ar/sections/${section.id}`, '2026-12-18', 'weekly', '0.9');
    pushUrl(`/en/sections/${section.id}`, '2026-12-18', 'weekly', '0.9');
  }

  for (const seoEntry of SEO_TOOLS_LIST) {
    const tool = TOOLS.find((t) => t.id === seoEntry.toolId);
    const lastmod = tool?.lastVerified || '2026-12-18';
    pushUrl(`/${seoEntry.slug}`, lastmod, 'weekly', '0.8');
    pushUrl(`/ar/${seoEntry.slug}`, lastmod, 'weekly', '0.8');
    pushUrl(`/en/${seoEntry.slug}`, lastmod, 'weekly', '0.8');
  }

  for (const tool of TOOLS) {
    if (!getSeoToolByToolId(tool.id)) {
      pushUrl(
        `/tools/${tool.section}/${tool.slug}`,
        tool.lastVerified || '2026-12-18',
        tool.status === 'available' ? 'weekly' : 'monthly',
        tool.status === 'available' ? '0.8' : '0.4'
      );
    }
  }

  const rows = urls
    .map(
      (entry) => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>
    <lastmod>${escapeXml(entry.lastmod)}</lastmod>
    <changefreq>${escapeXml(entry.changefreq)}</changefreq>
    <priority>${escapeXml(entry.priority)}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${rows}
</urlset>
`;
}

export function buildRobotsTxt(origin: string): string {
  const baseUrl = normalizeOrigin(origin);
  return `User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${baseUrl}/sitemap.xml
`;
}

function upsertMetaTag(attrName: 'name' | 'property', attrValue: string, content: string) {
  if (typeof document === 'undefined') return;
  let el = document.querySelector(`meta[${attrName}="${attrValue}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLinkTag(rel: string, href: string) {
  if (typeof document === 'undefined') return;
  let el = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertHreflangTag(hreflang: string, href: string) {
  if (typeof document === 'undefined') return;
  let el = document.querySelector(`link[rel="alternate"][hreflang="${hreflang}"]`) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'alternate');
    el.setAttribute('hreflang', hreflang);
    el.setAttribute('data-managed-hreflang', 'true');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function removeManagedHreflangTags() {
  if (typeof document === 'undefined') return;
  const nodes = document.querySelectorAll('link[rel="alternate"][data-managed-hreflang="true"]');
  nodes.forEach((node) => node.remove());
}

export function applyPageSeo(payload: PageSeoPayload): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const origin = window.location.origin;
  const canonicalUrl = buildAbsoluteUrl(origin, payload.canonicalPath);
  const ogImageUrl = buildAbsoluteUrl(origin, payload.ogImagePath ?? DEFAULT_OG_IMAGE);
  const siteName = payload.lang === 'ar' ? SITE_NAME_AR : SITE_NAME_EN;

  document.title = payload.title;
  upsertMetaTag('name', 'description', payload.description);
  upsertMetaTag('name', 'robots', payload.robots ?? 'index, follow');

  if (payload.keywords && payload.keywords.length > 0) {
    upsertMetaTag('name', 'keywords', payload.keywords.join(', '));
  } else {
    const existingKw = document.querySelector('meta[name="keywords"]');
    if (existingKw) existingKw.remove();
  }

  // OpenGraph
  upsertMetaTag('property', 'og:type', 'website');
  upsertMetaTag('property', 'og:site_name', siteName);
  upsertMetaTag('property', 'og:locale', payload.lang === 'ar' ? 'ar_AR' : 'en_US');
  upsertMetaTag('property', 'og:url', canonicalUrl);
  upsertMetaTag('property', 'og:title', payload.title);
  upsertMetaTag('property', 'og:description', payload.description);
  upsertMetaTag('property', 'og:image', ogImageUrl);

  // Twitter / X
  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', payload.title);
  upsertMetaTag('name', 'twitter:description', payload.description);
  upsertMetaTag('name', 'twitter:image', ogImageUrl);

  // Canonical
  upsertLinkTag('canonical', canonicalUrl);

  // Hreflang alternate tags (ar, en, x-default)
  const cleanBase = payload.canonicalPath.replace(/^\/(ar|en)(?=\/|$)/, '') || '/';
  const hreflangPaths = payload.hreflangPaths ?? {
    ar: cleanBase === '/' ? '/ar' : `/ar${cleanBase}`,
    en: cleanBase === '/' ? '/en' : `/en${cleanBase}`,
    xDefault: cleanBase,
  };
  if (payload.robots?.includes('noindex')) {
    removeManagedHreflangTags();
  } else {
    upsertHreflangTag('ar', buildAbsoluteUrl(origin, hreflangPaths.ar));
    upsertHreflangTag('en', buildAbsoluteUrl(origin, hreflangPaths.en));
    upsertHreflangTag('x-default', buildAbsoluteUrl(origin, hreflangPaths.xDefault));
  }

  // Schema.org JSON-LD
  const scriptId = 'image-solutions-structured-data';
  let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
  if (payload.structuredData) {
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(payload.structuredData);
  } else if (scriptEl) {
    scriptEl.remove();
  }
}
