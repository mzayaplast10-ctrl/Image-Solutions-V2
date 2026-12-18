/**
 * Pure TypeScript Multilingual Text Decoder, Mojibake Repairer, Unicode Normalizer & BiDi Detector.
 * Works identically in browsers (WHATWG TextDecoder) and Node.js 22+ with zero external dependencies.
 */

export type DetectedScriptFamily =
  | 'arabic'
  | 'latin'
  | 'cyrillic'
  | 'cjk'
  | 'other'
  | 'mixed';

export interface SmartDecodedTextResult {
  text: string;
  encodingLabel: string;
  hasBom: boolean;
  wasRepairedMojibake: boolean;
  wasNormalizedArabicForms: boolean;
  detectedScripts: string[];
  dominantDirection: 'rtl' | 'ltr';
}

const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
const ARABIC_PRESENTATION_RE = /[\uFB50-\uFDFF\uFE70-\uFEFF]/;
const STRONG_LTR_RE = /[A-Za-z\u00C0-\u024F\u0400-\u04FF\u0900-\u097F\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/;
const CYRILLIC_RE = /[\u0400-\u04FF]/;
const CJK_RE = /[\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/;

// Inverse Windows-1252 mapping for bytes 0x80..0x9F so Latin1/1252 mojibake reverses cleanly to raw bytes
const WIN1252_REVERSE_MAP = new Map<number, number>([
  [0x20ac, 0x80], [0x201a, 0x82], [0x0192, 0x83], [0x201e, 0x84],
  [0x2026, 0x85], [0x2020, 0x86], [0x2021, 0x87], [0x02c6, 0x88],
  [0x2030, 0x89], [0x0160, 0x8a], [0x2039, 0x8b], [0x0152, 0x8c],
  [0x017d, 0x8e], [0x2018, 0x91], [0x2019, 0x92], [0x201c, 0x93],
  [0x201d, 0x94], [0x2022, 0x95], [0x2013, 0x96], [0x2014, 0x97],
  [0x02dc, 0x98], [0x2122, 0x99], [0x0161, 0x9a], [0x203a, 0x9b],
  [0x0153, 0x9c], [0x017e, 0x9e], [0x0178, 0x9f],
]);

const ARABIC_LIGATURE_FALLBACK: Record<string, string> = {
  '\uFEFB': 'لا',
  '\uFEFC': 'لا',
  '\uFEF7': 'لأ',
  '\uFEF8': 'لأ',
  '\uFEF9': 'لإ',
  '\uFEFA': 'لإ',
  '\uFEF5': 'لآ',
  '\uFEF6': 'لآ',
};

/**
 * Normalizes Arabic Presentation Forms (FB50..FDFF / FE70..FEFF), broken lam-alef ligatures,
 * OOXML `_x000D_` escapes, and stray invisible BiDi override control characters cleanly.
 */
export function cleanUnicodeExtractedText(
  rawText: string,
  options: { normalizeArabicForms?: boolean } = {}
): { text: string; changedPresentationForms: boolean } {
  let text = rawText ?? '';
  if (!text) return { text: '', changedPresentationForms: false };

  // Decode OOXML escaped carriage-returns / newlines / tabs (e.g. _x000D_, _x000A_)
  text = text.replace(/_x([0-9A-Fa-f]{4})_/g, (full, hex) => {
    const code = parseInt(hex, 16);
    if (code === 0x000d) return '';
    if (code === 0x000a) return '\n';
    if (code === 0x0009) return '\t';
    if (code >= 0x0020) return String.fromCodePoint(code);
    return full;
  });

  // Remove replacement BOM & zero-width garbage characters (preserving ZWNJ \u200C for Persian/Urdu)
  text = text
    .replace(/^\uFEFF/, '')
    .replace(/[\u200B\u200D\u202A-\u202E\u2066-\u2069]/g, '');

  let changedPresentationForms = false;
  if (options.normalizeArabicForms !== false && ARABIC_PRESENTATION_RE.test(text)) {
    changedPresentationForms = true;
    // Map explicit Lam-Alef ligatures first so NFKC is crisp, then apply NFKC on Presentation Forms runs only
    text = text.replace(/[\uFB50-\uFDFF\uFE70-\uFEFF]+/g, (run) => {
      let mapped = '';
      for (const ch of run) {
        mapped += ARABIC_LIGATURE_FALLBACK[ch] ?? ch;
      }
      return mapped.normalize('NFKC');
    });
  }

  return { text: text.normalize('NFC'), changedPresentationForms };
}

/**
 * Scores how linguistically natural and ungarbled a decoded string looks across all world scripts.
 */
function scoreNaturalTextReadability(text: string): number {
  if (!text) return -1000;
  let score = 0;
  const sample = text.slice(0, 12000);

  for (let i = 0; i < sample.length; i++) {
    const code = sample.charCodeAt(i);

    // Severe penalty for replacement characters & C0/C1 control characters
    if (code === 0xfffd) {
      score -= 25;
      continue;
    }
    if ((code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) || (code >= 0x7f && code <= 0x9f)) {
      score -= 18;
      continue;
    }

    // Standard ASCII letters/digits/whitespace/CSV delimiters
    if (
      (code >= 0x41 && code <= 0x5a) ||
      (code >= 0x61 && code <= 0x7a) ||
      (code >= 0x30 && code <= 0x39) ||
      code === 0x20 ||
      code === 0x2c ||
      code === 0x3b ||
      code === 0x09 ||
      code === 0x0a
    ) {
      score += 1;
      continue;
    }

    // Arabic / Persian / Urdu script range (strong natural positive!)
    if (code >= 0x0621 && code <= 0x064a) {
      score += 4.5;
      continue;
    }
    if (code >= 0x0600 && code <= 0x06ff) {
      score += 3.2;
      continue;
    }

    // CJK Unified Ideographs / Kana / Hangul
    if (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3040 && code <= 0x30ff) ||
      (code >= 0xac00 && code <= 0xd7af)
    ) {
      score += 3.5;
      continue;
    }

    // Cyrillic
    if (code >= 0x0410 && code <= 0x044f) {
      score += 3.5;
      continue;
    }

    // Valid accented Latin & Turkish (avoid spurious Windows-1252 high-symbol spam like Ù, Ø, Û, Á)
    if (code >= 0x00c0 && code <= 0x024f) {
      // Slightly penalize typical UTF-8-as-Latin1 Arabic/Cyrillic mojibake signature bytes when repeated
      if (code === 0x00d8 || code === 0x00d9 || code === 0x00c3 || code === 0x00d0 || code === 0x00d1) {
        score -= 0.4;
      } else {
        score += 1.6;
      }
      continue;
    }

    // Box drawing / strange symbols that often indicate broken DOS/ANSI decoding
    if (code >= 0x2500 && code <= 0x257f) {
      score -= 6;
    }
  }

  // Heavy penalty for classic two-byte UTF-8 mojibake sequences (Ø§, Ù„, Ã©, ÐŸ)
  const mojibakePairs = sample.match(/(?:[ØÙ][\u0080-\u00FF\u2018-\u203A\u0152-\u0178]|Ã[\u0080-\u00BF]|Ð[\u0080-\u00BF])/g);
  if (mojibakePairs) {
    score -= mojibakePairs.length * 9;
  }

  return score;
}

function tryConvertStringToSingleBytes(text: string): Uint8Array | null {
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code <= 0xff) {
      bytes[i] = code;
    } else {
      const mapped = WIN1252_REVERSE_MAP.get(code);
      if (mapped !== undefined) {
        bytes[i] = mapped;
      } else {
        return null;
      }
    }
  }
  return bytes;
}

/**
 * Attempts to detect and repair mojibake in already-decoded strings:
 * 1) UTF-8 bytes misread as Windows-1252 / ISO-8859-1 (e.g. "Ø§Ù„Ø³Ù„Ø§Ù…" -> "السلام", "CafÃ©" -> "Café")
 * 2) Windows-1256 (Arabic ANSI) bytes misread as Windows-1252 (e.g. "ÇáÌÏæá" -> "الجدول")
 */
export function attemptMojibakeRepair(input: string): {
  text: string;
  repaired: boolean;
  repairedFrom?: string;
} {
  if (!input) return { text: input, repaired: false };

  // Quick pre-check: only inspect strings containing extended Latin chars common in mojibake
  if (!/[\u0080-\u024F\u2018-\u203A\u0152-\u0178]/.test(input)) {
    return { text: input, repaired: false };
  }

  const rawBytes = tryConvertStringToSingleBytes(input);
  if (!rawBytes) {
    return { text: input, repaired: false };
  }

  const baseScore = scoreNaturalTextReadability(input);
  let bestText = input;
  let bestScore = baseScore;
  let bestLabel: string | undefined;

  // Try strict UTF-8 reinterpretation first: if rawBytes is valid multi-byte UTF-8 and improves readability, return immediately
  let isValidUtf8 = false;
  try {
    const utf8 = new TextDecoder('utf-8', { fatal: true }).decode(rawBytes);
    isValidUtf8 = true;
    const s = scoreNaturalTextReadability(utf8);
    if (utf8 !== input && s > baseScore + 6) {
      return {
        text: utf8,
        repaired: true,
        repairedFrom: 'UTF-8 Mojibake Repaired',
      };
    }
  } catch {
    // not valid UTF-8 bytes — likely ANSI codepage like Windows-1256
  }

  // Only try Windows-1256 (Arabic ANSI misread as Windows-1252) when rawBytes is NOT already valid multi-byte UTF-8
  if (!isValidUtf8) {
    try {
      const w1256 = new TextDecoder('windows-1256').decode(rawBytes);
      const arabicCount = (w1256.match(/[\u0621-\u064A]/g) ?? []).length;
      const s = scoreNaturalTextReadability(w1256);
      if (arabicCount >= 2 && s > bestScore + 8) {
        bestText = w1256;
        bestScore = s;
        bestLabel = 'Windows-1256 Mojibake Repaired';
      }
    } catch {
      // ignore unsupported decoder
    }
  }

  return {
    text: bestText,
    repaired: Boolean(bestLabel),
    repairedFrom: bestLabel,
  };
}

export function detectScriptsInText(text: string): {
  scripts: string[];
  dominantDirection: 'rtl' | 'ltr';
} {
  const scripts: string[] = [];
  if (ARABIC_RE.test(text)) scripts.push('العربية / Arabic');
  if (/[A-Za-z\u00C0-\u024F]/.test(text)) scripts.push('Latin / الإنجليزية والأوروبية');
  if (CYRILLIC_RE.test(text)) scripts.push('Cyrillic / السيريلية');
  if (CJK_RE.test(text)) scripts.push('CJK / الصينية واليابانية والكورية');
  if (/[\u0900-\u097F]/.test(text)) scripts.push('Devanagari / الهندية');

  const rtlCount = (text.match(/[\u0600-\u06FF]/g) ?? []).length;
  const ltrCount = (text.match(/[A-Za-z\u00C0-\u024F\u0400-\u04FF]/g) ?? []).length;
  const dominantDirection: 'rtl' | 'ltr' =
    rtlCount > 0 && rtlCount >= ltrCount * 0.25 ? 'rtl' : 'ltr';

  return {
    scripts: scripts.length > 0 ? scripts : ['ASCII / General'],
    dominantDirection,
  };
}

/**
 * Per-paragraph / per-cell BiDi direction detector so English, French, or CJK lines
 * inside an Arabic RTL document stay naturally LTR instead of reversing punctuation.
 */
export function detectParagraphDirection(text: string, fallbackRtl: boolean): boolean {
  const trimmed = (text ?? '').trim();
  if (!trimmed) return fallbackRtl;
  const hasRtl = ARABIC_RE.test(trimmed);
  if (hasRtl) return true;
  if (STRONG_LTR_RE.test(trimmed)) return false;
  return fallbackRtl;
}

function tryDecodeWith(bytes: Uint8Array, encoding: string, fatal = false): string | null {
  try {
    return new TextDecoder(encoding, { fatal }).decode(bytes);
  } catch {
    return null;
  }
}

/**
 * Automatically detects byte encoding (UTF-8, UTF-8 BOM, UTF-16 LE/BE, Windows-1256 Arabic,
 * ISO-8859-6, Windows-1252 Western European, Windows-1254 Turkish, Windows-1251 Cyrillic, Shift_JIS, GBK),
 * repairs mojibake if needed, and normalizes Unicode/Arabic Presentation Forms cleanly.
 */
export function decodeTextBytesSmart(
  bytes: Uint8Array,
  options: { repairMojibake?: boolean; normalizeArabicForms?: boolean } = {}
): SmartDecodedTextResult {
  let encodingLabel = 'UTF-8';
  let hasBom = false;
  let decoded = '';

  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    encodingLabel = 'UTF-8 BOM';
    hasBom = true;
    decoded = new TextDecoder('utf-8').decode(bytes.subarray(3));
  } else if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    encodingLabel = 'UTF-16 LE (BOM)';
    hasBom = true;
    decoded = new TextDecoder('utf-16le').decode(bytes.subarray(2));
  } else if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    encodingLabel = 'UTF-16 BE (BOM)';
    hasBom = true;
    decoded = new TextDecoder('utf-16be').decode(bytes.subarray(2));
  } else {
    // Check BOM-less UTF-16 heuristic on first 200 bytes (e.g. Excel UTF-16 without BOM)
    const probeLen = Math.min(bytes.length, 200);
    let evenZeros = 0;
    let oddZeros = 0;
    for (let i = 0; i < probeLen; i++) {
      if (bytes[i] === 0) {
        if (i % 2 === 0) evenZeros += 1;
        else oddZeros += 1;
      }
    }

    if (probeLen >= 8 && oddZeros > probeLen * 0.25 && evenZeros < probeLen * 0.1) {
      encodingLabel = 'UTF-16 LE';
      decoded = tryDecodeWith(bytes, 'utf-16le') ?? new TextDecoder('utf-8').decode(bytes);
    } else if (probeLen >= 8 && evenZeros > probeLen * 0.25 && oddZeros < probeLen * 0.1) {
      encodingLabel = 'UTF-16 BE';
      decoded = tryDecodeWith(bytes, 'utf-16be') ?? new TextDecoder('utf-8').decode(bytes);
    } else {
      const strictUtf8 = tryDecodeWith(bytes, 'utf-8', true);
      if (strictUtf8 !== null) {
        encodingLabel = 'UTF-8';
        decoded = strictUtf8;
      } else {
        // Score candidate Windows / ISO legacy encodings
        const candidates: Array<{ enc: string; label: string }> = [
          { enc: 'windows-1256', label: 'Windows-1256 (Arabic ANSI)' },
          { enc: 'iso-8859-6', label: 'ISO-8859-6 (Arabic)' },
          { enc: 'windows-1252', label: 'Windows-1252 (Western European)' },
          { enc: 'windows-1254', label: 'Windows-1254 (Turkish)' },
          { enc: 'windows-1251', label: 'Windows-1251 (Cyrillic)' },
          { enc: 'gbk', label: 'GBK / CP936 (Chinese)' },
          { enc: 'shift_jis', label: 'Shift_JIS (Japanese)' },
        ];

        let bestScore = -Infinity;
        let bestText = new TextDecoder('utf-8').decode(bytes);
        let bestLabel = 'UTF-8 (Lossy)';

        for (const cand of candidates) {
          const text = tryDecodeWith(bytes, cand.enc, false);
          if (!text) continue;
          const sc = scoreNaturalTextReadability(text);
          if (sc > bestScore) {
            bestScore = sc;
            bestText = text;
            bestLabel = cand.label;
          }
        }

        decoded = bestText;
        encodingLabel = bestLabel;
      }
    }
  }

  let wasRepairedMojibake = false;
  if (options.repairMojibake !== false) {
    const repaired = attemptMojibakeRepair(decoded);
    if (repaired.repaired) {
      decoded = repaired.text;
      wasRepairedMojibake = true;
      encodingLabel = `${encodingLabel} → ${repaired.repairedFrom}`;
    }
  }

  const cleaned = cleanUnicodeExtractedText(decoded, {
    normalizeArabicForms: options.normalizeArabicForms,
  });

  const { scripts, dominantDirection } = detectScriptsInText(cleaned.text);

  return {
    text: cleaned.text,
    encodingLabel,
    hasBom,
    wasRepairedMojibake,
    wasNormalizedArabicForms: cleaned.changedPresentationForms,
    detectedScripts: scripts,
    dominantDirection,
  };
}
