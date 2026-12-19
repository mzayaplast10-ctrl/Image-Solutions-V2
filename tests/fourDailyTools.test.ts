import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInvoicePrintableHtml,
  calculateInvoiceTotals,
  createDefaultInvoice,
  sanitizeLogoDataUrl,
} from '../src/lib/invoiceQuoteEngine.ts';
import {
  buildCvPrintableHtml,
  buildEnglishAtsPdfBytes,
  createDefaultCv,
  evaluateAtsReadiness,
  splitSkillsList,
} from '../src/lib/cvResumeEngine.ts';
import {
  cleanAndDeduplicateRows,
  exportCleanedListToCsv,
  exportCleanedListToXlsx,
  parseListInputFile,
} from '../src/lib/csvListCleanerEngine.ts';
import {
  buildStandaloneHtmlDocument,
  countMarkdownStats,
  DEFAULT_MARKDOWN_AR,
  parseMarkdownBlocks,
  renderMarkdownToSafeHtml,
  sanitizeMarkdownUrl,
} from '../src/lib/markdownEditorEngine.ts';

describe('Invoice & Quote Generator Engine', () => {
  it('calculates per-line discount, VAT after discount, rounding, and negative clamping', () => {
    const totals = calculateInvoiceTotals([
      { id: '1', description: 'Design', quantity: 2, unitPrice: 100, discountPercent: 10, taxPercent: 15 },
      { id: '2', description: 'Invalid negative', quantity: -3, unitPrice: 50, discountPercent: 150, taxPercent: -5 },
      { id: '3', description: 'Fractional', quantity: 3, unitPrice: 33.335, discountPercent: 0, taxPercent: 15 },
    ]);

    assert.equal(totals.lines[0].grossAmount, 200);
    assert.equal(totals.lines[0].discountAmount, 20);
    assert.equal(totals.lines[0].taxableAmount, 180);
    assert.equal(totals.lines[0].taxAmount, 27);
    assert.equal(totals.lines[0].lineTotal, 207);

    // Negative qty clamped to 0, discount clamped to 100, tax clamped to 0
    assert.equal(totals.lines[1].quantity, 0);
    assert.equal(totals.lines[1].discountPercent, 100);
    assert.equal(totals.lines[1].taxPercent, 0);
    assert.equal(totals.lines[1].lineTotal, 0);

    // Rounding check
    assert.equal(totals.lines[2].grossAmount, 100.01);
    assert.equal(totals.subtotal, 300.01);
    assert.equal(totals.totalDiscount, 20);
    assert.equal(totals.totalTaxable, 280.01);
    assert.equal(totals.grandTotal, Math.round((totals.totalTaxable + totals.totalTax) * 100) / 100);
  });

  it('sanitizes logo data URLs and escapes XSS in printable HTML for RTL and LTR', () => {
    assert.equal(sanitizeLogoDataUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeLogoDataUrl('data:image/svg+xml;base64,PHN2Zz4='), null);
    const validPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=';
    assert.equal(sanitizeLogoDataUrl(validPng), validPng);

    const arDoc = createDefaultInvoice('ar');
    arDoc.seller.name = '<script>alert("xss")</script>';
    arDoc.logoDataUrl = validPng;
    const arHtml = buildInvoicePrintableHtml(arDoc, calculateInvoiceTotals(arDoc.items));
    assert.ok(arHtml.includes('dir="rtl"'));
    assert.ok(arHtml.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));
    assert.ok(!arHtml.includes('<script>alert'));
    assert.ok(arHtml.includes(`<img src="${validPng}"`));

    const enDoc = createDefaultInvoice('en');
    enDoc.docType = 'quote';
    const enHtml = buildInvoicePrintableHtml(enDoc, calculateInvoiceTotals(enDoc.items));
    assert.ok(enHtml.includes('dir="ltr"'));
    assert.ok(enHtml.includes('PRICE QUOTE'));
  });
});

describe('ATS CV & Resume Builder Engine', () => {
  it('scores complete CVs highly and penalizes missing sections', () => {
    const full = createDefaultCv('en');
    const fullScore = evaluateAtsReadiness(full);
    assert.equal(fullScore.score, 100);
    assert.equal(fullScore.tips.length, 0);

    const sparse = {
      ...full,
      summary: 'Too short',
      experiences: [],
      educations: [],
      skills: 'Excel',
    };
    const sparseScore = evaluateAtsReadiness(sparse);
    assert.ok(sparseScore.score < 50);
    assert.ok(sparseScore.tips.length >= 4);
  });

  it('splits Arabic/English skill delimiters and escapes printable HTML', () => {
    assert.deepEqual(splitSkillsList('SQL، Python, Excel; React\nFigma'), [
      'SQL',
      'Python',
      'Excel',
      'React',
      'Figma',
    ]);

    const cv = createDefaultCv('ar');
    cv.fullName = '<b>Omar</b><script>x</script>';
    const html = buildCvPrintableHtml(cv);
    assert.ok(html.includes('dir="rtl"'));
    assert.ok(!html.includes('<script>x</script>'));
    assert.ok(html.includes('&lt;b&gt;Omar&lt;/b&gt;'));
  });

  it('builds a valid pure-vector A4 PDF via pdf-lib for English resumes', async () => {
    const enCv = createDefaultCv('en');
    const bytes = await buildEnglishAtsPdfBytes(enCv);
    assert.ok(bytes.length > 500);
    const header = new TextDecoder().decode(bytes.slice(0, 5));
    assert.equal(header, '%PDF-');
  });
});

describe('CSV & Excel List Cleaner & Deduplicator Engine', () => {
  it('deduplicates by key column with keep-first/last, whitespace cleanup, and Arabic digit normalization', () => {
    const rows = [
      ['Name', 'Phone', 'Email'],
      ['  Ahmed   Ali  ', '٠٥٠١٢٣٤٥٦٧', 'AHMED@EXAMPLE.COM'],
      ['', '   ', ''],
      ['Ahmed Duplicate', '0501234567', 'ahmed@example.com'],
      ['Sara', '0559998888', 'sara@example.com'],
    ];

    const firstRes = cleanAndDeduplicateRows(rows, {
      hasHeader: true,
      keyColumn: 1,
      removeDuplicates: true,
      caseInsensitive: true,
      keepStrategy: 'first',
      removeEmptyRows: true,
      trimAndCollapseWhitespace: true,
      normalizeArabicDigits: true,
    });

    assert.deepEqual(firstRes.headers, ['Name', 'Phone', 'Email']);
    assert.equal(firstRes.stats.emptyRowsRemoved, 1);
    assert.equal(firstRes.stats.duplicatesRemoved, 1);
    assert.equal(firstRes.cleanedRows.length, 2);
    assert.equal(firstRes.cleanedRows[0][0], 'Ahmed Ali');
    assert.equal(firstRes.removedDuplicates[0][0], 'Ahmed Duplicate');

    const lastRes = cleanAndDeduplicateRows(rows, {
      hasHeader: true,
      keyColumn: 2,
      removeDuplicates: true,
      caseInsensitive: true,
      keepStrategy: 'last',
      removeEmptyRows: true,
      trimAndCollapseWhitespace: true,
      normalizeArabicDigits: false,
    });
    assert.equal(lastRes.cleanedRows.length, 2);
    assert.equal(lastRes.cleanedRows[0][0], 'Ahmed Duplicate');
    assert.equal(lastRes.removedDuplicates[0][0], 'Ahmed Ali');
  });

  it('exports UTF-8 BOM CSV and round-trips valid XLSX through parseListInputFile', async () => {
    const cleaned = cleanAndDeduplicateRows(
      [
        ['الاسم', 'البريد'],
        ['أحمد', 'ahmed@example.com'],
        ['منى', 'mona@example.com'],
      ],
      {
        hasHeader: true,
        keyColumn: 1,
        removeDuplicates: true,
        caseInsensitive: true,
        keepStrategy: 'first',
        removeEmptyRows: true,
        trimAndCollapseWhitespace: true,
        normalizeArabicDigits: true,
      }
    );

    const csv = exportCleanedListToCsv(cleaned, true);
    assert.ok(csv.startsWith('\uFEFF'), 'CSV export must start with UTF-8 BOM');
    assert.ok(csv.includes('الاسم,البريد'));

    const xlsxBytes = exportCleanedListToXlsx(cleaned, 'العملاء');
    assert.equal(xlsxBytes[0], 0x50); // 'P'
    assert.equal(xlsxBytes[1], 0x4b); // 'K'

    const parsedBack = await parseListInputFile('cleaned.xlsx', xlsxBytes);
    assert.equal(parsedBack.rows.length, 3);
    assert.equal(parsedBack.rows[0][0], 'الاسم');
    assert.equal(parsedBack.rows[2][1], 'mona@example.com');
  });
});

describe('Live Markdown Editor Engine', () => {
  it('blocks unsafe URLs while allowing safe relative, https, mailto, and data image URLs', () => {
    assert.equal(sanitizeMarkdownUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeMarkdownUrl('data:text/html,<script>alert(1)</script>'), null);
    assert.equal(sanitizeMarkdownUrl('https://example.com/a'), 'https://example.com/a');
    assert.equal(sanitizeMarkdownUrl('/sections/text'), '/sections/text');
    assert.equal(sanitizeMarkdownUrl('mailto:hi@example.com'), 'mailto:hi@example.com');
    assert.equal(sanitizeMarkdownUrl('mailto:hi@example.com', true), null);
    assert.ok(
      sanitizeMarkdownUrl('data:image/png;base64,AAAA', true)?.startsWith('data:image/png;base64,')
    );
  });

  it('parses headings, inline formatting, code blocks, checklists, tables, and escapes XSS', () => {
    const md = [
      '# Title <img src=x onerror=alert(1)>',
      'Some **bold** and *italic* and ~~old~~ with [bad](javascript:alert(1)).',
      '- [x] Done item',
      '- [ ] Open item',
      '| A | B |',
      '| --- | --- |',
      '| 1 | 2 |',
      '```js',
      'const x = "<script>";',
      '```',
    ].join('\n');

    const blocks = parseMarkdownBlocks(md);
    assert.equal(blocks.length, 5);
    assert.equal(blocks[0].type, 'heading');
    assert.equal(blocks[2].type, 'ul');
    assert.equal(blocks[3].type, 'table');
    assert.equal(blocks[4].type, 'code');

    const html = renderMarkdownToSafeHtml(md);
    assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
    assert.ok(html.includes('<strong>bold</strong>'));
    assert.ok(html.includes('<em>italic</em>'));
    assert.ok(html.includes('<del>old</del>'));
    assert.ok(!html.includes('javascript:alert'));
    assert.ok(html.includes('checked disabled'));
    assert.ok(html.includes('<table>'));
    assert.ok(html.includes('&lt;script&gt;'));
  });

  it('builds standalone RTL HTML document and computes accurate word/char/line stats', () => {
    const stats = countMarkdownStats(DEFAULT_MARKDOWN_AR);
    assert.ok(stats.words > 20);
    assert.ok(stats.chars > 100);
    assert.ok(stats.lines >= 15);

    const docHtml = buildStandaloneHtmlDocument(DEFAULT_MARKDOWN_AR, 'rtl', 'تقرير <test>');
    assert.ok(docHtml.includes('lang="ar" dir="rtl"'));
    assert.ok(docHtml.includes('<title>تقرير &lt;test&gt;</title>'));
  });
});
