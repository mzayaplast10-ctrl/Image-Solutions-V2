import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRot13,
  extractStructuredData,
  formatExtractedCsv,
  generatePlaceholderText,
  transformEncodedText,
} from '../src/lib/textStage2Engine.ts';
import {
  OCR_LANGUAGES,
  OCR_QUICK_PRESETS,
  buildOcrLangList,
  filterOcrLanguages,
  formatOcrLangLabel,
  getOcrTextDirection,
  isLocalOnlyOcrLangs,
} from '../src/lib/ocrLanguages.ts';
import {
  cleanOcrLine,
  detectExtractedTextDirection,
  postProcessOcrResult,
  preprocessRgbaPixels,
} from '../src/lib/ocrProcessing.ts';

describe('Text Solutions Stage 2 Engine', () => {
  it('generates balanced Arabic & English placeholder copy by paragraphs, sentences, and words', () => {
    const arParas = generatePlaceholderText({
      lang: 'ar',
      unit: 'paragraphs',
      count: 3,
      startWithClassic: true,
    });
    assert.equal(arParas.split('\n\n').length, 3);
    assert.ok(arParas.startsWith('في عالم التصميم'));

    const enWords = generatePlaceholderText({
      lang: 'en',
      unit: 'words',
      count: 25,
      startWithClassic: true,
    });
    assert.equal(enWords.split(/\s+/).length, 25);
    assert.ok(enWords.startsWith('Lorem ipsum'));

    const enNoClassic = generatePlaceholderText({
      lang: 'en',
      unit: 'sentences',
      count: 2,
      startWithClassic: false,
    });
    assert.ok(!enNoClassic.startsWith('Lorem ipsum'));
    assert.ok(enNoClassic.length > 20);
  });

  it('encodes and decodes UTF-8 Base64, URL, HTML Entities, and ROT13 accurately', () => {
    const sample = 'مرحباً <a href="https://example.com?q=test&x=1">Hi</a>';

    const b64Enc = transformEncodedText(sample, 'base64', 'encode');
    assert.equal(b64Enc.ok, true);
    if (b64Enc.ok) {
      const b64Dec = transformEncodedText(b64Enc.output, 'base64', 'decode');
      assert.equal(b64Dec.ok, true);
      if (b64Dec.ok) assert.equal(b64Dec.output, sample);
    }

    const badB64 = transformEncodedText('%%%NOT_BASE64%%%', 'base64', 'decode');
    assert.equal(badB64.ok, false);

    const urlEnc = transformEncodedText('hello world?a=عربي', 'url', 'encode');
    assert.equal(urlEnc.ok, true);
    if (urlEnc.ok) {
      const urlDec = transformEncodedText(urlEnc.output, 'url', 'decode');
      assert.equal(urlDec.ok, true);
      if (urlDec.ok) assert.equal(urlDec.output, 'hello world?a=عربي');
    }

    const badUrl = transformEncodedText('%E0%A4%A', 'url', 'decode');
    assert.equal(badUrl.ok, false);

    const htmlEnc = transformEncodedText('<b>"A" & \'B\'</b>', 'html-entities', 'encode');
    assert.equal(htmlEnc.ok, true);
    if (htmlEnc.ok) {
      assert.equal(htmlEnc.output, '&lt;b&gt;&quot;A&quot; &amp; &#39;B&#39;&lt;/b&gt;');
      const htmlDec = transformEncodedText(htmlEnc.output, 'html-entities', 'decode');
      assert.equal(htmlDec.ok, true);
      if (htmlDec.ok) assert.equal(htmlDec.output, '<b>"A" & \'B\'</b>');
    }

    assert.equal(applyRot13('Hello World!'), 'Uryyb Jbeyq!');
    assert.equal(applyRot13(applyRot13('Hello World!')), 'Hello World!');
  });

  it('extracts URLs, emails, phone numbers, and Arabic/English hashtags with deduplication and CSV export', () => {
    const raw = `
      Emails: support@example.com, SUPPORT@example.com, team@site.org
      Links: https://example.com/a, https://example.com/a. www.demo.net/page
      Phones: +966 50 123 4567, +966501234567, +1 (415) 555-0199, date 2026-12-18
      Tags: #تصميم_ويب #TextTools #تصميم_ويب
    `;

    const emails = extractStructuredData(raw, 'emails', { deduplicate: true, sort: true });
    assert.equal(emails.totalFound, 3);
    assert.equal(emails.uniqueCount, 2);
    assert.equal(emails.duplicatesRemoved, 1);

    const urls = extractStructuredData(raw, 'urls', { deduplicate: true, sort: true });
    assert.deepEqual(urls.items, ['https://example.com/a', 'www.demo.net/page']);

    const phones = extractStructuredData(raw, 'phones', { deduplicate: true, sort: false });
    assert.equal(phones.items.length, 2);
    assert.ok(!phones.items.some((p) => p.includes('2026-12-18')));

    const tags = extractStructuredData(raw, 'hashtags', { deduplicate: true, sort: true });
    assert.equal(tags.uniqueCount, 2);
    assert.ok(tags.items.includes('#تصميم_ويب'));
    assert.ok(tags.items.includes('#TextTools'));

    const csv = formatExtractedCsv(emails.items, 'emails');
    assert.ok(csv.startsWith('Email\n'));
  });
});

describe('OCR 12-Language Catalog & Helpers', () => {
  it('exposes the exact 12 requested global languages with standard Tesseract codes', () => {
    const codes = OCR_LANGUAGES.map((l) => l.code);
    assert.deepEqual(codes, [
      'ara',
      'eng',
      'fra',
      'spa',
      'deu',
      'ita',
      'por',
      'rus',
      'chi_sim',
      'jpn',
      'kor',
      'hin',
    ]);
    assert.equal(new Set(codes).size, 12);
    assert.ok(OCR_QUICK_PRESETS.some((p) => p.primary === 'ara' && p.secondary === 'eng'));
  });

  it('builds deduplicated dual-language pairs, detects local vs CDN packs, and filters by name/code', () => {
    assert.deepEqual(buildOcrLangList('ara', 'eng'), ['ara', 'eng']);
    assert.deepEqual(buildOcrLangList('fra', 'fra'), ['fra']);
    assert.deepEqual(buildOcrLangList('jpn', null), ['jpn']);

    assert.equal(isLocalOnlyOcrLangs(['ara', 'eng']), true);
    assert.equal(isLocalOnlyOcrLangs(['ara', 'fra']), false);
    assert.equal(isLocalOnlyOcrLangs(['chi_sim']), false);

    assert.equal(getOcrTextDirection(['ara', 'eng']), 'rtl');
    assert.equal(getOcrTextDirection(['fra', 'ara']), 'ltr');

    assert.equal(filterOcrLanguages('chi_sim').length, 1);
    assert.equal(filterOcrLanguages('الهندية')[0]?.code, 'hin');
    assert.equal(filterOcrLanguages('français')[0]?.code, 'fra');

    assert.equal(formatOcrLangLabel(['ara', 'fra'], true), 'العربية (ara) + الفرنسية (fra)');
    assert.equal(formatOcrLangLabel(['eng', 'jpn'], false), 'English (eng) + Japanese (jpn)');
  });
});

describe('OCR Clean Soft-Grayscale Preprocessing, Post-Processing & RTL/LTR Detection', () => {
  it('applies soft grayscale and mild contrast without inverting dark backgrounds or binarizing colors', () => {
    const w = 16;
    const h = 16;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const p = (y * w + x) * 4;
        if (y === 0 && x === 0) {
          // Transparent pixel should composite over white
          rgba[p] = 0;
          rgba[p + 1] = 0;
          rgba[p + 2] = 0;
          rgba[p + 3] = 0;
        } else if (y >= 6 && y <= 10 && x >= 4 && x <= 12) {
          // Colored light text stays brighter than dark background (NO inversion)
          rgba[p] = 220;
          rgba[p + 1] = 220;
          rgba[p + 2] = 220;
          rgba[p + 3] = 255;
        } else {
          // Dark colored background remains soft gray (NOT flipped to 255)
          rgba[p] = 30;
          rgba[p + 1] = 45;
          rgba[p + 2] = 70;
          rgba[p + 3] = 255;
        }
      }
    }

    const res = preprocessRgbaPixels(rgba, w, h);
    assert.equal(res.stats.softGrayscaleApplied, true);
    assert.equal(res.stats.mildContrastApplied, true);
    // Transparent corner -> white
    assert.equal(res.output[0], 255);
    // Dark background pixel (1,1) stays dark gray (R=G=B < 100) — never inverted
    const bgP = (1 * w + 1) * 4;
    assert.equal(res.output[bgP], res.output[bgP + 1]);
    assert.equal(res.output[bgP + 1], res.output[bgP + 2]);
    assert.ok(res.output[bgP] > 0 && res.output[bgP] < 100);
    // Bright text pixel stays bright (> 200)
    const fgP = (8 * w + 8) * 4;
    assert.ok(res.output[fgP] > 200);
  });

  it('strips decorative box frames, ornament runs, low-confidence noise tokens, and cleans broken Arabic words', () => {
    assert.equal(cleanOcrLine('│ ═══ ال كتاب  الجديد ★ |  م ر ح ب ا  ، ───'), 'الكتاب الجديد مرحبا،');
    assert.equal(cleanOcrLine('مرحــبـا   بـك ____'), 'مرحبا بك');

    const cleaned = postProcessOcrResult('', [
      {
        paragraphs: [
          {
            lines: [
              {
                text: '┌───┐ ~~~ |||',
                confidence: 20,
                words: [
                  { text: '┌───┐', confidence: 18 },
                  { text: '|||', confidence: 22 },
                ],
              },
              {
                text: 'ال نـص العربي §',
                confidence: 88,
                words: [
                  { text: 'ال', confidence: 86 },
                  { text: 'نـص', confidence: 91 },
                  { text: 'العربي', confidence: 94 },
                  { text: '§', confidence: 30 },
                ],
              },
            ],
          },
        ],
      },
    ]);

    assert.equal(cleaned.text, 'النص العربي');
    assert.ok(cleaned.removedLowConfidenceWords >= 2);
    assert.ok(cleaned.removedNoiseLines >= 1);
  });

  it('switches direction cleanly between RTL Arabic and LTR Latin output', () => {
    assert.equal(detectExtractedTextDirection('مرحبا بالعالم', 'eng'), 'rtl');
    assert.equal(detectExtractedTextDirection('Hello World 2026', 'ara'), 'ltr');
    assert.equal(detectExtractedTextDirection('Hello World 2026', 'fra'), 'ltr');
    assert.equal(detectExtractedTextDirection('', 'ara'), 'rtl');
    assert.equal(detectExtractedTextDirection('', 'eng'), 'ltr');
  });
});


