import { ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import type { ToolFaqItem } from '../../types/tools.ts';

interface FaqOppositeGridProps {
  faqs: ToolFaqItem[];
  toolNameAr: string;
  toolNameEn: string;
}

export function FaqOppositeGrid({ faqs, toolNameAr, toolNameEn }: FaqOppositeGridProps) {
  const { lang, t } = useApp();
  if (!faqs || faqs.length === 0) return null;

  const ConnectorArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <section aria-labelledby="faq-heading" className="mt-14">
      <div className="mb-8">
        <h2 id="faq-heading" className="text-2xl md:text-3xl font-bold text-[var(--text-primary)]">
          {t(`الأسئلة الشائعة حول ${toolNameAr}`, `Frequently Asked Questions — ${toolNameEn}`)}
        </h2>
        <p className="mt-2 text-base text-[var(--text-secondary)]">
          {t(
            'أسئلة حقيقية وإجابات واضحة ومباشرة عن طريقة العمل، الحدود الفعلية، والصيغ المدعومة.',
            'Direct, accurate answers covering real search questions, workflow, limits, and supported formats.'
          )}
        </p>
      </div>

      <div className="space-y-6">
        {faqs.map((item, idx) => (
          <article
            key={idx}
            className="grid grid-cols-1 items-stretch gap-2.5 lg:grid-cols-12 lg:gap-4"
          >
            {/* Large Question Box */}
            <div className="flex items-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 md:p-7 lg:col-span-5">
              <div className="flex items-start gap-3.5">
                <span className="mt-0.5 inline-flex h-8 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--purple-panel)] font-mono-tabular text-sm font-bold text-[var(--accent-text)]">
                  {t('س', 'Q')}{String(idx + 1).padStart(2, '0')}
                </span>
                <h3 className="text-lg md:text-[19px] font-bold leading-snug text-[var(--text-primary)]">
                  {t(item.questionAr, item.questionEn)}
                </h3>
              </div>
            </div>

            {/* Visual Arrow Connector: Horizontal on wide screens, Vertical on mobile */}
            <div className="flex items-center justify-center py-0.5 lg:col-span-1 lg:py-0" aria-hidden="true">
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--accent-text)] shadow-sm">
                <ConnectorArrow className="hidden h-5 w-5 lg:block" />
                <ArrowDown className="h-4 w-4 lg:hidden" />
              </div>
            </div>

            {/* Large Opposite Answer Box */}
            <div className="flex items-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 md:p-7 lg:col-span-6">
              <p className="text-base md:text-[17px] leading-relaxed text-[var(--text-primary)]">
                {t(item.answerAr, item.answerEn)}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
