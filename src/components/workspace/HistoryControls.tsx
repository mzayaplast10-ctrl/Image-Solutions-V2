import { Redo2, RotateCcw, Undo2 } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';

export interface HistoryControlsProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  historyCount?: number;
  futureCount?: number;
  onReset?: () => void;
  resetLabelAr?: string;
  resetLabelEn?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Unified bilingual Undo / Redo control bar placed directly below the Canvas / Workspace preview.
 */
export function HistoryControls({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  historyCount,
  futureCount,
  onReset,
  resetLabelAr = 'إعادة ضبط',
  resetLabelEn = 'Reset',
  compact = false,
  className = '',
}: HistoryControlsProps) {
  const { t } = useApp();

  const btnBase = compact
    ? 'inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40'
    : 'inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40';

  const activeStyle =
    'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--btn-primary)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-elevated)]';

  return (
    <div
      className={`flex flex-wrap items-center gap-2 ${className}`}
      role="group"
      aria-label={t('التحكم بسجل التعديلات: تراجع وإعادة', 'History controls: Undo and Redo')}
    >
      <button
        type="button"
        onClick={onUndo}
        disabled={!canUndo}
        title={t('تراجع (Ctrl+Z)', 'Undo (Ctrl+Z)')}
        aria-label={t('تراجع', 'Undo')}
        className={`${btnBase} ${activeStyle}`}
      >
        <Undo2 className="h-3.5 w-3.5 shrink-0 rtl:-scale-x-100" />
        <span>{t('تراجع', 'Undo')}</span>
        {typeof historyCount === 'number' && historyCount > 0 && (
          <span className="font-mono-tabular text-[11px] opacity-70">({historyCount})</span>
        )}
      </button>

      <button
        type="button"
        onClick={onRedo}
        disabled={!canRedo}
        title={t('إعادة (Ctrl+Y أو Ctrl+Shift+Z)', 'Redo (Ctrl+Y or Ctrl+Shift+Z)')}
        aria-label={t('إعادة', 'Redo')}
        className={`${btnBase} ${activeStyle}`}
      >
        <Redo2 className="h-3.5 w-3.5 shrink-0 rtl:-scale-x-100" />
        <span>{t('إعادة', 'Redo')}</span>
        {typeof futureCount === 'number' && futureCount > 0 && (
          <span className="font-mono-tabular text-[11px] opacity-70">({futureCount})</span>
        )}
      </button>

      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className={`${btnBase} ${activeStyle}`}
          title={t(resetLabelAr, resetLabelEn)}
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
          <span>{t(resetLabelAr, resetLabelEn)}</span>
        </button>
      )}
    </div>
  );
}
