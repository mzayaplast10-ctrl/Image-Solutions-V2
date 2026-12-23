import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Search, X, ArrowUpLeft, ArrowUpRight } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { getToolSeoHref } from '../../config/seo-tools-config.ts';
import { extractLangPrefix } from '../../i18n/languages.ts';
import { getLocalizedTool } from '../../i18n/toolCatalogTranslations.ts';
import { searchTools, suggestNearbyTools } from '../../lib/search.ts';
import type { SectionId, ToolDefinition } from '../../types/tools.ts';

interface SearchBoxProps {
  initialQuery?: string;
  sectionScope?: SectionId | 'all';
  onQueryChange?: (q: string) => void;
  showSuggestionsDropdown?: boolean;
  placeholderAr?: string;
  placeholderEn?: string;
}

export function SearchBox({
  initialQuery = '',
  sectionScope = 'all',
  onQueryChange,
  showSuggestionsDropdown = true,
  placeholderAr,
  placeholderEn,
}: SearchBoxProps) {
  const { lang, t, ui } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const activeLangPrefix = extractLangPrefix(location.pathname);
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState(initialQuery);
  const [selectedSection, setSelectedSection] = useState<SectionId | 'all'>(sectionScope);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setSelectedSection(sectionScope);
  }, [sectionScope]);

  const results = useMemo(() => {
    if (!query.trim()) return [];
    return searchTools(query, { section: selectedSection, limit: 8 });
  }, [query, selectedSection]);

  const nearby = useMemo(() => suggestNearbyTools(selectedSection, 4), [selectedSection]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleInputChange = (val: string) => {
    setQuery(val);
    setActiveIndex(-1);
    setIsOpen(true);
    onQueryChange?.(val);
  };

  const handleClear = () => {
    setQuery('');
    setActiveIndex(-1);
    setIsOpen(false);
    onQueryChange?.('');
  };

  const navigateToTool = (tool: Pick<ToolDefinition, 'id' | 'section' | 'slug'>) => {
    setIsOpen(false);
    navigate(getToolSeoHref(tool, activeLangPrefix));
  };

  const searchBaseHref = activeLangPrefix ? `/${activeLangPrefix}/search` : '/search';

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      return;
    }
    if (!showSuggestionsDropdown || !query.trim()) {
      if (e.key === 'Enter' && query.trim()) {
        e.preventDefault();
        navigate(`${searchBaseHref}?q=${encodeURIComponent(query.trim())}`);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIsOpen(true);
      setActiveIndex((prev) => (prev + 1 < results.length ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 >= 0 ? prev - 1 : results.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && results[activeIndex]) {
        const chosen = results[activeIndex].tool;
        navigateToTool(chosen);
      } else {
        setIsOpen(false);
        navigate(`${searchBaseHref}?q=${encodeURIComponent(query.trim())}`);
      }
    }
  };

  const ArrowIcon = lang === 'ar' ? ArrowUpLeft : ArrowUpRight;

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--text-secondary)] start-4"
          />
          <input
            type="search"
            role="combobox"
            aria-expanded={showSuggestionsDropdown && isOpen && query.trim().length > 0}
            aria-controls={listboxId}
            aria-activedescendant={activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined}
            aria-label={t('ابحث في أدوات المنصة', 'Search platform tools')}
            value={query}
            onChange={(e) => handleInputChange(e.target.value)}
            onFocus={() => setIsOpen(true)}
            onKeyDown={handleKeyDown}
            placeholder={
              placeholderAr && placeholderEn
                ? t(placeholderAr, placeholderEn)
                : ui.searchPlaceholder
            }
            className="min-h-[50px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-3 ps-12 pe-20 text-sm md:text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] shadow-sm transition-colors focus:border-[var(--btn-highlight)] focus:outline-none"
          />
          {!query && (
            <kbd
              aria-hidden="true"
              className="pointer-events-none hidden sm:inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[var(--text-secondary)] absolute top-1/2 -translate-y-1/2 end-3"
            >
              Ctrl+K
            </kbd>
          )}
          {query && (
            <button
              type="button"
              onClick={handleClear}
              aria-label={t('مسح البحث', 'Clear search')}
              className="absolute top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] end-2.5"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <select
          aria-label={t('تصفية حسب القسم', 'Filter by section')}
          value={selectedSection}
          onChange={(e) => setSelectedSection(e.target.value as SectionId | 'all')}
          className="min-h-[50px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-sm font-medium text-[var(--text-primary)]"
        >
          <option value="all">{ui.allCategories}</option>
          <option value="image">{ui.navImage}</option>
          <option value="pdf">{ui.navPdf}</option>
          <option value="file">{ui.navFiles}</option>
          <option value="text">{ui.navText}</option>
          <option value="excel">{ui.navExcel}</option>
          <option value="color-design">{ui.navColors}</option>
        </select>
      </div>

      {/* Live Dropdown Suggestions */}
      {showSuggestionsDropdown && isOpen && query.trim().length > 0 && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute z-40 mt-2 w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl"
        >
          {results.length > 0 ? (
            <ul className="max-h-[400px] divide-y divide-[var(--border-subtle)] overflow-y-auto">
              {results.map((item, idx) => {
                const { tool } = item;
                const localizedTool = getLocalizedTool(tool, lang);
                const isSelected = idx === activeIndex;
                return (
                  <li
                    key={tool.id}
                    id={`${listboxId}-opt-${idx}`}
                    role="option"
                    aria-selected={isSelected}
                  >
                    <button
                      type="button"
                      onClick={() => navigateToTool(tool)}
                      className={`flex w-full items-center justify-between gap-4 px-4 py-3 text-start transition-colors ${
                        isSelected ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[var(--text-primary)]">
                            {localizedTool.name}
                          </span>
                          <span className="text-xs text-[var(--text-secondary)]">·</span>
                          <span className="text-xs text-[var(--text-secondary)]">
                            {localizedTool.category}
                          </span>
                          <span className="text-xs text-[var(--text-secondary)]">·</span>
                          <span
                            className={`text-xs font-semibold ${
                              tool.status === 'available' ? 'text-emerald-500' : 'text-amber-500'
                            }`}
                          >
                            {localizedTool.statusLabel}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs text-[var(--text-secondary)]">
                          {localizedTool.shortDesc}
                        </p>
                      </div>
                      <ArrowIcon className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="p-5">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {t(`لم نجد نتائج مطابقة لـ «${query}»`, `No exact tools matched "${query}"`)}
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {t('جرّب كلمات أبسط أو اختر من هذه الأدوات القريبة المتاحة الآن:', 'Try simpler keywords or open one of these active tools:')}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {nearby.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => navigateToTool(tool)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    {getLocalizedTool(tool, lang).name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
