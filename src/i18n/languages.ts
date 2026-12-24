import type { Language, SectionDefinition, SectionId, ToolDefinition } from '../types/tools.ts';
import { CAROUSEL_FAQS_BY_LANG } from './carouselStrings.ts';
import { KEN_BURNS_FAQS_BY_LANG } from './kenBurnsStrings.ts';
import { NATIONAL_ID_FAQS_BY_LANG } from './nationalIdSorterStrings.ts';
import { DUPLICATE_COMPARATOR_FAQS_BY_LANG } from './duplicateComparatorStrings.ts';
import { ARABIC_NAME_SPLITTER_FAQS_BY_LANG } from './arabicNameSplitterStrings.ts';
import { SHEET_SPLITTER_MERGER_FAQS_BY_LANG } from './sheetSplitterMergerStrings.ts';
import { SCREEN_RECORDER_FAQS_BY_LANG } from './screenRecorderStrings.ts';
import { VIDEO_TRIMMER_FAQS_BY_LANG } from './videoTrimmerStrings.ts';

export interface LanguageMeta {
  code: Language;
  shortLabel: string;
  flag: string;
  nativeName: string;
  englishName: string;
  dir: 'rtl' | 'ltr';
  ogLocale: string;
}

export const SUPPORTED_LANGUAGES: readonly LanguageMeta[] = [
  { code: 'ar', shortLabel: 'AR', flag: '🇸🇦', nativeName: 'العربية', englishName: 'Arabic', dir: 'rtl', ogLocale: 'ar_AR' },
  { code: 'en', shortLabel: 'EN', flag: '🇺🇸', nativeName: 'English', englishName: 'English', dir: 'ltr', ogLocale: 'en_US' },
  { code: 'es', shortLabel: 'ES', flag: '🇪🇸', nativeName: 'Español', englishName: 'Spanish', dir: 'ltr', ogLocale: 'es_ES' },
  { code: 'fr', shortLabel: 'FR', flag: '🇫🇷', nativeName: 'Français', englishName: 'French', dir: 'ltr', ogLocale: 'fr_FR' },
  { code: 'de', shortLabel: 'DE', flag: '🇩🇪', nativeName: 'Deutsch', englishName: 'German', dir: 'ltr', ogLocale: 'de_DE' },
  { code: 'it', shortLabel: 'IT', flag: '🇮🇹', nativeName: 'Italiano', englishName: 'Italian', dir: 'ltr', ogLocale: 'it_IT' },
  { code: 'pt', shortLabel: 'PT', flag: '🇧🇷', nativeName: 'Português', englishName: 'Portuguese', dir: 'ltr', ogLocale: 'pt_BR' },
  { code: 'ru', shortLabel: 'RU', flag: '🇷🇺', nativeName: 'Русский', englishName: 'Russian', dir: 'ltr', ogLocale: 'ru_RU' },
  { code: 'zh', shortLabel: 'ZH', flag: '🇨🇳', nativeName: '中文', englishName: 'Chinese', dir: 'ltr', ogLocale: 'zh_CN' },
  { code: 'ja', shortLabel: 'JA', flag: '🇯🇵', nativeName: '日本語', englishName: 'Japanese', dir: 'ltr', ogLocale: 'ja_JP' },
  { code: 'ko', shortLabel: 'KO', flag: '🇰🇷', nativeName: '한국어', englishName: 'Korean', dir: 'ltr', ogLocale: 'ko_KR' },
  { code: 'hi', shortLabel: 'HI', flag: '🇮🇳', nativeName: 'हिन्दी', englishName: 'Hindi', dir: 'ltr', ogLocale: 'hi_IN' },
  { code: 'bn', shortLabel: 'BN', flag: '🇧🇩', nativeName: 'বাংলা', englishName: 'Bengali', dir: 'ltr', ogLocale: 'bn_BD' },
  { code: 'tr', shortLabel: 'TR', flag: '🇹🇷', nativeName: 'Türkçe', englishName: 'Turkish', dir: 'ltr', ogLocale: 'tr_TR' },
  { code: 'id', shortLabel: 'ID', flag: '🇮🇩', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian', dir: 'ltr', ogLocale: 'id_ID' },
] as const;

export const SUPPORTED_LANG_CODES: readonly Language[] = SUPPORTED_LANGUAGES.map((l) => l.code);

const LANG_CODE_SET = new Set<string>(SUPPORTED_LANG_CODES);

export function isSupportedLanguage(value: string | null | undefined): value is Language {
  return typeof value === 'string' && LANG_CODE_SET.has(value);
}

export function getLanguageMeta(code: Language): LanguageMeta {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code) ?? SUPPORTED_LANGUAGES[1];
}

export function extractLangPrefix(pathname: string): Language | undefined {
  const first = pathname.split('/')[1];
  return isSupportedLanguage(first) ? first : undefined;
}

export function stripLangPrefix(pathname: string): string {
  const clean = pathname.replace(/^\/(ar|en|es|fr|de|it|pt|ru|zh|ja|ko|hi|bn|tr|id)(?=\/|$)/, '');
  return clean || '/';
}

export function localizePath(path: string, lang?: Language): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (!lang) return clean;
  return clean === '/' ? `/${lang}` : `/${lang}${clean}`;
}

export interface UiStrings {
  brandTitle: string;
  navHome: string;
  navImage: string;
  navPdf: string;
  navFiles: string;
  navText: string;
  navExcel: string;
  navColors: string;
  navSearch: string;
  openEditor: string;
  privacyBadgeFull: string;
  privacyBadgeShort: string;
  cloudBadgeFull: string;
  lightMode: string;
  darkMode: string;
  searchShortcutLabel: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  searchPlaceholder: string;
  divisionsHeading: string;
  divisionsSubheading: string;
  exploreDivision: string;
  catalogTitle: (count: number) => string;
  catalogSubtitle: string;
  allLabel: (count: number) => string;
  allCategories: string;
  showMore: (count: number) => string;
  showLess: string;
  showingCount: (shown: number, total: number) => string;
  homeBreadcrumb: string;
  inputFormats: string;
  outputFormats: string;
  maxFileLimit: string;
  executionPrivacy: string;
  localEngine: string;
  serverEngine: string;
  faqTitle: (toolName: string) => string;
  faqSubtitle: string;
  relatedTools: string;
  openTool: string;
  sisterPlatformsHeading: string;
  stepsHeading: (toolName: string) => string;
  keywordsLabel: string;
  backToHome: string;
  favorites: string;
  recentlyUsed: string;
  clearHistory: string;
  advertisementLabel: string;
  newBadge: string;
}

export const UI_STRINGS: Record<Language, UiStrings> = {
  ar: {
    brandTitle: 'Image Solutions – حلول الصور',
    navHome: 'الرئيسية',
    navImage: 'حلول الصور',
    navPdf: 'حلول PDF',
    navFiles: 'حلول الملفات',
    navText: 'حلول النصوص',
    navExcel: 'حلول Excel',
    navColors: 'الألوان',
    navSearch: 'البحث',
    openEditor: 'ابدأ التحرير',
    privacyBadgeFull: 'خصوصية 100% · ملفاتك تُعالج محلياً داخل متصفحك ولا تُرفع لأي سيرفر',
    privacyBadgeShort: 'خصوصية 100% · معالجة محلية داخل متصفحك دون رفع أي ملف',
    cloudBadgeFull: 'معالجة سحابية مؤمنة · تستخدم هذه الأداة خادماً معزولاً لتوليد النتائج دون تخزين دائم لبياناتك',
    lightMode: 'الوضع الفاتح',
    darkMode: 'الوضع الداكن',
    searchShortcutLabel: 'بحث',
    heroEyebrow: 'منصة أدوات احترافية موحدة · معالجة محلية سريعة',
    heroTitle: 'كل حلول الصور والمستندات والملفات وExcel في مساحة عمل واحدة',
    heroSubtitle: 'ابدأ الآن بقسم حلول الصور الكامل: تغيير الحجم، القص التفاعلي، الضغط، تحويل الصيغ، المعالجة الجماعية، وتوليد الصور بدقة تصل إلى 4K.',
    heroPrimaryCta: 'افتح محرر الصور الآن',
    heroSecondaryCta: 'توليد صور 1K / 2K / 4K',
    searchPlaceholder: 'ابحث عن أداة: قص، ضغط، تصغير، تحويل WebP، توليد 4K...',
    divisionsHeading: 'الأقسام الستة الرئيسية للمنصة',
    divisionsSubheading: 'كل قسم يمتلك صفحته المستقلة وأدواته المتخصصة ومساحة العمل الملائمة لنوع الملف.',
    exploreDivision: 'تصفح القسم',
    catalogTitle: (n) => `أبرز الأدوات في المنصة (${n} أداة نشطة)`,
    catalogSubtitle: 'جميع هذه الأدوات تعمل فعليًا الآن وتفتح في مساحة عمل تفاعلية فورية مع رابط سيو مخصص.',
    allLabel: (n) => `الكل (${n})`,
    allCategories: 'كل التصنيفات',
    showMore: (n) => `عرض المزيد (${n} إضافية)`,
    showLess: 'عرض أقل',
    showingCount: (s, tot) => `عرض ${s} من أصل ${tot} أداة`,
    homeBreadcrumb: 'الرئيسية',
    inputFormats: 'صيغ الإدخال المدعومة',
    outputFormats: 'صيغ الإخراج والتصدير',
    maxFileLimit: 'الحد الأقصى لحجم الملف',
    executionPrivacy: 'الخصوصية ومكان التنفيذ',
    localEngine: 'محلي 100% — ملفك لا يغادر جهازك',
    serverEngine: 'معالجة خادمية معزولة (store: false)',
    faqTitle: (name) => `الأسئلة الشائعة حول ${name}`,
    faqSubtitle: 'إجابات مباشرة حول طريقة الاستخدام، الصيغ المدعومة، والأمان والخصوصية.',
    relatedTools: 'أدوات ذات صلة',
    openTool: 'افتح الأداة',
    sisterPlatformsHeading: 'منصاتنا الشقيقة',
    stepsHeading: (name) => `طريقة استخدام ${name} في 3 خطوات`,
    keywordsLabel: 'كلمات مفتاحية:',
    backToHome: 'العودة للرئيسية',
    favorites: 'المفضلة',
    recentlyUsed: 'المستخدمة مؤخراً',
    clearHistory: 'مسح السجل',
    advertisementLabel: 'إعلان',
    newBadge: 'جديد',
  },
  en: {
    brandTitle: 'Image Solutions',
    navHome: 'Home',
    navImage: 'Image',
    navPdf: 'PDF',
    navFiles: 'Files',
    navText: 'Text',
    navExcel: 'Excel',
    navColors: 'Colors',
    navSearch: 'Search',
    openEditor: 'Open Editor',
    privacyBadgeFull: '100% Private · Processed locally in your browser, files never leave your device',
    privacyBadgeShort: '100% Private · Processed locally in your browser',
    cloudBadgeFull: 'Secure Cloud Processing · Uses a stateless server to generate results without permanent storage',
    lightMode: 'Light',
    darkMode: 'Dark',
    searchShortcutLabel: 'Search',
    heroEyebrow: 'Unified Tools Platform · Fast Local Processing',
    heroTitle: 'Every Image, PDF, File, Text & Excel Solution in One Workspace',
    heroSubtitle: 'Start immediately with Image Solutions: precision resize, 8-handle crop, compression, format conversion, batch queue, and 4K AI generation.',
    heroPrimaryCta: 'Launch Image Workbench',
    heroSecondaryCta: 'Generate 1K / 2K / 4K AI Images',
    searchPlaceholder: 'Search tools: resize, crop, compress, WebP, 4K AI...',
    divisionsHeading: 'Six Core Platform Divisions',
    divisionsSubheading: 'Each division has its own dedicated hub, specialized tools, and file-native workspace.',
    exploreDivision: 'Explore Division',
    catalogTitle: (n) => `Featured Platform Tools (${n} Active)`,
    catalogSubtitle: 'Every tool listed below runs live inside an interactive workbench with its own dedicated SEO route.',
    allLabel: (n) => `All (${n})`,
    allCategories: 'All Categories',
    showMore: (n) => `Show More (+${n})`,
    showLess: 'Show Less',
    showingCount: (s, tot) => `Showing ${s} of ${tot} tools`,
    homeBreadcrumb: 'Home',
    inputFormats: 'Input Formats',
    outputFormats: 'Output Formats',
    maxFileLimit: 'Max File Limit',
    executionPrivacy: 'Execution & Privacy',
    localEngine: '100% Local — Zero Server Uploads',
    serverEngine: 'Stateless Server API (store: false)',
    faqTitle: (name) => `Frequently Asked Questions — ${name}`,
    faqSubtitle: 'Direct, accurate answers covering usage, supported formats, and privacy.',
    relatedTools: 'Related Tools',
    openTool: 'Open Tool',
    sisterPlatformsHeading: 'Our Sister Platforms',
    stepsHeading: (name) => `How to Use ${name} in 3 Steps`,
    keywordsLabel: 'Popular searches:',
    backToHome: 'Back to Home',
    favorites: 'Favorites',
    recentlyUsed: 'Recently Used',
    clearHistory: 'Clear',
    advertisementLabel: 'Advertisement',
    newBadge: 'New',
  },
  es: {
    brandTitle: 'Image Solutions',
    navHome: 'Inicio',
    navImage: 'Imágenes',
    navPdf: 'PDF',
    navFiles: 'Archivos',
    navText: 'Texto',
    navExcel: 'Excel',
    navColors: 'Colores',
    navSearch: 'Buscar',
    openEditor: 'Abrir editor',
    privacyBadgeFull: '100% Privado · Procesado localmente en tu navegador, tus archivos nunca salen de tu dispositivo',
    privacyBadgeShort: '100% Privado · Procesamiento local en tu navegador',
    cloudBadgeFull: 'Procesamiento en la nube seguro · Servidor sin estado sin almacenamiento permanente',
    lightMode: 'Claro',
    darkMode: 'Oscuro',
    searchShortcutLabel: 'Buscar',
    heroEyebrow: 'Plataforma Unificada · Procesamiento Local Rápido',
    heroTitle: 'Todas las soluciones de Imágenes, PDF, Archivos, Texto y Excel en un solo lugar',
    heroSubtitle: 'Comienza al instante: redimensionar, recortar, comprimir, convertir formatos, procesamiento por lotes y diseño de color.',
    heroPrimaryCta: 'Abrir editor de imágenes',
    heroSecondaryCta: 'Generar imágenes IA 1K / 2K / 4K',
    searchPlaceholder: 'Buscar herramientas: reducir, comprimir, recortar, WebP, PDF...',
    divisionsHeading: 'Seis divisiones principales',
    divisionsSubheading: 'Cada división tiene su propio centro dedicado y espacio de trabajo nativo para cada archivo.',
    exploreDivision: 'Explorar división',
    catalogTitle: (n) => `Herramientas destacadas (${n} activas)`,
    catalogSubtitle: 'Todas las herramientas funcionan al instante en tu navegador con URL SEO dedicada.',
    allLabel: (n) => `Todas (${n})`,
    allCategories: 'Todas las categorías',
    showMore: (n) => `Mostrar más (+${n})`,
    showLess: 'Mostrar menos',
    showingCount: (s, tot) => `Mostrando ${s} de ${tot} herramientas`,
    homeBreadcrumb: 'Inicio',
    inputFormats: 'Formatos de entrada',
    outputFormats: 'Formatos de salida',
    maxFileLimit: 'Tamaño máximo',
    executionPrivacy: 'Ejecución y privacidad',
    localEngine: '100% Local — Sin subidas al servidor',
    serverEngine: 'API sin estado (store: false)',
    faqTitle: (name) => `Preguntas frecuentes — ${name}`,
    faqSubtitle: 'Respuestas claras sobre cómo usar la herramienta, formatos compatibles y privacidad.',
    relatedTools: 'Herramientas relacionadas',
    openTool: 'Abrir herramienta',
    sisterPlatformsHeading: 'Nuestras plataformas hermanas',
    stepsHeading: (name) => `Cómo usar ${name} en 3 pasos`,
    keywordsLabel: 'Búsquedas populares:',
    backToHome: 'Volver al inicio',
    favorites: 'Favoritos',
    recentlyUsed: 'Usados recientemente',
    clearHistory: 'Limpiar',
    advertisementLabel: 'Anuncio',
    newBadge: 'Nuevo',
  },
  fr: {
    brandTitle: 'Image Solutions',
    navHome: 'Accueil',
    navImage: 'Images',
    navPdf: 'PDF',
    navFiles: 'Fichiers',
    navText: 'Texte',
    navExcel: 'Excel',
    navColors: 'Couleurs',
    navSearch: 'Rechercher',
    openEditor: 'Ouvrir l’éditeur',
    privacyBadgeFull: '100% Privé · Traité localement dans votre navigateur, vos fichiers ne quittent jamais votre appareil',
    privacyBadgeShort: '100% Privé · Traitement local dans votre navigateur',
    cloudBadgeFull: 'Traitement cloud sécurisé · Serveur sans état et sans stockage permanent',
    lightMode: 'Clair',
    darkMode: 'Sombre',
    searchShortcutLabel: 'Rechercher',
    heroEyebrow: 'Plateforme Unifiée · Traitement Local Rapide',
    heroTitle: 'Toutes vos solutions Image, PDF, Fichiers, Texte et Excel au même endroit',
    heroSubtitle: 'Redimensionnez, recadrez, compressez, convertissez et traitez vos fichiers par lots directement dans votre navigateur.',
    heroPrimaryCta: 'Ouvrir l’atelier image',
    heroSecondaryCta: 'Générer des images IA 4K',
    searchPlaceholder: 'Rechercher : compresser, réduire, recadrer, WebP, PDF...',
    divisionsHeading: 'Six divisions principales',
    divisionsSubheading: 'Chaque division dispose d’outils spécialisés et d’un espace de travail dédié.',
    exploreDivision: 'Explorer',
    catalogTitle: (n) => `Outils en vedette (${n} actifs)`,
    catalogSubtitle: 'Chaque outil fonctionne immédiatement dans votre navigateur avec une URL SEO dédiée.',
    allLabel: (n) => `Tous (${n})`,
    allCategories: 'Toutes les catégories',
    showMore: (n) => `Afficher plus (+${n})`,
    showLess: 'Afficher moins',
    showingCount: (s, tot) => `${s} sur ${tot} outils affichés`,
    homeBreadcrumb: 'Accueil',
    inputFormats: 'Formats d’entrée',
    outputFormats: 'Formats de sortie',
    maxFileLimit: 'Taille maximale',
    executionPrivacy: 'Exécution et confidentialité',
    localEngine: '100% Local — Aucun envoi serveur',
    serverEngine: 'API sans état (store: false)',
    faqTitle: (name) => `Questions fréquentes — ${name}`,
    faqSubtitle: 'Réponses directes sur l’utilisation, les formats pris en charge et la confidentialité.',
    relatedTools: 'Outils associés',
    openTool: 'Ouvrir l’outil',
    sisterPlatformsHeading: 'Nos plateformes sœurs',
    stepsHeading: (name) => `Comment utiliser ${name} en 3 étapes`,
    keywordsLabel: 'Recherches fréquentes :',
    backToHome: 'Retour à l’accueil',
    favorites: 'Favoris',
    recentlyUsed: 'Récemment utilisés',
    clearHistory: 'Effacer',
    advertisementLabel: 'Publicité',
    newBadge: 'Nouveau',
  },
  de: {
    brandTitle: 'Image Solutions',
    navHome: 'Start',
    navImage: 'Bilder',
    navPdf: 'PDF',
    navFiles: 'Dateien',
    navText: 'Text',
    navExcel: 'Excel',
    navColors: 'Farben',
    navSearch: 'Suche',
    openEditor: 'Editor öffnen',
    privacyBadgeFull: '100% Privat · Lokal im Browser verarbeitet, Dateien verlassen niemals Ihr Gerät',
    privacyBadgeShort: '100% Privat · Lokal im Browser verarbeitet',
    cloudBadgeFull: 'Sichere Cloud-Verarbeitung · Zustandsloser Server ohne dauerhafte Speicherung',
    lightMode: 'Hell',
    darkMode: 'Dunkel',
    searchShortcutLabel: 'Suche',
    heroEyebrow: 'Einheitliche Plattform · Schnelle lokale Verarbeitung',
    heroTitle: 'Alle Bild-, PDF-, Datei-, Text- und Excel-Lösungen an einem Ort',
    heroSubtitle: 'Größe ändern, zuschneiden, komprimieren, konvertieren und Stapelverarbeitung direkt in Ihrem Browser.',
    heroPrimaryCta: 'Bild-Editor starten',
    heroSecondaryCta: '1K / 2K / 4K KI-Bilder erstellen',
    searchPlaceholder: 'Tools suchen: verkleinern, komprimieren, WebP, PDF...',
    divisionsHeading: 'Sechs zentrale Bereiche',
    divisionsSubheading: 'Jeder Bereich bietet spezialisierte Werkzeuge und einen optimierten Arbeitsbereich.',
    exploreDivision: 'Bereich öffnen',
    catalogTitle: (n) => `Ausgewählte Tools (${n} aktiv)`,
    catalogSubtitle: 'Jedes Tool läuft sofort lokal im Browser mit eigener SEO-URL.',
    allLabel: (n) => `Alle (${n})`,
    allCategories: 'Alle Kategorien',
    showMore: (n) => `Mehr anzeigen (+${n})`,
    showLess: 'Weniger anzeigen',
    showingCount: (s, tot) => `${s} von ${tot} Tools`,
    homeBreadcrumb: 'Start',
    inputFormats: 'Eingabeformate',
    outputFormats: 'Ausgabeformate',
    maxFileLimit: 'Max. Dateigröße',
    executionPrivacy: 'Ausführung & Datenschutz',
    localEngine: '100% Lokal — Kein Server-Upload',
    serverEngine: 'Zustandslose API (store: false)',
    faqTitle: (name) => `Häufig gestellte Fragen — ${name}`,
    faqSubtitle: 'Klare Antworten zur Anwendung, unterstützten Formaten und Sicherheit.',
    relatedTools: 'Verwandte Tools',
    openTool: 'Tool öffnen',
    sisterPlatformsHeading: 'Unsere Schwesterplattformen',
    stepsHeading: (name) => `So nutzen Sie ${name} in 3 Schritten`,
    keywordsLabel: 'Beliebte Suchen:',
    backToHome: 'Zur Startseite',
    favorites: 'Favoriten',
    recentlyUsed: 'Zuletzt verwendet',
    clearHistory: 'Leeren',
    advertisementLabel: 'Anzeige',
    newBadge: 'Neu',
  },
  pt: {
    brandTitle: 'Image Solutions',
    navHome: 'Início',
    navImage: 'Imagens',
    navPdf: 'PDF',
    navFiles: 'Arquivos',
    navText: 'Texto',
    navExcel: 'Excel',
    navColors: 'Cores',
    navSearch: 'Buscar',
    openEditor: 'Abrir editor',
    privacyBadgeFull: '100% Privado · Processado localmente no navegador, seus arquivos nunca saem do dispositivo',
    privacyBadgeShort: '100% Privado · Processamento local no navegador',
    cloudBadgeFull: 'Processamento em nuvem seguro · Servidor sem estado e sem armazenamento permanente',
    lightMode: 'Claro',
    darkMode: 'Escuro',
    searchShortcutLabel: 'Buscar',
    heroEyebrow: 'Plataforma Unificada · Processamento Local Rápido',
    heroTitle: 'Todas as soluções de Imagem, PDF, Arquivos, Texto e Excel em um só lugar',
    heroSubtitle: 'Redimensione, recorte, comprima, converta formatos e processe arquivos em lote diretamente no navegador.',
    heroPrimaryCta: 'Abrir editor de imagens',
    heroSecondaryCta: 'Gerar imagens IA 4K',
    searchPlaceholder: 'Buscar ferramentas: reduzir, comprimir, cortar, WebP, PDF...',
    divisionsHeading: 'Seis divisões principais',
    divisionsSubheading: 'Cada divisão conta com ferramentas especializadas e espaço de trabalho otimizado.',
    exploreDivision: 'Explorar divisão',
    catalogTitle: (n) => `Ferramentas em destaque (${n} ativas)`,
    catalogSubtitle: 'Todas as ferramentas funcionam ao vivo no navegador com rota SEO dedicada.',
    allLabel: (n) => `Todas (${n})`,
    allCategories: 'Todas as categorias',
    showMore: (n) => `Mostrar mais (+${n})`,
    showLess: 'Mostrar menos',
    showingCount: (s, tot) => `Exibindo ${s} de ${tot} ferramentas`,
    homeBreadcrumb: 'Início',
    inputFormats: 'Formatos de entrada',
    outputFormats: 'Formatos de saída',
    maxFileLimit: 'Limite máximo',
    executionPrivacy: 'Execução e privacidade',
    localEngine: '100% Local — Sem envio ao servidor',
    serverEngine: 'API sem estado (store: false)',
    faqTitle: (name) => `Perguntas frequentes — ${name}`,
    faqSubtitle: 'Respostas diretas sobre uso, formatos suportados e privacidade.',
    relatedTools: 'Ferramentas relacionadas',
    openTool: 'Abrir ferramenta',
    sisterPlatformsHeading: 'Nossas plataformas irmãs',
    stepsHeading: (name) => `Como usar ${name} em 3 passos`,
    keywordsLabel: 'Buscas populares:',
    backToHome: 'Voltar ao início',
    favorites: 'Favoritos',
    recentlyUsed: 'Usados recentemente',
    clearHistory: 'Limpar',
    advertisementLabel: 'Anúncio',
    newBadge: 'Novo',
  },
  hi: {
    brandTitle: 'Image Solutions',
    navHome: 'होम',
    navImage: 'इमेज',
    navPdf: 'PDF',
    navFiles: 'फ़ाइलें',
    navText: 'टेक्स्ट',
    navExcel: 'Excel',
    navColors: 'रंग',
    navSearch: 'खोजें',
    openEditor: 'एडिटर खोलें',
    privacyBadgeFull: '100% सुरक्षित · आपकी फ़ाइलें ब्राउज़र में ही प्रोसेस होती हैं और कभी अपलोड नहीं होतीं',
    privacyBadgeShort: '100% निजी · ब्राउज़र में लोकल प्रोसेसिंग',
    cloudBadgeFull: 'सुरक्षित क्लाउड प्रोसेसिंग · बिना स्थायी स्टोरेज वाला स्टेटलेस सर्वर',
    lightMode: 'लाइट',
    darkMode: 'डार्क',
    searchShortcutLabel: 'खोजें',
    heroEyebrow: 'एकीकृत प्लेटफ़ॉर्म · तेज़ लोकल प्रोसेसिंग',
    heroTitle: 'सभी इमेज, PDF, फ़ाइल, टेक्स्ट और Excel टूल एक ही जगह',
    heroSubtitle: 'ब्राउज़र में ही इमेज रीसाइज़, क्रॉप, कम्प्रेस, फॉर्मेट कन्वर्ट और बैच प्रोसेसिंग तुरंत करें।',
    heroPrimaryCta: 'इमेज एडिटर खोलें',
    heroSecondaryCta: '4K AI इमेज बनाएं',
    searchPlaceholder: 'टूल खोजें: छोटा करें, कम्प्रेस, क्रॉप, WebP, PDF...',
    divisionsHeading: 'प्लेटफ़ॉर्म के छह मुख्य विभाग',
    divisionsSubheading: 'हर विभाग में विशेष टूल और तेज़ वर्कस्पेस उपलब्ध है।',
    exploreDivision: 'विभाग देखें',
    catalogTitle: (n) => `प्रमुख टूल (${n} सक्रिय)`,
    catalogSubtitle: 'सभी टूल समर्पित SEO URL के साथ सीधे ब्राउज़र में चलते हैं।',
    allLabel: (n) => `सभी (${n})`,
    allCategories: 'सभी श्रेणियां',
    showMore: (n) => `और देखें (+${n})`,
    showLess: 'कम देखें',
    showingCount: (s, tot) => `${tot} में से ${s} टूल दिख रहे हैं`,
    homeBreadcrumb: 'होम',
    inputFormats: 'इनपुट फॉर्मेट',
    outputFormats: 'आउटपुट फॉर्मेट',
    maxFileLimit: 'अधिकतम फ़ाइल आकार',
    executionPrivacy: 'प्रोसेसिंग और गोपनीयता',
    localEngine: '100% लोकल — सर्वर अपलोड नहीं',
    serverEngine: 'स्टेटलेस सर्वर API (store: false)',
    faqTitle: (name) => `अक्सर पूछे जाने वाले प्रश्न — ${name}`,
    faqSubtitle: 'उपयोग, समर्थित फॉर्मेट और गोपनीयता के बारे में सीधे उत्तर।',
    relatedTools: 'संबंधित टूल',
    openTool: 'टूल खोलें',
    sisterPlatformsHeading: 'हमारे सहयोगी प्लेटफ़ॉर्म',
    stepsHeading: (name) => `${name} का उपयोग 3 आसान चरणों में`,
    keywordsLabel: 'लोकप्रिय खोजें:',
    backToHome: 'होम पर वापस जाएं',
    favorites: 'पसंदीदा',
    recentlyUsed: 'हाल ही में उपयोग किए गए',
    clearHistory: 'साफ़ करें',
    advertisementLabel: 'विज्ञापन',
    newBadge: 'नया',
  },
  ru: {
    brandTitle: 'Image Solutions',
    navHome: 'Главная',
    navImage: 'Изображения',
    navPdf: 'PDF',
    navFiles: 'Файлы',
    navText: 'Текст',
    navExcel: 'Excel',
    navColors: 'Цвета',
    navSearch: 'Поиск',
    openEditor: 'Открыть редактор',
    privacyBadgeFull: '100% приватно · Файлы обрабатываются локально в браузере и не загружаются на сервер',
    privacyBadgeShort: '100% приватно · Локальная обработка в браузере',
    cloudBadgeFull: 'Безопасная облачная обработка · Сервер без сохранения ваших данных',
    lightMode: 'Светлая',
    darkMode: 'Тёмная',
    searchShortcutLabel: 'Поиск',
    heroEyebrow: 'Единая платформа · Быстрая локальная обработка',
    heroTitle: 'Все решения для изображений, PDF, файлов, текста и Excel в одном месте',
    heroSubtitle: 'Изменяйте размер, обрезайте, сжимайте, конвертируйте форматы и обрабатывайте файлы пакетно прямо в браузере.',
    heroPrimaryCta: 'Открыть редактор изображений',
    heroSecondaryCta: 'Создать ИИ-изображения 4K',
    searchPlaceholder: 'Поиск инструментов: сжатие, обрезка, WebP, PDF, Excel...',
    divisionsHeading: 'Шесть основных разделов платформы',
    divisionsSubheading: 'У каждого раздела свой центр, профильные инструменты и удобная рабочая область.',
    exploreDivision: 'Открыть раздел',
    catalogTitle: (n) => `Популярные инструменты (${n} активно)`,
    catalogSubtitle: 'Все инструменты работают мгновенно в браузере и имеют отдельную SEO-страницу.',
    allLabel: (n) => `Все (${n})`,
    allCategories: 'Все категории',
    showMore: (n) => `Показать ещё (+${n})`,
    showLess: 'Свернуть',
    showingCount: (s, tot) => `Показано ${s} из ${tot} инструментов`,
    homeBreadcrumb: 'Главная',
    inputFormats: 'Входные форматы',
    outputFormats: 'Выходные форматы',
    maxFileLimit: 'Макс. размер файла',
    executionPrivacy: 'Обработка и приватность',
    localEngine: '100% локально — без загрузки на сервер',
    serverEngine: 'Изолированный сервер (store: false)',
    faqTitle: (name) => `Частые вопросы — ${name}`,
    faqSubtitle: 'Короткие и точные ответы о работе, поддерживаемых форматах и безопасности.',
    relatedTools: 'Похожие инструменты',
    openTool: 'Открыть',
    sisterPlatformsHeading: 'Наши смежные платформы',
    stepsHeading: (name) => `Как использовать ${name} за 3 шага`,
    keywordsLabel: 'Популярные запросы:',
    backToHome: 'На главную',
    favorites: 'Избранное',
    recentlyUsed: 'Недавние',
    clearHistory: 'Очистить',
    advertisementLabel: 'Реклама',
    newBadge: 'Новое',
  },
  zh: {
    brandTitle: 'Image Solutions',
    navHome: '首页',
    navImage: '图片',
    navPdf: 'PDF',
    navFiles: '文件',
    navText: '文本',
    navExcel: 'Excel',
    navColors: '配色',
    navSearch: '搜索',
    openEditor: '打开编辑器',
    privacyBadgeFull: '100% 隐私安全 · 文件在浏览器本地处理，绝不上传至任何服务器',
    privacyBadgeShort: '100% 隐私 · 浏览器本地处理',
    cloudBadgeFull: '安全云端处理 · 无状态服务器，不永久存储您的任何数据',
    lightMode: '浅色',
    darkMode: '深色',
    searchShortcutLabel: '搜索',
    heroEyebrow: '一体化工具平台 · 极速本地处理',
    heroTitle: '图片、PDF、文件、文本与 Excel 全能在线工作台',
    heroSubtitle: '即刻在浏览器中完成图片缩放、裁剪、压缩、格式转换、批量处理与 4K AI 生图。',
    heroPrimaryCta: '启动图片工作台',
    heroSecondaryCta: '生成 1K / 2K / 4K AI 图片',
    searchPlaceholder: '搜索工具：缩放、压缩、裁剪、WebP、PDF、Excel...',
    divisionsHeading: '六大核心功能板块',
    divisionsSubheading: '每个板块均配备独立页面、专业工具集合与高效工作区。',
    exploreDivision: '进入板块',
    catalogTitle: (n) => `平台精选工具（${n} 款可用）`,
    catalogSubtitle: '下列全部工具均可在浏览器内即时运行，并拥有独立 SEO 页面。',
    allLabel: (n) => `全部（${n}）`,
    allCategories: '全部分类',
    showMore: (n) => `显示更多（+${n}）`,
    showLess: '收起',
    showingCount: (s, tot) => `当前显示 ${s} / ${tot} 款工具`,
    homeBreadcrumb: '首页',
    inputFormats: '支持输入格式',
    outputFormats: '支持输出格式',
    maxFileLimit: '最大文件限制',
    executionPrivacy: '运行环境与隐私',
    localEngine: '100% 本地运行 — 零服务器上传',
    serverEngine: '无状态安全服务器 (store: false)',
    faqTitle: (name) => `${name} 常见问题`,
    faqSubtitle: '关于使用方法、支持格式与隐私安全的直观解答。',
    relatedTools: '相关工具',
    openTool: '打开工具',
    sisterPlatformsHeading: '姊妹平台',
    stepsHeading: (name) => `3 步轻松使用 ${name}`,
    keywordsLabel: '热门搜索：',
    backToHome: '返回首页',
    favorites: '收藏夹',
    recentlyUsed: '最近使用',
    clearHistory: '清空',
    advertisementLabel: '广告',
    newBadge: '新',
  },
  ja: {
    brandTitle: 'Image Solutions',
    navHome: 'ホーム',
    navImage: '画像',
    navPdf: 'PDF',
    navFiles: 'ファイル',
    navText: 'テキスト',
    navExcel: 'Excel',
    navColors: 'カラー',
    navSearch: '検索',
    openEditor: 'エディタを開く',
    privacyBadgeFull: '100% プライバシー保護 · ファイルはブラウザ内でローカル処理され、外部に送信されません',
    privacyBadgeShort: '100% 安全 · ブラウザ内でローカル処理',
    cloudBadgeFull: '安全なクラウド処理 · データを保存しないステートレスサーバーを使用',
    lightMode: 'ライト',
    darkMode: 'ダーク',
    searchShortcutLabel: '検索',
    heroEyebrow: '統合ツールプラットフォーム · 高速ローカル処理',
    heroTitle: '画像・PDF・ファイル・テキスト・Excel をひとつのワークスペースで',
    heroSubtitle: 'リサイズ、切り抜き、圧縮、形式変換、一括処理、4K AI 画像生成をブラウザですぐに実行。',
    heroPrimaryCta: '画像エディタを開く',
    heroSecondaryCta: '1K / 2K / 4K AI 画像を生成',
    searchPlaceholder: 'ツール検索：圧縮、リサイズ、切り抜き、WebP、PDF...',
    divisionsHeading: '6つの主要カテゴリー',
    divisionsSubheading: '各カテゴリーに専用ページと最適化されたワークスペースを備えています。',
    exploreDivision: 'カテゴリーを見る',
    catalogTitle: (n) => `注目のツール（${n}件稼働中）`,
    catalogSubtitle: 'すべてのツールは専用 SEO URL 付きでブラウザ上で即座に動作します。',
    allLabel: (n) => `すべて（${n}）`,
    allCategories: 'すべての分類',
    showMore: (n) => `もっと表示（+${n}）`,
    showLess: '閉じる',
    showingCount: (s, tot) => `${tot}件中 ${s}件を表示`,
    homeBreadcrumb: 'ホーム',
    inputFormats: '対応入力形式',
    outputFormats: '対応出力形式',
    maxFileLimit: '最大ファイルサイズ',
    executionPrivacy: '実行環境とプライバシー',
    localEngine: '100% ローカル — サーバー送信なし',
    serverEngine: 'ステートレス API (store: false)',
    faqTitle: (name) => `${name} のよくある質問`,
    faqSubtitle: '使い方・対応形式・セキュリティに関するわかりやすい回答。',
    relatedTools: '関連ツール',
    openTool: 'ツールを開く',
    sisterPlatformsHeading: '姉妹プラットフォーム',
    stepsHeading: (name) => `${name} の使い方（3ステップ）`,
    keywordsLabel: '関連キーワード：',
    backToHome: 'ホームへ戻る',
    favorites: 'お気に入り',
    recentlyUsed: '最近使ったツール',
    clearHistory: 'クリア',
    advertisementLabel: '広告',
    newBadge: '新着',
  },
  ko: {
    brandTitle: 'Image Solutions',
    navHome: '홈',
    navImage: '이미지',
    navPdf: 'PDF',
    navFiles: '파일',
    navText: '텍스트',
    navExcel: 'Excel',
    navColors: '색상',
    navSearch: '검색',
    openEditor: '편집기 열기',
    privacyBadgeFull: '100% 개인정보 보호 · 파일은 브라우저에서 로컬로 처리되며 서버에 업로드되지 않습니다',
    privacyBadgeShort: '100% 안전 · 브라우저 로컬 처리',
    cloudBadgeFull: '안전한 클라우드 처리 · 영구 저장 없는 무상태 서버 사용',
    lightMode: '라이트',
    darkMode: '다크',
    searchShortcutLabel: '검색',
    heroEyebrow: '통합 도구 플랫폼 · 초고속 로컬 처리',
    heroTitle: '이미지, PDF, 파일, 텍스트, Excel 솔루션을 한곳에서',
    heroSubtitle: '크기 조정, 자르기, 압축, 형식 변환, 일괄 처리 및 4K AI 이미지 생성을 브라우저에서 바로 시작하세요.',
    heroPrimaryCta: '이미지 워크벤치 열기',
    heroSecondaryCta: '1K / 2K / 4K AI 이미지 생성',
    searchPlaceholder: '도구 검색: 크기 조정, 압축, 자르기, WebP, PDF...',
    divisionsHeading: '6대 핵심 카테고리',
    divisionsSubheading: '각 카테고리는 전용 허브와 파일 유형에 최적화된 작업 공간을 제공합니다.',
    exploreDivision: '카테고리 보기',
    catalogTitle: (n) => `주요 활성 도구 (${n}개)`,
    catalogSubtitle: '모든 도구는 전용 SEO 주소와 함께 브라우저에서 즉시 실행됩니다.',
    allLabel: (n) => `전체 (${n})`,
    allCategories: '모든 분류',
    showMore: (n) => `더 보기 (+${n})`,
    showLess: '접기',
    showingCount: (s, tot) => `${tot}개 중 ${s}개 표시`,
    homeBreadcrumb: '홈',
    inputFormats: '지원 입력 형식',
    outputFormats: '지원 출력 형식',
    maxFileLimit: '최대 파일 크기',
    executionPrivacy: '실행 환경 및 보안',
    localEngine: '100% 로컬 — 서버 업로드 없음',
    serverEngine: '무상태 서버 API (store: false)',
    faqTitle: (name) => `${name} 자주 묻는 질문`,
    faqSubtitle: '사용법, 지원 형식 및 개인정보 보호에 대한 명쾌한 답변.',
    relatedTools: '관련 도구',
    openTool: '도구 열기',
    sisterPlatformsHeading: '자매 플랫폼',
    stepsHeading: (name) => `${name} 사용법 3단계`,
    keywordsLabel: '인기 검색어:',
    backToHome: '홈으로 돌아가기',
    favorites: '즐겨찾기',
    recentlyUsed: '최근 사용',
    clearHistory: '지우기',
    advertisementLabel: '광고',
    newBadge: '신규',
  },
  tr: {
    brandTitle: 'Image Solutions',
    navHome: 'Ana Sayfa',
    navImage: 'Görseller',
    navPdf: 'PDF',
    navFiles: 'Dosyalar',
    navText: 'Metin',
    navExcel: 'Excel',
    navColors: 'Renkler',
    navSearch: 'Ara',
    openEditor: 'Editörü Aç',
    privacyBadgeFull: '100% Gizli · Dosyalarınız tarayıcıda yerel işlenir ve hiçbir sunucuya yüklenmez',
    privacyBadgeShort: '100% Gizli · Tarayıcıda yerel işlem',
    cloudBadgeFull: 'Güvenli bulut işleme · Kalıcı depolama yapmayan durumsuz sunucu',
    lightMode: 'Açık',
    darkMode: 'Koyu',
    searchShortcutLabel: 'Ara',
    heroEyebrow: 'Birleşik Araç Platformu · Hızlı Yerel İşleme',
    heroTitle: 'Tüm Görsel, PDF, Dosya, Metin ve Excel Çözümleri Tek Alanda',
    heroSubtitle: 'Boyutlandırma, kırpma, sıkıştırma, format dönüştürme, toplu işlem ve 4K AI görsel üretimini tarayıcınızda anında yapın.',
    heroPrimaryCta: 'Görsel Editörünü Başlat',
    heroSecondaryCta: '1K / 2K / 4K AI Görsel Oluştur',
    searchPlaceholder: 'Araç ara: küçült, sıkıştır, kırp, WebP, PDF, Excel...',
    divisionsHeading: 'Altı Ana Platform Bölümü',
    divisionsSubheading: 'Her bölüm kendi merkezine, özel araçlara ve dosyaya uygun çalışma alanına sahiptir.',
    exploreDivision: 'Bölümü İncele',
    catalogTitle: (n) => `Öne Çıkan Araçlar (${n} aktif)`,
    catalogSubtitle: 'Tüm araçlar özel SEO bağlantılarıyla doğrudan tarayıcınızda çalışır.',
    allLabel: (n) => `Tümü (${n})`,
    allCategories: 'Tüm Kategoriler',
    showMore: (n) => `Daha fazla göster (+${n})`,
    showLess: 'Daha az göster',
    showingCount: (s, tot) => `${tot} araçtan ${s} tanesi gösteriliyor`,
    homeBreadcrumb: 'Ana Sayfa',
    inputFormats: 'Giriş Formatları',
    outputFormats: 'Çıkış Formatları',
    maxFileLimit: 'Maks. Dosya Boyutu',
    executionPrivacy: 'Çalışma ve Gizlilik',
    localEngine: '100% Yerel — Sunucuya Yükleme Yok',
    serverEngine: 'Durumsuz Sunucu API (store: false)',
    faqTitle: (name) => `${name} — Sıkça Sorulan Sorular`,
    faqSubtitle: 'Kullanım, desteklenen formatlar ve gizlilik hakkında net yanıtlar.',
    relatedTools: 'İlgili Araçlar',
    openTool: 'Aracı Aç',
    sisterPlatformsHeading: 'Kardeş Platformlarımız',
    stepsHeading: (name) => `${name} 3 Adımda Nasıl Kullanılır?`,
    keywordsLabel: 'Popüler aramalar:',
    backToHome: 'Ana Sayfaya Dön',
    favorites: 'Favoriler',
    recentlyUsed: 'Son Kullanılanlar',
    clearHistory: 'Temizle',
    advertisementLabel: 'Reklam',
    newBadge: 'Yeni',
  },
  it: {
    brandTitle: 'Image Solutions',
    navHome: 'Home',
    navImage: 'Immagini',
    navPdf: 'PDF',
    navFiles: 'File',
    navText: 'Testo',
    navExcel: 'Excel',
    navColors: 'Colori',
    navSearch: 'Cerca',
    openEditor: 'Apri editor',
    privacyBadgeFull: '100% Privato · I tuoi file vengono elaborati localmente nel browser e mai caricati su server',
    privacyBadgeShort: '100% Privato · Elaborazione locale nel browser',
    cloudBadgeFull: 'Elaborazione cloud sicura · Server stateless senza archiviazione permanente',
    lightMode: 'Chiaro',
    darkMode: 'Scuro',
    searchShortcutLabel: 'Cerca',
    heroEyebrow: 'Piattaforma unificata · Elaborazione locale veloce',
    heroTitle: 'Tutte le soluzioni per Immagini, PDF, File, Testo ed Excel in un solo spazio',
    heroSubtitle: 'Ridimensiona, ritaglia, comprimi, converti, elabora in batch e genera immagini IA fino a 4K direttamente nel browser.',
    heroPrimaryCta: 'Avvia editor immagini',
    heroSecondaryCta: 'Genera immagini IA 1K / 2K / 4K',
    searchPlaceholder: 'Cerca strumento: ridimensiona, comprimi, ritaglia, WebP, PDF, Excel...',
    divisionsHeading: 'Le sei sezioni principali',
    divisionsSubheading: 'Ogni sezione ha la propria pagina, strumenti dedicati e area di lavoro ottimizzata.',
    exploreDivision: 'Esplora sezione',
    catalogTitle: (n) => `Strumenti attivi in evidenza (${n})`,
    catalogSubtitle: 'Tutti gli strumenti funzionano subito nel browser con pagine SEO dedicate.',
    allLabel: (n) => `Tutti (${n})`,
    allCategories: 'Tutte le categorie',
    showMore: (n) => `Mostra altri (+${n})`,
    showLess: 'Mostra meno',
    showingCount: (s, tot) => `Visualizzati ${s} su ${tot} strumenti`,
    homeBreadcrumb: 'Home',
    inputFormats: 'Formati in ingresso',
    outputFormats: 'Formati in uscita',
    maxFileLimit: 'Dimensione max file',
    executionPrivacy: 'Esecuzione e privacy',
    localEngine: '100% Locale — nessun caricamento sul server',
    serverEngine: 'API server stateless (store: false)',
    faqTitle: (name) => `Domande frequenti su ${name}`,
    faqSubtitle: 'Risposte chiare su utilizzo, formati supportati e privacy.',
    relatedTools: 'Strumenti correlati',
    openTool: 'Apri strumento',
    sisterPlatformsHeading: 'Le nostre piattaforme collegate',
    stepsHeading: (name) => `Come usare ${name} in 3 passaggi`,
    keywordsLabel: 'Ricerche popolari:',
    backToHome: 'Torna alla Home',
    favorites: 'Preferiti',
    recentlyUsed: 'Usati di recente',
    clearHistory: 'Cancella',
    advertisementLabel: 'Pubblicità',
    newBadge: 'Nuovo',
  },
  bn: {
    brandTitle: 'Image Solutions',
    navHome: 'হোম',
    navImage: 'ইমেজ',
    navPdf: 'PDF',
    navFiles: 'ফাইল',
    navText: 'টেক্সট',
    navExcel: 'Excel',
    navColors: 'রং',
    navSearch: 'অনুসন্ধান',
    openEditor: 'এডিটর খুলুন',
    privacyBadgeFull: '১০০% গোপনীয় · আপনার ফাইল ব্রাউজারেই লোকালি প্রসেস হয়, সার্ভারে আপলোড হয় না',
    privacyBadgeShort: '১০০% গোপনীয় · ব্রাউজারে লোকাল প্রসেসিং',
    cloudBadgeFull: 'নিরাপদ ক্লাউড প্রসেসিং · স্থায়ী সংরক্ষণ ছাড়া স্টেটলেস সার্ভার',
    lightMode: 'হালকা',
    darkMode: 'গাঢ়',
    searchShortcutLabel: 'খুঁজুন',
    heroEyebrow: 'সমন্বিত টুল প্ল্যাটফর্ম · দ্রুত লোকাল প্রসেসিং',
    heroTitle: 'ইমেজ, PDF, ফাইল, টেক্সট ও Excel সমাধান এক ওয়ার্কস্পেসে',
    heroSubtitle: 'রিসাইজ, ক্রপ, কমপ্রেস, কনভার্ট, ব্যাচ প্রসেসিং এবং 4K পর্যন্ত AI ইমেজ তৈরি করুন সরাসরি ব্রাউজারে।',
    heroPrimaryCta: 'ইমেজ এডিটর শুরু করুন',
    heroSecondaryCta: '1K / 2K / 4K AI ইমেজ তৈরি করুন',
    searchPlaceholder: 'টুল খুঁজুন: রিসাইজ, কমপ্রেস, ক্রপ, WebP, PDF, Excel...',
    divisionsHeading: 'প্ল্যাটফর্মের ৬টি প্রধান বিভাগ',
    divisionsSubheading: 'প্রতিটি বিভাগের নিজস্ব হাব, বিশেষায়িত টুল এবং উপযোগী ওয়ার্কস্পেস রয়েছে।',
    exploreDivision: 'বিভাগ দেখুন',
    catalogTitle: (n) => `সক্রিয় জনপ্রিয় টুলসমূহ (${n}টি)`,
    catalogSubtitle: 'সব টুল সরাসরি ব্রাউজারে ডেডিকেটেড SEO পেজসহ কাজ করে।',
    allLabel: (n) => `সব (${n})`,
    allCategories: 'সব বিভাগ',
    showMore: (n) => `আরও দেখুন (+${n})`,
    showLess: 'কম দেখুন',
    showingCount: (s, tot) => `${tot}টির মধ্যে ${s}টি দেখানো হচ্ছে`,
    homeBreadcrumb: 'হোম',
    inputFormats: 'সমর্থিত ইনপুট ফরম্যাট',
    outputFormats: 'আউটপুট ফরম্যাট',
    maxFileLimit: 'সর্বোচ্চ ফাইল সাইজ',
    executionPrivacy: 'প্রসেসিং ও গোপনীয়তা',
    localEngine: '১০০% লোকাল — সার্ভারে আপলোড নেই',
    serverEngine: 'স্টেটলেস সার্ভার API (store: false)',
    faqTitle: (name) => `${name} — সাধারণ জিজ্ঞাসা`,
    faqSubtitle: 'ব্যবহারবিধি, সমর্থিত ফরম্যাট ও গোপনীয়তা সম্পর্কে স্পষ্ট উত্তর।',
    relatedTools: 'সম্পর্কিত টুলস',
    openTool: 'টুল খুলুন',
    sisterPlatformsHeading: 'আমাদের সহযোগী প্ল্যাটফর্ম',
    stepsHeading: (name) => `৩ ধাপে ${name} ব্যবহারের নিয়ম`,
    keywordsLabel: 'জনপ্রিয় অনুসন্ধান:',
    backToHome: 'হোমে ফিরে যান',
    favorites: 'পছন্দসমূহ',
    recentlyUsed: 'সম্প্রতি ব্যবহৃত',
    clearHistory: 'মুছে ফেলুন',
    advertisementLabel: 'বিজ্ঞাপন',
    newBadge: 'নতুন',
  },
  id: {
    brandTitle: 'Image Solutions',
    navHome: 'Beranda',
    navImage: 'Gambar',
    navPdf: 'PDF',
    navFiles: 'File',
    navText: 'Teks',
    navExcel: 'Excel',
    navColors: 'Warna',
    navSearch: 'Cari',
    openEditor: 'Buka Editor',
    privacyBadgeFull: '100% Privat · File diproses secara lokal di browser dan tidak pernah diunggah ke server',
    privacyBadgeShort: '100% Privat · Proses lokal di browser',
    cloudBadgeFull: 'Pemrosesan cloud aman · Server stateless tanpa penyimpanan permanen',
    lightMode: 'Terang',
    darkMode: 'Gelap',
    searchShortcutLabel: 'Cari',
    heroEyebrow: 'Platform Utilitas Terpadu · Proses Lokal Cepat',
    heroTitle: 'Semua Solusi Gambar, PDF, File, Teks & Excel dalam Satu Ruang Kerja',
    heroSubtitle: 'Ubah ukuran, potong, kompres, konversi, proses massal, dan buat gambar AI hingga 4K langsung di browser Anda.',
    heroPrimaryCta: 'Buka Editor Gambar',
    heroSecondaryCta: 'Buat Gambar AI 1K / 2K / 4K',
    searchPlaceholder: 'Cari alat: ubah ukuran, kompres, potong, WebP, PDF, Excel...',
    divisionsHeading: 'Enam Bagian Utama Platform',
    divisionsSubheading: 'Setiap bagian memiliki halaman khusus, alat spesialis, dan ruang kerja yang sesuai.',
    exploreDivision: 'Jelajahi Bagian',
    catalogTitle: (n) => `Alat Aktif Unggulan (${n})`,
    catalogSubtitle: 'Semua alat berjalan langsung di browser dengan halaman SEO khusus.',
    allLabel: (n) => `Semua (${n})`,
    allCategories: 'Semua Kategori',
    showMore: (n) => `Tampilkan lebih banyak (+${n})`,
    showLess: 'Tampilkan lebih sedikit',
    showingCount: (s, tot) => `Menampilkan ${s} dari ${tot} alat`,
    homeBreadcrumb: 'Beranda',
    inputFormats: 'Format Input',
    outputFormats: 'Format Output',
    maxFileLimit: 'Maks. Ukuran File',
    executionPrivacy: 'Eksekusi & Privasi',
    localEngine: '100% Lokal — tanpa unggah server',
    serverEngine: 'API Server Stateless (store: false)',
    faqTitle: (name) => `Pertanyaan Umum tentang ${name}`,
    faqSubtitle: 'Jawaban ringkas tentang cara pakai, format yang didukung, dan privasi.',
    relatedTools: 'Alat Terkait',
    openTool: 'Buka Alat',
    sisterPlatformsHeading: 'Platform Saudara Kami',
    stepsHeading: (name) => `Cara Menggunakan ${name} dalam 3 Langkah`,
    keywordsLabel: 'Pencarian populer:',
    backToHome: 'Kembali ke Beranda',
    favorites: 'Favorit',
    recentlyUsed: 'Terakhir Dipakai',
    clearHistory: 'Hapus',
    advertisementLabel: 'Iklan',
    newBadge: 'Baru',
  },
};

const SECTION_TRANSLATIONS: Record<
  Exclude<Language, 'ar' | 'en'>,
  Record<SectionId, { name: string; description: string; stageLabel?: string }>
> = {
  es: {
    image: { name: 'Soluciones de Imagen', stageLabel: '38 herramientas activas ahora', description: 'Redimensiona, recorta, comprime, convierte y diseña imágenes localmente.' },
    pdf: { name: 'Soluciones PDF', description: 'Combina, divide, comprime, edita y convierte documentos PDF en tu navegador.' },
    file: { name: 'Soluciones de Archivos', stageLabel: '22 herramientas activas ahora', description: 'Convierte CSV, JSON, archivos ZIP, subtítulos, SQL, códigos de barras, grabación de pantalla y recorte/redimensionado de vídeo.' },
    text: {
      name: 'Soluciones de Texto',
      stageLabel: '14 herramientas activas ahora',
      description: 'Contador de palabras, limpieza, comparador inteligente de similitud, slugs y SEO, transformador masivo de listas, OCR y regex.',
    },
    excel: {
      name: 'Soluciones Excel',
      stageLabel: '5 herramientas Excel activas ahora',
      description: 'Tablas Excel profesionales, ordenación de nombres y análisis del ID nacional egipcio, detección de duplicados y comparación, división y limpieza de nombres árabes, y división/fusión de hojas Excel 100% local en el navegador.',
    },
    'color-design': { name: 'Color y Diseño', stageLabel: '13 herramientas activas ahora', description: 'Contrastes WCAG, paletas, degradados CSS, sombras, patrones SVG y códigos QR Pro con logo.' },
  },
  fr: {
    image: { name: 'Solutions Image', stageLabel: '38 outils actifs maintenant', description: 'Redimensionnez, recadrez, compressez et convertissez vos images localement.' },
    pdf: { name: 'Solutions PDF', description: 'Fusionnez, divisez, compressez, éditez et convertissez vos PDF dans le navigateur.' },
    file: { name: 'Solutions Fichiers', stageLabel: '22 outils actifs maintenant', description: 'Convertissez CSV, JSON, ZIP, sous-titres, codes-barres, enregistreur d’écran, découpe/redimensionnement vidéo et données.' },
    text: {
      name: 'Solutions Texte',
      stageLabel: '14 outils actifs maintenant',
      description: 'Compteur de mots, nettoyage, comparateur intelligent, slugs & SEO, transformateur de listes, OCR et testeur regex.',
    },
    excel: {
      name: 'Solutions Excel',
      stageLabel: '5 outils Excel actifs maintenant',
      description: 'Tableaux Excel professionnels, tri de noms et analyse du numéro national égyptien, détection de doublons et comparaison, découpage de noms arabes, et division/fusion de feuilles Excel 100% local dans le navigateur.',
    },
    'color-design': { name: 'Couleur & Design', stageLabel: '13 outils actifs maintenant', description: 'Contraste WCAG, palettes, dégradés CSS, ombres, motifs SVG et QR Pro avec logo.' },
  },
  de: {
    image: { name: 'Bild-Lösungen', stageLabel: '38 aktive Tools bereit', description: 'Bilder lokal skalieren, zuschneiden, komprimieren und konvertieren.' },
    pdf: { name: 'PDF-Lösungen', description: 'PDFs im Browser zusammenfügen, teilen, komprimieren, bearbeiten und konvertieren.' },
    file: { name: 'Datei-Lösungen', stageLabel: '22 aktive Tools bereit', description: 'CSV, JSON, ZIP-Archive, Untertitel, Barcodes, Bildschirmrekorder, Video-Trimmer & Resizer und Datenformate umwandeln.' },
    text: {
      name: 'Text-Lösungen',
      stageLabel: '14 aktive Tools bereit',
      description: 'Wortzähler, Textbereinigung, intelligenter Ähnlichkeitsvergleich, Slug- & SEO-Optimierer, Listentransformator, OCR und Regex.',
    },
    excel: {
      name: 'Excel-Lösungen',
      stageLabel: '5 aktive Excel-Tools bereit',
      description: 'Professionelle Excel-Tabellen, Namenssortierung und Analyse ägyptischer National-IDs, Duplikatprüfung und Listenvergleich, arabische Namenstrennung sowie Aufteilen und Zusammenführen von Excel-Blättern – 100% lokal im Browser.',
    },
    'color-design': { name: 'Farbe & Design', stageLabel: '13 aktive Tools bereit', description: 'WCAG-Kontrast, Paletten, CSS-Verläufe, Schatten, SVG-Muster und Pro QR-Codes.' },
  },
  pt: {
    image: { name: 'Soluções de Imagem', stageLabel: '38 ferramentas ativas agora', description: 'Redimensione, recorte, comprima e converta imagens localmente.' },
    pdf: { name: 'Soluções PDF', description: 'Mescle, divida, comprima, edite e converta PDFs no navegador.' },
    file: { name: 'Soluções de Arquivos', stageLabel: '22 ferramentas ativas agora', description: 'Converta CSV, JSON, ZIP, legendas, códigos de barras, gravador de tela, corte/redimensionamento de vídeo e dados.' },
    text: {
      name: 'Soluções de Texto',
      stageLabel: '14 ferramentas ativas agora',
      description: 'Contador de palavras, limpeza, comparador inteligente, slugs e SEO, transformador de listas em massa, OCR e regex.',
    },
    excel: {
      name: 'Soluções Excel',
      stageLabel: '5 ferramentas Excel ativas agora',
      description: 'Tabelas Excel profissionais, ordenação de nomes e análise do ID nacional egípcio, detecção de duplicados e comparação, divisão e limpeza de nomes árabes, e divisão/mesclagem de planilhas Excel 100% local no navegador.',
    },
    'color-design': { name: 'Cor e Design', stageLabel: '13 ferramentas ativas agora', description: 'Contraste WCAG, paletas, gradientes CSS, sombras, padrões SVG e QR Pro.' },
  },
  hi: {
    image: { name: 'इमेज समाधान', stageLabel: '38 सक्रिय टूल तैयार', description: 'ब्राउज़र में इमेज रीसाइज़, क्रॉप, कम्प्रेस और कन्वर्ट करें।' },
    pdf: { name: 'PDF समाधान', description: 'PDF मर्ज, स्प्लिट, कम्प्रेस, एडिट और कन्वर्ट करें।' },
    file: { name: 'फ़ाइल समाधान', stageLabel: '22 सक्रिय टूल तैयार', description: 'CSV, JSON, ZIP, बारकोड, स्क्रीन रिकॉर्डर, वीडियो ट्रिमर व रीसाइज़र और डेटा फ़ाइलों को सुरक्षित बदलें।' },
    text: {
      name: 'टेक्स्ट समाधान',
      stageLabel: '14 सक्रिय टूल तैयार',
      description: 'वर्ड काउंटर, स्मार्ट अंतर तुलना, स्लग/हैशटैग व SEO ऑप्टिमाइज़र, बल्क सूची ट्रांसफ़ॉर्मर, OCR और regex टूल।',
    },
    excel: {
      name: 'Excel समाधान',
      stageLabel: '5 सक्रिय Excel टूल तैयार',
      description: 'प्रोफेशनल Excel टेबल, नाम सूची क्रम व मिस्र राष्ट्रीय आईडी विश्लेषण, डुप्लीकेट पहचान व तुलना, अरबी नाम विभाजन/सफाई, और Excel शीट विभाजन व मर्ज—ब्राउज़र में 100% लोकल।',
    },
    'color-design': { name: 'रंग और डिज़ाइन', stageLabel: '13 सक्रिय टूल तैयार', description: 'WCAG कंट्रास्ट, पैलेट, CSS ग्रेडिएंट, शैडो, SVG पैटर्न और प्रो QR कोड।' },
  },
  ru: {
    image: { name: 'Решения для изображений', stageLabel: '38 активных инструментов', description: 'Изменение размера, обрезка, сжатие, конвертация и дизайн изображений локально.' },
    pdf: { name: 'Решения для PDF', description: 'Объединяйте, разделяйте, сжимайте, редактируйте и конвертируйте PDF прямо в браузере.' },
    file: { name: 'Решения для файлов', stageLabel: '22 активных инструмента', description: 'CSV, JSON, ZIP, субтитры, SQL, штрих-коды, запись экрана, обрезка и изменение пропорций видео.' },
    text: {
      name: 'Решения для текста',
      stageLabel: '14 активных инструментов',
      description: 'Подсчёт слов, очистка, умное сравнение сходства, слаги/хэштеги/SEO, массовый редактор списков, OCR и regex.',
    },
    excel: {
      name: 'Решения для Excel',
      stageLabel: '5 активных инструментов Excel',
      description: 'Профессиональные таблицы Excel, сортировка имён и анализ египетского ID, поиск дубликатов и сравнение списков, разделение/очистка арабских имён и разделение/объединение листов — 100% локально в браузере.',
    },
    'color-design': { name: 'Цвет и дизайн', stageLabel: '13 активных инструментов', description: 'Контраст WCAG, палитры, CSS-градиенты, тени, SVG-узоры и Pro QR-коды.' },
  },
  zh: {
    image: { name: '图片解决方案', stageLabel: '38 款工具现已上线', description: '在浏览器本地完成缩放、裁剪、压缩、转换与视觉设计。' },
    pdf: { name: 'PDF 解决方案', description: '在线合并、拆分、压缩、编辑和转换 PDF 文档。' },
    file: { name: '文件解决方案', stageLabel: '22 款工具现已上线', description: '安全转换 CSV、JSON、ZIP、字幕、SQL、条形码、屏幕录制与视频裁剪缩放。' },
    text: {
      name: '文本解决方案',
      stageLabel: '14 款工具现已上线',
      description: '字数统计、智能文本差异与相似度、URL Slug 与 SEO 优化、批量列表转换与提取、OCR 与正则测试。',
    },
    excel: {
      name: 'Excel 解决方案',
      stageLabel: '5 款 Excel 工具现已上线',
      description: '专业 Excel 表格设计、姓名智能排序与埃及身份证解析、重复项检测与列表对比、阿拉伯语姓名拆分清洗，以及工作表拆分合并——100% 浏览器本地运行。',
    },
    'color-design': { name: '色彩与设计', stageLabel: '13 款工具现已上线', description: 'WCAG 对比度、调色板、CSS 渐变、阴影、SVG 纹理与专业二维码。' },
  },
  ja: {
    image: { name: '画像ソリューション', stageLabel: '38個のツールが稼働中', description: 'リサイズ、切り抜き、圧縮、変換、デザインをブラウザでローカル処理。' },
    pdf: { name: 'PDF ソリューション', description: 'PDF の結合、分割、圧縮、編集、変換をブラウザ内で完結。' },
    file: { name: 'ファイルソリューション', stageLabel: '22個のツールが稼働中', description: 'CSV、JSON、ZIP、字幕、SQL、バーコード、画面録画、動画トリマー＆リサイズを安全に処理。' },
    text: {
      name: 'テキストソリューション',
      stageLabel: '14個のツールが稼働中',
      description: '文字数カウント、スマート差分・類似度比較、スラッグ/タグ/SEO最適化、一括リスト変換、OCR、正規表現テスト。',
    },
    excel: {
      name: 'Excel ソリューション',
      stageLabel: '5つの Excel ツールが稼働中',
      description: '高機能 Excel 表作成、氏名ソートとエジプト国民ID解析、重複検出とリスト比較、アラビア語氏名の分割・正規化、シート分割・結合を 100% ローカルで実行。',
    },
    'color-design': { name: 'カラー＆デザイン', stageLabel: '13個のツールが稼働中', description: 'WCAG コントラスト、パレット、CSS グラデーション、影、SVG パターン、高機能QR。' },
  },
  ko: {
    image: { name: '이미지 솔루션', stageLabel: '38개 도구 활성', description: '브라우저에서 로컬로 크기 조정, 자르기, 압축, 변환 및 디자인을 처리합니다.' },
    pdf: { name: 'PDF 솔루션', description: 'PDF 병합, 분할, 압축, 편집, 변환을 브라우저에서 바로 실행하세요.' },
    file: { name: '파일 솔루션', stageLabel: '22개 도구 활성', description: 'CSV, JSON, ZIP, 자막, SQL, 바코드, 화면 녹화 및 영상 자르기·비율 변환을 안전하게 처리합니다.' },
    text: {
      name: '텍스트 솔루션',
      stageLabel: '14개 도구 활성',
      description: '단어 수 계산, 스마트 차이·유사도 비교, 슬러그·해시태그·SEO, 대량 목록 변환, OCR 및 정규식 테스트.',
    },
    excel: {
      name: 'Excel 솔루션',
      stageLabel: '5개의 Excel 도구 활성',
      description: '전문 Excel 표 디자인, 이름 정렬 및 이집트 주민번호 분석, 중복 감지 및 목록 비교, 아랍어 이름 분리·정리, 시트 분할·병합을 100% 로컬로 처리합니다.',
    },
    'color-design': { name: '색상 및 디자인', stageLabel: '13개 도구 활성', description: 'WCAG 대비 검사, 팔레트, CSS 그라디언트, 그림자, SVG 패턴 및 프로 QR.' },
  },
  tr: {
    image: { name: 'Görsel Çözümleri', stageLabel: '38 aktif araç hazır', description: 'Tarayıcıda yerel olarak boyutlandırma, kırpma, sıkıştırma ve dönüştürme.' },
    pdf: { name: 'PDF Çözümleri', description: 'PDF dosyalarını tarayıcıda birleştirin, bölün, sıkıştırın ve dönüştürün.' },
    file: { name: 'Dosya Çözümleri', stageLabel: '22 aktif araç hazır', description: 'CSV, JSON, ZIP, altyazı, SQL, barkod, ekran kaydedici, video kırpıcı/boyutlandırıcı ve veri formatlarını işleyin.' },
    text: {
      name: 'Metin Çözümleri',
      stageLabel: '14 aktif araç hazır',
      description: 'Kelime sayacı, akıllı fark ve benzerlik, slug/hashtag/SEO optimizasyonu, toplu liste dönüştürücü, OCR ve regex.',
    },
    excel: {
      name: 'Excel Çözümleri',
      stageLabel: '5 aktif Excel aracı hazır',
      description: 'Profesyonel Excel tabloları, ad sıralama ve Mısır ulusal kimlik analizi, yineleme tespiti ve liste karşılaştırma, Arapça ad ayırma/temizleme ve sayfa bölme/birleştirme — 100% yerel.',
    },
    'color-design': { name: 'Renk ve Tasarım', stageLabel: '13 aktif araç hazır', description: 'WCAG kontrastı, paletler, CSS gradyanları, gölgeler, SVG desenleri ve Pro QR.' },
  },
  it: {
    image: { name: 'Soluzioni Immagini', stageLabel: '38 strumenti attivi ora', description: 'Ridimensiona, ritaglia, comprimi, converti e progetta immagini localmente.' },
    pdf: { name: 'Soluzioni PDF', description: 'Unisci, dividi, comprimi, modifica e converti PDF direttamente nel browser.' },
    file: { name: 'Soluzioni File', stageLabel: '22 strumenti attivi ora', description: 'Converti CSV, JSON, ZIP, sottotitoli, SQL, codici a barre, registratore schermo, taglio e ridimensionamento video.' },
    text: {
      name: 'Soluzioni Testo',
      stageLabel: '14 strumenti attivi ora',
      description: 'Conteggio parole, comparatore di similarità, slug/hashtag/SEO, trasformatore liste di massa, OCR e regex.',
    },
    excel: {
      name: 'Soluzioni Excel',
      stageLabel: '5 strumenti Excel attivi ora',
      description: 'Tabelle Excel professionali, ordinamento nomi e analisi ID nazionale egiziano, rilevamento duplicati e confronto liste, divisione/pulizia nomi arabi e divisione/unione fogli — 100% locale nel browser.',
    },
    'color-design': { name: 'Colore e Design', stageLabel: '13 strumenti attivi ora', description: 'Contrasto WCAG, palette, gradienti CSS, ombre, pattern SVG e QR Pro.' },
  },
  bn: {
    image: { name: 'ইমেজ সমাধান', stageLabel: '৩৮টি সক্রিয় টুল প্রস্তুত', description: 'ব্রাউজারে লোকালি রিসাইজ, ক্রপ, কমপ্রেস, কনভার্ট ও ডিজাইন করুন।' },
    pdf: { name: 'PDF সমাধান', description: 'PDF মার্জ, স্প্লিট, কমপ্রেস, এডিট ও কনভার্ট করুন।' },
    file: { name: 'ফাইল সমাধান', stageLabel: '২২টি সক্রিয় টুল প্রস্তুত', description: 'CSV, JSON, ZIP, সাবটাইটেল, SQL, বারকোড, স্ক্রিন রেকর্ডার, ভিডিও ট্রিমার ও রিসাইজার কনভার্ট করুন।' },
    text: {
      name: 'টেক্সট সমাধান',
      stageLabel: '১৪টি সক্রিয় টুল প্রস্তুত',
      description: 'শব্দ গণনা, স্মার্ট পার্থক্য ও সাদৃশ্য তুলনা, স্লাগ/হ্যাশট্যাগ/SEO, বাল্ক তালিকা রূপান্তর, OCR ও regex টেস্টার।',
    },
    excel: {
      name: 'Excel সমাধান',
      stageLabel: '৫টি সক্রিয় Excel টুল প্রস্তুত',
      description: 'পেশাদার Excel টেবিল, নাম সাজানো ও মিশরীয় জাতীয় আইডি বিশ্লেষণ, ডুপ্লিকেট শনাক্ত ও তুলনা, আরবি নাম বিভাজন/পরিষ্কার এবং শিট বিভাজন/একত্রীকরণ — ১০০% লোকাল।',
    },
    'color-design': { name: 'রং ও ডিজাইন', stageLabel: '১৩টি সক্রিয় টুল প্রস্তুত', description: 'WCAG কনট্রাস্ট, প্যালেট, CSS গ্রেডিয়েন্ট, শ্যাডো, SVG প্যাটার্ন ও প্রো QR।' },
  },
  id: {
    image: { name: 'Solusi Gambar', stageLabel: '38 alat aktif sekarang', description: 'Ubah ukuran, potong, kompres, konversi, dan desain gambar secara lokal.' },
    pdf: { name: 'Solusi PDF', description: 'Gabung, pisah, kompres, edit, dan konversi dokumen PDF langsung di browser.' },
    file: { name: 'Solusi File', stageLabel: '22 alat aktif sekarang', description: 'Konversi CSV, JSON, ZIP, subtitle, SQL, barcode, perekam layar, pemotong & pengubah rasio video.' },
    text: {
      name: 'Solusi Teks',
      stageLabel: '14 alat aktif sekarang',
      description: 'Penghitung kata, pembanding kemiripan cerdas, slug/hashtag/SEO, pengatur daftar massal, OCR, dan regex.',
    },
    excel: {
      name: 'Solusi Excel',
      stageLabel: '5 alat Excel aktif sekarang',
      description: 'Tabel Excel profesional, pengurutan nama & analisis ID nasional Mesir, deteksi duplikat & perbandingan daftar, pemisahan/pembersihan nama Arab, serta pemisahan/penggabungan sheet — 100% lokal.',
    },
    'color-design': { name: 'Warna & Desain', stageLabel: '13 alat aktif sekarang', description: 'Kontras WCAG, palet, gradien CSS, bayangan, pola SVG, dan QR Pro.' },
  },
};

export function getLocalizedSection(
  section: SectionDefinition,
  lang: Language
): { name: string; description: string; stageLabel?: string } {
  if (lang === 'ar') {
    return { name: section.nameAr, description: section.descriptionAr, stageLabel: section.stageLabelAr };
  }
  if (lang === 'en') {
    return { name: section.nameEn, description: section.descriptionEn, stageLabel: section.stageLabelEn };
  }
  return (
    SECTION_TRANSLATIONS[lang][section.id] ?? {
      name: section.nameEn,
      description: section.descriptionEn,
      stageLabel: section.stageLabelEn,
    }
  );
}

export function buildLocalizedToolFaqs(
  tool: ToolDefinition,
  lang: Language
): Array<{ question: string; answer: string }> {
  if (lang === 'ar') {
    return tool.faqs.slice(0, 3).map((f) => ({ question: f.questionAr, answer: f.answerAr }));
  }
  if (lang === 'en') {
    return tool.faqs.slice(0, 3).map((f) => ({ question: f.questionEn, answer: f.answerEn }));
  }
  if (tool.id === '3d-ken-burns-motion-photo' && KEN_BURNS_FAQS_BY_LANG[lang]) {
    return KEN_BURNS_FAQS_BY_LANG[lang]!;
  }
  if (tool.id === 'seamless-carousel-splitter' && CAROUSEL_FAQS_BY_LANG[lang]) {
    return CAROUSEL_FAQS_BY_LANG[lang]!;
  }
  if (tool.id === 'smart-name-national-id-sorter' && NATIONAL_ID_FAQS_BY_LANG[lang]) {
    return NATIONAL_ID_FAQS_BY_LANG[lang]!;
  }
  if (tool.id === 'excel-duplicate-detector-comparator' && DUPLICATE_COMPARATOR_FAQS_BY_LANG[lang]) {
    return DUPLICATE_COMPARATOR_FAQS_BY_LANG[lang]!;
  }
  if (tool.id === 'arabic-name-splitter-normalizer' && ARABIC_NAME_SPLITTER_FAQS_BY_LANG[lang]) {
    return ARABIC_NAME_SPLITTER_FAQS_BY_LANG[lang]!;
  }
  if (tool.id === 'excel-sheet-splitter-merger' && SHEET_SPLITTER_MERGER_FAQS_BY_LANG[lang]) {
    return SHEET_SPLITTER_MERGER_FAQS_BY_LANG[lang]!;
  }
  if (tool.id === 'screen-audio-webcam-recorder' && SCREEN_RECORDER_FAQS_BY_LANG[lang]) {
    return SCREEN_RECORDER_FAQS_BY_LANG[lang]!;
  }
  if (tool.id === 'video-trimmer-aspect-resizer' && VIDEO_TRIMMER_FAQS_BY_LANG[lang]) {
    return VIDEO_TRIMMER_FAQS_BY_LANG[lang]!;
  }
  const inFmt = tool.supportedInputFormats.join(', ');
  const outFmt = tool.supportedOutputFormats.join(', ');
  const isLocal = tool.engineLocation === 'browser';

  if (lang === 'es') {
    return [
      {
        question: `¿Cómo usar ${tool.nameEn} de forma rápida?`,
        answer: `Abre o arrastra tu archivo al área de trabajo, ajusta las opciones disponibles y descarga el resultado en segundos sin instalar programas.`,
      },
      {
        question: `¿Qué formatos admite ${tool.nameEn}?`,
        answer: `Admite formatos de entrada (${inFmt}) y exportación en (${outFmt}).`,
      },
      {
        question: `¿Es seguro procesar mis archivos con ${tool.nameEn}?`,
        answer: isLocal
          ? `Sí. Todo el procesamiento ocurre 100% localmente en tu navegador y tus archivos nunca se suben a ningún servidor.`
          : `Sí. La solicitud se procesa mediante un servidor sin estado y tus datos no se almacenan de forma permanente.`,
      },
    ];
  }
  if (lang === 'fr') {
    return [
      {
        question: `Comment utiliser ${tool.nameEn} rapidement ?`,
        answer: `Déposez votre fichier dans l’espace de travail, réglez les options souhaitées et téléchargez le résultat instantanément sans logiciel.`,
      },
      {
        question: `Quels formats sont pris en charge par ${tool.nameEn} ?`,
        answer: `Formats d’entrée pris en charge : ${inFmt}. Formats de sortie : ${outFmt}.`,
      },
      {
        question: `Mes fichiers sont-ils en sécurité avec ${tool.nameEn} ?`,
        answer: isLocal
          ? `Oui. Tout est traité à 100% localement dans votre navigateur sans aucun téléversement vers un serveur.`
          : `Oui. Le traitement passe par un serveur sécurisé sans état et sans stockage permanent.`,
      },
    ];
  }
  if (lang === 'de') {
    return [
      {
        question: `Wie verwende ich ${tool.nameEn}?`,
        answer: `Datei einfach in den Arbeitsbereich ziehen, Einstellungen anpassen und das fertige Ergebnis sofort ohne Installation herunterladen.`,
      },
      {
        question: `Welche Formate unterstützt ${tool.nameEn}?`,
        answer: `Unterstützte Eingabeformate: ${inFmt}. Ausgabeformate: ${outFmt}.`,
      },
      {
        question: `Sind meine Dateien bei ${tool.nameEn} sicher?`,
        answer: isLocal
          ? `Ja. Die gesamte Verarbeitung läuft zu 100% lokal im Browser — keine Datei verlässt Ihr Gerät.`
          : `Ja. Die Anfrage wird sicher und zustandslos verarbeitet ohne dauerhafte Speicherung.`,
      },
    ];
  }
  if (lang === 'pt') {
    return [
      {
        question: `Como usar ${tool.nameEn} rapidamente?`,
        answer: `Arraste ou selecione seu arquivo na área de trabalho, ajuste as opções e baixe o resultado em segundos sem instalar nada.`,
      },
      {
        question: `Quais formatos ${tool.nameEn} suporta?`,
        answer: `Formatos de entrada suportados: ${inFmt}. Formatos de saída: ${outFmt}.`,
      },
      {
        question: `Meus arquivos ficam seguros em ${tool.nameEn}?`,
        answer: isLocal
          ? `Sim. Todo o processamento ocorre 100% localmente no navegador e nenhum arquivo é enviado ao servidor.`
          : `Sim. O processamento ocorre em servidor seguro sem estado e sem armazenamento permanente.`,
      },
    ];
  }
  if (lang === 'hi') {
    return [
      {
        question: `${tool.nameEn} का उपयोग कैसे करें?`,
        answer: `अपनी फ़ाइल को वर्कस्पेस में अपलोड या ड्रैग करें, विकल्प सेट करें और बिना कोई सॉफ़्टवेयर इंस्टॉल किए परिणाम तुरंत डाउनलोड करें।`,
      },
      {
        question: `${tool.nameEn} कौन से फॉर्मेट सपोर्ट करता है?`,
        answer: `समर्थित इनपुट फॉर्मेट: ${inFmt} और आउटपुट फॉर्मेट: ${outFmt}।`,
      },
      {
        question: `क्या ${tool.nameEn} में मेरी फ़ाइलें सुरक्षित हैं?`,
        answer: isLocal
          ? `हाँ। पूरी प्रोसेसिंग 100% आपके ब्राउज़र में लोकल रूप से होती है और फ़ाइल किसी सर्वर पर अपलोड नहीं होती।`
          : `हाँ। डेटा सुरक्षित स्टेटलेस सर्वर से प्रोसेस होता है और स्थायी रूप से संग्रहीत नहीं किया जाता।`,
      },
    ];
  }
  if (lang === 'ru') {
    return [
      {
        question: `Как быстро использовать ${tool.nameEn}?`,
        answer: `Перетащите или загрузите файл в рабочую область, настройте параметры и мгновенно скачайте результат без установки программ.`,
      },
      {
        question: `Какие форматы поддерживает ${tool.nameEn}?`,
        answer: `Поддерживаемые входные форматы: ${inFmt}. Выходные форматы: ${outFmt}.`,
      },
      {
        question: `Безопасны ли мои файлы в ${tool.nameEn}?`,
        answer: isLocal
          ? `Да. Обработка выполняется на 100% локально в браузере, и файлы не отправляются на сервер.`
          : `Да. Запрос обрабатывается на защищённом сервере без постоянного хранения данных.`,
      },
    ];
  }
  if (lang === 'zh') {
    return [
      {
        question: `如何快速使用 ${tool.nameEn}？`,
        answer: `上传或拖入文件，调整所需选项，无需安装任何软件即可在几秒内下载结果。`,
      },
      {
        question: `${tool.nameEn} 支持哪些格式？`,
        answer: `支持输入格式：${inFmt}；输出格式：${outFmt}。`,
      },
      {
        question: `使用 ${tool.nameEn} 处理文件安全吗？`,
        answer: isLocal
          ? `安全。所有处理均在浏览器中 100% 本地完成，文件绝不上传至任何服务器。`
          : `安全。请求通过无状态服务器安全处理，不会永久保存您的数据。`,
      },
    ];
  }
  if (lang === 'ja') {
    return [
      {
        question: `${tool.nameEn} の使い方は？`,
        answer: `ファイルをアップロードまたはドラッグし、オプションを調整するだけで、ソフト不要ですぐに結果をダウンロードできます。`,
      },
      {
        question: `${tool.nameEn} の対応形式は？`,
        answer: `入力形式：${inFmt}、出力形式：${outFmt} に対応しています。`,
      },
      {
        question: `${tool.nameEn} は安全に使えますか？`,
        answer: isLocal
          ? `はい。処理はブラウザ内で 100% ローカル実行され、ファイルがサーバーに送信されることはありません。`
          : `はい。データはステートレスなサーバーで安全に処理され、恒久保存されません。`,
      },
    ];
  }
  if (lang === 'ko') {
    return [
      {
        question: `${tool.nameEn}을 빠르게 사용하는 방법은?`,
        answer: `파일을 업로드하거나 끌어다 놓고 옵션을 조정하면 별도 설치 없이 바로 결과를 다운로드할 수 있습니다.`,
      },
      {
        question: `${tool.nameEn}은 어떤 형식을 지원하나요?`,
        answer: `지원 입력 형식: ${inFmt}, 출력 형식: ${outFmt}.`,
      },
      {
        question: `${tool.nameEn}에서 내 파일은 안전한가요?`,
        answer: isLocal
          ? `네. 모든 처리가 브라우저에서 100% 로컬로 진행되며 파일이 서버로 전송되지 않습니다.`
          : `네. 영구 저장 없는 안전한 무상태 서버에서 처리됩니다.`,
      },
    ];
  }
  if (lang === 'tr') {
    return [
      {
        question: `${tool.nameEn} nasıl hızlıca kullanılır?`,
        answer: `Dosyanızı çalışma alanına sürükleyin veya yükleyin, seçenekleri ayarlayın ve program kurmadan sonucu anında indirin.`,
      },
      {
        question: `${tool.nameEn} hangi formatları destekler?`,
        answer: `Desteklenen giriş formatları: ${inFmt}. Çıkış formatları: ${outFmt}.`,
      },
      {
        question: `${tool.nameEn} ile dosyalarım güvende mi?`,
        answer: isLocal
          ? `Evet. Tüm işlemler tarayıcınızda 100% yerel olarak yapılır ve dosyalarınız sunucuya yüklenmez.`
          : `Evet. Veriler kalıcı depolama yapmayan durumsuz sunucuda güvenle işlenir.`,
      },
    ];
  }
  if (lang === 'it') {
    return [
      {
        question: `Come usare ${tool.nameEn} rapidamente?`,
        answer: `Carica o trascina il file nell’area di lavoro, regola le opzioni disponibili e scarica il risultato in pochi secondi senza installare programmi.`,
      },
      {
        question: `Quali formati supporta ${tool.nameEn}?`,
        answer: `Formati in ingresso supportati: ${inFmt}. Formati in uscita: ${outFmt}.`,
      },
      {
        question: `I miei file sono al sicuro con ${tool.nameEn}?`,
        answer: isLocal
          ? `Sì. Tutta l’elaborazione avviene al 100% localmente nel browser e i file non vengono mai caricati su alcun server.`
          : `Sì. La richiesta viene elaborata su un server sicuro stateless senza archiviazione permanente.`,
      },
    ];
  }
  if (lang === 'bn') {
    return [
      {
        question: `কীভাবে দ্রুত ${tool.nameEn} ব্যবহার করবেন?`,
        answer: `আপনার ফাইল ওয়ার্কস্পেসে আপলোড বা ড্র্যাগ করুন, অপশন সেট করুন এবং কোনো সফটওয়্যার ছাড়াই সাথে সাথে ফলাফল ডাউনলোড করুন।`,
      },
      {
        question: `${tool.nameEn} কোন ফরম্যাটগুলো সমর্থন করে?`,
        answer: `সমর্থিত ইনপুট ফরম্যাট: ${inFmt}। আউটপুট ফরম্যাট: ${outFmt}।`,
      },
      {
        question: `${tool.nameEn}-এ আমার ফাইল কি নিরাপদ?`,
        answer: isLocal
          ? `হ্যাঁ। সম্পূর্ণ প্রসেসিং ব্রাউজারেই ১০০% লোকালি হয় এবং কোনো ফাইল সার্ভারে পাঠানো হয় না।`
          : `হ্যাঁ। ডেটা স্থায়ীভাবে সংরক্ষণ না করে নিরাপদ স্টেটলেস সার্ভারে প্রসেস করা হয়।`,
      },
    ];
  }
  // Indonesian (id)
  return [
    {
      question: `Bagaimana cara menggunakan ${tool.nameEn} dengan cepat?`,
      answer: `Unggah atau seret file ke ruang kerja, sesuaikan opsi yang tersedia, dan unduh hasilnya seketika tanpa memasang aplikasi.`,
    },
    {
      question: `Format apa saja yang didukung oleh ${tool.nameEn}?`,
      answer: `Format input yang didukung: ${inFmt}. Format output: ${outFmt}.`,
    },
    {
      question: `Apakah file saya aman saat menggunakan ${tool.nameEn}?`,
      answer: isLocal
        ? `Ya. Seluruh pemrosesan dilakukan 100% secara lokal di browser dan file Anda tidak pernah diunggah ke server.`
        : `Ya. Data diproses melalui server stateless yang aman tanpa penyimpanan permanen.`,
    },
  ];
}
