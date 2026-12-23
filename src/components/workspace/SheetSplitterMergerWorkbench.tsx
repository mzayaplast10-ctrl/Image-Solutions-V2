import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Check,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  Files,
  Layers,
  Plus,
  Search,
  Sparkles,
  SplitSquareHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  SHEET_SPLITTER_MERGER_UI,
  type SheetToolMode,
} from '../../i18n/sheetSplitterMergerStrings.ts';
import { SMART_TABLE_COPY_UI } from '../../i18n/smartTableCopyStrings.ts';
import { buildDelimitedFromRows } from '../../lib/duplicateComparatorEngine.ts';
import {
  readSpreadsheetFile,
  type RawSheetData,
} from '../../lib/nationalIdSorterEngine.ts';
import {
  exportSingleTableXlsx,
  exportSplitMultiSheetXlsx,
  exportSplitZipOfXlsx,
  getSampleMergeSources,
  getSampleSplitSheet,
  mergeSourceSheets,
  splitSheetByColumn,
  type MergeSourceItem,
  type SourceLabelStyle,
} from '../../lib/sheetSplitterMergerEngine.ts';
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

function detectLikelySplitCol(rows: string[][], hasHeader: boolean): number {
  if (rows.length === 0) return 0;
  const maxCols = Math.max(...rows.slice(0, 10).map((r) => r.length));
  if (hasHeader) {
    const idx = rows[0].findIndex((h) =>
      /محافظ|قسم|فصل|صف|حالة|فرع|فئة|نوع|مدينة|branch|dept|department|class|grade|status|city|governorate|category/i.test(
        String(h ?? '')
      )
    );
    if (idx >= 0) return idx;
  }
  // Otherwise pick the column with moderate cardinality
  const data = hasHeader ? rows.slice(1, 100) : rows.slice(0, 100);
  if (data.length < 3) return 0;
  let bestCol = 0;
  let bestScore = -1;
  for (let c = 0; c < maxCols; c += 1) {
    const vals = data.map((r) => String(r[c] ?? '').trim()).filter(Boolean);
    const uniq = new Set(vals).size;
    if (uniq >= 2 && uniq <= Math.max(2, Math.floor(vals.length * 0.6))) {
      const score = vals.length - uniq;
      if (score > bestScore) {
        bestScore = score;
        bestCol = c;
      }
    }
  }
  return bestCol;
}

export function SheetSplitterMergerWorkbench() {
  const { lang } = useApp();
  const isRtl = lang === 'ar';
  const ui = SHEET_SPLITTER_MERGER_UI[lang] ?? SHEET_SPLITTER_MERGER_UI.en;
  const chrome = EXCEL_CHROME_LABELS[lang] ?? EXCEL_CHROME_LABELS.en;
  const copyUi = SMART_TABLE_COPY_UI[lang] ?? SMART_TABLE_COPY_UI.en;
  const smartCopy = useSmartTableCopy(copyUi);

  const [mode, setMode] = useState<SheetToolMode>('split');
  const [hasHeader, setHasHeader] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(() => new Set());
  const [copiedFull, setCopiedFull] = useState(false);
  const [exportBusy, setExportBusy] = useState<string | null>(null);

  // Split mode state
  const [splitSheets, setSplitSheets] = useState<RawSheetData[]>([]);
  const [splitSheetIdx, setSplitSheetIdx] = useState(0);
  const [splitFileLabel, setSplitFileLabel] = useState<string | null>(null);
  const [splitCol, setSplitCol] = useState(0);
  const [normalizeKeys, setNormalizeKeys] = useState(true);
  const [activeGroupKey, setActiveGroupKey] = useState<string>('__ALL__');

  // Merge mode state
  const [mergeSources, setMergeSources] = useState<MergeSourceItem[]>([]);
  const [includeSourceCol, setIncludeSourceCol] = useState(true);
  const [sourceStyle, setSourceStyle] = useState<SourceLabelStyle>('file');
  const [unifyHeaders, setUnifyHeaders] = useState(true);

  const splitFileRef = useRef<HTMLInputElement | null>(null);
  const mergeFileRef = useRef<HTMLInputElement | null>(null);
  const sourceSeqRef = useRef(1);

  const loadSampleSplit = useCallback(() => {
    const sample = getSampleSplitSheet();
    setSplitSheets([sample]);
    setSplitSheetIdx(0);
    setSplitFileLabel(sample.name);
    setSplitCol(detectLikelySplitCol(sample.rows, true));
    setActiveGroupKey('__ALL__');
    setHasHeader(true);
    setError(null);
    setSearchQuery('');
  }, []);

  const loadSampleMerge = useCallback(() => {
    setMergeSources(getSampleMergeSources());
    setHasHeader(true);
    setError(null);
    setSearchQuery('');
  }, []);

  useEffect(() => {
    loadSampleSplit();
    loadSampleMerge();
  }, [loadSampleSplit, loadSampleMerge]);

  useEffect(() => {
    setSelectedRowIds(new Set());
  }, [mode, activeGroupKey, splitSheets, splitSheetIdx, mergeSources, searchQuery]);

  const activeSplitSheet = splitSheets[splitSheetIdx] ?? null;

  const splitColOptions = useMemo(() => {
    if (!activeSplitSheet || activeSplitSheet.rows.length === 0) return [];
    const maxCols = Math.max(...activeSplitSheet.rows.slice(0, 12).map((r) => r.length));
    return Array.from({ length: maxCols }, (_, idx) => {
      const h = hasHeader ? (activeSplitSheet.rows[0]?.[idx] ?? '').trim() : '';
      return {
        idx,
        label: h ? `${h} (${idx + 1})` : `${isRtl ? 'عمود' : 'Col'} ${idx + 1}`,
      };
    });
  }, [activeSplitSheet, hasHeader, isRtl]);

  const splitResult = useMemo(
    () =>
      splitSheetByColumn({
        sheet: activeSplitSheet,
        hasHeader,
        splitCol,
        emptyGroupLabel: ui.emptyGroupLabel,
        normalizeKeys,
      }),
    [activeSplitSheet, hasHeader, splitCol, ui.emptyGroupLabel, normalizeKeys]
  );

  // Keep selected group key valid when switching column or file
  useEffect(() => {
    if (
      activeGroupKey !== '__ALL__' &&
      !splitResult.groups.some((g) => g.key === activeGroupKey)
    ) {
      setActiveGroupKey('__ALL__');
    }
  }, [splitResult.groups, activeGroupKey]);

  const mergeResult = useMemo(
    () =>
      mergeSourceSheets({
        sources: mergeSources,
        hasHeader,
        includeSourceCol,
        sourceColHeader: ui.sourceColHeader,
        sourceStyle,
        unifyHeaders,
      }),
    [mergeSources, hasHeader, includeSourceCol, ui.sourceColHeader, sourceStyle, unifyHeaders]
  );

  const handleSplitFile = async (file: File) => {
    try {
      const parsed = await readSpreadsheetFile(file);
      if (parsed.length === 0) {
        setError(ui.importError);
        return;
      }
      setSplitSheets(parsed);
      setSplitSheetIdx(0);
      setSplitFileLabel(file.name);
      setSplitCol(detectLikelySplitCol(parsed[0].rows, hasHeader));
      setActiveGroupKey('__ALL__');
      setError(null);
    } catch {
      setError(ui.importError);
    }
  };

  const handleMergeFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    try {
      const added: MergeSourceItem[] = [];
      for (const file of files) {
        const parsed = await readSpreadsheetFile(file);
        for (const sheet of parsed) {
          sourceSeqRef.current += 1;
          added.push({
            id: `src-${sourceSeqRef.current}-${sheet.name}`,
            fileName: file.name,
            sheetName: sheet.name,
            sheet,
            selected: true,
          });
        }
      }
      if (added.length === 0) {
        setError(ui.importError);
        return;
      }
      setMergeSources((prev) => {
        // Replace initial sample entries if user uploads their first real files
        const withoutSamples = prev.filter((s) => !s.id.startsWith('sample-'));
        return [...withoutSamples, ...added];
      });
      setError(null);
    } catch {
      setError(ui.importError);
    }
  };

  const handleClear = () => {
    setError(null);
    setSearchQuery('');
    if (mode === 'split') {
      setSplitSheets([]);
      setSplitFileLabel(null);
      setActiveGroupKey('__ALL__');
      if (splitFileRef.current) splitFileRef.current.value = '';
    } else {
      setMergeSources([]);
      if (mergeFileRef.current) mergeFileRef.current.value = '';
    }
  };

  const activeGroup = useMemo(
    () =>
      activeGroupKey === '__ALL__'
        ? null
        : splitResult.groups.find((g) => g.key === activeGroupKey) ?? null,
    [activeGroupKey, splitResult.groups]
  );

  // Build unified preview table data
  const preview = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (mode === 'split') {
      const baseRows = activeGroup ? activeGroup.rows : splitResult.allRows;
      const filtered = q
        ? baseRows.filter((r) => r.cells.some((c) => c.toLowerCase().includes(q)))
        : baseRows;
      return {
        headers: [ui.colIndex, ...splitResult.headers],
        rows: filtered.map((r, i) => [i + 1, ...r.cells]),
        ids: filtered.map((r) => r.id),
        rawHeaders: splitResult.headers,
        rawRows: filtered.map((r) => r.cells),
        badge: activeGroup
          ? ui.previewBadgeSplit(activeGroup.label, filtered.length)
          : ui.previewBadgeSplit(ui.allRowsLabel, filtered.length),
      };
    }

    const filtered = q
      ? mergeResult.rows.filter((r) => r.cells.some((c) => c.toLowerCase().includes(q)))
      : mergeResult.rows;
    return {
      headers: [ui.colIndex, ...mergeResult.headers],
      rows: filtered.map((r, i) => [i + 1, ...r.cells]),
      ids: filtered.map((r) => r.id),
      rawHeaders: mergeResult.headers,
      rawRows: filtered.map((r) => r.cells),
      badge: ui.previewBadgeMerge(filtered.length),
    };
  }, [mode, searchQuery, activeGroup, splitResult, mergeResult, ui]);

  const hasData =
    mode === 'split' ? splitResult.totalRows > 0 : mergeResult.totalRows > 0;

  const handleExportMultiSheet = async () => {
    if (splitResult.groups.length === 0 || exportBusy) return;
    setExportBusy('multi');
    try {
      const blob = await exportSplitMultiSheetXlsx({
        headers: splitResult.headers,
        groups: splitResult.groups,
        isRtl,
        summarySheetName: ui.summarySheetName,
        summaryHeaders: [ui.summaryColGroup, ui.summaryColCount, ui.summaryColPercent],
      });
      downloadBlob(blob, isRtl ? 'الشيتات-المقسمة.xlsx' : 'split-sheets-workbook.xlsx');
    } finally {
      setExportBusy(null);
    }
  };

  const handleExportZip = async () => {
    if (splitResult.groups.length === 0 || exportBusy) return;
    setExportBusy('zip');
    try {
      const blob = await exportSplitZipOfXlsx({
        headers: splitResult.headers,
        groups: splitResult.groups,
        isRtl,
      });
      downloadBlob(blob, isRtl ? 'ملفات-الإكسل-المقسمة.zip' : 'split-excel-files.zip');
    } finally {
      setExportBusy(null);
    }
  };

  const handleExportActiveXlsx = async () => {
    if (preview.rawRows.length === 0 || exportBusy) return;
    setExportBusy('active');
    try {
      const sheetName =
        mode === 'split'
          ? activeGroup?.label ?? ui.allRowsLabel
          : ui.mergedSheetName;
      const blob = await exportSingleTableXlsx({
        sheetName,
        headers: preview.rawHeaders,
        rows: preview.rawRows,
        isRtl,
      });
      const fileName =
        mode === 'split'
          ? `${(activeGroup?.label ?? 'all-rows').replace(/[<>:"/\\|?*]/g, '_')}.xlsx`
          : isRtl
          ? 'الجدول-المدمج.xlsx'
          : 'merged-excel-table.xlsx';
      downloadBlob(blob, fileName);
    } finally {
      setExportBusy(null);
    }
  };

  const handleExportCsv = () => {
    if (preview.rawRows.length === 0) return;
    const csv = buildDelimitedFromRows(preview.rawHeaders, preview.rawRows, ',');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, mode === 'split' ? 'split-excel-group.csv' : 'merged-excel-table.csv');
  };

  const handleCopyFull = async () => {
    if (preview.rawRows.length === 0) return;
    const tsv = buildDelimitedFromRows(preview.rawHeaders, preview.rawRows, '\t');
    try {
      await navigator.clipboard.writeText(tsv);
      setCopiedFull(true);
      setTimeout(() => setCopiedFull(false), 1800);
    } catch {
      // Clipboard ignored silently
    }
  };

  const selectedSourcesCount = mergeSources.filter((s) => s.selected).length;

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
              onClick={() =>
                mode === 'split' ? splitFileRef.current?.click() : mergeFileRef.current?.click()
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50"
            >
              <Upload className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>{chrome.uploadFile}</span>
            </button>
            <button
              type="button"
              onClick={mode === 'split' ? loadSampleSplit : loadSampleMerge}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:text-emerald-300"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{ui.loadSample}</span>
            </button>
            {((mode === 'split' && splitSheets.length > 0) ||
              (mode === 'merge' && mergeSources.length > 0)) && (
              <button
                type="button"
                onClick={handleClear}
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
              onClick={() => void handleCopyFull()}
              disabled={preview.rawRows.length === 0}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50 disabled:opacity-45"
            >
              {copiedFull ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">{copiedFull ? ui.copiedMsg : ui.copyTable}</span>
            </button>
            {mode === 'split' ? (
              <>
                <button
                  type="button"
                  onClick={() => void handleExportZip()}
                  disabled={splitResult.groups.length === 0 || Boolean(exportBusy)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-sky-700 disabled:opacity-45"
                >
                  <Archive className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">
                    {exportBusy === 'zip' ? ui.exportingMsg : chrome.sheetExportZip}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportMultiSheet()}
                  disabled={splitResult.groups.length === 0 || Boolean(exportBusy)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-45"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>
                    {exportBusy === 'multi' ? ui.exportingMsg : ui.exportMultiSheetXlsx}
                  </span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void handleExportActiveXlsx()}
                disabled={preview.rawRows.length === 0 || Boolean(exportBusy)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-45"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{exportBusy === 'active' ? ui.exportingMsg : ui.exportMergedXlsx}</span>
              </button>
            )}
          </>
        }
      />

      {/* Smart Split View: Controls Rail + Live Results Table */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-4 xl:sticky xl:top-[72px] xl:max-h-[calc(100vh-5.5rem)] xl:overflow-y-auto xl:pe-1">
          {/* Quick Feature Shortcuts */}
          <QuickShortcutsStrip label={chrome.quickLabel}>
            <QuickShortcutButton
              active={mode === 'split'}
              onClick={() => setMode('split')}
            >
              <SplitSquareHorizontal className="h-3 w-3" />
              <span>{chrome.sheetSplitMode}</span>
            </QuickShortcutButton>
            <QuickShortcutButton
              active={mode === 'merge'}
              onClick={() => setMode('merge')}
            >
              <Layers className="h-3 w-3" />
              <span>{chrome.sheetMergeMode}</span>
            </QuickShortcutButton>
            {mode === 'merge' ? (
              <>
                <QuickShortcutButton
                  active={unifyHeaders}
                  tone="emerald"
                  onClick={() => setUnifyHeaders((v) => !v)}
                >
                  <span>{chrome.sheetUnifyHeaders}</span>
                </QuickShortcutButton>
                <QuickShortcutButton
                  active={includeSourceCol}
                  tone="sky"
                  onClick={() => setIncludeSourceCol((v) => !v)}
                >
                  <span>{chrome.sheetSourceCol}</span>
                </QuickShortcutButton>
              </>
            ) : (
              <QuickShortcutButton
                active={normalizeKeys}
                tone="emerald"
                onClick={() => setNormalizeKeys((v) => !v)}
              >
                <span>{chrome.sorterNormHamza}</span>
              </QuickShortcutButton>
            )}
          </QuickShortcutsStrip>

      {/* Mode Switcher */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setMode('split')}
          className={`flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3 text-start transition-colors ${
            mode === 'split'
              ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/65 text-[var(--text-primary)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--btn-primary)]/40'
          }`}
        >
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              mode === 'split'
                ? 'bg-[var(--btn-primary)] text-white'
                : 'bg-[var(--bg-page)] text-[var(--accent-text)]'
            }`}
          >
            <SplitSquareHorizontal className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[var(--text-primary)]">{ui.modeSplit}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-secondary)]">{ui.modeSplitHint}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMode('merge')}
          className={`flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3 text-start transition-colors ${
            mode === 'merge'
              ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/65 text-[var(--text-primary)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--btn-primary)]/40'
          }`}
        >
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              mode === 'merge'
                ? 'bg-[var(--btn-primary)] text-white'
                : 'bg-[var(--bg-page)] text-[var(--accent-text)]'
            }`}
          >
            <Layers className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[var(--text-primary)]">{ui.modeMerge}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-secondary)]">{ui.modeMergeHint}</p>
          </div>
        </button>
      </div>

      {/* Input & Configuration Panel */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        {mode === 'split' ? (
          <>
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
                if (f) void handleSplitFile(f);
              }}
              className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
                dragging
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/35'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)]/60 hover:border-[var(--btn-primary)]/45'
              }`}
            >
              <Upload className="mb-1.5 h-6 w-6 text-[var(--accent-text)]" />
              <p className="text-xs font-medium text-[var(--text-primary)]">{ui.dropSplitHint}</p>
              <input
                ref={splitFileRef}
                type="file"
                accept=".xlsx,.csv,.tsv,.txt"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleSplitFile(f);
                }}
                className="hidden"
              />
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => splitFileRef.current?.click()}
                  className="cursor-pointer rounded-xl bg-[var(--btn-primary)] px-4 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                >
                  {ui.chooseFile}
                </button>
                {splitFileLabel && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                    <Database className="h-3.5 w-3.5 text-emerald-500" />
                    <span className="max-w-[220px] truncate">{splitFileLabel}</span>
                  </span>
                )}
              </div>
            </div>

            {activeSplitSheet && splitColOptions.length > 0 && (
              <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-2">
                {splitSheets.length > 1 && (
                  <label className="space-y-1 text-xs sm:col-span-2">
                    <span className="font-semibold text-[var(--text-secondary)]">{ui.sheetLabel}</span>
                    <select
                      value={splitSheetIdx}
                      onChange={(e) => {
                        const idx = Number(e.target.value);
                        setSplitSheetIdx(idx);
                        setSplitCol(detectLikelySplitCol(splitSheets[idx].rows, hasHeader));
                        setActiveGroupKey('__ALL__');
                      }}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                    >
                      {splitSheets.map((s, idx) => (
                        <option key={`${s.name}-${idx}`} value={idx}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="space-y-1 text-xs sm:col-span-2">
                  <span className="font-semibold text-[var(--text-secondary)]">{ui.splitColLabel}</span>
                  <select
                    value={splitCol}
                    onChange={(e) => {
                      setSplitCol(Number(e.target.value));
                      setActiveGroupKey('__ALL__');
                    }}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                  >
                    {splitColOptions.map((c) => (
                      <option key={c.idx} value={c.idx}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-2 text-[11px] font-medium text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={hasHeader}
                    onChange={(e) => setHasHeader(e.target.checked)}
                    className="h-3.5 w-3.5 shrink-0 accent-[var(--btn-primary)]"
                  />
                  <span>{ui.hasHeaderLabel}</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-2 text-[11px] font-medium text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={normalizeKeys}
                    onChange={(e) => setNormalizeKeys(e.target.checked)}
                    className="h-3.5 w-3.5 shrink-0 accent-[var(--btn-primary)]"
                  />
                  <span className="leading-snug">{ui.normalizeKeysLabel}</span>
                </label>
              </div>
            )}
          </>
        ) : (
          <>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                if (e.dataTransfer.files?.length) void handleMergeFiles(e.dataTransfer.files);
              }}
              className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
                dragging
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/35'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)]/60 hover:border-[var(--btn-primary)]/45'
              }`}
            >
              <Files className="mb-1.5 h-6 w-6 text-[var(--accent-text)]" />
              <p className="text-xs font-medium text-[var(--text-primary)]">{ui.dropMergeHint}</p>
              <input
                ref={mergeFileRef}
                type="file"
                multiple
                accept=".xlsx,.csv,.tsv,.txt"
                onChange={(e) => {
                  if (e.target.files?.length) void handleMergeFiles(e.target.files);
                  if (mergeFileRef.current) mergeFileRef.current.value = '';
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => mergeFileRef.current?.click()}
                className="mt-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--btn-primary)] px-4 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{mergeSources.length > 0 ? ui.addMoreFiles : ui.chooseFiles}</span>
              </button>
            </div>

            {mergeSources.length > 0 && (
              <div className="mt-4 space-y-4 border-t border-[var(--border-subtle)] pt-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-[var(--text-primary)]">
                      {ui.sourcesTitle} ({selectedSourcesCount}/{mergeSources.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        const allSelected = selectedSourcesCount === mergeSources.length;
                        setMergeSources((prev) =>
                          prev.map((s) => ({ ...s, selected: !allSelected }))
                        );
                      }}
                      className="cursor-pointer text-[11px] font-semibold text-[var(--accent-text)] hover:underline"
                    >
                      {ui.selectAllSources}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {mergeSources.map((src) => {
                      const rowCount = Math.max(0, src.sheet.rows.length - (hasHeader ? 1 : 0));
                      return (
                        <div
                          key={src.id}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
                            src.selected
                              ? 'border-[var(--btn-primary)]/45 bg-[var(--purple-panel)]/35'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-page)]/60 opacity-70'
                          }`}
                        >
                          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                            <input
                              type="checkbox"
                              checked={src.selected}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setMergeSources((prev) =>
                                  prev.map((item) =>
                                    item.id === src.id ? { ...item, selected: checked } : item
                                  )
                                );
                              }}
                              className="h-3.5 w-3.5 shrink-0 accent-[var(--btn-primary)]"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[var(--text-primary)]">
                                {src.fileName}
                              </p>
                              <p className="truncate text-[10px] text-[var(--text-secondary)]">
                                {src.sheetName} · {rowCount} {ui.rowsUnit}
                              </p>
                            </div>
                          </label>
                          <button
                            type="button"
                            title={ui.removeSourceTitle}
                            aria-label={ui.removeSourceTitle}
                            onClick={() =>
                              setMergeSources((prev) => prev.filter((item) => item.id !== src.id))
                            }
                            className="shrink-0 cursor-pointer rounded-md p-1 text-[var(--text-secondary)] hover:bg-rose-500/15 hover:text-rose-500"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={hasHeader}
                      onChange={(e) => setHasHeader(e.target.checked)}
                      className="h-4 w-4 shrink-0 accent-[var(--btn-primary)]"
                    />
                    <span>{ui.hasHeaderLabel}</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={unifyHeaders}
                      onChange={(e) => setUnifyHeaders(e.target.checked)}
                      className="h-4 w-4 shrink-0 accent-[var(--btn-primary)]"
                    />
                    <span className="leading-snug">{ui.unifyHeadersLabel}</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={includeSourceCol}
                      onChange={(e) => setIncludeSourceCol(e.target.checked)}
                      className="h-4 w-4 shrink-0 accent-[var(--btn-primary)]"
                    />
                    <span className="leading-snug">{ui.includeSourceColLabel}</span>
                  </label>

                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      {ui.sourceStyleLabel}
                    </span>
                    <select
                      value={sourceStyle}
                      disabled={!includeSourceCol}
                      onChange={(e) => setSourceStyle(e.target.value as SourceLabelStyle)}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none disabled:opacity-50"
                    >
                      <option value="file">{ui.sourceStyleFile}</option>
                      <option value="both">{ui.sourceStyleBoth}</option>
                      <option value="sheet">{ui.sourceStyleSheet}</option>
                    </select>
                  </label>
                </div>
              </div>
            )}
          </>
        )}

        {error && (
          <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}
      </div>
        </div>

        {/* Right/End Live Stats, Split Groups & Preview Table */}
        <div className="min-w-0 space-y-4 xl:col-span-8">
      {/* Stats Cards */}
      {hasData && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {mode === 'split'
            ? [
                { label: ui.statsTotalRows, value: splitResult.totalRows, tone: 'text-[var(--text-primary)]' },
                { label: ui.statsGroups, value: splitResult.groups.length, tone: 'text-emerald-600 dark:text-emerald-400' },
                { label: ui.statsColumns, value: splitResult.headers.length, tone: 'text-sky-600 dark:text-sky-400' },
                {
                  label: activeGroup ? activeGroup.label : ui.allRowsLabel,
                  value: activeGroup ? activeGroup.rowCount : splitResult.totalRows,
                  tone: 'text-purple-600 dark:text-purple-400',
                },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                >
                  <p className="truncate text-[11px] font-medium text-[var(--text-secondary)]">
                    {s.label}
                  </p>
                  <p className={`mt-1 text-2xl font-bold font-mono-tabular ${s.tone}`}>{s.value}</p>
                </div>
              ))
            : [
                { label: ui.statsTotalRows, value: mergeResult.totalRows, tone: 'text-[var(--text-primary)]' },
                { label: ui.statsSources, value: selectedSourcesCount, tone: 'text-emerald-600 dark:text-emerald-400' },
                { label: ui.statsColumns, value: mergeResult.headers.length, tone: 'text-sky-600 dark:text-sky-400' },
                { label: ui.statsUnifiedCols, value: mergeResult.unifiedColumnsCount, tone: 'text-purple-600 dark:text-purple-400' },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                >
                  <p className="truncate text-[11px] font-medium text-[var(--text-secondary)]">
                    {s.label}
                  </p>
                  <p className={`mt-1 text-2xl font-bold font-mono-tabular ${s.tone}`}>{s.value}</p>
                </div>
              ))}
        </div>
      )}

      {/* Split Groups Selector Cards */}
      {mode === 'split' && splitResult.groups.length > 0 && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {ui.groupsSidebarTitle} ({splitResult.groups.length})
            </h3>
            <span className="text-[11px] text-[var(--text-secondary)]">{ui.idSafeHint}</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => setActiveGroupKey('__ALL__')}
              className={`cursor-pointer rounded-xl border px-3 py-2.5 text-start transition-colors ${
                activeGroupKey === '__ALL__'
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/70'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)]/60 hover:border-[var(--btn-primary)]/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                  {ui.allRowsLabel}
                </span>
                <span className="font-mono-tabular text-xs font-bold text-[var(--accent-text)]">
                  {splitResult.totalRows}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
                <div className="h-full w-full rounded-full bg-[var(--btn-primary)]" />
              </div>
            </button>

            {splitResult.groups.map((g) => {
              const active = activeGroupKey === g.key;
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setActiveGroupKey(g.key)}
                  className={`cursor-pointer rounded-xl border px-3 py-2.5 text-start transition-colors ${
                    active
                      ? 'border-emerald-500 bg-emerald-500/12'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-page)]/60 hover:border-emerald-500/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {g.label}
                    </span>
                    <span className="shrink-0 font-mono-tabular text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      {g.rowCount} ({g.percentage}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${Math.max(4, g.percentage)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Results & Export Panel */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {hasData && (
              <span className="text-xs font-bold text-[var(--text-primary)]">{preview.badge}</span>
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

          <div className="flex flex-wrap items-center gap-2">
            {mode === 'split' ? (
              <>
                <button
                  type="button"
                  onClick={() => void handleExportMultiSheet()}
                  disabled={splitResult.groups.length === 0 || Boolean(exportBusy)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>
                    {exportBusy === 'multi' ? ui.exportingMsg : ui.exportMultiSheetXlsx}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportZip()}
                  disabled={splitResult.groups.length === 0 || Boolean(exportBusy)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-700 disabled:opacity-50"
                >
                  <Archive className="h-3.5 w-3.5" />
                  <span>{exportBusy === 'zip' ? ui.exportingMsg : ui.exportZipXlsx}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportActiveXlsx()}
                  disabled={preview.rawRows.length === 0 || Boolean(exportBusy)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{exportBusy === 'active' ? ui.exportingMsg : ui.exportActiveXlsx}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void handleExportActiveXlsx()}
                disabled={preview.rawRows.length === 0 || Boolean(exportBusy)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{exportBusy === 'active' ? ui.exportingMsg : ui.exportMergedXlsx}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={preview.rawRows.length === 0}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50 disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>{ui.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyFull()}
              disabled={preview.rawRows.length === 0}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50 disabled:opacity-50"
            >
              {copiedFull ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedFull ? ui.copiedMsg : ui.copyTable}</span>
            </button>
          </div>
        </div>

        {!hasData ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)]/50 px-6 py-12 text-center">
            {mode === 'split' ? (
              <SplitSquareHorizontal className="mx-auto mb-3 h-9 w-9 text-[var(--text-secondary)]/60" />
            ) : (
              <Layers className="mx-auto mb-3 h-9 w-9 text-[var(--text-secondary)]/60" />
            )}
            <p className="text-sm text-[var(--text-secondary)]">
              {mode === 'split' ? ui.emptyStateSplit : ui.emptyStateMerge}
            </p>
            <button
              type="button"
              onClick={mode === 'split' ? loadSampleSplit : loadSampleMerge}
              className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--btn-primary)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{ui.loadSample}</span>
            </button>
          </div>
        ) : preview.rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-[var(--text-secondary)]">{ui.noRowsMatch}</p>
        ) : (
          <>
            <ColumnCopyControlsBar
              labels={copyUi}
              includeHeader={smartCopy.includeHeader}
              onChange={smartCopy.setIncludeHeader}
            />
            <SelectedRowsBar
              selectedCount={selectedRowIds.size}
              copiedKey={smartCopy.copiedKey}
              labels={copyUi}
              onCopySelected={() => {
                const selected: (string | number)[][] = [];
                preview.rows.forEach((vals, idx) => {
                  if (selectedRowIds.has(preview.ids[idx])) selected.push(vals);
                });
                void smartCopy.copySelectedRows(preview.headers, selected);
              }}
              onClear={() => setSelectedRowIds(new Set())}
            />
            <div className="max-h-[calc(100vh-19rem)] min-h-[380px] overflow-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-teal-700 text-white">
                  <tr>
                    <th className="w-10 px-2.5 py-2.5 text-center">
                      <input
                        type="checkbox"
                        aria-label={copyUi.selectAllTitle}
                        title={copyUi.selectAllTitle}
                        checked={
                          preview.ids.length > 0 &&
                          preview.ids.every((id) => selectedRowIds.has(id))
                        }
                        onChange={(e) => {
                          if (e.target.checked) setSelectedRowIds(new Set(preview.ids));
                          else setSelectedRowIds(new Set());
                        }}
                        className="h-3.5 w-3.5 cursor-pointer accent-emerald-300"
                      />
                    </th>
                    {preview.headers.map((h, colIdx) => (
                      <th
                        key={`hd-${colIdx}`}
                        className={`whitespace-nowrap px-3 py-2.5 font-semibold ${
                          colIdx === 1 ? 'text-start' : 'text-center'
                        }`}
                      >
                        <div
                          className={`flex items-center gap-1.5 ${
                            colIdx === 1 ? 'justify-between' : 'justify-center'
                          }`}
                        >
                          <span>{h}</span>
                          <HeaderCopyButton
                            colKey={`col-${colIdx}`}
                            label={h}
                            copiedKey={smartCopy.copiedKey}
                            labels={copyUi}
                            onCopy={() =>
                              void smartCopy.copyColumn(
                                `col-${colIdx}`,
                                h,
                                preview.rows.map((r) => r[colIdx] ?? '')
                              )
                            }
                          />
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {preview.rows.map((vals, rowIdx) => {
                    const rowId = preview.ids[rowIdx];
                    const isSelected = selectedRowIds.has(rowId);
                    return (
                      <tr
                        key={`${rowId}-${rowIdx}`}
                        className={
                          isSelected
                            ? 'bg-emerald-500/12'
                            : rowIdx % 2 === 1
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
                              setSelectedRowIds((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(rowId);
                                else next.delete(rowId);
                                return next;
                              });
                            }}
                            className="h-3.5 w-3.5 cursor-pointer accent-emerald-600"
                          />
                        </td>
                        {vals.map((val, cIdx) => {
                          const isNumericLike =
                            typeof val === 'string' && /^0?\d{4,}$/.test(val.trim());
                          const isSourceCol = mode === 'merge' && includeSourceCol && cIdx === 1;
                          return (
                            <td
                              key={`c-${cIdx}`}
                              className={`whitespace-nowrap px-3 py-2 ${
                                cIdx === 0
                                  ? 'text-center font-mono-tabular text-[var(--text-secondary)]'
                                  : isSourceCol
                                  ? 'text-start font-semibold text-teal-700 dark:text-teal-300'
                                  : cIdx === 1
                                  ? 'text-start font-semibold text-[var(--text-primary)]'
                                  : isNumericLike
                                  ? 'text-center font-mono-tabular text-[var(--text-primary)]'
                                  : 'text-center text-[var(--text-secondary)]'
                              }`}
                            >
                              <CopyableCellContent
                                cellKey={`${rowId}-${cIdx}`}
                                value={val}
                                align={cIdx === 1 ? 'start' : 'center'}
                                copiedKey={smartCopy.copiedKey}
                                labels={copyUi}
                                onCopy={() => void smartCopy.copyCell(`${rowId}-${cIdx}`, val)}
                              />
                            </td>
                          );
                        })}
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
