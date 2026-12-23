import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Combine,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  Search,
  Sparkles,
  SplitSquareHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  ARABIC_NAME_SPLITTER_UI,
  type NameSplitterMode,
} from '../../i18n/arabicNameSplitterStrings.ts';
import { SMART_TABLE_COPY_UI } from '../../i18n/smartTableCopyStrings.ts';
import {
  exportSplitterTableXlsx,
  getSampleSplitterData,
  processMergeSheet,
  processSplitSheet,
} from '../../lib/arabicNameSplitterEngine.ts';
import { buildDelimitedFromRows } from '../../lib/duplicateComparatorEngine.ts';
import {
  detectColumns,
  parseDelimitedText,
  readSpreadsheetFile,
  type RawSheetData,
} from '../../lib/nationalIdSorterEngine.ts';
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

export function ArabicNameSplitterWorkbench() {
  const { lang } = useApp();
  const isRtl = lang === 'ar';
  const ui = ARABIC_NAME_SPLITTER_UI[lang] ?? ARABIC_NAME_SPLITTER_UI.en;
  const chrome = EXCEL_CHROME_LABELS[lang] ?? EXCEL_CHROME_LABELS.en;
  const copyUi = SMART_TABLE_COPY_UI[lang] ?? SMART_TABLE_COPY_UI.en;
  const smartCopy = useSmartTableCopy(copyUi);

  const [mode, setMode] = useState<NameSplitterMode>('split');
  const [inputTab, setInputTab] = useState<'upload' | 'paste'>('upload');
  const [sheets, setSheets] = useState<RawSheetData[]>([]);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [hasHeader, setHasHeader] = useState(true);
  const [nameCol, setNameCol] = useState(0);
  const [mergeCols, setMergeCols] = useState<number[]>([0]);
  const [sourceLabel, setSourceLabel] = useState<string | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Cleaning & Normalization toggles
  const [smartCompounds, setSmartCompounds] = useState(true);
  const [trimSpaces, setTrimSpaces] = useState(true);
  const [removeTashkeel, setRemoveTashkeel] = useState(true);
  const [stripSymbols, setStripSymbols] = useState(true);
  const [stripHonorifics, setStripHonorifics] = useState(true);
  const [normalizeHamza, setNormalizeHamza] = useState(false);
  const [normalizeTaMarbuta, setNormalizeTaMarbuta] = useState(false);
  const [normalizeYaa, setNormalizeYaa] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(() => new Set());
  const [copiedFull, setCopiedFull] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);

  const applySheets = useCallback(
    (nextSheets: RawSheetData[], label: string | null, defaultHeader = true) => {
      setSheets(nextSheets);
      setSheetIdx(0);
      setSourceLabel(label);
      setError(null);
      setHasHeader(defaultHeader);
      if (nextSheets[0] && nextSheets[0].rows.length > 0) {
        const det = detectColumns(nextSheets[0].rows, defaultHeader);
        setNameCol(det.nameCol);
        const colCount = Math.max(...nextSheets[0].rows.slice(0, 10).map((r) => r.length));
        setMergeCols(colCount >= 2 ? [det.nameCol] : [0]);
      }
    },
    []
  );

  useEffect(() => {
    const sample = getSampleSplitterData();
    applySheets([sample], sample.name, true);
  }, [applySheets]);

  useEffect(() => {
    setSelectedRowIds(new Set());
  }, [mode, sheets, sheetIdx, searchQuery]);

  const activeSheet = sheets[sheetIdx] ?? null;

  const colOptions = useMemo(() => {
    if (!activeSheet || activeSheet.rows.length === 0) return [];
    const maxCols = Math.max(...activeSheet.rows.slice(0, 12).map((r) => r.length));
    return Array.from({ length: maxCols }, (_, idx) => {
      const h = hasHeader ? (activeSheet.rows[0]?.[idx] ?? '').trim() : '';
      return {
        idx,
        label: h ? `${h} (${idx + 1})` : `${isRtl ? 'عمود' : 'Col'} ${idx + 1}`,
      };
    });
  }, [activeSheet, hasHeader, isRtl]);

  const normOpts = useMemo(
    () => ({
      smartCompounds,
      trimSpaces,
      removeTashkeel,
      stripSymbols,
      stripHonorifics,
      normalizeHamza,
      normalizeTaMarbuta,
      normalizeYaa,
    }),
    [
      smartCompounds,
      trimSpaces,
      removeTashkeel,
      stripSymbols,
      stripHonorifics,
      normalizeHamza,
      normalizeTaMarbuta,
      normalizeYaa,
    ]
  );

  const splitResult = useMemo(
    () => processSplitSheet(activeSheet, hasHeader, nameCol, normOpts),
    [activeSheet, hasHeader, nameCol, normOpts]
  );

  const mergeResult = useMemo(
    () => processMergeSheet(activeSheet, hasHeader, mergeCols, normOpts),
    [activeSheet, hasHeader, mergeCols, normOpts]
  );

  const filteredSplitRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return splitResult.rows;
    return splitResult.rows.filter(
      (r) =>
        r.original.toLowerCase().includes(q) ||
        r.normalized.toLowerCase().includes(q) ||
        r.first.toLowerCase().includes(q) ||
        r.father.toLowerCase().includes(q) ||
        r.grandfather.toLowerCase().includes(q) ||
        r.family.toLowerCase().includes(q)
    );
  }, [splitResult.rows, searchQuery]);

  const filteredMergeRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return mergeResult.rows;
    return mergeResult.rows.filter(
      (r) =>
        r.original.toLowerCase().includes(q) ||
        r.merged.toLowerCase().includes(q)
    );
  }, [mergeResult.rows, searchQuery]);

  const stats = mode === 'split' ? splitResult.stats : mergeResult.stats;
  const hasData = stats.total > 0;

  const handleFile = async (file: File) => {
    try {
      const parsed = await readSpreadsheetFile(file);
      if (parsed.length === 0) {
        setError(ui.importError);
        return;
      }
      applySheets(parsed, file.name, true);
    } catch {
      setError(ui.importError);
    }
  };

  const handleParsePaste = () => {
    const rows = parseDelimitedText(pasteText);
    if (rows.length === 0) return;
    const looksHeader =
      rows.length > 1 &&
      rows[0].some((c) => /اسم|الاسم|الطالب|الموظف|name|first|last/i.test(c));
    applySheets(
      [{ name: isRtl ? 'بيانات ملصقة' : 'Pasted Names', rows }],
      isRtl ? 'لصق مباشر' : 'Pasted Data',
      looksHeader
    );
  };

  const handleLoadSample = () => {
    const sample = getSampleSplitterData();
    applySheets([sample], sample.name, true);
    setSearchQuery('');
  };

  const handleClear = () => {
    setSheets([]);
    setSourceLabel(null);
    setPasteText('');
    setSearchQuery('');
    setError(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const toggleMergeColumn = (colIdx: number) => {
    setMergeCols((prev) => {
      if (prev.includes(colIdx)) {
        if (prev.length === 1) return prev;
        return prev.filter((x) => x !== colIdx);
      }
      return [...prev, colIdx];
    });
  };

  const getFlatExportData = (): {
    headers: string[];
    rows: (string | number)[][];
    ids: string[];
  } => {
    if (mode === 'split') {
      const headers = [
        ui.colIndex,
        ui.colOriginal,
        ui.colFirst,
        ui.colFather,
        ui.colGrandfather,
        ui.colFamily,
        ui.colNormalized,
        ...splitResult.extraHeaders,
      ];
      const rows = filteredSplitRows.map((r, i) => [
        i + 1,
        r.original.trim(),
        r.first,
        r.father,
        r.grandfather,
        r.family,
        r.normalized,
        ...r.extraCols,
      ]);
      return { headers, rows, ids: filteredSplitRows.map((r) => r.id) };
    }
    const headers = [
      ui.colIndex,
      ui.colOriginal,
      ui.colMerged,
      ...mergeResult.extraHeaders,
    ];
    const rows = filteredMergeRows.map((r, i) => [
      i + 1,
      r.original,
      r.merged,
      ...r.extraCols,
    ]);
    return { headers, rows, ids: filteredMergeRows.map((r) => r.id) };
  };

  const handleExportExcel = async () => {
    const { headers, rows } = getFlatExportData();
    if (rows.length === 0 || isExporting) return;
    setIsExporting(true);
    try {
      const sheetName = mode === 'split' ? ui.sheetNameSplit : ui.sheetNameMerge;
      const blob = await exportSplitterTableXlsx({ sheetName, headers, rows, isRtl });
      downloadBlob(
        blob,
        mode === 'split'
          ? isRtl
            ? 'الأسماء-المقسمة.xlsx'
            : 'split-arabic-names.xlsx'
          : isRtl
          ? 'الأسماء-الموحدة.xlsx'
          : 'merged-clean-arabic-names.xlsx'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportCsv = () => {
    const { headers, rows } = getFlatExportData();
    if (rows.length === 0) return;
    const csv = buildDelimitedFromRows(headers, rows, ',');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(
      blob,
      mode === 'split' ? 'split-arabic-names.csv' : 'merged-clean-arabic-names.csv'
    );
  };

  const handleCopyFull = async () => {
    const { headers, rows } = getFlatExportData();
    if (rows.length === 0) return;
    const tsv = buildDelimitedFromRows(headers, rows, '\t');
    try {
      await navigator.clipboard.writeText(tsv);
      setCopiedFull(true);
      setTimeout(() => setCopiedFull(false), 1800);
    } catch {
      // Clipboard ignored silently
    }
  };

  const { headers: activeHeaders, rows: activeRows, ids: activeIds } = getFlatExportData();

  const allArabicUnified = normalizeHamza && normalizeTaMarbuta && normalizeYaa;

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
              onClick={() => {
                setInputTab('upload');
                setTimeout(() => fileRef.current?.click(), 0);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50"
            >
              <Upload className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>{chrome.uploadFile}</span>
            </button>
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:text-emerald-300"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{ui.loadSample}</span>
            </button>
            {sheets.length > 0 && (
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
              disabled={activeRows.length === 0}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50 disabled:opacity-45"
            >
              {copiedFull ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">{copiedFull ? ui.copiedMsg : ui.copyTable}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={activeRows.length === 0}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50 disabled:opacity-45"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{ui.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportExcel()}
              disabled={activeRows.length === 0 || isExporting}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isExporting ? ui.exportingMsg : ui.exportExcel}</span>
            </button>
          </>
        }
      />

      {/* Smart Split View: Controls Rail + Results Table */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-4 xl:sticky xl:top-[72px] xl:max-h-[calc(100vh-5.5rem)] xl:overflow-y-auto xl:pe-1">
          {/* Quick Feature Shortcuts */}
          <QuickShortcutsStrip label={chrome.quickLabel}>
            <QuickShortcutButton
              active={mode === 'split'}
              onClick={() => setMode('split')}
            >
              <SplitSquareHorizontal className="h-3 w-3" />
              <span>{chrome.splitMode}</span>
            </QuickShortcutButton>
            <QuickShortcutButton
              active={mode === 'merge'}
              onClick={() => setMode('merge')}
            >
              <Combine className="h-3 w-3" />
              <span>{chrome.mergeMode}</span>
            </QuickShortcutButton>
            <QuickShortcutButton
              active={smartCompounds}
              tone="emerald"
              onClick={() => setSmartCompounds((v) => !v)}
            >
              <span>{chrome.protectCompounds}</span>
            </QuickShortcutButton>
            <QuickShortcutButton
              active={stripHonorifics}
              tone="amber"
              onClick={() => setStripHonorifics((v) => !v)}
            >
              <span>{chrome.stripHonorifics}</span>
            </QuickShortcutButton>
            <QuickShortcutButton
              active={allArabicUnified}
              tone="sky"
              onClick={() => {
                const next = !allArabicUnified;
                setNormalizeHamza(next);
                setNormalizeTaMarbuta(next);
                setNormalizeYaa(next);
              }}
            >
              <span>{chrome.unifyArabicLetters}</span>
            </QuickShortcutButton>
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
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${mode === 'split' ? 'bg-[var(--btn-primary)] text-white' : 'bg-[var(--bg-page)] text-[var(--accent-text)]'}`}>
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
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${mode === 'merge' ? 'bg-[var(--btn-primary)] text-white' : 'bg-[var(--bg-page)] text-[var(--accent-text)]'}`}>
            <Combine className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[var(--text-primary)]">{ui.modeMerge}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-secondary)]">{ui.modeMergeHint}</p>
          </div>
        </button>
      </div>

      {/* Input Panel */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
            <button
              type="button"
              onClick={() => setInputTab('upload')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                inputTab === 'upload'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>{ui.tabUpload}</span>
            </button>
            <button
              type="button"
              onClick={() => setInputTab('paste')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                inputTab === 'paste'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              <span>{ui.tabPaste}</span>
            </button>
          </div>
          {sourceLabel && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
              <Database className="h-3.5 w-3.5 text-emerald-500" />
              <span className="max-w-[240px] truncate">{sourceLabel}</span>
            </span>
          )}
        </div>

        {inputTab === 'upload' ? (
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
            className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
              dragging
                ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/35'
                : 'border-[var(--border-subtle)] bg-[var(--bg-page)]/60 hover:border-[var(--btn-primary)]/45'
            }`}
          >
            <Upload className="mb-1.5 h-6 w-6 text-[var(--accent-text)]" />
            <p className="text-xs font-medium text-[var(--text-primary)]">{ui.dropHint}</p>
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
              className="mt-2.5 cursor-pointer rounded-xl bg-[var(--btn-primary)] px-4 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            >
              {ui.chooseFile}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={ui.pastePlaceholder}
              rows={5}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--btn-primary)] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleParsePaste}
              disabled={!pasteText.trim()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--btn-primary)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              <span>{ui.parsePasteBtn}</span>
            </button>
          </div>
        )}

        {error && (
          <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}

        {activeSheet && colOptions.length > 0 && (
          <div className="mt-4 space-y-3 border-t border-[var(--border-subtle)] pt-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {sheets.length > 1 && (
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-[var(--text-secondary)]">{ui.sheetLabel}</span>
                  <select
                    value={sheetIdx}
                    onChange={(e) => {
                      const idx = Number(e.target.value);
                      setSheetIdx(idx);
                      const det = detectColumns(sheets[idx].rows, hasHeader);
                      setNameCol(det.nameCol);
                      setMergeCols([det.nameCol]);
                    }}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                  >
                    {sheets.map((s, idx) => (
                      <option key={`${s.name}-${idx}`} value={idx}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {mode === 'split' && (
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-[var(--text-secondary)]">{ui.nameColLabel}</span>
                  <select
                    value={nameCol}
                    onChange={(e) => setNameCol(Number(e.target.value))}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                  >
                    {colOptions.map((c) => (
                      <option key={c.idx} value={c.idx}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="flex cursor-pointer items-center gap-2 self-end rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={hasHeader}
                  onChange={(e) => setHasHeader(e.target.checked)}
                  className="h-4 w-4 accent-[var(--btn-primary)]"
                />
                <span>{ui.hasHeaderLabel}</span>
              </label>
            </div>

            {mode === 'merge' && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[var(--text-primary)]">{ui.mergeColsLabel}</p>
                <p className="text-[11px] text-[var(--text-secondary)]">{ui.mergeColsHint}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {colOptions.map((c) => {
                    const orderIdx = mergeCols.indexOf(c.idx);
                    const checked = orderIdx >= 0;
                    return (
                      <button
                        key={`mc-${c.idx}`}
                        type="button"
                        onClick={() => toggleMergeColumn(c.idx)}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          checked
                            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {checked && (
                          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[var(--btn-primary)] text-[10px] text-white">
                            {orderIdx + 1}
                          </span>
                        )}
                        <span>{c.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cleaning & Normalization Options */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <h3 className="mb-2.5 text-xs font-bold text-[var(--text-primary)]">{ui.optionsTitle}</h3>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {[
            { checked: smartCompounds, set: setSmartCompounds, label: ui.smartCompoundsLabel, span: 'sm:col-span-2' },
            { checked: stripHonorifics, set: setStripHonorifics, label: ui.stripHonorificsLabel, span: 'sm:col-span-2' },
            { checked: trimSpaces, set: setTrimSpaces, label: ui.trimSpacesLabel, span: '' },
            { checked: removeTashkeel, set: setRemoveTashkeel, label: ui.removeTashkeelLabel, span: '' },
            { checked: stripSymbols, set: setStripSymbols, label: ui.stripSymbolsLabel, span: '' },
            { checked: normalizeHamza, set: setNormalizeHamza, label: ui.normalizeHamzaLabel, span: '' },
            { checked: normalizeTaMarbuta, set: setNormalizeTaMarbuta, label: ui.normalizeTaMarbutaLabel, span: '' },
            { checked: normalizeYaa, set: setNormalizeYaa, label: ui.normalizeYaaLabel, span: '' },
          ].map((opt) => (
            <label
              key={opt.label}
              className={`flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)]/60 px-2.5 py-2 text-[11px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/40 ${opt.span}`}
            >
              <input
                type="checkbox"
                checked={opt.checked}
                onChange={(e) => opt.set(e.target.checked)}
                className="h-3.5 w-3.5 shrink-0 accent-[var(--btn-primary)]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>
        </div>

        {/* Right/End Live Stats & Preview Table */}
        <div className="min-w-0 space-y-4 xl:col-span-8">
      {/* Stats */}
      {hasData && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: ui.statsTotal, value: stats.total, tone: 'text-[var(--text-primary)]' },
            { label: ui.statsCompoundsDetected, value: stats.compounds, tone: 'text-fuchsia-600 dark:text-fuchsia-400' },
            { label: ui.statsHonorificsRemoved, value: stats.honorifics, tone: 'text-amber-600 dark:text-amber-400' },
            { label: ui.statsCleaned, value: stats.cleaned, tone: 'text-emerald-600 dark:text-emerald-400' },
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
      )}

      {/* Results & Export Table */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {hasData && (
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)] ltr:left-3 rtl:right-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={ui.searchPlaceholder}
                className="w-56 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--btn-primary)] focus:outline-none sm:w-64 ltr:pl-8 ltr:pr-3 rtl:pl-3 rtl:pr-8"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportExcel()}
              disabled={activeRows.length === 0 || isExporting}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isExporting ? ui.exportingMsg : ui.exportExcel}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={activeRows.length === 0}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50 disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>{ui.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyFull()}
              disabled={activeRows.length === 0}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50 disabled:opacity-50"
            >
              {copiedFull ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedFull ? ui.copiedMsg : ui.copyTable}</span>
            </button>
          </div>
        </div>

        {!hasData ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)]/50 px-6 py-12 text-center">
            <SplitSquareHorizontal className="mx-auto mb-3 h-9 w-9 text-[var(--text-secondary)]/60" />
            <p className="text-sm text-[var(--text-secondary)]">{ui.emptyState}</p>
            <button
              type="button"
              onClick={handleLoadSample}
              className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--btn-primary)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{ui.loadSample}</span>
            </button>
          </div>
        ) : activeRows.length === 0 ? (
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
                activeRows.forEach((vals, idx) => {
                  if (selectedRowIds.has(activeIds[idx])) selected.push(vals);
                });
                void smartCopy.copySelectedRows(activeHeaders, selected);
              }}
              onClear={() => setSelectedRowIds(new Set())}
            />
            <div className="max-h-[calc(100vh-19rem)] min-h-[380px] overflow-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-purple-700 text-white">
                  <tr>
                    <th className="w-10 px-2.5 py-2.5 text-center">
                      <input
                        type="checkbox"
                        aria-label={copyUi.selectAllTitle}
                        title={copyUi.selectAllTitle}
                        checked={
                          activeIds.length > 0 &&
                          activeIds.every((id) => selectedRowIds.has(id))
                        }
                        onChange={(e) => {
                          if (e.target.checked) setSelectedRowIds(new Set(activeIds));
                          else setSelectedRowIds(new Set());
                        }}
                        className="h-3.5 w-3.5 cursor-pointer accent-emerald-400"
                      />
                    </th>
                    {activeHeaders.map((h, colIdx) => (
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
                                activeRows.map((r) => r[colIdx] ?? '')
                              )
                            }
                          />
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {activeRows.map((vals, rowIdx) => {
                    const rowId = activeIds[rowIdx];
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
                          const isPrimaryCol =
                            mode === 'split' ? cIdx >= 2 && cIdx <= 5 : cIdx === 2;
                          return (
                            <td
                              key={`c-${cIdx}`}
                              className={`whitespace-nowrap px-3 py-2 ${
                                cIdx === 0
                                  ? 'text-center font-mono-tabular text-[var(--text-secondary)]'
                                  : cIdx === 1
                                  ? 'text-start text-[var(--text-secondary)]'
                                  : isPrimaryCol
                                  ? 'text-center font-semibold text-[var(--text-primary)]'
                                  : 'text-center text-[var(--text-secondary)] font-mono-tabular'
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
