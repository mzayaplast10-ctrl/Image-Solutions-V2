import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, Sparkles, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  REGEX_PRESETS,
  runRegexTester,
  type RegexFlagKey,
} from '../../lib/regexTesterEngine.ts';
import { useHistory } from '../../hooks/useHistory.ts';
import { HistoryControls } from './HistoryControls.tsx';

interface RegexState {
  pattern: string;
  flags: Record<RegexFlagKey, boolean>;
  sampleText: string;
}

const DEFAULT_REGEX_STATE: RegexState = {
  pattern: REGEX_PRESETS[0].pattern,
  flags: { ...REGEX_PRESETS[0].flags },
  sampleText: REGEX_PRESETS[0].sampleText,
};

const MATCH_COLORS = [
  'bg-violet-500/25 text-violet-200 border-b-2 border-violet-400',
  'bg-emerald-500/25 text-emerald-200 border-b-2 border-emerald-400',
  'bg-sky-500/25 text-sky-200 border-b-2 border-sky-400',
  'bg-amber-500/25 text-amber-200 border-b-2 border-amber-400',
];

const FLAG_META: Array<{ key: RegexFlagKey; labelAr: string; labelEn: string }> = [
  { key: 'g', labelAr: 'g (الكل)', labelEn: 'g (global)' },
  { key: 'i', labelAr: 'i (تجاهل الحالة)', labelEn: 'i (insensitive)' },
  { key: 'm', labelAr: 'm (متعدد الأسطر)', labelEn: 'm (multiline)' },
  { key: 's', labelAr: 's (نقطة تشمل السطر)', labelEn: 's (dotAll)' },
];

export function RegexTesterWorkbench() {
  const { lang, t } = useApp();
  const regexHistory = useHistory<RegexState>(DEFAULT_REGEX_STATE, {
    maxSteps: 20,
    debounceMs: 260,
    allowInTextInputs: true,
  });
  const { pattern, flags, sampleText } = regexHistory.state;
  const setPattern = (v: string) => regexHistory.set((p) => ({ ...p, pattern: v }));
  const setSampleText = (v: string, immediate = false) =>
    regexHistory.set((p) => ({ ...p, sampleText: v }), immediate ? { immediate: true } : undefined);
  const [copied, setCopied] = useState(false);

  const result = useMemo(
    () => runRegexTester(pattern, sampleText, flags),
    [flags, pattern, sampleText]
  );

  const toggleFlag = (key: RegexFlagKey) => {
    regexHistory.set(
      (prev) => ({ ...prev, flags: { ...prev.flags, [key]: !prev.flags[key] } }),
      { immediate: true }
    );
  };

  const applyPreset = (presetId: string) => {
    const preset = REGEX_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    regexHistory.set(
      {
        pattern: preset.pattern,
        flags: { ...preset.flags },
        sampleText: preset.sampleText,
      },
      { immediate: true }
    );
  };

  const copyPattern = () => {
    const flagStr = (['g', 'i', 'm', 's'] as RegexFlagKey[]).filter((k) => flags[k]).join('');
    navigator.clipboard.writeText(`/${pattern}/${flagStr}`).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-5">
      {/* Preset Library */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
          <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
          <span>{t('قوالب تعبيرات نمطية جاهزة بضغطة واحدة:', 'Ready-to-Use Regex Presets:')}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {REGEX_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)] hover:bg-[var(--bg-elevated)]"
            >
              {t(preset.nameAr, preset.nameEn)}
            </button>
          ))}
        </div>
      </div>

      {/* Pattern + Flags */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3">
            <span className="font-mono-tabular text-sm font-bold text-[var(--text-secondary)]">/</span>
            <input
              type="text"
              dir="ltr"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              spellCheck={false}
              placeholder="([a-z]+)"
              aria-label={t('التعبير النمطي Regex', 'Regular expression pattern')}
              className="w-full bg-transparent px-2 py-3 font-mono-tabular text-sm text-[var(--text-primary)] focus:outline-none"
            />
            <span className="font-mono-tabular text-sm font-bold text-[var(--text-secondary)]">
              /{(['g', 'i', 'm', 's'] as RegexFlagKey[]).filter((k) => flags[k]).join('')}
            </span>
          </div>

          <button
            type="button"
            onClick={copyPattern}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? t('نُسخ!', 'Copied!') : t('نسخ التعبير', 'Copy Regex')}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {FLAG_META.map((fm) => (
            <button
              key={fm.key}
              type="button"
              onClick={() => toggleFlag(fm.key)}
              className={`rounded-lg px-3 py-1.5 font-mono-tabular text-xs font-bold transition-colors ${
                flags[fm.key]
                  ? 'bg-[var(--btn-primary)] text-white'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t(fm.labelAr, fm.labelEn)}
            </button>
          ))}
        </div>

        {!result.ok && (
          <div role="alert" className="rounded-xl border border-rose-500/45 bg-rose-500/10 p-4 text-xs text-rose-400 space-y-1">
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{lang === 'ar' ? result.hintAr : result.hintEn}</span>
            </div>
            <p className="font-mono-tabular opacity-90" dir="ltr">{result.message}</p>
          </div>
        )}
      </div>

      {/* Test Text & Live Highlighted Preview */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              {t('نص الاختبار', 'Test Input Text')}
            </span>
            <button
              type="button"
              onClick={() => setSampleText('', true)}
              className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('مسح', 'Clear')}</span>
            </button>
          </div>
          <textarea
            value={sampleText}
            onChange={(e) => setSampleText(e.target.value)}
            dir="auto"
            spellCheck={false}
            className="h-[220px] w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
          />
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[var(--text-primary)]">
              {t('معاينة التطابقات المظللة بالألوان', 'Live Highlighted Matches')}
            </span>
            <span className="font-mono-tabular text-[var(--accent-text)]">
              {result.ok ? `${result.matches.length} ${t('تطابق', 'matches')}` : '—'}
            </span>
          </div>
          <div
            dir="auto"
            className="h-[220px] overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap break-words"
          >
            {result.ok ? (
              result.segments.length > 0 ? (
                result.segments.map((seg, i) =>
                  seg.isMatch ? (
                    <mark
                      key={i}
                      className={`rounded px-0.5 font-semibold ${MATCH_COLORS[(seg.matchIndex ?? 0) % MATCH_COLORS.length]}`}
                    >
                      {seg.text}
                    </mark>
                  ) : (
                    <span key={i}>{seg.text}</span>
                  )
                )
              ) : (
                <span className="text-[var(--text-secondary)]">
                  {t('أدخل نصًا وتعبيرًا نمطيًا لعرض التطابقات.', 'Enter text and a regex pattern to inspect matches.')}
                </span>
              )
            ) : (
              <span className="text-rose-400">{t('أصلح خطأ التعبير لعرض النتائج.', 'Fix the regex error to highlight matches.')}</span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <HistoryControls
          canUndo={regexHistory.canUndo}
          canRedo={regexHistory.canRedo}
          onUndo={regexHistory.undo}
          onRedo={regexHistory.redo}
          historyCount={regexHistory.historyCount}
          futureCount={regexHistory.futureCount}
          onReset={() => regexHistory.set(DEFAULT_REGEX_STATE, { immediate: true })}
          compact
        />
      </div>

      {/* Matches & Capture Groups Breakdown */}
      {result.ok && result.matches.length > 0 && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            {t(`تفاصيل التطابقات والمجموعات (${result.matches.length})`, `Matches & Capture Groups (${result.matches.length})`)}
          </h3>
          {result.truncated && (
            <p className="text-xs text-amber-400">
              {t('تم عرض أول 500 تطابق للحفاظ على سرعة المتصفح.', 'Showing the first 500 matches for smooth browser performance.')}
            </p>
          )}
          <div className="max-h-[280px] overflow-auto space-y-2">
            {result.matches.map((m, idx) => (
              <div
                key={`${m.index}-${idx}`}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-xs space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-tabular font-bold text-[var(--text-primary)]" dir="ltr">
                    #{idx + 1} · "{m.match}"
                  </span>
                  <span className="font-mono-tabular text-[var(--text-secondary)]">
                    index {m.index}..{m.end}
                  </span>
                </div>
                {m.groups.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {m.groups.map((grp, gIdx) => (
                      <span
                        key={gIdx}
                        dir="ltr"
                        className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono-tabular text-[11px] text-[var(--accent-text)]"
                      >
                        ${gIdx + 1}: {grp ?? 'undefined'}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
