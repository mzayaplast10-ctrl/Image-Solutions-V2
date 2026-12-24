import React, { useMemo, useRef, useState } from 'react';
import {
  Bold,
  Check,
  Code,
  Copy,
  Download,
  Heading1,
  Heading2,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Table2,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  DEFAULT_MARKDOWN_AR,
  DEFAULT_MARKDOWN_EN,
  buildStandaloneHtmlDocument,
  countMarkdownStats,
  parseMarkdownBlocks,
  renderMarkdownToSafeHtml,
  type InlineToken,
  type MdBlock,
} from '../../lib/markdownEditorEngine.ts';
import { useHistory } from '../../hooks/useHistory.ts';
import { HistoryControls } from './HistoryControls.tsx';

function renderInlineReact(tokens: InlineToken[], keyPrefix: string): React.ReactNode {
  return tokens.map((tok, i) => {
    const key = `${keyPrefix}-${i}`;
    switch (tok.type) {
      case 'text':
        return <React.Fragment key={key}>{tok.value}</React.Fragment>;
      case 'bold':
        return <strong key={key} className="font-bold text-[var(--text-primary)]">{renderInlineReact(tok.children, key)}</strong>;
      case 'italic':
        return <em key={key} className="italic">{renderInlineReact(tok.children, key)}</em>;
      case 'strike':
        return <del key={key} className="line-through opacity-75">{renderInlineReact(tok.children, key)}</del>;
      case 'code':
        return (
          <code key={key} dir="ltr" className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[0.88em] text-[var(--accent-text)]">
            {tok.value}
          </code>
        );
      case 'link':
        return (
          <a
            key={key}
            href={tok.href}
            target={tok.href.startsWith('http') ? '_blank' : undefined}
            rel={tok.href.startsWith('http') ? 'noopener noreferrer' : undefined}
            className="font-medium text-[var(--accent-text)] underline underline-offset-2 hover:opacity-80"
          >
            {tok.text}
          </a>
        );
      case 'image':
        return <img key={key} src={tok.src} alt={tok.alt} className="my-2 max-h-80 rounded-lg border border-[var(--border-subtle)]" />;
    }
  });
}

function renderBlockReact(block: MdBlock, key: string): React.ReactNode {
  switch (block.type) {
    case 'heading': {
      const classes: Record<number, string> = {
        1: 'mt-3 mb-2 text-2xl font-extrabold text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-2',
        2: 'mt-4 mb-2 text-xl font-bold text-[var(--text-primary)]',
        3: 'mt-3 mb-1.5 text-lg font-bold text-[var(--text-primary)]',
        4: 'mt-3 mb-1 text-base font-bold text-[var(--text-primary)]',
        5: 'mt-2 mb-1 text-sm font-bold text-[var(--text-primary)]',
        6: 'mt-2 mb-1 text-xs font-bold uppercase text-[var(--text-secondary)]',
      };
      const Tag = `h${block.level}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
      return <Tag key={key} className={classes[block.level]}>{renderInlineReact(block.tokens, key)}</Tag>;
    }
    case 'paragraph':
      return <p key={key} className="my-2 text-sm leading-relaxed text-[var(--text-primary)]">{renderInlineReact(block.tokens, key)}</p>;
    case 'code':
      return (
        <pre key={key} dir="ltr" className="my-3 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-slate-950 p-4 text-left font-mono text-xs text-slate-100">
          <code>{block.value}</code>
        </pre>
      );
    case 'blockquote':
      return (
        <blockquote key={key} className="my-3 rounded-lg border-s-4 border-[var(--btn-primary)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-secondary)]">
          {block.blocks.map((b, idx) => renderBlockReact(b, `${key}-bq-${idx}`))}
        </blockquote>
      );
    case 'ul':
      return (
        <ul key={key} className="my-2 space-y-1.5 ps-5 text-sm text-[var(--text-primary)] list-disc">
          {block.items.map((item, idx) => (
            <li key={idx} className={typeof item.checked === 'boolean' ? 'list-none -ms-4 flex items-center gap-2' : ''}>
              {typeof item.checked === 'boolean' && (
                <input type="checkbox" readOnly checked={item.checked} className="h-4 w-4 accent-[var(--btn-primary)]" />
              )}
              <span>{renderInlineReact(item.tokens, `${key}-li-${idx}`)}</span>
            </li>
          ))}
        </ul>
      );
    case 'ol':
      return (
        <ol key={key} className="my-2 space-y-1.5 ps-5 text-sm text-[var(--text-primary)] list-decimal">
          {block.items.map((item, idx) => (
            <li key={idx}>{renderInlineReact(item.tokens, `${key}-ol-${idx}`)}</li>
          ))}
        </ol>
      );
    case 'table':
      return (
        <div key={key} className="my-3 overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
          <table className="w-full border-collapse text-xs">
            <thead className="bg-[var(--bg-page)]">
              <tr>
                {block.headers.map((h, i) => (
                  <th key={i} className="border-b border-[var(--border-subtle)] px-3 py-2 text-start font-bold text-[var(--text-primary)]">
                    {renderInlineReact(h, `${key}-th-${i}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {block.rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-[var(--text-primary)]">
                      {renderInlineReact(cell, `${key}-td-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'hr':
      return <hr key={key} className="my-4 border-[var(--border-subtle)]" />;
  }
}

export function LiveMarkdownWorkbench() {
  const { lang, t } = useApp();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const initialMd = lang === 'ar' ? DEFAULT_MARKDOWN_AR : DEFAULT_MARKDOWN_EN;
  const mdHistory = useHistory<string>(initialMd, {
    maxSteps: 20,
    debounceMs: 280,
    allowInTextInputs: true,
  });
  const markdown = mdHistory.state;
  const setMarkdown = mdHistory.set;
  const [docDir, setDocDir] = useState<'rtl' | 'ltr'>(lang === 'ar' ? 'rtl' : 'ltr');
  const [copiedHtml, setCopiedHtml] = useState(false);

  const blocks = useMemo(() => parseMarkdownBlocks(markdown), [markdown]);
  const stats = useMemo(() => countMarkdownStats(markdown), [markdown]);

  const insertSnippet = (before: string, after = '', fallback = '') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? markdown.length;
    const end = el.selectionEnd ?? markdown.length;
    const selected = markdown.slice(start, end) || fallback;
    const next = `${markdown.slice(0, start)}${before}${selected}${after}${markdown.slice(end)}`;
    setMarkdown(next, { immediate: true });
    window.requestAnimationFrame(() => {
      el.focus();
      const cursor = start + before.length + selected.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleCopyHtml = async () => {
    const html = renderMarkdownToSafeHtml(markdown);
    await navigator.clipboard.writeText(html);
    setCopiedHtml(true);
    window.setTimeout(() => setCopiedHtml(false), 1800);
  };

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const toolbarButtons = [
    { icon: Heading1, label: 'H1', action: () => insertSnippet('# ', '', t('عنوان رئيسي', 'Heading')) },
    { icon: Heading2, label: 'H2', action: () => insertSnippet('## ', '', t('عنوان فرعي', 'Subheading')) },
    { icon: Bold, label: t('عريض', 'Bold'), action: () => insertSnippet('**', '**', t('نص عريض', 'bold')) },
    { icon: Italic, label: t('مائل', 'Italic'), action: () => insertSnippet('*', '*', t('نص مائل', 'italic')) },
    { icon: Quote, label: t('اقتباس', 'Quote'), action: () => insertSnippet('> ', '', t('اقتباس', 'Quote')) },
    { icon: Code, label: t('كود', 'Code'), action: () => insertSnippet('`', '`', 'code') },
    { icon: List, label: t('قائمة', 'List'), action: () => insertSnippet('- ', '', t('عنصر قائمة', 'List item')) },
    { icon: ListOrdered, label: t('مرقمة', 'Ordered'), action: () => insertSnippet('1. ', '', t('عنصر أول', 'First item')) },
    { icon: Link2, label: t('رابط', 'Link'), action: () => insertSnippet('[', '](https://example.com)', t('نص الرابط', 'Link text')) },
    {
      icon: Table2,
      label: t('جدول', 'Table'),
      action: () =>
        insertSnippet(
          '\n| ' + t('العمود 1', 'Col 1') + ' | ' + t('العمود 2', 'Col 2') + ' |\n| --- | --- |\n| ' + t('قيمة 1', 'Val 1') + ' | ' + t('قيمة 2', 'Val 2') + ' |\n'
        ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {toolbarButtons.map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.label}
                type="button"
                title={btn.label}
                aria-label={btn.label}
                onClick={btn.action}
                className="inline-flex h-9 min-w-[36px] items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 text-[var(--text-primary)] hover:border-[var(--btn-primary)] hover:text-[var(--accent-text)]"
              >
                <Icon className="h-4 w-4" />
              </button>
            );
          })}
          <button
            type="button"
            title={t('مسح المحتوى', 'Clear')}
            aria-label={t('مسح المحتوى', 'Clear')}
            onClick={() => setMarkdown('', { immediate: true })}
            className="inline-flex h-9 min-w-[36px] items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 text-[var(--text-secondary)] hover:text-rose-500"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDocDir((d) => (d === 'rtl' ? 'ltr' : 'rtl'))}
            className="min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-bold text-[var(--text-primary)]"
          >
            {docDir === 'rtl' ? 'RTL' : 'LTR'}
          </button>
          <button
            type="button"
            onClick={() => void handleCopyHtml()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            {copiedHtml ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedHtml ? t('تم النسخ', 'Copied') : t('نسخ HTML', 'Copy HTML')}</span>
          </button>
          <button
            type="button"
            onClick={() => triggerDownload(markdown, 'document.md', 'text/markdown;charset=utf-8')}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--btn-primary)] px-3.5 text-xs font-bold text-white"
          >
            <Download className="h-3.5 w-3.5" />
            <span>.md</span>
          </button>
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                buildStandaloneHtmlDocument(markdown, docDir, t('مستند Markdown', 'Markdown Document')),
                'document.html',
                'text/html;charset=utf-8'
              )
            }
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg brand-gradient px-3.5 text-xs font-bold text-white"
          >
            <Download className="h-3.5 w-3.5" />
            <span>.html</span>
          </button>
        </div>
      </div>

      {/* Split Editor & Live Preview */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2.5 text-xs font-semibold text-[var(--text-secondary)]">
            <span>{t('محرر Markdown', 'Markdown Input')}</span>
            <span className="font-mono-tabular">
              {stats.words} {t('كلمة', 'words')} · {stats.chars} {t('حرف', 'chars')} · {stats.lines} {t('سطر', 'lines')}
            </span>
          </div>
          <textarea
            ref={textareaRef}
            dir={docDir}
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            placeholder={t('ابدأ كتابة Markdown هنا...', 'Start writing Markdown here...')}
            className="min-h-[460px] flex-1 resize-y bg-transparent p-4 font-mono text-sm leading-relaxed text-[var(--text-primary)] focus:outline-none"
          />
        </div>

        <div className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2.5 text-xs font-semibold text-[var(--text-secondary)]">
            <span>{t('المعاينة البصرية الفورية', 'Live Preview')}</span>
            <span>{docDir === 'rtl' ? t('من اليمين لليسار', 'RTL') : t('من اليسار لليمين', 'LTR')}</span>
          </div>
          <div dir={docDir} className="min-h-[460px] flex-1 overflow-y-auto p-5">
            {blocks.length > 0 ? (
              blocks.map((block, idx) => renderBlockReact(block, `md-${idx}`))
            ) : (
              <p className="text-sm text-[var(--text-secondary)]">
                {t('ستظهر المعاينة المنسقة هنا مباشرة أثناء الكتابة.', 'Formatted preview will appear live as you type.')}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5">
        <span className="text-xs text-[var(--text-secondary)]">
          {t('يدعم حتى 20 خطوة تراجع وإعادة (Ctrl+Z / Ctrl+Y)', 'Supports up to 20 Undo/Redo steps (Ctrl+Z / Ctrl+Y)')}
        </span>
        <HistoryControls
          canUndo={mdHistory.canUndo}
          canRedo={mdHistory.canRedo}
          onUndo={mdHistory.undo}
          onRedo={mdHistory.redo}
          historyCount={mdHistory.historyCount}
          futureCount={mdHistory.futureCount}
          onReset={() => setMarkdown(initialMd, { immediate: true })}
          compact
        />
      </div>
    </div>
  );
}
