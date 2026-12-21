export type ColorTemperature = 'all' | 'warm' | 'cool' | 'neutral';

export interface ColorPsychologyShade {
  nameAr: string;
  nameEn: string;
  hex: string;
}

export interface ColorPsychologyEntry {
  id: string;
  nameAr: string;
  nameEn: string;
  hex: string;
  temperature: Exclude<ColorTemperature, 'all'>;
  hueRange: [number, number]; // inclusive rough degree range for wheel linking
  taglineAr: string;
  taglineEn: string;
  meaningsAr: string[];
  meaningsEn: string[];
  psychologyAr: string;
  psychologyEn: string;
  brandingUsesAr: string[];
  brandingUsesEn: string[];
  cautionAr: string;
  cautionEn: string;
  shades: ColorPsychologyShade[];
}

export const COLOR_TEMPERATURE_FILTERS: Array<{
  id: ColorTemperature;
  ar: string;
  en: string;
}> = [
  { id: 'all', ar: 'جميع الألوان (10)', en: 'All Colors (10)' },
  { id: 'warm', ar: 'ألوان دافئة', en: 'Warm' },
  { id: 'cool', ar: 'ألوان باردة', en: 'Cool' },
  { id: 'neutral', ar: 'ألوان محايدة', en: 'Neutral' },
];

export const COLOR_PSYCHOLOGY_DATA: ColorPsychologyEntry[] = [
  {
    id: 'red',
    nameAr: 'الأحمر',
    nameEn: 'Red',
    hex: '#DC2626',
    temperature: 'warm',
    hueRange: [345, 18],
    taglineAr: 'الطاقة القصوى، الجرأة، والإلحاح الفوري',
    taglineEn: 'Peak energy, boldness, and immediate urgency',
    meaningsAr: ['الشغف', 'الطاقة', 'الحماس', 'القوة', 'العاطفة', 'السرعة'],
    meaningsEn: ['Passion', 'Energy', 'Urgency', 'Power', 'Boldness', 'Speed'],
    psychologyAr:
      'يرفع اللون الأحمر الانتباه البصري بسرعة فائقة ويُحفّز الشعور بالإثارة واتخاذ القرار السريع. لذا يُعد من أقوى الألوان لجذب العين نحو أزرار الدعوة للإجراء (CTA) أو العروض محدودة الوقت.',
    psychologyEn:
      'Red captures visual attention faster than nearly any other hue, heightening arousal and encouraging decisive action. It excels for high-priority CTAs, alerts, and time-sensitive offers.',
    brandingUsesAr: [
      'المطاعم وتطبيقات توصيل الطعام السريع',
      'العروض التجارية والتخفيضات الموسمية',
      'الرياضة والترفيه والألعاب التنافسية',
      'السيارات والأداء العالي والتقنيات الجريئة',
    ],
    brandingUsesEn: [
      'Restaurants and fast food delivery apps',
      'Retail sales, clearance banners, and urgency CTAs',
      'Sports, entertainment, and competitive gaming',
      'Automotive and high-performance brands',
    ],
    cautionAr:
      'الإفراط في الأحمر قد يوحي بالتوتر أو الخطر أو العدوانية. استخدمه بذكاء كلون إبراز (Accent) مع خلفيات هادئة ومتوازنة.',
    cautionEn:
      'Overusing red can feel aggressive, stressful, or alarmist. Reserve it as a disciplined accent against calm, neutral surfaces.',
    shades: [
      { nameAr: 'قرمزي ملكي', nameEn: 'Crimson', hex: '#B91C1C' },
      { nameAr: 'أحمر ناري', nameEn: 'Scarlet', hex: '#EF4444' },
      { nameAr: 'عنابي دافئ', nameEn: 'Burgundy', hex: '#7F1D1D' },
      { nameAr: 'مرجاني زاهي', nameEn: 'Coral Red', hex: '#F87171' },
      { nameAr: 'طوبي عتيق', nameEn: 'Terracotta', hex: '#C2410C' },
    ],
  },
  {
    id: 'orange',
    nameAr: 'البرتقالي',
    nameEn: 'Orange',
    hex: '#EA580C',
    temperature: 'warm',
    hueRange: [19, 44],
    taglineAr: 'الدفء، الإبداع، والود الشبابي',
    taglineEn: 'Warmth, creativity, and approachable energy',
    meaningsAr: ['الحيوية', 'الابتكار', 'الترحيب', 'الثقة', 'المغامرة', 'التفاؤل'],
    meaningsEn: ['Vitality', 'Creativity', 'Warmth', 'Confidence', 'Adventure', 'Optimism'],
    psychologyAr:
      'يجمع البرتقالي بين حماس الأحمر وتفاؤل الأصفر دون أن يبدو حاداً أو مقلقاً. يمنح المستخدمين إحساساً بالترحيب والسهولة، ويشجع على التفاعل والاكتشاف في الواجهات الرقمية.',
    psychologyEn:
      'Orange blends red’s enthusiasm with yellow’s cheerfulness while feeling far more welcoming. It lowers perceived friction and nudges users toward playful exploration.',
    brandingUsesAr: [
      'الشركات الناشئة ومنصات التعليم التفاعلي',
      'متاجر التجارة الإلكترونية وأزرار الشراء',
      'علامات اللياقة والأنشطة الخارجية والسفر',
      'الوكالات الإبداعية ومحتوى الأطفال والشباب',
    ],
    brandingUsesEn: [
      'Startups and interactive e-learning platforms',
      'E-commerce checkout buttons and deal badges',
      'Fitness, outdoor adventure, and travel brands',
      'Creative agencies and youth-focused products',
    ],
    cautionAr:
      'قد تقلل الدرجات الفاقعة من إحساس الفخامة أو الجدية في الخدمات المالية أو الطبية، وقد يضعف تباين النص الأبيض فوقه.',
    cautionEn:
      'Neon oranges can undermine luxury or clinical trust, and pure white text often struggles for contrast on bright orange fills.',
    shades: [
      { nameAr: 'برتقالي غروب', nameEn: 'Sunset', hex: '#F97316' },
      { nameAr: 'كهرماني محروق', nameEn: 'Burnt Amber', hex: '#C2410C' },
      { nameAr: 'خوخي ناعم', nameEn: 'Peach', hex: '#FDBA74' },
      { nameAr: 'يوسفي ساطع', nameEn: 'Tangerine', hex: '#FB923C' },
      { nameAr: 'نحاسي داكن', nameEn: 'Copper', hex: '#9A3412' },
    ],
  },
  {
    id: 'yellow',
    nameAr: 'الأصفر',
    nameEn: 'Yellow',
    hex: '#EAB308',
    temperature: 'warm',
    hueRange: [45, 70],
    taglineAr: 'الإشراق، التفاؤل، والوضوح الذهني',
    taglineEn: 'Optimism, sunlight, and instant clarity',
    meaningsAr: ['السعادة', 'الإلهام', 'الوضوح', 'الشباب', 'التنبيه', 'الإشراق'],
    meaningsEn: ['Joy', 'Inspiration', 'Clarity', 'Youth', 'Attention', 'Sunlight'],
    psychologyAr:
      'يرتبط الأصفر بضوء الشمس والنشاط الذهني والابتسامة الفورية. يعمل بشكل ممتاز لإبراز الملاحظات المهمة والعلامات التحذيرية الودودة ولمسات الإبداع داخل التصاميم.',
    psychologyEn:
      'Yellow radiates daylight, optimism, and mental sharpness. It works reliably to draw the eye to highlights, friendly warnings, and creative spark points.',
    brandingUsesAr: [
      'العلامات الترفيهية وتطبيقات التواصل والإبداع',
      'منتجات الأطفال والقرطاسية والتعليم المبكر',
      'الخدمات اللوجستية والتوصيل السريع',
      'تنبيهات الحالة وإشارات الإرشاد البصري',
    ],
    brandingUsesEn: [
      'Entertainment, social apps, and creative tools',
      'Children’s goods, stationery, and early education',
      'Logistics, postal, and rapid courier services',
      'Status callouts and visual guidance markers',
    ],
    cautionAr:
      'تجنّب استخدام النص الأبيض فوق الأصفر الساطع؛ استخدم دائماً نصاً داكناً (مثل الفحمي أو الكحلي) لضمان اجتياز معايير WCAG.',
    cautionEn:
      'Never pair white text on bright yellow backgrounds. Always anchor yellow with deep charcoal or navy text to pass WCAG contrast.',
    shades: [
      { nameAr: 'ذهبي مشمس', nameEn: 'Solar Gold', hex: '#FACC15' },
      { nameAr: 'كهرمان دافئ', nameEn: 'Amber', hex: '#F59E0B' },
      { nameAr: 'خردلي أنيق', nameEn: 'Mustard', hex: '#CA8A04' },
      { nameAr: 'ليموني فاتح', nameEn: 'Soft Lemon', hex: '#FEF08A' },
      { nameAr: 'عسلي عميق', nameEn: 'Honey', hex: '#A16207' },
    ],
  },
  {
    id: 'green',
    nameAr: 'الأخضر',
    nameEn: 'Green',
    hex: '#16A34A',
    temperature: 'cool',
    hueRange: [71, 159],
    taglineAr: 'النمو، التوازن، والاطمئنان الطبيعي',
    taglineEn: 'Growth, harmony, and natural reassurance',
    meaningsAr: ['النمو', 'الطبيعة', 'النجاح', 'الصحة', 'الاستقرار', 'الأمان'],
    meaningsEn: ['Growth', 'Nature', 'Success', 'Wellness', 'Balance', 'Prosperity'],
    psychologyAr:
      'يُعد الأخضر أكثر الألوان إراحة للعين البشرية لأنه يتوسط الطيف المرئي. يعكس الشعور بالنجاح والموافقة والسلامة، مما يجعله الخيار الأول لرسائل التأكيد والمالية المستدامة.',
    psychologyEn:
      'Sitting at the center of the visible spectrum, green is effortlessly restful on the eyes. It symbolizes progress, approval, vitality, and financial growth.',
    brandingUsesAr: [
      'العلامات البيئية والطاقة المتجددة والزراعة',
      'التطبيقات المالية والادخار والاستثمار',
      'الصحة والتغذية والعناية العضوية',
      'رسائل النجاح والتأكيد في واجهات المستخدم',
    ],
    brandingUsesEn: [
      'Sustainability, clean energy, and eco brands',
      'Fintech, savings, and wealth management',
      'Health, organic food, and wellness studios',
      'Success states and confirmation badges in UI',
    ],
    cautionAr:
      'الدرجات الصفراوية الباهتة قد توحي بالركود بينما الدرجات النيون الزاهية تناسب الألعاب والتقنية فقط دون القطاعات الصحية الهادئة.',
    cautionEn:
      'Muddy yellow-greens can feel stagnant, while neon greens suit gaming or crypto far better than calm wellness interfaces.',
    shades: [
      { nameAr: 'زمردي فاخر', nameEn: 'Emerald', hex: '#10B981' },
      { nameAr: 'أخضر غابات', nameEn: 'Forest', hex: '#15803D' },
      { nameAr: 'نعناعي منعش', nameEn: 'Mint', hex: '#6EE7B7' },
      { nameAr: 'زيتوني هادئ', nameEn: 'Sage Olive', hex: '#4D7C0F' },
      { nameAr: 'صنوبري داكن', nameEn: 'Pine', hex: '#14532D' },
    ],
  },
  {
    id: 'cyan',
    nameAr: 'الفيروزي والسماوي',
    nameEn: 'Cyan & Teal',
    hex: '#0891B2',
    temperature: 'cool',
    hueRange: [160, 198],
    taglineAr: 'النقاء الرقمي، الانتعاش، والابتكار العصري',
    taglineEn: 'Digital clarity, freshness, and modern innovation',
    meaningsAr: ['النقاء', 'الهدوء', 'الابتكار', 'التجدد', 'الانفتاح', 'التركيز'],
    meaningsEn: ['Clarity', 'Calm', 'Innovation', 'Freshness', 'Openness', 'Focus'],
    psychologyAr:
      'يمزج الفيروزي بين ثقة الأزرق وتوازن الأخضر، فيقدم شخصية عصرية ذكية تبعث على الهدوء واليقظة في آنٍ واحد. يبرز بجمال مذهل في الوضع الليلي (Dark Mode).',
    psychologyEn:
      'Cyan and teal fuse blue’s dependability with green’s restorative calm. The result feels crisp, intelligent, and modern—especially glowing against dark mode UIs.',
    brandingUsesAr: [
      'منتجات SaaS والذكاء الاصطناعي وتطوير البرمجيات',
      'العيادات الحديثة ومنصات الصحة الرقمية',
      'السياحة الساحلية والرياضات المائية',
      'تطبيقات الإنتاجية والتحليلات والبيانات',
    ],
    brandingUsesEn: [
      'SaaS products, AI tools, and developer platforms',
      'Modern clinics and digital healthcare apps',
      'Coastal hospitality and aquatic sports',
      'Analytics dashboards and productivity software',
    ],
    cautionAr:
      'استخدام الفيروزي الفاتح جداً كنص فوق خلفية بيضاء يفقد المقروئية سريعاً؛ اختر درجات Teal الأغمق للنصوص والروابط.',
    cautionEn:
      'Pale cyan text loses legibility quickly on white canvases; step down to deeper teal shades for readable links and labels.',
    shades: [
      { nameAr: 'سيان ساطع', nameEn: 'Electric Cyan', hex: '#06B6D4' },
      { nameAr: 'تيل محيطي', nameEn: 'Ocean Teal', hex: '#0D9488' },
      { nameAr: 'جليدي نقي', nameEn: 'Ice Aqua', hex: '#67E8F9' },
      { nameAr: 'تركواز عميق', nameEn: 'Deep Teal', hex: '#115E59' },
      { nameAr: 'سماوي كريستال', nameEn: 'Crystal Sky', hex: '#22D3EE' },
    ],
  },
  {
    id: 'blue',
    nameAr: 'الأزرق',
    nameEn: 'Blue',
    hex: '#2563EB',
    temperature: 'cool',
    hueRange: [199, 250],
    taglineAr: 'الثقة المطلقة، الاحترافية، والاستقرار',
    taglineEn: 'Unwavering trust, professionalism, and stability',
    meaningsAr: ['الثقة', 'الاحترافية', 'الأمان', 'الذكاء', 'الهدوء', 'الاعتمادية'],
    meaningsEn: ['Trust', 'Integrity', 'Security', 'Logic', 'Calm', 'Reliability'],
    psychologyAr:
      'يُعد الأزرق اللون الأكثر قبولاً عالمياً في تصميم الهويات والواجهات لأنه يبني شعوراً فورياً بالثقة والأمان والكفاءة العقلانية دون أي ضجيج عاطفي مفرط.',
    psychologyEn:
      'Blue is the most universally trusted hue in branding. It projects competence, calm logic, and institutional security without visual fatigue.',
    brandingUsesAr: [
      'البنوك والتأمين والاستشارات القانونية والمالية',
      'شركات التقنية الكبرى والحوسبة السحابية',
      'المستشفيات والمؤسسات الأكاديمية والأبحاث',
      'تطبيقات التواصل والاجتماعات والأعمال (B2B)',
    ],
    brandingUsesEn: [
      'Banking, insurance, legal, and corporate consulting',
      'Enterprise tech, cybersecurity, and cloud platforms',
      'Hospitals, universities, and research institutes',
      'Communication, SaaS, and B2B productivity suites',
    ],
    cautionAr:
      'قد يبدو الاعتماد على الأزرق وحده تقليدياً أو بارداً. أضف لمسة دافئة أو تدرجاً بنفسجياً خفيفاً لبث التميز والحيوية.',
    cautionEn:
      'Relying solely on corporate blue can feel generic or distant. Pair it with warm accents or subtle violet gradients for personality.',
    shades: [
      { nameAr: 'أزرق ملكي', nameEn: 'Royal Blue', hex: '#1D4ED8' },
      { nameAr: 'كوبالت زاهي', nameEn: 'Cobalt', hex: '#3B82F6' },
      { nameAr: 'كحلي رسمي', nameEn: 'Navy', hex: '#1E3A8A' },
      { nameAr: 'سماوي أزور', nameEn: 'Azure Sky', hex: '#38BDF8' },
      { nameAr: 'نيلي عميق', nameEn: 'Indigo Blue', hex: '#4338CA' },
    ],
  },
  {
    id: 'purple',
    nameAr: 'البنفسجي',
    nameEn: 'Purple',
    hex: '#7C3AED',
    temperature: 'cool',
    hueRange: [251, 295],
    taglineAr: 'الفخامة، الخيال، والرؤية المستقبلية',
    taglineEn: 'Luxury, imagination, and visionary depth',
    meaningsAr: ['الفخامة', 'الإبداع', 'الغموض', 'الحكمة', 'المستقبل', 'التميز'],
    meaningsEn: ['Luxury', 'Creativity', 'Mystery', 'Wisdom', 'Futurism', 'Prestige'],
    psychologyAr:
      'يجمع البنفسجي بين ثبات الأزرق وطاقة الأحمر، مما يمنحه هالة ملكية وإبداعية نادرة. أصبح اللون المميز للمنتجات التقنية الفاخرة واستوديوهات التصميم والذكاء الاصطناعي.',
    psychologyEn:
      'Merging blue’s composure with red’s drive, purple evokes prestige, imagination, and forward-thinking craft. It defines modern AI, creative, and luxury digital brands.',
    brandingUsesAr: [
      'أدوات التصميم والإبداع والذكاء الاصطناعي',
      'العطور ومستحضرات التجميل والهدايا الفاخرة',
      'المنصات الرقمية العصرية والاشتراكات المميزة',
      'الفعاليات الثقافية والموسيقى والمحتوى الفني',
    ],
    brandingUsesEn: [
      'Design studios, creative suites, and AI platforms',
      'Fragrance, beauty, and luxury lifestyle goods',
      'Premium digital subscriptions and Web products',
      'Music, culture, and artistic storytelling brands',
    ],
    cautionAr:
      'تجنّب دمج درجات بنفسجية ثقيلة مع خلفيات سوداء خالصة دون إضاءة أو حدود واضحة للحفاظ على التباين وأناقة التفاصيل.',
    cautionEn:
      'Avoid placing deep purple directly on pure black without luminous tints or crisp borders, or contrast and polish quickly vanish.',
    shades: [
      { nameAr: 'أرجواني كهربائي', nameEn: 'Electric Violet', hex: '#8B5CF6' },
      { nameAr: 'لافندر ناعم', nameEn: 'Lavender', hex: '#C4B5FD' },
      { nameAr: 'أوركيد ملكي', nameEn: 'Orchid', hex: '#A855F7' },
      { nameAr: 'برقوقي داكن', nameEn: 'Plum', hex: '#581C87' },
      { nameAr: 'أمثيست عميق', nameEn: 'Amethyst', hex: '#6D28D9' },
    ],
  },
  {
    id: 'pink',
    nameAr: 'الوردي',
    nameEn: 'Pink',
    hex: '#DB2777',
    temperature: 'warm',
    hueRange: [296, 344],
    taglineAr: 'اللطف، الجاذبية المعاصرة، والجرأة الإبداعية',
    taglineEn: 'Empathy, contemporary charm, and expressive flair',
    meaningsAr: ['اللطف', 'الجاذبية', 'الود', 'الحداثة', 'الإلهام', 'البهجة'],
    meaningsEn: ['Kindness', 'Charm', 'Empathy', 'Modernity', 'Playfulness', 'Warmth'],
    psychologyAr:
      'تمنح الدرجات الوردية الناعمة إحساساً بالهدوء والمودة، بينما تضخ الدرجات الفوشيا والماجنتا طاقة شبابية جريئة ومبتكرة تلفت الأنظار فوراً في التصميم الحديث.',
    psychologyEn:
      'Soft pinks foster compassion and serenity, whereas vibrant magenta and rose deliver fearless, contemporary energy across modern editorial and tech identities.',
    brandingUsesAr: [
      'العناية بالبشرة والأزياء ومنتجات الجمال',
      'الهدايا والحلويات والمقاهي العصرية',
      'المجتمعات الإبداعية والتطبيقات الاجتماعية',
      'التدرجات اللونية الجريئة لعلامات التقنية الحديثة',
    ],
    brandingUsesEn: [
      'Skincare, fashion, and modern beauty brands',
      'Bakeries, gifting, and boutique cafés',
      'Creator communities and lifestyle mobile apps',
      'Bold gradient accents for next-gen tech startups',
    ],
    cautionAr:
      'اختر درجة الوردي بدقة وفق جمهورك؛ الفوشيا المفرط قد يبدو صاخباً في التطبيقات الرسمية أو كثيفة البيانات.',
    cautionEn:
      'Calibrate pink saturation to your audience—excessive neon magenta can distract inside formal or data-heavy applications.',
    shades: [
      { nameAr: 'ماجنتا حيوي', nameEn: 'Vibrant Magenta', hex: '#EC4899' },
      { nameAr: 'وردي بلاش', nameEn: 'Blush Rose', hex: '#F9A8D4' },
      { nameAr: 'فوشيا ملكي', nameEn: 'Berry Rose', hex: '#BE185D' },
      { nameAr: 'وردي سلموني', nameEn: 'Flamingo', hex: '#FB7185' },
      { nameAr: 'خوخي وردي', nameEn: 'Dusty Rose', hex: '#E11D48' },
    ],
  },
  {
    id: 'black',
    nameAr: 'الأسود والداكن',
    nameEn: 'Black & Obsidian',
    hex: '#111827',
    temperature: 'neutral',
    hueRange: [0, 360],
    taglineAr: 'الهيبة، البساطة الراقية، وقوة التباين',
    taglineEn: 'Authority, refined minimalism, and dramatic contrast',
    meaningsAr: ['الفخامة', 'القوة', 'الأناقة', 'الغموض', 'الجدية', 'الحداثة'],
    meaningsEn: ['Luxury', 'Power', 'Elegance', 'Mystery', 'Authority', 'Minimalism'],
    psychologyAr:
      'يعبّر الأسود عن الفخامة الخالدة والتركيز العالي؛ فهو يُبرز الألوان المجاورة والصور والنصوص بدقة سينمائية ويهيئ تجربة مريحة في واجهات الوضع الليلي الاحترافية.',
    psychologyEn:
      'Black embodies timeless prestige and disciplined focus. It amplifies neighboring accent hues and photography while anchoring sleek dark-mode interfaces.',
    brandingUsesAr: [
      'الأزياء الفاخرة والساعات والعلامات الحصرية',
      'أجهزة التكنولوجيا الراقية والتصوير السينمائي',
      'مواقع المصممين ومعارض الأعمال (Portfolios)',
      'تطبيقات التحرير والموسيقى والوضع الليلي',
    ],
    brandingUsesEn: [
      'Haute fashion, luxury watches, and flagship goods',
      'High-end hardware, audio, and cinema tech',
      'Design portfolios and editorial showcases',
      'Creative editors and pro dark-mode workspaces',
    ],
    cautionAr:
      'استبدل الأسود الخالص (#000000) بدرجات الفحمي العميق أو السليت لتقليل إجهاد العين وتحقيق طبقات بصرية أنيقة.',
    cautionEn:
      'Prefer rich obsidian or charcoal surfaces over pure #000000 to avoid eye halation and create clean elevation layers.',
    shades: [
      { nameAr: 'أوبسيديان', nameEn: 'Obsidian', hex: '#0F172A' },
      { nameAr: 'فحمي ليلي', nameEn: 'Charcoal', hex: '#1F2937' },
      { nameAr: 'جرافيت أنيق', nameEn: 'Graphite', hex: '#374151' },
      { nameAr: 'سليت معدني', nameEn: 'Steel Slate', hex: '#475569' },
      { nameAr: 'أونيكس دافئ', nameEn: 'Warm Onyx', hex: '#1C1917' },
    ],
  },
  {
    id: 'white',
    nameAr: 'الأبيض والرمادي',
    nameEn: 'White & Neutral',
    hex: '#94A3B8',
    temperature: 'neutral',
    hueRange: [0, 360],
    taglineAr: 'المساحة النقية، التوازن، ووضوح القراءة',
    taglineEn: 'Pure breathing room, balance, and clarity',
    meaningsAr: ['النقاء', 'البساطة', 'الوضوح', 'التنظيم', 'الهدوء', 'الصدق'],
    meaningsEn: ['Purity', 'Simplicity', 'Clarity', 'Order', 'Calm', 'Honesty'],
    psychologyAr:
      'تمنح المساحات البيضاء والرمادية المحايدة التصميمَ تنفساً بصرياً مريحاً، وترتّب التسلسل الهرمي للمعلومات لتصبح العناصر الأساسية والألوان البارزة أكثر وضوحاً وأناقة.',
    psychologyEn:
      'Whites and neutral grays grant interfaces essential breathing room. They organize visual hierarchy so focal content and primary brand colors shine effortlessly.',
    brandingUsesAr: [
      'المتاجر الإلكترونية البسيطة ومنصات التصفح',
      'التطبيقات الطبية والصحية ومراكز العناية',
      'أنظمة التصميم المؤسسية ولوحات التحكم',
      'المنصات الإخبارية والكتب والمحتوى القرائي',
    ],
    brandingUsesEn: [
      'Minimalist e-commerce and flagship retail',
      'Medical clinics, skincare, and clean wellness',
      'Enterprise design systems and SaaS dashboards',
      'Publishing, documentation, and reading apps',
    ],
    cautionAr:
      'الإفراط في البياض الساطع دون تباين كافٍ للحدود أو الظلال قد يجعل الواجهة تبدو فارغة أو صعبة التمييز بين البطاقات.',
    cautionEn:
      'Pure white layouts without crisp borders or subtle tonal shifts can feel sterile and blur card boundaries.',
    shades: [
      { nameAr: 'ثلجي نقي', nameEn: 'Snow Surface', hex: '#F8FAFC' },
      { nameAr: 'سحابي ناعم', nameEn: 'Cloud Gray', hex: '#E2E8F0' },
      { nameAr: 'فضي متوازن', nameEn: 'Silver Mist', hex: '#CBD5E1' },
      { nameAr: 'عاجي دافئ', nameEn: 'Warm Ivory', hex: '#F5F5F4' },
      { nameAr: 'رمادي صخري', nameEn: 'Stone Gray', hex: '#64748B' },
    ],
  },
];

/**
 * Finds the best matching psychology profile for any HSL hue (and low-saturation neutrals).
 */
export function findClosestPsychologyColor(h: number, s: number, l: number): ColorPsychologyEntry {
  if (s <= 14) {
    return l < 42
      ? COLOR_PSYCHOLOGY_DATA.find((c) => c.id === 'black')!
      : COLOR_PSYCHOLOGY_DATA.find((c) => c.id === 'white')!;
  }
  const hue = ((h % 360) + 360) % 360;
  if (hue >= 345 || hue <= 18) return COLOR_PSYCHOLOGY_DATA[0]; // red
  if (hue <= 44) return COLOR_PSYCHOLOGY_DATA[1]; // orange
  if (hue <= 70) return COLOR_PSYCHOLOGY_DATA[2]; // yellow
  if (hue <= 159) return COLOR_PSYCHOLOGY_DATA[3]; // green
  if (hue <= 198) return COLOR_PSYCHOLOGY_DATA[4]; // cyan
  if (hue <= 250) return COLOR_PSYCHOLOGY_DATA[5]; // blue
  if (hue <= 295) return COLOR_PSYCHOLOGY_DATA[6]; // purple
  return COLOR_PSYCHOLOGY_DATA[7]; // pink
}
