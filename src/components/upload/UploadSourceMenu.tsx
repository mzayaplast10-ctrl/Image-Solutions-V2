import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ClipboardPaste,
  FolderOpen,
  Link2,
  Loader2,
  MousePointerClick,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  dataUrlToFile,
  getRegisteredUploadSources,
  readImagesFromClipboard,
  type UploadSourcePlugin,
} from '../../lib/uploadSources.ts';

interface UploadSourceMenuProps {
  multiple?: boolean;
  onFilesSelected: (files: File[]) => void;
  onTriggerDropHint?: () => void;
  onError?: (message: string) => void;
  primaryLabelAr?: string;
  primaryLabelEn?: string;
  size?: 'md' | 'lg';
}

export function UploadSourceMenu({
  multiple = false,
  onFilesSelected,
  onTriggerDropHint,
  onError,
  primaryLabelAr,
  primaryLabelEn,
  size = 'md',
}: UploadSourceMenuProps) {
  const { t, pendingDroppedFile, consumePendingDroppedFile } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [urlModalOpen, setUrlModalOpen] = useState(false);
  const [remoteUrl, setRemoteUrl] = useState('');
  const [urlLoading, setUrlLoading] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);

  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const sources = useMemo(() => getRegisteredUploadSources(), []);

  useEffect(() => {
    if (!pendingDroppedFile) return;
    const file = consumePendingDroppedFile();
    if (file) {
      onFilesSelected([file]);
    }
  }, [pendingDroppedFile, consumePendingDroppedFile, onFilesSelected]);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCameraStream = useCallback(
    async (facing: 'environment' | 'user') => {
      stopCameraStream();
      setCameraError(null);
      setCameraLoading(true);
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            t('الكاميرا غير مدعومة في هذا المتصفح أو السياق.', 'Camera access is not supported in this browser.')
          );
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        const msg =
          err instanceof Error && err.name === 'NotAllowedError'
            ? t(
                'تم رفض إذن الكاميرا. اسمح بالوصول للكاميرا من إعدادات المتصفح ثم أعد المحاولة.',
                'Camera permission was denied. Allow camera access in your browser settings and retry.'
              )
            : err instanceof Error
              ? err.message
              : t('تعذر تشغيل الكاميرا على هذا الجهاز.', 'Could not start device camera.');
        setCameraError(msg);
      } finally {
        setCameraLoading(false);
      }
    },
    [stopCameraStream, t]
  );

  useEffect(() => {
    if (cameraModalOpen) {
      startCameraStream(facingMode);
    } else {
      stopCameraStream();
    }
    return () => {
      stopCameraStream();
    };
  }, [cameraModalOpen, facingMode, startCameraStream, stopCameraStream]);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError(t('تعذر التقاط الصورة من الكاميرا', 'Failed to capture camera frame'));
          return;
        }
        const file = new File([blob], `camera-capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
        setCameraModalOpen(false);
        stopCameraStream();
        onFilesSelected([file]);
      },
      'image/jpeg',
      0.92
    );
  };

  const handleClipboardClick = async () => {
    setMenuOpen(false);
    try {
      const files = await readImagesFromClipboard();
      onFilesSelected(multiple ? files : [files[0]]);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : t('تعذر قراءة الحافظة. جرّب Ctrl+V مباشرة.', 'Clipboard read failed. Try Ctrl+V directly.');
      onError?.(message);
    }
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remoteUrl.trim() || urlLoading) return;

    setUrlLoading(true);
    setUrlError(null);

    try {
      const resp = await fetch('/api/images/fetch-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: remoteUrl.trim() }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || t('تعذر جلب الصورة من الرابط', 'Failed to fetch image from URL'));
      }

      const file = dataUrlToFile(data.dataUrl, data.fileName || 'remote-image.png', data.mimeType || 'image/png');
      setUrlModalOpen(false);
      setRemoteUrl('');
      onFilesSelected([file]);
    } catch (err) {
      setUrlError(err instanceof Error ? err.message : t('حدث خطأ أثناء تحميل الرابط', 'Error loading remote URL'));
    } finally {
      setUrlLoading(false);
    }
  };

  const handleSelectSource = (plugin: UploadSourcePlugin) => {
    if (plugin.id === 'device') {
      setMenuOpen(false);
      fileInputRef.current?.click();
      return;
    }
    if (plugin.id === 'drop') {
      setMenuOpen(false);
      onTriggerDropHint?.();
      return;
    }
    if (plugin.id === 'clipboard') {
      handleClipboardClick();
      return;
    }
    if (plugin.id === 'camera') {
      setMenuOpen(false);
      setCameraError(null);
      setCameraModalOpen(true);
      return;
    }
    if (plugin.id === 'url') {
      setMenuOpen(false);
      setUrlError(null);
      setUrlModalOpen(true);
    }
  };

  const getSourceIcon = (id: string) => {
    switch (id) {
      case 'device':
        return <FolderOpen className="h-4 w-4 text-[var(--accent-text)]" />;
      case 'drop':
        return <MousePointerClick className="h-4 w-4 text-[var(--accent-text)]" />;
      case 'clipboard':
        return <ClipboardPaste className="h-4 w-4 text-[var(--accent-text)]" />;
      case 'camera':
        return <Camera className="h-4 w-4 text-[var(--accent-text)]" />;
      case 'url':
        return <Link2 className="h-4 w-4 text-[var(--accent-text)]" />;
      default:
        return <Upload className="h-4 w-4 text-[var(--accent-text)]" />;
    }
  };

  const mainLabel =
    primaryLabelAr && primaryLabelEn
      ? t(primaryLabelAr, primaryLabelEn)
      : multiple
        ? t('إضافة صور من الجهاز', 'Add Images from Device')
        : t('اختر صورة من الجهاز', 'Choose Image from Device');

  const btnHeight = size === 'lg' ? 'min-h-[46px]' : 'min-h-[42px]';

  return (
    <div ref={containerRef} className="relative inline-flex items-stretch">
      <input
        ref={fileInputRef}
        type="file"
        multiple={multiple}
        accept="image/*,.tif,.tiff,.ico,.avif,.bmp,.svg,.heic,.heif,.dng,.cr2,.cr3,.nef,.arw,.raf,.orf,.rw2"
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length > 0) {
            onFilesSelected(files);
          }
          e.target.value = '';
        }}
      />

      {/* Split Primary + Dropdown Trigger */}
      <div className="inline-flex overflow-hidden rounded-lg brand-gradient shadow-sm">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={`inline-flex ${btnHeight} items-center gap-2 px-4 py-2 text-sm font-bold text-white transition-opacity hover:opacity-90 whitespace-nowrap`}
        >
          <Upload className="h-4 w-4" />
          <span>{mainLabel}</span>
        </button>

        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={t('اختيار مصدر رفع آخر', 'Choose another upload source')}
          onClick={() => setMenuOpen((prev) => !prev)}
          className={`inline-flex ${btnHeight} items-center justify-center border-s border-white/25 px-2.5 text-white transition-colors hover:bg-black/15`}
        >
          <ChevronDown className={`h-4 w-4 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Dropdown Sources Menu */}
      {menuOpen && (
        <div
          role="menu"
          aria-label={t('مصادر رفع الصور', 'Image upload sources')}
          className="absolute start-0 top-full z-40 mt-2 w-72 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 shadow-2xl"
        >
          <div className="px-2.5 py-1.5 text-xs font-bold text-[var(--accent-text)]">
            {t('اختر مصدر الصورة', 'Select Image Source')}
          </div>

          <div className="mt-1 space-y-1">
            {sources.map((plugin) => (
              <button
                key={plugin.id}
                type="button"
                role="menuitem"
                onClick={() => handleSelectSource(plugin)}
                className="flex w-full items-start gap-3 rounded-lg px-2.5 py-2 text-start transition-colors hover:bg-[var(--bg-elevated)]"
              >
                <span className="mt-0.5 shrink-0">{getSourceIcon(plugin.id)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold text-[var(--text-primary)]">
                    {t(plugin.labelAr, plugin.labelEn)}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-[var(--text-secondary)]">
                    {t(plugin.descriptionAr, plugin.descriptionEn)}
                  </span>
                </span>
              </button>
            ))}
          </div>

          <div className="mt-2 border-t border-[var(--border-subtle)] px-2.5 pt-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
            {t(
              'المصادر السحابية (Google Drive وDropbox وOneDrive) مهيأة عبر بنية الإضافات للتفعيل بعد مرحلة الربط السحابي.',
              'Cloud connectors (Google Drive, Dropbox, OneDrive) are supported via the plugin registry for the upcoming cloud phase.'
            )}
          </div>
        </div>
      )}

      {/* Direct URL Modal */}
      {urlModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="url-import-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-4">
              <h3 id="url-import-title" className="text-lg font-bold text-[var(--text-primary)]">
                {t('استيراد صورة من رابط مباشر', 'Import Image from Direct URL')}
              </h3>
              <button
                type="button"
                onClick={() => setUrlModalOpen(false)}
                aria-label={t('إغلاق', 'Close')}
                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUrlSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="remote-image-url" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                  {t('رابط الصورة المباشر (http / https)', 'Direct Image URL (http / https)')}
                </label>
                <input
                  id="remote-image-url"
                  type="url"
                  dir="ltr"
                  required
                  autoFocus
                  value={remoteUrl}
                  onChange={(e) => setRemoteUrl(e.target.value)}
                  placeholder="https://example.com/photo.jpg"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                />
                <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                  {t(
                    'يتم فحص نوع الملف الفعلي وحجمه (بحد أقصى 20 MB) وحمايته من الروابط الخاصة قبل التحميل.',
                    'Remote files are verified by image format signature and limited to 20 MB.'
                  )}
                </p>
              </div>

              {urlError && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs leading-relaxed text-red-400">
                  {urlError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setUrlModalOpen(false)}
                  className="min-h-[40px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  {t('إلغاء', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={urlLoading || !remoteUrl.trim()}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg brand-gradient px-5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                >
                  {urlLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t('جارٍ التحميل...', 'Loading...')}
                    </>
                  ) : (
                    <>
                      <Link2 className="h-4 w-4" />
                      {t('جلب الصورة', 'Fetch Image')}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Camera Capture Modal */}
      {cameraModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="camera-capture-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div className="w-full max-w-xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-4">
              <h3 id="camera-capture-title" className="text-lg font-bold text-[var(--text-primary)]">
                {t('التقاط صورة بالكاميرا', 'Capture Photo with Camera')}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setCameraModalOpen(false);
                  stopCameraStream();
                }}
                aria-label={t('إغلاق الكاميرا', 'Close camera')}
                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-black">
              {cameraError ? (
                <div className="flex min-h-[260px] flex-col items-center justify-center p-6 text-center">
                  <p className="text-sm leading-relaxed text-red-400">{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => startCameraStream(facingMode)}
                    className="mt-4 inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {t('إعادة المحاولة', 'Retry Camera')}
                  </button>
                </div>
              ) : (
                <div className="relative flex min-h-[260px] items-center justify-center">
                  {cameraLoading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-xs text-white">
                      <Loader2 className="me-2 h-4 w-4 animate-spin" />
                      {t('جارٍ تشغيل الكاميرا...', 'Starting camera...')}
                    </div>
                  )}
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="max-h-[380px] w-full object-contain"
                  />
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t('تبديل الكاميرا', 'Switch Camera')}
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setCameraModalOpen(false);
                    stopCameraStream();
                  }}
                  className="min-h-[40px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  {t('إلغاء', 'Cancel')}
                </button>
                <button
                  type="button"
                  disabled={Boolean(cameraError) || cameraLoading}
                  onClick={handleCapturePhoto}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg brand-gradient px-5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-40"
                >
                  <Camera className="h-4 w-4" />
                  {t('التقاط الصورة', 'Capture Photo')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
