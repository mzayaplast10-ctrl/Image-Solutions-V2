export type RegexFlagKey = 'g' | 'i' | 'm' | 's';

export interface RegexMatchEntry {
  index: number;
  end: number;
  match: string;
  groups: Array<string | undefined>;
}

export interface RegexSegment {
  text: string;
  isMatch: boolean;
  matchIndex?: number;
}

export interface RegexTestResult {
  ok: true;
  matches: RegexMatchEntry[];
  segments: RegexSegment[];
  truncated: boolean;
  appliedFlags: string;
}

export interface RegexTestError {
  ok: false;
  message: string;
  hintAr: string;
  hintEn: string;
}

export interface RegexPresetTemplate {
  id: string;
  nameAr: string;
  nameEn: string;
  pattern: string;
  flags: Record<RegexFlagKey, boolean>;
  sampleText: string;
}

export const REGEX_PRESETS: RegexPresetTemplate[] = [
  {
    id: 'email',
    nameAr: 'بريد إلكتروني',
    nameEn: 'Email',
    pattern: '([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})',
    flags: { g: true, i: true, m: false, s: false },
    sampleText: 'تواصل معنا عبر support@imagesolutions.app أو billing.team@example.org أو invalid@',
  },
  {
    id: 'url',
    nameAr: 'رابط موقع (URL)',
    nameEn: 'URL',
    pattern: 'https?:\\/\\/(?:www\\.)?([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})(?:\\/[^\\s]*)?',
    flags: { g: true, i: true, m: false, s: false },
    sampleText: 'Visit https://imagesolutions.app/ar/regex-tester or http://docs.example.com/guide?v=2',
  },
  {
    id: 'phone',
    nameAr: 'رقم هاتف دولي',
    nameEn: 'Phone Number',
    pattern: '(\\+?\\d{1,3}[-\\s]?)?(?:\\(?\\d{2,4}\\)?[-\\s]?)?\\d{3,4}[-\\s]?\\d{3,4}',
    flags: { g: true, i: false, m: false, s: false },
    sampleText: 'الاتصال: +20 100 555 8421 أو +966-55-123-4567 أو (415) 555-0199',
  },
  {
    id: 'date',
    nameAr: 'تاريخ (YYYY-MM-DD)',
    nameEn: 'Date (ISO)',
    pattern: '(\\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])',
    flags: { g: true, i: false, m: false, s: false },
    sampleText: 'تواريخ الإصدار: 2026-01-15 و 2026-12-18 (تاريخ خاطئ: 2026-15-40)',
  },
  {
    id: 'digits',
    nameAr: 'أرقام فقط',
    nameEn: 'Digits Only',
    pattern: '\\b\\d+\\b',
    flags: { g: true, i: false, m: false, s: false },
    sampleText: 'الطلب رقم 48291 يتضمن 12 منتجًا بإجمالي 3500 ريال في عام 2026.',
  },
];

function explainRegexSyntaxError(rawMessage: string): { hintAr: string; hintEn: string } {
  if (/unterminated character class/i.test(rawMessage)) {
    return {
      hintAr: 'يوجد قوس مربّع مفتوح `[` بدون قوس إغلاق `]`.',
      hintEn: 'Missing closing bracket `]` for a character class.',
    };
  }
  if (/unterminated group|missing \)/i.test(rawMessage)) {
    return {
      hintAr: 'يوجد قوس دائري مفتوح `(` بدون إغلاق `)`.',
      hintEn: 'Missing closing parenthesis `)` for a capture group.',
    };
  }
  if (/unmatched '\)'/i.test(rawMessage)) {
    return {
      hintAr: 'يوجد قوس إغلاق `)` زائد بدون قوس فتح مقابل.',
      hintEn: 'Extra closing parenthesis `)` with no matching opening `(`.',
    };
  }
  if (/nothing to repeat/i.test(rawMessage)) {
    return {
      hintAr: 'أداة التكرار (`*` أو `+` أو `?`) وُضعت في موضع غير صحيح بدون عنصر يسبقها.',
      hintEn: 'Quantifier (`*`, `+`, `?`, `{}`) has nothing preceding it to repeat.',
    };
  }
  if (/range out of order/i.test(rawMessage)) {
    return {
      hintAr: 'ترتيب النطاق داخل الأقواس `[...]` معكوس (مثال: `z-a` بدلًا من `a-z`).',
      hintEn: 'Character range bounds are reversed inside `[...]` (e.g., `z-a` instead of `a-z`).',
    };
  }
  return {
    hintAr: 'تأكد من تهريب الرموز الخاصة باستخدام `\\` وإغلاق جميع الأقواس بشكل صحيح.',
    hintEn: 'Check that special characters are escaped with `\\` and all brackets/groups are balanced.',
  };
}

export function buildFlagsString(flags: Record<RegexFlagKey, boolean>): string {
  const order: RegexFlagKey[] = ['g', 'i', 'm', 's'];
  return order.filter((k) => flags[k]).join('');
}

export function runRegexTester(
  pattern: string,
  text: string,
  flags: Record<RegexFlagKey, boolean>,
  maxMatches = 500
): RegexTestResult | RegexTestError {
  const appliedFlags = buildFlagsString(flags);
  if (!pattern) {
    return {
      ok: true,
      matches: [],
      segments: text ? [{ text, isMatch: false }] : [],
      truncated: false,
      appliedFlags,
    };
  }

  let regex: RegExp;
  try {
    regex = new RegExp(pattern, appliedFlags);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid regular expression';
    const { hintAr, hintEn } = explainRegexSyntaxError(message);
    return { ok: false, message, hintAr, hintEn };
  }

  const matches: RegexMatchEntry[] = [];
  let truncated = false;

  if (flags.g) {
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      if (matches.length >= maxMatches) {
        truncated = true;
        break;
      }
      const matchStr = m[0];
      matches.push({
        index: m.index,
        end: m.index + matchStr.length,
        match: matchStr,
        groups: m.slice(1),
      });
      // Advance cursor on zero-length matches to prevent infinite loops
      if (matchStr.length === 0) {
        regex.lastIndex += 1;
        if (regex.lastIndex > text.length) break;
      }
    }
  } else {
    const m = regex.exec(text);
    if (m) {
      matches.push({
        index: m.index,
        end: m.index + m[0].length,
        match: m[0],
        groups: m.slice(1),
      });
    }
  }

  const segments: RegexSegment[] = [];
  let cursor = 0;
  matches.forEach((entry, idx) => {
    if (entry.end <= cursor && entry.match.length > 0) return;
    if (entry.index > cursor) {
      segments.push({ text: text.slice(cursor, entry.index), isMatch: false });
    }
    if (entry.match.length > 0) {
      segments.push({ text: entry.match, isMatch: true, matchIndex: idx });
      cursor = entry.end;
    }
  });
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), isMatch: false });
  }

  return { ok: true, matches, segments, truncated, appliedFlags };
}
