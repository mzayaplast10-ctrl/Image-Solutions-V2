import { useMemo, useState } from 'react';
import {
  ArrowDownAZ,
  ArrowRightLeft,
  ArrowUpZA,
  Check,
  Copy,
  Download,
  Hash,
  Link2,
  ListOrdered,
  Mail,
  Phone,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { BULK_TEXT_TRANSFORMER_UI } from '../../i18n/bulkTextTransformerStrings.ts';
import {
  buildEntitiesCsv,
  buildListCsv,
  extractEntitiesFromText,
  getSampleBulkList,
  transformBulkList,
  type ExtractEntityType,
  type ListTransformOptions,
  type SortMode,
} from '../../lib/bulkTextTransformerEngine.ts';
import {
  QuickShortcutButton,
  QuickShortcutsStrip,
  StickyActionToolbar,
} from './ExcelWorkspaceChrome.tsx';

function downloadFile(content: string, filename: string, mime: string) {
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

export function BulkTextTransformerWorkbench() {
  const { lang } = useApp();
  const ui = BULK_TEXT_TRANSFORMER_UI[lang];
  const isRtl = lang === 'ar';

  const [tab, setTab] = useState<'transform' | 'extract'>('transform');
  const [rawInput, setRawInput] = useState(() => getSampleBulkList(isRtl, 'transform'));
  const [extractInput, setExtractInput] = useState(() => getSampleBulkList(isRtl, 'extract'));
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [shuffleSeed, setShuffleSeed] = useState(0);

  const [opts, setOpts] = useState<ListTransformOptions>({
    sortMode: 'asc',
    trimLines: true,
    collapseSpaces: true,
    removeEmpty: true,
    removeDuplicates: true,
    dedupeIgnoreCase: true,
    dedupeNormalizeArabic: true,
    prefix: '',
    suffix: '',
    addLineNumbers: false,
    numberFormat: 'dot',
    findText: '',
    replaceText: '',
    findIgnoreCase: true,
    joinSeparator: '',
  });

  const transformResult = useMemo(
    () => {
      void shuffleSeed;
      return transformBulkList(rawInput, opts);
    },
    [rawInput, opts, shuffleSeed]
  );

  const entities = useMemo(() => extractEntitiesFromText(extractInput), [extractInput]);

  const entityTypes: Array<{
    key: ExtractEntityType;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    tone: string;
  }> = [
    { key: 'emails', label: ui.emailsLabel, icon: Mail, tone: 'text-sky-600 dark:text-sky-400' },
    { key: 'urls', label: ui.urlsLabel, icon: Link2, tone: 'text-violet-600 dark:text-violet-400' },
    { key: 'phones', label: ui.phonesLabel, icon: Phone, tone: 'text-emerald-600 dark:text-emerald-400' },
    { key: 'hashtags', label: ui.hashtagsLabel, icon: Hash, tone: 'text-pink-600 dark:text-pink-400' },
    { key: 'numbers', label: ui.numbersLabel, icon: ListOrdered, tone: 'text-amber-600 dark:text-amber-400' },
  ];

  const totalExtracted =
    entities.emails.length +
    entities.urls.length +
    entities.phones.length +
    entities.hashtags.length +
    entities.numbers.length;

  const setSort = (mode: SortMode) => {
    setOpts((prev) => ({ ...prev, sortMode: mode }));
    if (mode === 'shuffle') setShuffleSeed((s) => s + 1);
  };

  const toggleOpt = (key: keyof ListTransformOptions) => {
    setOpts((prev) => ({ ...prev, [key]: !prev[key] }));
  };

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
    if (tab === 'transform') {
      setRawInput(getSampleBulkList(isRtl, 'transform'));
    } else {
      setExtractInput(getSampleBulkList(isRtl, 'extract'));
    }
  };

  const handleClear = () => {
    if (tab === 'transform') setRawInput('');
    else setExtractInput('');
  };

  const buildAllExtractedText = () =>
    entityTypes
      .filter((t) => entities[t.key].length > 0)
      .map((t) => `[${t.label}]\n${entities[t.key].join('\n')}`)
      .join('\n\n');

  const handleExportTxt = () => {
    if (tab === 'transform') {
      downloadFile(transformResult.output, 'transformed-list.txt', 'text/plain;charset=utf-8');
    } else {
      downloadFile(buildAllExtractedText(), 'extracted-entities.txt', 'text/plain;charset=utf-8');
    }
  };

  const handleExportCsv = () => {
    if (tab === 'transform') {
      downloadFile(buildListCsv(transformResult.output, ui.outputTitle), 'transformed-list.csv', 'text/csv;charset=utf-8');
    } else {
      downloadFile(
        buildEntitiesCsv(entities, ['emails', 'urls', 'phones', 'hashtags', 'numbers']),
        'extracted-entities.csv',
        'text/csv;charset=utf-8'
      );
    }
  };

  const canExport = tab === 'transform' ? transformResult.output.length > 0 : totalExtracted > 0;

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
              disabled={!canExport}
              onClick={() =>
                copyText(
                  tab === 'transform' ? transformResult.output : buildAllExtractedText(),
                  'main-copy'
                )
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--btn-primary)] px-3 py-1.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-40"
            >
              {copiedKey === 'main-copy' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>
                {copiedKey === 'main-copy' ? ui.copied : tab === 'transform' ? ui.copyResult : ui.copyAll}
              </span>
            </button>
            <button
              type="button"
              disabled={!canExport}
              onClick={handleExportTxt}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]/50 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{ui.exportTxt}</span>
            </button>
            <button
              type="button"
              disabled={!canExport}
              onClick={handleExportCsv}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]/50 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{ui.exportCsv}</span>
            </button>
          </>
        }
      />

      {/* Mode Switch Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('transform')}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
            tab === 'transform'
              ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <ListOrdered className="h-4 w-4" />
          <span>{ui.transformTab}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('extract')}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
            tab === 'extract'
              ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Search className="h-4 w-4" />
          <span>{ui.extractTab}</span>
          {totalExtracted > 0 && (
            <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
              {totalExtracted}
            </span>
          )}
        </button>
      </div>

      {tab === 'transform' ? (
        <>
          {/* Quick Transform Controls Strip */}
          <QuickShortcutsStrip label={ui.quickLabel}>
            <QuickShortcutButton active={opts.sortMode === 'asc'} tone="violet" onClick={() => setSort('asc')}>
              <ArrowDownAZ className="h-3.5 w-3.5" />
              <span>{ui.sortAsc}</span>
            </QuickShortcutButton>
            <QuickShortcutButton active={opts.sortMode === 'desc'} tone="violet" onClick={() => setSort('desc')}>
              <ArrowUpZA className="h-3.5 w-3.5" />
              <span>{ui.sortDesc}</span>
            </QuickShortcutButton>
            <QuickShortcutButton active={opts.sortMode === 'none'} tone="violet" onClick={() => setSort('none')}>
              <span>{ui.sortNone}</span>
            </QuickShortcutButton>
            <QuickShortcutButton active={opts.sortMode === 'reverse'} tone="sky" onClick={() => setSort('reverse')}>
              <span>{ui.sortReverse}</span>
            </QuickShortcutButton>
            <QuickShortcutButton active={opts.sortMode === 'shuffle'} tone="sky" onClick={() => setSort('shuffle')}>
              <span>{ui.sortShuffle}</span>
            </QuickShortcutButton>
            <span className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]" aria-hidden="true" />
            <QuickShortcutButton active={opts.removeEmpty} tone="emerald" onClick={() => toggleOpt('removeEmpty')}>
              <span>{ui.removeEmpty}</span>
            </QuickShortcutButton>
            <QuickShortcutButton active={opts.removeDuplicates} tone="emerald" onClick={() => toggleOpt('removeDuplicates')}>
              <span>{ui.removeDuplicates}</span>
            </QuickShortcutButton>
            <QuickShortcutButton active={opts.addLineNumbers} tone="amber" onClick={() => toggleOpt('addLineNumbers')}>
              <span>{ui.addNumbers}</span>
            </QuickShortcutButton>
            <QuickShortcutButton active={opts.dedupeNormalizeArabic} tone="amber" onClick={() => toggleOpt('dedupeNormalizeArabic')}>
              <span>{ui.normArabicDedupe}</span>
            </QuickShortcutButton>
          </QuickShortcutsStrip>

          {/* Prefix / Suffix / Find / Replace Controls */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                {ui.prefixLabel}
              </label>
              <input
                type="text"
                value={opts.prefix}
                onChange={(e) => setOpts((p) => ({ ...p, prefix: e.target.value }))}
                placeholder={ui.prefixPlaceholder}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--btn-primary)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                {ui.suffixLabel}
              </label>
              <input
                type="text"
                value={opts.suffix}
                onChange={(e) => setOpts((p) => ({ ...p, suffix: e.target.value }))}
                placeholder={ui.suffixPlaceholder}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--btn-primary)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                {ui.findLabel}
              </label>
              <input
                type="text"
                value={opts.findText}
                onChange={(e) => setOpts((p) => ({ ...p, findText: e.target.value }))}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--btn-primary)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                {ui.replaceLabel}
              </label>
              <input
                type="text"
                value={opts.replaceText}
                onChange={(e) => setOpts((p) => ({ ...p, replaceText: e.target.value }))}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--btn-primary)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                {ui.joinLabel}
              </label>
              <select
                value={opts.joinSeparator}
                onChange={(e) =>
                  setOpts((p) => ({
                    ...p,
                    joinSeparator: e.target.value as ListTransformOptions['joinSeparator'],
                  }))
                }
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--btn-primary)]"
              >
                <option value="">{ui.newlineOpt}</option>
                <option value=", ">,</option>
                <option value="; ">;</option>
                <option value=" | ">|</option>
                <option value=" ">␣</option>
              </select>
            </div>
          </div>

          {/* Split View: Raw Input | Transformed Output */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label htmlFor="bulk-input" className="text-xs font-bold text-[var(--text-primary)]">
                  {ui.inputTitle}
                </label>
                <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                  {transformResult.inputLines} {ui.linesLabel}
                </span>
              </div>
              <textarea
                id="bulk-input"
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                placeholder={ui.inputPlaceholder}
                rows={12}
                className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-sm leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--btn-primary)]"
              />
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="bulk-output" className="text-xs font-bold text-[var(--text-primary)]">
                  {ui.outputTitle}
                </label>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-mono-tabular font-semibold text-emerald-600 dark:text-emerald-400">
                    {transformResult.outputLines} {ui.linesLabel}
                  </span>
                  {transformResult.removedEmptyCount > 0 && (
                    <span className="text-[var(--text-secondary)]">
                      (-{transformResult.removedEmptyCount} {ui.removedEmptyLabel})
                    </span>
                  )}
                  {transformResult.removedDuplicateCount > 0 && (
                    <span className="text-amber-600 dark:text-amber-400">
                      (-{transformResult.removedDuplicateCount} {ui.removedDupesLabel})
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={!transformResult.output}
                    onClick={() => setRawInput(transformResult.output)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-0.5 font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]/50 disabled:opacity-40"
                  >
                    <ArrowRightLeft className="h-3 w-3" />
                    <span>{ui.applyToInput}</span>
                  </button>
                </div>
              </div>
              <textarea
                id="bulk-output"
                readOnly
                value={transformResult.output}
                rows={12}
                className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-sm leading-relaxed text-[var(--text-primary)] outline-none"
              />
            </div>
          </div>
        </>
      ) : (
        /* Entity Extraction Split View */
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 xl:col-span-5">
            <label htmlFor="extract-input" className="mb-2 block text-xs font-bold text-[var(--text-primary)]">
              {ui.inputTitle}
            </label>
            <textarea
              id="extract-input"
              value={extractInput}
              onChange={(e) => setExtractInput(e.target.value)}
              placeholder={ui.extractPlaceholder}
              rows={13}
              className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-sm leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--btn-primary)]"
            />
          </div>

          <div className="space-y-3 xl:col-span-7">
            {totalExtracted === 0 && !extractInput.trim() ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] py-16 text-center text-sm text-[var(--text-secondary)]">
                {ui.extractPrompt}
              </div>
            ) : (
              entityTypes.map(({ key, label, icon: Icon, tone }) => {
                const items = entities[key];
                return (
                  <div
                    key={key}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Icon className={`h-4 w-4 ${tone}`} />
                        <span className="text-xs font-bold text-[var(--text-primary)]">{label}</span>
                        <span className="rounded-md bg-[var(--bg-page)] px-1.5 py-0.5 font-mono-tabular text-[11px] font-bold text-[var(--text-secondary)]">
                          {items.length}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={items.length === 0}
                        onClick={() => copyText(items.join('\n'), key)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]/50 disabled:opacity-35"
                      >
                        {copiedKey === key ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                        <span>{copiedKey === key ? ui.copied : ui.copyResult}</span>
                      </button>
                    </div>
                    {items.length === 0 ? (
                      <p className="text-[11px] text-[var(--text-secondary)]">{ui.noItemsFound}</p>
                    ) : (
                      <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                        {items.map((val) => (
                          <button
                            key={val}
                            type="button"
                            dir="ltr"
                            onClick={() => copyText(val, `${key}-${val}`)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-0.5 font-mono-tabular text-[11px] text-[var(--text-primary)] hover:border-[var(--btn-primary)]/50"
                          >
                            <span>{val}</span>
                            {copiedKey === `${key}-${val}` && (
                              <Check className="h-3 w-3 text-emerald-500" />
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
