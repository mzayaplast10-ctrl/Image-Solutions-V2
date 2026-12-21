import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clock, FileSpreadsheet, FileText, FolderKanban, Image, Star, Type, X } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { HeroPrismBackdrop } from '../components/home/HeroPrismBackdrop.tsx';
import { HomeAmbientGlow } from '../components/home/HomeAmbientGlow.tsx';
import { ColorDesignSectionIcon } from '../components/icons/ColorDesignIcons.tsx';
import { SearchBox } from '../components/search/SearchBox.tsx';
import { ToolCard } from '../components/tools/ToolCard.tsx';
import { getToolSeoHref } from '../config/seo-tools-config.ts';
import { applyPageSeo, buildHomeStructuredData } from '../lib/seo.ts';
import { SECTIONS, TOOLS } from '../registry/tools.ts';
import type { Language, SectionId } from '../types/tools.ts';

const SECTION_ICONS = {
  image: Image,
  pdf: FileText,
  file: FolderKanban,
  text: Type,
  excel: FileSpreadsheet,
  'color-design': ColorDesignSectionIcon,
};

const INITIAL_VISIBLE_COUNT = 26;

const FEATURED_TOOL_ORDER = [
  'resize-image',
  'compress-image',
  'convert-image',
  'ai-image-generator',
  'crop-image',
  'remove-solid-background',
  'images-to-gif-maker',
  'favicon-generator',
  'merge-pdf',
  'compress-pdf',
  'pdf-editor',
  'word-pdf-converter',
  'csv-json-converter',
  'archive-zip-manager',
  'color-contrast-checker',
  'image-color-picker',
  'color-palette-generator',
  'css-gradient-generator',
  'color-wheel-meanings',
  'color-converter-shades',
  'mesh-gradient-glass',
  'color-mixer-matcher',
  'ui-theme-generator',
  'color-replacer-duotone',
  'css-box-shadow-neumorphism',
  'svg-background-pattern',
];

interface HomePageProps {
  forcedLang?: Language;
}

export function HomePage({ forcedLang }: HomePageProps = {}) {
  const {
    lang,
    setLang,
    t,
    favoriteToolIds,
    recentToolIds,
    toggleFavorite,
    clearRecentTools,
  } = useApp();
  const [activeDivision, setActiveDivision] = useState<'all' | SectionId>('all');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState<number>(INITIAL_VISIBLE_COUNT);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const belowHeroRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (forcedLang && forcedLang !== lang) {
      setLang(forcedLang);
    }
  }, [forcedLang, lang, setLang]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const effectiveLang = forcedLang ?? lang;
    applyPageSeo({
      title: t(
        'Image Solutions – حلول الصور | منصة حلول الصور والمستندات والملفات والنصوص',
        'Image Solutions — Image, PDF, File & Text Solutions'
      ),
      description: t(
        'منصة Image Solutions – حلول الصور: تحرير الصور، القص، الضغط، التحويل الشامل، المعالجة الجماعية، استوديو التصميم وتوليد الصور بالذكاء الاصطناعي.',
        'All-in-one client-side Image, PDF, file, and text platform: resize, crop, compress, batch process, design templates, and generate 4K AI images.'
      ),
      canonicalPath: forcedLang ? `/${forcedLang}` : '/',
      hreflangPaths: { ar: '/ar', en: '/en', xDefault: '/' },
      lang: effectiveLang,
      robots: 'index, follow',
      structuredData: buildHomeStructuredData(effectiveLang, window.location.origin),
    });
  }, [forcedLang, lang, t]);

  const activeTools = useMemo(() => {
    const seen = new Set<string>();
    return TOOLS.filter((tool) => {
      if (tool.status !== 'available' || seen.has(tool.id)) return false;
      seen.add(tool.id);
      return true;
    });
  }, []);
  const imageCount = useMemo(() => activeTools.filter((t) => t.section === 'image').length, [activeTools]);
  const pdfCount = useMemo(() => activeTools.filter((t) => t.section === 'pdf').length, [activeTools]);
  const fileCount = useMemo(() => activeTools.filter((t) => t.section === 'file').length, [activeTools]);
  const textCount = useMemo(() => activeTools.filter((t) => t.section === 'text').length, [activeTools]);
  const excelCount = useMemo(() => activeTools.filter((t) => t.section === 'excel').length, [activeTools]);
  const colorDesignCount = useMemo(() => activeTools.filter((t) => t.section === 'color-design').length, [activeTools]);

  const toolById = useMemo(() => new Map(TOOLS.map((tool) => [tool.id, tool])), []);
  const favoriteTools = useMemo(
    () => favoriteToolIds.map((id) => toolById.get(id)).filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [favoriteToolIds, toolById]
  );
  const recentTools = useMemo(
    () => recentToolIds.map((id) => toolById.get(id)).filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [recentToolIds, toolById]
  );

  const divisionTools = useMemo(() => {
    if (activeDivision === 'all') {
      const rankMap = new Map(FEATURED_TOOL_ORDER.map((id, idx) => [id, idx]));
      return [...activeTools].sort((a, b) => {
        const ra = rankMap.get(a.id) ?? Number.MAX_SAFE_INTEGER;
        const rb = rankMap.get(b.id) ?? Number.MAX_SAFE_INTEGER;
        return ra - rb;
      });
    }
    return activeTools.filter((tool) => tool.section === activeDivision);
  }, [activeTools, activeDivision]);

  const categories = useMemo(() => {
    const map = new Map<string, { ar: string; en: string }>();
    for (const tool of divisionTools) {
      map.set(tool.categoryEn, { ar: tool.categoryAr, en: tool.categoryEn });
    }
    return Array.from(map.values());
  }, [divisionTools]);

  const filteredTools = useMemo(() => {
    if (activeCategory === 'all') return divisionTools;
    return divisionTools.filter((tool) => tool.categoryEn === activeCategory);
  }, [divisionTools, activeCategory]);

  const visibleTools = useMemo(
    () => filteredTools.slice(0, visibleCount),
    [filteredTools, visibleCount]
  );

  const remainingCount = Math.max(0, filteredTools.length - visibleTools.length);

  const prefixHref = (path: string) => {
    if (!forcedLang) return path;
    return path === '/' ? `/${forcedLang}` : `/${forcedLang}${path}`;
  };

  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div>
      {/* Hero Section */}
      <section
        ref={heroSectionRef}
        className="hero-surface relative isolate overflow-hidden border-b border-[var(--border-subtle)]"
      >
        <HeroPrismBackdrop hostRef={heroSectionRef} />
        <div className="relative z-10 mx-auto max-w-[1280px] px-4 py-12 md:px-8 md:py-16">
          <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="text-sm font-semibold text-[var(--accent-text)]">
                {t('منصة أدوات احترافية موحدة · معالجة محلية سريعة', 'Unified Tools Platform · Fast Local Processing')}
              </p>
              <h1
                className="mt-3 font-bold tracking-tight text-[var(--text-primary)]"
                style={{ fontSize: 'clamp(2.1rem, 4vw, 3.5rem)', lineHeight: 1.15, textWrap: 'balance' }}
              >
                {t(
                  'كل حلول الصور والمستندات والملفات وExcel في مساحة عمل واحدة',
                  'Every Image, PDF, File, Text & Excel Solution in One Workspace'
                )}
              </h1>
              <p className="mt-4 max-w-2xl text-base md:text-lg leading-relaxed text-[var(--text-secondary)]">
                {t(
                  'ابدأ الآن بقسم حلول الصور الكامل: تغيير الحجم، القص التفاعلي، الضغط، تحويل الصيغ، المعالجة الجماعية، وتوليد الصور بدقة تصل إلى 4K.',
                  'Start immediately with Image Solutions: precision resize, 8-handle crop, compression, format conversion, batch queue, and 4K AI generation.'
                )}
              </p>

              {/* Global Search Engine */}
              <div className="mt-7 max-w-2xl">
                <SearchBox />
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <Link
                  to={forcedLang ? `/${forcedLang}/resize-image` : '/resize-image'}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-lg brand-gradient px-6 py-2.5 text-sm font-bold text-white hover:opacity-90"
                >
                  <span>{t('افتح محرر الصور الآن', 'Launch Image Workbench')}</span>
                  <ArrowIcon className="h-4 w-4" />
                </Link>
                <Link
                  to={forcedLang ? `/${forcedLang}/ai-image-generator` : '/ai-image-generator'}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <span>{t('توليد صور 1K / 2K / 4K', 'Generate 1K / 2K / 4K AI Images')}</span>
                </Link>
              </div>
            </div>

            {/* Hero Media Frame */}
            <div className="lg:col-span-5">
              <div className="h-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card-contrast)]">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_madymax_studio_1797357889781.jpg"
                    alt={t('استوديو معالجة الصور والأدوات في Image Solutions – حلول الصور', 'Image Solutions digital media workspace')}
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full min-h-[260px] w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full min-h-[260px] items-center justify-center p-8 text-center">
                    <p className="text-lg font-bold text-[var(--text-primary)]">{t('Image Solutions – حلول الصور', 'Image Solutions')}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Below-Hero Sections with Soft Mouse-Tracking Ambient Backlight Glow */}
      <div ref={belowHeroRef} className="home-ambient-zone relative isolate overflow-hidden">
        <HomeAmbientGlow hostRef={belowHeroRef} />
        <div className="relative z-10">
      {/* Compact Favorites & Recently Used Shelves */}
      {(favoriteTools.length > 0 || recentTools.length > 0) && (
        <section className="mx-auto max-w-[1280px] px-4 pt-10 md:px-8">
          <div
            className={`grid grid-cols-1 gap-4 ${
              favoriteTools.length > 0 && recentTools.length > 0 ? 'lg:grid-cols-2' : ''
            }`}
          >
            {favoriteTools.length > 0 && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                    <span>{t('المفضلة', 'Favorites')}</span>
                    <span className="font-mono-tabular text-xs font-semibold text-[var(--text-secondary)]">
                      ({favoriteTools.length})
                    </span>
                  </h2>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {favoriteTools.map((tool) => (
                    <div
                      key={tool.id}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] ps-2.5 pe-1 py-1 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]"
                    >
                      <Link
                        to={getToolSeoHref(tool, forcedLang)}
                        className="hover:text-[var(--accent-text)]"
                      >
                        {t(tool.nameAr, tool.nameEn)}
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(tool.id)}
                        aria-label={t(`إزالة ${tool.nameAr} من المفضلة`, `Remove ${tool.nameEn} from favorites`)}
                        className="rounded p-0.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-amber-400 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {recentTools.length > 0 && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                    <Clock className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
                    <span>{t('المستخدمة مؤخراً', 'Recently Used')}</span>
                  </h2>
                  <button
                    type="button"
                    onClick={clearRecentTools}
                    className="text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline cursor-pointer"
                  >
                    {t('مسح السجل', 'Clear')}
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {recentTools.map((tool) => (
                    <Link
                      key={tool.id}
                      to={getToolSeoHref(tool, forcedLang)}
                      className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)] hover:text-[var(--accent-text)]"
                    >
                      {t(tool.nameAr, tool.nameEn)}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Five Main Platform Sections */}
      <section className="mx-auto max-w-[1280px] px-4 pt-14 md:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold text-[var(--text-primary)]">
              {t('الأقسام الستة الرئيسية للمنصة', 'Six Core Platform Divisions')}
            </h2>
            <p className="mt-2 text-base text-[var(--text-secondary)]">
              {t(
                'كل قسم يمتلك صفحته المستقلة وأدواته المتخصصة ومساحة العمل الملائمة لنوع الملف.',
                'Each division has its own dedicated hub, specialized tools, and file-native workspace.'
              )}
            </p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {SECTIONS.map((sec, index) => {
            const Icon = SECTION_ICONS[sec.id];
            const isColorDesign = sec.id === 'color-design';
            const isActiveDivision = true;
            return (
              <Link
                key={sec.id}
                to={prefixHref(`/sections/${sec.id}`)}
                onPointerMove={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  const x = event.clientX - rect.left;
                  const y = event.clientY - rect.top;
                  event.currentTarget.style.setProperty('--card-mx', `${x.toFixed(1)}px`);
                  event.currentTarget.style.setProperty('--card-my', `${y.toFixed(1)}px`);
                }}
                className={`section-card-glow group flex flex-col justify-between rounded-xl border p-6 ${
                  isActiveDivision
                    ? 'border-[var(--btn-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-text)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    {isColorDesign ? (
                      <ColorDesignSectionIcon className="h-11 w-11 shrink-0 drop-shadow-sm" />
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
                        <Icon className="h-5 w-5" />
                      </div>
                    )}
                    <span className="font-mono-tabular text-xs font-bold text-[var(--text-secondary)]">
                      0{index + 1}
                    </span>
                  </div>

                  <div className="mt-4 text-xs font-semibold text-[var(--accent-text)]">
                    {t(sec.stageLabelAr, sec.stageLabelEn)}
                  </div>

                  <h3 className="mt-1.5 text-xl font-bold text-[var(--text-primary)]">
                    {t(sec.nameAr, sec.nameEn)}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {t(sec.descriptionAr, sec.descriptionEn)}
                  </p>
                </div>

                <div className="mt-5 flex items-center gap-2 text-sm font-bold text-[var(--accent-text)]">
                  <span>{t('تصفح القسم', 'Explore Division')}</span>
                  <ArrowIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Active Platform Solutions Catalog (Featured 12 + Filter & Show More) */}
      <section id="tools-catalog" className="mx-auto max-w-[1280px] px-4 pt-16 md:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold text-[var(--text-primary)]">
              {activeDivision === 'all' && activeCategory === 'all' && visibleCount === INITIAL_VISIBLE_COUNT
                ? t(
                    `أبرز الأدوات في المنصة (${activeTools.length} أداة نشطة)`,
                    `Featured Platform Tools (${activeTools.length} Active)`
                  )
                : t(
                    `الأدوات المطابقة (${filteredTools.length} أداة)`,
                    `Matching Tools (${filteredTools.length})`
                  )}
            </h2>
            <p className="mt-2 text-base text-[var(--text-secondary)]">
              {t(
                'جميع هذه الأدوات تعمل فعليًا الآن وتفتح في مساحة عمل تفاعلية فورية مع رابط سيو مخصص.',
                'Every tool listed below runs live inside an interactive workbench with its own dedicated SEO route.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', ar: `الكل (${activeTools.length})`, en: `All (${activeTools.length})` },
                { id: 'image', ar: `الصور (${imageCount})`, en: `Images (${imageCount})` },
                { id: 'pdf', ar: `PDF (${pdfCount})`, en: `PDF (${pdfCount})` },
                { id: 'file', ar: `الملفات (${fileCount})`, en: `Files (${fileCount})` },
                { id: 'text', ar: `النصوص (${textCount})`, en: `Text (${textCount})` },
                { id: 'excel', ar: `Excel (${excelCount})`, en: `Excel (${excelCount})` },
                { id: 'color-design', ar: `الألوان والتصميم (${colorDesignCount})`, en: `Color & Design (${colorDesignCount})` },
              ] as const
            ).map((div) => (
              <button
                key={div.id}
                type="button"
                onClick={() => {
                  setActiveDivision(div.id);
                  setActiveCategory('all');
                  setVisibleCount(INITIAL_VISIBLE_COUNT);
                }}
                className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  activeDivision === div.id
                    ? 'brand-gradient text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {t(div.ar, div.en)}
              </button>
            ))}
          </div>
        </div>

        {categories.length > 1 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveCategory('all');
                setVisibleCount(INITIAL_VISIBLE_COUNT);
              }}
              className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                activeCategory === 'all'
                  ? 'bg-[var(--btn-primary)] text-white'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              {t('كل التصنيفات', 'All Categories')}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.en}
                type="button"
                onClick={() => {
                  setActiveCategory(cat.en);
                  setVisibleCount(INITIAL_VISIBLE_COUNT);
                }}
                className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                  activeCategory === cat.en
                    ? 'bg-[var(--btn-primary)] text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {t(cat.ar, cat.en)}
              </button>
            ))}
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleTools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} langPrefix={forcedLang} />
          ))}
        </div>

        {/* Pagination / Show More Controls */}
        {filteredTools.length > INITIAL_VISIBLE_COUNT && (
          <div className="mt-8 flex flex-col items-center gap-3">
            <p className="font-mono-tabular text-xs text-[var(--text-secondary)]">
              {t(
                `عرض ${visibleTools.length} من أصل ${filteredTools.length} أداة`,
                `Showing ${visibleTools.length} of ${filteredTools.length} tools`
              )}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {remainingCount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setVisibleCount((prev) =>
                      Math.min(filteredTools.length, prev + INITIAL_VISIBLE_COUNT)
                    )
                  }
                  className="inline-flex min-h-[42px] items-center justify-center rounded-lg brand-gradient px-6 py-2 text-sm font-bold text-white transition-opacity hover:opacity-90"
                >
                  {t(
                    `عرض المزيد (${Math.min(remainingCount, INITIAL_VISIBLE_COUNT)} إضافية)`,
                    `Show More (+${Math.min(remainingCount, INITIAL_VISIBLE_COUNT)})`
                  )}
                </button>
              )}
              {visibleCount > INITIAL_VISIBLE_COUNT && (
                <button
                  type="button"
                  onClick={() => setVisibleCount(INITIAL_VISIBLE_COUNT)}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  {t('عرض أقل', 'Show Less')}
                </button>
              )}
            </div>
          </div>
        )}
      </section>
        </div>
      </div>
    </div>
  );
}
