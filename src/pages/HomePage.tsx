import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clock, FileSpreadsheet, FileText, FolderKanban, Image, Star, Type, X } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { GlobalDropOverlay } from '../components/home/GlobalDropOverlay.tsx';
import { HeroPrismBackdrop } from '../components/home/HeroPrismBackdrop.tsx';
import { HomeAmbientGlow } from '../components/home/HomeAmbientGlow.tsx';
import { ColorDesignSectionIcon } from '../components/icons/ColorDesignIcons.tsx';
import { SearchBox } from '../components/search/SearchBox.tsx';
import { ToolCard } from '../components/tools/ToolCard.tsx';
import { getToolSeoHref } from '../config/seo-tools-config.ts';
import { AdSlot } from '../components/ads/AdSlot.tsx';
import { getLocalizedSection } from '../i18n/languages.ts';
import {
  getLocalizedCategory,
  getLocalizedTool,
  TOOL_STATUS_LABELS,
} from '../i18n/toolCatalogTranslations.ts';
import { applyPageSeo, buildHomeStructuredData } from '../lib/seo.ts';
import { SECTIONS, TOOLS } from '../registry/tools.ts';
import type { Language, SectionId } from '../types/tools.ts';
import heroStudioImg from '../assets/images/hero_madymax_studio_1797357889781.jpg';

const SECTION_ICONS = {
  image: Image,
  pdf: FileText,
  file: FolderKanban,
  text: Type,
  excel: FileSpreadsheet,
  'color-design': ColorDesignSectionIcon,
};

const INITIAL_VISIBLE_COUNT = 32;

const FEATURED_TOOL_ORDER = [
  'video-trimmer-aspect-resizer',
  'screen-audio-webcam-recorder',
  'remove-background',
  'video-to-audio',
  'pro-qr-generator-scanner',
  'barcode-generator-scanner',
  'cv-resume-builder',
  'smart-text-diff-similarity',
  'slug-hashtag-seo-optimizer',
  'bulk-text-list-transformer',
  'excel-sheet-splitter-merger',
  'arabic-name-splitter-normalizer',
  'excel-duplicate-detector-comparator',
  'smart-name-national-id-sorter',
  'seamless-carousel-splitter',
  '3d-ken-burns-motion-photo',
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
    ui,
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
      title: `${ui.brandTitle} — ${ui.heroTitle}`,
      description: ui.heroSubtitle,
      canonicalPath: forcedLang ? `/${forcedLang}` : '/',
      lang: effectiveLang,
      robots: 'index, follow',
      structuredData: buildHomeStructuredData(effectiveLang, window.location.origin),
    });
  }, [forcedLang, lang, ui]);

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
      <GlobalDropOverlay forcedLang={forcedLang} />
      {/* Hero Section */}
      <section
        ref={heroSectionRef}
        className="hero-surface relative isolate overflow-hidden border-b border-[var(--border-subtle)]"
      >
        <HeroPrismBackdrop hostRef={heroSectionRef} />
        <div className="relative z-10 mx-auto max-w-[1280px] px-4 py-10 md:px-8 md:py-14">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="text-sm font-semibold text-[var(--accent-text)]">
                {ui.heroEyebrow}
              </p>
              <h1
                className="mt-3 font-bold tracking-tight text-[var(--text-primary)]"
                style={{ fontSize: 'clamp(2.1rem, 4vw, 3.5rem)', lineHeight: 1.15, textWrap: 'balance' }}
              >
                {ui.heroTitle}
              </h1>
              <p className="mt-4 max-w-2xl text-base md:text-lg leading-relaxed text-[var(--text-secondary)]">
                {ui.heroSubtitle}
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
                  <span>{ui.heroPrimaryCta}</span>
                  <ArrowIcon className="h-4 w-4" />
                </Link>
                <Link
                  to={forcedLang ? `/${forcedLang}/ai-image-generator` : '/ai-image-generator'}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <span>{ui.heroSecondaryCta}</span>
                </Link>
              </div>
            </div>

            {/* Hero Media Frame */}
            <div className="lg:col-span-5">
              <div className="relative w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card-contrast)] shadow-[0_12px_32px_-18px_rgba(0,0,0,0.22)] aspect-[4/3] sm:aspect-[16/10] lg:aspect-[5/4.6] min-h-[280px] sm:min-h-[340px] lg:min-h-[420px]">
                {!heroImgFailed ? (
                  <img
                    src={heroStudioImg}
                    alt={t('استوديو معالجة الصور والأدوات في Image Solutions – حلول الصور', 'Image Solutions digital media workspace')}
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover object-center"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-8 text-center">
                    <p className="text-lg font-bold text-[var(--text-primary)]">{ui.brandTitle}</p>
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
                    <span>{ui.favorites}</span>
                    <span className="font-mono-tabular text-xs font-semibold text-[var(--text-secondary)]">
                      ({favoriteTools.length})
                    </span>
                  </h2>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {favoriteTools.map((tool) => {
                    const localizedTool = getLocalizedTool(tool, lang);
                    return (
                    <div
                      key={tool.id}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] ps-2.5 pe-1 py-1 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]"
                    >
                      <Link
                        to={getToolSeoHref(tool, forcedLang)}
                        className="hover:text-[var(--accent-text)]"
                      >
                        {localizedTool.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(tool.id)}
                        aria-label={TOOL_STATUS_LABELS[lang].favRemoveAria(localizedTool.name)}
                        className="rounded p-0.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-amber-400 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    );
                  })}
                </div>
              </div>
            )}

            {recentTools.length > 0 && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                    <Clock className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
                    <span>{ui.recentlyUsed}</span>
                  </h2>
                  <button
                    type="button"
                    onClick={clearRecentTools}
                    className="text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline cursor-pointer"
                  >
                    {ui.clearHistory}
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {recentTools.map((tool) => (
                    <Link
                      key={tool.id}
                      to={getToolSeoHref(tool, forcedLang)}
                      className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)] hover:text-[var(--accent-text)]"
                    >
                      {getLocalizedTool(tool, lang).name}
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
              {ui.divisionsHeading}
            </h2>
            <p className="mt-2 text-base text-[var(--text-secondary)]">
              {ui.divisionsSubheading}
            </p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {SECTIONS.map((sec, index) => {
            const Icon = SECTION_ICONS[sec.id];
            const isColorDesign = sec.id === 'color-design';
            const secLocalized = getLocalizedSection(sec, lang);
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
                className="section-card-glow group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:border-[var(--btn-primary)]/45 hover:bg-[var(--bg-elevated)]"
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
                    {secLocalized.stageLabel ?? t(sec.stageLabelAr, sec.stageLabelEn)}
                  </div>

                  <h3 className="mt-1.5 text-xl font-bold text-[var(--text-primary)]">
                    {secLocalized.name}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {secLocalized.description}
                  </p>
                </div>

                <div className="mt-5 flex items-center gap-2 text-sm font-bold text-[var(--accent-text)]">
                  <span>{ui.exploreDivision}</span>
                  <ArrowIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* AdSense-Ready Slot between divisions and tools catalog (renders nothing while ADS_ENABLED is false) */}
      <AdSlot
        slotName="homeBetweenSections"
        format="horizontal"
        className="max-w-[1280px] px-4 pt-12 md:px-8"
      />

      {/* Active Platform Solutions Catalog (Featured 12 + Filter & Show More) */}
      <section id="tools-catalog" className="mx-auto max-w-[1280px] px-4 pt-16 md:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold text-[var(--text-primary)]">
              {activeDivision === 'all' && activeCategory === 'all' && visibleCount === INITIAL_VISIBLE_COUNT
                ? ui.catalogTitle(activeTools.length)
                : ui.catalogTitle(filteredTools.length)}
            </h2>
            <p className="mt-2 text-base text-[var(--text-secondary)]">
              {ui.catalogSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: ui.allLabel(activeTools.length) },
                { id: 'image', label: `${ui.navImage} (${imageCount})` },
                { id: 'pdf', label: `${ui.navPdf} (${pdfCount})` },
                { id: 'file', label: `${ui.navFiles} (${fileCount})` },
                { id: 'text', label: `${ui.navText} (${textCount})` },
                { id: 'excel', label: `${ui.navExcel} (${excelCount})` },
                { id: 'color-design', label: `${ui.navColors} (${colorDesignCount})` },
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
                {div.label}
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
              {ui.allCategories}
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
                {getLocalizedCategory(cat.ar, cat.en, lang)}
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
              {ui.showingCount(visibleTools.length, filteredTools.length)}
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
                  {ui.showMore(Math.min(remainingCount, INITIAL_VISIBLE_COUNT))}
                </button>
              )}
              {visibleCount > INITIAL_VISIBLE_COUNT && (
                <button
                  type="button"
                  onClick={() => setVisibleCount(INITIAL_VISIBLE_COUNT)}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  {ui.showLess}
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
