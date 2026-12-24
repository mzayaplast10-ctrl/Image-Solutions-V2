import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { BarcodeFormat } from '@zxing/library';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Check,
  Copy,
  ExternalLink,
  Mail,
  Phone,
  ScanLine,
  Sparkles,
  Upload,
  UserSquare2,
  Wifi,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { parseQrPayload, type ParsedQrPayload } from '../../lib/qrPayloadParser.ts';

interface DecodeResultEntry {
  format: string;
  parsed: ParsedQrPayload;
  sourceLabelAr: string;
  sourceLabelEn: string;
}

function formatName(fmt: BarcodeFormat): string {
  return BarcodeFormat[fmt] ?? 'CODE';
}

export function QrBarcodeReaderWorkbench() {
  const { lang, t } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDecoding, setIsDecoding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<DecodeResultEntry | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const getReader = useCallback(() => {
    if (!readerRef.current) {
      readerRef.current = new BrowserMultiFormatReader();
    }
    return readerRef.current;
  }, []);

  const stopCamera = useCallback(() => {
    if (controlsRef.current) {
      try {
        controlsRef.current.stop();
      } catch {
        // Ignore stream cleanup errors
      }
      controlsRef.current = null;
    }
    setIsCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl, stopCamera]);

  const copyText = useCallback((value: string, key: string) => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
  }, []);

  const decodeImageFromUrl = useCallback(
    async (imgUrl: string, sourceLabelAr: string, sourceLabelEn: string) => {
      setIsDecoding(true);
      setErrorMsg(null);
      setResult(null);

      try {
        const reader = getReader();
        const res = await reader.decodeFromImageUrl(imgUrl);
        setResult({
          format: formatName(res.getBarcodeFormat()),
          parsed: parseQrPayload(res.getText()),
          sourceLabelAr,
          sourceLabelEn,
        });
      } catch {
        setErrorMsg(
          t(
            'لم يتم العثور على رمز QR أو باركود واضح في الصورة. تأكد من الإضاءة الجيدة ووضوح الحواف ثم جرّب مرة أخرى.',
            'No readable QR code or barcode was found in this image. Ensure sharp focus and good contrast, then try again.'
          )
        );
      } finally {
        setIsDecoding(false);
      }
    },
    [getReader, t]
  );

  const handleFile = useCallback(
    async (file: File) => {
      stopCamera();
      if (!file.type.startsWith('image/')) {
        setErrorMsg(t('يرجى اختيار ملف صورة صالح (JPG, PNG, WebP).', 'Please select a valid image file (JPG, PNG, WebP).'));
        return;
      }
      const nextUrl = URL.createObjectURL(file);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
      await decodeImageFromUrl(nextUrl, file.name, file.name);
    },
    [decodeImageFromUrl, stopCamera, t]
  );

  // Support direct Ctrl+V clipboard image paste
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            const ext = blob.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
            const pasted = new File([blob], `clipboard-qr.${ext}`, { type: blob.type });
            void handleFile(pasted);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleFile]);

  const handleStartCamera = useCallback(async () => {
    setErrorMsg(null);
    setResult(null);

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setErrorMsg(
        t(
          'المسح عبر الكاميرا غير مدعوم في هذا المتصفح أو يتطلب اتصال HTTPS آمن.',
          'Camera scanning is unavailable in this browser or requires a secure HTTPS context.'
        )
      );
      return;
    }

    setIsCameraActive(true);
    try {
      const reader = getReader();
      // Wait one tick so video element mounts cleanly
      await new Promise((r) => setTimeout(r, 40));
      if (!videoRef.current) return;

      const controls = await reader.decodeFromConstraints(
        { video: { facingMode: { ideal: 'environment' } } },
        videoRef.current,
        (res) => {
          if (res) {
            setResult({
              format: formatName(res.getBarcodeFormat()),
              parsed: parseQrPayload(res.getText()),
              sourceLabelAr: 'مسح مباشر بالكاميرا',
              sourceLabelEn: 'Live Camera Scan',
            });
            stopCamera();
          }
        }
      );
      controlsRef.current = controls;
    } catch {
      setIsCameraActive(false);
      setErrorMsg(
        t(
          'تعذر تشغيل الكاميرا. تأكد من منح صلاحية الكاميرا للمتصفح أو ارفع صورة للرمز مباشرة.',
          'Could not access the camera. Grant permission or upload an image file instead.'
        )
      );
    }
  }, [getReader, stopCamera, t]);

  const handleLoadSample = useCallback(async () => {
    stopCamera();
    setErrorMsg(null);
    try {
      const dataUrl = await QRCode.toDataURL('WIFI:T:WPA;S:Studio_Guest_5G;P:SafePass2026;H:false;;', {
        width: 360,
        margin: 2,
      });
      setPreviewUrl((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return dataUrl;
      });
      await decodeImageFromUrl(dataUrl, 'عينة QR لشبكة Wi-Fi', 'Sample Wi-Fi QR Code');
    } catch {
      setErrorMsg(t('تعذر إنشاء عينة QR للتجربة.', 'Could not generate a sample QR code.'));
    }
  }, [decodeImageFromUrl, stopCamera, t]);

  const payload = result?.parsed;

  return (
    <div className="space-y-6">
      {/* Upload / Paste / Camera Area */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) void handleFile(f);
        }}
        className={`rounded-2xl border-2 border-dashed p-6 md:p-8 text-center transition-colors ${
          isDragging
            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFile(f);
            e.target.value = '';
          }}
        />

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
          <ScanLine className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('قراءة وتحليل رموز QR والباركود محليًا', 'Read & Decode QR Codes and Barcodes Locally')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'ارفع صورة (JPG, PNG, WebP) أو الصقها عبر Ctrl+V أو امسح بالكاميرا مباشرة لاكتشاف الروابط، النصوص، شبكات Wi-Fi، وبطاقات الاتصال دون رفع أي صورة للخادم.',
            'Upload an image (JPG, PNG, WebP), paste with Ctrl+V, or scan via camera to decode URLs, text, Wi-Fi credentials, vCards, and 1D barcodes 100% locally.'
          )}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg brand-gradient px-5 py-2.5 text-sm font-bold text-white"
          >
            <Upload className="h-4 w-4" />
            <span>{t('رفع صورة الرمز', 'Upload Code Image')}</span>
          </button>

          {!isCameraActive ? (
            <button
              type="button"
              onClick={() => void handleStartCamera()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <Camera className="h-4 w-4 text-[var(--accent-text)]" />
              <span>{t('المسح بالكاميرا', 'Scan with Camera')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-400"
            >
              <CameraOff className="h-4 w-4" />
              <span>{t('إيقاف الكاميرا', 'Stop Camera')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleLoadSample()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t('تجربة عينة QR', 'Try Sample QR')}</span>
          </button>
        </div>
      </div>

      {/* Live Camera Feed */}
      {isCameraActive && (
        <div className="overflow-hidden rounded-2xl border border-[var(--btn-primary)] bg-black p-3 text-center">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="mx-auto max-h-[360px] w-full rounded-xl object-contain"
          />
          <p className="mt-2 text-xs text-slate-300">
            {t('وجّه الكاميرا نحو رمز QR أو الباركود للقراءة التلقائية...', 'Point your camera steadily at a QR code or barcode...')}
          </p>
        </div>
      )}

      {isDecoding && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-center text-sm font-semibold text-[var(--text-secondary)]">
          {t('جاري تحليل الرمز محليًا...', 'Decoding image locally...')}
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-400">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Decoded Output Card */}
      {(result || previewUrl) && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {previewUrl && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:sticky lg:top-[72px] lg:col-span-4 lg:self-start flex flex-col items-center justify-center">
              <img
                src={previewUrl}
                alt={t('معاينة الصورة المرفوعة', 'Uploaded code preview')}
                className="max-h-[260px] rounded-xl border border-[var(--border-subtle)] bg-white object-contain p-2"
              />
              {result && (
                <p className="mt-3 text-xs font-mono-tabular text-[var(--text-secondary)]">
                  {t(result.sourceLabelAr, result.sourceLabelEn)} · {result.format}
                </p>
              )}
            </div>
          )}

          {result && payload && (
            <div className={`rounded-2xl border border-emerald-500/40 bg-emerald-500/5 p-5 space-y-4 ${previewUrl ? 'lg:col-span-8' : 'lg:col-span-12'}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-500">
                  {payload.type === 'wifi' ? (
                    <Wifi className="h-4 w-4" />
                  ) : payload.type === 'vcard' ? (
                    <UserSquare2 className="h-4 w-4" />
                  ) : payload.type === 'email' ? (
                    <Mail className="h-4 w-4" />
                  ) : payload.type === 'phone' ? (
                    <Phone className="h-4 w-4" />
                  ) : (
                    <ScanLine className="h-4 w-4" />
                  )}
                  <span>
                    {t('تمت القراءة بنجاح — النوع:', 'Decoded successfully — Format:')}{' '}
                    <span className="font-mono-tabular">{result.format}</span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {payload.safeUrl && (
                    <a
                      href={payload.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-bold text-white"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>{t('فتح الرابط بأمان', 'Open Safe Link')}</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => copyText(payload.raw, 'raw')}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    {copiedKey === 'raw' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedKey === 'raw' ? t('تم النسخ!', 'Copied!') : t('نسخ المحتوى', 'Copy Content')}</span>
                  </button>
                </div>
              </div>

              {/* Structured Details */}
              {payload.type === 'wifi' && payload.wifi && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                    <p className="text-[var(--text-secondary)]">{t('اسم الشبكة (SSID)', 'Network SSID')}</p>
                    <p className="mt-1 font-mono-tabular font-bold text-[var(--text-primary)]">{payload.wifi.ssid || '—'}</p>
                  </div>
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                    <p className="text-[var(--text-secondary)]">{t('كلمة المرور', 'Password')}</p>
                    <p className="mt-1 font-mono-tabular font-bold text-[var(--text-primary)] select-all">{payload.wifi.password || '—'}</p>
                  </div>
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                    <p className="text-[var(--text-secondary)]">{t('نوع التشفير', 'Encryption')}</p>
                    <p className="mt-1 font-mono-tabular font-bold text-[var(--text-primary)]">{payload.wifi.encryption}</p>
                  </div>
                </div>
              )}

              {payload.type === 'vcard' && payload.vcard && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
                  {[
                    { label: t('الاسم الكامل', 'Full Name'), value: payload.vcard.fullName },
                    { label: t('المؤسسة', 'Organization'), value: payload.vcard.org },
                    { label: t('الهاتف', 'Phone'), value: payload.vcard.phone },
                    { label: t('البريد الإلكتروني', 'Email'), value: payload.vcard.email },
                  ]
                    .filter((item) => item.value)
                    .map((item) => (
                      <div key={item.label} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                        <p className="text-[var(--text-secondary)]">{item.label}</p>
                        <p className="mt-1 font-bold text-[var(--text-primary)]">{item.value}</p>
                      </div>
                    ))}
                </div>
              )}

              <div>
                <p className="mb-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                  {t('المحتوى الخام المستخرج:', 'Raw Decoded Payload:')}
                </p>
                <pre
                  dir={lang === 'ar' && payload.type === 'text' ? 'auto' : 'ltr'}
                  className="max-h-[200px] overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono-tabular text-xs text-[var(--text-primary)] whitespace-pre-wrap break-all select-all"
                >
                  {payload.raw}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
