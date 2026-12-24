import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Clock,
  Copy,
  Pause,
  Play,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  convertDateStringToTimestamp,
  convertTimestampInput,
  type TimestampUnit,
} from '../../lib/unixTimestampEngine.ts';

export function UnixTimestampWorkbench() {
  const { lang, t } = useApp();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [paused, setPaused] = useState(false);

  const [tsInput, setTsInput] = useState<string>(() => String(Math.floor(Date.now() / 1000)));
  const [tsUnit, setTsUnit] = useState<TimestampUnit>('auto');

  const [dateInput, setDateInput] = useState<string>(() => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  });
  const [interpretUtc, setInterpretUtc] = useState(false);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [paused]);

  const copyText = useCallback((value: string, key: string) => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
  }, []);

  const fromTimestamp = useMemo(
    () => convertTimestampInput(tsInput, tsUnit, nowMs),
    [nowMs, tsInput, tsUnit]
  );

  const fromDate = useMemo(
    () => convertDateStringToTimestamp(dateInput, interpretUtc, nowMs),
    [dateInput, interpretUtc, nowMs]
  );

  const liveSeconds = Math.floor(nowMs / 1000);

  return (
    <div className="space-y-6">
      {/* Live Current Timestamp Banner */}
      <div className="rounded-2xl border border-[var(--btn-primary)]/40 bg-[var(--purple-panel)]/35 p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--accent-text)]">
            <Clock className="h-5 w-5" />
            <span>{t('الوقت الحالي بصيغة Unix Timestamp', 'Current Live Unix Timestamp')}</span>
          </div>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            {paused ? <Play className="h-3.5 w-3.5 text-emerald-500" /> : <Pause className="h-3.5 w-3.5" />}
            <span>{paused ? t('استئناف', 'Resume') : t('إيقاف مؤقت', 'Pause')}</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            { key: 'live-sec', labelAr: 'بالثواني (Seconds)', labelEn: 'Seconds', value: String(liveSeconds) },
            { key: 'live-ms', labelAr: 'بالملي ثانية (Milliseconds)', labelEn: 'Milliseconds', value: String(nowMs) },
          ].map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3"
            >
              <div>
                <p className="text-xs text-[var(--text-secondary)]">{t(item.labelAr, item.labelEn)}</p>
                <p dir="ltr" className="mt-0.5 font-mono-tabular text-xl md:text-2xl font-bold text-[var(--text-primary)]">
                  {item.value}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText(item.value, item.key)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--btn-primary)] px-3.5 py-1.5 text-xs font-bold text-white"
              >
                {copiedKey === item.key ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === item.key ? t('نُسخ!', 'Copied!') : t('نسخ', 'Copy')}</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Converter Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
        {/* Timestamp -> Date */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
              <ArrowLeftRight className="h-4 w-4 text-[var(--accent-text)]" />
              <span>{t('من Timestamp إلى تاريخ ووقت', 'Timestamp → Readable Date')}</span>
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              dir="ltr"
              value={tsInput}
              onChange={(e) => setTsInput(e.target.value)}
              placeholder="1766000000"
              className="min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 font-mono-tabular text-sm text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
            />
            <select
              value={tsUnit}
              onChange={(e) => setTsUnit(e.target.value as TimestampUnit)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              <option value="auto">{t('كشف تلقائي', 'Auto-detect')}</option>
              <option value="seconds">{t('ثوانٍ', 'Seconds')}</option>
              <option value="milliseconds">{t('ملي ثانية', 'Milliseconds')}</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs">
            {[
              { labelAr: 'الآن', labelEn: 'Now', offsetSec: 0 },
              { labelAr: 'منذ ساعة', labelEn: '-1h', offsetSec: -3600 },
              { labelAr: 'منذ 3 أيام', labelEn: '-3d', offsetSec: -3 * 86400 },
              { labelAr: 'بعد أسبوع', labelEn: '+7d', offsetSec: 7 * 86400 },
            ].map((p) => (
              <button
                key={p.labelEn}
                type="button"
                onClick={() => setTsInput(String(liveSeconds + p.offsetSec))}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {t(p.labelAr, p.labelEn)}
              </button>
            ))}
          </div>

          {fromTimestamp.ok ? (
            <div className="space-y-2.5 text-xs">
              {[
                { key: 'utc-iso', label: t('توقيت ISO 8601 (UTC)', 'ISO 8601 (UTC)'), value: fromTimestamp.isoUtc },
                { key: 'utc-str', label: t('التوقيت العالمي UTC', 'UTC Readable'), value: fromTimestamp.utcReadable },
                { key: 'local-str', label: t('التوقيت المحلي للجهاز', 'Local Time'), value: fromTimestamp.localReadable },
                { key: 'rel-str', label: t('الوقت النسبي', 'Relative Time'), value: lang === 'ar' ? fromTimestamp.relativeAr : fromTimestamp.relativeEn },
              ].map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-[var(--text-secondary)]">{row.label}</p>
                    <p dir={row.key === 'rel-str' ? 'auto' : 'ltr'} className="mt-0.5 truncate font-mono-tabular font-bold text-[var(--text-primary)]">
                      {row.value}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(row.value, row.key)}
                    className="shrink-0 rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  >
                    {copiedKey === row.key ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-400">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{lang === 'ar' ? fromTimestamp.errorAr : fromTimestamp.errorEn}</span>
            </div>
          )}
        </div>

        {/* Date -> Timestamp */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
            <ArrowLeftRight className="h-4 w-4 text-emerald-500" />
            <span>{t('من تاريخ ووقت إلى Timestamp', 'Readable Date → Timestamp')}</span>
          </h2>

          <div className="space-y-3">
            <input
              type="datetime-local"
              step={1}
              dir="ltr"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 font-mono-tabular text-sm text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
            />

            <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={interpretUtc}
                onChange={(e) => setInterpretUtc(e.target.checked)}
                className="h-4 w-4 accent-[var(--btn-primary)]"
              />
              <span>{t('تفسير التاريخ المدخل بالتوقيت العالمي UTC بدل المحلي', 'Interpret input date/time as UTC instead of Local')}</span>
            </label>
          </div>

          {fromDate.ok ? (
            <div className="space-y-2.5 text-xs">
              {[
                { key: 'd-sec', label: t('Unix Timestamp (بالثواني)', 'Unix Seconds'), value: String(fromDate.unixSeconds) },
                { key: 'd-ms', label: t('Unix Timestamp (بالملي ثانية)', 'Unix Milliseconds'), value: String(fromDate.unixMilliseconds) },
                { key: 'd-iso', label: 'ISO 8601 (UTC)', value: fromDate.isoUtc },
                { key: 'd-rel', label: t('الوقت النسبي', 'Relative Time'), value: lang === 'ar' ? fromDate.relativeAr : fromDate.relativeEn },
              ].map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-[var(--text-secondary)]">{row.label}</p>
                    <p dir={row.key === 'd-rel' ? 'auto' : 'ltr'} className="mt-0.5 truncate font-mono-tabular font-bold text-[var(--text-primary)]">
                      {row.value}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(row.value, row.key)}
                    className="shrink-0 rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  >
                    {copiedKey === row.key ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-400">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{lang === 'ar' ? fromDate.errorAr : fromDate.errorEn}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
