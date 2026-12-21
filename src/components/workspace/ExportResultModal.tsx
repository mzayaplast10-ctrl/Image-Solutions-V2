import React, { useEffect, useState } from 'react';
import { Download, Lock, Unlock, X } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { encodeJpegBytesToPdf } from '../../lib/imageCodecBinary.ts';
import { canvasToBlob, formatBytes } from '../../lib/imageEngine.ts';
import { triggerBlobDownload } from '../../lib/projectBrowserBridge.ts';
import { probeBrowserCodecCapabilities } from '../../lib/universalConverter.ts';
import { WorkflowHandoffBar } from './WorkflowHandoffBar.tsx';

export type AdvancedExportFormat = 'png' | 'jpg' | 'webp' | 'avif' | 'pdf';

export interface ExportResultModalProps {
  open: boolean;
  onClose: () => void;
  defaultFileName: string;
  initialFormat?: AdvancedExportFormat;
  initialQuality?: number;
  initialBgFallback?: string;
  baseWidth: number;
  baseHeight: number;
  /** Called to obtain the full-resolution source canvas to scale & encode */
  renderSourceCanvas: () => HTMLCanvasElement | Promise<HTMLCanvasElement>;
}

function sanitizeExportStem(raw: string): string {
  return (
    raw
      .replace(/\.(png|jpe?g|webp|avif|pdf)$/i, '')
      .replace(/\.\.+/g, '')
      .replace(/[/\\:*?"<>|\x00-\x1f]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .trim() || 'image-solutions-output'
  );
}

export function ExportResultModal({
  open,
  onClose,
  defaultFileName,
  initialFormat = 'png',
  initialQuality = 0.9,
  initialBgFallback = '#FFFFFF',
  baseWidth,
  baseHeight,
  renderSourceCanvas,
}: ExportResultModalProps) {
  const { t } = useApp();

  const [fileName, setFileName] = useState(sanitizeExportStem(defaultFileName));
  const [format, setFormat] = useState<AdvancedExportFormat>(initialFormat);
  const [quality, setQuality] = useState(initialQuality);
  const [bgFallback, setBgFallback] = useState(initialBgFallback);
  const [targetW, setTargetW] = useState(Math.max(1, baseWidth));
  const [targetH, setTargetH] = useState(Math.max(1, baseHeight));
  const [lockRatio, setLockRatio] = useState(true);
  const [avifSupported, setAvifSupported] = useState(false);
  const [estimatedBytes, setEstimatedBytes] = useState<number>(0);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFileName(sanitizeExportStem(defaultFileName));
    setFormat(initialFormat);
    setQuality(initialQuality);
    setBgFallback(initialBgFallback);
    setTargetW(Math.max(1, baseWidth));
    setTargetH(Math.max(1, baseHeight));
    setErrorMsg(null);
    probeBrowserCodecCapabilities()
      .then((c) => setAvifSupported(c.avifEncode))
      .catch(() => setAvifSupported(false));
  }, [baseHeight, baseWidth, defaultFileName, initialBgFallback, initialFormat, initialQuality, open]);

  const buildScaledCanvas = async (): Promise<HTMLCanvasElement> => {
    const src = await renderSourceCanvas();
    const w = Math.max(1, Math.min(8192, Math.round(targetW)));
    const h = Math.max(1, Math.min(8192, Math.round(targetH)));
    const needsFlatten = format === 'jpg' || format === 'pdf';

    if (w === src.width && h === src.height && !needsFlatten) {
      return src;
    }

    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d')!;
    if (needsFlatten) {
      ctx.fillStyle = bgFallback || '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, w, h);
    return out;
  };

  const encodeOutputBlob = async (): Promise<{ blob: Blob; ext: string }> => {
    const canvas = await buildScaledCanvas();
    if (format === 'pdf') {
      const jpgBlob = await canvasToBlob(canvas, 'image/jpeg', quality);
      const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
      const pdfBytes = encodeJpegBytesToPdf(jpgBytes, canvas.width, canvas.height);
      return {
        blob: new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' }),
        ext: 'pdf',
      };
    }
    if (format === 'avif') {
      const blob = await canvasToBlob(canvas, 'image/avif' as unknown as 'image/webp', quality);
      if (blob.type !== 'image/avif') {
        throw new Error(t('تشفير AVIF غير مدعوم في هذا المتصفح', 'AVIF encoding is unsupported in this browser.'));
      }
      return { blob, ext: 'avif' };
    }
    const mime =
      format === 'jpg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
    const blob = await canvasToBlob(canvas, mime, quality);
    return { blob, ext: format };
  };

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const { blob } = await encodeOutputBlob();
        if (!cancelled) setEstimatedBytes(blob.size);
      } catch {
        if (!cancelled) setEstimatedBytes(0);
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, format, quality, bgFallback, targetW, targetH]);

  if (!open) return null;

  const applyScalePreset = (factor: number) => {
    setTargetW(Math.max(1, Math.round(baseWidth * factor)));
    setTargetH(Math.max(1, Math.round(baseHeight * factor)));
  };

  const handleConfirmExport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isExporting) return;
    setIsExporting(true);
    setErrorMsg(null);
    try {
      const { blob, ext } = await encodeOutputBlob();
      const safeStem = sanitizeExportStem(fileName);
      triggerBlobDownload(blob, `${safeStem}.${ext}`);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر تصدير الملف', 'Export failed'));
    } finally {
      setIsExporting(false);
    }
  };

  const formats: Array<{ id: AdvancedExportFormat; label: string; disabled?: boolean }> = [
    { id: 'png', label: 'PNG' },
    { id: 'jpg', label: 'JPG' },
    { id: 'webp', label: 'WebP' },
    { id: 'avif', label: avifSupported ? 'AVIF' : 'AVIF*', disabled: !avifSupported },
    { id: 'pdf', label: 'PDF' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t('تنزيل النتيجة النهائية', 'Export Final Result')}
    >
      <form
        onSubmit={handleConfirmExport}
        className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <div>
            <h3 className="text-lg font-bold text-[var(--text-primary)]">
              {t('أ. تنزيل النتيجة النهائية', 'A. Export Final Result')}
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              {t(
                'اختر اسم الملف، الصيغة، الجودة، والأبعاد قبل التنزيل.',
                'Customize output filename, format, quality, and dimensions.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('إغلاق', 'Close')}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* File name */}
        <div>
          <label className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]">
            {t('اسم الملف النهائي', 'Output Filename')}
          </label>
          <div className="flex items-center overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)]">
            <input
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              className="w-full bg-transparent px-3 py-2 text-sm text-[var(--text-primary)] outline-none"
            />
            <span className="border-s border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-mono-tabular font-bold uppercase text-[var(--accent-text)]">
              .{format}
            </span>
          </div>
        </div>

        {/* Format */}
        <div>
          <span className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]">
            {t('صيغة التنزيل', 'Export Format')}
          </span>
          <div className="grid grid-cols-5 gap-1.5">
            {formats.map((f) => (
              <button
                key={f.id}
                type="button"
                disabled={f.disabled}
                onClick={() => setFormat(f.id)}
                className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                  format === f.id
                    ? 'brand-gradient text-white'
                    : f.disabled
                      ? 'cursor-not-allowed border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] opacity-45'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Quality */}
        {format !== 'png' && (
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-bold text-[var(--text-primary)]">{t('الجودة / الضغط', 'Quality')}</span>
              <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                {Math.round(quality * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={1}
              step={0.02}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="w-full accent-[#C209C1]"
            />
          </div>
        )}

        {/* Scale & Custom Dimensions */}
        <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              {t('الحجم والأبعاد (px)', 'Output Size (px)')}
            </span>
            <div className="flex items-center gap-1">
              {[0.5, 1, 1.5, 2].map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => applyScalePreset(sc)}
                  className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-mono-tabular font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                >
                  {sc}×
                </button>
              ))}
              <button
                type="button"
                onClick={() => setLockRatio((v) => !v)}
                aria-label={t('قفل النسبة', 'Lock aspect ratio')}
                className="ms-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-[var(--accent-text)]"
              >
                {lockRatio ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-[var(--text-secondary)]">
              {t('العرض', 'Width')}
              <input
                type="number"
                min={1}
                max={8192}
                value={targetW}
                onChange={(e) => {
                  const nw = Math.max(1, Number(e.target.value) || 1);
                  setTargetW(nw);
                  if (lockRatio && baseWidth > 0) {
                    setTargetH(Math.max(1, Math.round((nw * baseHeight) / baseWidth)));
                  }
                }}
                className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-mono-tabular text-[var(--text-primary)]"
              />
            </label>
            <label className="text-[11px] text-[var(--text-secondary)]">
              {t('الارتفاع', 'Height')}
              <input
                type="number"
                min={1}
                max={8192}
                value={targetH}
                onChange={(e) => {
                  const nh = Math.max(1, Number(e.target.value) || 1);
                  setTargetH(nh);
                  if (lockRatio && baseHeight > 0) {
                    setTargetW(Math.max(1, Math.round((nh * baseWidth) / baseHeight)));
                  }
                }}
                className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-mono-tabular text-[var(--text-primary)]"
              />
            </label>
          </div>
        </div>

        {(format === 'jpg' || format === 'pdf') && (
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--text-secondary)]">
              {t('لون خلفية الشفافية', 'Transparency Fallback Fill')}
            </span>
            <input
              type="color"
              value={bgFallback}
              onChange={(e) => setBgFallback(e.target.value)}
            />
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-400">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
          <div className="text-xs font-mono-tabular text-[var(--text-secondary)]">
            {t('الحجم التقديري:', 'Est. Size:')}{' '}
            <strong className="text-[var(--text-primary)]">
              {estimatedBytes > 0 ? formatBytes(estimatedBytes) : '—'}
            </strong>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 text-xs font-semibold text-[var(--text-primary)]"
            >
              {t('إلغاء', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={isExporting}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg brand-gradient px-5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {isExporting
                ? t('جارٍ التصدير...', 'Exporting...')
                : t(`تنزيل ${format.toUpperCase()}`, `Download ${format.toUpperCase()}`)}
            </button>
          </div>
        </div>

        <WorkflowHandoffBar
          kind={format === 'pdf' ? 'pdf' : 'image'}
          sourceLabel={sanitizeExportStem(fileName)}
          onAfterNavigate={onClose}
          getFiles={async () => {
            const { blob, ext } = await encodeOutputBlob();
            const safeStem = sanitizeExportStem(fileName);
            const mime =
              ext === 'pdf'
                ? 'application/pdf'
                : ext === 'jpg'
                ? 'image/jpeg'
                : ext === 'webp'
                ? 'image/webp'
                : ext === 'avif'
                ? 'image/avif'
                : 'image/png';
            return [new File([blob], `${safeStem}.${ext}`, { type: mime })];
          }}
        />
      </form>
    </div>
  );
}
