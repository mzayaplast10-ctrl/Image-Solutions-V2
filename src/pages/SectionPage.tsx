import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext.tsx';
import { SearchBox } from '../components/search/SearchBox.tsx';
import { ToolCard } from '../components/tools/ToolCard.tsx';
import { ColorDesignSectionIcon } from '../components/icons/ColorDesignIcons.tsx';
import { applyPageSeo, buildSectionStructuredData } from '../lib/seo.ts';
import { SECTIONS, getToolsBySection } from '../registry/tools.ts';
import type { Language, SectionId } from '../types/tools.ts';

interface SectionPageProps {
  forcedLang?: Language;
}

export function SectionPage({ forcedLang }: SectionPageProps = {}) {
  const { sectionId } = useParams<{ sectionId: string }>();
  const { lang, setLang, t } = useApp();
  const [categoryFilter, setCategoryFilter] = useState('all');

  useEffect(() => {
    if (forcedLang && forcedLang !== lang) {
      setLang(forcedLang);
    }
  }, [forcedLang, lang, setLang]);

  const section = SECTIONS.find((s) => s.id === sectionId);
  const tools = useMemo(() => (section ? getToolsBySection(section.id) : []), [section]);

  useEffect(() => {
    setCategoryFilter('all');
    if (typeof window === 'undefined') return;
    const effectiveLang = forcedLang ?? lang;
    if (section) {
      applyPageSeo({
        title: `${t(section.nameAr, section.nameEn)} | ${t('Image Solutions – حلول الصور', 'Image Solutions')}`,
        description: t(section.descriptionAr, section.descriptionEn),
        canonicalPath: forcedLang ? `/${forcedLang}/sections/${section.id}` : `/sections/${section.id}`,
        hreflangPaths: {
          ar: `/ar/sections/${section.id}`,
          en: `/en/sections/${section.id}`,
          xDefault: `/sections/${section.id}`,
        },
        lang: effectiveLang,
        robots: 'index, follow',
        structuredData: buildSectionStructuredData(
          section,
          tools,
          effectiveLang,
          window.location.origin,
          forcedLang
        ),
      });
    } else {
      applyPageSeo({
        title: t('القسم غير موجود | Image Solutions – حلول الصور', 'Section Not Found | Image Solutions'),
        description: t('تعذّر العثور على القسم المطلوب.', 'Requested section not found.'),
        canonicalPath: '/',
        lang: effectiveLang,
        robots: 'noindex, follow',
      });
    }
  }, [section, tools, forcedLang, lang, t]);

  if (!section) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-16 text-center md:px-8">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">
          {t('القسم غير موجود', 'Section Not Found')}
        </h1>
        <Link
          to="/"
          className="mt-4 inline-flex rounded-lg brand-gradient px-5 py-2.5 text-sm font-semibold text-white"
        >
          {t('العودة للرئيسية', 'Back to Home')}
        </Link>
      </div>
    );
  }

  const availableTools = tools.filter((tool) => tool.status === 'available');
  const upcomingTools = tools.filter((tool) => tool.status !== 'available');

  const categories = Array.from(
    new Map(
      tools.map((tool) => {
        const key = lang === 'ar' ? tool.categoryAr : tool.categoryEn;
        return [key, { key, ar: tool.categoryAr, en: tool.categoryEn }];
      })
    ).values()
  );

  const filterList = (list: typeof tools) =>
    categoryFilter === 'all'
      ? list
      : list.filter((tool) => (lang === 'ar' ? tool.categoryAr : tool.categoryEn) === categoryFilter);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 md:px-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-6 text-xs text-[var(--text-secondary)]">
        <Link to={forcedLang ? `/${forcedLang}` : '/'} className="hover:text-[var(--text-primary)] hover:underline">
          {t('الرئيسية', 'Home')}
        </Link>
        <span className="mx-2">/</span>
        <span className="font-semibold text-[var(--text-primary)]">{t(section.nameAr, section.nameEn)}</span>
      </nav>

      {/* Section Header */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 md:p-8">
        <div className="flex flex-wrap items-center gap-4">
          {section.id === 'color-design' && (
            <ColorDesignSectionIcon className="h-14 w-14 shrink-0 drop-shadow-md" />
          )}
          <div>
            <span className="text-xs font-bold text-[var(--accent-text)]">
              {t(section.stageLabelAr, section.stageLabelEn)}
            </span>
            <h1 className="mt-1 text-3xl md:text-4xl font-bold text-[var(--text-primary)]">
              {t(section.nameAr, section.nameEn)}
            </h1>
          </div>
        </div>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-[var(--text-secondary)]">
          {t(section.descriptionAr, section.descriptionEn)}
        </p>

        <div className="mt-6 max-w-2xl">
          <SearchBox sectionScope={section.id as SectionId} />
        </div>
      </div>

      {/* Category Filter */}
      {categories.length > 1 && (
        <div className="mt-8 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              categoryFilter === 'all'
                ? 'bg-[var(--btn-primary)] text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
            }`}
          >
            {t('كل التصنيفات', 'All Categories')}
          </button>
          {categories.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setCategoryFilter(c.key)}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                categoryFilter === c.key
                  ? 'bg-[var(--btn-primary)] text-white'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
              }`}
            >
              {t(c.ar, c.en)}
            </button>
          ))}
        </div>
      )}

      {/* Available Tools */}
      {filterList(availableTools).length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            {t('الأدوات المتاحة وتعمل الآن', 'Active & Working Tools')}
          </h2>
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filterList(availableTools).map((tool) => (
              <ToolCard key={tool.id} tool={tool} langPrefix={forcedLang} />
            ))}
          </div>
        </section>
      )}

      {/* Upcoming Tools */}
      {filterList(upcomingTools).length > 0 && (
        <section className="mt-12">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[var(--text-primary)]">
                  {t('أدوات قادمة في المراحل المجدولة', 'Upcoming Scheduled Tools')}
                </h2>
                <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                  {t(
                    'هذه الأدوات مسجلة ضمن خارطة الطريق الرسمية ولن تُفعّل إلا بعد بنائها واختبارها بالكامل واعتمادها.',
                    'These tools are registered on our official roadmap and will only become active after full engineering & QA approval.'
                  )}
                </p>
              </div>
              {section.id === 'image' && (
                <Link
                  to={forcedLang ? `/${forcedLang}/ai-governance` : '/ai-governance'}
                  className="inline-flex min-h-[38px] items-center rounded-lg border border-[var(--btn-primary)] bg-[var(--bg-surface)] px-4 py-1.5 text-xs font-bold text-[var(--accent-text)] hover:bg-[var(--bg-elevated)]"
                >
                  {t('مصفوفة قرارات الذكاء الاصطناعي والتراخيص', 'AI Decisions & Licensing Matrix')}
                </Link>
              )}
            </div>
            <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filterList(upcomingTools).map((tool) => (
                <ToolCard key={tool.id} tool={tool} langPrefix={forcedLang} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
