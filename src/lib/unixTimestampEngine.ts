export type TimestampUnit = 'auto' | 'seconds' | 'milliseconds';

export interface TimestampConversionResult {
  ok: true;
  unixSeconds: number;
  unixMilliseconds: number;
  detectedUnit: 'seconds' | 'milliseconds';
  isoUtc: string;
  utcReadable: string;
  localReadable: string;
  relativeAr: string;
  relativeEn: string;
  dateInputLocal: string; // YYYY-MM-DDTHH:mm:ss
}

export interface TimestampConversionError {
  ok: false;
  errorAr: string;
  errorEn: string;
}

export function formatRelativeTime(targetMs: number, nowMs: number = Date.now()): {
  ar: string;
  en: string;
} {
  const diffMs = targetMs - nowMs;
  const absSec = Math.round(Math.abs(diffMs) / 1000);
  const isPast = diffMs <= 0;

  if (absSec < 5) {
    return { ar: 'الآن', en: 'just now' };
  }

  const makeUnit = (value: number, arSing: string, arDual: string, arPlur: string, arMany: string, enSing: string, enPlur: string) => {
    let arLabel: string;
    if (value === 1) arLabel = arSing;
    else if (value === 2) arLabel = arDual;
    else if (value <= 10) arLabel = `${value} ${arPlur}`;
    else arLabel = `${value} ${arMany}`;
    const enLabel = `${value} ${value === 1 ? enSing : enPlur}`;
    return {
      ar: isPast ? `منذ ${arLabel}` : `بعد ${arLabel}`,
      en: isPast ? `${enLabel} ago` : `in ${enLabel}`,
    };
  };

  if (absSec < 60) {
    return makeUnit(absSec, 'ثانية', 'ثانيتين', 'ثوانٍ', 'ثانية', 'second', 'seconds');
  }
  const absMin = Math.round(absSec / 60);
  if (absMin < 60) {
    return makeUnit(absMin, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة', 'minute', 'minutes');
  }
  const absHours = Math.round(absMin / 60);
  if (absHours < 24) {
    return makeUnit(absHours, 'ساعة', 'ساعتين', 'ساعات', 'ساعة', 'hour', 'hours');
  }
  const absDays = Math.round(absHours / 24);
  if (absDays < 30) {
    return makeUnit(absDays, 'يوم', 'يومين', 'أيام', 'يومًا', 'day', 'days');
  }
  const absMonths = Math.round(absDays / 30.44);
  if (absMonths < 12) {
    return makeUnit(absMonths, 'شهر', 'شهرين', 'أشهر', 'شهرًا', 'month', 'months');
  }
  const absYears = Math.round(absDays / 365.25);
  return makeUnit(absYears, 'سنة', 'سنتين', 'سنوات', 'سنة', 'year', 'years');
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toLocalDateTimeInput(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

export function buildConversionFromMs(
  ms: number,
  detectedUnit: 'seconds' | 'milliseconds',
  nowMs: number = Date.now()
): TimestampConversionResult | TimestampConversionError {
  if (!Number.isFinite(ms)) {
    return {
      ok: false,
      errorAr: 'قيمة الطابع الزمني غير صالحة.',
      errorEn: 'Invalid timestamp value.',
    };
  }
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) {
    return {
      ok: false,
      errorAr: 'الرقم خارج نطاق التواريخ الصالحة في JavaScript.',
      errorEn: 'Timestamp is outside the valid JavaScript Date range.',
    };
  }

  const relative = formatRelativeTime(ms, nowMs);
  return {
    ok: true,
    unixSeconds: Math.floor(ms / 1000),
    unixMilliseconds: Math.trunc(ms),
    detectedUnit,
    isoUtc: date.toISOString(),
    utcReadable: date.toUTCString(),
    localReadable: date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }),
    relativeAr: relative.ar,
    relativeEn: relative.en,
    dateInputLocal: toLocalDateTimeInput(date),
  };
}

export function convertTimestampInput(
  raw: string,
  unit: TimestampUnit = 'auto',
  nowMs: number = Date.now()
): TimestampConversionResult | TimestampConversionError {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ok: false,
      errorAr: 'أدخل رقم Unix Timestamp لتحويله إلى تاريخ ووقت.',
      errorEn: 'Enter a Unix timestamp number to convert.',
    };
  }
  if (!/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return {
      ok: false,
      errorAr: 'يرجى إدخال أرقام فقط (مثال: 1766000000 أو 1766000000000).',
      errorEn: 'Please enter digits only (e.g. 1766000000 or 1766000000000).',
    };
  }

  const num = Number(trimmed);
  const absDigits = trimmed.replace(/^-/, '').split('.')[0].length;
  const resolvedUnit: 'seconds' | 'milliseconds' =
    unit === 'auto' ? (absDigits >= 12 ? 'milliseconds' : 'seconds') : unit;

  const ms = resolvedUnit === 'seconds' ? num * 1000 : num;
  return buildConversionFromMs(ms, resolvedUnit, nowMs);
}

export function convertDateStringToTimestamp(
  dateStr: string,
  isUtc: boolean,
  nowMs: number = Date.now()
): TimestampConversionResult | TimestampConversionError {
  const trimmed = dateStr.trim();
  if (!trimmed) {
    return {
      ok: false,
      errorAr: 'اختر تاريخًا ووقتًا للتحويل إلى Unix Timestamp.',
      errorEn: 'Choose a date and time to convert to a Unix timestamp.',
    };
  }

  const candidate = isUtc && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(trimmed) ? `${trimmed}Z` : trimmed;
  const ms = Date.parse(candidate);
  if (Number.isNaN(ms)) {
    return {
      ok: false,
      errorAr: 'صيغة التاريخ غير مفهومة — اختر تاريخًا صحيحًا أو استخدم صيغة ISO 8601.',
      errorEn: 'Unrecognized date format — pick a valid date or use ISO 8601.',
    };
  }
  return buildConversionFromMs(ms, 'seconds', nowMs);
}
