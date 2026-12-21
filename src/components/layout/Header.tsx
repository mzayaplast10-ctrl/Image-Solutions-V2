import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Globe, Moon, Sun } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import type { Language } from '../../types/tools.ts';
import { BrandLogoMark } from './BrandLogoMark.tsx';

export function Header() {
  const { lang, toggleLang, theme, toggleTheme, t } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const activeLangPrefix: Language | undefined =
    location.pathname === '/ar' || location.pathname.startsWith('/ar/')
      ? 'ar'
      : location.pathname === '/en' || location.pathname.startsWith('/en/')
      ? 'en'
      : undefined;

  const prefixHref = (path: string) => {
    if (!activeLangPrefix) return path;
    return path === '/' ? `/${activeLangPrefix}` : `/${activeLangPrefix}${path}`;
  };

  const handleLanguageToggle = () => {
    const nextLang = lang === 'ar' ? 'en' : 'ar';
    toggleLang();
    if (location.pathname === '/ar' || location.pathname === '/en') {
      navigate(`/${nextLang}`);
    } else if (location.pathname.startsWith('/ar/') || location.pathname.startsWith('/en/')) {
      navigate(`/${nextLang}${location.pathname.slice(3)}${location.search}`);
    } else if (!location.pathname.startsWith('/tools/')) {
      navigate(`/${nextLang}${location.pathname === '/' ? '' : location.pathname}${location.search}`);
    }
  };

  const navItems = [
    { to: '/', labelAr: 'الرئيسية', labelEn: 'Home' },
    { to: '/sections/image', labelAr: 'حلول الصور', labelEn: 'Image' },
    { to: '/sections/pdf', labelAr: 'حلول PDF', labelEn: 'PDF' },
    { to: '/sections/file', labelAr: 'حلول الملفات', labelEn: 'Files' },
    { to: '/sections/text', labelAr: 'حلول النصوص', labelEn: 'Text' },
    { to: '/sections/excel', labelAr: 'حلول Excel', labelEn: 'Excel' },
    { to: '/sections/color-design', labelAr: 'الألوان', labelEn: 'Colors' },
    { to: '/search', labelAr: 'البحث', labelEn: 'Search' },
  ];

  return (
    <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-nav)]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 md:gap-8 px-4 py-4 md:px-8">
        <Link
          to={prefixHref('/')}
          className="inline-flex items-center gap-2 sm:gap-2.5 text-sm sm:text-lg font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0"
        >
          <BrandLogoMark className="h-[50px] w-auto shrink-0 text-black dark:text-white" />
          <span>{t('Image Solutions – حلول الصور', 'Image Solutions')}</span>
        </Link>

        <nav
          aria-label={t('التنقل الرئيسي', 'Main navigation')}
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--text-secondary)]"
        >
          {navItems.map((item) => {
            const targetHref = prefixHref(item.to);
            const active =
              item.to === '/'
                ? location.pathname === '/' || location.pathname === '/ar' || location.pathname === '/en'
                : location.pathname.includes(item.to);
            return (
              <Link
                key={item.to}
                to={targetHref}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[var(--text-primary)] hover:underline underline-offset-4 ${
                  active ? 'text-[var(--accent-text)] font-semibold' : ''
                }`}
              >
                {t(item.labelAr, item.labelEn)}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <Link
            to={prefixHref('/resize-image')}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg brand-gradient px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
          >
            {t('ابدأ التحرير', 'Open Editor')}
          </Link>
        </div>
      </header>

      {/* Slim Utility Bar for Theme, Language & Mobile Nav */}
      <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-page)]/80">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-2 md:px-8">
          <nav className="flex md:hidden items-center gap-4 overflow-x-auto text-xs font-medium text-[var(--text-secondary)]">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={prefixHref(item.to)}
                className="whitespace-nowrap shrink-0 hover:text-[var(--text-primary)]"
              >
                {t(item.labelAr, item.labelEn)}
              </Link>
            ))}
          </nav>

          <div className="hidden md:block text-xs text-[var(--text-secondary)]">
            {t('منصة أدوات الصور والمستندات والملفات والنصوص وExcel والألوان', 'Image, PDF, File, Text, Excel & Color Design Platform')}
          </div>

          <div className="flex items-center gap-2 ms-auto">
            <button
              type="button"
              onClick={handleLanguageToggle}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] whitespace-nowrap"
            >
              <Globe className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              {lang === 'ar' ? 'English' : 'العربية'}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t('تبديل المظهر الداكن والفاتح', 'Toggle dark and light theme')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] whitespace-nowrap"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span>{t('الوضع الفاتح', 'Light')}</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span>{t('الوضع الداكن', 'Dark')}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
