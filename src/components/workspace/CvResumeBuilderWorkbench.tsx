import { useMemo, useState } from 'react';
import { CheckCircle2, FileDown, Info, Plus, Printer, RotateCcw, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  CV_ACCENT_PRESETS,
  buildCvPrintableHtml,
  buildEnglishAtsPdfBytes,
  createDefaultCv,
  evaluateAtsReadiness,
  printHtmlViaHiddenIframe,
  splitSkillsList,
  type CvEducationItem,
  type CvExperienceItem,
  type CvLang,
  type CvResumeData,
  type CvTemplateId,
} from '../../lib/cvResumeEngine.ts';

export function CvResumeBuilderWorkbench() {
  const { lang, t } = useApp();
  const [cv, setCv] = useState<CvResumeData>(() => createDefaultCv(lang === 'ar' ? 'ar' : 'en'));
  const [template, setTemplate] = useState<CvTemplateId>('modern');
  const [accentColor, setAccentColor] = useState<string>('#1e3a8a');
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isCvAr = cv.lang === 'ar';
  const effectiveAccent = template === 'classic' ? '#0f172a' : accentColor;
  const ats = useMemo(() => evaluateAtsReadiness(cv), [cv]);
  const skills = useMemo(() => splitSkillsList(cv.skills), [cv.skills]);

  const updateExp = (id: string, patch: Partial<CvExperienceItem>) => {
    setCv((prev) => ({
      ...prev,
      experiences: prev.experiences.map((exp) => (exp.id === id ? { ...exp, ...patch } : exp)),
    }));
  };

  const addExp = () => {
    setCv((prev) => ({
      ...prev,
      experiences: [
        ...prev.experiences,
        {
          id: `exp-${Date.now()}`,
          role: '',
          company: '',
          location: '',
          startDate: '',
          endDate: prev.lang === 'ar' ? 'حتى الآن' : 'Present',
          highlights: '',
        },
      ],
    }));
  };

  const removeExp = (id: string) => {
    setCv((prev) => ({
      ...prev,
      experiences: prev.experiences.filter((e) => e.id !== id),
    }));
  };

  const updateEdu = (id: string, patch: Partial<CvEducationItem>) => {
    setCv((prev) => ({
      ...prev,
      educations: prev.educations.map((edu) => (edu.id === id ? { ...edu, ...patch } : edu)),
    }));
  };

  const addEdu = () => {
    setCv((prev) => ({
      ...prev,
      educations: [
        ...prev.educations,
        { id: `edu-${Date.now()}`, degree: '', institution: '', year: '', gpa: '' },
      ],
    }));
  };

  const removeEdu = (id: string) => {
    setCv((prev) => ({
      ...prev,
      educations: prev.educations.filter((e) => e.id !== id),
    }));
  };

  const hasArabicContent = useMemo(
    () =>
      /[\u0600-\u06FF]/.test(
        [
          cv.fullName,
          cv.jobTitle,
          cv.summary,
          cv.skills,
          cv.languages,
          cv.certifications,
          ...cv.experiences.map((e) => `${e.role} ${e.company} ${e.highlights}`),
          ...cv.educations.map((e) => `${e.degree} ${e.institution}`),
        ].join(' ')
      ),
    [cv]
  );

  const handleDirectPdfDownload = async () => {
    if (hasArabicContent) {
      printHtmlViaHiddenIframe(buildCvPrintableHtml(cv, { template, accentColor: effectiveAccent }));
      setNotice(
        t(
          'لضمان نص عربي متصل وقابل للنسخ والبحث لدى أنظمة ATS، تم فتح نافذة الطباعة: اختر "حفظ بتنسيق PDF / Save as PDF".',
          'For connected, selectable Arabic ATS text, the print dialog opened: choose "Save as PDF".'
        )
      );
      return;
    }

    setBusy(true);
    setNotice(null);
    try {
      const pdfBytes = await buildEnglishAtsPdfBytes(cv);
      const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeName = (cv.fullName.trim() || 'resume').replace(/[^\w-]+/g, '_');
      a.download = `${safeName}_ATS_Resume.pdf`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(t('تم تنزيل ملف السيرة الذاتية PDF المتوافق مع ATS مباشرة.', 'Downloaded vector ATS-friendly PDF resume.'));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : t('تعذر إنشاء ملف PDF.', 'Failed to generate PDF.'));
    } finally {
      setBusy(false);
    }
  };

  const handlePrintSavePdf = () => {
    printHtmlViaHiddenIframe(buildCvPrintableHtml(cv, { template, accentColor: effectiveAccent }));
    setNotice(
      t(
        'اختر "حفظ بتنسيق PDF / Save as PDF" داخل نافذة الطباعة للحصول على نسخة A4 متجهية نظيفة.',
        'Select "Save as PDF" in the print dialog for a crisp vector A4 resume.'
      )
    );
  };

  const switchLang = (nextLang: CvLang) => {
    setCv((prev) => ({ ...prev, lang: nextLang }));
  };

  return (
    <div className="space-y-6">
      {/* Sticky Top Toolbar */}
      <div className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-4 shadow-sm backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => switchLang('ar')}
            className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-bold ${
              cv.lang === 'ar'
                ? 'brand-gradient text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
            }`}
          >
            {t('سيرة عربية (RTL)', 'Arabic CV (RTL)')}
          </button>
          <button
            type="button"
            onClick={() => switchLang('en')}
            className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-bold ${
              cv.lang === 'en'
                ? 'brand-gradient text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
            }`}
          >
            {t('سيرة إنجليزية (LTR)', 'English CV (LTR)')}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCv(createDefaultCv(cv.lang));
              setNotice(null);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t('نموذج جاهز', 'Reset Sample')}</span>
          </button>
          <button
            type="button"
            onClick={handlePrintSavePdf}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Printer className="h-4 w-4" />
            <span>{t('طباعة / حفظ PDF', 'Print / Save PDF')}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDirectPdfDownload()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg brand-gradient px-5 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
          >
            <FileDown className="h-4 w-4" />
            <span>{t('تصدير PDF متوافق مع ATS', 'Export ATS PDF')}</span>
          </button>
        </div>
      </div>

      {/* ATS Score Strip */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
            <CheckCircle2 className={`h-5 w-5 ${ats.score >= 80 ? 'text-emerald-500' : 'text-amber-500'}`} />
            <span>{t(`جاهزية ATS التقديرية: ${ats.score}%`, `Estimated ATS Readiness: ${ats.score}%`)}</span>
          </div>
          <div className="h-2.5 w-48 overflow-hidden rounded-full bg-[var(--bg-page)]">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${ats.score}%`,
                backgroundColor: ats.score >= 80 ? '#10b981' : ats.score >= 55 ? '#f59e0b' : '#ef4444',
              }}
            />
          </div>
        </div>
        {ats.tips.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-[var(--text-secondary)]">
            {ats.tips.map((tip, i) => (
              <span key={i} className="inline-flex items-center gap-1">
                <Info className="h-3.5 w-3.5 text-amber-500" />
                {tip}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* ATS Template & Accent Palette Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-[var(--text-secondary)]">
            {t('قالب ATS:', 'ATS Template:')}
          </span>
          {(
            [
              { id: 'classic', ar: 'كلاسيكي', en: 'Classic' },
              { id: 'modern', ar: 'عصري', en: 'Modern' },
              { id: 'executive', ar: 'تنفيذي', en: 'Executive' },
            ] as Array<{ id: CvTemplateId; ar: string; en: string }>
          ).map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => setTemplate(tpl.id)}
              aria-pressed={template === tpl.id}
              className={`min-h-[32px] cursor-pointer rounded-lg border px-3 text-xs font-bold transition-colors ${
                template === tpl.id
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t(tpl.ar, tpl.en)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-[var(--text-secondary)]">
            {t('اللون:', 'Accent:')}
          </span>
          {CV_ACCENT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              title={t(preset.labelAr, preset.labelEn)}
              aria-label={t(preset.labelAr, preset.labelEn)}
              onClick={() => {
                setAccentColor(preset.hex);
                if (template === 'classic') setTemplate('modern');
              }}
              className={`h-6 w-6 cursor-pointer rounded-full border-2 transition-transform hover:scale-110 ${
                effectiveAccent === preset.hex ? 'border-[var(--text-primary)] ring-2 ring-[var(--btn-primary)]/40' : 'border-white shadow-sm'
              }`}
              style={{ backgroundColor: preset.hex }}
            />
          ))}
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-[var(--btn-primary)]/40 bg-[var(--purple-panel)]/35 px-4 py-3 text-xs font-medium text-[var(--text-primary)]"
        >
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Form Column */}
        <div className="space-y-5 xl:col-span-6">
          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {t('المعلومات الشخصية', 'Personal Information')}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={cv.fullName}
                onChange={(e) => setCv((p) => ({ ...p, fullName: e.target.value }))}
                placeholder={t('الاسم الكامل', 'Full Name')}
                className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
              />
              <input
                type="text"
                value={cv.jobTitle}
                onChange={(e) => setCv((p) => ({ ...p, jobTitle: e.target.value }))}
                placeholder={t('المسمى الوظيفي', 'Target Job Title')}
                className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
              />
              <input
                type="email"
                value={cv.email}
                onChange={(e) => setCv((p) => ({ ...p, email: e.target.value }))}
                placeholder={t('البريد الإلكتروني', 'Email')}
                className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
              />
              <input
                type="text"
                value={cv.phone}
                onChange={(e) => setCv((p) => ({ ...p, phone: e.target.value }))}
                placeholder={t('رقم الهاتف', 'Phone')}
                className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
              />
              <input
                type="text"
                value={cv.location}
                onChange={(e) => setCv((p) => ({ ...p, location: e.target.value }))}
                placeholder={t('المدينة / البلد', 'City, Country')}
                className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
              />
              <input
                type="text"
                value={cv.website}
                onChange={(e) => setCv((p) => ({ ...p, website: e.target.value }))}
                placeholder={t('رابط LinkedIn أو معرض الأعمال', 'LinkedIn / Portfolio')}
                className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
              />
            </div>
          </section>

          <section className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {t('الملخص المهني', 'Professional Summary')}
            </h2>
            <textarea
              rows={3}
              value={cv.summary}
              onChange={(e) => setCv((p) => ({ ...p, summary: e.target.value }))}
              placeholder={t('اكتب نبذة مركزة عن خبرتك وأبرز إنجازاتك...', 'Brief summary of your experience and key impact...')}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-xs leading-relaxed text-[var(--text-primary)]"
            />
          </section>

          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {t('الخبرات العملية', 'Work Experience')}
              </h2>
              <button
                type="button"
                onClick={addExp}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[var(--btn-primary)] px-3 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                {t('إضافة خبرة', 'Add')}
              </button>
            </div>
            {cv.experiences.map((exp) => (
              <div key={exp.id} className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--accent-text)]">
                    {exp.role || t('خبرة جديدة', 'New Role')}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeExp(exp.id)}
                    aria-label={t('حذف الخبرة', 'Delete experience')}
                    className="rounded p-1 text-[var(--text-secondary)] hover:text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={exp.role}
                    onChange={(e) => updateExp(exp.id, { role: e.target.value })}
                    placeholder={t('المسمى الوظيفي', 'Job Title')}
                    className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                  />
                  <input
                    type="text"
                    value={exp.company}
                    onChange={(e) => updateExp(exp.id, { company: e.target.value })}
                    placeholder={t('اسم الشركة', 'Company')}
                    className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                  />
                  <input
                    type="text"
                    value={exp.startDate}
                    onChange={(e) => updateExp(exp.id, { startDate: e.target.value })}
                    placeholder={t('من (مثال: 2022-03)', 'Start (e.g. 2022-03)')}
                    className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                  />
                  <input
                    type="text"
                    value={exp.endDate}
                    onChange={(e) => updateExp(exp.id, { endDate: e.target.value })}
                    placeholder={t('إلى (أو حتى الآن)', 'End (or Present)')}
                    className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                  />
                </div>
                <textarea
                  rows={3}
                  value={exp.highlights}
                  onChange={(e) => updateExp(exp.id, { highlights: e.target.value })}
                  placeholder={t('أضف كل إنجاز في سطر جديد يبدأ بشرطة (-)...', 'One bullet per line starting with (-)...')}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs text-[var(--text-primary)]"
                />
              </div>
            ))}
          </section>

          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {t('التعليم', 'Education')}
              </h2>
              <button
                type="button"
                onClick={addEdu}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[var(--btn-primary)] px-3 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                {t('إضافة مؤهل', 'Add')}
              </button>
            </div>
            {cv.educations.map((edu) => (
              <div key={edu.id} className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={edu.degree}
                  onChange={(e) => updateEdu(edu.id, { degree: e.target.value })}
                  placeholder={t('الدرجة والتخصص', 'Degree & Major')}
                  className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                />
                <input
                  type="text"
                  value={edu.institution}
                  onChange={(e) => updateEdu(edu.id, { institution: e.target.value })}
                  placeholder={t('الجامعة / المعهد', 'Institution')}
                  className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                />
                <input
                  type="text"
                  value={edu.year}
                  onChange={(e) => updateEdu(edu.id, { year: e.target.value })}
                  placeholder={t('سنة التخرج', 'Graduation Year')}
                  className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={edu.gpa}
                    onChange={(e) => updateEdu(edu.id, { gpa: e.target.value })}
                    placeholder={t('المعدل (اختياري)', 'GPA (Optional)')}
                    className="min-h-[34px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => removeEdu(edu.id)}
                    aria-label={t('حذف المؤهل', 'Delete education')}
                    className="rounded p-1 text-[var(--text-secondary)] hover:text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </section>

          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {t('المهارات واللغات والشهادات', 'Skills, Languages & Certifications')}
            </h2>
            <textarea
              rows={2}
              value={cv.skills}
              onChange={(e) => setCv((p) => ({ ...p, skills: e.target.value }))}
              placeholder={t('المهارات مفصولة بفاصلة...', 'Comma-separated skills...')}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2.5 text-xs text-[var(--text-primary)]"
            />
            <input
              type="text"
              value={cv.languages}
              onChange={(e) => setCv((p) => ({ ...p, languages: e.target.value }))}
              placeholder={t('اللغات (مثال: العربية، الإنجليزية)', 'Languages')}
              className="min-h-[36px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
            />
            <input
              type="text"
              value={cv.certifications}
              onChange={(e) => setCv((p) => ({ ...p, certifications: e.target.value }))}
              placeholder={t('الشهادات المهنية (اختياري)', 'Certifications (Optional)')}
              className="min-h-[36px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
            />
          </section>
        </div>

        {/* Live ATS Resume Preview */}
        <div className="xl:col-span-6">
          <div
            dir={isCvAr ? 'rtl' : 'ltr'}
            className="sticky top-[74px] rounded-2xl border border-[var(--border-subtle)] bg-white p-7 text-slate-900 shadow-lg"
          >
            <header
              className={
                template === 'modern'
                  ? 'rounded-lg bg-slate-50 px-4 py-3.5 pb-3'
                  : template === 'executive'
                    ? 'pb-3 text-center'
                    : 'pb-3'
              }
              style={{
                borderBottomWidth: template === 'modern' ? 3 : 2,
                borderBottomStyle: 'solid',
                borderBottomColor: effectiveAccent,
              }}
            >
              <div
                className={`${template === 'executive' ? 'text-[22px]' : 'text-2xl'} font-extrabold`}
                style={{ color: effectiveAccent }}
              >
                {cv.fullName || '-'}
              </div>
              <div className="text-sm font-semibold text-slate-600">{cv.jobTitle}</div>
              <div
                className={`mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-700 ${
                  template === 'executive' ? 'justify-center' : ''
                }`}
              >
                {[cv.email, cv.phone, cv.location, cv.website]
                  .filter(Boolean)
                  .map((item, idx, arr) => (
                    <span key={idx} className="inline-flex items-center gap-2">
                      <span dir={item.includes('@') || item.startsWith('+') || item.includes('.') ? 'ltr' : undefined}>
                        {item}
                      </span>
                      {idx < arr.length - 1 && <span className="text-slate-300">|</span>}
                    </span>
                  ))}
              </div>
            </header>

            {cv.summary.trim() && (
              <section className={template === 'executive' ? 'mt-3' : 'mt-4'}>
                <h3
                  className="pb-1 text-xs font-extrabold uppercase tracking-wide"
                  style={{
                    color: effectiveAccent,
                    borderBottom: `1.5px solid ${template === 'modern' ? effectiveAccent : '#cbd5e1'}`,
                  }}
                >
                  {isCvAr ? 'الملخص المهني' : 'Professional Summary'}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{cv.summary}</p>
              </section>
            )}

            {cv.experiences.some((e) => e.role.trim() || e.company.trim()) && (
              <section className={template === 'executive' ? 'mt-3' : 'mt-4'}>
                <h3
                  className="pb-1 text-xs font-extrabold uppercase tracking-wide"
                  style={{
                    color: effectiveAccent,
                    borderBottom: `1.5px solid ${template === 'modern' ? effectiveAccent : '#cbd5e1'}`,
                  }}
                >
                  {isCvAr ? 'الخبرات العملية' : 'Work Experience'}
                </h3>
                <div className="mt-2 space-y-3">
                  {cv.experiences
                    .filter((e) => e.role.trim() || e.company.trim())
                    .map((exp) => (
                      <div key={exp.id}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                          <div>
                            <strong className="text-slate-900">{exp.role}</strong> — {exp.company}
                            {exp.location ? `, ${exp.location}` : ''}
                          </div>
                          <span className="text-[11px] text-slate-500">
                            {exp.startDate} – {exp.endDate}
                          </span>
                        </div>
                        <ul className="mt-1 list-disc space-y-0.5 ps-5 text-[11px] text-slate-700">
                          {exp.highlights
                            .split(/\r?\n/)
                            .map((l) => l.replace(/^[-•*]\s*/, '').trim())
                            .filter(Boolean)
                            .map((b, i) => (
                              <li key={i}>{b}</li>
                            ))}
                        </ul>
                      </div>
                    ))}
                </div>
              </section>
            )}

            {cv.educations.some((e) => e.degree.trim() || e.institution.trim()) && (
              <section className={template === 'executive' ? 'mt-3' : 'mt-4'}>
                <h3
                  className="pb-1 text-xs font-extrabold uppercase tracking-wide"
                  style={{
                    color: effectiveAccent,
                    borderBottom: `1.5px solid ${template === 'modern' ? effectiveAccent : '#cbd5e1'}`,
                  }}
                >
                  {isCvAr ? 'التعليم' : 'Education'}
                </h3>
                <div className="mt-2 space-y-1.5 text-xs">
                  {cv.educations
                    .filter((e) => e.degree.trim() || e.institution.trim())
                    .map((edu) => (
                      <div key={edu.id} className="flex flex-wrap justify-between gap-2">
                        <div>
                          <strong className="text-slate-900">{edu.degree}</strong> — {edu.institution}
                        </div>
                        <span className="text-[11px] text-slate-500">
                          {edu.year}
                          {edu.gpa ? ` · ${isCvAr ? 'المعدل:' : 'GPA:'} ${edu.gpa}` : ''}
                        </span>
                      </div>
                    ))}
                </div>
              </section>
            )}

            {skills.length > 0 && (
              <section className={template === 'executive' ? 'mt-3' : 'mt-4'}>
                <h3
                  className="pb-1 text-xs font-extrabold uppercase tracking-wide"
                  style={{
                    color: effectiveAccent,
                    borderBottom: `1.5px solid ${template === 'modern' ? effectiveAccent : '#cbd5e1'}`,
                  }}
                >
                  {isCvAr ? 'المهارات' : 'Skills'}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{skills.join(' · ')}</p>
              </section>
            )}

            {cv.languages.trim() && (
              <section className={template === 'executive' ? 'mt-3' : 'mt-4'}>
                <h3
                  className="pb-1 text-xs font-extrabold uppercase tracking-wide"
                  style={{
                    color: effectiveAccent,
                    borderBottom: `1.5px solid ${template === 'modern' ? effectiveAccent : '#cbd5e1'}`,
                  }}
                >
                  {isCvAr ? 'اللغات' : 'Languages'}
                </h3>
                <p className="mt-1.5 text-xs text-slate-700">{cv.languages}</p>
              </section>
            )}

            {cv.certifications.trim() && (
              <section className={template === 'executive' ? 'mt-3' : 'mt-4'}>
                <h3
                  className="pb-1 text-xs font-extrabold uppercase tracking-wide"
                  style={{
                    color: effectiveAccent,
                    borderBottom: `1.5px solid ${template === 'modern' ? effectiveAccent : '#cbd5e1'}`,
                  }}
                >
                  {isCvAr ? 'الشهادات' : 'Certifications'}
                </h3>
                <p className="mt-1.5 text-xs text-slate-700">{cv.certifications}</p>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
