import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeTextStats,
  applyTextCleanAction,
  convertTextCase,
  diffTexts,
  formatDiffAsPlainText,
} from '../src/lib/textSolutionsEngine.ts';

describe('Text Solutions Stage 1 Engine', () => {
  it('counts Arabic & English words, chars, sentences, paragraphs, times, and keyword density with stop-word exclusion', () => {
    const sample =
      'مَنَصَّةُ النُّصوص في الويب هي أداةٌ سريعة.\n\nالنصوص العربية في المنصة النصوص سهلة وسريعة. Web tools are fast and clean tools.';
    const stats = analyzeTextStats(sample, { excludeStopWords: true, maxKeywords: 10 });

    assert.ok(stats.words > 10);
    assert.ok(stats.charactersWithSpaces > stats.charactersWithoutSpaces);
    assert.equal(stats.paragraphs, 2);
    assert.ok(stats.sentences >= 3);
    assert.ok(stats.readingTimeMinutes > 0);
    assert.ok(stats.speakingTimeMinutes >= stats.readingTimeMinutes);

    const topWords = stats.topKeywords.map((k) => k.word);
    assert.ok(!topWords.includes('في'));
    assert.ok(!topWords.includes('are'));
    assert.ok(topWords.includes('النصوص') || topWords.includes('tools'));

    const withStopWords = analyzeTextStats('في في في النص', { excludeStopWords: false });
    assert.equal(withStopWords.topKeywords[0].word, 'في');
    assert.equal(withStopWords.topKeywords[0].count, 3);
  });

  it('cleans Arabic diacritics, tatweel, spaces, empty/duplicate lines, letters, punctuation, and URLs', () => {
    assert.equal(applyTextCleanAction('مَرْحَـباً بِكَ', 'remove-diacritics'), 'مرحبا بك');
    assert.equal(applyTextCleanAction('أحمد إلى آمنة مدرسة سلوى', 'unify-arabic-letters'), 'احمد الي امنه مدرسه سلوي');
    assert.equal(applyTextCleanAction('  hello   world \n  foo\t\tbar  ', 'remove-extra-spaces'), 'hello world\nfoo bar');
    assert.equal(applyTextCleanAction('a\n\n  \nb\n', 'remove-empty-lines'), 'a\nb');
    assert.equal(applyTextCleanAction('one\ntwo\none\nthree\ntwo', 'remove-duplicate-lines'), 'one\ntwo\nthree');
    assert.equal(applyTextCleanAction('hello, world! #test', 'remove-punctuation'), 'hello world test');
    assert.equal(
      applyTextCleanAction('visit https://example.com and www.test.org now', 'remove-urls').replace(/\s+/g, ' ').trim(),
      'visit and now'
    );

    const cleanedAll = applyTextCleanAction(
      'مَرْحَـباً  بِالأصدقاء https://example.com\n\nمَرْحَـباً  بِالأصدقاء https://example.com',
      'clean-all'
    );
    assert.equal(cleanedAll, 'مرحبا بالاصدقاء');
  });

  it('computes accurate line and word diffs with ignore-whitespace and ignore-case options', () => {
    const lineDiff = diffTexts('a\nb\nc', 'a\nB\nc\nd', { mode: 'lines' });
    assert.equal(lineDiff.addedCount, 2);
    assert.equal(lineDiff.removedCount, 1);
    assert.equal(lineDiff.unchangedCount, 2);

    const ignoredDiff = diffTexts('  Hello  \n\nWorld', 'hello\nworld', {
      mode: 'lines',
      ignoreWhitespace: true,
      ignoreCase: true,
    });
    assert.equal(ignoredDiff.addedCount, 0);
    assert.equal(ignoredDiff.removedCount, 0);
    assert.equal(ignoredDiff.unchangedCount, 2);

    const wordDiff = diffTexts('fast image tool', 'fast text tool', { mode: 'words' });
    assert.equal(wordDiff.addedCount, 1);
    assert.equal(wordDiff.removedCount, 1);
    const plainWord = formatDiffAsPlainText(wordDiff, 'words');
    assert.ok(plainWord.includes('[-image-]'));
    assert.ok(plainWord.includes('[+text+]'));
  });

  it('converts English casing styles, reverses text/lines, and sorts lines ascending and descending', () => {
    assert.equal(convertTextCase('hello world', 'uppercase'), 'HELLO WORLD');
    assert.equal(convertTextCase('HELLO WORLD', 'lowercase'), 'hello world');
    assert.equal(convertTextCase('hello world test', 'title'), 'Hello World Test');
    assert.equal(convertTextCase('hello world. second line! third?', 'sentence'), 'Hello world. Second line! Third?');
    assert.equal(convertTextCase('user_profile_card', 'camel'), 'userProfileCard');
    assert.equal(convertTextCase('userProfileCard', 'snake'), 'user_profile_card');
    assert.equal(convertTextCase('userProfileCard', 'kebab'), 'user-profile-card');
    assert.equal(convertTextCase('abc', 'reverse-text'), 'cba');
    assert.equal(convertTextCase('one\ntwo\nthree', 'reverse-lines'), 'three\ntwo\none');
    assert.equal(convertTextCase('cherry\napple\nbanana', 'sort-asc'), 'apple\nbanana\ncherry');
    assert.equal(convertTextCase('cherry\napple\nbanana', 'sort-desc'), 'cherry\nbanana\napple');
  });
});
