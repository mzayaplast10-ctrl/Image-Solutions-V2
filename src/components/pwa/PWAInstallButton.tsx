import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { usePWAInstall } from '../../hooks/usePWAInstall.ts';

export function PWAInstallButton() {
  const { t } = useApp();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--btn-primary)]/40 bg-[var(--purple-panel)]/60 px-3 py-1.5 text-xs font-semibold text-[var(--accent-text)] transition-colors hover:border-[var(--btn-primary)] hover:bg-[var(--purple-panel)] cursor-pointer"
        aria-label={t('تثبيت التطبيق على جهازك', 'Install app on your device')}
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t('تثبيت التطبيق', 'Install App')}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--btn-primary)]/40 bg-[var(--purple-panel)]/60 px-3 py-1.5 text-xs font-semibold text-[var(--accent-text)] transition-colors hover:border-[var(--btn-primary)] hover:bg-[var(--purple-panel)] cursor-pointer"
          aria-label={t('تثبيت التطبيق على آيفون وآيباد', 'Install app on iPhone & iPad')}
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t('تثبيت التطبيق', 'Install App')}</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <h3
                  id="ios-install-title"
                  className="text-base font-bold text-[var(--text-primary)]"
                >
                  {t('تثبيت التطبيق على جهاز iPhone / iPad', 'Install on iPhone / iPad')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={t('إغلاق', 'Close')}
                  className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                <li className="flex items-start gap-2">
                  <span className="font-mono-tabular font-bold text-[var(--accent-text)]">1.</span>
                  <span>
                    {t(
                      'اضغط على زر المشاركة في شريط Safari.',
                      'Tap the Share button in the Safari toolbar.'
                    )}{' '}
                    <Share className="inline h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono-tabular font-bold text-[var(--accent-text)]">2.</span>
                  <span>
                    {t(
                      'مرّر للأسفل واختر «إضافة إلى الشاشة الرئيسية».',
                      'Scroll down and select “Add to Home Screen”.'
                    )}
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg brand-gradient py-2 text-sm font-semibold text-white cursor-pointer"
              >
                {t('فهمت', 'Got it')}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
