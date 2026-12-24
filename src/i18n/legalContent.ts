import type { Language } from '../types/tools.ts';

export const CONTACT_EMAIL = 'contact@imagesolutions.app';
export const LEGAL_LAST_UPDATED = '2026-12-22';

export interface LegalNavLabels {
  privacy: string;
  terms: string;
  about: string;
  lastUpdated: string;
  backToTools: string;
  copyEmail: string;
  copiedEmail: string;
  openMailApp: string;
  formNameLabel: string;
  formNamePlaceholder: string;
  formEmailLabel: string;
  formEmailPlaceholder: string;
  formSubjectLabel: string;
  formSubjectPlaceholder: string;
  formMessageLabel: string;
  formMessagePlaceholder: string;
  formSendButton: string;
  formHint: string;
  contactCardTitle: string;
  businessCardTitle: string;
  businessCardBody: string;
  directEmailLabel: string;
  sisterNoteLabel: string;
}

export interface LegalSectionBlock {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalPageContent {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  lead: string;
  calloutTitle?: string;
  calloutBody?: string;
  sections: LegalSectionBlock[];
}

export interface AboutPageContent {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  lead: string;
  pillars: Array<{ title: string; body: string }>;
  visionHeading: string;
  visionBody: string;
  contactHeading: string;
  contactLead: string;
}

export const LEGAL_NAV_LABELS: Record<Language, LegalNavLabels> = {
  ar: {
    privacy: 'سياسة الخصوصية',
    terms: 'شروط الاستخدام',
    about: 'عن المنصة وتواصل معنا',
    lastUpdated: 'آخر تحديث',
    backToTools: 'العودة إلى الأدوات',
    copyEmail: 'نسخ البريد الإلكتروني',
    copiedEmail: 'تم النسخ',
    openMailApp: 'إرسال عبر البريد',
    formNameLabel: 'الاسم الكامل',
    formNamePlaceholder: 'مثال: أحمد محمد',
    formEmailLabel: 'البريد الإلكتروني',
    formEmailPlaceholder: 'name@example.com',
    formSubjectLabel: 'موضوع الرسالة',
    formSubjectPlaceholder: 'استفسار عام / اقتراح أداة / شراكة أعمال',
    formMessageLabel: 'نص الرسالة',
    formMessagePlaceholder: 'اكتب تفاصيل استفسارك أو اقتراحك هنا...',
    formSendButton: 'تجهيز الرسالة في تطبيق البريد',
    formHint: 'لا نقوم بتخزين بيانات هذا النموذج على أي خادم؛ الضغط يفتح تطبيق البريد الخاص بك برسالة جاهزة.',
    contactCardTitle: 'التواصل المباشر',
    businessCardTitle: 'الشركات والشراكات',
    businessCardBody: 'نرحب باستفسارات التعاون، التكاملات التقنية، اقتراح أدوات جديدة، وتقارير الأخطاء أو الأمان.',
    directEmailLabel: 'البريد الرسمي للمنصة',
    sisterNoteLabel: 'جزء من منظومة Functivo الرقمية.',
  },
  en: {
    privacy: 'Privacy Policy',
    terms: 'Terms of Use',
    about: 'About & Contact',
    lastUpdated: 'Last Updated',
    backToTools: 'Back to Tools',
    copyEmail: 'Copy Email',
    copiedEmail: 'Copied',
    openMailApp: 'Email Us',
    formNameLabel: 'Full Name',
    formNamePlaceholder: 'e.g. Alex Morgan',
    formEmailLabel: 'Email Address',
    formEmailPlaceholder: 'name@example.com',
    formSubjectLabel: 'Subject',
    formSubjectPlaceholder: 'General inquiry / Feature request / Business partnership',
    formMessageLabel: 'Message',
    formMessagePlaceholder: 'Write your message or feedback here...',
    formSendButton: 'Open Draft in Email App',
    formHint: 'This form does not store or submit data to a server; clicking prepares a ready-to-send email in your mail client.',
    contactCardTitle: 'Direct Contact',
    businessCardTitle: 'Business & Partnerships',
    businessCardBody: 'We welcome business inquiries, technical partnerships, new tool suggestions, and bug or security reports.',
    directEmailLabel: 'Official Contact Email',
    sisterNoteLabel: 'Part of the Functivo digital ecosystem.',
  },
  es: {
    privacy: 'Política de privacidad',
    terms: 'Términos de uso',
    about: 'Acerca de y Contacto',
    lastUpdated: 'Última actualización',
    backToTools: 'Volver a las herramientas',
    copyEmail: 'Copiar correo',
    copiedEmail: 'Copiado',
    openMailApp: 'Enviar correo',
    formNameLabel: 'Nombre completo',
    formNamePlaceholder: 'Ej.: Carlos Ruiz',
    formEmailLabel: 'Correo electrónico',
    formEmailPlaceholder: 'nombre@ejemplo.com',
    formSubjectLabel: 'Asunto',
    formSubjectPlaceholder: 'Consulta general / Sugerencia / Colaboración',
    formMessageLabel: 'Mensaje',
    formMessagePlaceholder: 'Escribe tu consulta o comentario aquí...',
    formSendButton: 'Abrir borrador en tu correo',
    formHint: 'Este formulario no almacena datos en ningún servidor; prepara un correo listo para enviar desde tu cliente.',
    contactCardTitle: 'Contacto directo',
    businessCardTitle: 'Empresas y alianzas',
    businessCardBody: 'Recibimos consultas comerciales, sugerencias de herramientas, colaboraciones técnicas y reportes de errores.',
    directEmailLabel: 'Correo oficial',
    sisterNoteLabel: 'Parte del ecosistema digital Functivo.',
  },
  fr: {
    privacy: 'Politique de confidentialité',
    terms: 'Conditions d’utilisation',
    about: 'À propos et Contact',
    lastUpdated: 'Dernière mise à jour',
    backToTools: 'Retour aux outils',
    copyEmail: 'Copier l’e-mail',
    copiedEmail: 'Copié',
    openMailApp: 'Envoyer un e-mail',
    formNameLabel: 'Nom complet',
    formNamePlaceholder: 'Ex. : Camille Laurent',
    formEmailLabel: 'Adresse e-mail',
    formEmailPlaceholder: 'nom@exemple.com',
    formSubjectLabel: 'Objet',
    formSubjectPlaceholder: 'Question générale / Suggestion / Partenariat',
    formMessageLabel: 'Message',
    formMessagePlaceholder: 'Écrivez votre message ici...',
    formSendButton: 'Ouvrir le brouillon e-mail',
    formHint: 'Ce formulaire ne stocke aucune donnée sur un serveur ; il prépare simplement un e-mail dans votre application.',
    contactCardTitle: 'Contact direct',
    businessCardTitle: 'Entreprises et partenariats',
    businessCardBody: 'Nous accueillons les demandes professionnelles, partenariats techniques, suggestions d’outils et signalements.',
    directEmailLabel: 'E-mail officiel',
    sisterNoteLabel: 'Fait partie de l’écosystème numérique Functivo.',
  },
  de: {
    privacy: 'Datenschutz',
    terms: 'Nutzungsbedingungen',
    about: 'Über uns & Kontakt',
    lastUpdated: 'Zuletzt aktualisiert',
    backToTools: 'Zurück zu den Tools',
    copyEmail: 'E-Mail kopieren',
    copiedEmail: 'Kopiert',
    openMailApp: 'E-Mail senden',
    formNameLabel: 'Vollständiger Name',
    formNamePlaceholder: 'z. B. Lukas Weber',
    formEmailLabel: 'E-Mail-Adresse',
    formEmailPlaceholder: 'name@beispiel.de',
    formSubjectLabel: 'Betreff',
    formSubjectPlaceholder: 'Allgemeine Anfrage / Tool-Wunsch / Kooperation',
    formMessageLabel: 'Nachricht',
    formMessagePlaceholder: 'Schreiben Sie Ihre Nachricht hier...',
    formSendButton: 'Entwurf im E-Mail-Programm öffnen',
    formHint: 'Dieses Formular speichert keine Daten auf einem Server; es öffnet einen fertigen Entwurf in Ihrem E-Mail-Client.',
    contactCardTitle: 'Direktkontakt',
    businessCardTitle: 'Unternehmen & Partnerschaften',
    businessCardBody: 'Wir freuen uns über geschäftliche Anfragen, Kooperationen, neue Tool-Ideen sowie Fehler- und Sicherheitsmeldungen.',
    directEmailLabel: 'Offizielle E-Mail',
    sisterNoteLabel: 'Teil des digitalen Functivo-Ökosystems.',
  },
  pt: {
    privacy: 'Política de Privacidade',
    terms: 'Termos de Uso',
    about: 'Sobre e Contato',
    lastUpdated: 'Última atualização',
    backToTools: 'Voltar às ferramentas',
    copyEmail: 'Copiar e-mail',
    copiedEmail: 'Copiado',
    openMailApp: 'Enviar e-mail',
    formNameLabel: 'Nome completo',
    formNamePlaceholder: 'Ex.: Mariana Silva',
    formEmailLabel: 'E-mail',
    formEmailPlaceholder: 'nome@exemplo.com',
    formSubjectLabel: 'Assunto',
    formSubjectPlaceholder: 'Dúvida geral / Sugestão / Parceria',
    formMessageLabel: 'Mensagem',
    formMessagePlaceholder: 'Escreva sua mensagem ou sugestão aqui...',
    formSendButton: 'Abrir rascunho no app de e-mail',
    formHint: 'Este formulário não envia nem armazena dados em servidores; ele prepara um e-mail no seu aplicativo.',
    contactCardTitle: 'Contato direto',
    businessCardTitle: 'Empresas e parcerias',
    businessCardBody: 'Recebemos contatos comerciais, parcerias técnicas, sugestões de novas ferramentas e relatos de problemas.',
    directEmailLabel: 'E-mail oficial',
    sisterNoteLabel: 'Parte do ecossistema digital Functivo.',
  },
  hi: {
    privacy: 'गोपनीयता नीति',
    terms: 'उपयोग की शर्तें',
    about: 'हमारे बारे में और संपर्क',
    lastUpdated: 'अंतिम अपडेट',
    backToTools: 'टूल पर वापस जाएं',
    copyEmail: 'ईमेल कॉपी करें',
    copiedEmail: 'कॉपी हो गया',
    openMailApp: 'ईमेल भेजें',
    formNameLabel: 'पूरा नाम',
    formNamePlaceholder: 'जैसे: रोहन शर्मा',
    formEmailLabel: 'ईमेल पता',
    formEmailPlaceholder: 'name@example.com',
    formSubjectLabel: 'विषय',
    formSubjectPlaceholder: 'सामान्य प्रश्न / टूल सुझाव / बिज़नेस साझेदारी',
    formMessageLabel: 'संदेश',
    formMessagePlaceholder: 'अपना संदेश या सुझाव यहाँ लिखें...',
    formSendButton: 'ईमेल ऐप में ड्राफ्ट खोलें',
    formHint: 'यह फ़ॉर्म किसी सर्वर पर डेटा सहेजता नहीं है; यह आपके ईमेल ऐप में तैयार संदेश खोलता है।',
    contactCardTitle: 'सीधा संपर्क',
    businessCardTitle: 'व्यवसाय और साझेदारी',
    businessCardBody: 'व्यावसायिक पूछताछ, तकनीकी सहयोग, नए टूल सुझाव और बग/सुरक्षा रिपोर्ट के लिए हमसे संपर्क करें।',
    directEmailLabel: 'आधिकारिक ईमेल',
    sisterNoteLabel: 'Functivo डिजिटल इकोसिस्टम का हिस्सा।',
  },
  ru: {
    privacy: 'Политика конфиденциальности',
    terms: 'Условия использования',
    about: 'О нас и контакты',
    lastUpdated: 'Обновлено',
    backToTools: 'Назад к инструментам',
    copyEmail: 'Копировать e-mail',
    copiedEmail: 'Скопировано',
    openMailApp: 'Написать письмо',
    formNameLabel: 'Полное имя',
    formNamePlaceholder: 'Например: Иван Петров',
    formEmailLabel: 'Электронная почта',
    formEmailPlaceholder: 'name@example.com',
    formSubjectLabel: 'Тема',
    formSubjectPlaceholder: 'Общий вопрос / Идея инструмента / Партнёрство',
    formMessageLabel: 'Сообщение',
    formMessagePlaceholder: 'Напишите ваш вопрос или предложение...',
    formSendButton: 'Открыть черновик в почтовом приложении',
    formHint: 'Форма не хранит данные на сервере — открывается готовое письмо в вашем почтовом клиенте.',
    contactCardTitle: 'Прямая связь',
    businessCardTitle: 'Бизнес и партнёрство',
    businessCardBody: 'Мы открыты для деловых запросов, технических интеграций, предложений новых инструментов и сообщений об ошибках.',
    directEmailLabel: 'Официальная почта',
    sisterNoteLabel: 'Часть цифровой экосистемы Functivo.',
  },
  zh: {
    privacy: '隐私政策',
    terms: '使用条款',
    about: '关于与联系',
    lastUpdated: '最后更新',
    backToTools: '返回工具列表',
    copyEmail: '复制邮箱',
    copiedEmail: '已复制',
    openMailApp: '发送邮件',
    formNameLabel: '姓名',
    formNamePlaceholder: '例如：张明',
    formEmailLabel: '电子邮箱',
    formEmailPlaceholder: 'name@example.com',
    formSubjectLabel: '主题',
    formSubjectPlaceholder: '一般咨询 / 工具建议 / 商务合作',
    formMessageLabel: '内容',
    formMessagePlaceholder: '请在此输入您的问题或建议...',
    formSendButton: '在邮件应用中打开草稿',
    formHint: '此表单不会向服务器发送或存储任何数据，仅在您的邮件客户端生成草稿。',
    contactCardTitle: '直接联系',
    businessCardTitle: '商务与合作',
    businessCardBody: '欢迎商务合作、技术对接、新工具建议以及问题或安全反馈。',
    directEmailLabel: '官方联系邮箱',
    sisterNoteLabel: '隶属于 Functivo 数字生态系统。',
  },
  ja: {
    privacy: 'プライバシーポリシー',
    terms: '利用規約',
    about: '当サイトについて・お問い合わせ',
    lastUpdated: '最終更新日',
    backToTools: 'ツール一覧に戻る',
    copyEmail: 'メールをコピー',
    copiedEmail: 'コピーしました',
    openMailApp: 'メールを送る',
    formNameLabel: 'お名前',
    formNamePlaceholder: '例：山田 太郎',
    formEmailLabel: 'メールアドレス',
    formEmailPlaceholder: 'name@example.com',
    formSubjectLabel: '件名',
    formSubjectPlaceholder: '一般的なお問い合わせ / ツール要望 / 提携',
    formMessageLabel: 'メッセージ',
    formMessagePlaceholder: 'ご質問やご要望をご記入ください...',
    formSendButton: 'メールアプリで下書きを開く',
    formHint: 'このフォームのデータはサーバーに保存されません。お使いのメールアプリで下書きを作成します。',
    contactCardTitle: '直接のお問い合わせ',
    businessCardTitle: 'ビジネス・提携',
    businessCardBody: '業務提携、技術連携、新ツールのご提案、不具合やセキュリティのご報告を歓迎しています。',
    directEmailLabel: '公式連絡先メール',
    sisterNoteLabel: 'Functivo デジタルエコシステムの一部です。',
  },
  ko: {
    privacy: '개인정보처리방침',
    terms: '이용약관',
    about: '소개 및 문의',
    lastUpdated: '최종 업데이트',
    backToTools: '도구로 돌아가기',
    copyEmail: '이메일 복사',
    copiedEmail: '복사됨',
    openMailApp: '이메일 보내기',
    formNameLabel: '이름',
    formNamePlaceholder: '예: 김민수',
    formEmailLabel: '이메일 주소',
    formEmailPlaceholder: 'name@example.com',
    formSubjectLabel: '제목',
    formSubjectPlaceholder: '일반 문의 / 도구 제안 / 비즈니스 제휴',
    formMessageLabel: '메시지',
    formMessagePlaceholder: '문의 사항이나 의견을 입력해 주세요...',
    formSendButton: '메일 앱에서 초안 열기',
    formHint: '이 양식은 서버에 데이터를 저장하지 않으며 메일 앱에서 바로 초안을 엽니다.',
    contactCardTitle: '직접 연락',
    businessCardTitle: '비즈니스 및 제휴',
    businessCardBody: '제휴 문의, 기술 협력, 새 도구 제안, 버그 및 보안 제보를 환영합니다.',
    directEmailLabel: '공식 이메일',
    sisterNoteLabel: 'Functivo 디지털 생태계의 일부입니다.',
  },
  tr: {
    privacy: 'Gizlilik Politikası',
    terms: 'Kullanım Koşulları',
    about: 'Hakkımızda ve İletişim',
    lastUpdated: 'Son Güncelleme',
    backToTools: 'Araçlara Dön',
    copyEmail: 'E-postayı Kopyala',
    copiedEmail: 'Kopyalandı',
    openMailApp: 'E-posta Gönder',
    formNameLabel: 'Ad Soyad',
    formNamePlaceholder: 'Örn: Ahmet Yılmaz',
    formEmailLabel: 'E-posta Adresi',
    formEmailPlaceholder: 'name@example.com',
    formSubjectLabel: 'Konu',
    formSubjectPlaceholder: 'Genel soru / Araç önerisi / İş ortaklığı',
    formMessageLabel: 'Mesaj',
    formMessagePlaceholder: 'Mesajınızı veya önerinizi buraya yazın...',
    formSendButton: 'E-posta Uygulamasında Taslak Aç',
    formHint: 'Bu form sunucuda veri saklamaz; e-posta istemcinizde hazır bir taslak açar.',
    contactCardTitle: 'Doğrudan İletişim',
    businessCardTitle: 'İş ve Ortaklıklar',
    businessCardBody: 'İş birlikleri, teknik entegrasyonlar, yeni araç önerileri ve hata/güvenlik bildirimlerini bekliyoruz.',
    directEmailLabel: 'Resmi E-posta',
    sisterNoteLabel: 'Functivo dijital ekosisteminin bir parçası.',
  },
  it: {
    privacy: 'Informativa sulla privacy',
    terms: 'Termini di utilizzo',
    about: 'Chi siamo e contatti',
    lastUpdated: 'Ultimo aggiornamento',
    backToTools: 'Torna agli strumenti',
    copyEmail: 'Copia email',
    copiedEmail: 'Copiato',
    openMailApp: 'Invia email',
    formNameLabel: 'Nome e cognome',
    formNamePlaceholder: 'Es.: Marco Rossi',
    formEmailLabel: 'Indirizzo email',
    formEmailPlaceholder: 'nome@esempio.com',
    formSubjectLabel: 'Oggetto',
    formSubjectPlaceholder: 'Richiesta generale / Suggerimento / Partnership',
    formMessageLabel: 'Messaggio',
    formMessagePlaceholder: 'Scrivi qui il tuo messaggio o suggerimento...',
    formSendButton: 'Apri bozza nell’app email',
    formHint: 'Questo modulo non salva dati sui server: apre una bozza pronta nel tuo client email.',
    contactCardTitle: 'Contatto diretto',
    businessCardTitle: 'Collaborazioni e partnership',
    businessCardBody: 'Siamo aperti a partnership commerciali, integrazioni tecniche, nuove idee di strumenti e segnalazioni di bug o sicurezza.',
    directEmailLabel: 'Email ufficiale',
    sisterNoteLabel: 'Parte dell’ecosistema digitale Functivo.',
  },
  bn: {
    privacy: 'গোপনীয়তা নীতি',
    terms: 'ব্যবহারের শর্তাবলি',
    about: 'আমাদের সম্পর্কে ও যোগাযোগ',
    lastUpdated: 'সর্বশেষ হালনাগাদ',
    backToTools: 'টুল তালিকায় ফিরুন',
    copyEmail: 'ইমেইল কপি করুন',
    copiedEmail: 'কপি হয়েছে',
    openMailApp: 'ইমেইল পাঠান',
    formNameLabel: 'পূর্ণ নাম',
    formNamePlaceholder: 'যেমন: রাহিম আহমেদ',
    formEmailLabel: 'ইমেইল ঠিকানা',
    formEmailPlaceholder: 'name@example.com',
    formSubjectLabel: 'বিষয়',
    formSubjectPlaceholder: 'সাধারণ প্রশ্ন / টুল পরামর্শ / পার্টনারশিপ',
    formMessageLabel: 'বার্তা',
    formMessagePlaceholder: 'আপনার বার্তা বা পরামর্শ এখানে লিখুন...',
    formSendButton: 'ইমেইল অ্যাপে খসড়া খুলুন',
    formHint: 'এই ফর্মটি কোনো সার্ভারে ডেটা সংরক্ষণ করে না; এটি আপনার ইমেইল অ্যাপে প্রস্তুত খসড়া খুলে দেয়।',
    contactCardTitle: 'সরাসরি যোগাযোগ',
    businessCardTitle: 'ব্যবসা ও পার্টনারশিপ',
    businessCardBody: 'ব্যবসায়িক সহযোগিতা, কারিগরি সংযুক্তি, নতুন টুল পরামর্শ এবং নিরাপত্তা বা ত্রুটি প্রতিবেদনকে আমরা স্বাগত জানাই।',
    directEmailLabel: 'অফিশিয়াল ইমেইল',
    sisterNoteLabel: 'Functivo ডিজিটাল ইকোসিস্টেমের একটি অংশ।',
  },
  id: {
    privacy: 'Kebijakan Privasi',
    terms: 'Ketentuan Penggunaan',
    about: 'Tentang & Kontak',
    lastUpdated: 'Terakhir diperbarui',
    backToTools: 'Kembali ke Alat',
    copyEmail: 'Salin Email',
    copiedEmail: 'Tersalin',
    openMailApp: 'Kirim Email',
    formNameLabel: 'Nama Lengkap',
    formNamePlaceholder: 'Contoh: Budi Santoso',
    formEmailLabel: 'Alamat Email',
    formEmailPlaceholder: 'nama@contoh.com',
    formSubjectLabel: 'Subjek',
    formSubjectPlaceholder: 'Pertanyaan umum / Saran alat / Kemitraan',
    formMessageLabel: 'Pesan',
    formMessagePlaceholder: 'Tulis pesan atau saran Anda di sini...',
    formSendButton: 'Buka Draf di Aplikasi Email',
    formHint: 'Formulir ini tidak menyimpan data di server; ia membuka draf siap kirim di aplikasi email Anda.',
    contactCardTitle: 'Kontak Langsung',
    businessCardTitle: 'Bisnis & Kemitraan',
    businessCardBody: 'Kami terbuka untuk kerja sama bisnis, integrasi teknis, saran alat baru, serta laporan bug atau keamanan.',
    directEmailLabel: 'Email Resmi',
    sisterNoteLabel: 'Bagian dari ekosistem digital Functivo.',
  },
};

export const PRIVACY_POLICY_CONTENT: Record<Language, LegalPageContent> = {
  ar: {
    metaTitle: 'سياسة الخصوصية | Image Solutions – حلول الصور',
    metaDescription: 'تعرف على سياسة الخصوصية في Image Solutions – حلول الصور: معالجة محلية 100% داخل متصفحك لأغلب الأدوات (109 من أصل 112 أداة)، وتوضيح شفاف للأدوات السحابية وملفات الارتباط.',
    eyebrow: 'الخصوصية والأمان',
    title: 'سياسة الخصوصية',
    lead: 'صُممت منصة Image Solutions – حلول الصور وفق مبدأ الخصوصية أولاً. نلتزم بالوضوح الكامل حول مكان معالجة ملفاتك، وكيفية عمل الأدوات السحابية القليلة، واستخدام التخزين المحلي وملفات تعريف الارتباط.',
    calloutTitle: 'ملفاتك تبقى على جهازك في الأدوات المحلية',
    calloutBody: 'من أصل 112 أداة نشطة في المنصة، تعمل 109 أداة محلياً بالكامل داخل متصفحك (Client-Side) دون رفع أو تخزين أي صورة أو ملف PDF أو مستند أو نص على خوادمنا، بينما تستخدم 3 أدوات محددة معالجة خادمية موضحة صراحةً أدناه.',
    sections: [
      {
        heading: '1. المعالجة المحلية داخل المتصفح (Client-Side)',
        paragraphs: [
          'عند استخدام أدوات تحرير الصور، الضغط، تغيير الحجم، القص، تحويل الصيغ، أدوات PDF، Excel، النصوص، والألوان والتصميم، تتم جميع العمليات حسابياً داخل ذاكرة متصفحك عبر تقنيات الويب القياسية.',
          'لا يتم إرسال ملفاتك أو محتواها إلى أي خادم خارجي، ولا نطلع عليها أو نحتفظ بنسخة منها، وتُحذف من الذاكرة بمجرد إغلاق الصفحة أو إعادة تحميلها.',
        ],
      },
      {
        heading: '2. الأدوات السحابية والمساعدة بالخادم (3 أدوات فقط)',
        paragraphs: [
          'لأسباب تقنية بحتة، تعتمد 3 أدوات فقط من أصل 112 على الاتصال بالخادم، ويظهر عليها إشعار واضح داخل صفحتها قبل الاستخدام:',
        ],
        bullets: [
          'أداة توليد الصور بالذكاء الاصطناعي (AI Image Generator): يُرسل النص الوصفي (Prompt) عبر خادم معزول لتوليد الصورة وإرجاعها لك دون تخزين دائم لطلباتك أو صورك.',
          'أداة تحويل الصورة إلى رابط (Image to Link): تُخزَّن الصورة مؤقتاً لتوفير رابط مشاركة مباشر تنتهي صلاحيته تلقائياً وفق المدة المحددة.',
          'أداة فحص توفير صور المواقع (Website Image Savings): يقرأ الخادم رابط الصفحة العام لتحليل أحجام الصور واقتراح التحسينات دون الاحتفاظ بملفاتك الشخصية.',
        ],
      },
      {
        heading: '3. التخزين المحلي وملفات تعريف الارتباط (Cookies)',
        paragraphs: [
          'نستخدم مساحة التخزين المحلية في المتصفح (localStorage) فقط لحفظ تفضيلاتك الشخصية على جهازك مثل اللغة المختارة، المظهر الداكن أو الفاتح، قائمة الأدوات المفضلة، والأدوات المستخدمة مؤخراً.',
          'في حال تفعيل إعلانات Google AdSense مستقبلاً، قد تستخدم Google وشركاؤها ملفات تعريف الارتباط (Cookies) لعرض إعلانات ملائمة بناءً على زياراتك للمواقع. يمكنك التحكم في تفضيلات الإعلانات أو تعطيلها من إعدادات حساب Google أو إعدادات المتصفح. وحالياً، الإعلانات معطلة بالكامل ولا يتم تحميل أي سكريبت إعلاني.',
        ],
      },
      {
        heading: '4. الروابط الخارجية والمنصات الشقيقة',
        paragraphs: [
          'قد يحتوي الموقع على روابط لمنصات شقيقة (مثل منظومة Functivo) أو مواقع خارجية. لا نتحكم في ممارسات الخصوصية الخاصة بتلك المواقع وننصح بمراجعة سياساتها عند زيارتها.',
        ],
      },
      {
        heading: '5. حقوقك والتواصل بشأن الخصوصية',
        paragraphs: [
          `يمكنك مسح تفضيلاتك المخزنة محلياً في أي وقت من إعدادات المتصفح. لأي استفسار يتعلق بالخصوصية أو البيانات، يرجى التواصل معنا عبر البريد الإلكتروني: ${CONTACT_EMAIL}.`,
        ],
      },
    ],
  },
  en: {
    metaTitle: 'Privacy Policy | Image Solutions',
    metaDescription: 'Learn how Image Solutions protects your privacy: 109 of 112 active tools run 100% locally in your browser with zero uploads, plus full transparency on the 3 server-assisted tools and cookies.',
    eyebrow: 'Privacy & Security',
    title: 'Privacy Policy',
    lead: 'Image Solutions is built on a privacy-first architecture. We provide complete transparency about where your files are processed, how our few server-assisted tools work, and how cookies and local storage are handled.',
    calloutTitle: 'Your Files Stay on Your Device',
    calloutBody: 'Out of 112 active tools on the platform, 109 tools run 100% locally inside your browser (client-side) without uploading or storing your files on any server. The remaining 3 server-assisted tools are explicitly labeled inside their pages and explained below.',
    sections: [
      {
        heading: '1. Local Client-Side Processing',
        paragraphs: [
          'When you use our image editors, compressors, resizers, converters, PDF, Excel, text, and color design tools, all file processing runs directly inside your browser memory using standard web APIs.',
          'Your files never leave your device, we cannot view or retain copies of them, and working data is discarded automatically when you close or refresh the tab.',
        ],
      },
      {
        heading: '2. Server-Assisted Tools (3 Tools Only)',
        paragraphs: [
          'For technical reasons, only 3 of our 112 tools interact with a backend server, and each displays a clear cloud-processing notice on its page before use:',
        ],
        bullets: [
          'AI Image Generator: Your text prompt is sent through a stateless server route solely to generate and return the requested image without permanent storage.',
          'Image to Link: Uploaded images are stored temporarily solely to provide a shareable direct link that expires automatically.',
          'Website Image Savings: The server fetches public page metadata from the URL you enter to estimate image savings without storing personal files.',
        ],
      },
      {
        heading: '3. Cookies & Browser Local Storage',
        paragraphs: [
          'We use browser localStorage strictly on your device to remember interface preferences such as selected language, light/dark theme, favorite tools, and recently used tools.',
          'If Google AdSense is enabled in the future, Google and third-party vendors may use cookies to serve ads based on prior visits. You will be able to manage or opt out via Google Ads Settings or your browser controls. Currently, ads are disabled by default and zero ad scripts are loaded.',
        ],
      },
      {
        heading: '4. External Links & Sister Platforms',
        paragraphs: [
          'Our footer may link to sister platforms (such as the Functivo ecosystem) or external sites. We are not responsible for the privacy practices of external websites and encourage reviewing their policies.',
        ],
      },
      {
        heading: '5. Contact & Privacy Questions',
        paragraphs: [
          `You may clear locally stored preferences at any time via your browser settings. For privacy inquiries, please contact us at ${CONTACT_EMAIL}.`,
        ],
      },
    ],
  },
  es: {
    metaTitle: 'Política de privacidad | Image Solutions',
    metaDescription: 'Descubre cómo Image Solutions protege tus archivos: 109 de 112 herramientas funcionan 100% localmente en tu navegador y explicamos con transparencia las 3 herramientas en servidor y las cookies.',
    eyebrow: 'Privacidad y Seguridad',
    title: 'Política de privacidad',
    lead: 'Image Solutions está diseñado con un enfoque de privacidad primero. Explicamos con claridad dónde se procesan tus archivos, cómo funcionan las herramientas en servidor y el uso de cookies.',
    calloutTitle: 'Tus archivos permanecen en tu dispositivo',
    calloutBody: 'De las 112 herramientas activas, 109 se ejecutan 100% de forma local en tu navegador (client-side) sin subir ni almacenar tus archivos en servidores. Las 3 herramientas con asistencia de servidor están claramente señaladas.',
    sections: [
      {
        heading: '1. Procesamiento local en el navegador',
        paragraphs: [
          'Las herramientas de imagen, PDF, Excel, texto, archivos y color procesan los datos directamente en la memoria de tu navegador sin enviar archivos a servidores externos.',
        ],
      },
      {
        heading: '2. Herramientas con servidor (solo 3)',
        paragraphs: ['Únicamente 3 herramientas requieren conexión al servidor y muestran un aviso visible antes de usarse:'],
        bullets: [
          'Generador de imágenes IA: procesa tu prompt en un servidor sin estado y sin almacenamiento permanente.',
          'Imagen a enlace: almacena la imagen temporalmente para generar un enlace directo con vencimiento automático.',
          'Ahorro de imágenes web: analiza URLs públicas para estimar el peso optimizable.',
        ],
      },
      {
        heading: '3. Cookies y almacenamiento local',
        paragraphs: [
          'Usamos localStorage únicamente para recordar tu idioma, tema claro/oscuro, favoritos y herramientas recientes.',
          'Si en el futuro se activa Google AdSense, Google podrá usar cookies para mostrar anuncios; actualmente los anuncios están desactivados por completo y no se carga ningún script publicitario.',
        ],
      },
      {
        heading: '4. Contacto',
        paragraphs: [`Para consultas sobre privacidad, escríbenos a ${CONTACT_EMAIL}.`],
      },
    ],
  },
  fr: {
    metaTitle: 'Politique de confidentialité | Image Solutions',
    metaDescription: 'Découvrez la politique de confidentialité d’Image Solutions : 109 outils sur 112 fonctionnent 100% localement dans votre navigateur.',
    eyebrow: 'Confidentialité & Sécurité',
    title: 'Politique de confidentialité',
    lead: 'Image Solutions repose sur le principe de confidentialité dès la conception. Nous détaillons clairement le traitement local, les 3 outils serveur et la gestion des cookies.',
    calloutTitle: 'Vos fichiers restent sur votre appareil',
    calloutBody: 'Sur 112 outils actifs, 109 fonctionnent à 100% localement dans votre navigateur sans téléversement ni stockage serveur. Les 3 outils utilisant un serveur sont clairement identifiés.',
    sections: [
      {
        heading: '1. Traitement local (Client-Side)',
        paragraphs: [
          'Nos outils image, PDF, Excel, texte, fichiers et couleur s’exécutent directement dans la mémoire de votre navigateur sans envoyer vos documents vers un serveur.',
        ],
      },
      {
        heading: '2. Outils assistés par serveur (3 uniquement)',
        paragraphs: ['Seulement 3 outils font appel au serveur et affichent une notification claire avant utilisation :'],
        bullets: [
          'Générateur d’images IA : traite votre prompt via un serveur sans état sans conservation permanente.',
          'Image vers lien : héberge temporairement l’image pour générer un lien à expiration automatique.',
          'Économies d’images web : analyse une URL publique sans stocker de fichiers personnels.',
        ],
      },
      {
        heading: '3. Cookies et stockage local',
        paragraphs: [
          'Nous utilisons localStorage uniquement pour sauvegarder vos préférences (langue, thème, favoris, historique récent).',
          'Si Google AdSense est activé ultérieurement, des cookies publicitaires pourront être utilisés. Actuellement, les publicités sont totalement désactivées.',
        ],
      },
      {
        heading: '4. Contact',
        paragraphs: [`Pour toute question relative à la confidentialité, contactez-nous à ${CONTACT_EMAIL}.`],
      },
    ],
  },
  de: {
    metaTitle: 'Datenschutzerklärung | Image Solutions',
    metaDescription: 'Erfahren Sie, wie Image Solutions Ihre Daten schützt: 109 von 112 Tools laufen 100% lokal im Browser ohne Datei-Upload.',
    eyebrow: 'Datenschutz & Sicherheit',
    title: 'Datenschutzerklärung',
    lead: 'Image Solutions verfolgt einen konsequenten Privacy-First-Ansatz. Hier erklären wir transparent die lokale Verarbeitung, die 3 servergestützten Tools und den Umgang mit Cookies.',
    calloutTitle: 'Ihre Dateien bleiben auf Ihrem Gerät',
    calloutBody: 'Von 112 aktiven Tools laufen 109 vollständig lokal in Ihrem Browser (Client-Side) ohne Upload oder Speicherung auf Servern. Nur 3 Tools nutzen eine klar gekennzeichnete Server-Unterstützung.',
    sections: [
      {
        heading: '1. Lokale Browser-Verarbeitung',
        paragraphs: [
          'Bild-, PDF-, Excel-, Text-, Datei- und Farb-Tools verarbeiten Ihre Dateien direkt im Arbeitsspeicher Ihres Browsers, ohne dass sie Ihr Gerät verlassen.',
        ],
      },
      {
        heading: '2. Servergestützte Tools (nur 3)',
        paragraphs: ['Lediglich 3 Tools nutzen einen Server und zeigen vorab einen deutlichen Hinweis:'],
        bullets: [
          'KI-Bildgenerator: verarbeitet Text-Prompts zustandslos ohne dauerhafte Speicherung.',
          'Bild-zu-Link: speichert Bilder nur vorübergehend bis zum automatischen Ablauf.',
          'Website-Bildersparnis: analysiert öffentliche URLs zur Optimierungsschätzung.',
        ],
      },
      {
        heading: '3. Cookies und lokaler Speicher',
        paragraphs: [
          'Wir nutzen localStorage ausschließlich für Sprache, Hell-/Dunkelmodus, Favoriten und zuletzt genutzte Tools.',
          'Falls Google AdSense künftig aktiviert wird, können Cookies zur Anzeigenauslieferung eingesetzt werden. Derzeit sind Anzeigen vollständig deaktiviert.',
        ],
      },
      {
        heading: '4. Kontakt',
        paragraphs: [`Bei Datenschutzfragen erreichen Sie uns unter ${CONTACT_EMAIL}.`],
      },
    ],
  },
  pt: {
    metaTitle: 'Política de Privacidade | Image Solutions',
    metaDescription: 'Entenda como a Image Solutions protege sua privacidade: 109 de 112 ferramentas funcionam 100% localmente no navegador.',
    eyebrow: 'Privacidade e Segurança',
    title: 'Política de Privacidade',
    lead: 'A Image Solutions prioriza a privacidade desde o início. Explicamos de forma transparente onde seus arquivos são processados, o uso das 3 ferramentas de servidor e cookies.',
    calloutTitle: 'Seus arquivos permanecem no seu dispositivo',
    calloutBody: 'Das 112 ferramentas ativas, 109 operam 100% localmente no navegador (client-side), sem enviar ou armazenar arquivos em servidores. As 3 ferramentas com servidor são claramente sinalizadas.',
    sections: [
      {
        heading: '1. Processamento local no navegador',
        paragraphs: [
          'As ferramentas de imagem, PDF, Excel, texto, arquivos e cores processam os dados diretamente na memória do navegador sem envio para servidores externos.',
        ],
      },
      {
        heading: '2. Ferramentas com servidor (apenas 3)',
        paragraphs: ['Somente 3 ferramentas utilizam servidor e exibem um aviso explícito em suas páginas:'],
        bullets: [
          'Gerador de imagens IA: processa prompts em servidor sem estado e sem retenção permanente.',
          'Imagem para link: armazena temporariamente para oferecer link direto com expiração automática.',
          'Economia de imagens web: analisa URLs públicas sem guardar arquivos pessoais.',
        ],
      },
      {
        heading: '3. Cookies e armazenamento local',
        paragraphs: [
          'Usamos localStorage apenas para salvar idioma, tema claro/escuro, favoritos e histórico recente.',
          'Se o Google AdSense for ativado futuramente, cookies poderão ser usados para exibir anúncios. Atualmente os anúncios estão totalmente desativados.',
        ],
      },
      {
        heading: '4. Contato',
        paragraphs: [`Para dúvidas sobre privacidade, fale conosco em ${CONTACT_EMAIL}.`],
      },
    ],
  },
  hi: {
    metaTitle: 'गोपनीयता नीति | Image Solutions',
    metaDescription: 'जानें कि Image Solutions आपकी गोपनीयता की रक्षा कैसे करता है: 112 में से 109 टूल 100% आपके ब्राउज़र में लोकल रूप से चलते हैं।',
    eyebrow: 'गोपनीयता और सुरक्षा',
    title: 'गोपनीयता नीति',
    lead: 'Image Solutions गोपनीयता-प्रथम सिद्धांत पर बनाया गया है। यहाँ हम स्पष्ट करते हैं कि आपकी फ़ाइलें कहाँ प्रोसेस होती हैं, क्लाउड टूल कैसे काम करते हैं और कुकीज़ का उपयोग कैसे होता है।',
    calloutTitle: 'आपकी फ़ाइलें आपके डिवाइस पर ही रहती हैं',
    calloutBody: '112 सक्रिय टूल में से 109 टूल 100% आपके ब्राउज़र में लोकल रूप से (Client-Side) चलते हैं और कोई भी फ़ाइल सर्वर पर अपलोड या सेव नहीं होती। केवल 3 सर्वर-सहायता प्राप्त टूल अपने पेज पर स्पष्ट सूचना दिखाते हैं।',
    sections: [
      {
        heading: '1. लोकल ब्राउज़र प्रोसेसिंग',
        paragraphs: [
          'इमेज, PDF, Excel, टेक्स्ट, फ़ाइल और कलर टूल सीधे आपके ब्राउज़र की मेमोरी में प्रोसेस होते हैं और आपका डेटा डिवाइस से बाहर नहीं जाता।',
        ],
      },
      {
        heading: '2. सर्वर-सहायता प्राप्त टूल (केवल 3)',
        paragraphs: ['तकनीकी कारणों से केवल 3 टूल सर्वर से जुड़ते हैं और उपयोग से पहले स्पष्ट सूचना दिखाते हैं:'],
        bullets: [
          'AI इमेज जनरेटर: आपका प्रॉम्प्ट स्टेटलेस सर्वर के माध्यम से इमेज बनाने के लिए उपयोग होता है और स्थायी रूप से सेव नहीं किया जाता।',
          'Image to Link: सीधे शेयर करने योग्य लिंक के लिए अस्थायी रूप से संग्रहीत होता है और समय समाप्त होने पर हट जाता है।',
          'Website Image Savings: सार्वजनिक URL की इमेज बचत का विश्लेषण करता है।',
        ],
      },
      {
        heading: '3. कुकीज़ और लोकल स्टोरेज',
        paragraphs: [
          'हम localStorage का उपयोग केवल आपकी भाषा, लाइट/डार्क थीम, पसंदीदा और हाल के टूल सहेजने के लिए करते हैं।',
          'भविष्य में Google AdSense सक्रिय होने पर कुकीज़ का उपयोग हो सकता है। वर्तमान में विज्ञापन पूरी तरह बंद हैं।',
        ],
      },
      {
        heading: '4. संपर्क',
        paragraphs: [`गोपनीयता से जुड़े प्रश्नों के लिए हमें ${CONTACT_EMAIL} पर ईमेल करें।`],
      },
    ],
  },
  ru: {
    metaTitle: 'Политика конфиденциальности | Image Solutions',
    metaDescription: 'Как Image Solutions защищает ваши данные: 109 из 112 инструментов работают на 100% локально в браузере без загрузки файлов.',
    eyebrow: 'Конфиденциальность и безопасность',
    title: 'Политика конфиденциальности',
    lead: 'Image Solutions создан по принципу «приватность прежде всего». Мы прозрачно объясняем, где обрабатываются файлы, как работают 3 серверных инструмента и как используются cookies.',
    calloutTitle: 'Ваши файлы остаются на вашем устройстве',
    calloutBody: 'Из 112 активных инструментов 109 работают на 100% локально в браузере (client-side) без загрузки и хранения файлов. Оставшиеся 3 серверных инструмента явно отмечены на своих страницах.',
    sections: [
      {
        heading: '1. Локальная обработка в браузере',
        paragraphs: ['Инструменты для изображений, PDF, Excel, текста, файлов и цвета обрабатывают данные прямо в памяти вашего браузера без отправки на внешние серверы.'],
      },
      {
        heading: '2. Серверные инструменты (только 3)',
        paragraphs: ['Только 3 инструмента используют сервер и показывают понятное уведомление перед работой:'],
        bullets: [
          'ИИ-генератор изображений: обрабатывает ваш запрос без постоянного хранения.',
          'Изображение в ссылку: временно хранит файл для создания ссылки с автоистечением.',
          'Экономия изображений сайта: анализирует публичный URL для оценки оптимизации.',
        ],
      },
      {
        heading: '3. Cookies и локальное хранилище',
        paragraphs: [
          'Мы используем localStorage только для сохранения языка, темы, избранного и недавних инструментов.',
          'Если Google AdSense будет включён в будущем, могут использоваться рекламные cookies. Сейчас реклама полностью отключена.',
        ],
      },
      {
        heading: '4. Контакты',
        paragraphs: [`По вопросам конфиденциальности пишите на ${CONTACT_EMAIL}.`],
      },
    ],
  },
  zh: {
    metaTitle: '隐私政策 | Image Solutions',
    metaDescription: '了解 Image Solutions 如何保护您的隐私：112 个活跃工具中有 109 个 100% 在您的浏览器本地运行。',
    eyebrow: '隐私与安全',
    title: '隐私政策',
    lead: 'Image Solutions 坚持隐私优先原则，透明说明文件处理方式、3 个服务器端辅助工具以及 Cookie 和本地存储的使用。',
    calloutTitle: '您的文件始终留在您的设备上',
    calloutBody: '在 112 个活跃工具中，有 109 个在浏览器本地运行，无需上传或保存文件。其余 3 个需服务器协助的工具会在页面上明确标注。',
    sections: [
      {
        heading: '1. 浏览器本地处理',
        paragraphs: ['图片、PDF、Excel、文本、文件与色彩设计工具均在您的浏览器内存中完成处理，文件不会离开设备。'],
      },
      {
        heading: '2. 服务器辅助工具（仅 3 个）',
        paragraphs: ['仅以下 3 个工具需要与服务器通信，并会在使用前明确提示：'],
        bullets: [
          'AI 图像生成器：通过无状态服务处理提示词，不永久保存请求或图片。',
          '图片转链接：仅临时保存以便生成自动过期的分享链接。',
          '网站图片优化检测：读取公开网页 URL 以估算图片压缩潜力。',
        ],
      },
      {
        heading: '3. Cookie 与本地存储',
        paragraphs: [
          'localStorage 仅用于记住语言、深浅主题、收藏夹和最近使用的工具。',
          '若未来启用 Google AdSense，可能会使用广告 Cookie；目前广告完全关闭且不加载广告脚本。',
        ],
      },
      {
        heading: '4. 联系方式',
        paragraphs: [`如有隐私相关疑问，请联系 ${CONTACT_EMAIL}。`],
      },
    ],
  },
  ja: {
    metaTitle: 'プライバシーポリシー | Image Solutions',
    metaDescription: 'Image Solutions のプライバシー保護方針：112ツールのうち109ツールがブラウザ内で100%ローカル動作します。',
    eyebrow: 'プライバシーとセキュリティ',
    title: 'プライバシーポリシー',
    lead: 'Image Solutions はプライバシー最優先で設計されています。ファイル処理の場所、3つのサーバー補助ツール、Cookie の扱いについて透明にご説明します。',
    calloutTitle: 'ファイルはお使いの端末内に留まります',
    calloutBody: '112個のアクティブツールのうち109ツールはブラウザ内で100%ローカル処理され、サーバーへのアップロードは一切ありません。残りの3ツールにはページ上に明示的な案内が表示されます。',
    sections: [
      {
        heading: '1. ブラウザ内ローカル処理',
        paragraphs: ['画像・PDF・Excel・テキスト・ファイル・カラー設計の各ツールは端末のメモリ内で直接処理されます。'],
      },
      {
        heading: '2. サーバー補助ツール（3つのみ）',
        paragraphs: ['以下の3ツールのみサーバーと通信します：'],
        bullets: [
          'AI画像生成：プロンプトをステートレスに処理し、恒久保存しません。',
          '画像をリンクに変換：自動失効する共有リンクのため一時保存します。',
          'Webサイト画像節約診断：公開URLの画像サイズを解析します。',
        ],
      },
      {
        heading: '3. Cookie とローカルストレージ',
        paragraphs: [
          'localStorage は言語、テーマ、お気に入り、最近使ったツールの保存にのみ使用します。',
          '将来 Google AdSense を有効化した場合に Cookie が利用される可能性があります。現在は広告を完全に無効化しています。',
        ],
      },
      {
        heading: '4. お問い合わせ',
        paragraphs: [`プライバシーに関するご質問は ${CONTACT_EMAIL} までご連絡ください。`],
      },
    ],
  },
  ko: {
    metaTitle: '개인정보처리방침 | Image Solutions',
    metaDescription: 'Image Solutions 개인정보 보호 안내: 112개 활성 도구 중 109개가 브라우저에서 100% 로컬로 실행됩니다.',
    eyebrow: '개인정보 및 보안',
    title: '개인정보처리방침',
    lead: 'Image Solutions는 개인정보 우선 원칙으로 설계되었습니다. 파일 처리 위치, 서버 지원 도구 3종, 쿠키 및 로컬 저장소 사용 내역을 투명하게 안내합니다.',
    calloutTitle: '파일은 사용자의 기기 안에만 유지됩니다',
    calloutBody: '112개 활성 도구 중 109개는 서버 업로드 없이 브라우저 내에서 100% 로컬로 처리됩니다. 나머지 3개 서버 지원 도구는 페이지에 명확히 표시됩니다.',
    sections: [
      {
        heading: '1. 브라우저 로컬 처리',
        paragraphs: ['이미지, PDF, Excel, 텍스트, 파일, 컬러 도구는 기기 메모리에서 직접 처리되어 외부로 전송되지 않습니다.'],
      },
      {
        heading: '2. 서버 지원 도구 (3개 전용)',
        paragraphs: ['기술적 사유로 아래 3개 도구만 서버와 통신합니다:'],
        bullets: [
          'AI 이미지 생성기: 프롬프트를 무상태 서버로 처리하며 영구 저장하지 않습니다.',
          '이미지를 링크로 변환: 자동 만료되는 공유 링크 제공을 위해 임시 보관합니다.',
          '웹사이트 이미지 절감 분석: 공개 URL의 이미지 용량을 분석합니다.',
        ],
      },
      {
        heading: '3. 쿠키 및 로컬 스토리지',
        paragraphs: [
          'localStorage는 언어, 테마, 즐겨찾기, 최근 사용 도구 저장에만 사용됩니다.',
          '향후 Google AdSense가 활성화되면 광고 쿠키가 사용될 수 있습니다. 현재는 광고가 완전히 비활성화되어 있습니다.',
        ],
      },
      {
        heading: '4. 문의',
        paragraphs: [`개인정보 관련 문의는 ${CONTACT_EMAIL}으로 연락해 주세요.`],
      },
    ],
  },
  tr: {
    metaTitle: 'Gizlilik Politikası | Image Solutions',
    metaDescription: 'Image Solutions gizlilik politikası: 112 aktif aracın 109 tanesi tarayıcınızda %100 yerel olarak çalışır.',
    eyebrow: 'Gizlilik ve Güvenlik',
    title: 'Gizlilik Politikası',
    lead: 'Image Solutions gizlilik odaklı bir mimariyle tasarlanmıştır. Dosyalarınızın nerede işlendiğini, 3 sunucu destekli aracı ve çerez kullanımını şeffafça açıklıyoruz.',
    calloutTitle: 'Dosyalarınız cihazınızda kalır',
    calloutBody: '112 aktif aracın 109’sı hiçbir yükleme yapmadan tarayıcınızda %100 yerel olarak çalışır. Diğer 3 sunucu destekli araç kendi sayfalarında açıkça belirtilir.',
    sections: [
      {
        heading: '1. Yerel Tarayıcı İşlemesi',
        paragraphs: ['Görsel, PDF, Excel, metin, dosya ve renk araçları dosyalarınızı cihazınızdan çıkmadan doğrudan tarayıcı belleğinde işler.'],
      },
      {
        heading: '2. Sunucu Destekli Araçlar (Yalnızca 3)',
        paragraphs: ['Yalnızca aşağıdaki 3 araç teknik nedenlerle sunucu bağlantısı kullanır:'],
        bullets: [
          'Yapay Zeka Görsel Üretici: isteminizi kalıcı depolama olmadan işler.',
          'Görselden Bağlantıya: süresi otomatik dolan paylaşım bağlantısı için geçici saklama yapar.',
          'Web Sitesi Görsel Tasarrufu: herkese açık URL’leri analiz eder.',
        ],
      },
      {
        heading: '3. Çerezler ve Yerel Depolama',
        paragraphs: [
          'localStorage yalnızca dil, tema, favoriler ve son kullanılan araç tercihlerinizi hatırlamak için kullanılır.',
          'İleride Google AdSense etkinleştirilirse çerezler kullanılabilir; şu anda reklamlar tamamen devre dışıdır.',
        ],
      },
      {
        heading: '4. İletişim',
        paragraphs: [`Gizlilikle ilgili sorularınız için ${CONTACT_EMAIL} adresinden bize ulaşabilirsiniz.`],
      },
    ],
  },
  it: {
    metaTitle: 'Informativa sulla privacy | Image Solutions',
    metaDescription: 'Scopri come Image Solutions protegge i tuoi dati con elaborazione locale al 100% nel browser per 109 strumenti su 112.',
    eyebrow: 'Privacy e sicurezza',
    title: 'Informativa sulla privacy',
    lead: 'La tua privacy è la nostra priorità. Quasi tutti gli strumenti di Image Solutions elaborano i file direttamente nel browser senza mai caricarli su server esterni.',
    sections: [
      {
        heading: '1. Elaborazione locale al 100% (109 strumenti)',
        paragraphs: [
          '109 dei 112 strumenti attivi (immagini, PDF, Excel, testo, file e colori) vengono eseguiti interamente sul tuo dispositivo. I tuoi file non lasciano mai il browser.',
        ],
      },
      {
        heading: '2. Eccezioni assistite dal server (3 strumenti)',
        paragraphs: [
          'Solo 3 strumenti chiaramente segnalati utilizzano il server: Generatore di immagini IA, Immagine in link e Salvaimmagini da sito web.',
        ],
        bullets: [
          'Generatore di immagini IA: invia il prompt testuale per generare l’immagine richiesta.',
          'Immagine in link: archiviazione temporanea con scadenza automatica per la condivisione.',
          'Salvaimmagini da sito web: analizza URL pubblici per estrarre le immagini.',
        ],
      },
      {
        heading: '3. Cookie e archiviazione locale',
        paragraphs: [
          'localStorage viene usato esclusivamente per ricordare lingua, tema, preferiti e strumenti recenti.',
          'Se in futuro verrà attivato Google AdSense potranno essere usati cookie pubblicitari; al momento gli annunci sono completamente disattivati.',
        ],
      },
      {
        heading: '4. Contatti',
        paragraphs: [`Per qualsiasi domanda sulla privacy puoi scriverci a ${CONTACT_EMAIL}.`],
      },
    ],
  },
  bn: {
    metaTitle: 'গোপনীয়তা নীতি | Image Solutions',
    metaDescription: 'জানুন কীভাবে Image Solutions ১১২টি টুলের মধ্যে ১০৯টির জন্য ব্রাউজারে ১০০% লোকাল প্রসেসিংয়ের মাধ্যমে আপনার ডেটা সুরক্ষিত রাখে।',
    eyebrow: 'গোপনীয়তা ও নিরাপত্তা',
    title: 'গোপনীয়তা নীতি',
    lead: 'আপনার গোপনীয়তা আমাদের সর্বোচ্চ অগ্রাধিকার। Image Solutions-এর অধিকাংশ টুল কোনো সার্ভারে ফাইল আপলোড ছাড়াই সরাসরি আপনার ব্রাউজারে কাজ করে।',
    sections: [
      {
        heading: '১. ১০০% লোকাল প্রসেসিং (১০৯টি টুল)',
        paragraphs: [
          '১১২টি সক্রিয় টুলের মধ্যে ১০৯টি (ছবি, PDF, Excel, টেক্সট, ফাইল ও রঙ) সম্পূর্ণ আপনার ডিভাইসে প্রসেস হয়। আপনার ফাইল কখনোই আপনার ব্রাউজার ছেড়ে যায় না।',
        ],
      },
      {
        heading: '২. সার্ভার-সহায়তাযুক্ত ব্যতিক্রম (৩টি টুল)',
        paragraphs: [
          'কেবল ৩টি স্পষ্টভাবে চিহ্নিত টুল সার্ভার ব্যবহার করে: AI ইমেজ জেনারেটর, ইমেজ থেকে লিংক এবং ওয়েবসাইট ইমেজ সেভার।',
        ],
        bullets: [
          'AI ইমেজ জেনারেটর: ছবি তৈরির জন্য শুধু আপনার প্রম্পট প্রেরণ করে।',
          'ইমেজ থেকে লিংক: শেয়ারযোগ্য লিংকের জন্য সাময়িকভাবে ফাইল সংরক্ষণ করে যা স্বয়ংক্রিয়ভাবে মুছে যায়।',
          'ওয়েবসাইট ইমেজ সেভার: ছবি খুঁজে বের করতে পাবলিক URL বিশ্লেষণ করে।',
        ],
      },
      {
        heading: '৩. কুকিজ ও লোকাল স্টোরেজ',
        paragraphs: [
          'কেবল আপনার ভাষা, থিম, প্রিয় টুল এবং সাম্প্রতিক ইতিহাস মনে রাখতে localStorage ব্যবহৃত হয়।',
          'ভবিষ্যতে Google AdSense চালু হলে বিজ্ঞাপন কুকি ব্যবহৃত হতে পারে; বর্তমানে সব বিজ্ঞাপন সম্পূর্ণ বন্ধ আছে।',
        ],
      },
      {
        heading: '৪. যোগাযোগ',
        paragraphs: [`গোপনীয়তা সংক্রান্ত যেকোনো প্রশ্নে ${CONTACT_EMAIL} ঠিকানায় যোগাযোগ করুন।`],
      },
    ],
  },
  id: {
    metaTitle: 'Kebijakan Privasi | Image Solutions',
    metaDescription: 'Pelajari bagaimana Image Solutions menjaga privasi data Anda dengan pemrosesan 100% lokal di browser untuk 109 dari 112 alat.',
    eyebrow: 'Privasi & Keamanan',
    title: 'Kebijakan Privasi',
    lead: 'Privasi Anda adalah prioritas utama kami. Sebagian besar alat Image Solutions memproses file langsung di browser Anda tanpa mengunggahnya ke server mana pun.',
    sections: [
      {
        heading: '1. Pemrosesan 100% Lokal (109 Alat)',
        paragraphs: [
          '109 dari 112 alat aktif (gambar, PDF, Excel, teks, file, dan warna) berjalan sepenuhnya di perangkat Anda. File Anda tidak pernah meninggalkan browser.',
        ],
      },
      {
        heading: '2. Pengecualian Berbantuan Server (3 Alat)',
        paragraphs: [
          'Hanya 3 alat yang diberi label jelas yang menggunakan server: Generator Gambar AI, Gambar ke Tautan, dan Pengambil Gambar Situs.',
        ],
        bullets: [
          'Generator Gambar AI: mengirim prompt teks Anda untuk menghasilkan gambar.',
          'Gambar ke Tautan: penyimpanan sementara yang kedaluwarsa otomatis untuk tautan berbagi.',
          'Pengambil Gambar Situs: menganalisis URL publik untuk mengekstrak gambar.',
        ],
      },
      {
        heading: '3. Cookie & Penyimpanan Lokal',
        paragraphs: [
          'localStorage hanya digunakan untuk menyimpan pilihan bahasa, tema, favorit, dan alat terakhir Anda.',
          'Jika Google AdSense diaktifkan di masa mendatang, cookie iklan dapat digunakan; saat ini seluruh iklan dinonaktifkan.',
        ],
      },
      {
        heading: '4. Kontak',
        paragraphs: [`Untuk pertanyaan terkait privasi, hubungi kami di ${CONTACT_EMAIL}.`],
      },
    ],
  },
};

export const TERMS_CONTENT: Record<Language, LegalPageContent> = {
  ar: {
    metaTitle: 'شروط الاستخدام وإخلاء المسؤولية | Image Solutions – حلول الصور',
    metaDescription: 'اطلع على شروط الاستخدام وإخلاء المسؤولية لمنصة Image Solutions – حلول الصور وحقوق الملكية الفكرية والاستخدام العادل.',
    eyebrow: 'الشروط والأحكام',
    title: 'شروط الاستخدام وإخلاء المسؤولية',
    lead: 'باستخدامك لمنصة Image Solutions – حلول الصور، فإنك توافق على الالتزام بالشروط البسيطة التالية المصممة لضمان تجربة عادلة وآمنة للجميع.',
    sections: [
      {
        heading: '1. نطاق الخدمة والاستخدام المقبول',
        paragraphs: [
          'توفر المنصة أدوات مجانية لمعالجة الصور ومستندات PDF والملفات والنصوص والجداول والتصميم مباشرة من المتصفح.',
          'توافق على استخدام الأدوات لأغراض قانونية ومشروعة فقط، وعدم محاولة تعطيل الخدمة أو إساءة استخدام الموارد السحابية أو توليد محتوى ضار أو مخالف للقانون.',
        ],
      },
      {
        heading: '2. الملكية الفكرية وحقوق ملفاتك',
        paragraphs: [
          'تحتفظ بملكية كاملة لجميع الملفات والصور والمستندات التي تعالجها عبر أدواتنا المحلية. لا تدّعي المنصة أي ملكية أو حقوق نشر على ملفاتك أو مخرجاتك.',
          'تبقى العلامة التجارية والتصميم والكود البرمجي لمنصة Image Solutions – حلول الصور مملوكة لإدارة المنصة.',
        ],
      },
      {
        heading: '3. إخلاء المسؤولية عن النتائج والذكاء الاصطناعي',
        paragraphs: [
          'تُقدَّم الخدمة «كما هي» (As Is) دون أي ضمانات صريحة أو ضمنية بالخلو التام من الأخطاء أو الملاءمة لغرض محدد. نوصي دائماً بالاحتفاظ بنسخة احتياطية من ملفاتك الأصلية المهمة قبل التعديل أو الضغط.',
          'في أداة توليد الصور بالذكاء الاصطناعي، يتحمل المستخدم مسؤولية مراجعة المخرجات والتأكد من امتثالها للقوانين وحقوق الغير قبل استخدامها تجارياً.',
        ],
      },
      {
        heading: '4. حدود المسؤولية وتحديث الشروط',
        paragraphs: [
          'لا تتحمل المنصة مسؤولية أي خسائر مباشرة أو غير مباشرة ناتجة عن فقدان بيانات أو توقف مؤقت في الخدمة أو استخدام نتائج الأدوات.',
          `قد نقوم بتحديث هذه الشروط عند إضافة ميزات جديدة، ويعد استمرارك في استخدام الموقع موافقةً على النسخة المحدثة. للاستفسارات: ${CONTACT_EMAIL}.`,
        ],
      },
    ],
  },
  en: {
    metaTitle: 'Terms of Use & Disclaimer | Image Solutions',
    metaDescription: 'Read the Terms of Use, intellectual property rules, and service disclaimer for Image Solutions.',
    eyebrow: 'Legal Terms',
    title: 'Terms of Use & Disclaimer',
    lead: 'By accessing or using Image Solutions, you agree to these straightforward terms designed to keep the platform fast, fair, and safe for everyone.',
    sections: [
      {
        heading: '1. Service Scope & Acceptable Use',
        paragraphs: [
          'Image Solutions provides browser-based utilities for images, PDFs, files, text, spreadsheets, and color design.',
          'You agree to use the platform only for lawful purposes and not to abuse server-assisted endpoints, attempt unauthorized access, or generate harmful or unlawful content.',
        ],
      },
      {
        heading: '2. Intellectual Property & Your Files',
        paragraphs: [
          'You retain 100% ownership and copyright of all files you process through our tools. We claim no rights over your input files or generated exports.',
          'The platform brand, interface design, and source code remain the intellectual property of Image Solutions.',
        ],
      },
      {
        heading: '3. Disclaimer & AI Outputs',
        paragraphs: [
          'The service is provided "as is" without warranties of any kind. Always keep backups of critical original files before editing, compressing, or converting them.',
          'When using AI image generation, you are solely responsible for reviewing outputs and ensuring compliance with applicable laws and third-party rights.',
        ],
      },
      {
        heading: '4. Limitation of Liability & Updates',
        paragraphs: [
          'Image Solutions shall not be liable for indirect or consequential damages, temporary downtime, or data loss resulting from tool usage.',
          `We may update these terms as the platform evolves. Continued use constitutes acceptance of the latest terms. Questions: ${CONTACT_EMAIL}.`,
        ],
      },
    ],
  },
  es: {
    metaTitle: 'Términos de uso | Image Solutions',
    metaDescription: 'Consulta los términos de uso, propiedad intelectual y exención de responsabilidad de Image Solutions.',
    eyebrow: 'Términos Legales',
    title: 'Términos de uso y exención de responsabilidad',
    lead: 'Al usar Image Solutions aceptas estos términos diseñados para mantener un servicio seguro, justo y confiable.',
    sections: [
      {
        heading: '1. Uso aceptable',
        paragraphs: ['Aceptas utilizar las herramientas únicamente con fines legales y sin abusar de los recursos del servidor.'],
      },
      {
        heading: '2. Propiedad intelectual',
        paragraphs: ['Conservas el 100% de la propiedad sobre tus archivos y resultados procesados.'],
      },
      {
        heading: '3. Exención de responsabilidad',
        paragraphs: ['El servicio se ofrece «tal cual». Conserva siempre copias de seguridad de tus archivos originales importantes.'],
      },
      {
        heading: '4. Contacto y cambios',
        paragraphs: [`Podemos actualizar estos términos periódicamente. Contacto: ${CONTACT_EMAIL}.`],
      },
    ],
  },
  fr: {
    metaTitle: 'Conditions d’utilisation | Image Solutions',
    metaDescription: 'Consultez les conditions d’utilisation et la clause de non-responsabilité d’Image Solutions.',
    eyebrow: 'Mentions Légales',
    title: 'Conditions d’utilisation et avertissement',
    lead: 'En utilisant Image Solutions, vous acceptez ces conditions visant à garantir un service sûr et équitable.',
    sections: [
      {
        heading: '1. Utilisation acceptable',
        paragraphs: ['Vous vous engagez à utiliser nos outils uniquement à des fins légales et sans abuser des ressources serveur.'],
      },
      {
        heading: '2. Propriété intellectuelle',
        paragraphs: ['Vous conservez 100% des droits sur vos fichiers d’entrée et les fichiers exportés.'],
      },
      {
        heading: '3. Limitation de responsabilité',
        paragraphs: ['Le service est fourni « en l’état ». Conservez toujours une sauvegarde de vos originaux importants.'],
      },
      {
        heading: '4. Modifications et contact',
        paragraphs: [`Ces conditions peuvent évoluer avec la plateforme. Contact : ${CONTACT_EMAIL}.`],
      },
    ],
  },
  de: {
    metaTitle: 'Nutzungsbedingungen | Image Solutions',
    metaDescription: 'Lesen Sie die Nutzungsbedingungen und den Haftungsausschluss von Image Solutions.',
    eyebrow: 'Rechtliches',
    title: 'Nutzungsbedingungen & Haftungsausschluss',
    lead: 'Durch die Nutzung von Image Solutions stimmen Sie diesen klaren Bedingungen für eine sichere und faire Nutzung zu.',
    sections: [
      {
        heading: '1. Zulässige Nutzung',
        paragraphs: ['Sie dürfen die Plattform nur für rechtmäßige Zwecke nutzen und Server-Ressourcen nicht missbrauchen.'],
      },
      {
        heading: '2. Urheberrecht & Eigentum',
        paragraphs: ['Sie behalten alle Rechte an sämtlichen von Ihnen verarbeiteten und exportierten Dateien.'],
      },
      {
        heading: '3. Haftungsausschluss',
        paragraphs: ['Der Dienst wird „wie besehen“ bereitgestellt. Bitte sichern Sie wichtige Originaldateien vor der Bearbeitung.'],
      },
      {
        heading: '4. Änderungen & Kontakt',
        paragraphs: [`Diese Bedingungen können bei Bedarf angepasst werden. Kontakt: ${CONTACT_EMAIL}.`],
      },
    ],
  },
  pt: {
    metaTitle: 'Termos de Uso | Image Solutions',
    metaDescription: 'Leia os termos de uso e isenção de responsabilidade da plataforma Image Solutions.',
    eyebrow: 'Termos Legais',
    title: 'Termos de Uso e Isenção de Responsabilidade',
    lead: 'Ao utilizar a Image Solutions, você concorda com estas condições criadas para manter a plataforma segura e justa.',
    sections: [
      {
        heading: '1. Uso aceitável',
        paragraphs: ['Você concorda em utilizar as ferramentas apenas para fins legais e sem abusar dos recursos do servidor.'],
      },
      {
        heading: '2. Propriedade intelectual',
        paragraphs: ['Você mantém 100% da propriedade sobre seus arquivos e exportações geradas.'],
      },
      {
        heading: '3. Isenção de responsabilidade',
        paragraphs: ['O serviço é fornecido “no estado em que se encontra”. Mantenha sempre backup dos seus arquivos originais.'],
      },
      {
        heading: '4. Atualizações e contato',
        paragraphs: [`Estes termos podem ser atualizados conforme a evolução da plataforma. Contato: ${CONTACT_EMAIL}.`],
      },
    ],
  },
  hi: {
    metaTitle: 'उपयोग की शर्तें | Image Solutions',
    metaDescription: 'Image Solutions की उपयोग की शर्तें और अस्वीकरण पढ़ें।',
    eyebrow: 'कानूनी शर्तें',
    title: 'उपयोग की शर्तें और अस्वीकरण',
    lead: 'Image Solutions का उपयोग करके आप सभी उपयोगकर्ताओं के लिए सुरक्षित और निष्पक्ष सेवा बनाए रखने की इन सरल शर्तों से सहमत होते हैं।',
    sections: [
      {
        heading: '1. स्वीकार्य उपयोग',
        paragraphs: ['आप टूल का उपयोग केवल वैध उद्देश्यों के लिए करेंगे और सर्वर संसाधनों का दुरुपयोग नहीं करेंगे।'],
      },
      {
        heading: '2. बौद्धिक संपदा',
        paragraphs: ['आप अपनी सभी फ़ाइलों और डाउनलोड किए गए परिणामों के 100% स्वामी बने रहते हैं।'],
      },
      {
        heading: '3. अस्वीकरण',
        paragraphs: ['सेवा "जैसी है" प्रदान की जाती है। महत्वपूर्ण मूल फ़ाइलों का बैकअप हमेशा सुरक्षित रखें।'],
      },
      {
        heading: '4. अपडेट और संपर्क',
        paragraphs: [`ये शर्तें समय के साथ अपडेट हो सकती हैं। संपर्क: ${CONTACT_EMAIL}।`],
      },
    ],
  },
  ru: {
    metaTitle: 'Условия использования | Image Solutions',
    metaDescription: 'Ознакомьтесь с условиями использования, правами на файлы и отказом от ответственности Image Solutions.',
    eyebrow: 'Правовая информация',
    title: 'Условия использования и отказ от ответственности',
    lead: 'Используя Image Solutions, вы соглашаетесь с простыми правилами, обеспечивающими безопасную и справедливую работу сервиса.',
    sections: [
      { heading: '1. Допустимое использование', paragraphs: ['Используйте инструменты только в законных целях и не злоупотребляйте серверными ресурсами.'] },
      { heading: '2. Интеллектуальная собственность', paragraphs: ['Вы полностью сохраняете все права на свои исходные и экспортированные файлы.'] },
      { heading: '3. Отказ от ответственности', paragraphs: ['Сервис предоставляется «как есть». Всегда сохраняйте резервные копии важных оригиналов.'] },
      { heading: '4. Изменения и контакты', paragraphs: [`Условия могут обновляться по мере развития платформы. Контакт: ${CONTACT_EMAIL}.`] },
    ],
  },
  zh: {
    metaTitle: '使用条款 | Image Solutions',
    metaDescription: '查看 Image Solutions 的使用条款、知识产权说明与免责声明。',
    eyebrow: '法律条款',
    title: '使用条款与免责声明',
    lead: '访问或使用 Image Solutions 即表示您同意以下旨在保障平台安全、高效与公平的条款。',
    sections: [
      { heading: '1. 合理使用', paragraphs: ['您同意仅将本平台用于合法用途，不得滥用服务器资源。'] },
      { heading: '2. 知识产权', paragraphs: ['您对处理及导出的所有文件保留 100% 所有权与版权。'] },
      { heading: '3. 免责声明', paragraphs: ['本服务按“原样”提供。编辑或压缩前请务必备份重要原始文件。'] },
      { heading: '4. 更新与联系', paragraphs: [`条款可能随平台更新而调整。联系邮箱：${CONTACT_EMAIL}。`] },
    ],
  },
  ja: {
    metaTitle: '利用規約 | Image Solutions',
    metaDescription: 'Image Solutions の利用規約、知的財産権、免責事項をご確認ください。',
    eyebrow: '法的情報',
    title: '利用規約・免責事項',
    lead: 'Image Solutions を利用することで、安全で公正な運用を目的とした以下のシンプルな規約に同意したものとみなされます。',
    sections: [
      { heading: '1. 適切な利用', paragraphs: ['合法的な目的でのみ利用し、サーバーリソースの不正利用を行わないことに同意するものとします。'] },
      { heading: '2. 知的財産権', paragraphs: ['処理および出力されたすべてのファイルの権利は100%利用者に帰属します。'] },
      { heading: '3. 免責事項', paragraphs: ['本サービスは「現状有姿」で提供されます。重要な元ファイルは必ずバックアップしてください。'] },
      { heading: '4. 規約の更新・連絡先', paragraphs: [`規約は必要に応じて更新されます。お問い合わせ：${CONTACT_EMAIL}`] },
    ],
  },
  ko: {
    metaTitle: '이용약관 | Image Solutions',
    metaDescription: 'Image Solutions 이용약관, 지식재산권 및 면책 조항을 확인하세요.',
    eyebrow: '법적 고지',
    title: '이용약관 및 면책 조항',
    lead: 'Image Solutions를 이용하시면 빠르고 안전한 서비스 운영을 위한 아래 약관에 동의하게 됩니다.',
    sections: [
      { heading: '1. 허용되는 이용', paragraphs: ['도구는 합법적인 목적으로만 이용하며 서버 자원을 남용하지 않아야 합니다.'] },
      { heading: '2. 지식재산권', paragraphs: ['처리하거나 내보낸 모든 파일의 소유권과 저작권은 100% 사용자에게 있습니다.'] },
      { heading: '3. 면책 조항', paragraphs: ['서비스는 “있는 그대로” 제공됩니다. 중요한 원본 파일은 항상 백업해 두세요.'] },
      { heading: '4. 약관 변경 및 문의', paragraphs: [`서비스 발전에 따라 약관이 변경될 수 있습니다. 문의: ${CONTACT_EMAIL}`] },
    ],
  },
  tr: {
    metaTitle: 'Kullanım Koşulları | Image Solutions',
    metaDescription: 'Image Solutions kullanım koşulları, fikri mülkiyet kuralları ve sorumluluk reddi.',
    eyebrow: 'Yasal Koşullar',
    title: 'Kullanım Koşulları ve Sorumluluk Reddi',
    lead: 'Image Solutions’ı kullanarak güvenli ve adil bir deneyim için hazırlanan aşağıdaki temel koşulları kabul etmiş olursunuz.',
    sections: [
      { heading: '1. Kabul Edilebilir Kullanım', paragraphs: ['Araçları yalnızca yasal amaçlarla kullanmayı ve sunucu kaynaklarını kötüye kullanmamayı kabul edersiniz.'] },
      { heading: '2. Fikri Mülkiyet', paragraphs: ['İşlediğiniz ve dışa aktardığınız tüm dosyaların mülkiyeti %100 size aittir.'] },
      { heading: '3. Sorumluluk Reddi', paragraphs: ['Hizmet “olduğu gibi” sunulur. Önemli orijinal dosyalarınızın yedeğini her zaman saklayın.'] },
      { heading: '4. Güncellemeler ve İletişim', paragraphs: [`Koşullar platform geliştikçe güncellenebilir. İletişim: ${CONTACT_EMAIL}.`] },
    ],
  },
  it: {
    metaTitle: 'Termini di utilizzo | Image Solutions',
    metaDescription: 'Termini di utilizzo, diritti di proprietà intellettuale ed esclusione di responsabilità di Image Solutions.',
    eyebrow: 'Termini legali',
    title: 'Termini di utilizzo ed esclusione di responsabilità',
    lead: 'Utilizzando Image Solutions accetti le seguenti condizioni essenziali pensate per offrire un’esperienza sicura ed equa a tutti.',
    sections: [
      { heading: '1. Uso consentito', paragraphs: ['Accetti di utilizzare gli strumenti solo per scopi leciti e di non abusare delle risorse server.'] },
      { heading: '2. Proprietà intellettuale', paragraphs: ['Mantieni la piena proprietà al 100% di tutti i file elaborati ed esportati.'] },
      { heading: '3. Esclusione di responsabilità', paragraphs: ['Il servizio è fornito “così com’è”. Conserva sempre una copia di backup dei file originali importanti.'] },
      { heading: '4. Aggiornamenti e contatti', paragraphs: [`I presenti termini possono essere aggiornati nel tempo. Contatti: ${CONTACT_EMAIL}.`] },
    ],
  },
  bn: {
    metaTitle: 'ব্যবহারের শর্তাবলি | Image Solutions',
    metaDescription: 'Image Solutions-এর ব্যবহারের শর্তাবলি, মেধাস্বত্ব অধিকার এবং দায়মুক্তির ঘোষণা।',
    eyebrow: 'আইনি শর্তাবলি',
    title: 'ব্যবহারের শর্তাবলি ও দায়মুক্তি',
    lead: 'Image Solutions ব্যবহার করার মাধ্যমে আপনি সবার জন্য নিরাপদ ও ন্যায্য অভিজ্ঞতা নিশ্চিত করতে তৈরি নিচের সহজ শর্তাবলিতে সম্মত হচ্ছেন।',
    sections: [
      { heading: '১. গ্রহণযোগ্য ব্যবহার', paragraphs: ['আপনি কেবল বৈধ উদ্দেশ্যে টুলগুলো ব্যবহার করবেন এবং সার্ভার রিসোর্সের অপব্যবহার করবেন না।'] },
      { heading: '২. মেধাস্বত্ব', paragraphs: ['আপনার প্রক্রিয়াকৃত ও ডাউনলোড করা সব ফাইলের ১০০% মালিকানা আপনারই থাকবে।'] },
      { heading: '৩. দায়মুক্তি', paragraphs: ['সেবাটি “যেমন আছে” ভিত্তিতে প্রদান করা হয়। গুরুত্বপূর্ণ মূল ফাইলের ব্যাকআপ সবসময় সংরক্ষণ করুন।'] },
      { heading: '৪. হালনাগাদ ও যোগাযোগ', paragraphs: [`প্ল্যাটফর্মের উন্নয়নের সাথে শর্তাবলি হালনাগাদ হতে পারে। যোগাযোগ: ${CONTACT_EMAIL}।`] },
    ],
  },
  id: {
    metaTitle: 'Ketentuan Penggunaan | Image Solutions',
    metaDescription: 'Ketentuan penggunaan, hak kekayaan intelektual, dan penafian tanggung jawab Image Solutions.',
    eyebrow: 'Ketentuan Hukum',
    title: 'Ketentuan Penggunaan & Penafian',
    lead: 'Dengan menggunakan Image Solutions, Anda menyetujui ketentuan sederhana berikut yang dirancang untuk menjaga pengalaman yang aman dan adil bagi semua pengguna.',
    sections: [
      { heading: '1. Penggunaan yang Wajar', paragraphs: ['Anda setuju menggunakan alat hanya untuk tujuan yang sah dan tidak menyalahgunakan sumber daya server.'] },
      { heading: '2. Kekayaan Intelektual', paragraphs: ['Anda tetap memiliki 100% hak penuh atas seluruh file yang diproses dan diekspor.'] },
      { heading: '3. Penafian', paragraphs: ['Layanan disediakan “sebagaimana adanya”. Selalu simpan cadangan file asli penting Anda.'] },
      { heading: '4. Pembaruan & Kontak', paragraphs: [`Ketentuan ini dapat diperbarui seiring perkembangan platform. Kontak: ${CONTACT_EMAIL}.`] },
    ],
  },
};

export const ABOUT_CONTACT_CONTENT: Record<Language, AboutPageContent> = {
  ar: {
    metaTitle: 'عن المنصة وتواصل معنا | Image Solutions – حلول الصور',
    metaDescription: 'تعرف على رؤية منصة Image Solutions – حلول الصور وأقسامها الستة وتواصل معنا للاستفسارات والشراكات.',
    eyebrow: 'عن المنصة',
    title: 'عن Image Solutions – حلول الصور وتواصل معنا',
    lead: 'نسعى إلى توفير مساحة عمل رقمية موحدة وسريعة وآمنة تجمع 112 أداة احترافية للصور وPDF والملفات والنصوص وExcel والألوان والتصميم، لتنجز مهامك اليومية بخصوصية عالية ودون تثبيت برامج.',
    pillars: [
      {
        title: 'الخصوصية أولاً',
        body: '109 أداة تعمل محلياً 100% داخل متصفحك بحيث لا تغادر ملفاتك جهازك أبداً، مع إشعار واضح للأدوات السحابية الثلاث.',
      },
      {
        title: '112 أداة في 6 أقسام',
        body: 'من تحرير وضغط الصور إلى PDF، تحويل البيانات، معالجة النصوص، استوديو Excel، ومختبر الألوان والتصميم.',
      },
      {
        title: 'وصول عالمي بـ 15 لغة',
        body: 'واجهة كاملة بدعم RTL/LTR بأكبر 15 لغة عالمية: العربية، الإنجليزية، الإسبانية، الفرنسية، الألمانية، الإيطالية، البرتغالية، الروسية، الصينية، اليابانية، الكورية، الهندية، البنغالية، التركية، والإندونيسية.',
      },
    ],
    visionHeading: 'رؤيتنا ورسالتنا',
    visionBody: 'وُلدت منصة Image Solutions – حلول الصور كجزء من منظومة Functivo الرقمية بهدف إزالة التعقيد من المهام الرقمية اليومية. بدلاً من التنقل بين عشرات المواقع المليئة بالنوافذ المزعجة، نوفر تجربة نظيفة وسريعة تركز على الإنتاجية واحترام خصوصية المستخدم.',
    contactHeading: 'تواصل معنا',
    contactLead: 'يسعدنا تواصلك معنا سواء كنت زائراً لديك اقتراح أداة جديدة، أو شركة تبحث عن تعاون، أو مطوراً يود الإبلاغ عن ملاحظة تقنية.',
  },
  en: {
    metaTitle: 'About & Contact | Image Solutions',
    metaDescription: 'Learn about Image Solutions, our privacy-first vision across 112 tools, and how to contact our team.',
    eyebrow: 'About the Platform',
    title: 'About Image Solutions & Contact Us',
    lead: 'Our goal is to provide one fast, clean, and privacy-respecting workspace uniting 112 practical tools for images, PDFs, files, text, Excel, and color design—without installing desktop software.',
    pillars: [
      {
        title: 'Privacy by Design',
        body: '109 active tools process data 100% locally in your browser so your files stay on your device, with clear labeling on our 3 server-assisted tools.',
      },
      {
        title: '112 Tools in 6 Divisions',
        body: 'Covering images, PDF documents, structured files, text utilities, Excel studio, and color & CSS design workflows.',
      },
      {
        title: 'Global 15-Language Reach',
        body: 'Built with full RTL/LTR support across Arabic, English, Spanish, French, German, Italian, Portuguese, Russian, Chinese, Japanese, Korean, Hindi, Bengali, Turkish, and Indonesian.',
      },
    ],
    visionHeading: 'Our Vision & Mission',
    visionBody: 'Image Solutions is part of the Functivo digital ecosystem. Instead of juggling cluttered websites, our mission is to offer a calm, high-speed toolkit focused strictly on real productivity and user trust.',
    contactHeading: 'Contact Our Team',
    contactLead: 'Reach out anytime for feature suggestions, business partnerships, general feedback, or technical reports.',
  },
  es: {
    metaTitle: 'Acerca de y Contacto | Image Solutions',
    metaDescription: 'Conoce la visión de Image Solutions, nuestras 112 herramientas y cómo contactar con nuestro equipo.',
    eyebrow: 'Sobre la plataforma',
    title: 'Acerca de Image Solutions y Contacto',
    lead: 'Ofrecemos un espacio unificado, rápido y privado con 112 herramientas para imagen, PDF, archivos, texto, Excel y diseño de color.',
    pillars: [
      { title: 'Privacidad primero', body: '109 herramientas se ejecutan 100% en tu navegador sin subir tus archivos.' },
      { title: '112 herramientas en 6 áreas', body: 'Soluciones prácticas listas para usar sin instalar programas.' },
      { title: '15 idiomas globales', body: 'Disponible en árabe, inglés, español, francés, alemán, italiano, portugués, ruso, chino, japonés, coreano, hindi, bengalí, turco e indonesio.' },
    ],
    visionHeading: 'Nuestra visión',
    visionBody: 'Image Solutions forma parte del ecosistema digital Functivo, enfocada en simplificar tareas diarias con velocidad y respeto por la privacidad.',
    contactHeading: 'Contáctanos',
    contactLead: 'Escríbenos para sugerencias, alianzas comerciales o reportes técnicos.',
  },
  fr: {
    metaTitle: 'À propos et Contact | Image Solutions',
    metaDescription: 'Découvrez la mission d’Image Solutions, ses 112 outils et nos coordonnées de contact.',
    eyebrow: 'À propos',
    title: 'À propos d’Image Solutions et Contact',
    lead: 'Un espace unifié, rapide et respectueux de la vie privée réunissant 112 outils pour l’image, le PDF, les fichiers, le texte, Excel et le design couleur.',
    pillars: [
      { title: 'Confidentialité native', body: '109 outils fonctionnent 100% localement dans votre navigateur.' },
      { title: '112 outils en 6 divisions', body: 'Des outils prêts à l’emploi sans installation logicielle.' },
      { title: '15 langues mondiales', body: 'Interface complète en arabe, anglais, espagnol, français, allemand, italien, portugais, russe, chinois, japonais, coréen, hindi, bengali, turc et indonésien.' },
    ],
    visionHeading: 'Notre vision',
    visionBody: 'Image Solutions fait partie de l’écosystème Functivo et vise à simplifier le travail numérique quotidien dans un environnement clair et fiable.',
    contactHeading: 'Nous contacter',
    contactLead: 'Contactez-nous pour toute suggestion, demande de partenariat ou signalement technique.',
  },
  de: {
    metaTitle: 'Über uns & Kontakt | Image Solutions',
    metaDescription: 'Erfahren Sie mehr über Image Solutions, unsere 112 Tools und Kontaktmöglichkeiten.',
    eyebrow: 'Über die Plattform',
    title: 'Über Image Solutions & Kontakt',
    lead: 'Ein schneller, übersichtlicher und datenschutzfreundlicher Arbeitsbereich mit 112 praktischen Tools für Bilder, PDF, Dateien, Text, Excel und Farbdesign.',
    pillars: [
      { title: 'Datenschutz im Fokus', body: '109 Tools laufen 100% lokal im Browser ohne Datei-Upload.' },
      { title: '112 Tools in 6 Bereichen', body: 'Sofort nutzbar ohne Installation zusätzlicher Software.' },
      { title: '15 Weltsprachen', body: 'Verfügbar in Arabisch, Englisch, Spanisch, Französisch, Deutsch, Italienisch, Portugiesisch, Russisch, Chinesisch, Japanisch, Koreanisch, Hindi, Bengalisch, Türkisch und Indonesisch.' },
    ],
    visionHeading: 'Unsere Vision',
    visionBody: 'Image Solutions ist Teil des Functivo-Ökosystems und verbindet hohe Produktivität mit respektvollem Umgang mit Nutzerdaten.',
    contactHeading: 'Kontakt',
    contactLead: 'Schreiben Sie uns bei Fragen, Partnerschaften, Tool-Vorschlägen oder technischen Hinweisen.',
  },
  pt: {
    metaTitle: 'Sobre e Contato | Image Solutions',
    metaDescription: 'Conheça a visão da Image Solutions, suas 112 ferramentas e como entrar em contato.',
    eyebrow: 'Sobre a plataforma',
    title: 'Sobre a Image Solutions e Contato',
    lead: 'Reunimos 112 ferramentas práticas para imagem, PDF, arquivos, texto, Excel e design de cores em um espaço rápido e focado em privacidade.',
    pillars: [
      { title: 'Privacidade em primeiro lugar', body: '109 ferramentas funcionam 100% no seu navegador sem enviar arquivos.' },
      { title: '112 ferramentas em 6 divisões', body: 'Prontas para uso imediato sem instalar programas.' },
      { title: '15 idiomas globais', body: 'Disponível em árabe, inglês, espanhol, francês, alemão, italiano, português, russo, chinês, japonês, coreano, hindi, bengali, turco e indonésio.' },
    ],
    visionHeading: 'Nossa visão',
    visionBody: 'Parte do ecossistema digital Functivo, nossa missão é tornar tarefas diárias simples, rápidas e seguras.',
    contactHeading: 'Fale conosco',
    contactLead: 'Entre em contato para sugestões, parcerias comerciais ou relatos técnicos.',
  },
  hi: {
    metaTitle: 'हमारे बारे में और संपर्क | Image Solutions',
    metaDescription: 'Image Solutions के उद्देश्य, 112 टूल और संपर्क जानकारी के बारे में जानें।',
    eyebrow: 'प्लेटफ़ॉर्म के बारे में',
    title: 'Image Solutions के बारे में और संपर्क करें',
    lead: 'हम इमेज, PDF, फ़ाइल, टेक्स्ट, Excel और कलर डिज़ाइन के 112 उपयोगी टूल को एक तेज़, स्वच्छ और सुरक्षित वर्कस्पेस में उपलब्ध कराते हैं।',
    pillars: [
      { title: 'गोपनीयता सर्वोपरि', body: '109 टूल 100% आपके ब्राउज़र में लोकल रूप से चलते हैं और फ़ाइलें अपलोड नहीं होतीं।' },
      { title: '6 विभागों में 112 टूल', body: 'बिना किसी सॉफ़्टवेयर इंस्टॉलेशन के तुरंत उपयोग के लिए तैयार।' },
      { title: '15 वैश्विक भाषाएं', body: 'अरबी, अंग्रेज़ी, स्पेनिश, फ्रेंच, जर्मन, इतालवी, पुर्तगाली, रूसी, चीनी, जापानी, कोरियाई, हिंदी, बंगाली, तुर्की और इंडोनेशियाई में उपलब्ध।' },
    ],
    visionHeading: 'हमारा उद्देश्य',
    visionBody: 'Image Solutions, Functivo डिजिटल इकोसिस्टम का हिस्सा है जिसका लक्ष्य रोज़मर्रा के डिजिटल कार्यों को सरल, तेज़ और सुरक्षित बनाना है।',
    contactHeading: 'संपर्क करें',
    contactLead: 'सुझाव, व्यावसायिक साझेदारी या तकनीकी सहायता के लिए हमसे संपर्क करें।',
  },
  ru: {
    metaTitle: 'О платформе и контакты | Image Solutions',
    metaDescription: 'Узнайте о миссии Image Solutions, 112 инструментах и способах связи с командой.',
    eyebrow: 'О платформе',
    title: 'Об Image Solutions и контакты',
    lead: 'Единое быстрое и приватное пространство со 112 инструментами для изображений, PDF, файлов, текста, Excel и дизайна цвета.',
    pillars: [
      { title: 'Приватность прежде всего', body: '109 инструментов работают на 100% локально в вашем браузере без загрузки файлов.' },
      { title: '112 инструментов в 6 разделах', body: 'Готовы к работе сразу без установки программ.' },
      { title: '15 мировых языков', body: 'Полная поддержка RTL/LTR: арабский, английский, испанский, французский, немецкий, итальянский, португальский, русский, китайский, японский, корейский, хинди, бенгальский, турецкий и индонезийский.' },
    ],
    visionHeading: 'Наша миссия',
    visionBody: 'Image Solutions — часть экосистемы Functivo, созданная для ускорения повседневных задач с полным уважением к конфиденциальности.',
    contactHeading: 'Связаться с нами',
    contactLead: 'Пишите по поводу идей новых инструментов, партнёрства или технических вопросов.',
  },
  zh: {
    metaTitle: '关于我们与联系 | Image Solutions',
    metaDescription: '了解 Image Solutions 的愿景、112 款实用工具以及联系我们的方法。',
    eyebrow: '关于平台',
    title: '关于 Image Solutions 与联系我们',
    lead: '我们打造了一个高速、清爽、重视隐私的一站式工作台，汇聚 112 款图片、PDF、文件、文本、Excel 与色彩设计工具。',
    pillars: [
      { title: '隐私优先设计', body: '109 款工具 100% 在浏览器本地处理，文件绝不离开您的设备。' },
      { title: '6 大板块共 112 款工具', body: '无需安装任何桌面软件，打开浏览器即刻使用。' },
      { title: '支持 15 种全球语言', body: '完整 RTL/LTR 支持：阿拉伯语、英语、西班牙语、法语、德语、意大利语、葡萄牙语、俄语、中文、日语、韩语、印地语、孟加拉语、土耳其语与印度尼西亚语。' },
    ],
    visionHeading: '我们的愿景',
    visionBody: 'Image Solutions 隶属于 Functivo 数字生态，致力于用纯净高效的工具简化日常数字工作。',
    contactHeading: '联系我们',
    contactLead: '欢迎随时就功能建议、商务合作或技术反馈与我们联系。',
  },
  ja: {
    metaTitle: '当サイトについて・お問い合わせ | Image Solutions',
    metaDescription: 'Image Solutions のビジョン、112種類のツール、お問い合わせ先をご案内します。',
    eyebrow: 'プラットフォームについて',
    title: 'Image Solutions について・お問い合わせ',
    lead: '画像・PDF・ファイル・テキスト・Excel・カラー設計の112ツールを、高速かつプライバシー重視のワークスペースに統合しました。',
    pillars: [
      { title: 'プライバシー最優先', body: '109ツールがブラウザ内で100%ローカル動作し、ファイルは端末外へ送信されません。' },
      { title: '6分野・112ツール', body: 'ソフトのインストール不要ですぐに使えます。' },
      { title: '世界15言語に対応', body: 'アラビア語・英語・スペイン語・フランス語・ドイツ語・イタリア語・ポルトガル語・ロシア語・中国語・日本語・韓国語・ヒンディー語・ベンガル語・トルコ語・インドネシア語に対応。' },
    ],
    visionHeading: '私たちのビジョン',
    visionBody: 'Image Solutions は Functivo デジタルエコシステムの一部として、日々の作業をシンプルかつ安全にすることを目指しています。',
    contactHeading: 'お問い合わせ',
    contactLead: '機能のご提案、ビジネス提携、技術的なご連絡はいつでもどうぞ。',
  },
  ko: {
    metaTitle: '소개 및 문의 | Image Solutions',
    metaDescription: 'Image Solutions의 비전, 112개 도구 및 문의 방법을 알아보세요.',
    eyebrow: '플랫폼 소개',
    title: 'Image Solutions 소개 및 문의',
    lead: '이미지, PDF, 파일, 텍스트, Excel, 컬러 디자인을 위한 112개의 실용 도구를 빠르고 안전한 단일 워크스페이스에 담았습니다.',
    pillars: [
      { title: '개인정보 우선', body: '109개 도구가 업로드 없이 브라우저에서 100% 로컬로 작동합니다.' },
      { title: '6개 분야 112개 도구', body: '별도 소프트웨어 설치 없이 바로 사용할 수 있습니다.' },
      { title: '전 세계 15개 언어', body: '아랍어, 영어, 스페인어, 프랑스어, 독일어, 이탈리아어, 포르투갈어, 러시아어, 중국어, 일본어, 한국어, 힌디어, 벵골어, 튀르키예어, 인도네시아어를 완벽 지원합니다.' },
    ],
    visionHeading: '우리의 비전',
    visionBody: 'Image Solutions는 Functivo 디지털 생태계의 일원으로, 일상 작업을 빠르고 안전하게 단순화합니다.',
    contactHeading: '문의하기',
    contactLead: '도구 제안, 비즈니스 제휴, 기술 제보는 언제든 편하게 연락해 주세요.',
  },
  tr: {
    metaTitle: 'Hakkımızda ve İletişim | Image Solutions',
    metaDescription: 'Image Solutions vizyonu, 112 aracı ve iletişim kanallarımız hakkında bilgi edinin.',
    eyebrow: 'Platform Hakkında',
    title: 'Image Solutions Hakkında ve İletişim',
    lead: 'Görsel, PDF, dosya, metin, Excel ve renk tasarımı için 112 pratik aracı hızlı, temiz ve gizlilik odaklı tek bir çalışma alanında sunuyoruz.',
    pillars: [
      { title: 'Önce Gizlilik', body: '109 araç dosyalarınız cihazınızdan çıkmadan tarayıcınızda %100 yerel çalışır.' },
      { title: '6 Bölümde 112 Araç', body: 'Program kurmaya gerek kalmadan anında kullanıma hazır.' },
      { title: '15 Küresel Dil', body: 'Arapça, İngilizce, İspanyolca, Fransızca, Almanca, İtalyanca, Portekizce, Rusça, Çince, Japonca, Korece, Hintçe, Bengalce, Türkçe ve Endonezce desteği.' },
    ],
    visionHeading: 'Vizyonumuz',
    visionBody: 'Functivo dijital ekosisteminin parçası olan Image Solutions, günlük dijital işleri hız ve güvenle sadeleştirmeyi amaçlar.',
    contactHeading: 'Bize Ulaşın',
    contactLead: 'Özellik önerileri, iş birlikleri veya teknik bildirimler için dilediğiniz zaman yazabilirsiniz.',
  },
  it: {
    metaTitle: 'Chi siamo e contatti | Image Solutions',
    metaDescription: 'Scopri la missione di Image Solutions, i suoi 112 strumenti e come contattare il team.',
    eyebrow: 'La piattaforma',
    title: 'Chi siamo e contatti – Image Solutions',
    lead: 'Offriamo uno spazio di lavoro unico, rapido e attento alla privacy con 112 strumenti pratici per immagini, PDF, file, testo, Excel e design del colore.',
    pillars: [
      { title: 'Privacy al primo posto', body: '109 strumenti funzionano al 100% in locale nel browser senza caricare file.' },
      { title: '112 strumenti in 6 sezioni', body: 'Subito pronti all’uso senza installare alcun software.' },
      { title: '15 lingue globali', body: 'Supporto completo RTL/LTR in arabo, inglese, spagnolo, francese, tedesco, italiano, portoghese, russo, cinese, giapponese, coreano, hindi, bengalese, turco e indonesiano.' },
    ],
    visionHeading: 'La nostra visione',
    visionBody: 'Image Solutions fa parte dell’ecosistema digitale Functivo e nasce per semplificare il lavoro quotidiano con velocità e tutela della privacy.',
    contactHeading: 'Contattaci',
    contactLead: 'Scrivici in qualsiasi momento per suggerimenti, collaborazioni commerciali o segnalazioni tecniche.',
  },
  bn: {
    metaTitle: 'আমাদের সম্পর্কে ও যোগাযোগ | Image Solutions',
    metaDescription: 'Image Solutions-এর লক্ষ্য, ১১২টি টুল এবং আমাদের টিমের সাথে যোগাযোগের উপায় জানুন।',
    eyebrow: 'প্ল্যাটফর্ম পরিচিতি',
    title: 'Image Solutions সম্পর্কে ও যোগাযোগ',
    lead: 'আমরা ছবি, PDF, ফাইল, টেক্সট, Excel এবং রঙ ডিজাইনের ১১২টি কার্যকর টুল একটি দ্রুত, পরিচ্ছন্ন ও গোপনীয়তা-বান্ধব ওয়ার্কস্পেসে একত্র করেছি।',
    pillars: [
      { title: 'গোপনীয়তা অগ্রাধিকার', body: '১০৯টি টুল ফাইল আপলোড ছাড়াই আপনার ব্রাউজারে ১০০% লোকালি কাজ করে।' },
      { title: '৬টি বিভাগে ১১২টি টুল', body: 'কোনো সফটওয়্যার ইনস্টল ছাড়াই তাৎক্ষণিক ব্যবহারের জন্য প্রস্তুত।' },
      { title: '১৫টি বৈশ্বিক ভাষা', body: 'আরবি, ইংরেজি, স্প্যানিশ, ফরাসি, জার্মান, ইতালীয়, পর্তুগিজ, রুশ, চীনা, জাপানি, কোরিয়ান, হিন্দি, বাংলা, তুর্কি ও ইন্দোনেশীয় ভাষায় পূর্ণ সমর্থন।' },
    ],
    visionHeading: 'আমাদের লক্ষ্য',
    visionBody: 'Functivo ডিজিটাল ইকোসিস্টেমের অংশ হিসেবে Image Solutions প্রতিদিনের ডিজিটাল কাজকে দ্রুত, সহজ ও নিরাপদ করতে প্রতিশ্রুতিবদ্ধ।',
    contactHeading: 'যোগাযোগ করুন',
    contactLead: 'নতুন টুলের পরামর্শ, ব্যবসায়িক পার্টনারশিপ বা কারিগরি প্রতিবেদনের জন্য যেকোনো সময় যোগাযোগ করুন।',
  },
  id: {
    metaTitle: 'Tentang & Kontak | Image Solutions',
    metaDescription: 'Kenali visi Image Solutions, 112 alat kami, serta cara menghubungi tim kami.',
    eyebrow: 'Tentang Platform',
    title: 'Tentang Image Solutions & Hubungi Kami',
    lead: 'Kami menghadirkan ruang kerja terpadu yang cepat dan ramah privasi dengan 112 alat praktis untuk gambar, PDF, file, teks, Excel, dan desain warna.',
    pillars: [
      { title: 'Privasi Utama', body: '109 alat berjalan 100% secara lokal di browser Anda tanpa mengunggah file.' },
      { title: '112 Alat di 6 Divisi', body: 'Siap digunakan seketika tanpa perlu memasang perangkat lunak.' },
      { title: '15 Bahasa Global', body: 'Dukungan penuh RTL/LTR untuk Arab, Inggris, Spanyol, Prancis, Jerman, Italia, Portugis, Rusia, Mandarin, Jepang, Korea, Hindi, Bengali, Turki, dan Indonesia.' },
    ],
    visionHeading: 'Visi Kami',
    visionBody: 'Sebagai bagian dari ekosistem digital Functivo, Image Solutions bertujuan menyederhanakan tugas harian dengan cepat, bersih, dan aman.',
    contactHeading: 'Hubungi Kami',
    contactLead: 'Hubungi kami kapan saja untuk saran fitur, kemitraan bisnis, atau laporan teknis.',
  },
};
