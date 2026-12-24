import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Monitor,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes, loadImageFromFile, loadImageFromSrc } from '../../lib/imageEngine.ts';
import {
  DEFAULT_SHADOW_MOCKUP_SETTINGS,
  SHADOW_MOCKUP_BACKGROUNDS,
  computeMockupLayout,
  getLinearGradientPoints,
  resolveMockupBackground,
  type MockupAspectPreset,
  type MockupFrameStyle,
  type ShadowMockupSettings,
} from '../../lib/shadowMockupEngine.ts';
import { useHistory } from '../../hooks/useHistory.ts';
import { HistoryControls } from './HistoryControls.tsx';
import { UploadSourceMenu } from '../upload/UploadSourceMenu.tsx';

function createBuiltInScreenshotSampleUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="780" viewBox="0 0 1280 780">
    <defs>
      <linearGradient id="cardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#7c3aed"/>
        <stop offset="100%" stop-color="#c209c1"/>
      </linearGradient>
    </defs>
    <rect width="1280" height="780" fill="#0f172a"/>
    <rect x="0" y="0" width="260" height="780" fill="#111827"/>
    <circle cx="52" cy="54" r="18" fill="url(#cardGrad)"/>
    <rect x="84" y="42" width="128" height="22" rx="6" fill="#f8fafc"/>
    <rect x="28" y="114" width="204" height="40" rx="10" fill="#1e293b"/>
    <rect x="28" y="170" width="170" height="16" rx="8" fill="#334155"/>
    <rect x="28" y="210" width="188" height="16" rx="8" fill="#334155"/>
    <rect x="28" y="250" width="150" height="16" rx="8" fill="#334155"/>
    <rect x="300" y="40" width="936" height="220" rx="22" fill="url(#cardGrad)"/>
    <rect x="344" y="84" width="380" height="32" rx="10" fill="#ffffff"/>
    <rect x="344" y="136" width="520" height="18" rx="9" fill="#f5d0fe" opacity="0.88"/>
    <rect x="344" y="180" width="170" height="44" rx="12" fill="#0f172a"/>
    <rect x="300" y="294" width="292" height="200" rx="18" fill="#1e293b" stroke="#334155" stroke-width="2"/>
    <rect x="622" y="294" width="292" height="200" rx="18" fill="#1e293b" stroke="#334155" stroke-width="2"/>
    <rect x="944" y="294" width="292" height="200" rx="18" fill="#1e293b" stroke="#334155" stroke-width="2"/>
    <circle cx="352" cy="348" r="24" fill="#38bdf8" opacity="0.22"/>
    <circle cx="674" cy="348" r="24" fill="#a855f7" opacity="0.25"/>
    <circle cx="996" cy="348" r="24" fill="#10b981" opacity="0.25"/>
    <rect x="330" y="394" width="180" height="24" rx="8" fill="#f8fafc"/>
    <rect x="652" y="394" width="195" height="24" rx="8" fill="#f8fafc"/>
    <rect x="974" y="394" width="175" height="24" rx="8" fill="#f8fafc"/>
    <rect x="300" y="528" width="936" height="212" rx="18" fill="#1e293b" stroke="#334155" stroke-width="2"/>
    <path d="M350 690 C440 610, 540 660, 640 590 C750 530, 860 630, 970 570 C1060 530, 1130 575, 1190 555" fill="none" stroke="#c084fc" stroke-width="8" stroke-linecap="round"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.max(0, r));
}

function renderMockupToCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  settings: ShadowMockupSettings,
  maxPreviewDimension?: number
): { width: number; height: number } {
  const natW = img.naturalWidth || 1280;
  const natH = img.naturalHeight || 720;
  const layout = computeMockupLayout(natW, natH, settings);

  let scale = 1;
  if (maxPreviewDimension && Math.max(layout.canvasWidth, layout.canvasHeight) > maxPreviewDimension) {
    scale = maxPreviewDimension / Math.max(layout.canvasWidth, layout.canvasHeight);
  }

  const outW = Math.max(1, Math.round(layout.canvasWidth * scale));
  const outH = Math.max(1, Math.round(layout.canvasHeight * scale));
  canvas.width = outW;
  canvas.height = outH;

  const ctx = canvas.getContext('2d');
  if (!ctx) return { width: layout.canvasWidth, height: layout.canvasHeight };

  ctx.save();
  ctx.clearRect(0, 0, outW, outH);
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Background
  const bg = resolveMockupBackground(settings);
  if (bg.kind === 'solid') {
    ctx.fillStyle = bg.color1;
    ctx.fillRect(0, 0, layout.canvasWidth, layout.canvasHeight);
  } else if (bg.kind === 'gradient') {
    const pts = getLinearGradientPoints(layout.canvasWidth, layout.canvasHeight, bg.angleDeg);
    const grad = ctx.createLinearGradient(pts.x0, pts.y0, pts.x1, pts.y1);
    grad.addColorStop(0, bg.color1);
    grad.addColorStop(1, bg.color2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, layout.canvasWidth, layout.canvasHeight);
  }

  const {
    cardX,
    cardY,
    cardWidth,
    cardHeight,
    titleBarHeight,
    imageX,
    imageY,
    imageWidth,
    imageHeight,
    effectiveRadius,
    shadowBlur,
    shadowOffsetY,
  } = layout;

  // 2. Drop Shadow Silhouette
  if (settings.shadowSize > 0 && settings.shadowOpacity > 0) {
    ctx.save();
    ctx.shadowColor = `rgba(9, 9, 11, ${Math.min(0.95, Math.max(0, settings.shadowOpacity))})`;
    ctx.shadowBlur = shadowBlur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = shadowOffsetY;
    ctx.fillStyle = '#09090b';
    drawRoundedRectPath(ctx, cardX, cardY, cardWidth, cardHeight, effectiveRadius);
    ctx.fill();
    ctx.restore();
  }

  // 3. Clipped Mockup Card (Window Chrome + Screenshot)
  ctx.save();
  drawRoundedRectPath(ctx, cardX, cardY, cardWidth, cardHeight, effectiveRadius);
  ctx.clip();

  if (settings.frameStyle !== 'none' && titleBarHeight > 0) {
    const isDark =
      settings.frameStyle === 'macos-dark' || settings.frameStyle === 'browser-dark';
    const isBrowser =
      settings.frameStyle === 'browser-light' || settings.frameStyle === 'browser-dark';

    ctx.fillStyle = isDark ? '#18181B' : '#F4F4F5';
    ctx.fillRect(cardX, cardY, cardWidth, titleBarHeight);

    // Bottom separator line
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.09)';
    ctx.fillRect(cardX, cardY + titleBarHeight - 1, cardWidth, 1);

    // Traffic lights
    const dotRadius = Math.max(4, Math.round(titleBarHeight * 0.145));
    const dotCenterY = cardY + titleBarHeight / 2;
    const firstDotX = cardX + Math.round(titleBarHeight * 0.52);
    const dotSpacing = Math.round(dotRadius * 3.1);
    const dotColors = ['#FF5F56', '#FFBD2E', '#27C93F'];

    dotColors.forEach((color, idx) => {
      ctx.beginPath();
      ctx.arc(firstDotX + idx * dotSpacing, dotCenterY, dotRadius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    });

    // Optional Browser Address Bar
    if (isBrowser && cardWidth > 260) {
      const barW = Math.min(Math.round(cardWidth * 0.48), 520);
      const barH = Math.round(titleBarHeight * 0.56);
      const barX = cardX + Math.round((cardWidth - barW) / 2);
      const barY = cardY + Math.round((titleBarHeight - barH) / 2);

      ctx.fillStyle = isDark ? '#27272A' : '#FFFFFF';
      drawRoundedRectPath(ctx, barX, barY, barW, barH, Math.round(barH / 2));
      ctx.fill();

      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const labelText = (settings.browserUrl || 'https://imagesolutions.app').trim();
      ctx.fillStyle = isDark ? '#A1A1AA' : '#52525B';
      const fontSize = Math.max(10, Math.round(barH * 0.44));
      ctx.font = `500 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText.slice(0, 48), barX + barW / 2, barY + barH / 2 + 0.5, barW - 24);
    }
  }

  ctx.drawImage(img, imageX, imageY, imageWidth, imageHeight);
  ctx.restore();

  // 4. Crisp 1px highlight ring around frame
  if (settings.frameStyle !== 'none' || effectiveRadius > 0) {
    ctx.save();
    const isDark =
      settings.frameStyle === 'macos-dark' || settings.frameStyle === 'browser-dark';
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.32)';
    ctx.lineWidth = Math.max(1, Math.round(Math.max(natW, natH) / 1000));
    drawRoundedRectPath(ctx, cardX, cardY, cardWidth, cardHeight, effectiveRadius);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  return { width: layout.canvasWidth, height: layout.canvasHeight };
}

export function ShadowMockupWorkbench() {
  const { t } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const currentObjectUrlRef = useRef<string | null>(null);

  const [sourceName, setSourceName] = useState('');
  const [sourceDims, setSourceDims] = useState<{ w: number; h: number } | null>(null);
  const [outputDims, setOutputDims] = useState<{ w: number; h: number } | null>(null);
  const settingsHistory = useHistory<ShadowMockupSettings>(DEFAULT_SHADOW_MOCKUP_SETTINGS, {
    maxSteps: 20,
    debounceMs: 220,
  });
  const settings = settingsHistory.state;
  const setSettings = settingsHistory.set;
  const [exportFormat, setExportFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
  const [exportQuality, setExportQuality] = useState(0.95);
  const [estimatedBytes, setEstimatedBytes] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedImg, setCopiedImg] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (currentObjectUrlRef.current) {
        URL.revokeObjectURL(currentObjectUrlRef.current);
      }
    };
  }, []);

  const refreshPreview = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) return;
    const dims = renderMockupToCanvas(canvas, img, settings, 1400);
    setOutputDims({ w: dims.width, h: dims.height });
  }, [settings]);

  useEffect(() => {
    refreshPreview();
  }, [refreshPreview, sourceDims]);

  useEffect(() => {
    const img = imageRef.current;
    if (!img || !sourceDims) return;
    const timer = setTimeout(() => {
      const tempCanvas = document.createElement('canvas');
      renderMockupToCanvas(tempCanvas, img, settings);
      tempCanvas.toBlob(
        (blob) => {
          if (blob) setEstimatedBytes(blob.size);
        },
        exportFormat,
        exportQuality
      );
    }, 180);
    return () => clearTimeout(timer);
  }, [exportFormat, exportQuality, settings, sourceDims]);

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
        setSourceDims({
          w: loaded.image.naturalWidth || 1280,
          h: loaded.image.naturalHeight || 720,
        });
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('تعذر قراءة ملف الصورة.', 'Failed to decode uploaded screenshot.')
        );
      }
    },
    [t]
  );

  const loadSample = useCallback(
    async (kind: 'ui' | 'photo') => {
      setErrorMsg(null);
      try {
        if (currentObjectUrlRef.current) {
          URL.revokeObjectURL(currentObjectUrlRef.current);
          currentObjectUrlRef.current = null;
        }
        const src =
          kind === 'ui'
            ? createBuiltInScreenshotSampleUrl()
            : '/src/assets/images/sample_architecture_photo_1797357888687.jpg';
        const img = await loadImageFromSrc(src);
        imageRef.current = img;
        setSourceName(kind === 'ui' ? 'dashboard-screenshot.svg' : 'architecture-sample.jpg');
        setSourceDims({
          w: img.naturalWidth || 1280,
          h: img.naturalHeight || 780,
        });
      } catch {
        setErrorMsg(t('تعذر تحميل صورة العينة.', 'Failed to load sample image.'));
      }
    },
    [t]
  );

  const exportFullResolution = useCallback(
    (mimeType: 'image/png' | 'image/jpeg' | 'image/webp') => {
      const img = imageRef.current;
      if (!img) return;
      const outCanvas = document.createElement('canvas');
      renderMockupToCanvas(outCanvas, img, settings);

      outCanvas.toBlob(
        (blob) => {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          const stem = sourceName.replace(/\.[^.]+$/, '') || 'screenshot';
          const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/jpeg' ? 'jpg' : 'webp';
          a.href = url;
          a.download = `${stem}-mockup.${ext}`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 1200);
        },
        mimeType,
        exportQuality
      );
    },
    [exportQuality, settings, sourceName]
  );

  const copyMockupToClipboard = useCallback(async () => {
    const img = imageRef.current;
    if (!img || typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) return;
    const outCanvas = document.createElement('canvas');
    renderMockupToCanvas(outCanvas, img, settings);
    outCanvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopiedImg(true);
        setTimeout(() => setCopiedImg(false), 1800);
      } catch {
        // Ignore browser permission fallback
      }
    }, 'image/png');
  }, [settings]);

  const activeBg = useMemo(() => resolveMockupBackground(settings), [settings]);
  const isTransparentBg = activeBg.kind === 'transparent';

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
          <Monitor className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('إطار وظل احترافي للقطات الشاشة والعروض (Mockup Studio)', 'Professional Screenshot Frame, Drop Shadow & Mockup Studio')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'حوّل أي لقطة شاشة أو تصميم إلى عرض جذاب مع التحكم في الظل واستدارة الحواف والهوامش وإطار نافذة المتصفح أو macOS فوق خلفيات متدرجة وتصدير فائق الجودة.',
            'Turn any raw screenshot or photo into a polished presentation mockup with live Drop Shadow, Border Radius, Padding, optional browser/macOS window chrome, and gradient backdrops.'
          )}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <UploadSourceMenu
            size="lg"
            primaryLabelAr="اختر لقطة شاشة أو صورة"
            primaryLabelEn="Choose Screenshot or Photo"
            onFilesSelected={(files) => void handleFilesSelected(files)}
            onError={(msg) => setErrorMsg(msg)}
          />
          <button
            type="button"
            onClick={() => void loadSample('ui')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t('عينة لقطة واجهة UI', 'Sample UI Screenshot')}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadSample('photo')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t('صورة معمارية عينة', 'Sample Photo')}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-400">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Workspace Grid (Canvas stays mounted for ref safety) */}
      <div className={sourceDims ? 'grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start' : 'hidden'}>
        {/* Controls Column */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[var(--accent-text)]" />
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {t('تخصيص الإطار والظل والخلفية', 'Frame, Shadow & Backdrop')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSettings(DEFAULT_SHADOW_MOCKUP_SETTINGS, { immediate: true })}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t('إعادة ضبط', 'Reset')}</span>
              </button>
            </div>

            {/* Window Chrome Style */}
            <div>
              <label className="mb-2 block text-xs font-bold text-[var(--text-primary)]">
                {t('إطار النافذة (Window Frame)', 'Window / Browser Frame')}
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {(
                  [
                    { id: 'none', ar: 'بدون شريط', en: 'Clean Card' },
                    { id: 'macos-dark', ar: 'macOS داكن', en: 'macOS Dark' },
                    { id: 'macos-light', ar: 'macOS فاتح', en: 'macOS Light' },
                    { id: 'browser-dark', ar: 'متصفح داكن', en: 'Browser Dark' },
                    { id: 'browser-light', ar: 'متصفح فاتح', en: 'Browser Light' },
                  ] as Array<{ id: MockupFrameStyle; ar: string; en: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSettings((prev) => ({ ...prev, frameStyle: item.id }))}
                    className={`min-h-[36px] rounded-lg px-2.5 text-xs font-bold transition-colors ${
                      settings.frameStyle === item.id
                        ? 'bg-[var(--btn-primary)] text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    {t(item.ar, item.en)}
                  </button>
                ))}
              </div>

              {(settings.frameStyle === 'browser-dark' || settings.frameStyle === 'browser-light') && (
                <div className="mt-2.5">
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t('نص شريط العنوان الاختياري', 'Optional Address Bar URL')}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={settings.browserUrl}
                    onChange={(e) => setSettings((prev) => ({ ...prev, browserUrl: e.target.value }))}
                    className="min-h-[36px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 font-mono-tabular text-xs text-[var(--text-primary)]"
                  />
                </div>
              )}
            </div>

            {/* Sliders */}
            <div className="space-y-4">
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--text-primary)]">
                    {t('حجم الظل (Drop Shadow)', 'Drop Shadow Size')}
                  </span>
                  <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                    {settings.shadowSize}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={settings.shadowSize}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, shadowSize: Number(e.target.value) }))
                  }
                  className="w-full accent-[var(--btn-primary)]"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--text-primary)]">
                    {t('كثافة وشفافية الظل', 'Shadow Opacity')}
                  </span>
                  <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                    {Math.round(settings.shadowOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={90}
                  value={Math.round(settings.shadowOpacity * 100)}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      shadowOpacity: Number(e.target.value) / 100,
                    }))
                  }
                  className="w-full accent-[var(--btn-primary)]"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--text-primary)]">
                    {t('استدارة الحواف (Border Radius)', 'Border Radius')}
                  </span>
                  <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                    {settings.borderRadius} px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={48}
                  value={settings.borderRadius}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, borderRadius: Number(e.target.value) }))
                  }
                  className="w-full accent-[var(--btn-primary)]"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--text-primary)]">
                    {t('الهوامش الداخلية (Padding)', 'Outer Padding')}
                  </span>
                  <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                    {settings.padding} px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={180}
                  value={settings.padding}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, padding: Number(e.target.value) }))
                  }
                  className="w-full accent-[var(--btn-primary)]"
                />
              </div>
            </div>

            {/* Aspect Ratio Presets */}
            <div>
              <label className="mb-2 block text-xs font-bold text-[var(--text-primary)]">
                {t('نسبة أبعاد اللوحة النهائية', 'Output Aspect Ratio')}
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {(['auto', '16:9', '4:3', '1:1', '4:5'] as MockupAspectPreset[]).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setSettings((prev) => ({ ...prev, aspectPreset: ratio }))}
                    className={`min-h-[34px] rounded-lg px-2 font-mono-tabular text-xs font-bold ${
                      settings.aspectPreset === ratio
                        ? 'bg-[var(--btn-primary)] text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                    }`}
                  >
                    {ratio === 'auto' ? t('تلقائي', 'Auto') : ratio}
                  </button>
                ))}
              </div>
            </div>

            {/* Backgrounds */}
            <div>
              <label className="mb-2 block text-xs font-bold text-[var(--text-primary)]">
                {t('الخلفية الجاهزة (تدرج أو صلبة أو شفافة)', 'Canvas Backdrop Presets')}
              </label>
              <div className="grid grid-cols-5 gap-2">
                {SHADOW_MOCKUP_BACKGROUNDS.map((bg) => {
                  const isActive = settings.backgroundId === bg.id;
                  const swatchStyle =
                    bg.kind === 'transparent'
                      ? undefined
                      : bg.kind === 'solid' || bg.kind === 'custom-solid'
                      ? { backgroundColor: bg.kind === 'custom-solid' ? settings.customColor1 : bg.color1 }
                      : {
                          backgroundImage: `linear-gradient(${
                            bg.kind === 'custom-gradient' ? settings.gradientAngle : bg.angleDeg ?? 135
                          }deg, ${bg.kind === 'custom-gradient' ? settings.customColor1 : bg.color1}, ${
                            bg.kind === 'custom-gradient'
                              ? settings.customColor2
                              : bg.color2 ?? bg.color1
                          })`,
                        };
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      title={t(bg.labelAr, bg.labelEn)}
                      onClick={() => setSettings((prev) => ({ ...prev, backgroundId: bg.id }))}
                      style={swatchStyle}
                      className={`relative h-10 rounded-lg border transition-transform hover:scale-105 ${
                        bg.kind === 'transparent'
                          ? '[background-image:repeating-conic-gradient(#475569_0%_25%,#1e293b_0%_50%)] [background-size:10px_10px]'
                          : ''
                      } ${
                        isActive
                          ? 'border-white ring-2 ring-[var(--btn-primary)]'
                          : 'border-[var(--border-subtle)]'
                      }`}
                    >
                      {bg.kind === 'custom-gradient' || bg.kind === 'custom-solid' ? (
                        <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/35 text-[10px] font-bold text-white">
                          {bg.kind === 'custom-gradient' ? t('تدرج', 'Grad') : t('صلب', 'Solid')}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {(settings.backgroundId === 'custom-solid' ||
                settings.backgroundId === 'custom-gradient') && (
                <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      aria-label={t('اللون الأول', 'Primary backdrop color')}
                      value={settings.customColor1}
                      onChange={(e) =>
                        setSettings((prev) => ({ ...prev, customColor1: e.target.value }))
                      }
                      className="h-8 w-10 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0.5"
                    />
                    <span className="font-mono-tabular text-xs text-[var(--text-primary)]">
                      {settings.customColor1}
                    </span>
                  </div>

                  {settings.backgroundId === 'custom-gradient' && (
                    <>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          aria-label={t('اللون الثاني', 'Secondary backdrop color')}
                          value={settings.customColor2}
                          onChange={(e) =>
                            setSettings((prev) => ({ ...prev, customColor2: e.target.value }))
                          }
                          className="h-8 w-10 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0.5"
                        />
                        <span className="font-mono-tabular text-xs text-[var(--text-primary)]">
                          {settings.customColor2}
                        </span>
                      </div>
                      <div className="flex flex-1 items-center gap-2 min-w-[120px]">
                        <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          {settings.gradientAngle}°
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={360}
                          value={settings.gradientAngle}
                          onChange={(e) =>
                            setSettings((prev) => ({
                              ...prev,
                              gradientAngle: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-[var(--btn-primary)]"
                        />
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Export Controls */}
            <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {t('صيغة التصدير', 'Export Format')}
                </span>
                <div className="flex overflow-hidden rounded-lg border border-[var(--border-subtle)]">
                  {(
                    [
                      { mime: 'image/png', label: 'PNG' },
                      { mime: 'image/jpeg', label: 'JPG' },
                      { mime: 'image/webp', label: 'WebP' },
                    ] as const
                  ).map((fmt) => (
                    <button
                      key={fmt.mime}
                      type="button"
                      disabled={isTransparentBg && fmt.mime === 'image/jpeg'}
                      onClick={() => setExportFormat(fmt.mime)}
                      className={`px-3 py-1.5 text-xs font-bold disabled:opacity-40 ${
                        exportFormat === fmt.mime
                          ? 'bg-[var(--btn-primary)] text-white'
                          : 'bg-[var(--bg-page)] text-[var(--text-primary)]'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
              </div>

              {exportFormat !== 'image/png' && (
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      {t('جودة التصدير', 'Quality')}
                    </span>
                    <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                      {Math.round(exportQuality * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={100}
                    value={Math.round(exportQuality * 100)}
                    onChange={(e) => setExportQuality(Number(e.target.value) / 100)}
                    className="w-full accent-[var(--btn-primary)]"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => exportFullResolution(exportFormat)}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl brand-gradient px-4 py-2.5 text-sm font-bold text-white hover:opacity-90"
                >
                  <Download className="h-4 w-4" />
                  <span>
                    {t('تنزيل بجودة عالية', 'Download HD')}
                    {estimatedBytes ? ` (${formatBytes(estimatedBytes)})` : ''}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void copyMockupToClipboard()}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2.5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  {copiedImg ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-500" />
                      <span>{t('تم النسخ للحافظة!', 'Copied Image!')}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 text-[var(--accent-text)]" />
                      <span>{t('نسخ الصورة للحافظة', 'Copy to Clipboard')}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Live Mockup Canvas Column */}
        <div className="space-y-4 lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {t('المعاينة الحية للعرض والإطار', 'Live Mockup Render Preview')}
              </h3>
              {sourceDims && outputDims && (
                <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                  {t('المخرج:', 'Output:')} {outputDims.w}×{outputDims.h} px
                </span>
              )}
            </div>

            <div className="flex min-h-[320px] items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] p-4 [background-image:repeating-conic-gradient(#334155_0%_25%,#1e293b_0%_50%)] [background-size:18px_18px]">
              <canvas
                ref={canvasRef}
                className="max-h-[540px] max-w-full rounded-lg object-contain shadow-lg"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              {sourceDims ? (
                <p className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                  {sourceName} · {t('أبعاد الأصل:', 'Source:')} {sourceDims.w}×{sourceDims.h} px
                </p>
              ) : (
                <span />
              )}
              <HistoryControls
                canUndo={settingsHistory.canUndo}
                canRedo={settingsHistory.canRedo}
                onUndo={settingsHistory.undo}
                onRedo={settingsHistory.redo}
                historyCount={settingsHistory.historyCount}
                futureCount={settingsHistory.futureCount}
                onReset={() => setSettings(DEFAULT_SHADOW_MOCKUP_SETTINGS, { immediate: true })}
                compact
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
