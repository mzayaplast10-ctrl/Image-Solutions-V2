import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseQrPayload, sanitizeSafeExternalUrl } from '../src/lib/qrPayloadParser.ts';
import { REGEX_PRESETS, runRegexTester } from '../src/lib/regexTesterEngine.ts';
import {
  convertDateStringToTimestamp,
  convertTimestampInput,
  formatRelativeTime,
} from '../src/lib/unixTimestampEngine.ts';
import {
  exportFakeDataAsCsv,
  exportFakeDataAsJson,
  exportFakeDataAsSql,
  generateFakeTestData,
} from '../src/lib/fakeDataGeneratorEngine.ts';

describe('QR & Barcode Payload Parser', () => {
  it('parses safe HTTP/HTTPS URLs and rejects dangerous schemes', () => {
    assert.equal(sanitizeSafeExternalUrl('https://example.com/path'), 'https://example.com/path');
    assert.equal(sanitizeSafeExternalUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeSafeExternalUrl('data:text/html,<script>'), null);

    const parsed = parseQrPayload('https://imagesolutions.app/ar/qr-barcode-reader');
    assert.equal(parsed.type, 'url');
    assert.equal(parsed.safeUrl, 'https://imagesolutions.app/ar/qr-barcode-reader');
  });

  it('parses Wi-Fi and vCard QR payloads accurately', () => {
    const wifi = parseQrPayload('WIFI:T:WPA;S:OfficeNet;P:Pass\\;123;H:true;;');
    assert.equal(wifi.type, 'wifi');
    assert.equal(wifi.wifi?.ssid, 'OfficeNet');
    assert.equal(wifi.wifi?.password, 'Pass;123');
    assert.equal(wifi.wifi?.encryption, 'WPA');
    assert.equal(wifi.wifi?.hidden, true);

    const vcard = parseQrPayload('BEGIN:VCARD\nVERSION:3.0\nFN:Omar Hassan\nORG:Nile Cloud\nTEL:+201005551234\nEMAIL:omar@example.com\nEND:VCARD');
    assert.equal(vcard.type, 'vcard');
    assert.equal(vcard.vcard?.fullName, 'Omar Hassan');
    assert.equal(vcard.vcard?.org, 'Nile Cloud');
    assert.equal(vcard.vcard?.phone, '+201005551234');
    assert.equal(vcard.vcard?.email, 'omar@example.com');
  });
});

describe('Regex Tester Engine', () => {
  it('matches email preset and exposes capture groups', () => {
    const emailPreset = REGEX_PRESETS.find((p) => p.id === 'email')!;
    const res = runRegexTester(emailPreset.pattern, emailPreset.sampleText, emailPreset.flags);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.matches.length, 2);
    assert.equal(res.matches[0].groups[0], 'support');
    assert.equal(res.matches[0].groups[1], 'imagesolutions.app');
  });

  it('reports syntax errors cleanly and prevents infinite loops on zero-length matches', () => {
    const bad = runRegexTester('[unclosed', 'abc', { g: true, i: false, m: false, s: false });
    assert.equal(bad.ok, false);
    if (bad.ok) return;
    assert.ok(bad.hintAr.includes('قوس'));

    const empty = runRegexTester('(?=a)', 'aaa', { g: true, i: false, m: false, s: false });
    assert.equal(empty.ok, true);
    if (!empty.ok) return;
    assert.equal(empty.matches.length, 3);
  });
});

describe('Unix Timestamp Converter Engine', () => {
  it('auto-detects seconds vs milliseconds and converts back from date', () => {
    const now = Date.UTC(2026, 11, 18, 12, 0, 0);
    const secRes = convertTimestampInput('1766059200', 'auto', now);
    assert.equal(secRes.ok, true);
    if (!secRes.ok) return;
    assert.equal(secRes.detectedUnit, 'seconds');
    assert.equal(secRes.unixMilliseconds, 1766059200000);

    const msRes = convertTimestampInput('1766059200000', 'auto', now);
    assert.equal(msRes.ok, true);
    if (!msRes.ok) return;
    assert.equal(msRes.detectedUnit, 'milliseconds');

    const rev = convertDateStringToTimestamp('2026-12-18T12:00:00', true, now);
    assert.equal(rev.ok, true);
    if (!rev.ok) return;
    assert.equal(rev.isoUtc, '2026-12-18T12:00:00.000Z');
  });

  it('formats Arabic and English relative times accurately', () => {
    const base = Date.UTC(2026, 11, 18, 12, 0, 0);
    const threeDaysAgo = formatRelativeTime(base - 3 * 86400 * 1000, base);
    assert.equal(threeDaysAgo.ar, 'منذ 3 أيام');
    assert.equal(threeDaysAgo.en, '3 days ago');
  });
});

describe('Fake Test Data Generator Engine', () => {
  it('generates requested row count (1..100) and exports valid JSON, CSV, and SQL INSERT', () => {
    const rows = generateFakeTestData({
      count: 5,
      locale: 'mixed',
      fields: ['uuid', 'name', 'email', 'city'],
    });
    assert.equal(rows.length, 5);
    assert.ok(rows.every((r) => r.uuid.length === 36 && r.email.includes('@')));

    const json = exportFakeDataAsJson(rows);
    assert.equal((JSON.parse(json) as unknown[]).length, 5);

    const csv = exportFakeDataAsCsv(rows);
    assert.equal(csv.split('\n').length, 6); // header + 5 rows

    const sql = exportFakeDataAsSql(rows, 'users_seed');
    assert.ok(sql.startsWith('INSERT INTO users_seed (uuid, name, email, city)'));
    assert.ok(sql.endsWith(';'));
  });
});
