import { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Download,
  Globe,
  Hash,
  Link2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { SLUG_HASHTAG_SEO_UI } from '../../i18n/slugHashtagSeoStrings.ts';
import {
  analyzeSeoText,
  getSampleSeoText,
  type SlugMode,
  type SlugSeparator,
} from '../../lib/slugHashtagSeoEngine.ts';
import {
  QuickShortcutButton,
  QuickShortcutsStrip,
  StickyActionToolbar,
} from './ExcelWorkspaceChrome.tsx';

function downloadCsv(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SlugHashtagSeoWorkbench() {
  const { lang } = useApp();
  const ui = SLUG_HASHTAG_SEO_UI[lang];
  const isRtl = lang === 'ar';

  const initialSample = getSampleSeoText(isRtl);
  const [title, setTitle] = useState(initialSample.title);
  const [body, setBody] = useState(initialSample.body);
  const [baseUrl, setBaseUrl] = useState('https://example.com/blog/');
  const [slugMode, setSlugMode] = useState<SlugMode>('transliterate');
  const [separator, setSeparator] = useState<SlugSeparator>('-');
  const [lowercase, setLowercase] = useState(true);
  const [removeStopWords, setRemoveStopWords] = useState(true);
  const [maxLength, setMaxLength] = useState<number>(75);
  const [maxHashtags, setMaxHashtags] = useState<number>(12);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const analysis = useMemo(
    () =>
      analyzeSeoText(
        title,
        body,
        { mode: slugMode, separator, lowercase, removeStopWords, maxLength },
        maxHashtags
      ),
    [title, body, slugMode, separator, lowercase, removeStopWords, maxLength, maxHashtags]
  );

  const fullUrl = useMemo(() => {
    const cleanBase = baseUrl.trim() || 'https://example.com/';
    const withSlash = cleanBase.endsWith('/') ? cleanBase : `${cleanBase}/`;
    return `${withSlash}${analysis.slug}`;
  }, [baseUrl, analysis.slug]);

  const copyText = async (text: string, key: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard fallback omitted for iframe safety
    }
  };

  const handleSample = () => {
    const s = getSampleSeoText(isRtl);
    setTitle(s.title);
    setBody(s.body);
  };

  const handleClear = () => {
    setTitle('');
    setBody('');
  };

  const handleExportCsv = () => {
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const rows = [
      `\uFEFF${esc(ui.wordCol)},${esc(ui.countCol)},${esc(ui.densityCol)}`,
      ...analysis.keywords.map(
        (k) => `${esc(k.term)},${k.count},${k.densityPercent.toFixed(2)}%`
      ),
    ];
    downloadCsv(rows.join('\n'), 'seo-keywords-density.csv');
  };

  const buildReport = () =>
    [
      ui.toolbarTitle,
      '='.repeat(44),
      `URL Slug: ${analysis.slug}`,
      `Full URL: ${fullUrl}`,
      `${ui.wordsLabel}: ${analysis.wordCount} | ${ui.uniqueWordsLabel}: ${analysis.uniqueWordCount}`,
      `${ui.readTimeLabel}: ${analysis.readingTimeMinutes}${ui.minShort} ${analysis.readingTimeSeconds}${ui.secShort}`,
      '',
      `${ui.hashtagsTitle}:`,
      analysis.hashtags.join(' '),
      '',
      `${ui.keywordDensityTitle}:`,
      ...analysis.keywords.map(
        (k) => `- ${k.term}: ${k.count} (${k.densityPercent.toFixed(2)}%)`
      ),
    ].join('\n');

  const hasData = title.trim().length > 0 || body.trim().length > 0;
  const serpSnippet = body.trim().slice(0, 155) || title.trim().slice(0, 155);

  return (
    <div className="space-y-4">
      <StickyActionToolbar
        title={ui.toolbarTitle}
        localBadge={ui.localBadge}
        privacyNote={ui.privacyNote}
        secondaryActions={
          <>
            <button
              type="button"
              onClick={handleSample}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]/50"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>{ui.sampleBtn}</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-rose-500/40 hover:text-rose-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{ui.clearBtn}</span>
            </button>
          </>
        }
        primaryActions={
          <>
            <button
              type="button"
              disabled={!analysis.slug}
              onClick={() => copyText(analysis.slug, 'slug-top')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--btn-primary)] px-3 py-1.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-40"
            >
              {copiedKey === 'slug-top' ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
              <span>{copiedKey === 'slug-top' ? ui.copied : ui.copySlug}</span>
            </button>
            <button
              type="button"
              disabled={analysis.hashtags.length === 0}
              onClick={() => copyText(analysis.hashtags.join(' '), 'tags-top')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]/50 disabled:opacity-40"
            >
              {copiedKey === 'tags-top' ? <Check className="h-3.5 w-3.5" /> : <Hash className="h-3.5 w-3.5" />}
              <span>{copiedKey === 'tags-top' ? ui.copied : ui.copyTags}</span>
            </button>
            <button
              type="button"
              disabled={!hasData}
              onClick={() => copyText(buildReport(), 'report')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]/50 disabled:opacity-40"
            >
              {copiedKey === 'report' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedKey === 'report' ? ui.copied : ui.copyReport}</span>
            </button>
            <button
              type="button"
              disabled={analysis.keywords.length === 0}
              onClick={handleExportCsv}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]/50 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{ui.exportCsv}</span>
            </button>
          </>
        }
      />

      {/* Quick Slug Options */}
      <QuickShortcutsStrip label={ui.quickLabel}>
        <QuickShortcutButton
          active={slugMode === 'transliterate'}
          tone="violet"
          onClick={() => setSlugMode('transliterate')}
        >
          <span>{ui.transliterateMode}</span>
        </QuickShortcutButton>
        <QuickShortcutButton
          active={slugMode === 'keep-arabic'}
          tone="violet"
          onClick={() => setSlugMode('keep-arabic')}
        >
          <span>{ui.keepArabicMode}</span>
        </QuickShortcutButton>
        <span className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]" aria-hidden="true" />
        <QuickShortcutButton
          active={separator === '-'}
          tone="sky"
          onClick={() => setSeparator('-')}
        >
          <span>{ui.sepHyphen}</span>
        </QuickShortcutButton>
        <QuickShortcutButton
          active={separator === '_'}
          tone="sky"
          onClick={() => setSeparator('_')}
        >
          <span>{ui.sepUnderscore}</span>
        </QuickShortcutButton>
        <span className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]" aria-hidden="true" />
        <QuickShortcutButton
          active={lowercase}
          tone="emerald"
          onClick={() => setLowercase((v) => !v)}
        >
          <span>{ui.lowercaseToggle}</span>
        </QuickShortcutButton>
        <QuickShortcutButton
          active={removeStopWords}
          tone="amber"
          onClick={() => setRemoveStopWords((v) => !v)}
        >
          <span>{ui.removeStopWords}</span>
        </QuickShortcutButton>
      </QuickShortcutsStrip>

      {/* Split View: Input on Start | Live SEO Results on End */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left/Input Column */}
        <div className="space-y-4 xl:col-span-5">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3.5">
            <div>
              <label htmlFor="seo-title" className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]">
                {ui.titleLabel}
              </label>
              <input
                id="seo-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={ui.titlePlaceholder}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--btn-primary)]"
              />
            </div>

            <div>
              <label htmlFor="seo-body" className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]">
                {ui.bodyLabel}
              </label>
              <textarea
                id="seo-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={ui.bodyPlaceholder}
                rows={8}
                className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-sm leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--btn-primary)]"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="seo-base-url" className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                  {ui.baseUrlLabel}
                </label>
                <input
                  id="seo-base-url"
                  type="text"
                  dir="ltr"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-mono-tabular text-[var(--text-primary)] outline-none focus:border-[var(--btn-primary)]"
                />
              </div>

              <div>
                <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                  {ui.maxLenLabel}: <span className="font-mono-tabular text-[var(--text-primary)]">{maxLength === 0 ? ui.unlimitedLabel : maxLength}</span>
                </span>
                <div className="flex flex-wrap gap-1">
                  {[50, 75, 120, 0].map((len) => (
                    <button
                      key={len}
                      type="button"
                      onClick={() => setMaxLength(len)}
                      className={`cursor-pointer rounded-md border px-2 py-1 text-[11px] font-semibold ${
                        maxLength === len
                          ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {len === 0 ? ui.unlimitedLabel : len}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Live KPI Stats Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
              <p className="text-[11px] font-semibold text-[var(--text-secondary)]">{ui.wordsLabel}</p>
              <p className="mt-0.5 font-mono-tabular text-xl font-extrabold text-[var(--text-primary)]">
                {analysis.wordCount}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
              <p className="text-[11px] font-semibold text-[var(--text-secondary)]">{ui.uniqueWordsLabel}</p>
              <p className="mt-0.5 font-mono-tabular text-xl font-extrabold text-[var(--accent-text)]">
                {analysis.uniqueWordCount}
              </p>
            </div>
            <div className="col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:col-span-1">
              <p className="flex items-center gap-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                <Clock className="h-3.5 w-3.5" />
                <span>{ui.readTimeLabel}</span>
              </p>
              <p className="mt-0.5 font-mono-tabular text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                {analysis.readingTimeMinutes > 0 ? `${analysis.readingTimeMinutes}${ui.minShort} ` : ''}
                {analysis.readingTimeSeconds}
                {ui.secShort}
              </p>
            </div>
          </div>
        </div>

        {/* Right/Results Column */}
        <div className="space-y-4 xl:col-span-7">
          {/* Generated URL Slug & SERP Preview */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-[var(--accent-text)]" />
                <h3 className="text-sm font-bold text-[var(--text-primary)]">{ui.slugResultTitle}</h3>
              </div>
              <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                {analysis.slugLength} {ui.charsLabel}
              </span>
            </div>

            {!hasData ? (
              <p className="rounded-xl border border-dashed border-[var(--border-subtle)] py-6 text-center text-sm text-[var(--text-secondary)]">
                {ui.emptyPrompt}
              </p>
            ) : (
              <>
                <div className="flex items-center gap-2 rounded-xl border border-[var(--btn-primary)]/35 bg-[var(--bg-page)] p-2.5">
                  <code
                    dir={slugMode === 'keep-arabic' ? 'rtl' : 'ltr'}
                    className="flex-1 break-all text-sm font-bold text-[var(--accent-text)]"
                  >
                    {analysis.slug || '—'}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(analysis.slug, 'slug-box')}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[var(--purple-panel)] px-2.5 py-1.5 text-xs font-bold text-[var(--accent-text)] hover:opacity-85"
                  >
                    {copiedKey === 'slug-box' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedKey === 'slug-box' ? ui.copied : ui.copySlug}</span>
                  </button>
                </div>

                {/* Live SERP Preview */}
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
                  <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                    <Globe className="h-3.5 w-3.5" />
                    <span>{ui.serpPreviewTitle}</span>
                  </p>
                  <p dir="ltr" className="truncate text-xs text-emerald-700 dark:text-emerald-400">
                    {fullUrl}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-base font-bold text-indigo-600 dark:text-indigo-400">
                    {title || '—'}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {serpSnippet}
                    {body.trim().length > 155 ? '...' : ''}
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Hashtags Card */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Hash className="h-4 w-4 text-pink-500" />
                <h3 className="text-sm font-bold text-[var(--text-primary)]">{ui.hashtagsTitle}</h3>
              </div>
              <div className="flex items-center gap-1.5">
                {[5, 12, 20].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setMaxHashtags(cnt)}
                    className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono-tabular text-[11px] font-semibold ${
                      maxHashtags === cnt
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {cnt}
                  </button>
                ))}
              </div>
            </div>
            {analysis.hashtags.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">{ui.emptyPrompt}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {analysis.hashtags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => copyText(tag, tag)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50 hover:text-[var(--accent-text)]"
                  >
                    <span>{tag}</span>
                    {copiedKey === tag && <Check className="h-3 w-3 text-emerald-500" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Keyword Density Table */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <h3 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
              {ui.keywordDensityTitle}
            </h3>
            {analysis.keywords.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">{ui.emptyPrompt}</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-bold text-[var(--text-secondary)]">
                      <th className="px-3 py-2 text-start">{ui.wordCol}</th>
                      <th className="px-3 py-2 text-center">{ui.countCol}</th>
                      <th className="px-3 py-2 text-start">{ui.densityCol}</th>
                      <th className="px-3 py-2 text-center">{ui.statusCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.keywords.slice(0, 12).map((kw) => {
                      const isHigh = kw.densityPercent > 3;
                      return (
                        <tr
                          key={kw.term}
                          className="border-b border-[var(--border-subtle)] last:border-b-0"
                        >
                          <td className="px-3 py-2 font-bold text-[var(--text-primary)]">{kw.term}</td>
                          <td className="px-3 py-2 text-center font-mono-tabular text-[var(--text-secondary)]">
                            {kw.count}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[var(--bg-page)]">
                                <div
                                  className={`h-full rounded-full ${isHigh ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                  style={{ width: `${Math.min(100, kw.densityPercent * 14)}%` }}
                                />
                              </div>
                              <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                                {kw.densityPercent.toFixed(2)}%
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center">
                            <span
                              className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                isHigh
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {isHigh ? ui.highBadge : ui.goodBadge}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {analysis.bigrams.length > 0 && (
              <div className="mt-3 pt-3 border-t border-[var(--border-subtle)]">
                <p className="mb-2 text-xs font-bold text-[var(--text-secondary)]">{ui.bigramTitle}</p>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.bigrams.map((bg) => (
                    <span
                      key={bg.term}
                      className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)]"
                    >
                      {bg.term} <span className="font-mono-tabular text-[var(--accent-text)]">({bg.count})</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
