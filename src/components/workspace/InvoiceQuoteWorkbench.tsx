import React, { useMemo, useRef, useState } from 'react';
import {
  FileDown,
  ImagePlus,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { useHistory } from '../../hooks/useHistory.ts';
import { printHtmlViaHiddenIframe } from '../../lib/cvResumeEngine.ts';
import { HistoryControls } from './HistoryControls.tsx';
import {
  CURRENCY_META,
  buildInvoicePrintableHtml,
  calculateInvoiceTotals,
  createDefaultInvoice,
  formatMoney,
  sanitizeLogoDataUrl,
  type InvoiceCurrency,
  type InvoiceDocument,
  type InvoiceLang,
  type InvoiceLineItem,
} from '../../lib/invoiceQuoteEngine.ts';

const ACCENT_PRESETS = ['#7c3aed', '#0f766e', '#1d4ed8', '#be123c', '#0f172a'];

export function InvoiceQuoteWorkbench() {
  const { lang, t } = useApp();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const initialDoc = createDefaultInvoice(lang === 'ar' ? 'ar' : 'en');
  const {
    state: doc,
    set: setDoc,
    undo: undoDoc,
    redo: redoDoc,
    reset: resetDoc,
    canUndo,
    canRedo,
    historyCount,
    futureCount,
  } = useHistory<InvoiceDocument>(initialDoc, {
    maxSteps: 20,
    debounceMs: 250,
    enableShortcuts: true,
    allowInTextInputs: false,
  });
  const [notice, setNotice] = useState<string | null>(null);

  const totals = useMemo(() => calculateInvoiceTotals(doc.items), [doc.items]);
  const isDocAr = doc.lang === 'ar';

  const updateParty = (side: 'seller' | 'client', field: keyof InvoiceDocument['seller'], value: string) => {
    setDoc((prev) => ({
      ...prev,
      [side]: { ...prev[side], [field]: value },
    }));
  };

  const updateItem = (id: string, patch: Partial<InvoiceLineItem>) => {
    setDoc((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const addItem = () => {
    setDoc((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          description: prev.lang === 'ar' ? 'بند جديد' : 'New line item',
          quantity: 1,
          unitPrice: 0,
          discountPercent: 0,
          taxPercent: 15,
        },
      ],
    }));
  };

  const removeItem = (id: string) => {
    setDoc((prev) => ({
      ...prev,
      items: prev.items.length > 1 ? prev.items.filter((item) => item.id !== id) : prev.items,
    }));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setNotice(t('يرجى اختيار ملف صورة صالح (PNG, JPG, WebP).', 'Please select a valid image file (PNG, JPG, WebP).'));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setNotice(t('الحد الأقصى لحجم الشعار 2 ميجابايت.', 'Maximum logo size is 2 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const safe = sanitizeLogoDataUrl(typeof reader.result === 'string' ? reader.result : null);
      if (!safe) {
        setNotice(t('صيغة الشعار غير مدعومة (اختر PNG أو JPG أو WebP أو GIF).', 'Unsupported logo format. Use PNG, JPG, WebP, or GIF.'));
        return;
      }
      setDoc((prev) => ({ ...prev, logoDataUrl: safe }));
      setNotice(null);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleExportPdf = () => {
    const html = buildInvoicePrintableHtml(doc, totals);
    printHtmlViaHiddenIframe(html);
    setNotice(
      t(
        'تم فتح نافذة التصدير للطباعة: اختر "حفظ بتنسيق PDF / Save as PDF" لتنزيل نسخة A4 عالية الدقة محليًا.',
        'Print dialog opened: choose "Save as PDF" as the destination to save a crisp local A4 PDF.'
      )
    );
  };

  const switchTemplateLang = (nextLang: InvoiceLang) => {
    setDoc((prev) => ({ ...prev, lang: nextLang }));
  };

  const docTitleLabel =
    doc.docType === 'invoice'
      ? isDocAr
        ? 'فاتورة ضريبية'
        : 'TAX INVOICE'
      : isDocAr
      ? 'عرض سعر'
      : 'PRICE QUOTE';

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDoc((p) => ({ ...p, docType: 'invoice' }))}
            className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
              doc.docType === 'invoice'
                ? 'brand-gradient text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            {t('فاتورة ضريبية', 'Tax Invoice')}
          </button>
          <button
            type="button"
            onClick={() => setDoc((p) => ({ ...p, docType: 'quote' }))}
            className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
              doc.docType === 'quote'
                ? 'brand-gradient text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            {t('عرض سعر', 'Price Quote')}
          </button>

          <span className="mx-1 h-5 w-px bg-[var(--border-subtle)]" aria-hidden="true" />

          <button
            type="button"
            onClick={() => switchTemplateLang('ar')}
            className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold ${
              doc.lang === 'ar'
                ? 'bg-[var(--btn-primary)] text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
            }`}
          >
            {t('قالب عربي (RTL)', 'Arabic (RTL)')}
          </button>
          <button
            type="button"
            onClick={() => switchTemplateLang('en')}
            className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold ${
              doc.lang === 'en'
                ? 'bg-[var(--btn-primary)] text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
            }`}
          >
            {t('قالب إنجليزي (LTR)', 'English (LTR)')}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDoc(createDefaultInvoice(doc.lang));
              setNotice(null);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t('إعادة ضبط النموذج', 'Reset Sample')}</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg brand-gradient px-5 py-2 text-xs font-bold text-white hover:opacity-90"
          >
            <FileDown className="h-4 w-4" />
            <span>{t('تصدير PDF جاهز للطباعة', 'Export Print-Ready PDF')}</span>
          </button>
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

      {/* Split Workspace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Form Controls */}
        <div className="space-y-5 xl:col-span-6">
          {/* Logo & Document Details */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {t('بيانات المستند والشعار', 'Document Info & Logo')}
            </h2>

            <div className="flex flex-wrap items-center gap-4">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleLogoUpload}
                className="hidden"
              />
              {doc.logoDataUrl ? (
                <div className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2">
                  <img
                    src={doc.logoDataUrl}
                    alt={t('شعار الشركة', 'Company logo')}
                    className="h-12 max-w-[140px] object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setDoc((p) => ({ ...p, logoDataUrl: null }))}
                    aria-label={t('إزالة الشعار', 'Remove logo')}
                    className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-rose-500"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                >
                  <ImagePlus className="h-4 w-4 text-[var(--accent-text)]" />
                  <span>{t('رفع شعار الشركة (اختياري)', 'Upload Company Logo (Optional)')}</span>
                </button>
              )}

              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--text-secondary)]">{t('لون القالب:', 'Accent:')}</span>
                {ACCENT_PRESETS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={color}
                    onClick={() => setDoc((p) => ({ ...p, accentColor: color }))}
                    className={`h-6 w-6 rounded-full border-2 transition-transform ${
                      doc.accentColor === color ? 'scale-110 border-white ring-2 ring-[var(--btn-primary)]' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">
                  {t('رقم الفاتورة / العرض', 'Document Number')}
                </span>
                <input
                  type="text"
                  value={doc.invoiceNumber}
                  onChange={(e) => setDoc((p) => ({ ...p, invoiceNumber: e.target.value }))}
                  className="min-h-[40px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">{t('العملة', 'Currency')}</span>
                <select
                  value={doc.currency}
                  onChange={(e) => setDoc((p) => ({ ...p, currency: e.target.value as InvoiceCurrency }))}
                  className="min-h-[40px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                >
                  {(Object.keys(CURRENCY_META) as InvoiceCurrency[]).map((code) => (
                    <option key={code} value={code}>
                      {t(CURRENCY_META[code].labelAr, CURRENCY_META[code].labelEn)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">{t('تاريخ الإصدار', 'Issue Date')}</span>
                <input
                  type="date"
                  value={doc.issueDate}
                  onChange={(e) => setDoc((p) => ({ ...p, issueDate: e.target.value }))}
                  className="min-h-[40px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">{t('تاريخ الاستحقاق / الصلاحية', 'Due / Valid Until')}</span>
                <input
                  type="date"
                  value={doc.dueDate}
                  onChange={(e) => setDoc((p) => ({ ...p, dueDate: e.target.value }))}
                  className="min-h-[40px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                />
              </label>
            </div>
          </section>

          {/* Seller & Client Details */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(['seller', 'client'] as const).map((side) => (
              <section
                key={side}
                className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
              >
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  {side === 'seller' ? t('بيانات البائع / الشركة', 'Seller Details') : t('بيانات العميل', 'Client Details')}
                </h2>
                <input
                  type="text"
                  value={doc[side].name}
                  onChange={(e) => updateParty(side, 'name', e.target.value)}
                  placeholder={t('الاسم / اسم الشركة', 'Name / Company')}
                  className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                />
                <input
                  type="text"
                  value={doc[side].taxId}
                  onChange={(e) => updateParty(side, 'taxId', e.target.value)}
                  placeholder={t('الرقم الضريبي (اختياري)', 'Tax / VAT ID (Optional)')}
                  className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                />
                <input
                  type="email"
                  value={doc[side].email}
                  onChange={(e) => updateParty(side, 'email', e.target.value)}
                  placeholder={t('البريد الإلكتروني', 'Email')}
                  className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                />
                <input
                  type="text"
                  value={doc[side].phone}
                  onChange={(e) => updateParty(side, 'phone', e.target.value)}
                  placeholder={t('رقم الهاتف', 'Phone')}
                  className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                />
                <input
                  type="text"
                  value={doc[side].address}
                  onChange={(e) => updateParty(side, 'address', e.target.value)}
                  placeholder={t('العنوان', 'Address')}
                  className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                />
              </section>
            ))}
          </div>

          {/* Line Items */}
          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {t('بنود الفاتورة / الخدمات', 'Line Items')}
              </h2>
              <button
                type="button"
                onClick={addItem}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--btn-primary)] px-3 py-1.5 text-xs font-bold text-white hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t('إضافة بند', 'Add Item')}</span>
              </button>
            </div>

            <div className="space-y-3">
              {doc.items.map((item, idx) => (
                <div
                  key={item.id}
                  className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-xs font-bold text-[var(--accent-text)]">
                      #{idx + 1}
                    </span>
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => updateItem(item.id, { description: e.target.value })}
                      placeholder={t('وصف المنتج أو الخدمة', 'Item description')}
                      className="min-h-[36px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      disabled={doc.items.length <= 1}
                      aria-label={t('حذف البند', 'Delete item')}
                      className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-rose-500 disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <label className="text-[11px] text-[var(--text-secondary)]">
                      {t('الكمية', 'Qty')}
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={item.quantity}
                        onChange={(e) => updateItem(item.id, { quantity: Number(e.target.value) })}
                        className="mt-1 min-h-[34px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                      />
                    </label>
                    <label className="text-[11px] text-[var(--text-secondary)]">
                      {t('السعر', 'Unit Price')}
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={item.unitPrice}
                        onChange={(e) => updateItem(item.id, { unitPrice: Number(e.target.value) })}
                        className="mt-1 min-h-[34px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                      />
                    </label>
                    <label className="text-[11px] text-[var(--text-secondary)]">
                      {t('الخصم %', 'Discount %')}
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="any"
                        value={item.discountPercent}
                        onChange={(e) => updateItem(item.id, { discountPercent: Number(e.target.value) })}
                        className="mt-1 min-h-[34px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                      />
                    </label>
                    <label className="text-[11px] text-[var(--text-secondary)]">
                      {t('الضريبة VAT %', 'VAT %')}
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="any"
                        value={item.taxPercent}
                        onChange={(e) => updateItem(item.id, { taxPercent: Number(e.target.value) })}
                        className="mt-1 min-h-[34px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Notes & Terms */}
          <section className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">{t('ملاحظات', 'Notes')}</span>
              <textarea
                rows={3}
                value={doc.notes}
                onChange={(e) => setDoc((p) => ({ ...p, notes: e.target.value }))}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2.5 text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">{t('الشروط والأحكام', 'Terms')}</span>
              <textarea
                rows={3}
                value={doc.terms}
                onChange={(e) => setDoc((p) => ({ ...p, terms: e.target.value }))}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2.5 text-xs text-[var(--text-primary)]"
              />
            </label>
          </section>
        </div>

        {/* Live Print Preview */}
        <div className="xl:col-span-6">
          <div className="sticky top-[74px] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white text-slate-900 shadow-lg">
            <div dir={isDocAr ? 'rtl' : 'ltr'} className="p-6 md:p-7">
              <div
                className="flex flex-wrap items-start justify-between gap-4 border-b-[3px] pb-4"
                style={{ borderColor: doc.accentColor }}
              >
                <div>
                  {doc.logoDataUrl && (
                    <img
                      src={doc.logoDataUrl}
                      alt={t('شعار الشركة', 'Company logo')}
                      className="mb-2 max-h-14 max-w-[160px] object-contain"
                    />
                  )}
                  <div className="text-lg font-extrabold text-slate-900">{doc.seller.name || '-'}</div>
                  {doc.seller.taxId && (
                    <div className="text-xs text-slate-600">
                      {isDocAr ? 'الرقم الضريبي:' : 'Tax ID:'} {doc.seller.taxId}
                    </div>
                  )}
                </div>
                <div className={isDocAr ? 'text-start sm:text-end' : 'text-start sm:text-end'}>
                  <span
                    className="inline-block rounded-md px-3 py-1 text-xs font-extrabold text-white"
                    style={{ backgroundColor: doc.accentColor }}
                  >
                    {docTitleLabel}
                  </span>
                  <div className="mt-1.5 font-mono text-xs font-bold text-slate-800">#{doc.invoiceNumber}</div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-[11px]">
                <div className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <span className="font-bold">{isDocAr ? 'الإصدار:' : 'Issue:'}</span> {doc.issueDate}
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <span className="font-bold">{isDocAr ? 'الاستحقاق:' : 'Due:'}</span> {doc.dueDate}
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <span className="font-bold">{isDocAr ? 'العملة:' : 'Currency:'}</span> {doc.currency}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
                  <div className="font-bold" style={{ color: doc.accentColor }}>
                    {isDocAr ? 'البائع' : 'From'}
                  </div>
                  <div className="mt-1 font-bold text-slate-900">{doc.seller.name}</div>
                  {doc.seller.address && <div className="text-slate-600">{doc.seller.address}</div>}
                  {doc.seller.phone && <div className="text-slate-600" dir="ltr">{doc.seller.phone}</div>}
                  {doc.seller.email && <div className="text-slate-600">{doc.seller.email}</div>}
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
                  <div className="font-bold" style={{ color: doc.accentColor }}>
                    {isDocAr ? 'العميل' : 'Bill To'}
                  </div>
                  <div className="mt-1 font-bold text-slate-900">{doc.client.name}</div>
                  {doc.client.taxId && (
                    <div className="text-slate-600">
                      {isDocAr ? 'الرقم الضريبي:' : 'Tax ID:'} {doc.client.taxId}
                    </div>
                  )}
                  {doc.client.address && <div className="text-slate-600">{doc.client.address}</div>}
                  {doc.client.phone && <div className="text-slate-600" dir="ltr">{doc.client.phone}</div>}
                  {doc.client.email && <div className="text-slate-600">{doc.client.email}</div>}
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="text-white" style={{ backgroundColor: doc.accentColor }}>
                      <th className="p-2 text-center">#</th>
                      <th className="p-2 text-start">{isDocAr ? 'الوصف' : 'Description'}</th>
                      <th className="p-2 text-center">{isDocAr ? 'الكمية' : 'Qty'}</th>
                      <th className="p-2 text-center">{isDocAr ? 'السعر' : 'Price'}</th>
                      <th className="p-2 text-center">{isDocAr ? 'الخصم' : 'Disc.'}</th>
                      <th className="p-2 text-center">VAT</th>
                      <th className="p-2 text-end">{isDocAr ? 'الإجمالي' : 'Total'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {totals.lines.map((line, i) => (
                      <tr key={line.id} className="border-b border-slate-200">
                        <td className="p-2 text-center text-slate-500">{i + 1}</td>
                        <td className="p-2 font-semibold text-slate-900">{line.description || '-'}</td>
                        <td className="p-2 text-center">{line.quantity}</td>
                        <td className="p-2 text-center">{formatMoney(line.unitPrice, doc.currency, doc.lang)}</td>
                        <td className="p-2 text-center">{line.discountPercent}%</td>
                        <td className="p-2 text-center">{line.taxPercent}%</td>
                        <td className="p-2 text-end font-bold text-slate-900">
                          {formatMoney(line.lineTotal, doc.currency, doc.lang)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex justify-end">
                <div className="w-full max-w-[260px] overflow-hidden rounded-lg border border-slate-200 text-xs">
                  <div className="flex justify-between border-b border-slate-200 px-3 py-1.5">
                    <span>{isDocAr ? 'المجموع الفرعي' : 'Subtotal'}</span>
                    <span>{formatMoney(totals.subtotal, doc.currency, doc.lang)}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200 px-3 py-1.5">
                    <span>{isDocAr ? 'الخصم' : 'Discount'}</span>
                    <span>- {formatMoney(totals.totalDiscount, doc.currency, doc.lang)}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200 px-3 py-1.5">
                    <span>{isDocAr ? 'ضريبة القيمة المضافة' : 'VAT / Tax'}</span>
                    <span>{formatMoney(totals.totalTax, doc.currency, doc.lang)}</span>
                  </div>
                  <div
                    className="flex justify-between px-3 py-2 text-sm font-extrabold text-white"
                    style={{ backgroundColor: doc.accentColor }}
                  >
                    <span>{isDocAr ? 'الإجمالي النهائي' : 'Grand Total'}</span>
                    <span>{formatMoney(totals.grandTotal, doc.currency, doc.lang)}</span>
                  </div>
                </div>
              </div>

              {(doc.notes || doc.terms) && (
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 text-[11px] text-slate-600">
                  {doc.notes && (
                    <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5">
                      <strong className="text-slate-800">{isDocAr ? 'ملاحظات:' : 'Notes:'}</strong> {doc.notes}
                    </div>
                  )}
                  {doc.terms && (
                    <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5">
                      <strong className="text-slate-800">{isDocAr ? 'الشروط:' : 'Terms:'}</strong> {doc.terms}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Unified Undo/Redo Bar Directly Beneath Invoice Preview */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
              <HistoryControls
                canUndo={canUndo}
                canRedo={canRedo}
                onUndo={undoDoc}
                onRedo={redoDoc}
                onReset={() => resetDoc(createDefaultInvoice(doc.lang))}
                historyCount={historyCount}
                futureCount={futureCount}
                compact
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
