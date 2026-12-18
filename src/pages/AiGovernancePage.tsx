import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  CreditCard,
  DatabaseZap,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { getToolSeoHref } from '../config/seo-tools-config.ts';
import { applyPageSeo } from '../lib/seo.ts';
import { AI_DECISION_GROUPS, ALL_PROPOSED_AI_TOOLS } from '../registry/aiDecisions.ts';
import { TOOLS } from '../registry/tools.ts';
import type { Language } from '../types/tools.ts';

interface AiGovernancePageProps {
  forcedLang?: Language;
}

export function AiGovernancePage({ forcedLang }: AiGovernancePageProps = {}) {
  const { lang, setLang, t } = useApp();

  useEffect(() => {
    if (forcedLang && forcedLang !== lang) {
      setLang(forcedLang);
    }
  }, [forcedLang, lang, setLang]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const effectiveLang = forcedLang ?? lang;
    applyPageSeo({
      title: t(
        'قرارات الذكاء الاصطناعي للصور والتراخيص والتكلفة | Image Solutions – حلول الصور',
        'AI Image Technical & Commercial Decisions | Image Solutions'
      ),
      description: t(
        'توثيق تقني وتجاري كامل لأدوات الذكاء الاصطناعي الـ12: التراخيص التجارية، المعالجة المحلية مقابل السحابية، التكلفة لكل صورة، الخصوصية، والبدائل الآمنة.',
        'Complete technical and commercial decision matrix for all 12 proposed AI image tools: licensing, local vs paid cloud, per-image cost, retention, and fallbacks.'
      ),
      canonicalPath: forcedLang ? `/${forcedLang}/ai-governance` : '/ai-governance',
      hreflangPaths: { ar: '/ar/ai-governance', en: '/en/ai-governance', xDefault: '/ai-governance' },
      lang: effectiveLang,
      robots: 'index, follow',
    });
  }, [forcedLang, lang, t]);

  const homeHref = forcedLang ? `/${forcedLang}` : '/';
  const imageSectionHref = forcedLang ? `/${forcedLang}/sections/image` : '/sections/image';

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 md:px-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
        <Link to={homeHref} className="hover:text-[var(--text-primary)] hover:underline">
          {t('الرئيسية', 'Home')}
        </Link>
        <span>/</span>
        <Link to={imageSectionHref} className="hover:text-[var(--text-primary)] hover:underline">
          {t('حلول الصور', 'Image Solutions')}
        </Link>
        <span>/</span>
        <span className="font-semibold text-[var(--text-primary)]">
          {t('حوكمة الذكاء الاصطناعي', 'AI Technical & Commercial Matrix')}
        </span>
      </nav>

      {/* Header */}
      <header className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-3xl">
            <span className="text-xs font-bold text-[var(--accent-text)]">
              {t(
                'تقييم النماذج، التراخيص التجارية، والتكلفة التشغيلية',
                'Model Licensing, Cost & Architecture Governance'
              )}
            </span>
            <h1 className="mt-2 text-3xl md:text-4xl font-bold text-[var(--text-primary)]">
              {t(
                'مصفوفة القرار التقني والتجاري لأدوات الذكاء الاصطناعي للصور',
                'Technical & Commercial Decision Matrix for AI Image Tools'
              )}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
              {t(
                'توثيق صريح لكل مجموعة من الأدوات الـ12 المقترحة بعد استقرار النواة المحلية: التراخيص التجارية المسموحة، النماذج المرفوضة بسبب قيود الاستخدام التجاري، مكان التنفيذ وGPU، التكلفة المتوقعة، سياسة عدم الاحتفاظ بالصور، والبديل المجاني المحلي عند التعطل.',
                'Transparent assessment across all 12 proposed AI tools after stabilizing the local core: commercial weight licenses, blocked NC traps, GPU/API placement, per-image cost, zero-retention policy, and local free fallbacks.'
              )}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-5 py-4">
            <div className="font-mono-tabular text-xs text-[var(--text-secondary)]">
              {t('إجمالي الأدوات المقترحة المقيّمة', 'Evaluated AI Capabilities')}
            </div>
            <div className="mt-1 font-mono-tabular text-2xl font-bold text-[var(--accent-text)]">
              {ALL_PROPOSED_AI_TOOLS.length} / {AI_DECISION_GROUPS.length} {t('مجموعات', 'Groups')}
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-500">
              <ShieldCheck className="h-4 w-4" />
              <span>{t('خالٍ من التراخيص غير التجارية', 'Zero NC-Restricted Models')}</span>
            </div>
          </div>
        </div>

        {/* Strict Rules Banner */}
        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-sm">
            <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
            <div>
              <p className="font-bold text-[var(--text-primary)]">
                {t('شفافية الباقات المدفوعة مقابل المجانية', 'Paid API vs Free Local Transparency')}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {t(
                  'لا يُسوَّق أي نموذج أو API مدفوع في الواجهة على أنه «مجاني بلا حدود». تظل جميع أدوات التحرير المحلية الـ15 مجانية 100% داخل متصفحك، بينما تخضع نماذج التوليد والترميم السحابية لتسعير الاستدلال الفعلي.',
                  'Paid cloud APIs are never presented as free and unlimited. All 15 local client-side image tools remain 100% free in your browser, while cloud generative endpoints require billing-enabled keys.'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-sm">
            <Scale className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-text)]" />
            <div>
              <p className="font-bold text-[var(--text-primary)]">
                {t('التدقيق التجاري الصارم للأوزان والكود', 'Strict Commercial Weight & Code Vetting')}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {t(
                  'تم استبعاد النماذج الشهيرة المقيدة برخص غير تجارية (مثل CodeFormer برخصة S-Lab 1.0 وأوزان RMBG-1.4 العامة NC) واعتماد بدائل تجارية نظيفة مثل MIT / Apache-2.0 / BSD-3-Clause وGemini Paid API.',
                  'Restricted models like CodeFormer (S-Lab 1.0 non-commercial) and public CC-BY-NC RMBG-1.4 weights are explicitly excluded in favor of MIT/Apache-2.0/BSD-3-Clause and commercial Gemini API tiers.'
                )}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Decision Groups */}
      <div className="mt-10 space-y-8">
        {AI_DECISION_GROUPS.map((group) => (
          <section
            key={group.id}
            aria-labelledby={`group-${group.id}`}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 md:p-7"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span
                    className={`rounded-md px-2.5 py-1 ${
                      group.approvalState === 'active-paid-api'
                        ? 'bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : group.approvalState === 'hybrid-local-active'
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-amber-500/15 text-amber-500'
                    }`}
                  >
                    {group.approvalState === 'active-paid-api'
                      ? t('نشطة (API مدفوع عبر الخادم)', 'Active (Paid Server API)')
                      : group.approvalState === 'hybrid-local-active'
                      ? t('هجينة (المحلي نشط الآن)', 'Hybrid (Local Active Now)')
                      : t('توصية موثقة — بانتظار اعتماد المالك', 'Documented — Pending Owner Approval')}
                  </span>
                  <span className="text-[var(--text-secondary)]">
                    {t(group.architectureLabelAr, group.architectureLabelEn)}
                  </span>
                </div>

                <h2 id={`group-${group.id}`} className="mt-2.5 text-2xl font-bold text-[var(--text-primary)]">
                  {t(group.titleAr, group.titleEn)}
                </h2>
                <p className="mt-1 font-mono-tabular text-xs text-[var(--text-secondary)]">
                  {t('المكدس الموصى به:', 'Recommended Stack:')} {group.recommendedStack}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {group.toolsCovered.map((item) => {
                  const matchedTool = item.linkedSlug
                    ? TOOLS.find((candidate) => candidate.slug === item.linkedSlug && candidate.section === 'image')
                    : undefined;
                  const targetHref = matchedTool
                    ? getToolSeoHref(matchedTool, forcedLang)
                    : item.linkedSlug
                    ? `/tools/image/${item.linkedSlug}`
                    : null;

                  return targetHref ? (
                    <Link
                      key={item.id}
                      to={targetHref}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                        item.activeNow
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      {item.activeNow && <CheckCircle2 className="h-3.5 w-3.5" />}
                      <span>{t(item.nameAr, item.nameEn)}</span>
                    </Link>
                  ) : (
                    <span
                      key={item.id}
                      className="inline-flex min-h-[34px] items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      {t(item.nameAr, item.nameEn)}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* 8 Mandatory Evaluation Criteria Grid */}
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--accent-text)]">
                  <Scale className="h-4 w-4" />
                  <span>{t('1. الترخيص التجاري للكود والأوزان', '1. Commercial License (Code & Weights)')}</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-primary)]">
                  {t(group.commercialLicenseAr, group.commercialLicenseEn)}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--accent-text)]">
                  <Cpu className="h-4 w-4" />
                  <span>{t('2. مكان المعالجة ومتطلبات GPU / محلي مقابل API', '2. Processing Location, GPU & Local vs API')}</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-primary)]">
                  {t(group.processingAndGpuAr, group.processingAndGpuEn)}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-500">
                  <CreditCard className="h-4 w-4" />
                  <span>{t('3. التكلفة المتوقعة لكل صورة', '3. Expected Per-Image Cost')}</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-primary)]">
                  {t(group.estimatedCostPerImageAr, group.estimatedCostPerImageEn)}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-500">
                  <DatabaseZap className="h-4 w-4" />
                  <span>{t('4. سياسة الاحتفاظ بالصور والخصوصية', '4. Image Retention & Privacy Policy')}</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-primary)]">
                  {t(group.dataRetentionPolicyAr, group.dataRetentionPolicyEn)}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--accent-text)]">
                  <Sparkles className="h-4 w-4" />
                  <span>{t('5. زمن المعالجة وحدود الملفات', '5. Latency & File Limits')}</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-primary)]">
                  {t(group.latencyAndLimitsAr, group.latencyAndLimitsEn)}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--accent-text)]">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t('6. جودة النتائج واختبارات الحالات الصعبة', '6. Quality & Difficult Edge-Case QA')}</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-primary)]">
                  {t(group.qualityAndEdgeCasesAr, group.qualityAndEdgeCasesEn)}
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  <span>{t('7. البديل الفوري عند تعطل الخدمة أو نفاد الحصة', '7. Service Failure / Quota Fallback')}</span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {t(group.fallbackStrategyAr, group.fallbackStrategyEn)}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--btn-primary)]/40 bg-[var(--purple-panel)]/35 p-4">
                <div className="text-xs font-bold text-[var(--accent-text)]">
                  {t('8. ملخص القرار التنفيذي للمالك', '8. Executive Decision Summary')}
                </div>
                <p className="mt-1.5 text-sm font-semibold leading-relaxed text-[var(--text-primary)]">
                  {t(group.ownerDecisionSummaryAr, group.ownerDecisionSummaryEn)}
                </p>
              </div>
            </div>

            {group.rejectedNonCommercialModels.length > 0 && (
              <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/5 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-red-400">
                  <ShieldAlert className="h-4 w-4" />
                  <span>{t('نماذج مستبعدة بسبب الترخيص غير التجاري أو قيود التشغيل:', 'Blocked Models (Non-Commercial / Unsuitable):')}</span>
                </div>
                <ul className="mt-2 space-y-1.5 text-xs text-[var(--text-secondary)]">
                  {group.rejectedNonCommercialModels.map((rej) => (
                    <li key={rej.model}>
                      <span className="font-mono-tabular font-bold text-[var(--text-primary)]">{rej.model}: </span>
                      <span>{t(rej.reasonAr, rej.reasonEn)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
