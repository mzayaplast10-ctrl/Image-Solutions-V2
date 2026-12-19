import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileJson2,
  FileSpreadsheet,
  Gauge,
  Globe,
  HardDrive,
  Loader2,
  Search,
  Sparkles,
  Upload,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes, loadImageFromFile } from '../../lib/imageEngine.ts';
import {
  computeSiteAuditSummary,
  estimateImageSavings,
  extractImageRefsFromHtml,
  formatAuditReportCsv,
  formatAuditReportJson,
  inferFormatFromUrlAndMime,
  type AuditedImageItem,
  type SiteAuditSummary,
} from '../../lib/siteImageAuditEngine.ts';
import { UploadSourceMenu } from '../upload/UploadSourceMenu.tsx';

type AuditMode = 'url' | 'local-files' | 'html-paste';
type IssueFilter = 'all' | 'savings' | 'legacy' | 'lazy' | 'alt';

interface ReportState {
  targetLabel: string;
  totalFoundInHtml: number;
  summary: SiteAuditSummary;
  images: AuditedImageItem[];
  sourceMode: AuditMode;
}

function triggerDownloadText(content: string, mimeType: string, filename: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function measureRealWebpBlobSize(file: File): Promise<{ webpBytes: number; width: number; height: number } | null> {
  try {
    const loaded = await loadImageFromFile(file);
    try {
      const w = loaded.image.naturalWidth || 1;
      const h = loaded.image.naturalHeight || 1;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(loaded.image, 0, 0, w, h);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/webp', 0.8)
      );
      if (!blob) return null;
      return { webpBytes: blob.size, width: w, height: h };
    } finally {
      URL.revokeObjectURL(loaded.objectUrl);
    }
  } catch {
    return null;
  }
}

export function SiteImageAuditWorkbench() {
  const { lang, t } = useApp();
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const [mode, setMode] = useState<AuditMode>('url');
  const [siteUrl, setSiteUrl] = useState('');
  const [htmlInput, setHtmlInput] = useState('');
  const [baseUrlInput, setBaseUrlInput] = useState('https://example.com');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [report, setReport] = useState<ReportState | null>(null);
  const [issueFilter, setIssueFilter] = useState<IssueFilter>('all');

  const runUrlAudit = useCallback(
    async (explicitUrl?: string) => {
      const target = (explicitUrl ?? siteUrl).trim();
      if (!target) {
        setErrorMsg(t('يرجى إدخال رابط موقعك أولاً مثل example.com', 'Please enter a website URL such as example.com'));
        return;
      }
      setErrorMsg(null);
      setIsLoading(true);
      setIssueFilter('all');

      try {
        const res = await fetch('/api/images/audit-site', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: target }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || t('تعذر فحص رابط الموقع.', 'Failed to audit website URL.'));
        }
        setReport({
          targetLabel: data.finalUrl || target,
          totalFoundInHtml: data.totalFoundInHtml ?? data.images.length,
          summary: data.summary,
          images: data.images,
          sourceMode: 'url',
        });
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t(
                'تعذر الوصول للموقع. يمكنك استخدام وضع "فحص صورك محلياً" أو لصق كود HTML.',
                'Could not reach that site. Try Local Images Batch or Paste HTML mode.'
              )
        );
      } finally {
        setIsLoading(false);
      }
    },
    [siteUrl, t]
  );

  const runLocalFilesAudit = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setErrorMsg(null);
      setIsLoading(true);
      setIssueFilter('all');

      try {
        const items: AuditedImageItem[] = [];
        for (const file of files.slice(0, 40)) {
          const inferred = inferFormatFromUrlAndMime(file.name, file.type);
          const measured = await measureRealWebpBlobSize(file);
          const baseItem = estimateImageSavings(
            {
              url: file.name,
              sourceKind: 'img',
              altText: '',
              hasAltAttribute: true,
              hasLazyLoading: true,
              hasExplicitDimensions: true,
            },
            inferred.formatLabel,
            file.type || inferred.mimeType,
            file.size,
            true
          );

          if (measured) {
            const actualWebp = measured.webpBytes;
            const actualSaved = Math.max(0, file.size - actualWebp);
            const actualPct = file.size > 0 ? Math.round((actualSaved / file.size) * 100) : 0;
            items.push({
              ...baseItem,
              estimatedWebpBytes: actualWebp,
              estimatedSavedBytes: actualSaved,
              estimatedSavedPercent: actualPct,
            });
          } else {
            items.push(baseItem);
          }
        }

        items.sort((a, b) => b.estimatedSavedBytes - a.estimatedSavedBytes);
        const summary = computeSiteAuditSummary(items);
        setReport({
          targetLabel: t(`فحص محلي (${items.length} صورة)`, `Local Folder (${items.length} images)`),
          totalFoundInHtml: items.length,
          summary,
          images: items,
          sourceMode: 'local-files',
        });
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('حدث خطأ أثناء قياس الصور محلياً.', 'Failed to measure local images.')
        );
      } finally {
        setIsLoading(false);
      }
    },
    [t]
  );

  const runHtmlAudit = useCallback(() => {
    const raw = htmlInput.trim();
    if (!raw) {
      setErrorMsg(t('الصق كود HTML يحتوي على وسوم <img> أولاً.', 'Paste HTML markup containing <img> tags first.'));
      return;
    }
    setErrorMsg(null);
    setIssueFilter('all');

    let base = baseUrlInput.trim() || 'https://example.com';
    if (!/^https?:\/\//i.test(base)) base = `https://${base}`;

    const refs = extractImageRefsFromHtml(raw, base, 60);
    if (refs.length === 0) {
      setErrorMsg(
        t('لم يتم العثور على أي صور داخل كود HTML الملصق.', 'No image URLs were found inside the pasted HTML.')
      );
      return;
    }

    const items = refs.map((ref) => {
      const inferred = inferFormatFromUrlAndMime(ref.url);
      return estimateImageSavings(ref, inferred.formatLabel, inferred.mimeType, null, true);
    });
    const summary = computeSiteAuditSummary(items);
    setReport({
      targetLabel: t('تحليل كود HTML محلياً', 'Local HTML Audit'),
      totalFoundInHtml: items.length,
      summary,
      images: items,
      sourceMode: 'html-paste',
    });
  }, [baseUrlInput, htmlInput, t]);

  const filteredImages = useMemo(() => {
    if (!report) return [];
    if (issueFilter === 'all') return report.images;
    if (issueFilter === 'savings') return report.images.filter((i) => i.estimatedSavedBytes > 0);
    if (issueFilter === 'legacy') return report.images.filter((i) => i.issues.includes('legacy-format'));
    if (issueFilter === 'lazy') return report.images.filter((i) => i.issues.includes('missing-lazy'));
    if (issueFilter === 'alt') return report.images.filter((i) => i.issues.includes('missing-alt'));
    return report.images;
  }, [issueFilter, report]);

  const scoreColor =
    !report
      ? 'text-[var(--accent-text)]'
      : report.summary.performanceScore >= 85
      ? 'text-emerald-500'
      : report.summary.performanceScore >= 60
      ? 'text-amber-500'
      : 'text-rose-500';

  return (
    <div className="space-y-6">
      {/* Mode Switcher & Input Card */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-7">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
            <Gauge className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
            {t('اكتشف توفير الصور على موقعك الإلكتروني', 'Discover Image Savings on Your Website')}
          </h2>
          <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
            {t(
              'افحص رابط موقعك أو ارفع مجلد صورك لقياس الحجم الحالي، وكشف الصيغ القديمة وملاحظات السرعة والسيو، وحساب كمية البيانات وزمن التحميل الذي يمكنك توفيره بالتحويل إلى WebP/AVIF.',
              'Analyze any public website URL, local image batch, or HTML snippet to reveal byte weights, legacy formats, missing lazy-loading/alt tags, and potential WebP/AVIF savings.'
            )}
          </p>

          <div className="mt-4 inline-flex flex-wrap justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1 gap-1">
            <button
              type="button"
              onClick={() => setMode('url')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-4 text-xs font-bold transition-colors ${
                mode === 'url'
                  ? 'brand-gradient text-white'
                  : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{t('فحص رابط موقع', 'Audit Website URL')}</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('local-files')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-4 text-xs font-bold transition-colors ${
                mode === 'local-files'
                  ? 'brand-gradient text-white'
                  : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{t('فحص صورك محلياً (قياس فعلي)', 'Local Images (Exact Measure)')}</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('html-paste')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-4 text-xs font-bold transition-colors ${
                mode === 'html-paste'
                  ? 'brand-gradient text-white'
                  : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{t('لصق كود HTML', 'Paste HTML Markup')}</span>
            </button>
          </div>
        </div>

        <div className="mx-auto mt-6 max-w-3xl">
          {mode === 'url' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runUrlAudit();
              }}
              className="space-y-3"
            >
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="text"
                  dir="ltr"
                  value={siteUrl}
                  onChange={(e) => setSiteUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="min-h-[46px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:border-[var(--btn-primary)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isLoading}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl brand-gradient px-6 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                  <span>{isLoading ? t('جارٍ فحص الصور...', 'Scanning...') : t('اكتشف التوفير الآن', 'Analyze Savings')}</span>
                </button>
              </div>
              <p className="text-center text-xs text-[var(--text-secondary)]">
                {t(
                  'يفحص الخادم الصفحة بأمان (مع حظر الروابط الداخلية وتحديد حجم القراءة) ولا يخزن أي بيانات.',
                  'Scans up to 24 public page images safely via bounded HTTP checks without storing any data.'
                )}
              </p>
            </form>
          )}

          {mode === 'local-files' && (
            <div className="rounded-xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] p-6 text-center space-y-3">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {t(
                  'اختر عدة صور من موقعك أو جهازك لحساب الحجم الفعلي بعد ضغط WebP محلياً',
                  'Select multiple images from your project to compute real browser-encoded WebP byte savings'
                )}
              </p>
              <div className="flex justify-center">
                <UploadSourceMenu
                  size="lg"
                  multiple
                  primaryLabelAr="اختر صوراً للفحص الفعلي"
                  primaryLabelEn="Choose Images to Audit"
                  onFilesSelected={(files) => void runLocalFilesAudit(files)}
                  onError={(msg) => setErrorMsg(msg)}
                />
              </div>
              {isLoading && (
                <p className="inline-flex items-center gap-2 text-xs text-[var(--accent-text)]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{t('جارٍ قياس ضغط WebP الفعلي داخل متصفحك...', 'Measuring exact local WebP savings...')}</span>
                </p>
              )}
            </div>
          )}

          {mode === 'html-paste' && (
            <div className="space-y-3">
              <input
                type="text"
                dir="ltr"
                value={baseUrlInput}
                onChange={(e) => setBaseUrlInput(e.target.value)}
                placeholder="https://your-site.com"
                className="min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 text-xs text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
              />
              <textarea
                dir="ltr"
                rows={5}
                value={htmlInput}
                onChange={(e) => setHtmlInput(e.target.value)}
                placeholder={'<img src="/hero.png" />\n<img src="/banner.jpg" loading="lazy" alt="Banner" width="1200" height="600" />'}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono-tabular text-xs text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={runHtmlAudit}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl brand-gradient px-5 text-xs font-bold text-white"
                >
                  <Search className="h-4 w-4" />
                  <span>{t('تحليل وسوم الصور (HTML)', 'Audit HTML Images')}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-400">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Results Dashboard */}
      {report && (
        <div className="space-y-6">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
                <span>{t('مؤشر كفاءة الصور', 'Image Score')}</span>
                <Gauge className="h-4 w-4 text-[var(--accent-text)]" />
              </div>
              <p className={`mt-2 font-mono-tabular text-3xl font-bold ${scoreColor}`}>
                {report.summary.performanceScore}
                <span className="text-sm font-semibold text-[var(--text-secondary)]"> / 100</span>
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {t(
                  `فُحصت ${report.summary.inspectedCount} صورة (من أصل ${report.totalFoundInHtml})`,
                  `Inspected ${report.summary.inspectedCount} of ${report.totalFoundInHtml} found`
                )}
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
                <span>{t('الحجم الحالي للصور', 'Current Image Weight')}</span>
                <HardDrive className="h-4 w-4 text-[var(--accent-text)]" />
              </div>
              <p className="mt-2 font-mono-tabular text-2xl font-bold text-[var(--text-primary)]">
                {report.summary.knownSizeCount > 0 ? formatBytes(report.summary.totalCurrentBytes) : '—'}
              </p>
              <p className="mt-1 font-mono-tabular text-xs text-[var(--text-secondary)]">
                {report.summary.knownSizeCount > 0
                  ? t(
                      `بعد WebP: ${formatBytes(report.summary.totalEstimatedWebpBytes)}`,
                      `Est. WebP: ${formatBytes(report.summary.totalEstimatedWebpBytes)}`
                    )
                  : t('تحليل الخصائص والوسوم', 'Tag & format analysis')}
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
                <span>{t('التوفير المتوقع (WebP)', 'Potential Savings (WebP)')}</span>
                <Zap className="h-4 w-4 text-emerald-500" />
              </div>
              <p className="mt-2 font-mono-tabular text-2xl font-bold text-emerald-500">
                {report.summary.knownSizeCount > 0
                  ? `-${formatBytes(report.summary.totalSavedBytes)} (${report.summary.savingsPercent}%)`
                  : '—'}
              </p>
              <p className="mt-1 font-mono-tabular text-xs text-[var(--text-secondary)]">
                {report.summary.estimated3gSavedSeconds > 0
                  ? t(
                      `أسرع بنحو ${report.summary.estimated3gSavedSeconds}ث على 3G`,
                      `~${report.summary.estimated3gSavedSeconds}s faster on 3G`
                    )
                  : t('جاهز للتحويل والتخفيف', 'Ready to optimize')}
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
                <span>{t('ملاحظات التحسين والسيو', 'Format & SEO Signals')}</span>
                <CheckCircle2 className="h-4 w-4 text-amber-500" />
              </div>
              <div className="mt-2 space-y-1 text-xs font-mono-tabular text-[var(--text-primary)]">
                <p>{t(`صيغ قديمة: ${report.summary.legacyFormatCount}`, `Legacy format: ${report.summary.legacyFormatCount}`)}</p>
                <p>{t(`بدون lazy loading: ${report.summary.missingLazyCount}`, `Missing lazy: ${report.summary.missingLazyCount}`)}</p>
                <p>{t(`بدون نص alt: ${report.summary.missingAltCount}`, `Missing alt: ${report.summary.missingAltCount}`)}</p>
              </div>
            </div>
          </div>

          {/* Direct Action Callout linking to our live tools */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--btn-primary)]/40 bg-[var(--purple-panel)]/25 p-5">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {t('ابدأ تقليل حجم صور موقعك الآن مجاناً داخل متصفحك', 'Optimize & Convert These Images Right Now')}
              </h3>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {t(
                  'استخدم أدوات الضغط والتحويل الجماعي المدمجة في المنصة دون رفع ملفاتك.',
                  'Jump directly into our local Bulk Processor, Compressor, or Converter.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/bulk-image-processor"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg brand-gradient px-4 text-xs font-bold text-white"
              >
                <span>{t('المعالجة الجماعية للصور', 'Bulk Processor')}</span>
                <ArrowIcon className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/image-converter"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <span>{t('تحويل إلى WebP/AVIF', 'Convert to WebP')}</span>
              </Link>
              <Link
                to="/compress-image"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <span>{t('ضغط الصور', 'Compress Image')}</span>
              </Link>
            </div>
          </div>

          {/* Filter Bar & Export Buttons */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', ar: `الكل (${report.images.length})`, en: `All (${report.images.length})` },
                    { id: 'savings', ar: 'قابلة للتوفير', en: 'Can Save Bytes' },
                    { id: 'legacy', ar: `صيغ قديمة (${report.summary.legacyFormatCount})`, en: `Legacy (${report.summary.legacyFormatCount})` },
                    { id: 'lazy', ar: `بدون lazy (${report.summary.missingLazyCount})`, en: `No Lazy (${report.summary.missingLazyCount})` },
                    { id: 'alt', ar: `بدون alt (${report.summary.missingAltCount})`, en: `No Alt (${report.summary.missingAltCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setIssueFilter(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                      issueFilter === tab.id
                        ? 'bg-[var(--btn-primary)] text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    {t(tab.ar, tab.en)}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    triggerDownloadText(
                      formatAuditReportCsv(report.images),
                      'text/csv;charset=utf-8',
                      'website-image-savings.csv'
                    )
                  }
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerDownloadText(
                      formatAuditReportJson(report.targetLabel, report.summary, report.images),
                      'application/json;charset=utf-8',
                      'website-image-savings.json'
                    )
                  }
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <FileJson2 className="h-3.5 w-3.5 text-sky-400" />
                  <span>JSON</span>
                </button>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-4 py-3 text-start font-bold">{t('الصورة والرابط', 'Image / Asset')}</th>
                    <th className="px-4 py-3 text-start font-bold">{t('الصيغة', 'Format')}</th>
                    <th className="px-4 py-3 text-start font-bold">{t('الحجم الحالي', 'Current')}</th>
                    <th className="px-4 py-3 text-start font-bold">
                      {report.sourceMode === 'local-files'
                        ? t('بعد WebP (فعلي)', 'Actual WebP')
                        : t('بعد WebP (متوقع)', 'Est. WebP')}
                    </th>
                    <th className="px-4 py-3 text-start font-bold">{t('التوفير', 'Savings')}</th>
                    <th className="px-4 py-3 text-start font-bold">{t('الملاحظات', 'Signals')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredImages.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-xs text-[var(--text-secondary)]">
                        {t('لا توجد صور مطابقة لهذا الفلتر.', 'No images match this filter.')}
                      </td>
                    </tr>
                  ) : (
                    filteredImages.map((img, idx) => (
                      <tr key={`${img.url}-${idx}`} className="hover:bg-[var(--bg-page)]/50">
                        <td className="max-w-[280px] px-4 py-3">
                          <p className="truncate font-mono-tabular text-xs font-semibold text-[var(--text-primary)]" dir="ltr" title={img.url}>
                            {img.url}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                            {img.sourceKind}
                          </p>
                        </td>
                        <td className="px-4 py-3 font-mono-tabular text-xs font-bold">
                          <span className={img.isModernFormat ? 'text-emerald-500' : 'text-amber-500'}>
                            {img.formatLabel}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono-tabular text-xs text-[var(--text-primary)]">
                          {img.sizeKnown && img.sizeBytes !== null ? formatBytes(img.sizeBytes) : '—'}
                        </td>
                        <td className="px-4 py-3 font-mono-tabular text-xs text-[var(--text-primary)]">
                          {img.estimatedWebpBytes !== null ? formatBytes(img.estimatedWebpBytes) : '—'}
                        </td>
                        <td className="px-4 py-3 font-mono-tabular text-xs font-bold">
                          {img.estimatedSavedBytes > 0 ? (
                            <span className="text-emerald-500">
                              -{formatBytes(img.estimatedSavedBytes)} ({img.estimatedSavedPercent}%)
                            </span>
                          ) : (
                            <span className="text-[var(--text-secondary)]">0%</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[11px] text-[var(--text-secondary)]">
                          {img.issues.length === 0 ? (
                            <span className="font-semibold text-emerald-500">{t('محسّنة جيداً', 'Optimized')}</span>
                          ) : (
                            img.issues
                              .map((issue) =>
                                issue === 'legacy-format'
                                  ? t('صيغة قديمة', 'Legacy')
                                  : issue === 'oversized'
                                  ? t('حجم كبير', 'Oversized')
                                  : issue === 'missing-lazy'
                                  ? t('بدون lazy', 'No lazy')
                                  : issue === 'missing-dims'
                                  ? t('بدون أبعاد', 'No dims')
                                  : t('بدون alt', 'No alt')
                              )
                              .join(' · ')
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {report.sourceMode === 'url' && (
              <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-page)]/60 px-5 py-3 text-[11px] text-[var(--text-secondary)]">
                <span>
                  {t(
                    'ملاحظة: الأرقام لروابط المواقع تقديرية قياسية؛ للقياس الدقيق بالبايت لكل صورة استخدم تبويب "فحص صورك محلياً".',
                    'Note: Remote URL WebP sizes are conservative format heuristics. For exact byte savings, switch to Local Images.'
                  )}
                </span>
                <Download className="h-3.5 w-3.5 shrink-0 opacity-60" />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
