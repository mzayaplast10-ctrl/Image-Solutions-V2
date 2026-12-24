import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { escapeHtml } from './invoiceQuoteEngine.ts';

export type CvLang = 'ar' | 'en';
export type CvTemplateId = 'classic' | 'modern' | 'executive';

export interface CvResumeStyleOptions {
  template: CvTemplateId;
  accentColor: string;
}

export const CV_ACCENT_PRESETS: Array<{ id: string; hex: string; labelAr: string; labelEn: string }> = [
  { id: 'slate', hex: '#0f172a', labelAr: 'كلاسيكي داكن', labelEn: 'Classic Slate' },
  { id: 'navy', hex: '#1e3a8a', labelAr: 'أزرق رسمي', labelEn: 'Executive Navy' },
  { id: 'teal', hex: '#0f766e', labelAr: 'تركواز هادئ', labelEn: 'Modern Teal' },
  { id: 'emerald', hex: '#047857', labelAr: 'زمردي', labelEn: 'Emerald' },
  { id: 'violet', hex: '#6d28d9', labelAr: 'بنفسجي', labelEn: 'Royal Violet' },
  { id: 'charcoal', hex: '#374151', labelAr: 'رمادي فحمي', labelEn: 'Charcoal' },
];

export interface CvExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  highlights: string;
}

export interface CvEducationItem {
  id: string;
  degree: string;
  institution: string;
  year: string;
  gpa: string;
}

export interface CvResumeData {
  lang: CvLang;
  fullName: string;
  jobTitle: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  summary: string;
  experiences: CvExperienceItem[];
  educations: CvEducationItem[];
  skills: string;
  languages: string;
  certifications: string;
}

export interface AtsCheckResult {
  score: number;
  passed: string[];
  tips: string[];
}

export function createDefaultCv(lang: CvLang = 'ar'): CvResumeData {
  if (lang === 'en') {
    return {
      lang: 'en',
      fullName: 'Omar Hassan',
      jobTitle: 'Senior Product Manager',
      email: 'omar.hassan@example.com',
      phone: '+1 555 482 1920',
      location: 'Dubai, UAE',
      website: 'linkedin.com/in/omar-hassan',
      summary:
        'Results-driven Product Manager with 7+ years leading SaaS web and mobile platforms. Increased user retention by 28% and accelerated quarterly delivery through data-backed prioritization and cross-functional agile teams.',
      experiences: [
        {
          id: 'exp-1',
          role: 'Senior Product Manager',
          company: 'Crescent Cloud Technologies',
          location: 'Dubai, UAE',
          startDate: '2022-03',
          endDate: 'Present',
          highlights:
            '- Owned product roadmap for B2B billing platform serving 14,000+ businesses.\n- Improved onboarding completion rate from 54% to 81% within 2 quarters.\n- Collaborated with engineering and design across 3 squads to launch automated invoicing.',
        },
        {
          id: 'exp-2',
          role: 'Product Manager',
          company: 'Atlas Commerce',
          location: 'Cairo, Egypt',
          startDate: '2019-06',
          endDate: '2022-02',
          highlights:
            '- Led checkout redesign that boosted mobile conversion by 19%.\n- Defined KPI dashboards and ran weekly A/B experiments across 250k monthly users.',
        },
      ],
      educations: [
        {
          id: 'edu-1',
          degree: 'B.Sc. in Computer Engineering',
          institution: 'Cairo University',
          year: '2018',
          gpa: '3.7 / 4.0',
        },
      ],
      skills: 'Product Strategy, Agile & Scrum, SQL, User Research, A/B Testing, Roadmapping, Jira, Figma',
      languages: 'Arabic (Native), English (Fluent)',
      certifications: 'CSPO – Certified Scrum Product Owner (2023)',
    };
  }

  return {
    lang: 'ar',
    fullName: 'عمر حسن',
    jobTitle: 'مدير منتجات رقمية أول',
    email: 'omar.hassan@example.com',
    phone: '+971 50 482 1920',
    location: 'دبي، الإمارات العربية المتحدة',
    website: 'linkedin.com/in/omar-hassan',
    summary:
      'مدير منتجات رقمية بخبرة تتجاوز 7 سنوات في بناء وتطوير منصات SaaS وتطبيقات الويب والجوال. أسهمت في رفع معدل الاحتفاظ بالعملاء بنسبة 28% وتسريع إطلاق المزايا عبر فرق متعددة التخصصات.',
    experiences: [
      {
        id: 'exp-1',
        role: 'مدير منتجات رقمية أول',
        company: 'شركة الهلال للتقنيات السحابية',
        location: 'دبي، الإمارات',
        startDate: '2022-03',
        endDate: 'حتى الآن',
        highlights:
          '- إدارة خارطة طريق منصة الفوترة للشركات التي تخدم أكثر من 14,000 عميل.\n- رفع نسبة إتمام التسجيل للمستخدمين الجدد من 54% إلى 81% خلال ربعين.\n- قيادة إطلاق ميزة الفواتير الآلية بالتعاون مع فرق الهندسة والتصميم.',
      },
      {
        id: 'exp-2',
        role: 'مدير منتج',
        company: 'أطلس للتجارة الإلكترونية',
        location: 'القاهرة، مصر',
        startDate: '2019-06',
        endDate: '2022-02',
        highlights:
          '- إعادة تصميم صفحة الدفع مما زاد معدل التحويل عبر الجوال بنسبة 19%.\n- إعداد لوحات متابعة الأداء وإجراء اختبارات A/B أسبوعية لأكثر من 250 ألف مستخدم شهريًا.',
      },
    ],
    educations: [
      {
        id: 'edu-1',
        degree: 'بكالوريوس هندسة الحاسوب',
        institution: 'جامعة القاهرة',
        year: '2018',
        gpa: '3.7 / 4.0',
      },
    ],
    skills: 'استراتيجية المنتج، Agile و Scrum، SQL، أبحاث المستخدمين، اختبارات A/B، إدارة خارطة الطريق، Jira، Figma',
    languages: 'العربية (اللغة الأم)، الإنجليزية (بطلاقة)',
    certifications: 'شهادة CSPO – مالك منتج سكروم معتمد (2023)',
  };
}

export function splitSkillsList(skillsRaw: string): string[] {
  return skillsRaw
    .split(/[,،;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function evaluateAtsReadiness(cv: CvResumeData): AtsCheckResult {
  const isAr = cv.lang === 'ar';
  let score = 0;
  const passed: string[] = [];
  const tips: string[] = [];

  if (cv.fullName.trim().length >= 3 && cv.jobTitle.trim().length >= 3) {
    score += 15;
    passed.push(isAr ? 'الاسم والمسمى الوظيفي واضحان' : 'Name and job title present');
  } else {
    tips.push(isAr ? 'أضف الاسم الكامل والمسمى الوظيفي المستهدف.' : 'Add full name and target job title.');
  }

  if (cv.email.includes('@') && cv.phone.trim().length >= 7) {
    score += 15;
    passed.push(isAr ? 'بيانات التواصل مكتملة' : 'Contact details complete');
  } else {
    tips.push(isAr ? 'تأكد من إدخال بريد إلكتروني ورقم هاتف صحيحين.' : 'Include a valid email and phone number.');
  }

  if (cv.summary.trim().length >= 60) {
    score += 15;
    passed.push(isAr ? 'ملخص مهني متكامل' : 'Strong professional summary');
  } else {
    tips.push(isAr ? 'اكتب ملخصًا مهنيًا من جملتين إلى ثلاث جمل (60+ حرفًا).' : 'Write a 2–3 sentence summary (60+ chars).');
  }

  const validExps = cv.experiences.filter((e) => e.role.trim() && e.company.trim());
  if (validExps.length >= 1) {
    score += 25;
    passed.push(isAr ? `${validExps.length} خبرة عملية مضافة` : `${validExps.length} work experience entry(s)`);
    const hasMetrics = validExps.some((e) => /\d+[%+]?/.test(e.highlights));
    if (hasMetrics) {
      score += 10;
      passed.push(isAr ? 'إنجازات مدعومة بأرقام وإحصائيات' : 'Quantified achievements included');
    } else {
      tips.push(isAr ? 'أضف أرقامًا أو نسب إنجاز داخل الخبرات العملية.' : 'Add measurable numbers or percentages in experience.');
    }
  } else {
    tips.push(isAr ? 'أضف خبرة عملية واحدة على الأقل.' : 'Add at least one work experience entry.');
  }

  const validEdus = cv.educations.filter((e) => e.degree.trim() && e.institution.trim());
  if (validEdus.length >= 1) {
    score += 10;
    passed.push(isAr ? 'المؤهل التعليمي مضاف' : 'Education section complete');
  } else {
    tips.push(isAr ? 'أضف المؤهل التعليمي واسم الجامعة أو المعهد.' : 'Add your degree and institution.');
  }

  const skillCount = splitSkillsList(cv.skills).length;
  if (skillCount >= 4) {
    score += 10;
    passed.push(isAr ? `${skillCount} مهارات مفتاحية جاهزة لـ ATS` : `${skillCount} ATS keywords in skills`);
  } else {
    tips.push(isAr ? 'أضف 4 مهارات أو أكثر مفصولة بفاصلة.' : 'Add at least 4 comma-separated skills.');
  }

  return { score: Math.min(100, score), passed, tips };
}

function parseBullets(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-•*▪]\s*/, '').trim())
    .filter(Boolean);
}

export function buildCvPrintableHtml(
  cv: CvResumeData,
  style: CvResumeStyleOptions = { template: 'classic', accentColor: '#0f172a' }
): string {
  const isAr = cv.lang === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const skills = splitSkillsList(cv.skills);
  const accent = /^#[0-9a-fA-F]{6}$/.test(style.accentColor) ? style.accentColor : '#0f172a';
  const tpl = style.template;

  const contactParts = [cv.email, cv.phone, cv.location, cv.website]
    .map((x) => x.trim())
    .filter(Boolean)
    .map((item) => `<span>${escapeHtml(item)}</span>`)
    .join('<span style="color:#94a3b8;margin:0 6px;">|</span>');

  const expHtml = cv.experiences
    .filter((e) => e.role.trim() || e.company.trim())
    .map((exp) => {
      const bullets = parseBullets(exp.highlights);
      return `
      <div class="item">
        <div class="item-head">
          <div><strong>${escapeHtml(exp.role)}</strong> — ${escapeHtml(exp.company)}${exp.location ? `, ${escapeHtml(exp.location)}` : ''}</div>
          <div class="date">${escapeHtml(exp.startDate)} – ${escapeHtml(exp.endDate)}</div>
        </div>
        ${bullets.length > 0 ? `<ul>${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}
      </div>`;
    })
    .join('\n');

  const eduHtml = cv.educations
    .filter((e) => e.degree.trim() || e.institution.trim())
    .map(
      (edu) => `
      <div class="item">
        <div class="item-head">
          <div><strong>${escapeHtml(edu.degree)}</strong> — ${escapeHtml(edu.institution)}</div>
          <div class="date">${escapeHtml(edu.year)}${edu.gpa ? ` · ${isAr ? 'المعدل:' : 'GPA:'} ${escapeHtml(edu.gpa)}` : ''}</div>
        </div>
      </div>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="${cv.lang}" dir="${dir}">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(cv.fullName)} - ${isAr ? 'السيرة الذاتية' : 'Resume'}</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 0;
    font-family: 'Cairo', 'Tajawal', 'Inter', Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    line-height: 1.48;
  }
  .cv { max-width: 790px; margin: 0 auto; padding: ${tpl === 'executive' ? '14px 18px' : '18px 22px'}; }
  header {
    border-bottom: ${tpl === 'modern' ? `3px solid ${accent}` : tpl === 'executive' ? `2px solid ${accent}` : '2px solid #0f172a'};
    ${tpl === 'modern' ? `background: #f8fafc; padding: 14px 16px; border-radius: 6px; border-bottom: 3px solid ${accent};` : 'padding-bottom: 12px;'}
    margin-bottom: ${tpl === 'executive' ? '12px' : '16px'};
    ${tpl === 'executive' ? 'text-align: center;' : ''}
  }
  h1 { margin: 0; font-size: ${tpl === 'executive' ? '24px' : '26px'}; font-weight: 800; color: ${tpl === 'classic' ? '#0f172a' : accent}; }
  .subtitle { margin-top: 2px; font-size: 14.5px; font-weight: 600; color: #475569; }
  .contact { margin-top: 8px; font-size: 12px; color: #334155; display: flex; flex-wrap: wrap; align-items: center; ${tpl === 'executive' ? 'justify-content: center;' : ''} }
  section { margin-top: ${tpl === 'executive' ? '12px' : '16px'}; }
  h2 {
    margin: 0 0 8px 0;
    font-size: 13px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: ${isAr ? '0' : '0.05em'};
    color: ${tpl === 'classic' ? '#0f172a' : accent};
    border-bottom: 1.5px solid ${tpl === 'modern' ? accent : '#cbd5e1'};
    padding-bottom: 4px;
  }
  p { margin: 0; font-size: ${tpl === 'executive' ? '12.2px' : '13px'}; color: #1e293b; }
  .item { margin-bottom: ${tpl === 'executive' ? '9px' : '12px'}; }
  .item-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; font-size: ${tpl === 'executive' ? '12.4px' : '13px'}; }
  .date { font-size: 11.8px; color: #475569; white-space: nowrap; }
  ul { margin: 4px 0 0 0; padding-${isAr ? 'right' : 'left'}: 18px; font-size: ${tpl === 'executive' ? '12px' : '12.5px'}; color: #1e293b; }
  li { margin-bottom: 2.5px; }
</style>
</head>
<body>
  <div class="cv">
    <header>
      <h1>${escapeHtml(cv.fullName)}</h1>
      <div class="subtitle">${escapeHtml(cv.jobTitle)}</div>
      <div class="contact">${contactParts}</div>
    </header>

    ${cv.summary.trim() ? `<section><h2>${isAr ? 'الملخص المهني' : 'Professional Summary'}</h2><p>${escapeHtml(cv.summary)}</p></section>` : ''}
    ${expHtml ? `<section><h2>${isAr ? 'الخبرات العملية' : 'Work Experience'}</h2>${expHtml}</section>` : ''}
    ${eduHtml ? `<section><h2>${isAr ? 'التعليم' : 'Education'}</h2>${eduHtml}</section>` : ''}
    ${skills.length > 0 ? `<section><h2>${isAr ? 'المهارات' : 'Skills'}</h2><p>${escapeHtml(skills.join(' · '))}</p></section>` : ''}
    ${cv.languages.trim() ? `<section><h2>${isAr ? 'اللغات' : 'Languages'}</h2><p>${escapeHtml(cv.languages)}</p></section>` : ''}
    ${cv.certifications.trim() ? `<section><h2>${isAr ? 'الشهادات المهنية' : 'Certifications'}</h2><p>${escapeHtml(cv.certifications)}</p></section>` : ''}
  </div>
</body>
</html>`;
}

function wrapTextToLines(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ` ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates a pure vector, 100% ATS-selectable A4 PDF directly with pdf-lib
 * for Latin/English resumes (throws if text contains non-WinAnsi glyphs such as Arabic).
 */
export async function buildEnglishAtsPdfBytes(cv: CvResumeData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 46;
  const usableWidth = pageWidth - margin * 2;
  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  const sanitizeLatin = (s: string) => s.replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ');

  page.drawText(sanitizeLatin(cv.fullName || 'Resume'), {
    x: margin,
    y,
    size: 20,
    font: fontBold,
    color: rgb(0.06, 0.09, 0.16),
  });
  y -= 18;
  page.drawText(sanitizeLatin(cv.jobTitle), {
    x: margin,
    y,
    size: 12,
    font,
    color: rgb(0.28, 0.33, 0.41),
  });
  y -= 16;

  const contact = [cv.email, cv.phone, cv.location, cv.website].filter(Boolean).join('  |  ');
  page.drawText(sanitizeLatin(contact), {
    x: margin,
    y,
    size: 9.5,
    font,
    color: rgb(0.2, 0.25, 0.33),
  });
  y -= 12;

  page.drawLine({
    start: { x: margin, y },
    end: { x: margin + usableWidth, y },
    thickness: 1.5,
    color: rgb(0.06, 0.09, 0.16),
  });
  y -= 18;

  const drawSectionHeading = (title: string) => {
    ensureSpace(34);
    page.drawText(title.toUpperCase(), {
      x: margin,
      y,
      size: 10.5,
      font: fontBold,
      color: rgb(0.06, 0.09, 0.16),
    });
    y -= 5;
    page.drawLine({
      start: { x: margin, y },
      end: { x: margin + usableWidth, y },
      thickness: 0.7,
      color: rgb(0.75, 0.8, 0.86),
    });
    y -= 14;
  };

  if (cv.summary.trim()) {
    drawSectionHeading('Professional Summary');
    for (const line of wrapTextToLines(sanitizeLatin(cv.summary), 95)) {
      ensureSpace(14);
      page.drawText(line, { x: margin, y, size: 9.8, font, color: rgb(0.12, 0.16, 0.23) });
      y -= 13.5;
    }
    y -= 8;
  }

  const validExps = cv.experiences.filter((e) => e.role.trim() || e.company.trim());
  if (validExps.length > 0) {
    drawSectionHeading('Work Experience');
    for (const exp of validExps) {
      ensureSpace(28);
      const heading = sanitizeLatin(`${exp.role} - ${exp.company}${exp.location ? `, ${exp.location}` : ''}`);
      page.drawText(heading, { x: margin, y, size: 10.2, font: fontBold, color: rgb(0.06, 0.09, 0.16) });
      const dateStr = sanitizeLatin(`${exp.startDate} - ${exp.endDate}`);
      const dateW = font.widthOfTextAtSize(dateStr, 9);
      page.drawText(dateStr, {
        x: margin + usableWidth - dateW,
        y,
        size: 9,
        font,
        color: rgb(0.35, 0.4, 0.48),
      });
      y -= 14;
      for (const bullet of parseBullets(exp.highlights)) {
        const lines = wrapTextToLines(sanitizeLatin(bullet), 90);
        lines.forEach((line, idx) => {
          ensureSpace(13);
          page.drawText(idx === 0 ? `- ${line}` : `  ${line}`, {
            x: margin + 8,
            y,
            size: 9.5,
            font,
            color: rgb(0.12, 0.16, 0.23),
          });
          y -= 12.8;
        });
      }
      y -= 6;
    }
  }

  const validEdus = cv.educations.filter((e) => e.degree.trim() || e.institution.trim());
  if (validEdus.length > 0) {
    drawSectionHeading('Education');
    for (const edu of validEdus) {
      ensureSpace(18);
      page.drawText(sanitizeLatin(`${edu.degree} - ${edu.institution}`), {
        x: margin,
        y,
        size: 10,
        font: fontBold,
        color: rgb(0.06, 0.09, 0.16),
      });
      const tail = sanitizeLatin(`${edu.year}${edu.gpa ? ` | GPA: ${edu.gpa}` : ''}`);
      const tailW = font.widthOfTextAtSize(tail, 9);
      page.drawText(tail, { x: margin + usableWidth - tailW, y, size: 9, font, color: rgb(0.35, 0.4, 0.48) });
      y -= 16;
    }
    y -= 4;
  }

  const skills = splitSkillsList(cv.skills);
  if (skills.length > 0) {
    drawSectionHeading('Skills');
    for (const line of wrapTextToLines(sanitizeLatin(skills.join(', ')), 95)) {
      ensureSpace(13);
      page.drawText(line, { x: margin, y, size: 9.6, font, color: rgb(0.12, 0.16, 0.23) });
      y -= 13;
    }
    y -= 6;
  }

  if (cv.languages.trim()) {
    drawSectionHeading('Languages');
    page.drawText(sanitizeLatin(cv.languages), { x: margin, y, size: 9.6, font, color: rgb(0.12, 0.16, 0.23) });
    y -= 18;
  }

  if (cv.certifications.trim()) {
    drawSectionHeading('Certifications');
    for (const line of wrapTextToLines(sanitizeLatin(cv.certifications), 95)) {
      ensureSpace(13);
      page.drawText(line, { x: margin, y, size: 9.6, font, color: rgb(0.12, 0.16, 0.23) });
      y -= 13;
    }
  }

  return doc.save();
}

/**
 * Triggers a native browser print / "Save as PDF" dialog inside a hidden sandboxed iframe
 * (never calls window.open), preserving 100% vector selectable Arabic & English text.
 */
export function printHtmlViaHiddenIframe(html: string): void {
  if (typeof document === 'undefined') return;
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const frameWindow = iframe.contentWindow;
  const frameDoc = frameWindow?.document;
  if (!frameWindow || !frameDoc) {
    iframe.remove();
    return;
  }

  frameDoc.open();
  frameDoc.write(html);
  frameDoc.close();

  const cleanup = () => {
    window.setTimeout(() => {
      iframe.remove();
    }, 800);
  };

  window.setTimeout(() => {
    try {
      frameWindow.focus();
      frameWindow.print();
    } finally {
      cleanup();
    }
  }, 250);
}
