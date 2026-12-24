import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowLeftRight,
  CheckCircle2,
  Download,
  Film,
  Info,
  Layers,
  Pause,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes } from '../../lib/imageEngine.ts';
import { consumeWorkflowHandoff } from '../../lib/workflowHandoff.ts';
import { WorkflowHandoffBar } from './WorkflowHandoffBar.tsx';
import {
  buildFramesZipBlob,
  buildZipBlob,
  convertDecodedImage,
  createAnimatedSampleGifFile,
  decodeFileForUniversalConverter,
  probeBrowserCodecCapabilities,
  TARGET_FORMATS,
  type BrowserCodecCapabilities,
  type ConvertTargetFormat,
  type DecodedImageSource,
  type UniversalConvertResult,
} from '../../lib/universalConverter.ts';
import type { ZipEntryInput } from '../../lib/zipArchive.ts';
import {
  createBaseManifestMeta,
  type BinaryAssetEntry,
  type ConverterProjectPayload,
  type MadyAssetRef,
  type MadyProjectManifest,
} from '../../lib/madyProject.ts';
import { bytesToFile, consumePendingMadyProject, serializeImageElementOrCanvas } from '../../lib/projectBrowserBridge.ts';
import { UploadSourceMenu } from '../upload/UploadSourceMenu.tsx';
import { CompareDividerOverlay } from './BeforeAfterCompare.tsx';
import { ProjectSaveOpenBar } from './ProjectSaveOpenBar.tsx';

const SAMPLE_FILES = [
  {
    src: '/src/assets/images/sample_product_studio_1797357890560.jpg',
    fileName: 'product-studio-sample.jpg',
    labelAr: 'صورة منتج (JPG)',
    labelEn: 'Product Sample',
  },
  {
    src: '/src/assets/images/sample_architecture_photo_1797357888687.jpg',
    fileName: 'architecture-sample.jpg',
    labelAr: 'صورة معمارية (JPG)',
    labelEn: 'Architecture Sample',
  },
];

const ICO_PRESET_SIZES = [16, 32, 48, 64, 128, 256];

interface QueueEntry {
  id: string;
  file?: File;
  source: DecodedImageSource;
}

interface ConvertWorkbenchProps {
  initialTargetFormat?: ConvertTargetFormat;
  sourceFormatHint?: string;
}

export function ConvertWorkbench({
  initialTargetFormat,
  sourceFormatHint,
}: ConvertWorkbenchProps = {}) {
  const { lang, t } = useApp();
  const dropRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const origCanvasRef = useRef<HTMLCanvasElement>(null);
  const outCanvasRef = useRef<HTMLCanvasElement>(null);

  const [capabilities, setCapabilities] = useState<BrowserCodecCapabilities>({
    avifEncode: false,
    webpEncode: true,
    imageDecoderApi: false,
  });

  const [queue, setQueue] = useState<QueueEntry[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dropHintActive, setDropHintActive] = useState(false);

  // Conversion parameters
  const [targetFormat, setTargetFormat] = useState<ConvertTargetFormat>(initialTargetFormat ?? 'webp');
  const [quality, setQuality] = useState<number>(0.88);
  const [bgFallback, setBgFallback] = useState<string>('#FFFFFF');
  const [bmpIncludeAlpha, setBmpIncludeAlpha] = useState<boolean>(false);
  const [customWidth, setCustomWidth] = useState<string>('');
  const [customHeight, setCustomHeight] = useState<string>('');

  useEffect(() => {
    if (initialTargetFormat) {
      setTargetFormat(initialTargetFormat);
    }
  }, [initialTargetFormat, sourceFormatHint]);
  const [lockRatio, setLockRatio] = useState<boolean>(true);
  const [svgScale, setSvgScale] = useState<number>(1);
  const [icoSizes, setIcoSizes] = useState<number[]>([16, 32, 48, 64, 128]);
  const [selectedFrameIndex, setSelectedFrameIndex] = useState<number>(0);

  // Animation playback & Before/After compare
  const [isPlayingAnim, setIsPlayingAnim] = useState<boolean>(true);
  const [compareSplit, setCompareSplit] = useState<number>(50);
  const [showCompareSlider, setShowCompareSlider] = useState<boolean>(true);

  const [activeResult, setActiveResult] = useState<UniversalConvertResult | null>(null);
  const [isConverting, setIsConverting] = useState<boolean>(false);
  const [isBatchZipping, setIsBatchZipping] = useState<boolean>(false);
  const [zipProgressMap, setZipProgressMap] = useState<Record<string, number>>({});
  const [isExtractingFrames, setIsExtractingFrames] = useState<boolean>(false);
  const [frameExtractFmt, setFrameExtractFmt] = useState<'png' | 'jpg' | 'webp'>('png');
  const [customOutputName, setCustomOutputName] = useState<string>('');

  useEffect(() => {
    probeBrowserCodecCapabilities().then(setCapabilities).catch(() => {});
  }, []);

  const activeEntry = useMemo(
    () => queue.find((item) => item.id === activeId) ?? queue[0] ?? null,
    [activeId, queue]
  );

  const ingestFiles = useCallback(async (files: File[]) => {
    if (files.length === 0) return;
    setErrorMsg(null);
    const added: QueueEntry[] = [];
    const errors: string[] = [];

    for (const file of files) {
      try {
        const decoded = await decodeFileForUniversalConverter(file);
        added.push({
          id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          source: decoded,
        });
      } catch (err) {
        errors.push(
          `${file.name}: ${err instanceof Error ? err.message : t('تعذر قراءة الملف', 'Failed to decode file')}`
        );
      }
    }

    if (errors.length > 0) {
      setErrorMsg(errors.join(' · '));
    }

    if (added.length > 0) {
      setQueue((prev) => [...prev, ...added]);
      setActiveId(added[0].id);
      setSelectedFrameIndex(0);
      setCustomWidth('');
      setCustomHeight('');
      setCustomOutputName(added[0].source.baseName);
      setSvgScale(1);

      // Smart default: if an animated input is loaded, keep animation-capable format suggested if desired, else keep chosen
      if (added[0].source.metadata.isAnimated) {
        setIsPlayingAnim(true);
      }
    }
  }, [t]);

  const buildConverterProject = useCallback(
    async ({
      projectName,
      includeOriginalAssets,
    }: {
      projectName: string;
      includeOriginalAssets: boolean;
    }) => {
      const assets: MadyAssetRef[] = [];
      const binaryAssets: BinaryAssetEntry[] = [];
      const itemAssetIds: string[] = [];

      if (includeOriginalAssets) {
        for (let i = 0; i < queue.length; i++) {
          const entry = queue[i];
          const assetId = `conv-${i + 1}`;
          itemAssetIds.push(assetId);
          let bytes: Uint8Array;
          let mimeType: string;
          if (entry.file) {
            bytes = new Uint8Array(await entry.file.arrayBuffer());
            mimeType = entry.file.type || 'image/png';
          } else {
            const encoded = await serializeImageElementOrCanvas(entry.source.frames[0].canvas);
            bytes = encoded.bytes;
            mimeType = encoded.mimeType;
          }
          const zipPath = `assets/${assetId}-${entry.source.fileName.replace(/[/\\:*?"<>|]/g, '-')}`;
          assets.push({
            id: assetId,
            role: 'source',
            zipPath,
            fileName: entry.source.fileName,
            mimeType,
            width: entry.source.width,
            height: entry.source.height,
            byteLength: bytes.length,
          });
          binaryAssets.push({ zipPath, bytes });
        }
      }

      const payload: ConverterProjectPayload = {
        kind: 'converter',
        targetFormat,
        quality,
        bgFallback,
        bmpIncludeAlpha,
        customWidth,
        customHeight,
        lockRatio,
        svgScale,
        icoSizes,
        selectedFrameIndex,
        itemAssetIds,
      };

      const manifest = createBaseManifestMeta({
        projectName,
        workbench: 'converter',
        toolSlug: 'convert-image',
        includeOriginalAssets,
        requiresSourceRebind: !includeOriginalAssets && queue.length > 0,
        fonts: [],
        assets,
        exportSettings: {
          format: targetFormat,
          quality,
          width: Number(customWidth) || activeEntry?.source.width,
          height: Number(customHeight) || activeEntry?.source.height,
          fileName: customOutputName || activeEntry?.source.baseName || 'converted-image',
          bgFallback,
        },
        payload,
      });

      return { manifest, binaryAssets };
    },
    [
      activeEntry,
      bgFallback,
      bmpIncludeAlpha,
      customHeight,
      customOutputName,
      customWidth,
      icoSizes,
      lockRatio,
      quality,
      queue,
      selectedFrameIndex,
      svgScale,
      targetFormat,
    ]
  );

  const restoreConverterProject = useCallback(
    async (decoded: { manifest: MadyProjectManifest; assetMap: Map<string, Uint8Array> }) => {
      const payload = decoded.manifest.payload as ConverterProjectPayload;
      setTargetFormat(payload.targetFormat);
      setQuality(payload.quality);
      setBgFallback(payload.bgFallback);
      setBmpIncludeAlpha(payload.bmpIncludeAlpha);
      setCustomWidth(payload.customWidth);
      setCustomHeight(payload.customHeight);
      setLockRatio(payload.lockRatio);
      setSvgScale(payload.svgScale);
      setIcoSizes(payload.icoSizes);
      setSelectedFrameIndex(payload.selectedFrameIndex ?? 0);
      if (decoded.manifest.exportSettings?.fileName) {
        setCustomOutputName(decoded.manifest.exportSettings.fileName);
      }

      const files: File[] = [];
      for (const id of payload.itemAssetIds ?? []) {
        const ref = decoded.manifest.assets.find((a) => a.id === id);
        const bytes = ref ? decoded.assetMap.get(ref.zipPath) : undefined;
        if (ref && bytes) {
          files.push(bytesToFile(bytes, ref.fileName, ref.mimeType));
        }
      }
      if (files.length > 0) {
        setQueue([]);
        await ingestFiles(files);
      }
    },
    [ingestFiles]
  );

  useEffect(() => {
    const pending = consumePendingMadyProject('converter');
    if (pending) {
      restoreConverterProject(pending).catch(() => {});
      return;
    }
    const workflow = consumeWorkflowHandoff('image', 'image-converter');
    if (workflow?.files.length) {
      void ingestFiles(workflow.files);
    }
  }, [ingestFiles, restoreConverterProject]);

  const loadSampleUrl = async (url: string, fileName: string) => {
    setErrorMsg(null);
    try {
      const resp = await fetch(url);
      const blob = await resp.blob();
      const file = new File([blob], fileName, { type: blob.type || 'image/jpeg' });
      await ingestFiles([file]);
    } catch {
      setErrorMsg(t('تعذر تحميل صورة العينة', 'Failed to load sample photo'));
    }
  };

  const loadAnimatedSample = async () => {
    const file = createAnimatedSampleGifFile();
    await ingestFiles([file]);
  };

  // Global clipboard paste support
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length > 0) {
        e.preventDefault();
        ingestFiles(files);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [ingestFiles]);

  // Animate frames when an animated image is active & playing
  useEffect(() => {
    if (!activeEntry || activeEntry.source.frames.length <= 1 || !isPlayingAnim) return;
    const frames = activeEntry.source.frames;
    const delay = frames[selectedFrameIndex % frames.length]?.delayMs ?? 120;
    const timer = window.setTimeout(() => {
      setSelectedFrameIndex((prev) => (prev + 1) % frames.length);
    }, Math.max(40, delay));
    return () => window.clearTimeout(timer);
  }, [activeEntry, isPlayingAnim, selectedFrameIndex]);

  // Debounced live conversion preview for active item
  useEffect(() => {
    if (!activeEntry) {
      setActiveResult(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsConverting(true);
      try {
        const wNum = Number(customWidth);
        const hNum = Number(customHeight);
        const res = await convertDecodedImage(activeEntry.source, {
          targetFormat,
          quality,
          bgFallback,
          bmpIncludeAlpha,
          targetWidth: Number.isFinite(wNum) && wNum > 0 ? Math.round(wNum) : undefined,
          targetHeight: Number.isFinite(hNum) && hNum > 0 ? Math.round(hNum) : undefined,
          svgScale,
          icoSizes,
          selectedFrameIndex,
        });
        if (!cancelled) {
          setActiveResult(res);
          setErrorMsg(null);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : t('فشل التحويل', 'Conversion failed'));
        }
      } finally {
        if (!cancelled) setIsConverting(false);
      }
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    activeEntry,
    bgFallback,
    bmpIncludeAlpha,
    customHeight,
    customWidth,
    icoSizes,
    quality,
    selectedFrameIndex,
    svgScale,
    t,
    targetFormat,
  ]);

  // Paint Before & After comparison canvases
  useEffect(() => {
    if (!activeEntry) return;
    const frames = activeEntry.source.frames;
    const safeIdx = Math.min(Math.max(0, selectedFrameIndex), frames.length - 1);
    const origFrame = frames[safeIdx].canvas;

    const origCanvas = origCanvasRef.current;
    if (origCanvas) {
      const targetW = activeResult?.previewCanvas.width ?? origFrame.width;
      const targetH = activeResult?.previewCanvas.height ?? origFrame.height;
      origCanvas.width = targetW;
      origCanvas.height = targetH;
      const ctx = origCanvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(origFrame, 0, 0, targetW, targetH);
      }
    }

    const outCanvas = outCanvasRef.current;
    if (outCanvas && activeResult) {
      outCanvas.width = activeResult.previewCanvas.width;
      outCanvas.height = activeResult.previewCanvas.height;
      const ctx = outCanvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, outCanvas.width, outCanvas.height);
        ctx.drawImage(activeResult.previewCanvas, 0, 0);
      }
    }
  }, [activeEntry, activeResult, selectedFrameIndex]);

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadSingle = () => {
    if (!activeResult) return;
    const stem = customOutputName.trim().replace(/[/\\:*?"<>|]/g, '-');
    const ext = activeTargetInfo.ext;
    const filename = stem ? `${stem}.${ext}` : activeResult.outputFileName;
    downloadBlob(activeResult.blob, filename);
  };

  const handleDownloadAllZip = async () => {
    if (queue.length === 0 || isBatchZipping) return;
    setIsBatchZipping(true);
    setErrorMsg(null);
    const initialProgress: Record<string, number> = {};
    for (const q of queue) initialProgress[q.id] = 0;
    setZipProgressMap(initialProgress);
    try {
      const zipEntries: ZipEntryInput[] = [];
      const wNum = Number(customWidth);
      const hNum = Number(customHeight);

      for (const item of queue) {
        setZipProgressMap((prev) => ({ ...prev, [item.id]: 35 }));
        const res = await convertDecodedImage(item.source, {
          targetFormat,
          quality,
          bgFallback,
          bmpIncludeAlpha,
          targetWidth: Number.isFinite(wNum) && wNum > 0 ? Math.round(wNum) : undefined,
          targetHeight: Number.isFinite(hNum) && hNum > 0 ? Math.round(hNum) : undefined,
          svgScale,
          icoSizes,
          selectedFrameIndex: 0,
        });
        setZipProgressMap((prev) => ({ ...prev, [item.id]: 80 }));
        // Preserve original filename stem with target extension
        const stem = item.source.baseName.replace(/[/\\:*?"<>|]/g, '-');
        const extMatch = res.outputFileName.match(/\.([^.]+)$/);
        const ext = extMatch ? extMatch[1] : activeTargetInfo.ext;
        zipEntries.push({
          name: `${stem}.${ext}`,
          data: new Uint8Array(await res.blob.arrayBuffer()),
        });
        setZipProgressMap((prev) => ({ ...prev, [item.id]: 100 }));
      }
      const zipBlob = buildZipBlob(zipEntries);
      downloadBlob(zipBlob, `image-solutions-converted-${targetFormat}.zip`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('فشل إنشاء ملف ZIP', 'Failed to create ZIP archive'));
    } finally {
      setIsBatchZipping(false);
    }
  };

  const handleExtractFramesZip = async () => {
    if (!activeEntry || isExtractingFrames) return;
    setIsExtractingFrames(true);
    try {
      const zipBlob = await buildFramesZipBlob(activeEntry.source, frameExtractFmt, quality, bgFallback);
      downloadBlob(zipBlob, `${activeEntry.source.baseName}-frames-${frameExtractFmt}.zip`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('فشل استخراج الإطارات', 'Failed to extract frames'));
    } finally {
      setIsExtractingFrames(false);
    }
  };

  const savingsPct = useMemo(() => {
    if (!activeEntry || !activeResult || activeEntry.source.originalBytes <= 0) return null;
    return Math.round(
      ((activeEntry.source.originalBytes - activeResult.outputBytes) /
        activeEntry.source.originalBytes) *
        100
    );
  }, [activeEntry, activeResult]);

  const activeTargetInfo = TARGET_FORMATS.find((f) => f.id === targetFormat) ?? TARGET_FORMATS[0];

  const triggerDropHint = () => {
    setDropHintActive(true);
    dropRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => setDropHintActive(false), 3200);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const files = Array.from(e.dataTransfer.files);
        if (files.length > 0) ingestFiles(files);
      }}
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <UploadSourceMenu
            multiple
            onFilesSelected={ingestFiles}
            onTriggerDropHint={triggerDropHint}
            onError={(msg) => setErrorMsg(msg)}
            primaryLabelAr="إضافة صور للتحويل"
            primaryLabelEn="Add Images"
          />

          <ProjectSaveOpenBar
            workbench="converter"
            defaultProjectName={customOutputName || activeEntry?.source.baseName || 'converter-project'}
            canSave={true}
            onBuildProject={buildConverterProject}
            onRestoreProject={restoreConverterProject}
            onError={(msg) => setErrorMsg(msg)}
          />

          {activeEntry && (
            <button
              type="button"
              onClick={() => setShowCompareSlider((v) => !v)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                showCompareSlider
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              {t('مقارنة الأصل بالفاصل', 'Split Compare')}
            </button>
          )}
        </div>

        {activeEntry && (
          <div className="flex flex-wrap items-center gap-2">
            {queue.length > 1 && (
              <button
                type="button"
                onClick={handleDownloadAllZip}
                disabled={isBatchZipping}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--btn-primary)] bg-[var(--bg-page)] px-4 text-xs font-bold text-[var(--accent-text)] hover:bg-[var(--purple-panel)]/35 disabled:opacity-50"
              >
                <Archive className="h-4 w-4" />
                {isBatchZipping
                  ? t('جارٍ التجميع...', 'Zipping...')
                  : t(`تحميل الكل في ملف ZIP (${queue.length})`, `Download All as ZIP (${queue.length})`)}
              </button>
            )}

            <input
              type="text"
              value={customOutputName}
              onChange={(e) => setCustomOutputName(e.target.value)}
              aria-label={t('اسم الملف الناتج', 'Output file name')}
              placeholder={activeEntry.source.baseName}
              className="w-36 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
            />

            <button
              type="button"
              onClick={handleDownloadSingle}
              disabled={!activeResult || isConverting}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg brand-gradient px-5 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              {t(`تنزيل ${activeTargetInfo.label}`, `Download ${activeTargetInfo.label}`)}
            </button>
          </div>
        )}
      </div>

      {activeEntry && activeResult && !isConverting && (
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5">
          <WorkflowHandoffBar
            kind={activeTargetInfo.ext === 'pdf' ? 'pdf' : 'image'}
            sourceLabel={activeEntry.source.baseName}
            getFiles={() => {
              const stem = (customOutputName.trim() || activeEntry.source.baseName).replace(/\.[^.]+$/, '');
              const outName = `${stem}.${activeTargetInfo.ext}`;
              return [
                new File([activeResult.blob], outName, {
                  type: activeResult.blob.type || activeTargetInfo.mime,
                }),
              ];
            }}
          />
        </div>
      )}

      {/* Live Capability Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-[11px] text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[var(--text-primary)]">
            {t('قدرات التحويل الحقيقية في متصفحك:', 'Verified Browser Codec Support:')}
          </span>
          <span>JPG · PNG · WebP · BMP · TIFF (Baseline) · ICO · SVG · GIF · APNG</span>
          <span aria-hidden="true">·</span>
          <span className={capabilities.avifEncode ? 'font-semibold text-emerald-500' : 'text-amber-500'}>
            AVIF:{' '}
            {capabilities.avifEncode
              ? t('مدعوم فكًا وتشفيرًا', 'Encode Supported')
              : t('فك التشفير فقط في هذا المتصفح', 'Decode Only Here')}
          </span>
        </div>
        <span className="font-mono-tabular">
          {t('إلغاء الاعتماد على الخادم: محلي 100%', '100% Local Processing')}
        </span>
      </div>

      {errorMsg && (
        <div className="mx-4 mt-4 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400">
          {errorMsg}
        </div>
      )}

      {dropHintActive && (
        <div className="mx-4 mt-4 rounded-lg border border-[var(--btn-primary)] bg-[var(--purple-panel)]/35 p-3 text-sm font-medium text-[var(--text-primary)]">
          {t(
            'اسحب ملفات الصور (صورة واحدة أو عدة صور) وأفلتها هنا لبدء التحويل فورًا.',
            'Drag and drop one or multiple image files onto this area to convert immediately.'
          )}
        </div>
      )}

      {!activeEntry ? (
        <div
          ref={dropRef}
          className={`m-4 md:m-6 flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-14 text-center transition-colors ${
            isDragging || dropHintActive
              ? 'border-[var(--btn-highlight)] bg-[var(--purple-panel)]/30'
              : 'border-[var(--border-subtle)] bg-[var(--bg-page)]'
          }`}
        >
          <ArrowLeftRight className="h-10 w-10 text-[var(--accent-text)]" />
          <h3 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
            {t('محول الصور الشامل — ثابت ومتحرك ومتجه', 'Universal Image Converter — Raster, Vector & Animated')}
          </h3>
          <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
            {t(
              'حوّل بين PNG وJPG وWebP وAVIF وBMP وTIFF وICO (متعدد المقاسات) وAPNG وGIF المتحرك، واستخرج إطارات الحركة في ملف ZIP، وحوّل ملفات SVG النقطية بدقة قابلة للتكبير.',
              'Convert across PNG, JPG, WebP, AVIF, BMP, TIFF, multi-size ICO, APNG, and Animated GIF—plus extract all animation frames into a ZIP or rasterize crisp SVG artwork.'
            )}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <UploadSourceMenu
              multiple
              size="lg"
              onFilesSelected={ingestFiles}
              onTriggerDropHint={triggerDropHint}
              onError={(msg) => setErrorMsg(msg)}
              primaryLabelAr="اختر صورة أو مجموعة صور"
              primaryLabelEn="Choose Image(s)"
            />
          </div>

          <div className="mt-8 w-full max-w-3xl border-t border-[var(--border-subtle)] pt-5">
            <p className="mb-3 text-xs font-medium text-[var(--text-secondary)]">
              {t('أو جرّب فورًا بإحدى العينات أو صورة GIF متحركة:', 'Or test right now with a photo or animated GIF sample:')}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              {SAMPLE_FILES.map((s) => (
                <button
                  key={s.src}
                  type="button"
                  onClick={() => loadSampleUrl(s.src, s.fileName)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <img
                    src={s.src}
                    alt={t(s.labelAr, s.labelEn)}
                    referrerPolicy="no-referrer"
                    className="h-7 w-9 rounded object-cover"
                  />
                  <span>{t(s.labelAr, s.labelEn)}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={loadAnimatedSample}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--btn-primary)] bg-[var(--purple-panel)]/40 px-3.5 py-2 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--purple-panel)]"
              >
                <Film className="h-4 w-4 text-[var(--accent-text)]" />
                {t('عينة GIF متحركة (6 إطارات)', 'Animated GIF Sample (6 Frames)')}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:items-start">
          {/* Left 8 Cols: Queue Strip + Before/After Split Compare + Frame Timeline */}
          <div className="flex flex-col justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-card-contrast)] p-4 lg:sticky lg:top-[72px] lg:col-span-8 lg:self-start lg:border-b-0 lg:border-e">
            {/* Multi-file queue selector if > 0 */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {queue.map((item) => {
                  const isActive = item.id === activeEntry.id;
                  return (
                    <div
                      key={item.id}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs ${
                        isActive
                          ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/45 font-bold text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveId(item.id);
                          setSelectedFrameIndex(0);
                          setCustomWidth('');
                          setCustomHeight('');
                        }}
                        className="max-w-[160px] truncate"
                      >
                        {item.source.fileName}
                      </button>
                      <button
                        type="button"
                        aria-label={t('إزالة الملف', 'Remove file')}
                        onClick={() => {
                          setQueue((prev) => {
                            const next = prev.filter((q) => q.id !== item.id);
                            if (activeId === item.id) {
                              setActiveId(next[0]?.id ?? null);
                            }
                            return next;
                          });
                        }}
                        className="text-red-400 hover:text-red-300"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                      {typeof zipProgressMap[item.id] === 'number' && (
                        <div className="w-12 h-1.5 overflow-hidden rounded-full bg-[var(--bg-elevated)]" title={`${zipProgressMap[item.id]}%`}>
                          <div
                            className={`h-full transition-all duration-200 ${
                              zipProgressMap[item.id] === 100 ? 'bg-emerald-500' : 'brand-gradient'
                            }`}
                            style={{ width: `${zipProgressMap[item.id]}%` }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-text)] hover:bg-[var(--bg-elevated)]">
                <Plus className="h-3.5 w-3.5" />
                {t('إضافة ملفات', 'Add Files')}
                <input
                  type="file"
                  multiple
                  accept="image/*,.tif,.tiff,.ico,.avif,.bmp,.svg,.heic,.heif"
                  className="hidden"
                  onChange={(e) => {
                    const list = e.target.files ? Array.from(e.target.files) : [];
                    if (list.length > 0) ingestFiles(list);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            {/* Canvas Preview + Interactive Split Slider */}
            <div className="relative flex min-h-[380px] flex-1 items-center justify-center overflow-auto p-4">
              <div
                ref={stageRef}
                dir="ltr"
                className="relative inline-block select-none rounded shadow-sm"
                style={{
                  backgroundImage:
                    'repeating-conic-gradient(#71717A33 0% 25%, transparent 0% 50%)',
                  backgroundSize: '16px 16px',
                }}
              >
                {/* Output Converted Canvas (base display) */}
                <canvas
                  ref={outCanvasRef}
                  className="block rounded"
                  style={{ maxWidth: '100%', maxHeight: '480px', width: 'auto', height: 'auto' }}
                />

                {/* Original Source Canvas overlay clipped on left side when Compare enabled */}
                {showCompareSlider && (
                  <>
                    <canvas
                      ref={origCanvasRef}
                      className="pointer-events-none absolute inset-0 block h-full w-full rounded"
                      style={{
                        clipPath: `inset(0 ${100 - compareSplit}% 0 0)`,
                      }}
                    />
                    <CompareDividerOverlay
                      containerRef={stageRef}
                      percent={compareSplit}
                      onChange={setCompareSplit}
                      originalLabel={t('الأصل', 'Original')}
                      editedLabel={t('المحول', 'Converted')}
                    />
                  </>
                )}
              </div>
            </div>

            {/* Animated / Multi-frame Timeline Scrubber & ZIP Extractor */}
            {activeEntry.source.frames.length > 1 && (
              <div className="mt-3 space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                    <Film className="h-4 w-4 text-[var(--accent-text)]" />
                    <span>
                      {t('محرر الإطارات المتحركة / الأيقونات:', 'Frame Scrubber & Extractor:')}
                    </span>
                    <span className="font-mono-tabular text-[var(--accent-text)]">
                      {selectedFrameIndex + 1} / {activeEntry.source.frames.length}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsPlayingAnim((v) => !v)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs font-semibold text-[var(--text-primary)]"
                    >
                      {isPlayingAnim ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      {isPlayingAnim ? t('إيقاف', 'Pause') : t('تشغيل', 'Play')}
                    </button>

                    <select
                      aria-label={t('صيغة الإطارات المستخرجة', 'Extracted frame format')}
                      value={frameExtractFmt}
                      onChange={(e) => setFrameExtractFmt(e.target.value as 'png' | 'jpg' | 'webp')}
                      className="min-h-[32px] rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 text-xs font-semibold text-[var(--text-primary)]"
                    >
                      <option value="png">PNG</option>
                      <option value="webp">WebP</option>
                      <option value="jpg">JPG</option>
                    </select>

                    <button
                      type="button"
                      onClick={handleExtractFramesZip}
                      disabled={isExtractingFrames}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded bg-[var(--btn-primary)] px-3 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      {isExtractingFrames
                        ? t('جارٍ الاستخراج...', 'Extracting...')
                        : t('استخراج كل الإطارات (ZIP)', 'Extract All Frames (ZIP)')}
                    </button>
                  </div>
                </div>

                <input
                  type="range"
                  min={0}
                  max={activeEntry.source.frames.length - 1}
                  value={selectedFrameIndex}
                  onChange={(e) => {
                    setIsPlayingAnim(false);
                    setSelectedFrameIndex(Number(e.target.value));
                  }}
                  className="w-full accent-[#C209C1]"
                />
              </div>
            )}

            {/* Metadata & Before/After Metrics Bar */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-secondary)] font-mono-tabular">
              <div>
                {t('المصدر:', 'Source:')} {activeEntry.source.metadata.formatLabel} ·{' '}
                {activeEntry.source.width}×{activeEntry.source.height} px ·{' '}
                {formatBytes(activeEntry.source.originalBytes)}
                {activeEntry.source.metadata.dpiX ? ` · ${activeEntry.source.metadata.dpiX} DPI` : ''}
                {activeEntry.source.metadata.cameraMake
                  ? ` · ${activeEntry.source.metadata.cameraMake}`
                  : ''}
              </div>
              <div>
                {t('النتيجة:', 'Result:')} {activeTargetInfo.label} ·{' '}
                {activeResult
                  ? `${activeResult.outputWidth}×${activeResult.outputHeight} px · ${formatBytes(
                      activeResult.outputBytes
                    )}`
                  : '—'}
                {savingsPct !== null && savingsPct > 0 ? ` (-${savingsPct}%)` : ''}
              </div>
            </div>
          </div>

          {/* Right 4 Cols: Target Format & Options Inspector */}
          <div className="space-y-5 p-4 md:p-5 lg:col-span-4">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {t('صيغة الوجهة المطلوبة', 'Target Output Format')}
              </h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {t(
                  'تظهر كل الصيغ القابلة للتشفير الفعلي في بيئة التشغيل الحالية.',
                  'All genuinely encodable target formats in your current browser.'
                )}
              </p>

              <div className="mt-3 grid grid-cols-3 gap-2">
                {TARGET_FORMATS.map((fmt) => {
                  const disabled = fmt.id === 'avif' && !capabilities.avifEncode;
                  const active = targetFormat === fmt.id;
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      disabled={disabled}
                      title={
                        disabled
                          ? t('تشفير AVIF غير مدعوم في هذا المتصفح', 'AVIF encoding unavailable in this browser')
                          : t(fmt.descAr, fmt.descEn)
                      }
                      onClick={() => setTargetFormat(fmt.id)}
                      className={`flex min-h-[46px] flex-col items-center justify-center rounded-lg border px-2 py-1.5 text-center transition-colors ${
                        active
                          ? 'border-[var(--btn-primary)] brand-gradient text-white'
                          : disabled
                            ? 'cursor-not-allowed border-[var(--border-subtle)] bg-[var(--bg-page)] opacity-40 text-[var(--text-secondary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--btn-primary)]'
                      }`}
                    >
                      <span className="text-xs font-bold">{fmt.label}</span>
                      <span className="text-[9px] opacity-80">
                        {fmt.supportsAnimation
                          ? t('يدعم الحركة', 'Animated')
                          : fmt.supportsAlpha
                            ? t('يدعم الشفافية', 'Alpha')
                            : t('لون صلب', 'Solid BG')}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                <span>{t(activeTargetInfo.descAr, activeTargetInfo.descEn)}</span>
              </div>
            </div>

            {/* Quality slider for lossy formats */}
            {activeTargetInfo.supportsQuality && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
                <div className="mb-1 flex justify-between text-xs">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {t('جودة الضغط', 'Encoding Quality')}
                  </span>
                  <span className="font-mono-tabular text-[var(--accent-text)]">
                    {Math.round(quality * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.02}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-full accent-[#C209C1]"
                />
              </div>
            )}

            {/* Background Fallback / BMP Alpha Options */}
            {(targetFormat === 'jpg' || targetFormat === 'bmp') && (
              <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-xs">
                {targetFormat === 'bmp' && (
                  <label className="flex cursor-pointer items-center gap-2 font-semibold text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={bmpIncludeAlpha}
                      onChange={(e) => setBmpIncludeAlpha(e.target.checked)}
                      className="h-4 w-4 accent-[#C209C1]"
                    />
                    {t('تصدير BMP بعمق 32-bit (حفظ الشفافية)', 'Export 32-bit RGBA BMP (Preserve Alpha)')}
                  </label>
                )}

                {(targetFormat === 'jpg' || !bmpIncludeAlpha) && (
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {t('لون الخلفية البديل للشفافية', 'Alpha Fallback Fill Color')}
                    </span>
                    <input
                      type="color"
                      value={bgFallback}
                      onChange={(e) => setBgFallback(e.target.value)}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Multi-Size ICO Selector */}
            {targetFormat === 'ico' && (
              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                  <Layers className="h-4 w-4 text-[var(--accent-text)]" />
                  {t('الأحجام المضمنة داخل ملف ICO:', 'Embedded ICO Icon Sizes:')}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {ICO_PRESET_SIZES.map((sz) => {
                    const checked = icoSizes.includes(sz);
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() =>
                          setIcoSizes((prev) => {
                            if (checked && prev.length === 1) return prev;
                            return checked ? prev.filter((x) => x !== sz) : [...prev, sz].sort((a, b) => a - b);
                          })
                        }
                        className={`min-h-[32px] rounded border text-xs font-mono-tabular font-semibold ${
                          checked
                            ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {sz}×{sz}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SVG Vector Scaling */}
            {activeEntry.source.sanitizedSvgText && (
              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                  <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
                  {t('مضاعفة دقة رسم SVG المتجه:', 'SVG Rasterization Scale:')}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => {
                        setSvgScale(sc);
                        setCustomWidth('');
                        setCustomHeight('');
                      }}
                      className={`min-h-[32px] rounded border text-xs font-mono-tabular font-bold ${
                        svgScale === sc && !customWidth
                          ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      }`}
                    >
                      {sc}x
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Optional Output Dimensions */}
            <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[var(--text-primary)]">
                  {t('تعديل الأبعاد (اختياري)', 'Resize Output (Optional)')}
                </span>
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={lockRatio}
                    onChange={(e) => setLockRatio(e.target.checked)}
                    className="accent-[#C209C1]"
                  />
                  {t('قفل النسبة', 'Lock Ratio')}
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={1}
                  max={8000}
                  placeholder={String(activeEntry.source.width)}
                  value={customWidth}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomWidth(val);
                    const n = Number(val);
                    if (lockRatio && Number.isFinite(n) && n > 0 && activeEntry.source.width > 0) {
                      setCustomHeight(
                        String(Math.max(1, Math.round((n * activeEntry.source.height) / activeEntry.source.width)))
                      );
                    }
                  }}
                  className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-mono-tabular text-[var(--text-primary)]"
                />
                <input
                  type="number"
                  min={1}
                  max={8000}
                  placeholder={String(activeEntry.source.height)}
                  value={customHeight}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomHeight(val);
                    const n = Number(val);
                    if (lockRatio && Number.isFinite(n) && n > 0 && activeEntry.source.height > 0) {
                      setCustomWidth(
                        String(Math.max(1, Math.round((n * activeEntry.source.width) / activeEntry.source.height)))
                      );
                    }
                  }}
                  className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-mono-tabular text-[var(--text-primary)]"
                />
              </div>
            </div>

            {/* Embedded ICO info badge if source was ICO */}
            {activeEntry.source.metadata.icoSizes && activeEntry.source.metadata.icoSizes.length > 0 && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                  <Info className="h-4 w-4 text-[var(--accent-text)]" />
                  {t('الأحجام المكتشفة داخل ملف ICO المصدر:', 'Icon Sizes Inside Source ICO:')}
                </div>
                <div className="mt-1.5 font-mono-tabular text-[11px] text-[var(--accent-text)]">
                  {activeEntry.source.metadata.icoSizes
                    .map((s) => `${s.width}×${s.height}`)
                    .join(' · ')}
                </div>
              </div>
            )}

            {/* Honest Warnings Panel (Alpha loss, Animation loss, EXIF stripping) */}
            {activeResult && activeResult.warningsAr.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-300">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {t('ملاحظات التحويل التلقائية:', 'Conversion Notices:')}
                </div>
                <ul className="space-y-1 ps-4 list-disc text-[11px]">
                  {(lang === 'ar' ? activeResult.warningsAr : activeResult.warningsEn).map(
                    (w, idx) => (
                      <li key={idx}>{w}</li>
                    )
                  )}
                </ul>
              </div>
            )}

            {/* Note regarding Vector Tracing */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              {t(
                'ملاحظة تقنية: تحويل الصور النقطية (JPG/PNG) إلى SVG ليس تغيير امتداد، وإنما رسم متجهي تقريبي؛ لذلك يدعم هذا المحول تحويل SVG إلى الصيغ النقطية دون ادعاء عكس ذلك، كما يدعم فك HEIC/AVIF حيثما يوفر المتصفح دعمًا أصليًا.',
                'Technical note: converting raster photos to SVG requires vector tracing, not extension conversion—so SVG is supported as high-DPI rasterizable input, and HEIC/AVIF decoding works wherever natively supported by your browser.'
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
