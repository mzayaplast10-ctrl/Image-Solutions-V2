import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  GitCompare,
  Layers,
  ScanSearch,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  DUPLICATE_COMPARATOR_UI,
  type ComparatorMode,
  type CompareTab,
  type DuplicateComparatorUi,
  type MatchMode,
} from '../../i18n/duplicateComparatorStrings.ts';
import {
  auditSingleSheet,
  buildDelimitedFromRows,
  compareTwoLists,
  detectBestMatchColumn,
  exportAuditReportXlsx,
  exportComparisonReportXlsx,
  exportSingleCompareTabXlsx,
  extractSheetItems,
  getSampleCompareData,
} from '../../lib/duplicateComparatorEngine.ts';
import {
  parseDelimitedText,
  readSpreadsheetFile,
  type RawSheetData,
} from '../../lib/nationalIdSorterEngine.ts';
import { SMART_TABLE_COPY_UI } from '../../i18n/smartTableCopyStrings.ts';
import {
  ColumnCopyControlsBar,
  CopyableCellContent,
  HeaderCopyButton,
  SelectedRowsBar,
  SmartCopyToast,
  useSmartTableCopy,
} from './SmartCopyTableParts.tsx';
import {
  EXCEL_CHROME_LABELS,
  QuickShortcutButton,
  QuickShortcutsStrip,
  StickyActionToolbar,
} from './ExcelWorkspaceChrome.tsx';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface ListPanelState {
  sheets: RawSheetData[];
  sheetIdx: number;
  hasHeader: boolean;
  matchCol: number;
  sourceLabel: string | null;
  inputTab: 'upload' | 'paste';
  pasteText: string;
  error: string | null;
}

const EMPTY_PANEL: ListPanelState = {
  sheets: [],
  sheetIdx: 0,
  hasHeader: true,
  matchCol: 0,
  sourceLabel: null,
  inputTab: 'upload',
  pasteText: '',
  error: null,
};

interface InputPanelProps {
  title: string;
  accentClass: string;
  state: ListPanelState;
  ui: DuplicateComparatorUi;
  isRtl: boolean;
  onChange: (next: ListPanelState) => void;
  extraAction?: React.ReactNode;
}

function ListInputPanel({
  title,
  accentClass,
  state,
  ui,
  isRtl,
  onChange,
  extraAction,
}: InputPanelProps) {
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const activeSheet = state.sheets[state.sheetIdx] ?? null;

  const colOptions = useMemo(() => {
    if (!activeSheet || activeSheet.rows.length === 0) return [];
    const maxCols = Math.max(...activeSheet.rows.slice(0, 12).map((r) => r.length));
    return Array.from({ length: maxCols }, (_, idx) => {
      const h = state.hasHeader ? (activeSheet.rows[0]?.[idx] ?? '').trim() : '';
      return { idx, label: h ? `${h} (${idx + 1})` : `${isRtl ? 'عمود' : 'Col'} ${idx + 1}` };
    });
  }, [activeSheet, state.hasHeader, isRtl]);

  const handleFile = async (file: File) => {
    try {
      const parsed = await readSpreadsheetFile(file);
      if (parsed.length === 0) {
        onChange({ ...state, error: ui.importError });
        return;
      }
      const bestCol = detectBestMatchColumn(parsed[0].rows, true);
      onChange({
        ...state,
        sheets: parsed,
        sheetIdx: 0,
        hasHeader: true,
        matchCol: bestCol,
        sourceLabel: file.name,
        error: null,
      });
    } catch {
      onChange({ ...state, error: ui.importError });
    }
  };

  const handlePasteLoad = () => {
    const rows = parseDelimitedText(state.pasteText);
    if (rows.length === 0) return;
    const looksHeader =
      rows.length > 1 &&
      rows[0].some((c) => /اسم|الاسم|قومي|رقم|كود|هاتف|name|national|\bid\b|code|phone/i.test(c));
    const bestCol = detectBestMatchColumn(rows, looksHeader);
    onChange({
      ...state,
      sheets: [{ name: title, rows }],
      sheetIdx: 0,
      hasHeader: looksHeader,
      matchCol: bestCol,
      sourceLabel: isRtl ? 'لصق مباشر' : 'Pasted',
      error: null,
    });
  };

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${accentClass}`} />
          <h3 className="text-sm font-bold text-[var(--text-primary)]">{title}</h3>
          {activeSheet && (
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              ({ui.rowsCount(Math.max(0, activeSheet.rows.length - (state.hasHeader ? 1 : 0)))})
            </span>
          )}
        </div>
        <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-0.5">
          <button
            type="button"
            onClick={() => onChange({ ...state, inputTab: 'upload' })}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              state.inputTab === 'upload'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <FileSpreadsheet className="h-3 w-3" />
            <span>{ui.tabUpload}</span>
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...state, inputTab: 'paste' })}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              state.inputTab === 'paste'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ClipboardPaste className="h-3 w-3" />
            <span>{ui.tabPaste}</span>
          </button>
        </div>
      </div>

      {state.inputTab === 'upload' ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) void handleFile(f);
          }}
          className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-3 py-4 text-center transition-colors ${
            dragging
              ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/30'
              : 'border-[var(--border-subtle)] bg-[var(--bg-page)]/60 hover:border-[var(--btn-primary)]/45'
          }`}
        >
          <Upload className="mb-1.5 h-5 w-5 text-[var(--accent-text)]" />
          <p className="text-xs text-[var(--text-secondary)]">{ui.dropHint}</p>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.csv,.tsv,.txt"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="mt-2 cursor-pointer rounded-lg bg-[var(--btn-primary)] px-3 py-1.5 text-[11px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            {ui.chooseFile}
          </button>
          {state.sourceLabel && (
            <span className="mt-2 inline-flex max-w-full items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
              <Database className="h-3 w-3 shrink-0 text-emerald-500" />
              <span className="truncate">{state.sourceLabel}</span>
            </span>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <textarea
            value={state.pasteText}
            onChange={(e) => onChange({ ...state, pasteText: e.target.value })}
            placeholder={ui.pastePlaceholder}
            rows={4}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--btn-primary)] focus:outline-none"
          />
          <button
            type="button"
            onClick={handlePasteLoad}
            disabled={!state.pasteText.trim()}
            className="cursor-pointer rounded-lg bg-[var(--btn-primary)] px-3 py-1.5 text-[11px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {ui.parsePasteBtn}
          </button>
        </div>
      )}

      {state.error && (
        <p className="mt-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-400">
          {state.error}
        </p>
      )}

      {activeSheet && colOptions.length > 0 && (
        <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-2">
          {state.sheets.length > 1 && (
            <label className="space-y-1 text-[11px] sm:col-span-2">
              <span className="font-semibold text-[var(--text-secondary)]">{ui.sheetLabel}</span>
              <select
                value={state.sheetIdx}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  const bestCol = detectBestMatchColumn(state.sheets[idx].rows, state.hasHeader);
                  onChange({ ...state, sheetIdx: idx, matchCol: bestCol });
                }}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
              >
                {state.sheets.map((s, idx) => (
                  <option key={`${s.name}-${idx}`} value={idx}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="space-y-1 text-[11px]">
            <span className="font-semibold text-[var(--text-secondary)]">{ui.matchColLabel}</span>
            <select
              value={state.matchCol}
              onChange={(e) => onChange({ ...state, matchCol: Number(e.target.value) })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
            >
              {colOptions.map((c) => (
                <option key={c.idx} value={c.idx}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex cursor-pointer items-center gap-2 self-end rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={state.hasHeader}
              onChange={(e) => {
                const checked = e.target.checked;
                const bestCol = detectBestMatchColumn(activeSheet.rows, checked);
                onChange({ ...state, hasHeader: checked, matchCol: bestCol });
              }}
              className="h-3.5 w-3.5 accent-[var(--btn-primary)]"
            />
            <span>{ui.hasHeaderLabel}</span>
          </label>
        </div>
      )}

      {extraAction}
    </div>
  );
}

export function DuplicateComparatorWorkbench() {
  const { lang } = useApp();
  const isRtl = lang === 'ar';
  const ui = DUPLICATE_COMPARATOR_UI[lang] ?? DUPLICATE_COMPARATOR_UI.en;
  const chrome = EXCEL_CHROME_LABELS[lang] ?? EXCEL_CHROME_LABELS.en;

  const [mode, setMode] = useState<ComparatorMode>('compare');
  const [panelA, setPanelA] = useState<ListPanelState>(EMPTY_PANEL);
  const [panelB, setPanelB] = useState<ListPanelState>(EMPTY_PANEL);

  const [matchMode, setMatchMode] = useState<MatchMode>('smart-arabic');
  const [normSpaces, setNormSpaces] = useState(true);
  const [normHamza, setNormHamza] = useState(true);
  const [normTaMarbuta, setNormTaMarbuta] = useState(true);
  const [normAlefMaqsura, setNormAlefMaqsura] = useState(true);
  const [normAlPrefix, setNormAlPrefix] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(true);
  const [ignoreDigitsNoise, setIgnoreDigitsNoise] = useState(true);

  const [activeTab, setActiveTab] = useState<CompareTab>('common');
  const [auditFilter, setAuditFilter] = useState<'all' | 'dups'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<Set<string>>(() => new Set());
  const copyUi = SMART_TABLE_COPY_UI[lang] ?? SMART_TABLE_COPY_UI.en;
  const smartCopy = useSmartTableCopy(copyUi);

  useEffect(() => {
    setSelectedRowKeys(new Set());
  }, [mode, activeTab, auditFilter, panelA.sheets, panelA.sheetIdx, panelB.sheets, panelB.sheetIdx]);

  const loadSample = useCallback(() => {
    const { sheetA, sheetB } = getSampleCompareData();
    setPanelA({
      ...EMPTY_PANEL,
      sheets: [sheetA],
      sheetIdx: 0,
      hasHeader: true,
      matchCol: 0,
      sourceLabel: sheetA.name,
    });
    setPanelB({
      ...EMPTY_PANEL,
      sheets: [sheetB],
      sheetIdx: 0,
      hasHeader: true,
      matchCol: 0,
      sourceLabel: sheetB.name,
    });
    setSearchQuery('');
  }, []);

  useEffect(() => {
    loadSample();
  }, [loadSample]);

  const matchOpts = useMemo(
    () => ({
      matchMode,
      normSpaces,
      normHamza,
      normTaMarbuta,
      normAlefMaqsura,
      normAlPrefix,
      ignoreCase,
      ignoreDigitsNoise,
    }),
    [
      matchMode,
      normSpaces,
      normHamza,
      normTaMarbuta,
      normAlefMaqsura,
      normAlPrefix,
      ignoreCase,
      ignoreDigitsNoise,
    ]
  );

  const extractedA = useMemo(
    () =>
      extractSheetItems(
        panelA.sheets[panelA.sheetIdx] ?? null,
        panelA.hasHeader,
        panelA.matchCol,
        matchOpts
      ),
    [panelA.sheets, panelA.sheetIdx, panelA.hasHeader, panelA.matchCol, matchOpts]
  );

  const extractedB = useMemo(
    () =>
      extractSheetItems(
        panelB.sheets[panelB.sheetIdx] ?? null,
        panelB.hasHeader,
        panelB.matchCol,
        matchOpts
      ),
    [panelB.sheets, panelB.sheetIdx, panelB.hasHeader, panelB.matchCol, matchOpts]
  );

  const comparison = useMemo(
    () => compareTwoLists(extractedA.items, extractedB.items),
    [extractedA.items, extractedB.items]
  );

  const audit = useMemo(
    () => auditSingleSheet(extractedA.items),
    [extractedA.items]
  );

  const activeCompareRows = useMemo(() => {
    const base =
      activeTab === 'common'
        ? comparison.common
        : activeTab === 'onlyA'
        ? comparison.onlyA
        : activeTab === 'onlyB'
        ? comparison.onlyB
        : comparison.merged;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (r) =>
        r.displayKey.toLowerCase().includes(q) ||
        r.cells.some((c) => c.toLowerCase().includes(q))
    );
  }, [activeTab, comparison, searchQuery]);

  const activeAuditRows = useMemo(() => {
    const base = auditFilter === 'dups' ? audit.duplicatesOnly : audit.groups;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (r) =>
        r.displayKey.toLowerCase().includes(q) ||
        r.cells.some((c) => c.toLowerCase().includes(q))
    );
  }, [audit, auditFilter, searchQuery]);

  const handleUseSecondSheetAsB = () => {
    if (panelA.sheets.length < 2) return;
    const bestCol = detectBestMatchColumn(panelA.sheets[1].rows, panelA.hasHeader);
    setPanelB({
      ...EMPTY_PANEL,
      sheets: panelA.sheets,
      sheetIdx: 1,
      hasHeader: panelA.hasHeader,
      matchCol: bestCol,
      sourceLabel: `${panelA.sourceLabel ?? ''} (${panelA.sheets[1].name})`,
    });
  };

  const handleClearAll = () => {
    setPanelA(EMPTY_PANEL);
    setPanelB(EMPTY_PANEL);
    setSearchQuery('');
  };

  const handleExportFullReport = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      if (mode === 'compare') {
        const blob = await exportComparisonReportXlsx({
          result: comparison,
          headers: extractedA.headers,
          isRtl,
          sheetNames: {
            summary: ui.sheetSummaryName,
            common: ui.sheetCommonName,
            onlyA: ui.sheetOnlyAName,
            onlyB: ui.sheetOnlyBName,
            merged: ui.sheetMergedName,
          },
          labels: {
            index: ui.colIndex,
            key: ui.colKey,
            source: ui.colSource,
            sourceBoth: ui.sourceBoth,
            sourceA: ui.sourceA,
            sourceB: ui.sourceB,
            metric: isRtl ? 'البند' : 'Metric',
            value: isRtl ? 'العدد' : 'Count',
            totalA: ui.statTotalA,
            totalB: ui.statTotalB,
            common: ui.statCommon,
            onlyA: ui.statOnlyA,
            onlyB: ui.statOnlyB,
            merged: ui.statMerged,
          },
        });
        downloadBlob(blob, isRtl ? 'تقرير-مقارنة-القوائم.xlsx' : 'excel-list-comparison-report.xlsx');
      } else {
        const blob = await exportAuditReportXlsx({
          audit,
          headers: extractedA.headers,
          isRtl,
          sheetNames: {
            dups: ui.sheetAuditDupsName,
            clean: ui.sheetAuditCleanName,
          },
          labels: {
            index: ui.colIndex,
            key: ui.colKey,
            count: ui.colCount,
            rows: ui.colRows,
          },
        });
        downloadBlob(blob, isRtl ? 'تقرير-كشف-التكرارات.xlsx' : 'excel-duplicate-audit-report.xlsx');
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportActiveTab = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      if (mode === 'compare') {
        const sheetName =
          activeTab === 'common'
            ? ui.sheetCommonName
            : activeTab === 'onlyA'
            ? ui.sheetOnlyAName
            : activeTab === 'onlyB'
            ? ui.sheetOnlyBName
            : ui.sheetMergedName;
        const blob = await exportSingleCompareTabXlsx({
          rows: activeCompareRows,
          sheetName,
          headers: extractedA.headers,
          isRtl,
          labels: {
            index: ui.colIndex,
            key: ui.colKey,
            source: ui.colSource,
            sourceBoth: ui.sourceBoth,
            sourceA: ui.sourceA,
            sourceB: ui.sourceB,
          },
        });
        downloadBlob(blob, `${sheetName}.xlsx`);
      } else {
        await handleExportFullReport();
      }
    } finally {
      setIsExporting(false);
    }
  };

  const getActiveFlatTable = (): { headers: string[]; rows: (string | number)[][] } => {
    if (mode === 'compare') {
      const headers = [ui.colIndex, ui.colKey, ui.colSource, ...extractedA.headers];
      const rows = activeCompareRows.map((r, i) => [
        i + 1,
        r.displayKey,
        r.source === 'both' ? ui.sourceBoth : r.source === 'A' ? ui.sourceA : ui.sourceB,
        ...r.cells,
      ]);
      return { headers, rows };
    }
    const headers = [ui.colIndex, ui.colKey, ui.colCount, ui.colRows, ...extractedA.headers];
    const rows = activeAuditRows.map((g, i) => [
      i + 1,
      g.displayKey,
      g.count,
      g.rowNumbers.join(', '),
      ...g.cells,
    ]);
    return { headers, rows };
  };

  const handleExportCsv = () => {
    const { headers, rows } = getActiveFlatTable();
    if (rows.length === 0) return;
    const csv = buildDelimitedFromRows(headers, rows, ',');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, mode === 'compare' ? `compare-${activeTab}.csv` : 'duplicate-audit.csv');
  };

  const handleCopy = async () => {
    const { headers, rows } = getActiveFlatTable();
    if (rows.length === 0) return;
    const tsv = buildDelimitedFromRows(headers, rows, '\t');
    try {
      await navigator.clipboard.writeText(tsv);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  const hasData =
    mode === 'compare'
      ? extractedA.items.length > 0 || extractedB.items.length > 0
      : extractedA.items.length > 0;

  return (
    <div className="space-y-4">
      {/* Sticky Docked Action Toolbar */}
      <StickyActionToolbar
        title={ui.studioTag}
        localBadge={chrome.localBadge}
        privacyNote={ui.privacyNote}
        secondaryActions={
          <>
            <button
              type="button"
              onClick={loadSample}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:text-emerald-300"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{ui.loadSample}</span>
            </button>
            {hasData && (
              <button
                type="button"
                onClick={handleClearAll}
                title={ui.clearData}
                aria-label={ui.clearData}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-rose-500/40 hover:text-rose-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </>
        }
        primaryActions={
          <>
            <button
              type="button"
              onClick={() => void handleCopy()}
              disabled={!hasData}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50 disabled:opacity-45"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">{copied ? ui.copiedMsg : ui.copyTable}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!hasData}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50 disabled:opacity-45"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{ui.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportFullReport()}
              disabled={!hasData || isExporting}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isExporting ? ui.exportingMsg : ui.exportFullReport}</span>
            </button>
          </>
        }
      />

      {/* Smart Split View: Controls Rail + Live Results Table */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-4 xl:sticky xl:top-[72px] xl:max-h-[calc(100vh-5.5rem)] xl:overflow-y-auto xl:pe-1">
          {/* Quick Feature Shortcuts */}
          <QuickShortcutsStrip label={chrome.quickLabel}>
            <QuickShortcutButton
              active={mode === 'compare'}
              onClick={() => {
                setMode('compare');
                setSearchQuery('');
              }}
            >
              <GitCompare className="h-3 w-3" />
              <span>{chrome.dupCompareMode}</span>
            </QuickShortcutButton>
            <QuickShortcutButton
              active={mode === 'audit'}
              onClick={() => {
                setMode('audit');
                setSearchQuery('');
              }}
            >
              <ScanSearch className="h-3 w-3" />
              <span>{chrome.dupAuditMode}</span>
            </QuickShortcutButton>
            <QuickShortcutButton
              active={matchMode === 'smart-arabic'}
              tone="emerald"
              onClick={() => setMatchMode('smart-arabic')}
            >
              <span>{chrome.dupSmartArabic}</span>
            </QuickShortcutButton>
            <QuickShortcutButton
              active={matchMode === 'exact'}
              tone="sky"
              onClick={() => setMatchMode('exact')}
            >
              <span>{chrome.dupExactIds}</span>
            </QuickShortcutButton>
            <QuickShortcutButton
              active={mode === 'audit' ? auditFilter === 'dups' : activeTab === 'common'}
              tone="amber"
              onClick={() => {
                if (mode === 'audit') {
                  setAuditFilter(auditFilter === 'dups' ? 'all' : 'dups');
                } else {
                  setActiveTab('common');
                }
              }}
            >
              <span>{chrome.dupShowDups}</span>
            </QuickShortcutButton>
          </QuickShortcutsStrip>

      {/* Mode Switcher */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => {
            setMode('compare');
            setSearchQuery('');
          }}
          className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border p-3 text-start transition-colors ${
            mode === 'compare'
              ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/65 text-[var(--text-primary)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--btn-primary)]/40'
          }`}
        >
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${mode === 'compare' ? 'bg-[var(--btn-primary)] text-white' : 'bg-[var(--bg-page)] text-[var(--accent-text)]'}`}>
            <GitCompare className="h-4.5 w-4.5" />
          </div>
          <span className="text-xs font-bold leading-snug">{ui.modeCompare}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('audit');
            setSearchQuery('');
          }}
          className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border p-3 text-start transition-colors ${
            mode === 'audit'
              ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/65 text-[var(--text-primary)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--btn-primary)]/40'
          }`}
        >
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${mode === 'audit' ? 'bg-[var(--btn-primary)] text-white' : 'bg-[var(--bg-page)] text-[var(--accent-text)]'}`}>
            <ScanSearch className="h-4.5 w-4.5" />
          </div>
          <span className="text-xs font-bold leading-snug">{ui.modeAudit}</span>
        </button>
      </div>

      {/* Input Panels */}
      {mode === 'compare' ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-1">
          <ListInputPanel
            title={ui.listATitle}
            accentClass="bg-sky-500"
            state={panelA}
            ui={ui}
            isRtl={isRtl}
            onChange={setPanelA}
            extraAction={
              panelA.sheets.length > 1 ? (
                <button
                  type="button"
                  onClick={handleUseSecondSheetAsB}
                  className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-500/20 dark:text-sky-300"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>{ui.copyToListB}</span>
                </button>
              ) : null
            }
          />
          <ListInputPanel
            title={ui.listBTitle}
            accentClass="bg-violet-500"
            state={panelB}
            ui={ui}
            isRtl={isRtl}
            onChange={setPanelB}
          />
        </div>
      ) : (
        <ListInputPanel
          title={ui.auditSheetTitle}
          accentClass="bg-emerald-500"
          state={panelA}
          ui={ui}
          isRtl={isRtl}
          onChange={setPanelA}
        />
      )}

      {/* Smart Matching Options */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <h3 className="mb-2.5 text-xs font-bold text-[var(--text-primary)]">{ui.matchSettingsTitle}</h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <button
            type="button"
            onClick={() => setMatchMode('smart-arabic')}
            className={`cursor-pointer rounded-xl border p-3 text-start transition-colors ${
              matchMode === 'smart-arabic'
                ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/55'
                : 'border-[var(--border-subtle)] bg-[var(--bg-page)]/60 hover:border-[var(--btn-primary)]/40'
            }`}
          >
            <p className="text-xs font-bold text-[var(--text-primary)]">{ui.matchSmartArabic}</p>
            <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{ui.matchSmartArabicHint}</p>
          </button>

          <button
            type="button"
            onClick={() => setMatchMode('exact')}
            className={`cursor-pointer rounded-xl border p-3 text-start transition-colors ${
              matchMode === 'exact'
                ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/55'
                : 'border-[var(--border-subtle)] bg-[var(--bg-page)]/60 hover:border-[var(--btn-primary)]/40'
            }`}
          >
            <p className="text-xs font-bold text-[var(--text-primary)]">{ui.matchExact}</p>
            <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{ui.matchExactHint}</p>
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {matchMode === 'smart-arabic' && (
            <>
              {[
                { checked: normSpaces, set: setNormSpaces, label: ui.normSpaces },
                { checked: normHamza, set: setNormHamza, label: ui.normHamza },
                { checked: normTaMarbuta, set: setNormTaMarbuta, label: ui.normTaMarbuta },
                { checked: normAlefMaqsura, set: setNormAlefMaqsura, label: ui.normAlefMaqsura },
                { checked: normAlPrefix, set: setNormAlPrefix, label: ui.normAlPrefix },
              ].map((opt) => (
                <label
                  key={opt.label}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]/60 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
                >
                  <input
                    type="checkbox"
                    checked={opt.checked}
                    onChange={(e) => opt.set(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[var(--btn-primary)]"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </>
          )}
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]/60 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={ignoreDigitsNoise}
              onChange={(e) => setIgnoreDigitsNoise(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--btn-primary)]"
            />
            <span>{ui.ignoreDigitsNoise}</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]/60 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={ignoreCase}
              onChange={(e) => setIgnoreCase(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--btn-primary)]"
            />
            <span>{ui.ignoreCase}</span>
          </label>
        </div>
      </div>
        </div>

        {/* Right/End Live Stats & Results Panel */}
        <div className="min-w-0 space-y-4 xl:col-span-8">
      {/* Live Stats */}
      {hasData && (
        mode === 'compare' ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: ui.statTotalA, value: comparison.stats.uniqueA, tone: 'text-sky-600 dark:text-sky-400' },
              { label: ui.statTotalB, value: comparison.stats.uniqueB, tone: 'text-violet-600 dark:text-violet-400' },
              { label: ui.statCommon, value: comparison.stats.common, tone: 'text-emerald-600 dark:text-emerald-400' },
              { label: ui.statOnlyA, value: comparison.stats.onlyA, tone: 'text-amber-600 dark:text-amber-400' },
              { label: ui.statOnlyB, value: comparison.stats.onlyB, tone: 'text-blue-600 dark:text-blue-400' },
              { label: ui.statMerged, value: comparison.stats.merged, tone: 'text-[var(--text-primary)]' },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
              >
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">{s.label}</p>
                <p className={`mt-1 text-2xl font-bold font-mono-tabular ${s.tone}`}>{s.value}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: ui.statAuditTotal, value: audit.stats.totalRows, tone: 'text-[var(--text-primary)]' },
              { label: ui.statAuditUnique, value: audit.stats.uniqueItems, tone: 'text-emerald-600 dark:text-emerald-400' },
              { label: ui.statAuditDupGroups, value: audit.stats.duplicateGroups, tone: 'text-amber-600 dark:text-amber-400' },
              { label: ui.statAuditDupRows, value: audit.stats.extraDuplicateRows, tone: 'text-rose-600 dark:text-rose-400' },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
              >
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">{s.label}</p>
                <p className={`mt-1 text-2xl font-bold font-mono-tabular ${s.tone}`}>{s.value}</p>
              </div>
            ))}
          </div>
        )
      )}

      {/* Results & Export Panel */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        {/* Tabs + Filter */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {mode === 'compare' ? (
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'common', label: ui.tabCommon, count: comparison.stats.common },
                  { id: 'onlyA', label: ui.tabOnlyA, count: comparison.stats.onlyA },
                  { id: 'onlyB', label: ui.tabOnlyB, count: comparison.stats.onlyB },
                  { id: 'merged', label: ui.tabMerged, count: comparison.stats.merged },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    activeTab === tab.id
                      ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-page)]/70 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={`font-mono-tabular text-[11px] ${activeTab === tab.id ? 'text-white/90' : 'text-[var(--text-primary)]'}`}>
                    ({tab.count})
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
              <button
                type="button"
                onClick={() => setAuditFilter('all')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  auditFilter === 'all'
                    ? 'bg-[var(--btn-primary)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {ui.auditFilterAll} ({audit.stats.uniqueItems})
              </button>
              <button
                type="button"
                onClick={() => setAuditFilter('dups')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  auditFilter === 'dups'
                    ? 'bg-amber-600 text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {ui.auditFilterDupsOnly} ({audit.stats.duplicateGroups})
              </button>
            </div>
          )}

          {hasData && (
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)] ltr:left-3 rtl:right-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={ui.searchPlaceholder}
                className="w-52 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--btn-primary)] focus:outline-none sm:w-60 ltr:pl-8 ltr:pr-3 rtl:pl-3 rtl:pr-8"
              />
            </div>
          )}
        </div>

        {/* Export Actions */}
        {hasData && (
          <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] pb-4">
            <button
              type="button"
              onClick={() => void handleExportFullReport()}
              disabled={isExporting}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isExporting ? ui.exportingMsg : ui.exportFullReport}</span>
            </button>
            {mode === 'compare' && (
              <button
                type="button"
                onClick={() => void handleExportActiveTab()}
                disabled={isExporting || activeCompareRows.length === 0}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50 disabled:opacity-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>{ui.exportActiveTab}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>{ui.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? ui.copiedMsg : ui.copyTable}</span>
            </button>
          </div>
        )}

        {/* Table */}
        {!hasData ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)]/50 px-6 py-12 text-center">
            <GitCompare className="mx-auto mb-3 h-9 w-9 text-[var(--text-secondary)]/60" />
            <p className="text-sm text-[var(--text-secondary)]">{ui.emptyState}</p>
            <button
              type="button"
              onClick={loadSample}
              className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--btn-primary)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{ui.loadSample}</span>
            </button>
          </div>
        ) : mode === 'compare' ? (
          activeCompareRows.length === 0 ? (
            <p className="py-10 text-center text-sm text-[var(--text-secondary)]">{ui.noRowsMatch}</p>
          ) : (
            <>
              <ColumnCopyControlsBar
                labels={copyUi}
                includeHeader={smartCopy.includeHeader}
                onChange={smartCopy.setIncludeHeader}
              />
              <SelectedRowsBar
                selectedCount={selectedRowKeys.size}
                copiedKey={smartCopy.copiedKey}
                labels={copyUi}
                onCopySelected={() => {
                  const headers = [ui.colIndex, ui.colKey, ui.colSource, ...extractedA.headers];
                  const rows: (string | number)[][] = [];
                  activeCompareRows.forEach((r, i) => {
                    if (!selectedRowKeys.has(r.key)) return;
                    const src =
                      r.source === 'both' ? ui.sourceBoth : r.source === 'A' ? ui.sourceA : ui.sourceB;
                    rows.push([i + 1, r.displayKey, src, ...r.cells]);
                  });
                  void smartCopy.copySelectedRows(headers, rows);
                }}
                onClear={() => setSelectedRowKeys(new Set())}
              />
              <div className="max-h-[calc(100vh-19rem)] min-h-[380px] overflow-auto rounded-xl border border-[var(--border-subtle)]">
                <table className="w-full border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-blue-700 text-white">
                    <tr>
                      <th className="w-10 px-2.5 py-2.5 text-center">
                        <input
                          type="checkbox"
                          aria-label={copyUi.selectAllTitle}
                          title={copyUi.selectAllTitle}
                          checked={
                            activeCompareRows.length > 0 &&
                            activeCompareRows.every((r) => selectedRowKeys.has(r.key))
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedRowKeys(new Set(activeCompareRows.map((r) => r.key)));
                            } else {
                              setSelectedRowKeys(new Set());
                            }
                          }}
                          className="h-3.5 w-3.5 cursor-pointer accent-emerald-400"
                        />
                      </th>
                      <th className="whitespace-nowrap px-3 py-2.5 text-center font-semibold">
                        <div className="flex items-center justify-center gap-1.5">
                          <span>{ui.colIndex}</span>
                          <HeaderCopyButton
                            colKey="cmp-idx"
                            label={ui.colIndex}
                            copiedKey={smartCopy.copiedKey}
                            labels={copyUi}
                            onCopy={() =>
                              void smartCopy.copyColumn(
                                'cmp-idx',
                                ui.colIndex,
                                activeCompareRows.map((_, i) => i + 1)
                              )
                            }
                          />
                        </div>
                      </th>
                      <th className="whitespace-nowrap px-3 py-2.5 text-start font-semibold">
                        <div className="flex items-center justify-between gap-1.5">
                          <span>{ui.colKey}</span>
                          <HeaderCopyButton
                            colKey="cmp-key"
                            label={ui.colKey}
                            copiedKey={smartCopy.copiedKey}
                            labels={copyUi}
                            onCopy={() =>
                              void smartCopy.copyColumn(
                                'cmp-key',
                                ui.colKey,
                                activeCompareRows.map((r) => r.displayKey)
                              )
                            }
                          />
                        </div>
                      </th>
                      <th className="whitespace-nowrap px-3 py-2.5 text-center font-semibold">
                        <div className="flex items-center justify-center gap-1.5">
                          <span>{ui.colSource}</span>
                          <HeaderCopyButton
                            colKey="cmp-src"
                            label={ui.colSource}
                            copiedKey={smartCopy.copiedKey}
                            labels={copyUi}
                            onCopy={() =>
                              void smartCopy.copyColumn(
                                'cmp-src',
                                ui.colSource,
                                activeCompareRows.map((r) =>
                                  r.source === 'both'
                                    ? ui.sourceBoth
                                    : r.source === 'A'
                                    ? ui.sourceA
                                    : ui.sourceB
                                )
                              )
                            }
                          />
                        </div>
                      </th>
                      {extractedA.headers.map((h, i) => (
                        <th key={`h-${i}`} className="whitespace-nowrap px-3 py-2.5 text-center font-semibold">
                          <div className="flex items-center justify-center gap-1.5">
                            <span>{h}</span>
                            <HeaderCopyButton
                              colKey={`cmp-c-${i}`}
                              label={h}
                              copiedKey={smartCopy.copiedKey}
                              labels={copyUi}
                              onCopy={() =>
                                void smartCopy.copyColumn(
                                  `cmp-c-${i}`,
                                  h,
                                  activeCompareRows.map((r) => r.cells[i] ?? '')
                                )
                              }
                            />
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {activeCompareRows.map((row, idx) => {
                      const isSelected = selectedRowKeys.has(row.key);
                      const sourceBadgeClass =
                        row.source === 'both'
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : row.source === 'A'
                          ? 'text-amber-700 dark:text-amber-400 font-semibold'
                          : 'text-blue-700 dark:text-blue-400 font-semibold';
                      const sourceLabel =
                        row.source === 'both'
                          ? ui.sourceBoth
                          : row.source === 'A'
                          ? ui.sourceA
                          : ui.sourceB;
                      return (
                        <tr
                          key={`${row.key}-${idx}`}
                          className={
                            isSelected
                              ? 'bg-emerald-500/12'
                              : idx % 2 === 1
                              ? 'bg-[var(--bg-page)]/55'
                              : 'bg-[var(--bg-surface)]'
                          }
                        >
                          <td className="px-2.5 py-2 text-center">
                            <input
                              type="checkbox"
                              aria-label={copyUi.selectRowTitle}
                              checked={isSelected}
                              onChange={(e) => {
                                setSelectedRowKeys((prev) => {
                                  const next = new Set(prev);
                                  if (e.target.checked) next.add(row.key);
                                  else next.delete(row.key);
                                  return next;
                                });
                              }}
                              className="h-3.5 w-3.5 cursor-pointer accent-emerald-600"
                            />
                          </td>
                          <td className="px-3 py-2 text-center font-mono-tabular text-[var(--text-secondary)]">
                            <CopyableCellContent
                              cellKey={`cmp-${idx}-idx`}
                              value={idx + 1}
                              copiedKey={smartCopy.copiedKey}
                              labels={copyUi}
                              onCopy={() => void smartCopy.copyCell(`cmp-${idx}-idx`, idx + 1)}
                            />
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 font-semibold text-[var(--text-primary)]">
                            <CopyableCellContent
                              cellKey={`cmp-${idx}-key`}
                              value={row.displayKey}
                              align="start"
                              copiedKey={smartCopy.copiedKey}
                              labels={copyUi}
                              onCopy={() => void smartCopy.copyCell(`cmp-${idx}-key`, row.displayKey)}
                            />
                          </td>
                          <td className={`whitespace-nowrap px-3 py-2 text-center ${sourceBadgeClass}`}>
                            <CopyableCellContent
                              cellKey={`cmp-${idx}-src`}
                              value={sourceLabel}
                              copiedKey={smartCopy.copiedKey}
                              labels={copyUi}
                              onCopy={() => void smartCopy.copyCell(`cmp-${idx}-src`, sourceLabel)}
                            />
                          </td>
                          {row.cells.map((cell, ci) => (
                            <td key={`c-${ci}`} className="whitespace-nowrap px-3 py-2 text-center text-[var(--text-secondary)] font-mono-tabular">
                              <CopyableCellContent
                                cellKey={`cmp-${idx}-c-${ci}`}
                                value={cell || ''}
                                copiedKey={smartCopy.copiedKey}
                                labels={copyUi}
                                onCopy={() => void smartCopy.copyCell(`cmp-${idx}-c-${ci}`, cell || '')}
                              />
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )
        ) : activeAuditRows.length === 0 ? (
          <p className="py-10 text-center text-sm text-[var(--text-secondary)]">{ui.noRowsMatch}</p>
        ) : (
          <>
            <ColumnCopyControlsBar
              labels={copyUi}
              includeHeader={smartCopy.includeHeader}
              onChange={smartCopy.setIncludeHeader}
            />
            <SelectedRowsBar
              selectedCount={selectedRowKeys.size}
              copiedKey={smartCopy.copiedKey}
              labels={copyUi}
              onCopySelected={() => {
                const headers = [ui.colIndex, ui.colKey, ui.colCount, ui.colRows, ...extractedA.headers];
                const rows: (string | number)[][] = [];
                activeAuditRows.forEach((g, i) => {
                  if (!selectedRowKeys.has(g.normalizedKey)) return;
                  rows.push([i + 1, g.displayKey, g.count, g.rowNumbers.join(', '), ...g.cells]);
                });
                void smartCopy.copySelectedRows(headers, rows);
              }}
              onClear={() => setSelectedRowKeys(new Set())}
            />
            <div className="max-h-[calc(100vh-19rem)] min-h-[380px] overflow-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-indigo-700 text-white">
                  <tr>
                    <th className="w-10 px-2.5 py-2.5 text-center">
                      <input
                        type="checkbox"
                        aria-label={copyUi.selectAllTitle}
                        title={copyUi.selectAllTitle}
                        checked={
                          activeAuditRows.length > 0 &&
                          activeAuditRows.every((g) => selectedRowKeys.has(g.normalizedKey))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedRowKeys(new Set(activeAuditRows.map((g) => g.normalizedKey)));
                          } else {
                            setSelectedRowKeys(new Set());
                          }
                        }}
                        className="h-3.5 w-3.5 cursor-pointer accent-emerald-400"
                      />
                    </th>
                    <th className="whitespace-nowrap px-3 py-2.5 text-center font-semibold">
                      <div className="flex items-center justify-center gap-1.5">
                        <span>{ui.colIndex}</span>
                        <HeaderCopyButton
                          colKey="aud-idx"
                          label={ui.colIndex}
                          copiedKey={smartCopy.copiedKey}
                          labels={copyUi}
                          onCopy={() =>
                            void smartCopy.copyColumn(
                              'aud-idx',
                              ui.colIndex,
                              activeAuditRows.map((_, i) => i + 1)
                            )
                          }
                        />
                      </div>
                    </th>
                    <th className="whitespace-nowrap px-3 py-2.5 text-start font-semibold">
                      <div className="flex items-center justify-between gap-1.5">
                        <span>{ui.colKey}</span>
                        <HeaderCopyButton
                          colKey="aud-key"
                          label={ui.colKey}
                          copiedKey={smartCopy.copiedKey}
                          labels={copyUi}
                          onCopy={() =>
                            void smartCopy.copyColumn(
                              'aud-key',
                              ui.colKey,
                              activeAuditRows.map((g) => g.displayKey)
                            )
                          }
                        />
                      </div>
                    </th>
                    <th className="whitespace-nowrap px-3 py-2.5 text-center font-semibold">
                      <div className="flex items-center justify-center gap-1.5">
                        <span>{ui.colCount}</span>
                        <HeaderCopyButton
                          colKey="aud-cnt"
                          label={ui.colCount}
                          copiedKey={smartCopy.copiedKey}
                          labels={copyUi}
                          onCopy={() =>
                            void smartCopy.copyColumn(
                              'aud-cnt',
                              ui.colCount,
                              activeAuditRows.map((g) => g.count)
                            )
                          }
                        />
                      </div>
                    </th>
                    <th className="whitespace-nowrap px-3 py-2.5 text-center font-semibold">
                      <div className="flex items-center justify-center gap-1.5">
                        <span>{ui.colRows}</span>
                        <HeaderCopyButton
                          colKey="aud-rows"
                          label={ui.colRows}
                          copiedKey={smartCopy.copiedKey}
                          labels={copyUi}
                          onCopy={() =>
                            void smartCopy.copyColumn(
                              'aud-rows',
                              ui.colRows,
                              activeAuditRows.map((g) => g.rowNumbers.join(', '))
                            )
                          }
                        />
                      </div>
                    </th>
                    {extractedA.headers.map((h, i) => (
                      <th key={`ah-${i}`} className="whitespace-nowrap px-3 py-2.5 text-center font-semibold">
                        <div className="flex items-center justify-center gap-1.5">
                          <span>{h}</span>
                          <HeaderCopyButton
                            colKey={`aud-c-${i}`}
                            label={h}
                            copiedKey={smartCopy.copiedKey}
                            labels={copyUi}
                            onCopy={() =>
                              void smartCopy.copyColumn(
                                `aud-c-${i}`,
                                h,
                                activeAuditRows.map((g) => g.cells[i] ?? '')
                              )
                            }
                          />
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {activeAuditRows.map((g, idx) => {
                    const isSelected = selectedRowKeys.has(g.normalizedKey);
                    return (
                      <tr
                        key={`${g.normalizedKey}-${idx}`}
                        className={
                          isSelected
                            ? 'bg-emerald-500/12'
                            : g.isDuplicate
                            ? 'bg-amber-500/10'
                            : idx % 2 === 1
                            ? 'bg-[var(--bg-page)]/55'
                            : 'bg-[var(--bg-surface)]'
                        }
                      >
                        <td className="px-2.5 py-2 text-center">
                          <input
                            type="checkbox"
                            aria-label={copyUi.selectRowTitle}
                            checked={isSelected}
                            onChange={(e) => {
                              setSelectedRowKeys((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(g.normalizedKey);
                                else next.delete(g.normalizedKey);
                                return next;
                              });
                            }}
                            className="h-3.5 w-3.5 cursor-pointer accent-emerald-600"
                          />
                        </td>
                        <td className="px-3 py-2 text-center font-mono-tabular text-[var(--text-secondary)]">
                          <CopyableCellContent
                            cellKey={`aud-${idx}-idx`}
                            value={idx + 1}
                            copiedKey={smartCopy.copiedKey}
                            labels={copyUi}
                            onCopy={() => void smartCopy.copyCell(`aud-${idx}-idx`, idx + 1)}
                          />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 font-semibold text-[var(--text-primary)]">
                          <CopyableCellContent
                            cellKey={`aud-${idx}-key`}
                            value={g.displayKey}
                            align="start"
                            copiedKey={smartCopy.copiedKey}
                            labels={copyUi}
                            onCopy={() => void smartCopy.copyCell(`aud-${idx}-key`, g.displayKey)}
                          />
                        </td>
                        <td className={`px-3 py-2 text-center font-mono-tabular font-bold ${g.isDuplicate ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-600 dark:text-emerald-400'}`}>
                          <CopyableCellContent
                            cellKey={`aud-${idx}-cnt`}
                            value={g.count}
                            displayText={`${g.count}×`}
                            copiedKey={smartCopy.copiedKey}
                            labels={copyUi}
                            onCopy={() => void smartCopy.copyCell(`aud-${idx}-cnt`, g.count)}
                          />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-center font-mono-tabular text-[var(--text-secondary)]" dir="ltr">
                          <CopyableCellContent
                            cellKey={`aud-${idx}-rows`}
                            value={g.rowNumbers.join(', ')}
                            copiedKey={smartCopy.copiedKey}
                            labels={copyUi}
                            onCopy={() => void smartCopy.copyCell(`aud-${idx}-rows`, g.rowNumbers.join(', '))}
                          />
                        </td>
                        {g.cells.map((cell, ci) => (
                          <td key={`ac-${ci}`} className="whitespace-nowrap px-3 py-2 text-center text-[var(--text-secondary)] font-mono-tabular">
                            <CopyableCellContent
                              cellKey={`aud-${idx}-c-${ci}`}
                              value={cell || ''}
                              copiedKey={smartCopy.copiedKey}
                              labels={copyUi}
                              onCopy={() => void smartCopy.copyCell(`aud-${idx}-c-${ci}`, cell || '')}
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
        </div>
      </div>
      <SmartCopyToast message={smartCopy.toastMsg} />
    </div>
  );
}
