import type { ReactNode } from 'react';
import { ShieldCheck, Zap } from 'lucide-react';
import type { Language } from '../../types/tools.ts';

export interface ExcelWorkspaceChromeLabels {
  localBadge: string;
  quickLabel: string;
  uploadFile: string;
  jumpToResults: string;
  // Name & ID Sorter
  sorterSmartAZ: string;
  sorterExtractId: string;
  sorterIgnoreAl: string;
  sorterNormHamza: string;
  sorterIssuesOnly: string;
  // Duplicate Comparator
  dupCompareMode: string;
  dupAuditMode: string;
  dupSmartArabic: string;
  dupExactIds: string;
  dupShowDups: string;
  // Arabic Name Splitter
  splitMode: string;
  mergeMode: string;
  protectCompounds: string;
  stripHonorifics: string;
  unifyArabicLetters: string;
  // Sheet Splitter & Merger
  sheetSplitMode: string;
  sheetMergeMode: string;
  sheetUnifyHeaders: string;
  sheetSourceCol: string;
  sheetExportZip: string;
}

export const EXCEL_CHROME_LABELS: Record<Language, ExcelWorkspaceChromeLabels> = {
  ar: {
    localBadge: 'محلي 100%',
    quickLabel: 'اختصارات سريعة',
    uploadFile: 'رفع ملف',
    jumpToResults: 'الجدول',
    sorterSmartAZ: 'فرز أبجدي ذكي',
    sorterExtractId: 'تحليل الرقم القومي',
    sorterIgnoreAl: 'تجاهل «الـ»',
    sorterNormHamza: 'توحيد الهمزات',
    sorterIssuesOnly: 'الأخطاء والمكرر فقط',
    dupCompareMode: 'مقارنة قائمتين',
    dupAuditMode: 'فحص شيت واحد',
    dupSmartArabic: 'مطابقة عربية مرنة',
    dupExactIds: 'مطابقة حرفية',
    dupShowDups: 'المكرر فقط',
    splitMode: 'تقسيم الاسم',
    mergeMode: 'دمج وتنظيف',
    protectCompounds: 'حماية الأسماء المركبة',
    stripHonorifics: 'إزالة الألقاب',
    unifyArabicLetters: 'توحيد أ / ة / ي',
    sheetSplitMode: 'تقسيم حسب عمود',
    sheetMergeMode: 'دمج ملفات وشيتات',
    sheetUnifyHeaders: 'توحيد العناوين',
    sheetSourceCol: 'عمود المصدر',
    sheetExportZip: 'تصدير ZIP',
  },
  en: {
    localBadge: '100% Local',
    quickLabel: 'Quick actions',
    uploadFile: 'Upload',
    jumpToResults: 'Table',
    sorterSmartAZ: 'Smart A–Z',
    sorterExtractId: 'National ID Info',
    sorterIgnoreAl: 'Ignore "Al"',
    sorterNormHamza: 'Unify Hamzas',
    sorterIssuesOnly: 'Issues Only',
    dupCompareMode: 'Compare A vs B',
    dupAuditMode: 'Audit Sheet',
    dupSmartArabic: 'Smart Arabic Match',
    dupExactIds: 'Exact Match',
    dupShowDups: 'Duplicates Only',
    splitMode: 'Split Names',
    mergeMode: 'Merge & Clean',
    protectCompounds: 'Protect Compounds',
    stripHonorifics: 'Strip Titles',
    unifyArabicLetters: 'Unify أ / ة / ي',
    sheetSplitMode: 'Split by Column',
    sheetMergeMode: 'Merge Files',
    sheetUnifyHeaders: 'Unify Headers',
    sheetSourceCol: 'Source Column',
    sheetExportZip: 'Export ZIP',
  },
  es: {
    localBadge: '100% local',
    quickLabel: 'Accesos rápidos',
    uploadFile: 'Subir',
    jumpToResults: 'Tabla',
    sorterSmartAZ: 'Orden A–Z',
    sorterExtractId: 'Datos DNI',
    sorterIgnoreAl: 'Ignorar "Al"',
    sorterNormHamza: 'Unificar Hamza',
    sorterIssuesOnly: 'Solo errores',
    dupCompareMode: 'Comparar A/B',
    dupAuditMode: 'Auditar hoja',
    dupSmartArabic: 'Cruce árabe',
    dupExactIds: 'Exacto',
    dupShowDups: 'Solo duplicados',
    splitMode: 'Dividir',
    mergeMode: 'Unir y limpiar',
    protectCompounds: 'Compuestos',
    stripHonorifics: 'Quitar títulos',
    unifyArabicLetters: 'Unificar أ/ة/ي',
    sheetSplitMode: 'Por columna',
    sheetMergeMode: 'Unir archivos',
    sheetUnifyHeaders: 'Unificar títulos',
    sheetSourceCol: 'Col. origen',
    sheetExportZip: 'Exportar ZIP',
  },
  fr: {
    localBadge: '100% local',
    quickLabel: 'Raccourcis',
    uploadFile: 'Importer',
    jumpToResults: 'Tableau',
    sorterSmartAZ: 'Tri A–Z',
    sorterExtractId: 'Infos ID',
    sorterIgnoreAl: 'Ignorer « Al »',
    sorterNormHamza: 'Unifier Hamza',
    sorterIssuesOnly: 'Alertes seules',
    dupCompareMode: 'Comparer A/B',
    dupAuditMode: 'Auditer feuille',
    dupSmartArabic: 'Arabe souple',
    dupExactIds: 'Exact',
    dupShowDups: 'Doublons seuls',
    splitMode: 'Scinder',
    mergeMode: 'Fusionner',
    protectCompounds: 'Composés',
    stripHonorifics: 'Retirer titres',
    unifyArabicLetters: 'Unifier أ/ة/ي',
    sheetSplitMode: 'Par colonne',
    sheetMergeMode: 'Fusionner',
    sheetUnifyHeaders: 'Unifier en-têtes',
    sheetSourceCol: 'Col. source',
    sheetExportZip: 'Export ZIP',
  },
  de: {
    localBadge: '100% lokal',
    quickLabel: 'Schnellwahl',
    uploadFile: 'Hochladen',
    jumpToResults: 'Tabelle',
    sorterSmartAZ: 'A–Z-Sortierung',
    sorterExtractId: 'ID-Analyse',
    sorterIgnoreAl: '„Al“ ignorieren',
    sorterNormHamza: 'Hamza vereinheitlichen',
    sorterIssuesOnly: 'Nur Fehler',
    dupCompareMode: 'A vs. B',
    dupAuditMode: 'Blatt prüfen',
    dupSmartArabic: 'Arabisch flexibel',
    dupExactIds: 'Exakt',
    dupShowDups: 'Nur Duplikate',
    splitMode: 'Aufteilen',
    mergeMode: 'Zusammenführen',
    protectCompounds: 'Doppelnamen',
    stripHonorifics: 'Titel entfernen',
    unifyArabicLetters: 'أ/ة/ي angleichen',
    sheetSplitMode: 'Nach Spalte',
    sheetMergeMode: 'Dateien vereinen',
    sheetUnifyHeaders: 'Kopfzeilen angleichen',
    sheetSourceCol: 'Quellspalte',
    sheetExportZip: 'ZIP-Export',
  },
  pt: {
    localBadge: '100% local',
    quickLabel: 'Atalhos',
    uploadFile: 'Enviar',
    jumpToResults: 'Tabela',
    sorterSmartAZ: 'Ordem A–Z',
    sorterExtractId: 'Dados ID',
    sorterIgnoreAl: 'Ignorar "Al"',
    sorterNormHamza: 'Unificar Hamza',
    sorterIssuesOnly: 'Só alertas',
    dupCompareMode: 'Comparar A/B',
    dupAuditMode: 'Auditar aba',
    dupSmartArabic: 'Árabe flexível',
    dupExactIds: 'Exato',
    dupShowDups: 'Só duplicados',
    splitMode: 'Dividir',
    mergeMode: 'Unir e limpar',
    protectCompounds: 'Compostos',
    stripHonorifics: 'Remover títulos',
    unifyArabicLetters: 'Unificar أ/ة/ي',
    sheetSplitMode: 'Por coluna',
    sheetMergeMode: 'Unir arquivos',
    sheetUnifyHeaders: 'Unificar títulos',
    sheetSourceCol: 'Col. origem',
    sheetExportZip: 'Exportar ZIP',
  },
  hi: {
    localBadge: '100% लोकल',
    quickLabel: 'त्वरित विकल्प',
    uploadFile: 'फ़ाइल अपलोड',
    jumpToResults: 'तालिका',
    sorterSmartAZ: 'स्मार्ट A–Z',
    sorterExtractId: 'ID जानकारी',
    sorterIgnoreAl: '“Al” छोड़ें',
    sorterNormHamza: 'हमज़ा एकरूप करें',
    sorterIssuesOnly: 'केवल त्रुटियाँ',
    dupCompareMode: 'A/B तुलना',
    dupAuditMode: 'शीट जाँच',
    dupSmartArabic: 'लचीला अरबी मिलान',
    dupExactIds: 'सटीक मिलान',
    dupShowDups: 'केवल डुप्लीकेट',
    splitMode: 'नाम विभाजित',
    mergeMode: 'मर्ज व सफ़ाई',
    protectCompounds: 'संयुक्त नाम बचाएँ',
    stripHonorifics: 'उपाधियाँ हटाएँ',
    unifyArabicLetters: 'أ/ة/ي एकरूप',
    sheetSplitMode: 'कॉलम अनुसार',
    sheetMergeMode: 'फ़ाइलें मर्ज करें',
    sheetUnifyHeaders: 'हेडर एकरूप',
    sheetSourceCol: 'स्रोत कॉलम',
    sheetExportZip: 'ZIP निर्यात',
  },
  ru: {
    localBadge: '100% локально',
    quickLabel: 'Быстрые действия',
    uploadFile: 'Загрузить',
    jumpToResults: 'Таблица',
    sorterSmartAZ: 'Умная А–Я',
    sorterExtractId: 'Данные ID',
    sorterIgnoreAl: 'Игнорировать «Al»',
    sorterNormHamza: 'Униф. хамза',
    sorterIssuesOnly: 'Только ошибки',
    dupCompareMode: 'Сравнить A/B',
    dupAuditMode: 'Аудит листа',
    dupSmartArabic: 'Умный араб. поиск',
    dupExactIds: 'Точное совпад.',
    dupShowDups: 'Только дубли',
    splitMode: 'Разделить',
    mergeMode: 'Объединить',
    protectCompounds: 'Составные имена',
    stripHonorifics: 'Убрать титулы',
    unifyArabicLetters: 'Униф. أ/ة/ي',
    sheetSplitMode: 'По столбцу',
    sheetMergeMode: 'Слияние файлов',
    sheetUnifyHeaders: 'Выровнять заголовки',
    sheetSourceCol: 'Столбец источника',
    sheetExportZip: 'Экспорт ZIP',
  },
  zh: {
    localBadge: '100% 本地处理',
    quickLabel: '快捷操作',
    uploadFile: '上传',
    jumpToResults: '表格',
    sorterSmartAZ: '智能 A–Z 排序',
    sorterExtractId: '身份证信息',
    sorterIgnoreAl: '忽略 "Al"',
    sorterNormHamza: '统一 Hamza',
    sorterIssuesOnly: '仅显示异常',
    dupCompareMode: '对比 A/B',
    dupAuditMode: '单表查重',
    dupSmartArabic: '智能阿拉伯语匹配',
    dupExactIds: '精确匹配',
    dupShowDups: '仅重复项',
    splitMode: '拆分姓名',
    mergeMode: '合并清理',
    protectCompounds: '保护复合名',
    stripHonorifics: '去除头衔',
    unifyArabicLetters: '统一 أ/ة/ي',
    sheetSplitMode: '按列拆分',
    sheetMergeMode: '合并文件',
    sheetUnifyHeaders: '统一表头',
    sheetSourceCol: '来源列',
    sheetExportZip: '导出 ZIP',
  },
  ja: {
    localBadge: '100% ローカル',
    quickLabel: 'クイック操作',
    uploadFile: 'アップロード',
    jumpToResults: 'テーブル',
    sorterSmartAZ: 'スマート A–Z',
    sorterExtractId: 'ID情報抽出',
    sorterIgnoreAl: '「Al」を無視',
    sorterNormHamza: 'ハムザ統一',
    sorterIssuesOnly: 'エラーのみ',
    dupCompareMode: 'A/B 比較',
    dupAuditMode: '単一シート検査',
    dupSmartArabic: 'アラビア語柔軟一致',
    dupExactIds: '完全一致',
    dupShowDups: '重複のみ',
    splitMode: '分割',
    mergeMode: '結合・整形',
    protectCompounds: '複合名保護',
    stripHonorifics: '敬称削除',
    unifyArabicLetters: 'أ/ة/ي 統一',
    sheetSplitMode: '列で分割',
    sheetMergeMode: 'ファイル結合',
    sheetUnifyHeaders: '見出し統一',
    sheetSourceCol: 'ソース列',
    sheetExportZip: 'ZIP出力',
  },
  ko: {
    localBadge: '100% 로컬',
    quickLabel: '빠른 작업',
    uploadFile: '업로드',
    jumpToResults: '테이블',
    sorterSmartAZ: '스마트 A–Z',
    sorterExtractId: '신분증 정보',
    sorterIgnoreAl: '"Al" 무시',
    sorterNormHamza: '함자 통일',
    sorterIssuesOnly: '오류만 보기',
    dupCompareMode: 'A/B 비교',
    dupAuditMode: '시트 감사',
    dupSmartArabic: '아랍어 유연 일치',
    dupExactIds: '정확 일치',
    dupShowDups: '중복만 보기',
    splitMode: '분리',
    mergeMode: '병합·정리',
    protectCompounds: '복합 이름 보호',
    stripHonorifics: '호칭 제거',
    unifyArabicLetters: 'أ/ة/ي 통일',
    sheetSplitMode: '열 기준 분할',
    sheetMergeMode: '파일 병합',
    sheetUnifyHeaders: '헤더 통일',
    sheetSourceCol: '출처 열',
    sheetExportZip: 'ZIP 내보내기',
  },
  tr: {
    localBadge: '%100 Yerel',
    quickLabel: 'Hızlı işlemler',
    uploadFile: 'Yükle',
    jumpToResults: 'Tablo',
    sorterSmartAZ: 'Akıllı A–Z',
    sorterExtractId: 'Kimlik Bilgisi',
    sorterIgnoreAl: '"Al" yoksay',
    sorterNormHamza: 'Hemze birleştir',
    sorterIssuesOnly: 'Yalnızca hatalar',
    dupCompareMode: 'A/B Karşılaştır',
    dupAuditMode: 'Sayfa Denetle',
    dupSmartArabic: 'Akıllı Arapça',
    dupExactIds: 'Tam Eşleşme',
    dupShowDups: 'Yalnızca tekrar',
    splitMode: 'Böl',
    mergeMode: 'Birleştir',
    protectCompounds: 'Birleşik adlar',
    stripHonorifics: 'Unvanları sil',
    unifyArabicLetters: 'أ/ة/ي birleştir',
    sheetSplitMode: 'Sütuna göre böl',
    sheetMergeMode: 'Dosya birleştir',
    sheetUnifyHeaders: 'Başlık eşitle',
    sheetSourceCol: 'Kaynak sütun',
    sheetExportZip: 'ZIP Dışa Aktar',
  },
  it: {
    localBadge: '100% Locale',
    quickLabel: 'Azioni rapide',
    uploadFile: 'Carica',
    jumpToResults: 'Tabella',
    sorterSmartAZ: 'Ordine A–Z',
    sorterExtractId: 'Info ID',
    sorterIgnoreAl: 'Ignora “Al”',
    sorterNormHamza: 'Unifica Hamza',
    sorterIssuesOnly: 'Solo errori',
    dupCompareMode: 'Confronta A/B',
    dupAuditMode: 'Verifica foglio',
    dupSmartArabic: 'Arabo flessibile',
    dupExactIds: 'Esatto',
    dupShowDups: 'Solo duplicati',
    splitMode: 'Dividi',
    mergeMode: 'Unisci',
    protectCompounds: 'Nomi composti',
    stripHonorifics: 'Rimuovi titoli',
    unifyArabicLetters: 'Unifica أ/ة/ي',
    sheetSplitMode: 'Per colonna',
    sheetMergeMode: 'Unisci file',
    sheetUnifyHeaders: 'Unifica titoli',
    sheetSourceCol: 'Col. origine',
    sheetExportZip: 'Esporta ZIP',
  },
  bn: {
    localBadge: '১০০% লোকাল',
    quickLabel: 'দ্রুত অ্যাকশন',
    uploadFile: 'আপলোড',
    jumpToResults: 'টেবিল',
    sorterSmartAZ: 'স্মার্ট A–Z',
    sorterExtractId: 'ID তথ্য',
    sorterIgnoreAl: '“Al” উপেক্ষা',
    sorterNormHamza: 'হামজা একত্রীকরণ',
    sorterIssuesOnly: 'শুধু ত্রুটি',
    dupCompareMode: 'A/B তুলনা',
    dupAuditMode: 'শিট অডিট',
    dupSmartArabic: 'স্মার্ট আরবি মিল',
    dupExactIds: 'হুবহু মিল',
    dupShowDups: 'শুধু ডুপ্লিকেট',
    splitMode: 'ভাগ করুন',
    mergeMode: 'একত্র করুন',
    protectCompounds: 'যৌগিক নাম রক্ষা',
    stripHonorifics: 'উপাধি মুছুন',
    unifyArabicLetters: 'أ/ة/ي একত্রীকরণ',
    sheetSplitMode: 'কলাম অনুযায়ী',
    sheetMergeMode: 'ফাইল মার্জ',
    sheetUnifyHeaders: 'হেডার একত্র',
    sheetSourceCol: 'উৎস কলাম',
    sheetExportZip: 'ZIP এক্সপোর্ট',
  },
  id: {
    localBadge: '100% Lokal',
    quickLabel: 'Aksi cepat',
    uploadFile: 'Unggah',
    jumpToResults: 'Tabel',
    sorterSmartAZ: 'Urut A–Z',
    sorterExtractId: 'Info ID',
    sorterIgnoreAl: 'Abaikan “Al”',
    sorterNormHamza: 'Satukan Hamza',
    sorterIssuesOnly: 'Hanya masalah',
    dupCompareMode: 'Banding A/B',
    dupAuditMode: 'Audit sheet',
    dupSmartArabic: 'Arab fleksibel',
    dupExactIds: 'Persis',
    dupShowDups: 'Hanya duplikat',
    splitMode: 'Pisah',
    mergeMode: 'Gabung',
    protectCompounds: 'Nama majemuk',
    stripHonorifics: 'Hapus gelar',
    unifyArabicLetters: 'Satukan أ/ة/ي',
    sheetSplitMode: 'Per kolom',
    sheetMergeMode: 'Gabung file',
    sheetUnifyHeaders: 'Satukan header',
    sheetSourceCol: 'Kolom sumber',
    sheetExportZip: 'Ekspor ZIP',
  },
};

interface StickyActionToolbarProps {
  title: string;
  localBadge: string;
  privacyNote?: string;
  primaryActions: ReactNode;
  secondaryActions?: ReactNode;
}

export function StickyActionToolbar({
  title,
  localBadge,
  privacyNote,
  primaryActions,
  secondaryActions,
}: StickyActionToolbarProps) {
  return (
    <div className="sticky top-0 z-30 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-3.5 py-2.5 shadow-sm backdrop-blur-md transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
            title={privacyNote}
          >
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-xs font-bold text-[var(--text-primary)] sm:text-sm">
                {title}
              </p>
              <span className="hidden shrink-0 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 sm:inline-block dark:text-emerald-300">
                {localBadge}
              </span>
            </div>
            {privacyNote && (
              <p className="hidden truncate text-[11px] text-[var(--text-secondary)] 2xl:block">
                {privacyNote}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {secondaryActions}
          {secondaryActions && (
            <span
              className="mx-0.5 hidden h-5 w-px bg-[var(--border-subtle)] sm:inline-block"
              aria-hidden="true"
            />
          )}
          {primaryActions}
        </div>
      </div>
    </div>
  );
}

interface QuickShortcutsStripProps {
  label: string;
  children: ReactNode;
}

export function QuickShortcutsStrip({ label, children }: QuickShortcutsStripProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
      <span className="me-1 inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
        <Zap className="h-3.5 w-3.5 text-[var(--accent-text)]" />
        <span>{label}:</span>
      </span>
      {children}
    </div>
  );
}

interface QuickShortcutButtonProps {
  active?: boolean;
  disabled?: boolean;
  tone?: 'violet' | 'emerald' | 'amber' | 'sky';
  onClick: () => void;
  children: ReactNode;
}

export function QuickShortcutButton({
  active = false,
  disabled = false,
  tone = 'violet',
  onClick,
  children,
}: QuickShortcutButtonProps) {
  const activeStyles = {
    violet: 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]',
    emerald:
      'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    amber: 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300',
    sky: 'border-sky-500/60 bg-sky-500/15 text-sky-700 dark:text-sky-300',
  }[tone];

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
        active
          ? activeStyles
          : 'border-[var(--border-subtle)] bg-[var(--bg-page)]/70 text-[var(--text-secondary)] hover:border-[var(--btn-primary)]/45 hover:text-[var(--text-primary)]'
      }`}
    >
      {children}
    </button>
  );
}
