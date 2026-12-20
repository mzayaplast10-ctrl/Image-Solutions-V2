import { PDFDocument } from 'pdf-lib';

export const FLYER_A4_WIDTH = 794;
export const FLYER_A4_HEIGHT = 1123;

export type FlyerPresetId = 'for-sale' | 'for-rent' | 'lost-found' | 'services' | 'wanted' | 'announcement';
export type FlyerStripDirection = 'up' | 'down';

export interface FlyerPresetMeta {
  id: FlyerPresetId;
  labelAr: string;
  labelEn: string;
  badgeAr: string;
  badgeEn: string;
  accentHex: string;
  softBgHex: string;
  sampleTitleAr: string;
  sampleTitleEn: string;
  samplePriceAr: string;
  samplePriceEn: string;
  sampleDetailsAr: string;
  sampleDetailsEn: string;
  sampleLocationAr: string;
  sampleLocationEn: string;
}

export const FLYER_PRESETS: FlyerPresetMeta[] = [
  {
    id: 'for-sale',
    labelAr: 'للبيع',
    labelEn: 'For Sale',
    badgeAr: 'للبيع بحالة ممتازة',
    badgeEn: 'FOR SALE',
    accentHex: '#B91C1C',
    softBgHex: '#FEF2F2',
    sampleTitleAr: 'دراجة هوائية رياضية شبه جديدة',
    sampleTitleEn: 'Mountain Bike — Like New Condition',
    samplePriceAr: '950 ر.س',
    samplePriceEn: '$250',
    sampleDetailsAr: 'استخدام خفيف لمدة 4 أشهر فقط.\nهيكل ألمنيوم خفيف مع 21 سرعة ومكابح قرصية.\nمع قفل أمان وحامل مطرة هدية.',
    sampleDetailsEn: 'Lightly used for 4 months only.\nAluminum frame, 21-speed gears & disc brakes.\nIncludes heavy-duty lock and bottle holder.',
    sampleLocationAr: 'الرياض — حي الياسمين',
    sampleLocationEn: 'Downtown — Oak Street',
  },
  {
    id: 'for-rent',
    labelAr: 'للإيجار',
    labelEn: 'For Rent',
    badgeAr: 'للإيجار المباشر',
    badgeEn: 'FOR RENT',
    accentHex: '#1D4ED8',
    softBgHex: '#EFF6FF',
    sampleTitleAr: 'شقة غرفتين وصالة مفروشة بالكامل',
    sampleTitleEn: 'Sunny 2-Bedroom Apartment',
    samplePriceAr: '3,200 / شهرياً',
    samplePriceEn: '$1,450 / mo',
    sampleDetailsAr: 'مكيفة بالكامل مع مطبخ مجهز وموقف خاص.\nقريبة من المدارس والخدمات ومحطة المترو.\nالتسليم فوري بعقد سنوي مرن.',
    sampleDetailsEn: 'Recently renovated with balcony & parking.\nWalking distance to transit and groceries.\nAvailable immediately — flexible lease.',
    sampleLocationAr: 'جدة — حي الشاطئ',
    sampleLocationEn: 'Westside — Maple Ave',
  },
  {
    id: 'lost-found',
    labelAr: 'مفقودات',
    labelEn: 'Lost & Found',
    badgeAr: 'مفقود — يرجى المساعدة',
    badgeEn: 'LOST — PLEASE HELP',
    accentHex: '#C2410C',
    softBgHex: '#FFF7ED',
    sampleTitleAr: 'مفقود: قطة أليفة بلون أبيض ورمادي',
    sampleTitleEn: 'Lost Cat — Gray & White',
    samplePriceAr: 'مكافأة مالية',
    samplePriceEn: 'Reward Offered',
    sampleDetailsAr: 'فُقدت يوم الخميس بالقرب من الحديقة العامة.\nترتدي طوقاً أزرق صغير وتحمل بطاقة اسم.\nيرجى التواصل فوراً عند مشاهدتها.',
    sampleDetailsEn: 'Last seen Thursday evening near Central Park.\nWearing a small blue collar with name tag.\nPlease call or text anytime if spotted.',
    sampleLocationAr: 'بالقرب من الحديقة المركزية',
    sampleLocationEn: 'Near Central Park Gate',
  },
  {
    id: 'services',
    labelAr: 'خدمات',
    labelEn: 'Services',
    badgeAr: 'خدمة متخصصة',
    badgeEn: 'LOCAL SERVICE',
    accentHex: '#0F766E',
    softBgHex: '#F0FDFA',
    sampleTitleAr: 'دروس تقوية في الرياضيات واللغة الإنجليزية',
    sampleTitleEn: 'Math & English Private Tutoring',
    samplePriceAr: 'حضوري أو عن بُعد',
    samplePriceEn: 'In-Person / Online',
    sampleDetailsAr: 'خبرة أكثر من 7 سنوات لجميع المراحل الدراسية.\nشرح مبسط وتدريب عملي على الاختبارات.\nأسعار مناسبة ومرونة في اختيار الأوقات.',
    sampleDetailsEn: '7+ years experience across all grade levels.\nClear concept review & exam preparation.\nFlexible evenings and weekend slots.',
    sampleLocationAr: 'تغطية جميع أحياء المدينة',
    sampleLocationEn: 'Serving All Neighborhoods',
  },
  {
    id: 'wanted',
    labelAr: 'مطلوب',
    labelEn: 'Wanted',
    badgeAr: 'مطلوب فوراً',
    badgeEn: 'WANTED / HIRING',
    accentHex: '#6D28D9',
    softBgHex: '#F5F3FF',
    sampleTitleAr: 'مطلوب مساعد إداري بدوام مرن',
    sampleTitleEn: 'Part-Time Studio Assistant Wanted',
    samplePriceAr: 'راتب مجزٍ',
    samplePriceEn: 'Competitive Pay',
    sampleDetailsAr: 'تنظيم المواعيد والرد على استفسارات العملاء.\nإجادة أساسيات الحاسب والتعامل اللبق.\nبيئة عمل مريحة وفرص للتطور.',
    sampleDetailsEn: 'Help manage orders and customer messages.\nFriendly attitude and basic computer skills.\nCalm workspace with growth potential.',
    sampleLocationAr: 'مركز الأعمال — الدور الثالث',
    sampleLocationEn: 'Midtown Business Center',
  },
  {
    id: 'announcement',
    labelAr: 'إعلان عام',
    labelEn: 'Notice',
    badgeAr: 'إعلان هام',
    badgeEn: 'COMMUNITY NOTICE',
    accentHex: '#0F172A',
    softBgHex: '#F8FAFC',
    sampleTitleAr: 'تخفيضات نهاية الموسم حتى 40%',
    sampleTitleEn: 'Weekend Yard & Craft Sale',
    samplePriceAr: 'الجمعة والسبت',
    samplePriceEn: 'Sat & Sun 9–4',
    sampleDetailsAr: 'قطع أثاث، كتب، إكسسوارات ومنتجات منزلية.\nالدخول مجاني وأسعار مخفضة للجميع.\nنرحب بكم طوال عطلة نهاية الأسبوع.',
    sampleDetailsEn: 'Furniture, books, plants & handmade crafts.\nCash and digital payments accepted.\nRain or shine — everyone is welcome!',
    sampleLocationAr: 'القاعة المجتمعية — المدخل الشرقي',
    sampleLocationEn: '124 Elm Street — East Lawn',
  },
];

export const FLYER_ACCENT_COLORS = [
  '#B91C1C',
  '#1D4ED8',
  '#0F766E',
  '#C2410C',
  '#6D28D9',
  '#0F172A',
  '#BE185D',
];

export interface TearOffFlyerState {
  lang: 'ar' | 'en';
  presetId: FlyerPresetId;
  badgeText: string;
  headline: string;
  priceTag: string;
  details: string;
  location: string;
  contactLabel: string;
  contactPhone: string;
  stripCount: number;
  stripDirection: FlyerStripDirection;
  showCutGuides: boolean;
  showScissorsIcons: boolean;
  accentColor: string;
  fontFamily: string;
  photoDataUrl: string | null;
  photoFit: 'cover' | 'contain';
}

export function getFlyerPreset(presetId: FlyerPresetId): FlyerPresetMeta {
  return FLYER_PRESETS.find((p) => p.id === presetId) ?? FLYER_PRESETS[0];
}

export function createDefaultFlyerState(lang: 'ar' | 'en' = 'ar'): TearOffFlyerState {
  const preset = FLYER_PRESETS[0];
  return {
    lang,
    presetId: preset.id,
    badgeText: lang === 'ar' ? preset.badgeAr : preset.badgeEn,
    headline: lang === 'ar' ? preset.sampleTitleAr : preset.sampleTitleEn,
    priceTag: lang === 'ar' ? preset.samplePriceAr : preset.samplePriceEn,
    details: lang === 'ar' ? preset.sampleDetailsAr : preset.sampleDetailsEn,
    location: lang === 'ar' ? preset.sampleLocationAr : preset.sampleLocationEn,
    contactLabel: lang === 'ar' ? 'أحمد — للتواصل' : 'Call / Text Alex',
    contactPhone: '050 123 4567',
    stripCount: 6,
    stripDirection: 'up',
    showCutGuides: true,
    showScissorsIcons: true,
    accentColor: preset.accentHex,
    fontFamily: lang === 'ar' ? '"Cairo", "IBM Plex Sans Arabic", sans-serif' : '"Inter", "Plus Jakarta Sans", sans-serif',
    photoDataUrl: null,
    photoFit: 'cover',
  };
}

export interface TearOffStripLayout {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

/**
 * Pure geometry calculator dividing the bottom strip band of an A4 page into equal tear-off tabs.
 */
export function computeTearOffStripLayouts(
  pageWidth: number,
  pageHeight: number,
  stripCount: number,
  marginX = 32,
  stripHeight = 250
): TearOffStripLayout[] {
  const count = Math.max(3, Math.min(12, Math.round(stripCount)));
  const usableWidth = Math.max(100, pageWidth - marginX * 2);
  const stripW = usableWidth / count;
  const topY = pageHeight - stripHeight;

  const strips: TearOffStripLayout[] = [];
  for (let i = 0; i < count; i++) {
    const x = marginX + i * stripW;
    strips.push({
      index: i,
      x,
      y: topY,
      width: stripW,
      height: stripHeight,
      centerX: x + stripW / 2,
      centerY: topY + stripHeight / 2,
    });
  }
  return strips;
}

/**
 * Wraps text into multiple lines matching maxWidth inside a 2D canvas context.
 */
export function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 6
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
        if (lines.length >= maxLines) return lines.slice(0, maxLines);
      }
    }
    if (current) {
      lines.push(current);
      if (lines.length >= maxLines) return lines.slice(0, maxLines);
    }
  }

  return lines.slice(0, maxLines);
}

/**
 * Draws the complete A4 printable tear-off flyer onto a target 2D context (logical 794x1123).
 */
export function renderTearOffFlyerToContext(
  ctx: CanvasRenderingContext2D,
  state: TearOffFlyerState,
  photoImg: HTMLImageElement | null,
  width = FLYER_A4_WIDTH,
  height = FLYER_A4_HEIGHT
): void {
  const isRtl = state.lang === 'ar';
  const preset = getFlyerPreset(state.presetId);
  const stripHeight = 262;
  const bodyBottomY = height - stripHeight;
  const padX = 44;
  const contentW = width - padX * 2;

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Clean printable white sheet
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative top border frame
  ctx.strokeStyle = state.accentColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, width - 36, bodyBottomY - 30);

  // Top Header Ribbon
  const ribbonH = 92;
  ctx.fillStyle = state.accentColor;
  ctx.fillRect(18, 18, width - 36, ribbonH);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 40px ${state.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.fillText(state.badgeText.trim() || (isRtl ? preset.badgeAr : preset.badgeEn), width / 2, 18 + ribbonH / 2);

  // Headline
  let cursorY = 148;
  ctx.fillStyle = '#0F172A';
  ctx.font = `800 46px ${state.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.direction = isRtl ? 'rtl' : 'ltr';

  const headlineLines = wrapCanvasLines(ctx, state.headline.trim() || (isRtl ? preset.sampleTitleAr : preset.sampleTitleEn), contentW - 12, 2);
  for (const line of headlineLines) {
    ctx.fillText(line, width / 2, cursorY);
    cursorY += 58;
  }

  // Price / Highlight Pill
  if (state.priceTag.trim()) {
    cursorY += 10;
    ctx.font = `800 30px ${state.fontFamily}`;
    const pillText = state.priceTag.trim();
    const pillW = Math.min(contentW - 40, Math.max(220, ctx.measureText(pillText).width + 64));
    const pillH = 54;
    const pillX = (width - pillW) / 2;
    ctx.fillStyle = preset.softBgHex;
    ctx.beginPath();
    ctx.roundRect(pillX, cursorY, pillW, pillH, 27);
    ctx.fill();
    ctx.strokeStyle = state.accentColor;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = state.accentColor;
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, width / 2, cursorY + pillH / 2 + 1);
    cursorY += pillH + 22;
  } else {
    cursorY += 14;
  }

  // Photo Frame Area
  const photoBoxH = 310;
  const photoBoxX = padX + 12;
  const photoBoxW = contentW - 24;
  const photoBoxY = cursorY;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(photoBoxX, photoBoxY, photoBoxW, photoBoxH, 16);
  ctx.clip();

  if (photoImg && photoImg.naturalWidth > 0) {
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(photoBoxX, photoBoxY, photoBoxW, photoBoxH);
    const imgRatio = photoImg.naturalWidth / photoImg.naturalHeight;
    const boxRatio = photoBoxW / photoBoxH;

    let drawW = photoBoxW;
    let drawH = photoBoxH;
    let drawX = photoBoxX;
    let drawY = photoBoxY;

    if (state.photoFit === 'cover') {
      if (imgRatio > boxRatio) {
        drawW = photoBoxH * imgRatio;
        drawX = photoBoxX - (drawW - photoBoxW) / 2;
      } else {
        drawH = photoBoxW / imgRatio;
        drawY = photoBoxY - (drawH - photoBoxH) / 2;
      }
    } else {
      if (imgRatio > boxRatio) {
        drawH = photoBoxW / imgRatio;
        drawY = photoBoxY + (photoBoxH - drawH) / 2;
      } else {
        drawW = photoBoxH * imgRatio;
        drawX = photoBoxX + (photoBoxW - drawW) / 2;
      }
    }
    ctx.drawImage(photoImg, drawX, drawY, drawW, drawH);
  } else {
    // Elegant minimalist placeholder backdrop when no image uploaded
    ctx.fillStyle = preset.softBgHex;
    ctx.fillRect(photoBoxX, photoBoxY, photoBoxW, photoBoxH);
    ctx.strokeStyle = `${state.accentColor}44`;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.strokeRect(photoBoxX + 16, photoBoxY + 16, photoBoxW - 32, photoBoxH - 32);
    ctx.setLineDash([]);

    ctx.fillStyle = `${state.accentColor}CC`;
    ctx.font = `700 24px ${state.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isRtl ? 'أضف صورة الإعلان هنا (اختياري)' : 'Upload Your Flyer Photo (Optional)',
      width / 2,
      photoBoxY + photoBoxH / 2
    );
  }
  ctx.restore();

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(photoBoxX, photoBoxY, photoBoxW, photoBoxH, 16);
  ctx.stroke();

  cursorY = photoBoxY + photoBoxH + 22;

  // Details Block
  const detailLinesMax = state.location.trim() ? 4 : 5;
  ctx.fillStyle = '#1E293B';
  ctx.font = `600 23px ${state.fontFamily}`;
  ctx.textAlign = isRtl ? 'right' : 'left';
  ctx.textBaseline = 'top';
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  const detailsX = isRtl ? width - padX - 18 : padX + 18;
  const detailLines = wrapCanvasLines(ctx, state.details, contentW - 36, detailLinesMax);

  for (const line of detailLines) {
    ctx.fillText(`• ${line}`, detailsX, cursorY);
    cursorY += 35;
  }

  // Location / Area Footer Bar inside main poster area
  if (state.location.trim()) {
    const locY = bodyBottomY - 68;
    ctx.fillStyle = '#F1F5F9';
    ctx.beginPath();
    ctx.roundRect(padX + 12, locY, contentW - 24, 46, 10);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.font = `700 22px ${state.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.fillText(
      `${isRtl ? 'الموقع:' : 'Location:'} ${state.location.trim()}`,
      width / 2,
      locY + 23
    );
  }

  // Horizontal Tear / Cut Line separating main flyer from bottom strips
  const strips = computeTearOffStripLayouts(width, height, state.stripCount, 24, stripHeight - 8);
  const cutY = bodyBottomY + 8;

  if (state.showCutGuides) {
    ctx.save();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.moveTo(18, cutY);
    ctx.lineTo(width - 18, cutY);
    ctx.stroke();
    ctx.restore();
  }

  // Draw bottom vertical tear-off contact strips
  for (let i = 0; i < strips.length; i++) {
    const s = strips[i];

    // Subtle alternating shading so tabs read clearly when printed
    ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
    ctx.fillRect(s.x, cutY + 1, s.width, height - cutY - 18);

    // Top accent bar on each strip
    ctx.fillStyle = state.accentColor;
    ctx.fillRect(s.x + 2, cutY + 6, s.width - 4, 6);

    // Scissors symbol at top of cut boundary
    if (state.showScissorsIcons && i > 0) {
      ctx.save();
      ctx.fillStyle = '#475569';
      ctx.font = '600 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✂', s.x, cutY);
      ctx.restore();
    }

    // Vertical dashed cut line between strips
    if (state.showCutGuides) {
      ctx.save();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(s.x, cutY + 4);
      ctx.lineTo(s.x, height - 18);
      ctx.stroke();
      if (i === strips.length - 1) {
        ctx.beginPath();
        ctx.moveTo(s.x + s.width, cutY + 4);
        ctx.lineTo(s.x + s.width, height - 18);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Rotated Name + Phone Number inside the strip
    const angle = state.stripDirection === 'up' ? -Math.PI / 2 : Math.PI / 2;
    const stripCenterY = cutY + 18 + (height - cutY - 36) / 2;
    const maxTextSpan = height - cutY - 52;

    ctx.save();
    ctx.translate(s.centerX, stripCenterY);
    ctx.rotate(angle);

    // Contact phone (primary bold line)
    ctx.fillStyle = '#0F172A';
    ctx.font = `800 22px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'ltr';
    ctx.fillText(state.contactPhone.trim() || '050 123 4567', 0, -10, maxTextSpan);

    // Short contact name / label underneath
    if (state.contactLabel.trim()) {
      ctx.fillStyle = state.accentColor;
      ctx.font = `700 15px ${state.fontFamily}`;
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      ctx.fillText(state.contactLabel.trim(), 0, 14, maxTextSpan);
    }

    ctx.restore();
  }

  // Subtle bottom border close
  if (state.showCutGuides) {
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(24, height - 18);
    ctx.lineTo(width - 24, height - 18);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Exports a crisp 2x DPI PNG blob of the A4 flyer.
 */
export async function exportFlyerPngBlob(
  state: TearOffFlyerState,
  photoImg: HTMLImageElement | null,
  scale = 2
): Promise<{ blob: Blob; width: number; height: number } | null> {
  const canvas = document.createElement('canvas');
  canvas.width = FLYER_A4_WIDTH * scale;
  canvas.height = FLYER_A4_HEIGHT * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.scale(scale, scale);
  renderTearOffFlyerToContext(ctx, state, photoImg, FLYER_A4_WIDTH, FLYER_A4_HEIGHT);
  ctx.restore();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return null;
  return { blob, width: canvas.width, height: canvas.height };
}

/**
 * Wraps the high-DPI flyer PNG into a true A4 (595.28 x 841.89 pt) printable PDF using pdf-lib.
 */
export async function buildFlyerPdfBytes(pngBytes: Uint8Array): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const image = await pdfDoc.embedPng(pngBytes);
  page.drawImage(image, {
    x: 0,
    y: 0,
    width: 595.28,
    height: 841.89,
  });
  return pdfDoc.save();
}
