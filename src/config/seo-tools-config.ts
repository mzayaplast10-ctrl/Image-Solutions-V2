import type { Language, ToolDefinition } from '../types/tools.ts';

export type SeoToolCategory = 'images' | 'pdf' | 'files';

export interface SeoFaqEntry {
  question: string;
  answer: string;
}

export interface SeoToolLocaleData {
  name: string;
  title: string;
  description: string;
  keywords: [string, string, string, string, string];
  h1: string;
  intro: string;
  steps: [string, string, string];
  faqs: [SeoFaqEntry, SeoFaqEntry, SeoFaqEntry];
}

export interface SeoWorkbenchPreset {
  targetFormat?: 'jpg' | 'png' | 'webp' | 'avif';
  sourceFormatHint?: string;
  pdfOfficePair?: 'word' | 'excel' | 'powerpoint';
  pdfOfficeDirection?: 'pdf-to-office' | 'office-to-pdf';
  fileStage4SubMode?: 'checksum' | 'compare' | 'split-merge';
}

export interface SeoToolConfigEntry {
  slug: string;
  category: SeoToolCategory;
  toolId: string;
  isSubRoute?: boolean;
  parentSlug?: string;
  workbenchPreset?: SeoWorkbenchPreset;
  relatedSlugs: [string, string, string];
  ar: SeoToolLocaleData;
  en: SeoToolLocaleData;
}

/**
 * Unified SEO Tools Registry (`seo-tools-config.ts`)
 * Batch 1: 16 Image Tools + 5 Image Converter Sub-Routes
 */
export const SEO_TOOLS_CONFIG: Record<string, SeoToolConfigEntry> = {
  'resize-image': {
    slug: 'resize-image',
    category: 'images',
    toolId: 'resize-image',
    relatedSlugs: ['crop-image', 'compress-image', 'image-converter'],
    ar: {
      name: 'تغيير حجم الصورة',
      title: 'تغيير حجم الصورة أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'غيّر حجم الصورة وأبعادها بالبكسل أو النسبة المئوية أونلاين مجاناً داخل متصفحك بخصوصية تامة وسرعة فورية دون الحاجة لتثبيت برامج أو رفع ملفاتك.',
      keywords: [
        'تغيير حجم الصورة',
        'تصغير الصور أونلاين',
        'تعديل أبعاد الصورة بالبكسل',
        'تغيير مقاس الصورة مجاناً',
        'تصغير حجم الصورة بدون فقدان الجودة',
      ],
      h1: 'تغيير حجم الصورة أونلاين بدقة بالبكسل والنسبة المئوية',
      intro:
        'عدّل عرض وارتفاع صورك بدقة متناهية مع قفل تلقائي لنسبة العرض إلى الارتفاع لمنع التشويه، مع دعم المقاسات الجاهزة لمنصات التواصل ومعالجة محلية كاملة داخل المتصفح.',
      steps: [
        'اسحب الصورة أو اخترها من جهازك أو الصقها مباشرة من الحافظة في مساحة العمل.',
        'أدخل العرض والارتفاع المطلوبين بالبكسل أو اختر نسبة مئوية أو مقاساً جاهزاً مع إبقاء قفل التناسب مفعلاً.',
        'عاين الأبعاد الجديدة والحجم التقديري ثم نزّل الصورة بالصيغة التي تناسبك فوراً.',
      ],
      faqs: [
        {
          question: 'كيف أغيّر أبعاد الصورة بالبكسل دون مطّ أو تشويه؟',
          answer:
            'أبقِ خيار قفل نسبة العرض إلى الارتفاع مفعلاً قبل كتابة العرض أو الارتفاع الجديد، وسيحسب المحرك البعد الآخر تلقائياً للحفاظ على تناسب الصورة الأصلي.',
        },
        {
          question: 'هل تُرفع صوري إلى خادم خارجي عند تغيير الحجم؟',
          answer:
            'لا، تتم جميع عمليات التحجيم محلياً داخل متصفحك عبر تقنيات HTML5 Canvas ولا تغادر ملفاتك جهازك إطلاقاً.',
        },
        {
          question: 'ما الصيغ المتاحة لتصدير الصورة بعد تعديل مقاسها؟',
          answer:
            'يمكنك تصدير الصورة النهائية بصيغ PNG أو JPG أو WebP مع الحفاظ على الشفافية وضبط جودة الضغط المناسبة.',
        },
      ],
    },
    en: {
      name: 'Resize Image',
      title: 'Resize Image Online Free – Fast Local Processing | Image Solutions',
      description:
        'Resize images by exact pixels, percentage, or social presets online for free. 100% browser-based local processing with full privacy and no software install.',
      keywords: [
        'resize image online',
        'change image dimensions',
        'scale photo pixels',
        'free image resizer',
        'resize photo without losing quality',
      ],
      h1: 'Resize Images Online by Exact Pixels or Percentage',
      intro:
        'Adjust image width and height effortlessly using automatic aspect-ratio locking, instant social media presets, and private client-side Canvas rendering.',
      steps: [
        'Upload your photo from your device, drag and drop it, or paste directly from the clipboard.',
        'Enter target pixel dimensions, select a percentage scale, or pick a preset while keeping aspect lock active.',
        'Preview the updated dimensions in real time and download your resized image in PNG, JPG, or WebP.',
      ],
      faqs: [
        {
          question: 'How do I resize an image without distorting or stretching it?',
          answer:
            'Keep the Aspect Ratio Lock enabled before entering your desired width or height so the other dimension scales proportionally.',
        },
        {
          question: 'Are my photos uploaded to any server during resizing?',
          answer:
            'No. All pixel scaling runs locally inside your browser with zero server uploads, keeping private images completely on your device.',
        },
        {
          question: 'Which formats can I export after resizing an image?',
          answer:
            'You can export your resized output as PNG (preserving transparency), JPG, or WebP with customizable quality.',
        },
      ],
    },
  },

  'crop-image': {
    slug: 'crop-image',
    category: 'images',
    toolId: 'crop-image',
    relatedSlugs: ['resize-image', 'rotate-flip-image', 'image-frames-borders'],
    ar: {
      name: 'قص الصورة',
      title: 'قص الصورة أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'قص الصور أونلاين مجاناً بدقة بالماوس واللمس مع نسب جاهزة 1:1 و16:9 و4:3. معالجة محلية سريعة تحفظ خصوصيتك دون تحميل برامج أو انتظار.',
      keywords: [
        'قص الصورة أونلاين',
        'اقتطاع جزء من الصورة',
        'قص صورة مربعة 1:1',
        'تقطيع الصور مجاناً',
        'قص الصور للانستقرام ويوتيوب',
      ],
      h1: 'قص الصور واقتطاع الزوائد بدقة ونسب جاهزة',
      intro:
        'استخدم إطار القص التفاعلي المزوّد بـ 8 مقابض تحكم وشبكة قاعدة الأثلاث لاقتطاع الجزء المطلوب من صورتك بمرونة تامة سواء بنسب ثابتة أو قص حر.',
      steps: [
        'حمّل الصورة إلى أداة القص التفاعلية من جهازك أو عبر رابط مباشر.',
        'اختر نسبة القص المناسبة (حر، 1:1، 4:3، 16:9، 9:16) واسحب المقابض لتحديد الإطار.',
        'اضغط «تطبيق القص» لمعاينة النتيجة الصافية ثم نزّل الصورة مباشرة.',
      ],
      faqs: [
        {
          question: 'هل تدعم أداة القص نسب الشبكات الاجتماعية مثل 1:1 و9:16؟',
          answer:
            'نعم، تتوفر أزرار نسب جاهزة تشمل 1:1 للصور المربعة و16:9 لليوتيوب و9:16 للقصص العمودية و4:3 بالإضافة إلى الوضع الحر.',
        },
        {
          question: 'هل يؤثر القص على دقة الجزء المتبقي من الصورة؟',
          answer:
            'لا، يتم اقتطاع البكسلات الأصلية للمنطقة المحددة مباشرة دون إعادة تقليص أو تشويه للتفاصيل.',
        },
        {
          question: 'هل تبقى خلفية صور PNG شفافة بعد القص؟',
          answer:
            'بالتأكيد، عند التصدير بصيغة PNG أو WebP تظل القنوات الشفافة محفوظة بالكامل دون إضافة خلفية بيضاء.',
        },
      ],
    },
    en: {
      name: 'Crop Image',
      title: 'Crop Image Online Free – Fast Local Processing | Image Solutions',
      description:
        'Crop photos online for free with 8 interactive handles and preset 1:1, 16:9, or 4:3 ratios. Fast local browser processing with total privacy and no installs.',
      keywords: [
        'crop image online',
        'photo cropper free',
        'crop picture 1:1 square',
        'trim image margins',
        'aspect ratio image crop',
      ],
      h1: 'Crop Images Online with Precision Handles & Aspect Presets',
      intro:
        'Trim unwanted borders or reframe subjects with our 8-handle touch-friendly cropper, complete with rule-of-thirds guides and social media aspect locks.',
      steps: [
        'Drop or select the image you want to crop in the browser workspace.',
        'Pick Free mode or a preset aspect ratio (1:1, 4:3, 16:9, 9:16) and drag the selection handles.',
        'Click Apply Crop to commit the clean cut, then download your cropped file immediately.',
      ],
      faqs: [
        {
          question: 'Can I crop photos on mobile touchscreens as well as desktop?',
          answer:
            'Yes, the 8 corner and edge handles use responsive pointer events tailored for both touchscreen fingers and desktop cursors.',
        },
        {
          question: 'Does cropping add any watermark or reduce sharpness?',
          answer:
            'Never. Your cropped area preserves native pixel crispness and exports cleanly with zero watermarks.',
        },
        {
          question: 'Can I undo a crop if I accidentally cut too much?',
          answer:
            'Yes, full Undo/Redo history lets you revert or adjust your crop at any step before exporting.',
        },
      ],
    },
  },

  'rotate-flip-image': {
    slug: 'rotate-flip-image',
    category: 'images',
    toolId: 'rotate-flip-image',
    relatedSlugs: ['crop-image', 'resize-image', 'adjust-image-colors'],
    ar: {
      name: 'تدوير وقلب الصورة',
      title: 'تدوير وقلب الصورة أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'دوّر الصور 90 درجة أو بزاوية مخصصة واعكسها أفقياً ورأسياً أونلاين مجاناً. معالجة محلية فورية داخل متصفحك تحافظ على خصوصيتك وجودة الصورة.',
      keywords: [
        'تدوير الصورة أونلاين',
        'قلب الصورة أفقياً',
        'عكس الصورة رأسياً',
        'تعديل ميلان الصورة',
        'لف الصورة 90 درجة',
      ],
      h1: 'تدوير وقلب الصور وتصحيح الميلان بضغطة واحدة',
      intro:
        'صحّح اتجاه الصور المقلوبة أو الملتقطة بزاوية مائلة مع تدوير سريع بمضاعفات 90 درجة، وتدوير دقيق بدرجة واحدة، وعكس مرآتي أفقي ورأسي فوري.',
      steps: [
        'ارفع الصورة التي تحتاج لتعديل اتجاهها إلى مساحة العمل.',
        'اضغط أزرار التدوير 90° يميناً أو يساراً، أو اسحب منزلق الزاوية الدقيقة، أو اختر القلب الأفقي والرأسي.',
        'عاين النتيجة النهائية واضغط تنزيل لحفظ الصورة بالاتجاه الصحيح.',
      ],
      faqs: [
        {
          question: 'كيف أعكس صورة سيلفي مقلوبة أفقياً؟',
          answer:
            'اضغط على زر «قلب أفقي» لعكس اتجاه الصورة كالمرآة فوراً دون المساس بجودة الألوان أو الأبعاد.',
        },
        {
          question: 'هل يمكنني تعديل ميلان الأفق بمقدار درجتين أو ثلاث؟',
          answer:
            'نعم، يتيح لك شريط الزاوية المخصصة تدوير الصورة بأي درجة دقيقة بين -180 و+180 درجة.',
        },
        {
          question: 'هل تحفظ الأداة الصورة بجودتها الكاملة بعد التدوير؟',
          answer:
            'نعم، تتم المعالجة محلياً بأقصى دقة للوحة الرسم مع إمكانية اختيار صيغة PNG غير الفاقدة للجودة.',
        },
      ],
    },
    en: {
      name: 'Rotate & Flip Image',
      title: 'Rotate & Flip Image Online Free – Fast Local Processing | Image Solutions',
      description:
        'Rotate photos 90° or by custom angle and mirror horizontally or vertically online for free. Instant local browser processing with zero uploads or software.',
      keywords: [
        'rotate image online',
        'flip photo horizontally',
        'mirror image vertically',
        'straighten tilted photo',
        'turn image 90 degrees',
      ],
      h1: 'Rotate, Mirror & Straighten Images Instantly Online',
      intro:
        'Fix sideways camera shots or mirrored selfies with one-click 90° rotation, 1-degree angle leveling, and instant horizontal or vertical mirror flips.',
      steps: [
        'Load your sideways or tilted image into the browser workbench.',
        'Use 90° step buttons, adjust the fine-angle slider, or trigger Horizontal/Vertical Flip.',
        'Inspect the corrected orientation live and download your updated image.',
      ],
      faqs: [
        {
          question: 'How do I mirror a reversed selfie back to normal?',
          answer:
            'Click the Flip Horizontal button to mirror the image left-to-right instantly while keeping crisp pixel fidelity.',
        },
        {
          question: 'Can I straighten a slightly crooked horizon?',
          answer:
            'Yes, drag the custom angle slider for 1-degree precision leveling from -180° to +180°.',
        },
        {
          question: 'Do I need to install an app or upload files to rotate photos?',
          answer:
            'No software is required and nothing is uploaded; every rotation renders privately inside your browser.',
        },
      ],
    },
  },

  'adjust-image-colors': {
    slug: 'adjust-image-colors',
    category: 'images',
    toolId: 'adjust-image',
    relatedSlugs: ['image-filters', 'crop-image', 'compress-image'],
    ar: {
      name: 'ضبط السطوع والتباين والتشبع',
      title: 'ضبط السطوع والتباين والتشبع أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'حسّن إضاءة الصور واضبط السطوع والتباين والتشبع والحدة أونلاين مجاناً بخصوصية تامة ومعاينة فورية قبل التنزيل دون برامج أو تسجيل.',
      keywords: [
        'ضبط سطوع الصورة',
        'تعديل تباين الألوان',
        'زيادة تشبع ألوان الصورة',
        'تحسين إضاءة الصورة أونلاين',
        'تعديل ألوان الصور مجاناً',
      ],
      h1: 'ضبط السطوع والتباين وتشبع الألوان والحدة بدقة',
      intro:
        'تحكم في إضاءة الصور الداكنة أو الباهتة عبر منزلقات دقيقة للسطوع والتباين والتشبع والدفء اللوني مع مقارنة فورية بين الصورة الأصلية والمعدّلة.',
      steps: [
        'أضف الصورة المراد تعديل إضاءتها وألوانها داخل المحرر.',
        'حرّك منزلقات السطوع والتباين والتشبع والحرارة اللونية أو استخدم الضبط التلقائي.',
        'اسحب خط المقارنة قبل/بعد للتحقق من التوازن اللوني ثم نزّل النتيجة.',
      ],
      faqs: [
        {
          question: 'كيف أفتح صورة مظلمة دون بهتان الألوان؟',
          answer:
            'ارفع السطوع بشكل معتدل ثم أضف لمسة خفيفة من التباين والتشبع للحفاظ على عمق الظلال وحيوية الألوان.',
        },
        {
          question: 'هل تتوفر ميزة مقارنة قبل وبعد أثناء التعديل؟',
          answer:
            'نعم، يمكنك تحريك شريط المقارنة التفاعلي على الصورة نفسها لمعاينة الفارق اللوني لحظياً.',
        },
        {
          question: 'هل يمكنني إعادة ضبط القيم إذا لم تعجبني النتيجة؟',
          answer:
            'نعم، يمكنك التراجع عن أي تعديل خطوة بخطوة أو إعادة جميع المنزلقات إلى الصفر بضغطة واحدة.',
        },
      ],
    },
    en: {
      name: 'Adjust Image Colors',
      title: 'Adjust Image Brightness & Colors Online Free – Fast Local Processing | Image Solutions',
      description:
        'Fine-tune photo brightness, contrast, saturation, and color balance online for free. Fast local browser editing with live before/after preview and full privacy.',
      keywords: [
        'adjust image brightness',
        'photo contrast enhancer',
        'increase color saturation',
        'fix dark photo online',
        'image color correction free',
      ],
      h1: 'Adjust Brightness, Contrast, Saturation & Color Tone Online',
      intro:
        'Rescue underexposed or washed-out photos using responsive sliders for brightness, contrast, saturation, temperature, and live split-screen comparison.',
      steps: [
        'Upload your photo directly into the browser color workbench.',
        'Fine-tune brightness, contrast, saturation, and warmth sliders or apply auto-balance.',
        'Drag the Before/After divider to verify color accuracy and download cleanly.',
      ],
      faqs: [
        {
          question: 'How do I brighten an underexposed photo without washing it out?',
          answer:
            'Raise brightness moderately first, then boost contrast and saturation slightly to retain rich shadows and natural tones.',
        },
        {
          question: 'Can I preview changes against the original image?',
          answer:
            'Yes, an interactive Before/After split slider lets you compare original and adjusted pixels in real time.',
        },
        {
          question: 'Is my photo stored on external servers during color editing?',
          answer:
            'No. All pixel adjustments run strictly locally in your browser memory with zero uploads.',
        },
      ],
    },
  },

  'image-filters': {
    slug: 'image-filters',
    category: 'images',
    toolId: 'image-filters',
    relatedSlugs: ['adjust-image-colors', 'image-frames-borders', 'photo-collage-maker'],
    ar: {
      name: 'فلاتر وتأثيرات الصور',
      title: 'فلاتر وتأثيرات الصور أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'أضف فلاتر احترافية وتأثيرات سينمائية وأبيض وأسود وضبابية على صورك أونلاين مجاناً داخل المتصفح بسرعة فائقة وبدون برامج أو علامات مائية.',
      keywords: [
        'فلاتر صور أونلاين',
        'تأثيرات الصور مجاناً',
        'تحويل الصورة أبيض وأسود',
        'فلتر فينتاج للصور',
        'تعديل الصور بالفلاتر',
      ],
      h1: 'فلاتر وتأثيرات احترافية للصور بلمسة واحدة',
      intro:
        'امنح صورك طابعاً بصرياً مميزاً عبر باقة من الفلاتر الجاهزة مثل الكلاسيكي والأبيض والأسود والسيبيا والسينمائي مع تحكم مرن في شدة التأثير.',
      steps: [
        'افتح صورتك في أداة الفلاتر من جهازك أو عبر السحب والإفلات.',
        'جرّب الفلاتر الجاهزة واضبط شدة الفلتر أو التعتيم أو الضبابية حسب ذوقك.',
        'عاين النتيجة النهائية وصدّر الصورة بجودة عالية خالية من العلامات المائية.',
      ],
      faqs: [
        {
          question: 'هل يمكنني التحكم في قوة الفلتر وعدم تطبيقه بنسبة 100%؟',
          answer:
            'نعم، تتوفر منزلقات للتحكم الدقيق في شدة الفلتر ومزجه مع الألوان الأصلية للحصول على مظهر طبيعي.',
        },
        {
          question: 'هل تضم الأداة فلتر أبيض وأسود أو سيبيا الكلاسيكي؟',
          answer:
            'نعم، تشمل الفلاتر الجاهزة الأبيض والأسود، السيبيا، التأثير الدرامي، ألوان السينما، والتمويه الفني.',
        },
        {
          question: 'هل تُضاف علامة مائية عند تحميل الصورة بعد الفلترة؟',
          answer:
            'لا إطلاقاً، جميع الصور المصدّرة نظيفة تماماً وبكامل دقتها دون أي شعارات.',
        },
      ],
    },
    en: {
      name: 'Image Filters & Effects',
      title: 'Image Filters & Effects Online Free – Fast Local Processing | Image Solutions',
      description:
        'Apply cinematic, B&W, vintage, and artistic photo filters online for free. Fast local browser processing with instant preview, zero uploads, and no watermarks.',
      keywords: [
        'photo filters online',
        'image effects free',
        'black and white filter',
        'vintage photo filter',
        'apply filters to pictures',
      ],
      h1: 'Apply Artistic Photo Filters & Visual Effects Online',
      intro:
        'Transform everyday shots into polished visuals with curated presets—black & white, sepia, cinematic contrast, vivid boost, and soft blur—processed locally in real time.',
      steps: [
        'Drop your image into the local filter studio.',
        'Select any preset filter and dial in intensity or combine subtle color adjustments.',
        'Compare before/after and export your filtered picture cleanly.',
      ],
      faqs: [
        {
          question: 'Can I adjust filter strength instead of applying full intensity?',
          answer:
            'Yes, you can fine-tune intensity and layer secondary adjustments to keep skin tones and details natural.',
        },
        {
          question: 'Are grayscale and vintage sepia presets included?',
          answer:
            'Yes, classic monochrome, warm sepia, high-contrast film, and soft artistic presets are ready in one click.',
        },
        {
          question: 'Does exporting add any watermark to my filtered photo?',
          answer:
            'Never. Exports are 100% clean, full-resolution, and processed privately in your browser.',
        },
      ],
    },
  },

  'add-text-to-image': {
    slug: 'add-text-to-image',
    category: 'images',
    toolId: 'add-text-image',
    relatedSlugs: ['watermark-image', 'design-studio', 'image-frames-borders'],
    ar: {
      name: 'إضافة نص على الصورة',
      title: 'إضافة نص على الصورة أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'اكتب على الصور بخطوط عربية وإنجليزية احترافية مع التحكم باللون والظل والخلفية أونلاين مجاناً داخل متصفحك بخصوصية تامة وسرعة فورية.',
      keywords: [
        'الكتابة على الصور أونلاين',
        'إضافة نص على الصورة',
        'خطوط عربية للكتابة على الصور',
        'تصميم نص فوق الصورة مجاناً',
        'محرر نصوص للصور',
      ],
      h1: 'إضافة نص على الصور بخطوط عربية وإنجليزية احترافية',
      intro:
        'أضف عناوين وعبارات تسويقية أو توضيحية فوق صورك مع دعم كامل لاتجاه النص العربي RTL وخطوط عربية وإنجليزية متنوعة وتحكم حر بالموضع والحجم والظل.',
      steps: [
        'ارفع الصورة التي ترغب بالكتابة فوقها داخل مساحة العمل.',
        'أضف طبقة نصية واكتب عبارتك بالعربية أو الإنجليزية واختر الخط واللون والظل.',
        'اسحب النص للمكان المثالي ودوّره أو كبّره بالمقابض ثم حمّل الصورة الجاهزة.',
      ],
      faqs: [
        {
          question: 'هل تدعم الأداة الكتابة باللغة العربية وترابط الحروف بشكل سليم؟',
          answer:
            'نعم، تدعم الأداة الخطوط العربية مثل Cairo وTajawal وIBM Plex Sans Arabic مع محاذاة RTL صحيحة دون تقطع في الحروف.',
        },
        {
          question: 'هل يمكنني إضافة أكثر من سطر أو طبقة نصية على نفس الصورة؟',
          answer:
            'نعم، يمكنك إضافة عدة طبقات نصية مستقلة وتنسيق كل طبقة بلون وحجم وخط مختلف.',
        },
        {
          question: 'كيف أجعل النص واضحاً فوق صورة مزدحمة بالألوان؟',
          answer:
            'يمكنك تفعيل ظل النص أو إضافة خلفية شبه شفافة وحد خارجي للخط لضمان قراءة واضحة ومريحة.',
        },
      ],
    },
    en: {
      name: 'Add Text to Image',
      title: 'Add Text to Image Online Free – Fast Local Processing | Image Solutions',
      description:
        'Add custom Arabic and English text to photos online for free with rich fonts, shadows, and drag handles. Fast private browser processing with zero installs.',
      keywords: [
        'add text to image',
        'write on photo online',
        'arabic text on image',
        'photo caption editor',
        'free text overlay tool',
      ],
      h1: 'Add Custom Text & Typography Overlays to Images Online',
      intro:
        'Place crisp headlines, captions, and bilingual Arabic/English callouts on any image with full font selection, drop shadows, background pills, and freeform drag-and-rotate handles.',
      steps: [
        'Upload your base image into the interactive canvas workspace.',
        'Insert a text layer, type your message, and pick your font family, size, color, and shadow.',
        'Drag or resize the text box directly on the image and export your finished design.',
      ],
      faqs: [
        {
          question: 'Does the text tool support right-to-left Arabic fonts accurately?',
          answer:
            'Yes, Arabic RTL shaping and popular Arabic web fonts like Cairo, Tajawal, and IBM Plex Sans Arabic render cleanly.',
        },
        {
          question: 'Can I add multiple independent text boxes to one photo?',
          answer:
            'Yes, you can layer multiple text blocks with different fonts, alignments, colors, and rotations.',
        },
        {
          question: 'How do I keep text readable over bright or busy backgrounds?',
          answer:
            'Enable text drop shadows, stroke outlines, or a semi-transparent background box behind the caption.',
        },
      ],
    },
  },

  'watermark-image': {
    slug: 'watermark-image',
    category: 'images',
    toolId: 'watermark-image',
    relatedSlugs: ['add-text-to-image', 'bulk-image-processor', 'image-frames-borders'],
    ar: {
      name: 'إضافة علامة مائية',
      title: 'إضافة علامة مائية على الصور أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'احمِ صورك بإضافة علامة مائية نصية أو شعار PNG شفاف بشفافية وتكرار مخصص أونلاين مجاناً داخل متصفحك بخصوصية تامة وسرعة فورية.',
      keywords: [
        'إضافة علامة مائية على الصور',
        'حماية الصور بشعار',
        'علامة مائية شفافة أونلاين',
        'وضع لوجو على الصورة مجاناً',
        'تكرار العلامة المائية على الصورة',
      ],
      h1: 'إضافة علامة مائية نصية أو شعار لحماية صورك',
      intro:
        'ثبّت حقوقك على الصور والمنتجات عبر وضع علامة مائية نصية أو شعار شفاف PNG مع ضبط درجة الشفافية، الزاوية، أو نمط التكرار الشبكي على كامل الصورة.',
      steps: [
        'اختر الصورة الأساسية التي تريد حمايتها داخل مساحة العمل.',
        'حدد نوع العلامة المائية (نص أو صورة شعار) واضبط الشفافية والحجم والموضع أو التكرار.',
        'عاين الحماية على الصورة ثم احفظ النسخة المحمية فوراً على جهازك.',
      ],
      faqs: [
        {
          question: 'هل أستطيع استخدام شعار شركتي بصيغة PNG شفافة كعلامة مائية؟',
          answer:
            'نعم، يمكنك رفع ملف شعار PNG شفاف والتحكم بحجمه وشفافيته وموقعه في أي زاوية أو في المنتصف.',
        },
        {
          question: 'هل يوجد خيار لتكرار العلامة المائية على كامل الصورة بشكل مائل؟',
          answer:
            'نعم، يدعم المحرك نمط التكرار الشبكي المائل لمنع قص العلامة المائية من الزوايا بسهولة.',
        },
        {
          question: 'هل يمكنني وضع العلامة المائية على مجموعة صور دفعة واحدة؟',
          answer:
            'نعم، يمكنك استخدام أداة المعالجة الجماعية لتطبيق نفس العلامة المائية على عشرات الصور بضغطة واحدة.',
        },
      ],
    },
    en: {
      name: 'Add Watermark to Image',
      title: 'Watermark Image Online Free – Fast Local Processing | Image Solutions',
      description:
        'Protect photos with custom text or transparent PNG logo watermarks online for free. Control opacity, angle, and tiled patterns locally in your browser.',
      keywords: [
        'watermark image online',
        'add logo to photo',
        'copyright watermark free',
        'tiled watermark generator',
        'transparent text watermark',
      ],
      h1: 'Protect Images with Custom Text & Logo Watermarks',
      intro:
        'Brand and safeguard your photography or product listings with adjustable text or transparent PNG logo watermarks—including corner placement and diagonal tiled grids.',
      steps: [
        'Load the image you want to protect into the browser workspace.',
        'Choose Text or Logo Watermark, then set opacity, rotation angle, scale, or tiled grid mode.',
        'Review the live watermark placement and download your protected photo.',
      ],
      faqs: [
        {
          question: 'Can I upload a transparent PNG logo as my watermark?',
          answer:
            'Yes, transparent PNG logos are fully supported with independent scale, opacity, and positioning controls.',
        },
        {
          question: 'Does it support diagonal tiled watermarks across the entire image?',
          answer:
            'Yes, enable Tiled Grid mode to repeat your watermark evenly across the photo for stronger copyright protection.',
        },
        {
          question: 'Are my unwatermarked original photos kept private?',
          answer:
            '100%. Watermarking runs entirely in your browser memory—originals never touch an external server.',
        },
      ],
    },
  },

  'image-frames-borders': {
    slug: 'image-frames-borders',
    category: 'images',
    toolId: 'frames-borders-image',
    relatedSlugs: ['crop-image', 'image-filters', 'photo-collage-maker'],
    ar: {
      name: 'الإطارات والحدود',
      title: 'إضافة إطارات وحدود للصور أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'أضف إطارات أنيقة وحدوداً ملونة وزوايا دائرية لصورك أونلاين مجاناً داخل المتصفح بخصوصية تامة وسرعة فورية دون الحاجة لبرامج تصميم.',
      keywords: [
        'إضافة إطار للصورة أونلاين',
        'حدود ملونة للصور',
        'تدوير زوايا الصورة',
        'برواز صور مجاناً',
        'إطار بولارويد للصور',
      ],
      h1: 'إضافة إطارات وحدود وزوايا دائرية احترافية للصور',
      intro:
        'زيّن صورك الشخصية ومنشوراتك بحدود متساوية أو إطارات فنية مخصصة مع التحكم بسُمك الإطار ولونه ونصف قطر انحناء الزوايا.',
      steps: [
        'ارفع الصورة التي تريد تأطيرها إلى مساحة التحرير.',
        'اختر نمط الإطار، واضبط السُمك واللون، وحدد درجة انحناء الزوايا الدائرية.',
        'عاين المظهر النهائي للإطار ثم نزّل الصورة بجودة عالية.',
      ],
      faqs: [
        {
          question: 'هل يمكنني عمل زوايا دائرية لصورة مع إبقاء الخلفية حول الزوايا شفافة؟',
          answer:
            'نعم، عند زيادة انحناء الزوايا والتصدير بصيغة PNG تبقى المساحة خارج الزوايا الدائرية شفافة تماماً.',
        },
        {
          question: 'هل أستطيع اختيار لون الإطار ليتناسق مع ألوان الصورة؟',
          answer:
            'نعم، يوفر منتقي الألوان حرية اختيار أي درجة لونية أو استخدام الألوان الكلاسيكية كالأبيض والأسود.',
        },
        {
          question: 'هل يقتطع الإطار أجزاء من حواف الصورة أم يضيف مساحة خارجية؟',
          answer:
            'تُضاف الحدود حول الصورة بسلاسة مع الحفاظ على تفاصيل صورتك واضحة ومتوازنة.',
        },
      ],
    },
    en: {
      name: 'Image Frames & Borders',
      title: 'Add Frames & Borders to Images Online Free – Fast Local Processing | Image Solutions',
      description:
        'Add clean borders, custom frames, and rounded corners to photos online for free. Fast private browser processing with instant live preview and zero installs.',
      keywords: [
        'add border to image',
        'photo frame online free',
        'round image corners',
        'picture border generator',
        'polaroid frame maker',
      ],
      h1: 'Add Clean Borders, Stylish Frames & Rounded Corners to Photos',
      intro:
        'Frame product shots, avatars, and social visuals with customizable border thickness, hex color pickers, and smooth corner radius controls.',
      steps: [
        'Upload your photo into the Frames & Borders workspace.',
        'Adjust border thickness, choose a frame color, and dial in corner rounding if desired.',
        'Preview the framed result live and download in PNG, JPG, or WebP.',
      ],
      faqs: [
        {
          question: 'Can I make rounded corners with a transparent outside background?',
          answer:
            'Yes, set your desired corner radius and export as PNG or WebP to preserve clean transparent corners.',
        },
        {
          question: 'Can I customize the exact hex color and thickness of the border?',
          answer:
            'Yes, both pixel border width and full hex/swatch color picking are adjustable in real time.',
        },
        {
          question: 'Does framing run locally without uploading my photos?',
          answer:
            'Yes, all frame rendering happens instantaneously inside your browser Canvas.',
        },
      ],
    },
  },

  'draw-blur-image': {
    slug: 'draw-blur-image',
    category: 'images',
    toolId: 'draw-blur-image',
    relatedSlugs: ['image-selection-masks', 'add-text-to-image', 'adjust-image-colors'],
    ar: {
      name: 'الرسم والممحاة والطمس الموضعي',
      title: 'الرسم والطمس الموضعي على الصورة أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'ارسم بالفرشاة وطمّس الوجوه والأرقام الحساسة في الصور أو امسح أجزاء محددة أونلاين مجاناً داخل متصفحك بخصوصية تامة وسرعة فورية.',
      keywords: [
        'طمس جزء من الصورة أونلاين',
        'إخفاء الوجوه في الصور',
        'تغبيش الأرقام الحساسة',
        'الرسم على الصور مجاناً',
        'ممحاة أجزاء الصورة',
      ],
      h1: 'الرسم الحر والممحاة وطمس التفاصيل الحساسة في الصور',
      intro:
        'أداة متعددة الوظائف للرسم بالفرشاة وإضافة الأسهم والشروحات أو تطبيق طمس بكسلي (Blur / Pixelate) لإخفاء البيانات الشخصية واللوحات والوجوه قبل النشر.',
      steps: [
        'ارفع الصورة أو اللقطة إلى لوحة الرسم والطمس.',
        'اختر أداة الفرشاة أو التغبيش الموضعي (Blur) أو الممحاة وحدد الحجم والشدة.',
        'مرّر المؤشر فوق المنطقة المطلوب إخفاؤها أو رسمها ثم احفظ الصورة النظيفة فوراً.',
      ],
      faqs: [
        {
          question: 'هل الطمس الموضعي آمن لإخفاء البيانات الحساسة مثل أرقام الهواتف واللوحات؟',
          answer:
            'نعم، يتم دمج بكسلات الطمس أو البكسلة مباشرة في الصورة النهائية المصدّرة ولا يمكن استرجاع البيانات المطموسة منها.',
        },
        {
          question: 'ماذا أفعل إذا رسمت أو طمست مكاناً بالخطأ؟',
          answer:
            'يمكنك استخدام زر التراجع Undo فوراً أو التبديل إلى الممحاة لتعديل ضربات الفرشاة بدقة.',
        },
        {
          question: 'هل تصل صور البطاقات أو المستندات الحساسة إلى أي خادم؟',
          answer:
            'أبداً، تتم المعالجة 100% محلياً داخل متصفحك، ما يجعلها مثالية لتغبيش المستندات الخاصة بأمان.',
        },
      ],
    },
    en: {
      name: 'Draw, Erase & Blur Image',
      title: 'Draw & Blur Parts of Image Online Free – Fast Local Processing | Image Solutions',
      description:
        'Draw freehand, erase, or blur/pixelate sensitive faces and details in photos online for free. 100% private local browser processing with instant download.',
      keywords: [
        'blur part of image online',
        'pixelate faces in photo',
        'censor sensitive image area',
        'draw on photo free',
        'image brush and eraser',
      ],
      h1: 'Draw Freehand, Erase & Blur Sensitive Regions in Images',
      intro:
        'Annotate screenshots with smooth brush strokes or securely blur and pixelate faces, license plates, and private numbers directly on your device.',
      steps: [
        'Load your photo or screenshot into the local drawing & blur canvas.',
        'Pick Brush, Eraser, or Blur/Pixelate tool and adjust brush radius and blur strength.',
        'Paint over the areas to annotate or redact, then export your flattened image.',
      ],
      faqs: [
        {
          question: 'Can blurred or pixelated text be reversed after downloading?',
          answer:
            'No. Once exported, the blurred pixels are permanently baked into the output image.',
        },
        {
          question: 'Is it safe to blur ID cards or private screenshots here?',
          answer:
            'Yes, everything runs strictly offline-capable in your browser memory—no file is ever transmitted online.',
        },
        {
          question: 'Can I undo individual brush strokes?',
          answer:
            'Yes, step-by-step Undo/Redo lets you revert or refine strokes anytime before saving.',
        },
      ],
    },
  },

  'image-selection-masks': {
    slug: 'image-selection-masks',
    category: 'images',
    toolId: 'select-mask-image',
    relatedSlugs: ['draw-blur-image', 'crop-image', 'image-filters'],
    ar: {
      name: 'التحديد الموضعي والأقنعة',
      title: 'التحديد الموضعي والأقنعة للصور أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'حدّد مناطق مخصصة في الصورة وطبّق أقنعة شفافة أو تعديلات موضعية أونلاين مجاناً داخل متصفحك بسرعة فائقة وخصوصية كاملة دون برامج معقدة.',
      keywords: [
        'أداة تحديد الصور أونلاين',
        'أقنعة الصور Masks',
        'تحديد حر في الصورة',
        'قص جزء محدد من الصورة',
        'تحرير منطقة محددة بالصورة',
      ],
      h1: 'التحديد الموضعي الحر وتطبيق الأقنعة على الصور',
      intro:
        'ارسم تحديداً مستطيلاً أو حراً (Lasso) لعزل جزء من الصورة أو مسح ما حوله أو تطبيق تأثيرات موضعية داخل القناع بدقة عالية.',
      steps: [
        'افتح صورتك داخل مساحة التحديد والأقنعة.',
        'اختر وضع التحديد (مستطيل، بيضاوي، أو تحديد حر) وحدد العنصر المطلوب.',
        'طبّق القناع لعزل المنطقة أو تعديلها أو عكس التحديد ثم نزّل النتيجة بصيغة PNG شفافة.',
      ],
      faqs: [
        {
          question: 'هل يمكنني عزل عنصر محدد وحفظ الباقي بخلفية شفافة؟',
          answer:
            'نعم، بعد تحديد المنطقة يمكنك تطبيق القناع وإزالة المحيط مع التصدير بصيغة PNG للاحتفاظ بالشفافية.',
        },
        {
          question: 'ما أنواع التحديد المتوفرة في الأداة؟',
          answer:
            'تشمل الأداة التحديد المستطيل، الدائري/البيضاوي، والتحديد الحر باليد لعزل الأشكال غير المنتظمة.',
        },
        {
          question: 'هل أحتاج لتثبيت فوتوشوب لاستخدام الأقنعة البسيطة؟',
          answer:
            'لا، الأداة تمنحك قدرات التحديد والقناع الأساسية مباشرة داخل المتصفح مجاناً.',
        },
      ],
    },
    en: {
      name: 'Image Selection & Masks',
      title: 'Image Selection & Masking Online Free – Fast Local Processing | Image Solutions',
      description:
        'Select regions with lasso or shape tools and apply transparency masks online for free. Fast client-side browser editing with total privacy and no heavy apps.',
      keywords: [
        'image selection tool online',
        'photo mask editor',
        'freehand lasso image cut',
        'transparent mask png',
        'isolate object in photo',
      ],
      h1: 'Precision Selection & Masking Tools for Images Online',
      intro:
        'Isolate subjects using rectangular, elliptical, or freehand lasso selections to mask backgrounds, invert regions, or apply targeted edits locally.',
      steps: [
        'Upload your image into the selection & mask workbench.',
        'Pick Rectangle, Ellipse, or Freehand Lasso and trace the subject region.',
        'Apply or invert the mask and export as transparent PNG.',
      ],
      faqs: [
        {
          question: 'Can I keep a transparent background around my masked selection?',
          answer:
            'Yes, exporting the masked canvas as PNG or WebP preserves full alpha transparency outside your mask.',
        },
        {
          question: 'Which selection shapes are included?',
          answer:
            'You can use freehand lasso paths as well as clean rectangular and elliptical selection masks.',
        },
        {
          question: 'Does masking happen inside my browser?',
          answer:
            'Yes, every pixel mask operation runs locally with zero server upload.',
        },
      ],
    },
  },

  'compress-image': {
    slug: 'compress-image',
    category: 'images',
    toolId: 'compress-image',
    relatedSlugs: ['resize-image', 'image-converter', 'bulk-image-processor'],
    ar: {
      name: 'ضغط الصور وتقليل الحجم',
      title: 'ضغط الصور وتقليل الحجم أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'اضغط الصور وقلّل حجمها بالكيلوبايت بنسبة تصل إلى 80% مع الحفاظ على الوضوح أونلاين مجاناً داخل متصفحك بخصوصية تامة وسرعة فورية.',
      keywords: [
        'ضغط الصور أونلاين',
        'تقليل حجم الصورة',
        'تصغير حجم الصورة بالكيلوبايت',
        'ضغط الصور بدون فقدان الجودة',
        'ضغط صور JPG وPNG وWebP',
      ],
      h1: 'ضغط الصور وتقليل حجم الملف مع الحفاظ على الجودة',
      intro:
        'قلّل مساحة صور JPG وPNG وWebP لتسريع موقعك الإلكتروني أو تسهيل إرسالها عبر البريد والمنصات، مع عرض فوري للحجم قبل وبعد ونسبة التوفير.',
      steps: [
        'اسحب الصورة أو اخترها من جهازك داخل أداة الضغط.',
        'حرّك مؤشر الجودة أو اختر مستوى الضغط المطلوب وشاهد الحجم الجديد لحظياً.',
        'تأكد من وضوح الصورة عبر المقارنة الفورية ثم اضغط تنزيل.',
      ],
      faqs: [
        {
          question: 'كم نسبة تقليل الحجم الممكنة دون تشويه ملحوظ للصورة؟',
          answer:
            'غالباً ما تحقق جودة 75% إلى 85% توفيراً بين 50% و80% من حجم الملف مع بقاء التفاصيل حادة ومناسبة للويب.',
        },
        {
          question: 'هل تحذف الأداة البيانات الوصفية EXIF لتصغير الحجم وحماية الخصوصية؟',
          answer:
            'نعم، إعادة الترميز المحلية تزيل البيانات الوصفية الزائدة وتقلل حجم الملف وتحمي خصوصية موقع التصوير.',
        },
        {
          question: 'هل يمكن ضغط عشرات الصور معاً لتوفير الوقت؟',
          answer:
            'نعم، استخدم أداة المعالجة الجماعية المرتبطة لضغط وتنزيل عدة صور في ملف ZIP واحد.',
        },
      ],
    },
    en: {
      name: 'Compress Image',
      title: 'Compress Image Online Free – Fast Local Processing | Image Solutions',
      description:
        'Compress JPG, PNG, and WebP images up to 80% smaller while preserving visual clarity. Fast local browser compression with full privacy and zero uploads.',
      keywords: [
        'compress image online',
        'reduce photo file size',
        'shrink image kb',
        'lossless photo compressor',
        'optimize web images free',
      ],
      h1: 'Compress Images & Reduce File Size Without Losing Clarity',
      intro:
        'Shrink image byte weight dramatically for faster websites, emails, and forms—complete with live file-size savings metrics and visual before/after inspection.',
      steps: [
        'Drop your JPG, PNG, or WebP photo into the compressor.',
        'Set your desired quality level or target format and inspect the live size reduction.',
        'Verify visual sharpness with the split compare preview and download immediately.',
      ],
      faqs: [
        {
          question: 'What quality setting gives the best balance between size and sharpness?',
          answer:
            'Setting quality between 75% and 85% typically reduces file size by 50%–80% while keeping details crisp.',
        },
        {
          question: 'Does compression strip unnecessary EXIF metadata?',
          answer:
            'Yes, browser re-encoding removes bulky EXIF headers, saving extra kilobytes and protecting camera location privacy.',
        },
        {
          question: 'Can I compress multiple images in bulk?',
          answer:
            'Yes, open the Bulk Image Processor to compress dozens of files at once and export them in one ZIP.',
        },
      ],
    },
  },

  'image-converter': {
    slug: 'image-converter',
    category: 'images',
    toolId: 'convert-image',
    relatedSlugs: ['compress-image', 'resize-image', 'bulk-image-processor'],
    ar: {
      name: 'محول الصور الشامل',
      title: 'محول الصور الشامل أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'حوّل الصور بين JPG وPNG وWebP وAVIF وBMP وGIF وTIFF وICO وSVG أونلاين مجاناً داخل متصفحك بخصوصية كاملة وسرعة فورية دون برامج.',
      keywords: [
        'محول الصور أونلاين',
        'تحويل صيغ الصور',
        'تحويل WebP إلى JPG',
        'تحويل PNG إلى JPG',
        'تحويل الصور مجاناً',
      ],
      h1: 'محول الصور الشامل بين جميع الصيغ الحديثة والتقليدية',
      intro:
        'محرك تحويل محلي متكامل يدعم التحويل الثنائي بين JPG وPNG وWebP وAVIF وGIF المتحركة وBMP وTIFF وICO وSVG مع تحكم كامل بالجودة والخلفية والأبعاد.',
      steps: [
        'ارفع صورة أو عدة صور بأي صيغة مدعومة إلى محول الصور.',
        'اختر صيغة الإخراج المطلوبة واضبط الجودة أو لون الخلفية عند التحويل من شفاف إلى JPG.',
        'اضغط تحويل ثم حمّل كل صورة أو نزّل جميع النتائج في ملف ZIP واحد.',
      ],
      faqs: [
        {
          question: 'ما الصيغ التي يدعمها محول الصور الشامل؟',
          answer:
            'يدعم المحول JPG وPNG وWebP وAVIF وGIF وBMP وTIFF وICO وSVG مع فك وتحليل آمن لملفات المتصفح.',
        },
        {
          question: 'ماذا يحدث للخلفية الشفافة عند تحويل PNG إلى JPG؟',
          answer:
            'يمكنك اختيار لون الخلفية البديل (مثل الأبيض أو الأسود) قبل التحويل لتظهر الصورة بشكل أنيق بدون مناطق سوداء.',
        },
        {
          question: 'هل يدعم المحول تحويل صور متعددة في نفس الوقت؟',
          answer:
            'نعم، يمكنك إضافة قائمة من الصور وتحويلها دفعة واحدة وتنزيلها كأرشيف ZIP مضغوط.',
        },
      ],
    },
    en: {
      name: 'Universal Image Converter',
      title: 'Image Converter Online Free – Fast Local Processing | Image Solutions',
      description:
        'Convert images between JPG, PNG, WebP, AVIF, BMP, TIFF, GIF, ICO, and SVG online for free. Private client-side conversion with zero uploads or software.',
      keywords: [
        'image converter online',
        'convert photo format free',
        'webp to jpg converter',
        'png to webp tool',
        'universal image format converter',
      ],
      h1: 'Universal Image Format Converter (JPG, PNG, WebP, AVIF, ICO & More)',
      intro:
        'Convert single photos or multi-file queues across modern and legacy formats locally in your browser—supporting transparency fallbacks, ICO favicon bundles, and animated frame extraction.',
      steps: [
        'Drop one or more images of any supported format into the converter queue.',
        'Select your target output format, quality level, and background fallback color if needed.',
        'Download converted files individually or package the whole batch into a ZIP archive.',
      ],
      faqs: [
        {
          question: 'Which image formats are supported for input and export?',
          answer:
            'You can convert across JPG, PNG, WebP, AVIF, GIF, BMP, TIFF, ICO, and sanitized SVG directly inside your browser.',
        },
        {
          question: 'How is transparency handled when converting PNG or WebP to JPG?',
          answer:
            'You can pick a custom matte background color (defaulting to crisp white) so transparent regions render cleanly in JPG.',
        },
        {
          question: 'Can I convert multiple photos in one session?',
          answer:
            'Yes, drop multiple images into the queue and export all converted files in one convenient ZIP archive.',
        },
      ],
    },
  },

  // 5 Image Converter Sub-Routes
  'webp-to-jpg': {
    slug: 'webp-to-jpg',
    category: 'images',
    toolId: 'convert-image',
    isSubRoute: true,
    parentSlug: 'image-converter',
    workbenchPreset: { sourceFormatHint: 'WEBP', targetFormat: 'jpg' },
    relatedSlugs: ['jpg-to-webp', 'png-to-jpg', 'avif-to-jpg'],
    ar: {
      name: 'تحويل WebP إلى JPG',
      title: 'تحويل WebP إلى JPG أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'حوّل صور WebP إلى JPG عالية التوافق أونلاين مجاناً بضغطة زر داخل متصفحك بخصوصية تامة وسرعة فورية دون الحاجة لبرامج أو رفع ملفات.',
      keywords: [
        'تحويل WebP إلى JPG',
        'تحويل صور ويب بي إلى جي بي جي',
        'WebP to JPG أونلاين',
        'فتح صور WebP كـ JPG',
        'تحويل WebP مجاناً',
      ],
      h1: 'تحويل صور WebP إلى JPG أونلاين بسرعة وجودة عالية',
      intro:
        'حوّل ملفات WebP التي لا تفتح في بعض البرامج القديمة إلى صيغة JPG القياسية المدعومة في كل الأجهزة مع ضبط الجودة ولون الخلفية محلياً.',
      steps: [
        'ارفع صورة WebP أو مجموعة صور WebP إلى مساحة التحويل.',
        'تحقق من اختيار صيغة JPG واضبط مؤشر الجودة ولون الخلفية للصور الشفافة.',
        'اضغط تحويل وحمّل صور JPG الجاهزة فوراً أو في حزمة ZIP.',
      ],
      faqs: [
        {
          question: 'لماذا أحتاج تحويل WebP إلى JPG؟',
          answer:
            'رغم كفاءة WebP للويب، لا تزال بعض البرامج المكتبية وتطبيقات الطباعة تطلب صيغة JPG القياسية.',
        },
        {
          question: 'هل يفقد التحويل من WebP إلى JPG وضوح الصورة؟',
          answer:
            'عند ضبط جودة JPG بين 88% و95% تحصل على صورة مطابقة بصرياً للأصل مع توافق شامل.',
        },
        {
          question: 'هل يدعم المحول صور WebP المتحركة؟',
          answer:
            'نعم، يمكنك اختيار أي إطار أو استخراج الإطارات بوضوح تام قبل التصدير.',
        },
      ],
    },
    en: {
      name: 'WebP to JPG Converter',
      title: 'WebP to JPG Converter Online Free – Fast Local Processing | Image Solutions',
      description:
        'Convert WebP images to universally compatible JPG online for free. Fast local browser processing with custom quality, zero uploads, and no software needed.',
      keywords: [
        'webp to jpg',
        'convert webp to jpeg',
        'webp converter free',
        'save webp as jpg',
        'batch webp to jpg',
      ],
      h1: 'Convert WebP to JPG Online with High Visual Fidelity',
      intro:
        'Turn modern WebP downloads into universally supported JPG files instantly in your browser—complete with custom quality control and matte background selection.',
      steps: [
        'Drop one or more .webp images into the pre-configured converter.',
        'JPG output is already selected—fine-tune quality or background fill if transparent.',
        'Download your clean JPG files individually or as a single ZIP bundle.',
      ],
      faqs: [
        {
          question: 'Why convert WebP files to JPG?',
          answer:
            'Many legacy photo viewers, desktop editors, and upload forms still require standard JPG instead of WebP.',
        },
        {
          question: 'Will converting WebP to JPG blur my photo?',
          answer:
            'Keeping quality around 88%–95% preserves sharp edges and accurate color reproduction.',
        },
        {
          question: 'Is there a file limit or server upload involved?',
          answer:
            'All decoding and JPG encoding run locally inside your browser with complete file privacy.',
        },
      ],
    },
  },

  'jpg-to-webp': {
    slug: 'jpg-to-webp',
    category: 'images',
    toolId: 'convert-image',
    isSubRoute: true,
    parentSlug: 'image-converter',
    workbenchPreset: { sourceFormatHint: 'JPG', targetFormat: 'webp' },
    relatedSlugs: ['webp-to-jpg', 'compress-image', 'jpg-to-png'],
    ar: {
      name: 'تحويل JPG إلى WebP',
      title: 'تحويل JPG إلى WebP أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'حوّل صور JPG إلى صيغة WebP الخفيفة لتسريع موقعك وتقليل حجم الصور بنسبة كبيرة أونلاين مجاناً داخل المتصفح بخصوصية تامة وسرعة فورية.',
      keywords: [
        'تحويل JPG إلى WebP',
        'تحويل الصور للويب WebP',
        'JPG to WebP أونلاين',
        'ضغط JPG إلى WebP',
        'تحسين صور المواقع WebP',
      ],
      h1: 'تحويل JPG إلى WebP لتسريع المواقع وتقليل الحجم',
      intro:
        'قلّل وزن صور JPG بنسبة 25% إلى 40% إضافية عبر تحويلها إلى صيغة WebP الحديثة المفضلة لمحركات البحث وسرعة الصفحات.',
      steps: [
        'اختر صور JPG أو اسحبها إلى أداة التحويل.',
        'أبقِ خيار WebP مفعلاً واضبط مؤشر الجودة للحصول على أفضل توازن.',
        'نزّل ملفات WebP المحسّنة فوراً لاستخدامها في موقعك أو متجرك.',
      ],
      faqs: [
        {
          question: 'كم يوفّر تحويل JPG إلى WebP من حجم الصورة؟',
          answer:
            'عادة ما يكون ملف WebP أصغر بنسبة 25% إلى 40% مقارنة بملف JPG بنفس مستوى الوضوح البصري.',
        },
        {
          question: 'هل يفيد التحويل إلى WebP تحسين السيو Core Web Vitals؟',
          answer:
            'نعم، الصور الأخف تسرّع تحميل الصفحة وتحسن مؤشر LCP في تقييم محركات البحث.',
        },
        {
          question: 'هل يمكنني تحويل عدة صور JPG إلى WebP معاً؟',
          answer:
            'نعم، أضف عدة صور في القائمة وحمّلها كلها دفعة واحدة في ملف ZIP.',
        },
      ],
    },
    en: {
      name: 'JPG to WebP Converter',
      title: 'JPG to WebP Converter Online Free – Fast Local Processing | Image Solutions',
      description:
        'Convert JPG photos to lightweight WebP online for free to boost site speed and SEO. Private local browser conversion with instant preview and no installs.',
      keywords: [
        'jpg to webp',
        'convert jpeg to webp',
        'optimize jpg for web',
        'webp image converter',
        'smaller webp photos free',
      ],
      h1: 'Convert JPG to WebP Online for Faster Websites & Better SEO',
      intro:
        'Shrink heavy JPG images into next-gen WebP files inside your browser—cutting payload weight by up to 40% while keeping crisp visual quality.',
      steps: [
        'Add one or more JPG/JPEG images into the workspace queue.',
        'Keep WebP selected as the output format and adjust your preferred compression quality.',
        'Export lightweight WebP images individually or in a single ZIP archive.',
      ],
      faqs: [
        {
          question: 'How much smaller are WebP files compared to JPG?',
          answer:
            'WebP typically delivers 25%–40% smaller file sizes than equivalent-quality JPG images.',
        },
        {
          question: 'Does converting to WebP help website Core Web Vitals?',
          answer:
            'Yes, lighter WebP images improve Largest Contentful Paint (LCP) and overall page speed.',
        },
        {
          question: 'Are my JPG photos uploaded anywhere during conversion?',
          answer:
            'No, conversion runs locally in your browser so files stay private on your device.',
        },
      ],
    },
  },

  'png-to-jpg': {
    slug: 'png-to-jpg',
    category: 'images',
    toolId: 'convert-image',
    isSubRoute: true,
    parentSlug: 'image-converter',
    workbenchPreset: { sourceFormatHint: 'PNG', targetFormat: 'jpg' },
    relatedSlugs: ['jpg-to-png', 'compress-image', 'webp-to-jpg'],
    ar: {
      name: 'تحويل PNG إلى JPG',
      title: 'تحويل PNG إلى JPG أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'حوّل صور PNG الكبيرة إلى JPG خفيفة وسريعة مع اختيار لون الخلفية أونلاين مجاناً داخل متصفحك بخصوصية تامة وسرعة فورية دون برامج.',
      keywords: [
        'تحويل PNG إلى JPG',
        'تصغير حجم PNG بتحويله لـ JPG',
        'PNG to JPG أونلاين',
        'استبدال خلفية PNG بلون أبيض',
        'محول PNG إلى JPEG مجاناً',
      ],
      h1: 'تحويل PNG إلى JPG لتقليل الحجم وملء الخلفية الشفافة',
      intro:
        'حوّل ملفات PNG الثقيلة إلى صيغة JPG خفيفة مناسبة للمواقع والنماذج الإلكترونية، مع تحكم كامل بلون الخلفية البديل للصور الشفافة.',
      steps: [
        'ارفع ملف أو ملفات PNG إلى المحول المحلي.',
        'اختر لون الخلفية المناسب (أبيض افتراضياً) واضبط جودة JPG المطلوبة.',
        'عاين النتيجة وحمّل صورة JPG الجديدة فوراً.',
      ],
      faqs: [
        {
          question: 'ماذا يحدث للخلفية الشفافة عند تحويل PNG إلى JPG؟',
          answer:
            'لأن JPG لا يدعم الشفافية، يملأ المحول المناطق الشفافة باللون الذي تختاره كالأبيض أو أي لون مخصص.',
        },
        {
          question: 'هل يقلل تحويل PNG إلى JPG من حجم الملف؟',
          answer:
            'نعم، غالباً ما ينخفض حجم الصور الفوتوغرافية واللقطات المحفوظة كـ PNG بنسبة تتجاوز 70% عند تحويلها إلى JPG.',
        },
        {
          question: 'هل تتم المعالجة بأمان دون رفع الصور؟',
          answer:
            'نعم، تعمل الأداة بالكامل داخل متصفحك دون إرسال الملفات لأي خادم.',
        },
      ],
    },
    en: {
      name: 'PNG to JPG Converter',
      title: 'PNG to JPG Converter Online Free – Fast Local Processing | Image Solutions',
      description:
        'Convert heavy PNG files to lightweight JPG online for free with custom background fill. Instant browser-based conversion with full privacy and zero installs.',
      keywords: [
        'png to jpg',
        'convert png to jpeg',
        'reduce png size to jpg',
        'png transparent to white jpg',
        'free png to jpg converter',
      ],
      h1: 'Convert PNG to JPG Online with Custom Background Fill',
      intro:
        'Turn bulky PNG screenshots or graphics into fast-loading JPG files locally—complete with selectable matte fill color for transparent areas.',
      steps: [
        'Drop your PNG image(s) into the pre-set converter.',
        'Pick a matte background color for transparent pixels and tune JPG quality.',
        'Preview the converted output and download your compact JPG file.',
      ],
      faqs: [
        {
          question: 'How are transparent PNG backgrounds handled in JPG?',
          answer:
            'Because JPG has no alpha channel, our converter fills transparent areas cleanly with your chosen background color (white by default).',
        },
        {
          question: 'Will converting PNG to JPG make the file much smaller?',
          answer:
            'Yes, screenshots and photo-rich PNGs often shrink by 60%–85% when saved as quality JPGs.',
        },
        {
          question: 'Is this PNG to JPG converter completely private?',
          answer:
            'Yes, all Canvas rendering happens locally inside your browser without uploading files.',
        },
      ],
    },
  },

  'jpg-to-png': {
    slug: 'jpg-to-png',
    category: 'images',
    toolId: 'convert-image',
    isSubRoute: true,
    parentSlug: 'image-converter',
    workbenchPreset: { sourceFormatHint: 'JPG', targetFormat: 'png' },
    relatedSlugs: ['png-to-jpg', 'image-selection-masks', 'image-converter'],
    ar: {
      name: 'تحويل JPG إلى PNG',
      title: 'تحويل JPG إلى PNG أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'حوّل صور JPG إلى PNG غير فاقدة للجودة أونلاين مجاناً داخل متصفحك بخصوصية كاملة وسرعة فورية دون برامج أو قيود تحميل.',
      keywords: [
        'تحويل JPG إلى PNG',
        'تحويل JPEG إلى PNG',
        'JPG to PNG أونلاين',
        'حفظ الصورة بصيغة PNG',
        'محول JPG إلى PNG مجاناً',
      ],
      h1: 'تحويل JPG إلى PNG أونلاين بجودة غير مضغوطة',
      intro:
        'حوّل ملفات JPG إلى صيغة PNG القياسية غير الفاقدة للتفاصيل لتسهيل استخدامها في مشاريع التصميم والطباعة والشعارات.',
      steps: [
        'أضف صور JPG إلى مساحة التحويل المجهزة مسبقاً لصيغة PNG.',
        'تحقق من الأبعاد أو عدّل العرض والارتفاع إذا رغبت قبل التحويل.',
        'اضغط تحويل وحمّل ملف PNG النقي مباشرة إلى جهازك.',
      ],
      faqs: [
        {
          question: 'ما الفائدة من تحويل JPG إلى PNG؟',
          answer:
            'صيغة PNG تحفظ الصورة بضغط غير فاقد للجودة وتطلبها بعض منصات التصميم والطباعة ومحررات الشفافية.',
        },
        {
          question: 'هل تصبح خلفية JPG شفافة تلقائياً بعد التحويل إلى PNG؟',
          answer:
            'التحويل يغير الصيغة إلى PNG، وإذا أردت تفريغ الخلفية أو جزء من الصورة يمكنك استخدام أداة التحديد والأقنعة.',
        },
        {
          question: 'هل يتم تحويل الصور محلياً في المتصفح؟',
          answer:
            'نعم، يتم التحويل فوراً داخل متصفحك دون رفع ملفاتك إلى الخادم.',
        },
      ],
    },
    en: {
      name: 'JPG to PNG Converter',
      title: 'JPG to PNG Converter Online Free – Fast Local Processing | Image Solutions',
      description:
        'Convert JPG images to lossless PNG format online for free. Fast local browser processing with total privacy, instant download, and no software required.',
      keywords: [
        'jpg to png',
        'convert jpeg to png',
        'save jpg as png',
        'lossless png converter',
        'free jpg to png online',
      ],
      h1: 'Convert JPG to Lossless PNG Format Online',
      intro:
        'Convert standard JPG photographs into crisp, lossless PNG files ready for design workflows, editing pipelines, and lossless archiving.',
      steps: [
        'Upload your JPG or JPEG images into the workspace.',
        'Confirm PNG as the target format and optionally customize output dimensions.',
        'Download the generated PNG files immediately.',
      ],
      faqs: [
        {
          question: 'Why convert JPG to PNG?',
          answer:
            'PNG uses lossless compression so subsequent edits won’t introduce new compression artifacts, and many design workflows require PNG input.',
        },
        {
          question: 'Does converting JPG to PNG automatically remove the background?',
          answer:
            'Converting sets the format to lossless PNG; to mask out parts of the background, use our Selection & Mask tool.',
        },
        {
          question: 'Are my files uploaded during JPG to PNG conversion?',
          answer:
            'No, conversion runs strictly inside your browser with complete privacy.',
        },
      ],
    },
  },

  'avif-to-jpg': {
    slug: 'avif-to-jpg',
    category: 'images',
    toolId: 'convert-image',
    isSubRoute: true,
    parentSlug: 'image-converter',
    workbenchPreset: { sourceFormatHint: 'AVIF', targetFormat: 'jpg' },
    relatedSlugs: ['webp-to-jpg', 'png-to-jpg', 'image-converter'],
    ar: {
      name: 'تحويل AVIF إلى JPG',
      title: 'تحويل AVIF إلى JPG أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'حوّل صور AVIF الحديثة إلى JPG متوافقة مع جميع الأجهزة والبرامج أونلاين مجاناً داخل متصفحك بخصوصية تامة وسرعة فورية دون برامج.',
      keywords: [
        'تحويل AVIF إلى JPG',
        'فتح صور AVIF',
        'AVIF to JPG أونلاين',
        'تحويل صيغة AVIF مجاناً',
        'تغيير AVIF إلى JPEG',
      ],
      h1: 'تحويل صور AVIF إلى JPG متوافقة مع كل الأجهزة',
      intro:
        'افتح وحوّل صور AVIF عالية الضغط إلى ملفات JPG مدعومة في كافة الهواتف والحواسيب وبرامج التحرير عبر فك تشفير محلي داخل المتصفح.',
      steps: [
        'اسحب ملف AVIF أو اختره من جهازك في مساحة التحويل.',
        'اترك صيغة JPG محددة واضبط مستوى الجودة ولون الخلفية إن لزم.',
        'اضغط تحويل وحمّل صورة JPG المتوافقة فوراً.',
      ],
      faqs: [
        {
          question: 'لماذا لا تفتح صور AVIF في بعض البرامج القديمة؟',
          answer:
            'صيغة AVIF حديثة جداً ولا تدعمها بعض أنظمة التشغيل أو برامج التصميم القديمة، لذا يحل تحويلها إلى JPG المشكلة فوراً.',
        },
        {
          question: 'هل يعمل تحويل AVIF إلى JPG داخل المتصفح دون رفع الملف؟',
          answer:
            'نعم، يفك المتصفح الحديث ترميز AVIF محلياً ويصدره كملف JPG مباشرة دون مغادرة جهازك.',
        },
        {
          question: 'هل يدعم المحول تحويل ملفات AVIF الشفافة؟',
          answer:
            'نعم، مع إمكانية اختيار لون الخلفية البديل قبل حفظ الصورة بصيغة JPG.',
        },
      ],
    },
    en: {
      name: 'AVIF to JPG Converter',
      title: 'AVIF to JPG Converter Online Free – Fast Local Processing | Image Solutions',
      description:
        'Convert modern AVIF images to universally supported JPG online for free. Fast local browser decoding with total privacy and no external uploads or software.',
      keywords: [
        'avif to jpg',
        'convert avif to jpeg',
        'open avif image',
        'avif converter free',
        'avif to jpg online',
      ],
      h1: 'Convert AVIF Images to Universally Compatible JPG Online',
      intro:
        'Decode ultra-modern AVIF pictures locally in your browser and save them as standard JPG files compatible with every viewer, printer, and editor.',
      steps: [
        'Drop your .avif file(s) into the pre-configured converter.',
        'Keep JPG selected, adjust quality, and pick a background color if the AVIF has alpha.',
        'Click convert and download your compatible JPG image right away.',
      ],
      faqs: [
        {
          question: 'Why convert AVIF to JPG?',
          answer:
            'While AVIF offers high compression on modern browsers, many desktop apps, CMS platforms, and print services still require JPG.',
        },
        {
          question: 'Is AVIF decoding performed locally without server uploads?',
          answer:
            'Yes, your browser decodes AVIF locally and writes the JPG output privately on your device.',
        },
        {
          question: 'Can I convert multiple AVIF photos together?',
          answer:
            'Yes, add multiple AVIF files to the queue and download them all in one ZIP archive.',
        },
      ],
    },
  },

  'bulk-image-processor': {
    slug: 'bulk-image-processor',
    category: 'images',
    toolId: 'batch-images',
    relatedSlugs: ['compress-image', 'resize-image', 'image-converter'],
    ar: {
      name: 'المعالجة الجماعية للصور',
      title: 'المعالجة الجماعية للصور أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'عالج عشرات الصور دفعة واحدة: تغيير الأبعاد، الضغط، التحويل، وإعادة التسمية أونلاين مجاناً داخل متصفحك بخصوصية تامة وتنزيل ZIP واحد.',
      keywords: [
        'معالجة الصور دفعة واحدة',
        'تعديل مجموعة صور أونلاين',
        'تغيير حجم عدة صور معاً',
        'ضغط صور متعددة ZIP',
        'تحويل صور جماعي مجاناً',
      ],
      h1: 'المعالجة الجماعية لعشرات الصور في خطوة واحدة',
      intro:
        'وفّر ساعات من العمل اليدوي عبر تطبيق قواعد موحدة لتغيير الحجم والضغط وتحويل الصيغة والعلامة المائية وإعادة التسمية على طابور كامل من الصور مع تنزيل ZIP فوري.',
      steps: [
        'اسحب مجموعة صور دفعة واحدة إلى طابور المعالجة الجماعية.',
        'حدّد القواعد الموحدة: الأبعاد الجديدة، صيغة التصدير، الجودة، العلامة المائية، ونمط التسمية.',
        'شغّل المعالجة المحلية وحمّل جميع الصور الجاهزة داخل ملف ZIP واحد.',
      ],
      faqs: [
        {
          question: 'كم صورة يمكنني معالجتها في الدفعة الواحدة؟',
          answer:
            'يمكنك إضافة عشرات الصور المتنوعة ومعالجتها بالتتابع داخل ذاكرة المتصفح مع مؤشر تقدم حي لكل صورة.',
        },
        {
          question: 'هل تحافظ المعالجة الجماعية على نسبة أبعاد كل صورة بشكل مستقل؟',
          answer:
            'نعم، يمكنك تحديد أقصى عرض أو ارتفاع ليتم تحجيم كل صورة بما يتناسب مع أبعادها الأصلية دون مطّ.',
        },
        {
          question: 'كيف يتم تنزيل الصور بعد انتهاء المعالجة الجماعية؟',
          answer:
            'تُجمع كافة الصور الناتجة تلقائياً في ملف ZIP منظم يمكنك تنزيله بضغطة واحدة.',
        },
      ],
    },
    en: {
      name: 'Bulk Image Processor',
      title: 'Bulk Image Processor Online Free – Fast Local Processing | Image Solutions',
      description:
        'Resize, compress, convert, watermark, and rename dozens of images at once online for free. Fast local browser batch queue with one-click ZIP download.',
      keywords: [
        'bulk image processor',
        'batch resize images',
        'compress multiple photos',
        'batch convert images zip',
        'mass photo editor free',
      ],
      h1: 'Bulk Process, Resize & Convert Dozens of Images at Once',
      intro:
        'Apply consistent dimensions, format conversion, compression quality, watermarks, and filename prefixes across an entire folder of photos locally—then export one ZIP.',
      steps: [
        'Drop multiple photos into the local batch processing queue.',
        'Configure unified rules for width/height, output format, quality, watermark, and naming.',
        'Run the queue and download all processed images packaged in a single ZIP archive.',
      ],
      faqs: [
        {
          question: 'Does bulk resizing preserve each image’s own aspect ratio?',
          answer:
            'Yes, max-width or fit-box rules keep every image proportional without stretching portrait or landscape shots.',
        },
        {
          question: 'How are the processed batch images downloaded?',
          answer:
            'All converted files are bundled automatically into a clean ZIP archive for a single download.',
        },
        {
          question: 'Are bulk photos sent to any external server?',
          answer:
            'No, the entire batch pipeline runs inside your browser with real-time per-item progress.',
        },
      ],
    },
  },

  'ai-image-generator': {
    slug: 'ai-image-generator',
    category: 'images',
    toolId: 'ai-image-generator',
    relatedSlugs: ['design-studio', 'resize-image', 'image-filters'],
    ar: {
      name: 'توليد الصور بالذكاء الاصطناعي',
      title: 'توليد الصور بالذكاء الاصطناعي أونلاين – دقة 1K و2K و4K | حلول الصور',
      description:
        'حوّل أفكارك النصية إلى صور فائقة الدقة حتى 4K بالذكاء الاصطناعي بنسب أبعاد مرنة ومعالجة آمنة عبر الخادم دون حفظ بياناتك أو تثبيت برامج.',
      keywords: [
        'توليد الصور بالذكاء الاصطناعي',
        'تحويل النص إلى صورة',
        'إنشاء صور 4K بالذكاء الاصطناعي',
        'رسم بالذكاء الاصطناعي أونلاين',
        'مولد صور احترافي',
      ],
      h1: 'توليد الصور بالذكاء الاصطناعي بدقة تصل إلى 4K',
      intro:
        'اكتب وصفاً نصياً بالعربية أو الإنجليزية واختر دقة الإخراج (1K أو 2K أو 4K) ونسبة الأبعاد المطلوبة للحصول على صور إبداعية جاهزة للتحرير أو النشر.',
      steps: [
        'اكتب وصفاً دقيقاً للمشهد والأسلوب والإضاءة المطلوبة في مربع النص.',
        'حدد دقة الصورة (1K أو 2K أو 4K) ونسبة الأبعاد (1:1، 16:9، 9:16، 4:3، 3:4).',
        'اضغط توليد لمعاينة الصورة ثم نزّلها أو انقلها مباشرة لمحرر الصور لتعديلها.',
      ],
      faqs: [
        {
          question: 'ما الدقات ونسب الأبعاد المدعومة في مولد الصور؟',
          answer:
            'يدعم المولد دقات 1K و2K و4K مع نسب أبعاد جاهزة تشمل المربع 1:1 والأفقي 16:9 والعمودي 9:16 و4:3 و3:4.',
        },
        {
          question: 'هل يحتفظ الخادم بالصور أو الأوصاف التي أكتبها؟',
          answer:
            'تُنفذ طلبات التوليد عبر خادم معزول بدون تخزين دائم للمحتوى (store: false)، وتعود الصورة مباشرة إلى متصفحك.',
        },
        {
          question: 'هل يمكنني قص الصورة المولدة أو إضافة نص فوقها بعد إنشائها؟',
          answer:
            'نعم، بعد التوليد يمكنك إرسال الصورة فوراً إلى استوديو التصميم أو أداة القص والكتابة على الصور.',
        },
      ],
    },
    en: {
      name: 'AI Image Generator',
      title: 'AI Image Generator 1K/2K/4K Online – Fast Processing | Image Solutions',
      description:
        'Turn text prompts into crisp 1K, 2K, and 4K AI visuals with flexible aspect ratios. Stateless server processing with zero permanent storage and instant download.',
      keywords: [
        'ai image generator',
        'text to image 4k',
        'generate ai pictures online',
        'prompt to art studio',
        '4k ai visual creator',
      ],
      h1: 'AI Image Generator up to 4K Resolution from Text Prompts',
      intro:
        'Describe your scene in Arabic or English, select 1K, 2K, or 4K output resolution and your preferred aspect ratio, and bring generated visuals straight into our local editor.',
      steps: [
        'Write a clear prompt describing the subject, mood, lighting, and visual style.',
        'Pick output resolution (1K, 2K, or 4K) and aspect ratio (1:1, 16:9, 9:16, 4:3, 3:4).',
        'Generate your image, download it cleanly, or send it to the local editor for finishing.',
      ],
      faqs: [
        {
          question: 'Which resolutions and aspect ratios can I generate?',
          answer:
            'You can choose 1K, 2K, or 4K output paired with 1:1, 16:9, 9:16, 4:3, or 3:4 aspect ratios.',
        },
        {
          question: 'Are generated prompts or images permanently stored on the server?',
          answer:
            'No, generation calls run statelessly (store: false) and return the result directly to your browser session.',
        },
        {
          question: 'Can I edit or add text to generated AI images afterward?',
          answer:
            'Yes, you can open any generated result straight inside our local Resize, Crop, Text, or Design Studio tools.',
        },
      ],
    },
  },

  'design-studio': {
    slug: 'design-studio',
    category: 'images',
    toolId: 'design-studio',
    relatedSlugs: ['photo-collage-maker', 'add-text-to-image', 'image-frames-borders'],
    ar: {
      name: 'استوديو التصميم والقوالب والخلفيات',
      title: 'استوديو التصميم والقوالب أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'صمّم منشورات السوشيال ميديا والبنرات بقوالب جاهزة وطبقات نصية وخلفيات أونلاين مجاناً داخل متصفحك بخصوصية تامة وسرعة فورية دون برامج.',
      keywords: [
        'استوديو تصميم الصور أونلاين',
        'قوالب تصميم سوشيال ميديا',
        'تصميم بنرات وإعلانات مجاناً',
        'محرر طبقات التصميم',
        'تصميم خلفيات ومنشورات',
      ],
      h1: 'استوديو التصميم والقوالب والخلفيات متعددة الطبقات',
      intro:
        'مساحة تصميم متكاملة لإنشاء بطاقات ومنشورات احترافية باستخدام قوالب جاهزة وخلفيات متدرجة وأشكال هندسية وطبقات صور ونصوص قابلة للسحب والترتيب.',
      steps: [
        'اختر مقاس التصميم أو القالب الجاهز (منشور مربع، قصة، غلاف، أو مقاس مخصص).',
        'أضف صورك ونصوصك العربية أو الإنجليزية والأشكال ورتّب الطبقات مع خطوط المحاذاة الذكية.',
        'احفظ مشروعك للتعديل لاحقاً أو صدّر التصميم النهائي بصيغة PNG أو JPG أو PDF.',
      ],
      faqs: [
        {
          question: 'هل يتضمن الاستوديو خطوط محاذاة ذكية لترتيب العناصر؟',
          answer:
            'نعم، تظهر خطوط إرشادية تلقائية لمحاذاة النصوص والصور إلى المنتصف أو الحواف بدقة.',
        },
        {
          question: 'هل يمكنني حفظ التصميم والعودة لتعديله لاحقاً؟',
          answer:
            'نعم، يمكنك حفظ ملف المشروع محلياً بصيغة .madyproject وإعادة فتحه بكل طبقاته في أي وقت.',
        },
        {
          question: 'هل يدعم الاستوديو الخطوط العربية والألوان المتدرجة للخلفيات؟',
          answer:
            'نعم، يضم باقة خطوط عربية وإنجليزية متكاملة وخلفيات صلبة ومتدرجة جاهزة.',
        },
      ],
    },
    en: {
      name: 'Design Studio & Templates',
      title: 'Online Design Studio & Templates Free – Fast Local Processing | Image Solutions',
      description:
        'Create social posts, banners, and graphics with layered templates and backgrounds online for free. Fast local browser studio with project saves and zero uploads.',
      keywords: [
        'online design studio free',
        'social media template editor',
        'layered graphic design tool',
        'banner maker online',
        'custom background designer',
      ],
      h1: 'Layered Design Studio, Templates & Custom Backgrounds Online',
      intro:
        'Build polished social graphics, promos, and layouts using multi-layer canvases, smart alignment guides, gradient backgrounds, and reusable project files.',
      steps: [
        'Choose a social canvas preset or start from a curated layout template.',
        'Layer images, Arabic/English typography, and shapes with magnetic snap-to-center guides.',
        'Export crisp PNG, JPG, or PDF designs—or save a .madyproject file to continue editing later.',
      ],
      faqs: [
        {
          question: 'Does the Design Studio offer smart snapping and alignment guides?',
          answer:
            'Yes, automatic snap guides align layers accurately to canvas centers and neighboring element edges.',
        },
        {
          question: 'Can I save my layered design and reopen it later?',
          answer:
            'Yes, save your workspace locally as a .madyproject file to keep all layers and typography editable.',
        },
        {
          question: 'Do my design assets leave my computer?',
          answer:
            'Never. Every template, layer, and export runs 100% client-side inside your browser.',
        },
      ],
    },
  },

  'photo-collage-maker': {
    slug: 'photo-collage-maker',
    category: 'images',
    toolId: 'collage-maker',
    relatedSlugs: ['design-studio', 'image-frames-borders', 'crop-image'],
    ar: {
      name: 'صانع الكولاج وتجميع الصور',
      title: 'صانع الكولاج وتجميع الصور أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'ادمج عدة صور في إطار كولاج منسّق مع شبكات جاهزة وتحكم بالهوامش والزوايا أونلاين مجاناً داخل متصفحك بخصوصية تامة وسرعة فورية.',
      keywords: [
        'صانع الكولاج أونلاين',
        'تجميع الصور في صورة واحدة',
        'دمج عدة صور في إطار',
        'شبكات صور مجانية',
        'عمل كولاج للصور',
      ],
      h1: 'صانع الكولاج وتجميع الصور في شبكات أنيقة',
      intro:
        'رتّب من صورتين إلى عدة صور في شبكة كولاج احترافية مع حرية تبديل المواضع، وضبط المسافات الفاصلة، وتدوير الزوايا، واختيار لون الخلفية.',
      steps: [
        'اختر تخطيط الشبكة المناسب لعدد صورك ثم أضف الصور إلى الخانات.',
        'عدّل المسافة بين الصور وانحناء الزوايا ولون الخلفية أو بدّل موضع أي صورة بالسحب.',
        'نزّل الكولاج المجمع بدقة عالية أو افتحه في استوديو التصميم لإضافة نصوص.',
      ],
      faqs: [
        {
          question: 'هل يمكنني تغيير موضع صورة أو تكبيرها داخل خانتها في الكولاج؟',
          answer:
            'نعم، يمكنك سحب الصور لتبديل مواقعها وضبط المحاذاة داخل كل خانة من الشبكة.',
        },
        {
          question: 'هل أستطيع التحكم في سُمك الفواصل ولون خلفية الكولاج؟',
          answer:
            'نعم، تتوفر منزلقات لضبط المسافة الفاصلة (Spacing) وانحناء الزوايا واختيار أي لون للخلفية.',
        },
        {
          question: 'ما هي صيغ التنزيل المتوفرة لصورة الكولاج؟',
          answer:
            'يمكنك حفظ الكولاج النهائي بصيغ PNG أو JPG أو WebP أو PDF جاهز للطباعة والمشاركة.',
        },
      ],
    },
    en: {
      name: 'Photo Collage Maker',
      title: 'Photo Collage Maker Online Free – Fast Local Processing | Image Solutions',
      description:
        'Combine multiple photos into customizable grid collages online for free. Adjust spacing, rounded corners, and backgrounds locally in your browser with privacy.',
      keywords: [
        'photo collage maker online',
        'combine pictures into grid',
        'merge photos free',
        'picture grid creator',
        'collage generator no watermark',
      ],
      h1: 'Create Clean Photo Collages & Multi-Image Grids Online',
      intro:
        'Arrange multiple snapshots into balanced grid layouts with adjustable gutter spacing, corner radius, background colors, and effortless drag-to-swap cells.',
      steps: [
        'Select a grid layout matching your photo count and drop your images into cells.',
        'Customize gutter spacing, corner rounding, and background color—or swap cells freely.',
        'Download your high-resolution collage or send it to Design Studio for captions.',
      ],
      faqs: [
        {
          question: 'Can I adjust spacing and rounded corners between collage photos?',
          answer:
            'Yes, dedicated sliders control frame padding, inner spacing, and corner rounding in real time.',
        },
        {
          question: 'Can I swap photos between cells after uploading?',
          answer:
            'Yes, you can reorder or replace individual cells anytime without rebuilding the whole collage.',
        },
        {
          question: 'Are collage exports watermark-free?',
          answer:
            'Always. Every collage renders locally in your browser and exports 100% clean.',
        },
      ],
    },
  },
};

export const SEO_TOOLS_LIST: SeoToolConfigEntry[] = Object.values(SEO_TOOLS_CONFIG);

export const SEO_PRIMARY_TOOLS_LIST: SeoToolConfigEntry[] = SEO_TOOLS_LIST.filter(
  (entry) => !entry.isSubRoute
);

export function getSeoToolBySlug(slug: string): SeoToolConfigEntry | undefined {
  return SEO_TOOLS_CONFIG[slug];
}

export function getSeoToolByToolId(toolId: string): SeoToolConfigEntry | undefined {
  return SEO_PRIMARY_TOOLS_LIST.find((entry) => entry.toolId === toolId);
}

export function getToolSeoHref(
  tool: Pick<ToolDefinition, 'id' | 'section' | 'slug'>,
  langPrefix?: Language
): string {
  const seoEntry = getSeoToolByToolId(tool.id);
  if (seoEntry) {
    return langPrefix ? `/${langPrefix}/${seoEntry.slug}` : `/${seoEntry.slug}`;
  }
  return `/tools/${tool.section}/${tool.slug}`;
}
