import { Link, useLocation } from 'react-router-dom';
import { useApp } from '../../context/AppContext.tsx';
import { SECTIONS } from '../../registry/tools.ts';
import { PWAInstallButton } from '../pwa/PWAInstallButton.tsx';
import type { Language } from '../../types/tools.ts';

// Fixed list of 6 core quick links only — do NOT append future new tools here automatically.
const FOOTER_QUICK_TOOLS = [
  { path: '/resize-image', labelAr: 'تغيير حجم الصورة', labelEn: 'Resize Image' },
  { path: '/compress-image', labelAr: 'ضغط الصور', labelEn: 'Compress Image' },
  { path: '/image-converter', labelAr: 'محول الصور الشامل', labelEn: 'Image Converter' },
  { path: '/ai-image-generator', labelAr: 'توليد الصور بالذكاء الاصطناعي', labelEn: 'AI Image Generator' },
  { path: '/merge-pdf', labelAr: 'دمج PDF', labelEn: 'Merge PDF' },
  { path: '/compress-pdf', labelAr: 'ضغط PDF', labelEn: 'Compress PDF' },
] as const;

export function Footer() {
  const { t } = useApp();
  const location = useLocation();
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

  return (
    <footer className="mt-20 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto max-w-[1280px] px-4 py-12 md:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link to={prefixHref('/')} className="text-lg font-bold text-[var(--text-primary)]">
              {t('Image Solutions – حلول الصور', 'Image Solutions')}
            </Link>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
              {t(
                'منصة أدوات عملية لمعالجة الصور والمستندات والملفات والنصوص بسرعة وخصوصية عالية، بأدوات محلية تعمل داخل متصفحك وخدمات ذكية موثوقة.',
                'Practical platform for images, PDFs, files, and text—combining instant client-side processing with reliable server-side AI workflows.'
              )}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {t('أقسام المنصة', 'Platform Sections')}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              {SECTIONS.map((sec) => (
                <li key={sec.id}>
                  <Link to={prefixHref(`/sections/${sec.id}`)} className="hover:text-[var(--text-primary)] hover:underline">
                    {t(sec.nameAr, sec.nameEn)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {t('أدوات سريعة', 'Quick Tools')}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              {FOOTER_QUICK_TOOLS.map((item) => (
                <li key={item.path}>
                  <Link to={prefixHref(item.path)} className="hover:text-[var(--text-primary)] hover:underline">
                    {t(item.labelAr, item.labelEn)}
                  </Link>
                </li>
              ))}
              <li className="pt-1">
                <Link
                  to={prefixHref('/')}
                  className="font-semibold text-[var(--accent-text)] hover:underline"
                >
                  {t('عرض جميع الأدوات', 'View All Tools')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-secondary)]">
          <div className="flex flex-wrap items-center gap-3">
            <span>© {new Date().getFullYear()} {t('Image Solutions – حلول الصور', 'Image Solutions')}</span>
            <PWAInstallButton />
          </div>
          <span>
            {t(
              'المعالجة المحلية تتم داخل متصفحك دون رفع ملفاتك إلا في الأدوات السحابية الموضحة صراحة.',
              'Local tools run strictly in your browser; files are never uploaded unless explicitly using a server tool.'
            )}
          </span>
        </div>
      </div>
    </footer>
  );
}
