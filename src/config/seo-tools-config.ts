import type { Language, ToolDefinition } from '../types/tools.ts';
import { SEO_PDF_TOOLS_CONFIG } from './seo-pdf-tools-config.ts';
import { SEO_FILE_TOOLS_CONFIG } from './seo-file-tools-config.ts';
import { SEO_TEXT_TOOLS_CONFIG } from './seo-text-tools-config.ts';

export type SeoToolCategory = 'images' | 'pdf' | 'files' | 'text' | 'excel' | 'color-design';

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
 * Batch 1: 28 Image Tools + 5 Image Converter Sub-Routes
 * Batch 2: 17 PDF Tools + 3 Bidirectional Office/PDF Sub-Routes
 * Batch 3: 12 File Tools + Split/Merge Sub-Route
 * Batch 4: 8 Text Tools (Stages 1 & 2)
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

  'remove-exif': {
    slug: 'remove-exif',
    category: 'images',
    toolId: 'remove-exif',
    relatedSlugs: ['compress-image', 'image-converter', 'bulk-image-processor'],
    ar: {
      name: 'إزالة بيانات الصورة (EXIF Data Remover)',
      title: 'إزالة بيانات الصورة EXIF أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'احذف بيانات EXIF وإحداثيات الموقع الجغرافي GPS ومعلومات الكاميرا من صور JPG وPNG وWebP أونلاين مجاناً محلياً بخصوصية تامة دون فقدان الجودة.',
      keywords: [
        'إزالة بيانات الصورة EXIF',
        'حذف الموقع الجغرافي من الصورة',
        'مسح بيانات الكاميرا من الصور',
        'تنظيف بيانات الصور أونلاين',
        'EXIF Data Remover مجاناً',
      ],
      h1: 'إزالة بيانات الصورة (EXIF) والموقع الجغرافي دون فقدان الجودة',
      intro:
        'افحص واحذف البيانات الوصفية المخفية داخل صورك مثل إحداثيات GPS وطراز الهاتف والرقم التسلسلي وتاريخ الالتقاط عبر حذف ثنائي مباشر داخل متصفحك يحفظ دقة الصورة كاملة.',
      steps: [
        'اسحب صورة أو عدة صور من جهازك أو جرّب عينة الفحص الجاهزة داخل مساحة العمل.',
        'راجع تقرير الخصوصية الفوري الذي يكشف وجود إحداثيات GPS وطراز الكاميرا وبيانات XMP.',
        'نزّل الصورة المنظّفة مباشرة أو صدّر جميع الصور المعالجة في أرشيف ZIP واحد.',
      ],
      faqs: [
        {
          question: 'هل يؤثر حذف بيانات EXIF على جودة الصورة أو دقتها؟',
          answer:
            'لا نهائياً لصور JPG وPNG وWebP؛ يتم حذف مقاطع البيانات الوصفية الثنائية مباشرة دون إعادة ضغط البكسلات.',
        },
        {
          question: 'هل تحذف الأداة إحداثيات الموقع الجغرافي GPS المخفية في الصورة؟',
          answer:
            'نعم، تكشف الأداة إحداثيات GPS وتنبهك إليها قبل الحذف وتزيلها كلياً مع كافة حقول الكاميرا وXMP وIPTC.',
        },
        {
          question: 'هل تغادر صوري جهازي أثناء فحص أو إزالة EXIF؟',
          answer:
            'لا إطلاقاً، تتم قراءة البايتات وحذف المقاطع الوصفية محلياً 100% داخل متصفحك دون رفع أي ملف.',
        },
      ],
    },
    en: {
      name: 'EXIF Data Remover',
      title: 'EXIF Data Remover Online Free – Fast Local Processing | Image Solutions',
      description:
        'Strip EXIF metadata, GPS location tags, and camera details from JPG, PNG, and WebP photos online for free. Lossless local browser scrubbing with full privacy.',
      keywords: [
        'exif data remover',
        'remove gps from photo',
        'strip image metadata online',
        'delete exif without quality loss',
        'photo privacy cleaner free',
      ],
      h1: 'Remove EXIF Metadata & GPS Location from Photos Losslessly',
      intro:
        'Audit hidden camera tags, GPS coordinates, timestamps, and XMP/IPTC blocks inside your images—then strip them cleanly at the binary byte level inside your browser.',
      steps: [
        'Drop one or more photos into the scrubber or load the sample EXIF+GPS test photo.',
        'Inspect the privacy report highlighting GPS location, device model, and embedded metadata size.',
        'Download the cleaned lossless image or export multiple scrubbed photos in one ZIP file.',
      ],
      faqs: [
        {
          question: 'Does stripping EXIF metadata reduce image quality?',
          answer:
            'Not for JPG, PNG, and WebP—our engine removes metadata segments directly at the binary level without re-compressing pixels.',
        },
        {
          question: 'Does it remove hidden GPS coordinates from smartphone photos?',
          answer:
            'Yes, it detects and highlights GPS tags before stripping all EXIF, GPS, XMP, IPTC, and comment blocks cleanly.',
        },
        {
          question: 'Are photos with my private location uploaded anywhere?',
          answer:
            'Never. Every byte is parsed and cleaned 100% locally in your browser memory with zero server uploads.',
        },
      ],
    },
  },

  'extract-image-colors': {
    slug: 'extract-image-colors',
    category: 'images',
    toolId: 'extract-image-colors',
    relatedSlugs: ['design-studio', 'adjust-image-colors', 'image-filters'],
    ar: {
      name: 'استخراج الألوان من الصورة',
      title: 'استخراج الألوان من الصورة أونلاين مجاناً – معالجة محلية سريعة | حلول الصور',
      description:
        'استخرج لوحة الألوان السائدة وأكواد HEX وRGB وHSL وCMYK من أي صورة أونلاين مجاناً مع قطارة بكسل وتصدير CSS وTailwind محلياً بخصوصية تامة.',
      keywords: [
        'استخراج الألوان من الصورة',
        'معرفة كود اللون من الصورة',
        'استخراج ألوان HEX وRGB',
        'قطارة الألوان أونلاين',
        'توليد لوحة ألوان من صورة',
      ],
      h1: 'استخراج لوحة الألوان من الصور بدقة HEX وRGB وقطارة البكسل',
      intro:
        'حلّل أي صورة أو شعار لاستخراج أبرز الألوان السائدة ونسب توزيعها وفحص تباين WCAG، مع قطارة تفاعلية لالتقاط لون أي بكسل وتصدير متغيرات CSS وTailwind وJSON فوراً.',
      steps: [
        'ارفع صورتك أو شعارك أو اختر إحدى صور العينات الجاهزة داخل أداة استخراج الألوان.',
        'حدد عدد الألوان السائدة المطلوب (من 4 إلى 12 لوناً) أو انقر بالقطارة على أي نقطة في الصورة.',
        'انسخ أكواد HEX وRGB وHSL وCMYK أو نزّل اللوحة كملف CSS أو Tailwind أو JSON أو بطاقة SVG/PNG.',
      ],
      faqs: [
        {
          question: 'ما صيغ الأكواد اللونية التي تعرضها أداة استخراج الألوان؟',
          answer:
            'تعرض الأداة كل لون بصيغ HEX وRGB وHSL وCMYK مع نسبة ظهوره في الصورة ومؤشر تباين WCAG للخط الأبيض والأسود.',
        },
        {
          question: 'هل تتوفر قطارة لالتقاط لون نقطة محددة بدقة داخل الصورة؟',
          answer:
            'نعم، مرّر المؤشر فوق الصورة لمعاينة اللون الفوري أسفل المؤشر ثم انقر لتثبيت اللون وإضافته لقائمتك.',
        },
        {
          question: 'هل يمكنني تصدير الألوان المستخرجة إلى مشروع CSS أو Tailwind؟',
          answer:
            'نعم، يمكنك نسخ أو تنزيل اللوحة مباشرة كمتغيرات CSS أو إعدادات ألوان Tailwind أو ملف JSON أو بطاقة SVG/PNG.',
        },
      ],
    },
    en: {
      name: 'Extract Colors from Image',
      title: 'Extract Colors from Image Online Free – Fast Local Processing | Image Solutions',
      description:
        'Extract dominant color palettes and HEX, RGB, HSL, CMYK codes from any photo online for free. Includes live pixel eyedropper and CSS/Tailwind export.',
      keywords: [
        'extract colors from image',
        'image color palette generator',
        'get hex code from picture',
        'online image eyedropper',
        'photo color picker free',
      ],
      h1: 'Extract Color Palettes & Exact HEX Codes from Any Image',
      intro:
        'Analyze photos or logos locally in your browser using Median-Cut quantization, live pixel-level eyedropper picking, WCAG contrast checks, and instant CSS, Tailwind, JSON, and SVG/PNG exports.',
      steps: [
        'Upload your photo or logo, or click a built-in sample image to inspect immediately.',
        'Pick your palette size (4 to 12 dominant colors) or click any pixel with the interactive eyedropper.',
        'Copy HEX, RGB, HSL, and CMYK values or export CSS Variables, Tailwind config, JSON, or an SVG/PNG swatch card.',
      ],
      faqs: [
        {
          question: 'Which color code formats are generated for each swatch?',
          answer:
            'Every extracted and picked swatch provides HEX, RGB, HSL, and CMYK values plus coverage percentage and WCAG contrast scores.',
        },
        {
          question: 'Can I pick the exact color of a tiny pixel inside the image?',
          answer:
            'Yes, hover over the interactive image canvas for a live readout and click to pin exact pixel colors to your tray.',
        },
        {
          question: 'How can developers and designers export the color palette?',
          answer:
            'Export ready-to-use CSS custom properties, Tailwind theme colors, JSON data, or clean SVG and PNG palette cards.',
        },
      ],
    },
  },

  'favicon-generator': {
    slug: 'favicon-generator',
    category: 'images',
    toolId: 'favicon-generator',
    relatedSlugs: ['design-studio', 'image-converter', 'extract-image-colors'],
    ar: {
      name: 'صانع الأيقونات والـ Favicon',
      title: 'صانع الأيقونات والـ Favicon أونلاين مجاناً – ICO وPWA وحزمة ZIP | حلول الصور',
      description:
        'حوّل شعارك أو صورتك إلى جميع مقاسات Favicon وApple Touch وPWA (16×16 حتى 512×512) مع ملف favicon.ico وكود HTML الجاهز في ملف ZIP واحد محلياً.',
      keywords: [
        'صانع الأيقونات والـ Favicon',
        'توليد favicon.ico أونلاين',
        'إنشاء أيقونات تطبيقات الويب PWA',
        'أيقونة Apple Touch 180x180',
        'تحويل الشعار إلى أيقونة موقع ZIP',
      ],
      h1: 'صانع الأيقونات والـ Favicon وتطبيقات الويب PWA بحزمة ZIP كاملة',
      intro:
        'ولّد جميع مقاسات أيقونات المواقع والتطبيقات القياسية (16×16، 32×32، 48×48، 180×180، 192×192، 512×512) مع ملف favicon.ico متعدد الدقات وملف site.webmanifest وكود <link> HTML جاهز للنسخ في متصفحك.',
      steps: [
        'ارفع شعار الموقع أو صورتك أو اختر شعار العينة الجاهز للتجربة الفورية.',
        'خصّص الخلفية (شفافة أو ملونة) والهامش الداخلي وتدوير الزوايا واسم التطبيق ولون السمة.',
        'انسخ كود <link> HTML الجاهز ثم نزّل ملف favicon.ico أو حمّل حزمة ZIP الكاملة.',
      ],
      faqs: [
        {
          question: 'ما المقاسات والملفات التي تتضمنها حزمة ZIP الناتجة؟',
          answer:
            'تشمل المقاسات الستة القياسية (16 و32 و48 و180 و192 و512 بكسل PNG) بالإضافة إلى ملف favicon.ico متعدد الدقات وsite.webmanifest وملف كود HTML.',
        },
        {
          question: 'هل يعمل صانع الأيقونات محلياً دون رفع الشعارات الخاصة؟',
          answer:
            'نعم، يتم تصيير كافة المقاسات وبناء ملفات ICO وZIP كلياً داخل متصفحك بخصوصية تامة 100%.',
        },
        {
          question: 'هل يمكن إضافة خلفية صلبة وتدوير زوايا الشعار تلقائياً؟',
          answer:
            'نعم، يتيح المحرك اختيار خلفية شفافة أو لون مخصص والتحكم بالهامش الداخلي وتدوير الزوايا مع معاينة حية لتبويب المتصفح.',
        },
      ],
    },
    en: {
      name: 'Favicon & App Icon Generator',
      title: 'Favicon Generator Online Free – Multi-Res ICO, PWA Icons & ZIP | Image Solutions',
      description:
        'Generate 16x16, 32x32, 48x48, 180x180 Apple Touch, and 192x192 / 512x512 PWA favicons plus multi-size favicon.ico and HTML <link> tags in one ZIP locally.',
      keywords: [
        'favicon generator online',
        'make favicon.ico free',
        'apple touch icon 180x180',
        'pwa app icon zip generator',
        'website tab icon html tags',
      ],
      h1: 'Generate All Favicon, Apple Touch & PWA App Icons in One ZIP',
      intro:
        'Convert any logo or photo locally inside your browser into all standard icon sizes (16×16 through 512×512), a real multi-resolution favicon.ico, site.webmanifest, and ready-to-paste HTML <link> tags.',
      steps: [
        'Upload your brand logo or image, or load the built-in vector sample logo.',
        'Customize transparent or solid background fill, inner padding, corner rounding, app name, and theme color.',
        'Copy the ready HTML <link> snippet and download favicon.ico or the full favicon-package.zip bundle.',
      ],
      faqs: [
        {
          question: 'Which icon sizes and files are included in the ZIP download?',
          answer:
            'You get 16×16, 32×32, 48×48, 180×180 (Apple Touch), 192×192, and 512×512 PNGs plus a multi-resolution favicon.ico, site.webmanifest, and HTML snippet.',
        },
        {
          question: 'Are brand logos uploaded to external servers when generating icons?',
          answer:
            'Never. Canvas resizing, ICO directory packing, and ZIP compression all run 100% locally inside your browser.',
        },
        {
          question: 'Can I customize corner radius, padding, and background fill color?',
          answer:
            'Yes—switch between transparent and solid backgrounds, tweak inner padding, round corners up to a circle, and preview the live browser tab.',
        },
      ],
    },
  },

  'remove-solid-background': {
    slug: 'remove-solid-background',
    category: 'images',
    toolId: 'remove-solid-background',
    relatedSlugs: ['image-selection-masks', 'extract-image-colors', 'favicon-generator'],
    ar: {
      name: 'إزالة الخلفية ذات اللون الواحد',
      title: 'إزالة الخلفية ذات اللون الواحد أونلاين مجاناً (Magic Wand & Chroma) | حلول الصور',
      description:
        'أزل الخلفية البيضاء أو الخضراء الكروما أو أي لون موحد بنقرة واحدة أونلاين مجاناً مع التحكم بالتسامح وتنعيم الحواف ومعاينة شفافة وتصدير PNG محلياً.',
      keywords: [
        'إزالة الخلفية ذات اللون الواحد',
        'حذف الخلفية البيضاء من الصورة',
        'إزالة الكروما الخضراء أونلاين',
        'أداة العصا السحرية Magic Wand',
        'تفريغ خلفية PNG شفافة مجاناً',
      ],
      h1: 'إزالة الخلفية ذات اللون الواحد بالعصا السحرية ومفتاح الكروما',
      intro:
        'تفريغ سريع وفوري للصور والشعارات ذات الخلفية الموحدة داخل المتصفح دون ذكاء اصطناعي: انقر فوق لون الخلفية لإزالته واضبط درجة التسامح وتنعيم الحواف وتقليل الهالة ثم صدّر صورة PNG شفافة.',
      steps: [
        'ارفع الصورة أو الشعار أو استخدم عينة الخلفية البيضاء أو الشاشة الخضراء الجاهزة.',
        'انقر على لون الخلفية فوق الصورة واختر وضع العصا السحرية المتصلة أو الكروما الشاملة.',
        'اضبط التسامح وتنعيم الحواف على الخلفية الشفافة ثم نزّل الصورة بصيغة PNG أو WebP شفافة.',
      ],
      faqs: [
        {
          question: 'ما الفرق بين وضع العصا السحرية (Magic Wand) ووضع الكروما الشامل؟',
          answer:
            'العصا السحرية تحذف الخلفية المتصلة فقط دون التأثير على الأجزاء البيضاء داخل العنصر، بينما الكروما الشاملة تزيل كل بكسلات اللون في كامل الصورة.',
        },
        {
          question: 'كيف أتخلص من الحواف الخشنة أو الهالة المحيطة بالعنصر؟',
          answer:
            'ارفع منزلق تنعيم الحواف (Feathering) ومنزلق تخفيف هالة الحواف (Edge Defringe) للحصول على حواف ناعمة تبدو طبيعية على أي خلفية.',
        },
        {
          question: 'هل تحافظ الصورة المصدّرة على الخلفية الشفافة والدقة الأصلية؟',
          answer:
            'نعم، يتم تصدير الملف بصيغة PNG (أو WebP) بقناة شفافية كاملة مع الحفاظ على أبعاد البكسل الأصلية دون فقدان أو رفع إلى خادم.',
        },
      ],
    },
    en: {
      name: 'Remove Solid Background',
      title: 'Remove Solid Color Background Online Free – Magic Wand & Chroma | Image Solutions',
      description:
        'Click any solid white, green-screen, or uniform background color to remove it locally in your browser with Tolerance, Feathering, Defringe, and PNG export.',
      keywords: [
        'remove solid background',
        'magic wand background remover',
        'remove white background online',
        'chroma key green screen tool',
        'transparent png cutout free',
      ],
      h1: 'Remove Solid Color Backdrops via Magic Wand & Chroma Key',
      intro:
        'Strip uniform white studio backdrops, green screens, or solid color fills in one click—100% locally in your browser with live Tolerance, smooth Edge Feathering, halo Defringe, and transparent PNG export.',
      steps: [
        'Upload your photo or logo, or click the built-in White Studio or Chroma Green sample.',
        'Click any background pixel on the canvas and select Magic Wand (contiguous) or Chroma Key (global).',
        'Adjust Tolerance, Feathering, and Edge Defringe over the checkerboard preview and export Transparent PNG.',
      ],
      faqs: [
        {
          question: 'When should I use Magic Wand vs Global Chroma Key?',
          answer:
            'Use Magic Wand to protect white or matching highlights inside your foreground subject; use Global Chroma Key for green screens or enclosed gaps inside text.',
        },
        {
          question: 'How do I remove white or green edge halos around my subject?',
          answer:
            'Increase Edge Feathering slightly for smoother boundary alpha and raise Edge Halo Defringe to clean residual backdrop tint.',
        },
        {
          question: 'Does background removal run offline/privately inside my browser?',
          answer:
            'Yes—every flood-fill and alpha calculation runs 100% client-side with zero external server uploads.',
        },
      ],
    },
  },

  'image-shadow-mockup': {
    slug: 'image-shadow-mockup',
    category: 'images',
    toolId: 'image-shadow-mockup',
    relatedSlugs: ['image-frames-borders', 'design-studio', 'crop-image'],
    ar: {
      name: 'إطار وظل احترافي للقطات الشاشة',
      title: 'إطار وظل احترافي للقطات الشاشة أونلاين مجاناً (Mockup Studio) | حلول الصور',
      description:
        'حوّل لقطات الشاشة والصور إلى عروض احترافية عبر التحكم بحجم الظل واستدارة الحواف والهوامش وإطار نافذة المتصفح فوق خلفيات متدرجة مجاناً داخل متصفحك.',
      keywords: [
        'إطار وظل للقطات الشاشة',
        'تجميل لقطات الشاشة أونلاين',
        'إضافة ظل وتدوير حواف الصورة',
        'إطار نافذة متصفح للصورة',
        'صانع موك اب لقطات الشاشة مجاناً',
      ],
      h1: 'إطار وظل احترافي للقطات الشاشة فوق خلفيات متدرجة وإطار متصفح',
      intro:
        'ابرز لقطات شاشة تطبيقك أو موقعك فوراً داخل المتصفح مع منزلقات فورية للتحكم بحجم الظل واستدارة الحواف والهوامش وإطار macOS أو المتصفح وخلفيات متدرجة أو شفافة بتصدير فائق الجودة.',
      steps: [
        'ارفع لقطة الشاشة أو الصقها مباشرة من الحافظة أو استخدم عينة واجهة UI الجاهزة.',
        'اختر نمط النافذة واضبط منزلقات حجم الظل واستدارة الحواف والهوامش ونوع الخلفية المتدرجة أو الشفافة.',
        'حمّل العرض الاحترافي بجودة عالية (PNG/JPG/WebP) أو انسخه مباشرة إلى الحافظة بضغطة واحدة.',
      ],
      faqs: [
        {
          question: 'هل تتوفر خلفيات متدرجة وإطارات نافذة متصفح جاهزة؟',
          answer:
            'نعم، تشمل الأداة إطارات macOS ومتصفح بشريط عنوان قابل للتعديل مع 10 أنماط خلفيات متدرجة وصلبة وشفافة.',
        },
        {
          question: 'هل يمكنني التحكم في حجم الظل واستدارة الحواف والهوامش بدقة؟',
          answer:
            'نعم، تمنحك المنزلقات المباشرة تحكماً كاملاً في حجم وكثافة الظل، ونصف قطر الزوايا، والهوامش المحيطة مع معاينة فورية.',
        },
        {
          question: 'هل يتم رفع لقطات الشاشة الخاصة بي إلى خادم خارجي؟',
          answer:
            'لا نهائياً، تتم كامل عمليات تصيير الإطار والظل والخلفيات محلياً 100% داخل متصفحك بخصوصية تامة.',
        },
      ],
    },
    en: {
      name: 'Screenshot Frame & Shadow Mockup',
      title: 'Screenshot Frame & Drop Shadow Mockup Studio Online Free | Image Solutions',
      description:
        'Beautify screenshots and UI captures locally in your browser with Drop Shadow, Border Radius, Padding sliders, macOS/Browser window frames, and gradient backdrops.',
      keywords: [
        'screenshot frame mockup',
        'add drop shadow to screenshot',
        'screenshot beautifier online free',
        'browser window frame mockup',
        'rounded corners gradient screenshot',
      ],
      h1: 'Screenshot Frame & Drop Shadow Studio with Browser Chrome & Gradients',
      intro:
        'Turn plain screenshots into studio-grade visuals inside your browser: dial in Drop Shadow blur, rounded corners, inner padding, optional macOS or Browser chrome, and rich gradient backdrops.',
      steps: [
        'Upload a screenshot, paste from your clipboard, or click Sample UI Screenshot to preview instantly.',
        'Pick a window frame style and fine-tune Drop Shadow, Border Radius, Padding, aspect ratio, and gradient fill.',
        'Download full-resolution PNG, JPG, or WebP output—or copy straight to your clipboard in one click.',
      ],
      faqs: [
        {
          question: 'Can I toggle between a clean rounded card, macOS chrome, and a browser frame?',
          answer:
            'Yes—switch instantly between Clean Card, macOS Dark/Light traffic lights, or Browser Dark/Light with a customizable URL bar.',
        },
        {
          question: 'Can I export screenshots with a transparent background and drop shadow?',
          answer:
            'Yes, choose the Transparent preset and export as PNG or WebP to retain smooth alpha shadows around the frame.',
        },
        {
          question: 'Are sensitive UI screenshots uploaded to external servers?',
          answer:
            'Never. All rendering, gradient synthesis, and clipboard exports execute 100% locally in browser memory.',
        },
      ],
    },
  },

  'instagram-grid-splitter': {
    slug: 'instagram-grid-splitter',
    category: 'images',
    toolId: 'instagram-grid-splitter',
    relatedSlugs: ['crop-image', 'photo-collage-maker', 'resize-image'],
    ar: {
      name: 'مقسّم الصور لشبكة انستجرام',
      title: 'مقسّم الصور لشبكة انستجرام أونلاين مجاناً (3×3 و3×1 وZIP) | حلول الصور',
      description:
        'قسّم أي صورة إلى شبكة انستجرام متساوية (3×1 و3×2 و3×3 أو شبكة مخصصة) مع معاينة حية لخطوط القص وأرقام الترتيب وتنزيل جميع القطع في ملف ZIP واحد.',
      keywords: [
        'مقسم الصور لشبكة انستجرام',
        'تقطيع الصور 3x3 للانستقرام',
        'تقسيم الصورة الى مربعات',
        'قص بانر انستجرام 3 قطع',
        'تنزيل شبكة انستجرام ZIP',
      ],
      h1: 'مقسّم الصور لشبكة انستجرام (3×1، 3×2، 3×3) مع خطوط القص وملف ZIP',
      intro:
        'حوّل صورك الكبيرة والبانورامية إلى شبكة بروفايل انستجرام متكاملة محلياً داخل المتصفح مع معاينة حية لخطوط القص، ترقيم ذكي بترتيب النشر الصحيح، وتنزيل فردي أو في ملف ZIP واحد.',
      steps: [
        'ارفع الصورة عالية الدقة أو البانر المراد تقسيمه إلى شبكة انستجرام.',
        'اختر التخطيط (3×1، 3×2، 3×3 أو مخصص) ونسبة القص (مربع 1:1 أو طولي 4:5) ونمط ترقيم النشر.',
        'عاين خطوط القص وأرقام القطع ثم نزّل كل قطعة منفردة أو حمّل جميع القطع مرقمة داخل ZIP.',
      ],
      faqs: [
        {
          question: 'كيف أضمن رفع القطع بالترتيب الصحيح في شبكة انستجرام؟',
          answer:
            'ترقّم الأداة القطع بوضع «ترتيب النشر في انستجرام» بحيث تنشر القطعة #1 (أسفل اليمين) أولاً وصولاً لأعلى اليسار فتكتمل الشبكة بدقة.',
        },
        {
          question: 'هل يدعم المقسم الشبكات الطولية الحديثة 4:5 بجانب المربع 1:1؟',
          answer:
            'نعم، يمكنك التبديل بين قص المربعات 1:1 والشبكة الطولية الحديثة 4:5 أو تقسيم كامل أبعاد الصورة دون اقتصاص.',
        },
        {
          question: 'هل يمكنني تنزيل كل قطعة منفردة أم جميعها في ملف ZIP واحد؟',
          answer:
            'يتوفر الخياران معاً: أزرار تنزيل فردية لكل قطعة مرقمة، وزر شامل لتنزيل كل القطع مع دليل الترتيب في ملف ZIP واحد.',
        },
      ],
    },
    en: {
      name: 'Instagram Grid Photo Splitter',
      title: 'Instagram Grid Photo Splitter Online Free (3×3, 3×1 & ZIP) | Image Solutions',
      description:
        'Split any image into equal Instagram grid tiles (3×1, 3×2, 3×3, or custom) locally in your browser with live cut guides, upload order badges, and single-click ZIP download.',
      keywords: [
        'instagram grid splitter',
        'split photo 3x3 instagram',
        'instagram puzzle grid cutter',
        'cut image into grid zip',
        'split image for instagram carousel',
      ],
      h1: 'Split Images into Seamless Instagram Grid Tiles with Cut Preview & ZIP',
      intro:
        'Cut high-resolution photos or banners locally in your browser into 3×1, 3×2, 3×3, or custom grids—featuring live dashed cut guides, smart Instagram upload numbering, and one-click ZIP packaging.',
      steps: [
        'Upload your high-resolution photo or wide banner into the grid splitter workspace.',
        'Pick a preset (3×1, 3×2, 3×3, or Custom rows & columns), select 1:1 or 4:5 tile ratio, and choose numbering order.',
        'Inspect the live numbered cut overlay, then download individual tiles or all numbered slices in one ZIP.',
      ],
      faqs: [
        {
          question: 'In what order should I post the tiles so they line up on my Instagram grid?',
          answer:
            'Keep Instagram Upload Order active—post #1 (bottom-right) first and upload sequentially through the highest tile number (top-left).',
        },
        {
          question: 'Does it support both classic 1:1 square grids and modern 4:5 portrait tiles?',
          answer:
            'Yes, choose Square 1:1, Portrait 4:5, or Full Image split modes with instant live overlay recalculation.',
        },
        {
          question: 'Are photos uploaded to any server when slicing and zipping?',
          answer:
            'Never. Every crop slice, preview badge, and ZIP archive builds 100% locally inside your browser.',
        },
      ],
    },
  },

  'image-to-sketch-pixel': {
    slug: 'image-to-sketch-pixel',
    category: 'images',
    toolId: 'image-to-sketch-pixel',
    relatedSlugs: ['image-filters', 'adjust-image-colors', 'design-studio'],
    ar: {
      name: 'محول الصور إلى رسم بالقلم أو بيكسل آرت',
      title: 'تحويل الصور إلى رسم بالقلم الرصاص أو بيكسل آرت مجاناً | حلول الصور',
      description:
        'حوّل صورك إلى رسم خطي بالقلم الرصاص مع ضبط حدة التفاصيل أو إلى فن البيكسل ريترو Pixel Art مع التحكم بحجم البكسل ولوحات الألوان مجاناً داخل المتصفح.',
      keywords: [
        'تحويل الصورة إلى رسم بالقلم الرصاص',
        'تحويل الصور إلى بيكسل آرت',
        'رسم خطي من الصورة أونلاين',
        'فلتر قلم رصاص وفحم للصور',
        'صانع Pixel Art من صورة مجاناً',
      ],
      h1: 'محول الصور إلى رسم بالقلم الرصاص أو فن البيكسل (Pixel Art)',
      intro:
        'بدّل في مساحة عمل واحدة بين تحويل صورك إلى رسومات خطية بالقلم الرصاص والحبر والألوان الخشبية مع التحكم بتفاصيل الخطوط، أو إلى لوحات Pixel Art ريترو بحجم بكسل ولوحات ألوان مخصصة.',
      steps: [
        'ارفع الصورة المراد تحويلها من جهازك أو جرّب إحدى العينات الجاهزة.',
        'اختر وضع الرسم بالقلم (مع منزلق التفاصيل والتباين) أو وضع فن البيكسل (مع حجم البكسل ولوحة الألوان).',
        'قارن النتيجة بالأصلية ثم حمّل العمل الفني بالدقة الكاملة بصيغة PNG أو JPG أو WebP.',
      ],
      faqs: [
        {
          question: 'هل أستطيع التحكم في دقة وتفاصيل خطوط الرسم بالقلم الرصاص؟',
          answer:
            'نعم، يتيح لك منزلق حدة التفاصيل ومنزلق عمق التظليل ضبط نعومة أو وضوح الخطوط عبر 4 أساليب: جرافيت وفحم وحبر وألوان خشبية.',
        },
        {
          question: 'ما لوحات الألوان المتوفرة في وضع فن البيكسل Pixel Art؟',
          answer:
            'تتضمن الأداة لوحات ريترو شهيرة مثل PICO-8 (16 لوناً)، وGame Boy (4 درجات)، وNES 8-Bit، وباستيل دافئ، بالإضافة للألوان الطبيعية.',
        },
        {
          question: 'هل تُرفع صوري إلى خادم خارجي لتطبيق هذه التأثيرات؟',
          answer:
            'لا إطلاقاً، تتم معالجة كافة البكسلات والمرشحات محلياً 100% داخل متصفحك بخصوصية تامة.',
        },
      ],
    },
    en: {
      name: 'Photo to Pencil Sketch & Pixel Art',
      title: 'Photo to Pencil Sketch & Pixel Art Converter Online Free | Image Solutions',
      description:
        'Transform any photo into a crisp Pencil Sketch drawing with line detail control or retro 8-bit Pixel Art with block size and curated palettes—100% local in browser.',
      keywords: [
        'photo to pencil sketch online',
        'image to pixel art converter',
        'convert photo to line drawing free',
        '8-bit retro pixel art generator',
        'graphite charcoal sketch filter',
      ],
      h1: 'Convert Photos to Pencil Sketch Drawings & Retro Pixel Art Locally',
      intro:
        'Switch seamlessly inside one browser workspace between realistic Pencil Sketch line art (Graphite, Charcoal, Ink, Colored Pencil) and authentic Pixel Art powered by block quantization and classic palettes.',
      steps: [
        'Upload your photo from any device or pick a built-in Architecture or Studio sample.',
        'Switch between Pencil Sketch (Detail & Contrast sliders) or Pixel Art (Block Size & Retro Palette selectors).',
        'Toggle Result vs Original to verify crispness, then download full-resolution PNG, JPG, or WebP.',
      ],
      faqs: [
        {
          question: 'Can I control line sharpness and stroke darkness in Pencil Sketch mode?',
          answer:
            'Yes—adjust Detail Sensitivity and Contrast sliders across Graphite, Charcoal, Ink Outline, and Colored Pencil styles.',
        },
        {
          question: 'Which retro palettes are included in Pixel Art mode?',
          answer:
            'Includes Natural Quantized, Retro PICO-8 (16), Classic Game Boy (4-shade), 8-Bit Arcade (20), Warm Pastel (12), and Monochrome.',
        },
        {
          question: 'Do my private photos stay on my device?',
          answer:
            'Yes—every Color-Dodge edge contour and Pixel Art palette lookup runs 100% locally inside your browser.',
        },
      ],
    },
  },

  'qr-code-image-generator': {
    slug: 'qr-code-image-generator',
    category: 'images',
    toolId: 'qr-code-image-generator',
    relatedSlugs: ['favicon-generator', 'design-studio', 'watermark-image'],
    ar: {
      name: 'مولد QR Code بشعار مخصص',
      title: 'مولد QR Code بشعار مخصص أونلاين مجاناً – تصدير PNG وSVG | حلول الصور',
      description:
        'أنشئ رمز QR Code احترافياً لأي رابط أو نص أو شبكة Wi-Fi مع تخصيص الألوان ونمط النقاط ووضع شعارك بالمنتصف تلقائياً وتنزيله بصيغة PNG عالية الدقة أو SVG متجه.',
      keywords: [
        'مولد QR Code بشعار مخصص',
        'إنشاء رمز QR لرابط مجاناً',
        'صانع باركود QR ألوان وSVG',
        'توليد رمز QR للواي فاي Wi-Fi',
        'تنزيل QR Code بصيغة SVG وPNG',
      ],
      h1: 'مولد QR Code احترافي بشعار في المنتصف وتصدير PNG وSVG متجه',
      intro:
        'صمّم رمز استجابة سريع (QR Code) مخصصاً لعلامتك التجارية محلياً داخل المتصفح: أدخل رابطاً أو نصاً أو شبكة Wi-Fi، واختر الألوان وشكل النقاط والزوايا، وأضف شعارك بالمنتصف مع تصدير PNG فائق الدقة أو SVG متجه.',
      steps: [
        'أدخل الرابط الإلكتروني أو النص أو اختر تبويب شبكة Wi-Fi لإدخال بيانات الاتصال.',
        'خصّص لون الرمز والخلفية ونمط النقاط والزوايا، ثم ارفع شعارك الاختياري واضبط حجمه وهامشه.',
        'حمّل رمز QR فوراً بصيغة PNG (حتى 2048px) أو بصيغة SVG المتجهة الجاهزة للطباعة.',
      ],
      faqs: [
        {
          question: 'هل يظل رمز QR Code سريع القراءة عند وضع شعار في المنتصف؟',
          answer:
            'نعم، يضبط المولد مستوى تصحيح الأخطاء على H (استعادة 30%) ويفرّغ مساحة دقيقة أسفل الشعار ليُمسح الرمز فوراً بأي هاتف.',
        },
        {
          question: 'هل يدعم التصدير صيغة SVG المتجهة للمطابع بجانب PNG؟',
          answer:
            'نعم، يمكنك تنزيل الرمز كصورة PNG بدقة تصل إلى 2048 بكسل أو كملف SVG متجه بالكامل يتضمن الأشكال والشعار المدمج.',
        },
        {
          question: 'هل تنتهي صلاحية الرمز أو تُرسل الروابط والشعارات لأي خادم؟',
          answer:
            'لا نهائياً؛ الرموز ثابتة ولا تنتهي صلاحيتها وتُنشأ كلياً داخل متصفحك دون رفع أي رابط أو شعار.',
        },
      ],
    },
    en: {
      name: 'QR Code Generator with Custom Logo',
      title: 'QR Code Generator with Logo Online Free – PNG & Vector SVG | Image Solutions',
      description:
        'Generate custom branded QR codes for URLs, text, or Wi-Fi with colors, dot shapes, center logo overlay, and high-DPI PNG or scalable SVG export locally in browser.',
      keywords: [
        'qr code generator with logo',
        'custom qr code svg png free',
        'branded qr maker online',
        'wifi qr code creator',
        'rounded dots qr generator',
      ],
      h1: 'Custom Branded QR Code Generator with Center Logo, PNG & Vector SVG',
      intro:
        'Design scannable QR codes locally inside your browser: encode URLs, UTF-8 text, or Wi-Fi logins with custom colors, rounded/dot modules, optional center logo cutout, ECC-H protection, and HD PNG or SVG export.',
      steps: [
        'Enter your destination URL or text—or switch to the Wi-Fi tab to encode network credentials.',
        'Style foreground/background colors, dot shapes, corner eyes, and upload an optional center logo.',
        'Download crisp PNG up to 2048px or infinitely scalable Vector SVG (including embedded logo).',
      ],
      faqs: [
        {
          question: 'Does adding a center logo keep the QR code scannable on phones?',
          answer:
            'Yes—adding a logo auto-activates ECC Level H (30% redundancy) and cuts clean center cushion spacing while keeping corner eyes untouched.',
        },
        {
          question: 'Can I export true vector SVG files with my custom colors and logo?',
          answer:
            'Yes, download pure vector SVG with geometric dot paths and embedded logo data, or export PNG up to 2048×2048 px.',
        },
        {
          question: 'Do generated QR codes expire or send data to external servers?',
          answer:
            'Never. QR codes are direct, permanent, and encoded 100% locally in browser memory with zero tracking redirects.',
        },
      ],
    },
  },

  'image-compare-slider': {
    slug: 'image-compare-slider',
    category: 'images',
    toolId: 'image-compare-slider',
    relatedSlugs: ['compress-image', 'image-converter', 'adjust-image-colors'],
    ar: {
      name: 'مقارنة صورتين بسلايدر تفاعلي',
      title: 'مقارنة صورتين بسلايدر قبل وبعد أونلاين مجاناً | حلول الصور',
      description:
        'ارفع صورتين للمقارنة بينهما عبر سلايدر سحب أفقي أو عمودي وتكبير حتى 400%، مع جدول مقارنة تقني يعرض الأبعاد والصيغة وحجم الملف ونسبة الفرق محلياً.',
      keywords: [
        'مقارنة صورتين بسلايدر',
        'مقارنة الصور قبل وبعد',
        'كشف فرق حجم وجودة الصور',
        'مقارنة صورتين أفقياً وعمودياً',
        'تحليل فرق الأبعاد والصيغ',
      ],
      h1: 'مقارنة صورتين بسلايدر تفاعلي وجدول تقني للأبعاد والحجم',
      intro:
        'قارن بدقة بين صورتين (مثل الصورة الأصلية مقابل النسخة المضغوطة أو المعدّلة) عبر فاصل سحب تفاعلي وتكبير 400% مع جدول فوري يوضح فروقات الحجم والأبعاد والصيغة.',
      steps: [
        'ارفع الصورة الأولى (قبل) والصورة الثانية (بعد) أو حمّل عينة المقارنة الجاهزة.',
        'اختر الانقسام الأفقي أو العمودي واسحب الفاصل التفاعلي مع التكبير حتى 400% لفحص التفاصيل.',
        'تصفح جدول المقارنة التقنية لمراجعة الأبعاد والصيغ ونسبة التوفير في الحجم والتطابق البصري.',
      ],
      faqs: [
        {
          question: 'هل يدعم السلايدر المقارنة الأفقية والعمودية والتكبير؟',
          answer:
            'نعم، يمكنك التبديل بين الانقسام الأفقي والعمودي والتكبير حتى 400% مع وضع تحريك العدسة لفحص أدق التفاصيل.',
        },
        {
          question: 'ماذا يعرض جدول المقارنة التقني أسفل الصورتين؟',
          answer:
            'يعرض الجدول الأبعاد بالبكسل، النسبة، الصيغة، حجم الملف الفعلي، نسبة التوفير بالبايت والمئوية، ونسبة التطابق البصري.',
        },
        {
          question: 'هل تُرفع صوري إلى خادم خارجي أثناء المقارنة؟',
          answer:
            'لا إطلاقاً، تتم المقارنة وحساب الفروق اللونية والتقنية بالكامل محلياً داخل متصفحك بخصوصية تامة.',
        },
      ],
    },
    en: {
      name: 'Interactive Image Compare Slider',
      title: 'Compare Two Images Before & After Slider Free – 400% Zoom | Image Solutions',
      description:
        'Upload two images to compare side by side with a horizontal or vertical split slider, 400% zoom, and a technical comparison table for dimensions, format, and size delta.',
      keywords: [
        'image compare slider online',
        'before and after photo compare',
        'compare two images size format',
        'visual image diff tool free',
        'zoom image comparison slider',
      ],
      h1: 'Interactive Before & After Image Compare Slider with Technical Diff Table',
      intro:
        'Inspect compression efficiency, retouching edits, or format conversions locally by dragging a horizontal/vertical split slider with 400% zoom and live byte/dimension comparison metrics.',
      steps: [
        'Upload Image A (Before) and Image B (After) or click Load Sample Comparison.',
        'Switch Horizontal/Vertical split orientation, drag the slider, and zoom up to 400% to inspect details.',
        'Check the technical comparison table below for exact dimensions, format changes, byte savings, and similarity %.',
      ],
      faqs: [
        {
          question: 'Can I zoom in and switch between horizontal and vertical compare sliders?',
          answer:
            'Yes—toggle Horizontal or Vertical split anytime and zoom up to 400% with pan controls to inspect crisp pixel details.',
        },
        {
          question: 'What information is shown in the technical comparison table?',
          answer:
            'It lists pixel dimensions, aspect ratios, image formats, file sizes, byte & percentage size deltas, and local RGBA visual similarity.',
        },
        {
          question: 'Do my compared images stay private on my device?',
          answer:
            'Yes, both visual rendering and technical diff analysis execute 100% locally inside your browser with zero uploads.',
        },
      ],
    },
  },

  'image-to-base64': {
    slug: 'image-to-base64',
    category: 'images',
    toolId: 'image-to-base64',
    relatedSlugs: ['image-converter', 'compress-image', 'favicon-generator'],
    ar: {
      name: 'محول الصور إلى Base64 والعكس',
      title: 'تحويل الصور إلى Base64 والعكس (CSS وHTML وData URI) مجاناً | حلول الصور',
      description:
        'حوّل أي صورة إلى نص Base64 أو Data URI أو كود CSS background-image وHTML <img> فوراً، أو الصق كود Base64 لفك ترميزه وعرضه وتنزيله كصورة محلياً.',
      keywords: [
        'تحويل الصورة إلى Base64',
        'تحويل Base64 إلى صورة',
        'مولد Data URI للصور',
        'كود CSS background-image Base64',
        'استخراج وسم HTML img Base64',
      ],
      h1: 'محول الصور إلى Base64 والعكس (Data URI وCSS وHTML) داخل المتصفح',
      intro:
        'أداة شاملة للمطورين والمصممين تعمل محلياً 100%: حوّل أي صورة إلى كود Base64 وCSS وHTML بضغطة زر، أو الصق سلسلة Base64 لتتحول تلقائياً إلى صورة قابلة للتنزيل.',
      steps: [
        'اختر وضع «صورة ← Base64» أو وضع «Base64 ← صورة» حسب حاجتك.',
        'ارفع الصورة للحصول على Data URI أو Base64 أو كود CSS وHTML جاهز للنسخ السريع.',
        'أو الصق كود Base64 في وضع فك الترميز لمعاينة الصورة وتنزيلها بصيغتها الأصلية أو PNG/JPG/WebP.',
      ],
      faqs: [
        {
          question: 'ما صيغ الأكواد الجاهزة التي توفرها الأداة عند تحويل الصورة؟',
          answer:
            'توفر Full Data URI، وBase64 الخام، وكود CSS background-image، ووسم HTML <img> بالأبعاد، ورابط Markdown مع زر نسخ فوري.',
        },
        {
          question: 'هل يكتشف وضع Base64 ← صورة نوع الصورة حتى بدون بادئة Data URI؟',
          answer:
            'نعم، يفحص المحرك التوقيع الرقمي للبايتات الأولى للتعرف على PNG وJPG وWebP وSVG وGIF وICO وAVIF تلقائياً.',
        },
        {
          question: 'هل يتم إرسال الصور أو الأكواد لأي خادم خارجي؟',
          answer:
            'لا نهائياً، جميع عمليات الترميز وفك الترميز والتنزيل تجري محلياً 100% في ذاكرة متصفحك.',
        },
      ],
    },
    en: {
      name: 'Image to Base64 & Decoder',
      title: 'Image to Base64 & Base64 to Image Converter Free – CSS & HTML | Image Solutions',
      description:
        'Convert any image into raw Base64, Data URI, CSS background-image, or HTML <img> code—or paste Base64 strings to decode, preview, and download as an image locally.',
      keywords: [
        'image to base64 converter',
        'base64 to image decoder',
        'data uri generator css html',
        'convert png svg to base64',
        'decode base64 image download',
      ],
      h1: 'Convert Images to Base64 (Data URI, CSS & HTML) & Decode Base64 to Image',
      intro:
        'Dual-mode local developer studio: turn any image into copy-ready Base64, Data URI, CSS background-image, or HTML <img> snippets—or paste Base64 text to inspect and download your image.',
      steps: [
        'Choose Image → Base64 to encode an image file, or Base64 → Image to decode a string.',
        'Upload your photo to generate Data URI, Raw Base64, CSS, HTML <img>, and Markdown snippets with one-click copy.',
        'Or paste Base64/Data URI code in Decode mode to preview the image and download in original format or PNG/JPG/WebP.',
      ],
      faqs: [
        {
          question: 'Which developer code snippets can I generate from an image?',
          answer:
            'Generate full Data URIs, Raw Base64 strings, CSS background-image classes, sized HTML <img> tags, and Markdown syntax.',
        },
        {
          question: 'Can Decode mode detect the image format without a data:image header?',
          answer:
            'Yes—magic-byte sniffing automatically detects PNG, JPG, WebP, SVG, GIF, ICO, and AVIF from raw Base64 payloads.',
        },
        {
          question: 'Is my image or Base64 payload uploaded anywhere?',
          answer:
            'Never. Both encoding and decoding happen 100% locally inside browser memory with zero server requests.',
        },
      ],
    },
  },

  'website-image-savings': {
    slug: 'website-image-savings',
    category: 'images',
    toolId: 'website-image-savings',
    relatedSlugs: ['bulk-image-processor', 'compress-image', 'image-converter'],
    ar: {
      name: 'اكتشف توفير الصور على موقعك الإلكتروني',
      title: 'اكتشف توفير الصور على موقعك الإلكتروني – فحص حجم الصور وWebP | حلول الصور',
      description:
        'افحص رابط موقعك أو ارفع صورك المحلية لاكتشاف حجم الصور الحالي، كشف الصيغ القديمة وملاحظات السرعة، وحساب التوفير المتوقع بالتحويل إلى WebP/AVIF مع تقرير CSV وJSON.',
      keywords: [
        'اكتشف توفير الصور على موقعك',
        'فحص حجم صور الموقع الإلكتروني',
        'تحليل سرعة صور الويب',
        'حاسبة توفير WebP للمواقع',
        'فحص صور السيو Core Web Vitals',
      ],
      h1: 'اكتشف توفير الصور على موقعك الإلكتروني وزد سرعة التحميل',
      intro:
        'حلّل رابط موقعك العام أو قس صور مشروعك محلياً بالبايت لمعرفة مقدار الحجم وزمن التحميل الذي يمكنك توفيره عبر التحويل إلى WebP/AVIF وتصحيح ملاحظات lazy loading وalt.',
      steps: [
        'أدخل رابط موقعك العام، أو بدّل إلى تبويب «فحص صورك محلياً» لقياس ضغط WebP الفعلي.',
        'انقر «اكتشف التوفير الآن» لمراجعة مؤشر الكفاءة، الصيغ القديمة، والتوفير المتوقع.',
        'صدّر التقرير بصيغة CSV أو JSON وانتقل مباشرة إلى أداة الضغط أو المعالجة الجماعية.',
      ],
      faqs: [
        {
          question: 'هل يفحص الأداة رابط موقعي مباشرة أم يحتاج تثبيت إضافة؟',
          answer:
            'تفحص الأداة رابط موقعك العام مباشرة دون أي إضافات، وتتيح أيضاً رفع صورك محلياً أو لصق كود HTML كبديل فوري.',
        },
        {
          question: 'هل يعرض التقرير التوفير المتوقع بالتحويل إلى WebP وAVIF؟',
          answer:
            'نعم، يحسب التقرير الحجم الحالي لكل صورة، والحجم المتوقع أو الفعلي بعد WebP/AVIF، ونسبة التوفير وزمن التحميل المكتسب على 3G.',
        },
        {
          question: 'هل يمكنني تحميل تقرير الفحص ومشاركته؟',
          answer:
            'نعم، يمكنك تصدير التقرير الكامل بضغطة زر بصيغة CSV أو JSON.',
        },
      ],
    },
    en: {
      name: 'Website Image Savings Analyzer',
      title: 'Website Image Savings Analyzer – Audit WebP & Image Weight Free | Image Solutions',
      description:
        'Audit any public website URL, HTML snippet, or local images to uncover heavy files, legacy formats, missing lazy-loading/alt tags, and WebP/AVIF byte savings.',
      keywords: [
        'website image savings analyzer',
        'audit website image sizes',
        'check webp savings online',
        'core web vitals image checker',
        'site image optimization report',
      ],
      h1: 'Discover Image Savings on Your Website & Boost Page Speed',
      intro:
        'Inspect public web pages or measure your local project images byte-by-byte to uncover wasted payload, legacy formats, and lazy-loading/alt gaps with exportable CSV/JSON reports.',
      steps: [
        'Enter your public website URL, paste HTML markup, or switch to Local Images for real WebP measurement.',
        'Click Analyze Savings to view your 0–100 score, legacy formats, and total potential savings.',
        'Export your CSV or JSON audit report and optimize flagged files directly in our local tools.',
      ],
      faqs: [
        {
          question: 'Can I audit a live website URL or measure local project images?',
          answer:
            'Yes—enter any public website URL, paste HTML markup, or drop local image files to measure exact browser-encoded WebP savings.',
        },
        {
          question: 'Which performance and SEO issues are detected?',
          answer:
            'Flags legacy raster formats (JPG/PNG/BMP), oversized files over 180 KB, missing loading="lazy", missing explicit width/height, and missing alt attributes.',
        },
        {
          question: 'Can I download the image audit results?',
          answer:
            'Yes—export the full report instantly in either CSV (Excel) or structured JSON format.',
        },
      ],
    },
  },

  'image-to-link': {
    slug: 'image-to-link',
    category: 'images',
    toolId: 'image-to-link',
    relatedSlugs: ['image-to-base64', 'compress-image', 'qr-code-image-generator'],
    ar: {
      name: 'محول الصورة إلى رابط مباشر',
      title: 'محول الصورة إلى رابط مباشر – تحويل الصور إلى URL وأكواد HTML | حلول الصور',
      description:
        'حوّل صور JPG وPNG وWebP وGIF إلى رابط مباشر جاهز للمشاركة فوراً، مع أكواد HTML وMarkdown وBBCode وCSS ورمز QR واختيار مدة الصلاحية والحذف الفوري.',
      keywords: [
        'محول صورة إلى رابط',
        'تحويل صورة إلى رابط مباشر',
        'رفع صورة والحصول على رابط',
        'إنشاء رابط للصورة مجاناً',
        'صورة إلى URL وأكواد HTML',
      ],
      h1: 'محول الصورة إلى رابط مباشر جاهز للمشاركة فوراً',
      intro:
        'ارفع أي صورة أو الصقها مباشرة (Ctrl+V) للحصول على رابط URL مباشر سريع، وأكواد HTML <img> وMarkdown وBBCode وCSS جاهزة للنسخ، مع رمز QR وتحكم كامل بالصلاحية والحذف.',
      steps: [
        'حدد مدة صلاحية الرابط (ساعة، 24 ساعة، أو 7 أيام) وخيار الضغط الذكي WebP.',
        'ارفع الصورة من جهازك أو اسحبها أو الصقها من الحافظة عبر Ctrl+V.',
        'انسخ الرابط المباشر أو كود التضمين المطلوب، أو حمّل رمز QR واحذف الرابط متى شئت.',
      ],
      faqs: [
        {
          question: 'هل أحتاج إلى تسجيل حساب لتحويل الصورة إلى رابط؟',
          answer:
            'لا، يمكنك رفع الصورة والحصول على الرابط المباشر وأكواد التضمين ورمز QR فوراً دون أي حساب.',
        },
        {
          question: 'ما صيغ الصور المسموح برفعها؟',
          answer:
            'تدعم الأداة صور JPG وPNG وWebP وGIF حتى 5 ميجابايت، مع خيار ضغط ذكي إلى WebP لتقليل الحجم قبل الرفع.',
        },
        {
          question: 'هل أستطيع حذف الصورة والرابط قبل انتهاء المدة؟',
          answer:
            'نعم، يتضمن كل رابط رمز حذف خاص محفوظ محلياً على جهازك لإزالة الصورة من الخادم فوراً بضغطة زر.',
        },
      ],
    },
    en: {
      name: 'Image to Link Converter',
      title: 'Image to Link Converter – Turn Images into Shareable URLs | Image Solutions',
      description:
        'Convert JPG, PNG, WebP, or GIF images into direct shareable URLs with ready-to-copy HTML, Markdown, BBCode, and CSS snippets, QR code download, and instant deletion.',
      keywords: [
        'image to link converter',
        'convert image to url online',
        'direct image link generator',
        'upload image get shareable link',
        'image url html markdown bbcode',
      ],
      h1: 'Convert Any Image into a Direct Shareable URL',
      intro:
        'Upload or paste (Ctrl+V) raster images to generate fast direct URLs, copy-ready HTML <img>, Markdown, BBCode, and CSS snippets, plus a scannable QR code with instant owner deletion.',
      steps: [
        'Choose your link expiration (1h, 24h, or 7d) and optional Smart WebP optimization.',
        'Upload an image file, drag & drop it, or paste a screenshot directly with Ctrl+V.',
        'Copy your direct link or embed snippet, download the QR code, or delete the link anytime.',
      ],
      faqs: [
        {
          question: 'Do I need an account to create a direct image link?',
          answer:
            'No signup required—upload or paste your image and get a direct shareable URL immediately.',
        },
        {
          question: 'Which image formats and sizes are accepted?',
          answer:
            'Supports JPG, PNG, WebP, and GIF up to 5 MB, with optional browser-side WebP compression to shrink large files first.',
        },
        {
          question: 'Can I delete my image link before it expires?',
          answer:
            'Yes—every uploaded link stores a private delete token locally in your browser so you can remove it anytime.',
        },
      ],
    },
  },

  'qr-barcode-reader': {
    slug: 'qr-barcode-reader',
    category: 'images',
    toolId: 'qr-barcode-reader',
    relatedSlugs: ['qr-code-image-generator', 'image-to-text-ocr', 'extract-image-colors'],
    ar: {
      name: 'قارئ ومحلل رموز QR والباركود من الصور',
      title: 'قارئ ومحلل QR Code والباركود من الصور والكاميرا مجانًا | حلول الصور',
      description:
        'اقرأ رموز QR والباركود من أي صورة (JPG, PNG, WebP) أو باللصق Ctrl+V أو عبر كاميرا الجهاز محليًا 100% واعرض الروابط وشبكات Wi-Fi وبطاقات الاتصال بأمان.',
      keywords: [
        'قارئ QR من الصور',
        'مسح الباركود أونلاين',
        'فحص رمز QR بالكاميرا',
        'تحليل بيانات Wi-Fi QR',
        'qr barcode reader online free',
      ],
      h1: 'قارئ ومحلل رموز QR Code والباركود من الصور والكاميرا',
      intro:
        'ارفع صورة رمز QR أو باركود (أو الصقها عبر Ctrl+V أو امسحها بالكاميرا) لاستخراج الرابط أو النص أو بيانات Wi-Fi أو بطاقة الاتصال vCard محليًا دون رفع أي صورة إلى الخادم.',
      steps: [
        'ارفع صورة الرمز (JPG, PNG, WebP) أو الصقها من الحافظة أو فعّل كاميرا الجهاز.',
        'يتعرف المحرك تلقائيًا على صيغة QR أو الباركود ويحلّل نوع المحتوى المستخرج.',
        'انسخ النتيجة فورًا أو افتح الرابط بأمان بعد التحقق من بروتوكول HTTP/HTTPS.',
      ],
      faqs: [
        {
          question: 'هل تعمل الأداة مع صور الباركود التقليدية بجانب QR Code؟',
          answer:
            'نعم، تدعم قراءة رموز QR وEAN-13 وEAN-8 وCode 128 وCode 39 وUPC وData Matrix وغيرها محليًا.',
        },
        {
          question: 'هل يفحص قارئ QR الروابط الخطرة قبل عرض زر الفتح؟',
          answer:
            'نعم، لا يعرض زر «فتح الرابط بأمان» إلا للروابط التي تبدأ بـ http:// أو https:// ويرفض روابط javascript: أو data:.',
        },
        {
          question: 'هل تُرفع صوري أو بث الكاميرا لأي خادم؟',
          answer:
            'لا إطلاقًا، تتم قراءة وتحليل الرموز بالكامل داخل ذاكرة المتصفح فقط.',
        },
      ],
    },
    en: {
      name: 'QR & Barcode Reader from Images',
      title: 'QR Code & Barcode Reader from Image or Camera Online Free | Image Solutions',
      description:
        'Scan and decode QR codes and 1D/2D barcodes from uploaded images, Ctrl+V paste, or live camera 100% locally—parse URLs, Wi-Fi, vCards, and text safely.',
      keywords: [
        'qr code reader from image',
        'online barcode scanner free',
        'decode qr code camera',
        'read wifi qr code browser',
        'local qr barcode decoder',
      ],
      h1: 'Read & Decode QR Codes and Barcodes from Images or Camera',
      intro:
        'Upload an image (JPG, PNG, WebP), paste via Ctrl+V, or use your device camera to decode QR codes and standard barcodes locally—extracting safe URLs, Wi-Fi credentials, vCards, and raw text with zero uploads.',
      steps: [
        'Upload a QR/barcode photo, paste directly from clipboard, or start live camera scanning.',
        'The local ZXing engine detects the format and structures URL, Wi-Fi, vCard, or text payloads.',
        'Copy decoded text in one click or open verified HTTP/HTTPS links safely.',
      ],
      faqs: [
        {
          question: 'Does it support 1D barcodes in addition to QR codes?',
          answer:
            'Yes, it decodes QR, EAN-13, EAN-8, UPC-A/E, Code 128, Code 39, Data Matrix, and more inside any modern browser.',
        },
        {
          question: 'Are dangerous QR link schemes blocked?',
          answer:
            'Yes, the Open Safe Link action only renders for verified `http://` and `https://` URLs.',
        },
        {
          question: 'Are uploaded photos or camera frames sent to a server?',
          answer:
            'Never. All image decoding and camera scanning execute 100% locally in your browser.',
        },
      ],
    },
  },

  'whatsapp-sticker-maker': {
    slug: 'whatsapp-sticker-maker',
    category: 'images',
    toolId: 'whatsapp-sticker-maker',
    relatedSlugs: ['remove-solid-background', 'favicon-generator', 'add-text-to-image'],
    ar: {
      name: 'صانع ملصقات واتساب وتيليجرام',
      title: 'صانع ملصقات واتساب وتيليجرام 512×512 مجاناً – محلي بالمتصفح | حلول الصور',
      description:
        'حوّل أي صورة إلى ملصق واتساب أو تيليجرام جاهز بمقاس 512×512 بصيغة WebP أو PNG مع حدود بيضاء وعزل الخلفية ونص مخصص محلياً داخل المتصفح.',
      keywords: [
        'صانع ملصقات واتساب',
        'تحويل صورة إلى ملصق تيليجرام',
        'ملصقات WebP مقاس 512×512',
        'ملصق واتساب بحدود بيضاء',
        'إنشاء ستيكرات واتساب مجاناً',
      ],
      h1: 'صانع ملصقات واتساب وتيليجرام بمقاس 512×512 مع حدود ونصوص مخصصة',
      intro:
        'صمّم ملصقات واتساب وتيليجرام جاهزة للنشر فوراً داخل متصفحك: قصّ ذكي بالأشكال (مربع/دائرة/قلب/نجمة)، عزل تلقائي للخلفية الصلبة، حدود بيضاء أو ملونة (Outline)، ونص عربي أو إنجليزي مع مراقبة فورية لحدود الحجم.',
      steps: [
        'ارفع صورة أو الصقها مباشرة (Ctrl+V) أو اختر قالب الملصق التجريبي.',
        'فعّل إزالة الخلفية الصلبة عند الحاجة، واختر الشكل ولون وسُمك الحد الخارجي وأضف نصك المخصص.',
        'اختر صيغة WebP أو PNG واضبط الجودة لتحقيق حجم أقل من 100 KB لواتساب أو 512 KB لتيليجرام ثم حمّل الملصق.',
      ],
      faqs: [
        {
          question: 'ما هي أبعاد وحجم الملصق المناسب لواتساب وتيليجرام؟',
          answer:
            'يتطلب كل من واتساب وتيليجرام مقاس 512×512 بكسل بخلفية شفافة. يوصي واتساب بحجم أقل من 100 KB بصيغة WebP، وتيليجرام بأقل من 512 KB بصيغة WebP أو PNG.',
        },
        {
          question: 'هل يمكنني إضافة حدود بيضاء خارجية (Die-Cut Outline) حول الملصق؟',
          answer:
            'نعم، يمكنك ضبط سُمك ولون الحد الخارجي والظل الخفيف فورياً لإبراز الملصق على الخلفيات الفاتحة والداكنة في المحادثات.',
        },
        {
          question: 'هل تُرفع صوري الشخصية إلى أي خادم أثناء إنشاء الملصق؟',
          answer:
            'لا مطلقاً، جميع خطوات عزل الخلفية والرسم والتصدير تعمل محلياً 100% داخل متصفحك دون رفع أي ملف.',
        },
      ],
    },
    en: {
      name: 'WhatsApp & Telegram Sticker Maker',
      title: 'Free WhatsApp & Telegram Sticker Maker (512×512 WebP/PNG) | Image Solutions',
      description:
        'Convert any photo into a ready 512×512 WebP or PNG sticker for WhatsApp and Telegram with white die-cut outline, background removal, and custom text locally.',
      keywords: [
        'whatsapp sticker maker',
        'telegram sticker creator',
        '512x512 webp sticker converter',
        'white outline sticker maker',
        'free custom sticker maker online',
      ],
      h1: 'Create 512×512 WhatsApp & Telegram Stickers with Outlines & Text',
      intro:
        'Turn any photo or illustration into a chat-ready 512×512 sticker 100% locally in your browser. Remove solid edges, pick shapes, add crisp white or colored die-cut outlines, layer bilingual captions, and monitor WhatsApp (100 KB) and Telegram (512 KB) size limits live.',
      steps: [
        'Upload an image, paste from clipboard (Ctrl+V), or load the built-in sample icon.',
        'Toggle edge background removal, choose a frame shape, tune outline width/color, and add optional caption text.',
        'Export as WebP or PNG while checking the live WhatsApp and Telegram file-size indicators.',
      ],
      faqs: [
        {
          question: 'What dimensions and file size do WhatsApp and Telegram require?',
          answer:
            'Both platforms expect transparent 512×512 px stickers. WhatsApp recommends WebP under 100 KB, while Telegram accepts WebP or PNG under 512 KB.',
        },
        {
          question: 'Can I add a classic white die-cut border around my sticker?',
          answer:
            'Yes, adjust the outline thickness, color, and optional drop shadow in real time so your sticker stands out in dark and light chats.',
        },
        {
          question: 'Are my photos uploaded to a server when making stickers?',
          answer:
            'Never. Background removal, outline rendering, captioning, and WebP/PNG encoding execute 100% locally inside your browser.',
        },
      ],
    },
  },

  'photo-colorizer-restorer': {
    slug: 'photo-colorizer-restorer',
    category: 'images',
    toolId: 'photo-colorizer-restorer',
    relatedSlugs: ['adjust-image-colors', 'image-filters', 'image-compare-slider'],
    ar: {
      name: 'تلوين وترميم الصور القديمة',
      title: 'تلوين الصور القديمة بالأبيض والأسود وترميمها محلياً مجاناً | حلول الصور',
      description:
        'رمّم الصور القديمة والباهتة ولوّن صور الأبيض والأسود وضبط التباين والسطوع والحدة وتقليل الضوضاء محلياً داخل المتصفح مع مقارنة قبل وبعد.',
      keywords: [
        'تلوين الصور القديمة',
        'ترميم صور الأبيض والأسود',
        'تحسين الصور الباهتة محلياً',
        'ضبط تباين ووضوح الصورة',
        'مقارنة قبل وبعد للصور',
      ],
      h1: 'تلوين الصور القديمة بالأبيض والأسود وترميم التباين والوضوح محلياً',
      intro:
        'أعِد الحياة للصور العائلية القديمة واللقطات الباهتة مباشرة داخل متصفحك: استعادة تلقائية للتباين والمدى الديناميكي (Auto-Levels)، تلوين لوني متدرج حسب الإضاءة (Split-Tone Colorization)، زيادة الحدة، تقليل التحبب، ومقارنة فورية قبل وبعد.',
      steps: [
        'ارفع صورة قديمة أو بالأبيض والأسود، أو الصقها، أو جرّب الصورة التراثية النموذجية.',
        'اختر أحد قوالب التلوين والترميم الستة أو عدّل السطوع والتباين والدفء والتشبع والحدة يدوياً.',
        'اسحب شريط المقارنة قبل وبعد للتأكد من النتيجة ثم نزّل الصورة بصيغة JPG أو PNG أو WebP.',
      ],
      faqs: [
        {
          question: 'كيف تعمل ميزة تلوين الصور بالأبيض والأسود محلياً بدون خادم؟',
          answer:
            'تستخدم الأداة خوارزمية معالجة بكسلات محلية تعتمد على تحليل الإضاءة (Luminance-Guided Split-Tone) لمزج تدرجات الظلال والدرجات المتوسطة والإضاءات العالية بأسلوب دافئ أو سينمائي أو كلاسيكي مع حفظ خصوصية صورك 100%.',
        },
        {
          question: 'هل تستطيع الأداة تحسين الصور الباهتة أو منخفضة التباين؟',
          answer:
            'نعم، يفعل خيار استعادة التباين التلقائي (Auto-Levels) تمديد المدى الديناميكي للظلال والإضاءات لإزالة طبقة البهتان واستعادة عمق الصورة.',
        },
        {
          question: 'هل يتم إرسال الصور العائلية القديمة إلى الإنترنت؟',
          answer:
            'لا إطلاقاً، تتم كامل عمليات الترميم والتلوين والتصدير داخل جهازك مباشرة ولا تُحفظ أي نسخة على أي خادم.',
        },
      ],
    },
    en: {
      name: 'Old Photo Colorizer & Restorer',
      title: 'Free B&W Photo Colorizer & Fade Restorer – 100% Local | Image Solutions',
      description:
        'Restore faded old photos, colorize black-and-white images, boost contrast and sharpness, reduce grain, and compare Before/After 100% locally in your browser.',
      keywords: [
        'old photo colorizer',
        'black and white photo restorer',
        'fix faded vintage photos',
        'photo contrast sharpness tool',
        'before after photo restore',
      ],
      h1: 'Restore Faded Photos & Colorize Black-and-White Pictures Locally',
      intro:
        'Revive vintage family snapshots and washed-out scans directly in your browser using auto-levels fade recovery, edge-friendly mild denoising, luminance-guided split-tone colorization presets, fine sharpness controls, and an interactive Before/After comparison slider.',
      steps: [
        'Upload an old or black-and-white image, paste from clipboard, or try the built-in vintage sample.',
        'Pick one of 6 restoration/colorization presets or fine-tune contrast, brightness, warmth, saturation, and sharpen sliders.',
        'Drag the Before/After divider to review the restoration and export as JPG, PNG, or WebP.',
      ],
      faqs: [
        {
          question: 'How does browser-local B&W photo colorization work?',
          answer:
            'It uses fast luminance-guided three-stop split-tone pixel mapping to blend rich shadows, natural midtones, and warm highlights—delivering artistic vintage colorization completely offline with zero AI server uploads.',
        },
        {
          question: 'Can it fix washed-out or foggy old scans?',
          answer:
            'Yes, enabling Auto-Levels stretches the image dynamic range across the full 0–255 spectrum to lift haze and restore crisp blacks and highlights.',
        },
        {
          question: 'Are my private family photos ever uploaded anywhere?',
          answer:
            'Never. Every pixel calculation and download runs 100% inside your browser memory.',
        },
      ],
    },
  },

  'passport-id-photo-maker': {
    slug: 'passport-id-photo-maker',
    category: 'images',
    toolId: 'passport-id-photo-maker',
    relatedSlugs: ['crop-image', 'resize-image', 'remove-solid-background'],
    ar: {
      name: 'صانع صور الجواز والهوية الشخصية',
      title: 'صانع صور الجواز والهوية 35×45 مم وورقة طباعة 300 DPI مجاناً | حلول الصور',
      description:
        'جهّز صور الجواز والتأشيرة والهوية بالمقاسات الرسمية (سعودي، شنغن، أمريكي، إماراتي، كندي) مع دليل حيوي وتبديل الخلفية وتصدير ورقة طباعة 4×6 أو A4 محلياً.',
      keywords: [
        'صانع صور الجواز',
        'مقاس صورة الجواز 35x45',
        'صورة هوية خلفية بيضاء',
        'ورقة طباعة صور شخصية 4x6',
        'تعديل صورة الفيزا الأمريكية 2x2',
      ],
      h1: 'صانع صور الجواز والهوية الشخصية بدقة 300 DPI وورقة طباعة جاهزة',
      intro:
        'حوّل صورتك الشخصية إلى صورة رسمية مطابقة لمقاسات الجوازات والتأشيرات (35×45 مم للسعودية وشنغن، 2×2 إنش لأمريكا، 40×60 مم للهوية الإماراتية) محلياً داخل متصفحك مع دليل محاذاة حيوي للوجه والعيون، تبديل لون الخلفية الصلبة، وتوليد ورقة طباعة جاهزة بمقاسات 4×6 أو 5×7 أو A4 مع خطوط قص.',
      steps: [
        'ارفع صورة شخصية بإضاءة متوازنة أو الصقها مباشرة أو جرّب النموذج الجاهز.',
        'اختر المقاس الرسمي للدولة وضبط التكبير وموضع الوجه بمحاذاة الدليل الحيوي للرأس والعيون والذقن.',
        'بدّل لون الخلفية عند الحاجة ثم حمّل الصورة المفردة (300 DPI) أو ورقة الطباعة المجمعة بضغطة واحدة.',
      ],
      faqs: [
        {
          question: 'ما المقاسات الرسمية المدعومة في صانع صور الجواز والهوية؟',
          answer:
            'يدعم صانع الصور مقاسات 35×45 مم (السعودية، شنغن، بريطانيا)، 51×51 مم / 2×2 إنش (الجواز والتأشيرة الأمريكية)، 40×60 مم (الهوية الإماراتية)، 50×70 مم (كندا)، ومقاس السيرة الذاتية المربع بدقة 300 DPI.',
        },
        {
          question: 'كيف أطبع عدة نسخ من الصورة الشخصية بتكلفة منخفضة؟',
          answer:
            'اختر تبويب «ورقة طباعة» ثم حدّد مقاس الورق (4×6 إنش أو 5×7 أو A4)، وستوزّع الأداة النسخ تلقائياً مع خطوط قص متقطعة جاهزة للطباعة المباشرة في أي مطبعة أو استوديو.',
        },
        {
          question: 'هل تُرفع صوري الشخصية أو الرسمية إلى أي خادم خارجي؟',
          answer:
            'لا إطلاقاً، تتم كامل عمليات القص والمحاذاة واستبدال الخلفية وتوليد ورقة الطباعة محلياً 100% داخل متصفحك.',
        },
      ],
    },
    en: {
      name: 'ID & Passport Photo Maker',
      title: 'Free Passport & ID Photo Maker (35×45 mm, 2×2 in, 300 DPI Print Sheet) | Image Solutions',
      description:
        'Create compliant passport, visa, and ID photos (35×45 mm EU/Saudi, 2×2 in US, 40×60 mm UAE) with biometric guides, solid backdrop switch, and 4×6/A4 print sheets locally.',
      keywords: [
        'passport photo maker',
        'id photo 35x45 mm online',
        'us visa 2x2 photo tool',
        'passport print sheet 4x6',
        'white background id photo maker',
      ],
      h1: 'Create Compliant 300 DPI Passport & ID Photos with Print Sheets',
      intro:
        'Frame, align, and export official passport, visa, and ID photos directly in your browser. Includes presets for Saudi/Schengen/EU (35×45 mm), US (2×2 in), UAE ID (40×60 mm), UK, Canada (50×70 mm), biometric crown/eye/chin guides, optional solid background replacement, and automatic multi-copy 4×6, 5×7, or A4 print sheets with cut lines.',
      steps: [
        'Upload a clear portrait photo, paste from clipboard, or preview using the built-in sample portrait.',
        'Pick your official country standard and align your head using the biometric crown, eye, and chin guides.',
        'Optionally replace a plain backdrop color, then download either the single 300 DPI photo or a tiled print sheet.',
      ],
      faqs: [
        {
          question: 'Which passport and visa photo sizes are supported?',
          answer:
            'Includes 35×45 mm (Saudi/Schengen/EU/UK), 2×2 in / 51×51 mm (US Passport & Visa), 40×60 mm (UAE ID), 50×70 mm (Canada), and 50×50 mm CV square—all rendered at crisp 300 DPI.',
        },
        {
          question: 'How does the multi-copy print sheet export work?',
          answer:
            'Switch to Print Sheet mode and choose 4×6 in, 5×7 in, or A4 paper. The tool tiles maximum copies automatically with optional dashed cut guides ready for local printing.',
        },
        {
          question: 'Are my personal ID or passport photos uploaded to any server?',
          answer:
            'Never. Every crop, color adjustment, backdrop replacement, and print-sheet export runs 100% locally in your browser.',
        },
      ],
    },
  },

  'images-to-gif-maker': {
    slug: 'images-to-gif-maker',
    category: 'images',
    toolId: 'images-to-gif-maker',
    relatedSlugs: ['image-converter', 'compress-image', 'photo-collage-maker'],
    ar: {
      name: 'صانع الصور المتحركة GIF',
      title: 'تحويل الصور إلى GIF متحرك أونلاين مجاناً – محلي بدون علامة مائية | حلول الصور',
      description:
        'اجمع عدة صور لتحويلها إلى ملف GIF89a متحرك محلياً داخل المتصفح مع التحكم بالسرعة والأبعاد وعدد الألوان وتأثير الذهاب والإياب (Boomerang) بدون علامة مائية.',
      keywords: [
        'تحويل الصور إلى GIF',
        'صانع صور متحركة GIF',
        'دمج صور في صورة متحركة',
        'إنشاء GIF بدون علامة مائية',
        'تعديل سرعة حركة GIF',
      ],
      h1: 'تحويل الصور المتعددة إلى GIF متحرك محلياً بدون علامة مائية',
      intro:
        'حوّل سلسلة من الصور الثابتة إلى ملف GIF89a متحرك عالي الجودة مباشرة داخل متصفحك: ترتيب مرن للإطارات، تحكم دقيق بسرعة الحركة (FPS)، اختيار الأبعاد وطريقة الملاءمة، عدد التكرارات، وضع الذهاب والإياب (Boomerang)، وضبط لوحة الألوان التكيفية لموازنة الجودة والحجم.',
      steps: [
        'أضف صورتين أو أكثر من جهازك (PNG/JPG/WebP) أو جرّب الإطارات النموذجية الجاهزة.',
        'رتّب تسلسل الإطارات واضبط الأبعاد وسرعة كل إطار وعدد الألوان وتأثير Boomerang عند الرغبة.',
        'اضغط «إنشاء ملف GIF المتحرك» لمعاينة الحركة الحقيقية وحجم الملف ثم حمّل ملف .gif فوراً.',
      ],
      faqs: [
        {
          question: 'هل تعمل أداة تحويل الصور إلى GIF دون رفع ملفاتي للإنترنت؟',
          answer:
            'نعم، يبني محرك GIF89a المدمج في المتصفح لوحة الألوان التكيفية وضغط LZW محلياً 100% ولا تغادر صورك جهازك أبدًا.',
        },
        {
          question: 'كيف أقلل حجم ملف GIF الناتج لسهولة مشاركته؟',
          answer:
            'خفّض أبعاد العرض والارتفاع قليلًا أو قلّل عدد ألوان اللوحة من 256 إلى 64 أو 128 لونًا لتحصل على حجم ملف أصغر مع حركة سلسة.',
        },
        {
          question: 'هل يضيف صانع GIF أي علامة مائية على الملف المتحرك؟',
          answer:
            'لا إطلاقًا، جميع ملفات GIF المصدّرة مجانية ونظيفة تمامًا دون أي شعار أو علامة مائية.',
        },
      ],
    },
    en: {
      name: 'Images to Animated GIF Maker',
      title: 'Free Images to Animated GIF Maker (GIF89a, No Watermark) | Image Solutions',
      description:
        'Combine multiple photos into an animated GIF89a locally in your browser. Reorder frames, set speed/FPS, loop count, Boomerang mode, and adaptive color palette with zero watermarks.',
      keywords: [
        'images to gif maker',
        'create animated gif online',
        'combine photos into gif',
        'free gif creator no watermark',
        'boomerang gif generator',
      ],
      h1: 'Combine Images into Animated GIFs 100% Locally with No Watermark',
      intro:
        'Assemble PNG, JPG, or WebP frames into crisp GIF89a animations entirely in your browser using an adaptive median-cut color palette and pure LZW encoding. Reorder frames, tune frame delay/FPS, resize output dimensions, toggle Boomerang reverse looping, and download clean watermark-free GIFs.',
      steps: [
        'Upload two or more images from your device or start with the built-in sample frames.',
        'Arrange frame order and configure output width/height, frame delay (ms), color palette size, loop count, and optional Boomerang mode.',
        'Click Generate Animated GIF to encode locally, preview the live animation and file size, and download your .gif file.',
      ],
      faqs: [
        {
          question: 'Are my photos uploaded to a server to encode the animated GIF?',
          answer:
            'Never. Color quantization, LZW compression, and GIF89a binary assembly execute 100% client-side inside your browser.',
        },
        {
          question: 'How do I shrink the final GIF file size?',
          answer:
            'Reduce the output pixel dimensions slightly or lower the Color Palette slider from 256 down to 128 or 64 colors to trim bytes while keeping motion smooth.',
        },
        {
          question: 'What does Boomerang Reverse Loop do?',
          answer:
            'It appends your middle frames in reverse order so the animation plays smoothly forward and backward instead of jumping abruptly from the last frame to the first.',
        },
      ],
    },
  },

  'electronic-signature-maker': {
    slug: 'electronic-signature-maker',
    category: 'images',
    toolId: 'electronic-signature-maker',
    relatedSlugs: ['sign-pdf', 'design-studio', 'watermark-image'],
    ar: {
      name: 'صانع التوقيع الإلكتروني الاحترافي',
      title: 'صانع التوقيع الإلكتروني شفاف PNG مجاناً – رسم أو كتابة محلياً | حلول الصور',
      description:
        'أنشئ توقيعاً إلكترونياً احترافياً بالرسم الانسيابي بالماوس أو اللمس أو بالكتابة بخطوط عربية وإنجليزية أنيقة، وصدّره بصيغة PNG شفافة أو SVG محلياً 100% مع التراجع والإعادة.',
      keywords: [
        'صانع التوقيع الإلكتروني',
        'إنشاء توقيع شفاف PNG',
        'رسم توقيع بالماوس أونلاين',
        'توقيع إلكتروني بخط عربي',
        'تصميم توقيع رقمي مجاني',
      ],
      h1: 'أنشئ توقيعك الإلكتروني الشفاف بالرسم أو الخط اليدوي محلياً 100%',
      intro:
        'لوحة توقيع إلكتروني ناعمة تعمل بالكامل داخل متصفحك دون رفع أي بيانات: ارسم بالماوس أو اللمس أو القلم مع تنعيم المنحنيات تلقائياً، أو اكتب اسمك وحوّله إلى توقيع بخطوط عربية وإنجليزية أنيقة، مع شريط التراجع والإعادة وتصدير PNG شفاف جاهز للمستندات والعقود.',
      steps: [
        'اختر وضع الرسم الحر بالماوس واللمس أو وضع الكتابة بالاسم وحدد لون الحبر وسُمك الخط أو نوع الخط اليدوي.',
        'راجع التوقيع واستخدم زرّي التراجع والإعادة (Undo/Redo) أسفل اللوحة لضبط الميلان وقوس التسطير.',
        'صدّر التوقيع بصيغة PNG شفافة عالية الوضوح (2x DPI) أو SVG متجهة أو انسخه مباشرة للحافظة.',
      ],
      faqs: [
        {
          question: 'هل يبقى توقيعي خاصاً ولا يُرفع لأي خادم؟',
          answer:
            'نعم، تتم جميع عمليات الرسم وتوليد الخطوط وقص الهوامش والتصدير محلياً 100% داخل متصفحك ولا يغادر توقيعك جهازك أبداً.',
        },
        {
          question: 'هل يمكنني تصدير التوقيع بخلفية شفافة لإضافته إلى Word أو PDF؟',
          answer:
            'بالتأكيد، ينتج زر «تصدير PNG شفاف» صورة مقصوصة تلقائياً بخلفية شفافة تماماً جاهزة للوضع على العقود والمستندات.',
        },
        {
          question: 'هل يدعم الأداة خطوطاً عربية لكتابة التوقيع؟',
          answer:
            'نعم، تتضمن خطوطاً عربية مثل الرقعة (Aref Ruqaa) والأميري إلى جانب خطوط توقيع إنجليزية انسيابية مع خيار قوس التسطير.',
        },
      ],
    },
    en: {
      name: 'Electronic Signature Maker',
      title: 'Free Electronic Signature Maker (Transparent PNG & SVG) | Image Solutions',
      description:
        'Draw smooth ink signatures by mouse or touch or type your name in calligraphic script. Export auto-trimmed transparent PNG or vector SVG 100% locally with 20-step Undo/Redo.',
      keywords: [
        'electronic signature maker',
        'transparent png signature',
        'draw signature online free',
        'handwritten signature generator',
        'digital signature creator svg',
      ],
      h1: 'Create Crisp Transparent Electronic Signatures 100% Locally',
      intro:
        'Design polished electronic signatures entirely inside your browser with zero uploads. Draw silky Bezier-smoothed strokes using mouse, touch, or stylus, or switch to Type mode with Arabic and English calligraphic fonts, then export auto-trimmed 2x transparent PNG, white-paper PNG, or standalone SVG.',
      steps: [
        'Choose Draw mode or Type mode and pick your ink color, stroke thickness, or handwritten script font.',
        'Refine your signature using the Undo/Redo bar directly below the canvas, slant slider, and optional underline flourish.',
        'Export an auto-trimmed transparent PNG for documents, white-background PNG, clipboard copy, or crisp vector SVG.',
      ],
      faqs: [
        {
          question: 'Is my handwritten signature uploaded anywhere?',
          answer:
            'No. Every stroke, font render, margin trim, and PNG/SVG export executes 100% client-side in your browser memory.',
        },
        {
          question: 'Can I download a transparent PNG ready for contracts?',
          answer:
            'Yes—Export Transparent PNG automatically removes blank edges around your strokes and outputs crisp 2x DPI alpha transparency.',
        },
        {
          question: 'How do Undo and Redo shortcuts work?',
          answer:
            'Click the Undo/Redo buttons directly under the canvas or press Ctrl+Z to undo and Ctrl+Y or Ctrl+Shift+Z to redo up to 20 steps.',
        },
      ],
    },
  },

  'printable-tear-off-flyer-maker': {
    slug: 'printable-tear-off-flyer-maker',
    category: 'images',
    toolId: 'printable-tear-off-flyer-maker',
    relatedSlugs: ['design-studio', 'photo-collage-maker', 'electronic-signature-maker'],
    ar: {
      name: 'صانع إعلانات الورق بأشرطة أرقام قابلة للقص',
      title: 'صانع إعلانات الورق A4 بأشرطة أرقام للقص PDF و PNG مجاناً | حلول الصور',
      description:
        'أنشئ ملصقاً إعلانياً جاهزاً للطباعة بمقاس A4 للبيع أو الإيجار أو المفقودات أو الخدمات مع أشرطة سفلية عمودية بأرقام الهاتف وخطوط قص بالمقص وتصدير PDF أو PNG محلياً.',
      keywords: [
        'صانع إعلانات ورقية A4',
        'ملصق بأشرطة أرقام للقص',
        'تصميم إعلان للبيع للطباعة',
        'إعلان مفقودات جاهز للطباعة',
        'tear off flyer maker',
      ],
      h1: 'صمم إعلانات ورقية A4 بأشرطة أرقام قابلة للقص والطباعة محلياً 100%',
      intro:
        'أداة عملية لتصميم ملصقات إعلانية ورقية جاهزة للطباعة فوراً على ورق A4: اختر نوع الإعلان (للبيع، للإيجار، مفقودات، خدمات، مطلوب)، أضف صورة وعنواناً وتفاصيل، وولّد تلقائياً أشرطة أرقام عمودية قابلة للقص باليد مع تصدير PDF أو PNG بدون أي علامة مائية.',
      steps: [
        'اختر قالب الإعلان المناسب (للبيع، للإيجار، مفقودات، خدمات) وحدد اتجاه اللغة عربي أو إنجليزي.',
        'أدخل العنوان والسعر والتفاصيل والموقع وارفع صورة اختيارية ثم حدد رقم الهاتف وعدد الأشرطة السفلية.',
        'اضبط المعاينة باستخدام التراجع والإعادة ثم حمّل ملف PDF جاهز للطباعة بمقاس A4 أو صورة PNG بدقة 2x.',
      ],
      faqs: [
        {
          question: 'هل ملف PDF الناتج جاهز للطباعة المباشرة على ورق A4؟',
          answer:
            'نعم، تُبنى الصفحة بمقاس A4 القياسي (210×297 ملم) مع هوامش واضحة وخطوط قص منقطة مناسبة لجميع الطابعات المنزلية والمكتبية.',
        },
        {
          question: 'هل يمكنني التحكم بعدد أشرطة الأرقام في أسفل الورقة؟',
          answer:
            'نعم، اختر من 4 إلى 10 أشرطة عمودية متساوية العرض مع إمكانية تدوير النص لأعلى أو لأسفل وإظهار رموز المقص.',
        },
        {
          question: 'هل تبقى صوري ورقم هاتفي داخل جهازي؟',
          answer:
            'نعم، تتم كافة خطوات التصميم والتوليد وتصدير PDF وPNG محلياً 100% داخل متصفحك ولا يُرفع أي ملف.',
        },
      ],
    },
    en: {
      name: 'Printable Tear-Off Flyer Maker',
      title: 'Free Printable Tear-Off Flyer Maker (A4 PDF & PNG Strips) | Image Solutions',
      description:
        'Design print-ready A4 flyers for sales, rentals, lost pets, or services with vertical tear-off phone strips and dashed cut guides. Export clean PDF or 2x PNG locally.',
      keywords: [
        'printable tear off flyer maker',
        'flyer with phone tabs pdf',
        'for sale poster a4 template',
        'lost pet flyer pull tabs',
        'local bulletin board flyer',
      ],
      h1: 'Create Print-Ready A4 Tear-Off Flyers with Phone Strips 100% Locally',
      intro:
        'Build crisp A4 flyers ready for neighborhood bulletin boards in minutes: pick a preset (For Sale, For Rent, Lost & Found, Services, Wanted, Notice), add an optional photo and bullet details, generate 4–10 rotated tear-off phone strips with dashed cut guides, and download clean A4 PDF or 2x PNG with zero watermarks.',
      steps: [
        'Select a flyer preset (For Sale, For Rent, Lost & Found, Services) and toggle Arabic RTL or English LTR layout.',
        'Fill in your headline, price/reward tag, details, location, optional photo, and tear-off phone strip settings.',
        'Refine using the Undo/Redo bar directly below the A4 preview, then export a printable PDF or 2x PNG.',
      ],
      faqs: [
        {
          question: 'Is the exported PDF sized accurately for A4 printing?',
          answer:
            'Yes—every flyer renders at exact A4 dimensions (210×297 mm) and packs directly into a crisp printable PDF using pdf-lib.',
        },
        {
          question: 'How many vertical phone strips can I add at the bottom?',
          answer:
            'Use the slider to generate between 4 and 10 evenly spaced tear-off tabs with optional scissors icons and dashed cut lines.',
        },
        {
          question: 'Are my photos and contact details uploaded anywhere?',
          answer:
            'Never. Layout rendering, PDF creation, and PNG exports run 100% client-side inside your browser.',
        },
      ],
    },
  },

  'excel-table-studio': {
    slug: 'excel-table-studio',
    category: 'excel',
    toolId: 'excel-table-studio',
    relatedSlugs: ['csv-to-excel', 'csv-list-cleaner', 'pdf-to-excel'],
    ar: {
      name: 'استوديو تصميم وتنسيق جداول Excel',
      title: 'استوديو تصميم جداول Excel أونلاين عربي (RTL) وتصدير XLSX | حلول Excel',
      description:
        'أنشئ جداول Excel احترافية مباشرة في المتصفح مع دعم RTL/LTR وسحب مقاسات الأعمدة والصفوف ودمج الخلايا وتصدير ملف XLSX حقيقي قابل للتعديل.',
      keywords: [
        'تصميم جدول اكسل',
        'محرر excel اونلاين',
        'تصدير xlsx عربي',
        'جداول rtl',
        'استوديو جداول excel',
      ],
      h1: 'استوديو تصميم وتنسيق جداول Excel الاحترافية',
      intro:
        'محرر جداول تفاعلي شبيه بـ Excel يعمل محلياً 100%: يدعم العربية والإنجليزية واتجاه RTL/LTR وتغيير المقاسات بالسحب ودمج الخلايا ورأس وتذييل الصفحة وتصدير XLSX حقيقي.',
      steps: [
        'اكتب القيم أو الصيغ مباشرة في الخلايا وحدد اتجاه الجدول RTL أو LTR.',
        'اسحب حدود الأعمدة والصفوف لتغيير المقاس لحظياً، وادمج الخلايا وأضف رأس وتذييل الصفحة.',
        'اضغط «تصدير Excel (.xlsx)» لتنزيل ملف إكسيل حقيقي يحفظ كافة التنسيقات.',
      ],
      faqs: [
        {
          question: 'هل ملف Excel الناتج حقيقي وقابل للتعديل؟',
          answer:
            'نعم، يتم توليده عبر مكتبة ExcelJS بصيغة XLSX أصلية تحفظ المقاسات والدمج والألوان والحدود والصيغ واتجاه الورقة.',
        },
        {
          question: 'هل يدعم الأداة اللغة العربية من اليمين لليسار (RTL)؟',
          answer:
            'نعم، يمكنك التبديل الفوري بين RTL وLTR ويُحفظ هذا الإعداد مباشرة داخل ورقة Excel المصدّرة.',
        },
        {
          question: 'هل تُرفع بياناتي أو جداولي لأي خادم؟',
          answer:
            'لا إطلاقاً؛ كافة عمليات التحرير والتنسيق وتوليد ملف XLSX تعمل محلياً 100% داخل متصفحك.',
        },
      ],
    },
    en: {
      name: 'Excel Table Studio',
      title: 'Excel Table Studio — Free Online RTL/LTR Spreadsheet Designer & XLSX Export',
      description:
        'Design editable Excel tables locally with RTL/LTR support, drag-to-resize columns and rows, cell merging, styling, headers/footers, and real .xlsx export.',
      keywords: [
        'excel table studio',
        'online xlsx editor',
        'spreadsheet designer',
        'rtl excel table maker',
        'export formatted xlsx',
      ],
      h1: 'Interactive Excel Table Studio & XLSX Designer',
      intro:
        'Build polished spreadsheets 100% locally in your browser with RTL/LTR toggling, live drag resizing, cell merging, print headers and footers, Undo/Redo, and genuine ExcelJS .xlsx export.',
      steps: [
        'Type values or native Excel formulas directly in cells and choose RTL or LTR direction.',
        'Drag column and row borders to resize live, merge cells, apply styles, and set header/footer text.',
        'Click Export Excel (.xlsx) to download a real editable workbook preserving every setting.',
      ],
      faqs: [
        {
          question: 'Is the downloaded file a genuine editable .xlsx workbook?',
          answer:
            'Yes. It is generated via ExcelJS preserving column widths, row heights, merged cells, colors, borders, formulas, and RTL/LTR sheet views.',
        },
        {
          question: 'Does the editor preserve print headers and footers?',
          answer:
            'Yes. Text entered in the Page Header and Page Footer boxes appears live above/below the grid and exports directly into Excel headerFooter settings.',
        },
        {
          question: 'Are my tables uploaded to any external server?',
          answer:
            'Never. Editing, formatting, Undo/Redo, and .xlsx generation all execute 100% client-side in your browser.',
        },
      ],
    },
  },

  'color-contrast-checker': {
    slug: 'color-contrast-checker',
    category: 'color-design',
    toolId: 'color-contrast-checker',
    relatedSlugs: ['image-color-picker', 'extract-image-colors', 'image-converter'],
    ar: {
      name: 'مدقق تباين الألوان الاحترافي',
      title: 'مدقق تباين الألوان (WCAG 2.1 AA/AAA) مع إصلاح تلقائي | حلول الألوان والتصميم',
      description:
        'احسب نسبة التباين بين لون النص والخلفية بصيغ HEX وRGB وHSL وفق معايير WCAG 2.1 مع معاينة حية عربية وإنجليزية وزر إصلاح التباين تلقائياً محلياً.',
      keywords: [
        'مدقق تباين الألوان',
        'فحص تباين wcag 2.1',
        'تباين النص والخلفية',
        'اختبار وضوح الألوان aa aaa',
        'إصلاح التباين تلقائياً',
      ],
      h1: 'مدقق تباين الألوان الاحترافي وفق معايير WCAG 2.1',
      intro:
        'افحص تباين ألوان تصميمك محلياً 100%: يدعم إدخال HEX وRGB وHSL والتبديل الفوري، مع حساب دقيق لنسبة التباين ونتائج AA وAAA ومعاينة عربية وإنجليزية حية وإصلاح تلقائي.',
      steps: [
        'اختر لون النص ولون الخلفية بصيغة HEX أو RGB أو HSL، أو بدّل بينهما فوراً بضغطة واحدة.',
        'راجع نسبة التباين الدقيقة وحالة اجتياز معايير WCAG 2.1 (AA وAAA) وعاين النصوص العربية والإنجليزية والأزرار مباشرة.',
        'عند عدم الاجتياز اضغط «إصلاح التباين تلقائياً» لتطبيق أقرب درجة لون ناجحة ثم انسخ كود CSS الجاهز.',
      ],
      faqs: [
        {
          question: 'ما هي النسبة المطلوبة لاجتياز معايير WCAG 2.1 AA وAAA؟',
          answer:
            'يتطلب معيار AA نسبة 4.5:1 للنص العادي و3.0:1 للنص الكبير وعناصر الواجهة، بينما يتطلب معيار AAA نسبة 7.0:1 للنص العادي و4.5:1 للنص الكبير.',
        },
        {
          question: 'كيف يقترح زر «إصلاح التباين تلقائياً» اللون البديل؟',
          answer:
            'يقوم المحرك بتعديل درجة الإضاءة فقط في نموذج HSL مع الحفاظ على صبغة اللون الأساسية وتشبعه لاختيار أقرب درجة ناجحة بصرياً.',
        },
        {
          question: 'هل تعمل أداة فحص التباين بدون رفع أي بيانات أو بدون إنترنت؟',
          answer:
            'نعم، جميع الحسابات والمعاينات والاقتراحات تنفذ محلياً بالكامل داخل متصفحك بسرعة وخصوصية تامة.',
        },
      ],
    },
    en: {
      name: 'Color Contrast Checker',
      title: 'Color Contrast Checker (WCAG 2.1 AA & AAA) with Auto-Fix | Color & Design',
      description:
        'Check WCAG 2.1 AA/AAA color contrast ratios across HEX, RGB, and HSL with live Arabic/English previews, instant swap, and hue-preserving auto-fix suggestions.',
      keywords: [
        'color contrast checker',
        'wcag 2.1 aa aaa',
        'contrast ratio calculator',
        'auto fix color contrast',
        'accessibility color tester',
      ],
      h1: 'WCAG 2.1 Color Contrast Checker & Auto-Fix Studio',
      intro:
        'Verify accessible text and background combinations 100% locally in HEX, RGB, or HSL with instant color swapping, live Arabic/English previews, and automatic hue-preserving fixes.',
      steps: [
        'Choose or type foreground text and background colors in HEX, RGB, or HSL, and swap them anytime.',
        'Inspect the exact contrast ratio, WCAG 2.1 AA/AAA compliance badges, and live bilingual typography and button previews.',
        'Click Auto-Fix Contrast on failing combinations to apply the closest passing shade and copy the ready CSS snippet.',
      ],
      faqs: [
        {
          question: 'What contrast ratios are required for WCAG 2.1 AA and AAA?',
          answer:
            'Level AA requires 4.5:1 for normal text and 3.0:1 for large text and UI components. Level AAA requires 7.0:1 for normal text and 4.5:1 for large text.',
        },
        {
          question: 'How does the Auto-Fix Contrast feature choose a passing color?',
          answer:
            'It adjusts lightness in HSL space while keeping the original hue and saturation intact to find the closest accessible shade.',
        },
        {
          question: 'Are my colors processed locally inside the browser?',
          answer:
            'Yes. Every contrast calculation, preview update, and auto-fix runs 100% client-side with zero uploads.',
        },
      ],
    },
  },

  'image-color-picker': {
    slug: 'image-color-picker',
    category: 'color-design',
    toolId: 'image-color-picker',
    relatedSlugs: ['color-contrast-checker', 'extract-image-colors', 'image-converter'],
    ar: {
      name: 'منتقي الألوان من الصور',
      title: 'منتقي الألوان من الصور (قطارة وعدسة مكبرة + باليتة PNG) | حلول الألوان والتصميم',
      description:
        'التقط ألوان البكسلات من أي صورة بقطارة وعدسة مكبرة دقيقة، استخرج أبرز 8 ألوان سائدة بصيغ HEX وRGB وHSL وCMYK وصدّر باليتة PNG احترافية محلياً.',
      keywords: [
        'منتقي الألوان من الصور',
        'قطارة الألوان اونلاين',
        'استخراج 8 ألوان من صورة',
        'معرفة كود اللون من الصورة',
        'تصدير باليتة ألوان png',
      ],
      h1: 'منتقي الألوان من الصور مع عدسة مكبرة وتصدير باليتة PNG',
      intro:
        'ارفع أو اسحب أي صورة والتقط ألوان البكسلات بدقة عبر عدسة مكبرة (11×11)، واستخرج تلقائياً أبرز 8 ألوان سائدة مع نسخ أكواد HEX وRGB وHSL وCMYK وتصدير PNG محلياً.',
      steps: [
        'ارفع أو اسحب وأفلت أي صورة (PNG / JPG / WebP / GIF) أو اختر إحدى الصور النموذجية الجاهزة.',
        'مرّر المؤشر لإظهار العدسة المكبرة الدقيقة واضغط لالتقاط أي بكسل، أو اضغط «استخراج أبرز 8 ألوان» تلقائياً.',
        'انسخ الأكواد بصيغ HEX وRGB وHSL وCMYK أو متغيرات CSS، ثم اضغط «تصدير باليتة PNG» لحفظ لوحة الألوان.',
      ],
      faqs: [
        {
          question: 'هل تُرفع صوري إلى خادم خارجي عند استخراج الألوان؟',
          answer:
            'لا إطلاقاً؛ قراءة البكسلات وتشغيل خوارزمية استخراج الألوان وتصدير صورة الباليتة PNG تتم محلياً 100% داخل متصفحك.',
        },
        {
          question: 'هل تحتوي القطارة على عدسة مكبرة لرؤية البكسلات بدقة؟',
          answer:
            'نعم، تعرض العدسة المكبرة شبكة مكبّرة 11×11 بكسل مع علامة تصويب دقيقة وإحداثيات البكسل وكود HEX لحظياً أثناء حركة الماوس.',
        },
        {
          question: 'ما هي صيغ الأكواد والتصدير المدعومة في الأداة؟',
          answer:
            'تدعم الأداة نسخ كل لون بصيغ HEX وRGB وHSL وCMYK بالإضافة لنسخ متغيرات CSS وتصدير باليتة الألوان كصورة PNG بدقة 1280×720.',
        },
      ],
    },
    en: {
      name: 'Image Color Picker',
      title: 'Image Color Picker — Eyedropper Loupe, Top 8 Colors & PNG Export',
      description:
        'Pick exact pixel colors from any image with a magnified eyedropper loupe, extract top 8 dominant colors, copy HEX/RGB/HSL/CMYK, and export a PNG palette locally.',
      keywords: [
        'image color picker',
        'eyedropper pixel loupe',
        'extract dominant colors',
        'copy hex rgb hsl cmyk',
        'export color palette png',
      ],
      h1: 'Precision Image Color Picker, Eyedropper & Palette Extractor',
      intro:
        'Sample exact pixels locally from any image using a zoomed 11×11 pixel loupe, auto-extract the top 8 dominant colors, copy HEX/RGB/HSL/CMYK values, and export a crisp PNG palette card.',
      steps: [
        'Upload or drag-and-drop any PNG, JPG, WebP, or GIF image (or pick a built-in sample photo).',
        'Hover over the canvas to inspect individual pixels with the magnifier loupe and click to capture, or click Extract Top 8 Colors.',
        'Copy HEX, RGB, HSL, CMYK, or CSS variables in one click, then download your palette via Export Palette as PNG.',
      ],
      faqs: [
        {
          question: 'Are my photos uploaded anywhere during color sampling?',
          answer:
            'Never. Image decoding, pixel sampling, k-means color extraction, and PNG palette rendering all run 100% locally in your browser.',
        },
        {
          question: 'Does the eyedropper include a zoomed pixel magnifier?',
          answer:
            'Yes. Moving your cursor displays an 11×11 magnified pixel grid with a crosshair, coordinates, and live HEX readout.',
        },
        {
          question: 'Which color code and export formats are supported?',
          answer:
            'Every swatch supports instant copying in HEX, RGB, HSL, and CMYK, plus batch CSS variables and downloadable 1280×720 PNG palette cards.',
        },
      ],
    },
  },

  'color-palette-generator': {
    slug: 'color-palette-generator',
    category: 'color-design',
    toolId: 'color-palette-generator',
    relatedSlugs: ['color-contrast-checker', 'image-color-picker', 'extract-image-colors'],
    ar: {
      name: 'مولد ومكتبة لوحات الألوان',
      title: 'مولد ومكتبة لوحات الألوان (40 لوحة + محاكي عمى الألوان) | حلول الألوان والتصميم',
      description:
        'ولّد 5 ألوان متناسقة بزر المسطرة مع قفل وتعديل الألوان بصيغ HEX/RGB/HSL ومحاكي عمى الألوان ومكتبة 40 لوحة جاهزة وتصدير PNG وCSS وTailwind وJSON محلياً.',
      keywords: [
        'مولد لوحات الألوان',
        'مكتبة لوحات ألوان جاهزة',
        'محاكي عمى الألوان',
        'تصدير ألوان tailwind و css',
        'توليد باليتة ألوان متناسقة',
      ],
      h1: 'مولد ومكتبة لوحات الألوان مع محاكي عمى الألوان',
      intro:
        'استوديو مستقل يولّد 5 ألوان متناسقة بضغطة زر أو المسطرة (Spacebar) مع القفل والتعديل الدقيق ومحاكي عمى الألوان ومكتبة من 40 لوحة جاهزة وتصدير PNG وCSS وTailwind وJSON محلياً 100%.',
      steps: [
        'اضغط زر المسطرة (Spacebar) أو زر التوليد لإنشاء 5 ألوان متناسقة، واقفل الألوان المفضلة لإبقائها ثابتة.',
        'عدّل أي درجة لون عبر HEX أو RGB أو HSL، أو تصفح تبويب المكتبة لتطبيق أي لوحة من اللوحات الـ 40 الجاهزة فوراً.',
        'تحقق من وضوح الألوان بمحاكاة عمى الألوان، ثم صدّر اللوحة كصورة PNG أو انسخ كود CSS Variables أو Tailwind Config أو JSON.',
      ],
      faqs: [
        {
          question: 'كيف يختلف هذا المولد عن أداة استخراج الألوان من الصور؟',
          answer:
            'منتقي الألوان يستخلص الألوان من صورة ترفعها، بينما هذا المولد يبتكر لوحات جديدة بقواعد التناغم اللوني ويوفر مكتبة من 40 لوحة جاهزة ومحاكي عمى الألوان وتصدير Tailwind/CSS/JSON.',
        },
        {
          question: 'ما هي أوضاع محاكي عمى الألوان المتاحة؟',
          answer:
            'يتضمن المحاكي 4 أوضاع علمية: Protanopia (عمى الأحمر) وDeuteranopia (عمى الأخضر) وTritanopia (عمى الأزرق) وAchromatopsia (الأحادية الرمادية).',
        },
        {
          question: 'ما صيغ التصدير المدعومة في الأداة؟',
          answer:
            'يمكنك تنزيل اللوحة كصورة PNG عالية الدقة (1400×760) أو نسخ الأكواد مباشرة كـ CSS Variables أو Tailwind Config أو JSON.',
        },
      ],
    },
    en: {
      name: 'Color Palette Generator & Library',
      title: 'Color Palette Generator & 40-Palette Library — CVD Simulator & Export',
      description:
        'Generate harmonious 5-color palettes via Spacebar with color locking, HEX/RGB/HSL editing, color blindness simulation, 40 curated palettes, and PNG/CSS/Tailwind/JSON export.',
      keywords: [
        'color palette generator',
        'curated color palette library',
        'color blindness simulator',
        'tailwind palette export',
        'css variables color generator',
      ],
      h1: 'Interactive Color Palette Generator & 40-Palette Library',
      intro:
        'Create harmonious 5-color palettes via Spacebar 100% locally with swatch locking, column editing, 4-mode color blindness simulation, 40 unique curated palettes, and PNG/CSS/Tailwind/JSON export.',
      steps: [
        'Press Spacebar or click Generate to craft 5 harmonious colors, and lock favorite columns so they remain fixed.',
        'Fine-tune any swatch in HEX, RGB, or HSL, add or remove columns (2–8), or load any of the 40 unique library palettes.',
        'Audit perception with the Color Blindness Simulator, then export as a 1400×760 PNG card or copy CSS Variables, Tailwind Config, or JSON.',
      ],
      faqs: [
        {
          question: 'How is this different from Image Color Picker?',
          answer:
            'Image Color Picker samples pixels from uploaded photos, while this generator creates original harmonious palettes from color theory, includes 40 curated palettes, simulates color blindness, and exports Tailwind/CSS/JSON.',
        },
        {
          question: 'Which color blindness simulation modes are included?',
          answer:
            'It simulates Protanopia, Deuteranopia, Tritanopia, and Achromatopsia in real time directly on your palette columns.',
        },
        {
          question: 'What export formats can I use?',
          answer:
            'Download a crisp 1400×760 PNG palette poster or copy ready-to-paste CSS Variables, Tailwind Config, and JSON locally.',
        },
      ],
    },
  },

  'css-gradient-generator': {
    slug: 'css-gradient-generator',
    category: 'color-design',
    toolId: 'css-gradient-generator',
    relatedSlugs: ['color-palette-generator', 'color-contrast-checker', 'image-color-picker'],
    ar: {
      name: 'مولد ومكتبة التدرجات اللونية',
      title: 'مولد ومكتبة التدرجات اللونية CSS (36 تدرج + تصدير PNG/JPG) | حلول الألوان والتصميم',
      description:
        'أنشئ تدرجات Linear وRadial وConic بنقاط ألوان متعددة وتحكم بالزاوية والشفافية، مع مكتبة 36 تدرجاً جاهزاً ونسخ CSS وتنزيل PNG أو JPG بأبعاد مخصصة.',
      keywords: [
        'مولد التدرجات اللونية',
        'تدرجات CSS جاهزة',
        'مكتبة تدرجات ألوان',
        'تحميل تدرج لوني PNG JPG',
        'تدرج خطي ودائري ومخروطي',
      ],
      h1: 'مولد ومكتبة التدرجات اللونية CSS مع تصدير PNG وJPG',
      intro:
        'استوديو متكامل يعمل محلياً 100% لإنشاء وتعديل تدرجات Linear وRadial وConic بنقاط ألوان متعددة وشفافية دقيقة، مع مكتبة 36 تدرجاً جاهزاً ونسخ CSS وتنزيل صور PNG/JPG بأبعاد مخصصة.',
      steps: [
        'اختر نوع التدرج (Linear أو Radial أو Conic)، وأضف نقاط الألوان مع التحكم بالزاوية والموقع والشفافية.',
        'استخدم زري العكس أو العشوائية، أو اختر أي تدرج من مكتبة الـ 36 تدرجاً جاهزاً للتعديل الفوري بضغطة واحدة.',
        'انسخ كود CSS الجاهز أو Tailwind، أو حمّل التدرج كصورة PNG أو JPG بالأبعاد التي تحددها.',
      ],
      faqs: [
        {
          question: 'ما أنواع التدرجات المدعومة في مولد التدرجات اللونية؟',
          answer:
            'يدعم الاستوديو التدرجات الخطية (Linear) والدائرية (Radial) والمخروطية (Conic) مع خيار التكرار (Repeating) والتحكم الدقيق في الزاوية والمركز.',
        },
        {
          question: 'كم تدرجاً جاهزاً تضم مكتبة التدرجات؟',
          answer:
            'تضم المكتبة 36 تدرجاً لونياً احترافياً وغير مكرر مصنفة في 6 فئات: غروب، محيط، نيون، بنفسجي، باستيل، وداكن.',
        },
        {
          question: 'هل يمكنني تنزيل التدرج كصورة PNG أو JPG بمقاسات مخصصة؟',
          answer:
            'نعم، يمكنك التصدير بمقاسات جاهزة مثل 1920×1080 و1080×1080 أو أي أبعاد مخصصة بين 100 و4096 بكسل مع حفظ الشفافية في PNG.',
        },
      ],
    },
    en: {
      name: 'CSS Gradient Generator & Library',
      title: 'CSS Gradient Generator & 36-Gradient Library — PNG/JPG Export',
      description:
        'Create Linear, Radial, and Conic CSS gradients with multi-stop opacity controls, 36 curated gradients, one-click CSS copy, and custom-size PNG/JPG export.',
      keywords: [
        'css gradient generator',
        'gradient library',
        'linear radial conic gradient',
        'export gradient png jpg',
        'tailwind gradient generator',
      ],
      h1: 'CSS Gradient Generator & 36-Gradient Library',
      intro:
        'Design Linear, Radial, and Conic CSS gradients 100% locally with multi-stop opacity editing, 36 unique curated presets, fullscreen preview, one-click CSS copy, and custom-dimension PNG/JPG export.',
      steps: [
        'Pick Linear, Radial, or Conic mode, manage color stops, and dial in exact angles, positions, and alpha opacity.',
        'Click Reverse or Randomize for instant variations, or apply any of the 36 curated library gradients in one click.',
        'Copy ready CSS or Tailwind code, or download your gradient as a PNG or JPG image at any custom size up to 4096 px.',
      ],
      faqs: [
        {
          question: 'Which CSS gradient types are supported?',
          answer:
            'All three standard CSS gradient modes are supported—Linear, Radial, and Conic—plus an optional Repeating toggle and origin positioning.',
        },
        {
          question: 'How many curated gradients are in the library?',
          answer:
            'The library includes 36 unique, categorized gradients across Sunset, Ocean, Neon, Violet, Pastel, and Dark collections.',
        },
        {
          question: 'Can I export gradients as custom-size PNG or JPG files?',
          answer:
            'Yes. Export presets like 1920×1080 and 1080×1080 or enter custom widths and heights from 100 to 4096 pixels; PNG preserves full transparency.',
        },
      ],
    },
  },

  'color-wheel-meanings': {
    slug: 'color-wheel-meanings',
    category: 'color-design',
    toolId: 'color-wheel-meanings',
    relatedSlugs: ['color-palette-generator', 'css-gradient-generator', 'color-contrast-checker'],
    ar: {
      name: 'عجلة الألوان التفاعلية ومعاني الألوان',
      title: 'عجلة الألوان التفاعلية ومعاني الألوان (تناسق هندسي وسيكولوجية) | حلول الألوان والتصميم',
      description:
        'استخرج التناسقات الهندسية الخمسة من عجلة HSL التفاعلية مع معاينة واجهة حية ودليل شامل لمعاني وسيكولوجية الألوان واستخداماتها في العلامات التجارية محلياً.',
      keywords: [
        'عجلة الألوان التفاعلية',
        'معاني الألوان في التصميم',
        'سيكولوجية الألوان',
        'التناسق اللوني الهندسي',
        'دائرة الألوان HSL',
      ],
      h1: 'عجلة الألوان التفاعلية ومعاني وسيكولوجية الألوان',
      intro:
        'استكشف التناسقات الهندسية الخمسة (Complementary, Analogous, Triadic, Tetradic, Split) عبر عجلة HSL تفاعلية مع معاينة واجهة مصغرة ودليل شامل لمعاني 10 ألوان أساسية و50 درجة جاهزة للنسخ محلياً 100%.',
      steps: [
        'انقر أو اسحب داخل عجلة ألوان HSL لاختيار اللون الأساسي وضبط الدرجة والتشبع والإضاءة بدقة.',
        'اختر نوع التناسق الهندسي، وانسخ أكواد HEX/RGB/HSL/CMYK أو CSS Variables وJSON، وعاين النتيجة في الواجهة المصغرة.',
        'انتقل إلى قسم معاني وسيكولوجية الألوان لاكتشاف الدلالات النفسية ومجالات العلامات التجارية وأشهر الدرجات القابلة للنسخ.',
      ],
      faqs: [
        {
          question: 'ما التناسقات الهندسية المتوفرة في عجلة الألوان؟',
          answer:
            'تدعم العجلة التناسق المتكامل (Complementary)، المتجاور (Analogous)، الثلاثي (Triadic)، الرباعي (Tetradic)، والمكمل المنقسم (Split-Complementary).',
        },
        {
          question: 'كم لوناً يغطيه قسم معاني وسيكولوجية الألوان؟',
          answer:
            'يغطي 10 ألوان أساسية مع الدلالات النفسية، مجالات العلامات التجارية، نصائح التوازن، و50 درجة لون شهيرة جاهزة للنسخ أو الفتح على العجلة.',
        },
        {
          question: 'هل تتوفر معاينة تطبيق التناسق على واجهة حقيقية؟',
          answer:
            'نعم، تعرض الأداة معاينة مصغرة حية لبطاقة وشريط تنقل وزر إجراء ومؤشر بياني مع إمكانية التبديل بين الخلفية الداكنة والفاتحة.',
        },
      ],
    },
    en: {
      name: 'Interactive Color Wheel & Meanings',
      title: 'Interactive Color Wheel & Psychology Meanings — 5 Harmony Modes',
      description:
        'Generate Complementary, Analogous, Triadic, Tetradic, and Split-Complementary harmonies on an interactive HSL wheel with live UI preview and color psychology guide.',
      keywords: [
        'interactive color wheel',
        'color harmony generator',
        'color psychology meanings',
        'hsl color wheel',
        'branding color meanings',
      ],
      h1: 'Interactive HSL Color Wheel & Color Psychology Guide',
      intro:
        'Discover 5 geometric color harmonies on a precision HSL color wheel, preview schemes live in a mini UI mockup, and explore the psychology and branding uses of 10 core colors and 50 shades 100% locally.',
      steps: [
        'Drag or click inside the HSL wheel to pick your base hue and saturation, or dial in exact Hue, Saturation, Lightness, and HEX values.',
        'Switch between Complementary, Analogous, Triadic, Tetradic, and Split-Complementary harmonies, copy codes, and preview on the mini UI card.',
        'Explore the Color Psychology & Meanings tab to inspect emotional associations, industry uses, and 50 copyable shades.',
      ],
      faqs: [
        {
          question: 'Which harmony rules does the color wheel calculate?',
          answer:
            'It computes Complementary, Analogous, Triadic, Tetradic, and Split-Complementary schemes dynamically with live SVG wheel overlays.',
        },
        {
          question: 'What is included in the Color Psychology section?',
          answer:
            'It profiles 10 core colors across warm, cool, and neutral families with psychological effects, branding use cases, caution tips, and 50 popular copyable shades.',
        },
        {
          question: 'Can I preview harmonies on a real UI layout?',
          answer:
            'Yes. The built-in Mini UI Design Preview applies your harmony directly onto a navbar, hero card, CTA button, and mini chart in dark or light mode.',
        },
      ],
    },
  },

  'color-converter-shades': {
    slug: 'color-converter-shades',
    category: 'color-design',
    toolId: 'color-converter-shades',
    relatedSlugs: ['color-palette-generator', 'color-contrast-checker', 'color-wheel-meanings'],
    ar: {
      name: 'محول صيغ الألوان الشامل ودرجات التظليل',
      title: 'محول صيغ الألوان الشامل ودرجات التظليل (HEX/RGB/OKLCH + Tailwind 50–950)',
      description:
        'حوّل فوراً بين HEX وRGB وRGBA وHSL وHSLA وCMYK وOKLCH وأقرب اسم Tailwind، وولّد سلم 11 درجة (50–950) مع نسخ CSS Variables وTailwind Config محلياً.',
      keywords: [
        'محول صيغ الألوان',
        'تحويل HEX إلى RGB و OKLCH',
        'مولد درجات تظليل 50-950',
        'أسماء ألوان Tailwind CSS',
        'تصدير درجات اللون CSS Variables',
      ],
      h1: 'محول صيغ الألوان الشامل ومولد درجات التظليل 50–950',
      intro:
        'حوّل أي لون لحظياً بين 8 صيغ احترافية (HEX, RGB, RGBA, HSL, HSLA, CMYK, OKLCH, Tailwind Color Name) وولّد سلم تظليل وتفتيح متدرج من 50 إلى 950 مع نسخ CSS Variables وTailwind Config بضغطة واحدة محلياً 100%.',
      steps: [
        'أدخل اللون بأي صيغة (HEX أو RGB أو HSL أو OKLCH) أو اختره من منتقي الألوان مع ضبط الشفافية Alpha.',
        'انسخ أي صيغة من الصيغ الثماني مباشرة وتحقق من أقرب اسم لون مطابق في Tailwind CSS.',
        'انسخ أي درجة من سلم 50–950 أو صدّر السلم كاملاً بصيغة CSS Variables أو Tailwind Config أو @theme أو JSON.',
      ],
      faqs: [
        {
          question: 'ما صيغ الألوان المدعومة في المحول؟',
          answer:
            'يحوّل المحول فورياً بين 8 صيغ: HEX وRGB وRGBA وHSL وHSLA وCMYK وOKLCH وأقرب اسم لون قياسي في Tailwind CSS.',
        },
        {
          question: 'كيف يتم توليد درجات التظليل من 50 إلى 950؟',
          answer:
            'يستخدم المحول معادلات OKLCH الإدراكية لتوليد 11 درجة متناسقة بصرياً تحاكي سلم ألوان Tailwind CSS مع الحفاظ على درجة اللون الأصلية.',
        },
        {
          question: 'هل يمكنني تصدير السلم لمشاريع Tailwind أو CSS؟',
          answer:
            'نعم، يمكنك النسخ بضغطة واحدة كـ CSS Variables أو Tailwind v3 Config أو Tailwind v4 @theme أو JSON باسم متغير مخصص.',
        },
      ],
    },
    en: {
      name: 'Universal Color Converter & Shades Generator',
      title: 'Universal Color Converter (HEX/RGB/HSL/CMYK/OKLCH) & Tailwind Shades',
      description:
        'Convert between HEX, RGB, RGBA, HSL, HSLA, CMYK, OKLCH, and closest Tailwind color name, and generate 11-stop 50–950 shade scales locally.',
      keywords: [
        'color converter oklch',
        'tailwind shades generator',
        'hex rgb hsl cmyk converter',
        'closest tailwind color name',
        '50 to 950 color scale',
      ],
      h1: 'Universal Color Converter & 50–950 Shade Scale Generator',
      intro:
        'Convert instantly across 8 color formats (HEX, RGB, RGBA, HSL, HSLA, CMYK, OKLCH, and Tailwind Color Name) and generate balanced 11-stop 50–950 shade ramps ready for CSS Variables or Tailwind Config.',
      steps: [
        'Type or paste any HEX, RGB/RGBA, HSL/HSLA, or OKLCH color—or use the picker—and tune Alpha opacity.',
        'Copy any of the 8 converted formats in one click and check the closest matching Tailwind CSS color name.',
        'Click any swatch from 50 to 950 or copy the full ramp as CSS Variables, Tailwind Config, Tailwind v4 @theme, or JSON.',
      ],
      faqs: [
        {
          question: 'Which color formats does this converter support?',
          answer:
            'It converts instantly between HEX, RGB, RGBA, HSL, HSLA, CMYK, OKLCH, and the closest standard Tailwind CSS color name.',
        },
        {
          question: 'How is the 50–950 shade scale generated?',
          answer:
            'Using perceptual OKLCH lightness curves, it builds 11 evenly balanced tints and shades matching the Tailwind CSS ramp structure.',
        },
        {
          question: 'Can I copy the entire scale for Tailwind or CSS?',
          answer:
            'Yes. Export all 11 stops in one click as CSS Variables, Tailwind v3 Config, Tailwind v4 @theme, or JSON with a custom token name.',
        },
      ],
    },
  },

  'mesh-gradient-glass': {
    slug: 'mesh-gradient-glass',
    category: 'color-design',
    toolId: 'mesh-gradient-glass',
    relatedSlugs: ['css-gradient-generator', 'color-palette-generator', 'color-converter-shades'],
    ar: {
      name: 'مولد خلفيات الميش المتدرجة الضبابية',
      title: 'مولد خلفيات الميش الضبابية (Mesh Gradient) وبطاقات الزجاج CSS + PNG',
      description:
        'اصنع خلفيات Mesh Gradient عصرية (أسلوب Apple وStripe) بنقاط قابلة للسحب وتمويه وضوضاء، وصمّم بطاقات Glassmorphism مع نسخ CSS وتصدير PNG 1920×1080 محلياً.',
      keywords: [
        'مولد خلفيات Mesh Gradient',
        'بطاقات الزجاج الشفاف Glassmorphism',
        'خلفيات ضبابية أسلوب Apple و Stripe',
        'تدرج ضبابي مع noise',
        'تحميل خلفية ميش PNG 1920x1080',
      ],
      h1: 'مولد خلفيات الميش المتدرجة الضبابية وبطاقات Glassmorphism',
      intro:
        'صمّم خلفيات Mesh Gradient ناعمة بأسلوب Apple وStripe عبر تحريك نقاط الألوان وضبط التمويه والضوضاء، وصمّم بطاقات زجاجية شفافة (CSS Glassmorphism) بمعاينة حية ونسخ CSS وتصدير PNG بدقة 1920×1080 محلياً 100%.',
      steps: [
        'اختر أحد القوالب الثمانية أو اضغط توزيع عشوائي، ثم اسحب نقاط الألوان وعدّل لون وحجم وشفافية كل نقطة.',
        'اضبط شريطي التمويه (Blur) والضوضاء السينمائية (Grain/Noise) للحصول على خلفية احترافية متدرجة.',
        'انتقل إلى تبويب بطاقات الزجاج لضبط تأثير Glassmorphism، ثم انسخ كود CSS أو نزّل الخلفية كصورة PNG بدقة 1920×1080.',
      ],
      faqs: [
        {
          question: 'ما هي خلفيات Mesh Gradient المتدرجة؟',
          answer:
            'هي خلفيات عصرية تدمج عدة نقاط لونية دائرية ناعمة موزعة بحرية مع تمويه ضبابي وضوضاء خفيفة بأسلوب Apple وStripe.',
        },
        {
          question: 'هل يضم المولد مصمم بطاقات الزجاج الشفاف Glassmorphism؟',
          answer:
            'نعم، يمكنك التبديل لتبويب بطاقات الزجاج لمعاينة تأثير backdrop-filter فوق خلفية الميش مباشرة ونسخ كود CSS الجاهز.',
        },
        {
          question: 'هل يتم تحميل الخلفية بدقة 1920×1080 PNG؟',
          answer:
            'نعم، تُصدّر الخلفية محلياً بدقة Full HD (1920×1080) مع حفظ كامل التمويه وتأثير الضوضاء داخل الصورة.',
        },
      ],
    },
    en: {
      name: 'Mesh Gradient & Glassmorphism Generator',
      title: 'Mesh Gradient & CSS Glassmorphism Generator — 1920×1080 PNG Export',
      description:
        'Design Apple & Stripe-style Mesh Gradients with draggable color nodes, blur & grain, plus a live CSS Glassmorphism card designer and 1920×1080 PNG export.',
      keywords: [
        'mesh gradient generator',
        'glassmorphism css generator',
        'apple stripe mesh gradient',
        'grain noise wallpaper maker',
        'export mesh gradient png 1920x1080',
      ],
      h1: 'Apple & Stripe Mesh Gradient & Glassmorphism Generator',
      intro:
        'Craft silky, textured Mesh Gradients with draggable color nodes, adjustable blur and grain/noise, an integrated CSS Glassmorphism card studio, and crisp 1920×1080 PNG wallpaper export — 100% client-side.',
      steps: [
        'Select one of 8 curated presets or hit Randomize, then drag color nodes directly across the canvas.',
        'Tune Blur softness and Film Grain/Noise for rich, band-free depth inspired by Apple and Stripe.',
        'Switch to the Glassmorphism tab to style frosted glass cards, copy clean CSS, or export a 1920×1080 PNG.',
      ],
      faqs: [
        {
          question: 'How many color nodes can I customize?',
          answer:
            'Add, remove, and drag anywhere between 2 and 8 radial color blobs with independent hex color, radius, and opacity.',
        },
        {
          question: 'Does it include a Glassmorphism CSS card builder?',
          answer:
            'Yes. Preview frosted translucent cards live directly over your mesh backdrop and copy cross-browser backdrop-filter CSS.',
        },
        {
          question: 'Does the 1920×1080 PNG export preserve blur and noise?',
          answer:
            'Yes. The local Canvas renderer bakes both smooth blur and film grain directly into the Full HD PNG download.',
        },
      ],
    },
  },

  'color-mixer-matcher': {
    slug: 'color-mixer-matcher',
    category: 'color-design',
    toolId: 'color-mixer-matcher',
    relatedSlugs: ['color-converter-shades', 'color-palette-generator', 'color-wheel-meanings'],
    ar: {
      name: 'أداة مزج الألوان والبحث عن أقرب درجة',
      title: 'أداة مزج الألوان والبحث عن أقرب درجة (CSS / RAL / ألوان التصميم)',
      description:
        'امزج 2 إلى 6 ألوان بنسب مئوية مع خطوات التدرج، وابحث تلقائياً عن أقرب اسم لون قياسي (CSS Named / RAL Classic / ألوان التصميم) ونسبة التطابق محلياً.',
      keywords: [
        'أداة مزج الألوان',
        'مزج لونين بنسب مئوية',
        'مطابقة ألوان RAL Classic',
        'أقرب اسم لون CSS',
        'البحث عن أقرب درجة لون',
      ],
      h1: 'أداة مزج الألوان والبحث عن أقرب درجة قياسية (CSS / RAL)',
      intro:
        'امزج من 2 إلى 6 ألوان بنسب مئوية قابلة للتحكم وفق 4 أنظمة مزج علمية مع عرض خطوات التدرج، وابحث تلقائياً عن أقرب اسم لون قياسي في CSS Named Colors وRAL Classic وألوان التصميم مع نسبة التطابق محلياً 100%.',
      steps: [
        'أضف من 2 إلى 6 ألوان واضبط النسبة المئوية لكل لون مع اختيار وضع المزج (OKLab أو Linear أو RGB أو HSL).',
        'عاين نتيجة المزج النهائية وخطوات التدرج بين الألوان وانسخ أي كود HEX بضغطة زر.',
        'تحقق تلقائياً من أقرب درجة لون قياسية (CSS / RAL / ألوان التصميم) ونسبة التطابق المئوية.',
      ],
      faqs: [
        {
          question: 'ما أنظمة المزج المدعومة في الأداة؟',
          answer:
            'تدعم الأداة 4 أوضاع مزج: OKLab الإدراكي، الضوء الخطي (Linear Light)، RGB الجمعي، وHSL الطيفي.',
        },
        {
          question: 'أي كتالوجات قياسية تبحث فيها أداة المطابقة؟',
          answer:
            'تبحث تلقائياً في أسماء ألوان CSS القياسية (104+ أسماء) وأكواد RAL Classic الصناعية وألوان التصميم المرجعية المستوحاة من Pantone.',
        },
        {
          question: 'هل تعرض الأداة خطوات التدرج بين اللونين؟',
          answer:
            'نعم، يمكنك عرض ما بين 3 إلى 11 خطوة تدرج وسيطة ونسخ أو مطابقة أي درجة بضغطة واحدة.',
        },
      ],
    },
    en: {
      name: 'Color Mixer & Pantone/RAL Matcher',
      title: 'Color Mixer & RAL / CSS / Pantone-Style Standard Color Matcher',
      description:
        'Blend 2–6 colors with custom ratio weights and interpolation steps, then match against CSS Named Colors, RAL Classic, and Design standards locally.',
      keywords: [
        'color mixer blender',
        'ral classic color matcher',
        'closest css color name',
        'color interpolation steps',
        'pantone style color finder',
      ],
      h1: 'Multi-Color Mixer & CSS / RAL / Design Color Matcher',
      intro:
        'Blend 2 to 6 colors with custom ratio weights across OKLab, Linear Light, RGB, and HSL, inspect interpolation steps, and automatically match the nearest CSS Named, RAL Classic, or editorial design swatch — 100% locally.',
      steps: [
        'Add 2 to 6 colors, dial in percentage weights, and select your preferred blend space.',
        'Copy the resulting HEX/RGB/HSL/CMYK or click any of the 3–11 interpolation steps.',
        'Review automatic closest matches across CSS Named, RAL Classic, and Design standards with exact match percentages.',
      ],
      faqs: [
        {
          question: 'Which blend mode gives the cleanest results?',
          answer:
            'OKLab Perceptual mixing keeps brightness and saturation balanced without muddy gray midtones.',
        },
        {
          question: 'Which standard catalogs does the matcher search?',
          answer:
            'It matches against 104+ W3C CSS Named Colors, 36 RAL Classic industrial codes, and 28 Pantone-inspired design tones.',
        },
        {
          question: 'Can I paste any HEX to search directly?',
          answer:
            'Yes. Type or paste any custom HEX directly into the matcher field without modifying your active blend stops.',
        },
      ],
    },
  },

  'ui-theme-generator': {
    slug: 'ui-theme-generator',
    category: 'color-design',
    toolId: 'ui-theme-generator',
    relatedSlugs: ['color-contrast-checker', 'color-converter-shades', 'color-palette-generator'],
    ar: {
      name: 'مولد أنظمة ألوان المواقع والتطبيقات بضغطة واحدة',
      title: 'مولد أنظمة ألوان المواقع والتطبيقات (ليلي ونهاري + CSS/JSON)',
      description:
        'ولّد نظام ألوان متكاملاً بـ 9 متغيرات (Primary, Surface, Text, Success...) متوافقاً مع الوضعين الليلي والنهاري مع معاينة موقع حية وتصدير CSS وJSON محلياً.',
      keywords: [
        'مولد أنظمة ألوان المواقع',
        'مولد ثيم داكن وفاتح',
        'UI Theme Generator',
        'تصدير CSS Variables للثيم',
        'نظام ألوان التطبيقات',
      ],
      h1: 'مولد أنظمة ألوان المواقع والتطبيقات (الوضع الليلي والنهاري)',
      intro:
        'ابتكر نظام ألوان متكاملاً من 9 متغيرات دلالية (Primary, Secondary, Accent, Background, Surface, Text, Success, Warning, Error) متوافقاً تلقائياً مع الوضعين الليلي والنهاري مع معاينة حية لنموذج موقع متكامل وتصدير CSS Variables وJSON.',
      steps: [
        'اختر لون علامتك التجارية أو أحد القوالب الثمانية الجاهزة أو اضغط توليد نظام ألوان جديد.',
        'بدّل بين الوضع الليلي والنهاري وعدّل أي متغير لوني وشاهد تحديث الأزرار والبطاقات والإشعارات فوراً.',
        'انسخ نظام الألوان بالكامل بصيغة CSS Variables (:root و.dark) أو JSON جاهز لمشروعك.',
      ],
      faqs: [
        {
          question: 'ما هي المتغيرات التسعة التي يولّدها النظام؟',
          answer:
            'Primary وSecondary وAccent وBackground وSurface وText وSuccess وWarning وError لكلا الوضعين الليلي والنهاري.',
        },
        {
          question: 'هل تتوفر معاينة حية على موقع متكامل؟',
          answer:
            'نعم، يعرض نموذجاً حياً يشمل شريط تنقل وبطاقة رئيسية وأزراراً وإحصاءات و3 إشعارات حالة (نجاح/تحذير/خطأ).',
        },
        {
          question: 'ما صيغ تصدير الثيم المتاحة؟',
          answer:
            'يمكنك نسخ الثيم بالكامل كـ CSS Variables تشمل الوضعين النهاري والليلي أو كبيانات JSON منظمة.',
        },
      ],
    },
    en: {
      name: 'UI Theme & Design System Palette Generator',
      title: 'UI Theme & Design System Generator — Light & Dark CSS Variables',
      description:
        'Generate a 9-token semantic UI theme (Primary, Secondary, Accent, Surface, Text, Status) for Light & Dark modes with live website preview and CSS/JSON export.',
      keywords: [
        'ui theme generator',
        'design system color generator',
        'light dark mode palette',
        'css variables theme builder',
        'semantic ui tokens json',
      ],
      h1: 'One-Click UI Theme & Design System Palette Generator',
      intro:
        'Synthesize a complete 9-token semantic palette (Primary, Secondary, Accent, Background, Surface, Text, Success, Warning, Error) automatically tailored for both Light and Dark modes with live website preview and CSS/JSON export.',
      steps: [
        'Pick a brand seed color, select one of 8 curated starter themes, or click Generate New Theme.',
        'Toggle Light/Dark preview, edit any of the 9 tokens live, and inspect contrast on buttons, cards, and notifications.',
        'Copy the complete paired Light & Dark theme as CSS Variables or structured JSON.',
      ],
      faqs: [
        {
          question: 'Which semantic tokens are generated?',
          answer:
            'Primary, Secondary, Accent, Background, Surface, Text, Success, Warning, and Error — paired for both Light and Dark modes.',
        },
        {
          question: 'Does it include a real interactive UI preview?',
          answer:
            'Yes. Test your colors instantly across a full website mockup with navbar, hero card, buttons, KPI stats, and status alerts.',
        },
        {
          question: 'How can I export the theme to my codebase?',
          answer:
            'Copy ready-to-paste CSS Variables (:root + .dark) or structured JSON tokens in one click.',
        },
      ],
    },
  },

  'color-replacer-duotone': {
    slug: 'color-replacer-duotone',
    category: 'color-design',
    toolId: 'color-replacer-duotone',
    relatedSlugs: ['image-color-picker', 'color-contrast-checker', 'mesh-gradient-glass'],
    ar: {
      name: 'أداة إعادة تلوين الصور وتبديل الألوان الذكي',
      title: 'إعادة تلوين الصور وتبديل الألوان الذكي + تأثير Duotone (16 فلتر)',
      description:
        'ارفع أي صورة واستبدل لوناً معيناً بدقة مع الحساسية ونعومة الحواف، أو طبّق تأثير Duotone (16 فلتر جاهز) مع معاينة قبل وبعد وتحميل PNG/JPG محلياً.',
      keywords: [
        'إعادة تلوين الصور',
        'تبديل لون معين في الصورة',
        'تأثير Duotone للصور',
        'فلاتر Duotone Spotify',
        'تغيير ألوان الصور محلياً',
      ],
      h1: 'أداة إعادة تلوين الصور وتبديل الألوان الذكي وتأثير Duotone',
      intro:
        'استبدل أي لون في صورتك بدقة مع التحكم بالحساسية ونعومة الحواف وحفظ الظلال، أو طبّق تأثير Duotone الاحترافي من بين 16 فلتراً جاهزاً بأسلوب Spotify مع معاينة قبل وبعد وتصدير PNG أو JPG محلياً 100%.',
      steps: [
        'ارفع أي صورة محلياً أو اسحبها فوق مساحة المعاينة، أو جرّب الصورة التجريبية الجاهزة.',
        'التقط اللون المطلوب بالقطارة واضبط الحساسية ونعومة الحواف، أو انتقل لتبويب Duotone لاختيار أحد الفلاتر الـ 16.',
        'قارن النتيجة عبر الخط المنزلق قبل وبعد، ثم نزّل الصورة النهائية بالدقة الكاملة بصيغة PNG أو JPG.',
      ],
      faqs: [
        {
          question: 'هل تُرفع صوري إلى خادم خارجي؟',
          answer:
            'لا إطلاقاً؛ جميع عمليات إعادة التلوين وفلاتر Duotone والتصدير تتم محلياً 100% داخل متصفحك.',
        },
        {
          question: 'كم فلتراً جاهزاً يتضمن تأثير Duotone؟',
          answer:
            'يضم 16 فلتراً لونياً احترافياً مستوحى من أسلوب Spotify مع إمكانية تعديل لوني الظلال والإضاءة والتباين.',
        },
        {
          question: 'هل تحافظ الصورة على جودتها عند التصدير؟',
          answer:
            'نعم، تُصدّر الصورة بالدقة الأصلية الكاملة بصيغتي PNG (مع الشفافية) أو JPG بجودة قابلة للتخصيص.',
        },
      ],
    },
    en: {
      name: 'Image Color Replacer & Duotone Effect',
      title: 'Image Color Replacer & Spotify-Style Duotone Filter (PNG/JPG)',
      description:
        'Replace colors in any photo with tolerance & edge softness, or apply 16 Spotify-style Duotone filters with Before/After slider and full-res PNG/JPG export.',
      keywords: [
        'image color replacer',
        'replace color in photo',
        'duotone filter generator',
        'spotify duotone effect',
        'local photo recolor tool',
      ],
      h1: 'Smart Image Color Replacer & 16-Preset Duotone Studio',
      intro:
        'Swap specific image colors accurately with tolerance, feathered edges, and shading preservation, or apply Spotify-style Duotone grading across 16 curated presets with interactive Before/After preview and PNG/JPG export.',
      steps: [
        'Upload or drop any image locally onto the preview stage, or start with the built-in sample scene.',
        'Sample your source color with the eyedropper and tune Tolerance & Softness — or switch to Duotone for 16 curated filters.',
        'Slide the Before/After divider to inspect results, then download your full-resolution PNG or JPG.',
      ],
      faqs: [
        {
          question: 'Are my photos uploaded to a server?',
          answer:
            'Never. All pixel processing, duotone grading, and full-resolution exports execute 100% locally in your browser.',
        },
        {
          question: 'How many Duotone filters are included?',
          answer:
            'The Duotone studio features 16 unique Spotify-style presets plus custom Shadow and Highlight pickers with contrast control.',
        },
        {
          question: 'Does exporting preserve original resolution?',
          answer:
            'Yes. Downloads re-render at the source image’s full resolution in either lossless PNG or quality-adjusted JPG.',
        },
      ],
    },
  },

  'css-box-shadow-neumorphism': {
    slug: 'css-box-shadow-neumorphism',
    category: 'color-design',
    toolId: 'css-box-shadow-neumorphism',
    relatedSlugs: ['mesh-gradient-glass', 'css-gradient-generator', 'ui-theme-generator'],
    ar: {
      name: 'مولد ظلال CSS والنيومورفيزم',
      title: 'مولد ظلال CSS متعددة الطبقات والنيومورفيزم (Neumorphism) مجاناً | حلول الألوان',
      description:
        'صمّم ظلال CSS ناعمة متعددة الطبقات (حتى 6 طبقات) وتأثيرات النيومورفيزم (بارز، غائر، مسطح، مقعر) مع 8 قوالب جاهزة ومعاينة حية ونسخ CSS فوراً.',
      keywords: [
        'مولد ظلال CSS',
        'box shadow متعدد الطبقات',
        'مولد النيومورفيزم',
        'neumorphism css generator',
        'ظل ناعم للبطاقات css',
      ],
      h1: 'مولد ظلال CSS متعددة الطبقات وتأثيرات النيومورفيزم',
      intro:
        'استوديو محلي بالكامل لإنشاء ظلال CSS ناعمة وواقعية متعددة الطبقات مع تحكم دقيق في الإزاحة والتمويه والانتشار والشفافية، إضافة لتبويب خاص لتصميم النيومورفيزم (بارز، غائر، مسطح، مقعر) ونسخ الكود بضغطة واحدة.',
      steps: [
        'أضف طبقات ظل أو اختر أحد القوالب الثمانية الجاهزة في تبويب «الظلال المتعددة».',
        'عدّل الإزاحة الأفقية والعمودية والتمويه والانتشار والشفافية، أو انتقل لتبويب «النيومورفيزم» لضبط الشكل واتجاه الضوء.',
        'عاين النتيجة مباشرة ثم انسخ كود CSS الجاهز لاستخدامه فوراً في مشروعك.',
      ],
      faqs: [
        {
          question: 'لماذا تستخدم الظلال متعددة الطبقات في التصميم الحديث؟',
          answer:
            'تمنح الظلال المتعددة عمقاً طبيعياً أكثر سلاسة من الظل المفرد بمحاكاة الضوء المحيط والظل القريب.',
        },
        {
          question: 'ما هي تأثيرات النيومورفيزم المتاحة؟',
          answer:
            'يدعم التبويب أربعة أشكال: مسطح (Flat)، بارز (Convex)، مقعر (Concave)، وغائر (Pressed) مع 4 زوايا لإضاءة السطح.',
        },
        {
          question: 'هل يعمل مولد الظلال محلياً دون رفع بيانات؟',
          answer:
            'نعم، يتم توليد المعاينة وكود CSS محلياً 100% داخل متصفحك بخصوصية وسرعة كاملة.',
        },
      ],
    },
    en: {
      name: 'CSS Box Shadow & Neumorphism Generator',
      title: 'CSS Box Shadow & Neumorphism Generator — Multi-Layer Soft UI',
      description:
        'Build smooth multi-layered CSS box shadows (up to 6 layers) and Neumorphism UI styles (Flat, Convex, Concave, Pressed) with live preview and instant CSS copy.',
      keywords: [
        'css box shadow generator',
        'multi layer shadow css',
        'neumorphism generator',
        'soft ui css maker',
        'elevation shadow presets',
      ],
      h1: 'Multi-Layer CSS Box Shadow & Neumorphism Studio',
      intro:
        'Craft realistic, layered CSS box shadows with per-layer offset, blur, spread, opacity, and inset controls—plus a dedicated Neumorphism tab for Flat, Convex, Concave, and Pressed soft UI elements.',
      steps: [
        'Add shadow layers or apply any of the 8 curated elevation presets in Multi-Layered Shadows.',
        'Fine-tune X/Y offset, blur, spread, color, opacity, or switch to Neumorphism to choose shape and light corner.',
        'Inspect the live preview card and click Copy CSS to paste directly into your project.',
      ],
      faqs: [
        {
          question: 'Why are multi-layered shadows smoother than a single CSS shadow?',
          answer:
            'Stacking a crisp contact shadow with softer ambient layers mimics real-world lighting for cleaner UI elevation.',
        },
        {
          question: 'Which Neumorphism styles can I generate?',
          answer:
            'Generate Flat, Convex (raised), Concave, and Pressed (inset) styles with four selectable light-source corners.',
        },
        {
          question: 'Does the tool run locally in my browser?',
          answer:
            'Yes—every preview and CSS output runs 100% client-side with zero external calls.',
        },
      ],
    },
  },

  'svg-background-pattern': {
    slug: 'svg-background-pattern',
    category: 'color-design',
    toolId: 'svg-background-pattern',
    relatedSlugs: ['css-gradient-generator', 'mesh-gradient-glass', 'css-box-shadow-neumorphism'],
    ar: {
      name: 'مولد أنماط الخلفيات الهندسية (SVG & CSS)',
      title: 'مولد أنماط الخلفيات الهندسية SVG وCSS (تحميل PNG/SVG) | حلول الألوان',
      description:
        'أنشئ خلفيات أنماط هندسية متكررة (نقاط، خطوط مائلة، شبكة، موجات، أشكال سداسية، دوائر) مع نسخ CSS أو تحميل SVG وPNG عالية الدقة محلياً.',
      keywords: [
        'مولد أنماط الخلفيات الهندسية',
        'خلفيات SVG متكررة',
        'خلفية نقاط وخطوط CSS',
        'تحميل باترن PNG SVG',
        'seamless svg pattern generator',
      ],
      h1: 'مولد أنماط الخلفيات الهندسية المتكررة بصيغ CSS وSVG وPNG',
      intro:
        'صمّم خلفيات هندسية متكررة عالية الدقة (نقاط، خطوط مائلة، شبكة، موجات، سداسيات، دوائر، أقواس متعرجة، علامات +) مع تحكم كامل في الألوان والحجم والسماكة والشفافية وتصدير فوري لـ CSS أو SVG أو PNG.',
      steps: [
        'اختر أحد الأنماط الهندسية الثمانية أو طبّق قالباً جاهزاً للاستخدام الفوري.',
        'تحكم في لوني النمط والخلفية والحجم والتباعد والسماكة والشفافية مع معاينة بملء الشاشة.',
        'انسخ كود CSS الجاهز أو كود SVG، أو حمّل الخلفية كملف SVG أو صورة PNG عالية الدقة.',
      ],
      faqs: [
        {
          question: 'هل يؤثر كود CSS الناتج على سرعة تحميل الموقع؟',
          answer:
            'لا إطلاقاً؛ لأن النمط يعتمد على SVG Data URI مضمّن خفيف الوزن دون أي طلبات صور إضافية.',
        },
        {
          question: 'ما هي الأنماط الهندسية المتوفرة؟',
          answer:
            'يتضمن المولد 8 أنماط متكررة: نقاط، خطوط مائلة، شبكة، موجات، أشكال سداسية، دوائر، أقواس متعرجة، وعلامات +.',
        },
        {
          question: 'هل يدعم التصدير صيغتي SVG وPNG بدقة عالية؟',
          answer:
            'نعم، يمكنك تنزيل النمط كملف SVG متجهي أو صورة PNG بأبعاد متعددة حتى 1920×1080 محلياً.',
        },
      ],
    },
    en: {
      name: 'SVG & CSS Background Pattern Generator',
      title: 'SVG & CSS Background Pattern Generator — Seamless SVG & PNG Export',
      description:
        'Create seamless repeating SVG/CSS patterns (dots, diagonal stripes, grid, waves, hexagons, circles) with fullscreen preview, CSS copy, and SVG/PNG download.',
      keywords: [
        'svg pattern generator',
        'css background pattern',
        'seamless geometric background',
        'download pattern png svg',
        'repeating css dots grid',
      ],
      h1: 'Seamless SVG & CSS Geometric Background Pattern Generator',
      intro:
        'Build crisp repeating geometric backgrounds locally—dots, diagonal lines, grids, waves, hexagons, circles, chevrons, and plus crosses—with live fullscreen preview, CSS Data-URI copy, and SVG/PNG export.',
      steps: [
        'Pick from 8 seamless geometric pattern motifs or start with one of 8 curated presets.',
        'Customize foreground and background colors, tile size, stroke width, and opacity with fullscreen preview.',
        'Copy ready CSS Data-URI code or raw SVG, or download standalone SVG and high-resolution PNG files.',
      ],
      faqs: [
        {
          question: 'Are generated CSS Data-URI patterns lightweight?',
          answer:
            'Yes—embedded SVG pattern tiles are typically under 1 KB and load instantly without extra HTTP requests.',
        },
        {
          question: 'Which pattern styles are included?',
          answer:
            'Eight classic motifs are supported: Dots, Diagonal Lines, Grid, Waves, Hexagons, Circles, Chevrons, and Plus crosses.',
        },
        {
          question: 'Can I export patterns as both SVG and high-resolution PNG?',
          answer:
            'Yes—download crisp vector SVG files or raster PNG wallpapers up to 1920×1080 directly inside your browser.',
        },
      ],
    },
  },

  'seamless-carousel-splitter': {
    slug: 'seamless-carousel-splitter',
    category: 'images',
    toolId: 'seamless-carousel-splitter',
    relatedSlugs: ['instagram-grid-splitter', 'crop-image', 'compress-image'],
    ar: {
      name: 'صانع الكاروسيل المتصل',
      title: 'استوديو صانع الكاروسيل المتصل لإنستجرام ولينكدإن — مؤشرات سحب وكولاج وZIP مجاناً',
      description:
        'صمّم كاروسيل متصل من 2–10 شرائح مع مؤشرات سحب ذكية، دمج عدة صور كولاج، خلفية ضبابية، فلاتر وتوقيع الحساب، ومعاينات إنستجرام ولينكدإن وتحميل ZIP محلياً.',
      keywords: [
        'استوديو صانع الكاروسيل المتصل',
        'مؤشر اسحب للمزيد كاروسيل',
        'دمج عدة صور في كاروسيل انستجرام',
        'معاينة كاروسيل لينكدإن',
        'تنزيل شرائح الكاروسيل zip',
      ],
      h1: 'استوديو صانع الكاروسيل المتصل لإنستجرام ولينكدإن',
      intro:
        'صمّم منشورات كاروسيل متصلة احترافية محلياً 100%: ارفع صورة بانورامية أو ادمج عدة صور في لوحة كولاج، أضف مؤشرات سحب ذكية تختفي تلقائياً من الشريحة الأخيرة، طبّق فلاتر لونية وتوقيع حسابك، وعاين المنشور داخل واجهة إنستجرام ولينكدإن قبل تحميل ملف ZIP مرقّم.',
      steps: [
        'اختر وضع صورة عريضة واحدة أو دمج عدة صور (كولاج)، واضبط عدد الشرائح (2–10) ونسبة الأبعاد (1:1 أو 4:5) والخلفية الضبابية.',
        'فعّل مؤشرات السحب الذكية (سهم دائري، شارة نصية، نقاط تقدم، أو ترقيم 1/5) مع دعم RTL/LTR، وأضف الفلاتر والحدة وتوقيع الحساب.',
        'عاين النتيجة في محاكاة إنستجرام أو لينكدإن أو الشريط البانورامي الكامل، ثم نزّل الشرائح منفردة أو في ملف ZIP مرقّم.',
      ],
      faqs: [
        {
          question: 'كيف تعمل مؤشرات السحب الذكية في الشرائح؟',
          answer:
            'تُضاف الأسهم أو شارات «اسحب للمزيد» تلقائياً من الشريحة الأولى وحتى قبل الأخيرة، وتُخفى تلقائياً من الشريحة الأخيرة مع دعم كامل للاتجاهين RTL وLTR.',
        },
        {
          question: 'هل يمكنني دمج عدة صور في لوحة كاروسيل واحدة؟',
          answer:
            'نعم، فعّل وضع «دمج عدة صور (كولاج)» لرفع عدة صور وتوزيعها جنباً إلى جنب مع إعادة ترتيبها وضبط المسافات ولون الخلفية أو التمويه الذكي.',
        },
        {
          question: 'ما المعاينات الواقعية المتاحة قبل التنزيل؟',
          answer:
            'يمكنك التبديل بين معاينة منشور إنستجرام على الموبايل، ومعاينة مستند كاروسيل لينكدإن، والشريط البانورامي الكامل، مع زر نسخ مقاسات النشر الموصى بها.',
        },
      ],
    },
    en: {
      name: 'Seamless Carousel Splitter',
      title: 'Seamless Carousel Studio for Instagram & LinkedIn — Swipe Badges & Mockups',
      description:
        'Build 2–10 slide seamless carousels with smart swipe indicators, multi-photo collage board, blurred fill, filters, handle watermark, IG/LinkedIn mockups, and ZIP export.',
      keywords: [
        'seamless carousel studio',
        'instagram swipe badge maker',
        'multi photo collage carousel',
        'linkedin carousel mockup preview',
        'download carousel zip',
      ],
      h1: 'Seamless Carousel Studio for Instagram & LinkedIn',
      intro:
        'Design creator-ready seamless carousels 100% locally: slice a wide panorama or combine multiple photos on a Collage Board, add smart Swipe indicators (auto-hidden on the final slide), apply filters, sharpness, blurred fill, and your handle watermark, preview inside Instagram/LinkedIn mockups, and export a numbered ZIP.',
      steps: [
        'Pick Single Wide Image or Multi-Photo Collage mode, choose 2–10 slides and 1:1 or 4:5 ratio, and pick Cover, Blurred Fill, or Contain framing.',
        'Enable smart Swipe indicators (arrow, pill badge, progress dots, or 1/5 counter) with RTL/LTR support, plus filters, sharpness, and handle watermark.',
        'Preview inside realistic Instagram, LinkedIn, or Panoramic Strip views, then download slides individually or as a numbered ZIP archive.',
      ],
      faqs: [
        {
          question: 'Do swipe indicators automatically hide on the last slide?',
          answer:
            'Yes—translucent arrows and "Swipe" pill badges appear from slide 1 through the second-to-last slide and are automatically omitted from the final slide.',
        },
        {
          question: 'Can I combine multiple photos instead of one wide image?',
          answer:
            'Yes—use Multi-Photo Collage Board mode to distribute several photos side-by-side, reorder them, tweak gap spacing, and add a smart Blurred Fill backdrop.',
        },
        {
          question: 'Are all previews, filters, and ZIP exports processed locally?',
          answer:
            'Yes—100% client-side in your browser with zero uploads to external servers.',
        },
      ],
    },
  },
  '3d-ken-burns-motion-photo': {
    slug: '3d-ken-burns-motion-photo',
    category: 'images',
    toolId: '3d-ken-burns-motion-photo',
    relatedSlugs: ['images-to-gif-maker', 'resize-image', 'crop-image'],
    ar: {
      name: 'محول الصور إلى فيديو سينمائي (3D Ken Burns)',
      title: 'استوديو تحويل الصور إلى فيديو سينمائي 3D Ken Burns (حتى 20 صورة) مجاناً',
      description:
        'حوّل من 1 إلى 20 صورة إلى فيديو سينمائي مع شريط ترتيب تفاعلي، خلفية ضبابية لصور البورتريه، 10 حركات + تلقائي، انتقالات وفلاتر لونية وتصدير MP4/WebM محلياً 100%.',
      keywords: [
        'استوديو تحويل الصور إلى فيديو سينمائي',
        'دمج عدة صور في فيديو ريلز',
        'تأثير كين بيرنز للصور الطولية',
        'صانع فيديو تيك توك مع انتقالات',
        'تصدير فيديو mp4 webm محلياً',
      ],
      h1: 'محول الصور إلى فيديو سينمائي (3D Ken Burns)',
      intro:
        'استوديو متكامل داخل متصفحك لتحويل من 1 إلى 20 صورة إلى فيديو سينمائي احترافي: يدعم شريط ترتيب بالسحب والإفلات، معالجة ذكية لصور البورتريه (خلفية ضبابية سينمائية بدون قص أو تمركز للوجه)، 10 حركات احترافية + توزيع تلقائي متنوع، 4 انتقالات ناعمة، 4 فلاتر لونية سريعة، وتصدير MP4/WebM محلي 100%.',
      steps: [
        'ارفع من صورة واحدة حتى 20 صورة، وأعد ترتيبها بالسحب والإفلات في شريط Storyboard مع ضبط مدة عرض كل صورة (2، 3، 4، 5 ثوانٍ).',
        'اختر نسبة الأبعاد (9:16، 16:9، 1:1) ووضع ملاءمة صور البورتريه (خلفية ضبابية، ملء الشاشة مع تمركز الوجه، أو لون مخصص).',
        'حدد حركة من بين 10 قوالب أو «تلقائي متنوع»، واختر الانتقال والفلتر اللوني، ثم اضغط تصدير لتنزيل MP4 أو WebM مباشرة.',
      ],
      faqs: [
        {
          question: 'كم صورة يمكنني دمجها في فيديو واحد؟',
          answer:
            'يمكنك رفع من 1 إلى 20 صورة، إعادة ترتيبها بالسحب والإفلات أو الأسهم في شريط الصور، وتحديد مدة كل صورة (2 إلى 5 ثوانٍ) مع حساب المدة الإجمالية تلقائياً.',
        },
        {
          question: 'كيف تتعامل الأداة مع صور البورتريه الطولية داخل فيديو 16:9؟',
          answer:
            'يوفر الاستوديو وضع «خلفية ضبابية سينمائية» لعرض الصورة كاملة بدون قص مع تعبئة مموهة ذكية، ووضع «ملء الشاشة + تمركز الوجه» (أعلى، منتصف، أسفل)، أو احتواء كامل بلون تختاره.',
        },
        {
          question: 'هل تتم معالجة الفلاتر والانتقالات وتصدير الفيديو محلياً بالكامل؟',
          answer:
            'نعم 100%؛ جميع الحركات الـ 10 والانتقالات الـ 4 والفلاتر اللونية وتصدير MP4 أو WebM تتم داخل ذاكرة متصفحك دون رفع أي صورة إلى خوادم خارجية.',
        },
      ],
    },
    en: {
      name: '3D Ken Burns & Motion Photo Maker',
      title: '3D Ken Burns Multi-Photo Video Studio — Animate 1–20 Photos to MP4/WebM',
      description:
        'Turn 1–20 photos into cinematic videos with a Storyboard timeline, portrait Blurred Fill, 10 motions + Auto, 4 transitions, color filters, and local MP4/WebM export.',
      keywords: [
        '3d ken burns slideshow maker',
        'multi photo to video studio',
        'portrait blur fill video maker',
        'tiktok reels slideshow transitions',
        'export ken burns mp4 webm browser',
      ],
      h1: '3D Ken Burns & Motion Photo Studio',
      intro:
        'Turn 1 to 20 photos into a cinematic slideshow locally in your browser—complete with a drag-and-drop Storyboard timeline, smart portrait Blurred Fill & Focus Point, 10 motions plus Auto-Varied mode, 4 smooth transitions, 4 quick color filters, and direct MP4/WebM export.',
      steps: [
        'Upload 1–20 photos, drag to reorder on the Storyboard timeline, and set each slide duration (2s, 3s, 4s, or 5s).',
        'Choose your aspect ratio (9:16, 16:9, or 1:1) and smart fit mode (Blurred Fill default, Smart Cover + Focus Point, or Fit with Color).',
        'Select from 10 motions or Auto-Varied mode, pick a transition and color filter, preview live, and export MP4 or WebM.',
      ],
      faqs: [
        {
          question: 'How many photos can I combine into one video?',
          answer:
            'Upload 1 to 20 photos, reorder them via drag-and-drop or arrow buttons on the Storyboard timeline, and customize per-slide duration (2s–5s) with automatic total length calculation.',
        },
        {
          question: 'How does the studio prevent cropping portrait photos in 16:9 videos?',
          answer:
            'Pick Blurred Fill (default) to display the full photo over a soft Gaussian blurred backdrop, Smart Cover with Top/Center/Bottom focus point to keep faces visible, or Fit with a custom color backdrop.',
        },
        {
          question: 'Are all effects, transitions, and video exports processed locally?',
          answer:
            'Yes—100% client-side. All 10 motions, 4 transitions, 4 color filters, and MP4/WebM encoding run inside your browser with zero uploads.',
        },
      ],
    },
  },

  'smart-name-national-id-sorter': {
    slug: 'smart-name-national-id-sorter',
    category: 'excel',
    toolId: 'smart-name-national-id-sorter',
    relatedSlugs: ['excel-table-studio', 'csv-list-cleaner', 'csv-to-excel'],
    ar: {
      name: 'منظم ومرتب قوائم الأسماء والرقم القومي الذكي',
      title: 'منظم ومرتب قوائم الأسماء والرقم القومي الذكي | فرز عربي وتصدير Excel',
      description:
        'رتّب قوائم الأسماء العربية بدقة (تجاهل الـ، توحيد الهمزات وة/ه)، واستخرج النوع والسن والمحافظة من الرقم القومي المصري واكشف المكررات محلياً 100%.',
      keywords: [
        'ترتيب الأسماء أبجدياً عربي',
        'منظم قوائم الرقم القومي المصري',
        'استخراج السن والمحافظة من الرقم القومي',
        'كشف الأرقام القومية المكررة excel',
        'فرز اسماء الطلاب والموظفين بدون ال التعريف',
      ],
      h1: 'منظم ومرتب قوائم الأسماء والرقم القومي الذكي',
      intro:
        'أداة Excel احترافية تعمل محلياً 100% داخل متصفحك لترتيب الأسماء العربية وفق القواعد الرسمية وتحليل الرقم القومي المصري (14 رقماً) لاستخراج تاريخ الميلاد والسن والنوع والمحافظة مع كشف فوري للمكررات والأرقام الناقصة.',
      steps: [
        'ارفع ملف Excel (.xlsx) أو CSV وحدد عمود الاسم والرقم القومي، أو الصق القائمة مباشرة أو حمّل البيانات التجريبية.',
        'اختر نوع الترتيب (أبجدي عربي ذكي، رقم قومي، سن، نوع، أو محافظة) وفعّل قواعد توحيد الهمزات والتنظيف وإعادة الترقيم.',
        'راجع الإحصائيات والتنبيهات البصرية ثم صدّر ملف Excel منسقاً يحفظ الرقم القومي كنص دون صيغة علمية، أو CSV أو انسخ الجدول.',
      ],
      faqs: [
        {
          question: 'كيف تعمل قواعد الترتيب الأبجدي العربي الذكي؟',
          answer:
            'تتيح لك تجاهل «الـ» التعريف في بداية الأسماء وتوحيد الهمزات (أ، إ، آ ← ا) وتوحيد التاء المربوطة (ة ← هـ) لإخراج كشف رسمي دقيق.',
        },
        {
          question: 'ما البيانات التي تُستخرج من الرقم القومي المصري؟',
          answer:
            'تستخرج تاريخ الميلاد والسن والنوع (ذكر/أنثى) ومحافظة الميلاد تلقائياً، وتنبّهك فوراً عند وجود رقم مكرر أو غير مكتمل أو بتاريخ غير صالح.',
        },
        {
          question: 'هل يتم رفع ملفات الأسماء أو الأرقام القومية لأي سيرفر؟',
          answer:
            'لا إطلاقاً؛ تعمل الأداة بالكامل داخل ذاكرة متصفحك (Client-Side) لضمان سرية وخصوصية البيانات بنسبة 100%.',
        },
      ],
    },
    en: {
      name: 'Smart Name & National ID List Sorter',
      title: 'Smart Name & National ID List Sorter — Arabic Rules & Excel Export',
      description:
        'Sort Arabic names with official rules, parse 14-digit Egyptian National IDs for gender, age, DOB & governorate, catch duplicates, and export formatted Excel locally.',
      keywords: [
        'arabic alphabetical name sorter',
        'egyptian national id parser excel',
        'sort names ignore al prefix',
        'detect duplicate national ids',
        'extract age gender governorate national id',
      ],
      h1: 'Smart Name & National ID List Sorter',
      intro:
        'A 100% browser-local Excel utility to organize Arabic name lists and 14-digit Egyptian National IDs—featuring smart alphabetical sorting, automatic gender/DOB/age/governorate extraction, duplicate alerts, and formatted .xlsx export.',
      steps: [
        'Upload an .xlsx/.csv file (with sheet & column selectors), paste directly from Excel/Word, or load sample data.',
        'Pick a sorting mode (Arabic A–Z, ID, age, gender, or governorate), toggle normalization rules, and enable auto re-numbering.',
        'Check live counts and highlighted duplicate/incomplete IDs, then export formatted Excel (.xlsx), UTF-8 CSV, or copy as TSV.',
      ],
      faqs: [
        {
          question: 'How does smart Arabic alphabetical sorting work?',
          answer:
            'Toggle ignoring leading "ال", unifying Hamzas (أ، إ، آ → ا), and unifying Ta Marbuta (ة → ه) to produce accurate official rosters.',
        },
        {
          question: 'What details are extracted from the Egyptian National ID?',
          answer:
            'It extracts birth date, age, gender, and birth governorate from 14-digit IDs and instantly highlights duplicates or incomplete/invalid entries.',
        },
        {
          question: 'Are my Excel lists uploaded to any server?',
          answer:
            'No—all parsing, sorting, validation, and exporting happen 100% locally in your browser with zero server uploads.',
        },
      ],
    },
  },

  'excel-duplicate-detector-comparator': {
    slug: 'excel-duplicate-detector-comparator',
    category: 'excel',
    toolId: 'excel-duplicate-detector-comparator',
    relatedSlugs: ['smart-name-national-id-sorter', 'excel-table-studio', 'csv-list-cleaner'],
    ar: {
      name: 'كاشف التكرار ومقارن قوائم الإكسل الذكي',
      title: 'كاشف التكرار ومقارن قوائم الإكسل الذكي | مقارنة قائمتين بدون تكرار',
      description:
        'قارن ملفين أو ورقتي Excel لكشف المشترك والمفقود والإضافي والدمج النظيف، أو افحص شيت واحد للتكرارات مع مطابقة عربية ذكية وتقرير Excel متعدد الأوراق 100% محلياً.',
      keywords: [
        'مقارنة ملفين إكسل',
        'كاشف التكرار في Excel',
        'استخراج المفقودين بين قائمتين',
        'دمج قوائم اكسل بدون تكرار',
        'مطابقة الأسماء العربية الذكية Excel',
      ],
      h1: 'كاشف التكرار ومقارن قوائم الإكسل الذكي',
      intro:
        'أداة مقارنة قوائم وكشف تكرار تعمل محلياً 100% داخل متصفحك: قارن قائمتين (A مقابل B) أو افحص شيت واحد، بدعم المطابقة الذكية للأسماء العربية (الهمزات وة/ه وي/ى) والمطابقة التامة للأرقام القومية والأكواد، مع تصدير تقرير Excel متعدد الأوراق.',
      steps: [
        'اختر وضع المقارنة بين قائمتين (A مقابل B) أو فحص شيت واحد للتكرارات، وارفع ملفات .xlsx/.csv أو الصق البيانات.',
        'حدد عمود المطابقة واختر المطابقة الذكية للأسماء العربية أو المطابقة التامة للأرقام القومية والأكواد.',
        'تصفح تبويبات المشترك والمفقود والجديد والمدمج النظيف، ثم صدّر تقرير Excel متعدد الأوراق أو CSV أو انسخ النتيجة.',
      ],
      faqs: [
        {
          question: 'كيف تتعامل الأداة مع اختلافات الهمزات والتاء المربوطة عند المقارنة؟',
          answer:
            'يتولى وضع المطابقة الذكية للأسماء العربية توحيد الهمزات (أ، إ، آ ← ا) وة ← هـ وي ↔ ى وإزالة المسافات الزائدة تلقائياً لمنع الفروقات الإملائية البسيطة.',
        },
        {
          question: 'هل يمكن تصدير كل النتائج في ملف Excel واحد؟',
          answer:
            'نعم، يولّد التقرير الشامل ملف .xlsx متعدد الأوراق (الملخص، المشتركة، المفقودون، الجديدة، المدمجة النظيفة) مع حفظ الأرقام القومية بصيغة نصية.',
        },
        {
          question: 'هل تُرفع ملفات Excel الخاصة بي إلى أي خادم؟',
          answer:
            'لا إطلاقاً؛ جميع عمليات المقارنة والتدقيق والتصدير تتم محلياً 100% داخل المتصفح بخصوصية تامة.',
        },
      ],
    },
    en: {
      name: 'Excel Duplicate Detector & List Comparator',
      title: 'Excel Duplicate Detector & List Comparator — Compare Two Lists Locally',
      description:
        'Compare two Excel/CSV lists or audit one sheet for duplicates with Smart Arabic/Fuzzy or Exact matching. Export multi-sheet .xlsx reports 100% locally in your browser.',
      keywords: [
        'excel duplicate detector',
        'compare two excel lists',
        'find missing rows excel',
        'smart arabic fuzzy list matching',
        'merge excel lists remove duplicates',
      ],
      h1: 'Excel Duplicate Detector & List Comparator',
      intro:
        'A 100% browser-local Excel utility to compare two lists (A vs B) for common, missing, new, and clean merged rows—or audit a single sheet for duplicate entries with exact counts, Smart Arabic/Fuzzy matching, and multi-sheet .xlsx export.',
      steps: [
        'Choose Compare Two Lists (A vs B) or Single Sheet Duplicate Audit and upload .xlsx/.csv files or paste rows.',
        'Pick the match column and choose Smart Arabic/Fuzzy matching or Exact Match for National IDs and codes.',
        'Review instant tabs (Common, Missing, New, Clean Merged) and export a multi-sheet .xlsx report, single tab, CSV, or copy as TSV.',
      ],
      faqs: [
        {
          question: 'How does Smart Arabic matching prevent false mismatches?',
          answer:
            'It normalizes hamzas (أ، إ، آ → ا), ta marbuta (ة → ه), yaa/alef maqsura (ي ↔ ى), and extra spaces so minor spelling variations still match reliably.',
        },
        {
          question: 'Can I export every result category in one Excel workbook?',
          answer:
            'Yes—the full report creates a multi-sheet .xlsx workbook with Summary, Common, Missing, New, and Clean Merged sheets while preserving long numeric IDs as text.',
        },
        {
          question: 'Are my Excel lists uploaded to a server?',
          answer:
            'Never. Every comparison, duplicate audit, and export executes 100% client-side inside your browser.',
        },
      ],
    },
  },

  'arabic-name-splitter-normalizer': {
    slug: 'arabic-name-splitter-normalizer',
    category: 'excel',
    toolId: 'arabic-name-splitter-normalizer',
    relatedSlugs: [
      'smart-name-national-id-sorter',
      'excel-duplicate-detector-comparator',
      'excel-table-studio',
    ],
    ar: {
      name: 'منظف ومقسّم الأسماء العربية وموحّد النصوص',
      title: 'منظف ومقسّم الأسماء العربية وموحّد النصوص | تقسيم الاسم الرباعي في Excel',
      description:
        'قسّم الاسم الكامل إلى أعمدة (الأول، الأب، الجد، اللقب) مع حماية الأسماء المركبة مثل عبد الله ونور الدين، أو ادمج الأعمدة ووحّد الهمزات والتاء المربوطة وأزل التشكيل والألقاب 100% محلياً.',
      keywords: [
        'تقسيم الأسماء العربية Excel',
        'فصل الاسم الرباعي إلى أعمدة',
        'توحيد الهمزات والتاء المربوطة',
        'تنظيف أسماء الموظفين والطلاب',
        'إزالة الألقاب والتشكيل اكسل',
      ],
      h1: 'منظف ومقسّم الأسماء العربية وموحّد النصوص',
      intro:
        'أداة Excel تعمل محلياً 100% داخل متصفحك لتحليل وتقسيم الأسماء العربية الكاملة إلى أعمدة منفصلة مع الحفاظ على الأسماء المركبة (عبد الله، أبو بكر، نور الدين...) أو دمج الأعمدة وتنظيف وتوحيد النصوص بنقرة واحدة.',
      steps: [
        'ارفع ملف .xlsx/.csv أو الصق جدول الأسماء أو حمّل البيانات التجريبية للتجربة الفورية.',
        'اختر وضع التقسيم أو الدمج والتنظيف، وفعّل خيارات توحيد الهمزات وة/ه وى/ي وإزالة التشكيل والألقاب.',
        'انسخ عموداً أو خلية أو صفوفاً محددة بالنسخ الجزئي الذكي، أو صدّر ملف .xlsx / .csv منسقاً.',
      ],
      faqs: [
        {
          question: 'كيف تحمي الأداة الأسماء العربية المركبة عند التقسيم؟',
          answer:
            'تتعرف الخوارزمية تلقائياً على بادئات مثل (عبد، أبو، أم، بن، ابن، آل) ولاحقات مثل (الدين، الإسلام، الله، الرحمن) وتبقي الاسم المركب كوحدة واحدة.',
        },
        {
          question: 'هل يمكن إزالة الألقاب مثل د/ وم/ وأ/ وتوحيد الهمزات؟',
          answer:
            'نعم، تتوفر مفاتيح مستقلة لإزالة الألقاب العربية والإنجليزية والتشكيل والتطويل والرموز وتوحيد الهمزات والتاء المربوطة والألف اللينة.',
        },
        {
          question: 'هل تُرفع بيانات الأسماء إلى أي خادم خارجي؟',
          answer:
            'لا إطلاقاً؛ تعمل الأداة بالكامل داخل المتصفح (Client-Side) دون أي رفع أو تخزين خارجي.',
        },
      ],
    },
    en: {
      name: 'Arabic Name Splitter & Text Normalizer',
      title: 'Arabic Name Splitter & Text Normalizer — Split Compound Names & Clean Excel',
      description:
        'Split Arabic full names into First, Father, Grandfather & Last columns while preserving compound names (عبد الله, نور الدين), or merge and normalize Excel columns 100% locally.',
      keywords: [
        'arabic name splitter excel',
        'split compound arabic names',
        'arabic text normalizer',
        'normalize hamza ta marbuta',
        'merge clean name columns excel',
      ],
      h1: 'Arabic Name Splitter & Text Normalizer',
      intro:
        'A 100% browser-local Excel utility that splits Arabic full names into First, Father, Grandfather, and Last/Rest columns while protecting compound names, or merges and cleans selected columns with one-click normalization toggles.',
      steps: [
        'Upload an .xlsx/.csv file, paste tabular names directly, or load sample data for instant testing.',
        'Pick Split Full Name or Merge & Clean Columns and toggle normalization rules (spaces, tashkeel, honorifics, hamzas, ة/ه, ى/ي).',
        'Use Smart Partial Copy for columns, cells, or selected rows, or export formatted .xlsx / UTF-8 BOM .csv files.',
      ],
      faqs: [
        {
          question: 'How does the splitter keep compound Arabic names intact?',
          answer:
            'Built-in Arabic compound rules recognize prefixes (عبد، أبو، أم، بن، ابن، آل) and suffixes (الدين، الإسلام، الله، الرحمن...) so multi-word names stay inside a single column.',
        },
        {
          question: 'Can I strip honorifics and normalize Arabic characters in one pass?',
          answer:
            'Yes—toggle honorific stripping (أ/, د/, م/, السيد/, Dr., Mr.), tashkeel/tatweel removal, symbol cleanup, hamza unification, ta marbuta unification, and alef maqsura normalization.',
        },
        {
          question: 'Are personal names or Excel sheets uploaded anywhere?',
          answer:
            'Never. Every splitting, merging, cleaning, copying, and export operation runs 100% locally in your browser.',
        },
      ],
    },
  },

  'excel-sheet-splitter-merger': {
    slug: 'excel-sheet-splitter-merger',
    category: 'excel',
    toolId: 'excel-sheet-splitter-merger',
    relatedSlugs: [
      'excel-table-studio',
      'excel-duplicate-detector-comparator',
      'smart-name-national-id-sorter',
    ],
    ar: {
      name: 'مقسّم ودامج شيتات الإكسل الذكي',
      title: 'مقسّم ودامج شيتات الإكسل الذكي | تقسيم حسب العمود ودمج عدة ملفات ZIP',
      description:
        'قسّم أي شيت Excel/CSV كبير حسب العمود إلى أوراق متعددة أو ملفات مستقلة في ZIP، أو ادمج عدة ملفات وأوراق مع توحيد الأعمدة وعمود المصدر 100% محلياً.',
      keywords: [
        'تقسيم ملف Excel حسب العمود',
        'دمج عدة ملفات إكسل في ملف واحد',
        'تقسيم شيت اكسل إلى ملفات ZIP',
        'دمج أوراق Excel مع عمود المصدر',
        'مقسّم ودامج الإكسل الذكي',
      ],
      h1: 'مقسّم ودامج شيتات الإكسل الذكي',
      intro:
        'أداة Excel محلية 100% لتقسيم الشيتات الكبيرة حسب العمود إلى أوراق متعددة أو ملفات مستقلة داخل ZIP، ودمج عدة ملفات وأوراق في جدول موحد مع توحيد الأعمدة وإضافة عمود «المصدر / اسم الملف» والنسخ الجزئي الذكي.',
      steps: [
        'اختر وضع التقسيم حسب العمود أو دمج عدة ملفات وأوراق، ثم ارفع ملفات .xlsx/.csv أو حمّل البيانات التجريبية.',
        'حدد عمود التقسيم أو الأوراق المطلوبة للدمج مع خيار توحيد الأعمدة وعمود المصدر.',
        'استعرض المعاينة واستخدم النسخ الجزئي الذكي، ثم صدّر Excel متعدد الأوراق أو ملفات ZIP أو CSV.',
      ],
      faqs: [
        {
          question: 'كيف أصدر كل مجموعة في ملف Excel مستقل؟',
          answer:
            'بعد اختيار عمود التقسيم، اضغط على زر «تصدير ملفات مستقلة (ZIP)» لتحصل على ملف ZIP يضم ملف .xlsx منسقاً لكل مجموعة.',
        },
        {
          question: 'هل يتعرف الدمج على اختلاف ترتيب الأعمدة؟',
          answer:
            'نعم، يطابق خيار توحيد الأعمدة المتشابهة العناوين تلقائياً حتى لو اختلف ترتيبها أو وجدت مسافات أو فروقات همزات بسيطة.',
        },
        {
          question: 'هل تُرفع ملفات Excel إلى أي سيرفر؟',
          answer:
            'لا إطلاقاً؛ تعمل الأداة بالكامل داخل المتصفح (Client-Side) دون أي رفع أو تخزين خارجي.',
        },
      ],
    },
    en: {
      name: 'Excel Sheet Splitter & Merger',
      title: 'Excel Sheet Splitter & Merger — Split by Column to Sheets/ZIP & Merge Locally',
      description:
        'Split large Excel/CSV files by column into multi-sheet workbooks or separate ZIP files, or merge multiple workbooks/tabs with smart header alignment 100% locally.',
      keywords: [
        'excel sheet splitter',
        'split excel by column to zip',
        'merge multiple excel files',
        'combine excel tabs with source column',
        'smart excel splitter merger',
      ],
      h1: 'Excel Sheet Splitter & Merger',
      intro:
        'A 100% browser-local Excel utility to split large sheets by column into multi-sheet workbooks or individual ZIP files, and merge multiple files or tabs into one unified table with automatic column alignment and a Source/File Name column.',
      steps: [
        'Pick Split by Column or Merge Multiple Files/Sheets and upload .xlsx/.csv files or load sample data.',
        'Select the grouping column or toggle sheets, smart header unification, and the Source/File Name column.',
        'Preview results with Smart Partial Copy, then export multi-sheet .xlsx, standalone ZIP archive, or CSV.',
      ],
      faqs: [
        {
          question: 'Can I export every split group as its own Excel file?',
          answer:
            'Yes—click Export Separate Files (ZIP) to download a single ZIP containing one formatted .xlsx file per group.',
        },
        {
          question: 'What if merged files have columns in different orders?',
          answer:
            'Smart header unification automatically aligns matching columns across files regardless of order, extra spaces, casing, or minor Arabic variants.',
        },
        {
          question: 'Are my Excel files uploaded to a server?',
          answer:
            'Never. Every split, merge, ZIP archive, and export runs 100% client-side in your browser.',
        },
      ],
    },
  },

  ...SEO_PDF_TOOLS_CONFIG,
  ...SEO_FILE_TOOLS_CONFIG,
  ...SEO_TEXT_TOOLS_CONFIG,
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
