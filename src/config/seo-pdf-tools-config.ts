import type { SeoToolConfigEntry } from './seo-tools-config.ts';

/**
 * Batch 2: 17 PDF Tools + 3 Bidirectional Office/PDF Sub-Routes
 */
export const SEO_PDF_TOOLS_CONFIG: Record<string, SeoToolConfigEntry> = {
  'merge-pdf': {
    slug: 'merge-pdf',
    category: 'pdf',
    toolId: 'merge-pdf',
    relatedSlugs: ['split-pdf', 'organize-pdf', 'images-to-pdf'],
    ar: {
      name: 'دمج ملفات PDF',
      title: 'دمج ملفات PDF أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'ادمج عدة ملفات PDF في مستند واحد مرتب أونلاين مجاناً داخل متصفحك مع معاينة الصفحات وسحب وإفلات الترتيب بخصوصية تامة دون رفع الملفات.',
      keywords: [
        'دمج ملفات PDF',
        'تجميع ملفات PDF في ملف واحد',
        'ترتيب صفحات PDF قبل الدمج',
        'دمج PDF أونلاين مجاناً',
        'دمج المستندات بدون برامج',
      ],
      h1: 'دمج ملفات PDF في مستند واحد مع معاينة وترتيب الصفحات',
      intro:
        'اجمع عدة مستندات PDF في ملف واحد متكامل محلياً داخل المتصفح مع معاينة بصرية مصغرة لكل صفحة وإمكانية السحب والإفلات لإعادة الترتيب أو إدراج صفحات محددة.',
      steps: [
        'أضف ملفات PDF المراد دمجها من جهازك أو عبر السحب والإفلات.',
        'رتّب الملفات أو الصفحات المصغرة بالسحب وأدرج الصفحات في الموضع المطلوب.',
        'اضغط «دمج وتنزيل PDF» لتحصل على مستند جديد نظيف دون تعديل الملفات الأصلية.',
      ],
      faqs: [
        {
          question: 'هل تبقى الملفات الأصلية سليمة بعد دمج PDF؟',
          answer:
            'نعم، ينشئ المحرك ملف PDF جديداً كلياً للتنزيل ولا يلمس أو يعدّل ملفاتك الأصلية أبداً.',
        },
        {
          question: 'هل يمكنني تغيير ترتيب الصفحات أو حذف صفحة قبل الدمج؟',
          answer:
            'نعم، تظهر معاينة مصغرة للصفحات تتيح لك سحب الصفحات أو دمج نطاقات محددة قبل التصدير النهائي.',
        },
        {
          question: 'هل تُرفع ملفات PDF الخاصة إلى خادم خارجي؟',
          answer:
            'لا إطلاقاً، تتم قراءة الصفحات ودمجها ثنائياً داخل ذاكرة متصفحك بخصوصية تامة 100%.',
        },
      ],
    },
    en: {
      name: 'Merge PDF',
      title: 'Merge PDF Files Online Free – Fast Local Processing | Image Solutions',
      description:
        'Combine multiple PDF documents into one organized file online for free. Preview thumbnails, reorder pages locally in your browser with zero uploads.',
      keywords: [
        'merge pdf online',
        'combine pdf files free',
        'join pdf documents',
        'reorder pdf before merging',
        'local pdf merger no upload',
      ],
      h1: 'Merge Multiple PDF Files into One Document Locally',
      intro:
        'Join unlimited PDF files into a clean single document right inside your browser, complete with live thumbnail previews, drag-and-drop sorting, and cross-document insertion.',
      steps: [
        'Select or drop multiple PDF files into the local browser workbench.',
        'Reorder files or insert specific page thumbnails at any position you need.',
        'Click Merge & Export PDF to download a fresh combined document right away.',
      ],
      faqs: [
        {
          question: 'Are my confidential PDF contracts uploaded to any server?',
          answer:
            'Never. All PDF byte streams are parsed and merged 100% client-side inside your browser memory.',
        },
        {
          question: 'Can I reorder or insert pages from different PDFs?',
          answer:
            'Yes, interactive thumbnails let you rearrange documents and insert selected pages cleanly.',
        },
        {
          question: 'Is there any watermark or page count limit?',
          answer:
            'Zero watermarks are added, and processing depends only on your own device memory.',
        },
      ],
    },
  },

  'split-pdf': {
    slug: 'split-pdf',
    category: 'pdf',
    toolId: 'split-pdf',
    relatedSlugs: ['merge-pdf', 'organize-pdf', 'extract-text-pdf'],
    ar: {
      name: 'تقسيم واستخراج صفحات PDF',
      title: 'تقسيم واستخراج صفحات PDF أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'قسّم ملف PDF إلى ملفات منفصلة أو استخرج نطاق صفحات محدد أونلاين مجاناً داخل متصفحك بخصوصية تامة وتنزيل ZIP فوري دون برامج.',
      keywords: [
        'تقسيم ملف PDF',
        'استخراج صفحات من PDF',
        'فصل صفحات PDF أونلاين',
        'تقطيع PDF مجاناً',
        'split pdf pages',
      ],
      h1: 'تقسيم ملفات PDF واستخراج الصفحات المطلوبة بدقة',
      intro:
        'افصل مستند PDF كبير إلى ملفات مستقلة أو استخرج صفحات معينة عبر نطاقات مثل (1-5, 8, 10-12) أو بالتحديد البصري المباشر مع تنزيل فوري في ملف واحد أو أرشيف ZIP.',
      steps: [
        'حمّل مستند PDF لتظهر مصغرات جميع صفحاته فوراً.',
        'اختر وضع التقسيم (كل صفحة بملف، نطاقات صفحات، أو اختيار يدوي بالنقر).',
        'اضغط تقسيم وحمّل الصفحات المستخرجة كملف PDF أو أرشيف ZIP متكامل.',
      ],
      faqs: [
        {
          question: 'هل يمكنني استخراج صفحات متفرقة مثل الصفحة 2 و5 و9 فقط؟',
          answer:
            'نعم، يمكنك كتابة النطاق (2, 5, 9) أو تحديد تلك الصفحات بصرياً بالنقر فوق مصغراتها.',
        },
        {
          question: 'هل تحافظ الصفحات المفصولة على جودة النصوص والروابط الأصلية؟',
          answer:
            'نعم، يتم نسخ كائنات الصفحة الأصلية دون إعادة تصيير، مما يحفظ حدة النصوص والرسوم المتجهة.',
        },
        {
          question: 'كيف يتم تنزيل الملفات إذا قسّمت المستند إلى عدة أجزاء؟',
          answer:
            'تُجمع كافة الملفات المقسمة تلقائياً في أرشيف ZIP واحد لتنزيله بضغطة واحدة.',
        },
      ],
    },
    en: {
      name: 'Split & Extract PDF',
      title: 'Split & Extract PDF Pages Online Free – Fast Local Processing | Image Solutions',
      description:
        'Split a PDF into separate files or extract custom page ranges online for free. 100% local browser engine with thumbnail selection and instant ZIP export.',
      keywords: [
        'split pdf online',
        'extract pages from pdf',
        'separate pdf pages free',
        'cut pdf by page range',
        'pdf splitter zip export',
      ],
      h1: 'Split PDF Documents & Extract Selected Pages Online',
      intro:
        'Break oversized PDFs into individual chapters or extract exact page ranges visually inside your browser, preserving vector text quality and exporting clean PDFs or ZIP bundles.',
      steps: [
        'Drop your PDF file into the splitter to preview every page thumbnail.',
        'Pick split-every-page mode, enter custom ranges (e.g., 1-3, 7), or click thumbnails.',
        'Run the local split and download your extracted PDF or bundled ZIP archive.',
      ],
      faqs: [
        {
          question: 'Does splitting PDFs degrade text sharpness or links?',
          answer:
            'No, pages are copied structurally rather than rasterized, keeping fonts, vectors, and selectable text crisp.',
        },
        {
          question: 'Can I extract non-contiguous pages into one new PDF?',
          answer:
            'Yes, enter comma-separated ranges or select individual thumbnails to export them into a single clean document.',
        },
        {
          question: 'Do my documents leave my computer during splitting?',
          answer:
            'Never. Everything executes locally in your browser without uploading files.',
        },
      ],
    },
  },

  'organize-pdf': {
    slug: 'organize-pdf',
    category: 'pdf',
    toolId: 'organize-pdf',
    relatedSlugs: ['merge-pdf', 'split-pdf', 'compress-pdf'],
    ar: {
      name: 'ترتيب وحذف وتدوير صفحات PDF',
      title: 'ترتيب وحذف وتدوير صفحات PDF أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'أعد ترتيب صفحات PDF بالسحب والإفلات، واحذف الصفحات غير المرغوبة، ودوّر الصفحات المائلة 90 أو 180 درجة أونلاين مجاناً محلياً بخصوصية تامة.',
      keywords: [
        'ترتيب صفحات PDF',
        'حذف صفحات من PDF',
        'تدوير صفحات PDF أونلاين',
        'تعديل اتجاه PDF مجاناً',
        'organize pdf pages',
      ],
      h1: 'ترتيب وتدوير وحذف صفحات PDF بصرياً بضغطة واحدة',
      intro:
        'تحكّم في بنية مستند PDF بالكامل من شاشة مصغرات واحدة: بدّل مواضع الصفحات بالسحب، احذف الصفحات الفارغة أو الزائدة، ودوّر الصفحات المقلوبة ثم احفظ نسخة جديدة.',
      steps: [
        'افتح ملف PDF لعرض مصغرات جميع صفحاته مرقمة بوضوح.',
        'اسحب الصفحات لإعادة ترتيبها، واضغط أيقونة التدوير أو الحذف على أي صفحة.',
        'احفظ التغييرات لتنزيل ملف PDF المنظم والمصحح فوراً.',
      ],
      faqs: [
        {
          question: 'هل يمكن تدوير صفحة واحدة فقط دون تدوير كامل الملف؟',
          answer:
            'نعم، كل بطاقة صفحة تملك أزرار تدوير مستقلة (90° يميناً أو يساراً) بالإضافة لخيار تدوير الكل.',
        },
        {
          question: 'هل أستطيع إضافة صفحة فارغة أو تكرار صفحة موجودة؟',
          answer:
            'نعم، يدعم المنظم تكرار الصفحات وإدراج صفحات فارغة أو من ملف PDF آخر في أي موضع.',
        },
        {
          question: 'هل تعمل الأداة مع ملفات PDF الكبيرة محلياً؟',
          answer:
            'نعم، تُعرض المصغرات محلياً بكفاءة عالية دون إرسال أي بيانات لخوادم خارجية.',
        },
      ],
    },
    en: {
      name: 'Organize, Rotate & Delete PDF Pages',
      title: 'Organize, Rotate & Delete PDF Pages Online Free – Fast Local Processing | Image Solutions',
      description:
        'Reorder PDF pages via drag-and-drop, delete unwanted pages, and rotate sideways scans 90°/180° online for free. Fast 100% local browser PDF organizer.',
      keywords: [
        'organize pdf pages',
        'rotate pdf page online',
        'delete pages from pdf',
        'rearrange pdf thumbnails',
        'fix sideways pdf scan',
      ],
      h1: 'Reorder, Rotate & Delete PDF Pages Visually Online',
      intro:
        'Take full control over multi-page PDFs from one thumbnail grid—drag pages into order, rotate individual sideways scans 90° or 180°, remove blank pages, and export cleanly.',
      steps: [
        'Open your PDF to view numbered page thumbnails inside the organizer.',
        'Drag pages to rearrange, click rotate on tilted scans, or remove extra pages.',
        'Export your newly ordered PDF locally in seconds.',
      ],
      faqs: [
        {
          question: 'Can I rotate just one scanned page instead of the whole PDF?',
          answer:
            'Yes, every thumbnail has independent 90° rotate controls alongside bulk rotation options.',
        },
        {
          question: 'Does deleting pages leave broken references or file bloat?',
          answer:
            'No, exporting rebuilds clean page trees referencing only the kept pages.',
        },
        {
          question: 'Is there any software installation required?',
          answer:
            'None—everything runs natively inside modern desktop and mobile browsers.',
        },
      ],
    },
  },

  'images-to-pdf': {
    slug: 'images-to-pdf',
    category: 'pdf',
    toolId: 'images-to-pdf',
    relatedSlugs: ['pdf-to-images', 'merge-pdf', 'compress-pdf'],
    ar: {
      name: 'تحويل الصور إلى PDF',
      title: 'تحويل الصور إلى PDF أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'حوّل صور JPG وPNG وWebP إلى ملف PDF واحد عالي الدقة مع ضبط حجم الصفحة A4 والهوامش والاتجاه أونلاين مجاناً محلياً بخصوصية تامة.',
      keywords: [
        'تحويل الصور إلى PDF',
        'دمج الصور في ملف PDF',
        'تحويل JPG إلى PDF أونلاين',
        'صنع ملف PDF من صور الجوال',
        'images to pdf free',
      ],
      h1: 'تحويل الصور إلى ملف PDF منسّق بجودة عالية محلياً',
      intro:
        'اجمع صورك والمستندات المصورة بصيغ JPG وPNG وWebP في ملف PDF احترافي واحد مع التحكم بمقاس الورق (A4، Letter، أو ملائم للصورة) والهوامش والترتيب.',
      steps: [
        'أضف صورة واحدة أو مجموعة صور من جهازك بالترتيب الذي تريده.',
        'اختر مقاس الصفحة (A4، Letter، أو Fit)، والاتجاه (عمودي/أفقي)، وحجم الهوامش.',
        'اضغط تحويل لتوليد ملف PDF عالي الدقة وتنزيله فوراً.',
      ],
      faqs: [
        {
          question: 'هل تحافظ الأداة على دقة الصور عند جمعها في PDF؟',
          answer:
            'نعم، يمكنك اختيار التضمين بجودة عالية أو مقاس الصفحة المطابق لأبعاد كل صورة لمنع أي قص أو تشويه.',
        },
        {
          question: 'هل يمكنني ترتيب الصور قبل تحويلها إلى PDF؟',
          answer:
            'نعم، يمكنك سحب بطاقات الصور لأعلى وأسفل لتحديد ترتيب الصفحات بدقة.',
        },
        {
          question: 'ما صيغ الصور المدعومة للتحويل إلى PDF؟',
          answer:
            'يدعم المحرك صور JPG وPNG وWebP وGIF وBMP مع تطبيع الشفافية تلقائياً.',
        },
      ],
    },
    en: {
      name: 'Images to PDF',
      title: 'Convert Images to PDF Online Free – Fast Local Processing | Image Solutions',
      description:
        'Convert JPG, PNG, and WebP photos into a clean PDF document online for free. Choose A4, Letter, margins, and page order locally with zero uploads.',
      keywords: [
        'images to pdf',
        'jpg to pdf converter',
        'combine photos into pdf',
        'png to pdf online free',
        'create pdf from images',
      ],
      h1: 'Convert JPG, PNG & WebP Images into a Clean PDF Document',
      intro:
        'Turn scans, receipts, and photo albums into a single print-ready PDF directly in your browser with customizable A4/Letter page sizing, orientation, margins, and drag-to-sort order.',
      steps: [
        'Drop one or more JPG, PNG, or WebP images into the browser converter.',
        'Configure page size (A4, Letter, or Fit-to-Image), orientation, and page margins.',
        'Click Create PDF and download your compiled document immediately.',
      ],
      faqs: [
        {
          question: 'Can I keep original image proportions without cropping?',
          answer:
            'Yes, choose Fit-to-Image page mode or Centered Contain so every photo displays completely without clipped edges.',
        },
        {
          question: 'Can I combine PNG and JPG images in the same PDF?',
          answer:
            'Yes, you can mix PNG, JPG, and WebP shots freely in a single PDF document.',
        },
        {
          question: 'Are my scanned IDs or receipts sent to a server?',
          answer:
            'Never. Your photos are compiled into PDF bytes locally inside your browser.',
        },
      ],
    },
  },

  'pdf-to-images': {
    slug: 'pdf-to-images',
    category: 'pdf',
    toolId: 'pdf-to-images',
    relatedSlugs: ['images-to-pdf', 'extract-text-pdf', 'compress-pdf'],
    ar: {
      name: 'تحويل PDF إلى صور',
      title: 'تحويل PDF إلى صور JPG وPNG أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'حوّل صفحات PDF إلى صور JPG أو PNG أو WebP فائقة الدقة مع اختيار دقة DPI وتصدير أرشيف ZIP أونلاين مجاناً داخل متصفحك بخصوصية تامة.',
      keywords: [
        'تحويل PDF إلى صور',
        'تحويل PDF إلى JPG',
        'استخراج صفحات PDF كصور PNG',
        'تصدير PDF صور عالية الدقة',
        'pdf to images free',
      ],
      h1: 'تحويل صفحات PDF إلى صور JPG وPNG وWebP عالية الدقة',
      intro:
        'حوّل كل صفحة من مستند PDF أو صفحات مختارة فقط إلى صور واضحة بدقة تصيير تصل إلى 300 DPI محلياً داخل المتصفح مع تنزيل فردي أو جماعي بصيغة ZIP.',
      steps: [
        'اختر ملف PDF لمعاينة صفحاته داخل مساحة التحويل.',
        'حدد صيغة الصورة (PNG أو JPG أو WebP) ودقة الوضوح المطلوبة أو نطاق الصفحات.',
        'ابدأ التحويل وحمّل الصور منفردة أو داخل أرشيف ZIP واحد.',
      ],
      faqs: [
        {
          question: 'ما الدقة المناسبة لتحويل PDF إلى صور واضحة للنصوص؟',
          answer:
            'دقة 150 DPI ممتازة للشاشات والسوشيال ميديا، بينما تمنحك 300 DPI وضوحاً عالياً للنصوص الدقيقة والطباعة.',
        },
        {
          question: 'هل يظهر الخط العربي داخل صفحات PDF بشكل صحيح عند التحويل لصور؟',
          answer:
            'نعم، يعتمد محرك التصيير على PDF.js داخل المتصفح لعرض النصوص العربية والخطوط المضمنة والرسوم بدقة تامة.',
        },
        {
          question: 'هل يمكنني تحويل صفحة واحدة فقط من ملف PDF طويل؟',
          answer:
            'نعم، حدد رقم الصفحة أو النطاق المطلوب لتصديره كصورة دون الحاجة لتحويل كامل المستند.',
        },
      ],
    },
    en: {
      name: 'PDF to JPG / PNG Images',
      title: 'PDF to JPG / PNG Images Online Free – Fast Local Processing | Image Solutions',
      description:
        'Render PDF pages as sharp JPG, PNG, or WebP images online for free. Choose DPI quality and export individual pictures or a ZIP bundle locally.',
      keywords: [
        'pdf to jpg online',
        'convert pdf to png',
        'pdf to images high dpi',
        'save pdf page as picture',
        'pdf to image zip free',
      ],
      h1: 'Convert PDF Pages to High-Resolution JPG, PNG & WebP Images',
      intro:
        'Export every page or selected ranges from any PDF into crisp images up to 300 DPI locally inside your browser—ideal for slides, previews, and social sharing.',
      steps: [
        'Open a PDF file in the local converter workspace.',
        'Select output image format (PNG, JPG, WebP), DPI resolution, and target pages.',
        'Render pages locally and download individual images or a single ZIP bundle.',
      ],
      faqs: [
        {
          question: 'Which image format should I pick for PDF documents?',
          answer:
            'Choose PNG for crisp text, charts, and diagrams; pick JPG or WebP for smaller files on photo-heavy brochures.',
        },
        {
          question: 'Can I convert only specific pages of a large PDF?',
          answer:
            'Yes, enter page numbers or ranges to render only the pages you need.',
        },
        {
          question: 'Does conversion preserve Arabic typography and embedded fonts?',
          answer:
            'Yes, PDF.js renders embedded glyphs, RTL scripts, and vector shapes accurately inside the browser.',
        },
      ],
    },
  },

  'compress-pdf': {
    slug: 'compress-pdf',
    category: 'pdf',
    toolId: 'compress-pdf',
    relatedSlugs: ['merge-pdf', 'split-pdf', 'add-page-numbers-pdf'],
    ar: {
      name: 'ضغط وتقليل حجم PDF',
      title: 'ضغط وتقليل حجم PDF أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'قلّل حجم ملف PDF مع الحفاظ على وضوح النصوص والصور أونلاين مجاناً داخل متصفحك بخصوصية تامة دون رفع مستنداتك أو تثبيت برامج.',
      keywords: [
        'ضغط ملف PDF',
        'تصغير حجم PDF أونلاين',
        'تقليل حجم PDF للرفع',
        'ضغط PDF بدون فقدان الجودة',
        'compress pdf free',
      ],
      h1: 'ضغط وتقليل حجم ملفات PDF مع موازنة الجودة والوضوح',
      intro:
        'قلّص حجم مستندات PDF الكبيرة لتناسب قيود البريد الإلكتروني وبوابات التقديم الحكومية والجامعية عبر تحسين البنية والصور محلياً داخل متصفحك.',
      steps: [
        'اختر ملف PDF الذي ترغب بتصغير حجمه من جهازك.',
        'حدد مستوى الضغط (هيكلي يحفظ النصوص، متوسط، أو أقصى ضغط لتقليص الصور).',
        'عاين نسبة التوفير والحجم الجديد بالكيلوبايت ثم نزّل الملف المضغوط.',
      ],
      faqs: [
        {
          question: 'ما الفرق بين الضغط الهيكلي (Lossless) وضغط الصور داخل PDF؟',
          answer:
            'الضغط الهيكلي ينظف الجداول والكائنات الزائدة مع إبقاء النصوص قابلة للتحديد، بينما يعيد الضغط القوي ضغط الصفحات والصور لتحقيق أصغر حجم ممكن.',
        },
        {
          question: 'هل أرى الحجم الجديد ومعدل التوفير قبل أو بعد الضغط مباشرة؟',
          answer:
            'نعم، يعرض المحرك الحجم الأصلي مقابل الحجم المضغوط والنسبة المئوية الموفّرة بوضوح.',
        },
        {
          question: 'هل يتم رفع مستنداتي المالية أو الرسمية لضغطها؟',
          answer:
            'لا إطلاقاً، تتم عملية التحسين والضغط محلياً 100% على جهازك.',
        },
      ],
    },
    en: {
      name: 'Compress PDF',
      title: 'Compress PDF Online Free – Reduce File Size Locally | Image Solutions',
      description:
        'Reduce PDF file size while preserving readable text and graphics online for free. 100% client-side compression with instant size savings comparison.',
      keywords: [
        'compress pdf online',
        'reduce pdf file size',
        'shrink pdf free',
        'optimize pdf for email',
        'browser pdf compressor',
      ],
      h1: 'Compress & Shrink PDF File Size Locally Without Uploading',
      intro:
        'Meet strict email or portal upload limits by trimming redundant PDF object streams and re-encoding heavy embedded bitmaps right inside your browser.',
      steps: [
        'Drop your oversized PDF into the local optimization workspace.',
        'Pick Structural Lossless optimization or Balanced/Strong image re-sampling.',
        'Review exact MB/KB savings and download your lightweight PDF immediately.',
      ],
      faqs: [
        {
          question: 'Will compressed PDF text remain selectable?',
          answer:
            'Structural Lossless mode preserves vector text and streams intact; raster-based modes target maximum size reduction on image-heavy scans.',
        },
        {
          question: 'How much size reduction can I expect?',
          answer:
            'Savings range from 15% on clean text PDFs up to 70%+ on scanner-generated image PDFs.',
        },
        {
          question: 'Are sensitive documents stored anywhere?',
          answer:
            'No. Compression executes strictly locally in browser memory with zero server uploads.',
        },
      ],
    },
  },

  'add-page-numbers-pdf': {
    slug: 'add-page-numbers-pdf',
    category: 'pdf',
    toolId: 'pdf-watermark-numbers',
    relatedSlugs: ['edit-pdf', 'compress-pdf', 'organize-pdf'],
    ar: {
      name: 'ترقيم صفحات PDF والعلامة المائية والقص',
      title: 'ترقيم صفحات PDF وإضافة علامة مائية أونلاين مجاناً | حلول الصور',
      description:
        'رقّم صفحات PDF تلقائياً وأضف علامة مائية نصية أو قص الهوامش الزائدة أونلاين مجاناً داخل متصفحك بخصوصية تامة وسرعة فورية.',
      keywords: [
        'ترقيم صفحات PDF',
        'إضافة أرقام صفحات PDF أونلاين',
        'علامة مائية على PDF',
        'قص هوامش PDF',
        'add page numbers to pdf',
      ],
      h1: 'ترقيم صفحات PDF وإضافة العلامة المائية وقص الهوامش',
      intro:
        'أضف ترقيماً احترافياً تلقائياً (1 من 10) في الترويسة أو التذييل، وضع علامات مائية لحماية المستندات، أو اقطع الهوامش البيضاء الزائدة بضغطة واحدة محلياً.',
      steps: [
        'ارفع مستند PDF إلى مساحة الترقيم والختم داخل المتصفح.',
        'اضبط موضع الترقيم وصيغته، أو فعّل العلامة المائية، أو حدّد هوامش القص.',
        'طبّق التعديلات ونزّل ملف PDF المرقم والمجهّز فوراً.',
      ],
      faqs: [
        {
          question: 'هل يمكنني بدء ترقيم PDF من رقم محدد أو استثناء صفحة الغلاف؟',
          answer:
            'نعم، يمكنك تحديد رقم البداية وتخطي الصفحة الأولى أو اختيار نطاق الصفحات المراد ترقيمها.',
        },
        {
          question: 'هل يدعم الترقيم والعلامة المائية النصوص العربية؟',
          answer:
            'نعم، تصيير النصوص المدمجة يدعم العربية والإنجليزية بوضوح مع التحكم في الشفافية والحجم والزاوية.',
        },
        {
          question: 'هل يمكن قص الهوامش العريضة لكل صفحات PDF دفعة واحدة؟',
          answer:
            'نعم، يتيح تبويب القص اقتطاع الهوامش العلوية والسفلية والجانبية موحداً عبر المستند.',
        },
      ],
    },
    en: {
      name: 'Number, Watermark & Crop PDF',
      title: 'Add Page Numbers & Watermark to PDF Online Free | Image Solutions',
      description:
        'Insert automatic page numbers, text watermarks, and trim white margins on PDFs online for free. Fast 100% browser-based processing with privacy.',
      keywords: [
        'add page numbers to pdf',
        'watermark pdf online free',
        'crop pdf margins',
        'bates numbering pdf',
        'stamp pdf header footer',
      ],
      h1: 'Add Page Numbers, Watermarks & Margin Crops to PDFs',
      intro:
        'Automatically stamp page numbers in headers or footers, overlay diagonal confidentiality watermarks, and trim wide margins across your entire PDF locally.',
      steps: [
        'Upload your PDF document into the local stamping workbench.',
        'Pick numbering format & position, configure watermark opacity, or adjust crop margins.',
        'Apply changes and download your clean, updated PDF.',
      ],
      faqs: [
        {
          question: 'Can I skip the cover page when numbering a PDF?',
          answer:
            'Yes, you can configure the starting page offset and numbering start index.',
        },
        {
          question: 'Can I apply transparent diagonal watermarks across all pages?',
          answer:
            'Yes, adjust watermark text, rotation angle, font size, and opacity cleanly.',
        },
        {
          question: 'Does cropping PDF margins work without re-encoding text?',
          answer:
            'Yes, PDF CropBox adjustments update page bounds cleanly while keeping text crisp.',
        },
      ],
    },
  },

  'edit-pdf': {
    slug: 'edit-pdf',
    category: 'pdf',
    toolId: 'pdf-editor',
    relatedSlugs: ['sign-pdf', 'add-page-numbers-pdf', 'redact-pdf'],
    ar: {
      name: 'محرر PDF وإضافة نصوص وأشكال',
      title: 'محرر PDF أونلاين مجاناً – تعديل وإضافة نصوص وأشكال محلياً | حلول الصور',
      description:
        'عدّل ملفات PDF أونلاين مجاناً وأضف نصوصاً عربية وإنجليزية وملاحظات وأشكالاً وتظليلاً وتعبئة نماذج داخل متصفحك بخصوصية تامة دون برامج.',
      keywords: [
        'محرر PDF أونلاين',
        'الكتابة على ملف PDF',
        'تعديل ملفات PDF مجاناً',
        'إضافة ملاحظات وأشكال على PDF',
        'edit pdf online free',
      ],
      h1: 'محرر PDF تفاعلي لإضافة النصوص والملاحظات والأشكال وتعبئة النماذج',
      intro:
        'افتح أي ملف PDF للكتابة فوقه بالعربية أو الإنجليزية، وإضافة التظليل والمستطيلات والأسهم، وتعبئة حقول النماذج التفاعلية AcroForm محلياً مع حفظ التعديلات كملف PDF جديد.',
      steps: [
        'افتح مستند PDF في المحرر التفاعلي وانتقل إلى الصفحة المطلوبة.',
        'أضف صناديق نص، علامات تظليل، أشكال هندسية، أو عبّئ حقول النموذج الموجودة.',
        'اضغط حفظ وتصدير لتنزيل ملف PDF المعدّل بجودة أصلية عالية.',
      ],
      faqs: [
        {
          question: 'هل يدعم محرر PDF الكتابة باللغة العربية بشكل سليم؟',
          answer:
            'نعم، يتم تصيير النصوص العربية بخطوط متوافقة داخل المتصفح وتضمينها بنجاح في الصفحات المصدّرة.',
        },
        {
          question: 'هل يمكنني تعبئة نماذج PDF التفاعلية وحفظها؟',
          answer:
            'نعم، يكتشف المحرر حقول AcroForm القابلة للتعبئة ويسمح بتعديل قيمها وحفظها.',
        },
        {
          question: 'هل تبقى مستنداتي محلية أثناء التعديل؟',
          answer:
            'نعم، لا يخرج ملفك من متصفحك في أي مرحلة من مراحل التحرير أو التصدير.',
        },
      ],
    },
    en: {
      name: 'PDF Editor, Annotations & Forms',
      title: 'Free Online PDF Editor – Add Text, Shapes & Fill Forms Locally | Image Solutions',
      description:
        'Edit PDF documents online for free: insert bilingual text boxes, highlights, shapes, freehand notes, and fill PDF forms 100% locally in your browser.',
      keywords: [
        'edit pdf online free',
        'add text to pdf',
        'annotate pdf highlights',
        'fill pdf form browser',
        'free pdf editor no watermark',
      ],
      h1: 'Interactive PDF Editor for Text, Highlights, Shapes & Forms',
      intro:
        'Add crisp text overlays, highlights, callout shapes, freehand ink notes, and fill AcroForm fields directly inside your browser—zero account signup or watermarks.',
      steps: [
        'Load your PDF document and navigate to any page inside the canvas editor.',
        'Insert text, draw shapes/highlights, or fill interactive form inputs.',
        'Click Export PDF to download your updated document immediately.',
      ],
      faqs: [
        {
          question: 'Can I write Arabic and English text on PDF pages?',
          answer:
            'Yes, bilingual RTL and LTR text overlays render cleanly and embed into exported pages.',
        },
        {
          question: 'Does the editor add watermarks to free exports?',
          answer:
            'Never—exported PDFs are 100% clean with no logos or usage limits.',
        },
        {
          question: 'Can I fill interactive checkboxes and text fields?',
          answer:
            'Yes, detected AcroForm fields can be edited directly and exported.',
        },
      ],
    },
  },

  'sign-pdf': {
    slug: 'sign-pdf',
    category: 'pdf',
    toolId: 'sign-pdf',
    relatedSlugs: ['edit-pdf', 'protect-unlock-pdf', 'redact-pdf'],
    ar: {
      name: 'توقيع ملفات PDF إلكترونياً',
      title: 'توقيع ملفات PDF إلكترونياً أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'وقّع ملفات والعقود PDF إلكترونياً بالرسم أو الكتابة أو رفع صورة توقيع شفاف أونلاين مجاناً داخل متصفحك بخصوصية وأمان تام دون رفع العقود.',
      keywords: [
        'توقيع PDF إلكترونياً',
        'إضافة توقيع على ملف PDF',
        'توقيع العقود أونلاين مجاناً',
        'رسم توقيع على PDF',
        'sign pdf online free',
      ],
      h1: 'توقيع ملفات PDF والعقود إلكترونياً بخصوصية محلية تامة',
      intro:
        'أنشئ توقيعك بالماوس أو اللمس، أو اكتبه بأنماط خطية أنيقة، أو ارفع صورة توقيعك وأدرجه فوق أي صفحة في العقد مع تحديد الحجم والموضع بدقة.',
      steps: [
        'ارفع مستند العقد أو النموذج PDF إلى مساحة التوقيع المحلية.',
        'ارسم توقيعك باليد أو اكتب اسمك أو ارفع صورة ختم/توقيع شفاف.',
        'ضع التوقيع في الموضع المحدد واضغط حفظ لتنزيل ملف PDF الموقّع فوراً.',
      ],
      faqs: [
        {
          question: 'هل تُحفظ نسخة من توقيعي أو مستنداتي على خوادم الموقع؟',
          answer:
            'لا إطلاقاً، يتم دمج التوقيع داخل ملف PDF محلياً في متصفحك دون إرسال العقد أو التوقيع لأي خادم.',
        },
        {
          question: 'هل يمكنني التحكم في شفافية وحجم التوقيع على الصفحة؟',
          answer:
            'نعم، يمكنك تكبير وتصغير التوقيع وسحبه لأي مكان وتكراره على صفحات متعددة.',
        },
        {
          question: 'هل يمكن رفع صورة لختم شركة أو توقيع ورقي ممسوح؟',
          answer:
            'نعم، يمكنك إدراج صورة PNG أو JPG لتوقيعك مع دمج نظيف فوق نص المستند.',
        },
      ],
    },
    en: {
      name: 'Sign PDF Electronically',
      title: 'Sign PDF Electronically Online Free – Fast Local Processing | Image Solutions',
      description:
        'Draw, type, or upload a signature image and place it onto any PDF contract online for free. 100% private local browser signing with zero server uploads.',
      keywords: [
        'sign pdf online free',
        'electronic signature pdf',
        'draw signature on pdf',
        'add signature image to pdf',
        'private pdf signer',
      ],
      h1: 'Sign PDF Documents Electronically with Total Local Privacy',
      intro:
        'Create a crisp handwritten signature via mouse or touch, generate a typed cursive signature, or import a stamp image—and place it accurately on any PDF page locally.',
      steps: [
        'Open the PDF contract or form you want to sign inside the browser.',
        'Draw your signature, type your name, or upload a signature/stamp image.',
        'Position and resize the signature on the page, then download your signed PDF.',
      ],
      faqs: [
        {
          question: 'Are my signed PDFs or signature images stored online?',
          answer:
            'Never. Both your signature and contract remain 100% inside your local browser session.',
        },
        {
          question: 'Can I sign multiple pages of the same PDF?',
          answer:
            'Yes, once created, your signature can be placed across any number of pages.',
        },
        {
          question: 'Does signing work well on mobile touchscreens?',
          answer:
            'Yes, the signature pad uses responsive pointer smoothing for clean strokes on phones and tablets.',
        },
      ],
    },
  },

  'extract-text-pdf': {
    slug: 'extract-text-pdf',
    category: 'pdf',
    toolId: 'pdf-search-extract',
    relatedSlugs: ['extract-tables-pdf', 'pdf-to-word', 'split-pdf'],
    ar: {
      name: 'البحث واستخراج النصوص والصور من PDF',
      title: 'استخراج النصوص والصور من PDF والبحث فيها أونلاين مجاناً | حلول الصور',
      description:
        'ابحث داخل ملفات PDF واستخرج كامل النصوص العربية والإنجليزية والصور المضمنة والروابط أونلاين مجاناً داخل متصفحك بخصوصية تامة وسرعة عالية.',
      keywords: [
        'استخراج النص من PDF',
        'نسخ النص من ملف PDF',
        'استخراج الصور من PDF',
        'البحث داخل ملف PDF أونلاين',
        'extract text from pdf',
      ],
      h1: 'البحث في ملفات PDF واستخراج النصوص والصور المضمنة',
      intro:
        'استخرج نصوص PDF المصنفة صفحة بصفحة مع دعم ترتيب اتجاه النص العربي، وابحث عن الكلمات المفتاحية فوراً، أو احفظ الصور الأصلية المضمنة داخل المستند في أرشيف ZIP.',
      steps: [
        'افتح ملف PDF في أداة الاستخراج والبحث المحلية.',
        'استعرض النص المستخرج أو ابحث عن أي عبارة أو بدّل لتبويب الصور المضمنة.',
        'انسخ النص أو نزّله بصيغة TXT/Markdown أو حمّل جميع الصور المستخرجة.',
      ],
      faqs: [
        {
          question: 'هل يعالج المستخرج النصوص العربية بشكل مقروء ومرتب؟',
          answer:
            'نعم، يطبق المحرك فرزاً مكانياً ذكياً للسطور العربية لاستعادة ترتيب الكلمات والفقرات بأقصى دقة.',
        },
        {
          question: 'هل يمكن استخراج الصور الموجودة داخل ملف PDF بجودتها الأصلية؟',
          answer:
            'نعم، يستخرج الأداة صور الصفحات المضمنة ويتيح تنزيلها فرادى أو في حزمة ZIP واحدة.',
        },
        {
          question: 'ماذا لو كان ملف PDF عبارة عن صور ممسوحة بالماسح الضوئي؟',
          answer:
            'يمكنك استخراج صفحات PDF كصور عالية الدقة ثم معالجتها، أما المستندات النصية فتُقرأ فوراً خلال ثوانٍ.',
        },
      ],
    },
    en: {
      name: 'Search PDF, Extract Text & Images',
      title: 'Extract Text & Images from PDF Online Free | Image Solutions',
      description:
        'Search inside PDFs and extract Arabic/English text, embedded pictures, and links online for free. Runs 100% locally in your browser for privacy.',
      keywords: [
        'extract text from pdf',
        'pdf text extractor online',
        'extract images from pdf',
        'search inside pdf browser',
        'pdf to txt free',
      ],
      h1: 'Search PDF Content & Extract Structured Text and Images',
      intro:
        'Pull clean text page-by-page with RTL-aware line ordering, run instant keyword searches with match highlights, and extract embedded images into a downloadable ZIP bundle.',
      steps: [
        'Load any PDF document into the local extraction workspace.',
        'Search keywords or inspect extracted page text and embedded image assets.',
        'Copy clean text, download TXT/Markdown, or export extracted images as ZIP.',
      ],
      faqs: [
        {
          question: 'Does text extraction preserve Arabic and mixed RTL/LTR lines?',
          answer:
            'Yes, geometric line grouping reconstructs Arabic reading flow cleanly from PDF text runs.',
        },
        {
          question: 'Can I extract embedded images without taking screenshots?',
          answer:
            'Yes, embedded image assets are extracted directly and can be saved individually or in a ZIP.',
        },
        {
          question: 'Are extracted files sent to external servers?',
          answer:
            'No, parsing runs completely inside your browser.',
        },
      ],
    },
  },

  'extract-tables-pdf': {
    slug: 'extract-tables-pdf',
    category: 'pdf',
    toolId: 'pdf-table-extract',
    relatedSlugs: ['pdf-to-excel', 'extract-text-pdf', 'csv-to-excel'],
    ar: {
      name: 'استخراج الجداول من PDF',
      title: 'استخراج الجداول من PDF إلى Excel وCSV أونلاين مجاناً | حلول الصور',
      description:
        'استخرج الجداول والقوائم المالية من ملفات PDF وحوّلها مباشرة إلى ملفات Excel XLSX أو CSV أو JSON أونلاين مجاناً داخل متصفحك بخصوصية تامة.',
      keywords: [
        'استخراج الجداول من PDF',
        'تحويل جدول PDF إلى Excel',
        'نسخ جدول من PDF إلى CSV',
        'استخراج بيانات الجداول أونلاين',
        'extract tables from pdf',
      ],
      h1: 'اكتشاف واستخراج الجداول من PDF إلى Excel وCSV بدقة',
      intro:
        'يكتشف المحرك شبكات الأعمدة والصفوف داخل الفواتير والكشوف البنكية والتقارير PDF ليحولها تلقائياً إلى جداول منظمة قابلة للتعديل والتصدير بصيغ XLSX وCSV.',
      steps: [
        'ارفع ملف PDF الذي يحتوي على الجداول أو الفواتير.',
        'استعرض الجداول المكتشفة تلقائياً وعدّل أي خلية إذا لزم داخل المعاينة.',
        'صدّر الجدول المطلوب أو جميع الجداول دفعة واحدة بصيغة Excel XLSX أو CSV.',
      ],
      faqs: [
        {
          question: 'هل تحافظ الجداول العربية على ترتيب الأعمدة من اليمين لليسار؟',
          answer:
            'نعم، يدعم كاشف الجداول ترتيب الأعمدة للغة العربية RTL مع تصدير CSV بترميز UTF-8 BOM متوافق مع Excel.',
        },
        {
          question: 'هل يمكنني تصدير كل جداول المستند في ملف Excel واحد؟',
          answer:
            'نعم، يمكن تصدير كل جدول على حدة أو حفظ جميع الجداول في أوراق عمل متعددة داخل ملف XLSX واحد.',
        },
        {
          question: 'هل الفواتير والكشوف المالية آمنة أثناء الاستخراج؟',
          answer:
            'آمنة 100% لأن التحليل والاستخراج يتم داخل متصفحك دون رفع ملفاتك أبداً.',
        },
      ],
    },
    en: {
      name: 'Extract PDF Tables to CSV & Excel',
      title: 'Extract Tables from PDF to Excel & CSV Online Free | Image Solutions',
      description:
        'Detect and extract structured tables from PDF reports and invoices into editable CSV, JSON, and Excel (.xlsx) files locally in your browser for free.',
      keywords: [
        'extract tables from pdf',
        'pdf table to excel',
        'pdf table to csv',
        'convert pdf invoice table',
        'free pdf table extractor',
      ],
      h1: 'Detect & Extract PDF Tables Directly to Excel and CSV',
      intro:
        'Automatically identify tabular columns and rows inside invoices, financial statements, and PDF reports—then inspect cells live and export clean XLSX or CSV sheets locally.',
      steps: [
        'Drop your PDF containing tabular reports or invoices.',
        'Preview detected tables and review column alignments across pages.',
        'Download clean Excel (.xlsx) or UTF-8 CSV spreadsheets immediately.',
      ],
      faqs: [
        {
          question: 'Do Arabic CSV exports open cleanly in Microsoft Excel?',
          answer:
            'Yes, CSV exports include optional UTF-8 BOM so Arabic text renders properly without garbled characters.',
        },
        {
          question: 'Can multiple tables from one PDF be exported together?',
          answer:
            'Yes, batch-export all extracted tables into an Excel workbook or ZIP bundle.',
        },
        {
          question: 'Is table parsing done privately without external APIs?',
          answer:
            'Yes, all coordinate clustering and serialization run 100% client-side.',
        },
      ],
    },
  },

  'protect-unlock-pdf': {
    slug: 'protect-unlock-pdf',
    category: 'pdf',
    toolId: 'protect-unlock-pdf',
    relatedSlugs: ['redact-pdf', 'sign-pdf', 'compress-pdf'],
    ar: {
      name: 'حماية وفك قفل PDF بكلمة مرور',
      title: 'حماية وفك قفل PDF بكلمة مرور أونلاين مجاناً | حلول الصور',
      description:
        'شفّر ملفات PDF بكلمة مرور وصلاحيات طباعة أو فك قفل الملفات المحمية بكلمتها أونلاين مجاناً داخل متصفحك بخصوصية تامة دون رفع مستنداتك.',
      keywords: [
        'حماية ملف PDF بكلمة مرور',
        'تشفير PDF أونلاين',
        'فك قفل PDF',
        'إزالة كلمة سر PDF',
        'protect unlock pdf password',
      ],
      h1: 'قفل وتشفير ملفات PDF بكلمة مرور أو فك حمايتها محلياً',
      intro:
        'أمّن ملفات PDF الحساسة بتشفير AES-256 وضبط صلاحيات الطباعة والنسخ، أو أزل كلمة المرور من مستنداتك الخاصة بعد إدخال كلمة السر المصرح بها.',
      steps: [
        'ارفع ملف PDF واختر وضع «قفل وحماية» أو «فك القفل».',
        'أدخل كلمة المرور المطلوبة وحدّد أذونات الطباعة والنسخ عند التشفير.',
        'نزّل ملف PDF المشفر أو المفكوك فوراً على جهازك.',
      ],
      faqs: [
        {
          question: 'ما نوع التشفير المستخدم لحماية ملفات PDF؟',
          answer:
            'يستخدم المحرك تشفيراً قوياً معيارياً (AES-256 / RC4 قياسي) متوافقاً مع Adobe Acrobat ومتصفحات الويب.',
        },
        {
          question: 'هل تفك الأداة قفل ملف PDF دون معرفة كلمة مروره؟',
          answer:
            'يتطلب فك القفل الفعلي إدخال كلمة المرور الأصلية الصحيحة لصاحب الملف؛ وإذا كان محمياً بقيود طباعة فقط فتُزال بأمان.',
        },
        {
          question: 'هل تُرسل كلمات المرور أو الملفات السرية عبر الإنترنت؟',
          answer:
            'لا نهائياً، كل عمليات التشفير وفك القفل تجري داخل متصفحك فقط.',
        },
      ],
    },
    en: {
      name: 'Protect & Unlock PDF with Password',
      title: 'Protect & Unlock PDF with Password Online Free | Image Solutions',
      description:
        'Encrypt PDF files with strong password protection and permissions, or unlock authorized PDFs online for free inside your browser with full privacy.',
      keywords: [
        'protect pdf with password',
        'encrypt pdf online',
        'unlock pdf password',
        'remove pdf restrictions free',
        'aes 256 pdf security',
      ],
      h1: 'Password-Protect & Unlock PDF Documents Locally',
      intro:
        'Lock confidential PDFs with AES encryption and custom print/copy permissions, or remove password restrictions from authorized documents right in your browser.',
      steps: [
        'Load your PDF and toggle between Protect PDF or Unlock PDF mode.',
        'Enter the password and optionally customize copy/print permissions.',
        'Download the encrypted or unlocked PDF directly to your device.',
      ],
      faqs: [
        {
          question: 'Does unlocking a password-protected PDF require the password?',
          answer:
            'Yes, user-password locked files require entering the valid password; owner permission locks can be cleared cleanly.',
        },
        {
          question: 'Are passwords or encrypted documents sent over the network?',
          answer:
            'Never. Encryption and decryption run 100% locally in your browser memory.',
        },
        {
          question: 'Will Adobe Reader and Chrome open the protected PDF?',
          answer:
            'Yes, standard PDF encryption ensures universal compatibility across desktop and mobile readers.',
        },
      ],
    },
  },

  'redact-pdf': {
    slug: 'redact-pdf',
    category: 'pdf',
    toolId: 'redact-clean-pdf',
    relatedSlugs: ['protect-unlock-pdf', 'compare-pdf', 'edit-pdf'],
    ar: {
      name: 'طمس وإخفاء البيانات الحساسة في PDF',
      title: 'طمس وإخفاء البيانات الحساسة في PDF أونلاين مجاناً | حلول الصور',
      description:
        'اطمس البيانات السرية والأرقام والحسابات من ملفات PDF نهائياً مع مسح Metadata وتسطيح النماذج أونلاين مجاناً محلياً بخصوصية وأمان تام.',
      keywords: [
        'طمس البيانات في PDF',
        'إخفاء نص حساس في PDF',
        'تنظيف بيانات PDF المخفية',
        'تسطيح نماذج PDF',
        'redact pdf online free',
      ],
      h1: 'الطمس الحقيقي للبيانات الحساسة في PDF وتنظيف البيانات المخفية',
      intro:
        'احذف المعلومات السرية نهائياً من مستندات PDF بدلاً من مجرد تغطيتها بمربع أسود، مع خيار إزالة البيانات الوصفية Metadata وتسطيح الطبقات والنماذج لمنع استرجاعها.',
      steps: [
        'ارفع مستند PDF في مساحة الطمس والتنظيف الأمنية.',
        'حدّد مناطق الطمس أو الكلمات السرية، واختر خيارات مسح البيانات الوصفية.',
        'نفّذ الطمس الحقيقي وحمّل مستند PDF الآمن الخالي من التسريبات.',
      ],
      faqs: [
        {
          question: 'لماذا يُعد الطمس الحقيقي أكثر أماناً من رسم مستطيل أسود؟',
          answer:
            'رسم مستطيل فوق النص يترك النص الحساس قابلاً للنسخ من خلفه، بينما يحذف الطمس الحقيقي بيانات المنطقة كلياً.',
        },
        {
          question: 'هل تحذف الأداة بيانات المؤلف وتاريخ الإنشاء المخفية في PDF؟',
          answer:
            'نعم، تتضمن الأداة زر تنظيف شامل لحقول Info وXMP المخفية في ترويسة الملف.',
        },
        {
          question: 'هل تغادر المستندات الحساسة جهازي عند استخدام أداة الطمس؟',
          answer:
            'لا إطلاقاً، تتم المعالجة الأمنية بالكامل محلياً داخل متصفحك.',
        },
      ],
    },
    en: {
      name: 'True PDF Redaction, Metadata Scrub & Flatten',
      title: 'Redact Sensitive Data in PDF & Clean Metadata Online Free | Image Solutions',
      description:
        'Permanently redact confidential text and regions in PDFs, strip hidden metadata, and flatten form annotations 100% locally in your browser for free.',
      keywords: [
        'redact pdf online',
        'permanently hide pdf text',
        'remove pdf metadata',
        'flatten pdf forms',
        'secure pdf redaction tool',
      ],
      h1: 'True PDF Redaction, Metadata Scrubbing & Layer Flattening',
      intro:
        'Permanently burn out sensitive details so underlying text cannot be copied or recovered, scrub author/software XMP tags, and flatten interactive form fields safely inside your browser.',
      steps: [
        'Open your sensitive PDF in the local security redaction workspace.',
        'Mark regions or keywords to black out and enable Metadata Scrubbing / Flatten.',
        'Apply true redaction and download your sanitized, unrecoverable PDF.',
      ],
      faqs: [
        {
          question: 'Why is True Redaction safer than drawing a black box?',
          answer:
            'Visual black boxes leave hidden selectable text underneath; true redaction destroys underlying text/pixel data cleanly.',
        },
        {
          question: 'Does this remove hidden author and software tags from PDF properties?',
          answer:
            'Yes, the metadata scrubber clears PDF Info dictionaries and embedded XMP XML packets.',
        },
        {
          question: 'Can confidential legal or HR files be redacted offline/locally?',
          answer:
            'Yes, everything runs locally in your browser with zero server contact.',
        },
      ],
    },
  },

  'compare-pdf': {
    slug: 'compare-pdf',
    category: 'pdf',
    toolId: 'compare-pdf',
    relatedSlugs: ['redact-pdf', 'extract-text-pdf', 'merge-pdf'],
    ar: {
      name: 'مقارنة ملفات PDF وكشف الفروقات',
      title: 'مقارنة ملفات PDF وكشف الفروقات أونلاين مجاناً | حلول الصور',
      description:
        'قارن نسختين من مستند PDF واكشف الفروقات النصية والبصرية سطراً بسطر وصفحة بصفحة أونلاين مجاناً داخل متصفحك بخصوصية تامة وسرعة فورية.',
      keywords: [
        'مقارنة ملفات PDF',
        'كشف الفروقات بين ملفين PDF',
        'مقارنة عقود PDF أونلاين',
        'تحليل تغييرات PDF',
        'compare two pdfs free',
      ],
      h1: 'مقارنة ملفين PDF وكشف التعديلات النصية والبصرية بدقة',
      intro:
        'تحقق من أي تغيير خفي بين مسودتين لعقد أو تقرير PDF عبر مقارنة النص كلمة بكلمة ومقارنة البكسلات بصرياً صفحة بصفحة داخل متصفحك دون رفع أي مستند.',
      steps: [
        'ارفع النسخة الأصلية (الملف أ) والنسخة المعدلة (الملف ب) داخل مساحة المقارنة.',
        'تصفّح تقرير الفروقات النصية الملون (إضافة/حذف) وخريطة الفروقات البصرية.',
        'راجِع الصفحات المتغيرة وتصدير ملخص الفروقات إن رغبت.',
      ],
      faqs: [
        {
          question: 'هل تكتشف الأداة تغيير رقم واحد أو حرف داخل عقد طويل؟',
          answer:
            'نعم، تفحص المقارنة النصية كل صفحة وتميّز الكلمات والأرقام المضافة والمحذوفة فوراً.',
        },
        {
          question: 'ماذا لو كان التعديل في صورة أو توقيع وليس في النص؟',
          answer:
            'توفر الأداة أيضاً مقارنة بصرية على مستوى الصفحة تبرز أي اختلاف في الشكل أو التوقيع.',
        },
        {
          question: 'هل تُرسل نسختا العقد إلى خادم للمقارنة؟',
          answer:
            'لا، تجري المقارنة محلياً بالكامل داخل ذاكرة المتصفح.',
        },
      ],
    },
    en: {
      name: 'Compare Two PDFs & Highlight Differences',
      title: 'Compare PDF Files Online Free – Text & Visual Diff | Image Solutions',
      description:
        'Compare two PDF versions side by side and highlight text changes and visual pixel differences 100% locally in your browser for free.',
      keywords: [
        'compare pdf files',
        'pdf diff tool online',
        'find differences between two pdfs',
        'compare pdf contracts',
        'visual pdf diff',
      ],
      h1: 'Compare Two PDF Documents for Text & Visual Differences',
      intro:
        'Spot subtle contract edits, swapped numbers, or layout changes across two PDF revisions using synchronized word-by-word text diffs and per-page visual diff inspection.',
      steps: [
        'Load the original PDF (File A) and revised PDF (File B) into the comparator.',
        'Review color-coded text additions/deletions and switch to visual diff overlays.',
        'Inspect affected pages and export a clean comparison summary.',
      ],
      faqs: [
        {
          question: 'Does PDF comparison detect tiny numeric or word changes?',
          answer:
            'Yes, text diffing compares extracted content page by page and highlights every changed token.',
        },
        {
          question: 'Can it spot stamped signatures or image differences?',
          answer:
            'Yes, visual diffing highlights pixel-level discrepancies between rendered page pairs.',
        },
        {
          question: 'Are private contracts kept strictly on my computer?',
          answer:
            'Yes, all comparison runs client-side with zero uploads.',
        },
      ],
    },
  },

  'pdf-to-word': {
    slug: 'pdf-to-word',
    category: 'pdf',
    toolId: 'word-pdf-converter',
    relatedSlugs: ['word-to-pdf', 'extract-text-pdf', 'pdf-to-excel'],
    workbenchPreset: { pdfOfficePair: 'word', pdfOfficeDirection: 'pdf-to-office' },
    ar: {
      name: 'تحويل PDF إلى Word والعكس',
      title: 'تحويل PDF إلى Word أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'حوّل ملفات PDF إلى مستندات Word (DOCX) قابلة للتعديل والعكس أونلاين مجاناً داخل متصفحك مع الحفاظ على النص العربي بخصوصية تامة.',
      keywords: [
        'تحويل PDF إلى Word',
        'تحويل PDF إلى DOCX عربي',
        'تحويل ملف PDF لوورد قابل للتعديل',
        'PDF to Word أونلاين مجاناً',
        'pdf to docx browser',
      ],
      h1: 'تحويل ملفات PDF إلى Word (DOCX) قابلة للتعديل محلياً',
      intro:
        'استخرج نصوص وعناوين وجداول ملفات PDF وأنشئ ملف Word (.docx) منسقاً وقابلاً للتعديل محلياً داخل متصفحك مع دعم التحويل العكسي من Word إلى PDF بضغطة واحدة.',
      steps: [
        'اختر ملف PDF الذي ترغب بتحويله إلى مستند Word (.docx).',
        'عاين البنية المستخرجة وتأكد من اتجاه النصوص والفقرات.',
        'اضغط تحويل وحمّل ملف DOCX الجاهز للفتح في Microsoft Word أو LibreOffice.',
      ],
      faqs: [
        {
          question: 'هل يدعم محول PDF إلى Word المستندات العربية؟',
          answer:
            'نعم، يحافظ المحرك على اتجاه الفقرات العربية RTL ويصدر ملفات DOCX صالحة للفتح والتعديل الفوري.',
        },
        {
          question: 'هل يمكنني أيضاً تحويل Word DOCX إلى PDF في نفس المساحة؟',
          answer:
            'نعم، يمكنك التبديل لعكس الاتجاه فوراً أو زيارة صفحة تحويل Word إلى PDF المخصصة.',
        },
        {
          question: 'هل تُرفع مستنداتي لتحويلها إلى Word؟',
          answer:
            'لا، يتم بناء حزمة DOCX أو ملف PDF محلياً بالكامل داخل متصفحك.',
        },
      ],
    },
    en: {
      name: 'PDF to Word (DOCX) Converter',
      title: 'Convert PDF to Word DOCX Online Free – Fast Local Processing | Image Solutions',
      description:
        'Convert PDF documents into editable Word (.docx) files and back online for free. Supports Arabic & English text locally in your browser with privacy.',
      keywords: [
        'pdf to word online',
        'convert pdf to docx free',
        'editable word from pdf',
        'arabic pdf to word',
        'local pdf to docx converter',
      ],
      h1: 'Convert PDF Documents into Editable Word (DOCX) Files',
      intro:
        'Transform PDF reports and letters into editable Microsoft Word (.docx) files inside your browser—preserving paragraph flow and RTL Arabic ordering with zero server uploads.',
      steps: [
        'Upload your PDF document into the PDF to Word workspace.',
        'Preview extracted headings, paragraphs, and document flow.',
        'Click Convert and download your editable .docx file immediately.',
      ],
      faqs: [
        {
          question: 'Does PDF to Word work with Arabic and bilingual PDFs?',
          answer:
            'Yes, RTL paragraphs and Arabic Unicode characters are structured cleanly inside the exported DOCX XML.',
        },
        {
          question: 'Can I also convert Word DOCX back to PDF?',
          answer:
            'Yes, switch direction anytime or open our dedicated Word to PDF converter page.',
        },
        {
          question: 'Is there any page limit or cloud upload?',
          answer:
            'No uploads at all—all conversion executes locally in your browser.',
        },
      ],
    },
  },

  'word-to-pdf': {
    slug: 'word-to-pdf',
    category: 'pdf',
    toolId: 'word-pdf-converter',
    isSubRoute: true,
    parentSlug: 'pdf-to-word',
    relatedSlugs: ['pdf-to-word', 'office-document-converter', 'merge-pdf'],
    workbenchPreset: { pdfOfficePair: 'word', pdfOfficeDirection: 'office-to-pdf' },
    ar: {
      name: 'تحويل Word إلى PDF',
      title: 'تحويل Word إلى PDF أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'حوّل مستندات Word (DOCX) إلى ملفات PDF جاهزة للطباعة والمشاركة أونلاين مجاناً داخل متصفحك مع حفظ التنسيق والعربية بخصوصية تامة.',
      keywords: [
        'تحويل Word إلى PDF',
        'تحويل DOCX إلى PDF أونلاين',
        'حفظ ملف وورد كـ PDF',
        'تحويل مستند عربي إلى PDF',
        'word to pdf free',
      ],
      h1: 'تحويل مستندات Word (DOCX) إلى PDF جاهز للطباعة',
      intro:
        'حوّل ملفات Microsoft Word (.docx) إلى مستندات PDF ثابتة التنسيق ومهيأة للطباعة والمشاركة محلياً داخل المتصفح مع دعم كامل للنصوص العربية والجداول.',
      steps: [
        'اسحب ملف Word (.docx) إلى مساحة العمل المعدّة مسبقاً.',
        'عاين الصفحات والتنسيق والجداول والاتجاه العربي أو الإنجليزي.',
        'اضغط تحويل وحمّل ملف PDF الناتج بجودة عالية فوراً.',
      ],
      faqs: [
        {
          question: 'هل يحافظ التحويل من Word إلى PDF على العناوين والجداول؟',
          answer:
            'نعم، يحلّل المحرك بنية مستند DOCX ويعرض العناوين والفقرات والقوائم والجداول في صفحات PDF مرتبة.',
        },
        {
          question: 'هل تظهر الخطوط العربية متصلة وبالمحاذاة الصحيحة؟',
          answer:
            'نعم، يُرسم النص العربي عبر محرك المتصفح الأصلي لضمان اتصال الحروف ودقة RTL.',
        },
        {
          question: 'هل تغادر مستندات Word جهازي أثناء التحويل؟',
          answer:
            'لا نهائياً، تتم المعالجة 100% محلياً داخل متصفحك.',
        },
      ],
    },
    en: {
      name: 'Word to PDF Converter',
      title: 'Convert Word DOCX to PDF Online Free – Fast Local Processing | Image Solutions',
      description:
        'Turn Word (.docx) files into crisp, print-ready PDF documents online for free. 100% client-side browser conversion with Arabic & English support.',
      keywords: [
        'word to pdf online',
        'convert docx to pdf free',
        'save word document as pdf',
        'docx to pdf converter',
        'local word to pdf',
      ],
      h1: 'Convert Word (.docx) Files into Print-Ready PDFs Locally',
      intro:
        'Transform Microsoft Word documents into universally readable PDF files with preserved headings, tables, and RTL/LTR typography—processed entirely inside your browser.',
      steps: [
        'Drop your .docx file into the pre-configured Word to PDF converter.',
        'Review parsed headings, tables, and paginated layout preview.',
        'Click Convert to PDF and download your clean document instantly.',
      ],
      faqs: [
        {
          question: 'Are headings, bullet lists, and tables kept intact?',
          answer:
            'Yes, structural Word styles, lists, and tables are preserved cleanly across paginated PDF output.',
        },
        {
          question: 'Does Word to PDF support right-to-left Arabic documents?',
          answer:
            'Yes, Arabic shaping and RTL alignment are rendered natively for crisp results.',
        },
        {
          question: 'Do I need Microsoft Office installed to convert DOCX?',
          answer:
            'No desktop software is required; conversion works natively in any modern browser.',
        },
      ],
    },
  },

  'pdf-to-excel': {
    slug: 'pdf-to-excel',
    category: 'pdf',
    toolId: 'excel-csv-pdf-converter',
    relatedSlugs: ['excel-to-pdf', 'extract-tables-pdf', 'csv-to-excel'],
    workbenchPreset: { pdfOfficePair: 'excel', pdfOfficeDirection: 'pdf-to-office' },
    ar: {
      name: 'تحويل PDF إلى Excel وCSV',
      title: 'تحويل PDF إلى Excel وCSV أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'حوّل جداول وبيانات PDF إلى ملفات Excel (XLSX) وCSV قابلة للتحرير أونلاين مجاناً داخل متصفحك بخصوصية تامة دون رفع التقارير المالية.',
      keywords: [
        'تحويل PDF إلى Excel',
        'تحويل PDF إلى XLSX',
        'تحويل PDF إلى CSV',
        'استخراج جداول إكسل من PDF',
        'pdf to excel free',
      ],
      h1: 'تحويل ملفات وجداول PDF إلى Excel (XLSX) وCSV محلياً',
      intro:
        'استخرج الجداول والبيانات الرقمية من ملفات PDF وحوّلها مباشرة إلى مصنفات Microsoft Excel (.xlsx) أو CSV منظمة وجاهزة للتحليل والحسابات داخل متصفحك.',
      steps: [
        'أضف ملف PDF الذي يحتوي على جداول أو قوائم بيانات.',
        'عاين الأعمدة والصفوف المكتشفة عبر صفحات المستند.',
        'نزّل مصنف Excel (.xlsx) أو ملف CSV متوافقاً فوراً.',
      ],
      faqs: [
        {
          question: 'هل تتعرف الأداة على الأرقام والنصوص العربية داخل جداول PDF؟',
          answer:
            'نعم، تستخرج المحركات الأعمدة العربية والإنجليزية والأرقام بدقة مع ترميز UTF-8 سليم.',
        },
        {
          question: 'هل أستطيع تحويل Excel أو CSV إلى PDF في الاتجاه المعاكس؟',
          answer:
            'نعم، بدّل الاتجاه في مساحة العمل أو افتح صفحة تحويل Excel إلى PDF مباشرة.',
        },
        {
          question: 'هل التقارير البنكية والمحاسبية آمنة من التسريب؟',
          answer:
            'آمنة 100% لأن التحويل يجري داخل جهازك فقط ولا يُرسل أي ملف عبر الشبكة.',
        },
      ],
    },
    en: {
      name: 'PDF to Excel & CSV Converter',
      title: 'Convert PDF to Excel (XLSX) & CSV Online Free | Image Solutions',
      description:
        'Convert PDF tables and financial reports into editable Excel (.xlsx) or CSV spreadsheets online for free inside your browser with full privacy.',
      keywords: [
        'pdf to excel online',
        'convert pdf to xlsx free',
        'pdf to csv spreadsheet',
        'extract financial table from pdf',
        'local pdf to excel',
      ],
      h1: 'Convert PDF Reports & Tables into Excel (XLSX) and CSV',
      intro:
        'Turn static PDF financial statements and invoices into editable Excel workbooks or clean CSV datasets locally in your browser—with automatic column alignment and zero uploads.',
      steps: [
        'Upload your PDF report into the PDF to Excel converter.',
        'Inspect extracted rows and multi-page table groupings.',
        'Download an editable .xlsx workbook or UTF-8 CSV file.',
      ],
      faqs: [
        {
          question: 'Can I edit formulas and numbers after exporting to XLSX?',
          answer:
            'Yes, output sheets are genuine Excel .xlsx workbooks ready for Excel, Google Sheets, and LibreOffice Calc.',
        },
        {
          question: 'Does it preserve Arabic column headers cleanly?',
          answer:
            'Yes, Unicode Arabic headers and UTF-8 BOM CSV formatting ensure seamless display.',
        },
        {
          question: 'Are financial statements kept off external servers?',
          answer:
            'Always—everything executes client-side in your browser.',
        },
      ],
    },
  },

  'excel-to-pdf': {
    slug: 'excel-to-pdf',
    category: 'pdf',
    toolId: 'excel-csv-pdf-converter',
    isSubRoute: true,
    parentSlug: 'pdf-to-excel',
    relatedSlugs: ['pdf-to-excel', 'csv-to-excel', 'pdf-to-word'],
    workbenchPreset: { pdfOfficePair: 'excel', pdfOfficeDirection: 'office-to-pdf' },
    ar: {
      name: 'تحويل Excel وCSV إلى PDF',
      title: 'تحويل Excel وCSV إلى PDF أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'حوّل جداول Excel (XLSX) وCSV إلى مستندات PDF منسّقة للطباعة بأعمدة واضحة دون انقسام الجداول أونلاين مجاناً داخل متصفحك بخصوصية تامة.',
      keywords: [
        'تحويل Excel إلى PDF',
        'تحويل XLSX إلى PDF',
        'تحويل CSV إلى PDF',
        'طباعة جدول إكسل بصيغة PDF',
        'excel to pdf online free',
      ],
      h1: 'تحويل جداول Excel (XLSX) وCSV إلى صفحات PDF منسقة',
      intro:
        'حوّل أوراق العمل في Excel (.xlsx) وملفات CSV إلى جداول PDF نظيفة ومناسبة للعرض الأفقي أو العمودي والطباعة مع دعم كامل للغة العربية داخل متصفحك.',
      steps: [
        'اختر ملف Excel (.xlsx) أو ملف CSV من جهازك.',
        'عاين أوراق العمل وتوزيع الأعمدة عبر الصفحات.',
        'اضغط تحويل وحمّل ملف PDF الجدولي الجاهز للمشاركة.',
      ],
      faqs: [
        {
          question: 'هل يدعم المحول عدة أوراق عمل (Sheets) داخل نفس ملف Excel؟',
          answer:
            'نعم، يقرأ المحرك جميع أوراق العمل في المصنف ويرتبها داخل صفحات PDF متتابعة.',
        },
        {
          question: 'هل تبقى الخلايا العربية والأرقام واضحة دون تداخل؟',
          answer:
            'نعم، يتم ضبط عرض الأعمدة تلقائياً مع احترام محاذاة النصوص العربية.',
        },
        {
          question: 'هل يعمل التحويل دون تثبيت برنامج Excel؟',
          answer:
            'نعم، يتم التحويل كلياً داخل المتصفح دون الحاجة لأي برامج مكتبية.',
        },
      ],
    },
    en: {
      name: 'Excel & CSV to PDF Converter',
      title: 'Convert Excel (XLSX) & CSV to PDF Online Free | Image Solutions',
      description:
        'Convert Excel (.xlsx) workbooks and CSV spreadsheets into clean, paginated PDF tables online for free inside your browser with complete privacy.',
      keywords: [
        'excel to pdf online',
        'convert xlsx to pdf free',
        'csv to pdf table',
        'spreadsheet to pdf browser',
        'print excel as pdf',
      ],
      h1: 'Convert Excel (XLSX) & CSV Spreadsheets into Clean PDFs',
      intro:
        'Render multi-sheet Excel workbooks and delimited CSV data into clean, properly proportioned PDF tables inside your browser with automatic column sizing and RTL/LTR support.',
      steps: [
        'Load an .xlsx workbook or .csv file into the local spreadsheet converter.',
        'Inspect detected sheets and paginated column layouts.',
        'Export and download your print-ready PDF file right away.',
      ],
      faqs: [
        {
          question: 'Are multiple sheets inside an XLSX workbook included?',
          answer:
            'Yes, every worksheet is parsed and formatted cleanly into the output PDF.',
        },
        {
          question: 'Does CSV to PDF handle Arabic text correctly?',
          answer:
            'Yes, encoding detection (UTF-8 & Windows-1256) and RTL rendering ensure legible Arabic tables.',
        },
        {
          question: 'Are my spreadsheet files uploaded anywhere?',
          answer:
            'Never—processing happens completely inside your browser.',
        },
      ],
    },
  },

  'pdf-to-ppt': {
    slug: 'pdf-to-ppt',
    category: 'pdf',
    toolId: 'powerpoint-html-pdf-converter',
    relatedSlugs: ['ppt-to-pdf', 'pdf-to-images', 'pdf-to-word'],
    workbenchPreset: { pdfOfficePair: 'powerpoint', pdfOfficeDirection: 'pdf-to-office' },
    ar: {
      name: 'تحويل PDF إلى PowerPoint وHTML والعكس',
      title: 'تحويل PDF إلى PowerPoint وHTML أونلاين مجاناً | حلول الصور',
      description:
        'حوّل عروض PDF إلى شرائح PowerPoint (PPTX) أو صفحات HTML5 والعكس أونلاين مجاناً داخل متصفحك بخصوصية تامة دون رفع العروض التقديمية.',
      keywords: [
        'تحويل PDF إلى PowerPoint',
        'تحويل PDF إلى PPTX',
        'تحويل PDF إلى HTML',
        'تصدير PDF لشرائح باوربوينت',
        'pdf to pptx online free',
      ],
      h1: 'تحويل ملفات PDF إلى شرائح PowerPoint (PPTX) أو HTML5',
      intro:
        'حوّل صفحات PDF إلى عرض تقديمي PowerPoint (.pptx) بوضع شرائح حرة أو قابلة للتحرير، أو صدّره كصفحة HTML5 متجاوبة بالكامل داخل متصفحك.',
      steps: [
        'ارفع ملف PDF في محول PowerPoint وHTML المحلي.',
        'اختر صيغة الهدف (PPTX شرائح أو HTML) ونمط إعادة بناء الشرائح.',
        'نزّل العرض التقديمي PPTX أو ملف HTML الجاهز فوراً.',
      ],
      faqs: [
        {
          question: 'ما هي أوضاع التحويل من PDF إلى PowerPoint PPTX؟',
          answer:
            'يتوفر وضع بناء الشرائح القابلة لتعديل النصوص ووضع الشرائح المصورة عالية الدقة لحفظ التصميم المعقد.',
        },
        {
          question: 'هل يمكنني تحويل PowerPoint PPTX أو HTML إلى PDF أيضاً؟',
          answer:
            'نعم، يمكنك عكس الاتجاه من التبويب العلوي أو استخدام مسار PPT إلى PDF المباشر.',
        },
        {
          question: 'هل تُرفع العروض التقديمية لأي خادم خارجي؟',
          answer:
            'لا إطلاقاً، يتم تصيير الشرائح وبناء حزمة PPTX محلياً بالكامل.',
        },
      ],
    },
    en: {
      name: 'PDF to PowerPoint (PPTX) & HTML Converter',
      title: 'Convert PDF to PowerPoint (PPTX) & HTML Online Free | Image Solutions',
      description:
        'Turn PDF decks into PowerPoint (.pptx) presentations or clean HTML5 pages online for free. Fast 100% browser-based conversion with zero uploads.',
      keywords: [
        'pdf to powerpoint online',
        'convert pdf to pptx free',
        'pdf to html converter',
        'turn pdf into presentation slides',
        'local pdf to pptx',
      ],
      h1: 'Convert PDF Decks to PowerPoint (PPTX) Slides & HTML5',
      intro:
        'Reconstruct PDF pages into PowerPoint (.pptx) decks with editable text blocks or crisp slide renders—or export self-contained HTML5 pages locally inside your browser.',
      steps: [
        'Open your PDF presentation inside the local converter.',
        'Select PPTX or HTML output and choose editable vs. visual slide mode.',
        'Download your generated .pptx presentation or HTML5 file immediately.',
      ],
      faqs: [
        {
          question: 'Does it preserve slide layouts cleanly?',
          answer:
            'Yes, choose editable text reconstruction for clean edits or visual fidelity mode for exact graphic slide preservation.',
        },
        {
          question: 'Can I convert PPTX and HTML back into PDF?',
          answer:
            'Yes, flip conversion direction anytime or open our dedicated PowerPoint to PDF route.',
        },
        {
          question: 'Is PowerPoint software required?',
          answer:
            'No, PPTX decks are built directly in browser memory via PptxGenJS.',
        },
      ],
    },
  },

  'ppt-to-pdf': {
    slug: 'ppt-to-pdf',
    category: 'pdf',
    toolId: 'powerpoint-html-pdf-converter',
    isSubRoute: true,
    parentSlug: 'pdf-to-ppt',
    relatedSlugs: ['pdf-to-ppt', 'office-document-converter', 'compress-pdf'],
    workbenchPreset: { pdfOfficePair: 'powerpoint', pdfOfficeDirection: 'office-to-pdf' },
    ar: {
      name: 'تحويل PowerPoint وHTML إلى PDF',
      title: 'تحويل PowerPoint (PPTX) وHTML إلى PDF أونلاين مجاناً | حلول الصور',
      description:
        'حوّل عروض PowerPoint (PPTX) وصفحات HTML إلى ملفات PDF عالية الدقة ومهيأة للمشاركة والطباعة أونلاين مجاناً داخل متصفحك بخصوصية تامة.',
      keywords: [
        'تحويل PowerPoint إلى PDF',
        'تحويل PPTX إلى PDF أونلاين',
        'تحويل HTML إلى PDF',
        'حفظ عرض باوربوينت كـ PDF',
        'pptx to pdf online free',
      ],
      h1: 'تحويل عروض PowerPoint (PPTX) وصفحات HTML إلى PDF',
      intro:
        'صدّر شرائح العروض التقديمية PPTX أو صفحات HTML المنسقة إلى ملف PDF موحد وثابت التنسيق محلياً داخل المتصفح مع دعم العربية والأشكال.',
      steps: [
        'ارفع عرض PPTX أو الصق/اختر ملف HTML داخل المحول.',
        'عاين الشرائح المستخلصة وتأكد من ترتيب الصفحات.',
        'اضغط تحويل وحمّل ملف PDF الناتج مباشرة.',
      ],
      faqs: [
        {
          question: 'هل يحوّل الأداة ملفات HTML وPowerPoint معاً؟',
          answer:
            'نعم، يدعم التبويب المخصص تحويل عروض PPTX وصفحات HTML النظيفة إلى PDF من نفس الواجهة.',
        },
        {
          question: 'هل يتم تعقيم HTML لحماية المتصفح قبل تحويله إلى PDF؟',
          answer:
            'نعم، يزيل المحرك أي أكواد برمجية أو وسوم خطرة تلقائياً قبل التصيير إلى PDF.',
        },
        {
          question: 'هل تغادر عروضي التقديمية جهازي أثناء التحويل؟',
          answer:
            'لا نهائياً، تتم معالجة كافة الشرائح داخل ذاكرة المتصفح فقط.',
        },
      ],
    },
    en: {
      name: 'PowerPoint (PPTX) & HTML to PDF',
      title: 'Convert PowerPoint (PPTX) & HTML to PDF Online Free | Image Solutions',
      description:
        'Convert PowerPoint (.pptx) presentations and HTML pages into crisp PDF documents online for free inside your browser with complete privacy.',
      keywords: [
        'powerpoint to pdf online',
        'convert pptx to pdf free',
        'html to pdf converter',
        'slides to pdf browser',
        'local pptx to pdf',
      ],
      h1: 'Convert PowerPoint (PPTX) Decks & HTML Pages to PDF',
      intro:
        'Render .pptx slides and clean HTML documents into universally shareable, print-ready PDF files directly inside your browser with zero server uploads.',
      steps: [
        'Drop your .pptx presentation or HTML file into the converter.',
        'Review parsed slide previews and page orientation.',
        'Click Convert to download your clean PDF presentation.',
      ],
      faqs: [
        {
          question: 'Are dangerous scripts stripped when converting HTML to PDF?',
          answer:
            'Yes, HTML markup passes through strict sanitization before rendering to PDF.',
        },
        {
          question: 'Does PPTX to PDF keep multi-slide order intact?',
          answer:
            'Yes, slides render sequentially into matching PDF pages.',
        },
        {
          question: 'Is there any file upload or sign-in required?',
          answer:
            'Never. All conversion happens locally inside your browser.',
        },
      ],
    },
  },

  'flatten-pdf': {
    slug: 'flatten-pdf',
    category: 'pdf',
    toolId: 'flatten-pdf',
    relatedSlugs: ['protect-unlock-pdf', 'redact-pdf', 'sign-pdf'],
    ar: {
      name: 'تسطيح وقفل ملفات PDF',
      title: 'تسطيح وقفل PDF لمنع التعديل أونلاين مجانًا | حلول الصور',
      description:
        'ادمج النماذج التفاعلية والتعليقات والتواقيع نهائيًا داخل ملف PDF لمنع تعديل العقود والفواتير أونلاين مجانًا محليًا داخل متصفحك بدون رفع الملف.',
      keywords: [
        'تسطيح ملف PDF',
        'قفل PDF ضد التعديل',
        'دمج نماذج PDF نهائياً',
        'flatten pdf online free',
        'حماية الفواتير والعقود PDF',
      ],
      h1: 'تسطيح وقفل ملفات PDF لمنع تعديل النماذج والتعليقات',
      intro:
        'حوّل ملفات PDF التفاعلية إلى مستندات ثابتة ومغلقة جاهزة للمشاركة الرسمية — اختر التسطيح القياسي مع إبقاء النص قابلًا للنسخ أو التسطيح الكامل بدقة 150 أو 300 DPI محليًا 100%.',
      steps: [
        'ارفع ملف PDF أو اختر النموذج التجريبي داخل المتصفح.',
        'اختر التسطيح القياسي (Vector Flatten) أو القفل الكامل (150/300 DPI).',
        'نفّذ التسطيح وقارن الحجم قبل وبعد ثم نزّل الملف النهائي فورًا.',
      ],
      faqs: [
        {
          question: 'ما الفرق بين التسطيح القياسي والتسطيح الكامل بالصور؟',
          answer:
            'التسطيح القياسي يدمج حقول النماذج مع إبقاء النصوص قابلة للتحديد وحجم الملف صغيرًا، أما الكامل فيحوّل الصفحات لصور ثابتة تمامًا لمنع أي تعديل.',
        },
        {
          question: 'هل تصلح الأداة لتثبيت التواقيع على العقود والفواتير؟',
          answer:
            'نعم، يضمن التسطيح عدم إمكانية تحريك التوقيع أو تغيير قيم الحقول بعد الإرسال.',
        },
        {
          question: 'هل تُرفع مستنداتي إلى أي خادم أثناء التسطيح؟',
          answer:
            'لا إطلاقًا، تتم كل عمليات التسطيح والقفل محليًا داخل ذاكرة المتصفح فقط.',
        },
      ],
    },
    en: {
      name: 'Flatten & Lock PDF',
      title: 'Flatten & Lock PDF Forms Online Free – Browser Local | Image Solutions',
      description:
        'Permanently flatten PDF forms, annotations, and signatures into non-editable documents online for free. 100% browser-local with zero uploads.',
      keywords: [
        'flatten pdf online free',
        'lock pdf forms permanently',
        'make pdf non editable',
        'rasterize pdf 300 dpi',
        'flatten pdf annotations browser',
      ],
      h1: 'Flatten & Lock PDF Forms, Signatures & Annotations Locally',
      intro:
        'Bake interactive AcroForm fields, comments, and signatures directly into static PDF pages—choose Standard Vector Flatten to keep selectable text or Full Rasterize Lock at 150/300 DPI with zero server uploads.',
      steps: [
        'Upload your PDF document or load the built-in sample form.',
        'Select Standard Vector Flatten or Full Rasterize Lock (150 or 300 DPI).',
        'Compare page count and before/after file size, then download immediately.',
      ],
      faqs: [
        {
          question: 'What is the difference between Vector Flatten and Full Rasterize?',
          answer:
            'Vector Flatten locks form fields while keeping selectable text and small file sizes; Full Rasterize turns every page into flat non-editable image pages.',
        },
        {
          question: 'Can I flatten a password-protected PDF?',
          answer:
            'Yes, enter the document open password before flattening if the PDF is encrypted.',
        },
        {
          question: 'Are contracts or invoices uploaded to a server?',
          answer:
            'Never—flattening executes 100% client-side in your browser memory.',
        },
      ],
    },
  },

  'invoice-quote-generator': {
    slug: 'invoice-quote-generator',
    category: 'pdf',
    toolId: 'invoice-quote-generator',
    relatedSlugs: ['edit-pdf', 'sign-pdf', 'flatten-pdf'],
    ar: {
      name: 'منشئ الفواتير وعروض الأسعار PDF',
      title: 'إنشاء فاتورة ضريبية أو عرض سعر PDF بالعربية والإنجليزية مجانًا | حلول PDF',
      description:
        'أنشئ فاتورة ضريبية أو عرض سعر احترافي بالعربية (RTL) والإنجليزية (LTR) مع شعار الشركة وحساب الخصم وضريبة القيمة المضافة VAT تلقائيًا وتصدير PDF محليًا.',
      keywords: [
        'إنشاء فاتورة PDF مجانًا',
        'نموذج فاتورة ضريبية عربي',
        'تصميم عرض سعر احترافي',
        'حاسبة فاتورة VAT أونلاين',
        'invoice quote generator pdf',
      ],
      h1: 'منشئ الفواتير الضريبية وعروض الأسعار PDF بالعربية والإنجليزية',
      intro:
        'قالب تفاعلي فوري لإنشاء فواتير ضريبية وعروض أسعار جاهزة للطباعة والتصدير كملف PDF من متصفحك مباشرة دون حفظ أي بيانات مالية على السيرفر.',
      steps: [
        'اختر نوع المستند (فاتورة ضريبية أو عرض سعر) واتجاه اللغة (عربي RTL أو إنجليزي LTR) وارفع شعار شركتك اختياريًا.',
        'أدخل بيانات البائع والعميل وأضف البنود مع الكمية والسعر والخصم ونسبة ضريبة القيمة المضافة ليتم الحساب تلقائيًا.',
        'راجع المعاينة الحية ثم اضغط «تصدير PDF جاهز للطباعة» واختر حفظ بتنسيق PDF للحصول على ملف A4 نظيف.',
      ],
      faqs: [
        {
          question: 'هل تُحفظ بيانات الفواتير أو العملاء على أي خادم؟',
          answer:
            'لا مطلقًا؛ تتم جميع الحسابات وتوليد المستند محليًا 100% داخل ذاكرة متصفحك دون رفع أي بيانات مالية.',
        },
        {
          question: 'هل يدعم القالب ضريبة القيمة المضافة والخصومات لكل بند؟',
          answer:
            'نعم، يمكنك تحديد نسبة خصم ونسبة ضريبة VAT مستقلة لكل بند مع حساب المجموع الفرعي والخاضع للضريبة والإجمالي النهائي فورًا.',
        },
        {
          question: 'هل يمكن تصدير الفاتورة بالعربية بشكل منسق للطباعة؟',
          answer:
            'نعم، يدعم التصدير اتجاه RTL كاملًا وخطوطًا عربية واضحة وتنسيق A4 جاهزًا للحفظ بصيغة PDF أو الطباعة المباشرة.',
        },
      ],
    },
    en: {
      name: 'Invoice & Quote Generator PDF',
      title: 'Free Invoice & Quote PDF Generator (RTL & LTR) | PDF Solutions',
      description:
        'Create professional tax invoices and price quotes with your logo, automatic discount and VAT calculation, RTL/LTR layout, and instant local PDF export.',
      keywords: [
        'free invoice generator pdf',
        'quote maker online',
        'tax invoice vat calculator',
        'arabic rtl invoice template',
        'client side invoice pdf',
      ],
      h1: 'Free Online Invoice & Price Quote PDF Generator',
      intro:
        'Build clean, print-ready tax invoices and client quotes right inside your browser with live discount, VAT, and multi-currency math—zero server uploads.',
      steps: [
        'Switch between Tax Invoice or Price Quote, choose LTR or RTL language mode, and optionally upload your company logo.',
        'Fill in seller/client details and add dynamic line items with quantity, unit price, discount percentage, and VAT rate.',
        'Review the live A4 preview and click Export Print-Ready PDF, then choose Save as PDF.',
      ],
      faqs: [
        {
          question: 'Is any billing or client data saved on a server?',
          answer:
            'Never—all invoice calculations and print-ready PDF rendering occur strictly locally inside your browser.',
        },
        {
          question: 'Does it calculate per-item discounts and VAT automatically?',
          answer:
            'Yes, every line item supports independent discount and VAT percentages with automatic subtotal, taxable amount, and grand total updates.',
        },
        {
          question: 'Which currencies are supported?',
          answer:
            'Supports SAR, AED, EGP, USD, EUR, GBP, KWD, and QAR out of the box.',
        },
      ],
    },
  },

  'cv-resume-builder': {
    slug: 'cv-resume-builder',
    category: 'pdf',
    toolId: 'cv-resume-builder',
    relatedSlugs: ['invoice-quote-generator', 'edit-pdf', 'extract-text-pdf'],
    ar: {
      name: 'صانع السيرة الذاتية الاحترافية ATS',
      title: 'صانع السيرة الذاتية ATS أونلاين بالعربية والإنجليزية PDF | حلول PDF',
      description:
        'ابنِ سيرة ذاتية احترافية متوافقة مع أنظمة تتبع المتقدمين (ATS) بالعربية والإنجليزية مع مؤشر جاهزية فوري ومعاينة حية وتصدير PDF نظيف محليًا.',
      keywords: [
        'صانع سيرة ذاتية ATS',
        'إنشاء CV PDF مجانًا',
        'سيرة ذاتية عربي إنجليزي',
        'قالب سيرة ذاتية متوافق مع ATS',
        'ats resume builder free',
      ],
      h1: 'صانع السيرة الذاتية الاحترافية المتوافقة مع أنظمة ATS',
      intro:
        'صمّم سيرة ذاتية نظيفة بعمود واحد يسهل على برامج الفرز الآلي قراءتها بالعربية والإنجليزية مع فحص جاهزية فوري وتصدير PDF محلي وآمن.',
      steps: [
        'اختر لغة السيرة الذاتية (عربية RTL أو إنجليزية LTR) وأدخل بياناتك الشخصية والملخص المهني.',
        'أضف خبراتك العملية بنقاط إنجاز واضحة ومدعومة بأرقام، ثم المؤهل التعليمي والمهارات والشهادات.',
        'تحقق من مؤشر جاهزية ATS ثم اضغط تصدير PDF للحصول على ملف نظيف وقابل للبحث والنسخ.',
      ],
      faqs: [
        {
          question: 'لماذا تصميم العمود الواحد أفضل لأنظمة ATS؟',
          answer:
            'تقرأ أنظمة الفرز الآلي النصوص بشكل خطي؛ لذا يضمن تصميم العمود الواحد بدون جداول معقدة استخراج جميع خبراتك ومهاراتك بدقة.',
        },
        {
          question: 'هل النص داخل ملف PDF قابل للنسخ والبحث؟',
          answer:
            'نعم، يتم تصدير السيرة الإنجليزية مباشرة كنص متجهي PDF، وتدعم الطباعة/حفظ PDF نصًا عربيًا متصلًا وقابلًا للبحث والنسخ.',
        },
        {
          question: 'هل تُرفع بياناتي الشخصية إلى أي خادم؟',
          answer:
            'لا أبدًا؛ تبقى جميع بيانات سيرتك الذاتية داخل متصفحك فقط ولا تُرسل لأي جهة خارجية.',
        },
      ],
    },
    en: {
      name: 'ATS-Friendly CV & Resume Builder',
      title: 'Free ATS-Friendly CV & Resume Builder PDF (EN & AR) | PDF Solutions',
      description:
        'Build a clean single-column ATS-friendly resume in English or Arabic with live readiness scoring, instant preview, and local vector PDF export.',
      keywords: [
        'ats resume builder free',
        'cv maker pdf online',
        'arabic english resume builder',
        'single column ats template',
        'local pdf resume creator',
      ],
      h1: 'Free ATS-Friendly CV & Resume Builder (PDF Export)',
      intro:
        'Create a crisp, parser-friendly single-column resume in English or Arabic right in your browser with real-time ATS tips and clean PDF export.',
      steps: [
        'Pick English (LTR) or Arabic (RTL) and fill in your personal contact details and concise professional summary.',
        'Add work experience bullet points with measurable impact, plus education, skills, languages, and certifications.',
        'Review the live ATS readiness bar and export a clean vector PDF locally with zero uploads.',
      ],
      faqs: [
        {
          question: 'Why is a single-column layout recommended for ATS?',
          answer:
            'Automated recruiting parsers scan text top-to-bottom; avoiding decorative multi-column boxes prevents scrambled dates and keywords.',
        },
        {
          question: 'Does the exported PDF preserve selectable text?',
          answer:
            'Yes—English resumes download directly as selectable vector PDF via pdf-lib, and print-to-PDF preserves connected Arabic text as well.',
        },
        {
          question: 'Is my resume stored anywhere online?',
          answer:
            'Never—everything stays strictly local in your browser memory.',
        },
      ],
    },
  },
};
