import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Check, Copy, Globe, Layers, Mail, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import {
  ABOUT_CONTACT_CONTENT,
  CONTACT_EMAIL,
  LEGAL_NAV_LABELS,
} from '../i18n/legalContent.ts';
import { localizePath } from '../i18n/languages.ts';
import { applyPageSeo } from '../lib/seo.ts';
import type { Language } from '../types/tools.ts';

interface AboutContactPageProps {
  forcedLang?: Language;
}

const PILLAR_ICONS = [ShieldCheck, Layers, Globe];

export function AboutContactPage({ forcedLang }: AboutContactPageProps = {}) {
  const { lang, setLang, ui } = useApp();
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (forcedLang && forcedLang !== lang) {
      setLang(forcedLang);
    }
  }, [forcedLang, lang, setLang]);

  const effectiveLang = forcedLang ?? lang;
  const content = ABOUT_CONTACT_CONTENT[effectiveLang];
  const labels = LEGAL_NAV_LABELS[effectiveLang];

  useEffect(() => {
    window.scrollTo(0, 0);
    applyPageSeo({
      title: content.metaTitle,
      description: content.metaDescription,
      canonicalPath: forcedLang ? `/${forcedLang}/about-contact` : '/about-contact',
      lang: effectiveLang,
      robots: 'index, follow',
    });
  }, [content.metaDescription, content.metaTitle, effectiveLang, forcedLang]);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable — user can still click mailto link.
    }
  };

  const handlePrepareMail = (event: React.FormEvent) => {
    event.preventDefault();
    const mailSubject = subject.trim() || `${ui.brandTitle} — Inquiry`;
    const bodyLines = [
      name.trim() ? `Name: ${name.trim()}` : '',
      email.trim() ? `Email: ${email.trim()}` : '',
      '',
      message.trim(),
    ]
      .filter((line, idx, arr) => line !== '' || idx === arr.length - 2)
      .join('\n');
    const href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(bodyLines)}`;
    window.location.href = href;
  };

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-10 md:px-8 md:py-14">
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
        <Link to={localizePath('/', forcedLang)} className="hover:text-[var(--text-primary)] hover:underline">
          {ui.homeBreadcrumb}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-[var(--text-primary)]">{labels.about}</span>
      </nav>

      {/* About Header */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 md:p-10">
        <p className="text-xs font-bold text-[var(--accent-text)]">{content.eyebrow}</p>
        <h1 className="mt-2 text-3xl md:text-4xl font-bold text-[var(--text-primary)]">
          {content.title}
        </h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-[var(--text-secondary)]">
          {content.lead}
        </p>

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {content.pillars.map((pillar, idx) => {
            const Icon = PILLAR_ICONS[idx] ?? ShieldCheck;
            return (
              <div
                key={pillar.title}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-5"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--purple-panel)] text-[var(--accent-text)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="mt-3 text-base font-bold text-[var(--text-primary)]">{pillar.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">{pillar.body}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-8 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-5 md:p-6">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">{content.visionHeading}</h2>
          <p className="mt-2 text-sm md:text-base leading-relaxed text-[var(--text-secondary)]">
            {content.visionBody}
          </p>
          <p className="mt-3 text-xs font-semibold text-[var(--accent-text)]">{labels.sisterNoteLabel}</p>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="mt-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 md:p-10">
        <h2 className="text-2xl font-bold text-[var(--text-primary)]">{content.contactHeading}</h2>
        <p className="mt-2 max-w-2xl text-sm md:text-base text-[var(--text-secondary)]">
          {content.contactLead}
        </p>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Contact Cards */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <Mail className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
                <span>{labels.contactCardTitle}</span>
              </div>
              <p className="mt-2 text-xs text-[var(--text-secondary)]">{labels.directEmailLabel}</p>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                dir="ltr"
                className="mt-1 inline-block font-mono-tabular text-sm font-bold text-[var(--accent-text)] hover:underline"
              >
                {CONTACT_EMAIL}
              </a>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                  )}
                  <span>{copied ? labels.copiedEmail : labels.copyEmail}</span>
                </button>
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{labels.openMailApp}</span>
                </a>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <Building2 className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
                <span>{labels.businessCardTitle}</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {labels.businessCardBody}
              </p>
            </div>
          </div>

          {/* Client-Side Email Draft Composer */}
          <form onSubmit={handlePrepareMail} className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-5 lg:col-span-7">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="contact-name" className="block text-xs font-semibold text-[var(--text-primary)]">
                  {labels.formNameLabel}
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={labels.formNamePlaceholder}
                  className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--btn-primary)] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="contact-email" className="block text-xs font-semibold text-[var(--text-primary)]">
                  {labels.formEmailLabel}
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={labels.formEmailPlaceholder}
                  className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--btn-primary)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="contact-subject" className="block text-xs font-semibold text-[var(--text-primary)]">
                {labels.formSubjectLabel}
              </label>
              <input
                id="contact-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={labels.formSubjectPlaceholder}
                className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--btn-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-xs font-semibold text-[var(--text-primary)]">
                {labels.formMessageLabel}
              </label>
              <textarea
                id="contact-message"
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={labels.formMessagePlaceholder}
                className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--btn-primary)] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg brand-gradient px-5 py-2 text-sm font-bold text-white hover:opacity-90 cursor-pointer"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span>{labels.formSendButton}</span>
              </button>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{labels.formHint}</p>
          </form>
        </div>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-sm">
          <div className="flex flex-wrap gap-4">
            <Link to={localizePath('/privacy-policy', forcedLang)} className="font-semibold text-[var(--accent-text)] hover:underline">
              {labels.privacy}
            </Link>
            <Link to={localizePath('/terms-of-use', forcedLang)} className="font-semibold text-[var(--accent-text)] hover:underline">
              {labels.terms}
            </Link>
          </div>
          <Link
            to={localizePath('/', forcedLang)}
            className="inline-flex min-h-[38px] items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            {labels.backToTools}
          </Link>
        </footer>
      </section>
    </div>
  );
}
