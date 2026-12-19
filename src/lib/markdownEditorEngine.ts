import { escapeHtml } from './invoiceQuoteEngine.ts';

export type InlineToken =
  | { type: 'text'; value: string }
  | { type: 'bold'; children: InlineToken[] }
  | { type: 'italic'; children: InlineToken[] }
  | { type: 'strike'; children: InlineToken[] }
  | { type: 'code'; value: string }
  | { type: 'link'; text: string; href: string }
  | { type: 'image'; alt: string; src: string };

export type MdBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; tokens: InlineToken[] }
  | { type: 'paragraph'; tokens: InlineToken[] }
  | { type: 'code'; lang: string; value: string }
  | { type: 'blockquote'; blocks: MdBlock[] }
  | { type: 'ul'; items: Array<{ tokens: InlineToken[]; checked?: boolean }> }
  | { type: 'ol'; items: Array<{ tokens: InlineToken[] }> }
  | { type: 'table'; headers: InlineToken[][]; rows: InlineToken[][][] }
  | { type: 'hr' };

export function sanitizeMarkdownUrl(rawUrl: string, allowDataImage = false): string | null {
  const url = rawUrl.trim();
  if (!url) return null;
  if (url.startsWith('#') || (url.startsWith('/') && !url.startsWith('//'))) {
    return url;
  }
  if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/.test(url)) {
    return url;
  }
  try {
    const parsed = new URL(url);
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      (!allowDataImage && parsed.protocol === 'mailto:')
    ) {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function tokenizeInlineMarkdown(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let i = 0;

  while (i < text.length) {
    // Inline code `...`
    if (text[i] === '`') {
      const end = text.indexOf('`', i + 1);
      if (end > i + 1) {
        tokens.push({ type: 'code', value: text.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // Image ![alt](url)
    if (text[i] === '!' && text[i + 1] === '[') {
      const closeBracket = text.indexOf(']', i + 2);
      if (closeBracket > i + 1 && text[closeBracket + 1] === '(') {
        const closeParen = text.indexOf(')', closeBracket + 2);
        if (closeParen > closeBracket + 2) {
          const alt = text.slice(i + 2, closeBracket);
          const rawSrc = text.slice(closeBracket + 2, closeParen);
          const safe = sanitizeMarkdownUrl(rawSrc, true);
          if (safe) {
            tokens.push({ type: 'image', alt, src: safe });
          } else {
            tokens.push({ type: 'text', value: alt || rawSrc });
          }
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Link [text](url)
    if (text[i] === '[') {
      const closeBracket = text.indexOf(']', i + 1);
      if (closeBracket > i && text[closeBracket + 1] === '(') {
        const closeParen = text.indexOf(')', closeBracket + 2);
        if (closeParen > closeBracket + 2) {
          const label = text.slice(i + 1, closeBracket);
          const rawHref = text.slice(closeBracket + 2, closeParen);
          const safe = sanitizeMarkdownUrl(rawHref, false);
          if (safe) {
            tokens.push({ type: 'link', text: label, href: safe });
          } else {
            tokens.push({ type: 'text', value: label });
          }
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Bold **...** or __...__
    if ((text.startsWith('**', i) || text.startsWith('__', i))) {
      const marker = text.slice(i, i + 2);
      const end = text.indexOf(marker, i + 2);
      if (end > i + 2) {
        tokens.push({ type: 'bold', children: tokenizeInlineMarkdown(text.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }

    // Strikethrough ~~...~~
    if (text.startsWith('~~', i)) {
      const end = text.indexOf('~~', i + 2);
      if (end > i + 2) {
        tokens.push({ type: 'strike', children: tokenizeInlineMarkdown(text.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }

    // Italic *...* or _..._
    if ((text[i] === '*' || text[i] === '_') && text[i + 1] !== ' ') {
      const marker = text[i];
      const end = text.indexOf(marker, i + 1);
      if (end > i + 1) {
        tokens.push({ type: 'italic', children: tokenizeInlineMarkdown(text.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }

    // Accumulate plain text until next special token char
    let next = i + 1;
    while (next < text.length && !'`![]*_~'.includes(text[next])) {
      next += 1;
    }
    tokens.push({ type: 'text', value: text.slice(i, next) });
    i = next;
  }

  return tokens;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

export function parseMarkdownBlocks(markdown: string): MdBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MdBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'code', lang, value: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Heading #..######
    const hMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (hMatch) {
      blocks.push({
        type: 'heading',
        level: hMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6,
        tokens: tokenizeInlineMarkdown(hMatch[2].trim()),
      });
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', blocks: parseMarkdownBlocks(quoteLines.join('\n')) });
      continue;
    }

    // Table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^\|?[\s:-]+\|[\s|:-]+\|?$/.test(lines[i + 1].trim())
    ) {
      const headerCells = splitTableRow(line).map(tokenizeInlineMarkdown);
      i += 2;
      const bodyRows: InlineToken[][][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim().length > 0) {
        bodyRows.push(splitTableRow(lines[i]).map(tokenizeInlineMarkdown));
        i += 1;
      }
      blocks.push({ type: 'table', headers: headerCells, rows: bodyRows });
      continue;
    }

    // Unordered / Checklist
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: Array<{ tokens: InlineToken[]; checked?: boolean }> = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        const body = lines[i].trim().replace(/^[-*+]\s+/, '');
        const checkMatch = body.match(/^\[(x|X| )\]\s+(.*)$/);
        if (checkMatch) {
          items.push({
            checked: checkMatch[1].toLowerCase() === 'x',
            tokens: tokenizeInlineMarkdown(checkMatch[2]),
          });
        } else {
          items.push({ tokens: tokenizeInlineMarkdown(body) });
        }
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: Array<{ tokens: InlineToken[] }> = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const body = lines[i].trim().replace(/^\d+\.\s+/, '');
        items.push({ tokens: tokenizeInlineMarkdown(body) });
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph (join consecutive non-special lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('>') &&
      !/^(#{1,6})\s+/.test(lines[i].trim()) &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: 'paragraph', tokens: tokenizeInlineMarkdown(paraLines.join(' ')) });
  }

  return blocks;
}

function renderInlineTokensToHtml(tokens: InlineToken[]): string {
  return tokens
    .map((tok) => {
      switch (tok.type) {
        case 'text':
          return escapeHtml(tok.value);
        case 'bold':
          return `<strong>${renderInlineTokensToHtml(tok.children)}</strong>`;
        case 'italic':
          return `<em>${renderInlineTokensToHtml(tok.children)}</em>`;
        case 'strike':
          return `<del>${renderInlineTokensToHtml(tok.children)}</del>`;
        case 'code':
          return `<code>${escapeHtml(tok.value)}</code>`;
        case 'link':
          return `<a href="${escapeHtml(tok.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(tok.text)}</a>`;
        case 'image':
          return `<img src="${escapeHtml(tok.src)}" alt="${escapeHtml(tok.alt)}" />`;
      }
    })
    .join('');
}

function renderBlocksToHtml(blocks: MdBlock[]): string {
  return blocks
    .map((block) => {
      switch (block.type) {
        case 'heading':
          return `<h${block.level}>${renderInlineTokensToHtml(block.tokens)}</h${block.level}>`;
        case 'paragraph':
          return `<p>${renderInlineTokensToHtml(block.tokens)}</p>`;
        case 'code':
          return `<pre><code${block.lang ? ` class="language-${escapeHtml(block.lang)}"` : ''}>${escapeHtml(block.value)}</code></pre>`;
        case 'blockquote':
          return `<blockquote>${renderBlocksToHtml(block.blocks)}</blockquote>`;
        case 'ul':
          return `<ul>${block.items
            .map((item) => {
              const prefix =
                typeof item.checked === 'boolean'
                  ? `<input type="checkbox" ${item.checked ? 'checked ' : ''}disabled /> `
                  : '';
              return `<li>${prefix}${renderInlineTokensToHtml(item.tokens)}</li>`;
            })
            .join('')}</ul>`;
        case 'ol':
          return `<ol>${block.items.map((item) => `<li>${renderInlineTokensToHtml(item.tokens)}</li>`).join('')}</ol>`;
        case 'table':
          return `<table><thead><tr>${block.headers
            .map((h) => `<th>${renderInlineTokensToHtml(h)}</th>`)
            .join('')}</tr></thead><tbody>${block.rows
            .map(
              (r) => `<tr>${r.map((c) => `<td>${renderInlineTokensToHtml(c)}</td>`).join('')}</tr>`
            )
            .join('')}</tbody></table>`;
        case 'hr':
          return '<hr />';
      }
    })
    .join('\n');
}

export function renderMarkdownToSafeHtml(markdown: string): string {
  return renderBlocksToHtml(parseMarkdownBlocks(markdown));
}

export function buildStandaloneHtmlDocument(markdown: string, dir: 'rtl' | 'ltr', title = 'Document'): string {
  const bodyHtml = renderMarkdownToSafeHtml(markdown);
  const lang = dir === 'rtl' ? 'ar' : 'en';
  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(title)}</title>
<style>
  body { max-width: 820px; margin: 40px auto; padding: 0 20px; font-family: 'Cairo', 'Inter', system-ui, sans-serif; color: #0f172a; line-height: 1.7; }
  h1, h2, h3 { line-height: 1.3; margin-top: 1.4em; }
  code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 0.9em; }
  pre { background: #0f172a; color: #e2e8f0; padding: 14px; border-radius: 8px; overflow-x: auto; direction: ltr; text-align: left; }
  pre code { background: transparent; padding: 0; color: inherit; }
  blockquote { border-${dir === 'rtl' ? 'right' : 'left'}: 4px solid #7c3aed; margin: 1em 0; padding: 0.4em 1em; background: #f8fafc; color: #334155; }
  table { width: 100%; border-collapse: collapse; margin: 1em 0; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: ${dir === 'rtl' ? 'right' : 'left'}; }
  th { background: #f1f5f9; }
  img { max-width: 100%; height: auto; border-radius: 8px; }
</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

export function countMarkdownStats(markdown: string): { words: number; chars: number; lines: number } {
  const chars = markdown.length;
  const lines = markdown ? markdown.replace(/\r\n/g, '\n').split('\n').length : 0;
  const stripped = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_~>`|[\]()]/g, ' ')
    .trim();
  const words = stripped ? stripped.split(/\s+/).filter(Boolean).length : 0;
  return { words, chars, lines };
}

export const DEFAULT_MARKDOWN_AR = `# دليل المشروع السريع

مرحبًا بك في **محرر Markdown المباشر** مع دعم كامل للغة العربية (**RTL**) والإنجليزية (**LTR**).

> كل التعديلات تتم محليًا داخل متصفحك بدون رفع أي بيانات لأي خادم.

## المزايا الرئيسية
- [x] معاينة بصرية فورية وآمنة
- [x] شريط أدوات سريع للتنسيق والجداول
- [ ] تصدير المستند بصيغة \`.md\` أو \`.html\`

## مثال جدول
| الأداة | القسم | الحالة |
| --- | --- | --- |
| محرر Markdown | حلول النصوص | نشطة |
| منشئ الفواتير | حلول PDF | نشطة |

\`\`\`ts
console.log('مرحباً من محرر Markdown!');
\`\`\`

[زيارة قسم حلول النصوص](/sections/text)
`;

export const DEFAULT_MARKDOWN_EN = `# Quick Project Guide

Welcome to the **Live Markdown Editor** with full support for both English (**LTR**) and Arabic (**RTL**).

> Everything runs 100% locally in your browser with zero server uploads.

## Key Capabilities
- [x] Instant, XSS-safe live preview
- [x] Quick-insert toolbar for headings, lists, and tables
- [ ] Export directly as \`.md\` or standalone \`.html\`

## Sample Table
| Tool | Division | Status |
| --- | --- | --- |
| Live Markdown Editor | Text Solutions | Active |
| Invoice Generator | PDF Solutions | Active |

\`\`\`ts
console.log('Hello from Live Markdown Editor!');
\`\`\`

[Explore Text Solutions](/sections/text)
`;
