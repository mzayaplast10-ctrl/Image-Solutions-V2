import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownAZ,
  Braces,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Minimize2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes } from '../../lib/imageEngine.ts';
import {
  SAMPLE_JSON_DOCUMENT,
  formatJson,
  formatJsonErrorSummaryAr,
  formatJsonErrorSummaryEn,
  minifyJson,
  validateAndParseJson,
  type JsonIndentOption,
} from '../../lib/jsonToolEngine.ts';
import { useHistory } from '../../hooks/useHistory.ts';
import { HistoryControls } from './HistoryControls.tsx';
import { WorkflowHandoffBar } from './WorkflowHandoffBar.tsx';
import { textToDataFile } from '../../lib/workflowHandoff.ts';

function JsonTreeNode({
  name,
  value,
  depth,
  expandSignal,
  collapseSignal,
  isRtl,
}: {
  name: string | null;
  value: unknown;
  depth: number;
  expandSignal: number;
  collapseSignal: number;
  isRtl: boolean;
}) {
  const isObject = value !== null && typeof value === 'object';
  const isArray = Array.isArray(value);
  const [expanded, setExpanded] = useState(depth < 2);

  React.useEffect(() => {
    if (expandSignal > 0) setExpanded(true);
  }, [expandSignal]);

  React.useEffect(() => {
    if (collapseSignal > 0 && depth > 0) setExpanded(false);
  }, [collapseSignal, depth]);

  const entries = useMemo(() => {
    if (!isObject) return [];
    if (isArray) {
      return (value as unknown[]).map((v, i) => [String(i), v] as const);
    }
    return Object.entries(value as Record<string, unknown>);
  }, [isArray, isObject, value]);

  if (!isObject) {
    let valClass = 'text-emerald-400';
    let display = JSON.stringify(value);
    if (typeof value === 'number') {
      valClass = 'text-sky-400';
    } else if (typeof value === 'boolean') {
      valClass = 'text-amber-400';
    } else if (value === null) {
      valClass = 'text-rose-400';
      display = 'null';
    }

    return (
      <div className="flex items-start gap-1.5 py-0.5 font-mono-tabular text-xs leading-relaxed">
        {name !== null && (
          <span className="shrink-0 font-semibold text-[var(--accent-text)]">"{name}":</span>
        )}
        <span className={`break-all ${valClass}`}>{display}</span>
      </div>
    );
  }

  const ClosedChevron = isRtl ? ChevronLeft : ChevronRight;
  const bracketOpen = isArray ? '[' : '{';
  const bracketClose = isArray ? ']' : '}';

  return (
    <div className="py-0.5 font-mono-tabular text-xs">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="inline-flex items-center gap-1 rounded px-1 py-0.5 hover:bg-[var(--bg-elevated)] text-start"
      >
        {expanded ? (
          <ChevronDown className="h-3.5 w-3.5 text-[var(--text-secondary)] shrink-0" />
        ) : (
          <ClosedChevron className="h-3.5 w-3.5 text-[var(--text-secondary)] shrink-0" />
        )}
        {name !== null && (
          <span className="font-semibold text-[var(--accent-text)]">"{name}":</span>
        )}
        <span className="text-[var(--text-secondary)]">
          {bracketOpen}
          {!expanded && ` ${entries.length} ${isArray ? 'items' : 'keys'} ${bracketClose}`}
        </span>
      </button>

      {expanded && (
        <div className="ms-4 border-s border-[var(--border-subtle)] ps-3">
          {entries.length === 0 ? (
            <span className="text-[var(--text-secondary)] italic">empty</span>
          ) : (
            entries.map(([k, v]) => (
              <JsonTreeNode
                key={k}
                name={isArray ? null : k}
                value={v}
                depth={depth + 1}
                expandSignal={expandSignal}
                collapseSignal={collapseSignal}
                isRtl={isRtl}
              />
            ))
          )}
          <div className="text-[var(--text-secondary)]">{bracketClose}</div>
        </div>
      )}
    </div>
  );
}

export function JsonToolWorkbench() {
  const { lang, t } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const jsonHistory = useHistory<string>(SAMPLE_JSON_DOCUMENT, {
    maxSteps: 20,
    debounceMs: 280,
    allowInTextInputs: true,
  });
  const rawInput = jsonHistory.state;
  const setRawInput = jsonHistory.set;
  const [indent, setIndent] = useState<JsonIndentOption>(2);
  const [viewMode, setViewMode] = useState<'editor' | 'tree'>('editor');
  const [copied, setCopied] = useState(false);
  const [lastOriginalBytes, setLastOriginalBytes] = useState<number | null>(null);
  const [expandSignal, setExpandSignal] = useState(0);
  const [collapseSignal, setCollapseSignal] = useState(0);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const validation = useMemo(() => validateAndParseJson(rawInput), [rawInput]);

  const showTempStatus = useCallback((msg: string) => {
    setStatusNote(msg);
    setTimeout(() => setStatusNote((prev) => (prev === msg ? null : prev)), 2200);
  }, []);

  const handleFormat = useCallback(
    (nextIndent: JsonIndentOption = indent, sortKeys = false) => {
      const prevBytes = new TextEncoder().encode(rawInput).length;
      const res = formatJson(rawInput, nextIndent, sortKeys);
      if (!res.ok) return;
      setLastOriginalBytes(prevBytes);
      setRawInput(res.output, { immediate: true });
      showTempStatus(
        sortKeys
          ? t('تم التنسيق وترتيب المفاتيح أبجديًا.', 'Formatted and sorted keys alphabetically.')
          : t('تم تنسيق JSON بنجاح.', 'JSON formatted cleanly.')
      );
    },
    [indent, rawInput, setRawInput, showTempStatus, t]
  );

  const handleMinify = useCallback(() => {
    const prevBytes = new TextEncoder().encode(rawInput).length;
    const res = minifyJson(rawInput);
    if (!res.ok) return;
    setLastOriginalBytes(prevBytes);
    setRawInput(res.output, { immediate: true });
    showTempStatus(t('تم ضغط JSON في سطر واحد.', 'JSON minified to a single line.'));
  }, [rawInput, setRawInput, showTempStatus, t]);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(rawInput).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }, [rawInput]);

  const handleDownload = useCallback(() => {
    const blob = new Blob([rawInput], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'formatted-data.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [rawInput]);

  const handleFileUpload = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        setLastOriginalBytes(new TextEncoder().encode(text).length);
        setRawInput(text, { immediate: true });
        showTempStatus(
          t(`تم تحميل الملف: ${file.name}`, `Loaded file: ${file.name}`)
        );
      } catch {
        showTempStatus(t('تعذر قراءة الملف.', 'Could not read file.'));
      }
    },
    [setRawInput, showTempStatus, t]
  );

  const savingsPct =
    validation.ok && lastOriginalBytes && lastOriginalBytes > 0 && lastOriginalBytes !== validation.stats.bytes
      ? Math.round(((lastOriginalBytes - validation.stats.bytes) / lastOriginalBytes) * 100)
      : null;

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileUpload(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <Upload className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>{t('رفع ملف .json', 'Upload .json')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setLastOriginalBytes(null);
                setRawInput(SAMPLE_JSON_DOCUMENT, { immediate: true });
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>{t('بيانات تجريبية', 'Sample JSON')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setLastOriginalBytes(null);
                setRawInput('', { immediate: true });
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('مسح', 'Clear')}</span>
            </button>
          </div>

          {/* Indent & View Switch */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-0.5">
              {([2, 4, 'tab'] as const).map((opt) => (
                <button
                  key={String(opt)}
                  type="button"
                  onClick={() => {
                    setIndent(opt);
                    if (validation.ok) handleFormat(opt, false);
                  }}
                  className={`rounded-md px-2.5 py-1 font-mono-tabular text-xs font-bold transition-colors ${
                    indent === opt
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt === 'tab' ? 'Tab' : `${opt} ${t('مسافات', 'sp')}`}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('editor')}
                className={`rounded-md px-3 py-1 text-xs font-bold transition-colors ${
                  viewMode === 'editor'
                    ? 'bg-[var(--btn-primary)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t('المحرر', 'Editor')}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('tree')}
                className={`rounded-md px-3 py-1 text-xs font-bold transition-colors ${
                  viewMode === 'tree'
                    ? 'bg-[var(--btn-primary)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t('عرض الشجرة', 'Tree View')}
              </button>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 border-t border-[var(--border-subtle)] pt-3.5">
          <button
            type="button"
            disabled={!validation.ok}
            onClick={() => handleFormat(indent, false)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg brand-gradient px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50"
          >
            <Braces className="h-3.5 w-3.5" />
            <span>{t('تنسيق وتجميل (Format)', 'Format / Beautify')}</span>
          </button>

          <button
            type="button"
            disabled={!validation.ok}
            onClick={handleMinify}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
          >
            <Minimize2 className="h-3.5 w-3.5 text-sky-400" />
            <span>{t('ضغط (Minify)', 'Minify')}</span>
          </button>

          <button
            type="button"
            disabled={!validation.ok}
            onClick={() => handleFormat(indent, true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
          >
            <ArrowDownAZ className="h-3.5 w-3.5 text-amber-400" />
            <span>{t('ترتيب المفاتيح أبجديًا', 'Sort Keys A–Z')}</span>
          </button>

          <button
            type="button"
            disabled={!rawInput}
            onClick={handleCopy}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? t('تم النسخ!', 'Copied!') : t('نسخ', 'Copy')}</span>
          </button>

          <button
            type="button"
            disabled={!rawInput}
            onClick={handleDownload}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5 text-emerald-500" />
            <span>{t('تنزيل .json', 'Download .json')}</span>
          </button>

          {statusNote && (
            <span className="ms-auto text-xs font-semibold text-emerald-500">{statusNote}</span>
          )}
        </div>
      </div>

      {/* Validation Status Banner */}
      {validation.ok ? (
        <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-emerald-500">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{t('بيانات JSON سليمة ومطابقة للمعيار', 'Valid JSON document')}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono-tabular text-[var(--text-secondary)]">
            <span>
              {t('الحجم:', 'Size:')}{' '}
              <strong className="text-[var(--text-primary)]">{formatBytes(validation.stats.bytes)}</strong>
              {savingsPct !== null && (
                <span className={savingsPct > 0 ? 'ms-1 text-emerald-500' : 'ms-1 text-sky-400'}>
                  ({savingsPct > 0 ? `-${savingsPct}%` : `+${Math.abs(savingsPct)}%`})
                </span>
              )}
            </span>
            <span>·</span>
            <span>
              {t('المفاتيح:', 'Keys:')}{' '}
              <strong className="text-[var(--text-primary)]">{validation.stats.keys}</strong>
            </span>
            <span>·</span>
            <span>
              {t('العمق:', 'Depth:')}{' '}
              <strong className="text-[var(--text-primary)]">{validation.stats.maxDepth}</strong>
            </span>
          </div>
        </div>
        {rawInput.trim() && (
          <WorkflowHandoffBar
            kind="data"
            sourceLabel="formatted-data.json"
            getFiles={() => [
              textToDataFile(rawInput, 'formatted-data.json', 'application/json;charset=utf-8'),
            ]}
          />
        )}
        </div>
      ) : (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/45 bg-rose-500/10 p-4 text-sm text-rose-400 space-y-2"
        >
          <div className="flex items-start gap-2.5 font-bold">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {lang === 'ar'
                ? formatJsonErrorSummaryAr(validation.error)
                : formatJsonErrorSummaryEn(validation.error)}
            </span>
          </div>
          {validation.error.snippet && (
            <div className="rounded-lg border border-rose-500/30 bg-[var(--bg-page)] px-3 py-2 font-mono-tabular text-xs text-[var(--text-primary)] overflow-x-auto" dir="ltr">
              <div className="text-[var(--text-secondary)] mb-0.5">
                Line {validation.error.line}, Column {validation.error.column}
              </div>
              <pre className="whitespace-pre">{validation.error.snippet}</pre>
            </div>
          )}
        </div>
      )}

      {/* Editor & Live Interactive Collapsible Tree Split View */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        <div
          className={`rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-6 ${
            viewMode === 'editor' ? 'block' : 'hidden lg:block'
          }`}
        >
          <textarea
            value={rawInput}
            onChange={(e) => {
              setRawInput(e.target.value);
              setLastOriginalBytes(null);
            }}
            dir="ltr"
            spellCheck={false}
            placeholder='{"example": true}'
            aria-label={t('محرر نصوص JSON', 'JSON text editor')}
            className="h-[460px] w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
          />
        </div>

        <div
          className={`rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3 lg:sticky lg:top-[72px] lg:col-span-6 lg:self-start ${
            viewMode === 'tree' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              {t('عرض الشجرة التفاعلي القابل للطي', 'Interactive Collapsible JSON Tree')}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setExpandSignal((n) => n + 1)}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                {t('توسيع الكل', 'Expand All')}
              </button>
              <button
                type="button"
                onClick={() => setCollapseSignal((n) => n + 1)}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                {t('طيّ الكل', 'Collapse All')}
              </button>
            </div>
          </div>

          {validation.ok ? (
            <div dir="ltr" className="h-[404px] overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
              <JsonTreeNode
                name={null}
                value={validation.value}
                depth={0}
                expandSignal={expandSignal}
                collapseSignal={collapseSignal}
                isRtl={lang === 'ar'}
              />
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-[var(--text-secondary)]">
              {t(
                'أصلح خطأ الصياغة الموضح أعلاه لعرض شجرة JSON التفاعلية.',
                'Fix the syntax error shown above to inspect the interactive JSON tree.'
              )}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5">
        <span className="text-xs text-[var(--text-secondary)]">
          {t('سجل تعديلات JSON (حتى 20 خطوة — Ctrl+Z / Ctrl+Y)', 'JSON Edit History (up to 20 steps — Ctrl+Z / Ctrl+Y)')}
        </span>
        <HistoryControls
          canUndo={jsonHistory.canUndo}
          canRedo={jsonHistory.canRedo}
          onUndo={jsonHistory.undo}
          onRedo={jsonHistory.redo}
          historyCount={jsonHistory.historyCount}
          futureCount={jsonHistory.futureCount}
          onReset={() => {
            setLastOriginalBytes(null);
            setRawInput(SAMPLE_JSON_DOCUMENT, { immediate: true });
          }}
          compact
        />
      </div>
    </div>
  );
}
