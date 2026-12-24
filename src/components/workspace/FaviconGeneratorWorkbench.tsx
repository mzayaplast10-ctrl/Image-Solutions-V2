import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  AppWindow,
  Archive,
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  FAVICON_ICON_SPECS,
  buildFaviconIcoFromPngs,
  buildFaviconZipPackage,
  computeContainSquareRect,
  generateFaviconHtmlSnippet,
} from '../../lib/faviconGeneratorEngine.ts';
import { formatBytes, loadImageFromFile, loadImageFromSrc } from '../../lib/imageEngine.ts';
import { useHistory } from '../../hooks/useHistory.ts';
import { HistoryControls } from './HistoryControls.tsx';
import { UploadSourceMenu } from '../upload/UploadSourceMenu.tsx';

interface FaviconOptionsState {
  bgMode: 'transparent' | 'solid';
  bgColor: string;
  paddingPercent: number;
  cornerRadiusPercent: number;
  appName: string;
  themeColor: string;
  basePath: string;
}

const DEFAULT_FAVICON_OPTIONS: FaviconOptionsState = {
  bgMode: 'transparent',
  bgColor: '#0F172A',
  paddingPercent: 6,
  cornerRadiusPercent: 14,
  appName: 'Image Solutions',
  themeColor: '#7C3AED',
  basePath: '/',
};

interface RenderedIconOutput {
  size: number;
  fileName: string;
  labelAr: string;
  labelEn: string;
  purposeAr: string;
  purposeEn: string;
  pngBytes: Uint8Array;
  previewUrl: string;
}

function triggerBytesDownload(bytes: Uint8Array, mimeType: string, filename: string) {
  const safeCopy = new Uint8Array(bytes);
  const blob = new Blob([safeCopy], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function createBuiltInBrandLogoDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#7c3aed"/>
      <stop offset="100%" stop-color="#ec4899"/>
    </linearGradient>
  </defs>
  <rect x="24" y="24" width="464" height="464" rx="112" fill="url(#g)"/>
  <circle cx="256" cy="256" r="136" fill="none" stroke="#ffffff" stroke-width="32"/>
  <path d="M196 312 L256 176 L316 312 M218 268 H294" fill="none" stroke="#ffffff" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

async function renderIconToPngBytes(
  img: HTMLImageElement,
  size: number,
  options: {
    bgMode: 'transparent' | 'solid';
    bgColor: string;
    paddingPercent: number;
    cornerRadiusPercent: number;
  }
): Promise<Uint8Array> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const radiusPx = Math.round((Math.max(0, Math.min(50, options.cornerRadiusPercent)) / 100) * size);
  if (radiusPx > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, size, size, radiusPx);
    ctx.clip();
  }

  if (options.bgMode === 'solid') {
    ctx.fillStyle = options.bgColor;
    ctx.fillRect(0, 0, size, size);
  }

  const natW = img.naturalWidth || 512;
  const natH = img.naturalHeight || 512;
  const rect = computeContainSquareRect(natW, natH, size, options.paddingPercent);
  ctx.drawImage(img, rect.x, rect.y, rect.width, rect.height);

  if (radiusPx > 0) {
    ctx.restore();
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Failed to encode PNG icon');
  return new Uint8Array(await blob.arrayBuffer());
}

export function FaviconGeneratorWorkbench() {
  const { t } = useApp();
  const imageRef = useRef<HTMLImageElement | null>(null);
  const currentObjectUrlRef = useRef<string | null>(null);
  const previewUrlsRef = useRef<string[]>([]);

  const [sourceName, setSourceName] = useState('');
  const [sourceDims, setSourceDims] = useState<{ w: number; h: number } | null>(null);
  const optHistory = useHistory<FaviconOptionsState>(DEFAULT_FAVICON_OPTIONS, {
    maxSteps: 20,
    debounceMs: 220,
  });
  const { bgMode, bgColor, paddingPercent, cornerRadiusPercent, appName, themeColor, basePath } =
    optHistory.state;

  const setBgMode = (v: 'transparent' | 'solid') =>
    optHistory.set((p) => ({ ...p, bgMode: v }), { immediate: true });
  const setBgColor = (v: string) => optHistory.set((p) => ({ ...p, bgColor: v }));
  const setPaddingPercent = (v: number) => optHistory.set((p) => ({ ...p, paddingPercent: v }));
  const setCornerRadiusPercent = (v: number) =>
    optHistory.set((p) => ({ ...p, cornerRadiusPercent: v }));
  const setAppName = (v: string) => optHistory.set((p) => ({ ...p, appName: v }));
  const setThemeColor = (v: string) => optHistory.set((p) => ({ ...p, themeColor: v }));
  const setBasePath = (v: string) => optHistory.set((p) => ({ ...p, basePath: v }));

  const [renderedIcons, setRenderedIcons] = useState<RenderedIconOutput[]>([]);
  const [icoSizeBytes, setIcoSizeBytes] = useState(0);
  const [busy, setBusy] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const revokePreviewUrls = useCallback(() => {
    for (const url of previewUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    previewUrlsRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      revokePreviewUrls();
      if (currentObjectUrlRef.current) {
        URL.revokeObjectURL(currentObjectUrlRef.current);
      }
    };
  }, [revokePreviewUrls]);

  const rebuildAllIcons = useCallback(
    async (img: HTMLImageElement) => {
      setBusy(true);
      setErrorMsg(null);
      try {
        const nextIcons: RenderedIconOutput[] = [];
        const pngMap = new Map<number, Uint8Array>();

        for (const spec of FAVICON_ICON_SPECS) {
          const pngBytes = await renderIconToPngBytes(img, spec.size, {
            bgMode,
            bgColor,
            paddingPercent,
            cornerRadiusPercent,
          });
          pngMap.set(spec.size, pngBytes);
          const url = URL.createObjectURL(new Blob([new Uint8Array(pngBytes)], { type: 'image/png' }));
          nextIcons.push({
            ...spec,
            pngBytes,
            previewUrl: url,
          });
        }

        const icoBytes = buildFaviconIcoFromPngs(pngMap);
        revokePreviewUrls();
        previewUrlsRef.current = nextIcons.map((item) => item.previewUrl);
        setRenderedIcons(nextIcons);
        setIcoSizeBytes(icoBytes.length);
        setSourceDims({ w: img.naturalWidth || 512, h: img.naturalHeight || 512 });
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('تعذر توليد حزمة الأيقونات.', 'Failed to generate icon sizes.')
        );
      } finally {
        setBusy(false);
      }
    },
    [bgColor, bgMode, cornerRadiusPercent, paddingPercent, revokePreviewUrls, t]
  );

  useEffect(() => {
    if (imageRef.current) {
      void rebuildAllIcons(imageRef.current);
    }
  }, [rebuildAllIcons]);

  const handleFilesSelected = useCallback(
    async (files: File[]) => {
      const file = files[0];
      if (!file) return;
      setErrorMsg(null);
      try {
        if (currentObjectUrlRef.current) {
          URL.revokeObjectURL(currentObjectUrlRef.current);
          currentObjectUrlRef.current = null;
        }
        const loaded = await loadImageFromFile(file);
        currentObjectUrlRef.current = loaded.objectUrl;
        imageRef.current = loaded.image;
        setSourceName(file.name);
        await rebuildAllIcons(loaded.image);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('تعذر قراءة ملف الصورة.', 'Failed to decode uploaded logo/image.')
        );
      }
    },
    [rebuildAllIcons, t]
  );

  const loadSampleLogo = useCallback(async () => {
    setErrorMsg(null);
    try {
      if (currentObjectUrlRef.current) {
        URL.revokeObjectURL(currentObjectUrlRef.current);
        currentObjectUrlRef.current = null;
      }
      const img = await loadImageFromSrc(createBuiltInBrandLogoDataUrl());
      imageRef.current = img;
      setSourceName('brand-logo-sample.svg');
      await rebuildAllIcons(img);
    } catch {
      setErrorMsg(t('تعذر تحميل شعار العينة.', 'Failed to load sample logo.'));
    }
  }, [rebuildAllIcons, t]);

  const loadStudioSample = useCallback(async () => {
    setErrorMsg(null);
    try {
      if (currentObjectUrlRef.current) {
        URL.revokeObjectURL(currentObjectUrlRef.current);
        currentObjectUrlRef.current = null;
      }
      const img = await loadImageFromSrc('/src/assets/images/sample_product_studio_1797357890560.jpg');
      imageRef.current = img;
      setSourceName('studio-sample.jpg');
      await rebuildAllIcons(img);
    } catch {
      setErrorMsg(t('تعذر تحميل صورة العينة.', 'Failed to load sample photo.'));
    }
  }, [rebuildAllIcons, t]);

  const htmlSnippet = useMemo(
    () =>
      generateFaviconHtmlSnippet({
        appName,
        themeColor,
        basePath,
        includeManifest: true,
      }),
    [appName, basePath, themeColor]
  );

  const copySnippet = useCallback(() => {
    navigator.clipboard.writeText(htmlSnippet).catch(() => {});
    setCopiedKey('html');
    setTimeout(() => setCopiedKey(null), 1600);
  }, [htmlSnippet]);

  const downloadIcoOnly = useCallback(() => {
    if (renderedIcons.length === 0) return;
    const pngMap = new Map<number, Uint8Array>(renderedIcons.map((item) => [item.size, item.pngBytes]));
    const icoBytes = buildFaviconIcoFromPngs(pngMap);
    triggerBytesDownload(icoBytes, 'image/x-icon', 'favicon.ico');
  }, [renderedIcons]);

  const downloadFullZip = useCallback(() => {
    if (renderedIcons.length === 0) return;
    const pngMap = new Map<number, Uint8Array>(renderedIcons.map((item) => [item.size, item.pngBytes]));
    const pkg = buildFaviconZipPackage({
      pngBySize: pngMap,
      appName,
      themeColor,
      backgroundColor: bgMode === 'solid' ? bgColor : '#0f172a',
      basePath,
    });
    triggerBytesDownload(pkg.zipBytes, 'application/zip', 'favicon-package.zip');
  }, [appName, basePath, bgColor, bgMode, renderedIcons, themeColor]);

  return (
    <div className="space-y-6">
      {/* Upload & Sample Header */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const dropped = Array.from(e.dataTransfer.files || []);
          void handleFilesSelected(dropped);
        }}
        className={`rounded-2xl border-2 border-dashed p-6 md:p-8 text-center transition-colors ${
          isDragging
            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
        }`}
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
          <AppWindow className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('صانع الأيقونات وحزمة Favicon وPWA الشاملة', 'All-in-One Favicon & PWA App Icon Generator')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'ارفع شعار موقعك أو صورتك لتوليد المقاسات القياسية (16×16، 32×32، 48×48، Apple Touch 180×180، 192×192، 512×512) وملف favicon.ico وكود HTML الجاهز في ملف ZIP واحد.',
            'Upload any logo or photo to generate standard sizes (16×16, 32×32, 48×48, Apple Touch 180×180, 192×192, 512×512), multi-res favicon.ico, site.webmanifest, and HTML <link> tags in one ZIP.'
          )}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <UploadSourceMenu
            size="lg"
            primaryLabelAr="اختر شعاراً أو صورة لتوليد الأيقونات"
            primaryLabelEn="Choose Logo or Image"
            onFilesSelected={(files) => void handleFilesSelected(files)}
            onError={(msg) => setErrorMsg(msg)}
          />
          <button
            type="button"
            onClick={() => void loadSampleLogo()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t('شعار متجه عينة', 'Sample Brand Logo')}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadStudioSample()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t('صورة منتج عينة', 'Studio Photo Sample')}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-400">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {sourceDims && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Controls Column */}
          <div className="space-y-4 lg:sticky lg:top-[72px] lg:col-span-4 lg:self-start">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-[var(--accent-text)]" />
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('إعدادات التخصيص والأيقونات', 'Icon Styling & Manifest')}
                  </h3>
                </div>
                <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                  {sourceDims.w}×{sourceDims.h}
                </span>
              </div>

              {/* Background Mode */}
              <div>
                <label className="mb-2 block text-xs font-bold text-[var(--text-primary)]">
                  {t('خلفية الأيقونة', 'Icon Background')}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBgMode('transparent')}
                    className={`min-h-[38px] rounded-lg px-3 text-xs font-bold transition-colors ${
                      bgMode === 'transparent'
                        ? 'bg-[var(--btn-primary)] text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    {t('شفافة (PNG)', 'Transparent')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBgMode('solid')}
                    className={`min-h-[38px] rounded-lg px-3 text-xs font-bold transition-colors ${
                      bgMode === 'solid'
                        ? 'bg-[var(--btn-primary)] text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    {t('لون خلفية مخصص', 'Solid Fill')}
                  </button>
                </div>

                {bgMode === 'solid' && (
                  <div className="mt-3 flex items-center gap-2">
                    <input
                      type="color"
                      aria-label={t('لون خلفية الأيقونة', 'Icon background color')}
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="h-9 w-12 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0.5"
                    />
                    <input
                      type="text"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="min-h-[36px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 font-mono-tabular text-xs text-[var(--text-primary)]"
                    />
                  </div>
                )}
              </div>

              {/* Padding Slider */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--text-primary)]">
                    {t('الهامش الداخلي (Padding)', 'Inner Padding')}
                  </span>
                  <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                    {paddingPercent}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={28}
                  value={paddingPercent}
                  onChange={(e) => setPaddingPercent(Number(e.target.value))}
                  className="w-full accent-[var(--btn-primary)]"
                />
              </div>

              {/* Corner Radius Slider */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--text-primary)]">
                    {t('تدوير الزوايا (Corner Radius)', 'Corner Radius')}
                  </span>
                  <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                    {cornerRadiusPercent}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={cornerRadiusPercent}
                  onChange={(e) => setCornerRadiusPercent(Number(e.target.value))}
                  className="w-full accent-[var(--btn-primary)]"
                />
              </div>

              {/* App Name, Theme Color, Base Path */}
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--text-primary)]">
                    {t('اسم التطبيق أو الموقع (Web Manifest)', 'App / Site Name (Web Manifest)')}
                  </label>
                  <input
                    type="text"
                    value={appName}
                    onChange={(e) => setAppName(e.target.value)}
                    className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[var(--text-primary)]">
                      {t('لون الشريط (theme-color)', 'Theme Color')}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        aria-label={t('لون سمة التطبيق', 'Theme color')}
                        value={themeColor}
                        onChange={(e) => setThemeColor(e.target.value)}
                        className="h-9 w-10 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0.5"
                      />
                      <input
                        type="text"
                        value={themeColor}
                        onChange={(e) => setThemeColor(e.target.value)}
                        className="min-h-[36px] w-full min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 font-mono-tabular text-xs text-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[var(--text-primary)]">
                      {t('مسار الملفات (Path)', 'HTML Base Path')}
                    </label>
                    <input
                      type="text"
                      value={basePath}
                      onChange={(e) => setBasePath(e.target.value)}
                      placeholder="/icons/"
                      className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 font-mono-tabular text-xs text-[var(--text-primary)]"
                    />
                  </div>
                </div>
              </div>

              {/* Primary Bundle Actions */}
              <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
                <button
                  type="button"
                  disabled={busy || renderedIcons.length === 0}
                  onClick={downloadFullZip}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl brand-gradient px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <Archive className="h-4 w-4" />
                  <span>{t('تنزيل الحزمة كاملة (ZIP)', 'Download Full Pack (ZIP)')}</span>
                </button>

                <button
                  type="button"
                  disabled={busy || renderedIcons.length === 0}
                  onClick={downloadIcoOnly}
                  className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span>
                    {t(
                      `تنزيل favicon.ico متعدد الدقات (${formatBytes(icoSizeBytes)})`,
                      `Download Multi-Res favicon.ico (${formatBytes(icoSizeBytes)})`
                    )}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Previews & HTML Snippet Column */}
          <div className="space-y-5 lg:col-span-8">
            {/* Browser Tab Live Mock Preview */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {t('معاينة حية لجميع المقاسات القياسية (6 مقاسات + ICO)', 'Generated Icon Sizes Preview (6 Sizes + favicon.ico)')}
                </h3>
                <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                  {sourceName}
                </span>
              </div>

              {renderedIcons.length > 0 && (
                <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2">
                  <div className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 shadow-sm">
                    <img
                      src={renderedIcons[0].previewUrl}
                      alt="16x16 tab preview"
                      className="h-4 w-4 object-contain"
                    />
                    <span className="max-w-[180px] truncate text-xs font-semibold text-[var(--text-primary)]">
                      {appName || 'My Web App'}
                    </span>
                  </div>
                  <span className="text-xs text-[var(--text-secondary)]">
                    {t('معاينة تبويب المتصفح (16×16)', 'Live Browser Tab Mock (16×16)')}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                {renderedIcons.map((icon) => (
                  <div
                    key={icon.size}
                    className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-[var(--purple-panel)] px-2 py-0.5 font-mono-tabular text-xs font-bold text-[var(--accent-text)]">
                          {icon.size}×{icon.size}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                          {formatBytes(icon.pngBytes.length)}
                        </span>
                      </div>

                      <div className="mt-3 flex h-24 items-center justify-center rounded-lg border border-[var(--border-subtle)] [background-image:repeating-conic-gradient(#334155_0%_25%,#1e293b_0%_50%)] [background-size:14px_14px]">
                        <img
                          src={icon.previewUrl}
                          alt={icon.fileName}
                          style={{
                            width: Math.min(72, Math.max(20, icon.size)),
                            height: Math.min(72, Math.max(20, icon.size)),
                          }}
                          className="object-contain"
                        />
                      </div>

                      <p className="mt-3 text-xs font-bold text-[var(--text-primary)]">
                        {t(icon.labelAr, icon.labelEn)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                        {t(icon.purposeAr, icon.purposeEn)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => triggerBytesDownload(icon.pngBytes, 'image/png', icon.fileName)}
                      className="mt-3 flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)] hover:text-[var(--accent-text)]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span className="font-mono-tabular">{icon.fileName}</span>
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-end border-t border-[var(--border-subtle)] pt-3">
                <HistoryControls
                  canUndo={optHistory.canUndo}
                  canRedo={optHistory.canRedo}
                  onUndo={optHistory.undo}
                  onRedo={optHistory.redo}
                  historyCount={optHistory.historyCount}
                  futureCount={optHistory.futureCount}
                  onReset={() => optHistory.set(DEFAULT_FAVICON_OPTIONS, { immediate: true })}
                  compact
                />
              </div>
            </div>

            {/* HTML <link> Code Snippet */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileCode2 className="h-4 w-4 text-[var(--accent-text)]" />
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('كود <link> HTML الجاهز للنسخ في وسم <head>', 'Ready-to-Paste HTML <link> Tags')}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={copySnippet}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  {copiedKey === 'html' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                      <span>{t('تم النسخ!', 'Copied!')}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                      <span>{t('نسخ كود HTML', 'Copy HTML Tags')}</span>
                    </>
                  )}
                </button>
              </div>

              <pre
                dir="ltr"
                className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)]"
              >
                <code>{htmlSnippet}</code>
              </pre>

              <p className="mt-2.5 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                <Code2 className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>
                  {t(
                    'يتضمن ملف ZIP أيضاً ملف site.webmanifest وملف favicon.ico متعدد الدقات (16 و32 و48 بكسل).',
                    'The ZIP archive also bundles site.webmanifest and a multi-resolution (16/32/48px) favicon.ico.'
                  )}
                </span>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
