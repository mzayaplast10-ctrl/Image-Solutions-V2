import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { SmartTableCopyStrings } from '../../i18n/smartTableCopyStrings.ts';

async function writeClipboardText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function useSmartTableCopy(labels: SmartTableCopyStrings) {
  const [includeHeader, setIncludeHeader] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const keyTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (keyTimerRef.current) window.clearTimeout(keyTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const flashFeedback = useCallback((key: string, message: string) => {
    setCopiedKey(key);
    setToastMsg(message);
    if (keyTimerRef.current) window.clearTimeout(keyTimerRef.current);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    keyTimerRef.current = window.setTimeout(() => setCopiedKey(null), 2000);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2200);
  }, []);

  const copyColumn = useCallback(
    async (colKey: string, headerLabel: string, values: (string | number)[]) => {
      const payload = includeHeader
        ? [headerLabel, ...values.map((v) => String(v ?? ''))].join('\n')
        : values.map((v) => String(v ?? '')).join('\n');
      await writeClipboardText(payload);
      flashFeedback(`col:${colKey}`, labels.copiedColumnToast(headerLabel));
    },
    [includeHeader, flashFeedback, labels]
  );

  const copyCell = useCallback(
    async (cellKey: string, value: string | number) => {
      await writeClipboardText(String(value ?? ''));
      flashFeedback(`cell:${cellKey}`, labels.copiedCellToast);
    },
    [flashFeedback, labels]
  );

  const copySelectedRows = useCallback(
    async (headers: string[], rows: (string | number)[][]) => {
      if (rows.length === 0) return;
      const lines = (includeHeader ? [headers, ...rows] : rows).map((r) =>
        r.map((cell) => String(cell ?? '').replace(/\t|\r|\n/g, ' ')).join('\t')
      );
      await writeClipboardText(lines.join('\n'));
      flashFeedback('rows:selected', labels.copiedRowsToast(rows.length));
    },
    [includeHeader, flashFeedback, labels]
  );

  return {
    includeHeader,
    setIncludeHeader,
    copiedKey,
    toastMsg,
    copyColumn,
    copyCell,
    copySelectedRows,
  };
}

export function ColumnCopyControlsBar({
  labels,
  includeHeader,
  onChange,
}: {
  labels: SmartTableCopyStrings;
  includeHeader: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-[var(--text-primary)]">{labels.includeHeaderLabel}</span>
        <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-0.5">
          <button
            type="button"
            onClick={() => onChange(false)}
            className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors ${
              !includeHeader
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {labels.withoutHeader}
          </button>
          <button
            type="button"
            onClick={() => onChange(true)}
            className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors ${
              includeHeader
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {labels.withHeader}
          </button>
        </div>
      </div>
      <span className="hidden sm:inline">{labels.doubleClickHint}</span>
    </div>
  );
}

export function HeaderCopyButton({
  colKey,
  label,
  copiedKey,
  labels,
  onCopy,
}: {
  colKey: string;
  label: string;
  copiedKey: string | null;
  labels: SmartTableCopyStrings;
  onCopy: () => void;
}) {
  const isCopied = copiedKey === `col:${colKey}`;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onCopy();
      }}
      title={labels.copyColumnTitle(label)}
      aria-label={labels.copyColumnTitle(label)}
      className={`inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded transition-colors ${
        isCopied
          ? 'bg-emerald-400/30 text-emerald-200'
          : 'text-white/75 hover:bg-white/20 hover:text-white'
      }`}
    >
      {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

export function CopyableCellContent({
  cellKey,
  value,
  displayText,
  align = 'center',
  copiedKey,
  labels,
  onCopy,
}: {
  cellKey: string;
  value: string | number;
  displayText?: string;
  align?: 'start' | 'center';
  copiedKey: string | null;
  labels: SmartTableCopyStrings;
  onCopy: () => void;
}) {
  const isCopied = copiedKey === `cell:${cellKey}`;
  return (
    <div
      onDoubleClick={onCopy}
      className={`group/cell flex items-center gap-1.5 ${
        align === 'center' ? 'justify-center' : 'justify-between'
      }`}
    >
      <span>{displayText ?? (String(value ?? '') || '—')}</span>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onCopy();
        }}
        title={labels.copyCellTitle}
        aria-label={labels.copyCellTitle}
        className={`inline-flex h-4.5 w-4.5 shrink-0 cursor-pointer items-center justify-center rounded transition-opacity ${
          isCopied
            ? 'opacity-100 text-emerald-600 dark:text-emerald-400'
            : 'opacity-0 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] group-hover/cell:opacity-100 focus:opacity-100'
        }`}
      >
        {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-2.5 w-2.5" />}
      </button>
    </div>
  );
}

export function SelectedRowsBar({
  selectedCount,
  copiedKey,
  labels,
  onCopySelected,
  onClear,
}: {
  selectedCount: number;
  copiedKey: string | null;
  labels: SmartTableCopyStrings;
  onCopySelected: () => void;
  onClear: () => void;
}) {
  if (selectedCount === 0) return null;
  const isCopied = copiedKey === 'rows:selected';
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs">
      <span className="font-semibold text-emerald-800 dark:text-emerald-300">
        {labels.selectedCountLabel(selectedCount)}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onCopySelected}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
        >
          {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{labels.copySelectedRows(selectedCount)}</span>
        </button>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
        >
          <X className="h-3.5 w-3.5" />
          <span>{labels.clearSelection}</span>
        </button>
      </div>
    </div>
  );
}

export function SmartCopyToast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-emerald-400/40 bg-slate-900/95 px-4 py-2.5 text-xs font-semibold text-white shadow-lg backdrop-blur-sm"
    >
      <Check className="h-4 w-4 text-emerald-400" />
      <span>{message}</span>
    </div>
  );
}
