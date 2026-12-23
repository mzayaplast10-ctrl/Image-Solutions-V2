import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ChevronDown, HelpCircle, Layers, Sparkles, Tag } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  SEO_TOOLS_CONFIG,
  getSeoToolBySlug,
  type SeoToolConfigEntry,
} from '../../config/seo-tools-config.ts';
import { AdSlot } from '../ads/AdSlot.tsx';
import { isAdExcludedTool } from '../../config/adsConfig.ts';
import { buildLocalizedToolFaqs } from '../../i18n/languages.ts';
import { getLocalizedTool } from '../../i18n/toolCatalogTranslations.ts';
import { TOOLS } from '../../registry/tools.ts';
import type { Language, ToolDefinition } from '../../types/tools.ts';

interface ToolSeoSectionProps {
  seoConfig: SeoToolConfigEntry;
  tool: ToolDefinition;
  /** Preserve localized language prefix (e.g. /ar, /en, /es, /fr, /de, /it, /pt, /ru, /zh, /ja, /ko, /hi, /bn, /tr, /id) */
  langPrefix?: Language;
}

export function ToolSeoSection({ seoConfig, tool, langPrefix }: ToolSeoSectionProps) {
  const { lang, t, ui } = useApp();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const locale = lang === 'ar' ? seoConfig.ar : seoConfig.en;
  const isRichLocale = lang === 'ar' || lang === 'en';
  const locTool = getLocalizedTool(tool, lang);
  const displayName = isRichLocale ? locale.name : locTool.name;
  const displayH1 = isRichLocale ? locale.h1 : locTool.name;
  const displayIntro = isRichLocale ? locale.intro : locTool.shortDesc;
  const faqs = isRichLocale ? locale.faqs : buildLocalizedToolFaqs(tool, lang);
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const buildHref = (slug: string) => (langPrefix ? `/${langPrefix}/${slug}` : `/${slug}`);

  const relatedEntries = seoConfig.relatedSlugs
    .map((relSlug) => getSeoToolBySlug(relSlug))
    .filter((entry): entry is SeoToolConfigEntry => Boolean(entry));

  const rootParentSlug = seoConfig.parentSlug ?? seoConfig.slug;
  const parentEntry = seoConfig.parentSlug ? getSeoToolBySlug(seoConfig.parentSlug) : undefined;
  const siblingSubRoutes = Object.values(SEO_TOOLS_CONFIG).filter(
    (entry) => entry.parentSlug === rootParentSlug && entry.slug !== seoConfig.slug
  );

  return (
    <article className="mt-12 space-y-12 border-t border-[var(--border-subtle)] pt-10">
      {/* H1 & Intro Block */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 md:p-8">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--accent-text)]">
          <Sparkles className="h-4 w-4" />
          <span>{locTool.category}</span>
          {parentEntry && (
            <>
              <span aria-hidden="true">·</span>
              <Link to={buildHref(parentEntry.slug)} className="hover:underline">
                {t(`العودة إلى ${parentEntry.ar.name}`, `Back to ${parentEntry.en.name}`)}
              </Link>
            </>
          )}
        </div>

        <h1 className="mt-3 text-2xl md:text-4xl font-bold leading-tight text-[var(--text-primary)]">
          {displayH1}
        </h1>

        <p className="mt-4 max-w-4xl text-base md:text-lg leading-relaxed text-[var(--text-secondary)]">
          {displayIntro}
        </p>

        {isRichLocale && (
          <p className="mt-2.5 max-w-4xl text-sm leading-relaxed text-[var(--text-secondary)]">
            {locale.description}
          </p>
        )}

        {/* Top 5 Keywords */}
        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <Tag className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            {ui.keywordsLabel}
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

        {/* Sub-route & bidirectional mode links */}
        {(parentEntry || siblingSubRoutes.length > 0) && (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              <Layers className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              {t('أوضاع التحويل والعمل المرتبطة:', 'Direct conversion & mode shortcuts:')}
            </span>
            {parentEntry && (
              <Link
                to={buildHref(parentEntry.slug)}
                className="rounded-md border border-[var(--btn-primary)]/40 bg-[var(--purple-panel)]/40 px-3 py-1 text-xs font-semibold text-[var(--accent-text)] hover:bg-[var(--purple-panel)]"
              >
                {lang === 'ar' ? parentEntry.ar.name : parentEntry.en.name}
              </Link>
            )}
            {siblingSubRoutes.map((sub) => (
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

      {/* AdSense-Ready Slot above How-to Guide & FAQ (renders nothing while ADS_ENABLED is false) */}
      {!isAdExcludedTool(tool.id) && (
        <AdSlot slotName="toolGuideTop" format="auto" />
      )}

      {/* 3 Numbered Steps */}
      <section aria-labelledby="seo-steps-heading">
        <h2 id="seo-steps-heading" className="text-2xl font-bold text-[var(--text-primary)]">
          {ui.stepsHeading(displayName)}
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
          <div>
            <h2 id="seo-faq-heading" className="text-2xl font-bold text-[var(--text-primary)]">
              {ui.faqTitle(displayName)}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">{ui.faqSubtitle}</p>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {faqs.map((faq, idx) => {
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
            {ui.relatedTools}
          </h2>
          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
            {relatedEntries.map((rel) => {
              const relLocale = lang === 'ar' ? rel.ar : rel.en;
              const relTool = !isRichLocale ? TOOLS.find((cand) => cand.id === rel.toolId) : undefined;
              const relLoc = relTool ? getLocalizedTool(relTool, lang) : null;
              return (
                <Link
                  key={rel.slug}
                  to={buildHref(rel.slug)}
                  className="group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--btn-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <div>
                    <h3 className="text-lg font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-text)]">
                      {relLoc ? relLoc.name : relLocale.name}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {relLoc ? relLoc.shortDesc : relLocale.intro}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center gap-1.5 text-xs font-bold text-[var(--accent-text)]">
                    <span>{ui.openTool}</span>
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
