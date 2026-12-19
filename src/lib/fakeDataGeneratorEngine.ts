export type FakeDataLocale = 'en' | 'ar' | 'mixed';

export type FakeFieldKey = 'uuid' | 'name' | 'email' | 'phone' | 'city' | 'company' | 'date';

export interface FakeDataOptions {
  count: number; // 1..100
  locale: FakeDataLocale;
  fields: FakeFieldKey[];
  tableName?: string;
}

export interface FakeRecord {
  [key: string]: string;
}

const FIRST_NAMES_EN = [
  'Liam', 'Noah', 'Oliver', 'James', 'Lucas', 'Henry', 'Daniel', 'Omar', 'Adam', 'Yusuf',
  'Emma', 'Olivia', 'Ava', 'Sophia', 'Maya', 'Nora', 'Layla', 'Sara', 'Hannah', 'Chloe',
];
const LAST_NAMES_EN = [
  'Carter', 'Bennett', 'Hayes', 'Foster', 'Reed', 'Brooks', 'Turner', 'Miller', 'Morgan', 'Clark',
  'Hassan', 'Mansour', 'Nasser', 'Salem', 'Farid', 'Walker', 'Scott', 'Adams', 'Parker', 'Evans',
];
const FIRST_NAMES_AR = [
  'أحمد', 'محمد', 'عمر', 'يوسف', 'خالد', 'طارق', 'كريم', 'سعيد', 'رامي', 'هشام',
  'سارة', 'نور', 'ليلى', 'ريم', 'مريم', 'هند', 'داليا', 'ياسمين', 'منى', 'هدى',
];
const LAST_NAMES_AR = [
  'المصري', 'الحسن', 'العتيبي', 'الخالدي', 'المنصور', 'سالم', 'فؤاد', 'الشريف', 'النجار', 'عبدالله',
  'القحطاني', 'الغامدي', 'التميمي', 'الخطيب', 'سليمان', 'رضوان', 'بركات', 'حمدان', 'شاهين', 'نصار',
];
const CITIES_EN = [
  'Cairo', 'Riyadh', 'Dubai', 'Amman', 'Doha', 'Alexandria', 'Jeddah', 'London', 'Toronto', 'Austin',
  'Berlin', 'Madrid', 'Paris', 'Tokyo', 'Sydney', 'Singapore',
];
const CITIES_AR = [
  'القاهرة', 'الرياض', 'دبي', 'عمّان', 'الدوحة', 'الإسكندرية', 'جدة', 'الكويت',
  'المنامة', 'مسقط', 'الرباط', 'تونس', 'الشارقة', 'أبوظبي', 'الدمام', 'الجيزة',
];
const COMPANIES_EN = [
  'Vertex Digital', 'Nile Cloud', 'Cedar Tech', 'Orbit Systems', 'Nova Retail', 'Harbor Health',
  'Pulse Labs', 'Summit Logistics', 'Atlas Media', 'BrightWave Soft', 'Falcon Data', 'Horizon Studio',
];
const COMPANIES_AR = [
  'النيل السحابية', 'مدار للتقنية', 'أفق للبرمجيات', 'قمم للخدمات الرقمية', 'مسار للحلول الذكية',
  'نور للاتصالات', 'رواد الأعمال', 'صناعات المستقبل', 'بصمة للإعلام', 'الواحة التجارية',
];
const EMAIL_DOMAINS = ['example.com', 'example.org', 'example.net', 'test.local', 'demo.invalid'];
const PHONE_PREFIXES = ['+20-100', '+966-55', '+971-50', '+962-79', '+1-415', '+44-7700'];

function randInt(max: number): number {
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / max) * max;
    while (true) {
      globalThis.crypto.getRandomValues(arr);
      if (arr[0] < limit) return arr[0] % max;
    }
  }
  return Math.floor(Math.random() * max);
}

function pick<T>(list: readonly T[]): T {
  return list[randInt(list.length)];
}

export function generateUuidV4(): string {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) bytes[i] = randInt(256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function randomRecentDateIso(): string {
  const now = Date.now();
  const twoYearsMs = 2 * 365 * 24 * 60 * 60 * 1000;
  const ts = now - randInt(twoYearsMs);
  return new Date(ts).toISOString().slice(0, 10);
}

function generatePhone(): string {
  const prefix = pick(PHONE_PREFIXES);
  const a = String(100 + randInt(900));
  const b = String(1000 + randInt(9000));
  return `${prefix}-${a}-${b}`;
}

export function generateFakeTestData(options: FakeDataOptions): FakeRecord[] {
  const count = Math.max(1, Math.min(100, Math.round(options.count)));
  const fields: FakeFieldKey[] =
    options.fields.length > 0
      ? options.fields
      : ['uuid', 'name', 'email', 'phone', 'city', 'company', 'date'];

  const records: FakeRecord[] = [];

  for (let i = 0; i < count; i++) {
    const useAr =
      options.locale === 'ar' ? true : options.locale === 'en' ? false : i % 2 === 1;

    const firstEn = pick(FIRST_NAMES_EN);
    const lastEn = pick(LAST_NAMES_EN);
    const fullName = useAr
      ? `${pick(FIRST_NAMES_AR)} ${pick(LAST_NAMES_AR)}`
      : `${firstEn} ${lastEn}`;

    const slugEmail = `${firstEn.toLowerCase()}.${lastEn.toLowerCase()}${randInt(900) + 10}@${pick(EMAIL_DOMAINS)}`;

    const row: FakeRecord = {};
    for (const field of fields) {
      switch (field) {
        case 'uuid':
          row.uuid = generateUuidV4();
          break;
        case 'name':
          row.name = fullName;
          break;
        case 'email':
          row.email = slugEmail;
          break;
        case 'phone':
          row.phone = generatePhone();
          break;
        case 'city':
          row.city = useAr ? pick(CITIES_AR) : pick(CITIES_EN);
          break;
        case 'company':
          row.company = useAr ? pick(COMPANIES_AR) : pick(COMPANIES_EN);
          break;
        case 'date':
          row.date = randomRecentDateIso();
          break;
      }
    }
    records.push(row);
  }

  return records;
}

export function exportFakeDataAsJson(records: FakeRecord[]): string {
  return JSON.stringify(records, null, 2);
}

export function exportFakeDataAsCsv(records: FakeRecord[]): string {
  if (records.length === 0) return '';
  const headers = Object.keys(records[0]);
  const esc = (val: string) => {
    const safe = val.replace(/"/g, '""');
    return /[",\n\r]/.test(safe) ? `"${safe}"` : safe;
  };
  const lines = [
    headers.map(esc).join(','),
    ...records.map((row) => headers.map((h) => esc(row[h] ?? '')).join(',')),
  ];
  return lines.join('\n');
}

export function exportFakeDataAsSql(
  records: FakeRecord[],
  tableName = 'test_users'
): string {
  if (records.length === 0) return '';
  const cleanTable = tableName.replace(/[^a-zA-Z0-9_]/g, '') || 'test_users';
  const headers = Object.keys(records[0]);
  const colList = headers.join(', ');
  const escSql = (val: string) => `'${val.replace(/'/g, "''")}'`;

  const valueRows = records.map(
    (row) => `(${headers.map((h) => escSql(row[h] ?? '')).join(', ')})`
  );

  return `INSERT INTO ${cleanTable} (${colList})\nVALUES\n  ${valueRows.join(',\n  ')};`;
}
