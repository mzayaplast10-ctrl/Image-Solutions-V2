import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Columns2,
  Copy,
  Download,
  FileCode2,
  FileText,
  Sparkles,
  Trash2,
  WrapText,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { TEXT_DIFF_SIMILARITY_UI } from '../../i18n/textDiffSimilarityStrings.ts';
import {
  buildDiffHtmlReport,
  buildDiffTextReport,
  compareTexts,
  getSampleDiffTexts,
  type DiffGranularity,
  type DiffIgnoreOptions,
  type DiffToken,
  type DiffViewMode,
} from '../../lib/textDiffSimilarityEngine.ts';
import {
  QuickShortcutButton,
  QuickShortcutsStrip,
  StickyActionToolbar,
} from './ExcelWorkspaceChrome.tsx';

function downloadTextFile(content: string, filename: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderTokens(tokens: DiffToken[]) {
  return tokens.map((tok, idx) => {
    if (tok.type === 'insert') {
      return (
        <ins
          key={idx}
          className="rounded-sm bg-emerald-500/20 px-0.5 text-emerald-800 no-underline dark:bg-emerald-500/25 dark:text-emerald-200"
        >
          {tok.value}
        </ins>
      );
    }
    if (tok.type === 'delete') {
      return (
        <del
          key={idx}
          className="rounded-sm bg-rose-500/20 px-0.5 text-rose-800 line-through dark:bg-rose-500/25 dark:text-rose-200"
        >
          {tok.value}
        </del>
      );
    }
    return <span key={idx}>{tok.value}</span>;
  });
}

export function SmartTextDiffWorkbench() {
  const { lang } = useApp();
  const ui = TEXT_DIFF_SIMILARITY_UI[lang];
  const isRtl = lang === 'ar';

  const initialSample = getSampleDiffTexts(isRtl);
  const [leftText, setLeftText] = useState(initialSample.left);
  const [rightText, setRightText] = useState(initialSample.right);
  const [viewMode, setViewMode] = useState<DiffViewMode>('inline');
  const [granularity, setGranularity] = useState<DiffGranularity>('word');
  const [diffOnly, setDiffOnly] = useState(false);
  const [copied, setCopied] = useState(false);

  const [ignoreOpts, setIgnoreOpts] = useState<DiffIgnoreOptions>({
    ignoreWhitespace: false,
    ignoreCase: false,
    ignoreArabicDiacritics: true,
    normalizeArabicForms: false,
  });

  const result = useMemo(
    () => compareTexts(leftText, rightText, ignoreOpts, granularity),
    [leftText, rightText, ignoreOpts, granularity]
  );

  const countWords = (s: string) => (s.match(/\S+/g) ?? []).length;
  const countLines = (s: string) => (s === '' ? 0 : s.replace(/\r\n/g, '\n').split('\n').length);

  const visibleRows = useMemo(
    () => (diffOnly ? result.sideBySideRows.filter((r) => r.type !== 'equal') : result.sideBySideRows),
    [diffOnly, result.sideBySideRows]
  );

  const hasContent = leftText.length > 0 || rightText.length > 0;
  const hasAnyDiff =
    result.addedWords > 0 ||
    result.removedWords > 0 ||
    result.addedLines > 0 ||
    result.removedLines > 0 ||
    result.changedLines > 0;

  const toggleIgnore = (key: keyof DiffIgnoreOptions) => {
    setIgnoreOpts((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleLoadSample = () => {
    const s = getSampleDiffTexts(isRtl);
    setLeftText(s.left);
    setRightText(s.right);
  };

  const handleSwap = () => {
    setLeftText(rightText);
    setRightText(leftText);
  };

  const handleClear = () => {
    setLeftText('');
    setRightText('');
  };

  const buildReport = () =>
    buildDiffTextReport(result, {
      title: ui.toolbarTitle,
      similarity: ui.similarityLabel,
      addedWords: ui.addedWordsLabel,
      removedWords: ui.removedWordsLabel,
      changedLines: ui.changedLinesLabel,
      addedLines: ui.addedLinesLabel,
      removedLines: ui.removedLinesLabel,
      diffHeader: ui.diffReportHeader,
    });

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(buildReport());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback omitted for iframe safety
    }
  };

  const handleExportTxt = () => {
    downloadTextFile(buildReport(), 'text-diff-report.txt');
  };

  const handleExportHtml = () => {
    const html = buildDiffHtmlReport(result, ui.toolbarTitle, isRtl ? 'rtl' : 'ltr');
    downloadTextFile(html, 'text-diff-report.html', 'text/html;charset=utf-8');
  };

  return (
    <div className="space-y-4">
      <StickyActionToolbar
        title={ui.toolbarTitle}
        localBadge={ui.localBadge}
        privacyNote={ui.privacyNote}
        secondaryActions={
          <>
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]/50"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>{ui.sampleBtn}</span>
            </button>
            <button
              type="button"
              onClick={handleSwap}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]/50"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>{ui.swapBtn}</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-rose-500/40 hover:text-rose-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{ui.clearBtn}</span>
            </button>
          </>
        }
        primaryActions={
          <>
            <button
              type="button"
              disabled={!hasContent}
              onClick={handleCopyReport}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--btn-primary)] px-3 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? ui.copied : ui.copyReport}</span>
            </button>
            <button
              type="button"
              disabled={!hasContent}
              onClick={handleExportTxt}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]/50 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{ui.exportTxt}</span>
            </button>
            <button
              type="button"
              disabled={!hasContent}
              onClick={handleExportHtml}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]/50 disabled:opacity-40"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              <span>{ui.exportHtml}</span>
            </button>
          </>
        }
      />

      {/* Quick Smart Ignore & View Mode Strip */}
      <QuickShortcutsStrip label={ui.quickLabel}>
        <QuickShortcutButton
          active={viewMode === 'inline'}
          tone="violet"
          onClick={() => setViewMode('inline')}
        >
          <WrapText className="h-3.5 w-3.5" />
          <span>{ui.inlineMode}</span>
        </QuickShortcutButton>
        <QuickShortcutButton
          active={viewMode === 'side-by-side'}
          tone="violet"
          onClick={() => setViewMode('side-by-side')}
        >
          <Columns2 className="h-3.5 w-3.5" />
          <span>{ui.sideBySideMode}</span>
        </QuickShortcutButton>
        <span className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]" aria-hidden="true" />
        <QuickShortcutButton
          active={granularity === 'word'}
          tone="sky"
          onClick={() => setGranularity('word')}
        >
          <span>{ui.wordLevel}</span>
        </QuickShortcutButton>
        <QuickShortcutButton
          active={granularity === 'char'}
          tone="sky"
          onClick={() => setGranularity('char')}
        >
          <span>{ui.charLevel}</span>
        </QuickShortcutButton>
        <span className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]" aria-hidden="true" />
        <QuickShortcutButton
          active={ignoreOpts.ignoreWhitespace}
          tone="emerald"
          onClick={() => toggleIgnore('ignoreWhitespace')}
        >
          <span>{ui.ignoreWhitespace}</span>
        </QuickShortcutButton>
        <QuickShortcutButton
          active={ignoreOpts.ignoreCase}
          tone="emerald"
          onClick={() => toggleIgnore('ignoreCase')}
        >
          <span>{ui.ignoreCase}</span>
        </QuickShortcutButton>
        <QuickShortcutButton
          active={ignoreOpts.ignoreArabicDiacritics}
          tone="amber"
          onClick={() => toggleIgnore('ignoreArabicDiacritics')}
        >
          <span>{ui.ignoreDiacritics}</span>
        </QuickShortcutButton>
        <QuickShortcutButton
          active={ignoreOpts.normalizeArabicForms}
          tone="amber"
          onClick={() => toggleIgnore('normalizeArabicForms')}
        >
          <span>{ui.normalizeArabic}</span>
        </QuickShortcutButton>
      </QuickShortcutsStrip>

      {/* Split View Editors */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label htmlFor="diff-left" className="text-xs font-bold text-[var(--text-primary)]">
              {ui.leftTitle}
            </label>
            <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
              {countLines(leftText)} {ui.linesLabel} · {countWords(leftText)} {ui.wordsLabel}
            </span>
          </div>
          <textarea
            id="diff-left"
            value={leftText}
            onChange={(e) => setLeftText(e.target.value)}
            placeholder={ui.leftPlaceholder}
            rows={7}
            className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-sm leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--btn-primary)]"
          />
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label htmlFor="diff-right" className="text-xs font-bold text-[var(--text-primary)]">
              {ui.rightTitle}
            </label>
            <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
              {countLines(rightText)} {ui.linesLabel} · {countWords(rightText)} {ui.wordsLabel}
            </span>
          </div>
          <textarea
            id="diff-right"
            value={rightText}
            onChange={(e) => setRightText(e.target.value)}
            placeholder={ui.rightPlaceholder}
            rows={7}
            className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-sm leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--btn-primary)]"
          />
        </div>
      </div>

      {/* Live Similarity KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
          <p className="text-[11px] font-semibold text-[var(--text-secondary)]">{ui.similarityLabel}</p>
          <p className="mt-1 font-mono-tabular text-2xl font-extrabold text-[var(--accent-text)]">
            {result.similarityPercent.toFixed(1)}%
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-page)]">
            <div
              className="h-full rounded-full bg-[var(--btn-primary)] transition-all"
              style={{ width: `${Math.min(100, Math.max(0, result.similarityPercent))}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-3.5">
          <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            {ui.addedWordsLabel}
          </p>
          <p className="mt-1 font-mono-tabular text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            +{result.addedWords}
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            +{result.addedLines} {ui.addedLinesLabel}
          </p>
        </div>

        <div className="rounded-xl border border-rose-500/25 bg-rose-500/8 p-3.5">
          <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
            {ui.removedWordsLabel}
          </p>
          <p className="mt-1 font-mono-tabular text-2xl font-extrabold text-rose-600 dark:text-rose-400">
            -{result.removedWords}
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            -{result.removedLines} {ui.removedLinesLabel}
          </p>
        </div>

        <div className="rounded-xl border border-amber-500/25 bg-amber-500/8 p-3.5">
          <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
            {ui.changedLinesLabel}
          </p>
          <p className="mt-1 font-mono-tabular text-2xl font-extrabold text-amber-600 dark:text-amber-400">
            {result.changedLines}
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
            {result.totalLinesLeft} ↔ {result.totalLinesRight} {ui.linesLabel}
          </p>
        </div>
      </div>

      {/* Diff Output Panel */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[var(--accent-text)]" />
            <h3 className="text-sm font-bold text-[var(--text-primary)]">{ui.diffOutputTitle}</h3>
          </div>
          {viewMode === 'side-by-side' && hasContent && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDiffOnly(false)}
                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                  !diffOnly
                    ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {ui.showAll}
              </button>
              <button
                type="button"
                onClick={() => setDiffOnly(true)}
                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                  diffOnly
                    ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {ui.diffOnly}
              </button>
            </div>
          )}
        </div>

        {!hasContent ? (
          <p className="rounded-xl border border-dashed border-[var(--border-subtle)] py-10 text-center text-sm text-[var(--text-secondary)]">
            {ui.emptyPrompt}
          </p>
        ) : !hasAnyDiff ? (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
            {ui.identicalBadge}
          </div>
        ) : viewMode === 'inline' ? (
          <div className="max-h-[420px] overflow-auto whitespace-pre-wrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-sm leading-8 text-[var(--text-primary)]">
            {renderTokens(result.inlineTokens)}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-bold text-[var(--text-secondary)]">
                  <th className="w-10 px-2 py-2 text-center">#</th>
                  <th className="w-1/2 px-3 py-2 text-start">{ui.originalCol}</th>
                  <th className="w-10 border-s border-[var(--border-subtle)] px-2 py-2 text-center">#</th>
                  <th className="w-1/2 px-3 py-2 text-start">{ui.modifiedCol}</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row, idx) => {
                  const leftBg =
                    row.type === 'delete' || row.type === 'replace'
                      ? 'bg-rose-500/8 dark:bg-rose-500/12'
                      : '';
                  const rightBg =
                    row.type === 'insert' || row.type === 'replace'
                      ? 'bg-emerald-500/8 dark:bg-emerald-500/12'
                      : '';
                  return (
                    <tr
                      key={idx}
                      className="border-b border-[var(--border-subtle)] last:border-b-0 align-top"
                    >
                      <td className={`px-2 py-2 text-center font-mono-tabular text-[11px] text-[var(--text-secondary)] ${leftBg}`}>
                        {row.leftNum ?? ''}
                      </td>
                      <td className={`px-3 py-2 whitespace-pre-wrap leading-relaxed text-[var(--text-primary)] ${leftBg}`}>
                        {row.leftTokens ? renderTokens(row.leftTokens) : row.leftText}
                      </td>
                      <td className={`border-s border-[var(--border-subtle)] px-2 py-2 text-center font-mono-tabular text-[11px] text-[var(--text-secondary)] ${rightBg}`}>
                        {row.rightNum ?? ''}
                      </td>
                      <td className={`px-3 py-2 whitespace-pre-wrap leading-relaxed text-[var(--text-primary)] ${rightBg}`}>
                        {row.rightTokens ? renderTokens(row.rightTokens) : row.rightText}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
