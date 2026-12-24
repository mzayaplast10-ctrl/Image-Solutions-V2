import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileCode2,
  ImagePlus,
  QrCode,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { loadImageFromFile, loadImageFromSrc } from '../../lib/imageEngine.ts';
import {
  DEFAULT_QR_OPTIONS,
  buildQrSvgString,
  computeLogoCutoutBounds,
  formatWifiQrString,
  generateQrMatrix,
  isFinderModule,
  type QrDotStyle,
  type QrEccLevel,
  type QrEyeStyle,
  type QrRenderOptions,
} from '../../lib/qrCodeLogoEngine.ts';
import { useHistory } from '../../hooks/useHistory.ts';
import { HistoryControls } from './HistoryControls.tsx';

function createBuiltInLogoDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
    <defs>
      <linearGradient id="qrG" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#7c3aed"/>
        <stop offset="100%" stop-color="#c209c1"/>
      </linearGradient>
    </defs>
    <rect width="256" height="256" rx="64" fill="url(#qrG)"/>
    <path d="M74 176 L128 66 L182 176 M94 142 H162" fill="none" stroke="#ffffff" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

async function imageElementToPngDataUrl(img: HTMLImageElement): Promise<string> {
  const maxDim = 512;
  const nw = img.naturalWidth || 256;
  const nh = img.naturalHeight || 256;
  const scale = Math.max(nw, nh) > maxDim ? maxDim / Math.max(nw, nh) : 1;
  const w = Math.max(16, Math.round(nw * scale));
  const h = Math.max(16, Math.round(nh * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(img, 0, 0, w, h);
  return c.toDataURL('image/png');
}

function drawQrToCanvas(
  canvas: HTMLCanvasElement,
  options: QrRenderOptions,
  sizePx: number,
  loadedLogoImg: HTMLImageElement | null
) {
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, sizePx, sizePx);

  if (!options.transparentBg) {
    ctx.fillStyle = options.bgColor;
    ctx.fillRect(0, 0, sizePx, sizePx);
  }

  const matrix = generateQrMatrix(options.text, options.eccLevel);
  const margin = Math.max(0, Math.min(8, Math.round(options.marginModules)));
  const totalModules = matrix.size + margin * 2;
  const mod = sizePx / totalModules;
  const hasLogo = Boolean(options.logoDataUrl && loadedLogoImg);

  const cutout = hasLogo
    ? computeLogoCutoutBounds(
        matrix.size,
        margin,
        sizePx,
        options.logoScalePercent,
        options.logoPaddingPercent
      )
    : null;

  ctx.fillStyle = options.fgColor;
  ctx.strokeStyle = options.fgColor;

  // Draw 3 finder eyes
  const drawFinder = (ox: number, oy: number) => {
    const outer = mod * 7;
    const inner = mod * 3;
    const innerOffset = mod * 2;

    if (options.eyeStyle === 'circle') {
      const cx = ox + outer / 2;
      const cy = oy + outer / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, mod * 3, 0, Math.PI * 2);
      ctx.lineWidth = mod;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, inner / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const outerRx = options.eyeStyle === 'rounded' ? mod * 1.45 : 0;
    const innerRx = options.eyeStyle === 'rounded' ? mod * 0.75 : 0;

    ctx.beginPath();
    ctx.roundRect(ox + mod * 0.5, oy + mod * 0.5, mod * 6, mod * 6, outerRx);
    ctx.lineWidth = mod;
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(ox + innerOffset, oy + innerOffset, inner, inner, innerRx);
    ctx.fill();
  };

  drawFinder(margin * mod, margin * mod);
  drawFinder((margin + matrix.size - 7) * mod, margin * mod);
  drawFinder(margin * mod, (margin + matrix.size - 7) * mod);

  // Draw data modules
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (!matrix.modules[r][c]) continue;
      if (isFinderModule(r, c, matrix.size)) continue;
      if (
        cutout &&
        r >= cutout.moduleCoverStart &&
        r <= cutout.moduleCoverEnd &&
        c >= cutout.moduleCoverStart &&
        c <= cutout.moduleCoverEnd
      ) {
        continue;
      }

      const x = (margin + c) * mod;
      const y = (margin + r) * mod;

      if (options.dotStyle === 'dots') {
        ctx.beginPath();
        ctx.arc(x + mod / 2, y + mod / 2, mod * 0.43, 0, Math.PI * 2);
        ctx.fill();
      } else if (options.dotStyle === 'rounded') {
        const inset = mod * 0.06;
        const w = mod - inset * 2;
        ctx.beginPath();
        ctx.roundRect(x + inset, y + inset, w, w, mod * 0.28);
        ctx.fill();
      } else if (options.dotStyle === 'diamond') {
        const cx = x + mod / 2;
        const cy = y + mod / 2;
        const h = mod * 0.48;
        ctx.beginPath();
        ctx.moveTo(cx, cy - h);
        ctx.lineTo(cx + h, cy);
        ctx.lineTo(cx, cy + h);
        ctx.lineTo(cx - h, cy);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(x, y, mod + 0.35, mod + 0.35);
      }
    }
  }

  // Draw Centered Logo
  if (hasLogo && loadedLogoImg && cutout) {
    const boxRadius =
      (Math.max(0, Math.min(50, options.logoCornerRadiusPercent)) / 100) * cutout.boxSize;
    const imgRadius =
      (Math.max(0, Math.min(50, options.logoCornerRadiusPercent)) / 100) * cutout.logoSize;

    if (!options.transparentBg) {
      ctx.save();
      ctx.fillStyle = options.logoBackdropColor;
      ctx.beginPath();
      ctx.roundRect(cutout.boxX, cutout.boxY, cutout.boxSize, cutout.boxSize, boxRadius);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cutout.logoX, cutout.logoY, cutout.logoSize, cutout.logoSize, imgRadius);
    ctx.clip();

    // Proportional contain fit inside logo box
    const iw = loadedLogoImg.naturalWidth || 1;
    const ih = loadedLogoImg.naturalHeight || 1;
    const ratio = Math.min(cutout.logoSize / iw, cutout.logoSize / ih);
    const dw = iw * ratio;
    const dh = ih * ratio;
    const dx = cutout.logoX + (cutout.logoSize - dw) / 2;
    const dy = cutout.logoY + (cutout.logoSize - dh) / 2;
    ctx.drawImage(loadedLogoImg, dx, dy, dw, dh);
    ctx.restore();
  }
}

export function QrCodeLogoWorkbench() {
  const { t } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const [payloadTab, setPayloadTab] = useState<'url' | 'wifi'>('url');
  const [wifiSsid, setWifiSsid] = useState('StudioGuestWiFi');
  const [wifiPass, setWifiPass] = useState('secret2026');
  const [wifiEnc, setWifiEnc] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');

  const optionsHistory = useHistory<QrRenderOptions>(DEFAULT_QR_OPTIONS, {
    maxSteps: 20,
    debounceMs: 250,
  });
  const options = optionsHistory.state;
  const setOptions = optionsHistory.set;
  const [logoName, setLogoName] = useState<string | null>(null);
  const [exportPx, setExportPx] = useState<number>(1024);
  const [copiedSvg, setCopiedSvg] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const effectiveOptions = useMemo<QrRenderOptions>(() => {
    const text =
      payloadTab === 'wifi'
        ? formatWifiQrString({ ssid: wifiSsid, password: wifiPass, encryption: wifiEnc })
        : options.text;
    return {
      ...options,
      text,
    };
  }, [options, payloadTab, wifiEnc, wifiPass, wifiSsid]);

  const refreshCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      setErrorMsg(null);
      drawQrToCanvas(canvas, effectiveOptions, 640, logoImgRef.current);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t('النص طويل جداً أو يتعذر ترميزه في رمز QR.', 'Input text exceeds QR capacity.')
      );
    }
  }, [effectiveOptions, t]);

  useEffect(() => {
    refreshCanvas();
  }, [refreshCanvas]);

  useEffect(() => {
    let cancelled = false;
    if (!options.logoDataUrl) {
      if (logoImgRef.current) {
        logoImgRef.current = null;
        refreshCanvas();
      }
      return;
    }
    if (logoImgRef.current?.src === options.logoDataUrl) return;
    loadImageFromSrc(options.logoDataUrl)
      .then((img) => {
        if (cancelled) return;
        logoImgRef.current = img;
        refreshCanvas();
      })
      .catch(() => {
        // Ignore broken data URL on undo/redo
      });
    return () => {
      cancelled = true;
    };
  }, [options.logoDataUrl, refreshCanvas]);

  const handleLogoFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setErrorMsg(null);
      try {
        const loaded = await loadImageFromFile(file);
        const pngDataUrl = await imageElementToPngDataUrl(loaded.image);
        URL.revokeObjectURL(loaded.objectUrl);
        const img = await loadImageFromSrc(pngDataUrl);
        logoImgRef.current = img;
        setLogoName(file.name);
        setOptions(
          (prev) => ({
            ...prev,
            logoDataUrl: pngDataUrl,
            eccLevel: 'H',
          }),
          { immediate: true }
        );
      } catch {
        setErrorMsg(t('تعذر قراءة ملف الشعار.', 'Failed to decode uploaded logo image.'));
      }
    },
    [t]
  );

  const loadSampleLogo = useCallback(async () => {
    setErrorMsg(null);
    try {
      const dataUrl = createBuiltInLogoDataUrl();
      const img = await loadImageFromSrc(dataUrl);
      const pngDataUrl = await imageElementToPngDataUrl(img);
      const pngImg = await loadImageFromSrc(pngDataUrl);
      logoImgRef.current = pngImg;
      setLogoName('sample-brand-logo.png');
      setOptions(
        (prev) => ({
          ...prev,
          logoDataUrl: pngDataUrl,
          eccLevel: 'H',
        }),
        { immediate: true }
      );
    } catch {
      setErrorMsg(t('تعذر تحميل الشعار الافتراضي.', 'Failed to load sample logo.'));
    }
  }, [t]);

  const removeLogo = useCallback(() => {
    logoImgRef.current = null;
    setLogoName(null);
    setOptions((prev) => ({ ...prev, logoDataUrl: null }), { immediate: true });
  }, [setOptions]);

  const downloadPng = useCallback(() => {
    const outCanvas = document.createElement('canvas');
    drawQrToCanvas(outCanvas, effectiveOptions, exportPx, logoImgRef.current);
    outCanvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `qr-code-${exportPx}px.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1200);
    }, 'image/png');
  }, [effectiveOptions, exportPx]);

  const downloadSvg = useCallback(() => {
    const svg = buildQrSvgString(effectiveOptions, exportPx);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qr-code-vector.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  }, [effectiveOptions, exportPx]);

  const copySvgCode = useCallback(() => {
    const svg = buildQrSvgString(effectiveOptions, 512);
    navigator.clipboard.writeText(svg).catch(() => {});
    setCopiedSvg(true);
    setTimeout(() => setCopiedSvg(false), 1600);
  }, [effectiveOptions]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Controls Column */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-[var(--accent-text)]" />
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  {t('إعدادات المحتوى والشعار والتصميم', 'QR Content, Styling & Logo')}
                </h2>
              </div>
              <span className="font-mono-tabular text-[11px] font-bold text-[var(--accent-text)]">
                ECC {options.eccLevel}
              </span>
            </div>

            {/* Content Type Tabs */}
            <div>
              <div className="mb-2.5 flex overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-0.5">
                <button
                  type="button"
                  onClick={() => setPayloadTab('url')}
                  className={`flex-1 rounded-md py-1.5 text-xs font-bold ${
                    payloadTab === 'url'
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {t('رابط أو نص حر (URL / Text)', 'URL or Text')}
                </button>
                <button
                  type="button"
                  onClick={() => setPayloadTab('wifi')}
                  className={`flex-1 rounded-md py-1.5 text-xs font-bold ${
                    payloadTab === 'wifi'
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {t('شبكة واي فاي (Wi-Fi)', 'Wi-Fi Login')}
                </button>
              </div>

              {payloadTab === 'url' ? (
                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--text-primary)]">
                    {t('أدخل الرابط أو النص المطلوب ترميزه', 'Enter URL or Text')}
                  </label>
                  <textarea
                    rows={3}
                    value={options.text}
                    onChange={(e) => setOptions((prev) => ({ ...prev, text: e.target.value }))}
                    placeholder="https://example.com"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-xs text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                  />
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[var(--text-primary)]">
                      {t('اسم الشبكة (SSID)', 'Network Name (SSID)')}
                    </label>
                    <input
                      type="text"
                      value={wifiSsid}
                      onChange={(e) => setWifiSsid(e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[var(--text-primary)]">
                        {t('كلمة المرور', 'Password')}
                      </label>
                      <input
                        type="text"
                        value={wifiPass}
                        disabled={wifiEnc === 'nopass'}
                        onChange={(e) => setWifiPass(e.target.value)}
                        className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)] disabled:opacity-50"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[var(--text-primary)]">
                        {t('التشفير', 'Security')}
                      </label>
                      <select
                        value={wifiEnc}
                        onChange={(e) => setWifiEnc(e.target.value as 'WPA' | 'WEP' | 'nopass')}
                        className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs font-bold text-[var(--text-primary)]"
                      >
                        <option value="WPA">WPA / WPA2</option>
                        <option value="WEP">WEP</option>
                        <option value="nopass">{t('بدون كلمة مرور', 'Open')}</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Dot Style & Eye Style */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]">
                  {t('نمط النقاط (Dots Style)', 'Module Shape')}
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'square', ar: 'مربع', en: 'Square' },
                      { id: 'rounded', ar: 'دائري ناعم', en: 'Rounded' },
                      { id: 'dots', ar: 'نقاط', en: 'Dots' },
                      { id: 'diamond', ar: 'معيّن', en: 'Diamond' },
                    ] as Array<{ id: QrDotStyle; ar: string; en: string }>
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setOptions((prev) => ({ ...prev, dotStyle: d.id }))}
                      className={`min-h-[34px] rounded-lg px-2 text-xs font-bold ${
                        options.dotStyle === d.id
                          ? 'bg-[var(--btn-primary)] text-white'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                      }`}
                    >
                      {t(d.ar, d.en)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]">
                  {t('نمط الزوايا (Finder Eyes)', 'Corner Eyes')}
                </label>
                <div className="grid grid-cols-1 gap-1.5">
                  {(
                    [
                      { id: 'square', ar: 'زوايا حادة', en: 'Classic Square' },
                      { id: 'rounded', ar: 'زوايا مستديرة', en: 'Smooth Rounded' },
                      { id: 'circle', ar: 'حلقات دائرية', en: 'Circular Eyes' },
                    ] as Array<{ id: QrEyeStyle; ar: string; en: string }>
                  ).map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => setOptions((prev) => ({ ...prev, eyeStyle: e.id }))}
                      className={`min-h-[32px] rounded-lg px-2 text-xs font-bold ${
                        options.eyeStyle === e.id
                          ? 'bg-[var(--btn-primary)] text-white'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                      }`}
                    >
                      {t(e.ar, e.en)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Colors */}
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--text-primary)]">
                    {t('لون الرمز (Foreground)', 'QR Color')}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      aria-label={t('لون رمز QR', 'QR foreground color')}
                      value={options.fgColor}
                      onChange={(e) => setOptions((prev) => ({ ...prev, fgColor: e.target.value }))}
                      className="h-9 w-10 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0.5"
                    />
                    <input
                      type="text"
                      value={options.fgColor}
                      onChange={(e) => setOptions((prev) => ({ ...prev, fgColor: e.target.value }))}
                      className="min-h-[36px] w-full min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 font-mono-tabular text-xs text-[var(--text-primary)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--text-primary)]">
                    {t('لون الخلفية (Background)', 'Background')}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      aria-label={t('لون خلفية QR', 'QR background color')}
                      disabled={options.transparentBg}
                      value={options.bgColor}
                      onChange={(e) =>
                        setOptions((prev) => ({
                          ...prev,
                          bgColor: e.target.value,
                          logoBackdropColor: e.target.value,
                        }))
                      }
                      className="h-9 w-10 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0.5 disabled:opacity-40"
                    />
                    <input
                      type="text"
                      disabled={options.transparentBg}
                      value={options.bgColor}
                      onChange={(e) =>
                        setOptions((prev) => ({
                          ...prev,
                          bgColor: e.target.value,
                          logoBackdropColor: e.target.value,
                        }))
                      }
                      className="min-h-[36px] w-full min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 font-mono-tabular text-xs text-[var(--text-primary)] disabled:opacity-40"
                    />
                  </div>
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
                <span>{t('خلفية شفافة (PNG / SVG)', 'Transparent Background')}</span>
                <input
                  type="checkbox"
                  checked={options.transparentBg}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, transparentBg: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[var(--btn-primary)]"
                />
              </label>
            </div>

            {/* Center Logo Section */}
            <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[var(--text-primary)]">
                  {t('الشعار في المنتصف (Center Logo)', 'Custom Center Logo')}
                </label>
                {options.logoDataUrl && (
                  <button
                    type="button"
                    onClick={removeLogo}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-rose-400 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t('إزالة الشعار', 'Remove')}</span>
                  </button>
                )}
              </div>

              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  void handleLogoFile(file);
                  e.target.value = '';
                }}
                className="hidden"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                >
                  <ImagePlus className="h-4 w-4 text-[var(--accent-text)]" />
                  <span>{logoName ? logoName : t('رفع شعار (Logo)', 'Upload Logo')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void loadSampleLogo()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span>{t('شعار عينة', 'Sample')}</span>
                </button>
              </div>

              {options.logoDataUrl && (
                <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {t('حجم الشعار (Logo Size)', 'Logo Size')}
                      </span>
                      <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                        {options.logoScalePercent}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={30}
                      value={options.logoScalePercent}
                      onChange={(e) =>
                        setOptions((prev) => ({
                          ...prev,
                          logoScalePercent: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[var(--btn-primary)]"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {t('الهامش الأبيض حول الشعار', 'Logo Cushion Padding')}
                      </span>
                      <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                        {options.logoPaddingPercent}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      value={options.logoPaddingPercent}
                      onChange={(e) =>
                        setOptions((prev) => ({
                          ...prev,
                          logoPaddingPercent: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[var(--btn-primary)]"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {t('تدوير حواف الشعار', 'Logo Rounding')}
                      </span>
                      <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                        {options.logoCornerRadiusPercent}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={50}
                      value={options.logoCornerRadiusPercent}
                      onChange={(e) =>
                        setOptions((prev) => ({
                          ...prev,
                          logoCornerRadiusPercent: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[var(--btn-primary)]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Quiet Zone & Error Correction */}
            <div className="grid grid-cols-2 gap-3 border-t border-[var(--border-subtle)] pt-4">
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--text-primary)]">
                    {t('الهامش الخارجي', 'Quiet Zone')}
                  </span>
                  <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                    {options.marginModules}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={6}
                  value={options.marginModules}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, marginModules: Number(e.target.value) }))
                  }
                  className="w-full accent-[var(--btn-primary)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--text-primary)]">
                  {t('تصحيح الخطأ (ECC)', 'Error Correction')}
                </label>
                <select
                  value={options.eccLevel}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, eccLevel: e.target.value as QrEccLevel }))
                  }
                  className="min-h-[34px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 text-xs font-bold text-[var(--text-primary)]"
                >
                  <option value="H">H (30% · {t('الأفضل للشعار', 'Logo safe')})</option>
                  <option value="Q">Q (25%)</option>
                  <option value="M">M (15%)</option>
                  <option value="L">L (7%)</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Live QR Preview & Export Column */}
        <div className="space-y-4 lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[var(--accent-text)]" />
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {t('معاينة فورية لرمز QR Code', 'Live Scannable QR Preview')}
                </h3>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-[var(--text-secondary)]">{t('دقة التصدير:', 'PNG Size:')}</span>
                {[512, 1024, 2048].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setExportPx(sz)}
                    className={`rounded-md px-2 py-1 font-mono-tabular text-xs font-bold ${
                      exportPx === sz
                        ? 'bg-[var(--btn-primary)] text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                    }`}
                  >
                    {sz}px
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && (
              <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-400">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex min-h-[340px] items-center justify-center rounded-xl border border-[var(--border-subtle)] p-6 [background-image:repeating-conic-gradient(#334155_0%_25%,#1e293b_0%_50%)] [background-size:18px_18px]">
              <canvas
                ref={canvasRef}
                className="h-[300px] w-[300px] sm:h-[340px] sm:w-[340px] rounded-lg shadow-lg"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
              <HistoryControls
                canUndo={optionsHistory.canUndo}
                canRedo={optionsHistory.canRedo}
                onUndo={optionsHistory.undo}
                onRedo={optionsHistory.redo}
                historyCount={optionsHistory.historyCount}
                futureCount={optionsHistory.futureCount}
                onReset={() => {
                  logoImgRef.current = null;
                  setLogoName(null);
                  setOptions(DEFAULT_QR_OPTIONS, { immediate: true });
                }}
                compact
              />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <button
                type="button"
                disabled={Boolean(errorMsg)}
                onClick={downloadPng}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl brand-gradient px-4 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                <span>{t(`تنزيل PNG (${exportPx}px)`, `Download PNG (${exportPx}px)`)}</span>
              </button>

              <button
                type="button"
                disabled={Boolean(errorMsg)}
                onClick={downloadSvg}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--btn-primary)] bg-[var(--bg-page)] px-4 py-2.5 text-sm font-bold text-[var(--accent-text)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
              >
                <FileCode2 className="h-4 w-4" />
                <span>{t('تنزيل SVG متجه', 'Download Vector SVG')}</span>
              </button>

              <button
                type="button"
                disabled={Boolean(errorMsg)}
                onClick={copySvgCode}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2.5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
              >
                {copiedSvg ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-500" />
                    <span>{t('تم نسخ SVG!', 'Copied SVG!')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-[var(--accent-text)]" />
                    <span>{t('نسخ كود SVG', 'Copy SVG Code')}</span>
                  </>
                )}
              </button>
            </div>

            <p className="mt-3 text-xs text-[var(--text-secondary)]">
              {options.logoDataUrl
                ? t(
                    'عند إضافة شعار في المنتصف يتم تفعيل مستوى تصحيح الأخطاء H (30%) تلقائياً لضمان سرعة المسح بكاميرا الهاتف.',
                    'With a center logo enabled, Error Correction H (30%) keeps the QR code reliably scannable on all phones.'
                  )
                : t(
                    'اختر رابطاً أو نصاً أو شبكة Wi-Fi واضبط الألوان ونمط النقاط أو أضف شعاراً ثم صدّر PNG فائق الدقة أو SVG متجهاً.',
                    'Enter any URL, text, or Wi-Fi credentials, customize colors and dot geometry, and export crisp PNG or scalable SVG.'
                  )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
