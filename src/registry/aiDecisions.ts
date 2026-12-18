export type AiArchitectureKind = 'external-paid-api' | 'local-webgpu-candidate' | 'hybrid-local-plus-api';

export type AiApprovalState = 'active-paid-api' | 'proposed-pending-approval' | 'hybrid-local-active';

export interface ProposedAiToolItem {
  id: string;
  nameAr: string;
  nameEn: string;
  groupId: string;
}

export interface AiDecisionGroup {
  id: string;
  titleAr: string;
  titleEn: string;
  architectureKind: AiArchitectureKind;
  architectureLabelAr: string;
  architectureLabelEn: string;
  approvalState: AiApprovalState;
  isFreeUnlimited: false;
  licenseApprovedForCommercialUse: boolean;
  recommendedStack: string;
  rejectedNonCommercialModels: Array<{ model: string; reasonAr: string; reasonEn: string }>;
  toolsCovered: Array<{ id: string; nameAr: string; nameEn: string; activeNow: boolean; linkedSlug?: string }>;
  commercialLicenseAr: string;
  commercialLicenseEn: string;
  processingAndGpuAr: string;
  processingAndGpuEn: string;
  estimatedCostPerImageAr: string;
  estimatedCostPerImageEn: string;
  dataRetentionPolicyAr: string;
  dataRetentionPolicyEn: string;
  latencyAndLimitsAr: string;
  latencyAndLimitsEn: string;
  qualityAndEdgeCasesAr: string;
  qualityAndEdgeCasesEn: string;
  fallbackStrategyAr: string;
  fallbackStrategyEn: string;
  ownerDecisionSummaryAr: string;
  ownerDecisionSummaryEn: string;
}

export const ALL_PROPOSED_AI_TOOLS: ProposedAiToolItem[] = [
  { id: 'remove-background', nameAr: 'إزالة الخلفية', nameEn: 'Remove Background', groupId: 'bg-cutout' },
  { id: 'remove-object', nameAr: 'إزالة العناصر والأشخاص', nameEn: 'Remove Objects & People', groupId: 'generative-inpaint-outpaint' },
  { id: 'remove-text', nameAr: 'إزالة النصوص من الصور', nameEn: 'Remove Text from Images', groupId: 'generative-inpaint-outpaint' },
  { id: 'enhance-quality', nameAr: 'تحسين الجودة', nameEn: 'Quality Enhancement', groupId: 'enhance-sr-denoise' },
  { id: 'upscale-image', nameAr: 'تكبير الصور Super Resolution', nameEn: 'Super Resolution Upscaling', groupId: 'enhance-sr-denoise' },
  { id: 'restore-old-photos', nameAr: 'ترميم الصور القديمة', nameEn: 'Old Photo Restoration', groupId: 'restoration-portrait' },
  { id: 'colorize-old-photos', nameAr: 'تلوين الصور القديمة', nameEn: 'Old Photo Colorization', groupId: 'restoration-portrait' },
  { id: 'portrait-enhancement', nameAr: 'تحسين الوجوه والبورتريه', nameEn: 'Portrait & Face Enhancement', groupId: 'restoration-portrait' },
  { id: 'denoise-dereflection', nameAr: 'إزالة التشويش والانعكاسات', nameEn: 'Denoise & De-reflection', groupId: 'enhance-sr-denoise' },
  { id: 'outpainting', nameAr: 'توسيع الصورة Outpainting', nameEn: 'Image Outpainting', groupId: 'generative-inpaint-outpaint' },
  { id: 'generate-background', nameAr: 'توليد خلفية من وصف', nameEn: 'AI Background Generation', groupId: 'generative-inpaint-outpaint' },
  { id: 'ai-image-generator', nameAr: 'توليد صورة من نص', nameEn: 'Text-to-Image Generation', groupId: 'text-to-image-paid' },
];

export const AI_DECISION_GROUPS: AiDecisionGroup[] = [
  {
    id: 'bg-cutout',
    titleAr: 'المجموعة 1: عزل وإزالة الخلفية',
    titleEn: 'Group 1: Background Removal & Cutout',
    architectureKind: 'hybrid-local-plus-api',
    architectureLabelAr: 'نموذج محلي WebGPU/WASM (MIT/Apache 2.0) + مسار سحابي اختياري مدفوع',
    architectureLabelEn: 'Local WebGPU/WASM (MIT/Apache 2.0) + Optional Paid Cloud Tier',
    approvalState: 'proposed-pending-approval',
    isFreeUnlimited: false,
    licenseApprovedForCommercialUse: true,
    recommendedStack: 'BiRefNet-Lite / IS-Net ONNX Runtime Web (WebGPU/WASM) or gemini-nano-banana-3 (background: transparent)',
    rejectedNonCommercialModels: [
      {
        model: 'BRIA RMBG-1.4',
        reasonAr: 'مرفوضة للاستخدام التجاري الافتراضي لأن ترخيص الأوزان العام مقيد بـ CC BY-NC-4.0 غير تجاري ما لم يُشترَ ترخيص تجاري منفصل.',
        reasonEn: 'Rejected for default commercial deployment because public weights carry CC BY-NC-4.0 non-commercial terms unless separately licensed.',
      },
    ],
    toolsCovered: [
      { id: 'remove-background', nameAr: 'إزالة الخلفية', nameEn: 'Remove Background', activeNow: false, linkedSlug: 'remove-background' },
    ],
    commercialLicenseAr:
      'اعتماد BiRefNet (MIT) أو DIS/IS-Net (Apache-2.0) وكود ONNX Runtime Web (MIT) للتنفيذ التجاري الحر، أو واجهة Gemini API التجارية المدفوعة عبر الخادم.',
    commercialLicenseEn:
      'Approved commercial weights: BiRefNet (MIT) or DIS/IS-Net (Apache-2.0) via MIT-licensed ONNX Runtime Web, or commercial-licensed Gemini API server calls.',
    processingAndGpuAr:
      'المسار المحلي يعمل على GPU المتصفح (WebGPU/WASM) بذاكرة RAM/VRAM لا تقل عن 2 جيجابايت؛ ولا يتطلب خادم GPU إذا اختير التشغيل المحلي (مع خيار سحابي L4/API للصور الكبيرة).',
    processingAndGpuEn:
      'Local path executes on client WebGPU/WASM requiring ~2 GB browser RAM/VRAM with zero GPU server hosting cost; optional paid cloud path requires no local GPU.',
    estimatedCostPerImageAr:
      'المسار المحلي: 0$ تكلفة خادم (حمل الحوسبة على جهاز المستخدم) — المسار السحابي المدفوع عبر Gemini: يُحاسب لكل طلب توليد/تعديل وفق تسعير Gemini Image المدفوع.',
    estimatedCostPerImageEn:
      'Local WebGPU path: $0 per-image server compute; Cloud fallback via paid Gemini API is metered per image call under billing tier.',
    dataRetentionPolicyAr:
      'المسار المحلي: 0 ثانية (الصورة لا تغادر المتصفح إطلاقًا). المسار السحابي: stateless عبر تمرير store: false وعدم حفظ أي صور على القرص أو في قاعدة بيانات.',
    dataRetentionPolicyEn:
      'Local mode: zero server transmission. Cloud API mode: stateless (`store: false`) with zero persistent disk or DB storage.',
    latencyAndLimitsAr:
      'محليًا: 1.5–5 ثوانٍ على WebGPU (أو 6–14 ثانية على CPU WASM)، حد 25 ميجابايت وأبعاد حتى 2048px أثناء الاستدلال. سحابيًا: 3–8 ثوانٍ.',
    latencyAndLimitsEn:
      'Local: 1.5–5s WebGPU (6–14s CPU WASM), capped at 25 MB input / 2048px inference edge. Cloud API: 3–8s per request.',
    qualityAndEdgeCasesAr:
      'يُختبر على خصلات الشعر الناعمة، الزجاج الشفاف، الفراء، وخلفيات مشابهة للون الهدف؛ وتتفوق BiRefNet/Gemini على U²-Net القديمة في الشعر والحواف الدقيقة.',
    qualityAndEdgeCasesEn:
      'Benchmarked on fine hair wisps, translucent glass, fur, and low-contrast backgrounds; BiRefNet/Gemini significantly outperform legacy U²-Net on hair.',
    fallbackStrategyAr:
      'عند تعطل WebGPU أو نفاد حصة API، التحويل التلقائي إلى أداة «التحديد الموضعي والأقنعة» (لاسو + فرشاة + Feather) المتاحة حاليًا مجانًا.',
    fallbackStrategyEn:
      'On WebGPU failure or API exhaustion, fail transparently and direct users to our free local Selection & Mask Tools (Lasso + Feather).',
    ownerDecisionSummaryAr:
      'القرار المقترح: اعتماد البديل التجاري النظيف (BiRefNet MIT في المتصفح للمستخدم المجاني أو Gemini transparent-PNG في الباقة المدفوعة) وعدم استخدام RMBG-1.4 غير التجارية.',
    ownerDecisionSummaryEn:
      'Proposed decision: Adopt MIT-licensed BiRefNet local WebGPU for free tier + Paid Gemini transparent PNG option; block NC weights.',
  },
  {
    id: 'generative-inpaint-outpaint',
    titleAr: 'المجموعة 2: الإزالة التوليدية وتوسيع الصور وتوليد الخلفيات',
    titleEn: 'Group 2: Generative Inpainting, Outpainting & Background Replacement',
    architectureKind: 'external-paid-api',
    architectureLabelAr: 'API خارجي مدفوع عبر الخادم (@google/genai) — غير متاح مجانًا بلا حدود',
    architectureLabelEn: 'Paid Server-Side External API (@google/genai) — Explicitly Metered',
    approvalState: 'proposed-pending-approval',
    isFreeUnlimited: false,
    licenseApprovedForCommercialUse: true,
    recommendedStack: 'gemini-3.1-flash-lite-image / gemini-nano-banana-3 via server /api/images/edit (hard-mask + prompt, store: false)',
    rejectedNonCommercialModels: [
      {
        model: 'Stable Diffusion / Flux weights with non-commercial community licenses or unverified Lora weights',
        reasonAr: 'تتطلب خوادم GPU باهظة (24GB+ VRAM) أو تخضع لبعض القيود/التكاليف التشغيلية المعقدة مقارنةً بواجهة Google المدفوعة المدارة.',
        reasonEn: 'Requires costly 24GB+ VRAM GPU cluster management and strict commercial license vetting per checkpoint.',
      },
    ],
    toolsCovered: [
      { id: 'remove-object', nameAr: 'إزالة العناصر والأشخاص', nameEn: 'Remove Objects & People', activeNow: false, linkedSlug: 'remove-object' },
      { id: 'remove-text', nameAr: 'إزالة النصوص من الصور', nameEn: 'Remove Text from Images', activeNow: false },
      { id: 'outpainting', nameAr: 'توسيع الصورة Outpainting', nameEn: 'Image Outpainting', activeNow: false },
      { id: 'generate-background', nameAr: 'توليد خلفية من وصف', nameEn: 'AI Background Generation', activeNow: false },
    ],
    commercialLicenseAr:
      'تغطية تجارية رسمية بموجب شروط Gemini API Paid Tier (يُحظر تقديمها كميزة مجانية غير محدودة؛ الحصة المجانية 0 للنماذج المصنفة Paid).',
    commercialLicenseEn:
      'Permitted commercially under paid Gemini API billing terms; strictly disclosed as paid/metered (zero free-tier token quota on nano-banana models).',
    processingAndGpuAr:
      'معالجة سحابية بالكامل عبر خادم Express (/api/images/*)؛ لا يتطلب أي GPU محلي على خادم التطبيق أو جهاز المستخدم.',
    processingAndGpuEn:
      '100% cloud inference proxied safely through Express /api/images/* routes; zero dedicated GPU required on host server or client device.',
    estimatedCostPerImageAr:
      'مدفوع لكل عملية (تحرير بقناع أو توليد خلفية 1K/2K/4K)، ولذلك يجب ربط مفتاح بفوترة مفعّلة مع سقف يومي لكل مستخدم عند التشغيل التجاري.',
    estimatedCostPerImageEn:
      'Metered per image edit/generation call (1K/2K/4K tiers); requires billing-enabled API key and per-user rate/quota caps.',
    dataRetentionPolicyAr:
      'الالتزام التام بـ `store: false` على كل طلبات `ai.interactions.create` حتى لا تُحتفظ صور المستخدمين في سجل الخادم.',
    dataRetentionPolicyEn:
      'Mandatory `store: false` on every `ai.interactions.create` call so source photos and masks are never retained server-side.',
    latencyAndLimitsAr:
      'الزمن المتوقع 4–12 ثانية حسب الدقة (1K أسرع من 4K)؛ حد إدخال حتى 20 ميجابايت مع إرسال قناع ثنائي أبيض/أسود لإزالة العناصر بدقة.',
    latencyAndLimitsEn:
      '4–12s latency depending on resolution; 20 MB input limit with binary PNG mask annotations for precise edit localization.',
    qualityAndEdgeCasesAr:
      'اختبارات الحالات الصعبة: النصوص العربية المعقدة فوق خلفيات مزخرفة، إزالة أشخاص أمام خطوط هندسية، وتوافق الإضاءة عند Outpainting.',
    qualityAndEdgeCasesEn:
      'Hard tests: Arabic typography over textured patterns, person removal across architectural lines, and perspective continuity in Outpainting.',
    fallbackStrategyAr:
      'عند نفاد الرصيد (429) أو تعطل الشبكة: إظهار رسالة واضحة (بدون محاكاة وهمية) وتوجيه المستخدم لأدوات الطمس/البكسلة والقص وتدرجات الخلفية المحلية المجانية.',
    fallbackStrategyEn:
      'On 429 quota or outage: surface transparent error + offer one-click handoff to free local Blur Brush, Crop, and Gradient Studio.',
    ownerDecisionSummaryAr:
      'القرار المقترح: تشغيلها عبر الخادم بمفتاح مدفوع فقط بعد موافقة المالك على الحصة المدفوعة وفرض حدود استهلاك عادلة، وعدم وضعها كأداة مجانية بلا حدود.',
    ownerDecisionSummaryEn:
      'Proposed decision: Enable only via server-side billing API key (`paid_model_flow`) with explicit quota caps and local free fallbacks.',
  },
  {
    id: 'enhance-sr-denoise',
    titleAr: 'المجموعة 3: تحسين الجودة وSuper Resolution وإزالة التشويش والانعكاسات',
    titleEn: 'Group 3: Enhancement, Super Resolution, Denoise & De-reflection',
    architectureKind: 'hybrid-local-plus-api',
    architectureLabelAr: 'هجينة: معالجة محلية نشطة مجانية + خيار Upscale عصبي مدفوع',
    architectureLabelEn: 'Hybrid: Active Free Local Filters + Optional Paid Neural Upscaler',
    approvalState: 'hybrid-local-active',
    isFreeUnlimited: false,
    licenseApprovedForCommercialUse: true,
    recommendedStack: 'Active Local Pipeline (Sharpen 3x3 + Edge-Preserving Denoise + Auto Color) + Paid gemini-nano-banana-3 (task: "upscale") or BSD-3-Clause Real-ESRGAN',
    rejectedNonCommercialModels: [
      {
        model: 'GPL / CC-BY-NC academic upscaling repos',
        reasonAr: 'مرفوضة لأي نشر تجاري مغلق المصدر أو منتجات مقيدة الترخيص.',
        reasonEn: 'Excluded due to restrictive copyleft/NC constraints.',
      },
    ],
    toolsCovered: [
      { id: 'enhance-quality', nameAr: 'تحسين الجودة', nameEn: 'Quality Enhancement', activeNow: true, linkedSlug: 'adjust-image' },
      { id: 'denoise-dereflection', nameAr: 'إزالة التشويش والانعكاسات', nameEn: 'Denoise & De-reflection', activeNow: true, linkedSlug: 'adjust-image' },
      { id: 'upscale-image', nameAr: 'تكبير الصور Super Resolution', nameEn: 'Super Resolution Upscaling', activeNow: false, linkedSlug: 'upscale-image' },
    ],
    commercialLicenseAr:
      'المعالج المحلي مطوّر بالكامل داخل المنصة بترخيص حر دون أوزان خارجية؛ وReal-ESRGAN مرخّص BSD-3-Clause تجاريًا؛ وGemini Upscale ضمن خطة API المدفوعة.',
    commercialLicenseEn:
      'Local engine is 100% proprietary first-party TypeScript (MIT-clean); Real-ESRGAN is BSD-3-Clause; Gemini task:"upscale" is commercially covered under Paid API.',
    processingAndGpuAr:
      'التحسين والشحذ وإزالة التشويش الموضعي يعملان محليًا بدون GPU خادمي. أما Super Resolution العصبي (2K/4K/8K) فيتطلب إما API مدفوعًا أو خادم GPU VRAM ≥ 8GB.',
    processingAndGpuEn:
      'Deterministic sharpen, contrast, and denoise run 100% free in browser. True neural Super Resolution (2K/4K/8K) requires Paid API or 8GB+ VRAM GPU worker.',
    estimatedCostPerImageAr:
      'التحسين المحلي وإزالة التشويش: 0$ مجاني دائمًا. التكبير العصبي 2K/4K/8K عبر Gemini API: مدفوع لكل عملية تكبير.',
    estimatedCostPerImageEn:
      'Local enhancement & denoise: $0 unlimited locally. Neural 2K/4K/8K upscale: metered per API call.',
    dataRetentionPolicyAr:
      'صفر رفع في الوضع المحلي؛ `store: false` دون تخزين في خيار التكبير السحابي.',
    dataRetentionPolicyEn:
      'Zero upload in local enhancer; stateless `store: false` in cloud upscale path.',
    latencyAndLimitsAr:
      'محليًا: < 300ms لصور حتى 50 ميجابايت. سحابيًا (Upscale): 5–15 ثانية (دقة 8K تتطلب إدخالًا ≥ 2K). إزالة الانعكاسات المعقدة عبر الزجاج تتطلب نموذجًا عصبيًا سحابيًا.',
    latencyAndLimitsEn:
      'Local: <300ms up to 50 MB. Neural Upscale: 5–15s (8K requires >=2K source). Complex glass de-reflection requires cloud neural reasoning.',
    qualityAndEdgeCasesAr:
      'المعالج المحلي ممتاز لصور الهواتف والمستندات لكنه لا يبتكر تفاصيل مفقودة؛ أما الحالات الصعبة (تكبير صور ضبابية قديمة وإزالة انعكاس الزجاج) فتحتاج التحول للخيار العصبي.',
    qualityAndEdgeCasesEn:
      'Local engine excels at sharpening and contrast without inventing artifacts; severely blurry prints or strong glass glare require cloud neural synthesis.',
    fallbackStrategyAr:
      'الاعتماد دائمًا على لوحة «ضبط السطوع والألوان» (التصحيح التلقائي + الشحذ + تقليل التشويش) وأداة تغيير الحجم وتصيير SVG ×4 عند غياب خدمة Super Resolution.',
    fallbackStrategyEn:
      'Always fall back cleanly to our active Brightness/Auto Color + Sharpen + Edge-Preserving Denoise + 4x SVG rasterizer.',
    ownerDecisionSummaryAr:
      'القرار المقترح: إبقاء التحسين المحلي والشحذ وتقليل التشويش مجانيًا ونشطًا كما هو الآن، وإطلاق Super Resolution العصبي كترقية مدفوعة واضحة الحدود.',
    ownerDecisionSummaryEn:
      'Proposed decision: Keep local sharpen/denoise free & active today; ship neural 4K/8K Super Resolution strictly as an explicitly metered paid tool.',
  },
  {
    id: 'restoration-portrait',
    titleAr: 'المجموعة 4: ترميم وتلوين الصور القديمة وتحسين البورتريه',
    titleEn: 'Group 4: Old Photo Restoration, Colorization & Portrait Enhancement',
    architectureKind: 'external-paid-api',
    architectureLabelAr: 'API خارجي مدفوع عبر الخادم أو حاوية GPU تجارية لاحقًا (مؤجلة)',
    architectureLabelEn: 'Paid Server API / Dedicated Commercial GPU Worker (Deferred Pending Approval)',
    approvalState: 'proposed-pending-approval',
    isFreeUnlimited: false,
    licenseApprovedForCommercialUse: true,
    recommendedStack: 'gemini-nano-banana-3 (server prompt/edit pipeline, store: false) or Apache-2.0 GFPGAN GPU service',
    rejectedNonCommercialModels: [
      {
        model: 'CodeFormer (NTU S-Lab License 1.0)',
        reasonAr: 'ممنوع تجاريًا صراحة بموجب ترخيص S-Lab 1.0 غير التجاري؛ لا يُعتمد نهائيًا في منتجنا.',
        reasonEn: 'Strictly non-commercial under NTU S-Lab License 1.0 — prohibited from commercial product integration.',
      },
    ],
    toolsCovered: [
      { id: 'restore-old-photos', nameAr: 'ترميم الصور القديمة', nameEn: 'Old Photo Restoration', activeNow: false },
      { id: 'colorize-old-photos', nameAr: 'تلوين الصور القديمة', nameEn: 'Old Photo Colorization', activeNow: false },
      { id: 'portrait-enhancement', nameAr: 'تحسين الوجوه والبورتريه', nameEn: 'Portrait & Face Enhancement', activeNow: false },
    ],
    commercialLicenseAr:
      'رفض حازم لترخيص CodeFormer غير التجاري؛ والاعتماد على Apache-2.0 (GFPGAN) أو شروط Gemini API المدفوعة فقط.',
    commercialLicenseEn:
      'CodeFormer explicitly banned due to S-Lab 1.0 non-commercial terms; only Apache-2.0 GFPGAN or paid commercial Gemini API permitted.',
    processingAndGpuAr:
      'لا تعمل بجودة حقيقية داخل المتصفح على الهواتف المتوسطة؛ تتطلب استدلال Gemini API السحابي أو حاوية GPU مستقلة (16GB VRAM).',
    processingAndGpuEn:
      'Heavy neural face & scratch restoration cannot run smoothly on mid-range mobile browsers; requires Paid Cloud API or 16GB VRAM server GPU.',
    estimatedCostPerImageAr:
      'مدفوع لكل صورة معالجة عبر Gemini API أو تكلفة تشغيل ساعية على GPU؛ لذلك تظل مؤجلة حتى تفعيل خطة الفوترة المعتمدة.',
    estimatedCostPerImageEn:
      'Metered per image under Paid API or cloud GPU hosting cost; remains disabled until billing approval.',
    dataRetentionPolicyAr:
      'ملفات الصور الشخصية والعائلية حساسة جدًا: إلزامية `store: false` ومنع حفظ الوجوه في أي تدريب أو سجل دائم.',
    dataRetentionPolicyEn:
      'Strict zero-retention (`store: false`, zero training usage) mandatory given sensitive personal portrait data.',
    latencyAndLimitsAr:
      '6–14 ثانية للصورة؛ حد أقصى مقترح 20 ميجابايت لتفادي انتهاء مهلة الطلب.',
    latencyAndLimitsEn:
      '6–14s per portrait; 20 MB cap to prevent request timeouts.',
    qualityAndEdgeCasesAr:
      'الحالات الصعبة تشمل: عدم تغيير ملامح الشخص الأصلي (Identity drift)، تشققات الطي، وتجنب ألوان البشرة غير الطبيعية عند تلوين الصور الأبيض والأسود.',
    qualityAndEdgeCasesEn:
      'Critical QA checks: preserving true facial identity without synthetic drift, crease/scratch repair, and natural skin tones during colorization.',
    fallbackStrategyAr:
      'توجيه المستخدم مؤقتًا لأدوات التعديل اليدوي النشطة (الأبيض والأسود، التباين، الشحذ، والضبط الدافئ للون) ريثما يُعتمد التفعيل التجاري.',
    fallbackStrategyEn:
      'Guide users to local Adjustments & Filters (Contrast, Warmth, Sharpen) while neural restoration awaits commercial activation.',
    ownerDecisionSummaryAr:
      'القرار المقترح: عدم تفعيل أدوات الترميم والتلوين والبورتريه كأزرار وهمية، واعتماد مسار Gemini Paid أو GFPGAN Apache-2.0 فقط بعد موافقة المالك.',
    ownerDecisionSummaryEn:
      'Proposed decision: Keep disabled until commercial billing approval; allow only Paid Gemini API or Apache-2.0 GFPGAN (never CodeFormer).',
  },
  {
    id: 'text-to-image-paid',
    titleAr: 'المجموعة 5: توليد صورة من نص (Text-to-Image)',
    titleEn: 'Group 5: Text-to-Image Generation (Active Endpoint — Requires Paid Billing Key)',
    architectureKind: 'external-paid-api',
    architectureLabelAr: 'API خارجي مدفوع عبر الخادم (/api/images/generate — gemini-nano-banana-3)',
    architectureLabelEn: 'Paid Server-Side External API (/api/images/generate — gemini-nano-banana-3)',
    approvalState: 'active-paid-api',
    isFreeUnlimited: false,
    licenseApprovedForCommercialUse: true,
    recommendedStack: 'gemini-nano-banana-3 (1K / 2K / 4K, store: false) via /api/images/generate',
    rejectedNonCommercialModels: [],
    toolsCovered: [
      { id: 'ai-image-generator', nameAr: 'توليد الصور بالذكاء الاصطناعي', nameEn: 'AI Image Generator', activeNow: true, linkedSlug: 'ai-image-generator' },
    ],
    commercialLicenseAr:
      'واجهة Google Gemini API التجارية (نموذج gemini-nano-banana-3 يتطلب مفتاحًا مدفوعًا مفعّل الفوترة لأن الحصة المجانية = 0). لا تُسوَّق الواجهة على أنها مجانية بلا حدود.',
    commercialLicenseEn:
      'Official Gemini API (`gemini-nano-banana-3`) commercial usage under billing-enabled key (`0` free-tier tokens; never labeled free/unlimited).',
    processingAndGpuAr:
      'تنفيذ سحابي عبر مسار الخادم `/api/images/generate` دون كشف مفتاح API للمتصفح وبلا حاجة لأي GPU على خادمك.',
    processingAndGpuEn:
      'Server-proxied via `/api/images/generate` using `GEMINI_API_KEY`; API keys never touch the browser and no local GPU is required.',
    estimatedCostPerImageAr:
      'تُحاسب كل عملية توليد (1K / 2K / 4K) وفق تسعير Gemini API المدفوع في حساب Google AI Studio.',
    estimatedCostPerImageEn:
      'Billed per 1K, 2K, or 4K image output according to your Google AI Studio paid-tier pricing.',
    dataRetentionPolicyAr:
      'تمرير `store: false` صراحة في كل طلب `ai.interactions.create` حتى لا تُحفظ أوصاف أو صور المستخدمين على خوادم النموذج.',
    dataRetentionPolicyEn:
      'Passes `store: false` on every request so user prompts and generated outputs are not retained server-side.',
    latencyAndLimitsAr:
      '4–15 ثانية (أعلى عند 4K)؛ وصف بين 2 و2000 حرف، دقات 1K / 2K / 4K ونسب أبعاد متعددة.',
    latencyAndLimitsEn:
      '4–15s latency (4K slower); prompt 2–2000 characters, 1K / 2K / 4K selectable sizes and multi-aspect ratios.',
    qualityAndEdgeCasesAr:
      'يدعم العربية والإنجليزية، مع تنبيه فوري عند أخطاء 429 (الحصة المجانية 0) أو 403 دون استبدال الخطأ بأي صورة وهمية.',
    qualityAndEdgeCasesEn:
      'Supports Arabic and English prompts; surfaces authentic 429 Paid-Tier and 403 permission errors transparently with zero synthetic fallback.',
    fallbackStrategyAr:
      'عند نقص الرصيد المدفوع أو عدم توفر المفتاح: زر فوري للانتقال إلى أدوات الصور واستوديو التصميم والقوالب المجانية بالكامل (تعمل محليًا 100%).',
    fallbackStrategyEn:
      'On missing paid quota: one-click redirect to 15 completely free local client-side image editing, template, and collage tools.',
    ownerDecisionSummaryAr:
      'القرار الحالي: المولّد مبني وجاهز خادميًا مع توضيح شرط الباقة المدفوعة، وللتشغيل الفعلي يُفعّل مفتاح مدفوع عبر Settings > Secrets أو paid_model_flow.',
    ownerDecisionSummaryEn:
      'Current status: Server route built & verified stateless (`store: false`); requires selecting a paid billing API key for live 4K output.',
  },
];

export function verifyAiGovernanceCompliance() {
  const coveredIds = new Set<string>();
  const issues: string[] = [];

  for (const group of AI_DECISION_GROUPS) {
    if (!group.licenseApprovedForCommercialUse) {
      issues.push(`Group ${group.id} does not confirm commercial license approval.`);
    }
    if (group.isFreeUnlimited) {
      issues.push(`Group ${group.id} must not claim unlimited free AI usage.`);
    }
    const requiredTexts = [
      group.commercialLicenseAr,
      group.commercialLicenseEn,
      group.processingAndGpuAr,
      group.processingAndGpuEn,
      group.estimatedCostPerImageAr,
      group.estimatedCostPerImageEn,
      group.dataRetentionPolicyAr,
      group.dataRetentionPolicyEn,
      group.latencyAndLimitsAr,
      group.latencyAndLimitsEn,
      group.qualityAndEdgeCasesAr,
      group.qualityAndEdgeCasesEn,
      group.fallbackStrategyAr,
      group.fallbackStrategyEn,
    ];
    if (requiredTexts.some((txt) => txt.trim().length < 20)) {
      issues.push(`Group ${group.id} has incomplete governance documentation.`);
    }
    for (const item of group.toolsCovered) {
      coveredIds.add(item.id);
    }
  }

  for (const tool of ALL_PROPOSED_AI_TOOLS) {
    if (!coveredIds.has(tool.id)) {
      issues.push(`Proposed AI tool ${tool.id} is missing from AI_DECISION_GROUPS.`);
    }
  }

  return {
    ok: issues.length === 0,
    totalProposedTools: ALL_PROPOSED_AI_TOOLS.length,
    totalGroups: AI_DECISION_GROUPS.length,
    issues,
  };
}
