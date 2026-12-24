import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  QrCode,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes, loadImageFromSrc } from '../../lib/imageEngine.ts';
import {
  MAX_HOSTED_IMAGE_BYTES,
  buildImageLinkSnippets,
  formatRemainingTime,
  parseHostedHistory,
  type HostedImageHistoryItem,
  type HostedTtlHours,
} from '../../lib/imageToLinkEngine.ts';
import { UploadSourceMenu } from '../upload/UploadSourceMenu.tsx';

type SnippetTab = 'directUrl' | 'htmlTag' | 'markdown' | 'bbcode' | 'cssBackground';
type UploadOptimizeMode = 'original' | 'webp';

const HISTORY_STORAGE_KEY = 'image_solutions_hosted_links_v1';

interface UploadedApiResponse {
  id: string;
  url: string;
  deleteToken: string;
  mimeType: string;
  ext: string;
  formatLabel: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  altText: string;
  createdAt: number;
  expiresAt: number;
  error?: string;
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(blob);
  });
}

async function maybeCompressToWebp(
  file: Blob,
  dims: { w: number; h: number }
): Promise<{ dataUrl: string; mimeType: string; sizeBytes: number }> {
  const maxEdge = 2000;
  let targetW = dims.w || 1200;
  let targetH = dims.h || 800;
  if (targetW > maxEdge || targetH > maxEdge) {
    const ratio = Math.min(maxEdge / targetW, maxEdge / targetH);
    targetW = Math.round(targetW * ratio);
    targetH = Math.round(targetH * ratio);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageFromSrc(objectUrl);
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const webpBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/webp', 0.84)
    );
    if (!webpBlob) throw new Error('WebP encoding unavailable');
    const dataUrl = await readBlobAsDataUrl(webpBlob);
    return { dataUrl, mimeType: 'image/webp', sizeBytes: webpBlob.size };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ImageToLinkWorkbench() {
  const { lang, t } = useApp();

  const [ttlHours, setTtlHours] = useState<HostedTtlHours>(24);
  const [optimizeMode, setOptimizeMode] = useState<UploadOptimizeMode>('original');
  const [altText, setAltText] = useState('');

  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [activeResult, setActiveResult] = useState<HostedImageHistoryItem | null>(null);
  const [snippetTab, setSnippetTab] = useState<SnippetTab>('directUrl');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [history, setHistory] = useState<HostedImageHistoryItem[]>(() => {
    try {
      return parseHostedHistory(localStorage.getItem(HISTORY_STORAGE_KEY));
    } catch {
      return [];
    }
  });

  const persistHistory = useCallback((items: HostedImageHistoryItem[]) => {
    setHistory(items);
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items.slice(0, 15)));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const copyText = useCallback((value: string, key: string) => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
  }, []);

  useEffect(() => {
    if (!activeResult) {
      setQrDataUrl(null);
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(activeResult.url, {
      width: 220,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [activeResult]);

  const uploadImageBlob = useCallback(
    async (blob: Blob, fileName: string) => {
      setErrorMsg(null);
      setStatusMsg(null);

      const lowerName = fileName.toLowerCase();
      if (blob.type === 'image/svg+xml' || lowerName.endsWith('.svg')) {
        setErrorMsg(
          t(
            'لحماية المستخدمين، يُسمح برفع الصور النقطية (JPG / PNG / WebP / GIF) فقط لإنشاء روابط عامة. لتحويل SVG إلى كود ثابت استخدم أداة Base64.',
            'For security, only raster images (JPG, PNG, WebP, GIF) can be hosted as public links. For SVG snippets, use the Base64 tool.'
          )
        );
        return;
      }

      setIsUploading(true);
      try {
        const previewUrl = URL.createObjectURL(blob);
        let dims = { w: 0, h: 0 };
        try {
          const img = await loadImageFromSrc(previewUrl);
          dims = { w: img.naturalWidth || 0, h: img.naturalHeight || 0 };
        } finally {
          URL.revokeObjectURL(previewUrl);
        }

        let payloadDataUrl: string;
        if (optimizeMode === 'webp' && blob.type !== 'image/gif') {
          try {
            const compressed = await maybeCompressToWebp(blob, dims);
            payloadDataUrl = compressed.dataUrl;
          } catch {
            payloadDataUrl = await readBlobAsDataUrl(blob);
          }
        } else {
          if (blob.size > MAX_HOSTED_IMAGE_BYTES) {
            throw new Error(
              t(
                'حجم الصورة يتجاوز 5 ميجابايت. فعّل خيار «ضغط ذكي WebP» لتقليل الحجم تلقائياً أو اختر صورة أصغر.',
                'Image exceeds 5 MB. Enable Smart WebP optimization to shrink it automatically or choose a smaller file.'
              )
            );
          }
          payloadDataUrl = await readBlobAsDataUrl(blob);
        }

        const cleanAlt = altText.trim() || fileName.replace(/\.[^.]+$/, '') || 'image';

        const resp = await fetch('/api/images/host', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageDataUrl: payloadDataUrl,
            altText: cleanAlt,
            ttlHours,
            width: dims.w || undefined,
            height: dims.h || undefined,
          }),
        });

        const data = (await resp.json()) as UploadedApiResponse;
        if (!resp.ok || !data.url || !data.id) {
          throw new Error(
            data.error ||
              t('تعذر رفع الصورة وإنشاء الرابط حالياً.', 'Failed to upload image and generate a shareable link.')
          );
        }

        const item: HostedImageHistoryItem = {
          id: data.id,
          url: data.url,
          deleteToken: data.deleteToken,
          fileName,
          mimeType: data.mimeType,
          formatLabel: data.formatLabel,
          sizeBytes: data.sizeBytes,
          width: data.width,
          height: data.height,
          altText: data.altText || cleanAlt,
          createdAt: data.createdAt,
          expiresAt: data.expiresAt,
        };

        setActiveResult(item);
        setSnippetTab('directUrl');
        persistHistory([item, ...history.filter((h) => h.id !== item.id)]);
        setStatusMsg(t('تم إنشاء الرابط المباشر بنجاح!', 'Direct shareable link created successfully!'));
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('حدث خطأ أثناء رفع الصورة.', 'An error occurred while uploading the image.')
        );
      } finally {
        setIsUploading(false);
      }
    },
    [altText, history, optimizeMode, persistHistory, t, ttlHours]
  );

  const handleFilesSelected = useCallback(
    async (files: File[]) => {
      const file = files[0];
      if (!file) return;
      await uploadImageBlob(file, file.name);
    },
    [uploadImageBlob]
  );

  // Support Ctrl+V pasting an image directly from clipboard
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void uploadImageBlob(file, `pasted-image.${file.type.split('/')[1] || 'png'}`);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [uploadImageBlob]);

  const loadSampleImage = useCallback(async () => {
    setErrorMsg(null);
    try {
      const resp = await fetch('/src/assets/images/sample_product_studio_1797357890560.jpg');
      const blob = await resp.blob();
      await uploadImageBlob(blob, 'product-studio.jpg');
    } catch {
      setErrorMsg(t('تعذر تحميل صورة العينة.', 'Failed to load sample image.'));
    }
  }, [t, uploadImageBlob]);

  const deleteLink = useCallback(
    async (item: HostedImageHistoryItem) => {
      setDeletingId(item.id);
      setErrorMsg(null);
      try {
        const resp = await fetch(`/api/images/host/${encodeURIComponent(item.id)}`, {
          method: 'DELETE',
          headers: { 'x-delete-token': item.deleteToken },
        });
        if (!resp.ok && resp.status !== 404) {
          const body = (await resp.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || t('تعذر حذف الرابط من الخادم.', 'Could not delete link from server.'));
        }
        const nextHistory = history.filter((h) => h.id !== item.id);
        persistHistory(nextHistory);
        if (activeResult?.id === item.id) {
          setActiveResult(null);
        }
        setStatusMsg(t('تم حذف الصورة والرابط نهائياً.', 'Image and link permanently deleted.'));
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : t('تعذر حذف الرابط.', 'Failed to delete link.')
        );
      } finally {
        setDeletingId(null);
      }
    },
    [activeResult?.id, history, persistHistory, t]
  );

  const snippets = useMemo(() => {
    if (!activeResult) return null;
    return buildImageLinkSnippets(
      activeResult.url,
      activeResult.altText,
      activeResult.width,
      activeResult.height
    );
  }, [activeResult]);

  const activeSnippetText = snippets ? snippets[snippetTab] : '';

  const downloadQrCode = useCallback(() => {
    if (!qrDataUrl || !activeResult) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `image-link-qr-${activeResult.id}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, [activeResult, qrDataUrl]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
          <Link2 className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('محول الصورة إلى رابط مباشر (Image → URL)', 'Image to Shareable URL Converter')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'ارفع أي صورة أو الصقها مباشرة (Ctrl+V) للحصول على رابط مباشر جاهز للمشاركة وأكواد HTML وMarkdown وBBCode وCSS ورمز QR، مع خيار حذف الرابط في أي وقت.',
            'Upload or paste (Ctrl+V) any image to get a direct shareable link plus HTML, Markdown, BBCode, CSS snippets, and a QR code—with instant link deletion anytime.'
          )}
        </p>
      </div>

      {/* Upload Options Strip */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:grid-cols-3">
        <div>
          <label className="block text-xs font-bold text-[var(--text-primary)]">
            {t('مدة صلاحية الرابط', 'Link Expiration')}
          </label>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {(
              [
                { val: 1, labelAr: 'ساعة', labelEn: '1 Hour' },
                { val: 24, labelAr: '24 ساعة', labelEn: '24 Hours' },
                { val: 168, labelAr: '7 أيام', labelEn: '7 Days' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.val}
                type="button"
                onClick={() => setTtlHours(opt.val)}
                className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                  ttlHours === opt.val
                    ? 'bg-[var(--btn-primary)] text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {t(opt.labelAr, opt.labelEn)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[var(--text-primary)]">
            {t('جودة وحجم الرفع', 'Upload Format Mode')}
          </label>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'original', labelAr: 'الأصلية كما هي', labelEn: 'Keep Original' },
                { id: 'webp', labelAr: 'ضغط ذكي WebP', labelEn: 'Optimize WebP' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setOptimizeMode(mode.id)}
                className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                  optimizeMode === mode.id
                    ? 'bg-[var(--btn-primary)] text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {t(mode.labelAr, mode.labelEn)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="image-link-alt" className="block text-xs font-bold text-[var(--text-primary)]">
            {t('النص البديل Alt (اختياري للـ HTML/Markdown)', 'Alt Text (Optional for HTML/Markdown)')}
          </label>
          <input
            id="image-link-alt"
            type="text"
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            maxLength={120}
            placeholder={t('مثال: صورة منتج جديد', 'e.g. New product photo')}
            className="mt-2 min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:border-[var(--btn-primary)] focus:outline-none"
          />
        </div>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFilesSelected(Array.from(e.dataTransfer.files || []));
        }}
        className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
          isDragging
            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
        }`}
      >
        {isUploading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-4">
            <Loader2 className="h-8 w-8 animate-spin text-[var(--accent-text)]" />
            <p className="text-sm font-bold text-[var(--text-primary)]">
              {t('جاري رفع الصورة وتوليد الرابط المباشر...', 'Uploading image and creating shareable link...')}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--bg-page)] text-[var(--accent-text)]">
              <Upload className="h-6 w-6" />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <UploadSourceMenu
                size="lg"
                primaryLabelAr="اختر صورة لتحويلها إلى رابط"
                primaryLabelEn="Choose Image to Get Link"
                onFilesSelected={(files) => void handleFilesSelected(files)}
                onError={(msg) => setErrorMsg(msg)}
              />
              <button
                type="button"
                onClick={() => void loadSampleImage()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
                <span>{t('تجربة بصورة عينة', 'Try Sample Image')}</span>
              </button>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              {t(
                'يدعم JPG وPNG وWebP وGIF حتى 5 ميجابايت — أو اسحب الصورة هنا أو اضغط Ctrl+V للصقها مباشرة.',
                'Supports JPG, PNG, WebP, and GIF up to 5 MB — drag & drop or press Ctrl+V to paste directly.'
              )}
            </p>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-400">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && !errorMsg && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-sm font-semibold text-emerald-500">
          <Check className="h-4 w-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Active Result Panel */}
      {activeResult && snippets && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Preview + QR */}
          <div className="space-y-4 lg:sticky lg:top-[72px] lg:col-span-4 lg:self-start">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div
                className="flex h-52 items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, rgba(148,163,184,0.12) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.12) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.12) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.12) 75%)',
                  backgroundSize: '20px 20px',
                  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                }}
              >
                <img
                  src={activeResult.url}
                  alt={activeResult.altText}
                  className="max-h-full max-w-full rounded-md object-contain"
                />
              </div>

              <div className="mt-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">{t('الصيغة والأبعاد:', 'Format & Size:')}</span>
                  <span className="font-mono-tabular font-bold text-[var(--text-primary)]">
                    {activeResult.formatLabel}
                    {activeResult.width && activeResult.height ? ` · ${activeResult.width}×${activeResult.height}` : ''}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">{t('حجم الملف:', 'File Weight:')}</span>
                  <span className="font-mono-tabular font-bold text-[var(--text-primary)]">
                    {formatBytes(activeResult.sizeBytes)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                    <Clock className="h-3.5 w-3.5 text-amber-500" />
                    <span>{t('الصلاحية:', 'Expires:')}</span>
                  </span>
                  <span className="font-mono-tabular font-bold text-amber-500">
                    {formatRemainingTime(activeResult.expiresAt, Date.now(), lang === 'ar' ? 'ar' : 'en')}
                  </span>
                </div>
              </div>
            </div>

            {qrDataUrl && (
              <div className="flex items-center gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <img
                  src={qrDataUrl}
                  alt="QR Code for image link"
                  className="h-20 w-20 shrink-0 rounded-lg border border-[var(--border-subtle)] bg-white p-1"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                    <QrCode className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    <span>{t('رمز QR للرابط', 'QR Code for Link')}</span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {t('امسح الكود لفتح الصورة فوراً على الهاتف.', 'Scan to open the image on mobile instantly.')}
                  </p>
                  <button
                    type="button"
                    onClick={downloadQrCode}
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t('تنزيل QR', 'Download QR')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Direct Link & Code Snippets */}
          <div className="space-y-4 lg:col-span-8">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
              <div>
                <label className="block text-xs font-bold text-[var(--text-primary)]">
                  {t('الرابط المباشر الجاهز للمشاركة', 'Direct Shareable Image URL')}
                </label>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    readOnly
                    dir="ltr"
                    value={activeResult.url}
                    onFocus={(e) => e.currentTarget.select()}
                    className="min-h-[42px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 font-mono-tabular text-xs font-semibold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => copyText(activeResult.url, 'main-url')}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl brand-gradient px-5 text-xs font-bold text-white"
                  >
                    {copiedKey === 'main-url' ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>{t('تم النسخ!', 'Copied!')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        <span>{t('نسخ الرابط', 'Copy Link')}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <a
                    href={activeResult.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>{t('فتح الرابط في تبويب جديد', 'Open in New Tab')}</span>
                  </a>
                  <button
                    type="button"
                    disabled={deletingId === activeResult.id}
                    onClick={() => void deleteLink(activeResult)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 text-xs font-semibold text-rose-400 hover:bg-rose-500/20 disabled:opacity-60"
                  >
                    {deletingId === activeResult.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    <span>{t('حذف الصورة والرابط فوراً', 'Delete Link Now')}</span>
                  </button>
                </div>
              </div>

              {/* Embed Code Tabs */}
              <div className="border-t border-[var(--border-subtle)] pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'directUrl', labelAr: 'رابط مباشر', labelEn: 'Direct URL' },
                        { id: 'htmlTag', labelAr: 'HTML <img>', labelEn: 'HTML <img>' },
                        { id: 'markdown', labelAr: 'Markdown', labelEn: 'Markdown' },
                        { id: 'bbcode', labelAr: 'BBCode', labelEn: 'BBCode' },
                        { id: 'cssBackground', labelAr: 'CSS', labelEn: 'CSS' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSnippetTab(tab.id)}
                        className={`min-h-[34px] rounded-lg px-3 text-xs font-bold transition-colors ${
                          snippetTab === tab.id
                            ? 'bg-[var(--btn-primary)] text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        {t(tab.labelAr, tab.labelEn)}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => copyText(activeSnippetText, `snippet-${snippetTab}`)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    {copiedKey === `snippet-${snippetTab}` ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        <span>{t('تم النسخ', 'Copied')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>{t('نسخ الكود', 'Copy Snippet')}</span>
                      </>
                    )}
                  </button>
                </div>

                <textarea
                  readOnly
                  dir="ltr"
                  rows={3}
                  value={activeSnippetText}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                />
              </div>

              {/* Privacy / Permanent Local Alternative Note */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-3 text-xs text-[var(--text-secondary)]">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />
                  <span>
                    {t(
                      'الروابط تُنشأ بمعرّف عشوائي آمن وتُحذف تلقائياً فور انتهاء المدة المختارة أو عند ضغط «حذف».',
                      'Links use random secure IDs and are automatically purged when expired or deleted.'
                    )}
                  </span>
                </div>
                <Link
                  to="/image-to-base64"
                  className="font-bold text-[var(--accent-text)] hover:underline"
                >
                  {t('تحتاج رابطاً مضمّناً لا ينتهي بدون رفع؟ جرّب Base64 ←', 'Need an offline Data URI without expiry? Try Base64 →')}
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Local History */}
      {history.length > 0 && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {t('روابطك الأخيرة على هذا الجهاز', 'Your Recent Links on This Device')} ({history.length})
            </h3>
            <span className="text-xs text-[var(--text-secondary)]">
              {t('محفوظة محلياً في متصفحك لإدارتها وحذفها بسهولة', 'Saved locally so you can copy or delete anytime')}
            </span>
          </div>

          <div className="divide-y divide-[var(--border-subtle)]">
            {history.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <button
                  type="button"
                  onClick={() => setActiveResult(item)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-start hover:opacity-90"
                >
                  <img
                    src={item.url}
                    alt={item.altText}
                    className="h-11 w-11 shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono-tabular text-xs font-bold text-[var(--text-primary)]" dir="ltr">
                      {item.url}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {item.formatLabel} · {formatBytes(item.sizeBytes)} ·{' '}
                      {formatRemainingTime(item.expiresAt, Date.now(), lang === 'ar' ? 'ar' : 'en')}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(item.url, `hist-${item.id}`)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    {copiedKey === `hist-${item.id}` ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{t('نسخ', 'Copy')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === item.id}
                    onClick={() => void deleteLink(item)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 text-xs font-semibold text-rose-400 hover:bg-rose-500/20 disabled:opacity-60"
                    title={t('حذف الرابط', 'Delete Link')}
                  >
                    {deletingId === item.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
