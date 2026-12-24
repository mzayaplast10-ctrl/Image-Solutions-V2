import type { SeoToolConfigEntry } from './seo-tools-config.ts';

/**
 * Batch 3: 12 File Tools + Split/Merge Sub-Route
 */
export const SEO_FILE_TOOLS_CONFIG: Record<string, SeoToolConfigEntry> = {
  'csv-to-json': {
    slug: 'csv-to-json',
    category: 'files',
    toolId: 'csv-json-converter',
    relatedSlugs: ['csv-to-excel', 'yaml-xml-converter', 'sql-converter'],
    ar: {
      name: 'تحويل CSV إلى JSON والعكس',
      title: 'تحويل CSV إلى JSON والعكس أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'حوّل ملفات CSV وTSV إلى JSON منسّق والعكس مع دعم الترميز العربي Windows-1256 وUTF-8 أونلاين مجاناً داخل متصفحك بخصوصية تامة دون رفع البيانات.',
      keywords: [
        'تحويل CSV إلى JSON',
        'تحويل JSON إلى CSV',
        'تحويل ملفات إكسل إلى JSON عربي',
        'CSV to JSON أونلاين مجاناً',
        'معالجة ملفات CSV محلياً',
      ],
      h1: 'تحويل ملفات CSV وTSV إلى JSON والعكس مع دعم العربية',
      intro:
        'حوّل الجداول النصية CSV/TSV إلى كائنات JSON مهيكلة أو حوّل مصفوفات JSON إلى ملف CSV متوافق مع Excel بضغطة واحدة مع كشف تلقائي للفاصل والترميز العربي.',
      steps: [
        'اختر ملف CSV/JSON أو الصق النص مباشرة في مساحة المحول.',
        'حدد نوع التحويل (CSV → JSON أو JSON → CSV)، والفاصل، وخيار ترميز UTF-8 BOM.',
        'انسخ النتيجة المنسقة أو نزّل الملف النهائي فوراً على جهازك.',
      ],
      faqs: [
        {
          question: 'هل يعالج المحول ملفات CSV العربية التي تظهر برموز غريبة (Windows-1256)؟',
          answer:
            'نعم، يكتشف المحرك ترميز Windows-1256 وUTF-16 ويصلح النصوص العربية تلقائياً مع إضافة UTF-8 BOM عند تصدير CSV.',
        },
        {
          question: 'هل يدعم التحويل من JSON المتداخل إلى جدول CSV مسطح؟',
          answer:
            'نعم، يقوم المحرك بتسطيح الحقول المتداخلة تلقائياً (Dot Notation) لتمثيلها بسلاسة في أعمدة CSV.',
        },
        {
          question: 'هل تُرفع بيانات العملاء أو ملفات CSV إلى أي خادم؟',
          answer:
            'لا إطلاقاً، تتم كافة عمليات التحويل والتنسيق داخل ذاكرة متصفحك فقط.',
        },
      ],
    },
    en: {
      name: 'CSV ↔ JSON Converter',
      title: 'CSV to JSON & JSON to CSV Converter Online Free | Image Solutions',
      description:
        'Convert CSV/TSV spreadsheets into clean JSON arrays and back online for free. Auto-detects delimiters and Arabic Windows-1256 encoding locally in browser.',
      keywords: [
        'csv to json online',
        'json to csv converter',
        'tsv to json free',
        'flatten nested json to csv',
        'arabic csv utf8 bom',
      ],
      h1: 'Bidirectional CSV / TSV ↔ JSON Converter in Browser',
      intro:
        'Convert delimited CSV or TSV sheets into formatted JSON—or flatten nested JSON objects into Excel-ready CSV with automatic delimiter detection and legacy encoding recovery.',
      steps: [
        'Drop your .csv, .tsv, or .json file, or paste raw text directly.',
        'Pick conversion direction, delimiter style, and UTF-8 BOM toggle.',
        'Copy structured output or download the converted file instantly.',
      ],
      faqs: [
        {
          question: 'Does it automatically detect comma vs semicolon delimiters?',
          answer:
            'Yes, comma, semicolon, tab, and pipe delimiters are auto-detected cleanly.',
        },
        {
          question: 'Can it recover Arabic characters from Windows-1256 CSV exports?',
          answer:
            'Yes, built-in encoding repair decodes legacy Arabic CSVs cleanly without mojibake.',
        },
        {
          question: 'Is my tabular data kept completely private?',
          answer:
            'Always—parsing and serialization run 100% locally in your browser.',
        },
      ],
    },
  },

  'markdown-converter': {
    slug: 'markdown-converter',
    category: 'files',
    toolId: 'txt-markdown-converter',
    relatedSlugs: ['epub-converter', 'pdf-to-word', 'yaml-xml-converter'],
    ar: {
      name: 'تحويل Markdown إلى HTML وPDF والعكس',
      title: 'تحويل Markdown إلى HTML وPDF والعكس أونلاين مجاناً | حلول الصور',
      description:
        'اكتب وحوّل ملفات Markdown وTXT إلى صفحات HTML5 أو مستندات PDF والعكس مع معاينة حية ودعم RTL أونلاين مجاناً داخل متصفحك بخصوصية تامة.',
      keywords: [
        'تحويل Markdown إلى HTML',
        'تحويل Markdown إلى PDF',
        'تحويل HTML إلى Markdown',
        'محرر Markdown عربي أونلاين',
        'markdown converter free',
      ],
      h1: 'تحويل Markdown وTXT إلى HTML وPDF مع معاينة فورية',
      intro:
        'حرّر نصوص Markdown مع معاينة حية فورية، وحوّل مستنداتك إلى HTML نظيف أو PDF أنيق جاهز للنشر، أو اعكس HTML إلى Markdown منظّم محلياً داخل متصفحك.',
      steps: [
        'الصق نص Markdown أو HTML أو ارفع ملف .md أو .txt أو .html.',
        'عاين التنسيق النهائي بالعربية RTL أو الإنجليزية مع عدّ الكلمات.',
        'نزّل الملف بالصيغة المطلوبة (HTML أو PDF أو Markdown أو TXT) فوراً.',
      ],
      faqs: [
        {
          question: 'هل يدعم المحول الجداول وقوالب الأكواد في Markdown (GFM)؟',
          answer:
            'نعم، يدعم العناوين، الجداول، القوائم، الاقتباسات، وكتل الأكواد البرمجية بالكامل.',
        },
        {
          question: 'هل يتم تعقيم HTML الناتج قبل المعاينة أو التحويل؟',
          answer:
            'نعم، يُعقم كود HTML تلقائياً من أي نصوص برمجية خبيثة XSS لحماية المستخدم.',
        },
        {
          question: 'هل يمكنني التحويل من HTML إلى Markdown؟',
          answer:
            'نعم، يتوفر وضع مخصص لتحويل صفحات HTML النظيفة إلى ملفات Markdown مرتبة.',
        },
      ],
    },
    en: {
      name: 'TXT & Markdown ↔ HTML / PDF',
      title: 'Markdown to HTML, PDF & HTML to Markdown Online Free | Image Solutions',
      description:
        'Convert Markdown and plain text to sanitized HTML5 or clean PDF and back online for free. Live RTL/LTR preview inside your browser with zero uploads.',
      keywords: [
        'markdown to html online',
        'markdown to pdf free',
        'html to markdown converter',
        'gfm markdown preview',
        'txt to pdf browser',
      ],
      h1: 'Convert Markdown & TXT to HTML / PDF and Back Locally',
      intro:
        'Write or import GitHub-flavored Markdown and export sanitized HTML5 or paginated PDFs—or turn existing HTML pages back into tidy Markdown inside your browser.',
      steps: [
        'Paste Markdown/HTML content or upload a .md, .txt, or .html file.',
        'Inspect the live RTL/LTR preview and switch output format.',
        'Copy clean markup or download HTML, PDF, or Markdown immediately.',
      ],
      faqs: [
        {
          question: 'Are tables, blockquotes, and fenced code blocks supported?',
          answer:
            'Yes, full GFM Markdown syntax including tables, links, lists, and code blocks is parsed cleanly.',
        },
        {
          question: 'Is HTML sanitized against scripts during conversion?',
          answer:
            'Yes, strict sanitization removes unsafe script tags and inline event handlers.',
        },
        {
          question: 'Does conversion work offline once loaded?',
          answer:
            'Yes, all parsing and PDF rendering execute strictly client-side.',
        },
      ],
    },
  },

  'file-metadata-inspector': {
    slug: 'file-metadata-inspector',
    category: 'files',
    toolId: 'file-metadata-inspector',
    relatedSlugs: ['file-hash-compare', 'remove-exif', 'redact-pdf'],
    ar: {
      name: 'فحص البصمة الوصفية والبيانات المخفية للملفات',
      title: 'فحص البيانات الوصفية والبصمة الثنائية للملفات أونلاين مجاناً | حلول الصور',
      description:
        'اكشف النوع الحقيقي للملفات عبر Magic Bytes، وافحص بيانات EXIF وPDF وDOCX المخفية، واحسب بصمات SHA-256 محلياً داخل متصفحك مجاناً بخصوصية تامة.',
      keywords: [
        'فحص البيانات الوصفية للملفات',
        'معرفة نوع الملف الحقيقي Magic Bytes',
        'فحص Metadata ملف PDF وصور',
        'كشف البيانات المخفية في الملفات',
        'file metadata inspector',
      ],
      h1: 'فحص البيانات الوصفية والمؤشر الثنائي (Magic Bytes) للملفات',
      intro:
        'افحص أي ملف لاكتشاف صيغته الحقيقية من ترويسته الثنائية بعيداً عن تغيير الامتداد، واقرأ بيانات EXIF أو خصائص PDF/Office المخفية وبصمة SHA-256 محلياً بأمان.',
      steps: [
        'اسحب أي ملف (صورة، PDF، مستند، أرشيف، أو ملف ثنائي) إلى منطقة الفحص.',
        'راجع ترويسة البايتات الأولى Magic Bytes ونوع MIME الحقيقي وحقول البيانات الوصفية.',
        'صدّر تقرير الفحص بصيغة JSON أو TXT أو تحقق من البصمة الأمنية.',
      ],
      faqs: [
        {
          question: 'لماذا يفيد فحص Magic Bytes عند الشك في ملف؟',
          answer:
            'لأنه يكشف الهوية الثنائية الحقيقية للملف حتى لو غيّر المرسل امتداد الملف أو اسمه يدوياً.',
        },
        {
          question: 'هل يقرأ الفاحص بيانات المؤلف داخل مستندات PDF وDOCX؟',
          answer:
            'نعم، يعرض الفاحص العنوان والمؤلف وتاريخ الإنشاء والبرنامج المستخدم من داخل المستند.',
        },
        {
          question: 'هل يُرفع الملف المشتبه فيه أو الحساس إلى خادم للفحص؟',
          answer:
            'لا نهائياً، يُقرأ أول 64 كيلوبايت والبنية الداخلية محلياً فقط دون مغادرة جهازك.',
        },
      ],
    },
    en: {
      name: 'File Metadata & Magic-Bytes Inspector',
      title: 'File Metadata & Magic-Bytes Inspector Online Free | Image Solutions',
      description:
        'Inspect true file types via Magic Bytes headers, audit embedded PDF/DOCX/EXIF metadata, and compute SHA-256 digests 100% locally in your browser for free.',
      keywords: [
        'file metadata inspector',
        'magic bytes file checker',
        'detect true file type',
        'inspect pdf docx properties',
        'browser file auditor',
      ],
      h1: 'Inspect True File Signatures (Magic Bytes) & Hidden Metadata',
      intro:
        'Verify whether a file matches its extension by reading raw Magic Bytes headers, extracting hidden PDF/Office/image properties, and generating SHA-256 checksums privately in browser.',
      steps: [
        'Drop any image, PDF, Office doc, archive, or binary file into the inspector.',
        'Review true detected MIME type, hex header signature, and embedded metadata keys.',
        'Export a clean JSON audit report or copy verified file hashes.',
      ],
      faqs: [
        {
          question: 'How does Magic Bytes inspection catch renamed files?',
          answer:
            'It reads binary file header signatures directly rather than trusting the filename extension.',
        },
        {
          question: 'What hidden metadata can it uncover?',
          answer:
            'It inspects camera EXIF details, PDF author/producer properties, DOCX core.xml tags, and archive contents.',
        },
        {
          question: 'Are inspected files ever sent over the network?',
          answer:
            'Never. Header analysis and hashing execute 100% locally inside your browser.',
        },
      ],
    },
  },

  'office-document-converter': {
    slug: 'office-document-converter',
    category: 'files',
    toolId: 'office-to-pdf',
    relatedSlugs: ['opendocument-converter', 'word-to-pdf', 'csv-to-excel'],
    ar: {
      name: 'تحويل مستندات Office وOpenDocument إلى PDF وصور',
      title: 'تحويل مستندات Office وODF إلى PDF وصور أونلاين مجاناً | حلول الصور',
      description:
        'حوّل مستندات Word DOCX وExcel XLSX وPowerPoint PPTX وملفات OpenDocument إلى PDF أو صور PNG عالية الدقة أونلاين مجاناً داخل متصفحك بخصوصية تامة.',
      keywords: [
        'تحويل مستندات Office إلى PDF',
        'تحويل ملفات Word وExcel إلى PDF',
        'تحويل مستندات العمل إلى صور',
        'office to pdf online free',
        'convert docx xlsx pptx browser',
      ],
      h1: 'تحويل مستندات Office (DOCX / XLSX / PPTX) وODF إلى PDF وصور',
      intro:
        'محول مكتبي شامل يعمل بالكامل داخل متصفحك لتحويل مستندات Word وجداول Excel وعروض PowerPoint وملفات OpenDocument إلى PDF أو صفحات صور منفصلة جاهزة للمشاركة.',
      steps: [
        'ارفع مستند DOCX أو XLSX أو PPTX أو ODT/ODS/ODP من جهازك.',
        'اختر صيغة التصدير (PDF أو صور PNG/JPG) وضبط اتجاه الصفحة.',
        'نفّذ التحويل المحلي ونزّل النتيجة منفردة أو في ملف ZIP.',
      ],
      faqs: [
        {
          question: 'هل أحتاج لتثبيت حزمة Microsoft Office لاستخدام المحول؟',
          answer:
            'لا نهائياً، يحلّل المحرك حزم XML داخل المستندات المكتبية مباشرة في المتصفح.',
        },
        {
          question: 'هل يمكن تصدير كل صفحة من المستند المكتبي كصورة مستقلة؟',
          answer:
            'نعم، يمكنك اختيار التصدير كملف PDF موحد أو كصور PNG/JPG عالية الدقة.',
        },
        {
          question: 'هل تدعم الأداة ملفات اللغة العربية RTL؟',
          answer:
            'نعم، تحترم المحركات النصوص العربية وتضمينها السليم أثناء التصيير.',
        },
      ],
    },
    en: {
      name: 'Office & ODF to PDF and Images Converter',
      title: 'Convert Office (DOCX, XLSX, PPTX) & ODF to PDF/Images Free | Image Solutions',
      description:
        'Convert Word, Excel, PowerPoint, and OpenDocument files to PDF or high-DPI images online for free inside your browser with complete local privacy.',
      keywords: [
        'office to pdf online',
        'convert docx xlsx to images',
        'opendocument to pdf free',
        'office converter no upload',
        'document to png converter',
      ],
      h1: 'Convert Office & OpenDocument Files to PDF and Images Locally',
      intro:
        'Turn Microsoft Office (.docx, .xlsx, .pptx) and OpenDocument (.odt, .ods, .odp) files into clean PDFs or crisp PNG/JPG pages inside your browser with zero software installs.',
      steps: [
        'Drop your Office or OpenDocument file into the browser converter.',
        'Choose PDF or Image export and review parsed content preview.',
        'Download the finished PDF document or ZIP bundle of page images.',
      ],
      faqs: [
        {
          question: 'Does this require Microsoft Office or cloud servers?',
          answer:
            'No, XML-based Office and ODF containers are parsed natively inside your browser.',
        },
        {
          question: 'Can I convert spreadsheets or presentations into PNG images?',
          answer:
            'Yes, you can export either multi-page PDFs or individual PNG/JPG images.',
        },
        {
          question: 'Are internal business files uploaded anywhere?',
          answer:
            'Never. All parsing and rendering stay strictly on your machine.',
        },
      ],
    },
  },

  'opendocument-converter': {
    slug: 'opendocument-converter',
    category: 'files',
    toolId: 'opendocument-converter',
    relatedSlugs: ['office-document-converter', 'csv-to-excel', 'pdf-to-word'],
    ar: {
      name: 'محول مستندات OpenDocument (ODT / ODS / ODP)',
      title: 'محول ملفات OpenDocument (ODT / ODS / ODP) أونلاين مجاناً | حلول الصور',
      description:
        'حوّل ملفات LibreOffice وOpenOffice بصيغ ODT وODS وODP إلى Word وExcel وPowerPoint وPDF والعكس أونلاين مجاناً داخل متصفحك بخصوصية تامة.',
      keywords: [
        'تحويل ODT إلى Word',
        'تحويل ODS إلى Excel',
        'تحويل ODP إلى PowerPoint',
        'فتح وتحويل OpenDocument أونلاين',
        'odt to docx converter free',
      ],
      h1: 'تحويل ملفات OpenDocument (ODT / ODS / ODP) إلى Office وPDF',
      intro:
        'مترجم فوري لصيغ LibreOffice المفتوحة (ODT وODS وODP) لتحويلها إلى صيغ Microsoft Office (DOCX وXLSX وPPTX) أو PDF وHTML محلياً مع تحويل عكسي سلس.',
      steps: [
        'اختر ملف ODT أو ODS أو ODP (أو ملف Office لتحويله إلى OpenDocument).',
        'حدد صيغة الإخراج المطلوبة وعاين المحتوى المستخرج.',
        'اضغط تحويل وحمّل الملف المتوافق فوراً.',
      ],
      faqs: [
        {
          question: 'هل تحوّل الأداة ملفات DOCX إلى ODT وXLSX إلى ODS أيضاً؟',
          answer:
            'نعم، التحويل ثنائي الاتجاه بين صيغ Microsoft Office وصيغ OpenDocument القياسية.',
        },
        {
          question: 'هل تبقى الجداول والأوراق سليمة عند تحويل ODS إلى Excel؟',
          answer:
            'نعم، تُنقل جميع الصفوف والأعمدة وأوراق العمل بدقة كاملة.',
        },
        {
          question: 'هل يتم التحويل دون الحاجة لتحميل LibreOffice؟',
          answer:
            'نعم، يقرأ المتصفح ملفات ODF ويبني مخرجاتها محلياً دون تثبيت برامج.',
        },
      ],
    },
    en: {
      name: 'OpenDocument Converter (ODT / ODS / ODP)',
      title: 'OpenDocument Converter (ODT, ODS, ODP ↔ Office / PDF) Free | Image Solutions',
      description:
        'Convert LibreOffice & OpenOffice ODT, ODS, and ODP files to DOCX, XLSX, PPTX, PDF, or HTML online for free inside your browser with full privacy.',
      keywords: [
        'odt to docx online',
        'ods to xlsx converter',
        'odp to pptx free',
        'opendocument to pdf',
        'convert libreoffice files',
      ],
      h1: 'Bidirectional OpenDocument Converter (ODT / ODS / ODP)',
      intro:
        'Bridge OpenDocument (.odt, .ods, .odp) and Microsoft Office (.docx, .xlsx, .pptx) formats effortlessly inside your browser—with PDF and HTML export support and zero server uploads.',
      steps: [
        'Upload your ODT, ODS, ODP, or Office document into the browser.',
        'Select your target Office, OpenDocument, HTML, or PDF output format.',
        'Convert locally and download the cleanly structured file.',
      ],
      faqs: [
        {
          question: 'Can I convert DOCX to ODT as well as ODT to DOCX?',
          answer:
            'Yes, conversion works bidirectionally between OpenDocument and Microsoft Office formats.',
        },
        {
          question: 'Are multi-sheet ODS spreadsheets preserved when exported to XLSX?',
          answer:
            'Yes, every worksheet tab and cell value transfers cleanly.',
        },
        {
          question: 'Do my documents stay private?',
          answer:
            'Yes, everything runs locally in your browser without server transfers.',
        },
      ],
    },
  },

  'csv-to-excel': {
    slug: 'csv-to-excel',
    category: 'files',
    toolId: 'excel-csv-converter',
    relatedSlugs: ['csv-to-json', 'extract-tables-pdf', 'sql-converter'],
    ar: {
      name: 'تحويل CSV إلى Excel والعكس',
      title: 'تحويل CSV إلى Excel والعكس أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'حوّل ملفات CSV وTSV إلى مصنفات Excel (XLSX) وODS والعكس مع إصلاح الترميز العربي Windows-1256 أونلاين مجاناً داخل متصفحك بخصوصية تامة.',
      keywords: [
        'تحويل CSV إلى Excel',
        'تحويل Excel إلى CSV',
        'تحويل XLSX إلى CSV عربي',
        'إصلاح حروف CSV العربية في إكسل',
        'csv to excel online free',
      ],
      h1: 'التحويل الثنائي بين CSV وExcel (XLSX / ODS) مع دعم العربية',
      intro:
        'حوّل ملفات CSV الفاصلة إلى ملفات Excel (.xlsx أو .ods) حقيقية بضبط عرض الأعمدة وتجميد الصف الأول، أو صدّر أوراق Excel إلى ملف CSV بترميز UTF-8 BOM سليم للعربية.',
      steps: [
        'ارفع ملف CSV أو TSV أو Excel (.xlsx / .ods) إلى مساحة العمل.',
        'اضبط الفاصل وإعدادات الترميز العربي واختر الورقة عند التصدير من Excel.',
        'نزّل مصنف XLSX/ODS أو ملف CSV المتوافق فوراً.',
      ],
      faqs: [
        {
          question: 'كيف تتغلب الأداة على مشكلة الحروف العربية المرموزة عند فتح CSV في Excel؟',
          answer:
            'تكتشف الترميز الأصلي وتُرفق علامة UTF-8 BOM القياسية ليتعرف Microsoft Excel على الحروف العربية تلقائياً.',
        },
        {
          question: 'هل تحوّل الأداة جميع أوراق Excel إلى ملفات CSV منفصلة؟',
          answer:
            'نعم، يمكنك اختيار أي ورقة عمل أو تنزيل جميع الأوراق معاً في ملف ZIP.',
        },
        {
          question: 'هل بيانات الجداول والرواتب آمنة في هذا المحول؟',
          answer:
            'آمنة تماماً لأن المعالجة تتم محلياً 100% في متصفحك دون اتصال بأي خادم.',
        },
      ],
    },
    en: {
      name: 'CSV ↔ Excel (.xlsx / .ods) Converter',
      title: 'Convert CSV to Excel (XLSX) & Excel to CSV Online Free | Image Solutions',
      description:
        'Bidirectional CSV/TSV ↔ Excel (.xlsx / .ods) converter with Arabic Windows-1256 repair and UTF-8 BOM support. Fast 100% local browser processing.',
      keywords: [
        'csv to excel online',
        'excel to csv converter',
        'xlsx to csv utf8 bom',
        'fix arabic csv in excel',
        'ods to csv free',
      ],
      h1: 'Bidirectional CSV ↔ Excel (.xlsx / .ods) Spreadsheet Converter',
      intro:
        'Convert CSV/TSV data into clean Excel (.xlsx) or OpenDocument (.ods) workbooks—or export Excel sheets to properly encoded UTF-8 BOM CSV files right inside your browser.',
      steps: [
        'Load your CSV, TSV, XLSX, or ODS file into the browser workspace.',
        'Review auto-detected delimiters, Arabic encoding, and sheet tabs.',
        'Download clean .xlsx, .ods, or UTF-8 BOM .csv files immediately.',
      ],
      faqs: [
        {
          question: 'Why do exported CSV files open cleanly in Excel with Arabic text?',
          answer:
            'We include a UTF-8 BOM header by default so Excel automatically picks UTF-8 instead of legacy ANSI codepages.',
        },
        {
          question: 'Can I convert multi-tab Excel files to CSV?',
          answer:
            'Yes, choose any single tab or batch-export every sheet into a ZIP archive.',
        },
        {
          question: 'Do spreadsheet files leave my device?',
          answer:
            'No, all binary XLSX/ODS and text CSV parsing executes strictly locally.',
        },
      ],
    },
  },

  'archive-extractor-compressor': {
    slug: 'archive-extractor-compressor',
    category: 'files',
    toolId: 'archive-zip-manager',
    relatedSlugs: ['split-merge-files', 'file-hash-compare', 'bulk-image-processor'],
    ar: {
      name: 'ضغط وفك ضغط الأرشيف (ZIP / TAR / TAR.GZ)',
      title: 'ضغط وفك ضغط ZIP وTAR وTAR.GZ أونلاين مجاناً | حلول الصور',
      description:
        'افتح وعاين محتويات ملفات ZIP وTAR وTAR.GZ واستخرج الملفات أو أنشئ أرشيفاً مضغوطاً وحوّل الصيغ أونلاين مجاناً داخل متصفحك بخصوصية تامة.',
      keywords: [
        'فك ضغط ZIP أونلاين',
        'ضغط الملفات إلى ZIP',
        'فتح ملفات TAR.GZ في المتصفح',
        'تحويل TAR إلى ZIP',
        'archive extractor online free',
      ],
      h1: 'فك ضغط وإنشاء وتحويل أرشيفات ZIP وTAR وTAR.GZ محلياً',
      intro:
        'تصفّح الملفات داخل الأرشيفات المضغوطة قبل استخراجها مع حماية أمنية ضد مسارات الاختراق Zip-Slip، أو أنشئ حزم ZIP وTAR.GZ جديدة وحوّل بينها في المتصفح.',
      steps: [
        'اسحب أرشيف ZIP/TAR/TAR.GZ لفتحه، أو أضف عدة ملفات لإنشاء أرشيف جديد.',
        'استعرض شجرة الملفات والأحجام أو حدد الصيغة الهدف للتحويل.',
        'استخرج أي ملف منفرد أو نزّل الأرشيف الكامل بضغطة واحدة.',
      ],
      faqs: [
        {
          question: 'هل يفحص فك الضغط مسارات الملفات الخطرة (Zip Slip)؟',
          answer:
            'نعم، يعقّم المحرك جميع أسماء المسارات ويرفض مسارات الاختراق ../ تلقائياً لحماية جهازك.',
        },
        {
          question: 'هل يمكنني تحويل أرشيف TAR.GZ إلى ZIP مباشرة في المتصفح؟',
          answer:
            'نعم، يفك الضغط تيار GZIP وTAR ثم يعيد تجميعه في ملف ZIP قياسي محلياً.',
        },
        {
          question: 'هل تُرفع ملفاتي المضغوطة لفك الضغط على خادم؟',
          answer:
            'لا نهائياً، كل عمليات الضغط وفك الضغط تتم داخل ذاكرة المتصفح عبر Compression Streams وJSZip.',
        },
      ],
    },
    en: {
      name: 'ZIP / TAR / TAR.GZ Archive Manager',
      title: 'Extract & Compress ZIP, TAR, TAR.GZ Archives Online Free | Image Solutions',
      description:
        'Inspect, extract, create, and convert ZIP, TAR, GZ, and TAR.GZ archives inside your browser for free with Zip-Slip path sanitization and zero uploads.',
      keywords: [
        'extract zip online',
        'open tar.gz in browser',
        'compress files to zip',
        'convert tar.gz to zip',
        'local archive manager free',
      ],
      h1: 'Extract, Compress & Convert ZIP, TAR & TAR.GZ Archives Locally',
      intro:
        'Browse compressed archive trees safely before extracting, repackage TAR.GZ packages into universal ZIP files, or compress multiple files into one bundle inside your browser.',
      steps: [
        'Drop a ZIP, TAR, GZ, or TAR.GZ archive to inspect—or drop files to pack a new archive.',
        'Preview file entries, sizes, and sanitized folder paths.',
        'Extract individual files or export a clean ZIP / TAR.GZ bundle.',
      ],
      faqs: [
        {
          question: 'Does the archive extractor protect against Zip-Slip paths?',
          answer:
            'Yes, all member paths are sanitized to strip leading slashes and parent directory traversals.',
        },
        {
          question: 'Can I convert a Linux .tar.gz archive into a Windows .zip file?',
          answer:
            'Yes, upload your .tar.gz and convert it directly into a standard ZIP archive locally.',
        },
        {
          question: 'Are compressed archives ever uploaded to remote servers?',
          answer:
            'Never. Decompression and packing run strictly inside your browser.',
        },
      ],
    },
  },

  'epub-converter': {
    slug: 'epub-converter',
    category: 'files',
    toolId: 'epub-ebook-converter',
    relatedSlugs: ['markdown-converter', 'pdf-to-word', 'extract-text-pdf'],
    ar: {
      name: 'قارئ ومحول الكتب الإلكترونية EPUB',
      title: 'محول وقارئ الكتب الإلكترونية EPUB أونلاين مجاناً | حلول الصور',
      description:
        'اقرأ وحوّل كتب EPUB إلى PDF وHTML5 وMarkdown وTXT، أو اصنع كتاب EPUB من ملفات Markdown وHTML أونلاين مجاناً داخل متصفحك بخصوصية تامة.',
      keywords: [
        'تحويل EPUB إلى PDF',
        'قارئ كتب EPUB أونلاين',
        'تحويل Markdown إلى EPUB',
        'تحويل EPUB إلى HTML وTXT',
        'epub converter online free',
      ],
      h1: 'قارئ ومحول الكتب الإلكترونية (EPUB ↔ PDF / HTML / Markdown)',
      intro:
        'استعرض فصول وبيانات الكتب الإلكترونية EPUB محلياً وحوّلها إلى PDF أو HTML5 أو Markdown، أو أنشئ كتاباً إلكترونياً EPUB مع فهرس فصول تلقائي من نصوصك.',
      steps: [
        'افتح ملف .epub للقراءة والتحويل، أو أدخل محتوى Markdown/HTML لبناء كتاب EPUB.',
        'راجع فهرس الفصول والغلاف وبيانات المؤلف واللغة (عربي/إنجليزي).',
        'صدّر الكتاب بصيغة PDF أو HTML أو Markdown أو .epub جاهز للقارئات.',
      ],
      faqs: [
        {
          question: 'هل يحافظ محول EPUB على اتجاه الكتب العربية من اليمين لليسار؟',
          answer:
            'نعم، يدعم ضبط اتجاه RTL في خصائص الحزمة وملفات XHTML والفهرس للكتب العربية.',
        },
        {
          question: 'هل يمكن تحويل مقال أو مستند Markdown طويل إلى كتاب EPUB؟',
          answer:
            'نعم، يقسّم المحرك المستند تلقائياً بناءً على العناوين إلى فصول مترابطة بجدول محتويات.',
        },
        {
          question: 'هل يعمل المحول دون تثبيت قارئ كتب؟',
          answer:
            'نعم، يمكنك معاينة الفصول وتصديرها محلياً داخل المتصفح.',
        },
      ],
    },
    en: {
      name: 'EPUB eBook Converter',
      title: 'EPUB to PDF, HTML, Markdown & Creator Online Free | Image Solutions',
      description:
        'Read and convert EPUB eBooks to PDF, HTML5, Markdown, or TXT—or build EPUB books from Markdown/HTML locally in your browser with RTL Arabic support.',
      keywords: [
        'epub to pdf online',
        'convert markdown to epub',
        'epub reader converter',
        'epub to html markdown',
        'create epub ebook free',
      ],
      h1: 'EPUB eBook Reader & Bidirectional Converter in Browser',
      intro:
        'Inspect EPUB chapters, metadata, and tables of contents locally—convert eBooks to clean PDF, HTML5, or Markdown, or package Markdown articles into valid EPUB files.',
      steps: [
        'Load an .epub book or input Markdown/HTML content to package.',
        'Inspect chapter navigation, book metadata, and RTL/LTR direction.',
        'Download clean PDF, HTML5, Markdown, or packaged .epub output.',
      ],
      faqs: [
        {
          question: 'Does EPUB conversion support Arabic RTL books?',
          answer:
            'Yes, both reader parsing and EPUB package building support RTL spine direction and Arabic UTF-8 typography.',
        },
        {
          question: 'Can I turn a Markdown manuscript into a chaptered EPUB?',
          answer:
            'Yes, headings automatically split into navigable chapters with an EPUB table of contents.',
        },
        {
          question: 'Are DRM-free books processed locally?',
          answer:
            'Yes, everything runs inside your browser with zero uploads.',
        },
      ],
    },
  },

  'yaml-xml-converter': {
    slug: 'yaml-xml-converter',
    category: 'files',
    toolId: 'data-format-converter',
    relatedSlugs: ['csv-to-json', 'sql-converter', 'markdown-converter'],
    ar: {
      name: 'محول وتنسيق YAML وXML وJSON وINI',
      title: 'تحويل وتنسيق YAML وXML وJSON وINI أونلاين مجاناً | حلول الصور',
      description:
        'حوّل ونقّح صيغ البيانات والإعدادات YAML ↔ JSON ↔ XML ↔ INI / .env مع كشف أخطاء البنية أونلاين مجاناً داخل متصفحك بخصوصية تامة.',
      keywords: [
        'تحويل YAML إلى JSON',
        'تحويل XML إلى JSON',
        'تحويل JSON إلى YAML وXML',
        'تنسيق ملفات INI و.env',
        'yaml xml json converter',
      ],
      h1: 'محول وتنسيق البيانات المهيكلة (JSON ↔ YAML ↔ XML ↔ INI)',
      intro:
        'حوّل بسلاسة بين ملفات الإعدادات والبرمجة الشائعة: JSON وYAML وXML وملفات INI / .env محلياً داخل متصفحك دون تسريب مفاتيح أو إعدادات السيرفر.',
      steps: [
        'الصق النص أو ارفع ملف .json أو .yaml أو .xml أو .ini/.env.',
        'اختر صيغة الهدف وتحقق من خلو البنية من أخطاء الصياغة.',
        'انسخ المخرج المنسّق فوراً أو نزّله بالامتداد الصحيح.',
      ],
      faqs: [
        {
          question: 'هل يفحص المحول صيغ XML لمنع ثغرات الكيانات الخارجية (XXE)؟',
          answer:
            'نعم، يتم التحليل داخل المتصفح بمحلل آمن يتجاهل تعريفات الكيانات الخطرة DOCTYPE.',
        },
        {
          question: 'هل ملفات .env وإعدادات السيرفر آمنة عند لصقها هنا؟',
          answer:
            'آمنة 100% لأن التحويل يجري داخل متصفحك فقط دون أي اتصال خارجي أو تسجيل للبيانات.',
        },
        {
          question: 'هل يدعم التنسيق التحقق من صحة JSON وتجميله؟',
          answer:
            'نعم، ينبهك فوراً لأي فاصلة زائدة أو قوس ناقص مع تجميل أو ضغط الكود.',
        },
      ],
    },
    en: {
      name: 'JSON ↔ YAML ↔ XML ↔ INI / .env Converter',
      title: 'YAML, XML, JSON & INI / .env Converter Online Free | Image Solutions',
      description:
        'Convert and validate JSON, YAML, XML, and INI / .env configuration files bidirectionally inside your browser for free with zero server logging.',
      keywords: [
        'yaml to json online',
        'xml to json converter',
        'json to yaml free',
        'ini env converter',
        'format validate yaml xml',
      ],
      h1: 'Convert & Format JSON, YAML, XML & INI / .env Safely Locally',
      intro:
        'Translate structured developer configs and API payloads between JSON, YAML, XML, and INI/.env formats entirely inside your browser—keeping sensitive config data off external servers.',
      steps: [
        'Paste config text or upload .json, .yaml, .yml, .xml, .ini, or .env files.',
        'Pick your target serialization format and verify clean syntax.',
        'Copy formatted code or download the converted config file.',
      ],
      faqs: [
        {
          question: 'Are .env secrets or API config files sent to any server?',
          answer:
            'Never. Parsing and conversion execute 100% client-side with zero telemetry or network requests.',
        },
        {
          question: 'Does XML parsing block unsafe DOCTYPE entity expansion?',
          answer:
            'Yes, safe in-browser parsing ignores external entity resolution.',
        },
        {
          question: 'Can I also minify or pretty-print JSON and XML?',
          answer:
            'Yes, instant formatting and indentation controls are built right in.',
        },
      ],
    },
  },

  'sql-converter': {
    slug: 'sql-converter',
    category: 'files',
    toolId: 'sql-sqlite-converter',
    relatedSlugs: ['csv-to-json', 'csv-to-excel', 'yaml-xml-converter'],
    ar: {
      name: 'محول قواعد بيانات SQL إلى CSV وJSON وExcel',
      title: 'تحويل ملفات SQL Dump إلى CSV وJSON وExcel أونلاين مجاناً | حلول الصور',
      description:
        'حوّل تفريغات SQL (CREATE/INSERT) لـ MySQL وPostgreSQL وSQLite إلى جداول CSV وJSON وExcel والعكس أونلاين مجاناً داخل متصفحك بخصوصية تامة.',
      keywords: [
        'تحويل SQL إلى CSV',
        'تحويل SQL إلى Excel',
        'تحويل SQL إلى JSON',
        'تحويل CSV وJSON إلى أوامر INSERT SQL',
        'sql dump converter online',
      ],
      h1: 'تحويل تفريغات SQL إلى CSV وJSON وExcel وإنشاء جمل INSERT',
      intro:
        'استخرج الجداول والصفوف من ملفات .sql الكبيرة (MySQL / PostgreSQL / SQLite) وصدّرها إلى Excel أو CSV أو JSON، أو حوّل جداولك إلى أوامر CREATE وINSERT SQL جاهزة محلياً.',
      steps: [
        'اختر الاتجاه: SQL إلى جداول، أو CSV/JSON/Excel إلى أوامر SQL.',
        'اختر لهجة قاعدة البيانات (PostgreSQL، MySQL، أو SQLite) وراجع الجداول المكتشفة.',
        'نزّل الجدول بصيغة CSV/JSON/XLSX أو انسخ أوامر SQL الناتجة.',
      ],
      faqs: [
        {
          question: 'ما لهجات SQL المدعومة في المحول؟',
          answer:
            'يدعم أوامر PostgreSQL وMySQL/MariaDB وSQLite القياسية بما فيها النصوص العربية المُهَرّبة.',
        },
        {
          question: 'هل أستطيع تحويل ملف SQL يحتوي على عدة جداول مرة واحدة؟',
          answer:
            'نعم، يكتشف المحرك كل جدول ويسمح بمعاينته أو تصدير جميع الجداول في ملف ZIP أو Excel واحد.',
        },
        {
          question: 'هل بيانات قاعدة البيانات آمنة عند استخدام الأداة؟',
          answer:
            'نعم، يجري التحليل والاستخراج 100% محلياً داخل متصفحك دون رفع ملف .sql لأي خادم.',
        },
      ],
    },
    en: {
      name: 'SQL Dump ↔ CSV / JSON / Excel Converter',
      title: 'Convert SQL Dump to CSV, JSON & Excel Online Free | Image Solutions',
      description:
        'Parse MySQL, PostgreSQL, and SQLite .sql dumps into CSV, JSON, and Excel (.xlsx) sheets—or generate clean SQL INSERT scripts locally in your browser.',
      keywords: [
        'sql to csv online',
        'sql dump to excel',
        'sql to json converter',
        'json to sql insert generator',
        'local sql parser free',
      ],
      h1: 'Convert SQL Dumps to CSV, JSON & Excel — and Back Locally',
      intro:
        'Extract tables from .sql backup dumps directly into Excel, JSON, or CSV without spinning up a database server—or turn CSV/JSON arrays into clean PostgreSQL, MySQL, or SQLite INSERT statements.',
      steps: [
        'Pick SQL → Tabular or Tabular → SQL mode and paste or upload your file.',
        'Select dialect (PostgreSQL, MySQL, SQLite) and preview parsed tables.',
        'Export individual tables to CSV/JSON/XLSX or download all tables as a ZIP.',
      ],
      faqs: [
        {
          question: 'Can a multi-table SQL dump be exported all at once?',
          answer:
            'Yes, parsed tables can be browsed individually or batch-exported into a single ZIP bundle or multi-sheet XLSX.',
        },
        {
          question: 'Does SQL generation escape quotes and Arabic strings properly?',
          answer:
            'Yes, string literals and dialect identifiers are properly escaped to avoid syntax errors.',
        },
        {
          question: 'Are database backups ever uploaded online?',
          answer:
            'Never. SQL parsing runs strictly inside your browser.',
        },
      ],
    },
  },

  'subtitle-sync-editor': {
    slug: 'subtitle-sync-editor',
    category: 'files',
    toolId: 'subtitle-srt-vtt-converter',
    relatedSlugs: ['markdown-converter', 'file-metadata-inspector', 'yaml-xml-converter'],
    ar: {
      name: 'تعديل ومزامنة وتحويل ملفات الترجمة SRT وWebVTT',
      title: 'تعديل ومزامنة ملفات الترجمة SRT وWebVTT وASS أونلاين مجاناً | حلول الصور',
      description:
        'حوّل بين ملفات الترجمة SRT وWebVTT وASS وLRC، وقدّم أو أخّر التوقيت بالميلي ثانية مع إصلاح ترميز الترجمة العربية Windows-1256 مجاناً محلياً.',
      keywords: [
        'تحويل SRT إلى WebVTT',
        'مزامنة ملف الترجمة',
        'تقديم وتأخير توقيت الترجمة SRT',
        'إصلاح حروف الترجمة العربية',
        'subtitle sync editor online',
      ],
      h1: 'تحويل ومزامنة ملفات الترجمة (SRT ↔ WebVTT ↔ ASS ↔ LRC)',
      intro:
        'عالج تأخير أو سبق الترجمة عبر إزاحة التوقيت بدقة الميلي ثانية، وحوّل بين SRT وWebVTT وASS وLRC مع استعادة النصوص العربية من ترميز Windows-1256 وإزالة الوسوم الزائدة.',
      steps: [
        'ارفع ملف الترجمة (.srt، .vtt، .ass، .lrc) أو الصق الأسطر الزمنية.',
        'أدخل مقدار الإزاحة بالثواني (+ أو -) واختر صيغة الهدف وخيار إصلاح العربية.',
        'عاين الأسطر بعد المزامنة وحمّل ملف الترجمة الجاهز.',
      ],
      faqs: [
        {
          question: 'كيف أصلح مشكلة ظهور الترجمة العربية برموز غير مفهومة؟',
          answer:
            'يفحص المحرك الملف تلقائياً ويفك ترميز Windows-1256 العربي ويحوله إلى UTF-8 نظيف مع خيار RTL.',
        },
        {
          question: 'هل يمكن تقديم أو تأخير الترجمة بمقدار أجزاء من الثانية؟',
          answer:
            'نعم، اكتب الإزاحة مثل 1.5 أو -0.75 ثانية وسيتم تحديث كل أسطر التوقيت بدقة تامة.',
        },
        {
          question: 'هل تحذف الأداة وسوم الألوان والتنسيق مثل <i> و{...} من ASS؟',
          answer:
            'نعم، يتوفر خيار تنظيف الوسوم الزائدة لتحصل على ترجمة نقية ومقروءة.',
        },
      ],
    },
    en: {
      name: 'Subtitle Converter & Time-Shift Sync',
      title: 'Subtitle Converter & Time-Shift Sync (SRT, WebVTT, ASS, LRC) Free | Image Solutions',
      description:
        'Convert subtitles between SRT, WebVTT, ASS, and LRC, shift cue timing by milliseconds, and repair Arabic Windows-1256 subtitle encoding locally for free.',
      keywords: [
        'srt to vtt converter',
        'shift subtitle timing online',
        'fix arabic subtitle encoding',
        'ass to srt converter',
        'subtitle sync editor free',
      ],
      h1: 'Convert & Time-Shift Subtitles (SRT ↔ WebVTT ↔ ASS ↔ LRC)',
      intro:
        'Fix out-of-sync movie or course captions with millisecond time offsets, convert seamlessly between SRT, WebVTT, ASS, and LRC, and repair garbled legacy Arabic encodings inside your browser.',
      steps: [
        'Upload your .srt, .vtt, .ass, or .lrc subtitle file or paste raw cues.',
        'Enter positive/negative seconds to shift timing and select target format.',
        'Review synced timestamps and download your clean subtitle file.',
      ],
      faqs: [
        {
          question: 'Can this repair unreadable Arabic subtitles from older Windows PCs?',
          answer:
            'Yes, Windows-1256 encoding detection restores proper Arabic script and exports UTF-8 cleanly.',
        },
        {
          question: 'Can I strip styling tags like {\\an8} or <i> while converting?',
          answer:
            'Yes, toggle Tag Cleanup to remove formatting markup automatically.',
        },
        {
          question: 'Does subtitle syncing run privately in the browser?',
          answer:
            'Yes, all time math and encoding repair happen 100% locally.',
        },
      ],
    },
  },

  'file-hash-compare': {
    slug: 'file-hash-compare',
    category: 'files',
    toolId: 'file-hash-compare-split',
    relatedSlugs: ['split-merge-files', 'file-metadata-inspector', 'archive-extractor-compressor'],
    workbenchPreset: { fileStage4SubMode: 'checksum' },
    ar: {
      name: 'فحص التجزئة Hash والمقارنة الثنائية للملفات',
      title: 'فحص التجزئة SHA-256 وMD5 والمقارنة الثنائية للملفات أونلاين مجاناً | حلول الصور',
      description:
        'احسب بصمات SHA-256 وSHA-512 وMD5 وCRC-32 وقارن أي ملفين بايت ببايت لاكتشاف أول اختلاف أونلاين مجاناً داخل متصفحك بخصوصية تامة.',
      keywords: [
        'حساب بصمة SHA-256 للملف',
        'التحقق من سلامة الملفات MD5',
        'مقارنة ملفين بايت ببايت',
        'فحص تجزئة الملفات أونلاين',
        'file checksum compare online',
      ],
      h1: 'فحص بصمات SHA-256 وMD5 والمقارنة الثنائية الدقيقة للملفات',
      intro:
        'تأكد من سلامة تنزيلاتك ومطابقة النسخ الاحتياطية عبر حساب بصمات التجزئة التشفيرية المتعددة (CRC-32، MD5، SHA-1، SHA-256، SHA-512) ومقارنة ملفين على مستوى البايت في متصفحك.',
      steps: [
        'اسحب الملف لفحص بصماته، أو انتقل لتبويب المقارنة لرفع ملفين (أ و ب).',
        'أدخل البصمة المتوقعة للتحقق التلقائي من التطابق، أو افحص مواضع اختلاف البايتات.',
        'انسخ بصمات التجزئة أو نزّل تقرير المقارنة الثنائية فوراً.',
      ],
      faqs: [
        {
          question: 'ما هي خوارزميات التجزئة التي تحسبها الأداة في نفس الوقت؟',
          answer:
            'تحسب الأداة خوارزميات CRC-32 وMD5 وSHA-1 وSHA-256 وSHA-512 دفعة واحدة داخل متصفحك.',
        },
        {
          question: 'كيف تفيد المقارنة الثنائية بين ملفين؟',
          answer:
            'تحدد نسبة التطابق الإجمالية وتعرض عنوان البايت (Hex Offset) لأول الاختلافات حتى لو اختلفا في بايت واحد فقط.',
        },
        {
          question: 'هل يتم رفع ملفاتي الحساسة لحساب Hash؟',
          answer:
            'لا إطلاقاً، يعتمد الحساب على Web Crypto API المحلي داخل متصفحك دون نقل بايت واحد عبر الشبكة.',
        },
      ],
    },
    en: {
      name: 'File Checksum Audit & Binary Compare',
      title: 'SHA-256 / MD5 File Checksum & Binary Diff Online Free | Image Solutions',
      description:
        'Compute CRC-32, MD5, SHA-1, SHA-256, and SHA-512 checksums and run byte-level binary comparisons locally in your browser for free with zero uploads.',
      keywords: [
        'sha256 file checksum online',
        'verify md5 hash browser',
        'binary file diff tool',
        'compare two files byte by byte',
        'local file integrity checker',
      ],
      h1: 'Cryptographic File Hash Audit & Byte-Level Binary Diff',
      intro:
        'Verify software downloads and inspect binary builds by computing five simultaneous checksums (CRC-32, MD5, SHA-1, SHA-256, SHA-512) and diffing files down to exact hex offsets locally.',
      steps: [
        'Drop a file to compute checksums or load two files to run a binary comparison.',
        'Paste an expected hash string to confirm an exact match or inspect hex offsets.',
        'Copy verified digests or download a comparison summary.',
      ],
      faqs: [
        {
          question: 'Which hash algorithms are generated simultaneously?',
          answer:
            'Every inspected file outputs CRC-32, MD5, SHA-1, SHA-256, and SHA-512 digests in one pass.',
        },
        {
          question: 'Are huge files uploaded to calculate SHA-256?',
          answer:
            'No, hardware-accelerated browser Web Crypto hashes files purely in local memory.',
        },
        {
          question: 'Can binary diff locate single-byte differences?',
          answer:
            'Yes, it reports match percentage, size deltas, and exact hex offsets of differences.',
        },
      ],
    },
  },

  'split-merge-files': {
    slug: 'split-merge-files',
    category: 'files',
    toolId: 'file-hash-compare-split',
    isSubRoute: true,
    parentSlug: 'file-hash-compare',
    relatedSlugs: ['file-hash-compare', 'archive-extractor-compressor', 'merge-pdf'],
    workbenchPreset: { fileStage4SubMode: 'split-merge' },
    ar: {
      name: 'تقسيم ودمج الملفات الكبيرة',
      title: 'تقسيم ودمج الملفات الكبيرة أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'قسّم الملفات الكبيرة إلى أجزاء متساوية الحجم مع ملف تحقق SHA-256 Manifest ثم أعد دمجها بضغطة واحدة أونلاين مجاناً داخل متصفحك بخصوصية تامة.',
      keywords: [
        'تقسيم الملفات الكبيرة',
        'تقطيع ملف إلى أجزاء',
        'دمج أجزاء الملف المفصولة',
        'split merge large files online',
        'تقسيم ملف مع التحقق SHA-256',
      ],
      h1: 'تقسيم الملفات الكبيرة إلى أجزاء وإعادة دمجها مع تحقق SHA-256',
      intro:
        'تجاوز قيود أحجام المرفقات عبر تقسيم أي ملف إلى أجزاء ثنائية متساوية (.part-001...) مصحوبة بملف manifest.json للتحقق من سلامتها، وإعادة دمجها في أي وقت محلياً.',
      steps: [
        'ارفع الملف الكبير واختر حجم الجزء المطلوب (مثل 1MB أو 10MB أو قيمة مخصصة).',
        'نزّل الأجزاء المقسّمة وملف التحقق داخل أرشيف ZIP منظم.',
        'لإعادة الدمج: ارفع الأجزاء في تبويب الدمج ليتم التحقق من SHA-256 وإرجاع الملف الأصلي مطابقاً 100%.',
      ],
      faqs: [
        {
          question: 'كيف أضمن أن الملف بعد إعادة الدمج لم يتلف أو يفقد بايتاً واحداً؟',
          answer:
            'يرفق المحرك بصمة SHA-256 للملف الأصلي في manifest.json ويطابقها تلقائياً فور دمج الأجزاء.',
        },
        {
          question: 'هل يعمل التقسيم والدمج على أي نوع ملف مثل الفيديو أو الأرشيف؟',
          answer:
            'نعم، يتعامل المحرك مع البايتات الخام لأي نوع ملف دون تغيير محتواه.',
        },
        {
          question: 'هل تُرفع ملفاتي الكبيرة عند تقسيمها؟',
          answer:
            'لا نهائياً، يُقسّم الملف ويُدمج داخل متصفحك بسرعة كبيرة دون أي استهلاك لرفع الإنترنت.',
        },
      ],
    },
    en: {
      name: 'Split & Merge Large Files',
      title: 'Split & Reassemble Large Files Online Free | Image Solutions',
      description:
        'Split large files into fixed-size binary chunks with SHA-256 manifest verification and reassemble them anytime inside your browser for free.',
      keywords: [
        'split large file into chunks',
        'merge file parts online',
        'binary file splitter browser',
        'reassemble split parts sha256',
        'split file for email limit',
      ],
      h1: 'Split Large Files into Chunks & Reassemble with SHA-256 Check',
      intro:
        'Break oversized files into exact byte chunks (.part-001...) paired with a SHA-256 integrity manifest—and reassemble them back into a bit-identical file inside your browser.',
      steps: [
        'Select any large file and choose a target chunk size (preset MB or custom KB).',
        'Download split parts alongside manifest.json inside a clean ZIP package.',
        'To merge back, load all parts in Merge mode to verify SHA-256 integrity and download.',
      ],
      faqs: [
        {
          question: 'How do I verify the reassembled file is bit-identical to the original?',
          answer:
            'Each split bundle includes a manifest.json storing the original SHA-256 digest checked automatically upon merge.',
        },
        {
          question: 'Does splitting work with videos, ISOs, or encrypted backups?',
          answer:
            'Yes, raw binary chunking works identically on any file extension.',
        },
        {
          question: 'Are split or merged files sent across the network?',
          answer:
            'Never. Chunking and reassembly execute 100% locally in browser memory.',
        },
      ],
    },
  },

  'json-formatter-validator': {
    slug: 'json-formatter-validator',
    category: 'files',
    toolId: 'json-formatter-validator',
    relatedSlugs: ['yaml-xml-converter', 'csv-to-json', 'text-diff-checker'],
    ar: {
      name: 'منسق وفاحص وضغط JSON',
      title: 'منسق وفاحص JSON أونلاين مجانًا – عرض الشجرة واكتشاف الأخطاء | حلول الصور',
      description:
        'نسّق وجمّل وتحقق من صحة ملفات JSON واضغطها (Minify) ورتّب مفاتيحها أبجديًا مع عرض شجرة تفاعلية واكتشاف رقم السطر والعمود للخطأ محليًا 100%.',
      keywords: [
        'منسق JSON أونلاين',
        'فحص أخطاء JSON',
        'ضغط JSON minify',
        'عرض شجرة JSON تفاعلية',
        'json formatter validator online',
      ],
      h1: 'منسق وفاحص وضغط ملفات JSON مع عرض الشجرة التفاعلي',
      intro:
        'الصق نص JSON أو ارفع ملف .json للتنسيق الفوري (مسافتان، 4 مسافات، أو Tab)، الضغط في سطر واحد، ترتيب المفاتيح أبجديًا، وتحديد رقم السطر والعمود لأي خطأ صياغة محليًا دون رفع بياناتك.',
      steps: [
        'الصق بيانات JSON أو ارفع ملف .json من جهازك أو جرّب البيانات النموذجية.',
        'اختر التنسيق أو الضغط أو ترتيب المفاتيح أبجديًا، أو بدّل إلى وضع عرض الشجرة التفاعلية.',
        'راجع حالة التحقق وإحصائيات الحجم والمفاتيح ثم انسخ النتيجة أو نزّلها كملف .json.',
      ],
      faqs: [
        {
          question: 'هل تحدد الأداة موضع خطأ JSON بدقة؟',
          answer:
            'نعم، تعرض رسالة واضحة باللون الأحمر تتضمن رقم السطر والعمود وسبب الخطأ مع مقتطف السطر دون تعطل الواجهة.',
        },
        {
          question: 'هل يمكنني ترتيب جميع المفاتيح أبجديًا داخل الكائنات المتداخلة؟',
          answer:
            'نعم، يرتب زر الترتيب جميع مفاتيح JSON بشكل متكرر أبجديًا مع الحفاظ على ترتيب عناصر المصفوفات.',
        },
        {
          question: 'هل تُرفع بيانات API أو ملفات الإعدادات لأي خادم؟',
          answer:
            'لا نهائيًا، تعمل جميع عمليات الفحص والتنسيق والعرض محليًا 100% داخل متصفحك.',
        },
      ],
    },
    en: {
      name: 'JSON Formatter, Validator & Minifier',
      title: 'JSON Formatter, Validator & Tree Viewer Online Free | Image Solutions',
      description:
        'Beautify, validate, minify, sort keys, and inspect JSON in an interactive collapsible tree view with exact line/column error reporting — 100% browser-local.',
      keywords: [
        'json formatter validator',
        'beautify json online free',
        'json minifier browser',
        'json tree viewer collapsible',
        'check json syntax line column',
      ],
      h1: 'JSON Formatter, Strict Validator, Minifier & Interactive Tree Viewer',
      intro:
        'Paste JSON or upload a `.json` file to beautify (2 spaces, 4 spaces, or Tab), minify into one line, sort keys alphabetically, inspect collapsible tree nodes, and pinpoint exact line/column syntax errors locally.',
      steps: [
        'Paste raw JSON, upload a `.json` file, or load the built-in sample payload.',
        'Beautify, minify, sort keys recursively, or switch to the collapsible Tree View.',
        'Inspect live byte/key/depth stats, then copy or download the clean `.json` file.',
      ],
      faqs: [
        {
          question: 'Does the validator pinpoint exact line and column numbers?',
          answer:
            'Yes, syntax errors display the exact line number, column number, reason, and offending line snippet without crashing the page.',
        },
        {
          question: 'Does Sort Keys preserve array order?',
          answer:
            'Yes, keys are sorted alphabetically across nested objects while array element ordering stays intact.',
        },
        {
          question: 'Are API payloads or config files sent to a server?',
          answer:
            'Never—all parsing, formatting, validation, and tree rendering run strictly in your browser.',
        },
      ],
    },
  },

  'password-generator-checker': {
    slug: 'password-generator-checker',
    category: 'files',
    toolId: 'password-generator-checker',
    relatedSlugs: ['file-hash-compare', 'protect-unlock-pdf', 'text-encoder-decoder'],
    ar: {
      name: 'مولد كلمات المرور القوية وفاحص قوتها',
      title: 'مولد كلمات المرور القوية وفاحص القوة أونلاين مجانًا | حلول الصور',
      description:
        'ولّد كلمات مرور عشوائية وعبارات مرور سهلة الحفظ مشفّرة محليًا عبر Web Crypto وافحص الإنتروبيا ووقت الكسر التقديري دون إرسال أي بيانات للإنترنت.',
      keywords: [
        'مولد كلمات مرور قوية',
        'فاحص قوة كلمة المرور',
        'توليد كلمة سر عشوائية',
        'وقت كسر كلمة المرور',
        'password generator strength checker',
      ],
      h1: 'مولد كلمات المرور القوية وعبارات المرور وفاحص القوة محليًا',
      intro:
        'أنشئ كلمات مرور عشوائية مشفّرة من 8 إلى 128 حرفًا أو عبارات مرور سهلة الحفظ باستخدام window.crypto.getRandomValues، وافحص قوة أي كلمة مرور ومقياس الإنتروبيا ووقت الكسر التقديري دون اتصال بأي خادم.',
      steps: [
        'اختر وضع التوليد (كلمة مرور عشوائية أو عبارة مرور) واضبط الطول والخيارات المطلوبة.',
        'ولّد من 1 إلى 10 كلمات مرور دفعة واحدة وانسخها بضغطة واحدة.',
        'اختبر أي كلمة مرور داخل فاحص القوة لمعرفة الإنتروبيا والوقت التقديري لكسرها ونصائح التحسين.',
      ],
      faqs: [
        {
          question: 'كيف تضمن الأداة عشوائية حقيقية وآمنة لكلمات المرور؟',
          answer:
            'تعتمد حصريًا على واجهة التشفير الآمنة في المتصفح window.crypto.getRandomValues مع خوارزمية إزالة الانحياز (Rejection Sampling).',
        },
        {
          question: 'هل يتم حفظ أو إرسال كلمات المرور لأي خادم؟',
          answer:
            'لا نهائيًا، يعمل المولد والفاحص محليًا 100% داخل ذاكرة متصفحك فقط دون تخزين أو اتصال خارجي.',
        },
        {
          question: 'ما هو وضع عبارة المرور سهلة الحفظ (Passphrase)؟',
          answer:
            'يولّد من 4 إلى 8 كلمات عشوائية مفصولة بشرطة يسهل تذكرها وكتابتها مع إمكانية تكبير الحروف وإضافة رقم لرفع الأمان.',
        },
      ],
    },
    en: {
      name: 'Strong Password Generator & Strength Checker',
      title: 'Strong Password Generator, Passphrase & Crack-Time Checker | Image Solutions',
      description:
        'Generate cryptographically secure random passwords (8–128 chars) or memorable passphrases locally via Web Crypto and measure entropy and crack time.',
      keywords: [
        'strong password generator',
        'password strength checker',
        'passphrase generator online',
        'password entropy crack time',
        'web crypto password maker',
      ],
      h1: 'Cryptographic Password Generator, Passphrases & Crack-Time Checker',
      intro:
        'Create truly random passwords (8–128 characters) or hyphenated memorable passphrases powered strictly by window.crypto.getRandomValues, and audit any password’s entropy bits and realistic brute-force crack time locally.',
      steps: [
        'Pick Random Password or Memorable Passphrase mode and configure length/character options.',
        'Generate 1 to 10 secure passwords at once and copy any entry in one click.',
        'Type or paste any password in the Strength Checker to inspect entropy bits, crack time, and tips.',
      ],
      faqs: [
        {
          question: 'Does the generator use cryptographically secure randomness?',
          answer:
            'Yes—it exclusively uses `window.crypto.getRandomValues` with rejection sampling to eliminate modulo bias.',
        },
        {
          question: 'Are generated or checked passwords ever sent over the network?',
          answer:
            'Never. Everything runs 100% inside browser memory with zero logging or server calls.',
        },
        {
          question: 'How is estimated crack time calculated?',
          answer:
            'Using realistic effective entropy (penalizing common words, repeats, and sequences) against an offline GPU rig trying 10 billion guesses per second.',
        },
      ],
    },
  },

  'unix-timestamp-converter': {
    slug: 'unix-timestamp-converter',
    category: 'files',
    toolId: 'unix-timestamp-converter',
    relatedSlugs: ['json-formatter-validator', 'sql-converter', 'password-generator-checker'],
    ar: {
      name: 'محول الطوابع الزمنية والتوقيت',
      title: 'محول Unix Timestamp إلى تاريخ ووقت والعكس مجانًا | حلول الملفات',
      description:
        'اعرض Unix Timestamp الحالي بالثواني والملي ثانية وحوّل أي طابع زمني إلى تاريخ UTC ومحلي ووقت نسبي (منذ 3 أيام) والعكس محليًا 100%.',
      keywords: [
        'محول unix timestamp',
        'تحويل timestamp إلى تاريخ',
        'تحويل التاريخ إلى epoch',
        'الوقت الحالي بالثواني',
        'unix timestamp converter online',
      ],
      h1: 'محول الطوابع الزمنية (Unix Timestamp ↔ Date/Time) المباشر',
      intro:
        'تابع الوقت الحالي بصيغة Unix Epoch بالثواني والملي ثانية مع نسخ فوري، وحوّل أي طابع زمني إلى تاريخ UTC ومحلي ونسبي أو حوّل أي تاريخ إلى Timestamp محليًا بدقة.',
      steps: [
        'انسخ Unix Timestamp الحالي بالثواني أو الملي ثانية أو أوقفه مؤقتًا.',
        'أدخل أي رقم Timestamp لتحويله إلى تاريخ ISO وUTC ومحلي ووقت نسبي.',
        'استخدم اللوحة المقابلة لتحويل أي تاريخ ووقت إلى Unix Seconds وMilliseconds.',
      ],
      faqs: [
        {
          question: 'هل يكتشف المحول تلقائيًا الثواني مقابل الملي ثانية؟',
          answer:
            'نعم، يميز تلقائيًا بين الأرقام من 10 خانات (ثوانٍ) و13 خانة (ملي ثانية) مع إمكانية التحديد اليدوي.',
        },
        {
          question: 'هل يدعم عرض الوقت النسبي مثل «منذ 3 أيام»؟',
          answer:
            'نعم، يحسب الفارق الزمني ويعرضه بالعربية والإنجليزية للماضي والمستقبل.',
        },
        {
          question: 'هل يدعم التحويل بتوقيت UTC أو التوقيت المحلي؟',
          answer:
            'نعم، يمكنك التبديل بين تفسير التاريخ المدخل كتوقيت محلي أو توقيت عالمي UTC.',
        },
      ],
    },
    en: {
      name: 'Unix Timestamp Converter',
      title: 'Unix Timestamp Converter – Epoch Seconds/ms ↔ Date & UTC | File Solutions',
      description:
        'View the live Unix Epoch timestamp in seconds and milliseconds and convert any timestamp to UTC, local, and relative time (or vice versa) 100% locally.',
      keywords: [
        'unix timestamp converter',
        'epoch to date online',
        'date to unix timestamp',
        'current unix time seconds',
        'milliseconds timestamp utc',
      ],
      h1: 'Live Unix Timestamp (Epoch) ↔ Date & UTC Converter',
      intro:
        'Track the live Unix clock in seconds and milliseconds with one-click copy, convert any timestamp into readable UTC, Local, ISO-8601, and relative time, or convert dates back into epoch numbers.',
      steps: [
        'Copy the live current Unix timestamp in seconds or milliseconds—pause anytime.',
        'Enter a timestamp to auto-detect seconds vs ms and view UTC, local, and relative output.',
        'Use the Date → Timestamp panel with UTC or Local toggle to generate exact epoch values.',
      ],
      faqs: [
        {
          question: 'Does it auto-detect seconds vs milliseconds?',
          answer:
            'Yes, 10-digit values are parsed as seconds and 12+ digit values as milliseconds automatically, with manual override.',
        },
        {
          question: 'Can I convert dates before 1970 (negative timestamps)?',
          answer:
            'Yes, negative Unix timestamps are supported cleanly.',
        },
        {
          question: 'Does conversion depend on a backend server?',
          answer:
            'No, all epoch math runs strictly locally inside your browser.',
        },
      ],
    },
  },

  'fake-test-data-generator': {
    slug: 'fake-test-data-generator',
    category: 'files',
    toolId: 'fake-test-data-generator',
    relatedSlugs: ['json-formatter-validator', 'sql-converter', 'csv-to-json'],
    ar: {
      name: 'مولد البيانات التجريبية للمطورين',
      title: 'مولد البيانات التجريبية JSON وCSV وSQL مجانًا | حلول الملفات',
      description:
        'ولّد من 1 إلى 100 سجل بيانات وهمية واقعية (أسماء، إيميلات، هواتف، مدن، شركات، UUID، تواريخ) محليًا وصدّرها فورًا بصيغة JSON أو CSV أو SQL INSERT.',
      keywords: [
        'مولد بيانات تجريبية',
        'بيانات وهمية للاختبار',
        'توليد json csv sql وهمي',
        'مولد uuid وأسماء تجريبية',
        'fake test data generator',
      ],
      h1: 'مولد البيانات التجريبية للمطورين (JSON / CSV / SQL INSERT)',
      intro:
        'أنشئ بيانات اختبار واقعية بالعربية أو الإنجليزية أو مختلطة لقواعد البيانات وواجهات API محليًا 100% — مع اختيار الحقول وعدد السجلات (1 إلى 100) والتصدير الفوري.',
      steps: [
        'حدد عدد السجلات (من 1 إلى 100) ولغة البيانات (عربي، إنجليزي، أو مختلط).',
        'فعّل أو ألغِ الحقول المطلوبة (UUID، الاسم، الإيميل، الهاتف، المدينة، الشركة، التاريخ).',
        'عاين النتيجة في الجدول ثم انسخ أو نزّل ملف JSON أو CSV أو SQL INSERT فورًا.',
      ],
      faqs: [
        {
          question: 'هل الإيميلات والأرقام المولّدة حقيقية أم آمنة للاختبار؟',
          answer:
            'كل البيانات وهمية وآمنة تمامًا وتستخدم نطاقات محجوزة للاختبار مثل example.com.',
        },
        {
          question: 'هل يدعم التصدير المباشر كأوامر SQL INSERT؟',
          answer:
            'نعم، يمكنك تحديد اسم الجدول وتنزيل ملف .sql يحتوي أوامر INSERT جاهزة للتنفيذ.',
        },
        {
          question: 'هل تعمل الأداة بدون اتصال بالإنترنت أو خادم؟',
          answer:
            'نعم، يتم توليد وتصدير جميع السجلات محليًا 100% داخل متصفحك.',
        },
      ],
    },
    en: {
      name: 'Fake Test Data Generator',
      title: 'Fake Test Data Generator – Mock JSON, CSV & SQL INSERT Free | File Solutions',
      description:
        'Generate 1 to 100 realistic mock records (names, emails, phones, cities, companies, UUIDs, dates) locally and export straight to JSON, CSV, or SQL INSERT.',
      keywords: [
        'fake test data generator',
        'mock json csv sql generator',
        'dummy user data arabic english',
        'generate uuid test records',
        'sql insert seed generator',
      ],
      h1: 'Local Fake Test Data Generator for Developers (JSON / CSV / SQL)',
      intro:
        'Create realistic Arabic, English, or mixed seed records (1–100 rows) with UUIDs, names, emails, phones, cities, companies, and dates right inside your browser—export ready for APIs and databases.',
      steps: [
        'Pick record count (1–100), data locale (Arabic, English, or Mixed), and SQL table name.',
        'Toggle the fields you need: UUID, name, email, phone, city, company, and date.',
        'Preview inside Table View, then copy or download JSON, CSV, or SQL INSERT.',
      ],
      faqs: [
        {
          question: 'Are generated emails safe to use in QA environments?',
          answer:
            'Yes—emails exclusively use reserved test domains like `example.com` and `test.local`.',
        },
        {
          question: 'Does exported CSV support Arabic names in Excel?',
          answer:
            'Yes, CSV downloads include a UTF-8 BOM header so Excel opens Arabic characters cleanly.',
        },
        {
          question: 'Is any generated dataset sent to a remote API?',
          answer:
            'Never—all mock records are synthesized strictly locally inside your browser.',
        },
      ],
    },
  },

  'csv-list-cleaner': {
    slug: 'csv-list-cleaner',
    category: 'files',
    toolId: 'csv-list-cleaner',
    relatedSlugs: ['csv-to-excel', 'csv-to-json', 'fake-test-data-generator'],
    ar: {
      name: 'منظف ومزيل تكرارات قوائم CSV و Excel',
      title: 'إزالة التكرارات وتنظيف قوائم CSV و Excel مجانًا محليًا | حلول الملفات',
      description:
        'ارفع ملف CSV أو Excel أو الصق البيانات لإزالة الصفوف المكررة حسب أي عمود، وحذف الصفوف الفارغة وتوحيد المسافات، مع تقرير مفصل وتصدير CSV وXLSX.',
      keywords: [
        'إزالة تكرارات Excel',
        'تنظيف ملف CSV أونلاين',
        'حذف الصفوف المكررة',
        'توحيد المسافات في الجداول',
        'csv deduplicator cleaner',
      ],
      h1: 'منظف ومزيل تكرارات قوائم CSV و Excel (XLSX) محليًا',
      intro:
        'أداة سريعة للموظفين والمسوقين لتنظيف قوائم العملاء والبريد الإلكتروني وأرقام الهواتف وإزالة التكرارات والصفوف الفارغة وتصدير جدول نظيف جاهز فورًا.',
      steps: [
        'ارفع ملف CSV أو TSV أو XLSX أو الصق القائمة مباشرة في مساحة الإدخال.',
        'اختر العمود المرجعي لإزالة التكرار (مثل البريد أو الهاتف أو الصف بالكامل) وفعل خيارات حذف الفارغ وتوحيد المسافات.',
        'راجع تقرير عدد السجلات المحذوفة ثم حمل القائمة النظيفة بصيغة CSV (UTF-8 BOM) أو Excel (.xlsx).',
      ],
      faqs: [
        {
          question: 'هل تتعرف الأداة على الأرقام العربية واللاتينية أثناء كشف التكرار؟',
          answer:
            'نعم، يمكنك تفعيل خيار توحيد الأرقام العربية الهندية (٠١٢) مع اللاتينية (012) لاكتشاف أرقام الهواتف المكررة بدقة.',
        },
        {
          question: 'هل يعمل ملف CSV الناتج مع Excel باللغة العربية؟',
          answer:
            'نعم، يُضاف وسم UTF-8 BOM تلقائيًا حتى تفتح جميع الحروف العربية في Excel بدون رموز مشوهة.',
        },
        {
          question: 'هل تُرفع قوائم عملائي أو بياناتي إلى أي خادم؟',
          answer:
            'لا مطلقًا؛ تتم قراءة الملف وتنظيفه وتصديره محليًا 100% داخل متصفحك.',
        },
      ],
    },
    en: {
      name: 'CSV & Excel List Cleaner & Deduplicator',
      title: 'Free CSV & Excel Duplicate Remover & List Cleaner | File Solutions',
      description:
        'Upload CSV/XLSX files or paste lists to remove duplicates by any column, drop blank rows, trim extra spaces, view removal stats, and export clean CSV or XLSX.',
      keywords: [
        'csv duplicate remover',
        'excel list cleaner online',
        'deduplicate spreadsheet rows',
        'trim whitespace csv tool',
        'remove blank rows xlsx',
      ],
      h1: 'CSV & Excel List Cleaner & Duplicate Row Remover',
      intro:
        'Clean marketing lists, CRM exports, and spreadsheets locally by removing duplicate rows on any chosen column, stripping blank lines, and exporting crisp CSV or XLSX files.',
      steps: [
        'Upload a CSV, TSV, or XLSX file or paste your delimited rows directly into the input box.',
        'Pick the deduplication key column (or full row), choose keep-first or keep-last, and toggle blank-row and whitespace cleanup.',
        'Review the live cleanup report and download your clean list as UTF-8 BOM CSV or Excel (.xlsx).',
      ],
      faqs: [
        {
          question: 'Can I deduplicate strictly by email or phone column?',
          answer:
            'Yes—select any specific column header from the dropdown, or compare the entire row across all columns.',
        },
        {
          question: 'Does it preserve Arabic text when opening in Microsoft Excel?',
          answer:
            'Yes—CSV exports include a UTF-8 BOM and XLSX exports automatically set right-to-left sheet layout for Arabic data.',
        },
        {
          question: 'Are uploaded spreadsheets sent to a remote server?',
          answer:
            'Never—parsing, deduplication, and exporting run strictly client-side in your browser.',
        },
      ],
    },
  },

  'video-to-audio': {
    slug: 'video-to-audio',
    category: 'files',
    toolId: 'video-to-audio',
    relatedSlugs: ['subtitle-sync-editor', 'file-metadata-inspector', 'archive-extractor-compressor'],
    ar: {
      name: 'مُحوّل ومُستخرج الصوت وضغط الفيديو الخفيف',
      title: 'ضغط الفيديو للواتساب واستخراج الصوت MP3 و WAV محلياً | حلول الملفات',
      description:
        'اضغط حجم فيديو MP4 وWebM وMOV للواتساب والبريد مع اختيار الدقة ومعدل البت، أو استخرج المسار الصوتي بصيغة MP3 أو WAV محلياً 100% داخل متصفحك بدون رفع.',
      keywords: [
        'ضغط الفيديو للواتساب',
        'تقليل حجم الفيديو محلياً',
        'استخراج الصوت من الفيديو',
        'تحويل MP4 إلى MP3',
        'video compressor audio extractor',
      ],
      h1: 'مُحوّل ومُستخرج الصوت وضغط الفيديو الخفيف محلياً',
      intro:
        'أداة متكاملة بوضعين داخل متصفحك: اضغط حجم الفيديو بسهولة للمشاركة عبر الواتساب والبريد الإلكتروني مع التحكم بالدقة ومعدل البت، أو استخرج الصوت بصيغة MP3 أو WAV مع معاينة الموجة والقص.',
      steps: [
        'اسحب ملف الفيديو (MP4 أو WebM أو MOV) لتحليله تلقائياً (الأبعاد والمدة والموجة الصوتية).',
        'اختر «ضغط الفيديو الخفيف» مع قالب واتساب/بريد، أو «استخراج الصوت» بصيغة MP3 أو WAV.',
        'اضغط بدء المعالجة وعاين النتيجة وقارن الحجم الجديد بالأصلي ثم حمّل الملف مباشرة.',
      ],
      faqs: [
        {
          question: 'هل يتم رفع ملف الفيديو إلى أي خادم خارجي؟',
          answer:
            'لا إطلاقاً — تتم عمليات ضغط الفيديو واستخراج الصوت MP3/WAV بالكامل محلياً داخل متصفحك دون رفع أي ملف.',
        },
        {
          question: 'هل أستطيع ضغط الفيديو لإرساله عبر الواتساب أو البريد؟',
          answer:
            'نعم، تتوفر قوالب سريعة جاهزة مثل واتساب (480p) وبريد إلكتروني (720p) وأصغر حجم (360p) مع كتم الصوت اختيارياً.',
        },
        {
          question: 'ما الفرق بين التصدير بصيغة MP3 وصيغة WAV؟',
          answer:
            'صيغة MP3 أصغر حجمًا ومناسبة للمشاركة والبودكاست، بينما صيغة WAV تقدم جودة PCM أصلية غير مضغوطة مناسبة للمونتاج الاحترافي.',
        },
      ],
    },
    en: {
      name: 'Client-Side Audio Extractor & Video Compressor',
      title: 'Compress Video & Extract Audio (MP4/WebM to MP3 & WAV) Locally | File Solutions',
      description:
        'Shrink MP4, WebM, and MOV video size for WhatsApp/Email with resolution and bitrate controls, or extract MP3/WAV audio tracks 100% locally in your browser.',
      keywords: [
        'local video compressor',
        'compress video for whatsapp',
        'video to audio extractor',
        'convert mp4 to mp3 locally',
        'webm to wav converter',
      ],
      h1: 'Local Video Compressor & MP3/WAV Audio Extractor',
      intro:
        'Dual-mode browser studio: compress large videos for WhatsApp and email using resolution, bitrate, and FPS controls—or rip clean MP3/WAV audio tracks with waveform preview and trimming.',
      steps: [
        'Drop an MP4, WebM, MOV, or audio file to inspect resolution, duration, and waveform.',
        'Pick Compress Video (WhatsApp/Email presets & bitrate slider) or Extract Audio (MP3/WAV).',
        'Run locally, inspect size savings and inline preview, and download directly.',
      ],
      faqs: [
        {
          question: 'Are my videos uploaded to a server?',
          answer:
            'Never—both video compression (MediaRecorder) and MP3/WAV extraction run strictly client-side inside your browser.',
        },
        {
          question: 'Can I shrink video size for WhatsApp or email?',
          answer:
            'Yes—use the WhatsApp (480p), Email (720p), or Ultra Small (360p) presets with optional audio muting.',
        },
        {
          question: 'Should I choose MP3 or WAV output?',
          answer:
            'Choose MP3 for compact, shareable audio and podcasts; choose WAV for uncompressed 16-bit PCM editing quality.',
        },
      ],
    },
  },

  'audio-trimmer-ringtone-maker': {
    slug: 'audio-trimmer-ringtone-maker',
    category: 'files',
    toolId: 'audio-trimmer-ringtone-maker',
    relatedSlugs: ['video-to-audio', 'subtitle-sync-editor', 'file-metadata-inspector'],
    ar: {
      name: 'قاصّ وصانع المقاطع الصوتية والنغمات',
      title: 'قص الصوت وصناعة النغمات MP3 و WAV بالموجة الصوتية مجاناً | حلول الملفات',
      description:
        'استعرض الموجة الصوتية التفاعلية لأي ملف صوتي وحدد بداية ونهاية المقطع بدقة مع التلاشي التدريجي (Fade In/Out) والتراجع والإعادة وتصدير MP3 أو WAV محلياً.',
      keywords: [
        'قص الصوت أونلاين',
        'صانع نغمات الجوال',
        'تقطيع ملفات MP3',
        'تلاشي الصوت Fade In Out',
        'audio trimmer waveform',
      ],
      h1: 'قاصّ وصانع المقاطع الصوتية والنغمات بالموجة التفاعلية محلياً 100%',
      intro:
        'حوّل أي ملف MP3 أو WAV أو OGG أو M4A إلى نغمة رنين أو مقطع صوتي نظيف داخل متصفحك دون رفع الملفات: موجة صوتية تفاعلية، مقابض سحب دقيقة، قوالب 15/30/40/60 ثانية، تلاشي Fade In/Out، وتصدير MP3 أو WAV.',
      steps: [
        'ارفع ملفك الصوتي أو جرّب النغمة النموذجية المدمجة لعرض الموجة الصوتية التفاعلية.',
        'اسحب مقبضي البداية والنهاية واضبط مدة التلاشي Fade In/Out ومستوى الصوت مع المعاينة المباشرة.',
        'اختر MP3 أو WAV وجودة الترميز ثم صدّر المقطع النظيف فوراً على جهازك.',
      ],
      faqs: [
        {
          question: 'هل تُرفع ملفاتي الصوتية لأي خادم خارجي؟',
          answer:
            'لا إطلاقاً — تتم قراءة الموجة الصوتية والقص وتطبيق Fade In/Out وترميز MP3/WAV محلياً 100% داخل متصفحك.',
        },
        {
          question: 'هل يمكنني تجربة المقطع قبل تنزيله؟',
          answer:
            'نعم، يوفر المشغّل المدمج تشغيل المقطع المحدد مع خيار التكرار (Loop) وسماع تأثير التلاشي مباشرة.',
        },
        {
          question: 'ما هي أفضل صيغة لتصدير نغمات الهاتف؟',
          answer:
            'صيغة MP3 بجودة 192 kbps تعطي حجماً صغيراً ونقاءً ممتازاً للنغمات والمشاركة السريعة.',
        },
      ],
    },
    en: {
      name: 'Audio Trimmer & Ringtone Maker',
      title: 'Free Audio Trimmer & Ringtone Maker (Waveform MP3/WAV) | File Solutions',
      description:
        'Visualize the interactive waveform of any audio file, drag precise start/end trim handles, apply smooth Fade In/Out, undo/redo edits, and export MP3 or WAV locally.',
      keywords: [
        'audio trimmer online free',
        'ringtone maker mp3 wav',
        'waveform audio cutter',
        'fade in fade out audio',
        'trim mp3 locally browser',
      ],
      h1: 'Interactive Waveform Audio Trimmer & Ringtone Maker (100% Local)',
      intro:
        'Cut songs, voice notes, and podcasts into clean ringtones or clips strictly inside your browser with zero uploads. Drag waveform handles, pick 15/30/40/60s presets, preview live Fade In/Out envelopes, and export MP3 or lossless WAV.',
      steps: [
        'Upload an audio file (MP3, WAV, OGG, M4A, FLAC) or launch the built-in demo chime clip.',
        'Drag the start and end trim handles or use duration presets, adjust Fade In/Out and volume, and audition live.',
        'Select MP3 (up to 320 kbps) or lossless WAV and download your trimmed clip immediately.',
      ],
      faqs: [
        {
          question: 'Are my audio tracks uploaded to a server?',
          answer:
            'Never. Decoding, waveform rendering, Fade In/Out DSP, and MP3/WAV encoding run 100% client-side in your browser.',
        },
        {
          question: 'Can I undo trim handle adjustments?',
          answer:
            'Yes—use the Undo and Redo controls directly under the waveform or press Ctrl+Z and Ctrl+Y / Ctrl+Shift+Z.',
        },
        {
          question: 'Should I export as MP3 or WAV?',
          answer:
            'Choose MP3 for compact ringtones and fast sharing, or WAV for uncompressed 16-bit PCM editing quality.',
        },
      ],
    },
  },
  'screen-audio-webcam-recorder': {
    slug: 'screen-audio-webcam-recorder',
    category: 'files',
    toolId: 'screen-audio-webcam-recorder',
    relatedSlugs: ['video-to-audio', 'audio-trimmer-ringtone-maker', 'file-metadata-inspector'],
    ar: {
      name: 'مسجّل الشاشة والصوت والكاميرا الذكي',
      title: 'مسجّل الشاشة والصوت والكاميرا أون لاين (محلي 100% بدون علامة مائية)',
      description:
        'سجّل الشاشة الكاملة أو نافذة تطبيق أو تبويب متصفح مع المايكروفون وصوت النظام وكاميرا الويب (PiP) محلياً 100% بدون رفع وصدّر WebM/MP4.',
      keywords: [
        'مسجل الشاشة اون لاين',
        'تصوير الشاشة مع الصوت والكاميرا',
        'مسجل شاشة بدون علامة مائية',
        'تسجيل الشاشة صوت النظام',
        'مسجل شاشة محلي في المتصفح',
      ],
      h1: 'مسجّل الشاشة والصوت والكاميرا الذكي (محلي 100% بدون رفع)',
      intro:
        'سجّل شروحاتك واجتماعاتك وعروضك التقديمية مباشرة داخل متصفحك بدون تثبيت برامج وبدون علامات مائية. يدعم اختيار الشاشة أو النافذة أو التبويب، دمج المايكروفون وصوت النظام، كاميرا ويب مدمجة (PiP) قابلة للتخصيص، عد تنازلي 3-2-1، إيقاف مؤقت واستئناف، ومعاينة وتصدير فوري بصيغة WebM أو MP4.',
      steps: [
        'اختر مصدر التسجيل (الشاشة الكاملة، نافذة تطبيق، أو تبويب متصفح) وفعّل المايكروفون أو صوت النظام أو كاميرا الويب.',
        'اضبط مكان وحجم وشكل نافذة الكاميرا (PiP) ودقة التصدير (720p/1080p/Source) ومعدل الإطارات، ثم اضغط «ابدأ التسجيل».',
        'تحكم بالتسجيل عبر أزرار الإيقاف المؤقت والاستئناف أو كتم المايك، ثم اضغط «إيقاف ومعاينة» لتحميل الفيديو مباشرة.',
      ],
      faqs: [
        {
          question: 'هل تُرفع التسجيلات إلى أي خادم خارجي؟',
          answer:
            'لا إطلاقاً؛ يعمل المسجل 100% محلياً داخل ذاكرة المتصفح ولا يغادر أي مقطع فيديو جهازك.',
        },
        {
          question: 'كيف أسجل صوت النظام الداخلي والمايكروفون معاً؟',
          answer:
            'فعّل الخيارين في اللوحة الجانبية ثم فعّل خيار «مشاركة الصوت» داخل نافذة اختيار الشاشة في Chrome أو Edge ليتم دمجهما تلقائياً.',
        },
        {
          question: 'هل يدعم التصدير بصيغة MP4 وWebM؟',
          answer:
            'نعم، يمكنك اختيار WebM أو MP4، وإذا لم يدعم متصفحك ترميز MP4 مباشرةً عبر MediaRecorder سيتم التصدير تلقائياً بصيغة WebM عالية الجودة.',
        },
      ],
    },
    en: {
      name: 'Smart Screen, Audio & Webcam Recorder',
      title: 'Free Screen, Audio & Webcam Recorder Online (100% Local, No Watermark)',
      description:
        'Record full screen, app window, or browser tab with mic, system audio, and webcam PiP 100% locally in your browser. Export WebM/MP4 with zero watermarks.',
      keywords: [
        'online screen recorder',
        'screen and webcam recorder',
        'screen recorder no watermark',
        'record browser tab with audio',
        'client-side screen capture webm mp4',
      ],
      h1: 'Smart Screen, Audio & Webcam Recorder (100% Local & Private)',
      intro:
        'Capture tutorials, product demos, and presentations right inside your browser with zero software installs and zero watermarks. Pick full screen, window, or tab capture, mix microphone and system audio, overlay a customizable webcam PiP bubble, enjoy 3-2-1 countdown and Pause/Resume controls, and download WebM or MP4 immediately.',
      steps: [
        'Select your capture source (Full Screen, App Window, or Browser Tab) and toggle Microphone, System Audio, or Webcam PiP.',
        'Adjust PiP corner position, size, frame shape, mirror flip, resolution (720p/1080p/Source), and FPS, then click Start Recording.',
        'Use Pause/Resume or Mute Mic during capture, then click Stop & Preview to play back and download your video immediately.',
      ],
      faqs: [
        {
          question: 'Are my screen recordings uploaded to any server?',
          answer:
            'Never. Capture, audio mixing, webcam compositing, and encoding happen 100% inside your browser memory.',
        },
        {
          question: 'How do I capture both system audio and my microphone?',
          answer:
            'Toggle both options on and check "Share audio" in the browser picker dialog; the local Web Audio mixer blends them automatically.',
        },
        {
          question: 'Does it export both WebM and MP4?',
          answer:
            'Yes—choose WebM or MP4. If your browser does not natively encode MP4 via MediaRecorder, it automatically falls back to high-quality WebM.',
        },
      ],
    },
  },
  'video-trimmer-aspect-resizer': {
    slug: 'video-trimmer-aspect-resizer',
    category: 'files',
    toolId: 'video-trimmer-aspect-resizer',
    relatedSlugs: ['screen-audio-webcam-recorder', 'video-to-audio', 'audio-trimmer-ringtone-maker'],
    ar: {
      name: 'مُقطّع ومُغيّر أبعاد الفيديو الاحترافي',
      title: 'مُقطّع ومُغيّر أبعاد الفيديو أون لاين (16:9، 9:16، 1:1 محلي 100%)',
      description:
        'قص الفيديو بدقة عبر خط زمني تفاعلي وغيّر أبعاده لـ YouTube وReels وTikTok مع خلفية ضبابية ذكية أو لون موحد وتصدير WebM/MP4 محلياً بدون علامة مائية.',
      keywords: [
        'تقطيع الفيديو اون لاين',
        'تغيير ابعاد الفيديو ريلز تيك توك',
        'قص الفيديو بدون علامة مائية',
        'تحويل فيديو 16:9 الى 9:16',
        'مقطع فيديو محلي في المتصفح',
      ],
      h1: 'مُقطّع ومُغيّر أبعاد الفيديو الاحترافي (محلي 100% بدون رفع)',
      intro:
        'قص مقاطع الفيديو وغيّر نسب أبعادها فوراً لمنصات YouTube وInstagram وTikTok وShorts مباشرة داخل متصفحك بدون رفع وبدون علامات مائية. يضم خطاً زمنياً تفاعلياً مع تشغيل المقطع المحدد، وخلفية ضبابية ذكية، وتعبئة بلون موحد، وقص ملء الإطار، وخيار كتم الصوت، وتصدير WebM/MP4.',
      steps: [
        'ارفع الفيديو بالسحب والإفلات أو اضغط «فيديو تجريبي» لإنشاء مقطع فوري محلياً بدون أي رفع لخادم.',
        'حدد نقطتي البداية والنهاية على الخط الزمني التفاعلي واختر نسبة الأبعاد (16:9، 9:16، 1:1، 4:5، مخصص) ونمط الخلفية والصوت.',
        'اضغط «تصدير الفيديو» لمشاهدة التقدم المباشر، ثم عاين المقطع النهائي وحمّله بصيغة WebM أو MP4.',
      ],
      faqs: [
        {
          question: 'هل تُرفع الفيديوهات إلى أي خادم خارجي؟',
          answer:
            'لا إطلاقاً؛ تتم معالجة وتقطيع وتغيير أبعاد وتصدير الفيديو 100% محلياً داخل ذاكرة المتصفح.',
        },
        {
          question: 'كيف أحوّل فيديو أفقي 16:9 إلى 9:16 دون قص المشهد؟',
          answer:
            'اختر قالب 9:16 ونمط «خلفية ضبابية ذكية» ليظهر الفيديو كاملاً في المنتصف فوق خلفية متناسقة مموهة.',
        },
        {
          question: 'هل يدعم التصدير بصيغة MP4 وWebM بدون علامة مائية؟',
          answer:
            'نعم، يدعم التصدير بصيغتي WebM وMP4 بدون أي علامة مائية، مع تحويل تلقائي إلى WebM إن لم يدعم المتصفح ترميز MP4 مباشرة.',
        },
      ],
    },
    en: {
      name: 'Smart Video Trimmer & Aspect Ratio Resizer',
      title: 'Free Video Trimmer & Aspect Ratio Resizer Online (100% Local, No Watermark)',
      description:
        'Trim videos on an interactive timeline and resize for YouTube, Reels, TikTok & Instagram with smart blur backdrop, solid color pad, or crop—export WebM/MP4 locally.',
      keywords: [
        'online video trimmer',
        'video aspect ratio resizer',
        'convert 16:9 to 9:16 online',
        'client-side video editor no watermark',
        'trim resize video webm mp4',
      ],
      h1: 'Smart Video Trimmer & Aspect Ratio Resizer (100% Local & Private)',
      intro:
        'Trim clips and reframe aspect ratios for YouTube, Reels, TikTok, Shorts, and Instagram right in your browser with zero uploads and zero watermarks. Includes an interactive timeline with selection playback, smart blurred backdrop, solid color padding, cover crop, audio mute toggle, and direct WebM/MP4 export.',
      steps: [
        'Drag and drop your video file or click Load Demo Clip to generate a local sample clip immediately.',
        'Set Start and End handles on the interactive timeline, pick an aspect preset (16:9, 9:16, 1:1, 4:5, custom), backdrop style, and audio setting.',
        'Click Export Video to track live progress, preview the finished clip inline, and download WebM or MP4.',
      ],
      faqs: [
        {
          question: 'Are my videos uploaded to any external server?',
          answer:
            'Never. Decoding, trimming, aspect-ratio reframing, and encoding all run 100% locally inside your browser.',
        },
        {
          question: 'How do I convert 16:9 footage into 9:16 without cutting off subjects?',
          answer:
            'Choose the 9:16 preset and enable Smart Blurred Backdrop so the full frame stays centered over a matching blurred canvas.',
        },
        {
          question: 'Can I export both WebM and MP4 with no watermark?',
          answer:
            'Yes—choose WebM or MP4 with zero watermarks. If your browser cannot natively encode MP4 via MediaRecorder, it automatically falls back to high-quality WebM.',
        },
      ],
    },
  },
};
