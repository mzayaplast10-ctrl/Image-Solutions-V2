import type { SeoToolConfigEntry } from './seo-tools-config.ts';

/**
 * Text Solutions Stage 1 SEO Configuration (4 active local browser tools)
 */
export const SEO_TEXT_TOOLS_CONFIG: Record<string, SeoToolConfigEntry> = {
  'word-character-counter': {
    slug: 'word-character-counter',
    category: 'text',
    toolId: 'word-character-counter',
    relatedSlugs: ['text-cleaner-formatter', 'text-diff-checker', 'text-case-converter'],
    ar: {
      name: 'عداد الكلمات والحروف وتحليل النصوص',
      title: 'عداد الكلمات والحروف وتحليل كثافة الكلمات المفتاحية مجاناً | حلول النصوص',
      description:
        'احسب عدد الكلمات والحروف (مع وبدون مسافات) والجمل والفقرات وزمن القراءة والتحدث مع جدول كثافة الكلمات المفتاحية واستبعاد حروف الجر محلياً داخل المتصفح.',
      keywords: [
        'عداد الكلمات والحروف',
        'حساب عدد كلمات النص',
        'كثافة الكلمات المفتاحية',
        'حساب وقت القراءة',
        'تحليل النصوص العربية',
      ],
      h1: 'عداد الكلمات والحروف وتحليل النصوص وكثافة الكلمات',
      intro:
        'أداة محلية فورية لتحليل النصوص العربية والإنجليزية بدقة: احسب الكلمات والحروف والجمل والفقرات ووقت القراءة والتحدث واستكشف أكثر الكلمات تكراراً مع استبعاد حروف الجر وأدوات الربط.',
      steps: [
        'الصق مقالتك أو نصك في المربع المخصص أو جرّب النص التجريبي.',
        'راجع الإحصائيات الفورية (الكلمات، الحروف، الجمل، الفقرات، وقت القراءة والتحدث) وجدول الكثافة.',
        'انسخ التقرير أو نزّله كملف .txt أو فرّغ الحقل للبدء بنص جديد.',
      ],
      faqs: [
        {
          question: 'هل يراعي عداد الكلمات اللغة العربية وعلامات التشكيل؟',
          answer: 'نعم، يتم تجاهل علامات التشكيل والمد تلقائياً أثناء فصل الكلمات لتحصل على عدد دقيق للمحتوى العربي.',
        },
        {
          question: 'هل يمكنني استبعاد حروف الجر من جدول كثافة الكلمات؟',
          answer: 'نعم، يتضمن الجدول خياراً مفعلاً افتراضياً لاستبعاد حروف الجر وأدوات الربط الشائعة باللغتين العربية والإنجليزية.',
        },
        {
          question: 'هل يتم رفع نصوصي إلى أي خادم خارجي؟',
          answer: 'لا، تعمل الأداة بنسبة 100% داخل متصفحك ولا يغادر النص جهازك أبداً.',
        },
      ],
    },
    en: {
      name: 'Word & Character Counter',
      title: 'Word & Character Counter with Keyword Density – Free Online | Text Solutions',
      description:
        'Count words, characters (with/without spaces), sentences, paragraphs, reading & speaking time, and keyword density locally with bilingual stop-word filtering.',
      keywords: [
        'word and character counter',
        'keyword density analyzer',
        'reading time calculator',
        'arabic english word counter',
        'online text statistics tool',
      ],
      h1: 'Word & Character Counter & Keyword Density Analyzer',
      intro:
        'Analyze Arabic and English copy instantly inside your browser: measure words, characters, sentences, paragraphs, reading and speaking time, and top keyword frequency with stop-word exclusion.',
      steps: [
        'Paste or type your content into the editor, or click Sample to test immediately.',
        'Inspect live counts, reading/speaking durations, and the keyword density table.',
        'Copy the summary report, download it as .txt, or clear the field to start fresh.',
      ],
      faqs: [
        {
          question: 'Does it support Arabic diacritics and mixed bilingual text?',
          answer: 'Yes—Arabic diacritics and tatweel are normalized during word counting for accurate bilingual results.',
        },
        {
          question: 'How are reading and speaking times calculated?',
          answer: 'Reading time assumes ~200 words/minute and speaking time assumes ~130 words/minute.',
        },
        {
          question: 'Is my pasted text kept private?',
          answer: 'Yes, 100% of counting and keyword analysis happens locally inside your browser.',
        },
      ],
    },
  },

  'text-cleaner-formatter': {
    slug: 'text-cleaner-formatter',
    category: 'text',
    toolId: 'text-cleaner-formatter',
    relatedSlugs: ['word-character-counter', 'text-case-converter', 'text-diff-checker'],
    ar: {
      name: 'تنظيف وتنسيق النصوص',
      title: 'تنظيف وتنسيق النصوص – إزالة التشكيل والمسافات وتوحيد الحروف | حلول النصوص',
      description:
        'أداة تنظيف وتنسيق النصوص العربية والإنجليزية محلياً: إزالة التشكيل والمد، حذف المسافات الزائدة والأسطر الفارغة والمكررة، توحيد الحروف العربية، وإزالة الرموز والروابط.',
      keywords: [
        'تنظيف النصوص العربية',
        'إزالة التشكيل من النص',
        'حذف الأسطر المكررة',
        'توحيد الحروف العربية',
        'إزالة المسافات الزائدة',
      ],
      h1: 'تنظيف وتنسيق النصوص العربية والإنجليزية بضغطة زر',
      intro:
        'رتّب ونظّف النصوص المنسوخة من ملفات PDF أو المواقع فوراً داخل متصفحك: أزل التشكيل والمد، احذف المسافات والأسطر الفارغة والمكررة، وحّد الألف والتاء والياء، أو احذف الروابط والرموز.',
      steps: [
        'الصق النص الذي ترغب في تنظيفه داخل مساحة العمل.',
        'اضغط «تنظيف شامل دفعة واحدة» أو اختر أي عملية تنظيف منفردة مع إمكانية التراجع.',
        'انسخ النتيجة النظيفة أو احفظها كملف .txt.',
      ],
      faqs: [
        {
          question: 'ماذا يفعل خيار توحيد الحروف العربية؟',
          answer: 'يوحد أشكال الألف (أ، إ، آ → ا)، والتاء المربوطة (ة → ه)، والألف المقصورة (ى → ي) لتسهيل البحث والمطابقة.',
        },
        {
          question: 'هل أستطيع التراجع إذا ضغطت زراً بالخطأ؟',
          answer: 'نعم، يوفر المحرر زر «تراجع» يعيدك إلى النسخة السابقة مباشرة.',
        },
        {
          question: 'هل يعمل تنظيف النصوص بدون اتصال أو رفع؟',
          answer: 'نعم، جميع التحويلات تجري محلياً بالكامل داخل متصفحك.',
        },
      ],
    },
    en: {
      name: 'Text Cleaner & Formatter',
      title: 'Text Cleaner & Arabic Formatter – Strip Spaces, Duplicates & Diacritics | Text Solutions',
      description:
        'Clean and format Arabic and English text locally: strip diacritics/tatweel, collapse spaces, drop blank or duplicate lines, unify Arabic letters, and remove punctuation or URLs.',
      keywords: [
        'text cleaner formatter',
        'remove arabic diacritics online',
        'remove duplicate lines tool',
        'normalize arabic letters',
        'strip urls from text',
      ],
      h1: 'Clean & Format Arabic and English Text in One Click',
      intro:
        'Fix messy copy pasted from PDFs, chats, or web pages locally: remove diacritics and tatweel, collapse extra spaces, delete blank or duplicate lines, normalize Arabic characters, and strip URLs or symbols.',
      steps: [
        'Paste your raw text into the workspace editor.',
        'Run Clean All at Once or apply individual cleanup buttons with undo support.',
        'Copy your cleaned text or download it directly as a .txt file.',
      ],
      faqs: [
        {
          question: 'Can I undo a cleanup action?',
          answer: 'Yes—click Undo to step back through your previous edits at any time.',
        },
        {
          question: 'What does Unify Arabic Letters change?',
          answer: 'It normalizes alef variants (أ/إ/آ → ا), teh marbuta (ة → ه), and alef maksura (ى → ي).',
        },
        {
          question: 'Are URLs and symbols removed safely without altering line breaks?',
          answer: 'Yes, URL removal and punctuation cleanup preserve your paragraph and line structure.',
        },
      ],
    },
  },

  'text-diff-checker': {
    slug: 'text-diff-checker',
    category: 'text',
    toolId: 'text-diff-checker',
    relatedSlugs: ['word-character-counter', 'text-cleaner-formatter', 'text-case-converter'],
    ar: {
      name: 'مقارنة النصوص وكشف الفروقات',
      title: 'مقارنة النصوص وكشف الفروقات أونلاين بالألوان | حلول النصوص',
      description:
        'قارن بين نصين (الأصلي والمعدّل) محلياً واعرض الفروقات بالأخضر والأحمر على مستوى السطور أو الكلمات مع خيار تجاهل المسافات أو حالة الأحرف.',
      keywords: [
        'مقارنة النصوص',
        'كشف الفروقات بين نصين',
        'أداة diff checker عربية',
        'مقارنة السطور والكلمات',
        'فحص تعديلات النص',
      ],
      h1: 'مقارنة النصوص وكشف الفروقات بدقة وبالألوان',
      intro:
        'محرر مزدوج يقارن بين النسخة الأصلية والمعدّلة محلياً داخل متصفحك: يبرز الإضافات باللون الأخضر والمحذوفات باللون الأحمر مع التبديل بين المقارنة بالسطور أو الكلمات.',
      steps: [
        'الصق النص الأصلي في الحقل الأول والنص المعدّل في الحقل الثاني.',
        'اختر المقارنة على مستوى السطور أو الكلمات وحدد خيارات تجاهل المسافات أو حالة الأحرف.',
        'راجع النتيجة الملونة وانسخ تقرير الفروقات أو نزّله كملف .txt.',
      ],
      faqs: [
        {
          question: 'ما الفرق بين المقارنة بالسطور والمقارنة بالكلمات؟',
          answer: 'المقارنة بالسطور مثالية للأكواد والقوائم، بينما تبرز المقارنة بالكلمات التعديلات الدقيقة داخل الفقرات والمقالات.',
        },
        {
          question: 'هل أستطيع تجاهل اختلاف المسافات أو الأحرف الكبيرة والصغيرة؟',
          answer: 'نعم، فعّل خيار «تجاهل المسافات» أو «تجاهل حالة الأحرف» للتركيز على الفروقات الجوهرية فقط.',
        },
        {
          question: 'هل تُحفظ النصوص الحساسة عند المقارنة؟',
          answer: 'لا، تتم المقارنة بالكامل داخل متصفحك دون إرسال أي نص إلى الخادم.',
        },
      ],
    },
    en: {
      name: 'Text Diff Checker',
      title: 'Text Diff Checker – Compare Two Texts Line & Word by Word | Text Solutions',
      description:
        'Compare original and modified text locally in your browser with color-coded green additions and red deletions in line or word mode, plus ignore whitespace/case options.',
      keywords: [
        'text diff checker',
        'compare two texts online',
        'word by word diff tool',
        'line diff comparator',
        'local text comparison',
      ],
      h1: 'Compare Two Texts & Highlight Every Difference',
      intro:
        'Paste your original and revised copy side-by-side to spot added (green) and removed (red) lines or words instantly—with toggles to ignore whitespace and letter casing.',
      steps: [
        'Paste the original version on the left and the modified version on the right.',
        'Switch between Line by Line or Word by Word mode and adjust ignore toggles.',
        'Copy the formatted diff report or download it as a .txt file.',
      ],
      faqs: [
        {
          question: 'Can I swap the original and modified texts quickly?',
          answer: 'Yes—click the Swap button to flip both editors instantly.',
        },
        {
          question: 'Does the diff tool work offline and privately?',
          answer: 'Yes, all comparisons execute locally in browser memory with zero server requests.',
        },
        {
          question: 'Can I export the comparison result?',
          answer: 'Yes—copy the diff report or save it as a plain-text .txt file.',
        },
      ],
    },
  },

  'text-case-converter': {
    slug: 'text-case-converter',
    category: 'text',
    toolId: 'text-case-converter',
    relatedSlugs: ['text-cleaner-formatter', 'word-character-counter', 'text-diff-checker'],
    ar: {
      name: 'تحويل حالة الأحرف وتنسيق النصوص',
      title: 'تحويل حالة الأحرف UPPERCASE, camelCase, snake_case وترتيب الأسطر | حلول النصوص',
      description:
        'حوّل النصوص الإنجليزية بين UPPERCASE وlowercase وTitle Case وSentence case وcamelCase وsnake_case وkebab-case، مع عكس النص وترتيب الأسطر أبجدياً تصاعدياً أو تنازلياً.',
      keywords: [
        'تحويل حالة الأحرف',
        'تحويل النص إلى حروف كبيرة',
        'camelCase snake_case converter',
        'ترتيب الأسطر أبجدياً',
        'عكس النص أونلاين',
      ],
      h1: 'تحويل حالة الأحرف الإنجليزية وعكس وترتيب الأسطر',
      intro:
        'أداة سريعة للمطورين والكتاب لتحويل صيغ الأحرف الإنجليزية بضغطة زر (UPPERCASE, lowercase, Title Case, Sentence case, camelCase, snake_case, kebab-case) بالإضافة إلى عكس النص وفرز الأسطر تصاعدياً أو تنازلياً.',
      steps: [
        'الصق النص أو القائمة في مربع التحرير.',
        'اضغط على صيغة الأحرف المطلوبة أو زر عكس النص أو ترتيب الأسطر أبجدياً.',
        'انسخ النتيجة الفورية أو نزّلها كملف .txt.',
      ],
      faqs: [
        {
          question: 'هل يدعم الفرز الأبجدي وعكس الأسطر النصوص العربية أيضاً؟',
          answer: 'نعم، ترتيب الأسطر تصاعدياً وتنازلياً وقلب ترتيبها وعكس النص تعمل بسلاسة على العربية والإنجليزية معاً.',
        },
        {
          question: 'هل يمكنني التحويل بين camelCase وsnake_case وkebab-case؟',
          answer: 'نعم، تفصل الأداة الكلمات تلقائياً وتعيد تنسيقها بالصيغة البرمجية المختارة لكل سطر.',
        },
        {
          question: 'هل تتوفر ميزة التراجع وتنزيل الملف؟',
          answer: 'نعم، يمكنك التراجع عن آخر تحويل أو نسخ النتيجة أو تحميلها كملف .txt فوراً.',
        },
      ],
    },
    en: {
      name: 'Text Case Converter',
      title: 'Text Case Converter – UPPERCASE, Title, camelCase, snake_case & Sort | Text Solutions',
      description:
        'Convert English text across UPPERCASE, lowercase, Title Case, Sentence case, camelCase, snake_case, and kebab-case—plus reverse text and sort lines alphabetically.',
      keywords: [
        'text case converter',
        'uppercase to lowercase tool',
        'camelcase snake_case kebab-case',
        'sort lines alphabetically',
        'reverse text online',
      ],
      h1: 'Convert Text Case, Reverse Strings & Sort Lines',
      intro:
        'Transform English text between UPPERCASE, lowercase, Title Case, Sentence case, camelCase, snake_case, and kebab-case in one click, or reverse text and sort lines A→Z / Z→A.',
      steps: [
        'Paste your text or list of lines into the workspace.',
        'Click any case conversion, reverse, or alphabetical sort button.',
        'Copy your transformed output or download it as a .txt file.',
      ],
      faqs: [
        {
          question: 'Does alphabetical line sorting work with Arabic and English?',
          answer: 'Yes—both ascending and descending sorts support Arabic and English locale collation.',
        },
        {
          question: 'Can it convert developer identifiers like snake_case to camelCase?',
          answer: 'Yes, it automatically splits camelCase, snake_case, and kebab-case boundaries cleanly per line.',
        },
        {
          question: 'Can I save the converted result as a file?',
          answer: 'Yes—click Copy or the .txt button to download your result instantly.',
        },
      ],
    },
  },

  'image-to-text-ocr': {
    slug: 'image-to-text-ocr',
    category: 'text',
    toolId: 'image-to-text-ocr',
    relatedSlugs: ['text-cleaner-formatter', 'word-character-counter', 'text-data-extractor'],
    ar: {
      name: 'استخراج النص من الصور (OCR) — 12 لغة',
      title: 'استخراج النص من الصور (OCR) بـ 12 لغة عالمية محلياً | حلول النصوص',
      description:
        'استخرج النصوص من الصور ولقطات الشاشة بـ 12 لغة عالمية (العربية، الإنجليزية، الفرنسية، الإسبانية، الألمانية، الإيطالية، البرتغالية، الروسية، الصينية المبسطة، اليابانية، الكورية، الهندية) مع دمج لغتين وتخزين IndexedDB.',
      keywords: [
        'استخراج النص من الصور',
        'OCR 12 لغة عالمية',
        'تحويل الصورة إلى نص عربي',
        'دمج لغتين OCR',
        'Tesseract.js عربي محلي',
      ],
      h1: 'استخراج النص من الصور (OCR) بـ 12 لغة عالمية محلياً',
      intro:
        'ارفع صورة أو الصق لقطة شاشة مباشرة (Ctrl+V) لاستخراج النصوص بـ 12 لغة عالمية مع خيار دمج لغتين معاً بضغطة واحدة عبر Tesseract.js، دون رفع أي صور لأي خادم ومع حفظ حزم اللغة في IndexedDB.',
      steps: [
        'اختر اللغة الأساسية من القائمة الذكية (12 لغة بأكواد Tesseract القياسية) ويمكنك دمج لغة ثانية اختيارية.',
        'ارفع الصورة أو الصقها مباشرة من الحافظة (Ctrl+V) وانتظر اكتمال شريط التقدم.',
        'انسخ النص المستخرج أو نزّله كملف .txt أو أرسله مباشرة إلى أداة «تنظيف وتنسيق النصوص».',
      ],
      faqs: [
        {
          question: 'هل يتم رفع صوري إلى الإنترنت أثناء عملية OCR؟',
          answer: 'لا، تعمل مكتبة Tesseract.js داخل متصفحك ولا تغادر الصور جهازك.',
        },
        {
          question: 'ما اللغات المدعومة في الأداة؟',
          answer:
            'تدعم 12 لغة عالمية: العربية (ara)، الإنجليزية (eng)، الفرنسية (fra)، الإسبانية (spa)، الألمانية (deu)، الإيطالية (ita)، البرتغالية (por)، الروسية (rus)، الصينية المبسطة (chi_sim)، اليابانية (jpn)، الكورية (kor)، والهندية (hin).',
        },
        {
          question: 'هل يتم حفظ ملفات اللغة لتسريع الاستخدام التالي؟',
          answer:
            'نعم، العربية والإنجليزية مدمجتان محلياً دون إنترنت، وتُحفظ بقية اللغات في IndexedDB بعد أول تحميل.',
        },
      ],
    },
    en: {
      name: 'Image to Text OCR (12 Languages)',
      title: 'Image to Text OCR – 12 Global Languages Local Extractor | Text Solutions',
      description:
        'Extract text from images and screenshots locally in 12 global languages (ara, eng, fra, spa, deu, ita, por, rus, chi_sim, jpn, kor, hin) with dual-language merging, CDN fallback, and IndexedDB caching.',
      keywords: [
        'image to text ocr',
        '12 language ocr online',
        'multilingual tesseract ocr',
        'dual language ocr browser',
        'arabic french spanish chinese ocr',
      ],
      h1: 'Extract Text from Images Locally in 12 Global Languages (OCR)',
      intro:
        'Upload or paste (Ctrl+V) screenshots to recognize text across 12 world languages with one-click dual-language merging inside your browser using Tesseract.js, trusted CDN fallback, and IndexedDB caching.',
      steps: [
        'Select a primary language (12 languages with standard Tesseract codes) and optionally combine a second language.',
        'Upload, drag & drop, or paste an image and follow the live progress bar.',
        'Copy your editable text, export .txt, or send it directly to Text Cleaner.',
      ],
      faqs: [
        {
          question: 'Are my photos uploaded to any server?',
          answer: 'Never—Tesseract.js runs locally inside your browser with zero image uploads.',
        },
        {
          question: 'Which 12 languages are supported?',
          answer:
            'Arabic (ara), English (eng), French (fra), Spanish (spa), German (deu), Italian (ita), Portuguese (por), Russian (rus), Simplified Chinese (chi_sim), Japanese (jpn), Korean (kor), and Hindi (hin).',
        },
        {
          question: 'Does it cache language packs for faster repeat use?',
          answer:
            'Yes—Arabic & English are bundled offline, and the other 10 packs cache inside IndexedDB after their first download.',
        },
      ],
    },
  },

  'lorem-ipsum-generator': {
    slug: 'lorem-ipsum-generator',
    category: 'text',
    toolId: 'lorem-ipsum-generator',
    relatedSlugs: ['word-character-counter', 'text-cleaner-formatter', 'text-case-converter'],
    ar: {
      name: 'مولد النصوص العشوائية والوهمية',
      title: 'مولد النصوص العشوائية والوهمية عربي وLorem Ipsum مجاناً | حلول النصوص',
      description:
        'ولّد نصوصاً تجريبية موزونة للمصممين والمبرمجين بالعربية الفصحى أو بالإنجليزية (Lorem Ipsum) حسب عدد الفقرات أو الجمل أو الكلمات مع خيار الجملة التقليدية ونسخ فوري.',
      keywords: [
        'مولد النصوص الوهمية',
        'لوريم إيبسوم عربي',
        'مولد نص تجريبي للتصميم',
        'lorem ipsum عربي وانجليزي',
        'نص وهمي بعدد كلمات محدد',
      ],
      h1: 'مولد النصوص العشوائية والوهمية بالعربية الفصحى وLorem Ipsum',
      intro:
        'أنشئ نصوصاً تجريبية متوازنة وقابلة للقراءة بالعربية الفصحى أو الإنجليزية Lorem Ipsum حسب عدد الفقرات أو الجمل أو الكلمات، جاهزة للنسخ السريع داخل تصاميمك ومشاريعك.',
      steps: [
        'اختر اللغة (العربية الفصحى أو English Lorem Ipsum).',
        'حدد التوليد بالفقرات أو الجمل أو الكلمات واختر العدد المطلوب.',
        'فعّل أو عطّل الجملة التقليدية ثم اضغط «نسخ سريع» أو نزّل الملف .txt.',
      ],
      faqs: [
        {
          question: 'هل النص العربي المولّد مفهوم ومناسب للتصاميم؟',
          answer: 'نعم، جميع الجمل مكتوبة بعربية فصحى متزنة ومخصصة لاختبار الواجهات والخطوط.',
        },
        {
          question: 'هل يمكن تحديد عدد الكلمات بدقة؟',
          answer: 'نعم، اختر «كلمات» وأدخل العدد المطلوب حتى 500 كلمة.',
        },
        {
          question: 'هل يعمل المولد بدون اتصال بالإنترنت؟',
          answer: 'نعم، التوليد فوري ومحلي بالكامل داخل متصفحك.',
        },
      ],
    },
    en: {
      name: 'Arabic & Lorem Ipsum Generator',
      title: 'Arabic & Lorem Ipsum Placeholder Text Generator Free | Text Solutions',
      description:
        'Generate readable Modern Standard Arabic or classic English Lorem Ipsum copy by paragraphs, sentences, or words—with classic opening toggle and one-click copy.',
      keywords: [
        'lorem ipsum generator',
        'arabic placeholder text',
        'dummy text generator',
        'generate paragraphs words sentences',
        'ui mockup filler copy',
      ],
      h1: 'Generate Balanced Arabic & Classic Lorem Ipsum Copy',
      intro:
        'Create realistic filler copy for mockups, landing pages, and templates in coherent Modern Standard Arabic or classic English Lorem Ipsum—by paragraphs, sentences, or word count.',
      steps: [
        'Select Modern Standard Arabic or English Lorem Ipsum.',
        'Choose paragraphs, sentences, or words and set your desired count.',
        'Shuffle variations if needed, then copy instantly or download as .txt.',
      ],
      faqs: [
        {
          question: 'Is the Arabic output coherent text rather than random letters?',
          answer: 'Yes—it generates natural, balanced Modern Standard Arabic sentences tailored for RTL design.',
        },
        {
          question: 'Can I turn off the classic opening sentence?',
          answer: 'Yes, uncheck Start with classic opening to start directly with alternate sentences.',
        },
        {
          question: 'Can I generate up to 500 words at once?',
          answer: 'Yes, Words mode lets you specify any exact count from 1 to 500 words.',
        },
      ],
    },
  },

  'text-encoder-decoder': {
    slug: 'text-encoder-decoder',
    category: 'text',
    toolId: 'text-encoder-decoder',
    relatedSlugs: ['text-cleaner-formatter', 'text-diff-checker', 'text-data-extractor'],
    ar: {
      name: 'تشفير وفك تشفير النصوص',
      title: 'تشفير وفك تشفير النصوص – Base64 وURL وHTML Entities وROT13 | حلول النصوص',
      description:
        'مساحة عمل مزدوجة لتشفير وفك تشفير Base64 بدعم UTF-8 عربي، ترميز الروابط URL Encode/Decode، كيانات HTML Entities، وتشفير ROT13 محلياً مع زر Swap.',
      keywords: [
        'تشفير وفك تشفير النصوص',
        'تحويل النص إلى Base64 عربي',
        'ترميز الروابط URL Encode',
        'تحويل HTML Entities',
        'تشفير ROT13 أونلاين',
      ],
      h1: 'تشفير وفك تشفير النصوص (Base64 / URL / HTML / ROT13)',
      intro:
        'حوّل النصوص والأكواد والروابط فوراً محلياً داخل متصفحك عبر Base64 (مع دعم UTF-8 للعربية والرموز التعبيرية) وURL وHTML Entities وROT13 مع زر تبديل سريع Swap.',
      steps: [
        'اختر نوع الترميز (Base64 أو URL أو HTML Entities أو ROT13).',
        'حدد اتجاه التشفير أو فك التشفير ثم الصق النص.',
        'استخدم زر «تبديل» لعكس الحقول أو انسخ النتيجة أو نزّلها .txt.',
      ],
      faqs: [
        {
          question: 'هل يدعم Base64 الحروف العربية والرموز التعبيرية؟',
          answer: 'نعم، يعتمد الترميز على UTF-8 الكامل للحفاظ على سلامة النصوص العربية.',
        },
        {
          question: 'هل يغني Base64 أو ROT13 عن تشفير كلمات المرور؟',
          answer: 'لا، هذه ترميزات قابلة للعكس ومخصصة لنقل البيانات والاختبار فقط.',
        },
        {
          question: 'هل تُعالج النصوص محلياً دون إرسالها لأي خادم؟',
          answer: 'نعم، تتم جميع التحويلات داخل متصفحك بنسبة 100%.',
        },
      ],
    },
    en: {
      name: 'Text Encoder & Decoder',
      title: 'Text Encoder & Decoder – Base64, URL, HTML Entities & ROT13 | Text Solutions',
      description:
        'Dual-pane local encoder and decoder for UTF-8 Base64, URL components, HTML Entities, and ROT13 cipher—featuring instant Swap, copy, and .txt export.',
      keywords: [
        'text encoder decoder',
        'utf8 base64 encoder arabic',
        'url encode decode online',
        'html entities converter',
        'rot13 cipher tool',
      ],
      h1: 'Encode & Decode Base64, URL, HTML Entities & ROT13',
      intro:
        'Instant dual-pane browser workbench supporting UTF-8 Arabic and emojis across Base64, URL component encoding, HTML Entities, and ROT13 with one-click Swap.',
      steps: [
        'Pick Base64, URL Encode/Decode, HTML Entities, or ROT13.',
        'Switch between Encode and Decode mode and paste your text.',
        'Click Swap to flip panes or copy/download the result as .txt.',
      ],
      faqs: [
        {
          question: 'Is Base64 safe for Arabic text and emojis?',
          answer: 'Yes—full UTF-8 encoding preserves Arabic letters and Unicode symbols accurately.',
        },
        {
          question: 'Are these cryptographic security ciphers?',
          answer: 'No, they are reversible encodings intended for formatting, URLs, and debugging.',
        },
        {
          question: 'Does encoding happen locally?',
          answer: 'Yes, 100% of processing executes in your browser with zero server calls.',
        },
      ],
    },
  },

  'text-data-extractor': {
    slug: 'text-data-extractor',
    category: 'text',
    toolId: 'text-data-extractor',
    relatedSlugs: ['text-cleaner-formatter', 'word-character-counter', 'image-to-text-ocr'],
    ar: {
      name: 'مستخرج الروابط والإيميلات والأرقام',
      title: 'مستخرج الروابط والإيميلات وأرقام الهواتف والهاشتاجات مجاناً | حلول النصوص',
      description:
        'الصق أي نص طويل أو كود مصدري لاستخراج جميع الروابط URLs وعناوين البريد الإلكتروني وأرقام الهواتف والهاشتاجات محلياً مع إزالة التكرارات وتصدير CSV أو TXT.',
      keywords: [
        'مستخرج الروابط من النص',
        'استخراج الإيميلات مجاناً',
        'استخراج أرقام الهواتف',
        'استخراج الهاشتاجات العربية',
        'تصدير القوائم CSV TXT',
      ],
      h1: 'استخراج الروابط والإيميلات وأرقام الهواتف والهاشتاجات محلياً',
      intro:
        'افرز النصوص الطويلة وملفات السجلات وأكواد HTML/JSON داخل متصفحك لاستخراج الروابط والبريد الإلكتروني والهواتف والهاشتاجات في قائمة نظيفة مرتبة مع إزالة التكرارات وتصدير CSV أو TXT.',
      steps: [
        'اختر نوع البيانات (روابط، بريد إلكتروني، أرقام هواتف، أو هاشتاجات).',
        'الصق النص أو الكود المصدري داخل مربع الإدخال.',
        'فعّل إزالة التكرارات والترتيب ثم انسخ القائمة أو نزّلها بصيغة CSV أو TXT.',
      ],
      faqs: [
        {
          question: 'هل يزيل المستخرج التكرارات تلقائياً؟',
          answer: 'نعم، خيار Deduplicate يزيل العناصر المكررة ويعرض عدد المحذوفات فوراً.',
        },
        {
          question: 'هل يدعم استخراج الهاشتاجات العربية؟',
          answer: 'نعم، يستخرج الهاشتاجات العربية والإنجليزية معاً بدقة.',
        },
        {
          question: 'هل يمكنني تصدير النتائج مباشرة إلى Excel؟',
          answer: 'نعم، اضغط زر CSV لتحميل ملف منظم متوافق تماماً مع Excel وGoogle Sheets.',
        },
      ],
    },
    en: {
      name: 'URL, Email & Phone Extractor',
      title: 'URL, Email, Phone & Hashtag Extractor – Free Local CSV/TXT | Text Solutions',
      description:
        'Paste any long text or source code to extract URLs, email addresses, phone numbers, and hashtags locally—with deduplication, sorting, and CSV/TXT export.',
      keywords: [
        'url email extractor online',
        'extract phone numbers from text',
        'hashtag extractor arabic english',
        'deduplicate extracted emails csv',
        'local text data extractor',
      ],
      h1: 'Extract URLs, Emails, Phone Numbers & Hashtags Locally',
      intro:
        'Scan long copy, logs, or HTML/JSON code inside your browser to pull out clean, sorted lists of URLs, emails, phone numbers, or hashtags with automatic deduplication and CSV/TXT export.',
      steps: [
        'Pick URLs, Emails, Phones, or Hashtags from the category bar.',
        'Paste your source text or markup into the input editor.',
        'Toggle Deduplicate/Sort and copy or export your list as CSV or TXT.',
      ],
      faqs: [
        {
          question: 'Does deduplication ignore letter casing on emails and URLs?',
          answer: 'Yes, duplicate matching normalizes casing on emails, URLs, and hashtags.',
        },
        {
          question: 'Does phone extraction avoid matching ISO dates?',
          answer: 'Yes, ISO dates (YYYY-MM-DD) and short digit sequences are automatically skipped.',
        },
        {
          question: 'Are extracted contact lists uploaded anywhere?',
          answer: 'Never—all extraction runs strictly locally in your browser.',
        },
      ],
    },
  },

  'regex-tester': {
    slug: 'regex-tester',
    category: 'text',
    toolId: 'regex-tester',
    relatedSlugs: ['text-data-extractor', 'text-diff-checker', 'json-formatter-validator'],
    ar: {
      name: 'فاحص ومختبر التعبيرات النمطية',
      title: 'فاحص ومختبر Regex أونلاين مجانًا – تظليل التطابقات والمجموعات | حلول النصوص',
      description:
        'اختبر تعبيرات Regular Expressions في الوقت الفعلي مع تظليل التطابقات والمجموعات بالألوان ودعم أعلام g, i, m, s وقوالب جاهزة وشرح مبسط للأخطاء محليًا.',
      keywords: [
        'فاحص التعبيرات النمطية',
        'مختبر regex أونلاين',
        'تظليل تطابقات regex',
        'قوالب تعبيرات نمطية جاهزة',
        'regex tester capture groups',
      ],
      h1: 'فاحص ومختبر التعبيرات النمطية (Regex Tester) في الوقت الفعلي',
      intro:
        'مساحة عمل تفاعلية لاختبار أنماط Regex وتظليل التطابقات والمجموعات (Capture Groups) بالألوان فور الكتابة مع دعم الأعلام (g, i, m, s) ومكتبة قوالب جاهزة وتفسير واضح للأخطاء الصياغية.',
      steps: [
        'اختر قالبًا جاهزًا (بريد إلكتروني، رابط، هاتف، تاريخ، أرقام) أو اكتب تعبيرك النمطي.',
        'فعّل الأعلام المطلوبة (g, i, m, s) والصق نص الاختبار.',
        'عاين التطابقات المظللة وتفاصيل كل مجموعة (Capture Group) أو انسخ التعبير النهائي.',
      ],
      faqs: [
        {
          question: 'هل يظهر شرح واضح عند كتابة تعبير Regex غير صحيح؟',
          answer:
            'نعم، يعرض الفاحص تنبيهًا أحمر يشرح سبب الخطأ بالعربية والإنجليزية مثل نقص قوس إغلاق أو تكرار غير صالح.',
        },
        {
          question: 'هل يدعم عرض مجموعات الالتقاط (Capture Groups)؟',
          answer:
            'نعم، يعرض كل تطابق مع قائمة مجموعاته ($1 و$2...) وفهرس البداية والنهاية.',
        },
        {
          question: 'هل تُرسل نصوص الاختبار لأي خادم؟',
          answer:
            'لا نهائيًا، يعمل المحرك بالكامل محليًا داخل متصفحك مع حماية ضد الحلقات اللانهائية.',
        },
      ],
    },
    en: {
      name: 'Regex Tester & Debugger',
      title: 'Online Regex Tester – Live Match Highlighting & Capture Groups | Text Solutions',
      description:
        'Test regular expressions live inside your browser with color-coded match highlighting, capture groups, g/i/m/s flags, presets, and clear syntax error hints.',
      keywords: [
        'regex tester online free',
        'regular expression debugger',
        'regex capture groups viewer',
        'regex flags g i m s',
        'live regex match highlighter',
      ],
      h1: 'Interactive Regular Expression (Regex) Tester & Debugger',
      intro:
        'Write and debug JavaScript regular expressions with real-time color-highlighted matches, capture group breakdowns, g/i/m/s flags, one-click preset templates, and plain-language syntax error hints.',
      steps: [
        'Click a preset (Email, URL, Phone, Date, Digits) or enter your own regex pattern.',
        'Toggle the g, i, m, and s flags and paste sample text to test.',
        'Inspect highlighted matches and `$1`/`$2` capture groups, then copy the final pattern.',
      ],
      faqs: [
        {
          question: 'Are zero-length regex matches protected from freezing my browser?',
          answer:
            'Yes, the engine automatically advances cursor position on empty matches and caps display at 500 matches.',
        },
        {
          question: 'Do I get explanations when a regex fails to compile?',
          answer:
            'Yes, common syntax mistakes like unclosed brackets or invalid quantifiers display human-readable hints.',
        },
        {
          question: 'Is my test text ever uploaded?',
          answer:
            'Never—all matching and highlighting execute strictly locally in browser memory.',
        },
      ],
    },
  },

  'live-markdown-editor': {
    slug: 'live-markdown-editor',
    category: 'text',
    toolId: 'live-markdown-editor',
    relatedSlugs: ['text-cleaner-formatter', 'word-character-counter', 'text-diff-checker'],
    ar: {
      name: 'محرر Markdown المباشر والمعاينة الفورية',
      title: 'محرر Markdown أونلاين مع معاينة فورية وتصدير HTML و MD | حلول النصوص',
      description:
        'اكتب ونسّق مستندات Markdown بشاشة مقسومة مع معاينة بصرية فورية تدعم العربية (RTL) والإنجليزية (LTR)، ونسخ كود HTML الآمن وتحميل ملف .md أو .html.',
      keywords: [
        'محرر Markdown أونلاين',
        'معاينة Markdown فورية',
        'تحويل Markdown إلى HTML',
        'محرر ماركداون عربي RTL',
        'live markdown editor preview',
      ],
      h1: 'محرر Markdown المباشر مع المعاينة البصرية الفورية',
      intro:
        'بيئة كتابة مقسومة تجمع بين شريط أدوات تنسيق سريع ومعاينة حية آمنة تدعم الجداول وقوائم المهام والأكواد والاتجاهين RTL وLTR دون رفع نصوصك.',
      steps: [
        'اكتب نص Markdown مباشرة أو استخدم أزرار الشريط العلوي لإدراج العناوين والقوائم والجداول والروابط.',
        'بدّل اتجاه المستند بين RTL للعربية وLTR للإنجليزية وشاهد المعاينة البصرية تتحدث لحظيًا.',
        'انسخ كود HTML النظيف أو حمّل المستند كملف .md أو صفحة .html مستقلة وجاهزة للنشر.',
      ],
      faqs: [
        {
          question: 'هل المعاينة البصرية آمنة ضد الأكواد الضارة (XSS)؟',
          answer:
            'نعم، يتم تحليل Markdown وتحويله إلى عناصر آمنة مع تعقيم الروابط والصور لمنع تنفيذ أي نصوص برمجية غير مرغوبة.',
        },
        {
          question: 'هل يدعم المحرر الجداول وقوائم المهام وكتل الأكواد؟',
          answer:
            'نعم، يدعم العناوين، الخط العريض والمائل، الاقتباسات، القوائم العادية والمرقمة وقوائم المهام، الجداول، وكتل الأكواد البرمجية.',
        },
        {
          question: 'هل يمكن تصدير صفحة HTML متكاملة تدعم العربية؟',
          answer:
            'نعم، يضيف زر تحميل .html وسم اللغة والاتجاه الصحيح مع تنسيق CSS مدمج لتعمل الصفحة مباشرة في أي متصفح.',
        },
      ],
    },
    en: {
      name: 'Live Markdown Editor & Preview',
      title: 'Free Live Markdown Editor & Preview (.md / .html Export) | Text Solutions',
      description:
        'Split-pane Markdown editor with quick formatting toolbar, XSS-safe live RTL/LTR preview, copy HTML button, and instant .md or standalone .html downloads.',
      keywords: [
        'live markdown editor',
        'markdown preview online',
        'markdown to html converter',
        'rtl arabic markdown editor',
        'export markdown html free',
      ],
      h1: 'Split-Pane Live Markdown Editor & Safe HTML Preview',
      intro:
        'Write technical docs, READMEs, and notes in a fast local split editor with one-click formatting controls, live tables/checklists preview, and clean HTML export.',
      steps: [
        'Type Markdown in the left/start pane or use toolbar buttons for headings, bold, code, lists, links, and tables.',
        'Toggle RTL or LTR direction anytime and watch the XSS-safe formatted preview update in real time.',
        'Copy the clean HTML snippet or download your document as a .md source file or standalone .html page.',
      ],
      faqs: [
        {
          question: 'Is the live preview safe against untrusted scripts?',
          answer:
            'Yes—Markdown is parsed into a structured AST and rendered as safe React nodes with strict URL sanitization.',
        },
        {
          question: 'Does it support tables, task checklists, and fenced code blocks?',
          answer:
            'Yes—headings, inline styles, blockquotes, ordered/unordered/task lists, tables, and fenced code blocks are all supported.',
        },
        {
          question: 'Is my writing stored or sent to a server?',
          answer:
            'Never—editing, previewing, and exporting run 100% locally in your browser.',
        },
      ],
    },
  },

  'url-jwt-inspector': {
    slug: 'url-jwt-inspector',
    category: 'text',
    toolId: 'url-jwt-inspector',
    relatedSlugs: ['text-data-extractor', 'text-encoder-decoder', 'regex-tester'],
    ar: {
      name: 'مُحلل الروابط ومعاملات UTM ومُفكّك رموز JWT',
      title: 'تحليل الروابط وتعديل UTM وفك تشفير JWT محليًا مجانًا | حلول النصوص',
      description:
        'فكّك الروابط الطويلة وعرض معاملات UTM وتعديلها أو حذفها بضغطة واحدة، وفك ترميز رموز JWT (Header وPayload والتوقيتات) محليًا بأمان داخل المتصفح.',
      keywords: [
        'محلل روابط UTM',
        'فك تشفير JWT أونلاين',
        'تعديل معاملات الرابط',
        'jwt decoder local',
        'utm url parser builder',
      ],
      h1: 'مُحلل الروابط ومعاملات UTM ومُفكّك رموز JWT محليًا',
      intro:
        'أداة مزدوجة للمطورين والمسوقين: تفكيك الروابط الطويلة وإدارة معاملات التتبع UTM بسهولة، مع فك ترميز رموز JWT وعرض الرأس والحمولة وحالة الصلاحية بأمان تام.',
      steps: [
        'اختر تبويب «محلل الروابط ومعاملات UTM» أو «مُفكّك رموز JWT».',
        'الصق الرابط أو رمز JWT لعرض جميع الأجزاء والمعاملات والطوابع الزمنية تلقائيًا.',
        'عدّل معاملات UTM أو انسخ الرابط المُحدّث أو انسخ كائنات Header وPayload بصيغة JSON.',
      ],
      faqs: [
        {
          question: 'هل يتم إرسال رموز JWT أو الروابط الخاصة إلى أي خادم؟',
          answer:
            'لا إطلاقًا — تتم جميع عمليات التحليل وفك ترميز Base64URL محليًا بالكامل داخل متصفحك دون أي طلب شبكي.',
        },
        {
          question: 'هل تتحقق الأداة من صحة التوقيع السري لرمز JWT؟',
          answer:
            'لا، هذه الأداة مخصصة للفحص والعرض فقط (Decode) ولا تطلب منك أبدًا إدخال أي مفتاح سري.',
        },
        {
          question: 'هل يمكنني حذف جميع معاملات التتبع UTM من رابط بضغطة واحدة؟',
          answer:
            'نعم، استخدم زر «حذف كل UTM» لإزالة معاملات التتبع فورًا مع الحفاظ على بقية معاملات الرابط.',
        },
      ],
    },
    en: {
      name: 'URL/UTM Inspector & JWT Decoder',
      title: 'URL & UTM Parameter Inspector + Local JWT Decoder | Text Solutions',
      description:
        'Parse long URLs, inspect/edit or strip UTM tracking parameters, and safely decode JWT headers, payloads, and expiration claims 100% locally in your browser.',
      keywords: [
        'url utm inspector',
        'jwt decoder offline',
        'parse query parameters',
        'remove utm tracking params',
        'decode jwt token locally',
      ],
      h1: 'URL & UTM Parameter Inspector and Safe Local JWT Decoder',
      intro:
        'A dual developer and marketer utility: break down long URLs, edit or strip UTM parameters in one click, and decode JWT headers, payloads, and exp/iat timestamps completely offline.',
      steps: [
        'Switch between the URL & UTM Inspector tab and the JWT Token Decoder tab.',
        'Paste any URL or JWT (with or without Bearer prefix) to inspect structured fields immediately.',
        'Edit or strip UTM parameters and copy the rebuilt URL, or copy decoded JWT Header/Payload JSON.',
      ],
      faqs: [
        {
          question: 'Are my JWT tokens or URLs ever transmitted over the network?',
          answer:
            'Never—all URL parsing and Base64URL JWT decoding execute strictly client-side in your browser.',
        },
        {
          question: 'Does the JWT decoder verify the cryptographic signature?',
          answer:
            'No—it performs read-only decoding for safe inspection so you never need to enter secret keys.',
        },
        {
          question: 'Can I remove all UTM tracking parameters in one click?',
          answer:
            'Yes—click Strip All UTM to clean marketing tracking parameters while preserving functional query params.',
        },
      ],
    },
  },
};
