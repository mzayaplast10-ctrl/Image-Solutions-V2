import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpLeft, ArrowUpRight, Clock, Search, Sparkles, X } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { getToolSeoHref } from '../../config/seo-tools-config.ts';
import { extractLangPrefix } from '../../i18n/languages.ts';
import { getLocalizedTool } from '../../i18n/toolCatalogTranslations.ts';
import { searchTools } from '../../lib/search.ts';
import { TOOLS } from '../../registry/tools.ts';
import type { ToolDefinition } from '../../types/tools.ts';

const QUICK_POPULAR_IDS = [
  'compress-image',
  'resize-image',
  'convert-image',
  'remove-solid-background',
  'compress-pdf',
  'merge-pdf',
  'pdf-editor',
  'word-pdf-converter',
];

const QUICK_SEARCH_EVENT = 'image-solutions:open-quick-search';

export function openQuickSearchModal() {
  window.dispatchEvent(new CustomEvent(QUICK_SEARCH_EVENT));
}

export function QuickSearchModal() {
  const { lang, t, ui, recentToolIds } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const activeLangPrefix = extractLangPrefix(location.pathname);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => {
          const next = !prev;
          if (next) {
            setQuery('');
            setActiveIndex(0);
          }
          return next;
        });
      } else if (e.key === 'Escape' && open) {
        e.preventDefault();
        setOpen(false);
      }
    };

    const onCustomOpen = () => {
      setOpen(true);
      setQuery('');
      setActiveIndex(0);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(QUICK_SEARCH_EVENT, onCustomOpen);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(QUICK_SEARCH_EVENT, onCustomOpen);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
    return () => window.clearTimeout(id);
  }, [open]);

  const toolById = useMemo(() => new Map(TOOLS.map((tool) => [tool.id, tool])), []);

  const displayedTools = useMemo<ToolDefinition[]>(() => {
    if (query.trim()) {
      return searchTools(query, { onlyAvailable: true, limit: 10 }).map((r) => r.tool);
    }
    const seen = new Set<string>();
    const list: ToolDefinition[] = [];
    for (const id of recentToolIds) {
      const tool = toolById.get(id);
      if (tool && tool.status === 'available' && !seen.has(tool.id)) {
        seen.add(tool.id);
        list.push(tool);
      }
    }
    for (const id of QUICK_POPULAR_IDS) {
      const tool = toolById.get(id);
      if (tool && tool.status === 'available' && !seen.has(tool.id)) {
        seen.add(tool.id);
        list.push(tool);
      }
    }
    return list.slice(0, 8);
  }, [query, recentToolIds, toolById]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const ArrowIcon = lang === 'ar' ? ArrowUpLeft : ArrowUpRight;

  const handleSelect = (tool: ToolDefinition) => {
    setOpen(false);
    setQuery('');
    navigate(getToolSeoHref(tool, activeLangPrefix));
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (displayedTools.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % displayedTools.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (displayedTools.length === 0) return;
      setActiveIndex((prev) => (prev - 1 + displayedTools.length) % displayedTools.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = displayedTools[activeIndex];
      if (chosen) {
        handleSelect(chosen);
      } else if (query.trim()) {
        const searchBase = activeLangPrefix ? `/${activeLangPrefix}/search` : '/search';
        setOpen(false);
        navigate(`${searchBase}?q=${encodeURIComponent(query.trim())}`);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('البحث السريع في الأدوات', 'Quick Tool Search')}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[12vh] backdrop-blur-xs"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Row */}
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder={ui.searchPlaceholder}
            className="w-full bg-transparent text-sm md:text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t('مسح البحث', 'Clear search')}
              className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <kbd className="hidden sm:inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-[var(--text-secondary)]">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto p-2">
          <div className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-[var(--text-secondary)]">
            {query.trim() ? (
              <>
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                <span>
                  {t(
                    `نتائج البحث (${displayedTools.length})`,
                    `Search results (${displayedTools.length})`
                  )}
                </span>
              </>
            ) : (
              <>
                <Clock className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                <span>
                  {t(
                    recentToolIds.length > 0 ? 'الأخيرة والأكثر استخداماً' : 'الأدوات الشائعة',
                    recentToolIds.length > 0 ? 'Recent & Popular Tools' : 'Popular Tools'
                  )}
                </span>
              </>
            )}
          </div>

          {displayedTools.length > 0 ? (
            <ul className="space-y-1">
              {displayedTools.map((tool, idx) => {
                const isSelected = idx === activeIndex;
                const localizedTool = getLocalizedTool(tool, lang);
                return (
                  <li key={tool.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelect(tool)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-start transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--purple-panel)]/55 text-[var(--text-primary)]'
                          : 'hover:bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold">{localizedTool.name}</span>
                          <span className="text-[11px] text-[var(--text-secondary)]">·</span>
                          <span className="text-[11px] font-medium text-[var(--accent-text)]">
                            {localizedTool.category}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                          {localizedTool.shortDesc}
                        </p>
                      </div>
                      <ArrowIcon className="h-4 w-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {t(`لا توجد أدوات مطابقة لـ «${query}»`, `No tools matched "${query}"`)}
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {t(
                  'جرّب كلمات مثل: تصغير، تقليل، ضغط، قص، تحويل، PDF، ألوان',
                  'Try keywords like: reduce, shrink, compress, crop, convert, PDF, colors'
                )}
              </p>
            </div>
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-[11px] text-[var(--text-secondary)]">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-1.5 py-0.5 font-mono-tabular font-semibold">
                ↑↓
              </kbd>{' '}
              {t('للتنقل', 'Navigate')}
            </span>
            <span>
              <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-1.5 py-0.5 font-mono-tabular font-semibold">
                ↵
              </kbd>{' '}
              {t('للفتح', 'Open')}
            </span>
            <span>
              <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-1.5 py-0.5 font-mono-tabular font-semibold">
                ESC
              </kbd>{' '}
              {t('للإغلاق', 'Close')}
            </span>
          </div>
          <span className="font-mono-tabular">Ctrl + K / ⌘K</span>
        </div>
      </div>
    </div>
  );
}
