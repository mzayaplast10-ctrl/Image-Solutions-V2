import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  EyeOff,
  FileImage,
  Info,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { useHistory } from '../../hooks/useHistory.ts';
import { formatBytes } from '../../lib/imageEngine.ts';
import {
  inspectImageExifMetadata,
  stripImageMetadataLossless,
  type StripExifResult,
} from '../../lib/exifRemoverEngine.ts';
import { buildZipArchive, type ZipEntryInput } from '../../lib/zipArchive.ts';
import { UploadSourceMenu } from '../upload/UploadSourceMenu.tsx';
import { HistoryControls } from './HistoryControls.tsx';

interface ProcessedExifItem {
  id: string;
  fileName: string;
  mimeType: string;
  previewUrl: string;
  originalBytes: Uint8Array;
  result: StripExifResult;
}

function buildSyntheticExifJpegSample(canvas: HTMLCanvasElement): Uint8Array | null {
  const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
  const base64 = dataUrl.split(',')[1];
  if (!base64) return null;
  const bin = atob(base64);
  const jpegBytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) jpegBytes[i] = bin.charCodeAt(i);
  if (jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) return jpegBytes;

  // Build valid minimal TIFF/EXIF APP1 segment containing Make="DemoCam", Model="Studio-M1", DateTime, and GPS
  const tiff: number[] = [
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    // IFD0 count = 4
    0x04, 0x00,
  ];

  // Fixed data area starts after IFD0 (8 + 2 + 4*12 + 4 = 62)
  const makeStr = 'DemoCam\0'; // offset 62 (len 8)
  const modelStr = 'Studio-M1\0'; // offset 70 (len 10)
  const dateStr = '2026:12:18 14:30:00\0'; // offset 80 (len 20)
  const gpsIfdOffset = 100;

  // Make (0x010F), type=2 ASCII, count=8
  tiff.push(0x0f, 0x01, 0x02, 0x00, 0x08, 0x00, 0x00, 0x00, 62, 0x00, 0x00, 0x00);
  // Model (0x0110), type=2 ASCII, count=10
  tiff.push(0x10, 0x01, 0x02, 0x00, 0x0a, 0x00, 0x00, 0x00, 70, 0x00, 0x00, 0x00);
  // DateTime (0x0132), type=2 ASCII, count=20
  tiff.push(0x32, 0x01, 0x02, 0x00, 0x14, 0x00, 0x00, 0x00, 80, 0x00, 0x00, 0x00);
  // GPSInfoIFDPointer (0x8825), type=4 LONG, count=1
  tiff.push(0x25, 0x88, 0x04, 0x00, 0x01, 0x00, 0x00, 0x00, gpsIfdOffset, 0x00, 0x00, 0x00);
  // Next IFD = 0
  tiff.push(0x00, 0x00, 0x00, 0x00);

  for (const s of [makeStr, modelStr, dateStr]) {
    for (let i = 0; i < s.length; i++) tiff.push(s.charCodeAt(i));
  }

  // GPS IFD at offset 100: count=4 (LatRef, Lat, LonRef, Lon)
  // GPS IFD size = 2 + 4*12 + 4 = 54 -> rationals start at 154
  const latDataOffset = 154;
  const lonDataOffset = 154 + 24;
  tiff.push(0x04, 0x00);
  // 0x0001 GPSLatitudeRef = "N\0"
  tiff.push(0x01, 0x00, 0x02, 0x00, 0x02, 0x00, 0x00, 0x00, 0x4e, 0x00, 0x00, 0x00);
  // 0x0002 GPSLatitude (RATIONAL * 3)
  tiff.push(0x02, 0x00, 0x05, 0x00, 0x03, 0x00, 0x00, 0x00, latDataOffset, 0x00, 0x00, 0x00);
  // 0x0003 GPSLongitudeRef = "E\0"
  tiff.push(0x03, 0x00, 0x02, 0x00, 0x02, 0x00, 0x00, 0x00, 0x45, 0x00, 0x00, 0x00);
  // 0x0004 GPSLongitude (RATIONAL * 3)
  tiff.push(0x04, 0x00, 0x05, 0x00, 0x03, 0x00, 0x00, 0x00, lonDataOffset, 0x00, 0x00, 0x00);
  tiff.push(0x00, 0x00, 0x00, 0x00);

  const pushRational = (num: number, den: number) => {
    tiff.push(num & 0xff, (num >> 8) & 0xff, (num >> 16) & 0xff, (num >> 24) & 0xff);
    tiff.push(den & 0xff, (den >> 8) & 0xff, (den >> 16) & 0xff, (den >> 24) & 0xff);
  };
  // 24° 42' 49" N, 46° 40' 31" E
  pushRational(24, 1);
  pushRational(42, 1);
  pushRational(49, 1);
  pushRational(46, 1);
  pushRational(40, 1);
  pushRational(31, 1);

  const app1Payload = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00, ...tiff];
  const app1Len = app1Payload.length + 2;
  const app1Segment = new Uint8Array([0xff, 0xe1, (app1Len >> 8) & 0xff, app1Len & 0xff, ...app1Payload]);

  const combined = new Uint8Array(2 + app1Segment.length + (jpegBytes.length - 2));
  combined.set(jpegBytes.subarray(0, 2), 0);
  combined.set(app1Segment, 2);
  combined.set(jpegBytes.subarray(2), 2 + app1Segment.length);
  return combined;
}

function downloadUint8Array(bytes: Uint8Array, mimeType: string, fileName: string) {
  const safeCopy = new Uint8Array(bytes.byteLength);
  safeCopy.set(bytes);
  const blob = new Blob([safeCopy.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function deriveCleanedName(originalName: string, mimeType: string): string {
  const dot = originalName.lastIndexOf('.');
  const stem = dot > 0 ? originalName.slice(0, dot) : originalName;
  if (mimeType === 'image/png') return `${stem}-clean.png`;
  if (mimeType === 'image/webp') return `${stem}-clean.webp`;
  return `${stem}-clean.jpg`;
}

export function ExifRemoverWorkbench() {
  const { t } = useApp();
  const [items, setItems] = useState<ProcessedExifItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const {
    state: scrubOptions,
    set: setScrubOptions,
    undo: undoScrubOptions,
    redo: redoScrubOptions,
    reset: resetScrubOptions,
    canUndo: canUndoScrub,
    canRedo: canRedoScrub,
    historyCount: scrubHistoryCount,
    futureCount: scrubFutureCount,
  } = useHistory<{ stripIccProfile: boolean }>({ stripIccProfile: false }, { maxSteps: 20, debounceMs: 0 });
  const stripIccProfile = scrubOptions.stripIccProfile;
  const setStripIccProfile = useCallback(
    (checked: boolean) => setScrubOptions({ stripIccProfile: checked }, { immediate: true }),
    [setScrubOptions]
  );
  const [isDragging, setIsDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      items.forEach((it) => URL.revokeObjectURL(it.previewUrl));
    };
  }, [items]);

  const cleanNonLosslessViaCanvas = useCallback(async (file: File): Promise<Uint8Array | null> => {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('decode failed'));
        el.src = objectUrl;
      });
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 800;
      canvas.height = img.naturalHeight || 600;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (!blob) return null;
      return new Uint8Array(await blob.arrayBuffer());
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }, []);

  const processFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setBusy(true);
      setErrorMsg(null);
      try {
        const newItems: ProcessedExifItem[] = [];
        for (const file of files) {
          const buf = await file.arrayBuffer();
          const originalBytes = new Uint8Array(buf);
          let result = stripImageMetadataLossless(originalBytes, { stripIccProfile });
          let mimeType =
            result.beforeReport.format === 'jpeg'
              ? 'image/jpeg'
              : result.beforeReport.format === 'png'
              ? 'image/png'
              : result.beforeReport.format === 'webp'
              ? 'image/webp'
              : file.type || 'image/png';

          if (!result.lossless) {
            const reencoded = await cleanNonLosslessViaCanvas(file);
            if (reencoded) {
              mimeType = 'image/png';
              result = {
                cleanedBytes: reencoded,
                originalBytes: originalBytes.length,
                cleanedSizeBytes: reencoded.length,
                savedBytes: Math.max(0, originalBytes.length - reencoded.length),
                lossless: false,
                removedSegments: ['Container Re-encode (PNG)'],
                beforeReport: result.beforeReport,
                afterReport: inspectImageExifMetadata(reencoded),
              };
            }
          }

          const previewBlobCopy = new Uint8Array(result.cleanedBytes.byteLength);
          previewBlobCopy.set(result.cleanedBytes);
          const previewUrl = URL.createObjectURL(
            new Blob([previewBlobCopy.buffer], { type: mimeType })
          );

          newItems.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            fileName: file.name,
            mimeType,
            previewUrl,
            originalBytes,
            result,
          });
        }

        setItems((prev) => [...prev, ...newItems]);
        if (newItems.length > 0) {
          setSelectedId(newItems[0].id);
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('تعذرت قراءة ملف الصورة.', 'Unable to inspect image file.')
        );
      } finally {
        setBusy(false);
      }
    },
    [cleanNonLosslessViaCanvas, stripIccProfile, t]
  );

  // Re-run stripping when ICC profile toggle changes
  useEffect(() => {
    setItems((prev) =>
      prev.map((item) => {
        if (!item.result.lossless) return item;
        const updated = stripImageMetadataLossless(item.originalBytes, { stripIccProfile });
        return { ...item, result: updated };
      })
    );
  }, [stripIccProfile]);

  const loadSampleExifImage = useCallback(async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/src/assets/images/sample_architecture_photo_1797357888687.jpg');
      const blob = await resp.blob();
      const imgUrl = URL.createObjectURL(blob);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Sample load error'));
        el.src = imgUrl;
      });
      URL.revokeObjectURL(imgUrl);

      const canvas = document.createElement('canvas');
      canvas.width = Math.min(1000, img.naturalWidth || 800);
      canvas.height = Math.round(canvas.width * ((img.naturalHeight || 600) / (img.naturalWidth || 800)));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const jpegWithExif = buildSyntheticExifJpegSample(canvas);
      if (!jpegWithExif) throw new Error('Could not synthesize EXIF sample');

      const sampleCopy = new Uint8Array(jpegWithExif.byteLength);
      sampleCopy.set(jpegWithExif);
      const sampleFile = new File([sampleCopy.buffer], 'sample-photo-with-gps-exif.jpg', {
        type: 'image/jpeg',
      });
      await processFiles([sampleFile]);
    } catch {
      setErrorMsg(t('تعذر تحميل صورة العينة.', 'Failed to load EXIF sample photo.'));
    } finally {
      setBusy(false);
    }
  }, [processFiles, t]);

  const handleDownloadAllZip = useCallback(async () => {
    if (items.length === 0) return;
    const entries: ZipEntryInput[] = items.map((item) => ({
      name: deriveCleanedName(item.fileName, item.mimeType),
      data: item.result.cleanedBytes,
    }));
    const zipBytes = buildZipArchive(entries);
    downloadUint8Array(zipBytes, 'application/zip', 'cleaned-images-no-exif.zip');
  }, [items]);

  const activeItem = items.find((it) => it.id === selectedId) ?? items[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Dropzone & Controls */}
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
          void processFiles(dropped);
        }}
        className={`rounded-2xl border-2 border-dashed p-6 md:p-8 text-center transition-colors ${
          isDragging
            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
        }`}
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
          <EyeOff className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('فحص وإزالة بيانات EXIF والموقع الجغرافي من الصور', 'Inspect & Remove EXIF, GPS & Hidden Metadata')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'حذف ثنائي مباشر داخل المتصفح يحافظ على الجودة الأصلية لبكسلات JPG وPNG وWebP 100% دون رفع صورك لأي خادم.',
            'Lossless binary segment scrubbing inside your browser—preserves native JPG, PNG, and WebP pixel quality with zero uploads.'
          )}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <UploadSourceMenu
            multiple
            size="lg"
            primaryLabelAr="إضافة صور للفحص والتنظيف"
            primaryLabelEn="Select Photos to Clean"
            onFilesSelected={(files) => void processFiles(files)}
            onError={(msg) => setErrorMsg(msg)}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void loadSampleExifImage()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t('تجربة صورة تحوي EXIF وGPS', 'Try Sample Photo with GPS & EXIF')}</span>
          </button>
        </div>

        <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
          <input
            type="checkbox"
            checked={stripIccProfile}
            onChange={(e) => setStripIccProfile(e.target.checked)}
            className="h-4 w-4 rounded border-[var(--border-subtle)] accent-[var(--btn-primary)]"
          />
          <span>
            {t(
              'حذف ملف تعريف الألوان (ICC Profile) أيضاً لتقليص الحجم لأقصى حد',
              'Also strip embedded ICC Color Profile for smallest file size'
            )}
          </span>
        </label>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-400">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {items.length > 0 && activeItem && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* File Queue Sidebar */}
          <div className="space-y-3 lg:sticky lg:top-[72px] lg:col-span-4 lg:self-start">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {t(`الصور المعالجة (${items.length})`, `Processed Photos (${items.length})`)}
              </h3>
              <div className="flex items-center gap-2">
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => void handleDownloadAllZip()}
                    className="inline-flex items-center gap-1.5 rounded-lg brand-gradient px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    <span>{t('تنزيل الكل ZIP', 'Download All ZIP')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setItems([]);
                    setSelectedId(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t('مسح', 'Clear')}</span>
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {items.map((item) => {
                const isSelected = item.id === activeItem.id;
                const hadSensitive =
                  item.result.beforeReport.hasGps || item.result.beforeReport.hasExif || item.result.beforeReport.hasMetadata;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3 text-start transition-colors ${
                      isSelected
                        ? 'border-[var(--btn-primary)] bg-[var(--bg-elevated)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <img
                      src={item.previewUrl}
                      alt={item.fileName}
                      className="h-12 w-12 shrink-0 rounded-lg object-cover border border-[var(--border-subtle)]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[var(--text-primary)]">{item.fileName}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)] font-mono-tabular">
                        <span>{formatBytes(item.result.originalBytes)}</span>
                        <span>→</span>
                        <span className="text-emerald-500 font-semibold">
                          {formatBytes(item.result.cleanedSizeBytes)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs">
                        {hadSensitive ? (
                          <span className="text-emerald-500 font-semibold">
                            {t(
                              `تم مسح ${item.result.beforeReport.fields.length || item.result.removedSegments.length} عنصر وصفي`,
                              `Scrubbed ${item.result.beforeReport.fields.length || item.result.removedSegments.length} metadata items`
                            )}
                          </span>
                        ) : (
                          <span className="text-[var(--text-secondary)]">
                            {t('نظيفة مسبقاً من EXIF', 'Already clean')}
                          </span>
                        )}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detailed Inspection & Download Panel */}
          <div className="space-y-5 lg:col-span-8">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                <div className="flex items-center gap-3">
                  <FileImage className="h-5 w-5 text-[var(--accent-text)]" />
                  <div>
                    <h3 className="text-base font-bold text-[var(--text-primary)]">{activeItem.fileName}</h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {activeItem.result.beforeReport.formatLabel} ·{' '}
                      {activeItem.result.lossless
                        ? t('تنظيف ثنائي بدون فقدان جودة (Lossless)', 'Lossless Binary Scrub')
                        : t('إعادة تصدير نظيف (PNG)', 'Clean PNG Re-encode')}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    downloadUint8Array(
                      activeItem.result.cleanedBytes,
                      activeItem.mimeType,
                      deriveCleanedName(activeItem.fileName, activeItem.mimeType)
                    )
                  }
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg brand-gradient px-5 py-2 text-sm font-bold text-white hover:opacity-90"
                >
                  <Download className="h-4 w-4" />
                  <span>{t('تنزيل الصورة النظيفة', 'Download Clean Photo')}</span>
                </button>
              </div>

              {/* Privacy Audit Summary Cards */}
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                    <ShieldCheck className="h-4 w-4 text-emerald-500" />
                    <span>{t('حالة الصورة بعد المعالجة', 'Post-Scrub Status')}</span>
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-emerald-500">
                    {!activeItem.result.afterReport.hasMetadata
                      ? t('نظيفة 100% — خالية من EXIF وGPS', '100% Clean — Zero EXIF/GPS')
                      : t('تم حذف المقاطع الحساسة', 'Sensitive Segments Removed')}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                    <MapPin className="h-4 w-4 text-amber-500" />
                    <span>{t('بيانات الموقع الجغرافي (GPS)', 'GPS Location Tags')}</span>
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-[var(--text-primary)]">
                    {activeItem.result.beforeReport.hasGps
                      ? t('تم اكتشافها وإزالتها بالكامل', 'Detected & Scrubbed')
                      : t('غير موجودة في الصورة', 'None Detected')}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                    <Info className="h-4 w-4 text-[var(--accent-text)]" />
                    <span>{t('الحجم الموفّر', 'Metadata Space Saved')}</span>
                  </div>
                  <p className="mt-1.5 font-mono-tabular text-sm font-bold text-[var(--text-primary)]">
                    {formatBytes(activeItem.result.savedBytes)}
                  </p>
                </div>
              </div>

              {activeItem.result.beforeReport.hasGps && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-300">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>
                    {t(
                      'كانت هذه الصورة تحتوي على إحداثيات الموقع الجغرافي GPS المخفية التي قد تكشف مكان التقاطها؛ تم مسحها نهائياً في النسخة الجاهزة للتنزيل.',
                      'This photo contained hidden GPS location coordinates that could reveal where it was taken. They have been completely scrubbed from the clean download.'
                    )}
                  </span>
                </div>
              )}

              {/* Preview + Detected Fields */}
              <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-12">
                <div className="md:col-span-5">
                  <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
                    {t('معاينة النسخة النظيفة', 'Cleaned Photo Preview')}
                  </p>
                  <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]">
                    <img
                      src={activeItem.previewUrl}
                      alt={activeItem.fileName}
                      className="max-h-64 w-full object-contain"
                    />
                  </div>
                  {activeItem.result.removedSegments.length > 0 && (
                    <div className="mt-3 text-xs text-[var(--text-secondary)]">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {t('المقاطع المحذوفة: ', 'Removed Segments: ')}
                      </span>
                      <span className="font-mono-tabular">
                        {activeItem.result.removedSegments.join(' · ')}
                      </span>
                    </div>
                  )}
                  <div className="mt-3 border-t border-[var(--border-subtle)] pt-3">
                    <HistoryControls
                      canUndo={canUndoScrub}
                      canRedo={canRedoScrub}
                      onUndo={undoScrubOptions}
                      onRedo={redoScrubOptions}
                      onReset={() => resetScrubOptions({ stripIccProfile: false })}
                      historyCount={scrubHistoryCount}
                      futureCount={scrubFutureCount}
                      compact
                    />
                  </div>
                </div>

                <div className="md:col-span-7">
                  <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
                    {t(
                      `البيانات الوصفية المكتشفة قبل الحذف (${activeItem.result.beforeReport.fields.length})`,
                      `Metadata Fields Detected Before Scrubbing (${activeItem.result.beforeReport.fields.length})`
                    )}
                  </p>
                  {activeItem.result.beforeReport.fields.length === 0 ? (
                    <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-sm text-[var(--text-secondary)]">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                      <span>
                        {t(
                          'لم يتم العثور على حقول EXIF أو GPS في هذه الصورة — ملفك آمن للنشر بالفعل.',
                          'No EXIF or GPS metadata fields were found in this image—it is already safe to share.'
                        )}
                      </span>
                    </div>
                  ) : (
                    <div className="max-h-72 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] divide-y divide-[var(--border-subtle)]">
                      {activeItem.result.beforeReport.fields.map((field) => (
                        <div key={field.key} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                          <div className="min-w-0">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {t(field.labelAr, field.labelEn)}
                            </span>
                            {field.sensitive && (
                              <span className="ms-2 font-semibold text-amber-500">
                                {t('· حساس (حُذف)', '· Sensitive (Removed)')}
                              </span>
                            )}
                          </div>
                          <span className="font-mono-tabular truncate max-w-[50%] text-[var(--text-secondary)]">
                            {field.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
