export type InvoiceDocType = 'invoice' | 'quote';
export type InvoiceLang = 'ar' | 'en';
export type InvoiceCurrency = 'SAR' | 'USD' | 'EUR' | 'AED' | 'EGP' | 'GBP' | 'KWD' | 'QAR';

export interface InvoiceParty {
  name: string;
  taxId: string;
  email: string;
  phone: string;
  address: string;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  taxPercent: number;
}

export interface InvoiceDocument {
  docType: InvoiceDocType;
  lang: InvoiceLang;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  currency: InvoiceCurrency;
  logoDataUrl: string | null;
  accentColor: string;
  seller: InvoiceParty;
  client: InvoiceParty;
  items: InvoiceLineItem[];
  notes: string;
  terms: string;
}

export interface ComputedLineItem extends InvoiceLineItem {
  grossAmount: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  lineTotal: number;
}

export interface InvoiceTotals {
  lines: ComputedLineItem[];
  subtotal: number;
  totalDiscount: number;
  totalTaxable: number;
  totalTax: number;
  grandTotal: number;
}

export const CURRENCY_META: Record<InvoiceCurrency, { symbolAr: string; symbolEn: string; labelAr: string; labelEn: string }> = {
  SAR: { symbolAr: 'ر.س', symbolEn: 'SAR', labelAr: 'ريال سعودي (SAR)', labelEn: 'Saudi Riyal (SAR)' },
  AED: { symbolAr: 'د.إ', symbolEn: 'AED', labelAr: 'درهم إماراتي (AED)', labelEn: 'UAE Dirham (AED)' },
  EGP: { symbolAr: 'ج.م', symbolEn: 'EGP', labelAr: 'جنيه مصري (EGP)', labelEn: 'Egyptian Pound (EGP)' },
  USD: { symbolAr: '$', symbolEn: '$', labelAr: 'دولار أمريكي (USD)', labelEn: 'US Dollar (USD)' },
  EUR: { symbolAr: '€', symbolEn: '€', labelAr: 'يورو (EUR)', labelEn: 'Euro (EUR)' },
  GBP: { symbolAr: '£', symbolEn: '£', labelAr: 'جنيه إسترليني (GBP)', labelEn: 'British Pound (GBP)' },
  KWD: { symbolAr: 'د.ك', symbolEn: 'KWD', labelAr: 'دينار كويتي (KWD)', labelEn: 'Kuwaiti Dinar (KWD)' },
  QAR: { symbolAr: 'ر.ق', symbolEn: 'QAR', labelAr: 'ريال قطري (QAR)', labelEn: 'Qatari Riyal (QAR)' },
};

function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function calculateInvoiceTotals(items: InvoiceLineItem[]): InvoiceTotals {
  let subtotal = 0;
  let totalDiscount = 0;
  let totalTaxable = 0;
  let totalTax = 0;
  let grandTotal = 0;

  const lines: ComputedLineItem[] = items.map((item) => {
    const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);
    const unitPrice = Math.max(0, Number.isFinite(item.unitPrice) ? item.unitPrice : 0);
    const discountPercent = clamp(item.discountPercent, 0, 100);
    const taxPercent = clamp(item.taxPercent, 0, 100);

    const grossAmount = roundMoney(qty * unitPrice);
    const discountAmount = roundMoney((grossAmount * discountPercent) / 100);
    const taxableAmount = roundMoney(Math.max(0, grossAmount - discountAmount));
    const taxAmount = roundMoney((taxableAmount * taxPercent) / 100);
    const lineTotal = roundMoney(taxableAmount + taxAmount);

    subtotal = roundMoney(subtotal + grossAmount);
    totalDiscount = roundMoney(totalDiscount + discountAmount);
    totalTaxable = roundMoney(totalTaxable + taxableAmount);
    totalTax = roundMoney(totalTax + taxAmount);
    grandTotal = roundMoney(grandTotal + lineTotal);

    return {
      ...item,
      quantity: qty,
      unitPrice,
      discountPercent,
      taxPercent,
      grossAmount,
      discountAmount,
      taxableAmount,
      taxAmount,
      lineTotal,
    };
  });

  return {
    lines,
    subtotal,
    totalDiscount,
    totalTaxable,
    totalTax,
    grandTotal,
  };
}

export function formatMoney(amount: number, currency: InvoiceCurrency, lang: InvoiceLang): string {
  const num = roundMoney(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const sym = lang === 'ar' ? CURRENCY_META[currency].symbolAr : CURRENCY_META[currency].symbolEn;
  return lang === 'ar' ? `${num} ${sym}` : `${sym} ${num}`;
}

export function escapeHtml(input: string): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeLogoDataUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function createDefaultInvoice(lang: InvoiceLang = 'ar'): InvoiceDocument {
  const today = new Date();
  const due = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000);
  const iso = (d: Date) => d.toISOString().slice(0, 10);

  if (lang === 'en') {
    return {
      docType: 'invoice',
      lang: 'en',
      invoiceNumber: 'INV-2026-001',
      issueDate: iso(today),
      dueDate: iso(due),
      currency: 'USD',
      logoDataUrl: null,
      accentColor: '#7c3aed',
      seller: {
        name: 'Horizon Digital Studio',
        taxId: 'TAX-310948271600003',
        email: 'billing@horizon-studio.example',
        phone: '+1 555 204 8890',
        address: '420 Market Street, Suite 300, San Francisco, CA',
      },
      client: {
        name: 'Noor Retail Group',
        taxId: 'TAX-300412891000003',
        email: 'accounts@noor-retail.example',
        phone: '+1 555 771 3340',
        address: '88 Commerce Blvd, Austin, TX',
      },
      items: [
        {
          id: 'item-1',
          description: 'Brand Identity & Design System Package',
          quantity: 1,
          unitPrice: 1800,
          discountPercent: 10,
          taxPercent: 15,
        },
        {
          id: 'item-2',
          description: 'Responsive Landing Page Development',
          quantity: 2,
          unitPrice: 650,
          discountPercent: 0,
          taxPercent: 15,
        },
      ],
      notes: 'Thank you for your business. Please reference the invoice number with your payment.',
      terms: 'Payment due within 14 days from issue date via bank transfer.',
    };
  }

  return {
    docType: 'invoice',
    lang: 'ar',
    invoiceNumber: 'INV-2026-001',
    issueDate: iso(today),
    dueDate: iso(due),
    currency: 'SAR',
    logoDataUrl: null,
    accentColor: '#7c3aed',
    seller: {
      name: 'استوديو أفق للحلول الرقمية',
      taxId: '310948271600003',
      email: 'billing@ofoq-studio.example',
      phone: '+966 50 123 4567',
      address: 'الرياض، طريق الملك فهد، المملكة العربية السعودية',
    },
    client: {
      name: 'شركة نور للتجارة الحديثة',
      taxId: '300412891000003',
      email: 'finance@noor-trade.example',
      phone: '+966 55 987 6543',
      address: 'جدة، حي الروضة، المملكة العربية السعودية',
    },
    items: [
      {
        id: 'item-1',
        description: 'تصميم الهوية البصرية ونظام التصميم الكامل',
        quantity: 1,
        unitPrice: 3500,
        discountPercent: 10,
        taxPercent: 15,
      },
      {
        id: 'item-2',
        description: 'تطوير صفحات هبوط متجاوبة بالعربية والإنجليزية',
        quantity: 2,
        unitPrice: 1200,
        discountPercent: 0,
        taxPercent: 15,
      },
    ],
    notes: 'شكرًا لتعاملكم معنا. يرجى ذكر رقم الفاتورة عند التحويل البنكي.',
    terms: 'تستحق الفاتورة خلال 14 يومًا من تاريخ الإصدار.',
  };
}

export function buildInvoicePrintableHtml(doc: InvoiceDocument, totals: InvoiceTotals): string {
  const isAr = doc.lang === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const accent = /^#[0-9a-fA-F]{6}$/.test(doc.accentColor) ? doc.accentColor : '#7c3aed';
  const safeLogo = sanitizeLogoDataUrl(doc.logoDataUrl);
  const titleLabel =
    doc.docType === 'invoice'
      ? isAr
        ? 'فاتورة ضريبية'
        : 'TAX INVOICE'
      : isAr
      ? 'عرض سعر'
      : 'PRICE QUOTE';

  const rowsHtml = totals.lines
    .map(
      (line, idx) => `
      <tr>
        <td style="text-align:center;color:#64748b;">${idx + 1}</td>
        <td style="font-weight:600;color:#0f172a;">${escapeHtml(line.description || '-')}</td>
        <td style="text-align:center;">${line.quantity}</td>
        <td style="text-align:center;">${escapeHtml(formatMoney(line.unitPrice, doc.currency, doc.lang))}</td>
        <td style="text-align:center;">${line.discountPercent}%</td>
        <td style="text-align:center;">${line.taxPercent}%</td>
        <td style="text-align:${isAr ? 'left' : 'right'};font-weight:700;color:#0f172a;">${escapeHtml(formatMoney(line.lineTotal, doc.currency, doc.lang))}</td>
      </tr>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="${doc.lang}" dir="${dir}">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(titleLabel)} - ${escapeHtml(doc.invoiceNumber)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 0;
    font-family: 'Cairo', 'Tajawal', 'Inter', Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    line-height: 1.5;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .sheet { max-width: 820px; margin: 0 auto; padding: 24px; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; border-bottom: 3px solid ${accent}; padding-bottom: 18px; }
  .logo { max-height: 64px; max-width: 180px; object-fit: contain; margin-bottom: 8px; display: block; }
  .doc-badge { display: inline-block; background: ${accent}; color: #fff; padding: 6px 14px; border-radius: 6px; font-weight: 800; font-size: 16px; }
  .meta-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 12px; font-size: 12px; }
  .meta-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; }
  .parties { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-top: 20px; }
  .party { border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; background: #fcfcfd; }
  .party h3 { margin: 0 0 8px 0; font-size: 12px; color: ${accent}; text-transform: uppercase; }
  .party p { margin: 2px 0; font-size: 13px; color: #334155; }
  table { width: 100%; border-collapse: collapse; margin-top: 22px; font-size: 12.5px; }
  th { background: ${accent}; color: #fff; padding: 9px 8px; text-align: center; font-weight: 700; }
  th:nth-child(2) { text-align: ${isAr ? 'right' : 'left'}; }
  td { border-bottom: 1px solid #e2e8f0; padding: 9px 8px; }
  .summary-wrap { display: flex; justify-content: flex-end; margin-top: 18px; }
  .summary { width: 310px; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; font-size: 13px; }
  .summary-row { display: flex; justify-content: space-between; padding: 8px 12px; border-bottom: 1px solid #e2e8f0; }
  .summary-total { background: ${accent}; color: #fff; font-weight: 800; font-size: 15px; border-bottom: none; }
  .footer-notes { margin-top: 22px; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; font-size: 12px; color: #475569; }
  .note-box { background: #f8fafc; border-radius: 6px; padding: 10px 12px; border: 1px solid #e2e8f0; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div>
        ${safeLogo ? `<img src="${safeLogo}" alt="Logo" class="logo" />` : ''}
        <div style="font-size:20px;font-weight:800;color:#0f172a;">${escapeHtml(doc.seller.name)}</div>
        ${doc.seller.taxId ? `<div style="font-size:12px;color:#475569;">${isAr ? 'الرقم الضريبي:' : 'Tax ID:'} ${escapeHtml(doc.seller.taxId)}</div>` : ''}
      </div>
      <div style="text-align:${isAr ? 'left' : 'right'};">
        <div class="doc-badge">${escapeHtml(titleLabel)}</div>
        <div style="margin-top:8px;font-size:14px;font-weight:700;">#${escapeHtml(doc.invoiceNumber)}</div>
      </div>
    </div>

    <div class="meta-grid">
      <div class="meta-box"><strong>${isAr ? 'تاريخ الإصدار:' : 'Issue Date:'}</strong> ${escapeHtml(doc.issueDate)}</div>
      <div class="meta-box"><strong>${isAr ? 'تاريخ الاستحقاق:' : 'Due Date:'}</strong> ${escapeHtml(doc.dueDate)}</div>
      <div class="meta-box"><strong>${isAr ? 'العملة:' : 'Currency:'}</strong> ${escapeHtml(doc.currency)}</div>
    </div>

    <div class="parties">
      <div class="party">
        <h3>${isAr ? 'بيانات البائع / المُصدر' : 'From (Seller)'}</h3>
        <p style="font-weight:700;color:#0f172a;">${escapeHtml(doc.seller.name)}</p>
        ${doc.seller.address ? `<p>${escapeHtml(doc.seller.address)}</p>` : ''}
        ${doc.seller.phone ? `<p dir="ltr" style="text-align:${isAr ? 'right' : 'left'};">${escapeHtml(doc.seller.phone)}</p>` : ''}
        ${doc.seller.email ? `<p>${escapeHtml(doc.seller.email)}</p>` : ''}
      </div>
      <div class="party">
        <h3>${isAr ? 'بيانات العميل' : 'Bill To (Client)'}</h3>
        <p style="font-weight:700;color:#0f172a;">${escapeHtml(doc.client.name)}</p>
        ${doc.client.taxId ? `<p>${isAr ? 'الرقم الضريبي:' : 'Tax ID:'} ${escapeHtml(doc.client.taxId)}</p>` : ''}
        ${doc.client.address ? `<p>${escapeHtml(doc.client.address)}</p>` : ''}
        ${doc.client.phone ? `<p dir="ltr" style="text-align:${isAr ? 'right' : 'left'};">${escapeHtml(doc.client.phone)}</p>` : ''}
        ${doc.client.email ? `<p>${escapeHtml(doc.client.email)}</p>` : ''}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:40px;">#</th>
          <th>${isAr ? 'الوصف / البند' : 'Description'}</th>
          <th style="width:65px;">${isAr ? 'الكمية' : 'Qty'}</th>
          <th style="width:105px;">${isAr ? 'سعر الوحدة' : 'Unit Price'}</th>
          <th style="width:65px;">${isAr ? 'الخصم' : 'Disc.'}</th>
          <th style="width:65px;">${isAr ? 'الضريبة' : 'VAT'}</th>
          <th style="width:120px;">${isAr ? 'الإجمالي' : 'Total'}</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="summary-wrap">
      <div class="summary">
        <div class="summary-row"><span>${isAr ? 'المجموع الفرعي' : 'Subtotal'}</span><span>${escapeHtml(formatMoney(totals.subtotal, doc.currency, doc.lang))}</span></div>
        <div class="summary-row"><span>${isAr ? 'إجمالي الخصم' : 'Discount'}</span><span>- ${escapeHtml(formatMoney(totals.totalDiscount, doc.currency, doc.lang))}</span></div>
        <div class="summary-row"><span>${isAr ? 'الخاضع للضريبة' : 'Taxable Amount'}</span><span>${escapeHtml(formatMoney(totals.totalTaxable, doc.currency, doc.lang))}</span></div>
        <div class="summary-row"><span>${isAr ? 'ضريبة القيمة المضافة' : 'VAT / Tax'}</span><span>${escapeHtml(formatMoney(totals.totalTax, doc.currency, doc.lang))}</span></div>
        <div class="summary-row summary-total"><span>${isAr ? 'الإجمالي النهائي' : 'Grand Total'}</span><span>${escapeHtml(formatMoney(totals.grandTotal, doc.currency, doc.lang))}</span></div>
      </div>
    </div>

    ${(doc.notes || doc.terms) ? `
    <div class="footer-notes">
      ${doc.notes ? `<div class="note-box"><strong>${isAr ? 'ملاحظات:' : 'Notes:'}</strong><br/>${escapeHtml(doc.notes)}</div>` : ''}
      ${doc.terms ? `<div class="note-box"><strong>${isAr ? 'الشروط والأحكام:' : 'Terms:'}</strong><br/>${escapeHtml(doc.terms)}</div>` : ''}
    </div>` : ''}
  </div>
</body>
</html>`;
}
