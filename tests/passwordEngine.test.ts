import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SIMILAR_CHARS,
  analyzePasswordStrength,
  cryptoRandomInt,
  generatePassphrase,
  generatePassword,
  generatePasswordBatch,
} from '../src/lib/passwordEngine.ts';
import { SECTIONS, getToolsBySection } from '../src/registry/tools.ts';

describe('CSPRNG Password Generator & Strength Checker', () => {
  it('generates unbiased random ints strictly inside [0, max)', () => {
    for (let i = 0; i < 200; i++) {
      const n = cryptoRandomInt(10);
      assert.ok(Number.isInteger(n) && n >= 0 && n < 10);
    }
    assert.equal(cryptoRandomInt(1), 0);
  });

  it('generates passwords with requested length and guarantees every enabled character class', () => {
    const pw = generatePassword({
      length: 24,
      includeUppercase: true,
      includeLowercase: true,
      includeNumbers: true,
      includeSymbols: true,
      excludeSimilar: false,
    });
    assert.equal(pw.length, 24);
    assert.ok(/[A-Z]/.test(pw));
    assert.ok(/[a-z]/.test(pw));
    assert.ok(/[0-9]/.test(pw));
    assert.ok(/[!@#$%^&*]/.test(pw));
  });

  it('excludes visually similar characters (0, O, l, 1, I) when requested', () => {
    for (let i = 0; i < 20; i++) {
      const pw = generatePassword({
        length: 64,
        includeUppercase: true,
        includeLowercase: true,
        includeNumbers: true,
        includeSymbols: true,
        excludeSimilar: true,
      });
      for (const ch of pw) {
        assert.equal(SIMILAR_CHARS.has(ch), false, `Unexpected similar char: ${ch}`);
      }
    }
  });

  it('generates hyphenated memorable passphrases with 4 to 8 words', () => {
    const pp = generatePassphrase({ wordCount: 6, separator: '-', capitalize: true, includeNumber: false });
    const parts = pp.split('-');
    assert.equal(parts.length, 6);
    for (const part of parts) {
      assert.ok(/^[A-Z][a-z]+$/.test(part));
    }

    const batch = generatePasswordBatch(
      10,
      'passphrase',
      {
        length: 16,
        includeUppercase: true,
        includeLowercase: true,
        includeNumbers: true,
        includeSymbols: true,
        excludeSimilar: false,
      },
      { wordCount: 5, separator: '-', capitalize: false, includeNumber: true }
    );
    assert.equal(batch.length, 10);
    assert.equal(new Set(batch).size, 10);
  });

  it('accurately rates weak, medium, strong, and very-strong passwords with entropy & crack time', () => {
    const weak = analyzePasswordStrength('password1234');
    assert.equal(weak.tier, 'weak');
    assert.equal(weak.labelAr, 'ضعيفة');

    const strong = analyzePasswordStrength('K9$mP2@xL7!qR4#v');
    assert.ok(strong.tier === 'strong' || strong.tier === 'very-strong');
    assert.ok(strong.entropyBits >= 80);
    assert.ok(strong.crackSeconds > 1e6);

    const ultra = analyzePasswordStrength('aB3!cD4@eF5#gH6$iJ7%kL8^mN9&pQ2*');
    assert.equal(ultra.tier, 'very-strong');
    assert.equal(ultra.labelAr, 'فائقة الأمان');
    assert.ok(ultra.entropyBits > 120);
  });

  it('has unique Arabic and English category filter labels in PDF section', () => {
    const pdfSection = SECTIONS.find((s) => s.id === 'pdf');
    assert.ok(pdfSection);
    const pdfTools = getToolsBySection('pdf');
    const editingTools = pdfTools.filter((t) => t.categoryAr === 'التحرير والتوقيع');
    assert.ok(editingTools.length >= 2);
    assert.equal(new Set(editingTools.map((t) => t.categoryEn)).size, 1);
  });
});
