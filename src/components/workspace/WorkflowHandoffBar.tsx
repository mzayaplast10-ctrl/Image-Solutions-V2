import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  IMAGE_HANDOFF_TARGETS,
  PDF_HANDOFF_TARGETS,
  setWorkflowHandoff,
  type WorkflowKind,
  type WorkflowTarget,
} from '../../lib/workflowHandoff.ts';

interface WorkflowHandoffBarProps {
  kind: WorkflowKind;
  getFiles: () => File[] | Promise<File[]>;
  sourceLabel?: string;
  onAfterNavigate?: () => void;
  className?: string;
}

function getLangPrefix(pathname: string): string {
  if (pathname === '/ar' || pathname.startsWith('/ar/')) return '/ar';
  if (pathname === '/en' || pathname.startsWith('/en/')) return '/en';
  return '';
}

function getCurrentSlug(pathname: string): string {
  const clean = pathname.replace(/^\/(ar|en)(?=\/|$)/, '').replace(/^\/+|\/+$/g, '');
  const parts = clean.split('/');
  return parts[parts.length - 1] ?? '';
}

export function WorkflowHandoffBar({
  kind,
  getFiles,
  sourceLabel,
  onAfterNavigate,
  className = '',
}: WorkflowHandoffBarProps) {
  const { lang, t } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const currentSlug = getCurrentSlug(location.pathname);
  const langPrefix = getLangPrefix(location.pathname);
  const allTargets = kind === 'pdf' ? PDF_HANDOFF_TARGETS : IMAGE_HANDOFF_TARGETS;
  const targets = allTargets.filter((item) => item.slug !== currentSlug).slice(0, 4);
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  if (targets.length === 0) return null;

  const handleTransfer = async (target: WorkflowTarget) => {
    if (busySlug) return;
    setBusySlug(target.slug);
    setErrorMsg(null);
    try {
      const files = await getFiles();
      if (!files.length) {
        setErrorMsg(
          t('لا يوجد ملف جاهز للنقل بعد.', 'No output file is ready to transfer yet.')
        );
        return;
      }
      setWorkflowHandoff(target.slug, target.kind, files, sourceLabel);
      onAfterNavigate?.();
      navigate(`${langPrefix}/${target.slug}`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t('تعذر تجهيز الملف للنقل السريع.', 'Failed to prepare output file for transfer.')
      );
    } finally {
      setBusySlug(null);
    }
  };

  return (
    <div
      className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]/80 px-3.5 py-2.5 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-bold text-[var(--accent-text)]">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t('الخطوة التالية السريعة:', 'Quick Next Step:')}</span>
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {targets.map((target) => {
            const isBusy = busySlug === target.slug;
            return (
              <button
                key={target.slug}
                type="button"
                disabled={Boolean(busySlug)}
                onClick={() => void handleTransfer(target)}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)] hover:bg-[var(--purple-panel)]/50 hover:text-[var(--accent-text)] disabled:opacity-50 cursor-pointer"
              >
                {isBusy ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : null}
                <span>{t(target.labelAr, target.labelEn)}</span>
                <ArrowIcon className="h-3 w-3 opacity-70" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>
      {errorMsg && (
        <p className="mt-1.5 text-[11px] text-rose-500">{errorMsg}</p>
      )}
    </div>
  );
}
