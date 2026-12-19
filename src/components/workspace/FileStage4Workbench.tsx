import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Captions,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  Download,
  FileDiff,
  FileSpreadsheet,
  Info,
  Layers,
  RefreshCw,
  Scissors,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes } from '../../lib/imageEngine.ts';
import {
  buildSampleArabicSubtitleSrt,
  buildSampleSqlDump,
  type BinaryDiffResult,
  type FileChecksumReport,
  type FileStage4Mode,
  type ParsedSqlDumpResult,
  type SplitFileBundleResult,
  type SqlDialect,
  type SubtitleConvertResult,
  type SubtitleFormat,
} from '../../lib/fileStage4Engine.ts';
import {
  compareFilesBrowser,
  computeFileHashesBrowser,
  convertSubtitleFileOrTextBrowser,
  exportAllSqlTablesZipBrowser,
  exportSqlTableBrowser,
  generateSqlFromFileOrTextBrowser,
  mergeChunkFilesBrowser,
  parseSqlFileOrTextBrowser,
  splitFileBrowser,
} from '../../lib/fileStage4Browser.ts';

interface FileStage4WorkbenchProps {
  initialMode?: FileStage4Mode;
  initialHashSubMode?: 'checksum' | 'compare' | 'split-merge';
}

function downloadBytes(bytes: Uint8Array, mimeType: string, fileName: string) {
  const blob = new Blob([new Uint8Array(bytes)], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function downloadText(content: string, mimeType: string, fileName: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function formatMsDisplay(ms: number): string {
  const clamped = Math.max(0, Math.round(ms));
  const h = Math.floor(clamped / 3600000);
  const m = Math.floor((clamped % 3600000) / 60000);
  const s = Math.floor((clamped % 60000) / 1000);
  const rem = clamped % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(rem).padStart(3, '0')}`;
}

const SAMPLE_JSON_FOR_SQL = JSON.stringify(
  [
    { id: 101, customer_name: 'ليلى الحربي', country: 'SA', amount: 420.5, active: true },
    { id: 102, customer_name: 'يوسف المنصوري', country: 'AE', amount: 980.0, active: true },
    { id: 103, customer_name: 'Hannah Miller', country: 'UK', amount: 199.75, active: false },
  ],
  null,
  2
);

export function FileStage4Workbench({
  initialMode = 'sql-converter',
  initialHashSubMode = 'checksum',
}: FileStage4WorkbenchProps) {
  const { lang } = useApp();
  const isRtl = lang === 'ar';
  const [mode, setMode] = useState<FileStage4Mode>(initialMode);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setHashSubMode(initialHashSubMode);
    setErrorMsg(null);
  }, [initialMode, initialHashSubMode]);

  const showCopied = (label: string) => {
    setCopyFeedback(label);
    setTimeout(() => setCopyFeedback(null), 1800);
  };

  // =========================================================================
  // TAB 1 STATE: SQL CONVERTER
  // =========================================================================
  const [sqlDirection, setSqlDirection] = useState<'sql-to-tabular' | 'tabular-to-sql'>('sql-to-tabular');
  const [sqlInputText, setSqlInputText] = useState(buildSampleSqlDump());
  const [parsedSql, setParsedSql] = useState<ParsedSqlDumpResult | null>(null);
  const [selectedTableIdx, setSelectedTableIdx] = useState(0);
  const [sqlIncludeBom, setSqlIncludeBom] = useState(true);

  const [tabularInputText, setTabularInputText] = useState(SAMPLE_JSON_FOR_SQL);
  const [tabularFile, setTabularFile] = useState<File | null>(null);
  const [sqlDialect, setSqlDialect] = useState<SqlDialect>('postgresql');
  const [targetTableName, setTargetTableName] = useState('customer_orders');
  const [includeCreateTable, setIncludeCreateTable] = useState(true);
  const [generatedSql, setGeneratedSql] = useState<{
    sqlText: string;
    tableName: string;
    dialect: SqlDialect;
    columnCount: number;
    rowCount: number;
    sheetCount: number;
  } | null>(null);

  // =========================================================================
  // TAB 2 STATE: SUBTITLE CONVERTER & TIME-SHIFT
  // =========================================================================
  const [subtitleInputText, setSubtitleInputText] = useState(buildSampleArabicSubtitleSrt());
  const [subtitleFile, setSubtitleFile] = useState<File | null>(null);
  const [subSourceFormat, setSubSourceFormat] = useState<'auto' | SubtitleFormat>('auto');
  const [subTargetFormat, setSubTargetFormat] = useState<SubtitleFormat>('vtt');
  const [subShiftSeconds, setSubShiftSeconds] = useState('0');
  const [stripSubTags, setStripSubTags] = useState(true);
  const [wrapSubRtl, setWrapSubRtl] = useState(false);
  const [subIncludeBom, setSubIncludeBom] = useState(true);
  const [subtitleResult, setSubtitleResult] = useState<SubtitleConvertResult | null>(null);

  // =========================================================================
  // TAB 3 STATE: HASH AUDIT, BINARY COMPARE & SPLIT / MERGE
  // =========================================================================
  const [hashSubMode, setHashSubMode] = useState<'checksum' | 'compare' | 'split-merge'>(initialHashSubMode);
  const [hashTargetFile, setHashTargetFile] = useState<File | null>(null);
  const [hashReport, setHashReport] = useState<FileChecksumReport | null>(null);
  const [expectedHashInput, setExpectedHashInput] = useState('');

  const [diffFileA, setDiffFileA] = useState<File | null>(null);
  const [diffFileB, setDiffFileB] = useState<File | null>(null);
  const [diffResult, setDiffResult] = useState<BinaryDiffResult | null>(null);

  const [splitMergeSubTab, setSplitMergeSubTab] = useState<'split' | 'merge'>('split');
  const [splitSourceFile, setSplitSourceFile] = useState<File | null>(null);
  const [chunkPresetBytes, setChunkPresetBytes] = useState<number>(1024 * 1024);
  const [customChunkKb, setCustomChunkKb] = useState('256');
  const [splitBundle, setSplitBundle] = useState<SplitFileBundleResult | null>(null);

  const [mergeChunkFiles, setMergeChunkFiles] = useState<File[]>([]);
  const [mergeExpectedSha, setMergeExpectedSha] = useState('');
  const [mergeResult, setMergeResult] = useState<{
    mergedBytes: Uint8Array;
    outputFileName: string;
    sha256: string;
    verifiedExpectedSha: boolean | null;
    manifestOriginalName?: string;
    manifestExpectedSha256?: string;
  } | null>(null);

  // =========================================================================
  // HANDLERS: SQL
  // =========================================================================
  const handleParseSqlDump = async (fileOrText?: File | string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await parseSqlFileOrTextBrowser(fileOrText ?? sqlInputText);
      setParsedSql(res);
      setSelectedTableIdx(0);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تحليل ملف أو استعلامات SQL.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateSql = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await generateSqlFromFileOrTextBrowser(tabularFile ?? tabularInputText, {
        dialect: sqlDialect,
        tableName: targetTableName,
        includeCreateTable,
      });
      setGeneratedSql({
        sqlText: res.sqlText,
        tableName: res.tableName,
        dialect: res.dialect,
        columnCount: res.columns.length,
        rowCount: res.rowCount,
        sheetCount: res.sheetCount,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر توليد استعلامات SQL من الجدول.');
    } finally {
      setBusy(false);
    }
  };

  // =========================================================================
  // HANDLERS: SUBTITLES
  // =========================================================================
  const handleConvertSubtitles = async (overrideFile?: File | null, overrideShiftStr?: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const activeFile = overrideFile !== undefined ? overrideFile : subtitleFile;
      const shiftSec = Number(overrideShiftStr ?? subShiftSeconds) || 0;
      const res = await convertSubtitleFileOrTextBrowser(activeFile ?? subtitleInputText, {
        sourceFormat: subSourceFormat,
        targetFormat: subTargetFormat,
        shiftMs: Math.round(shiftSec * 1000),
        stripFormattingTags: stripSubTags,
        wrapRtlEmbedding: wrapSubRtl,
        includeBom: subIncludeBom,
      });
      setSubtitleResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تحويل أو مزامنة ملف الترجمة.');
    } finally {
      setBusy(false);
    }
  };

  const adjustShiftSeconds = (deltaSec: number) => {
    const next = Math.round(((Number(subShiftSeconds) || 0) + deltaSec) * 100) / 100;
    const nextStr = String(next);
    setSubShiftSeconds(nextStr);
    if (subtitleResult) {
      void handleConvertSubtitles(undefined, nextStr);
    }
  };

  // =========================================================================
  // HANDLERS: HASH / COMPARE / SPLIT / MERGE
  // =========================================================================
  const handleComputeHashes = async (file: File) => {
    setBusy(true);
    setErrorMsg(null);
    setHashTargetFile(file);
    try {
      const report = await computeFileHashesBrowser(file);
      setHashReport(report);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر حساب بصمات التحقق للملف.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunBinaryDiff = async () => {
    if (!diffFileA || !diffFileB) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await compareFilesBrowser(diffFileA, diffFileB);
      setDiffResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر مقارنة الملفين ثنائيًا.');
    } finally {
      setBusy(false);
    }
  };

  const handleSplitFile = async () => {
    if (!splitSourceFile) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const effectiveChunkSize =
        chunkPresetBytes === -1
          ? Math.max(1024, (Number(customChunkKb) || 256) * 1024)
          : chunkPresetBytes;
      const res = await splitFileBrowser(splitSourceFile, effectiveChunkSize);
      setSplitBundle(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تقسيم الملف.');
    } finally {
      setBusy(false);
    }
  };

  const handleMergeFiles = async () => {
    if (mergeChunkFiles.length === 0) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await mergeChunkFilesBrowser(mergeChunkFiles, mergeExpectedSha);
      setMergeResult(res);
      if (!mergeExpectedSha && res.manifestExpectedSha256) {
        setMergeExpectedSha(res.manifestExpectedSha256);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر إعادة تجميع الأجزاء.');
    } finally {
      setBusy(false);
    }
  };

  const activeSqlTable =
    parsedSql && parsedSql.tables.length > 0
      ? parsedSql.tables[Math.min(selectedTableIdx, parsedSql.tables.length - 1)]
      : null;

  const expectedClean = expectedHashInput.trim().toLowerCase();
  const matchedHashAlgorithm =
    hashReport && expectedClean
      ? (
          [
            ['SHA-256', hashReport.sha256],
            ['SHA-512', hashReport.sha512],
            ['SHA-384', hashReport.sha384],
            ['SHA-1', hashReport.sha1],
            ['MD5', hashReport.md5],
            ['CRC-32', hashReport.crc32],
          ] as const
        ).find(([, val]) => val.toLowerCase() === expectedClean)?.[0] ?? 'mismatch'
      : null;

  return (
    <div className="space-y-6">
      {/* Top 3-Tool Navigation Bar */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => {
            setMode('sql-converter');
            setErrorMsg(null);
          }}
          className={`flex min-h-[44px] items-center gap-3 rounded-2xl border p-4 text-start transition-all ${
            mode === 'sql-converter'
              ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)]/10 text-[var(--text-primary)] shadow-sm'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--btn-primary)]/50'
          }`}
        >
          <Database className="h-5 w-5 shrink-0 text-[var(--accent-text)]" />
          <div className="min-w-0">
            <div className="font-semibold text-[var(--text-primary)]">
              {isRtl ? 'محول قواعد بيانات SQL' : 'SQL Dump & Table Converter'}
            </div>
            <div className="truncate text-xs text-[var(--text-secondary)]">
              SQL ↔ CSV · JSON · XLSX · ODS
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('subtitle-converter');
            setErrorMsg(null);
          }}
          className={`flex min-h-[44px] items-center gap-3 rounded-2xl border p-4 text-start transition-all ${
            mode === 'subtitle-converter'
              ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)]/10 text-[var(--text-primary)] shadow-sm'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--btn-primary)]/50'
          }`}
        >
          <Captions className="h-5 w-5 shrink-0 text-[var(--accent-text)]" />
          <div className="min-w-0">
            <div className="font-semibold text-[var(--text-primary)]">
              {isRtl ? 'محول ومزامن الترجمات' : 'Subtitle Converter & Time-Shift'}
            </div>
            <div className="truncate text-xs text-[var(--text-secondary)]">
              SRT ↔ VTT · ASS · LRC · TXT
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('hash-compare');
            setErrorMsg(null);
          }}
          className={`flex min-h-[44px] items-center gap-3 rounded-2xl border p-4 text-start transition-all ${
            mode === 'hash-compare'
              ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)]/10 text-[var(--text-primary)] shadow-sm'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--btn-primary)]/50'
          }`}
        >
          <ShieldCheck className="h-5 w-5 shrink-0 text-[var(--accent-text)]" />
          <div className="min-w-0">
            <div className="font-semibold text-[var(--text-primary)]">
              {isRtl ? 'فحص البصمة والمقارنة والتقسيم' : 'Hash Audit, Binary Diff & Split'}
            </div>
            <div className="truncate text-xs text-[var(--text-secondary)]">
              SHA-256 · MD5 · Diff · Split/Merge
            </div>
          </div>
        </button>
      </div>

      {/* Feedback Banner */}
      {(errorMsg || copyFeedback) && (
        <div className="space-y-2">
          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-500 dark:text-rose-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          {copyFeedback && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-600 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{copyFeedback}</span>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 1: SQL CONVERTER */}
      {/* =================================================================== */}
      {mode === 'sql-converter' && (
        <div className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
          {/* Sub-direction Switch */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setSqlDirection('sql-to-tabular');
                  setErrorMsg(null);
                }}
                className={`min-h-[40px] rounded-xl border px-4 py-2 text-sm font-medium transition ${
                  sqlDirection === 'sql-to-tabular'
                    ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--btn-primary)]'
                }`}
              >
                {isRtl ? 'استخراج الجداول من SQL → CSV / JSON / Excel' : 'SQL Dump → CSV / JSON / Excel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSqlDirection('tabular-to-sql');
                  setErrorMsg(null);
                }}
                className={`min-h-[40px] rounded-xl border px-4 py-2 text-sm font-medium transition ${
                  sqlDirection === 'tabular-to-sql'
                    ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--btn-primary)]'
                }`}
              >
                {isRtl ? 'تحويل CSV / JSON / Excel / ODS → SQL' : 'CSV / JSON / XLSX / ODS → SQL'}
              </button>
            </div>
          </div>

          {sqlDirection === 'sql-to-tabular' ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--btn-primary)]">
                    <Upload className="h-4 w-4 text-[var(--accent-text)]" />
                    <span>{isRtl ? 'رفع ملف .sql' : 'Upload .sql file'}</span>
                    <input
                      type="file"
                      accept=".sql,.txt,.dump"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setSqlInputText(await f.text());
                        void handleParseSqlDump(f);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const sample = buildSampleSqlDump();
                      setSqlInputText(sample);
                      void handleParseSqlDump(sample);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-sm text-[var(--text-secondary)] hover:border-[var(--btn-primary)]"
                  >
                    <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
                    <span>{isRtl ? 'تحميل عينة SQL ثنائية اللغة' : 'Load Bilingual SQL Sample'}</span>
                  </button>
                </div>

                <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={sqlIncludeBom}
                    onChange={(e) => setSqlIncludeBom(e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                  <span>{isRtl ? 'تضمين UTF-8 BOM لملف CSV في Excel' : 'Include UTF-8 BOM for Excel CSV'}</span>
                </label>
              </div>

              <textarea
                dir="auto"
                value={sqlInputText}
                onChange={(e) => setSqlInputText(e.target.value)}
                rows={9}
                placeholder={
                  isRtl
                    ? 'ألصق أوامر CREATE TABLE و INSERT INTO هنا أو ارفع ملف .sql...'
                    : 'Paste CREATE TABLE and INSERT INTO statements here or upload a .sql file...'
                }
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
              />

              <button
                type="button"
                disabled={busy || !sqlInputText.trim()}
                onClick={() => void handleParseSqlDump()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--btn-primary)] px-6 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
              >
                {busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Database className="h-4 w-4" />}
                <span>{isRtl ? 'تحليل واستخراج الجداول' : 'Parse & Extract SQL Tables'}</span>
              </button>

              {parsedSql && (
                <div className="space-y-4 border-t border-[var(--border-subtle)] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-sm font-medium text-[var(--text-primary)]">
                      {isRtl
                        ? `${parsedSql.tables.length} جدول · ${parsedSql.totalRows} سجل · ${parsedSql.statementCount} جملة SQL`
                        : `${parsedSql.tables.length} tables · ${parsedSql.totalRows} rows · ${parsedSql.statementCount} SQL statements`}
                      {parsedSql.detectedScripts.length > 0 && (
                        <span className="text-[var(--text-secondary)]">
                          {' '}· {parsedSql.detectedScripts.join(', ')}
                        </span>
                      )}
                    </div>

                    {parsedSql.tables.length > 1 && (
                      <div className="flex flex-wrap gap-2">
                        {(['csv', 'json', 'xlsx'] as const).map((fmt) => (
                          <button
                            key={fmt}
                            type="button"
                            onClick={async () => {
                              const zip = await exportAllSqlTablesZipBrowser(
                                parsedSql.tables,
                                fmt,
                                sqlIncludeBom
                              );
                              downloadBytes(zip.bytes, zip.mimeType, zip.fileName);
                            }}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                          >
                            <Download className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                            <span>
                              {isRtl
                                ? `تصدير كل الجداول (${fmt.toUpperCase()} ZIP)`
                                : `Export All (${fmt.toUpperCase()} ZIP)`}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {parsedSql.alerts.map((al, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-xs text-[var(--text-secondary)]"
                    >
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                      <span>{isRtl ? al.messageAr : al.messageEn}</span>
                    </div>
                  ))}

                  {/* Table Selector Tabs */}
                  <div className="flex flex-wrap gap-2">
                    {parsedSql.tables.map((t, idx) => (
                      <button
                        key={t.name}
                        type="button"
                        onClick={() => setSelectedTableIdx(idx)}
                        className={`min-h-[40px] rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                          selectedTableIdx === idx
                            ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)]/15 text-[var(--text-primary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--btn-primary)]'
                        }`}
                      >
                        {t.name} · {t.rowCount} {isRtl ? 'صف' : 'rows'}
                      </button>
                    ))}
                  </div>

                  {activeSqlTable && (
                    <div className="space-y-4">
                      {/* Schema Summary Line & Per-Table Export Buttons */}
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
                        <div className="text-xs text-[var(--text-secondary)]">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {isRtl ? 'الأعمدة: ' : 'Columns: '}
                          </span>
                          {activeSqlTable.columns
                            .map((c) => `${c.name} (${c.sqlType}${c.isPrimaryKey ? ' PK' : ''})`)
                            .join(' · ')}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {(['csv', 'json', 'xlsx'] as const).map((fmt) => (
                            <button
                              key={fmt}
                              type="button"
                              onClick={() => {
                                const exp = exportSqlTableBrowser(activeSqlTable, fmt, sqlIncludeBom);
                                downloadBytes(
                                  exp.bytes,
                                  exp.mimeType,
                                  `${activeSqlTable.name}.${exp.extension}`
                                );
                              }}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--btn-primary)] px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>{fmt.toUpperCase()}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Data Preview Grid */}
                      <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                        <table className="w-full text-start text-xs">
                          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]">
                            <tr>
                              {activeSqlTable.columns.map((col) => (
                                <th key={col.name} dir="auto" className="px-3 py-2.5 text-start font-semibold">
                                  {col.name}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--border-subtle)]">
                            {activeSqlTable.rows.slice(0, 40).map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-[var(--bg-page)]/50">
                                {activeSqlTable.columns.map((_, cIdx) => {
                                  const v = row[cIdx];
                                  return (
                                    <td
                                      key={cIdx}
                                      dir="auto"
                                      className="max-w-[240px] truncate px-3 py-2 text-[var(--text-primary)]"
                                    >
                                      {v === null || v === undefined ? (
                                        <span className="italic text-[var(--text-secondary)]">NULL</span>
                                      ) : (
                                        String(v)
                                      )}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {activeSqlTable.rows.length > 40 && (
                        <div className="text-xs text-[var(--text-secondary)]">
                          {isRtl
                            ? `عرض أول 40 سجل من أصل ${activeSqlTable.rows.length}. يحتوي ملف التصدير على كافة السجلات.`
                            : `Showing first 40 of ${activeSqlTable.rows.length} rows. Downloaded export includes all rows.`}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                    {isRtl ? 'لهجة SQL المستهدفة' : 'Target SQL Dialect'}
                  </label>
                  <select
                    value={sqlDialect}
                    onChange={(e) => setSqlDialect(e.target.value as SqlDialect)}
                    className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                  >
                    <option value="postgresql">PostgreSQL</option>
                    <option value="mysql">MySQL / MariaDB</option>
                    <option value="sqlite">SQLite</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                    {isRtl ? 'اسم الجدول' : 'SQL Table Name'}
                  </label>
                  <input
                    dir="auto"
                    type="text"
                    value={targetTableName}
                    onChange={(e) => setTargetTableName(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                  />
                </div>

                <div className="flex items-end">
                  <label className="flex min-h-[42px] cursor-pointer items-center gap-2 text-sm text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={includeCreateTable}
                      onChange={(e) => setIncludeCreateTable(e.target.checked)}
                      className="h-4 w-4 accent-[var(--btn-primary)]"
                    />
                    <span>{isRtl ? 'تضمين CREATE TABLE تلقائياً' : 'Generate CREATE TABLE DDL'}</span>
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--btn-primary)]">
                  <FileSpreadsheet className="h-4 w-4 text-[var(--accent-text)]" />
                  <span>
                    {tabularFile
                      ? `${tabularFile.name} (${formatBytes(tabularFile.size)})`
                      : isRtl
                        ? 'رفع ملف .csv / .json / .xlsx / .ods'
                        : 'Upload .csv / .json / .xlsx / .ods'}
                  </span>
                  <input
                    type="file"
                    accept=".csv,.tsv,.json,.xlsx,.ods"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setTabularFile(f);
                      const stem = f.name.replace(/\.[^.]+$/, '').replace(/[^\w\u0600-\u06FF]/g, '_');
                      if (stem) setTargetTableName(stem);
                    }}
                  />
                </label>
                {tabularFile && (
                  <button
                    type="button"
                    onClick={() => setTabularFile(null)}
                    className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)] hover:border-rose-500/40"
                  >
                    {isRtl ? 'الرجوع للنص المكتوب' : 'Switch back to pasted text'}
                  </button>
                )}
              </div>

              {!tabularFile && (
                <textarea
                  dir="auto"
                  value={tabularInputText}
                  onChange={(e) => setTabularInputText(e.target.value)}
                  rows={8}
                  placeholder={isRtl ? 'ألصق بيانات CSV أو مصفوفة JSON...' : 'Paste CSV rows or JSON array...'}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                />
              )}

              <button
                type="button"
                disabled={busy || (!tabularFile && !tabularInputText.trim())}
                onClick={() => void handleGenerateSql()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--btn-primary)] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <ArrowLeftRight className="h-4 w-4" />}
                <span>{isRtl ? 'توليد سكريبت SQL كامل' : 'Generate SQL Script'}</span>
              </button>

              {generatedSql && (
                <div className="space-y-3 border-t border-[var(--border-subtle)] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-sm text-[var(--text-primary)]">
                      {generatedSql.dialect.toUpperCase()} · {generatedSql.tableName} ·{' '}
                      {generatedSql.rowCount} {isRtl ? 'صف' : 'rows'} · {generatedSql.sheetCount}{' '}
                      {isRtl ? 'جدول' : 'tables'}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(generatedSql.sqlText);
                          showCopied(isRtl ? 'تم نسخ كود SQL.' : 'SQL script copied.');
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                      >
                        <Copy className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                        <span>{isRtl ? 'نسخ SQL' : 'Copy SQL'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadText(
                            generatedSql.sqlText,
                            'application/sql;charset=utf-8',
                            `${targetTableName || 'export'}.sql`
                          )
                        }
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--btn-primary)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{isRtl ? 'تنزيل .sql' : 'Download .sql'}</span>
                      </button>
                    </div>
                  </div>
                  <pre
                    dir="ltr"
                    className="max-h-96 overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 font-mono text-xs leading-relaxed text-[var(--text-primary)]"
                  >
                    {generatedSql.sqlText}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: SUBTITLE CONVERTER & TIME-SHIFT */}
      {/* =================================================================== */}
      {mode === 'subtitle-converter' && (
        <div className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--btn-primary)]">
                <Upload className="h-4 w-4 text-[var(--accent-text)]" />
                <span>
                  {subtitleFile
                    ? `${subtitleFile.name} (${formatBytes(subtitleFile.size)})`
                    : isRtl
                      ? 'رفع ملف ترجمة (.srt / .vtt / .ass / .lrc)'
                      : 'Upload subtitle (.srt / .vtt / .ass / .lrc)'}
                </span>
                <input
                  type="file"
                  accept=".srt,.vtt,.ass,.ssa,.lrc,.txt"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setSubtitleFile(f);
                    void handleConvertSubtitles(f);
                  }}
                />
              </label>

              {subtitleFile && (
                <button
                  type="button"
                  onClick={() => setSubtitleFile(null)}
                  className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)]"
                >
                  {isRtl ? 'مسح الملف المرفوع' : 'Clear file'}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const sample = buildSampleArabicSubtitleSrt();
                  setSubtitleFile(null);
                  setSubtitleInputText(sample);
                  void handleConvertSubtitles(null);
                }}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-sm text-[var(--text-secondary)] hover:border-[var(--btn-primary)]"
              >
                <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
                <span>{isRtl ? 'عينة ترجمة عربية' : 'Arabic Sample SRT'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                {isRtl ? 'صيغة المصدر' : 'Source Format'}
              </label>
              <select
                value={subSourceFormat}
                onChange={(e) => setSubSourceFormat(e.target.value as 'auto' | SubtitleFormat)}
                className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
              >
                <option value="auto">{isRtl ? 'كشف تلقائي (Auto)' : 'Auto-detect'}</option>
                <option value="srt">SubRip (.srt)</option>
                <option value="vtt">WebVTT (.vtt)</option>
                <option value="ass">ASS / SSA (.ass)</option>
                <option value="lrc">Lyrics (.lrc)</option>
                <option value="txt">Plain Lines (.txt)</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                {isRtl ? 'صيغة التصدير المستهدفة' : 'Target Format'}
              </label>
              <select
                value={subTargetFormat}
                onChange={(e) => setSubTargetFormat(e.target.value as SubtitleFormat)}
                className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
              >
                <option value="vtt">WebVTT (.vtt)</option>
                <option value="srt">SubRip (.srt)</option>
                <option value="ass">Advanced SubStation (.ass)</option>
                <option value="lrc">Timed Lyrics (.lrc)</option>
                <option value="txt">Clean Transcript (.txt)</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                {isRtl ? 'إزاحة التوقيت (ثوانٍ + أو -)' : 'Time-Shift Offset (seconds +/-)'}
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step="0.25"
                  value={subShiftSeconds}
                  onChange={(e) => setSubShiftSeconds(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                />
                {[-2, -0.5, 0.5, 2].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() => adjustShiftSeconds(delta)}
                    className="min-h-[42px] shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                  >
                    {delta > 0 ? `+${delta}s` : `${delta}s`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-5">
            <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={stripSubTags}
                onChange={(e) => setStripSubTags(e.target.checked)}
                className="h-4 w-4 accent-[var(--btn-primary)]"
              />
              <span>{isRtl ? 'تنظيف وسوم التنسيق (<i>, {\\an8})' : 'Strip formatting tags (<i>, {\\an8})'}</span>
            </label>

            <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={wrapSubRtl}
                onChange={(e) => setWrapSubRtl(e.target.checked)}
                className="h-4 w-4 accent-[var(--btn-primary)]"
              />
              <span>{isRtl ? 'تغليف علامة اتجاه RTL للأسطر العربية' : 'Embed Unicode RTL markers on Arabic lines'}</span>
            </label>

            <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={subIncludeBom}
                onChange={(e) => setSubIncludeBom(e.target.checked)}
                className="h-4 w-4 accent-[var(--btn-primary)]"
              />
              <span>{isRtl ? 'تضمين UTF-8 BOM للمشغلات التقليدية' : 'Include UTF-8 BOM for legacy players'}</span>
            </label>
          </div>

          {!subtitleFile && (
            <textarea
              dir="auto"
              value={subtitleInputText}
              onChange={(e) => setSubtitleInputText(e.target.value)}
              rows={7}
              placeholder={isRtl ? 'ألصق نص الترجمة هنا...' : 'Paste subtitle cues here...'}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
            />
          )}

          <button
            type="button"
            disabled={busy || (!subtitleFile && !subtitleInputText.trim())}
            onClick={() => void handleConvertSubtitles()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--btn-primary)] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Clock className="h-4 w-4" />}
            <span>{isRtl ? 'تحويل ومزامنة الترجمة' : 'Convert & Time-Shift Subtitles'}</span>
          </button>

          {subtitleResult && (
            <div className="space-y-4 border-t border-[var(--border-subtle)] pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm text-[var(--text-primary)]">
                  {subtitleResult.sourceFormat.toUpperCase()} → {subtitleResult.targetFormat.toUpperCase()} ·{' '}
                  {subtitleResult.cues.length} {isRtl ? 'سطر' : 'cues'} ·{' '}
                  {isRtl ? 'الإزاحة: ' : 'Shift: '}
                  {subtitleResult.shiftMsApplied >= 0 ? `+${subtitleResult.shiftMsApplied}ms` : `${subtitleResult.shiftMsApplied}ms`}
                  {subtitleResult.sourceDecoding && (
                    <span className="text-[var(--text-secondary)]">
                      {' '}· {subtitleResult.sourceDecoding.encodingLabel}
                    </span>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(subtitleResult.outputText);
                      showCopied(isRtl ? 'تم نسخ الترجمة المحولة.' : 'Converted subtitle copied.');
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                  >
                    <Copy className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    <span>{isRtl ? 'نسخ الناتج' : 'Copy Output'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadText(
                        subtitleResult.outputText,
                        'text/plain;charset=utf-8',
                        `subtitles-synced.${subtitleResult.targetFormat}`
                      )
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--btn-primary)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{isRtl ? `تنزيل .${subtitleResult.targetFormat}` : `Download .${subtitleResult.targetFormat}`}</span>
                  </button>
                </div>
              </div>

              {subtitleResult.alerts.map((al, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-xs text-[var(--text-secondary)]"
                >
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                  <span>{isRtl ? al.messageAr : al.messageEn}</span>
                </div>
              ))}

              {/* Cue Timeline Preview Table */}
              <div className="max-h-72 overflow-auto rounded-xl border border-[var(--border-subtle)]">
                <table className="w-full text-start text-xs">
                  <thead className="sticky top-0 border-b border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]">
                    <tr>
                      <th className="w-12 px-3 py-2 text-start">#</th>
                      <th className="w-56 px-3 py-2 text-start">{isRtl ? 'التوقيت' : 'Time Range'}</th>
                      <th className="px-3 py-2 text-start">{isRtl ? 'النص' : 'Text'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {subtitleResult.cues.slice(0, 80).map((cue) => (
                      <tr key={cue.index} className="hover:bg-[var(--bg-page)]/40">
                        <td className="px-3 py-2 font-mono text-[var(--text-secondary)]">{cue.index}</td>
                        <td dir="ltr" className="px-3 py-2 font-mono text-[var(--text-secondary)]">
                          {formatMsDisplay(cue.startMs)} → {formatMsDisplay(cue.endMs)}
                        </td>
                        <td dir="auto" className="whitespace-pre-line px-3 py-2 text-[var(--text-primary)]">
                          {cue.text}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: HASH AUDIT, BINARY COMPARE & SPLIT / MERGE */}
      {/* =================================================================== */}
      {mode === 'hash-compare' && (
        <div className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
          <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-4">
            <button
              type="button"
              onClick={() => setHashSubMode('checksum')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition ${
                hashSubMode === 'checksum'
                  ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--btn-primary)]'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{isRtl ? 'فحص التجزئة (Hashes)' : 'Checksums & Verification'}</span>
            </button>

            <button
              type="button"
              onClick={() => setHashSubMode('compare')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition ${
                hashSubMode === 'compare'
                  ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--btn-primary)]'
              }`}
            >
              <FileDiff className="h-4 w-4" />
              <span>{isRtl ? 'مقارنة ملفين ثنائيًا (Binary Diff)' : 'Binary Diff (Two Files)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setHashSubMode('split-merge')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition ${
                hashSubMode === 'split-merge'
                  ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--btn-primary)]'
              }`}
            >
              <Scissors className="h-4 w-4" />
              <span>{isRtl ? 'تقسيم وإعادة تجميع الملفات' : 'Split & Re-assemble'}</span>
            </button>
          </div>

          {/* SUB-TAB A: CHECKSUMS */}
          {hashSubMode === 'checksum' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--btn-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
                  <Upload className="h-4 w-4" />
                  <span>
                    {hashTargetFile
                      ? `${hashTargetFile.name} (${formatBytes(hashTargetFile.size)})`
                      : isRtl
                        ? 'اختر ملفًا لحساب جميع البصمات'
                        : 'Select file to compute all checksums'}
                  </span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleComputeHashes(f);
                    }}
                  />
                </label>

                {hashReport && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadText(
                        JSON.stringify(hashReport, null, 2),
                        'application/json;charset=utf-8',
                        `${hashReport.fileName}.checksums.json`
                      )
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                  >
                    <Download className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    <span>{isRtl ? 'تصدير تقرير Checksums JSON' : 'Export Checksums JSON'}</span>
                  </button>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  {isRtl
                    ? 'قارن تلقائيًا مع بصمة متوقعة (اختياري - الصق SHA-256 أو MD5 أو CRC32 للتحقق):'
                    : 'Compare against expected checksum (optional — paste SHA-256, MD5, or CRC32):'}
                </label>
                <input
                  dir="ltr"
                  type="text"
                  value={expectedHashInput}
                  onChange={(e) => setExpectedHashInput(e.target.value)}
                  placeholder={
                    isRtl
                      ? 'مثال: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
                      : 'e.g. e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
                  }
                  className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                />
              </div>

              {matchedHashAlgorithm && (
                <div
                  className={`flex items-center gap-2 rounded-xl border p-3 text-sm font-medium ${
                    matchedHashAlgorithm === 'mismatch'
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-500 dark:text-rose-300'
                      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                  }`}
                >
                  {matchedHashAlgorithm === 'mismatch' ? (
                    <>
                      <ShieldAlert className="h-4 w-4 shrink-0" />
                      <span>
                        {isRtl
                          ? 'تحذير: البصمة المدخلة لا تطابق أي خوارزمية لهذا الملف!'
                          : 'Mismatch: Pasted checksum does not match any hash for this file.'}
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>
                        {isRtl
                          ? `تطابق مؤكد (${matchedHashAlgorithm}) — الملف سليم تماماً ولم يتغير.`
                          : `Verified Match (${matchedHashAlgorithm}) — File integrity confirmed.`}
                      </span>
                    </>
                  )}
                </div>
              )}

              {hashReport && (
                <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]">
                  {(
                    [
                      ['SHA-256', hashReport.sha256],
                      ['SHA-512', hashReport.sha512],
                      ['SHA-384', hashReport.sha384],
                      ['SHA-1', hashReport.sha1],
                      ['MD5', hashReport.md5],
                      ['CRC-32', hashReport.crc32],
                    ] as const
                  ).map(([algo, digest]) => (
                    <div key={algo} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--accent-text)]">{algo}</div>
                        <div dir="ltr" className="break-all font-mono text-xs text-[var(--text-primary)]">
                          {digest}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(digest);
                          showCopied(isRtl ? `تم نسخ ${algo}` : `${algo} copied`);
                        }}
                        className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>{isRtl ? 'نسخ' : 'Copy'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB B: BINARY DIFF */}
          {hashSubMode === 'compare' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex min-h-[84px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-center hover:border-[var(--btn-primary)]">
                  <Upload className="mb-1.5 h-5 w-5 text-[var(--accent-text)]" />
                  <span className="text-sm font-medium text-[var(--text-primary)]">
                    {diffFileA
                      ? `${diffFileA.name} (${formatBytes(diffFileA.size)})`
                      : isRtl
                        ? 'رفع الملف الأول (A)'
                        : 'Select File A'}
                  </span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setDiffFileA(f);
                    }}
                  />
                </label>

                <label className="flex min-h-[84px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-center hover:border-[var(--btn-primary)]">
                  <Upload className="mb-1.5 h-5 w-5 text-[var(--accent-text)]" />
                  <span className="text-sm font-medium text-[var(--text-primary)]">
                    {diffFileB
                      ? `${diffFileB.name} (${formatBytes(diffFileB.size)})`
                      : isRtl
                        ? 'رفع الملف الثاني (B)'
                        : 'Select File B'}
                  </span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setDiffFileB(f);
                    }}
                  />
                </label>
              </div>

              <button
                type="button"
                disabled={busy || !diffFileA || !diffFileB}
                onClick={() => void handleRunBinaryDiff()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--btn-primary)] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <FileDiff className="h-4 w-4" />}
                <span>{isRtl ? 'مقارنة البايتات فورياً' : 'Compare Byte-by-Byte'}</span>
              </button>

              {diffResult && (
                <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                  <div className="flex items-center gap-2.5 text-sm font-semibold">
                    {diffResult.identical ? (
                      <>
                        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                        <span className="text-emerald-600 dark:text-emerald-300">
                          {isRtl
                            ? 'الملفان متطابقان ثنائيًا بنسبة 100.00% (نفس بصمة SHA-256).'
                            : '100.00% Binary Match — Both files are byte-for-byte identical.'}
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-5 w-5 text-amber-500" />
                        <span className="text-[var(--text-primary)]">
                          {isRtl
                            ? `نسبة التطابق ${diffResult.matchPercent}% · عدد البايتات المختلفة: ${diffResult.differingBytesCount.toLocaleString()} · فرق الحجم: ${diffResult.sizeDeltaBytes} بايت`
                            : `${diffResult.matchPercent}% match · ${diffResult.differingBytesCount.toLocaleString()} differing bytes · Size delta: ${diffResult.sizeDeltaBytes} B`}
                        </span>
                      </>
                    )}
                  </div>

                  {diffResult.firstDiffOffset !== null && (
                    <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
                      <div className="text-[var(--text-secondary)]">
                        {isRtl ? 'أول موضع اختلاف (Offset): ' : 'First Differing Offset: '}
                        <span dir="ltr" className="font-mono font-semibold text-[var(--text-primary)]">
                          0x{diffResult.firstDiffOffset.toString(16).toUpperCase()} ({diffResult.firstDiffOffset})
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="rounded-lg border border-[var(--border-subtle)] p-2.5">
                          <div className="mb-1 font-medium text-[var(--text-secondary)]">
                            {diffResult.fileA.name} (Hex)
                          </div>
                          <div dir="ltr" className="font-mono text-[var(--text-primary)]">
                            {diffResult.hexPreviewA}
                          </div>
                        </div>
                        <div className="rounded-lg border border-[var(--border-subtle)] p-2.5">
                          <div className="mb-1 font-medium text-[var(--text-secondary)]">
                            {diffResult.fileB.name} (Hex)
                          </div>
                          <div dir="ltr" className="font-mono text-[var(--text-primary)]">
                            {diffResult.hexPreviewB}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB C: SPLIT & MERGE */}
          {hashSubMode === 'split-merge' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSplitMergeSubTab('split')}
                  className={`min-h-[40px] rounded-xl border px-4 py-2 text-xs font-medium ${
                    splitMergeSubTab === 'split'
                      ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)]/15 text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                  }`}
                >
                  {isRtl ? '1. تقسيم ملف إلى أجزاء + Manifest' : '1. Split File into Chunks'}
                </button>
                <button
                  type="button"
                  onClick={() => setSplitMergeSubTab('merge')}
                  className={`min-h-[40px] rounded-xl border px-4 py-2 text-xs font-medium ${
                    splitMergeSubTab === 'merge'
                      ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)]/15 text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                  }`}
                >
                  {isRtl ? '2. إعادة دمج الأجزاء (.part-001...)' : '2. Re-assemble Chunks (.part-001...)'}
                </button>
              </div>

              {splitMergeSubTab === 'split' ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--btn-primary)]">
                      <Upload className="h-4 w-4 text-[var(--accent-text)]" />
                      <span>
                        {splitSourceFile
                          ? `${splitSourceFile.name} (${formatBytes(splitSourceFile.size)})`
                          : isRtl
                            ? 'اختر الملف المراد تقسيمه'
                            : 'Select file to split'}
                      </span>
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            setSplitSourceFile(f);
                            setSplitBundle(null);
                          }
                        }}
                      />
                    </label>

                    <select
                      value={chunkPresetBytes}
                      onChange={(e) => setChunkPresetBytes(Number(e.target.value))}
                      className="min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                    >
                      <option value={1024 * 1024}>1 MB / part</option>
                      <option value={5 * 1024 * 1024}>5 MB / part</option>
                      <option value={10 * 1024 * 1024}>10 MB / part</option>
                      <option value={-1}>{isRtl ? 'حجم مخصص (KB)' : 'Custom size (KB)'}</option>
                    </select>

                    {chunkPresetBytes === -1 && (
                      <input
                        type="number"
                        min={1}
                        value={customChunkKb}
                        onChange={(e) => setCustomChunkKb(e.target.value)}
                        className="min-h-[42px] w-28 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                        placeholder="KB"
                      />
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={busy || !splitSourceFile}
                    onClick={() => void handleSplitFile()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--btn-primary)] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    {busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Scissors className="h-4 w-4" />}
                    <span>{isRtl ? 'تقسيم وتوليد حزمة الأجزاء' : 'Split & Build Parts Bundle'}</span>
                  </button>

                  {splitBundle && (
                    <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="text-sm text-[var(--text-primary)]">
                          {splitBundle.chunks.length} {isRtl ? 'جزء' : 'parts'} · SHA-256:{' '}
                          <span dir="ltr" className="font-mono text-xs text-[var(--text-secondary)]">
                            {splitBundle.originalSha256.slice(0, 16)}…
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            downloadBytes(
                              splitBundle.zipBytes,
                              'application/zip',
                              `${splitBundle.originalName}.split-parts.zip`
                            )
                          }
                          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--btn-primary)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{isRtl ? 'تنزيل كل الأجزاء + Manifest (ZIP)' : 'Download Parts + Manifest (ZIP)'}</span>
                        </button>
                      </div>

                      <div className="max-h-56 divide-y divide-[var(--border-subtle)] overflow-auto rounded-lg border border-[var(--border-subtle)]">
                        {splitBundle.chunks.map((c) => (
                          <div key={c.index} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                            <span dir="ltr" className="font-mono text-[var(--text-primary)]">
                              {c.partName} · {formatBytes(c.bytes.length)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                downloadBytes(c.bytes, 'application/octet-stream', c.partName)
                              }
                              className="min-h-[40px] rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                            >
                              {isRtl ? 'تنزيل الجزء' : 'Save Part'}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <label className="flex min-h-[96px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-center hover:border-[var(--btn-primary)]">
                    <Layers className="mb-1.5 h-5 w-5 text-[var(--accent-text)]" />
                    <span className="text-sm font-medium text-[var(--text-primary)]">
                      {mergeChunkFiles.length > 0
                        ? `${mergeChunkFiles.length} ${isRtl ? 'ملف محدد لإعادة الدمج' : 'files selected for merge'}`
                        : isRtl
                          ? 'اختر كل ملفات الأجزاء (.part-001, .part-002...) مع ملف manifest.json إن وُجد'
                          : 'Select all .part-001, .part-002... chunks (and optional .manifest.json)'}
                    </span>
                    <input
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        const list = Array.from(e.target.files ?? []);
                        if (list.length > 0) {
                          setMergeChunkFiles(list);
                          setMergeResult(null);
                        }
                      }}
                    />
                  </label>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                      {isRtl
                        ? 'بصمة SHA-256 الأصلية للتحقق بعد الدمج (تُقرأ تلقائيًا إذا أُرفق manifest.json):'
                        : 'Expected original SHA-256 (auto-read if .manifest.json is included):'}
                    </label>
                    <input
                      dir="ltr"
                      type="text"
                      value={mergeExpectedSha}
                      onChange={(e) => setMergeExpectedSha(e.target.value)}
                      placeholder={isRtl ? 'بصمة SHA-256 اختيارية للتحقق' : 'Optional SHA-256 checksum'}
                      className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 font-mono text-xs text-[var(--text-primary)]"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={busy || mergeChunkFiles.length === 0}
                    onClick={() => void handleMergeFiles()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--btn-primary)] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    {busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Layers className="h-4 w-4" />}
                    <span>{isRtl ? 'دمج الأجزاء واستعادة الملف الأصلي' : 'Re-assemble Original File'}</span>
                  </button>

                  {mergeResult && (
                    <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-1 text-xs">
                          <div className="font-semibold text-[var(--text-primary)]">
                            {mergeResult.outputFileName} · {formatBytes(mergeResult.mergedBytes.length)}
                          </div>
                          <div dir="ltr" className="font-mono text-[var(--text-secondary)]">
                            SHA-256: {mergeResult.sha256}
                          </div>
                          {mergeResult.verifiedExpectedSha !== null && (
                            <div
                              className={
                                mergeResult.verifiedExpectedSha
                                  ? 'font-semibold text-emerald-500'
                                  : 'font-semibold text-rose-500'
                              }
                            >
                              {mergeResult.verifiedExpectedSha
                                ? isRtl
                                  ? 'تم التحقق من سلامة الملف المدمج بنسبة 100%.'
                                  : '100% Verified against expected SHA-256.'
                                : isRtl
                                  ? 'تحذير: البصمة الناتجة لا تطابق البصمة المتوقعة!'
                                  : 'Warning: Re-assembled SHA-256 does not match expected checksum!'}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            downloadBytes(
                              mergeResult.mergedBytes,
                              'application/octet-stream',
                              mergeResult.outputFileName
                            )
                          }
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--btn-primary)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{isRtl ? 'تنزيل الملف المدمج' : 'Download Merged File'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default FileStage4Workbench;
