import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext.tsx';
import {
  LEGAL_LAST_UPDATED,
  LEGAL_NAV_LABELS,
  TERMS_CONTENT,
} from '../i18n/legalContent.ts';
import { localizePath } from '../i18n/languages.ts';
import { applyPageSeo } from '../lib/seo.ts';
import type { Language } from '../types/tools.ts';

interface TermsPageProps {
  forcedLang?: Language;
}

export function TermsPage({ forcedLang }: TermsPageProps = {}) {
  const { lang, setLang, ui } = useApp();

  useEffect(() => {
    if (forcedLang && forcedLang !== lang) {
      setLang(forcedLang);
    }
  }, [forcedLang, lang, setLang]);

  const effectiveLang = forcedLang ?? lang;
  const content = TERMS_CONTENT[effectiveLang];
  const labels = LEGAL_NAV_LABELS[effectiveLang];

  useEffect(() => {
    window.scrollTo(0, 0);
    applyPageSeo({
      title: content.metaTitle,
      description: content.metaDescription,
      canonicalPath: forcedLang ? `/${forcedLang}/terms-of-use` : '/terms-of-use',
      lang: effectiveLang,
      robots: 'index, follow',
    });
  }, [content.metaDescription, content.metaTitle, effectiveLang, forcedLang]);

  return (
    <div className="mx-auto max-w-[960px] px-4 py-10 md:px-8 md:py-14">
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
        <Link to={localizePath('/', forcedLang)} className="hover:text-[var(--text-primary)] hover:underline">
          {ui.homeBreadcrumb}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-[var(--text-primary)]">{labels.terms}</span>
      </nav>

      <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 md:p-10">
        <header className="border-b border-[var(--border-subtle)] pb-6">
          <p className="text-xs font-bold text-[var(--accent-text)]">{content.eyebrow}</p>
          <h1 className="mt-2 text-3xl md:text-4xl font-bold text-[var(--text-primary)]">
            {content.title}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            {content.lead}
          </p>
          <p className="mt-4 font-mono-tabular text-xs text-[var(--text-secondary)]">
            {labels.lastUpdated}: {LEGAL_LAST_UPDATED}
          </p>
        </header>

        <div className="mt-8 space-y-8">
          {content.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-xl font-bold text-[var(--text-primary)]">{section.heading}</h2>
              <div className="mt-3 space-y-3 text-sm md:text-base leading-relaxed text-[var(--text-secondary)]">
                {section.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
                {section.bullets && (
                  <ul className="list-disc space-y-2 ps-5 text-[var(--text-secondary)]">
                    {section.bullets.map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ))}
        </div>

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-sm">
          <div className="flex flex-wrap gap-4">
            <Link to={localizePath('/privacy-policy', forcedLang)} className="font-semibold text-[var(--accent-text)] hover:underline">
              {labels.privacy}
            </Link>
            <Link to={localizePath('/about-contact', forcedLang)} className="font-semibold text-[var(--accent-text)] hover:underline">
              {labels.about}
            </Link>
          </div>
          <Link
            to={localizePath('/', forcedLang)}
            className="inline-flex min-h-[38px] items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            {labels.backToTools}
          </Link>
        </footer>
      </article>
    </div>
  );
}
