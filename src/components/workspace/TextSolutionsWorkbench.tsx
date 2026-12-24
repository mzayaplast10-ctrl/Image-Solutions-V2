import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlignRight,
  ArrowLeftRight,
  ArrowDownAZ,
  ArrowUpZA,
  CaseSensitive,
  Check,
  Clock,
  Copy,
  Download,
  Eraser,
  GitCompare,
  Mic,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  analyzeTextStats,
  applyTextCleanAction,
  convertTextCase,
  diffTexts,
  formatDiffAsPlainText,
  type DiffMode,
  type TextCaseAction,
  type TextCleanAction,
} from '../../lib/textSolutionsEngine.ts';
import { TEXT_HANDOFF_KEY } from '../../lib/textStage2Engine.ts';
import { useHistory } from '../../hooks/useHistory.ts';
import { HistoryControls } from './HistoryControls.tsx';

export type TextWorkbenchMode = 'word-counter' | 'text-cleaner' | 'text-diff' | 'text-case';

interface TextSolutionsWorkbenchProps {
  mode: TextWorkbenchMode;
}

const SAMPLE_AR_TEXT =
  'مرحباً بِكَ في مَنَصَّةِ حلول النُّصوص! هذه أداةٌ سَريعةٌ وَعَمَلِيَّةٌ لتحليلِ المحتوى العربي والإنجليزي.\n\nتُساعدك هذه الأداة على تحسين جودة المقالات، وتنظيف النصوص، ومقارنة النسخ المختلفة بسهولة تامة داخل المتصفح دون رفع أي بيانات إلى أي خادم خارجي. https://example.com/guide\n\nتُساعدك هذه الأداة على تحسين جودة المقالات، وتنظيف النصوص، ومقارنة النسخ المختلفة بسهولة تامة داخل المتصفح دون رفع أي بيانات إلى أي خادم خارجي. https://example.com/guide';

const SAMPLE_DIFF_ORIGINAL =
  'منصة حلول الصور والنصوص\nتحويل الصور وضغطها بسرعة\nمقارنة النصوص المحلية\nواجهة عربية وإنجليزية متكاملة';

const SAMPLE_DIFF_MODIFIED =
  'منصة حلول الصور والملفات والنصوص\nتحويل الصور وضغطها بسرعة فائقة\nمقارنة النصوص المحلية بدقة عالية\nواجهة عربية وإنجليزية متكاملة\nتصدير مباشر بصيغة TXT';

const SAMPLE_CASE_TEXT =
  'welcome to text solutions studio.\nmodern web tools make editing fast! ready to start?\nhero banner title\nuser_profile_card\nquick-export-button';

function downloadTextFile(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function TextSolutionsWorkbench({ mode }: TextSolutionsWorkbenchProps) {
  const { lang, t } = useApp();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = useCallback((value: string, key: string) => {
    if (!value) return;
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
  }, []);

  if (mode === 'word-counter') {
    return <WordCounterView copiedKey={copiedKey} onCopy={copyText} lang={lang === 'ar' ? 'ar' : 'en'} t={t} />;
  }
  if (mode === 'text-cleaner') {
    return <TextCleanerView copiedKey={copiedKey} onCopy={copyText} t={t} />;
  }
  if (mode === 'text-diff') {
    return <TextDiffView copiedKey={copiedKey} onCopy={copyText} t={t} />;
  }
  return <TextCaseView copiedKey={copiedKey} onCopy={copyText} t={t} />;
}

interface SharedViewProps {
  copiedKey: string | null;
  onCopy: (value: string, key: string) => void;
  t: (ar: string, en: string) => string;
}

/* ---------- 1. Word & Character Counter ---------- */

function WordCounterView({ copiedKey, onCopy, lang, t }: SharedViewProps & { lang: 'ar' | 'en' }) {
  const [text, setText] = useState('');
  const [excludeStopWords, setExcludeStopWords] = useState(true);

  const stats = useMemo(
    () => analyzeTextStats(text, { excludeStopWords, maxKeywords: 15 }),
    [text, excludeStopWords]
  );

  const reportText = useMemo(() => {
    const lines = [
      `${t('عدد الكلمات', 'Words')}: ${stats.words}`,
      `${t('الحروف (مع المسافات)', 'Characters (with spaces)')}: ${stats.charactersWithSpaces}`,
      `${t('الحروف (بدون مسافات)', 'Characters (no spaces)')}: ${stats.charactersWithoutSpaces}`,
      `${t('الجمل', 'Sentences')}: ${stats.sentences}`,
      `${t('الفقرات', 'Paragraphs')}: ${stats.paragraphs}`,
      `${t('الأسطر', 'Lines')}: ${stats.lines}`,
      `${t('وقت القراءة المقدر', 'Estimated Reading Time')}: ${t(stats.readingTimeLabelAr, stats.readingTimeLabelEn)}`,
      `${t('وقت التحدث المقدر', 'Estimated Speaking Time')}: ${t(stats.speakingTimeLabelAr, stats.speakingTimeLabelEn)}`,
    ];
    if (stats.topKeywords.length > 0) {
      lines.push('', t('أكثر الكلمات تكراراً:', 'Top Keywords:'));
      for (const kw of stats.topKeywords) {
        lines.push(`- ${kw.word}: ${kw.count} (${kw.percent}%)`);
      }
    }
    return lines.join('\n');
  }, [stats, t]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
          <AlignRight className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('عداد الكلمات والحروف وتحليل كثافة الكلمات', 'Word & Character Counter & Keyword Density')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'تحليل فوري للنصوص العربية والإنجليزية محلياً داخل متصفحك: الكلمات، الحروف، الجمل، الفقرات، وقت القراءة والتحدث، وأكثر الكلمات تكراراً.',
            'Instant local text analysis for Arabic and English: words, characters, sentences, paragraphs, reading/speaking time, and keyword density.'
          )}
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: t('الكلمات', 'Words'), value: stats.words.toLocaleString('en-US'), accent: true },
          { label: t('الحروف (بالمسافات)', 'Chars (w/ spaces)'), value: stats.charactersWithSpaces.toLocaleString('en-US') },
          { label: t('الحروف (بدون مسافات)', 'Chars (no spaces)'), value: stats.charactersWithoutSpaces.toLocaleString('en-US') },
          { label: t('الجمل', 'Sentences'), value: stats.sentences.toLocaleString('en-US') },
          { label: t('الفقرات', 'Paragraphs'), value: stats.paragraphs.toLocaleString('en-US') },
          { label: t('الكلمات الفريدة', 'Unique Words'), value: stats.uniqueWords.toLocaleString('en-US') },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-center"
          >
            <p className={`font-mono-tabular text-2xl font-bold ${card.accent ? 'text-[var(--accent-text)]' : 'text-[var(--text-primary)]'}`}>
              {card.value}
            </p>
            <p className="mt-1 text-xs font-semibold text-[var(--text-secondary)]">{card.label}</p>
          </div>
        ))}
      </div>

      {/* Reading & Speaking Time Banner */}
      <div className="flex flex-wrap items-center justify-center gap-6 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3 text-sm">
        <div className="flex items-center gap-2 text-[var(--text-primary)]">
          <Clock className="h-4 w-4 text-[var(--accent-text)]" />
          <span className="text-[var(--text-secondary)]">{t('وقت القراءة المقدر:', 'Reading time:')}</span>
          <strong className="font-mono-tabular">{lang === 'ar' ? stats.readingTimeLabelAr : stats.readingTimeLabelEn}</strong>
        </div>
        <div className="flex items-center gap-2 text-[var(--text-primary)]">
          <Mic className="h-4 w-4 text-emerald-500" />
          <span className="text-[var(--text-secondary)]">{t('وقت التحدث المقدر:', 'Speaking time:')}</span>
          <strong className="font-mono-tabular">{lang === 'ar' ? stats.speakingTimeLabelAr : stats.speakingTimeLabelEn}</strong>
        </div>
      </div>

      {/* Editor + Keyword Density */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="wc-input" className="text-sm font-bold text-[var(--text-primary)]">
              {t('أدخل أو الصق النص هنا', 'Enter or paste your text')}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setText(SAMPLE_AR_TEXT)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>{t('نص تجريبي', 'Sample')}</span>
              </button>
              <button
                type="button"
                onClick={() => onCopy(reportText, 'wc-report')}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg brand-gradient px-3 text-xs font-bold text-white"
              >
                {copiedKey === 'wc-report' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'wc-report' ? t('تم النسخ', 'Copied') : t('نسخ التقرير', 'Copy Report')}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadTextFile(reportText, 'text-analysis-report.txt')}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>.txt</span>
              </button>
              <button
                type="button"
                onClick={() => setText('')}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t('تفريغ', 'Clear')}</span>
              </button>
            </div>
          </div>

          <textarea
            id="wc-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={13}
            placeholder={t('ابدأ الكتابة أو الصق المقالة هنا لتحليلها فوراً...', 'Start typing or paste your article here to analyze instantly...')}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:border-[var(--btn-primary)] focus:outline-none"
          />
        </div>

        {/* Keyword Density Table */}
        <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:sticky lg:top-[72px] lg:col-span-5 lg:self-start">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {t('كثافة الكلمات المفتاحية', 'Keyword Density')}
            </h3>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={excludeStopWords}
                onChange={(e) => setExcludeStopWords(e.target.checked)}
                className="h-3.5 w-3.5 accent-[var(--btn-primary)]"
              />
              <span>{t('استبعاد حروف الجر والربط', 'Exclude stop words')}</span>
            </label>
          </div>

          {stats.topKeywords.length === 0 ? (
            <p className="py-10 text-center text-xs text-[var(--text-secondary)]">
              {t(
                'أضف نصاً لعرض أكثر الكلمات تكراراً ونسبتها المئوية.',
                'Enter some text to inspect your most repeated words and density.'
              )}
            </p>
          ) : (
            <div className="max-h-[340px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <tr>
                    <th className="py-2 text-start font-semibold">{t('الكلمة', 'Word')}</th>
                    <th className="py-2 text-center font-semibold">{t('التكرار', 'Count')}</th>
                    <th className="py-2 text-end font-semibold">{t('النسبة', 'Density')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {stats.topKeywords.map((kw) => (
                    <tr key={kw.word}>
                      <td className="py-2 font-semibold text-[var(--text-primary)]">{kw.word}</td>
                      <td className="py-2 text-center font-mono-tabular text-[var(--text-secondary)]">{kw.count}</td>
                      <td className="py-2 text-end font-mono-tabular font-bold text-[var(--accent-text)]">
                        {kw.percent.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- 2. Text Cleaner & Formatter ---------- */

function TextCleanerView({ copiedKey, onCopy, t }: SharedViewProps) {
  const cleanerHistory = useHistory<string>('', {
    maxSteps: 20,
    debounceMs: 280,
    allowInTextInputs: true,
  });
  const text = cleanerHistory.state;
  const setText = cleanerHistory.set;
  const [lastStats, setLastStats] = useState<{ beforeChars: number; afterChars: number } | null>(null);

  useEffect(() => {
    try {
      const handedOff = sessionStorage.getItem(TEXT_HANDOFF_KEY);
      if (handedOff) {
        cleanerHistory.reset(handedOff);
        sessionStorage.removeItem(TEXT_HANDOFF_KEY);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [cleanerHistory.reset]);

  const runAction = useCallback(
    (action: TextCleanAction) => {
      if (!text) return;
      const beforeChars = text.length;
      const next = applyTextCleanAction(text, action);
      setText(next, { immediate: true });
      setLastStats({ beforeChars, afterChars: next.length });
    },
    [setText, text]
  );

  const actions: Array<{ id: TextCleanAction; ar: string; en: string; primary?: boolean }> = [
    { id: 'clean-all', ar: 'تنظيف شامل دفعة واحدة', en: 'Clean All at Once', primary: true },
    { id: 'remove-diacritics', ar: 'إزالة التشكيل والمد', en: 'Remove Diacritics & Tatweel' },
    { id: 'remove-extra-spaces', ar: 'إزالة المسافات الزائدة', en: 'Remove Extra Spaces' },
    { id: 'remove-empty-lines', ar: 'حذف الأسطر الفارغة', en: 'Remove Empty Lines' },
    { id: 'remove-duplicate-lines', ar: 'حذف الأسطر المكررة', en: 'Remove Duplicate Lines' },
    { id: 'unify-arabic-letters', ar: 'توحيد الحروف (أإآ→ا، ة→ه، ى→ي)', en: 'Unify Arabic Letters' },
    { id: 'remove-punctuation', ar: 'إزالة الرموز وعلامات الترقيم', en: 'Remove Punctuation' },
    { id: 'remove-urls', ar: 'إزالة الروابط (URLs)', en: 'Remove URLs' },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
          <Eraser className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('تنظيف وتنسيق النصوص العربية والإنجليزية', 'Text Cleaner & Arabic Formatter')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'أزرار فورية لتنظيف النصوص دفعة واحدة أو بشكل منفصل: إزالة التشكيل والمد، المسافات الزائدة، الأسطر الفارغة والمكررة، توحيد الحروف العربية، وإزالة الرموز أو الروابط.',
            'One-click actions to clean text all at once or step-by-step: strip Arabic diacritics, trim whitespace, drop blank/duplicate lines, normalize Arabic letters, or strip URLs.'
          )}
        </p>
      </div>

      {/* Quick Action Buttons */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-wrap gap-2">
          {actions.map((act) => (
            <button
              key={act.id}
              type="button"
              disabled={!text}
              onClick={() => runAction(act.id)}
              className={`min-h-[38px] rounded-lg px-3.5 text-xs font-bold transition-colors disabled:opacity-50 ${
                act.primary
                  ? 'brand-gradient text-white'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--btn-primary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              {t(act.ar, act.en)}
            </button>
          ))}
        </div>
      </div>

      {/* Editor */}
      <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="cleaner-input" className="text-sm font-bold text-[var(--text-primary)]">
              {t('مساحة عمل النص', 'Text Workspace')}
            </label>
            {lastStats && (
              <span className="font-mono-tabular text-xs font-semibold text-emerald-500">
                {lastStats.beforeChars} → {lastStats.afterChars} {t('حرف', 'chars')} (
                {lastStats.afterChars - lastStats.beforeChars})
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setText(SAMPLE_AR_TEXT, { immediate: true });
                setLastStats(null);
              }}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>{t('نص تجريبي', 'Sample')}</span>
            </button>
            <button
              type="button"
              onClick={() => onCopy(text, 'cleaner-copy')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg brand-gradient px-3 text-xs font-bold text-white"
            >
              {copiedKey === 'cleaner-copy' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedKey === 'cleaner-copy' ? t('تم النسخ', 'Copied') : t('نسخ النتيجة', 'Copy')}</span>
            </button>
            <button
              type="button"
              disabled={!text}
              onClick={() => downloadTextFile(text, 'cleaned-text.txt')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>.txt</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setText('', { immediate: true });
                setLastStats(null);
              }}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('تفريغ', 'Clear')}</span>
            </button>
          </div>
        </div>

        <textarea
          id="cleaner-input"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setLastStats(null);
          }}
          rows={14}
          placeholder={t('الصق النص هنا ثم اضغط على أي زر تنظيف بالأعلى...', 'Paste your text here and click any cleanup button above...')}
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:border-[var(--btn-primary)] focus:outline-none"
        />
        <div className="flex flex-wrap items-center justify-end">
          <HistoryControls
            canUndo={cleanerHistory.canUndo}
            canRedo={cleanerHistory.canRedo}
            onUndo={() => {
              cleanerHistory.undo();
              setLastStats(null);
            }}
            onRedo={() => {
              cleanerHistory.redo();
              setLastStats(null);
            }}
            historyCount={cleanerHistory.historyCount}
            futureCount={cleanerHistory.futureCount}
            onReset={() => {
              setText('', { immediate: true });
              setLastStats(null);
            }}
            resetLabelAr="تفريغ"
            resetLabelEn="Clear"
            compact
          />
        </div>
      </div>
    </div>
  );
}

/* ---------- 3. Text Diff Checker ---------- */

function TextDiffView({ copiedKey, onCopy, t }: SharedViewProps) {
  const [original, setOriginal] = useState('');
  const [modified, setModified] = useState('');
  const [mode, setMode] = useState<DiffMode>('lines');
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(false);

  const result = useMemo(
    () => diffTexts(original, modified, { mode, ignoreWhitespace, ignoreCase }),
    [original, modified, mode, ignoreWhitespace, ignoreCase]
  );

  const plainDiff = useMemo(() => formatDiffAsPlainText(result, mode), [result, mode]);
  const hasContent = original.length > 0 || modified.length > 0;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
          <GitCompare className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('مقارنة النصوص وكشف الفروقات (Diff Checker)', 'Text Diff Checker & Comparison')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'قارن بين النص الأصلي والنص المعدّل محلياً واعرض الأجزاء المضافة باللون الأخضر والمحذوفة باللون الأحمر على مستوى السطور أو الكلمات.',
            'Compare original and modified text locally with added lines/words highlighted in green and removed ones in red.'
          )}
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
            <button
              type="button"
              onClick={() => setMode('lines')}
              className={`min-h-[34px] rounded-md px-3 text-xs font-bold ${
                mode === 'lines' ? 'bg-[var(--btn-primary)] text-white' : 'text-[var(--text-primary)]'
              }`}
            >
              {t('مقارنة بالسطور', 'Line by Line')}
            </button>
            <button
              type="button"
              onClick={() => setMode('words')}
              className={`min-h-[34px] rounded-md px-3 text-xs font-bold ${
                mode === 'words' ? 'bg-[var(--btn-primary)] text-white' : 'text-[var(--text-primary)]'
              }`}
            >
              {t('مقارنة بالكلمات', 'Word by Word')}
            </button>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={ignoreWhitespace}
              onChange={(e) => setIgnoreWhitespace(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--btn-primary)]"
            />
            <span>{t('تجاهل المسافات', 'Ignore whitespace')}</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={ignoreCase}
              onChange={(e) => setIgnoreCase(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--btn-primary)]"
            />
            <span>{t('تجاهل حالة الأحرف', 'Ignore case')}</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setOriginal(SAMPLE_DIFF_ORIGINAL);
              setModified(SAMPLE_DIFF_MODIFIED);
            }}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <span>{t('نموذج مقارنة', 'Sample Diff')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const prevOrig = original;
              setOriginal(modified);
              setModified(prevOrig);
            }}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>{t('تبديل', 'Swap')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOriginal('');
              setModified('');
            }}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{t('تفريغ', 'Clear')}</span>
          </button>
        </div>
      </div>

      {/* Dual Inputs */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <label htmlFor="diff-orig" className="block text-xs font-bold text-[var(--text-primary)]">
            {t('النص الأصلي', 'Original Text')}
          </label>
          <textarea
            id="diff-orig"
            value={original}
            onChange={(e) => setOriginal(e.target.value)}
            rows={10}
            placeholder={t('الصق النسخة الأصلية هنا...', 'Paste original text here...')}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:border-[var(--btn-primary)] focus:outline-none"
          />
        </div>

        <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <label htmlFor="diff-mod" className="block text-xs font-bold text-[var(--text-primary)]">
            {t('النص المعدّل', 'Modified Text')}
          </label>
          <textarea
            id="diff-mod"
            value={modified}
            onChange={(e) => setModified(e.target.value)}
            rows={10}
            placeholder={t('الصق النسخة المعدّلة هنا...', 'Paste modified text here...')}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:border-[var(--btn-primary)] focus:outline-none"
          />
        </div>
      </div>

      {/* Diff Output */}
      <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
            <h3 className="text-sm text-[var(--text-primary)]">{t('نتيجة المقارنة', 'Diff Result')}</h3>
            <span className="font-mono-tabular text-emerald-500">+{result.addedCount} {t('مضاف', 'added')}</span>
            <span className="font-mono-tabular text-rose-500">-{result.removedCount} {t('محذوف', 'removed')}</span>
            <span className="font-mono-tabular text-[var(--text-secondary)]">{result.unchangedCount} {t('متطابق', 'same')}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!hasContent}
              onClick={() => onCopy(plainDiff, 'diff-copy')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg brand-gradient px-3 text-xs font-bold text-white disabled:opacity-40"
            >
              {copiedKey === 'diff-copy' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedKey === 'diff-copy' ? t('تم النسخ', 'Copied') : t('نسخ الفروقات', 'Copy Diff')}</span>
            </button>
            <button
              type="button"
              disabled={!hasContent}
              onClick={() => downloadTextFile(plainDiff, 'text-diff-report.txt')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>.txt</span>
            </button>
          </div>
        </div>

        {!hasContent ? (
          <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
            {t('أدخل النصين أعلاه لعرض الفروقات فوراً بالألوان.', 'Enter both texts above to highlight differences immediately.')}
          </p>
        ) : mode === 'lines' ? (
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] font-mono-tabular text-xs">
            {result.chunks.map((ch, idx) => (
              <div
                key={idx}
                className={`flex gap-3 border-b border-[var(--border-subtle)]/40 px-3 py-1.5 last:border-b-0 ${
                  ch.kind === 'added'
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                    : ch.kind === 'removed'
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 line-through'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                <span className="w-4 shrink-0 select-none font-bold">
                  {ch.kind === 'added' ? '+' : ch.kind === 'removed' ? '-' : ' '}
                </span>
                <span className="whitespace-pre-wrap break-words">{ch.value || ' '}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-sm leading-8 whitespace-pre-wrap break-words">
            {result.chunks.map((ch, idx) => (
              <span
                key={idx}
                className={
                  ch.kind === 'added'
                    ? 'rounded bg-emerald-500/20 px-0.5 font-semibold text-emerald-600 dark:text-emerald-300'
                    : ch.kind === 'removed'
                    ? 'rounded bg-rose-500/20 px-0.5 text-rose-600 line-through dark:text-rose-300'
                    : 'text-[var(--text-primary)]'
                }
              >
                {ch.value}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- 4. Text Case Converter ---------- */

function TextCaseView({ copiedKey, onCopy, t }: SharedViewProps) {
  const caseHistory = useHistory<string>('', {
    maxSteps: 20,
    debounceMs: 280,
    allowInTextInputs: true,
  });
  const text = caseHistory.state;
  const setText = caseHistory.set;

  const runTransform = useCallback(
    (action: TextCaseAction) => {
      if (!text) return;
      setText(convertTextCase(text, action), { immediate: true });
    },
    [setText, text]
  );

  const caseButtons: Array<{ id: TextCaseAction; label: string; arHint?: string; icon?: 'asc' | 'desc' }> = [
    { id: 'uppercase', label: 'UPPERCASE' },
    { id: 'lowercase', label: 'lowercase' },
    { id: 'title', label: 'Title Case' },
    { id: 'sentence', label: 'Sentence case' },
    { id: 'camel', label: 'camelCase' },
    { id: 'snake', label: 'snake_case' },
    { id: 'kebab', label: 'kebab-case' },
    { id: 'reverse-text', label: 'Reverse Text', arHint: 'عكس النص' },
    { id: 'reverse-lines', label: 'Reverse Lines', arHint: 'قلب ترتيب الأسطر' },
    { id: 'sort-asc', label: 'Sort A→Z', arHint: 'فرز تصاعدي', icon: 'asc' },
    { id: 'sort-desc', label: 'Sort Z→A', arHint: 'فرز تنازلي', icon: 'desc' },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
          <CaseSensitive className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('تحويل حالة الأحرف وترتيب الأسطر', 'Text Case & Line Ordering Converter')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'حوّل النصوص الإنجليزية بين UPPERCASE وlowercase وTitle Case وSentence case وcamelCase وsnake_case وkebab-case، أو اعكس النص ورتّب الأسطر أبجدياً بضغطة زر.',
            'Convert English text across UPPERCASE, lowercase, Title Case, Sentence case, camelCase, snake_case, and kebab-case, plus reverse text or sort lines alphabetically.'
          )}
        </p>
      </div>

      {/* Case Buttons */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-wrap gap-2">
          {caseButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              disabled={!text}
              onClick={() => runTransform(btn.id)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 text-xs font-bold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
            >
              {btn.icon === 'asc' && <ArrowDownAZ className="h-3.5 w-3.5 text-[var(--accent-text)]" />}
              {btn.icon === 'desc' && <ArrowUpZA className="h-3.5 w-3.5 text-[var(--accent-text)]" />}
              <span>{btn.arHint ? t(btn.arHint, btn.label) : btn.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Editor */}
      <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="case-input" className="text-sm font-bold text-[var(--text-primary)]">
            {t('مساحة تحويل النص', 'Text Workspace')}
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setText(SAMPLE_CASE_TEXT, { immediate: true })}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>{t('نص تجريبي', 'Sample')}</span>
            </button>
            <button
              type="button"
              onClick={() => onCopy(text, 'case-copy')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg brand-gradient px-3 text-xs font-bold text-white"
            >
              {copiedKey === 'case-copy' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedKey === 'case-copy' ? t('تم النسخ', 'Copied') : t('نسخ النتيجة', 'Copy')}</span>
            </button>
            <button
              type="button"
              disabled={!text}
              onClick={() => downloadTextFile(text, 'converted-case-text.txt')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>.txt</span>
            </button>
            <button
              type="button"
              onClick={() => setText('', { immediate: true })}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('تفريغ', 'Clear')}</span>
            </button>
          </div>
        </div>

        <textarea
          id="case-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={13}
          placeholder={t('الصق النص هنا ثم اختر حالة الأحرف أو الترتيب المطلوب...', 'Paste text here and choose a case or line-ordering button above...')}
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:border-[var(--btn-primary)] focus:outline-none"
        />
        <div className="flex flex-wrap items-center justify-end">
          <HistoryControls
            canUndo={caseHistory.canUndo}
            canRedo={caseHistory.canRedo}
            onUndo={caseHistory.undo}
            onRedo={caseHistory.redo}
            historyCount={caseHistory.historyCount}
            futureCount={caseHistory.futureCount}
            onReset={() => setText('', { immediate: true })}
            resetLabelAr="تفريغ"
            resetLabelEn="Clear"
            compact
          />
        </div>
      </div>
    </div>
  );
}
