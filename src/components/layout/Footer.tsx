import { Link, useLocation } from 'react-router-dom';
import { Calculator, Cpu, ExternalLink } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { LEGAL_NAV_LABELS } from '../../i18n/legalContent.ts';
import { extractLangPrefix, getLocalizedSection, localizePath } from '../../i18n/languages.ts';
import { SECTIONS } from '../../registry/tools.ts';
import type { Language } from '../../types/tools.ts';
import { PWAInstallButton } from '../pwa/PWAInstallButton.tsx';

interface FooterCopy {
  desc: string;
  sectionsHeading: string;
  quickToolsHeading: string;
  viewAllTools: string;
  ecosystemLabel: string;
  functivoCalcTitle: string;
  functivoCalcDesc: string;
  functivoHubTitle: string;
  functivoNetwork: string;
  functivoHubDesc: string;
  legalNavAria: string;
  privacyNote: string;
  quickTools: [string, string, string, string, string, string];
}

// Fixed list of 6 core quick links only — do NOT append future new tools here automatically.
const FOOTER_QUICK_TOOL_PATHS = [
  '/resize-image',
  '/compress-image',
  '/image-converter',
  '/ai-image-generator',
  '/merge-pdf',
  '/compress-pdf',
] as const;

const FOOTER_STRINGS: Record<Language, FooterCopy> = {
  ar: {
    desc: 'منصة أدوات عملية لمعالجة الصور والمستندات والملفات والنصوص بسرعة وخصوصية عالية، بأدوات محلية تعمل داخل متصفحك وخدمات ذكية موثوقة.',
    sectionsHeading: 'أقسام المنصة',
    quickToolsHeading: 'أدوات سريعة',
    viewAllTools: 'عرض جميع الأدوات',
    ecosystemLabel: 'منظومة Functivo الرقمية',
    functivoCalcTitle: 'Functivo Calculators – منصة الحاسبات العالمية',
    functivoCalcDesc: 'أكثر من 204 حاسبة مالية وعلمية وهندسية دقيقة متاحة بـ 12 لغة.',
    functivoHubTitle: 'Functivo Knowledge Hub – موسوعة الأجهزة العالمية',
    functivoNetwork: 'شبكة Functivo',
    functivoHubDesc: 'دليل ومقارنات ومواصفات شاملة للأجهزة والهواتف الذكية.',
    legalNavAria: 'روابط قانونية وتعريفية',
    privacyNote: 'المعالجة المحلية تتم داخل متصفحك دون رفع ملفاتك إلا في الأدوات السحابية الموضحة صراحة.',
    quickTools: ['تغيير حجم الصورة', 'ضغط الصور', 'محول الصور الشامل', 'توليد الصور بالذكاء الاصطناعي', 'دمج PDF', 'ضغط PDF'],
  },
  en: {
    desc: 'Practical platform for images, PDFs, files, and text—combining instant client-side processing with reliable server-side AI workflows.',
    sectionsHeading: 'Platform Sections',
    quickToolsHeading: 'Quick Tools',
    viewAllTools: 'View All Tools',
    ecosystemLabel: 'Part of the Functivo ecosystem',
    functivoCalcTitle: 'Functivo Calculators',
    functivoCalcDesc: 'Over 204 accurate financial, scientific, and engineering calculators in 12 languages.',
    functivoHubTitle: 'Functivo Knowledge Hub',
    functivoNetwork: 'Functivo Network',
    functivoHubDesc: 'Comprehensive specs, guides, and side-by-side comparisons for smartphones and devices.',
    legalNavAria: 'Legal and informational links',
    privacyNote: 'Local tools run strictly in your browser; files are never uploaded unless explicitly using a server tool.',
    quickTools: ['Resize Image', 'Compress Image', 'Image Converter', 'AI Image Generator', 'Merge PDF', 'Compress PDF'],
  },
  es: {
    desc: 'Plataforma práctica para imágenes, PDF, archivos y texto: combina procesamiento local instantáneo con flujos de IA confiables.',
    sectionsHeading: 'Secciones',
    quickToolsHeading: 'Herramientas rápidas',
    viewAllTools: 'Ver todas las herramientas',
    ecosystemLabel: 'Parte del ecosistema Functivo',
    functivoCalcTitle: 'Functivo Calculators',
    functivoCalcDesc: 'Más de 204 calculadoras financieras, científicas e ingeniería en 12 idiomas.',
    functivoHubTitle: 'Functivo Knowledge Hub',
    functivoNetwork: 'Red Functivo',
    functivoHubDesc: 'Especificaciones, guías y comparativas de smartphones y dispositivos.',
    legalNavAria: 'Enlaces legales e informativos',
    privacyNote: 'Las herramientas locales funcionan en tu navegador sin subir archivos, salvo las de servidor indicadas.',
    quickTools: ['Redimensionar imagen', 'Comprimir imagen', 'Conversor de imágenes', 'Generador IA de imágenes', 'Unir PDF', 'Comprimir PDF'],
  },
  fr: {
    desc: 'Plateforme pratique pour images, PDF, fichiers et texte : traitement local instantané et flux IA fiables.',
    sectionsHeading: 'Sections',
    quickToolsHeading: 'Outils rapides',
    viewAllTools: 'Voir tous les outils',
    ecosystemLabel: 'Écosystème numérique Functivo',
    functivoCalcTitle: 'Functivo Calculators',
    functivoCalcDesc: 'Plus de 204 calculatrices financières, scientifiques et techniques en 12 langues.',
    functivoHubTitle: 'Functivo Knowledge Hub',
    functivoNetwork: 'Réseau Functivo',
    functivoHubDesc: 'Fiches techniques, guides et comparatifs complets pour smartphones et appareils.',
    legalNavAria: 'Liens légaux et informatifs',
    privacyNote: 'Les outils locaux tournent dans votre navigateur sans téléversement, sauf outils serveur signalés.',
    quickTools: ['Redimensionner une image', 'Compresser une image', 'Convertisseur d’images', 'Générateur d’images IA', 'Fusionner PDF', 'Compresser PDF'],
  },
  de: {
    desc: 'Praktische Plattform für Bilder, PDF, Dateien und Text – sofortige lokale Verarbeitung plus zuverlässige KI-Workflows.',
    sectionsHeading: 'Bereiche',
    quickToolsHeading: 'Schnell-Tools',
    viewAllTools: 'Alle Tools anzeigen',
    ecosystemLabel: 'Teil des Functivo-Ökosystems',
    functivoCalcTitle: 'Functivo Calculators',
    functivoCalcDesc: 'Über 204 präzise Finanz-, Wissenschafts- und Ingenieurrechner in 12 Sprachen.',
    functivoHubTitle: 'Functivo Knowledge Hub',
    functivoNetwork: 'Functivo-Netzwerk',
    functivoHubDesc: 'Technische Daten, Ratgeber und Vergleiche für Smartphones und Geräte.',
    legalNavAria: 'Rechtliche Hinweise',
    privacyNote: 'Lokale Tools arbeiten direkt im Browser ohne Upload – außer bei ausdrücklich gekennzeichneten Server-Tools.',
    quickTools: ['Bild skalieren', 'Bild komprimieren', 'Bildkonverter', 'KI-Bildgenerator', 'PDF zusammenfügen', 'PDF komprimieren'],
  },
  pt: {
    desc: 'Plataforma prática para imagens, PDFs, arquivos e texto: processamento local instantâneo e fluxos confiáveis com IA.',
    sectionsHeading: 'Seções',
    quickToolsHeading: 'Ferramentas rápidas',
    viewAllTools: 'Ver todas as ferramentas',
    ecosystemLabel: 'Parte do ecossistema Functivo',
    functivoCalcTitle: 'Functivo Calculators',
    functivoCalcDesc: 'Mais de 204 calculadoras financeiras, científicas e de engenharia em 12 idiomas.',
    functivoHubTitle: 'Functivo Knowledge Hub',
    functivoNetwork: 'Rede Functivo',
    functivoHubDesc: 'Especificações, guias e comparativos completos de smartphones e dispositivos.',
    legalNavAria: 'Links legais e informativos',
    privacyNote: 'As ferramentas locais rodam no navegador sem envio de arquivos, exceto ferramentas de servidor indicadas.',
    quickTools: ['Redimensionar imagem', 'Comprimir imagem', 'Conversor de imagens', 'Gerador de imagens IA', 'Mesclar PDF', 'Comprimir PDF'],
  },
  ru: {
    desc: 'Практичная платформа для изображений, PDF, файлов и текста: мгновенная локальная обработка и надёжные облачные ИИ-инструменты.',
    sectionsHeading: 'Разделы',
    quickToolsHeading: 'Быстрые инструменты',
    viewAllTools: 'Все инструменты',
    ecosystemLabel: 'Часть экосистемы Functivo',
    functivoCalcTitle: 'Functivo Calculators',
    functivoCalcDesc: 'Более 204 точных финансовых, научных и инженерных калькуляторов на 12 языках.',
    functivoHubTitle: 'Functivo Knowledge Hub',
    functivoNetwork: 'Сеть Functivo',
    functivoHubDesc: 'Подробные характеристики, руководства и сравнения смартфонов и устройств.',
    legalNavAria: 'Юридическая и справочная информация',
    privacyNote: 'Локальные инструменты работают в браузере без загрузки файлов, кроме явно указанных серверных.',
    quickTools: ['Изменить размер фото', 'Сжать изображение', 'Конвертер изображений', 'ИИ-генератор изображений', 'Объединить PDF', 'Сжать PDF'],
  },
  zh: {
    desc: '高效的图片、PDF、文件与文本处理平台——兼具浏览器本地极速处理与可靠的 AI 云端工具。',
    sectionsHeading: '平台板块',
    quickToolsHeading: '快捷工具',
    viewAllTools: '查看全部工具',
    ecosystemLabel: 'Functivo 数字生态系统',
    functivoCalcTitle: 'Functivo Calculators',
    functivoCalcDesc: '超过 204 款精准的金融、科学与工程计算器，支持 12 种语言。',
    functivoHubTitle: 'Functivo Knowledge Hub',
    functivoNetwork: 'Functivo 网络',
    functivoHubDesc: '全面的智能手机与设备参数、指南和对比百科。',
    legalNavAria: '法律与说明链接',
    privacyNote: '本地工具仅在您的浏览器内运行，除明确标注的云端工具外绝不上传文件。',
    quickTools: ['调整图片大小', '压缩图片', '图片格式转换', 'AI 图像生成器', '合并 PDF', '压缩 PDF'],
  },
  ja: {
    desc: '画像・PDF・ファイル・テキストのための実用プラットフォーム。ブラウザ内ローカル処理と信頼できるAI機能を両立。',
    sectionsHeading: 'セクション',
    quickToolsHeading: 'クイックツール',
    viewAllTools: 'すべてのツールを見る',
    ecosystemLabel: 'Functivo エコシステム',
    functivoCalcTitle: 'Functivo Calculators',
    functivoCalcDesc: '12言語に対応した204種類以上の金融・科学・工学計算機。',
    functivoHubTitle: 'Functivo Knowledge Hub',
    functivoNetwork: 'Functivo ネットワーク',
    functivoHubDesc: 'スマートフォンやデバイスの詳細スペック・ガイド・比較情報。',
    legalNavAria: '法的情報リンク',
    privacyNote: '明示されたサーバーツールを除き、ローカルツールはファイルを送信せずブラウザ内で処理します。',
    quickTools: ['画像リサイズ', '画像圧縮', '画像変換', 'AI 画像生成', 'PDF 結合', 'PDF 圧縮'],
  },
  ko: {
    desc: '이미지, PDF, 파일, 텍스트를 위한 실용 플랫폼 — 빠른 브라우저 로컬 처리와 신뢰할 수 있는 AI 워크플로우를 제공합니다.',
    sectionsHeading: '플랫폼 섹션',
    quickToolsHeading: '빠른 도구',
    viewAllTools: '전체 도구 보기',
    ecosystemLabel: 'Functivo 생태계',
    functivoCalcTitle: 'Functivo Calculators',
    functivoCalcDesc: '12개 언어로 제공되는 204개 이상의 정밀 금융·과학·공학 계산기.',
    functivoHubTitle: 'Functivo Knowledge Hub',
    functivoNetwork: 'Functivo 네트워크',
    functivoHubDesc: '스마트폰과 기기의 상세 스펙, 가이드, 비교 백과사전.',
    legalNavAria: '법적 고지 및 정보 링크',
    privacyNote: '명시된 서버 도구를 제외하고 모든 로컬 도구는 업로드 없이 브라우저에서만 실행됩니다.',
    quickTools: ['이미지 크기 조정', '이미지 압축', '이미지 변환기', 'AI 이미지 생성기', 'PDF 병합', 'PDF 압축'],
  },
  hi: {
    desc: 'इमेज, PDF, फ़ाइल और टेक्स्ट के लिए तेज़ व सुरक्षित प्लेटफ़ॉर्म — लोकल ब्राउज़र प्रोसेसिंग और विश्वसनीय AI टूल्स का संगम।',
    sectionsHeading: 'प्लेटफ़ॉर्म अनुभाग',
    quickToolsHeading: 'त्वरित टूल्स',
    viewAllTools: 'सभी टूल्स देखें',
    ecosystemLabel: 'Functivo डिजिटल इकोसिस्टम',
    functivoCalcTitle: 'Functivo Calculators',
    functivoCalcDesc: '12 भाषाओं में 204 से अधिक सटीक वित्तीय, वैज्ञानिक और इंजीनियरिंग कैलकुलेटर।',
    functivoHubTitle: 'Functivo Knowledge Hub',
    functivoNetwork: 'Functivo नेटवर्क',
    functivoHubDesc: 'स्मार्टफोन और उपकरणों की विस्तृत जानकारी, गाइड और तुलना।',
    legalNavAria: 'कानूनी और सूचना लिंक',
    privacyNote: 'स्पष्ट रूप से बताए गए सर्वर टूल्स को छोड़कर, सभी लोकल टूल्स बिना फ़ाइल अपलोड किए ब्राउज़र में चलते हैं।',
    quickTools: ['इमेज रीसाइज़', 'इमेज कंप्रेस', 'इमेज कन्वर्टर', 'AI इमेज जनरेटर', 'PDF मर्ज', 'PDF कंप्रेस'],
  },
  tr: {
    desc: 'Görsel, PDF, dosya ve metin için pratik platform: anında yerel tarayıcı işlemesi ve güvenilir yapay zeka akışları.',
    sectionsHeading: 'Bölümler',
    quickToolsHeading: 'Hızlı Araçlar',
    viewAllTools: 'Tüm Araçları Gör',
    ecosystemLabel: 'Functivo ekosisteminin parçası',
    functivoCalcTitle: 'Functivo Calculators',
    functivoCalcDesc: '12 dilde 204’ten fazla hassas finans, bilim ve mühendislik hesaplayıcısı.',
    functivoHubTitle: 'Functivo Knowledge Hub',
    functivoNetwork: 'Functivo Ağı',
    functivoHubDesc: 'Akıllı telefonlar ve cihazlar için kapsamlı özellikler, rehberler ve karşılaştırmalar.',
    legalNavAria: 'Yasal ve bilgilendirici bağlantılar',
    privacyNote: 'Açıkça belirtilen sunucu araçları dışında tüm yerel araçlar yükleme olmadan tarayıcınızda çalışır.',
    quickTools: ['Görsel Boyutlandır', 'Görsel Sıkıştır', 'Görsel Dönüştürücü', 'Yapay Zeka Görsel Üretici', 'PDF Birleştir', 'PDF Sıkıştır'],
  },
  it: {
    desc: 'Piattaforma pratica per immagini, PDF, file e testo: elaborazione locale istantanea e flussi IA affidabili.',
    sectionsHeading: 'Sezioni',
    quickToolsHeading: 'Strumenti rapidi',
    viewAllTools: 'Vedi tutti gli strumenti',
    ecosystemLabel: 'Parte dell’ecosistema Functivo',
    functivoCalcTitle: 'Functivo Calculators',
    functivoCalcDesc: 'Oltre 204 calcolatrici finanziarie, scientifiche e ingegneristiche in 12 lingue.',
    functivoHubTitle: 'Functivo Knowledge Hub',
    functivoNetwork: 'Rete Functivo',
    functivoHubDesc: 'Specifiche complete, guide e confronti per smartphone e dispositivi.',
    legalNavAria: 'Link legali e informativi',
    privacyNote: 'Gli strumenti locali girano nel browser senza caricamenti, salvo gli strumenti server indicati.',
    quickTools: ['Ridimensiona immagine', 'Comprimi immagine', 'Convertitore immagini', 'Generatore immagini IA', 'Unisci PDF', 'Comprimi PDF'],
  },
  bn: {
    desc: 'ইমেজ, PDF, ফাইল ও টেক্সটের জন্য কার্যকর প্ল্যাটফর্ম — দ্রুত লোকাল প্রসেসিং এবং নির্ভরযোগ্য AI ওয়ার্কফ্লো।',
    sectionsHeading: 'প্ল্যাটফর্ম বিভাগ',
    quickToolsHeading: 'দ্রুত টুলস',
    viewAllTools: 'সব টুল দেখুন',
    ecosystemLabel: 'Functivo ডিজিটাল ইকোসিস্টেমের অংশ',
    functivoCalcTitle: 'Functivo Calculators',
    functivoCalcDesc: '১২টি ভাষায় ২০৪টিরও বেশি নির্ভুল আর্থিক, বৈজ্ঞানিক ও প্রকৌশল ক্যালকুলেটর।',
    functivoHubTitle: 'Functivo Knowledge Hub',
    functivoNetwork: 'Functivo নেটওয়ার্ক',
    functivoHubDesc: 'স্মার্টফোন ও ডিভাইসের বিস্তারিত স্পেসিফিকেশন, গাইড ও তুলনা।',
    legalNavAria: 'আইনি ও তথ্যমূলক লিংক',
    privacyNote: 'স্পষ্টভাবে উল্লিখিত সার্ভার টুল ছাড়া সব লোকাল টুল আপলোড ছাড়াই ব্রাউজারে চলে।',
    quickTools: ['ইমেজ রিসাইজ', 'ইমেজ কমপ্রেস', 'ইমেজ কনভার্টার', 'AI ইমেজ জেনারেটর', 'PDF মার্জ', 'PDF কমপ্রেস'],
  },
  id: {
    desc: 'Platform praktis untuk gambar, PDF, file, dan teks — menggabungkan proses lokal instan dengan alur kerja AI andal.',
    sectionsHeading: 'Bagian Platform',
    quickToolsHeading: 'Alat Cepat',
    viewAllTools: 'Lihat Semua Alat',
    ecosystemLabel: 'Bagian dari ekosistem Functivo',
    functivoCalcTitle: 'Functivo Calculators',
    functivoCalcDesc: 'Lebih dari 204 kalkulator keuangan, ilmiah, dan teknik akurat dalam 12 bahasa.',
    functivoHubTitle: 'Functivo Knowledge Hub',
    functivoNetwork: 'Jaringan Functivo',
    functivoHubDesc: 'Spesifikasi lengkap, panduan, dan perbandingan smartphone serta perangkat.',
    legalNavAria: 'Tautan hukum dan informasi',
    privacyNote: 'Alat lokal berjalan langsung di browser tanpa unggah, kecuali alat server yang ditandai.',
    quickTools: ['Ubah Ukuran Gambar', 'Kompres Gambar', 'Konverter Gambar', 'Generator Gambar AI', 'Gabung PDF', 'Kompres PDF'],
  },
};

export function Footer() {
  const { lang, ui } = useApp();
  const f = FOOTER_STRINGS[lang];
  const legalLabels = LEGAL_NAV_LABELS[lang];
  const location = useLocation();
  const activeLangPrefix = extractLangPrefix(location.pathname);

  const prefixHref = (path: string) => localizePath(path, activeLangPrefix);

  return (
    <footer className="mt-20 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto max-w-[1280px] px-4 py-12 md:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link to={prefixHref('/')} className="text-lg font-bold text-[var(--text-primary)]">
              {ui.brandTitle}
            </Link>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
              {f.desc}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {f.sectionsHeading}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              {SECTIONS.map((sec) => {
                const secLocalized = getLocalizedSection(sec, lang);
                return (
                  <li key={sec.id}>
                    <Link to={prefixHref(`/sections/${sec.id}`)} className="hover:text-[var(--text-primary)] hover:underline">
                      {secLocalized.name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {f.quickToolsHeading}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              {FOOTER_QUICK_TOOL_PATHS.map((path, idx) => (
                <li key={path}>
                  <Link to={prefixHref(path)} className="hover:text-[var(--text-primary)] hover:underline">
                    {f.quickTools[idx]}
                  </Link>
                </li>
              ))}
              <li className="pt-1">
                <Link
                  to={prefixHref('/')}
                  className="font-semibold text-[var(--accent-text)] hover:underline"
                >
                  {f.viewAllTools}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Sister Platforms */}
        <section
          aria-labelledby="sister-platforms-heading"
          className="mt-10 border-t border-[var(--border-subtle)] pt-8"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3
              id="sister-platforms-heading"
              className="text-sm font-bold text-[var(--text-primary)]"
            >
              {ui.sisterPlatformsHeading}
            </h3>
            <span className="text-xs text-[var(--text-secondary)]">
              {f.ecosystemLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <a
              href="https://functivo.com"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 transition-colors hover:border-[var(--btn-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 text-white shadow-sm">
                <Calculator className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-text)]">
                    {f.functivoCalcTitle}
                  </span>
                  <ExternalLink className="h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-colors group-hover:text-[var(--accent-text)]" />
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {f.functivoCalcDesc}
                </p>
                <span
                  dir="ltr"
                  className="mt-2 inline-block font-mono-tabular text-[11px] font-semibold text-[var(--accent-text)]"
                >
                  functivo.com
                </span>
              </div>
            </a>

            <div className="flex items-start gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-600 to-indigo-500 text-white shadow-sm">
                <Cpu className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[var(--text-primary)]">
                    {f.functivoHubTitle}
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    {f.functivoNetwork}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {f.functivoHubDesc}
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="mt-8 flex flex-col gap-4 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-secondary)]">
          <nav
            aria-label={f.legalNavAria}
            className="flex flex-wrap items-center gap-x-5 gap-y-2"
          >
            <Link
              to={prefixHref('/privacy-policy')}
              className="font-semibold text-[var(--text-primary)] transition-colors hover:text-[var(--accent-text)] hover:underline"
            >
              {legalLabels.privacy}
            </Link>
            <Link
              to={prefixHref('/terms-of-use')}
              className="font-semibold text-[var(--text-primary)] transition-colors hover:text-[var(--accent-text)] hover:underline"
            >
              {legalLabels.terms}
            </Link>
            <Link
              to={prefixHref('/about-contact')}
              className="font-semibold text-[var(--text-primary)] transition-colors hover:text-[var(--accent-text)] hover:underline"
            >
              {legalLabels.about}
            </Link>
          </nav>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span>© {new Date().getFullYear()} {ui.brandTitle}</span>
              <PWAInstallButton />
            </div>
            <span>{f.privacyNote}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
