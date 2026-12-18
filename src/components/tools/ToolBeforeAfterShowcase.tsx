import { useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { CompareDividerOverlay } from '../workspace/BeforeAfterCompare.tsx';
import type { ToolDefinition } from '../../types/tools.ts';

interface ToolBeforeAfterShowcaseProps {
  tool: ToolDefinition;
}

interface ExamplePair {
  titleAr: string;
  titleEn: string;
  captionAr: string;
  captionEn: string;
  beforeLabelAr: string;
  beforeLabelEn: string;
  afterLabelAr: string;
  afterLabelEn: string;
  beforeSvg: string;
  afterSvg: string;
}

function encodeSvgDataUri(svgMarkup: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
}

function baseLandscapeScene(extraDefs = '', sceneFilter = '', overlayContent = ''): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#1E1B4B"/>
        <stop offset="55%" stop-color="#7C3AED"/>
        <stop offset="100%" stop-color="#F59E0B"/>
      </linearGradient>
      <linearGradient id="hill1" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1F2937"/>
        <stop offset="100%" stop-color="#0F172A"/>
      </linearGradient>
      ${extraDefs}
    </defs>
    <g ${sceneFilter ? `filter="${sceneFilter}"` : ''}>
      <rect width="800" height="450" fill="url(#sky)"/>
      <circle cx="590" cy="135" r="56" fill="#FDE68A" opacity="0.92"/>
      <path d="M0 320 L180 205 L340 295 L530 175 L800 315 L800 450 L0 450 Z" fill="#312E81" opacity="0.72"/>
      <path d="M0 355 Q190 265 400 330 T800 300 L800 450 L0 450 Z" fill="url(#hill1)"/>
      <rect x="110" y="210" width="160" height="175" rx="14" fill="#F8FAFC" opacity="0.95"/>
      <rect x="130" y="232" width="120" height="72" rx="8" fill="#8B5CF6"/>
      <rect x="130" y="320" width="84" height="12" rx="6" fill="#1E293B"/>
      <rect x="130" y="344" width="60" height="10" rx="5" fill="#64748B"/>
    </g>
    ${overlayContent}
  </svg>`;
}

function buildToolExamplePair(tool: ToolDefinition): ExamplePair | null {
  if (tool.status !== 'available') return null;

  switch (tool.id) {
    case 'resize-image':
      return {
        titleAr: 'مثال قبل / بعد: تغيير الأبعاد مع قفل التناسب',
        titleEn: 'Before / After Example: Aspect-Locked Scaling',
        captionAr: 'مقارنة بين ملف كاميرا عالي الأبعاد (4000×2250px) ومخرَج مهيأ للويب (1280×720px) مع الحفاظ على وضوح العناصر.',
        captionEn: 'Compare a large raw canvas (4000×2250px) with a crisp web-ready 1280×720px output keeping true aspect proportions.',
        beforeLabelAr: 'الأصل 4000×2250',
        beforeLabelEn: 'Original 4000×2250',
        afterLabelAr: 'المقاس الجديد 1280×720',
        afterLabelEn: 'Resized 1280×720',
        beforeSvg: baseLandscapeScene(
          '',
          '',
          `<rect x="28" y="378" width="215" height="44" rx="8" fill="#0A0A0A" opacity="0.86"/>
           <text x="44" y="406" fill="#F4F4F5" font-size="18" font-family="sans-serif" font-weight="bold">4000 × 2250 px · 4.8 MB</text>`
        ),
        afterSvg: baseLandscapeScene(
          '',
          '',
          `<rect x="525" y="378" width="248" height="44" rx="8" fill="#C209C1" opacity="0.92"/>
           <text x="542" y="406" fill="#FFFFFF" font-size="18" font-family="sans-serif" font-weight="bold">1280 × 720 px · 240 KB</text>
           <rect x="16" y="16" width="768" height="418" rx="12" fill="none" stroke="#FFFFFF" stroke-dasharray="10 8" stroke-width="2" opacity="0.7"/>`
        ),
      };

    case 'crop-image':
      return {
        titleAr: 'مثال قبل / بعد: اقتطاع التركيز وإزالة الهوامش',
        titleEn: 'Before / After Example: Composition Framing Crop',
        captionAr: 'إزالة الهوامش المشتتة والتركيز مباشرة على عنصر البطاقة بنسبة أبعاد متوازنة.',
        captionEn: 'Trim distracting outer margins and focus tightly on the primary subject card.',
        beforeLabelAr: 'الإطار الواسع الكامل',
        beforeLabelEn: 'Full Uncropped Frame',
        afterLabelAr: 'بعد تطبيق القص',
        afterLabelEn: 'Cropped Focus',
        beforeSvg: baseLandscapeScene(
          '',
          '',
          `<rect x="92" y="190" width="200" height="215" rx="8" fill="none" stroke="#FF47FF" stroke-width="3" stroke-dasharray="8 6"/>
           <circle cx="92" cy="190" r="7" fill="#FFFFFF" stroke="#C209C1" stroke-width="3"/>
           <circle cx="292" cy="190" r="7" fill="#FFFFFF" stroke="#C209C1" stroke-width="3"/>
           <circle cx="92" cy="405" r="7" fill="#FFFFFF" stroke="#C209C1" stroke-width="3"/>
           <circle cx="292" cy="405" r="7" fill="#FFFFFF" stroke="#C209C1" stroke-width="3"/>`
        ),
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#1E1B4B"/>
          <rect x="200" y="35" width="400" height="380" rx="22" fill="#F8FAFC"/>
          <rect x="240" y="75" width="320" height="170" rx="14" fill="#8B5CF6"/>
          <rect x="240" y="275" width="220" height="24" rx="10" fill="#1E293B"/>
          <rect x="240" y="320" width="160" height="18" rx="9" fill="#64748B"/>
        </svg>`,
      };

    case 'rotate-flip-image':
      return {
        titleAr: 'مثال قبل / بعد: تصحيح ميلان الأفق بالدرجات',
        titleEn: 'Before / After Example: Horizon Leveling',
        captionAr: 'تعديل زاوية ميلان الكاميرا بمقدار -8° مع ملء نظيف أو عكس الاتجاه بضغطة واحدة.',
        captionEn: 'Straighten an 8° tilted camera capture smoothly using precision angle leveling.',
        beforeLabelAr: 'مائل 8°',
        beforeLabelEn: 'Tilted 8°',
        afterLabelAr: 'مستقيم 0°',
        afterLabelEn: 'Leveled 0°',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <g transform="rotate(-8 400 225)">
            <rect x="40" y="30" width="720" height="390" rx="12" fill="#312E81"/>
            <rect x="40" y="260" width="720" height="160" fill="#1E293B"/>
            <circle cx="560" cy="145" r="46" fill="#FDE68A"/>
            <rect x="130" y="185" width="170" height="175" rx="14" fill="#F8FAFC"/>
            <rect x="150" y="205" width="130" height="75" rx="8" fill="#8B5CF6"/>
          </g>
          <line x1="40" y1="260" x2="760" y2="260" stroke="#FF47FF" stroke-dasharray="8 6" stroke-width="2"/>
        </svg>`,
        afterSvg: baseLandscapeScene(),
      };

    case 'adjust-image':
      return {
        titleAr: 'مثال قبل / بعد: تصحيح التعريض وتوازن الألوان التلقائي',
        titleEn: 'Before / After Example: Exposure & Auto Color Balance',
        captionAr: 'إبراز تفاصيل الظلال المظلمة ورفع التباين وحرارة اللون دون حرق المناطق المضيئة.',
        captionEn: 'Lift dim shadows and enrich color contrast locally while preserving sky highlight detail.',
        beforeLabelAr: 'إضاءة باهتة ومظلمة',
        beforeLabelEn: 'Underexposed Source',
        afterLabelAr: 'بعد التصحيح والتوازن',
        afterLabelEn: 'Balanced & Sharpened',
        beforeSvg: baseLandscapeScene(
          `<filter id="dimBad"><feColorMatrix type="matrix" values="0.45 0 0 0 0  0 0.48 0 0 0  0 0 0.52 0 0  0 0 0 1 0"/></filter>`,
          'url(#dimBad)'
        ),
        afterSvg: baseLandscapeScene(
          `<filter id="vividGood"><feColorMatrix type="saturate" values="1.35"/></filter>`,
          'url(#vividGood)'
        ),
      };

    case 'image-filters':
      return {
        titleAr: 'مثال قبل / بعد: تطبيق الفلتر الكلاسيكي الدافئ',
        titleEn: 'Before / After Example: Warm Vintage Grade',
        captionAr: 'تطبيق فلتر لوني متناسق مع إمكانية ضبط شدة التأثير من 0% إلى 100%.',
        captionEn: 'Preview a curated color grade with continuous intensity scaling from 0% to 100%.',
        beforeLabelAr: 'الألوان الأصلية',
        beforeLabelEn: 'Original Tone',
        afterLabelAr: 'فلتر سيبيا / كلاسيكي',
        afterLabelEn: 'Vintage Filter Applied',
        beforeSvg: baseLandscapeScene(),
        afterSvg: baseLandscapeScene(
          `<filter id="sepiaLook"><feColorMatrix type="matrix" values="0.52 0.62 0.16 0 0.05  0.34 0.55 0.12 0 0.02  0.22 0.34 0.18 0 0  0 0 0 1 0"/></filter>`,
          'url(#sepiaLook)'
        ),
      };

    case 'add-text-image':
      return {
        titleAr: 'مثال قبل / بعد: إضافة عناوين عربية وإنجليزية واضحة',
        titleEn: 'Before / After Example: Crisp Bilingual Text Overlay',
        captionAr: 'كتابة عناوين RTL بخط عريض وخلفية متباينة تبقى واضحة فوق أي مشهد.',
        captionEn: 'Overlay readable RTL/LTR headlines with adjustable shadow and semi-opaque contrast pill.',
        beforeLabelAr: 'بدون عنوان',
        beforeLabelEn: 'Plain Image',
        afterLabelAr: 'مع طبقة نص متباينة',
        afterLabelEn: 'With Text Overlay',
        beforeSvg: baseLandscapeScene(),
        afterSvg: baseLandscapeScene(
          '',
          '',
          `<rect x="190" y="64" width="420" height="82" rx="14" fill="#0A0A0A" opacity="0.82"/>
           <text x="400" y="108" text-anchor="middle" fill="#FFFFFF" font-size="30" font-family="sans-serif" font-weight="bold">تصميم عنوان احترافي</text>
           <text x="400" y="133" text-anchor="middle" fill="#FF9BFF" font-size="16" font-family="sans-serif">RTL + LTR Typography Layer</text>`
        ),
      };

    case 'watermark-image':
      return {
        titleAr: 'مثال قبل / بعد: علامة مائية شبكية لحماية الحقوق',
        titleEn: 'Before / After Example: Tiled Diagonal Watermark',
        captionAr: 'توزيع شبكي مائل بشفافية متزنة يحفظ الملكية دون طمس جمال الصورة.',
        captionEn: 'Diagonal tiled copyright stamps at calibrated opacity protect assets clearly.',
        beforeLabelAr: 'صورة معرضة للنسخ',
        beforeLabelEn: 'Unprotected Asset',
        afterLabelAr: 'محمية بعلامة شبكية',
        afterLabelEn: 'Tiled Watermark',
        beforeSvg: baseLandscapeScene(),
        afterSvg: baseLandscapeScene(
          '',
          '',
          `<g transform="rotate(-26 400 225)" fill="#FFFFFF" opacity="0.34" font-size="24" font-family="sans-serif" font-weight="bold">
             <text x="80" y="90">© IMAGE SOLUTIONS</text>
             <text x="390" y="90">© IMAGE SOLUTIONS</text>
             <text x="150" y="210">© IMAGE SOLUTIONS</text>
             <text x="470" y="210">© IMAGE SOLUTIONS</text>
             <text x="70" y="330">© IMAGE SOLUTIONS</text>
             <text x="390" y="330">© IMAGE SOLUTIONS</text>
           </g>`
        ),
      };

    case 'frames-borders-image':
      return {
        titleAr: 'مثال قبل / بعد: إطار استوديو وزوايا دائرية وظل',
        titleEn: 'Before / After Example: Framed Card & Rounded Corners',
        captionAr: 'إضافة برواز أبيض وحد داخلي وتدوير الزوايا وظل ناعم لصور المنتجات والعروض.',
        captionEn: 'Wrap raw images with studio framing, hairline borders, rounded corners, and soft drop shadows.',
        beforeLabelAr: 'صورة خام بدون إطار',
        beforeLabelEn: 'Borderless Photo',
        afterLabelAr: 'إطار دائري + ظل',
        afterLabelEn: 'Styled Studio Frame',
        beforeSvg: baseLandscapeScene(),
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <defs>
            <clipPath id="rCard"><rect x="85" y="42" width="630" height="366" rx="34"/></clipPath>
            <filter id="cardShadow"><feDropShadow dx="0" dy="14" stdDeviation="14" flood-color="#000000" flood-opacity="0.45"/></filter>
          </defs>
          <rect width="800" height="450" fill="#F1F5F9"/>
          <g filter="url(#cardShadow)">
            <rect x="65" y="26" width="670" height="398" rx="42" fill="#FFFFFF"/>
          </g>
          <g clip-path="url(#rCard)">
            <rect x="85" y="42" width="630" height="366" fill="#312E81"/>
            <circle cx="545" cy="145" r="46" fill="#FDE68A"/>
            <path d="M85 320 Q250 250 430 315 T715 290 L715 410 L85 410 Z" fill="#0F172A"/>
            <rect x="165" y="205" width="140" height="150" rx="14" fill="#F8FAFC"/>
            <rect x="182" y="224" width="106" height="62" rx="8" fill="#8B5CF6"/>
          </g>
        </svg>`,
      };

    case 'draw-blur-image':
      return {
        titleAr: 'مثال قبل / بعد: إخفاء البيانات الحساسة بالبكسلة والتمويه',
        titleEn: 'Before / After Example: Privacy Mosaic & Blur Brush',
        captionAr: 'تطبيق فرشاة الفسيفساء والتمويه مباشرة فوق البطاقات والأرقام لإخفائها نهائيًا.',
        captionEn: 'Paint pixelation mosaic or soft Gaussian blur directly over sensitive areas.',
        beforeLabelAr: 'بيانات مكشوفة',
        beforeLabelEn: 'Visible Detail',
        afterLabelAr: 'مموّهه بالفسيفساء',
        afterLabelEn: 'Privacy Pixelated',
        beforeSvg: baseLandscapeScene(
          '',
          '',
          `<rect x="435" y="260" width="230" height="72" rx="10" fill="#FFFFFF"/>
           <text x="550" y="304" text-anchor="middle" fill="#0F172A" font-size="24" font-family="monospace" font-weight="bold">ABC-9482</text>`
        ),
        afterSvg: baseLandscapeScene(
          '',
          '',
          `<rect x="435" y="260" width="230" height="72" rx="10" fill="#E2E8F0"/>
           <rect x="448" y="272" width="32" height="24" fill="#64748B"/>
           <rect x="480" y="272" width="32" height="24" fill="#94A3B8"/>
           <rect x="512" y="272" width="32" height="24" fill="#475569"/>
           <rect x="544" y="272" width="32" height="24" fill="#CBD5E1"/>
           <rect x="576" y="272" width="32" height="24" fill="#64748B"/>
           <rect x="608" y="272" width="32" height="24" fill="#94A3B8"/>
           <rect x="448" y="296" width="32" height="24" fill="#94A3B8"/>
           <rect x="480" y="296" width="32" height="24" fill="#475569"/>
           <rect x="512" y="296" width="32" height="24" fill="#CBD5E1"/>
           <rect x="544" y="296" width="32" height="24" fill="#64748B"/>
           <rect x="576" y="296" width="32" height="24" fill="#94A3B8"/>
           <rect x="608" y="296" width="32" height="24" fill="#475569"/>`
        ),
      };

    case 'select-mask-image':
      return {
        titleAr: 'مثال قبل / بعد: عزل دائري وقناع شفاف بحواف ناعمة',
        titleEn: 'Before / After Example: Circular Mask & Transparent Edge',
        captionAr: 'تحديد العنصر وعزل الخلفية المحيطة بقناع شفاف جاهز للتصدير بصيغة PNG/WebP.',
        captionEn: 'Isolate the subject inside a smooth feathered mask ready for transparent PNG/WebP export.',
        beforeLabelAr: 'خلفية كاملة',
        beforeLabelEn: 'Full Rectangular BG',
        afterLabelAr: 'قناع شفاف دائري',
        afterLabelEn: 'Circular Transparent Mask',
        beforeSvg: baseLandscapeScene(
          '',
          '',
          `<circle cx="400" cy="225" r="155" fill="none" stroke="#FF47FF" stroke-dasharray="10 6" stroke-width="4"/>`
        ),
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <defs>
            <pattern id="chk" width="24" height="24" patternUnits="userSpaceOnUse">
              <rect width="12" height="12" fill="#27272A"/><rect x="12" width="12" height="12" fill="#3F3F46"/>
              <rect y="12" width="12" height="12" fill="#3F3F46"/><rect x="12" y="12" width="12" height="12" fill="#27272A"/>
            </pattern>
            <clipPath id="circMask"><circle cx="400" cy="225" r="155"/></clipPath>
          </defs>
          <rect width="800" height="450" fill="url(#chk)"/>
          <g clip-path="url(#circMask)">
            <rect width="800" height="450" fill="#4C1D95"/>
            <circle cx="490" cy="145" r="46" fill="#FDE68A"/>
            <path d="M0 315 Q200 245 420 305 T800 285 L800 450 L0 450 Z" fill="#0F172A"/>
            <rect x="295" y="185" width="150" height="165" rx="14" fill="#F8FAFC"/>
            <rect x="315" y="205" width="110" height="72" rx="8" fill="#8B5CF6"/>
          </g>
        </svg>`,
      };

    case 'compress-image':
      return {
        titleAr: 'مثال قبل / بعد: مقارنة الوضوح مع توفير 78% من الحجم',
        titleEn: 'Before / After Example: Visual Quality vs 78% Size Savings',
        captionAr: 'ضغط متوازن إلى WebP بجودة 82% يحافظ على حدة الحواف مع تقليل حجم الملف للويب.',
        captionEn: 'Balanced 82% WebP compression keeps edges sharp while dramatically shrinking payload bytes.',
        beforeLabelAr: 'PNG أصلي · 2.4 MB',
        beforeLabelEn: 'Source PNG · 2.4 MB',
        afterLabelAr: 'WebP مضغوط · 310 KB',
        afterLabelEn: 'Optimized WebP · 310 KB',
        beforeSvg: baseLandscapeScene(
          '',
          '',
          `<rect x="24" y="382" width="195" height="42" rx="8" fill="#0A0A0A" opacity="0.88"/>
           <text x="38" y="409" fill="#F4F4F5" font-size="17" font-family="monospace" font-weight="bold">RAW PNG: 2,420 KB</text>`
        ),
        afterSvg: baseLandscapeScene(
          '',
          '',
          `<rect x="520" y="382" width="256" height="42" rx="8" fill="#059669" opacity="0.92"/>
           <text x="536" y="409" fill="#FFFFFF" font-size="17" font-family="monospace" font-weight="bold">WebP 82%: 310 KB (-87%)</text>`
        ),
      };

    case 'convert-image':
      return {
        titleAr: 'مثال قبل / بعد: تحويل الصيغ وتوليد حزمة أيقونة ICO وPDF',
        titleEn: 'Before / After Example: Universal Binary Codec Output',
        captionAr: 'تحويل موثوق بين JPG وPNG وWebP وBMP وTIFF وICO متعدد المقاسات واستخراج إطارات GIF.',
        captionEn: 'Convert seamlessly between PNG, JPG, WebP, BMP, TIFF, multi-size ICO, and GIF/APNG frame ZIPs.',
        beforeLabelAr: 'ملف SVG / PNG أصلي',
        beforeLabelEn: 'Input PNG / SVG',
        afterLabelAr: 'ICO 16–256px / TIFF / WebP',
        afterLabelEn: 'ICO 16–256px / TIFF / WebP',
        beforeSvg: baseLandscapeScene(),
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="75" y="75" width="185" height="185" rx="20" fill="#18181B" stroke="#C209C1" stroke-width="2"/>
          <text x="167" y="160" text-anchor="middle" fill="#FFFFFF" font-size="32" font-family="monospace" font-weight="bold">ICO</text>
          <text x="167" y="196" text-anchor="middle" fill="#A1A1AA" font-size="16" font-family="monospace">16·32·48·256</text>
          <rect x="307" y="75" width="185" height="185" rx="20" fill="#18181B" stroke="#8B5CF6" stroke-width="2"/>
          <text x="399" y="160" text-anchor="middle" fill="#FFFFFF" font-size="32" font-family="monospace" font-weight="bold">TIFF</text>
          <text x="399" y="196" text-anchor="middle" fill="#A1A1AA" font-size="16" font-family="monospace">Baseline RGB</text>
          <rect x="539" y="75" width="185" height="185" rx="20" fill="#18181B" stroke="#10B981" stroke-width="2"/>
          <text x="631" y="160" text-anchor="middle" fill="#FFFFFF" font-size="32" font-family="monospace" font-weight="bold">APNG</text>
          <text x="631" y="196" text-anchor="middle" fill="#A1A1AA" font-size="16" font-family="monospace">ZIP Frames</text>
          <rect x="75" y="295" width="649" height="82" rx="14" fill="#18181B" stroke="#3F3F46"/>
          <text x="400" y="344" text-anchor="middle" fill="#F4F4F5" font-size="22" font-family="sans-serif" font-weight="bold">PNG · JPG · WebP · BMP · TIFF · ICO · SVG · APNG · GIF</text>
        </svg>`,
      };

    case 'design-studio':
      return {
        titleAr: 'مثال قبل / بعد: من لوحة فارغة إلى تصميم سوشيال متكامل',
        titleEn: 'Before / After Example: Blank Canvas to Layered Graphic',
        captionAr: 'دمج خلفية التدرج الخطي والملصقات المتجهة والعناوين العربية في قالب جاهز للنشر.',
        captionEn: 'Combine angled gradient backdrops, vector stickers, and crisp bilingual typography in seconds.',
        beforeLabelAr: 'لوحة فارغة 1080×1080',
        beforeLabelEn: 'Blank Canvas 1080×1080',
        afterLabelAr: 'تصميم كامل بالطبقات',
        afterLabelEn: 'Layered Studio Graphic',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0A0A0A"/>
          <rect x="215" y="36" width="370" height="378" rx="12" fill="#FFFFFF" stroke="#52525B" stroke-dasharray="10 8" stroke-width="2"/>
          <text x="400" y="232" text-anchor="middle" fill="#71717A" font-size="22" font-family="sans-serif">Blank Social Canvas</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <defs>
            <linearGradient id="stBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#4C1D95"/><stop offset="100%" stop-color="#C209C1"/>
            </linearGradient>
          </defs>
          <rect width="800" height="450" fill="#0A0A0A"/>
          <rect x="215" y="36" width="370" height="378" rx="18" fill="url(#stBg)"/>
          <circle cx="515" cy="110" r="44" fill="#FBBF24"/>
          <text x="515" y="117" text-anchor="middle" fill="#0A0A0A" font-size="20" font-family="sans-serif" font-weight="bold">-40%</text>
          <text x="400" y="235" text-anchor="middle" fill="#FFFFFF" font-size="34" font-family="sans-serif" font-weight="bold">عرض استوديو التصميم</text>
          <rect x="290" y="278" width="220" height="52" rx="12" fill="#FFFFFF"/>
          <text x="400" y="311" text-anchor="middle" fill="#18181B" font-size="20" font-family="sans-serif" font-weight="bold">جرّب القالب الآن</text>
        </svg>`,
      };

    case 'collage-maker':
      return {
        titleAr: 'مثال قبل / بعد: تجميع صور منفردة في شبكة كولاج متناسقة',
        titleEn: 'Before / After Example: Scattered Shots to 2×2 Grid',
        captionAr: 'دمج 4 صور في شبكة موحدة بزوايا دائرية ومسافات متساوية وخلفية متدرجة.',
        captionEn: 'Merge 4 individual photos into an evenly spaced grid with rounded cells and gradient backdrop.',
        beforeLabelAr: 'صور متفرقة',
        beforeLabelEn: 'Separate Photos',
        afterLabelAr: 'شبكة كولاج 2×2',
        afterLabelEn: '2×2 Collage Grid',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#18181B"/>
          <g transform="rotate(-9 230 160)"><rect x="115" y="70" width="230" height="160" rx="12" fill="#7C3AED" stroke="#FFFFFF" stroke-width="5"/></g>
          <g transform="rotate(7 540 165)"><rect x="430" y="80" width="220" height="150" rx="12" fill="#EC4899" stroke="#FFFFFF" stroke-width="5"/></g>
          <g transform="rotate(5 270 300)"><rect x="155" y="220" width="230" height="160" rx="12" fill="#F59E0B" stroke="#FFFFFF" stroke-width="5"/></g>
          <g transform="rotate(-6 520 310)"><rect x="405" y="230" width="235" height="155" rx="12" fill="#10B981" stroke="#FFFFFF" stroke-width="5"/></g>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <defs><linearGradient id="colBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1E1B4B"/><stop offset="100%" stop-color="#312E81"/></linearGradient></defs>
          <rect width="800" height="450" fill="url(#colBg)"/>
          <rect x="85" y="45" width="302" height="168" rx="20" fill="#7C3AED"/>
          <rect x="413" y="45" width="302" height="168" rx="20" fill="#EC4899"/>
          <rect x="85" y="237" width="302" height="168" rx="20" fill="#F59E0B"/>
          <rect x="413" y="237" width="302" height="168" rx="20" fill="#10B981"/>
        </svg>`,
      };

    case 'batch-images':
      return {
        titleAr: 'مثال قبل / بعد: توحيد الأبعاد والعلامة المائية لمجموعة صور إلى ZIP',
        titleEn: 'Before / After Example: Bulk Unification into Clean ZIP',
        captionAr: 'تطبيق مقاس موحد وعلامة مائية وإعادة تسمية مرقمة على كامل الدفعة في وقت واحد.',
        captionEn: 'Standardize pixel bounds, stamp watermarks, and package every output cleanly into one ZIP.',
        beforeLabelAr: 'ملفات مختلطة الأحجام',
        beforeLabelEn: 'Mixed Unsorted Inputs',
        afterLabelAr: 'دفعة موحدة داخل ZIP',
        afterLabelEn: 'Uniform Batch + ZIP',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#18181B"/>
          <rect x="75" y="70" width="200" height="270" rx="10" fill="#3F3F46"/><text x="175" y="210" text-anchor="middle" fill="#F4F4F5" font-size="18" font-family="monospace">IMG_91.PNG 4.5MB</text>
          <rect x="315" y="125" width="210" height="150" rx="10" fill="#52525B"/><text x="420" y="205" text-anchor="middle" fill="#F4F4F5" font-size="18" font-family="monospace">DSC04.BMP 6.1MB</text>
          <rect x="560" y="95" width="165" height="210" rx="10" fill="#27272A"/><text x="642" y="205" text-anchor="middle" fill="#F4F4F5" font-size="18" font-family="monospace">PIC_8.JPG 3.8MB</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="85" y="95" width="180" height="180" rx="14" fill="#4C1D95" stroke="#C209C1" stroke-width="2"/><text x="175" y="190" text-anchor="middle" fill="#FFFFFF" font-size="16" font-family="monospace">brand-1.webp</text>
          <rect x="310" y="95" width="180" height="180" rx="14" fill="#4C1D95" stroke="#C209C1" stroke-width="2"/><text x="400" y="190" text-anchor="middle" fill="#FFFFFF" font-size="16" font-family="monospace">brand-2.webp</text>
          <rect x="535" y="95" width="180" height="180" rx="14" fill="#4C1D95" stroke="#C209C1" stroke-width="2"/><text x="625" y="190" text-anchor="middle" fill="#FFFFFF" font-size="16" font-family="monospace">brand-3.webp</text>
          <rect x="240" y="318" width="320" height="58" rx="12" fill="#059669"/><text x="400" y="354" text-anchor="middle" fill="#FFFFFF" font-size="20" font-family="monospace" font-weight="bold">batch-output.zip</text>
        </svg>`,
      };

    case 'ai-image-generator':
      return {
        titleAr: 'مثال قبل / بعد: تحويل الوصف النصي إلى صورة 4K وتمريرها للمحرر',
        titleEn: 'Before / After Example: Text Prompt to High-Res Artwork',
        captionAr: 'كتابة وصف دقيق بالعربية أو الإنجليزية والحصول على مخرج PNG جاهز للقص والإخراج.',
        captionEn: 'Turn descriptive Arabic or English prompts into high-resolution artwork ready for local editing.',
        beforeLabelAr: 'الوصف النصي فقط',
        beforeLabelEn: 'Text Prompt Input',
        afterLabelAr: 'نتيجة نموذج التوليد',
        afterLabelEn: 'Generated Output',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="95" y="125" width="610" height="200" rx="18" fill="#18181B" stroke="#3F3F46" stroke-width="2"/>
          <text x="400" y="205" text-anchor="middle" fill="#F4F4F5" font-size="24" font-family="sans-serif" font-weight="bold">«منظر غروب جبلي بإضاءة سينمائية ذهبية»</text>
          <text x="400" y="255" text-anchor="middle" fill="#A1A1AA" font-size="18" font-family="monospace">16:9 · 2K / 4K · gemini-nano-banana-3</text>
        </svg>`,
        afterSvg: baseLandscapeScene(),
      };

    case 'merge-pdf':
      return {
        titleAr: 'مثال قبل / بعد: دمج مستندات PDF متفرقة في ملف واحد مرتب',
        titleEn: 'Before / After Example: Merge Multiple PDFs into One File',
        captionAr: 'تجميع العقد والملحق وإعادة ترتيب الصفحات بالسحب مع الحفاظ على النص المتجه دون المساس بالملفات الأصلية.',
        captionEn: 'Combine contract and appendix files with drag-and-drop page order while keeping vector text sharp.',
        beforeLabelAr: 'ملفان منفصلان',
        beforeLabelEn: 'Separate Source PDFs',
        afterLabelAr: 'ملف PDF مدمج ومرتب',
        afterLabelEn: 'Unified Ordered PDF',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="85" y="85" width="260" height="280" rx="14" fill="#18181B" stroke="#C209C1" stroke-width="2"/>
          <text x="215" y="195" text-anchor="middle" fill="#FFFFFF" font-size="22" font-family="monospace" font-weight="bold">Contract-A.pdf</text>
          <text x="215" y="232" text-anchor="middle" fill="#A1A1AA" font-size="16" font-family="sans-serif">Pages 1 - 3</text>
          <text x="400" y="235" text-anchor="middle" fill="#C209C1" font-size="40" font-family="sans-serif" font-weight="bold">+</text>
          <rect x="455" y="85" width="260" height="280" rx="14" fill="#18181B" stroke="#3B82F6" stroke-width="2"/>
          <text x="585" y="195" text-anchor="middle" fill="#FFFFFF" font-size="22" font-family="monospace" font-weight="bold">Appendix-B.pdf</text>
          <text x="585" y="232" text-anchor="middle" fill="#A1A1AA" font-size="16" font-family="sans-serif">Pages 1 - 2</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="90" y="65" width="620" height="320" rx="18" fill="#1E293B" stroke="#10B981" stroke-width="2.5"/>
          <rect x="130" y="120" width="95" height="130" rx="8" fill="#FFFFFF"/><text x="177" y="192" text-anchor="middle" fill="#1E293B" font-size="20" font-family="monospace" font-weight="bold">P1</text>
          <rect x="242" y="120" width="95" height="130" rx="8" fill="#FFFFFF"/><text x="289" y="192" text-anchor="middle" fill="#1E293B" font-size="20" font-family="monospace" font-weight="bold">P2</text>
          <rect x="354" y="120" width="95" height="130" rx="8" fill="#DBEAFE"/><text x="401" y="192" text-anchor="middle" fill="#1D4ED8" font-size="20" font-family="monospace" font-weight="bold">B1</text>
          <rect x="466" y="120" width="95" height="130" rx="8" fill="#DBEAFE"/><text x="513" y="192" text-anchor="middle" fill="#1D4ED8" font-size="20" font-family="monospace" font-weight="bold">B2</text>
          <rect x="578" y="120" width="95" height="130" rx="8" fill="#FFFFFF"/><text x="625" y="192" text-anchor="middle" fill="#1E293B" font-size="20" font-family="monospace" font-weight="bold">P3</text>
          <text x="400" y="325" text-anchor="middle" fill="#34D399" font-size="22" font-family="monospace" font-weight="bold">merged-output.pdf · 5 Pages</text>
        </svg>`,
      };

    case 'split-pdf':
      return {
        titleAr: 'مثال قبل / بعد: تقسيم مستند متعدد الصفحات إلى ملفات مستقلة + ZIP',
        titleEn: 'Before / After Example: Split Multi-Page PDF into Separate Parts',
        captionAr: 'فصل صفحات محددة أو تقسيم كل فصل إلى ملف PDF مستقل مع خيار التنزيل دفعة واحدة داخل ZIP.',
        captionEn: 'Extract custom ranges or split chapters into clean standalone PDFs packaged inside one ZIP.',
        beforeLabelAr: 'ملف PDF واحد (6 صفحات)',
        beforeLabelEn: 'Single 6-Page PDF',
        afterLabelAr: 'أجزاء منفصلة + ZIP',
        afterLabelEn: 'Split Parts + ZIP',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="230" y="65" width="340" height="320" rx="16" fill="#18181B" stroke="#7C3AED" stroke-width="2.5"/>
          <text x="400" y="195" text-anchor="middle" fill="#FFFFFF" font-size="26" font-family="monospace" font-weight="bold">Report.pdf</text>
          <text x="400" y="238" text-anchor="middle" fill="#C4B5FD" font-size="18" font-family="sans-serif">6 Combined Pages</text>
          <line x1="250" y1="280" x2="550" y2="280" stroke="#EC4899" stroke-dasharray="10 6" stroke-width="3"/>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="75" y="95" width="190" height="175" rx="14" fill="#1E293B" stroke="#10B981" stroke-width="2"/>
          <text x="170" y="175" text-anchor="middle" fill="#FFFFFF" font-size="20" font-family="monospace" font-weight="bold">part-01.pdf</text>
          <text x="170" y="208" text-anchor="middle" fill="#94A3B8" font-size="15" font-family="sans-serif">Pages 1–2</text>
          <rect x="305" y="95" width="190" height="175" rx="14" fill="#1E293B" stroke="#10B981" stroke-width="2"/>
          <text x="400" y="175" text-anchor="middle" fill="#FFFFFF" font-size="20" font-family="monospace" font-weight="bold">part-02.pdf</text>
          <text x="400" y="208" text-anchor="middle" fill="#94A3B8" font-size="15" font-family="sans-serif">Pages 3–4</text>
          <rect x="535" y="95" width="190" height="175" rx="14" fill="#1E293B" stroke="#10B981" stroke-width="2"/>
          <text x="630" y="175" text-anchor="middle" fill="#FFFFFF" font-size="20" font-family="monospace" font-weight="bold">part-03.pdf</text>
          <text x="630" y="208" text-anchor="middle" fill="#94A3B8" font-size="15" font-family="sans-serif">Pages 5–6</text>
          <rect x="235" y="310" width="330" height="58" rx="12" fill="#059669"/>
          <text x="400" y="346" text-anchor="middle" fill="#FFFFFF" font-size="20" font-family="monospace" font-weight="bold">split-parts.zip</text>
        </svg>`,
      };

    case 'organize-pdf':
      return {
        titleAr: 'مثال قبل / بعد: تدوير الصفحات المقلوبة وحذف الفارغ وإدراج صفحة جديدة',
        titleEn: 'Before / After Example: Fix Orientation, Delete & Insert Pages',
        captionAr: 'تعديل اتجاه الصفحات بزاوية 90°/180° وحذف الصفحات الزائدة وإدراج صفحة فارغة أو من ملف آخر بالمعاينة المصغرة.',
        captionEn: 'Rotate sideways pages 90°/180°, remove unwanted sheets, and drop in blank or external PDF pages.',
        beforeLabelAr: 'صفحة مائلة وزائدة',
        beforeLabelEn: 'Sideways + Extra Page',
        afterLabelAr: 'صفحات مستقيمة ومرتبة',
        afterLabelEn: 'Aligned & Organized',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#18181B"/>
          <g transform="rotate(90 220 225)">
            <rect x="145" y="120" width="150" height="210" rx="10" fill="#F4F4F5" stroke="#EF4444" stroke-width="4"/>
            <text x="220" y="225" text-anchor="middle" fill="#DC2626" font-size="22" font-family="sans-serif" font-weight="bold">90° Sideways</text>
          </g>
          <rect x="355" y="115" width="150" height="220" rx="10" fill="#3F3F46" stroke="#EF4444" stroke-dasharray="8 6" stroke-width="3"/>
          <text x="430" y="228" text-anchor="middle" fill="#FCA5A5" font-size="18" font-family="sans-serif" font-weight="bold">Delete Me</text>
          <rect x="550" y="115" width="150" height="220" rx="10" fill="#F4F4F5"/>
          <text x="625" y="228" text-anchor="middle" fill="#18181B" font-size="22" font-family="monospace" font-weight="bold">Page 3</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="120" y="110" width="160" height="230" rx="12" fill="#FFFFFF" stroke="#10B981" stroke-width="3"/>
          <text x="200" y="232" text-anchor="middle" fill="#0F172A" font-size="20" font-family="sans-serif" font-weight="bold">Fixed 0°</text>
          <rect x="320" y="110" width="160" height="230" rx="12" fill="#F8FAFC" stroke="#C209C1" stroke-dasharray="8 6" stroke-width="3"/>
          <text x="400" y="232" text-anchor="middle" fill="#A21CAF" font-size="18" font-family="sans-serif" font-weight="bold">+ Blank Page</text>
          <rect x="520" y="110" width="160" height="230" rx="12" fill="#FFFFFF" stroke="#10B981" stroke-width="3"/>
          <text x="600" y="232" text-anchor="middle" fill="#0F172A" font-size="20" font-family="monospace" font-weight="bold">Page 3</text>
        </svg>`,
      };

    case 'images-to-pdf':
      return {
        titleAr: 'مثال قبل / بعد: تحويل صور متعددة إلى مستند PDF منظم',
        titleEn: 'Before / After Example: Multiple Photos to Formatted PDF',
        captionAr: 'ترتيب الصور ووضعها داخل صفحات A4 بهوامش متزنة وملاءمة كاملة دون قص إلى ملف PDF جاهز للطباعة.',
        captionEn: 'Arrange photos into clean A4 pages with balanced margins and contain-fit placement in one PDF.',
        beforeLabelAr: '3 صور متفرقة',
        beforeLabelEn: '3 Separate Images',
        afterLabelAr: 'ملف PDF موحد A4',
        afterLabelEn: 'Unified A4 PDF Document',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#18181B"/>
          <g transform="rotate(-7 205 225)"><rect x="105" y="115" width="200" height="210" rx="12" fill="#7C3AED" stroke="#FFFFFF" stroke-width="4"/><text x="205" y="226" text-anchor="middle" fill="#FFFFFF" font-size="20" font-family="monospace" font-weight="bold">IMG_01.JPG</text></g>
          <g transform="rotate(5 405 215)"><rect x="305" y="105" width="200" height="210" rx="12" fill="#EC4899" stroke="#FFFFFF" stroke-width="4"/><text x="405" y="216" text-anchor="middle" fill="#FFFFFF" font-size="20" font-family="monospace" font-weight="bold">SCAN_02.PNG</text></g>
          <g transform="rotate(-4 595 235)"><rect x="495" y="125" width="200" height="210" rx="12" fill="#10B981" stroke="#FFFFFF" stroke-width="4"/><text x="595" y="236" text-anchor="middle" fill="#FFFFFF" font-size="20" font-family="monospace" font-weight="bold">SHOT_03.WEBP</text></g>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="125" y="75" width="160" height="225" rx="8" fill="#FFFFFF"/><rect x="145" y="100" width="120" height="175" rx="6" fill="#7C3AED"/>
          <rect x="320" y="75" width="160" height="225" rx="8" fill="#FFFFFF"/><rect x="340" y="100" width="120" height="175" rx="6" fill="#EC4899"/>
          <rect x="515" y="75" width="160" height="225" rx="8" fill="#FFFFFF"/><rect x="535" y="100" width="120" height="175" rx="6" fill="#10B981"/>
          <rect x="235" y="334" width="330" height="54" rx="12" fill="#C209C1"/><text x="400" y="368" text-anchor="middle" fill="#FFFFFF" font-size="20" font-family="monospace" font-weight="bold">collection.pdf · A4 Margins</text>
        </svg>`,
      };

    case 'pdf-to-images':
      return {
        titleAr: 'مثال قبل / بعد: تصيير صفحات PDF إلى صور JPG أو PNG بدقة 300 DPI',
        titleEn: 'Before / After Example: Rasterize PDF Pages to 300 DPI JPG/PNG',
        captionAr: 'استخراج صفحات محددة من مستند PDF كصور عالية الوضوح مع خيار تنزيل كل صفحة أو جميعها داخل ZIP.',
        captionEn: 'Export selected PDF pages as sharp 72–300 DPI JPG/PNG assets individually or bundled in one ZIP.',
        beforeLabelAr: 'مستند PDF متعدد الصفحات',
        beforeLabelEn: 'Multi-Page PDF Source',
        afterLabelAr: 'صور PNG/JPG + حزمة ZIP',
        afterLabelEn: '300 DPI PNG/JPG + ZIP',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="235" y="65" width="330" height="320" rx="16" fill="#18181B" stroke="#C209C1" stroke-width="2.5"/>
          <text x="400" y="190" text-anchor="middle" fill="#FFFFFF" font-size="26" font-family="monospace" font-weight="bold">Brochure.pdf</text>
          <text x="400" y="232" text-anchor="middle" fill="#A1A1AA" font-size="18" font-family="sans-serif">Pages 1 - 4 · Vector PDF</text>
          <text x="400" y="275" text-anchor="middle" fill="#E879F9" font-size="16" font-family="monospace">Export Selected · 150 / 300 DPI</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="85" y="85" width="190" height="190" rx="14" fill="#1E293B" stroke="#10B981" stroke-width="2"/>
          <text x="180" y="175" text-anchor="middle" fill="#FFFFFF" font-size="18" font-family="monospace" font-weight="bold">page-01.png</text>
          <text x="180" y="208" text-anchor="middle" fill="#94A3B8" font-size="14" font-family="monospace">2480×3508 px</text>
          <rect x="305" y="85" width="190" height="190" rx="14" fill="#1E293B" stroke="#10B981" stroke-width="2"/>
          <text x="400" y="175" text-anchor="middle" fill="#FFFFFF" font-size="18" font-family="monospace" font-weight="bold">page-02.png</text>
          <text x="400" y="208" text-anchor="middle" fill="#94A3B8" font-size="14" font-family="monospace">2480×3508 px</text>
          <rect x="525" y="85" width="190" height="190" rx="14" fill="#1E293B" stroke="#10B981" stroke-width="2"/>
          <text x="620" y="175" text-anchor="middle" fill="#FFFFFF" font-size="18" font-family="monospace" font-weight="bold">page-03.jpg</text>
          <text x="620" y="208" text-anchor="middle" fill="#94A3B8" font-size="14" font-family="monospace">300 DPI · 90%</text>
          <rect x="235" y="315" width="330" height="58" rx="12" fill="#059669"/>
          <text x="400" y="351" text-anchor="middle" fill="#FFFFFF" font-size="20" font-family="monospace" font-weight="bold">pages-300dpi.zip</text>
        </svg>`,
      };

    case 'compress-pdf':
      return {
        titleAr: 'مثال قبل / بعد: ضغط PDF وتنظيف الصفحات الفارغة وتقرير البايتات الحقيقي',
        titleEn: 'Before / After Example: Multi-Level PDF Compression & Honest Byte Audit',
        captionAr: 'يعرض المحرك الحجم الفعلي بالبايتات قبل وبعد الضغط مع حذف الصفحات الفارغة وتسطيح النماذج اختياريًا.',
        captionEn: 'Real before/after byte size comparison with automatic blank-page detection and optional AcroForm flattening.',
        beforeLabelAr: 'ملف غير مضغوط + صفحة فارغة',
        beforeLabelEn: 'Unoptimized PDF + Blank Sheet',
        afterLabelAr: 'ملف منقّح ومضغوط بحجم أصغر فعليًا',
        afterLabelEn: 'Cleaned & Compressed PDF Output',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="90" y="75" width="145" height="200" rx="10" fill="#18181B" stroke="#71717A" stroke-width="2"/>
          <text x="162" y="175" text-anchor="middle" fill="#E4E4E7" font-size="16" font-family="monospace">Page 1</text>
          <rect x="255" y="75" width="145" height="200" rx="10" fill="#18181B" stroke="#71717A" stroke-width="2"/>
          <text x="327" y="175" text-anchor="middle" fill="#E4E4E7" font-size="16" font-family="monospace">Page 2</text>
          <rect x="420" y="75" width="145" height="200" rx="10" fill="#27272A" stroke="#F59E0B" stroke-width="2.5" stroke-dasharray="6 4"/>
          <text x="492" y="175" text-anchor="middle" fill="#FBBF24" font-size="15" font-family="monospace" font-weight="bold">BLANK P3</text>
          <rect x="585" y="75" width="145" height="200" rx="10" fill="#18181B" stroke="#71717A" stroke-width="2"/>
          <text x="657" y="175" text-anchor="middle" fill="#E4E4E7" font-size="16" font-family="monospace">Page 4</text>
          <rect x="215" y="318" width="370" height="54" rx="12" fill="#3F3F46"/>
          <text x="400" y="352" text-anchor="middle" fill="#F4F4F5" font-size="19" font-family="monospace" font-weight="bold">4.82 MB · 4 Pages · Raw Streams</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="135" y="75" width="155" height="200" rx="10" fill="#1E293B" stroke="#10B981" stroke-width="2.5"/>
          <text x="212" y="175" text-anchor="middle" fill="#FFFFFF" font-size="16" font-family="monospace">Page 1 · OK</text>
          <rect x="322" y="75" width="155" height="200" rx="10" fill="#1E293B" stroke="#10B981" stroke-width="2.5"/>
          <text x="400" y="175" text-anchor="middle" fill="#FFFFFF" font-size="16" font-family="monospace">Page 2 · OK</text>
          <rect x="510" y="75" width="155" height="200" rx="10" fill="#1E293B" stroke="#10B981" stroke-width="2.5"/>
          <text x="587" y="175" text-anchor="middle" fill="#FFFFFF" font-size="16" font-family="monospace">Page 3 · OK</text>
          <rect x="195" y="318" width="410" height="54" rx="12" fill="#059669"/>
          <text x="400" y="352" text-anchor="middle" fill="#FFFFFF" font-size="19" font-family="monospace" font-weight="bold">1.44 MB · 3 Pages · Verified Size</text>
        </svg>`,
      };

    case 'pdf-watermark-numbers':
      return {
        titleAr: 'مثال قبل / بعد: ترقيم الصفحات، الرأس والتذييل، العلامة المائية وقص الهوامش',
        titleEn: 'Before / After Example: Page Numbering, Watermarks & Margin Cropping',
        captionAr: 'إضافة ترقيم عربي/إنجليزي ورأس وتذييل وعلامة مائية مع قص الهوامش البيضاء الزائدة بالمليمتر.',
        captionEn: 'Stamp Arabic/English headers, footers, page numbers, and tiled or centered watermarks while trimming excess mm margins.',
        beforeLabelAr: 'صفحة بهوامش واسعة دون ترقيم',
        beforeLabelEn: 'Uncropped Sheet Without Stamps',
        afterLabelAr: 'صفحة مرقمة ومقصوصة الهوامش + ختم',
        afterLabelEn: 'Numbered, Cropped & Watermarked Sheet',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="240" y="45" width="320" height="360" rx="8" fill="#FFFFFF" stroke="#52525B" stroke-width="2"/>
          <rect x="295" y="105" width="210" height="240" fill="none" stroke="#D4D4D8" stroke-dasharray="6 4" stroke-width="1.5"/>
          <rect x="315" y="128" width="170" height="16" rx="4" fill="#3F3F46"/>
          <rect x="315" y="160" width="140" height="12" rx="4" fill="#A1A1AA"/>
          <rect x="315" y="182" width="165" height="12" rx="4" fill="#A1A1AA"/>
          <rect x="315" y="204" width="120" height="12" rx="4" fill="#A1A1AA"/>
          <text x="400" y="382" text-anchor="middle" fill="#71717A" font-size="13" font-family="monospace">Wide Margins · No Numbering</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="255" y="55" width="290" height="340" rx="8" fill="#FFFFFF" stroke="#C209C1" stroke-width="3"/>
          <text x="400" y="84" text-anchor="middle" fill="#64748B" font-size="12" font-family="sans-serif">تقرير قسم التحرير · 2026</text>
          <rect x="290" y="112" width="220" height="18" rx="4" fill="#0F172A"/>
          <rect x="290" y="146" width="185" height="12" rx="4" fill="#64748B"/>
          <rect x="290" y="168" width="210" height="12" rx="4" fill="#64748B"/>
          <rect x="290" y="190" width="160" height="12" rx="4" fill="#64748B"/>
          <g transform="rotate(-28 400 230)">
            <text x="400" y="236" text-anchor="middle" fill="#C209C1" fill-opacity="0.28" font-size="34" font-family="sans-serif" font-weight="bold">CONFIDENTIAL · سري</text>
          </g>
          <text x="400" y="376" text-anchor="middle" fill="#C209C1" font-size="13" font-family="monospace" font-weight="bold">1 / 4 · Cropped 12mm</text>
        </svg>`,
      };

    case 'pdf-editor':
      return {
        titleAr: 'مثال قبل / بعد: تحرير PDF بإضافة الطبقات والتعليقات وتعبئة النماذج والأشكال',
        titleEn: 'Before / After Example: PDF Annotations, Shapes, Form Filling & Overlays',
        captionAr: 'إضافة تظليل وتعليقات لاصقة وأسهم ونصوص عربي/إنجليزي مع تعبئة وإنشاء حقول نماذج AcroForm حقيقية.',
        captionEn: 'Apply highlights, sticky notes, vector arrows, Arabic/English text layers, and fillable AcroForm fields cleanly.',
        beforeLabelAr: 'مستند عقد خام غير معلق',
        beforeLabelEn: 'Unannotated Contract Page',
        afterLabelAr: 'مستند مراجَع بتظليل وتعليق وتوقيع ونموذج',
        afterLabelEn: 'Annotated, Filled & Signed Sheet',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="240" y="45" width="320" height="360" rx="10" fill="#FFFFFF" stroke="#52525B" stroke-width="2"/>
          <rect x="275" y="88" width="210" height="18" rx="4" fill="#18181B"/>
          <rect x="275" y="130" width="250" height="12" rx="4" fill="#A1A1AA"/>
          <rect x="275" y="154" width="230" height="12" rx="4" fill="#A1A1AA"/>
          <rect x="275" y="210" width="240" height="30" rx="4" fill="#F4F4F5" stroke="#D4D4D8"/>
          <rect x="275" y="280" width="160" height="58" rx="4" fill="#FAFAFA" stroke="#D4D4D8" stroke-dasharray="5 4"/>
          <text x="400" y="382" text-anchor="middle" fill="#71717A" font-size="13" font-family="monospace">Blank Form · No Notes</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="240" y="45" width="320" height="360" rx="10" fill="#FFFFFF" stroke="#C209C1" stroke-width="3"/>
          <rect x="275" y="88" width="210" height="18" rx="4" fill="#0F172A"/>
          <rect x="272" y="126" width="256" height="20" rx="3" fill="#FACC15" fill-opacity="0.45"/>
          <rect x="275" y="130" width="250" height="12" rx="4" fill="#334155"/>
          <circle cx="534" cy="136" r="14" fill="#F59E0B" stroke="#FFFFFF" stroke-width="2"/>
          <text x="534" y="140" text-anchor="middle" fill="#FFFFFF" font-size="10" font-weight="bold">#1</text>
          <rect x="275" y="210" width="240" height="30" rx="4" fill="#EEF2FF" stroke="#7C3AED"/>
          <text x="288" y="230" fill="#312E81" font-size="13" font-family="sans-serif" font-weight="bold">Sara Al-Rashid</text>
          <path d="M292 316 Q320 288 345 314 T404 302" fill="none" stroke="#1D4ED8" stroke-width="3.5" stroke-linecap="round"/>
          <text x="400" y="382" text-anchor="middle" fill="#059669" font-size="13" font-family="monospace" font-weight="bold">Highlighted · #1 Note · Signed</text>
        </svg>`,
      };

    case 'sign-pdf':
      return {
        titleAr: 'مثال قبل / بعد: توقيع PDF بالرسم الحر أو صورة التوقيع وبناء حقل التوقيع',
        titleEn: 'Before / After Example: Freehand Ink Signature & AcroForm Signature Field',
        captionAr: 'ارسم توقيعك بالماوس أو اللمس أو أدرج صورة PNG شفافة مع خيار إنشاء حقل توقيع تفاعلي inside PDF.',
        captionEn: 'Draw crisp ink strokes or upload a transparent PNG signature and optionally insert interactive signature boxes.',
        beforeLabelAr: 'صندوق توقيع فارغ على المستند',
        beforeLabelEn: 'Unsigned Agreement Box',
        afterLabelAr: 'توقيع مرسوم/مدرج + ختم التاريخ والنص',
        afterLabelEn: 'Signed PDF Output',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="220" y="85" width="360" height="280" rx="14" fill="#FFFFFF" stroke="#52525B" stroke-width="2"/>
          <rect x="260" y="130" width="280" height="14" rx="4" fill="#3F3F46"/>
          <rect x="260" y="158" width="220" height="12" rx="4" fill="#A1A1AA"/>
          <rect x="260" y="215" width="280" height="96" rx="8" fill="#F4F4F5" stroke="#9CA3AF" stroke-dasharray="6 4" stroke-width="2"/>
          <text x="400" y="268" text-anchor="middle" fill="#6B7280" font-size="16" font-family="monospace">Signature Box (Empty)</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="220" y="85" width="360" height="280" rx="14" fill="#FFFFFF" stroke="#10B981" stroke-width="3"/>
          <rect x="260" y="130" width="280" height="14" rx="4" fill="#0F172A"/>
          <rect x="260" y="158" width="220" height="12" rx="4" fill="#64748B"/>
          <rect x="260" y="215" width="280" height="96" rx="8" fill="#EEF2FF" stroke="#7C3AED" stroke-width="2"/>
          <path d="M292 276 Q328 228 360 272 T442 250 T506 270" fill="none" stroke="#0F172A" stroke-width="4" stroke-linecap="round"/>
          <text x="400" y="346" text-anchor="middle" fill="#059669" font-size="14" font-family="monospace" font-weight="bold">Visual Signature Applied · PDF Ready</text>
        </svg>`,
      };

    case 'pdf-search-extract':
      return {
        titleAr: 'مثال قبل / بعد: البحث في PDF واستخراج النصوص DOCX والصور المضمنة',
        titleEn: 'Before / After Example: Search PDF, Extract Arabic RTL DOCX & Native Images',
        captionAr: 'بحث فوري بالكلمات العربية والإنجليزية مع معاينة النتائج واستخراج ملف Word RTL والصور المضمنة في ZIP.',
        captionEn: 'Instant phrase search with highlighted spans plus pre-download preview for RTL DOCX, TXT, and embedded images.',
        beforeLabelAr: 'مستند PDF طويل بنصوص وصور مدمجة',
        beforeLabelEn: 'Multi-Page Source PDF',
        afterLabelAr: 'بحث + DOCX عربي + صور مستخرجة ZIP',
        afterLabelEn: 'Search Hits + .DOCX + Images ZIP',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="230" y="45" width="340" height="360" rx="12" fill="#FFFFFF" stroke="#52525B" stroke-width="2"/>
          <rect x="265" y="88" width="230" height="18" rx="4" fill="#18181B"/>
          <rect x="265" y="128" width="270" height="12" rx="4" fill="#94A3B8"/>
          <rect x="265" y="150" width="250" height="12" rx="4" fill="#94A3B8"/>
          <rect x="265" y="195" width="270" height="115" rx="8" fill="#C209C1" fill-opacity="0.22" stroke="#C209C1" stroke-width="1.5"/>
          <text x="400" y="258" text-anchor="middle" fill="#6D28D9" font-size="14" font-family="monospace">Embedded Photo + Arabic Text</text>
          <text x="400" y="382" text-anchor="middle" fill="#71717A" font-size="13" font-family="monospace">Unextracted PDF Bundle</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="85" y="80" width="190" height="220" rx="14" fill="#1E293B" stroke="#F59E0B" stroke-width="2.5"/>
          <text x="180" y="175" text-anchor="middle" fill="#FBBF24" font-size="18" font-family="monospace" font-weight="bold">5 Search Hits</text>
          <text x="180" y="206" text-anchor="middle" fill="#CBD5E1" font-size="13" font-family="sans-serif">Highlighted Spans</text>
          <rect x="305" y="80" width="190" height="220" rx="14" fill="#1E293B" stroke="#3B82F6" stroke-width="2.5"/>
          <text x="400" y="175" text-anchor="middle" fill="#60A5FA" font-size="18" font-family="monospace" font-weight="bold">report.docx</text>
          <text x="400" y="206" text-anchor="middle" fill="#CBD5E1" font-size="13" font-family="sans-serif">Arabic RTL + TXT</text>
          <rect x="525" y="80" width="190" height="220" rx="14" fill="#1E293B" stroke="#10B981" stroke-width="2.5"/>
          <text x="620" y="175" text-anchor="middle" fill="#34D399" font-size="18" font-family="monospace" font-weight="bold">images.zip</text>
          <text x="620" y="206" text-anchor="middle" fill="#CBD5E1" font-size="13" font-family="sans-serif">Lossless JPG/PNG</text>
          <rect x="210" y="335" width="380" height="52" rx="12" fill="#059669"/>
          <text x="400" y="368" text-anchor="middle" fill="#FFFFFF" font-size="18" font-family="monospace" font-weight="bold">Previewed &amp; Extracted Locally</text>
        </svg>`,
      };

    case 'pdf-table-extract':
      return {
        titleAr: 'مثال قبل / بعد: استخراج جداول PDF إلى CSV وExcel (.xlsx) مع دعم RTL',
        titleEn: 'Before / After Example: Extract PDF Tables to Editable CSV & Excel (.xlsx)',
        captionAr: 'تحويل الجداول المصطفة داخل PDF إلى بيانات قابلة للتعديل والمعاينة ثم التصدير لـ CSV وExcel بالعربية والإنجليزية.',
        captionEn: 'Detect multi-column PDF tables cleanly with live cell editing, UTF-8 BOM CSV, and RTL-aware Excel .xlsx export.',
        beforeLabelAr: 'جدول فواتير داخل صفحات PDF',
        beforeLabelEn: 'Static Table Inside PDF',
        afterLabelAr: 'جدول منسق + ملف CSV وExcel XLSX',
        afterLabelEn: 'Editable Grid + CSV / XLSX Sheet',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="195" y="60" width="410" height="330" rx="12" fill="#FFFFFF" stroke="#52525B" stroke-width="2"/>
          <rect x="225" y="95" width="350" height="40" rx="4" fill="#E2E8F0"/>
          <line x1="225" y1="175" x2="575" y2="175" stroke="#CBD5E1" stroke-width="1.5"/>
          <line x1="225" y1="225" x2="575" y2="225" stroke="#CBD5E1" stroke-width="1.5"/>
          <line x1="225" y1="275" x2="575" y2="275" stroke="#CBD5E1" stroke-width="1.5"/>
          <line x1="340" y1="95" x2="340" y2="325" stroke="#CBD5E1" stroke-width="1.5"/>
          <line x1="465" y1="95" x2="465" y2="325" stroke="#CBD5E1" stroke-width="1.5"/>
          <text x="400" y="365" text-anchor="middle" fill="#64748B" font-size="14" font-family="monospace">Locked PDF Table Columns</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="150" y="60" width="500" height="240" rx="12" fill="#1E293B" stroke="#10B981" stroke-width="2.5"/>
          <rect x="170" y="80" width="460" height="42" rx="6" fill="#065F46"/>
          <text x="245" y="106" text-anchor="middle" fill="#FFFFFF" font-size="14" font-family="monospace">Item</text>
          <text x="400" y="106" text-anchor="middle" fill="#FFFFFF" font-size="14" font-family="monospace">Qty</text>
          <text x="555" y="106" text-anchor="middle" fill="#FFFFFF" font-size="14" font-family="monospace">Total USD</text>
          <text x="245" y="158" text-anchor="middle" fill="#E2E8F0" font-size="14" font-family="monospace">WebP Batch</text>
          <text x="400" y="158" text-anchor="middle" fill="#E2E8F0" font-size="14" font-family="monospace">12</text>
          <text x="555" y="158" text-anchor="middle" fill="#34D399" font-size="14" font-family="monospace">1200</text>
          <text x="245" y="206" text-anchor="middle" fill="#E2E8F0" font-size="14" font-family="monospace">PDF Forms</text>
          <text x="400" y="206" text-anchor="middle" fill="#E2E8F0" font-size="14" font-family="monospace">5</text>
          <text x="555" y="206" text-anchor="middle" fill="#34D399" font-size="14" font-family="monospace">1750</text>
          <rect x="195" y="330" width="410" height="54" rx="12" fill="#059669"/>
          <text x="400" y="364" text-anchor="middle" fill="#FFFFFF" font-size="18" font-family="monospace" font-weight="bold">tables.xlsx · CSV (UTF-8 BOM)</text>
        </svg>`,
      };

    case 'protect-unlock-pdf':
      return {
        titleAr: 'مثال قبل / بعد: تشفير AES-256 بكلمة مرور وضبط الصلاحيات',
        titleEn: 'Before / After Example: AES-256 Password Protection & Permissions',
        captionAr: 'تأمين مستندات PDF بكلمة فتح وصلاحيات طباعة ونسخ مخصصة أو إزالة الحماية بتصريح المالك.',
        captionEn: 'Encrypt PDFs with ISO 32000-2 AES-256 open passwords and granular permissions, or unlock with owner authorization.',
        beforeLabelAr: 'ملف غير مشفر مكشوف',
        beforeLabelEn: 'Unprotected PDF',
        afterLabelAr: 'محمي بتشفير AES-256',
        afterLabelEn: 'AES-256 Encrypted',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="210" y="65" width="380" height="320" rx="16" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
          <rect x="245" y="105" width="190" height="20" rx="5" fill="#1E293B"/>
          <rect x="245" y="145" width="310" height="14" rx="4" fill="#CBD5E1"/>
          <rect x="245" y="175" width="275" height="14" rx="4" fill="#CBD5E1"/>
          <rect x="245" y="295" width="310" height="46" rx="8" fill="#FEF2F2" stroke="#EF4444" stroke-width="1.5"/>
          <text x="400" y="324" text-anchor="middle" fill="#B91C1C" font-size="15" font-family="monospace" font-weight="bold">OPEN ACCESS · COPY / EDIT UNRESTRICTED</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="210" y="65" width="380" height="320" rx="16" fill="#1E293B" stroke="#7C3AED" stroke-width="3"/>
          <circle cx="400" cy="180" r="52" fill="#4C1D95" stroke="#C084FC" stroke-width="2.5"/>
          <rect x="378" y="174" width="44" height="34" rx="6" fill="#F8FAFC"/>
          <path d="M386 174 V162 A14 14 0 0 1 414 162 V174" fill="none" stroke="#F8FAFC" stroke-width="5"/>
          <text x="400" y="275" text-anchor="middle" fill="#F8FAFC" font-size="20" font-family="monospace" font-weight="bold">AES-256 PROTECTED</text>
          <text x="400" y="308" text-anchor="middle" fill="#A78BFA" font-size="13" font-family="monospace">Password Required · Copy Locked</text>
          <rect x="260" y="330" width="280" height="36" rx="8" fill="#059669"/>
          <text x="400" y="354" text-anchor="middle" fill="#FFFFFF" font-size="14" font-family="monospace" font-weight="bold">VERIFIED ISO 32000-2 CRYPTO</text>
        </svg>`,
      };

    case 'redact-clean-pdf':
      return {
        titleAr: 'مثال قبل / بعد: الطمس الحقيقي وتنظيف Metadata وتسطيح النماذج',
        titleEn: 'Before / After Example: True Redaction, Metadata Scrub & Flatten',
        captionAr: 'إزالة البيانات الحساسة نهائيًا من بنية الملف مع حذف XMP والمؤلف وتسطيح الحقول التفاعلية.',
        captionEn: 'Destroy sensitive text inside pixel-burned regions, scrub Author/XMP metadata, and flatten interactive forms.',
        beforeLabelAr: 'رقم وطني + XMP مكشوف',
        beforeLabelEn: 'Exposed ID & Metadata',
        afterLabelAr: 'طمس دائم + 0 نص قابل للنسخ',
        afterLabelEn: 'Redacted + Scrubbed Clean',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="175" y="60" width="450" height="330" rx="14" fill="#FFFFFF"/>
          <text x="215" y="120" fill="#0F172A" font-size="18" font-family="monospace" font-weight="bold">National ID: 29805120104591</text>
          <text x="215" y="160" fill="#0F172A" font-size="17" font-family="monospace">Phone: +20-100-555-8421</text>
          <text x="215" y="200" fill="#334155" font-size="15" font-family="monospace">Email: tarek@corp.org</text>
          <rect x="215" y="245" width="370" height="95" rx="10" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2"/>
          <text x="235" y="280" fill="#92400E" font-size="14" font-family="monospace" font-weight="bold">Hidden Author: Internal Legal</text>
          <text x="235" y="310" fill="#92400E" font-size="14" font-family="monospace">XMP Stream: 1,420 bytes + Form Fields</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="175" y="60" width="450" height="330" rx="14" fill="#F8FAFC"/>
          <text x="215" y="120" fill="#0F172A" font-size="18" font-family="monospace" font-weight="bold">National ID:</text>
          <rect x="360" y="96" width="215" height="34" rx="4" fill="#000000"/>
          <text x="468" y="119" text-anchor="middle" fill="#FFFFFF" font-size="13" font-family="monospace" font-weight="bold">REDACTED</text>
          <text x="215" y="160" fill="#0F172A" font-size="17" font-family="monospace">Phone:</text>
          <rect x="295" y="138" width="215" height="30" rx="4" fill="#000000"/>
          <rect x="215" y="245" width="370" height="95" rx="10" fill="#ECFDF5" stroke="#10B981" stroke-width="2"/>
          <text x="400" y="284" text-anchor="middle" fill="#065F46" font-size="15" font-family="monospace" font-weight="bold">0 Extractable Text in Masked Pages</text>
          <text x="400" y="314" text-anchor="middle" fill="#047857" font-size="13" font-family="monospace">XMP: 0 bytes · Metadata Scrubbed</text>
        </svg>`,
      };

    case 'compare-pdf':
      return {
        titleAr: 'مثال قبل / بعد: مقارنة نسختين PDF وكشف التعديلات بصريًا ونصيًا',
        titleEn: 'Before / After Example: Compare Two PDFs Visually & Textually',
        captionAr: 'إظهار الفروقات البصرية بلون تمييز فوري مع مقارنة سطور النصوص والبيانات الوصفية صفحة بصفحة.',
        captionEn: 'Highlight visual pixel modifications alongside line-by-line LCS text diffs and metadata deltas.',
        beforeLabelAr: 'العقد الأصلي v1',
        beforeLabelEn: 'Draft v1.0',
        afterLabelAr: 'خريطة الفروقات ضد v2',
        afterLabelEn: 'Diff Overlay vs v2.0',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="140" y="65" width="245" height="320" rx="10" fill="#FFFFFF"/>
          <rect x="415" y="65" width="245" height="320" rx="10" fill="#FFFFFF"/>
          <text x="262" y="110" text-anchor="middle" fill="#1E293B" font-size="15" font-family="monospace" font-weight="bold">VERSION 1.0</text>
          <text x="537" y="110" text-anchor="middle" fill="#059669" font-size="15" font-family="monospace" font-weight="bold">VERSION 2.0</text>
          <rect x="165" y="145" width="195" height="16" rx="4" fill="#CBD5E1"/>
          <rect x="440" y="145" width="195" height="16" rx="4" fill="#CBD5E1"/>
          <rect x="165" y="185" width="175" height="18" rx="4" fill="#E2E8F0"/>
          <rect x="440" y="185" width="190" height="18" rx="4" fill="#E2E8F0"/>
          <text x="400" y="415" text-anchor="middle" fill="#94A3B8" font-size="14" font-family="monospace">Spot subtle changes manually?</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="185" y="55" width="430" height="270" rx="14" fill="#E2E8F0" stroke="#E11D48" stroke-width="2.5"/>
          <rect x="215" y="95" width="190" height="24" rx="5" fill="#94A3B8" opacity="0.5"/>
          <rect x="215" y="145" width="360" height="26" rx="5" fill="#E11D48"/>
          <text x="395" y="163" text-anchor="middle" fill="#FFFFFF" font-size="13" font-family="monospace" font-weight="bold">+ USD 14,500 (PIXEL &amp; TEXT DIFF)</text>
          <rect x="215" y="195" width="310" height="26" rx="5" fill="#E11D48"/>
          <text x="370" y="213" text-anchor="middle" fill="#FFFFFF" font-size="13" font-family="monospace" font-weight="bold">5 Years Confidentiality Clause</text>
          <rect x="200" y="348" width="400" height="50" rx="12" fill="#059669"/>
          <text x="400" y="379" text-anchor="middle" fill="#FFFFFF" font-size="16" font-family="monospace" font-weight="bold">84% Text Match · 4.1% Pixel Diff</text>
        </svg>`,
      };

    case 'word-pdf-converter':
      return {
        titleAr: 'مثال قبل / بعد: تحويل ثنائي بين Word (.docx) وPDF بالعربية RTL',
        titleEn: 'Before / After Example: Bidirectional Word (.docx) ↔ PDF with Arabic RTL',
        captionAr: 'حوّل مستندات Word إلى PDF مع العناوين والجداول، أو استرجع PDF إلى DOCX قابل للتعديل مع خيار OCR للمصور.',
        captionEn: 'Turn DOCX files into paginated RTL PDFs, or reconstruct PDFs into editable Word DOCX with OCR fallback.',
        beforeLabelAr: 'مستند Word (.docx)',
        beforeLabelEn: 'Word Document (.docx)',
        afterLabelAr: 'مستند PDF منسق والعكس',
        afterLabelEn: 'Paginated PDF & Back',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="190" y="60" width="420" height="330" rx="16" fill="#1E3A8A" stroke="#60A5FA" stroke-width="2.5"/>
          <text x="400" y="135" text-anchor="middle" fill="#FFFFFF" font-size="38" font-family="monospace" font-weight="bold">.DOCX</text>
          <rect x="245" y="175" width="310" height="16" rx="4" fill="#93C5FD"/>
          <rect x="245" y="210" width="260" height="14" rx="4" fill="#BFDBFE"/>
          <rect x="245" y="245" width="290" height="14" rx="4" fill="#BFDBFE"/>
          <text x="400" y="335" text-anchor="middle" fill="#DBEAFE" font-size="14" font-family="monospace">RTL Headings · Lists · Tables</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="190" y="55" width="420" height="275" rx="14" fill="#FFFFFF" stroke="#7C3AED" stroke-width="2.5"/>
          <rect x="225" y="88" width="220" height="20" rx="5" fill="#1E1B4B"/>
          <rect x="225" y="125" width="350" height="12" rx="4" fill="#64748B"/>
          <rect x="225" y="150" width="310" height="12" rx="4" fill="#94A3B8"/>
          <rect x="225" y="190" width="350" height="95" rx="6" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5"/>
          <rect x="200" y="350" width="400" height="48" rx="12" fill="#059669"/>
          <text x="400" y="380" text-anchor="middle" fill="#FFFFFF" font-size="16" font-family="monospace" font-weight="bold">DOCX ↔ PDF · Preview Verified</text>
        </svg>`,
      };

    case 'excel-csv-pdf-converter':
      return {
        titleAr: 'مثال قبل / بعد: تحويل جداول Excel (.xlsx) وCSV إلى PDF والعكس',
        titleEn: 'Before / After Example: Bidirectional Excel (.xlsx) / CSV ↔ PDF',
        captionAr: 'طباعة أوراق Excel وCSV في صفحات PDF بحدود واضحة واتجاه عرضي/طولي، أو استخراج جداول PDF إلى XLSX وCSV.',
        captionEn: 'Paginate XLSX & CSV tables into clean RTL-aware PDF sheets, or export PDF tables to editable XLSX/CSV.',
        beforeLabelAr: 'ورقة Excel / CSV',
        beforeLabelEn: 'Excel .xlsx / CSV Grid',
        afterLabelAr: 'جدول PDF مقسّم أو عكسي',
        afterLabelEn: 'Crisp PDF / Editable Sheet',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="175" y="65" width="450" height="320" rx="16" fill="#064E3B" stroke="#34D399" stroke-width="2.5"/>
          <text x="400" y="138" text-anchor="middle" fill="#FFFFFF" font-size="34" font-family="monospace" font-weight="bold">.XLSX · .CSV</text>
          <rect x="220" y="175" width="360" height="145" rx="8" fill="#065F46" stroke="#6EE7B7" stroke-width="1.5"/>
          <line x1="220" y1="222" x2="580" y2="222" stroke="#6EE7B7" stroke-width="1.5"/>
          <line x1="220" y1="270" x2="580" y2="270" stroke="#6EE7B7" stroke-width="1.5"/>
          <line x1="340" y1="175" x2="340" y2="320" stroke="#6EE7B7" stroke-width="1.5"/>
          <line x1="460" y1="175" x2="460" y2="320" stroke="#6EE7B7" stroke-width="1.5"/>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="130" y="55" width="540" height="275" rx="12" fill="#FFFFFF" stroke="#10B981" stroke-width="2.5"/>
          <rect x="160" y="85" width="480" height="40" rx="4" fill="#1E1B4B"/>
          <rect x="160" y="135" width="480" height="165" rx="4" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5"/>
          <line x1="320" y1="85" x2="320" y2="300" stroke="#CBD5E1" stroke-width="1.5"/>
          <line x1="480" y1="85" x2="480" y2="300" stroke="#CBD5E1" stroke-width="1.5"/>
          <rect x="195" y="348" width="410" height="48" rx="12" fill="#059669"/>
          <text x="400" y="378" text-anchor="middle" fill="#FFFFFF" font-size="16" font-family="monospace" font-weight="bold">Landscape/Portrait PDF ↔ XLSX/CSV</text>
        </svg>`,
      };

    case 'powerpoint-html-pdf-converter':
      return {
        titleAr: 'مثال قبل / بعد: تحويل عروض PowerPoint (.pptx) وHTML ↔ PDF',
        titleEn: 'Before / After Example: Bidirectional PowerPoint (.pptx) & HTML ↔ PDF',
        captionAr: 'تحويل شرائح PowerPoint أو صفحات HTML إلى PDF، وإرجاع PDF إلى عروض PPTX أو صفحات HTML5 متجاوبة.',
        captionEn: 'Turn 16:9 PPTX decks or sanitized HTML into crisp PDFs, or rebuild PDFs into PPTX slides & responsive HTML5.',
        beforeLabelAr: 'شرائح PPTX / كود HTML',
        beforeLabelEn: 'PPTX Slides / HTML5',
        afterLabelAr: 'صفحات PDF 16:9 أو العكس',
        afterLabelEn: '16:9 PDF / PPTX & HTML',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="160" y="65" width="480" height="310" rx="16" fill="#7C2D12" stroke="#FB923C" stroke-width="2.5"/>
          <text x="400" y="145" text-anchor="middle" fill="#FFFFFF" font-size="34" font-family="monospace" font-weight="bold">.PPTX · .HTML</text>
          <rect x="215" y="185" width="370" height="140" rx="10" fill="#9A3412" stroke="#FDBA74" stroke-width="1.5"/>
          <text x="400" y="260" text-anchor="middle" fill="#FFEDD5" font-size="16" font-family="monospace">16:9 Slides · RTL Bullets · Tables</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="145" y="60" width="510" height="270" rx="14" fill="#FFFFFF" stroke="#C209C1" stroke-width="2.5"/>
          <rect x="145" y="60" width="510" height="16" rx="4" fill="#7C3AED"/>
          <rect x="180" y="105" width="260" height="22" rx="5" fill="#1E1B4B"/>
          <rect x="180" y="145" width="260" height="14" rx="4" fill="#64748B"/>
          <rect x="470" y="105" width="150" height="160" rx="10" fill="#EDE9FE" stroke="#8B5CF6" stroke-width="1.5"/>
          <rect x="195" y="348" width="410" height="48" rx="12" fill="#059669"/>
          <text x="400" y="378" text-anchor="middle" fill="#FFFFFF" font-size="16" font-family="monospace" font-weight="bold">PPTX &amp; HTML ↔ PDF Locally</text>
        </svg>`,
      };

    case 'csv-json-converter':
      return {
        titleAr: 'مثال قبل / بعد: تحويل CSV ↔ JSON مع تسطيح الكائنات وحماية الصيغ',
        titleEn: 'Before / After Example: Schema-Safe CSV ↔ JSON Conversion',
        captionAr: 'تحويل متبادل مع معاينة الأعمدة، تنبيه التداخل، ودعم ترميز Excel العربي UTF-8 BOM.',
        captionEn: 'Bidirectional CSV ↔ JSON with nested key flattening, schema alerts, and Arabic UTF-8 BOM support.',
        beforeLabelAr: 'جدول CSV خام',
        beforeLabelEn: 'Raw CSV Table',
        afterLabelAr: 'JSON مهيكل + معاينة',
        afterLabelEn: 'Structured JSON Output',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="130" y="75" width="540" height="300" rx="16" fill="#064E3B" stroke="#34D399" stroke-width="2.5"/>
          <text x="400" y="135" text-anchor="middle" fill="#FFFFFF" font-size="28" font-family="monospace" font-weight="bold">id,name,city,revenue</text>
          <text x="400" y="185" text-anchor="middle" fill="#A7F3D0" font-size="20" font-family="monospace">101,"سارة المنصور",الرياض,12450</text>
          <text x="400" y="230" text-anchor="middle" fill="#A7F3D0" font-size="20" font-family="monospace">102,"خالد العتيبي",جدة,15800</text>
          <text x="400" y="315" text-anchor="middle" fill="#6EE7B7" font-size="16" font-family="sans-serif">UTF-8 · Comma / Semicolon / Tab</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="120" y="65" width="560" height="315" rx="16" fill="#1E293B" stroke="#C209C1" stroke-width="2.5"/>
          <text x="165" y="125" fill="#F472B6" font-size="22" font-family="monospace" font-weight="bold">[{ "id": "101",</text>
          <text x="190" y="165" fill="#38BDF8" font-size="22" font-family="monospace">"name": "سارة المنصور",</text>
          <text x="190" y="205" fill="#34D399" font-size="22" font-family="monospace">"city": "الرياض" }]</text>
          <rect x="180" y="275" width="440" height="58" rx="12" fill="#059669"/>
          <text x="400" y="312" text-anchor="middle" fill="#FFFFFF" font-size="18" font-family="monospace" font-weight="bold">CSV ↔ JSON · BOM &amp; Formula Shield</text>
        </svg>`,
      };

    case 'txt-markdown-converter':
      return {
        titleAr: 'مثال قبل / بعد: تحويل TXT وMarkdown ↔ HTML5 وPDF',
        titleEn: 'Before / After Example: TXT & Markdown ↔ HTML5 / PDF',
        captionAr: 'تصيير Markdown بالعربية RTL والجداول والأكواد إلى صفحة HTML معزولة أو صفحات PDF بدقة عالية.',
        captionEn: 'Render RTL-aware Markdown with GFM tables and fenced code blocks into sanitized HTML5 or paginated PDF.',
        beforeLabelAr: 'كود Markdown خام',
        beforeLabelEn: 'Raw Markdown (.md)',
        afterLabelAr: 'HTML آمن + PDF مقسّم',
        afterLabelEn: 'Sanitized HTML & A4 PDF',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="140" y="70" width="520" height="310" rx="16" fill="#18181B" stroke="#8B5CF6" stroke-width="2.5"/>
          <text x="180" y="135" fill="#C4B5FD" font-size="24" font-family="monospace" font-weight="bold"># تقرير المرحلة F-1</text>
          <text x="180" y="185" fill="#E4E4E7" font-size="18" font-family="monospace">| Module | Status |</text>
          <text x="180" y="220" fill="#A1A1AA" font-size="18" font-family="monospace">| MD→PDF | Active |</text>
          <text x="180" y="280" fill="#34D399" font-size="17" font-family="monospace">&gt; XSS Sanitized · RTL Auto</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="150" y="50" width="500" height="290" rx="12" fill="#FFFFFF" stroke="#10B981" stroke-width="2.5"/>
          <rect x="190" y="85" width="290" height="28" rx="6" fill="#1E1B4B"/>
          <rect x="190" y="135" width="420" height="110" rx="6" fill="#F1F5F9" stroke="#CBD5E1"/>
          <rect x="190" y="135" width="420" height="34" rx="4" fill="#7C3AED"/>
          <rect x="200" y="358" width="400" height="46" rx="12" fill="#059669"/>
          <text x="400" y="388" text-anchor="middle" fill="#FFFFFF" font-size="17" font-family="monospace" font-weight="bold">Sanitized HTML5 + Paginated A4 PDF</text>
        </svg>`,
      };

    case 'file-metadata-inspector':
      return {
        titleAr: 'مثال قبل / بعد: كشف البصمة الثنائية وتعارض الامتداد والبيانات الوصفية',
        titleEn: 'Before / After Example: Binary Magic-Bytes & Metadata Audit',
        captionAr: 'فحص أول بايتات الملف لاكتشاف الامتداد المنتحل واستخراج بصمة SHA-256 وخصائص PDF وOOXML والصور محليًا.',
        captionEn: 'Inspect true binary signatures to catch spoofed extensions, compute SHA-256, and read PDF/Office/image properties.',
        beforeLabelAr: 'ملف مجهول أو مُغيّر الامتداد',
        beforeLabelEn: 'Unverified File Input',
        afterLabelAr: 'تقرير التوقيع + SHA-256',
        afterLabelEn: 'Verified Signature & Metadata',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="165" y="85" width="470" height="280" rx="16" fill="#27272A" stroke="#F59E0B" stroke-width="2.5"/>
          <text x="400" y="175" text-anchor="middle" fill="#FDE68A" font-size="30" font-family="monospace" font-weight="bold">report_2026.pdf ?</text>
          <text x="400" y="225" text-anchor="middle" fill="#A1A1AA" font-size="18" font-family="monospace">Hex: 50 4B 03 04 14 00 ...</text>
          <text x="400" y="280" text-anchor="middle" fill="#FB923C" font-size="17" font-family="sans-serif">Extension vs Magic Bytes Check</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="135" y="65" width="530" height="270" rx="16" fill="#1E293B" stroke="#10B981" stroke-width="2.5"/>
          <text x="400" y="130" text-anchor="middle" fill="#34D399" font-size="24" font-family="monospace" font-weight="bold">ZIP / DOCX Signature Confirmed</text>
          <text x="400" y="180" text-anchor="middle" fill="#E2E8F0" font-size="18" font-family="monospace">Author · Created · Pages · Entries</text>
          <text x="400" y="225" text-anchor="middle" fill="#94A3B8" font-size="15" font-family="monospace">SHA-256: 8f4e...92b1 · UTF-8 / Binary</text>
          <rect x="200" y="352" width="400" height="48" rx="12" fill="#059669"/>
          <text x="400" y="382" text-anchor="middle" fill="#FFFFFF" font-size="17" font-family="monospace" font-weight="bold">Export JSON Audit Report Locally</text>
        </svg>`,
      };

    case 'office-to-pdf':
      return {
        titleAr: 'مثال قبل / بعد: تحويل مستندات Office وODF إلى PDF وصور PNG/JPG',
        titleEn: 'Before / After Example: Office & ODF → PDF + Page Images (ZIP)',
        captionAr: 'تصيير مستندات Word وExcel وPowerPoint وOpenDocument عربيًا إلى PDF أو صفحات صور عالية الدقة مع حزمة ZIP جاهزة.',
        captionEn: 'Render Arabic-aware DOCX, XLSX, PPTX, ODT, ODS, and ODP locally into A4/16:9 PDFs or multi-page PNG/JPG ZIP bundles.',
        beforeLabelAr: 'DOCX / XLSX / PPTX / ODT',
        beforeLabelEn: 'Office / ODF Source File',
        afterLabelAr: 'PDF + PNG / JPG ZIP',
        afterLabelEn: 'Paginated PDF & Image ZIP',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="90" y="95" width="185" height="230" rx="14" fill="#18181B" stroke="#3B82F6" stroke-width="2.5"/>
          <text x="182" y="205" text-anchor="middle" fill="#93C5FD" font-size="24" font-family="monospace" font-weight="bold">DOCX / ODT</text>
          <rect x="307" y="95" width="185" height="230" rx="14" fill="#18181B" stroke="#10B981" stroke-width="2.5"/>
          <text x="400" y="205" text-anchor="middle" fill="#6EE7B7" font-size="24" font-family="monospace" font-weight="bold">XLSX / ODS</text>
          <rect x="524" y="95" width="185" height="230" rx="14" fill="#18181B" stroke="#C209C1" stroke-width="2.5"/>
          <text x="616" y="205" text-anchor="middle" fill="#F0ABFC" font-size="24" font-family="monospace" font-weight="bold">PPTX / ODP</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="115" y="65" width="250" height="285" rx="14" fill="#FFFFFF" stroke="#8B5CF6" stroke-width="3"/>
          <text x="240" y="200" text-anchor="middle" fill="#1E1B4B" font-size="26" font-family="monospace" font-weight="bold">output.pdf</text>
          <text x="240" y="236" text-anchor="middle" fill="#475569" font-size="16" font-family="sans-serif">RTL Arabic Crisp Pages</text>
          <rect x="425" y="65" width="260" height="285" rx="14" fill="#1E293B" stroke="#10B981" stroke-width="3"/>
          <text x="555" y="195" text-anchor="middle" fill="#34D399" font-size="24" font-family="monospace" font-weight="bold">pages-png.zip</text>
          <text x="555" y="235" text-anchor="middle" fill="#CBD5E1" font-size="16" font-family="monospace">page-01.png · page-02.jpg</text>
          <rect x="180" y="370" width="440" height="44" rx="10" fill="#059669"/>
          <text x="400" y="398" text-anchor="middle" fill="#FFFFFF" font-size="16" font-family="monospace" font-weight="bold">100% Browser-Local · PDF / PNG / JPG / HTML</text>
        </svg>`,
      };

    case 'opendocument-converter':
      return {
        titleAr: 'مثال قبل / بعد: تحويل مستندات OpenDocument (ODT/ODS/ODP) إلى Office وPDF',
        titleEn: 'Before / After Example: OpenDocument (.odt/.ods/.odp) Cross-Converter',
        captionAr: 'فك أرشيف ODF بأمان وتحويل النصوص والجداول والشرائح العربية إلى صيغ DOCX وXLSX وPPTX وPDF.',
        captionEn: 'Safely parse native ODF XML archives and reconstruct editable DOCX, XLSX, PPTX, CSV, and PDF documents locally.',
        beforeLabelAr: 'ODT · ODS · ODP',
        beforeLabelEn: 'Native ODF Archive',
        afterLabelAr: 'DOCX · XLSX · PPTX · PDF',
        afterLabelEn: 'Reconstructed Office / PDF',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="155" y="75" width="490" height="300" rx="18" fill="#18181B" stroke="#F59E0B" stroke-width="2.5"/>
          <text x="400" y="170" text-anchor="middle" fill="#FCD34D" font-size="28" font-family="monospace" font-weight="bold">ODT · ODS · ODP</text>
          <text x="400" y="220" text-anchor="middle" fill="#A1A1AA" font-size="18" font-family="monospace">content.xml + Pictures/* + RTL</text>
          <text x="400" y="275" text-anchor="middle" fill="#E4E4E7" font-size="17" font-family="sans-serif">LibreOffice / OpenOffice Standard</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="85" y="105" width="190" height="190" rx="14" fill="#1E293B" stroke="#3B82F6" stroke-width="2.5"/>
          <text x="180" y="205" text-anchor="middle" fill="#93C5FD" font-size="24" font-family="monospace" font-weight="bold">.DOCX</text>
          <rect x="305" y="105" width="190" height="190" rx="14" fill="#1E293B" stroke="#10B981" stroke-width="2.5"/>
          <text x="400" y="205" text-anchor="middle" fill="#34D399" font-size="24" font-family="monospace" font-weight="bold">.XLSX</text>
          <rect x="525" y="105" width="190" height="190" rx="14" fill="#1E293B" stroke="#C209C1" stroke-width="2.5"/>
          <text x="620" y="205" text-anchor="middle" fill="#F0ABFC" font-size="24" font-family="monospace" font-weight="bold">.PPTX</text>
          <rect x="200" y="334" width="400" height="48" rx="12" fill="#059669"/>
          <text x="400" y="364" text-anchor="middle" fill="#FFFFFF" font-size="17" font-family="monospace" font-weight="bold">RTL Preserved + Optional PDF Export</text>
        </svg>`,
      };

    case 'excel-csv-converter':
      return {
        titleAr: 'مثال قبل / بعد: التحويل الثنائي بين جداول CSV وExcel (.xlsx / .ods)',
        titleEn: 'Before / After Example: Bidirectional CSV ↔ Excel (.xlsx / .ods)',
        captionAr: 'تحويل CSV بأي فاصل إلى مصنف XLSX عربي، واستخراج أوراق XLSX/ODS المتعددة إلى ملفات CSV بترميز UTF-8 BOM أو ZIP.',
        captionEn: 'Turn delimiter-detected CSV into clean RTL XLSX sheets, or extract every XLSX/ODS worksheet to UTF-8 BOM CSV or ZIP.',
        beforeLabelAr: 'CSV خام / XLSX متعدد',
        beforeLabelEn: 'Raw CSV or Multi-Sheet XLSX',
        afterLabelAr: 'مصنف XLSX / حزمة CSV ZIP',
        afterLabelEn: 'Clean XLSX or UTF-8 BOM CSV ZIP',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="130" y="80" width="540" height="290" rx="16" fill="#18181B" stroke="#8B5CF6" stroke-width="2.5"/>
          <text x="170" y="145" fill="#C4B5FD" font-size="21" font-family="monospace">ORD-101;شركة النخبة;2450</text>
          <text x="170" y="190" fill="#E4E4E7" font-size="21" font-family="monospace">ORD-102;دار الأفق;1890</text>
          <text x="170" y="255" fill="#34D399" font-size="18" font-family="monospace">Auto Delimiter (, / ; / TAB) + UTF-8 BOM</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="130" y="65" width="540" height="255" rx="14" fill="#1E293B" stroke="#10B981" stroke-width="2.5"/>
          <rect x="165" y="95" width="470" height="40" rx="6" fill="#059669"/>
          <text x="400" y="121" text-anchor="middle" fill="#FFFFFF" font-size="18" font-family="sans-serif" font-weight="bold">ورقة Excel منظمة (.xlsx) / CSV ZIP</text>
          <text x="400" y="185" text-anchor="middle" fill="#E2E8F0" font-size="18" font-family="monospace">Multi-Sheet Extraction · Table Grid</text>
          <text x="400" y="235" text-anchor="middle" fill="#94A3B8" font-size="16" font-family="monospace">Excel Arabic Compatibility Verified</text>
          <rect x="200" y="346" width="400" height="48" rx="12" fill="#7C3AED"/>
          <text x="400" y="376" text-anchor="middle" fill="#FFFFFF" font-size="17" font-family="monospace" font-weight="bold">Download .XLSX or CSV-Sheets.zip</text>
        </svg>`,
      };

    case 'archive-zip-manager':
      return {
        titleAr: 'مثال قبل / بعد: فك وضغط وتحويل الأرشيف ZIP ↔ TAR ↔ TAR.GZ بأمان',
        titleEn: 'Before / After Example: Safe Archive Inspect, Pack & Convert (ZIP ↔ TAR ↔ TAR.GZ)',
        captionAr: 'فحص محتوى الأرشيف ومعاينة النصوص العربية والصور محليًا مع تحييد مسارات Zip-Slip والتحويل الفوري بين ZIP وTAR وTAR.GZ.',
        captionEn: 'Inspect archive entries, preview multilingual text/images, block Zip-Slip traversal, and convert ZIP ↔ TAR ↔ TAR.GZ locally.',
        beforeLabelAr: 'ملفات أو أرشيف TAR.GZ / ZIP',
        beforeLabelEn: 'Loose Files or TAR.GZ / ZIP',
        afterLabelAr: 'معاينة آمنة + أرشيف محوّل',
        afterLabelEn: 'Audited Tree + Converted Bundle',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="135" y="75" width="530" height="300" rx="16" fill="#18181B" stroke="#8B5CF6" stroke-width="2.5"/>
          <text x="400" y="155" text-anchor="middle" fill="#DDD6FE" font-size="30" font-family="monospace" font-weight="bold">.ZIP · .TAR · .TAR.GZ · .GZ</text>
          <text x="400" y="215" text-anchor="middle" fill="#FCD34D" font-size="17" font-family="monospace">Check: ../etc/passwd traversal &amp; UTF-8/PAX names</text>
          <text x="400" y="275" text-anchor="middle" fill="#A1A1AA" font-size="16" font-family="sans-serif">Closed Archive Before Inspection</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="115" y="55" width="570" height="270" rx="14" fill="#1E293B" stroke="#10B981" stroke-width="2.5"/>
          <text x="160" y="110" fill="#34D399" font-size="19" font-family="monospace" font-weight="bold">✓ تقرير-المبيعات.csv (UTF-8 BOM)</text>
          <text x="160" y="155" fill="#E2E8F0" font-size="18" font-family="monospace">✓ docs/ملاحظات-عربي.txt (Inline Preview)</text>
          <text x="160" y="200" fill="#FBBF24" font-size="17" font-family="monospace">✓ Zip-Slip Paths Neutralized Safely</text>
          <text x="160" y="248" fill="#94A3B8" font-size="15" font-family="monospace">PAX Long UTF-8 Names · GZIP Web Streams</text>
          <rect x="180" y="346" width="440" height="48" rx="12" fill="#059669"/>
          <text x="400" y="376" text-anchor="middle" fill="#FFFFFF" font-size="17" font-family="monospace" font-weight="bold">Extract Single Entry or Export ZIP/TAR/TGZ</text>
        </svg>`,
      };

    case 'epub-ebook-converter':
      return {
        titleAr: 'مثال قبل / بعد: تحويل كتب EPUB 2/3 ↔ PDF / HTML5 / Markdown',
        titleEn: 'Before / After Example: Bidirectional EPUB 2/3 ↔ PDF / HTML5 / Markdown',
        captionAr: 'قراءة كتب EPUB العربية RTL وتصديرها إلى PDF مقسّم أو HTML5 أو Markdown، أو بناء كتاب EPUB 3.0 جديد من فصولك.',
        captionEn: 'Convert Arabic RTL & multilingual EPUBs into paginated A4 PDF, HTML5, or Markdown—or compile Markdown/TXT/HTML/PDF into EPUB 3.0.',
        beforeLabelAr: 'ملف EPUB أو مسودة Markdown',
        beforeLabelEn: 'EPUB eBook or Markdown Draft',
        afterLabelAr: 'PDF مقسّم أو كتاب EPUB 3.0',
        afterLabelEn: 'Paginated PDF or Spec EPUB 3.0',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="155" y="70" width="490" height="310" rx="16" fill="#1E1B4B" stroke="#C209C1" stroke-width="2.5"/>
          <text x="400" y="155" text-anchor="middle" fill="#F5D0FE" font-size="32" font-family="monospace" font-weight="bold">.EPUB 2/3 · .MD · .HTML</text>
          <text x="400" y="215" text-anchor="middle" fill="#C4B5FD" font-size="18" font-family="monospace">META-INF/container.xml + content.opf</text>
          <text x="400" y="275" text-anchor="middle" fill="#E2E8F0" font-size="17" font-family="sans-serif">RTL Spine Progression + Embedded Images</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="120" y="60" width="255" height="270" rx="12" fill="#FFFFFF" stroke="#8B5CF6" stroke-width="3"/>
          <text x="247" y="190" text-anchor="middle" fill="#1E1B4B" font-size="26" font-family="monospace" font-weight="bold">book.pdf</text>
          <text x="247" y="226" text-anchor="middle" fill="#475569" font-size="15" font-family="sans-serif">A4 Arabic RTL Pages</text>
          <rect x="425" y="60" width="255" height="270" rx="12" fill="#1E293B" stroke="#10B981" stroke-width="3"/>
          <text x="552" y="185" text-anchor="middle" fill="#34D399" font-size="24" font-family="monospace" font-weight="bold">ebook.epub</text>
          <text x="552" y="225" text-anchor="middle" fill="#CBD5E1" font-size="14" font-family="monospace">nav.xhtml · toc.ncx · XHTML5</text>
          <rect x="180" y="352" width="440" height="46" rx="12" fill="#059669"/>
          <text x="400" y="381" text-anchor="middle" fill="#FFFFFF" font-size="16" font-family="monospace" font-weight="bold">EPUB ↔ PDF · HTML5 · Markdown · TXT</text>
        </svg>`,
      };

    case 'data-format-converter':
      return {
        titleAr: 'مثال قبل / بعد: التحويل المتبادل بين JSON ↔ YAML ↔ XML ↔ INI / .env',
        titleEn: 'Before / After Example: Bidirectional JSON ↔ YAML ↔ XML ↔ INI / .env',
        captionAr: 'اكتشاف تلقائي للصيغة والترميز مع تحويل نظيف للهياكل المتداخلة والحفاظ الكامل على النصوص العربية والعالمية.',
        captionEn: 'Auto-detect source syntax and legacy encodings while converting cleanly across JSON, YAML, XML, and INI/.env with Unicode intact.',
        beforeLabelAr: 'كود JSON / XML خام',
        beforeLabelEn: 'Raw JSON / XML Config',
        afterLabelAr: 'YAML / INI منسق وواضح',
        afterLabelEn: 'Clean YAML / INI Output',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="130" y="70" width="540" height="310" rx="16" fill="#18181B" stroke="#38BDF8" stroke-width="2.5"/>
          <text x="175" y="135" fill="#38BDF8" font-size="22" font-family="monospace">{ "app": "حلول الصور",</text>
          <text x="195" y="180" fill="#A78BFA" font-size="22" font-family="monospace">"rtl": true,</text>
          <text x="195" y="225" fill="#34D399" font-size="22" font-family="monospace">"langs": ["ar", "en"] }</text>
          <text x="400" y="315" text-anchor="middle" fill="#94A3B8" font-size="16" font-family="monospace">UTF-8 / Windows-1256 / UTF-16 Auto-Recovery</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="130" y="65" width="540" height="255" rx="14" fill="#1E293B" stroke="#10B981" stroke-width="2.5"/>
          <text x="175" y="125" fill="#F472B6" font-size="22" font-family="monospace">app: "حلول الصور"</text>
          <text x="175" y="170" fill="#34D399" font-size="22" font-family="monospace">rtl: true</text>
          <text x="175" y="215" fill="#FBBF24" font-size="22" font-family="monospace">langs:</text>
          <text x="200" y="255" fill="#E2E8F0" font-size="20" font-family="monospace">- ar · en</text>
          <rect x="180" y="344" width="440" height="48" rx="12" fill="#7C3AED"/>
          <text x="400" y="374" text-anchor="middle" fill="#FFFFFF" font-size="17" font-family="monospace" font-weight="bold">JSON ↔ YAML ↔ XML ↔ INI (.env)</text>
        </svg>`,
      };

    case 'sql-sqlite-converter':
      return {
        titleAr: 'مثال قبل / بعد: استخراج جداول SQL وتحويل CSV / Excel ↔ SQL',
        titleEn: 'Before / After Example: SQL Dump Parsing & Tabular ↔ SQL Generation',
        captionAr: 'قراءة ملفات SQL وتحويلها مباشرة إلى Excel أو CSV أو JSON مع UTF-8 BOM، أو توليد سكريبت PostgreSQL/MySQL/SQLite جاهز من جداولك.',
        captionEn: 'Extract CREATE TABLE & INSERT INTO statements into CSV/JSON/XLSX or compile spreadsheets straight into PostgreSQL, MySQL, or SQLite SQL.',
        beforeLabelAr: 'ملف SQL Dump خام',
        beforeLabelEn: 'Raw SQL Statements',
        afterLabelAr: 'جدول Excel / CSV / JSON منظّم',
        afterLabelEn: 'Clean Tabular Grid / DDL',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="115" y="65" width="570" height="320" rx="16" fill="#18181B" stroke="#8B5CF6" stroke-width="2.5"/>
          <text x="155" y="130" fill="#C4B5FD" font-size="20" font-family="monospace">CREATE TABLE customers (id INT, city TEXT);</text>
          <text x="155" y="180" fill="#34D399" font-size="20" font-family="monospace">INSERT INTO customers VALUES</text>
          <text x="175" y="225" fill="#FDE68A" font-size="20" font-family="monospace">(1, 'الرياض'), (2, 'London');</text>
          <text x="400" y="325" text-anchor="middle" fill="#94A3B8" font-size="16" font-family="monospace">PostgreSQL · MySQL · SQLite · UTF-8/Win-1256</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="115" y="60" width="570" height="255" rx="14" fill="#1E293B" stroke="#10B981" stroke-width="2.5"/>
          <line x1="115" y1="125" x2="685" y2="125" stroke="#334155" stroke-width="2"/>
          <line x1="320" y1="60" x2="320" y2="315" stroke="#334155" stroke-width="2"/>
          <text x="215" y="102" text-anchor="middle" fill="#34D399" font-size="20" font-family="monospace" font-weight="bold">id</text>
          <text x="500" y="102" text-anchor="middle" fill="#34D399" font-size="20" font-family="monospace" font-weight="bold">city</text>
          <text x="215" y="185" text-anchor="middle" fill="#F8FAFC" font-size="20" font-family="monospace">1</text>
          <text x="500" y="185" text-anchor="middle" fill="#F8FAFC" font-size="20" font-family="sans-serif">الرياض</text>
          <text x="215" y="255" text-anchor="middle" fill="#F8FAFC" font-size="20" font-family="monospace">2</text>
          <text x="500" y="255" text-anchor="middle" fill="#F8FAFC" font-size="20" font-family="sans-serif">London</text>
          <rect x="175" y="342" width="450" height="48" rx="12" fill="#059669"/>
          <text x="400" y="372" text-anchor="middle" fill="#FFFFFF" font-size="16" font-family="monospace" font-weight="bold">SQL ↔ CSV · JSON · XLSX · ODS</text>
        </svg>`,
      };

    case 'subtitle-srt-vtt-converter':
      return {
        titleAr: 'مثال قبل / بعد: تحويل ومزامنة الترجمات (SRT ↔ WebVTT ↔ ASS ↔ LRC)',
        titleEn: 'Before / After Example: Subtitle Conversion & Time-Shift Sync',
        captionAr: 'تقديم وتأخير توقيت الترجمة بالميلي ثانية مع استعادة النصوص العربية من Windows-1256 وتنظيف وسوم التنسيق تلقائياً.',
        captionEn: 'Shift cue timing forward or backward with millisecond accuracy while recovering Arabic Windows-1256 text and cleaning markup tags.',
        beforeLabelAr: 'ملف SRT غير متزامن / بوسوم',
        beforeLabelEn: 'Unshifted Legacy SRT',
        afterLabelAr: 'WebVTT متزامن ونظيف +1.5s',
        afterLabelEn: 'Clean Synced WebVTT (+1.5s)',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="130" y="70" width="540" height="310" rx="16" fill="#18181B" stroke="#F59E0B" stroke-width="2.5"/>
          <text x="175" y="135" fill="#FBBF24" font-size="22" font-family="monospace">00:00:01,000 --&gt; 00:00:04,200</text>
          <text x="175" y="195" fill="#E2E8F0" font-size="22" font-family="monospace">&lt;i&gt;مرحباً بكم في العرض&lt;/i&gt;</text>
          <text x="400" y="310" text-anchor="middle" fill="#94A3B8" font-size="16" font-family="monospace">SRT / Windows-1256 / Tag Cleanup</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="130" y="65" width="540" height="255" rx="14" fill="#1E293B" stroke="#10B981" stroke-width="2.5"/>
          <text x="175" y="120" fill="#38BDF8" font-size="22" font-family="monospace" font-weight="bold">WEBVTT</text>
          <text x="175" y="175" fill="#34D399" font-size="22" font-family="monospace">00:00:02.500 --&gt; 00:00:05.700</text>
          <text x="175" y="235" fill="#F8FAFC" font-size="24" font-family="sans-serif">مرحباً بكم في العرض</text>
          <rect x="175" y="344" width="450" height="48" rx="12" fill="#0284C7"/>
          <text x="400" y="374" text-anchor="middle" fill="#FFFFFF" font-size="16" font-family="monospace" font-weight="bold">SRT ↔ WebVTT · ASS · LRC (+1500ms)</text>
        </svg>`,
      };

    case 'file-hash-compare-split':
      return {
        titleAr: 'مثال قبل / بعد: فحص البصمات والمقارنة الثنائية وتقسيم الملفات',
        titleEn: 'Before / After Example: Checksum Audit, Binary Diff & Chunk Split',
        captionAr: 'توليد SHA-256 وMD5 وCRC-32 دفعة واحدة، اكتشاف موضع أول بايت مختلف بين ملفين، أو تقسيم ودمج الملفات الكبيرة بأمان مع Manifest.',
        captionEn: 'Compute CRC-32/MD5/SHA-256, inspect byte-level diffs down to exact hex offset, or split and reassemble files with SHA-256 manifest verification.',
        beforeLabelAr: 'ملف كبير أو نسختان للفحص',
        beforeLabelEn: 'Target File / Two Binary Builds',
        afterLabelAr: 'تقرير SHA-256 وDiff وأجزاء Manifest',
        afterLabelEn: 'Checksums, Hex Diff & Verified Parts',
        beforeSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#09090B"/>
          <rect x="130" y="70" width="540" height="310" rx="16" fill="#18181B" stroke="#C209C1" stroke-width="2.5"/>
          <text x="400" y="160" text-anchor="middle" fill="#F5D0FE" font-size="28" font-family="monospace" font-weight="bold">archive_backup.bin (50 MB)</text>
          <text x="400" y="220" text-anchor="middle" fill="#C4B5FD" font-size="18" font-family="monospace">Compare File A vs File B · Verify SHA-256</text>
          <text x="400" y="275" text-anchor="middle" fill="#94A3B8" font-size="16" font-family="monospace">100% Local Browser Crypto &amp; Byte Engine</text>
        </svg>`,
        afterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
          <rect width="800" height="450" fill="#0F172A"/>
          <rect x="115" y="65" width="570" height="250" rx="14" fill="#1E293B" stroke="#10B981" stroke-width="2.5"/>
          <text x="155" y="120" fill="#34D399" font-size="18" font-family="monospace">SHA-256: 9f86d081884c7d659a2feaa0...</text>
          <text x="155" y="165" fill="#38BDF8" font-size="18" font-family="monospace">MD5: 098f6bcd4621d373cade4e832627b4f6</text>
          <text x="155" y="210" fill="#FBBF24" font-size="18" font-family="monospace">Binary Match: 99.98% · Diff @ 0x04A2</text>
          <text x="155" y="255" fill="#E2E8F0" font-size="18" font-family="monospace">Split: .part-001 .. .part-005 + manifest.json</text>
          <rect x="175" y="342" width="450" height="48" rx="12" fill="#059669"/>
          <text x="400" y="372" text-anchor="middle" fill="#FFFFFF" font-size="16" font-family="monospace" font-weight="bold">Verified Checksums · Diff · Split/Merge</text>
        </svg>`,
      };

    default:
      return null;
  }
}

export function ToolBeforeAfterShowcase({ tool }: ToolBeforeAfterShowcaseProps) {
  const { t } = useApp();
  const [percent, setPercent] = useState(50);
  const stageRef = useRef<HTMLDivElement>(null);

  const pair = useMemo(() => buildToolExamplePair(tool), [tool]);
  const uris = useMemo(() => {
    if (!pair) return null;
    return {
      before: encodeSvgDataUri(pair.beforeSvg),
      after: encodeSvgDataUri(pair.afterSvg),
    };
  }, [pair]);

  if (!pair || !uris) return null;

  const beforeLabel = t(pair.beforeLabelAr, pair.beforeLabelEn);
  const afterLabel = t(pair.afterLabelAr, pair.afterLabelEn);

  return (
    <section
      aria-labelledby="before-after-example-heading"
      className="mt-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent-text)]">
            {t('نموذج توضيحي تفاعلي قبل / بعد', 'Interactive Before & After Example')}
          </span>
          <h2 id="before-after-example-heading" className="mt-1 text-xl font-bold text-[var(--text-primary)]">
            {t(pair.titleAr, pair.titleEn)}
          </h2>
          <p className="mt-1.5 max-w-3xl text-sm text-[var(--text-secondary)]">
            {t(pair.captionAr, pair.captionEn)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPercent(50)}
          className="min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
        >
          {t('توسيط المقارنة (50%)', 'Center Split (50%)')}
        </button>
      </div>

      <div
        ref={stageRef}
        dir="ltr"
        className="relative mt-5 mx-auto aspect-[16/9] max-h-[360px] w-full max-w-3xl overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-contrast)]"
      >
        <img
          src={uris.after}
          alt={afterLabel}
          draggable={false}
          className="block h-full w-full object-cover select-none"
        />
        <img
          src={uris.before}
          alt={beforeLabel}
          draggable={false}
          style={{ clipPath: `inset(0 ${100 - percent}% 0 0)` }}
          className="pointer-events-none absolute inset-0 block h-full w-full object-cover select-none"
        />
        <CompareDividerOverlay
          containerRef={stageRef}
          percent={percent}
          onChange={setPercent}
          originalLabel={beforeLabel}
          editedLabel={afterLabel}
        />
      </div>
    </section>
  );
}
