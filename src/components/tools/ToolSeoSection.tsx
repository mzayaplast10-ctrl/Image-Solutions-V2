import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ChevronDown, HelpCircle, Layers, Sparkles, Tag } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  SEO_TOOLS_CONFIG,
  getSeoToolBySlug,
  type SeoToolConfigEntry,
} from '../../config/seo-tools-config.ts';
import type { ToolDefinition } from '../../types/tools.ts';

interface ToolSeoSectionProps {
  seoConfig: SeoToolConfigEntry;
  tool: ToolDefinition;
  /** Preserve /ar or /en prefix if user is browsing a localized SEO URL */
  langPrefix?: 'ar' | 'en';
}

export function ToolSeoSection({ seoConfig, tool, langPrefix }: ToolSeoSectionProps) {
  const { lang, t } = useApp();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const locale = lang === 'ar' ? seoConfig.ar : seoConfig.en;
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const buildHref = (slug: string) => (langPrefix ? `/${langPrefix}/${slug}` : `/${slug}`);

  const relatedEntries = seoConfig.relatedSlugs
    .map((relSlug) => getSeoToolBySlug(relSlug))
    .filter((entry): entry is SeoToolConfigEntry => Boolean(entry));

  // If this tool is image-converter or one of its sub-routes, show quick conversion links
  const conversionSubRoutes =
    seoConfig.slug === 'image-converter' || seoConfig.parentSlug === 'image-converter'
      ? Object.values(SEO_TOOLS_CONFIG).filter(
          (entry) => entry.parentSlug === 'image-converter' && entry.slug !== seoConfig.slug
        )
      : [];

  return (
    <article className="mt-12 space-y-12 border-t border-[var(--border-subtle)] pt-10">
      {/* H1 & Intro Block */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 md:p-8">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--accent-text)]">
          <Sparkles className="h-4 w-4" />
          <span>{t(tool.categoryAr, tool.categoryEn)}</span>
          {seoConfig.parentSlug && (
            <>
              <span aria-hidden="true">·</span>
              <Link to={buildHref(seoConfig.parentSlug)} className="hover:underline">
                {t('العودة إلى محول الصور الشامل', 'Back to Universal Image Converter')}
              </Link>
            </>
          )}
        </div>

        <h1 className="mt-3 text-2xl md:text-4xl font-bold leading-tight text-[var(--text-primary)]">
          {locale.h1}
        </h1>

        <p className="mt-4 max-w-4xl text-base md:text-lg leading-relaxed text-[var(--text-secondary)]">
          {locale.intro}
        </p>

        <p className="mt-2.5 max-w-4xl text-sm leading-relaxed text-[var(--text-secondary)]">
          {locale.description}
        </p>

        {/* Top 5 Keywords */}
        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <Tag className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            {t('كلمات مفتاحية:', 'Popular searches:')}
          </span>
          {locale.keywords.map((kw) => (
            <span
              key={kw}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]"
            >
              {kw}
            </span>
          ))}
        </div>

        {/* Sub-route links for Image Converter */}
        {conversionSubRoutes.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              <Layers className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              {t('تحويلات سريعة مخصصة:', 'Dedicated format converters:')}
            </span>
            {seoConfig.parentSlug && (
              <Link
                to={buildHref('image-converter')}
                className="rounded-md border border-[var(--btn-primary)]/40 bg-[var(--purple-panel)]/40 px-3 py-1 text-xs font-semibold text-[var(--accent-text)] hover:bg-[var(--purple-panel)]"
              >
                {t('محول الصور الشامل', 'All Formats')}
              </Link>
            )}
            {conversionSubRoutes.map((sub) => (
              <Link
                key={sub.slug}
                to={buildHref(sub.slug)}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)] hover:text-[var(--accent-text)]"
              >
                {lang === 'ar' ? sub.ar.name : sub.en.name}
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 3 Numbered Steps */}
      <section aria-labelledby="seo-steps-heading">
        <h2 id="seo-steps-heading" className="text-2xl font-bold text-[var(--text-primary)]">
          {t(`طريقة استخدام ${locale.name} في 3 خطوات`, `How to Use ${locale.name} in 3 Steps`)}
        </h2>
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          {locale.steps.map((stepText, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--purple-panel)] font-mono-tabular text-sm font-bold text-[var(--accent-text)]">
                0{idx + 1}
              </div>
              <p className="mt-4 text-sm md:text-base leading-relaxed text-[var(--text-primary)]">
                {stepText}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ Accordion */}
      <section aria-labelledby="seo-faq-heading">
        <div className="flex items-center gap-2.5">
          <HelpCircle className="h-6 w-6 text-[var(--accent-text)]" />
          <h2 id="seo-faq-heading" className="text-2xl font-bold text-[var(--text-primary)]">
            {t(`الأسئلة الشائعة حول ${locale.name}`, `Frequently Asked Questions — ${locale.name}`)}
          </h2>
        </div>

        <div className="mt-5 space-y-3">
          {locale.faqs.map((faq, idx) => {
            const isOpen = openFaqIndex === idx;
            const panelId = `seo-faq-panel-${seoConfig.slug}-${idx}`;
            const btnId = `seo-faq-btn-${seoConfig.slug}-${idx}`;
            return (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-colors"
              >
                <h3>
                  <button
                    id={btnId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-start text-base font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[var(--accent-text)] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </h3>
                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={btnId}
                    className="border-t border-[var(--border-subtle)] bg-[var(--bg-page)]/60 px-5 py-4 text-sm md:text-base leading-relaxed text-[var(--text-secondary)]"
                  >
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Related Tools Internal Linking */}
      {relatedEntries.length > 0 && (
        <section aria-labelledby="seo-related-heading">
          <h2 id="seo-related-heading" className="text-2xl font-bold text-[var(--text-primary)]">
            {t('أدوات ذات صلة', 'Related Tools')}
          </h2>
          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
            {relatedEntries.map((rel) => {
              const relLocale = lang === 'ar' ? rel.ar : rel.en;
              return (
                <Link
                  key={rel.slug}
                  to={buildHref(rel.slug)}
                  className="group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--btn-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <div>
                    <h3 className="text-lg font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-text)]">
                      {relLocale.name}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {relLocale.intro}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center gap-1.5 text-xs font-bold text-[var(--accent-text)]">
                    <span>{t('افتح الأداة', 'Open Tool')}</span>
                    <ArrowIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </article>
  );
}
