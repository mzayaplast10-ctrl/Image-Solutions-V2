import ExcelJS from 'exceljs';
import type { SortMode } from '../i18n/nationalIdSorterStrings.ts';

export const EGYPT_GOVERNORATES: Record<string, { ar: string; en: string }> = {
  '01': { ar: 'القاهرة', en: 'Cairo' },
  '02': { ar: 'الإسكندرية', en: 'Alexandria' },
  '03': { ar: 'بورسعيد', en: 'Port Said' },
  '04': { ar: 'السويس', en: 'Suez' },
  '11': { ar: 'دمياط', en: 'Damietta' },
  '12': { ar: 'الدقهلية', en: 'Dakahlia' },
  '13': { ar: 'الشرقية', en: 'Sharqia' },
  '14': { ar: 'القليوبية', en: 'Qalyubia' },
  '15': { ar: 'كفر الشيخ', en: 'Kafr El Sheikh' },
  '16': { ar: 'الغربية', en: 'Gharbia' },
  '17': { ar: 'المنوفية', en: 'Monufia' },
  '18': { ar: 'البحيرة', en: 'Beheira' },
  '19': { ar: 'الإسماعيلية', en: 'Ismailia' },
  '21': { ar: 'الجيزة', en: 'Giza' },
  '22': { ar: 'بني سويف', en: 'Beni Suef' },
  '23': { ar: 'الفيوم', en: 'Faiyum' },
  '24': { ar: 'المنيا', en: 'Minya' },
  '25': { ar: 'أسيوط', en: 'Asyut' },
  '26': { ar: 'سوهاج', en: 'Sohag' },
  '27': { ar: 'قنا', en: 'Qena' },
  '28': { ar: 'أسوان', en: 'Aswan' },
  '29': { ar: 'الأقصر', en: 'Luxor' },
  '31': { ar: 'البحر الأحمر', en: 'Red Sea' },
  '32': { ar: 'الوادي الجديد', en: 'New Valley' },
  '33': { ar: 'مطروح', en: 'Matrouh' },
  '34': { ar: 'شمال سيناء', en: 'North Sinai' },
  '35': { ar: 'جنوب سيناء', en: 'South Sinai' },
  '88': { ar: 'خارج الجمهورية', en: 'Outside Egypt' },
};

export interface ParsedNationalId {
  cleaned: string;
  status: 'valid' | 'incomplete' | 'invalid-date';
  birthDateIso: string | null; // YYYY-MM-DD
  birthDateMs: number | null;
  ageYears: number | null;
  gender: 'male' | 'female' | null;
  governorateCode: string | null;
  governorateAr: string;
  governorateEn: string;
}

export interface ArabicNormOptions {
  ignoreAl: boolean;
  normalizeHamza: boolean;
  normalizeTaMarbuta: boolean;
}

export interface RawSheetData {
  name: string;
  rows: string[][];
}

export interface PersonRecord {
  id: string;
  originalIndex: number;
  name: string;
  nationalId: string;
  extraCols: string[];
}

export interface EnrichedPersonRecord extends PersonRecord {
  displayName: string;
  parsed: ParsedNationalId;
  isDuplicate: boolean;
  sortKey: string;
}

export function normalizeDigits(input: string): string {
  return String(input ?? '')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\s|-|_/g, '');
}

export function cleanSpaces(input: string): string {
  return String(input ?? '').replace(/\s+/g, ' ').trim();
}

export function parseEgyptianNationalId(raw: string, refDate = new Date()): ParsedNationalId {
  const cleaned = normalizeDigits(raw);
  if (!/^\d{14}$/.test(cleaned)) {
    return {
      cleaned,
      status: 'incomplete',
      birthDateIso: null,
      birthDateMs: null,
      ageYears: null,
      gender: null,
      governorateCode: null,
      governorateAr: '—',
      governorateEn: '—',
    };
  }

  const centuryDigit = cleaned[0];
  if (centuryDigit !== '2' && centuryDigit !== '3') {
    return {
      cleaned,
      status: 'invalid-date',
      birthDateIso: null,
      birthDateMs: null,
      ageYears: null,
      gender: null,
      governorateCode: null,
      governorateAr: '—',
      governorateEn: '—',
    };
  }

  const year = (centuryDigit === '2' ? 1900 : 2000) + Number(cleaned.slice(1, 3));
  const month = Number(cleaned.slice(3, 5));
  const day = Number(cleaned.slice(5, 7));

  const checkDate = new Date(Date.UTC(year, month - 1, day));
  const validCalendarDate =
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= 31 &&
    checkDate.getUTCFullYear() === year &&
    checkDate.getUTCMonth() === month - 1 &&
    checkDate.getUTCDate() === day &&
    checkDate.getTime() <= refDate.getTime();

  if (!validCalendarDate) {
    return {
      cleaned,
      status: 'invalid-date',
      birthDateIso: null,
      birthDateMs: null,
      ageYears: null,
      gender: null,
      governorateCode: null,
      governorateAr: '—',
      governorateEn: '—',
    };
  }

  const birthDateIso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  let ageYears = refDate.getFullYear() - year;
  const mDiff = refDate.getMonth() + 1 - month;
  if (mDiff < 0 || (mDiff === 0 && refDate.getDate() < day)) ageYears -= 1;

  const genderDigit = Number(cleaned[12]);
  const gender: 'male' | 'female' = genderDigit % 2 === 1 ? 'male' : 'female';

  const govCode = cleaned.slice(7, 9);
  const gov = EGYPT_GOVERNORATES[govCode];

  return {
    cleaned,
    status: 'valid',
    birthDateIso,
    birthDateMs: checkDate.getTime(),
    ageYears: Math.max(0, ageYears),
    gender,
    governorateCode: govCode,
    governorateAr: gov?.ar ?? `كود ${govCode}`,
    governorateEn: gov?.en ?? `Code ${govCode}`,
  };
}

export function buildArabicSortKey(name: string, opts: ArabicNormOptions): string {
  let s = cleanSpaces(name);
  // Remove Arabic diacritics (tashkeel) and tatweel
  s = s.replace(/[\u064B-\u065F\u0670\u0640]/g, '');

  if (opts.normalizeHamza) {
    s = s.replace(/[أإآٱ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
  }
  if (opts.normalizeTaMarbuta) {
    s = s.replace(/ة/g, 'ه');
  }
  if (opts.ignoreAl) {
    // Strip leading "ال" from words (only when remainder >= 2 chars to keep words like "الله" intact)
    s = s
      .split(' ')
      .map((w) => {
        if (w.startsWith('ال') && w.length >= 4 && w !== 'الله' && w !== 'الاه') {
          return w.slice(2);
        }
        return w;
      })
      .join(' ');
  }
  return s.toLowerCase();
}

const arabicCollator = new Intl.Collator('ar', { sensitivity: 'base', numeric: true });

export function enrichAndSortRecords(
  records: PersonRecord[],
  sortMode: SortMode,
  normOpts: ArabicNormOptions,
  trimSpaces: boolean
): {
  original: EnrichedPersonRecord[];
  sorted: EnrichedPersonRecord[];
  stats: {
    total: number;
    males: number;
    females: number;
    duplicates: number;
    invalid: number;
  };
} {
  const counts = new Map<string, number>();
  for (const r of records) {
    const cleanId = normalizeDigits(r.nationalId);
    if (cleanId) counts.set(cleanId, (counts.get(cleanId) ?? 0) + 1);
  }

  let males = 0;
  let females = 0;
  let duplicates = 0;
  let invalid = 0;

  const original: EnrichedPersonRecord[] = records.map((r) => {
    const displayName = trimSpaces ? cleanSpaces(r.name) : r.name;
    const parsed = parseEgyptianNationalId(r.nationalId);
    const isDuplicate = Boolean(parsed.cleaned && (counts.get(parsed.cleaned) ?? 0) > 1);
    if (parsed.gender === 'male') males += 1;
    if (parsed.gender === 'female') females += 1;
    if (isDuplicate) duplicates += 1;
    if (parsed.status !== 'valid') invalid += 1;
    return {
      ...r,
      displayName,
      parsed,
      isDuplicate,
      sortKey: buildArabicSortKey(displayName, normOpts),
    };
  });

  const sorted = [...original].sort((a, b) => {
    const byNameAsc = () => arabicCollator.compare(a.sortKey, b.sortKey);

    switch (sortMode) {
      case 'name-asc':
        return byNameAsc();
      case 'name-desc':
        return arabicCollator.compare(b.sortKey, a.sortKey);
      case 'id-asc':
        return (a.parsed.cleaned || '999').localeCompare(b.parsed.cleaned || '999');
      case 'id-desc':
        return (b.parsed.cleaned || '').localeCompare(a.parsed.cleaned || '');
      case 'age-young-old': {
        // Larger birthDateMs = younger
        const ma = a.parsed.birthDateMs ?? -1;
        const mb = b.parsed.birthDateMs ?? -1;
        if (ma !== mb) return mb - ma;
        return byNameAsc();
      }
      case 'age-old-young': {
        // Smaller birthDateMs = older
        const ma = a.parsed.birthDateMs ?? Number.MAX_SAFE_INTEGER;
        const mb = b.parsed.birthDateMs ?? Number.MAX_SAFE_INTEGER;
        if (ma !== mb) return ma - mb;
        return byNameAsc();
      }
      case 'gender-male-first': {
        const ga = a.parsed.gender === 'male' ? 0 : a.parsed.gender === 'female' ? 1 : 2;
        const gb = b.parsed.gender === 'male' ? 0 : b.parsed.gender === 'female' ? 1 : 2;
        if (ga !== gb) return ga - gb;
        return byNameAsc();
      }
      case 'gender-female-first': {
        const ga = a.parsed.gender === 'female' ? 0 : a.parsed.gender === 'male' ? 1 : 2;
        const gb = b.parsed.gender === 'female' ? 0 : b.parsed.gender === 'male' ? 1 : 2;
        if (ga !== gb) return ga - gb;
        return byNameAsc();
      }
      case 'governorate': {
        const gComp = arabicCollator.compare(a.parsed.governorateAr, b.parsed.governorateAr);
        if (gComp !== 0) return gComp;
        return byNameAsc();
      }
      default:
        return byNameAsc();
    }
  });

  return {
    original,
    sorted,
    stats: {
      total: original.length,
      males,
      females,
      duplicates,
      invalid,
    },
  };
}

export function detectColumns(rows: string[][], hasHeader: boolean): { nameCol: number; idCol: number } {
  const sample = rows.slice(0, 8);
  const colCount = Math.max(0, ...sample.map((r) => r.length));
  if (colCount <= 1) return { nameCol: 0, idCol: colCount > 1 ? 1 : 0 };

  let nameCol = -1;
  let idCol = -1;

  if (hasHeader && rows[0]) {
    rows[0].forEach((cell, idx) => {
      const h = cleanSpaces(cell).toLowerCase();
      if (idCol === -1 && /قومي|رقم|هوية|national|nid|\bid\b|ssn/.test(h)) idCol = idx;
      else if (nameCol === -1 && /اسم|الاسم|الطالب|الموظف|name|student|employee/.test(h)) nameCol = idx;
    });
  }

  // Heuristic fallback scoring by cell contents
  const dataRows = hasHeader ? sample.slice(1) : sample;
  if (idCol === -1) {
    let bestScore = -1;
    for (let c = 0; c < colCount; c++) {
      let score = 0;
      for (const r of dataRows) {
        const digits = normalizeDigits(r[c] ?? '');
        if (/^\d{14}$/.test(digits)) score += 3;
        else if (/^\d{10,16}$/.test(digits)) score += 1;
      }
      if (score > bestScore && score > 0) {
        bestScore = score;
        idCol = c;
      }
    }
  }
  if (nameCol === -1) {
    let bestScore = -1;
    for (let c = 0; c < colCount; c++) {
      if (c === idCol) continue;
      let score = 0;
      for (const r of dataRows) {
        const val = cleanSpaces(r[c] ?? '');
        if (/[\u0600-\u06FFa-zA-Z]{2,}/.test(val) && !/^\d+$/.test(val)) {
          score += val.includes(' ') ? 3 : 2;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        nameCol = c;
      }
    }
  }

  if (nameCol === -1) nameCol = 0;
  if (idCol === -1) idCol = nameCol === 0 && colCount > 1 ? 1 : 0;
  return { nameCol, idCol };
}

export function parseDelimitedText(text: string): string[][] {
  const lines = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const first = lines[0];
  const delim = first.includes('\t')
    ? '\t'
    : first.includes(';')
    ? ';'
    : ',';

  return lines.map((line) => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delim && !inQuotes) {
        out.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  });
}

function cellValueToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'number') return val.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 0 });
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  if (typeof val === 'object') {
    if ('text' in val && val.text !== undefined) return String(val.text);
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((part) => part.text).join('');
    }
    if ('result' in val && val.result !== undefined) return String(val.result);
  }
  return String(val);
}

export async function readSpreadsheetFile(file: File): Promise<RawSheetData[]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
    const text = await file.text();
    const cleaned = text.replace(/^\uFEFF/, '');
    return [{ name: file.name, rows: parseDelimitedText(cleaned) }];
  }

  const buffer = await file.arrayBuffer();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);

  const sheets: RawSheetData[] = [];
  wb.worksheets.forEach((ws) => {
    const rows: string[][] = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const maxCol = ws.columnCount || row.cellCount;
      const arr: string[] = [];
      for (let c = 1; c <= maxCol; c++) {
        arr.push(cellValueToString(row.getCell(c).value));
      }
      if (arr.some((x) => x.trim().length > 0)) {
        rows.push(arr);
      }
    });
    if (rows.length > 0) sheets.push({ name: ws.name, rows });
  });

  return sheets;
}

export function getSampleRecords(): RawSheetData {
  return {
    name: 'بيانات-تجريبية',
    rows: [
      ['الاسم الكامل', 'الرقم القومي', 'ملاحظات'],
      ['  السيد   أحمد محمود علي  ', '29204150101234', 'القاهرة'],
      ['آمنة إبراهيم حسن خليل', '30308191200468', 'الدقهلية'],
      ['إسلام محمد عبد الرحمن', '29811222100752', 'الجيزة'],
      ['أحمد مصطفى عبد الله', '29502030201175', 'الإسكندرية'],
      ['فاطمة الزهراء سعيد', '30106101300824', 'الشرقية'],
      ['المصري كريم عادل', '28909092700319', 'قنا'],
      ['سارة يوسف حسين', '29905212600547', 'سوهاج'],
      ['عمر خالد إبراهيم', '30512121600931', 'الغربية'],
      ['منة الله طارق حسن', '30203140100284', 'مكرر للتجربة'],
      ['أحمد مصطفى عبد الله', '29502030201175', 'مكرر عمداً'],
      ['يوسف عادل ناصر', '297011514', 'رقم ناقص للتنبيه'],
    ],
  };
}

export async function exportSortedToXlsx(params: {
  rows: EnrichedPersonRecord[];
  extraHeaders: string[];
  autoRenumber: boolean;
  includeExtracted: boolean;
  isRtl: boolean;
  headers: {
    index: string;
    name: string;
    nationalId: string;
    gender: string;
    birthDate: string;
    age: string;
    governorate: string;
    status: string;
    maleLabel: string;
    femaleLabel: string;
    validLabel: string;
    duplicateLabel: string;
    incompleteLabel: string;
    invalidDateLabel: string;
  };
}): Promise<Blob> {
  const { rows, extraHeaders, autoRenumber, includeExtracted, isRtl, headers } = params;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(isRtl ? 'القائمة المرتبة' : 'Sorted List', {
    views: [{ rightToLeft: isRtl }],
  });

  const cols: string[] = [];
  if (autoRenumber) cols.push(headers.index);
  cols.push(headers.name, headers.nationalId);
  if (includeExtracted) {
    cols.push(headers.gender, headers.birthDate, headers.age, headers.governorate, headers.status);
  }
  cols.push(...extraHeaders);

  const headerRow = ws.addRow(cols);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF5B21B6' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF4C1D95' } },
      bottom: { style: 'thin', color: { argb: 'FF4C1D95' } },
      left: { style: 'thin', color: { argb: 'FF4C1D95' } },
      right: { style: 'thin', color: { argb: 'FF4C1D95' } },
    };
  });

  rows.forEach((r, idx) => {
    const statusLabel = r.isDuplicate
      ? headers.duplicateLabel
      : r.parsed.status === 'incomplete'
      ? headers.incompleteLabel
      : r.parsed.status === 'invalid-date'
      ? headers.invalidDateLabel
      : headers.validLabel;

    const genderLabel =
      r.parsed.gender === 'male'
        ? headers.maleLabel
        : r.parsed.gender === 'female'
        ? headers.femaleLabel
        : '—';

    const vals: (string | number)[] = [];
    if (autoRenumber) vals.push(idx + 1);
    vals.push(r.displayName, r.parsed.cleaned || r.nationalId);
    if (includeExtracted) {
      vals.push(
        genderLabel,
        r.parsed.birthDateIso ?? '—',
        r.parsed.ageYears ?? '—',
        isRtl ? r.parsed.governorateAr : r.parsed.governorateEn,
        statusLabel
      );
    }
    vals.push(...r.extraCols);

    const row = ws.addRow(vals);
    row.height = 22;

    const bgArgb = r.isDuplicate
      ? 'FFFFF7ED'
      : r.parsed.status !== 'valid'
      ? 'FFFFF1F2'
      : idx % 2 === 1
      ? 'FFF8FAFC'
      : 'FFFFFFFF';

    row.eachCell((cell, colNum) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
      cell.alignment = { vertical: 'middle', horizontal: colNum === (autoRenumber ? 2 : 1) ? (isRtl ? 'right' : 'left') : 'center' };
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
      // Store National ID as explicit text format so Excel never converts 14 digits to scientific notation!
      if (colNum === (autoRenumber ? 3 : 2)) {
        cell.numFmt = '@';
      }
    });
  });

  // Auto-fit column widths
  ws.columns.forEach((column, idx) => {
    let maxLen = String(cols[idx] ?? '').length + 4;
    rows.slice(0, 200).forEach((r) => {
      const target = idx === (autoRenumber ? 1 : 0) ? r.displayName.length : 16;
      if (target + 4 > maxLen) maxLen = target + 4;
    });
    column.width = Math.min(42, Math.max(10, maxLen));
  });

  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function buildDelimitedExport(params: {
  rows: EnrichedPersonRecord[];
  extraHeaders: string[];
  autoRenumber: boolean;
  includeExtracted: boolean;
  isRtl: boolean;
  delim: ',' | '\t';
  headers: {
    index: string;
    name: string;
    nationalId: string;
    gender: string;
    birthDate: string;
    age: string;
    governorate: string;
    status: string;
    maleLabel: string;
    femaleLabel: string;
    validLabel: string;
    duplicateLabel: string;
    incompleteLabel: string;
    invalidDateLabel: string;
  };
}): string {
  const { rows, extraHeaders, autoRenumber, includeExtracted, isRtl, delim, headers } = params;
  const esc = (v: string | number) => {
    const s = String(v ?? '');
    if (delim === ',' && /[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const cols: string[] = [];
  if (autoRenumber) cols.push(headers.index);
  cols.push(headers.name, headers.nationalId);
  if (includeExtracted) {
    cols.push(headers.gender, headers.birthDate, headers.age, headers.governorate, headers.status);
  }
  cols.push(...extraHeaders);

  const lines = [cols.map(esc).join(delim)];
  rows.forEach((r, idx) => {
    const statusLabel = r.isDuplicate
      ? headers.duplicateLabel
      : r.parsed.status === 'incomplete'
      ? headers.incompleteLabel
      : r.parsed.status === 'invalid-date'
      ? headers.invalidDateLabel
      : headers.validLabel;
    const genderLabel =
      r.parsed.gender === 'male'
        ? headers.maleLabel
        : r.parsed.gender === 'female'
        ? headers.femaleLabel
        : '—';

    const vals: (string | number)[] = [];
    if (autoRenumber) vals.push(idx + 1);
    vals.push(r.displayName, r.parsed.cleaned || r.nationalId);
    if (includeExtracted) {
      vals.push(
        genderLabel,
        r.parsed.birthDateIso ?? '—',
        r.parsed.ageYears ?? '—',
        isRtl ? r.parsed.governorateAr : r.parsed.governorateEn,
        statusLabel
      );
    }
    vals.push(...r.extraCols);
    lines.push(vals.map(esc).join(delim));
  });
  return lines.join('\n');
}
