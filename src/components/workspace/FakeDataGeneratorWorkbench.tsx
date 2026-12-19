import React, { useCallback, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  exportFakeDataAsCsv,
  exportFakeDataAsJson,
  exportFakeDataAsSql,
  generateFakeTestData,
  type FakeDataLocale,
  type FakeFieldKey,
} from '../../lib/fakeDataGeneratorEngine.ts';

const FIELD_META: Array<{ key: FakeFieldKey; labelAr: string; labelEn: string }> = [
  { key: 'uuid', labelAr: 'UUID', labelEn: 'UUID' },
  { key: 'name', labelAr: 'الاسم الكامل', labelEn: 'Full Name' },
  { key: 'email', labelAr: 'البريد الإلكتروني', labelEn: 'Email' },
  { key: 'phone', labelAr: 'رقم الهاتف', labelEn: 'Phone' },
  { key: 'city', labelAr: 'المدينة', labelEn: 'City' },
  { key: 'company', labelAr: 'الشركة', labelEn: 'Company' },
  { key: 'date', labelAr: 'التاريخ', labelEn: 'Date' },
];

type ExportTab = 'table' | 'json' | 'csv' | 'sql';

function triggerDownload(content: string, mime: string, filename: string) {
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

export function FakeDataGeneratorWorkbench() {
  const { t } = useApp();
  const [count, setCount] = useState<number>(10);
  const [locale, setLocale] = useState<FakeDataLocale>('mixed');
  const [fields, setFields] = useState<FakeFieldKey[]>([
    'uuid',
    'name',
    'email',
    'phone',
    'city',
    'company',
    'date',
  ]);
  const [tableName, setTableName] = useState<string>('test_users');
  const [view, setView] = useState<ExportTab>('table');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [seedTick, setSeedTick] = useState<number>(0);

  const records = useMemo(
    () => generateFakeTestData({ count, locale, fields, tableName }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [count, locale, fields, tableName, seedTick]
  );

  const jsonOutput = useMemo(() => exportFakeDataAsJson(records), [records]);
  const csvOutput = useMemo(() => exportFakeDataAsCsv(records), [records]);
  const sqlOutput = useMemo(() => exportFakeDataAsSql(records, tableName), [records, tableName]);

  const toggleField = (key: FakeFieldKey) => {
    setFields((prev) => {
      if (prev.includes(key)) {
        if (prev.length === 1) return prev; // Keep at least 1 field
        return prev.filter((k) => k !== key);
      }
      return [...prev, key];
    });
  };

  const copyText = useCallback((value: string, key: string) => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
  }, []);

  const activeText = view === 'csv' ? csvOutput : view === 'sql' ? sqlOutput : jsonOutput;

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {t('مولد البيانات التجريبية للمطورين', 'Fake Test Data Generator')}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {t(
                  'ولّد حتى 100 سجل وهمي واقعي محليًا وصدّره فورًا بصيغة JSON أو CSV أو SQL INSERT.',
                  'Generate up to 100 realistic mock records locally and export straight to JSON, CSV, or SQL INSERT.'
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSeedTick((n) => n + 1)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg brand-gradient px-4 py-2 text-xs font-bold text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{t('توليد بيانات جديدة', 'Regenerate Data')}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
            <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
              <label htmlFor="fake-count-slider">{t('عدد السجلات', 'Record Count')}</label>
              <span className="font-mono-tabular text-base text-[var(--accent-text)]">{count}</span>
            </div>
            <input
              id="fake-count-slider"
              type="range"
              min={1}
              max={100}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="mt-2.5 w-full accent-[var(--btn-primary)]"
            />
            <div className="mt-1 flex justify-between font-mono-tabular text-[10px] text-[var(--text-secondary)]">
              <span>1</span>
              <span>25</span>
              <span>50</span>
              <span>100</span>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 space-y-2">
            <span className="block text-xs font-bold text-[var(--text-primary)]">
              {t('لغة الأسماء والمدن والشركات', 'Data Language')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {([
                { key: 'mixed', labelAr: 'مختلط', labelEn: 'Mixed' },
                { key: 'ar', labelAr: 'العربية', labelEn: 'Arabic' },
                { key: 'en', labelAr: 'English', labelEn: 'English' },
              ] as const).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setLocale(opt.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                    locale === opt.key
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t(opt.labelAr, opt.labelEn)}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 space-y-2">
            <label htmlFor="fake-sql-table" className="block text-xs font-bold text-[var(--text-primary)]">
              {t('اسم الجدول في تصدير SQL', 'SQL Table Name')}
            </label>
            <input
              id="fake-sql-table"
              type="text"
              dir="ltr"
              value={tableName}
              onChange={(e) => setTableName(e.target.value)}
              placeholder="test_users"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono-tabular text-xs text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
            />
          </div>
        </div>

        {/* Field Toggles */}
        <div className="flex flex-wrap gap-2">
          {FIELD_META.map((f) => {
            const active = fields.includes(f.key);
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => toggleField(f.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border border-[var(--btn-primary)] bg-[var(--purple-panel)]/50 text-[var(--accent-text)]'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                }`}
              >
                {t(f.labelAr, f.labelEn)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Export Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
        <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-0.5">
          {([
            { id: 'table', label: t('جدول المعاينة', 'Table') },
            { id: 'json', label: 'JSON' },
            { id: 'csv', label: 'CSV' },
            { id: 'sql', label: 'SQL INSERT' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                view === tab.id
                  ? 'bg-[var(--btn-primary)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => copyText(activeText, `copy-${view}`)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            {copiedKey === `copy-${view}` ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedKey === `copy-${view}` ? t('نُسخ!', 'Copied!') : t('نسخ المخرجات', 'Copy')}</span>
          </button>
          <button
            type="button"
            onClick={() => triggerDownload(jsonOutput, 'application/json;charset=utf-8', 'fake-test-data.json')}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Download className="h-3.5 w-3.5 text-amber-400" />
            <span>JSON</span>
          </button>
          <button
            type="button"
            onClick={() => triggerDownload('\uFEFF' + csvOutput, 'text/csv;charset=utf-8', 'fake-test-data.csv')}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Download className="h-3.5 w-3.5 text-emerald-500" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => triggerDownload(sqlOutput, 'application/sql;charset=utf-8', `${tableName || 'test_users'}.sql`)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-bold text-white"
          >
            <Download className="h-3.5 w-3.5" />
            <span>SQL</span>
          </button>
        </div>
      </div>

      {/* Preview Output */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        {view === 'table' ? (
          <div className="max-h-[440px] overflow-auto">
            <table className="w-full min-w-[680px] text-start text-xs">
              <thead className="sticky top-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-3 py-2 text-start">#</th>
                  {fields.map((f) => {
                    const meta = FIELD_META.find((m) => m.key === f);
                    return (
                      <th key={f} className="px-3 py-2 text-start font-bold">
                        {meta ? t(meta.labelAr, meta.labelEn) : f}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {records.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[var(--bg-elevated)]/60">
                    <td className="px-3 py-2 font-mono-tabular text-[var(--text-secondary)]">{idx + 1}</td>
                    {fields.map((f) => (
                      <td
                        key={f}
                        dir={f === 'uuid' || f === 'email' || f === 'phone' || f === 'date' ? 'ltr' : 'auto'}
                        className="px-3 py-2 font-mono-tabular text-[var(--text-primary)] whitespace-nowrap"
                      >
                        {row[f]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <pre
            dir="ltr"
            className="max-h-[440px] overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)] whitespace-pre select-all"
          >
            {activeText}
          </pre>
        )}
      </div>
    </div>
  );
}
