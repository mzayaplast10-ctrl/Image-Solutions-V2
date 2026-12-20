import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Share2,
  Smartphone,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';

interface ShareToolMenuProps {
  title: string;
  shareText?: string;
  url?: string;
  /** Optional async factory returning a real file (e.g. .xlsx) to attach via navigator.share */
  getFile?: () => Promise<File | null>;
  /** Optional callback to trigger a direct download hint inside the popover */
  onDownloadFile?: () => void;
  downloadLabelAr?: string;
  downloadLabelEn?: string;
  buttonLabelAr?: string;
  buttonLabelEn?: string;
  compact?: boolean;
  className?: string;
}

export function ShareToolMenu({
  title,
  shareText,
  url,
  getFile,
  onDownloadFile,
  downloadLabelAr = 'تنزيل ملف Excel لإرفاقه',
  downloadLabelEn = 'Download Excel file to attach',
  buttonLabelAr = 'مشاركة',
  buttonLabelEn = 'Share',
  compact = false,
  className = '',
}: ShareToolMenuProps) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isPreparingFile, setIsPreparingFile] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const resolvedUrl =
    url || (typeof window !== 'undefined' ? window.location.href : '');
  const resolvedText =
    shareText ||
    t(
      `جرّب هذه الأداة المجانية: ${title}`,
      `Try this free tool: ${title}`
    );

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const showTempNote = (msg: string) => {
    setStatusNote(msg);
    window.setTimeout(() => {
      setStatusNote((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(resolvedUrl);
      setCopied(true);
      showTempNote(t('تم نسخ الرابط بنجاح!', 'Link copied to clipboard!'));
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = resolvedUrl;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        showTempNote(t('تم نسخ الرابط بنجاح!', 'Link copied to clipboard!'));
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        showTempNote(t('تعذّر نسخ الرابط، انسخه يدوياً.', 'Could not copy link automatically.'));
      } finally {
        document.body.removeChild(ta);
      }
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    setIsPreparingFile(true);
    try {
      if (getFile) {
        const file = await getFile();
        if (
          file &&
          typeof navigator.canShare === 'function' &&
          navigator.canShare({ files: [file] })
        ) {
          await navigator.share({
            title,
            text: resolvedText,
            files: [file],
          });
          setOpen(false);
          return;
        }
      }
      await navigator.share({
        title,
        text: resolvedText,
        url: resolvedUrl,
      });
      setOpen(false);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      showTempNote(
        t('استخدم أحد أزرار المشاركة السريعة أدناه.', 'Use one of the quick share links below.')
      );
    } finally {
      setIsPreparingFile(false);
    }
  };

  const combinedTextWithUrl = `${resolvedText}\n${resolvedUrl}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(combinedTextWithUrl)}`;
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(resolvedUrl)}&text=${encodeURIComponent(resolvedText)}`;
  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(resolvedUrl)}`;
  const xHref = `https://twitter.com/intent/tweet?url=${encodeURIComponent(resolvedUrl)}&text=${encodeURIComponent(resolvedText)}`;

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        title={t('مشاركة عبر واتساب وتيليجرام وفيسبوك أو نسخ الرابط', 'Share via WhatsApp, Telegram, Facebook or copy link')}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] font-bold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)] hover:bg-[var(--purple-panel)] hover:text-[var(--accent-text)] cursor-pointer ${
          compact ? 'h-8 px-2.5 text-xs' : 'h-9 px-3.5 text-xs'
        }`}
      >
        <Share2 className="h-3.5 w-3.5 text-[var(--accent-text)]" />
        <span>{t(buttonLabelAr, buttonLabelEn)}</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute end-0 z-50 mt-2 w-72 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-2xl"
        >
          <p className="mb-2.5 text-xs font-bold text-[var(--text-primary)]">
            {getFile
              ? t('مشاركة الجدول أو رابط الأداة', 'Share Workbook or Tool Link')
              : t('مشاركة هذه الأداة', 'Share This Tool')}
          </p>

          {/* Native OS Share (supports .xlsx file attachment on mobile phones!) */}
          {canNativeShare && (
            <button
              type="button"
              disabled={isPreparingFile}
              onClick={() => void handleNativeShare()}
              className="mb-2 flex w-full items-center justify-center gap-2 rounded-xl brand-gradient px-3 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              <Smartphone className="h-4 w-4 shrink-0" />
              <span>
                {isPreparingFile
                  ? t('جارٍ تجهيز الملف...', 'Preparing file...')
                  : getFile
                  ? t('مشاركة الملف مباشرة (الهاتف)', 'Share File Directly (Device)')
                  : t('مشاركة سريعة عبر الجهاز', 'Quick Device Share')}
              </span>
            </button>
          )}

          {/* Quick Social Links Grid */}
          <div className="grid grid-cols-2 gap-1.5">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-2 text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-600 hover:text-white dark:text-emerald-300"
            >
              <span>WhatsApp</span>
              <ExternalLink className="h-3 w-3 opacity-70" />
            </a>

            <a
              href={telegramHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-2 text-xs font-bold text-sky-700 transition-colors hover:bg-sky-600 hover:text-white dark:text-sky-300"
            >
              <span>Telegram</span>
              <ExternalLink className="h-3 w-3 opacity-70" />
            </a>

            <a
              href={facebookHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/10 px-2.5 py-2 text-xs font-bold text-blue-700 transition-colors hover:bg-blue-600 hover:text-white dark:text-blue-300"
            >
              <span>Facebook</span>
              <ExternalLink className="h-3 w-3 opacity-70" />
            </a>

            <a
              href={xHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-2 text-xs font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
            >
              <span>X / Twitter</span>
              <ExternalLink className="h-3 w-3 opacity-70" />
            </a>
          </div>

          {/* Copy Link */}
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)] hover:text-[var(--accent-text)] cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span className="text-emerald-600">{t('تم نسخ الرابط!', 'Link Copied!')}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>{t('نسخ الرابط', 'Copy Link')}</span>
              </>
            )}
          </button>

          {/* Optional Direct File Download Helper for Desktop WhatsApp Web */}
          {onDownloadFile && (
            <button
              type="button"
              onClick={() => {
                onDownloadFile();
                setOpen(false);
              }}
              className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--bg-elevated)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t(downloadLabelAr, downloadLabelEn)}</span>
            </button>
          )}

          {statusNote && (
            <p className="mt-2 rounded-md bg-emerald-500/10 px-2.5 py-1.5 text-center text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              {statusNote}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
