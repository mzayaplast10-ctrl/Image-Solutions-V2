/**
 * 100% pure TypeScript, zero-dependency 1D Barcode Encoder Engine.
 * Supports: EAN-13, UPC-A, CODE128 (Subset B), CODE39, ITF (Interleaved 2 of 5).
 * Produces spec-compliant binary bar bitstrings, vector SVG markup, and batch label sheet HTML.
 */

export type BarcodeSymbology = 'EAN13' | 'UPCA' | 'CODE128' | 'CODE39' | 'ITF';

export interface BarcodeOptions {
  format: BarcodeSymbology;
  value: string;
  label?: string;
  price?: string;
  fgColor?: string;
  bgColor?: string;
  height?: number;
  moduleWidth?: number;
  showText?: boolean;
  quietZone?: number;
}

export interface BarcodeEncodeResult {
  ok: boolean;
  format: BarcodeSymbology;
  normalizedValue: string;
  displayText: string;
  checkDigit?: string;
  bars: string; // '1' = black bar, '0' = white space
  error?: string;
}

// ---------- EAN / UPC Tables ----------
const EAN_L = [
  '0001101', '0011001', '0010011', '0111101', '0100011',
  '0110001', '0101111', '0111011', '0110111', '0001011',
];
const EAN_G = [
  '0100111', '0110011', '0011011', '0100001', '0011101',
  '0111001', '0000101', '0010001', '0001001', '0010111',
];
const EAN_R = [
  '1110010', '1100110', '1101100', '1000010', '1011100',
  '1001110', '1010000', '1000100', '1001000', '1110100',
];
const EAN13_PARITY = [
  'LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG',
  'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL',
];

export function computeEanCheckDigit(digits: string): string {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    const d = Number(digits[digits.length - 1 - i]);
    sum += i % 2 === 0 ? d * 3 : d;
  }
  return String((10 - (sum % 10)) % 10);
}

function encodeEan13(raw: string): BarcodeEncodeResult {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 12 || digits.length > 13) {
    return {
      ok: false,
      format: 'EAN13',
      normalizedValue: digits,
      displayText: raw,
      bars: '',
      error: 'EAN-13 requires 12 digits (or 13 with check digit).',
    };
  }
  const base12 = digits.slice(0, 12);
  const check = computeEanCheckDigit(base12);
  const full = base12 + check;
  const parity = EAN13_PARITY[Number(full[0])];
  let bars = '101';
  for (let i = 1; i <= 6; i++) {
    const d = Number(full[i]);
    bars += parity[i - 1] === 'L' ? EAN_L[d] : EAN_G[d];
  }
  bars += '01010';
  for (let i = 7; i <= 12; i++) {
    bars += EAN_R[Number(full[i])];
  }
  bars += '101';
  return {
    ok: true,
    format: 'EAN13',
    normalizedValue: full,
    displayText: `${full[0]} ${full.slice(1, 7)} ${full.slice(7)}`,
    checkDigit: check,
    bars,
  };
}

function encodeUpca(raw: string): BarcodeEncodeResult {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 11 || digits.length > 12) {
    return {
      ok: false,
      format: 'UPCA',
      normalizedValue: digits,
      displayText: raw,
      bars: '',
      error: 'UPC-A requires 11 digits (or 12 with check digit).',
    };
  }
  const base11 = digits.slice(0, 11);
  const check = computeEanCheckDigit(base11);
  const full = base11 + check;
  let bars = '101';
  for (let i = 0; i < 6; i++) bars += EAN_L[Number(full[i])];
  bars += '01010';
  for (let i = 6; i < 12; i++) bars += EAN_R[Number(full[i])];
  bars += '101';
  return {
    ok: true,
    format: 'UPCA',
    normalizedValue: full,
    displayText: `${full[0]} ${full.slice(1, 6)} ${full.slice(6, 11)} ${full[11]}`,
    checkDigit: check,
    bars,
  };
}

// ---------- CODE 128B Table (107 patterns) ----------
const CODE128_PATTERNS = [
  '11011001100', '11001101100', '11001100110', '10010011000', '10010001100',
  '10001001100', '10011001000', '10011000100', '10001100100', '11001001000',
  '11001000100', '11000100100', '10110011100', '10011011100', '10011001110',
  '10111001100', '10011101100', '10011100110', '11001110010', '11001011100',
  '11001001110', '11011100100', '11001110100', '11101101110', '11101001100',
  '11100101100', '11100100110', '11101100100', '11100110100', '11100110010',
  '11011011000', '11011000110', '11000110110', '10100011000', '10001011000',
  '10001000110', '10110001000', '10001101000', '10001100010', '11010001000',
  '11000101000', '11000100010', '10110111000', '10110001110', '10001101110',
  '10111011000', '10111000110', '10001110110', '11101110110', '11010001110',
  '11000101110', '11011101000', '11011100010', '11011101110', '11101011000',
  '11101000110', '11100010110', '11101101000', '11101100010', '11100011010',
  '11101111010', '11001000010', '11110001010', '10100110000', '10100001100',
  '10010110000', '10010000110', '10000101100', '10000100110', '10110010000',
  '10110000100', '10011010000', '10011000010', '10000110100', '10000110010',
  '11000010010', '11001010000', '11110111010', '11000010100', '10001111010',
  '10100111100', '10010111100', '10010011110', '10111100100', '10011110100',
  '10011110010', '11110100100', '11110010100', '11110010010', '11011011110',
  '11011110110', '11110110110', '10101111000', '10100011110', '10001011110',
  '10111101000', '10111100010', '11110101000', '11110100010', '10111011110',
  '10111101110', '11101011110', '11110101110', '11010000100', '11010010000',
  '11010011100', '1100011101011',
];

function encodeCode128B(raw: string): BarcodeEncodeResult {
  const value = raw.trim();
  if (!value) {
    return {
      ok: false,
      format: 'CODE128',
      normalizedValue: '',
      displayText: '',
      bars: '',
      error: 'Code 128 requires at least 1 ASCII character.',
    };
  }
  const codes: number[] = [104]; // Start B
  for (let i = 0; i < value.length; i++) {
    const ch = value.charCodeAt(i);
    if (ch < 32 || ch > 126) {
      return {
        ok: false,
        format: 'CODE128',
        normalizedValue: value,
        displayText: value,
        bars: '',
        error: 'Code 128B supports printable ASCII characters (space to ~).',
      };
    }
    codes.push(ch - 32);
  }
  let checksum = codes[0];
  for (let i = 1; i < codes.length; i++) {
    checksum += codes[i] * i;
  }
  codes.push(checksum % 103);
  codes.push(106); // Stop
  const bars = codes.map((c) => CODE128_PATTERNS[c]).join('');
  return {
    ok: true,
    format: 'CODE128',
    normalizedValue: value,
    displayText: value,
    checkDigit: String(checksum % 103),
    bars,
  };
}

// ---------- CODE 39 Table ----------
const CODE39_MAP: Record<string, string> = {
  '0': '101001101101', '1': '110100101011', '2': '101100101011', '3': '110110010101',
  '4': '101001101011', '5': '110100110101', '6': '101100110101', '7': '101001011011',
  '8': '110100101101', '9': '101100101101', 'A': '110101001011', 'B': '101101001011',
  'C': '110110100101', 'D': '101011001011', 'E': '110101100101', 'F': '101101100101',
  'G': '101010011011', 'H': '110101001101', 'I': '101101001101', 'J': '101011001101',
  'K': '110101010011', 'L': '101101010011', 'M': '110110101001', 'N': '101011010011',
  'O': '110101101001', 'P': '101101101001', 'Q': '101010110011', 'R': '110101011001',
  'S': '101101011001', 'T': '101011011001', 'U': '110010101011', 'V': '100110101011',
  'W': '110011010101', 'X': '100101101011', 'Y': '110010110101', 'Z': '100110110101',
  '-': '100101011011', '.': '110010101101', ' ': '100110101101', '$': '100100100101',
  '/': '100100101001', '+': '100101001001', '%': '101001001001', '*': '100101101101',
};

function encodeCode39(raw: string): BarcodeEncodeResult {
  const value = raw.trim().toUpperCase();
  if (!value) {
    return {
      ok: false,
      format: 'CODE39',
      normalizedValue: '',
      displayText: '',
      bars: '',
      error: 'Code 39 requires at least 1 valid character (A-Z, 0-9, - . $ / + % space).',
    };
  }
  const chunks: string[] = [CODE39_MAP['*']];
  for (const ch of value) {
    if (ch === '*' || !CODE39_MAP[ch]) {
      return {
        ok: false,
        format: 'CODE39',
        normalizedValue: value,
        displayText: value,
        bars: '',
        error: `Unsupported Code 39 character: "${ch}".`,
      };
    }
    chunks.push(CODE39_MAP[ch]);
  }
  chunks.push(CODE39_MAP['*']);
  return {
    ok: true,
    format: 'CODE39',
    normalizedValue: value,
    displayText: `*${value}*`,
    bars: chunks.join('0'),
  };
}

// ---------- ITF (Interleaved 2 of 5) ----------
const ITF_DIGITS = [
  'nnwwn', 'wnnnw', 'nwnnw', 'wwnnn', 'nnwnw',
  'wnwnn', 'nwwnn', 'nnnww', 'wnnwn', 'nwnwn',
];

function encodeItf(raw: string): BarcodeEncodeResult {
  let digits = raw.replace(/\D/g, '');
  if (digits.length < 2) {
    return {
      ok: false,
      format: 'ITF',
      normalizedValue: digits,
      displayText: raw,
      bars: '',
      error: 'ITF requires at least 2 numeric digits.',
    };
  }
  if (digits.length % 2 !== 0) {
    digits = '0' + digits;
  }
  let bars = '1010'; // Start
  for (let i = 0; i < digits.length; i += 2) {
    const p1 = ITF_DIGITS[Number(digits[i])];
    const p2 = ITF_DIGITS[Number(digits[i + 1])];
    for (let j = 0; j < 5; j++) {
      bars += p1[j] === 'w' ? '11' : '1';
      bars += p2[j] === 'w' ? '00' : '0';
    }
  }
  bars += '1101'; // Stop
  return {
    ok: true,
    format: 'ITF',
    normalizedValue: digits,
    displayText: digits,
    bars,
  };
}

export function encodeBarcode(format: BarcodeSymbology, value: string): BarcodeEncodeResult {
  switch (format) {
    case 'EAN13':
      return encodeEan13(value);
    case 'UPCA':
      return encodeUpca(value);
    case 'CODE128':
      return encodeCode128B(value);
    case 'CODE39':
      return encodeCode39(value);
    case 'ITF':
      return encodeItf(value);
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildBarcodeSvg(options: BarcodeOptions): {
  svg: string;
  encoded: BarcodeEncodeResult;
  width: number;
  height: number;
} {
  const encoded = encodeBarcode(options.format, options.value);
  const fg = options.fgColor || '#0f172a';
  const bg = options.bgColor || '#ffffff';
  const moduleWidth = Math.max(1, Math.min(6, options.moduleWidth ?? 2));
  const barHeight = Math.max(36, Math.min(200, options.height ?? 86));
  const quiet = Math.max(4, Math.min(24, options.quietZone ?? 10));
  const showText = options.showText !== false;
  const label = (options.label || '').trim();
  const price = (options.price || '').trim();

  if (!encoded.ok) {
    const emptyW = 280;
    const emptyH = 100;
    return {
      encoded,
      width: emptyW,
      height: emptyH,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${emptyW}" height="${emptyH}" viewBox="0 0 ${emptyW} ${emptyH}"><rect width="100%" height="100%" fill="${escapeXml(bg)}" rx="8"/><text x="50%" y="52%" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#e11d48">${escapeXml(encoded.error || 'Invalid barcode')}</text></svg>`,
    };
  }

  const totalUnits = encoded.bars.length + quiet * 2;
  const width = Math.max(180, totalUnits * moduleWidth);
  const offsetX = (width - encoded.bars.length * moduleWidth) / 2;
  const topPad = label ? 26 : 12;
  const textPad = showText ? 22 : 8;
  const pricePad = price ? 18 : 0;
  const height = topPad + barHeight + textPad + pricePad + 8;

  // Merge contiguous '1' runs into single crisp SVG rects
  const rects: string[] = [];
  let i = 0;
  while (i < encoded.bars.length) {
    if (encoded.bars[i] === '1') {
      let j = i;
      while (j < encoded.bars.length && encoded.bars[j] === '1') j++;
      const x = offsetX + i * moduleWidth;
      const w = (j - i) * moduleWidth;
      rects.push(`<rect x="${x.toFixed(2)}" y="${topPad}" width="${w.toFixed(2)}" height="${barHeight}" fill="${escapeXml(fg)}"/>`);
      i = j;
    } else {
      i++;
    }
  }

  const labelEl = label
    ? `<text x="${width / 2}" y="18" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="${escapeXml(fg)}">${escapeXml(label.slice(0, 42))}</text>`
    : '';
  const codeTextEl = showText
    ? `<text x="${width / 2}" y="${topPad + barHeight + 17}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="13" font-weight="700" letter-spacing="1.2" fill="${escapeXml(fg)}">${escapeXml(encoded.displayText)}</text>`
    : '';
  const priceEl = price
    ? `<text x="${width / 2}" y="${topPad + barHeight + textPad + 13}" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="800" fill="${escapeXml(fg)}">${escapeXml(price.slice(0, 24))}</text>`
    : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="${escapeXml(bg)}"/>
  ${labelEl}
  ${rects.join('')}
  ${codeTextEl}
  ${priceEl}
</svg>`;

  return { svg, encoded, width, height };
}

export interface BatchBarcodeItem {
  id: string;
  value: string;
  label: string;
  price: string;
}

export function parseBatchBarcodeInput(raw: string): BatchBarcodeItem[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, idx) => {
      const parts = line.split(/[|,;\t]/).map((p) => p.trim());
      return {
        id: `bc-${idx + 1}`,
        value: parts[0] || '',
        label: parts[1] || '',
        price: parts[2] || '',
      };
    })
    .filter((item) => item.value.length > 0);
}

export function buildPrintableLabelSheetHtml(
  items: BatchBarcodeItem[],
  format: BarcodeSymbology,
  options: Omit<BarcodeOptions, 'format' | 'value' | 'label' | 'price'>,
  columns = 3
): string {
  const safeCols = Math.max(1, Math.min(4, columns));
  const cards = items
    .map((item) => {
      const res = buildBarcodeSvg({
        ...options,
        format,
        value: item.value,
        label: item.label,
        price: item.price,
      });
      return `<div class="cell">${res.svg}</div>`;
    })
    .join('\n');

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Barcode Labels</title>
  <style>
    @page { size: A4; margin: 10mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, sans-serif; background: #fff; color: #0f172a; }
    .grid { display: grid; grid-template-columns: repeat(${safeCols}, 1fr); gap: 8px; }
    .cell { border: 1px dashed #cbd5e1; border-radius: 6px; padding: 8px; display: flex; align-items: center; justify-content: center; break-inside: avoid; }
    .cell svg { max-width: 100%; height: auto; }
  </style>
</head>
<body>
  <div class="grid">${cards}</div>
</body>
</html>`;
}

export const BARCODE_SAMPLES: Record<BarcodeSymbology, string> = {
  EAN13: '622300123456',
  UPCA: '03600029145',
  CODE128: 'IMG-SOL-2026',
  CODE39: 'STORE-A12',
  ITF: '123456789012',
};

export const BATCH_BARCODE_SAMPLE = `622300123456 | Coffee Beans 500g | $12.50
622300654321 | Green Tea Box | $6.90
622300987654 | Dark Chocolate 85% | $4.75
622300112233 | Olive Oil 1L | $18.00
622300445566 | Honey Jar 400g | $9.40
622300778899 | Almonds Pack 250g | $7.80`;
