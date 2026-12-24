import React, { useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, FileSpreadsheet, Trash2, UploadCloud } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  cleanAndDeduplicateRows,
  exportCleanedListToCsv,
  exportCleanedListToXlsx,
  parseListInputFile,
  parseListPastedText,
  type CleanListOptions,
} from '../../lib/csvListCleanerEngine.ts';
import { useHistory } from '../../hooks/useHistory.ts';
import { HistoryControls } from './HistoryControls.tsx';

interface CsvHistoryState {
  rawRows: string[][];
  pastedText: string;
  opts: CleanListOptions;
}

const DEFAULT_CSV_OPTS: CleanListOptions = {
  hasHeader: true,
  keyColumn: 1,
  removeDuplicates: true,
  caseInsensitive: true,
  keepStrategy: 'first',
  removeEmptyRows: true,
  trimAndCollapseWhitespace: true,
  normalizeArabicDigits: true,
};

const SAMPLE_AR = `الاسم,البريد الإلكتروني,الهاتف,المدينة
أحمد محمد,ahmed@example.com,0501112233,الرياض
  سارة علي  ,SARA@example.com,٠٥٠٢٢٢٣٣٤٤,جدة

أحمد محمد,AHMED@EXAMPLE.COM,0501112233,الرياض
خالد عمر,khaled@example.com,0553334455,الدمام
سارة علي,sara@example.com,0502223344,جدة`;

const SAMPLE_EN = `Name,Email,Phone,City
Ahmed Ali,ahmed@example.com,+15551112233,Dubai
  Sara Hassan  ,SARA@example.com,+15552223344,Riyadh

Ahmed Ali,AHMED@EXAMPLE.COM,+15551112233,Dubai
Khaled Omar,khaled@example.com,+15553334455,Cairo
Sara Hassan,sara@example.com,+15552223344,Riyadh`;

export function CsvListCleanerWorkbench() {
  const { lang, t } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const initialText = lang === 'ar' ? SAMPLE_AR : SAMPLE_EN;
  const csvHistory = useHistory<CsvHistoryState>(
    {
      rawRows: parseListPastedText(initialText),
      pastedText: initialText,
      opts: DEFAULT_CSV_OPTS,
    },
    { maxSteps: 20, debounceMs: 250 }
  );
  const { rawRows, pastedText, opts } = csvHistory.state;
  const setOpts = (updater: (prev: CleanListOptions) => CleanListOptions) =>
    csvHistory.set((p) => ({ ...p, opts: updater(p.opts) }), { immediate: true });

  const [sheetName, setSheetName] = useState<string>('cleaned_list');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const result = useMemo(() => cleanAndDeduplicateRows(rawRows, opts), [rawRows, opts]);

  const handleFileUpload = async (file: File) => {
    setError(null);
    if (file.size > 25 * 1024 * 1024) {
      setError(t('الحد الأقصى لحجم الملف 25 ميجابايت.', 'Maximum file size is 25 MB.'));
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const parsed = await parseListInputFile(file.name, bytes);
      if (parsed.rows.length === 0) {
        setError(t('الملف لا يحتوي على صفوف بيانات صالحة.', 'The uploaded file contains no valid rows.'));
        return;
      }
      setSheetName(parsed.sheetName || 'cleaned_list');
      csvHistory.set(
        (prev) => ({
          ...prev,
          rawRows: parsed.rows,
          opts: {
            ...prev.opts,
            keyColumn:
              prev.opts.keyColumn === 'all'
                ? 'all'
                : Math.min(prev.opts.keyColumn, Math.max(0, (parsed.rows[0]?.length ?? 1) - 1)),
          },
        }),
        { immediate: true }
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t('تعذر قراءة الملف.', 'Failed to parse file.'));
    }
  };

  const handlePasteChange = (val: string) => {
    setError(null);
    csvHistory.set((p) => ({
      ...p,
      pastedText: val,
      rawRows: parseListPastedText(val),
    }));
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExportCsv = () => {
    const csv = exportCleanedListToCsv(result, opts.hasHeader);
    triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${sheetName}_clean.csv`);
  };

  const handleExportXlsx = () => {
    const bytes = exportCleanedListToXlsx(result, sheetName);
    triggerDownload(
      new Blob([bytes as unknown as BlobPart], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      `${sheetName}_clean.xlsx`
    );
  };

  const handleCopyCsv = async () => {
    const csv = exportCleanedListToCsv(result, opts.hasHeader).replace(/^\uFEFF/, '');
    await navigator.clipboard.writeText(csv);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Input Zone */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {t('رفع ملف CSV / Excel أو لصق القائمة', 'Upload CSV / XLSX or Paste List')}
            </h2>
            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.tsv,.txt,.xlsx"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileUpload(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg brand-gradient px-3.5 text-xs font-bold text-white"
              >
                <UploadCloud className="h-4 w-4" />
                <span>{t('رفع ملف', 'Upload File')}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  csvHistory.set((p) => ({ ...p, pastedText: '', rawRows: [] }), { immediate: true })
                }
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-rose-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t('مسح', 'Clear')}</span>
              </button>
            </div>
          </div>

          <textarea
            rows={7}
            value={pastedText}
            onChange={(e) => handlePasteChange(e.target.value)}
            placeholder={t('الصق صفوف CSV أو TSV هنا...', 'Paste CSV or TSV rows here...')}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 font-mono text-xs leading-relaxed text-[var(--text-primary)]"
          />

          {error && (
            <p role="alert" className="text-xs font-semibold text-rose-500">
              {error}
            </p>
          )}
        </div>

        {/* Cleaning Options */}
        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:sticky lg:top-[72px] lg:col-span-5 lg:self-start">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            {t('خيارات التنظيف وإزالة التكرار', 'Cleaning & Deduplication Options')}
          </h2>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[var(--text-secondary)]">
              {t('العمود المرجعي لإزالة التكرار', 'Deduplicate by Column')}
            </span>
            <select
              value={String(opts.keyColumn)}
              onChange={(e) =>
                setOpts((p) => ({
                  ...p,
                  keyColumn: e.target.value === 'all' ? 'all' : Number(e.target.value),
                }))
              }
              className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
            >
              <option value="all">{t('مطابقة الصف بالكامل', 'Entire Row')}</option>
              {result.headers.map((header, idx) => (
                <option key={idx} value={String(idx)}>
                  {header} (#{idx + 1})
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[var(--text-secondary)]">
              {t('عند وجود تكرار احتفظ بـ:', 'When duplicates exist, keep:')}
            </span>
            <select
              value={opts.keepStrategy}
              onChange={(e) => setOpts((p) => ({ ...p, keepStrategy: e.target.value as 'first' | 'last' }))}
              className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
            >
              <option value="first">{t('أول ظهور (الأقدم)', 'First occurrence')}</option>
              <option value="last">{t('آخر ظهور (الأحدث)', 'Last occurrence')}</option>
            </select>
          </label>

          <div className="space-y-2 pt-1 text-xs text-[var(--text-primary)]">
            {[
              { key: 'hasHeader', ar: 'الصف الأول يمثل عناوين الأعمدة', en: 'First row is header' },
              { key: 'removeDuplicates', ar: 'حذف الصفوف المكررة', en: 'Remove duplicate rows' },
              { key: 'caseInsensitive', ar: 'تجاهل حالة الأحرف (A/a)', en: 'Case-insensitive matching' },
              { key: 'removeEmptyRows', ar: 'حذف الصفوف الفارغة تماماً', en: 'Remove completely empty rows' },
              { key: 'trimAndCollapseWhitespace', ar: 'إزالة وتوحيد المسافات الزائدة', en: 'Trim & collapse extra spaces' },
              { key: 'normalizeArabicDigits', ar: 'توحيد الأرقام العربية (٠١٢ ← 012) للمقارنة', en: 'Normalize Arabic-Indic digits for matching' },
            ].map((item) => (
              <label key={item.key} className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(opts[item.key as keyof CleanListOptions])}
                  onChange={(e) =>
                    setOpts((p) => ({ ...p, [item.key]: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[var(--btn-primary)]"
                />
                <span>{t(item.ar, item.en)}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Report Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { labelAr: 'إجمالي السجلات قبل', labelEn: 'Rows Before', value: result.stats.dataRowsBefore, color: 'text-[var(--text-primary)]' },
          { labelAr: 'السجلات النظيفة بعد', labelEn: 'Clean Rows After', value: result.stats.dataRowsAfter, color: 'text-emerald-500' },
          { labelAr: 'مكررات محذوفة', labelEn: 'Duplicates Removed', value: result.stats.duplicatesRemoved, color: 'text-rose-500' },
          { labelAr: 'صفوف فارغة محذوفة', labelEn: 'Empty Removed', value: result.stats.emptyRowsRemoved, color: 'text-amber-500' },
          { labelAr: 'خلايا تم تنسيقها', labelEn: 'Cells Trimmed', value: result.stats.cellsTrimmed, color: 'text-[var(--accent-text)]' },
        ].map((stat) => (
          <div key={stat.labelEn} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-secondary)]">{t(stat.labelAr, stat.labelEn)}</div>
            <div className={`mt-1 font-mono-tabular text-2xl font-extrabold ${stat.color}`}>{stat.value}</div>
          </div>
        ))}
      </div>

      {/* Export Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="text-xs font-semibold text-[var(--text-secondary)]">
          {t(
            `معاينة أول ${Math.min(100, result.cleanedRows.length)} من أصل ${result.cleanedRows.length} سجل نظيف`,
            `Previewing first ${Math.min(100, result.cleanedRows.length)} of ${result.cleanedRows.length} clean rows`
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={result.cleanedRows.length === 0}
            onClick={() => void handleCopyCsv()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? t('تم النسخ', 'Copied') : t('نسخ CSV', 'Copy CSV')}</span>
          </button>
          <button
            type="button"
            disabled={result.cleanedRows.length === 0}
            onClick={handleExportCsv}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--btn-primary)] px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>{t('تحميل CSV (UTF-8 BOM)', 'Download CSV')}</span>
          </button>
          <button
            type="button"
            disabled={result.cleanedRows.length === 0}
            onClick={handleExportXlsx}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg brand-gradient px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{t('تحميل Excel (.xlsx)', 'Download Excel (.xlsx)')}</span>
          </button>
          <HistoryControls
            canUndo={csvHistory.canUndo}
            canRedo={csvHistory.canRedo}
            onUndo={csvHistory.undo}
            onRedo={csvHistory.redo}
            historyCount={csvHistory.historyCount}
            futureCount={csvHistory.futureCount}
            onReset={() =>
              csvHistory.set(
                {
                  rawRows: parseListPastedText(initialText),
                  pastedText: initialText,
                  opts: DEFAULT_CSV_OPTS,
                },
                { immediate: true }
              )
            }
            compact
          />
        </div>
      </div>

      {/* Preview Table */}
      <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]">
              <th className="p-3 text-center font-mono-tabular">#</th>
              {result.headers.map((h, i) => (
                <th key={i} className="p-3 text-start font-bold whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {result.cleanedRows.slice(0, 100).map((row, rIdx) => (
              <tr key={rIdx} className="hover:bg-[var(--bg-elevated)]/60">
                <td className="p-2.5 text-center font-mono-tabular text-[var(--text-secondary)]">{rIdx + 1}</td>
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="p-2.5 text-[var(--text-primary)]">
                    {cell || <span className="text-[var(--text-secondary)]">—</span>}
                  </td>
                ))}
              </tr>
            ))}
            {result.cleanedRows.length === 0 && (
              <tr>
                <td
                  colSpan={Math.max(2, result.headers.length + 1)}
                  className="p-8 text-center text-sm text-[var(--text-secondary)]"
                >
                  {t('ارفع ملفًا أو الصق صفوفًا لعرض النتيجة النظيفة.', 'Upload a file or paste rows to preview cleaned data.')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
