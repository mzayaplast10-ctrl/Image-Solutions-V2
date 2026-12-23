import { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  CalendarCheck2,
  Calculator,
  FileSpreadsheet,
  GraduationCap,
  LayoutGrid,
  Package,
  Receipt,
  Search,
  Stethoscope,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  ALL_EXCEL_TEMPLATES,
  EXCEL_TEMPLATE_CATEGORIES,
  buildExcelStateFromTemplate,
  getTemplateCategoryMeta,
  searchExcelTemplates,
  type ExcelTemplateBlueprint,
  type ExcelTemplateCategoryId,
} from '../../lib/excelTemplatesCatalog.ts';
import type { ExcelTableState } from '../../lib/excelTableStudioEngine.ts';

interface ExcelTemplatesModalProps {
  open: boolean;
  onClose: () => void;
  onSelectTemplate: (state: ExcelTableState, templateName: string) => void;
}

const CATEGORY_ICONS: Record<ExcelTemplateCategoryId, typeof GraduationCap> = {
  schools: GraduationCap,
  accounting: Calculator,
  sales: Receipt,
  inventory: Package,
  hr: Users,
  projects: Briefcase,
  realestate: Building2,
  clinics: Stethoscope,
  daily: CalendarCheck2,
  logistics: Truck,
};

export function ExcelTemplatesModal({
  open,
  onClose,
  onSelectTemplate,
}: ExcelTemplatesModalProps) {
  const { lang, t } = useApp();
  const [selectedCategory, setSelectedCategory] = useState<'all' | ExcelTemplateCategoryId>('schools');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { all: ALL_EXCEL_TEMPLATES.length };
    for (const tpl of ALL_EXCEL_TEMPLATES) {
      map[tpl.categoryId] = (map[tpl.categoryId] ?? 0) + 1;
    }
    return map;
  }, []);

  const filteredTemplates = useMemo(
    () => searchExcelTemplates(query, selectedCategory),
    [query, selectedCategory]
  );

  if (!open) return null;

  const activeCategoryMeta =
    selectedCategory === 'all' ? null : getTemplateCategoryMeta(selectedCategory);

  const handleOpenTemplate = (tpl: ExcelTemplateBlueprint) => {
    const built = buildExcelStateFromTemplate(tpl, lang === 'ar' ? 'ar' : 'en');
    onSelectTemplate(built, lang === 'ar' ? tpl.nameAr : tpl.nameEn);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="excel-templates-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl">
        {/* Modal Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="excel-templates-modal-title"
                className="text-base sm:text-lg font-bold text-[var(--text-primary)]"
              >
                {t(
                  `مكتبة القوالب الجاهزة (${ALL_EXCEL_TEMPLATES.length} قالباً في 10 تصنيفات)`,
                  `Ready Excel Templates (${ALL_EXCEL_TEMPLATES.length} Templates · 10 Categories)`
                )}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {t(
                  'اختر أي قالب لفتحه فوراً داخل شبكة العمل للتعديل المباشر والتنسيق وتصدير ملف .xlsx حقيقي.',
                  'Pick any template to load it immediately into the editor with live formulas, RTL/LTR layout, and .xlsx export.'
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('إغلاق', 'Close')}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search Bar + Mobile Categories */}
        <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-page)]/70 px-5 py-3 space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)] start-3.5" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(
                'ابحث في 105 قوالب: درجات، عاملين، رواتب، فاتورة، جرد، إيجار، مواعيد...',
                'Search 105 templates: grades, staff, payroll, invoice, stock, rent...'
              )}
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] ps-10 pe-4 text-xs sm:text-sm text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
            />
          </div>

          {/* Mobile Horizontal Category Strip */}
          <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                selectedCategory === 'all'
                  ? 'brand-gradient text-white'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
              }`}
            >
              {t(`الكل (${categoryCounts.all})`, `All (${categoryCounts.all})`)}
            </button>
            {EXCEL_TEMPLATE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'brand-gradient text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                {t(`${cat.nameAr} (${categoryCounts[cat.id] ?? 0})`, `${cat.nameEn} (${categoryCounts[cat.id] ?? 0})`)}
              </button>
            ))}
          </div>
        </div>

        {/* Body: Sidebar + Template Grid */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:flex w-64 shrink-0 flex-col gap-1 overflow-y-auto border-e border-[var(--border-subtle)] bg-[var(--bg-page)]/50 p-3">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`flex items-center justify-between rounded-xl px-3 py-2 text-start text-xs font-bold transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'brand-gradient text-white'
                  : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <span className="flex items-center gap-2">
                <LayoutGrid className="h-4 w-4 shrink-0" />
                <span>{t('كل القوالب', 'All Templates')}</span>
              </span>
              <span className="font-mono-tabular opacity-85">{categoryCounts.all}</span>
            </button>

            <div className="my-1 border-t border-[var(--border-subtle)]" />

            {EXCEL_TEMPLATE_CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICONS[cat.id];
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-start text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--purple-panel)] text-[var(--accent-text)] font-bold ring-1 ring-[var(--btn-primary)]/40'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white"
                      style={{ backgroundColor: cat.headerBg }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate">{t(cat.nameAr, cat.nameEn)}</span>
                  </span>
                  <span className="ms-2 font-mono-tabular text-[11px] opacity-75">
                    {categoryCounts[cat.id] ?? 0}
                  </span>
                </button>
              );
            })}
          </aside>

          {/* Templates Cards Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {activeCategoryMeta && !query.trim() && (
              <div
                className="mb-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-3"
                style={{ borderInlineStartWidth: '4px', borderInlineStartColor: activeCategoryMeta.headerBg }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {t(activeCategoryMeta.nameAr, activeCategoryMeta.nameEn)}
                  </h3>
                  <span className="font-mono-tabular text-xs font-semibold text-[var(--text-secondary)]">
                    {t(
                      `${filteredTemplates.length} قالب جاهز`,
                      `${filteredTemplates.length} ready templates`
                    )}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {t(activeCategoryMeta.descAr, activeCategoryMeta.descEn)}
                </p>
              </div>
            )}

            {filteredTemplates.length === 0 ? (
              <div className="flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] p-8 text-center">
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  {t('لا توجد قوالب مطابقة لبحثك', 'No templates matched your search')}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSelectedCategory('all');
                  }}
                  className="mt-3 rounded-lg brand-gradient px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  {t('عرض جميع القوالب (105)', 'Show All 105 Templates')}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                {filteredTemplates.map((tpl) => {
                  const cat = getTemplateCategoryMeta(tpl.categoryId);
                  const headers = lang === 'ar' ? tpl.headersAr : tpl.headersEn;
                  const rows = lang === 'ar' ? tpl.rowsAr : tpl.rowsEn;
                  const hasFormulas =
                    Boolean(tpl.totalSumCols && tpl.totalSumCols.length > 0) ||
                    rows.some((r) => r.some((cell) => cell.trim().startsWith('=')));
                  const totalRows =
                    rows.length +
                    1 +
                    (tpl.groupHeaders?.length ? 1 : 0) +
                    1 +
                    (tpl.totalSumCols?.length ? 1 : 0);

                  return (
                    <div
                      key={tpl.id}
                      className="group flex flex-col justify-between overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-all hover:border-[var(--btn-primary)] hover:shadow-md"
                    >
                      <div>
                        {/* Mini Visual Excel Header Strip */}
                        <div
                          className="flex items-center justify-between px-3 py-1.5 text-[10px] font-bold text-white"
                          style={{ backgroundColor: cat.headerBg }}
                        >
                          <span className="truncate">{t(cat.nameAr, cat.nameEn)}</span>
                          <span className="shrink-0 font-mono-tabular opacity-90">
                            {totalRows}×{headers.length}
                          </span>
                        </div>

                        <div className="p-3.5">
                          <h4 className="text-sm font-bold text-[var(--text-primary)] leading-snug">
                            {t(tpl.nameAr, tpl.nameEn)}
                          </h4>
                          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                            {t(tpl.descAr, tpl.descEn)}
                          </p>

                          {/* Sample Columns Preview */}
                          <p className="mt-2.5 truncate font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                            {headers.slice(0, 4).join(' · ')}
                            {headers.length > 4 ? ` · +${headers.length - 4}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-page)]/50 px-3.5 py-2">
                        <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          {hasFormulas
                            ? t('معادلات تلقائية', 'Live Formulas')
                            : t('جاهز للطباعة', 'Print Ready')}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenTemplate(tpl)}
                          className="inline-flex h-7 items-center justify-center rounded-md brand-gradient px-3 text-[11px] font-bold text-white transition-opacity hover:opacity-90 cursor-pointer"
                        >
                          {t('فتح القالب', 'Open Template')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Pinned Modal Footer (Always Visible on Every Screen) */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3">
          <span className="text-xs font-semibold text-[var(--text-secondary)]">
            {t(
              `عرض ${filteredTemplates.length} من أصل ${ALL_EXCEL_TEMPLATES.length} قالباً جاهزاً`,
              `Showing ${filteredTemplates.length} of ${ALL_EXCEL_TEMPLATES.length} ready templates`
            )}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            {t('إغلاق', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
}
