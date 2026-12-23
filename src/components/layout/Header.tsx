import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Check, ChevronDown, Globe, Moon, Search, ShieldCheck, Sun } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  SUPPORTED_LANGUAGES,
  extractLangPrefix,
  getLanguageMeta,
  localizePath,
  stripLangPrefix,
} from '../../i18n/languages.ts';
import type { Language } from '../../types/tools.ts';
import { openQuickSearchModal } from '../search/QuickSearchModal.tsx';
import { BrandLogoMark } from './BrandLogoMark.tsx';

export function Header() {
  const { lang, setLang, theme, toggleTheme, t, ui } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const langMenuRef = useRef<HTMLDivElement | null>(null);

  const activeLangPrefix = extractLangPrefix(location.pathname);
  const currentLangMeta = getLanguageMeta(lang);

  const prefixHref = (path: string) => localizePath(path, activeLangPrefix);

  useEffect(() => {
    if (!langMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(event.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLangMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [langMenuOpen]);

  const handleSelectLanguage = (nextLang: Language) => {
    setLangMenuOpen(false);
    if (nextLang !== lang) {
      setLang(nextLang);
    }
    const cleanPath = stripLangPrefix(location.pathname);
    if (cleanPath.startsWith('/tools/')) {
      const slug = cleanPath.split('/').filter(Boolean).pop();
      if (slug) {
        navigate(`/${nextLang}/${slug}${location.search}`);
        return;
      }
    }
    navigate(`${localizePath(cleanPath, nextLang)}${location.search}`);
  };

  const navItems = [
    { to: '/', label: ui.navHome },
    { to: '/sections/image', label: ui.navImage },
    { to: '/sections/pdf', label: ui.navPdf },
    { to: '/sections/file', label: ui.navFiles },
    { to: '/sections/text', label: ui.navText },
    { to: '/sections/excel', label: ui.navExcel },
    { to: '/sections/color-design', label: ui.navColors },
    { to: '/search', label: ui.navSearch },
  ];

  const cleanCurrentPath = stripLangPrefix(location.pathname);

  return (
    <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-nav)]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 md:gap-8 px-4 py-4 md:px-8">
        <Link
          to={prefixHref('/')}
          className="inline-flex items-center gap-2 sm:gap-2.5 text-sm sm:text-lg font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0"
        >
          <BrandLogoMark className="h-[50px] w-auto shrink-0 text-black dark:text-white" />
          <span>{ui.brandTitle}</span>
        </Link>

        <nav
          aria-label={t('التنقل الرئيسي', 'Main navigation')}
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--text-secondary)]"
        >
          {navItems.map((item) => {
            const targetHref = prefixHref(item.to);
            const active =
              item.to === '/'
                ? cleanCurrentPath === '/'
                : cleanCurrentPath.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={targetHref}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[var(--text-primary)] hover:underline underline-offset-4 ${
                  active ? 'text-[var(--accent-text)] font-semibold' : ''
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <Link
            to={prefixHref('/resize-image')}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg brand-gradient px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
          >
            {ui.openEditor}
          </Link>
        </div>
      </header>

      {/* Slim Utility Bar for Theme, Language, Privacy Badge & Mobile Nav */}
      <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-page)]/80">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2.5 px-4 py-2 md:px-8">
          <nav className="flex md:hidden items-center gap-4 overflow-x-auto text-xs font-medium text-[var(--text-secondary)]">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={prefixHref(item.to)}
                className="whitespace-nowrap shrink-0 hover:text-[var(--text-primary)]"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div
            className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/8 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
            title={ui.privacyBadgeFull}
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{ui.privacyBadgeFull}</span>
          </div>

          <div className="flex items-center gap-2 ms-auto">
            <button
              type="button"
              onClick={openQuickSearchModal}
              aria-label={t('فتح البحث السريع (Ctrl+K)', 'Open quick search (Ctrl+K)')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] whitespace-nowrap cursor-pointer"
            >
              <Search className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
              <span className="hidden sm:inline">{ui.searchShortcutLabel}</span>
              <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[var(--text-secondary)]">
                Ctrl+K
              </kbd>
            </button>

            {/* 15-Language Dropdown Selector */}
            <div ref={langMenuRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={langMenuOpen}
                aria-label={t('اختيار اللغة', 'Select language')}
                onClick={() => setLangMenuOpen((prev) => !prev)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] whitespace-nowrap cursor-pointer"
              >
                <Globe className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                <span aria-hidden="true" className="text-sm leading-none">{currentLangMeta.flag}</span>
                <span className="font-mono-tabular">{currentLangMeta.shortLabel}</span>
                <span className="hidden sm:inline text-[var(--text-secondary)]">{currentLangMeta.nativeName}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform ${
                    langMenuOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {langMenuOpen && (
                <ul
                  role="menu"
                  aria-label={t('اللغات المتاحة (15 لغة)', 'Supported languages (15)')}
                  className="absolute end-0 z-50 mt-1.5 max-h-[75vh] w-56 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-xl"
                >
                  {SUPPORTED_LANGUAGES.map((item) => {
                    const selected = item.code === lang;
                    return (
                      <li key={item.code} role="none">
                        <button
                          type="button"
                          role="menuitemradio"
                          aria-checked={selected}
                          onClick={() => handleSelectLanguage(item.code)}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-start text-xs font-semibold transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[var(--purple-panel)]/70 text-[var(--accent-text)]'
                              : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span aria-hidden="true" className="text-sm leading-none">{item.flag}</span>
                            <span className="w-6 font-mono-tabular text-[11px] font-bold text-[var(--text-secondary)]">
                              {item.shortLabel}
                            </span>
                            <span>{item.nativeName}</span>
                          </span>
                          {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t('تبديل المظهر الداكن والفاتح', 'Toggle dark and light theme')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] whitespace-nowrap cursor-pointer"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span className="hidden sm:inline">{ui.lightMode}</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span className="hidden sm:inline">{ui.darkMode}</span>
                </>
              )}
            </button>
          </div>
        </div>
        <div className="flex md:hidden items-center justify-center gap-1.5 border-t border-[var(--border-subtle)]/70 bg-emerald-500/8 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span className="truncate">{ui.privacyBadgeShort}</span>
        </div>
      </div>
    </div>
  );
}
