// Catalog and pure helpers for 12-language Tesseract.js OCR with local/CDN fallback and IndexedDB cache checks.

export type OcrLanguageCode =
  | 'ara'
  | 'eng'
  | 'fra'
  | 'spa'
  | 'deu'
  | 'ita'
  | 'por'
  | 'rus'
  | 'chi_sim'
  | 'jpn'
  | 'kor'
  | 'hin';

export interface OcrLanguageMeta {
  code: OcrLanguageCode;
  nameAr: string;
  nameEn: string;
  nativeName: string;
  dir: 'rtl' | 'ltr';
  isBundledLocal: boolean;
}

export const OCR_LOCAL_LANG_PATH = '/tesseract/lang';
export const OCR_STANDARD_TESSDATA_PATH = 'https://tessdata.projectnaptha.com/4.0.0';
export const OCR_CDN_FALLBACK_LANG_PATH = OCR_STANDARD_TESSDATA_PATH;
export const OCR_WORKER_PATH = '/tesseract/worker.min.js';
export const OCR_CORE_PATH = '/tesseract/core';

export const OCR_LANGUAGES: readonly OcrLanguageMeta[] = [
  { code: 'ara', nameAr: 'العربية', nameEn: 'Arabic', nativeName: 'العربية', dir: 'rtl', isBundledLocal: true },
  { code: 'eng', nameAr: 'الإنجليزية', nameEn: 'English', nativeName: 'English', dir: 'ltr', isBundledLocal: true },
  { code: 'fra', nameAr: 'الفرنسية', nameEn: 'French', nativeName: 'Français', dir: 'ltr', isBundledLocal: false },
  { code: 'spa', nameAr: 'الإسبانية', nameEn: 'Spanish', nativeName: 'Español', dir: 'ltr', isBundledLocal: false },
  { code: 'deu', nameAr: 'الألمانية', nameEn: 'German', nativeName: 'Deutsch', dir: 'ltr', isBundledLocal: false },
  { code: 'ita', nameAr: 'الإيطالية', nameEn: 'Italian', nativeName: 'Italiano', dir: 'ltr', isBundledLocal: false },
  { code: 'por', nameAr: 'البرتغالية', nameEn: 'Portuguese', nativeName: 'Português', dir: 'ltr', isBundledLocal: false },
  { code: 'rus', nameAr: 'الروسية', nameEn: 'Russian', nativeName: 'Русский', dir: 'ltr', isBundledLocal: false },
  { code: 'chi_sim', nameAr: 'الصينية المبسطة', nameEn: 'Simplified Chinese', nativeName: '简体中文', dir: 'ltr', isBundledLocal: false },
  { code: 'jpn', nameAr: 'اليابانية', nameEn: 'Japanese', nativeName: '日本語', dir: 'ltr', isBundledLocal: false },
  { code: 'kor', nameAr: 'الكورية', nameEn: 'Korean', nativeName: '한국어', dir: 'ltr', isBundledLocal: false },
  { code: 'hin', nameAr: 'الهندية', nameEn: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr', isBundledLocal: false },
] as const;

export interface OcrQuickPreset {
  id: string;
  primary: OcrLanguageCode;
  secondary: OcrLanguageCode | null;
  labelAr: string;
  labelEn: string;
}

export const OCR_QUICK_PRESETS: readonly OcrQuickPreset[] = [
  { id: 'ara+eng', primary: 'ara', secondary: 'eng', labelAr: 'العربية + الإنجليزية', labelEn: 'Arabic + English' },
  { id: 'ara', primary: 'ara', secondary: null, labelAr: 'العربية فقط', labelEn: 'Arabic Only' },
  { id: 'eng', primary: 'eng', secondary: null, labelAr: 'الإنجليزية فقط', labelEn: 'English Only' },
  { id: 'ara+fra', primary: 'ara', secondary: 'fra', labelAr: 'العربية + الفرنسية', labelEn: 'Arabic + French' },
  { id: 'eng+spa', primary: 'eng', secondary: 'spa', labelAr: 'الإنجليزية + الإسبانية', labelEn: 'English + Spanish' },
  { id: 'eng+deu', primary: 'eng', secondary: 'deu', labelAr: 'الإنجليزية + الألمانية', labelEn: 'English + German' },
  { id: 'eng+chi_sim', primary: 'eng', secondary: 'chi_sim', labelAr: 'الإنجليزية + الصينية', labelEn: 'English + Chinese' },
] as const;

const LANG_MAP = new Map<OcrLanguageCode, OcrLanguageMeta>(OCR_LANGUAGES.map((l) => [l.code, l]));

export function getOcrLanguageByCode(code: OcrLanguageCode): OcrLanguageMeta | undefined {
  return LANG_MAP.get(code);
}

export function buildOcrLangList(
  primary: OcrLanguageCode,
  secondary: OcrLanguageCode | null
): OcrLanguageCode[] {
  if (!secondary || secondary === primary) {
    return [primary];
  }
  return [primary, secondary];
}

export function isLocalOnlyOcrLangs(langs: readonly OcrLanguageCode[]): boolean {
  return langs.length > 0 && langs.every((code) => Boolean(LANG_MAP.get(code)?.isBundledLocal));
}

export function filterOcrLanguages(query: string): readonly OcrLanguageMeta[] {
  const q = query.trim().toLowerCase();
  if (!q) return OCR_LANGUAGES;
  return OCR_LANGUAGES.filter(
    (lang) =>
      lang.code.toLowerCase().includes(q) ||
      lang.nameAr.includes(q) ||
      lang.nameEn.toLowerCase().includes(q) ||
      lang.nativeName.toLowerCase().includes(q)
  );
}

export function formatOcrLangLabel(langs: readonly OcrLanguageCode[], isAr: boolean): string {
  return langs
    .map((code) => {
      const meta = LANG_MAP.get(code);
      if (!meta) return code;
      return `${isAr ? meta.nameAr : meta.nameEn} (${meta.code})`;
    })
    .join(' + ');
}

export function getOcrTextDirection(langs: readonly OcrLanguageCode[]): 'rtl' | 'ltr' {
  const primary = langs[0];
  return LANG_MAP.get(primary)?.dir === 'rtl' ? 'rtl' : 'ltr';
}

/**
 * Safely checks which Tesseract language packs are already stored in IndexedDB (`keyval-store` / `keyval`).
 * Never initializes an empty version-1 database so Tesseract.js / idb-keyval can create its own store cleanly.
 */
export async function readCachedOcrLanguageCodes(
  codes: readonly OcrLanguageCode[] = OCR_LANGUAGES.map((l) => l.code)
): Promise<Set<OcrLanguageCode>> {
  const cached = new Set<OcrLanguageCode>();
  if (typeof indexedDB === 'undefined') {
    return cached;
  }

  try {
    if (typeof indexedDB.databases === 'function') {
      const dbs = await indexedDB.databases();
      const exists = dbs.some((db) => db.name === 'keyval-store');
      if (!exists) {
        return cached;
      }
    }

    const db = await new Promise<IDBDatabase | null>((resolve) => {
      let abortedForNewDb = false;
      const req = indexedDB.open('keyval-store');
      req.onupgradeneeded = () => {
        abortedForNewDb = true;
        req.transaction?.abort();
      };
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
      req.onsuccess = () => {
        if (abortedForNewDb) {
          req.result.close();
          resolve(null);
          return;
        }
        resolve(req.result);
      };
    });

    if (!db) return cached;

    try {
      if (!db.objectStoreNames.contains('keyval')) {
        return cached;
      }
      const tx = db.transaction('keyval', 'readonly');
      const store = tx.objectStore('keyval');
      await Promise.all(
        codes.map(
          (code) =>
            new Promise<void>((resolve) => {
              const keyReq = store.getKey(`./${code}.traineddata`);
              keyReq.onsuccess = () => {
                if (typeof keyReq.result !== 'undefined') {
                  cached.add(code);
                }
                resolve();
              };
              keyReq.onerror = () => resolve();
            })
        )
      );
    } finally {
      db.close();
    }
  } catch {
    // Ignore storage access errors in restricted/private browsing contexts
  }

  return cached;
}
