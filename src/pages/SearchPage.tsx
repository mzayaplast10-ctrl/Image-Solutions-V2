import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext.tsx';
import { SearchBox } from '../components/search/SearchBox.tsx';
import { ToolCard } from '../components/tools/ToolCard.tsx';
import { applyPageSeo } from '../lib/seo.ts';
import { searchTools, suggestNearbyTools } from '../lib/search.ts';
import type { Language, SectionId } from '../types/tools.ts';

interface SearchPageProps {
  forcedLang?: Language;
}

export function SearchPage({ forcedLang }: SearchPageProps = {}) {
  const { lang, setLang, t } = useApp();
  const [params, setParams] = useSearchParams();
  const initialQ = params.get('q') ?? '';
  const [query, setQuery] = useState(initialQ);
  const [section, setSection] = useState<SectionId | 'all'>('all');

  useEffect(() => {
    if (forcedLang && forcedLang !== lang) {
      setLang(forcedLang);
    }
  }, [forcedLang, lang, setLang]);

  useEffect(() => {
    const effectiveLang = forcedLang ?? lang;
    applyPageSeo({
      title: query.trim()
        ? t(`نتائج البحث: ${query} | Image Solutions – حلول الصور`, `Search: ${query} | Image Solutions`)
        : t('البحث في أدوات Image Solutions – حلول الصور', 'Search Tools | Image Solutions'),
      description: t(
        'ابحث في جميع أدوات الصور وPDF والملفات والنصوص بالعربية والإنجليزية عبر محرك البحث الشامل.',
        'Search all Arabic and English Image, PDF, file, and text tools in one unified directory.'
      ),
      canonicalPath: forcedLang ? `/${forcedLang}/search` : '/search',
      hreflangPaths: { ar: '/ar/search', en: '/en/search', xDefault: '/search' },
      lang: effectiveLang,
      robots: query.trim() ? 'noindex, follow' : 'index, follow',
    });
  }, [query, forcedLang, lang, t]);

  useEffect(() => {
    setQuery(params.get('q') ?? '');
  }, [params]);

  const results = useMemo(() => searchTools(query, { section }), [query, section]);
  const nearby = useMemo(() => suggestNearbyTools(section, 6), [section]);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 md:px-8">
      <h1 className="text-3xl font-bold text-[var(--text-primary)]">
        {t('البحث الشامل في أدوات المنصة', 'Search All Platform Tools')}
      </h1>
      <p className="mt-2 text-base text-[var(--text-secondary)]">
        {t(
          'ابحث بالعربية أو الإنجليزية بالاسم أو المرادف أو الوصف أو الصيغة (مثل: تصغير، webp، ضغط، قص، 4K).',
          'Search in Arabic or English by name, synonym, format, or action (e.g., resize, webp, compress, 4K).'
        )}
      </p>

      <div className="mt-6">
        <SearchBox
          initialQuery={query}
          sectionScope={section}
          showSuggestionsDropdown={false}
          onQueryChange={(val) => {
            setQuery(val);
            if (val.trim()) {
              setParams({ q: val }, { replace: true });
            } else {
              setParams({}, { replace: true });
            }
          }}
        />
      </div>

      {/* Section filter buttons */}
      <div className="mt-5 flex flex-wrap gap-2">
        {(
          [
            { id: 'all', ar: 'كل الأقسام', en: 'All' },
            { id: 'image', ar: 'حلول الصور', en: 'Image' },
            { id: 'pdf', ar: 'حلول PDF', en: 'PDF' },
            { id: 'file', ar: 'حلول الملفات', en: 'Files' },
            { id: 'text', ar: 'حلول النصوص', en: 'Text' },
            { id: 'excel', ar: 'حلول Excel', en: 'Excel' },
            { id: 'color-design', ar: 'الألوان والتصميم', en: 'Color & Design' },
          ] as Array<{ id: SectionId | 'all'; ar: string; en: string }>
        ).map((sec) => (
          <button
            key={sec.id}
            type="button"
            onClick={() => setSection(sec.id)}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              section === sec.id
                ? 'bg-[var(--btn-primary)] text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
            }`}
          >
            {t(sec.ar, sec.en)}
          </button>
        ))}
      </div>

      <div className="mt-8">
        {results.length > 0 ? (
          <>
            <p className="mb-4 text-sm text-[var(--text-secondary)] font-mono-tabular">
              {t(`عدد النتائج: ${results.length}`, `Results: ${results.length}`)}
            </p>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((item) => (
                <ToolCard key={item.tool.id} tool={item.tool} langPrefix={forcedLang} />
              ))}
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {t(`لا توجد نتائج مطابقة لـ «${query}»`, `No matching tools for "${query}"`)}
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {t(
                'جرّب البحث بكلمة أخرى أو اختر إحدى الأدوات المتاحة حاليًا:',
                'Try another keyword or pick one of our active tools below:'
              )}
            </p>
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {nearby.map((tool) => (
                <ToolCard key={tool.id} tool={tool} langPrefix={forcedLang} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
