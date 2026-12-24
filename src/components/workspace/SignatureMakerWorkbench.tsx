import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  Download,
  Eraser,
  FileCode2,
  FileSignature,
  PenTool,
  ShieldCheck,
  Sparkles,
  Type,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { useHistory } from '../../hooks/useHistory.ts';
import { formatBytes } from '../../lib/imageEngine.ts';
import {
  buildSignatureSvg,
  DEFAULT_SIGNATURE_STATE,
  exportSignaturePngBlob,
  getSignatureFont,
  renderSignatureToContext,
  SIGNATURE_FONTS,
  SIGNATURE_INK_COLORS,
  type SignatureDocumentState,
  type SignatureFontId,
  type SignatureMode,
  type SignatureStroke,
} from '../../lib/signatureEngine.ts';
import { HistoryControls } from './HistoryControls.tsx';

const LOGICAL_WIDTH = 880;
const LOGICAL_HEIGHT = 320;

type PreviewBackdrop = 'checker' | 'white' | 'dark';

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SignatureMakerWorkbench() {
  const { lang, t } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<SignatureStroke | null>(null);
  const isDrawingRef = useRef(false);

  const [backdrop, setBackdrop] = useState<PreviewBackdrop>('checker');
  const [fontsLoadedTick, setFontsLoadedTick] = useState(0);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const [exportInfo, setExportInfo] = useState<{ width: number; height: number; bytes: number } | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const {
    state: doc,
    set: setDoc,
    undo,
    redo,
    reset: resetDoc,
    canUndo,
    canRedo,
    historyCount,
    futureCount,
  } = useHistory<SignatureDocumentState>(DEFAULT_SIGNATURE_STATE, {
    maxSteps: 20,
    debounceMs: 220,
    enableShortcuts: true,
    allowInTextInputs: false,
  });

  // Trigger re-render once calligraphic Google Fonts finish loading so canvas draws the true font.
  useEffect(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) return;
    let active = true;
    void document.fonts.ready.then(() => {
      if (active) setFontsLoadedTick((v) => v + 1);
    });
    const fontDef = getSignatureFont(doc.fontId);
    void document.fonts.load(`600 ${doc.fontSize}px ${fontDef.fontFamily}`).then(() => {
      if (active) setFontsLoadedTick((v) => v + 1);
    });
    return () => {
      active = false;
    };
  }, [doc.fontId, doc.fontSize]);

  // Draw the current state (plus any in-progress stroke) onto the crisp 2x backing canvas.
  const redrawCanvas = useCallback(
    (overrideStroke?: SignatureStroke | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(2, window.devicePixelRatio || 2);
      if (canvas.width !== LOGICAL_WIDTH * dpr || canvas.height !== LOGICAL_HEIGHT * dpr) {
        canvas.width = LOGICAL_WIDTH * dpr;
        canvas.height = LOGICAL_HEIGHT * dpr;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const renderState: SignatureDocumentState = overrideStroke
        ? { ...doc, strokes: [...doc.strokes, overrideStroke] }
        : doc;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderSignatureToContext(ctx, renderState, LOGICAL_WIDTH, LOGICAL_HEIGHT, {
        transparent: true,
        includeGuide: true,
      });
      ctx.restore();
    },
    [doc]
  );

  useEffect(() => {
    redrawCanvas(activeStrokeRef.current);
  }, [redrawCanvas, fontsLoadedTick]);

  // Switch ink color automatically if user picks dark backdrop with black ink or white backdrop with white ink.
  const handleBackdropChange = useCallback(
    (next: PreviewBackdrop) => {
      setBackdrop(next);
      if (next === 'dark' && doc.inkColor.toUpperCase() === '#0F172A') {
        setDoc((prev) => ({ ...prev, inkColor: '#FFFFFF' }), { immediate: true });
      } else if (next === 'white' && doc.inkColor.toUpperCase() === '#FFFFFF') {
        setDoc((prev) => ({ ...prev, inkColor: '#0F172A' }), { immediate: true });
      }
    },
    [doc.inkColor, setDoc]
  );

  const getLogicalCoords = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = LOGICAL_WIDTH / Math.max(1, rect.width);
    const scaleY = LOGICAL_HEIGHT / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
      pressure: e.pressure > 0 ? e.pressure : 0.5,
    };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (doc.mode !== 'draw') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getLogicalCoords(e);
    const stroke: SignatureStroke = {
      id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      points: [pt],
      color: doc.inkColor,
      width: doc.strokeWidth,
    };
    isDrawingRef.current = true;
    activeStrokeRef.current = stroke;
    redrawCanvas(stroke);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const pt = getLogicalCoords(e);
    const pts = activeStrokeRef.current.points;
    const prev = pts[pts.length - 1];
    // Ignore micro-jitter points under 1.2px to keep paths silky smooth and compact.
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 1.2) return;
    pts.push(pt);
    redrawCanvas(activeStrokeRef.current);
  };

  const finishStroke = () => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const completed = activeStrokeRef.current;
    isDrawingRef.current = false;
    activeStrokeRef.current = null;
    if (completed.points.length > 0) {
      setDoc(
        (prev) => ({ ...prev, strokes: [...prev.strokes, completed] }),
        { immediate: true }
      );
    }
  };

  const hasContent =
    doc.mode === 'draw' ? doc.strokes.length > 0 : doc.typedText.trim().length > 0;

  const handleExportPng = async (transparent: boolean) => {
    if (!hasContent) return;
    setIsExporting(true);
    try {
      const result = await exportSignaturePngBlob(doc, LOGICAL_WIDTH, LOGICAL_HEIGHT, {
        transparent,
        scale: 2,
        backgroundHex: '#FFFFFF',
      });
      if (!result) return;
      setExportInfo({ width: result.width, height: result.height, bytes: result.blob.size });
      const suffix = transparent ? 'transparent' : 'white-bg';
      triggerDownload(result.blob, `electronic-signature-${suffix}.png`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportSvg = () => {
    if (!hasContent) return;
    const svgText = buildSignatureSvg(doc, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    setExportInfo({ width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT, bytes: blob.size });
    triggerDownload(blob, 'electronic-signature.svg');
  };

  const handleCopyPng = async () => {
    if (!hasContent) return;
    try {
      const result = await exportSignaturePngBlob(doc, LOGICAL_WIDTH, LOGICAL_HEIGHT, {
        transparent: true,
        scale: 2,
      });
      if (!result) return;
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': result.blob })]);
        setCopiedMsg(t('تم نسخ التوقيع الشفاف', 'Transparent PNG copied'));
        setTimeout(() => setCopiedMsg(null), 2200);
      } else {
        setCopiedMsg(t('متصفحك لا يدعم نسخ الصور مباشرة', 'Direct image copy unsupported'));
        setTimeout(() => setCopiedMsg(null), 2200);
      }
    } catch {
      setCopiedMsg(t('تعذّر النسخ للحافظة', 'Clipboard copy failed'));
      setTimeout(() => setCopiedMsg(null), 2200);
    }
  };

  const handleClearCanvas = () => {
    if (doc.mode === 'draw') {
      setDoc((prev) => ({ ...prev, strokes: [] }), { immediate: true });
    } else {
      setDoc((prev) => ({ ...prev, typedText: '' }), { immediate: true });
    }
  };

  const handleModeSwitch = (mode: SignatureMode) => {
    setDoc(
      (prev) => ({
        ...prev,
        mode,
        fontId:
          mode === 'type' && prev.mode === 'draw'
            ? lang === 'ar'
              ? 'aref-ruqaa'
              : 'great-vibes'
            : prev.fontId,
        typedText:
          mode === 'type' && !prev.typedText.trim()
            ? lang === 'ar'
              ? 'خالد المنصور'
              : 'Khalid Al-Mansour'
            : prev.typedText,
      }),
      { immediate: true }
    );
  };

  const backdropStyle =
    backdrop === 'checker'
      ? {
          backgroundImage:
            'linear-gradient(45deg, rgba(148,163,184,0.16) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.16) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.16) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.16) 75%)',
          backgroundSize: '20px 20px',
          backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
          backgroundColor: '#FFFFFF',
        }
      : backdrop === 'white'
      ? { backgroundColor: '#FFFFFF' }
      : { backgroundColor: '#0F172A' };

  return (
    <div className="space-y-6">
      {/* Mode Switch Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
            <FileSignature className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {t('صانع التوقيع الإلكتروني الاحترافي', 'Electronic Signature Studio')}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {t(
                'ارسم توقيعك بانسيابية أو اكتبه بخطوط يدوية أنيقة وصدّره بصيغة PNG شفافة 100% محلياً.',
                'Draw silky smooth strokes or type your name in calligraphic script and export crisp transparent PNG locally.'
              )}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
          <button
            type="button"
            onClick={() => handleModeSwitch('draw')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              doc.mode === 'draw'
                ? 'brand-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            <span>{t('رسم بالماوس / اللمس', 'Draw Signature')}</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('type')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              doc.mode === 'type'
                ? 'brand-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Type className="h-3.5 w-3.5" />
            <span>{t('كتابة بالاسم والخطوط', 'Type Signature')}</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Live Canvas Stage */}
        <div className="space-y-3 lg:sticky lg:top-[72px] lg:col-span-8 lg:self-start">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                <span className="font-semibold text-[var(--text-primary)]">
                  {doc.mode === 'draw'
                    ? t('لوحة الرسم التفاعلية (بالماوس أو اللمس)', 'Interactive Drawing Pad (Mouse / Touch)')
                    : t('معاينة التوقيع الكتابي المباشرة', 'Live Typed Signature Preview')}
                </span>
                {doc.mode === 'draw' && (
                  <span className="font-mono-tabular text-[var(--text-muted)]">
                    · {doc.strokes.length} {t('خط', doc.strokes.length === 1 ? 'stroke' : 'strokes')}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {(['checker', 'white', 'dark'] as PreviewBackdrop[]).map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => handleBackdropChange(bg)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      backdrop === bg
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {bg === 'checker'
                      ? t('شفاف', 'Transparent')
                      : bg === 'white'
                      ? t('أبيض', 'White')
                      : t('داكن', 'Dark')}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`relative overflow-hidden rounded-xl border-2 border-[var(--border-subtle)] ${
                doc.mode === 'draw' ? 'cursor-crosshair touch-none' : ''
              }`}
              style={backdropStyle}
            >
              <canvas
                ref={canvasRef}
                width={LOGICAL_WIDTH}
                height={LOGICAL_HEIGHT}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishStroke}
                onPointerCancel={finishStroke}
                onPointerLeave={finishStroke}
                className="block h-auto w-full aspect-[880/320] select-none"
                aria-label={t('لوحة التوقيع الإلكتروني', 'Electronic signature canvas')}
              />

              {doc.mode === 'draw' && doc.strokes.length === 0 && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-center">
                  <PenTool className="h-6 w-6 text-slate-400/80" />
                  <p className="text-sm font-semibold text-slate-500">
                    {t('ارسم توقيعك هنا بالماوس أو الإصبع أو القلم', 'Draw your signature here using mouse, finger, or stylus')}
                  </p>
                </div>
              )}
            </div>

            {/* Unified Undo/Redo Bar Directly Under Workspace Preview */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border-subtle)] pt-3">
              <HistoryControls
                canUndo={canUndo}
                canRedo={canRedo}
                onUndo={undo}
                onRedo={redo}
                onReset={() => resetDoc(DEFAULT_SIGNATURE_STATE)}
                historyCount={historyCount}
                futureCount={futureCount}
                compact
              />

              <button
                type="button"
                disabled={!hasContent}
                onClick={handleClearCanvas}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>{doc.mode === 'draw' ? t('مسح اللوحة', 'Clear Pad') : t('مسح النص', 'Clear Text')}</span>
              </button>
            </div>
          </div>

          {/* Export Action Bar */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={!hasContent || isExporting}
                onClick={() => void handleExportPng(true)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl brand-gradient px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 sm:flex-none"
              >
                <Download className="h-4 w-4" />
                <span>{t('تصدير PNG شفاف (للمستندات)', 'Export Transparent PNG')}</span>
              </button>

              <button
                type="button"
                disabled={!hasContent || isExporting}
                onClick={() => void handleExportPng(false)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2.5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t('PNG بخلفية بيضاء', 'White-BG PNG')}</span>
              </button>

              <button
                type="button"
                disabled={!hasContent}
                onClick={handleExportSvg}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2.5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                <span>{t('تصدير SVG متجه', 'Export SVG')}</span>
              </button>

              <button
                type="button"
                disabled={!hasContent}
                onClick={() => void handleCopyPng()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2.5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {copiedMsg ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedMsg ?? t('نسخ للحافظة', 'Copy PNG')}</span>
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                <span>
                  {t(
                    'معالجة محلية 100% — توقيعك لا يغادر جهازك أبداً.',
                    '100% local processing — your signature never leaves this device.'
                  )}
                </span>
              </div>

              {exportInfo && (
                <span className="font-mono-tabular text-[var(--text-muted)]">
                  {t('آخر تصدير:', 'Last export:')} {exportInfo.width}×{exportInfo.height}px · {formatBytes(exportInfo.bytes)}
                </span>
              )}
            </div>

            <div className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
              <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
              <span>
                {t('تريد وضع هذا التوقيع مباشرة على عقد أو مستند؟ ', 'Need to stamp this signature directly onto a contract? ')}
                <Link
                  to={lang === 'ar' ? '/ar/sign-pdf' : '/en/sign-pdf'}
                  className="font-bold text-[var(--accent-text)] hover:underline"
                >
                  {t('افتح أداة توقيع ملفات PDF ←', 'Open Sign PDF tool →')}
                </Link>
              </span>
            </div>
          </div>
        </div>

        {/* Settings Sidebar */}
        <aside className="space-y-4 lg:col-span-4">
          {/* Ink Color Picker */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <h3 className="text-xs font-bold text-[var(--text-primary)]">
              {t('لون الحبر', 'Ink Color')}
            </h3>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {SIGNATURE_INK_COLORS.map((swatch) => {
                const selected = doc.inkColor.toUpperCase() === swatch.hex.toUpperCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    title={t(swatch.labelAr, swatch.labelEn)}
                    aria-label={t(swatch.labelAr, swatch.labelEn)}
                    onClick={() => setDoc((prev) => ({ ...prev, inkColor: swatch.hex }), { immediate: true })}
                    className={`h-8 w-8 rounded-full border-2 transition-transform ${
                      selected
                        ? 'scale-110 border-[var(--btn-primary)] ring-2 ring-[var(--btn-primary)]/40'
                        : 'border-[var(--border-subtle)] hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                );
              })}
              <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                <input
                  type="color"
                  value={doc.inkColor}
                  onChange={(e) => setDoc((prev) => ({ ...prev, inkColor: e.target.value }))}
                  className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span>{t('مخصص', 'Custom')}</span>
              </label>
            </div>
          </div>

          {doc.mode === 'draw' ? (
            <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="sig-stroke-width" className="font-bold text-[var(--text-primary)]">
                    {t('سُمك الخط (القلم)', 'Pen Stroke Width')}
                  </label>
                  <span className="font-mono-tabular text-[var(--text-secondary)]">{doc.strokeWidth.toFixed(1)} px</span>
                </div>
                <input
                  id="sig-stroke-width"
                  type="range"
                  min={1.5}
                  max={12}
                  step={0.5}
                  value={doc.strokeWidth}
                  onChange={(e) => setDoc((prev) => ({ ...prev, strokeWidth: Number(e.target.value) }))}
                  className="mt-2 w-full accent-[var(--btn-primary)]"
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[var(--text-primary)]">
                <span>{t('تنعيم الحواف والمنحنيات تلقائياً (Bezier)', 'Auto-smooth curves (Bezier)')}</span>
                <input
                  type="checkbox"
                  checked={doc.smoothing}
                  onChange={(e) => setDoc((prev) => ({ ...prev, smoothing: e.target.checked }), { immediate: true })}
                  className="h-4 w-4 rounded accent-[var(--btn-primary)]"
                />
              </label>
            </div>
          ) : (
            <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div>
                <label htmlFor="sig-typed-name" className="block text-xs font-bold text-[var(--text-primary)]">
                  {t('اكتب الاسم الكامل أو الأحرف الأولى', 'Type Full Name or Initials')}
                </label>
                <input
                  id="sig-typed-name"
                  type="text"
                  value={doc.typedText}
                  onChange={(e) => setDoc((prev) => ({ ...prev, typedText: e.target.value }))}
                  placeholder={t('مثال: خالد المنصور', 'e.g. Khalid Al-Mansour')}
                  className="mt-2 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm font-semibold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                />
              </div>

              <div>
                <p className="mb-2 text-xs font-bold text-[var(--text-primary)]">
                  {t('اختر خط التوقيع اليدوي', 'Calligraphy Signature Font')}
                </p>
                <div className="space-y-2">
                  {SIGNATURE_FONTS.map((font) => {
                    const active = doc.fontId === font.id;
                    return (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() =>
                          setDoc(
                            (prev) => ({
                              ...prev,
                              fontId: font.id as SignatureFontId,
                              slantDeg: font.defaultSlant,
                            }),
                            { immediate: true }
                          )
                        }
                        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-start transition-colors ${
                          active
                            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/50'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-page)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          {t(font.labelAr, font.labelEn)}
                        </span>
                        <span
                          className="text-lg font-semibold text-[var(--text-primary)]"
                          style={{ fontFamily: font.fontFamily }}
                        >
                          {doc.typedText.trim() || t(font.sampleAr, font.sampleEn)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="sig-font-size" className="font-bold text-[var(--text-primary)]">
                    {t('حجم الخط', 'Font Size')}
                  </label>
                  <span className="font-mono-tabular text-[var(--text-secondary)]">{doc.fontSize} px</span>
                </div>
                <input
                  id="sig-font-size"
                  type="range"
                  min={48}
                  max={140}
                  step={2}
                  value={doc.fontSize}
                  onChange={(e) => setDoc((prev) => ({ ...prev, fontSize: Number(e.target.value) }))}
                  className="mt-2 w-full accent-[var(--btn-primary)]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="sig-slant" className="font-bold text-[var(--text-primary)]">
                    {t('ميلان التوقيع', 'Signature Slant')}
                  </label>
                  <span className="font-mono-tabular text-[var(--text-secondary)]">{doc.slantDeg}°</span>
                </div>
                <input
                  id="sig-slant"
                  type="range"
                  min={-16}
                  max={12}
                  step={1}
                  value={doc.slantDeg}
                  onChange={(e) => setDoc((prev) => ({ ...prev, slantDeg: Number(e.target.value) }))}
                  className="mt-2 w-full accent-[var(--btn-primary)]"
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[var(--text-primary)]">
                <span>{t('إضافة قوس تسطير أسفل التوقيع', 'Add signature flourish underline')}</span>
                <input
                  type="checkbox"
                  checked={doc.addFlourish}
                  onChange={(e) => setDoc((prev) => ({ ...prev, addFlourish: e.target.checked }), { immediate: true })}
                  className="h-4 w-4 rounded accent-[var(--btn-primary)]"
                />
              </label>
            </div>
          )}

          {/* Output & Trim Settings */}
          <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <h3 className="text-xs font-bold text-[var(--text-primary)]">
              {t('خيارات المعاينة والتصدير', 'Preview & Export Options')}
            </h3>

            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[var(--text-primary)]">
              <span>{t('إظهار خط الإرشاد الأفقي', 'Show signature baseline guide')}</span>
              <input
                type="checkbox"
                checked={doc.showGuideLine}
                onChange={(e) => setDoc((prev) => ({ ...prev, showGuideLine: e.target.checked }), { immediate: true })}
                className="h-4 w-4 rounded accent-[var(--btn-primary)]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[var(--text-primary)]">
              <span>{t('قصّ الهوامش الشفافة الزائدة تلقائياً', 'Auto-trim transparent margins')}</span>
              <input
                type="checkbox"
                checked={doc.autoTrim}
                onChange={(e) => setDoc((prev) => ({ ...prev, autoTrim: e.target.checked }), { immediate: true })}
                className="h-4 w-4 rounded accent-[var(--btn-primary)]"
              />
            </label>

            {doc.autoTrim && (
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="sig-padding" className="text-[var(--text-secondary)]">
                    {t('الهامش حول التوقيع', 'Trim Padding')}
                  </label>
                  <span className="font-mono-tabular text-[var(--text-secondary)]">{doc.trimPadding} px</span>
                </div>
                <input
                  id="sig-padding"
                  type="range"
                  min={8}
                  max={64}
                  step={4}
                  value={doc.trimPadding}
                  onChange={(e) => setDoc((prev) => ({ ...prev, trimPadding: Number(e.target.value) }))}
                  className="mt-1.5 w-full accent-[var(--btn-primary)]"
                />
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
