import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  ClipboardPaste,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  NATIONAL_ID_SORTER_UI,
  type SortMode,
} from '../../i18n/nationalIdSorterStrings.ts';
import {
  buildDelimitedExport,
  detectColumns,
  enrichAndSortRecords,
  exportSortedToXlsx,
  getSampleRecords,
  parseDelimitedText,
  readSpreadsheetFile,
  type PersonRecord,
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

const SORT_MODE_LIST: SortMode[] = [
  'name-asc',
  'name-desc',
  'id-asc',
  'id-desc',
  'age-young-old',
  'age-old-young',
  'gender-male-first',
  'gender-female-first',
  'governorate',
];

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function NameIdSorterWorkbench() {
  const { lang } = useApp();
  const isRtl = lang === 'ar';
  const ui = NATIONAL_ID_SORTER_UI[lang] ?? NATIONAL_ID_SORTER_UI.en;
  const chrome = EXCEL_CHROME_LABELS[lang] ?? EXCEL_CHROME_LABELS.en;

  const [inputTab, setInputTab] = useState<'upload' | 'paste'>('upload');
  const [sheets, setSheets] = useState<RawSheetData[]>([]);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [hasHeader, setHasHeader] = useState(true);
  const [nameCol, setNameCol] = useState(0);
  const [idCol, setIdCol] = useState(1);
  const [pasteText, setPasteText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const [sortMode, setSortMode] = useState<SortMode>('name-asc');
  const [ignoreAl, setIgnoreAl] = useState(true);
  const [normalizeHamza, setNormalizeHamza] = useState(true);
  const [normalizeTaMarbuta, setNormalizeTaMarbuta] = useState(true);
  const [trimSpaces, setTrimSpaces] = useState(true);
  const [autoRenumber, setAutoRenumber] = useState(true);
  const [includeExtracted, setIncludeExtracted] = useState(true);

  const [viewMode, setViewMode] = useState<'after' | 'before'>('after');
  const [filterMode, setFilterMode] = useState<'all' | 'issues'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(() => new Set());
  const copyUi = SMART_TABLE_COPY_UI[lang] ?? SMART_TABLE_COPY_UI.en;
  const smartCopy = useSmartTableCopy(copyUi);

  useEffect(() => {
    setSelectedRowIds(new Set());
  }, [sheets, activeSheetIdx, viewMode, filterMode, sortMode]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const applySheetData = useCallback(
    (nextSheets: RawSheetData[], sourceLabel: string | null, defaultHeader = true) => {
      setSheets(nextSheets);
      setActiveSheetIdx(0);
      setFileName(sourceLabel);
      setImportError(null);
      if (nextSheets[0] && nextSheets[0].rows.length > 0) {
        const detected = detectColumns(nextSheets[0].rows, defaultHeader);
        setHasHeader(defaultHeader);
        setNameCol(detected.nameCol);
        setIdCol(detected.idCol);
      }
    },
    []
  );

  // Load realistic sample data on first visit so the workspace is immediately useful
  useEffect(() => {
    const sample = getSampleRecords();
    applySheetData([sample], sample.name, true);
  }, [applySheetData]);

  const activeSheet = sheets[activeSheetIdx] ?? null;

  const columnOptions = useMemo(() => {
    if (!activeSheet || activeSheet.rows.length === 0) return [];
    const maxCols = Math.max(...activeSheet.rows.slice(0, 12).map((r) => r.length));
    return Array.from({ length: maxCols }, (_, idx) => {
      const headerCell = hasHeader ? (activeSheet.rows[0]?.[idx] ?? '').trim() : '';
      const fallback = `${isRtl ? 'عمود' : 'Col'} ${idx + 1}`;
      return {
        idx,
        label: headerCell ? `${headerCell} (${idx + 1})` : fallback,
        rawHeader: headerCell || fallback,
      };
    });
  }, [activeSheet, hasHeader, isRtl]);

  const { records, extraHeaders } = useMemo<{
    records: PersonRecord[];
    extraHeaders: string[];
  }>(() => {
    if (!activeSheet || activeSheet.rows.length === 0) {
      return { records: [], extraHeaders: [] };
    }
    const maxCols = Math.max(...activeSheet.rows.slice(0, 12).map((r) => r.length));
    const extraIndices: number[] = [];
    for (let c = 0; c < maxCols; c++) {
      if (c !== nameCol && c !== idCol) extraIndices.push(c);
    }
    const headerRow = hasHeader ? activeSheet.rows[0] ?? [] : [];
    const headers = extraIndices.map(
      (c) => (headerRow[c] ?? '').trim() || `${isRtl ? 'عمود' : 'Col'} ${c + 1}`
    );

    const dataRows = hasHeader ? activeSheet.rows.slice(1) : activeSheet.rows;
    const mapped: PersonRecord[] = dataRows
      .filter((row) => {
        const n = (row[nameCol] ?? '').trim();
        const idVal = (row[idCol] ?? '').trim();
        return n.length > 0 || idVal.length > 0;
      })
      .map((row, idx) => ({
        id: `row-${idx}`,
        originalIndex: idx,
        name: row[nameCol] ?? '',
        nationalId: row[idCol] ?? '',
        extraCols: extraIndices.map((c) => row[c] ?? ''),
      }));

    return { records: mapped, extraHeaders: headers };
  }, [activeSheet, hasHeader, nameCol, idCol, isRtl]);

  const { original, sorted, stats } = useMemo(
    () =>
      enrichAndSortRecords(
        records,
        sortMode,
        { ignoreAl, normalizeHamza, normalizeTaMarbuta },
        trimSpaces
      ),
    [records, sortMode, ignoreAl, normalizeHamza, normalizeTaMarbuta, trimSpaces]
  );

  const displayedRows = useMemo(() => {
    const base = viewMode === 'after' ? sorted : original;
    const q = searchQuery.trim().toLowerCase();
    return base.filter((row) => {
      if (filterMode === 'issues' && !row.isDuplicate && row.parsed.status === 'valid') {
        return false;
      }
      if (!q) return true;
      const gov = isRtl ? row.parsed.governorateAr : row.parsed.governorateEn;
      return (
        row.displayName.toLowerCase().includes(q) ||
        row.parsed.cleaned.includes(q) ||
        row.nationalId.toLowerCase().includes(q) ||
        gov.toLowerCase().includes(q)
      );
    });
  }, [viewMode, sorted, original, filterMode, searchQuery, isRtl]);

  const handleFile = async (file: File) => {
    try {
      setImportError(null);
      const parsedSheets = await readSpreadsheetFile(file);
      if (parsedSheets.length === 0) {
        setImportError(ui.importError);
        return;
      }
      applySheetData(parsedSheets, file.name, true);
    } catch {
      setImportError(ui.importError);
    }
  };

  const handleSheetChange = (idx: number) => {
    setActiveSheetIdx(idx);
    const sheet = sheets[idx];
    if (sheet && sheet.rows.length > 0) {
      const detected = detectColumns(sheet.rows, hasHeader);
      setNameCol(detected.nameCol);
      setIdCol(detected.idCol);
    }
  };

  const handleToggleHeader = (checked: boolean) => {
    setHasHeader(checked);
    if (activeSheet && activeSheet.rows.length > 0) {
      const detected = detectColumns(activeSheet.rows, checked);
      setNameCol(detected.nameCol);
      setIdCol(detected.idCol);
    }
  };

  const handleParsePaste = () => {
    const rows = parseDelimitedText(pasteText);
    if (rows.length === 0) return;
    const firstRow = rows[0] ?? [];
    const looksLikeHeader = firstRow.some((cell) =>
      /اسم|الاسم|قومي|رقم|هوية|name|national|\bid\b/i.test(cell)
    );
    applySheetData([{ name: isRtl ? 'بيانات ملصقة' : 'Pasted List', rows }], isRtl ? 'لصق مباشر' : 'Pasted Data', looksLikeHeader);
    setViewMode('after');
  };

  const handleLoadSample = () => {
    const sample = getSampleRecords();
    applySheetData([sample], sample.name, true);
    setFilterMode('all');
    setSearchQuery('');
    setViewMode('after');
  };

  const handleClear = () => {
    setSheets([]);
    setFileName(null);
    setPasteText('');
    setSearchQuery('');
    setFilterMode('all');
    setImportError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const exportHeaders = useMemo(
    () => ({
      index: ui.colIndex,
      name: ui.colName,
      nationalId: ui.colNationalId,
      gender: ui.colGender,
      birthDate: ui.colBirthDate,
      age: ui.colAge,
      governorate: ui.colGovernorate,
      status: ui.colStatus,
      maleLabel: ui.genderMale,
      femaleLabel: ui.genderFemale,
      validLabel: ui.statusValid,
      duplicateLabel: ui.statusDuplicate,
      incompleteLabel: ui.statusIncomplete,
      invalidDateLabel: ui.statusInvalidDate,
    }),
    [ui]
  );

  const handleExportExcel = async () => {
    if (sorted.length === 0 || isExporting) return;
    setIsExporting(true);
    try {
      const blob = await exportSortedToXlsx({
        rows: sorted,
        extraHeaders,
        autoRenumber,
        includeExtracted,
        isRtl,
        headers: exportHeaders,
      });
      triggerBlobDownload(blob, isRtl ? 'قائمة-الأسماء-المرتبة.xlsx' : 'sorted-names-national-id.xlsx');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportCsv = () => {
    if (sorted.length === 0) return;
    const csv = buildDelimitedExport({
      rows: sorted,
      extraHeaders,
      autoRenumber,
      includeExtracted,
      isRtl,
      delim: ',',
      headers: exportHeaders,
    });
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    triggerBlobDownload(blob, isRtl ? 'قائمة-الأسماء-المرتبة.csv' : 'sorted-names-national-id.csv');
  };

  const handleCopyTable = async () => {
    if (sorted.length === 0) return;
    const tsv = buildDelimitedExport({
      rows: sorted,
      extraHeaders,
      autoRenumber,
      includeExtracted,
      isRtl,
      delim: '\t',
      headers: exportHeaders,
    });
    try {
      await navigator.clipboard.writeText(tsv);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API fallback ignored silently
    }
  };

  const hasIssues = stats.duplicates > 0 || stats.invalid > 0;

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
                setTimeout(() => fileInputRef.current?.click(), 0);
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
            {records.length > 0 && (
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
              onClick={() => void handleCopyTable()}
              disabled={sorted.length === 0}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50 disabled:cursor-not-allowed disabled:opacity-45"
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
              disabled={sorted.length === 0}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{ui.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportExcel()}
              disabled={sorted.length === 0 || isExporting}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isExporting ? ui.exportingMsg : ui.exportExcel}</span>
            </button>
          </>
        }
      />

      {/* Smart Split View: Controls Rail + Live Results Table */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
        {/* Left/Start Sticky Controls & Input Rail */}
        <div className="space-y-4 xl:col-span-4 xl:sticky xl:top-[72px] xl:max-h-[calc(100vh-5.5rem)] xl:overflow-y-auto xl:pe-1">
          {/* Quick Feature Shortcuts directly above input */}
          <QuickShortcutsStrip label={chrome.quickLabel}>
            <QuickShortcutButton
              active={sortMode === 'name-asc'}
              onClick={() => setSortMode('name-asc')}
            >
              <ArrowUpDown className="h-3 w-3" />
              <span>{chrome.sorterSmartAZ}</span>
            </QuickShortcutButton>
            <QuickShortcutButton
              active={includeExtracted}
              tone="emerald"
              onClick={() => setIncludeExtracted((v) => !v)}
            >
              <span>{chrome.sorterExtractId}</span>
            </QuickShortcutButton>
            <QuickShortcutButton
              active={ignoreAl}
              onClick={() => setIgnoreAl((v) => !v)}
            >
              <span>{chrome.sorterIgnoreAl}</span>
            </QuickShortcutButton>
            <QuickShortcutButton
              active={normalizeHamza}
              onClick={() => setNormalizeHamza((v) => !v)}
            >
              <span>{chrome.sorterNormHamza}</span>
            </QuickShortcutButton>
            {hasIssues && (
              <QuickShortcutButton
                active={filterMode === 'issues'}
                tone="amber"
                onClick={() => setFilterMode(filterMode === 'issues' ? 'all' : 'issues')}
              >
                <AlertTriangle className="h-3 w-3" />
                <span>{chrome.sorterIssuesOnly}</span>
              </QuickShortcutButton>
            )}
          </QuickShortcutsStrip>

      {/* Input Panel (Upload / Direct Paste) */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
            <button
              type="button"
              onClick={() => setInputTab('upload')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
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
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                inputTab === 'paste'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              <span>{ui.tabPaste}</span>
            </button>
          </div>
          {fileName && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
              <Database className="h-3.5 w-3.5 text-emerald-500" />
              <span className="max-w-[220px] truncate">{fileName}</span>
            </span>
          )}
        </div>

        {inputTab === 'upload' ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFile(file);
            }}
            className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition-colors ${
              isDragging
                ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
                : 'border-[var(--border-subtle)] bg-[var(--bg-page)]/60 hover:border-[var(--btn-primary)]/50'
            }`}
          >
            <Upload className="mb-2 h-7 w-7 text-[var(--accent-text)]" />
            <p className="text-sm font-medium text-[var(--text-primary)]">{ui.dropHint}</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.csv,.tsv,.txt"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 cursor-pointer rounded-xl bg-[var(--btn-primary)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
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
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--btn-primary)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              <span>{ui.parsePasteBtn}</span>
            </button>
          </div>
        )}

        {importError && (
          <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
            {importError}
          </p>
        )}

        {/* Column Mapping & Sheet Selector */}
        {activeSheet && columnOptions.length > 0 && (
          <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-2">
            {sheets.length > 1 && (
              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="font-semibold text-[var(--text-secondary)]">{ui.sheetLabel}</span>
                <select
                  value={activeSheetIdx}
                  onChange={(e) => handleSheetChange(Number(e.target.value))}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                >
                  {sheets.map((s, idx) => (
                    <option key={`${s.name}-${idx}`} value={idx}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">{ui.nameColLabel}</span>
              <select
                value={nameCol}
                onChange={(e) => setNameCol(Number(e.target.value))}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
              >
                {columnOptions.map((c) => (
                  <option key={`n-${c.idx}`} value={c.idx}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">{ui.idColLabel}</span>
              <select
                value={idCol}
                onChange={(e) => setIdCol(Number(e.target.value))}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
              >
                {columnOptions.map((c) => (
                  <option key={`i-${c.idx}`} value={c.idx}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] sm:col-span-2">
              <input
                type="checkbox"
                checked={hasHeader}
                onChange={(e) => handleToggleHeader(e.target.checked)}
                className="h-4 w-4 accent-[var(--btn-primary)]"
              />
              <span>{ui.hasHeaderLabel}</span>
            </label>
          </div>
        )}
      </div>

      {/* Controls Stack: Smart Sorting + Arabic Rules + Cleaning */}
      <div className="space-y-3">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
          <div className="mb-2.5 flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
            <ArrowUpDown className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{ui.sortOptionsTitle}</span>
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {SORT_MODE_LIST.map((mode) => {
              const active = sortMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSortMode(mode)}
                  className={`cursor-pointer rounded-lg border px-2.5 py-2 text-start text-[11px] font-semibold transition-colors ${
                    active
                      ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-page)]/60 text-[var(--text-secondary)] hover:border-[var(--btn-primary)]/40 hover:text-[var(--text-primary)]'
                  } ${mode === 'governorate' ? 'sm:col-span-2' : ''}`}
                >
                  {ui.sortModes[mode]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
          <h3 className="mb-2.5 text-xs font-bold text-[var(--text-primary)]">{ui.arabicNormTitle}</h3>
          <div className="space-y-1.5">
            {[
              { checked: ignoreAl, set: setIgnoreAl, label: ui.ignoreAlLabel },
              { checked: normalizeHamza, set: setNormalizeHamza, label: ui.normalizeHamzaLabel },
              { checked: normalizeTaMarbuta, set: setNormalizeTaMarbuta, label: ui.normalizeTaMarbutaLabel },
            ].map((item) => (
              <label
                key={item.label}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)]/60 px-2.5 py-2 text-[11px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/40"
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.set(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--btn-primary)]"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
          <h3 className="mb-2.5 text-xs font-bold text-[var(--text-primary)]">{ui.cleanOptionsTitle}</h3>
          <div className="space-y-1.5">
            {[
              { checked: trimSpaces, set: setTrimSpaces, label: ui.trimSpacesLabel },
              { checked: autoRenumber, set: setAutoRenumber, label: ui.autoRenumberLabel },
              { checked: includeExtracted, set: setIncludeExtracted, label: ui.includeExtractedLabel },
            ].map((item) => (
              <label
                key={item.label}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)]/60 px-2.5 py-2 text-[11px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/40"
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.set(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--btn-primary)]"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
        </div>

        {/* Right/End Live Stats & Preview Table */}
        <div className="min-w-0 space-y-4 xl:col-span-8">
      {/* Live Stats & Alert Banner */}
      {records.length > 0 && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { label: ui.statsTotal, value: stats.total, tone: 'text-[var(--text-primary)]' },
              { label: ui.statsMales, value: stats.males, tone: 'text-sky-600 dark:text-sky-400' },
              { label: ui.statsFemales, value: stats.females, tone: 'text-fuchsia-600 dark:text-fuchsia-400' },
              {
                label: ui.statsDuplicates,
                value: stats.duplicates,
                tone: stats.duplicates > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400',
              },
              {
                label: ui.statsInvalid,
                value: stats.invalid,
                tone: stats.invalid > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400',
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
              >
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">{stat.label}</p>
                <p className={`mt-1 text-2xl font-bold font-mono-tabular ${stat.tone}`}>{stat.value}</p>
              </div>
            ))}
          </div>

          {hasIssues && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{ui.alertBanner(stats.duplicates, stats.invalid)}</span>
              </div>
              <button
                type="button"
                onClick={() => setFilterMode(filterMode === 'issues' ? 'all' : 'issues')}
                className="cursor-pointer rounded-lg border border-amber-500/40 bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-bold text-amber-700 transition-colors hover:bg-amber-500/15 dark:text-amber-300"
              >
                {filterMode === 'issues' ? ui.filterAll : ui.filterIssues}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Preview & Export Table */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
              <button
                type="button"
                onClick={() => setViewMode('after')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === 'after'
                    ? 'bg-[var(--btn-primary)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {ui.viewAfter}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('before')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === 'before'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {ui.viewBefore}
              </button>
            </div>

            {records.length > 0 && (
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)] ltr:left-3 rtl:right-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={ui.searchPlaceholder}
                  className="w-52 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--btn-primary)] focus:outline-none sm:w-64 ltr:pl-8 ltr:pr-3 rtl:pl-3 rtl:pr-8"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportExcel()}
              disabled={sorted.length === 0 || isExporting}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isExporting ? ui.exportingMsg : ui.exportExcel}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={sorted.length === 0}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>{ui.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyTable()}
              disabled={sorted.length === 0}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? ui.copiedMsg : ui.copyTable}</span>
            </button>
          </div>
        </div>

        {records.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)]/50 px-6 py-12 text-center">
            <FileSpreadsheet className="mx-auto mb-3 h-9 w-9 text-[var(--text-secondary)]/60" />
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
                const headers: string[] = [];
                if (autoRenumber) headers.push(ui.colIndex);
                headers.push(ui.colName, ui.colNationalId);
                if (includeExtracted) {
                  headers.push(ui.colGender, ui.colBirthDate, ui.colAge, ui.colGovernorate, ui.colStatus);
                }
                headers.push(...extraHeaders);

                const rowsToCopy: (string | number)[][] = [];
                displayedRows.forEach((r, idx) => {
                  if (!selectedRowIds.has(r.id)) return;
                  const statusLabel = r.isDuplicate
                    ? ui.statusDuplicate
                    : r.parsed.status === 'incomplete'
                    ? ui.statusIncomplete
                    : r.parsed.status === 'invalid-date'
                    ? ui.statusInvalidDate
                    : ui.statusValid;
                  const genderLabel =
                    r.parsed.gender === 'male'
                      ? ui.genderMale
                      : r.parsed.gender === 'female'
                      ? ui.genderFemale
                      : '—';
                  const vals: (string | number)[] = [];
                  if (autoRenumber) vals.push(idx + 1);
                  vals.push(r.displayName || '', r.parsed.cleaned || r.nationalId || '');
                  if (includeExtracted) {
                    vals.push(
                      genderLabel,
                      r.parsed.birthDateIso ?? '—',
                      r.parsed.ageYears ?? '—',
                      isRtl ? r.parsed.governorateAr : r.parsed.governorateEn,
                      statusLabel
                    );
                  }
                  vals.push(...r.extraCols);
                  rowsToCopy.push(vals);
                });
                void smartCopy.copySelectedRows(headers, rowsToCopy);
              }}
              onClear={() => setSelectedRowIds(new Set())}
            />
            <div className="max-h-[calc(100vh-19rem)] min-h-[380px] overflow-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-violet-700 text-white">
                  <tr>
                    <th className="w-10 px-2.5 py-2.5 text-center">
                      <input
                        type="checkbox"
                        aria-label={copyUi.selectAllTitle}
                        title={copyUi.selectAllTitle}
                        checked={
                          displayedRows.length > 0 &&
                          displayedRows.every((r) => selectedRowIds.has(r.id))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedRowIds(new Set(displayedRows.map((r) => r.id)));
                          } else {
                            setSelectedRowIds(new Set());
                          }
                        }}
                        className="h-3.5 w-3.5 cursor-pointer accent-emerald-400"
                      />
                    </th>
                    {autoRenumber && (
                      <th className="whitespace-nowrap px-3 py-2.5 text-center font-semibold">
                        <div className="flex items-center justify-center gap-1.5">
                          <span>{ui.colIndex}</span>
                          <HeaderCopyButton
                            colKey="index"
                            label={ui.colIndex}
                            copiedKey={smartCopy.copiedKey}
                            labels={copyUi}
                            onCopy={() =>
                              void smartCopy.copyColumn(
                                'index',
                                ui.colIndex,
                                displayedRows.map((_, i) => i + 1)
                              )
                            }
                          />
                        </div>
                      </th>
                    )}
                    <th className="whitespace-nowrap px-3 py-2.5 text-start font-semibold">
                      <div className="flex items-center justify-between gap-1.5">
                        <span>{ui.colName}</span>
                        <HeaderCopyButton
                          colKey="name"
                          label={ui.colName}
                          copiedKey={smartCopy.copiedKey}
                          labels={copyUi}
                          onCopy={() =>
                            void smartCopy.copyColumn(
                              'name',
                              ui.colName,
                              displayedRows.map((r) => r.displayName || '')
                            )
                          }
                        />
                      </div>
                    </th>
                    <th className="whitespace-nowrap px-3 py-2.5 text-center font-semibold">
                      <div className="flex items-center justify-center gap-1.5">
                        <span>{ui.colNationalId}</span>
                        <HeaderCopyButton
                          colKey="nationalId"
                          label={ui.colNationalId}
                          copiedKey={smartCopy.copiedKey}
                          labels={copyUi}
                          onCopy={() =>
                            void smartCopy.copyColumn(
                              'nationalId',
                              ui.colNationalId,
                              displayedRows.map((r) => r.parsed.cleaned || r.nationalId || '')
                            )
                          }
                        />
                      </div>
                    </th>
                    {includeExtracted && (
                      <>
                        <th className="whitespace-nowrap px-3 py-2.5 text-center font-semibold">
                          <div className="flex items-center justify-center gap-1.5">
                            <span>{ui.colGender}</span>
                            <HeaderCopyButton
                              colKey="gender"
                              label={ui.colGender}
                              copiedKey={smartCopy.copiedKey}
                              labels={copyUi}
                              onCopy={() =>
                                void smartCopy.copyColumn(
                                  'gender',
                                  ui.colGender,
                                  displayedRows.map((r) =>
                                    r.parsed.gender === 'male'
                                      ? ui.genderMale
                                      : r.parsed.gender === 'female'
                                      ? ui.genderFemale
                                      : '—'
                                  )
                                )
                              }
                            />
                          </div>
                        </th>
                        <th className="whitespace-nowrap px-3 py-2.5 text-center font-semibold">
                          <div className="flex items-center justify-center gap-1.5">
                            <span>{ui.colBirthDate}</span>
                            <HeaderCopyButton
                              colKey="birthDate"
                              label={ui.colBirthDate}
                              copiedKey={smartCopy.copiedKey}
                              labels={copyUi}
                              onCopy={() =>
                                void smartCopy.copyColumn(
                                  'birthDate',
                                  ui.colBirthDate,
                                  displayedRows.map((r) => r.parsed.birthDateIso ?? '—')
                                )
                              }
                            />
                          </div>
                        </th>
                        <th className="whitespace-nowrap px-3 py-2.5 text-center font-semibold">
                          <div className="flex items-center justify-center gap-1.5">
                            <span>{ui.colAge}</span>
                            <HeaderCopyButton
                              colKey="age"
                              label={ui.colAge}
                              copiedKey={smartCopy.copiedKey}
                              labels={copyUi}
                              onCopy={() =>
                                void smartCopy.copyColumn(
                                  'age',
                                  ui.colAge,
                                  displayedRows.map((r) => r.parsed.ageYears ?? '—')
                                )
                              }
                            />
                          </div>
                        </th>
                        <th className="whitespace-nowrap px-3 py-2.5 text-center font-semibold">
                          <div className="flex items-center justify-center gap-1.5">
                            <span>{ui.colGovernorate}</span>
                            <HeaderCopyButton
                              colKey="governorate"
                              label={ui.colGovernorate}
                              copiedKey={smartCopy.copiedKey}
                              labels={copyUi}
                              onCopy={() =>
                                void smartCopy.copyColumn(
                                  'governorate',
                                  ui.colGovernorate,
                                  displayedRows.map((r) =>
                                    isRtl ? r.parsed.governorateAr : r.parsed.governorateEn
                                  )
                                )
                              }
                            />
                          </div>
                        </th>
                        <th className="whitespace-nowrap px-3 py-2.5 text-center font-semibold">
                          <div className="flex items-center justify-center gap-1.5">
                            <span>{ui.colStatus}</span>
                            <HeaderCopyButton
                              colKey="status"
                              label={ui.colStatus}
                              copiedKey={smartCopy.copiedKey}
                              labels={copyUi}
                              onCopy={() =>
                                void smartCopy.copyColumn(
                                  'status',
                                  ui.colStatus,
                                  displayedRows.map((r) =>
                                    r.isDuplicate
                                      ? ui.statusDuplicate
                                      : r.parsed.status === 'incomplete'
                                      ? ui.statusIncomplete
                                      : r.parsed.status === 'invalid-date'
                                      ? ui.statusInvalidDate
                                      : ui.statusValid
                                  )
                                )
                              }
                            />
                          </div>
                        </th>
                      </>
                    )}
                    {extraHeaders.map((h, hIdx) => (
                      <th key={`eh-${hIdx}`} className="whitespace-nowrap px-3 py-2.5 text-center font-semibold">
                        <div className="flex items-center justify-center gap-1.5">
                          <span>{h}</span>
                          <HeaderCopyButton
                            colKey={`extra-${hIdx}`}
                            label={h}
                            copiedKey={smartCopy.copiedKey}
                            labels={copyUi}
                            onCopy={() =>
                              void smartCopy.copyColumn(
                                `extra-${hIdx}`,
                                h,
                                displayedRows.map((r) => r.extraCols[hIdx] ?? '')
                              )
                            }
                          />
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {displayedRows.map((row, idx) => {
                    const isSelected = selectedRowIds.has(row.id);
                    const isInvalid = row.parsed.status !== 'valid';
                    const rowBg = isSelected
                      ? 'bg-emerald-500/12'
                      : row.isDuplicate
                      ? 'bg-amber-500/10'
                      : isInvalid
                      ? 'bg-rose-500/10'
                      : idx % 2 === 1
                      ? 'bg-[var(--bg-page)]/55'
                      : 'bg-[var(--bg-surface)]';

                    const statusText = row.isDuplicate
                      ? ui.statusDuplicate
                      : row.parsed.status === 'incomplete'
                      ? ui.statusIncomplete
                      : row.parsed.status === 'invalid-date'
                      ? ui.statusInvalidDate
                      : ui.statusValid;

                    const statusClass = row.isDuplicate
                      ? 'text-amber-700 dark:text-amber-300 font-bold'
                      : isInvalid
                      ? 'text-rose-600 dark:text-rose-400 font-bold'
                      : 'text-emerald-600 dark:text-emerald-400 font-semibold';

                    const genderText =
                      row.parsed.gender === 'male'
                        ? ui.genderMale
                        : row.parsed.gender === 'female'
                        ? ui.genderFemale
                        : '—';
                    const govText = isRtl ? row.parsed.governorateAr : row.parsed.governorateEn;
                    const nidText = row.parsed.cleaned || row.nationalId || '';

                    return (
                      <tr key={`${row.id}-${idx}`} className={rowBg}>
                        <td className="px-2.5 py-2 text-center">
                          <input
                            type="checkbox"
                            aria-label={copyUi.selectRowTitle}
                            checked={isSelected}
                            onChange={(e) => {
                              setSelectedRowIds((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(row.id);
                                else next.delete(row.id);
                                return next;
                              });
                            }}
                            className="h-3.5 w-3.5 cursor-pointer accent-emerald-600"
                          />
                        </td>
                        {autoRenumber && (
                          <td className="px-3 py-2 text-center font-mono-tabular text-[var(--text-secondary)]">
                            <CopyableCellContent
                              cellKey={`${row.id}-idx`}
                              value={idx + 1}
                              copiedKey={smartCopy.copiedKey}
                              labels={copyUi}
                              onCopy={() => void smartCopy.copyCell(`${row.id}-idx`, idx + 1)}
                            />
                          </td>
                        )}
                        <td className="whitespace-nowrap px-3 py-2 font-semibold text-[var(--text-primary)]">
                          <CopyableCellContent
                            cellKey={`${row.id}-name`}
                            value={row.displayName || ''}
                            align="start"
                            copiedKey={smartCopy.copiedKey}
                            labels={copyUi}
                            onCopy={() => void smartCopy.copyCell(`${row.id}-name`, row.displayName || '')}
                          />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-center font-mono-tabular text-[var(--text-primary)]" dir="ltr">
                          <CopyableCellContent
                            cellKey={`${row.id}-nid`}
                            value={nidText}
                            copiedKey={smartCopy.copiedKey}
                            labels={copyUi}
                            onCopy={() => void smartCopy.copyCell(`${row.id}-nid`, nidText)}
                          />
                        </td>
                        {includeExtracted && (
                          <>
                            <td className="whitespace-nowrap px-3 py-2 text-center text-[var(--text-primary)]">
                              <CopyableCellContent
                                cellKey={`${row.id}-gender`}
                                value={genderText}
                                copiedKey={smartCopy.copiedKey}
                                labels={copyUi}
                                onCopy={() => void smartCopy.copyCell(`${row.id}-gender`, genderText)}
                              />
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-center font-mono-tabular text-[var(--text-secondary)]" dir="ltr">
                              <CopyableCellContent
                                cellKey={`${row.id}-dob`}
                                value={row.parsed.birthDateIso ?? '—'}
                                copiedKey={smartCopy.copiedKey}
                                labels={copyUi}
                                onCopy={() => void smartCopy.copyCell(`${row.id}-dob`, row.parsed.birthDateIso ?? '')}
                              />
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-center font-mono-tabular text-[var(--text-primary)]">
                              <CopyableCellContent
                                cellKey={`${row.id}-age`}
                                value={row.parsed.ageYears ?? '—'}
                                copiedKey={smartCopy.copiedKey}
                                labels={copyUi}
                                onCopy={() => void smartCopy.copyCell(`${row.id}-age`, row.parsed.ageYears ?? '')}
                              />
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-center text-[var(--text-primary)]">
                              <CopyableCellContent
                                cellKey={`${row.id}-gov`}
                                value={govText}
                                copiedKey={smartCopy.copiedKey}
                                labels={copyUi}
                                onCopy={() => void smartCopy.copyCell(`${row.id}-gov`, govText)}
                              />
                            </td>
                            <td className={`whitespace-nowrap px-3 py-2 text-center ${statusClass}`}>
                              <CopyableCellContent
                                cellKey={`${row.id}-status`}
                                value={statusText}
                                copiedKey={smartCopy.copiedKey}
                                labels={copyUi}
                                onCopy={() => void smartCopy.copyCell(`${row.id}-status`, statusText)}
                              />
                            </td>
                          </>
                        )}
                        {row.extraCols.map((cell, cIdx) => (
                          <td key={`c-${cIdx}`} className="whitespace-nowrap px-3 py-2 text-center text-[var(--text-secondary)]">
                            <CopyableCellContent
                              cellKey={`${row.id}-e-${cIdx}`}
                              value={cell || ''}
                              copiedKey={smartCopy.copiedKey}
                              labels={copyUi}
                              onCopy={() => void smartCopy.copyCell(`${row.id}-e-${cIdx}`, cell || '')}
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
