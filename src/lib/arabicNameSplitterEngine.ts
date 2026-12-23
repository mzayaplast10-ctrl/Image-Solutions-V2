import ExcelJS from 'exceljs';
import { cleanSpaces, normalizeDigits, type RawSheetData } from './nationalIdSorterEngine.ts';

export interface NameNormalizeOptions {
  smartCompounds: boolean;
  trimSpaces: boolean;
  removeTashkeel: boolean;
  stripSymbols: boolean;
  stripHonorifics: boolean;
  normalizeHamza: boolean;
  normalizeTaMarbuta: boolean;
  normalizeYaa: boolean;
}

export interface SplitNameRow {
  id: string;
  original: string;
  normalized: string;
  first: string;
  father: string;
  grandfather: string;
  family: string;
  hadCompound: boolean;
  honorificRemoved: boolean;
  wasChanged: boolean;
  extraCols: string[];
}

export interface MergedNameRow {
  id: string;
  original: string;
  merged: string;
  hadCompound: boolean;
  honorificRemoved: boolean;
  wasChanged: boolean;
  extraCols: string[];
}

const COMPOUND_PREFIXES = new Set([
  'عبد',
  'أبو',
  'ابو',
  'أبي',
  'ابي',
  'أبا',
  'ابا',
  'أم',
  'ام',
  'بن',
  'ابن',
  'بنت',
  'آل',
  'ذو',
  'ذي',
  'ذى',
  'ذات',
  'بو',
  'ود',
]);

const COMPOUND_SUFFIXES = new Set([
  'الدين',
  'الإسلام',
  'الاسلام',
  'الله',
  'الرحمن',
  'الرحيم',
  'العظيم',
  'الفتاح',
  'الكريم',
  'الحميد',
  'العزيز',
  'المجيد',
  'الجليل',
  'الملك',
  'الرسول',
  'النبي',
  'الحق',
  'الهدى',
  'الهدي',
  'الوفاء',
  'الزمان',
  'الوجود',
  'العيش',
  'الفتوح',
  'النصر',
  'الفضل',
  'المنعم',
  'الستار',
  'الغفار',
  'الرزاق',
  'الخالق',
  'القادر',
  'اللطيف',
  'الوهاب',
  'الحكيم',
  'السميع',
  'البصير',
  'الشافي',
  'الباقي',
  'السلام',
  'العليم',
  'الواحد',
  'المقصود',
  'المحسن',
  'الجواد',
  'النور',
  'المعبود',
  'التواب',
  'الحي',
  'القيوم',
]);

// Words that frequently start a compound with Allah / Al-Din / Al-Islam
const LEADING_HONORIFIC_REGEX =
  /^(?:(?:أ|إ|ا|د|م|و|ص|ك|ل|ف)\s*[\/\\.\-:]\s*|(?:ال(?:أ|ا)ستاذ(?:ة|ه)?|أستاذ(?:ة|ه)?|استاذ(?:ة|ه)?|الدكتور(?:ة|ه)?|دكتور(?:ة|ه)?|المهندس(?:ة|ه)?|مهندس(?:ة|ه)?|السيد(?:ة|ه)?|سيد(?:ة|ه)?|المستشار(?:ة)?|مستشار|الشيخ|شيخ|الحاج(?:ة|ه)?|حاج|الطالب(?:ة|ه)?|طالب(?:ة|ه)?|الآنسة|الانسة|الأنسة|اللواء|العميد|العقيد|المقدم|الرائد|النقيب|الملازم|السفير|القاضي|النائب|الوزير|mr\.?|mrs\.?|ms\.?|dr\.?|eng\.?|prof\.?)\s*[\/\\.\-:]?\s+)+/i;

function normalizeBareWordForCompoundCheck(word: string): string {
  return word
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');
}

export function normalizeArabicText(
  raw: string,
  opts: NameNormalizeOptions
): { text: string; honorificRemoved: boolean } {
  let s = String(raw ?? '');
  let honorificRemoved = false;

  if (opts.removeTashkeel) {
    s = s.replace(/[\u064B-\u065F\u0670\u0640]/g, '');
  }

  if (opts.stripHonorifics) {
    const trimmedForCheck = s.trim();
    const afterTitle = trimmedForCheck.replace(LEADING_HONORIFIC_REGEX, '');
    if (afterTitle !== trimmedForCheck && afterTitle.trim().length > 0) {
      s = afterTitle;
      honorificRemoved = true;
    }
  }

  if (opts.stripSymbols) {
    // Keep Arabic letters, Latin letters, apostrophe inside names, spaces (and diacritics if user kept them)
    s = s.replace(/[^\u0600-\u06FFa-zA-Z\s']/g, ' ');
    // Strip stray Arabic punctuation like ، ؛ ؟
    s = s.replace(/[\u060C\u061B\u061F\u066A-\u066D]/g, ' ');
  }

  if (opts.normalizeHamza) {
    s = s.replace(/[أإآٱ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
  }

  if (opts.normalizeTaMarbuta) {
    s = s.replace(/ة/g, 'ه');
  }

  if (opts.normalizeYaa) {
    s = s.replace(/ى/g, 'ي');
  }

  if (opts.trimSpaces) {
    s = cleanSpaces(s);
  } else {
    s = s.replace(/^\s+|\s+$/g, '');
  }

  return { text: s, honorificRemoved };
}

export function tokenizeArabicName(
  cleanedName: string,
  smartCompounds: boolean
): { tokens: string[]; hadCompound: boolean } {
  const words = cleanSpaces(cleanedName).split(' ').filter(Boolean);
  if (!smartCompounds || words.length <= 1) {
    return { tokens: words, hadCompound: false };
  }

  const tokens: string[] = [];
  let hadCompound = false;
  let i = 0;

  while (i < words.length) {
    const cur = words[i];
    const curNorm = normalizeBareWordForCompoundCheck(cur);
    const next = words[i + 1];
    const nextNorm = next ? normalizeBareWordForCompoundCheck(next) : '';

    // Special 3-word compound e.g. "أبو عبد الله", "عبد الله نور الدين" handled naturally as two 2-word compounds
    const isPrefixPair =
      Boolean(next) &&
      (COMPOUND_PREFIXES.has(cur) || COMPOUND_PREFIXES.has(curNorm)) &&
      curNorm !== 'ال';

    const isAlFamilyPair = cur === 'آل' && Boolean(next);

    const isSuffixPair =
      Boolean(next) &&
      (COMPOUND_SUFFIXES.has(next) || COMPOUND_SUFFIXES.has(nextNorm));

    if (isPrefixPair || isAlFamilyPair || isSuffixPair) {
      tokens.push(`${cur} ${next}`);
      hadCompound = true;
      i += 2;
      continue;
    }

    // Also count already-fused classic compounds like "عبدالله", "عبدالرحمن", "صلاحالدين" as compound indicator
    if (/^عبدال[\u0600-\u06FF]{2,}/.test(curNorm)) {
      hadCompound = true;
    }

    tokens.push(cur);
    i += 1;
  }

  return { tokens, hadCompound };
}

export function splitFullNameParts(
  raw: string,
  opts: NameNormalizeOptions
): {
  normalized: string;
  first: string;
  father: string;
  grandfather: string;
  family: string;
  hadCompound: boolean;
  honorificRemoved: boolean;
  wasChanged: boolean;
} {
  const { text, honorificRemoved } = normalizeArabicText(raw, opts);
  const { tokens, hadCompound } = tokenizeArabicName(text, opts.smartCompounds);

  let first = '';
  let father = '';
  let grandfather = '';
  let family = '';

  if (tokens.length === 1) {
    first = tokens[0];
  } else if (tokens.length === 2) {
    first = tokens[0];
    family = tokens[1];
  } else if (tokens.length === 3) {
    first = tokens[0];
    father = tokens[1];
    family = tokens[2];
  } else if (tokens.length >= 4) {
    first = tokens[0];
    father = tokens[1];
    grandfather = tokens[2];
    family = tokens.slice(3).join(' ');
  }

  return {
    normalized: text,
    first,
    father,
    grandfather,
    family,
    hadCompound,
    honorificRemoved,
    wasChanged: text !== raw,
  };
}

export function processSplitSheet(
  sheet: RawSheetData | null,
  hasHeader: boolean,
  nameCol: number,
  opts: NameNormalizeOptions
): {
  rows: SplitNameRow[];
  extraHeaders: string[];
  stats: {
    total: number;
    compounds: number;
    honorifics: number;
    cleaned: number;
  };
} {
  if (!sheet || sheet.rows.length === 0) {
    return {
      rows: [],
      extraHeaders: [],
      stats: { total: 0, compounds: 0, honorifics: 0, cleaned: 0 },
    };
  }
  const maxCols = Math.max(...sheet.rows.slice(0, 15).map((r) => r.length));
  const extraIndices: number[] = [];
  for (let c = 0; c < maxCols; c++) {
    if (c !== nameCol) extraIndices.push(c);
  }
  const headerRow = hasHeader ? sheet.rows[0] ?? [] : [];
  const extraHeaders = extraIndices.map(
    (c) => (headerRow[c] ?? '').trim() || `Col ${c + 1}`
  );
  const dataRows = hasHeader ? sheet.rows.slice(1) : sheet.rows;

  let compounds = 0;
  let honorifics = 0;
  let cleaned = 0;

  const rows: SplitNameRow[] = [];
  dataRows.forEach((rawRow, idx) => {
    const rawName = rawRow[nameCol] ?? '';
    if (!rawName.trim()) return;
    const res = splitFullNameParts(rawName, opts);
    if (res.hadCompound) compounds += 1;
    if (res.honorificRemoved) honorifics += 1;
    if (res.wasChanged) cleaned += 1;
    rows.push({
      id: `sp-${idx}`,
      original: rawName,
      normalized: res.normalized,
      first: res.first,
      father: res.father,
      grandfather: res.grandfather,
      family: res.family,
      hadCompound: res.hadCompound,
      honorificRemoved: res.honorificRemoved,
      wasChanged: res.wasChanged,
      extraCols: extraIndices.map((c) => (rawRow[c] ?? '').trim()),
    });
  });

  return {
    rows,
    extraHeaders,
    stats: {
      total: rows.length,
      compounds,
      honorifics,
      cleaned,
    },
  };
}

export function processMergeSheet(
  sheet: RawSheetData | null,
  hasHeader: boolean,
  mergeCols: number[],
  opts: NameNormalizeOptions
): {
  rows: MergedNameRow[];
  extraHeaders: string[];
  stats: {
    total: number;
    compounds: number;
    honorifics: number;
    cleaned: number;
  };
} {
  if (!sheet || sheet.rows.length === 0 || mergeCols.length === 0) {
    return {
      rows: [],
      extraHeaders: [],
      stats: { total: 0, compounds: 0, honorifics: 0, cleaned: 0 },
    };
  }
  const mergeSet = new Set(mergeCols);
  const maxCols = Math.max(...sheet.rows.slice(0, 15).map((r) => r.length));
  const extraIndices: number[] = [];
  for (let c = 0; c < maxCols; c++) {
    if (!mergeSet.has(c)) extraIndices.push(c);
  }
  const headerRow = hasHeader ? sheet.rows[0] ?? [] : [];
  const extraHeaders = extraIndices.map(
    (c) => (headerRow[c] ?? '').trim() || `Col ${c + 1}`
  );
  const dataRows = hasHeader ? sheet.rows.slice(1) : sheet.rows;

  let compounds = 0;
  let honorifics = 0;
  let cleaned = 0;

  const rows: MergedNameRow[] = [];
  dataRows.forEach((rawRow, idx) => {
    const rawCombined = mergeCols
      .map((c) => (rawRow[c] ?? '').trim())
      .filter(Boolean)
      .join(' ');
    if (!rawCombined) return;
    const norm = normalizeArabicText(rawCombined, opts);
    const { hadCompound } = tokenizeArabicName(norm.text, opts.smartCompounds);
    const wasChanged = norm.text !== rawCombined;
    if (hadCompound) compounds += 1;
    if (norm.honorificRemoved) honorifics += 1;
    if (wasChanged) cleaned += 1;

    rows.push({
      id: `mg-${idx}`,
      original: rawCombined,
      merged: norm.text,
      hadCompound,
      honorificRemoved: norm.honorificRemoved,
      wasChanged,
      extraCols: extraIndices.map((c) => (rawRow[c] ?? '').trim()),
    });
  });

  return {
    rows,
    extraHeaders,
    stats: {
      total: rows.length,
      compounds,
      honorifics,
      cleaned,
    },
  };
}

export function getSampleSplitterData(): RawSheetData {
  return {
    name: 'عينة-أسماء-عربية',
    rows: [
      ['الاسم الكامل', 'رقم الهاتف'],
      ['  د/   عبد الرحمن   نور الدين   محمد العتيبي ', '01012345678'],
      ['أ. فَاطِمَةُ الزَّهْرَاءِ أَبُو بَكْرٍ عَلِيّ', '01123456789'],
      ['السيد/ صلاح الدين سيف الإسلام حسن آل سعود', '01234567890'],
      ['م/ عبد الله علاء الدين محمود شمس الدين', '01545678901'],
      ['الأستاذة/ منة الله إبراهيم مصطفى القاضي', '01098765432'],
      ['آمنة   إبراهيم   عمر   الهاشمي', '01187654321'],
      ['يحيى أحمد بن سلمان الشريف!!', '01276543210'],
      ['حسام الدين أبو الفتوح عبد العزيز', '01065432109'],
      ['د. رانيا طارق هبة الله سعد', '01154321098'],
      ['عبد الحميد   جبر الله   صادق', '01243210987'],
    ],
  };
}

function isLikelyNumericId(val: string): boolean {
  const d = normalizeDigits(val);
  return /^\d{8,18}$/.test(d);
}

export async function exportSplitterTableXlsx(params: {
  sheetName: string;
  headers: string[];
  rows: (string | number)[][];
  isRtl: boolean;
}): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(params.sheetName.slice(0, 31), {
    views: [{ rightToLeft: params.isRtl }],
  });

  const hr = ws.addRow(params.headers);
  hr.height = 25;
  hr.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF9333EA' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF7E22CE' } },
      bottom: { style: 'thin', color: { argb: 'FF7E22CE' } },
      left: { style: 'thin', color: { argb: 'FF7E22CE' } },
      right: { style: 'thin', color: { argb: 'FF7E22CE' } },
    };
  });

  params.rows.forEach((vals, idx) => {
    const row = ws.addRow(vals);
    row.height = 22;
    const bg = idx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF';
    row.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = { bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } } };
      if (isLikelyNumericId(String(cell.value ?? ''))) {
        cell.numFmt = '@';
      }
    });
  });

  ws.columns.forEach((col, i) => {
    col.width = i === 0 ? 7 : i === 1 ? 30 : 20;
  });

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
