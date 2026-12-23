import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  Eye,
  FlipHorizontal,
  FlipVertical,
  Frame,
  Layers,
  Play,
  RefreshCw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Stamp,
  Tag,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  computeBatchDimensions,
  deduplicateBatchFilenames,
  estimateBatchMemoryStatus,
  formatBatchFilename,
  runControlledQueue,
  type BatchResizeMode,
} from '../../lib/batchEngine.ts';
import { encodeRgbaToBmp, encodeRgbaToTiff } from '../../lib/imageCodecBinary.ts';
import {
  canvasToBlob,
  createInitialEditState,
  createWatermarkDesignElement,
  formatBytes,
  loadImageFromFile,
  renderEditedImageToCanvas,
  sampleAutoColorFromSource,
} from '../../lib/imageEngine.ts';
import {
  probeBrowserCodecCapabilities,
  type BrowserCodecCapabilities,
} from '../../lib/universalConverter.ts';
import { buildZipBlob, type ZipEntryInput } from '../../lib/zipArchive.ts';
import {
  createBaseManifestMeta,
  type BatchProjectPayload,
  type BinaryAssetEntry,
  type MadyAssetRef,
  type MadyProjectManifest,
} from '../../lib/madyProject.ts';
import { bytesToFile, consumePendingMadyProject } from '../../lib/projectBrowserBridge.ts';
import { UploadSourceMenu } from '../upload/UploadSourceMenu.tsx';
import { BeforeAfterImageModal } from './BeforeAfterCompare.tsx';
import { ProjectSaveOpenBar } from './ProjectSaveOpenBar.tsx';

type BatchOutputFormat = 'webp' | 'jpg' | 'png' | 'avif' | 'bmp' | 'tiff';

interface BatchItem {
  id: string;
  file: File;
  status: 'pending' | 'processing' | 'done' | 'error' | 'cancelled';
  originalBytes: number;
  outputBytes?: number;
  outputUrl?: string;
  outputBlob?: Blob;
  outputName?: string;
  outputDims?: { w: number; h: number };
  errorMsg?: string;
}

const SAMPLE_BATCH_FILES = [
  {
    src: '/src/assets/images/sample_product_studio_1797357890560.jpg',
    name: 'product-studio.jpg',
  },
  {
    src: '/src/assets/images/sample_architecture_photo_1797357888687.jpg',
    name: 'architecture-shot.jpg',
  },
];

export function BatchWorkbench() {
  const { t } = useApp();
  const dropZoneRef = useRef<HTMLDivElement>(null);
  const cancelFlagRef = useRef(false);

  const [capabilities, setCapabilities] = useState<BrowserCodecCapabilities>({
    avifEncode: false,
    webpEncode: true,
    imageDecoderApi: false,
  });

  const [items, setItems] = useState<BatchItem[]>([]);
  const [format, setFormat] = useState<BatchOutputFormat>('webp');
  const [quality, setQuality] = useState(0.84);
  const [bgFallback, setBgFallback] = useState('#FFFFFF');

  // Resize options
  const [resizeMode, setResizeMode] = useState<BatchResizeMode>('none');
  const [resizeW, setResizeW] = useState<number>(1600);
  const [resizeH, setResizeH] = useState<number>(1600);
  const [resizePercent, setResizePercent] = useState<number>(75);

  // Transform & Auto Enhance options
  const [rotate90, setRotate90] = useState<0 | 90 | 180 | 270>(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [autoEnhance, setAutoEnhance] = useState(false);
  const [sharpenAmount, setSharpenAmount] = useState(0);

  // Watermark & Frame options
  const [wmEnabled, setWmEnabled] = useState(false);
  const [wmText, setWmText] = useState('Image Solutions');
  const [wmOpacity, setWmOpacity] = useState(0.35);
  const [wmTiled, setWmTiled] = useState(false);
  const [wmPosition, setWmPosition] = useState<'bottom-right' | 'bottom-left' | 'top-right' | 'top-left' | 'center'>('bottom-right');

  const [frameEnabled, setFrameEnabled] = useState(false);
  const [frameWidth, setFrameWidth] = useState(24);
  const [frameColor, setFrameColor] = useState('#FFFFFF');
  const [frameRadius, setFrameRadius] = useState(16);

  // Renaming template & Concurrency
  const [renameTemplate, setRenameTemplate] = useState('{name}-{n}');
  const [zipArchiveName, setZipArchiveName] = useState('image-solutions-batch');
  const [concurrency, setConcurrency] = useState<1 | 2 | 3>(2);

  // UI status
  const [isRunning, setIsRunning] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [isPreviewingSettings, setIsPreviewingSettings] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [dropHintActive, setDropHintActive] = useState(false);
  const [compareModal, setCompareModal] = useState<{
    originalUrl: string;
    editedUrl: string;
    fileName: string;
    originalBytes: number;
    outputBytes: number;
  } | null>(null);

  useEffect(() => {
    probeBrowserCodecCapabilities().then(setCapabilities).catch(() => {});
  }, []);

  const memoryStatus = useMemo(
    () => estimateBatchMemoryStatus(items.map((i) => i.originalBytes)),
    [items]
  );

  const openCompareModal = (
    originalFile: File,
    editedUrl: string,
    fileName: string,
    originalBytes: number,
    outputBytes: number,
    revokeEditedOnClose = false
  ) => {
    if (compareModal?.originalUrl) {
      URL.revokeObjectURL(compareModal.originalUrl);
    }
    setCompareModal({
      originalUrl: URL.createObjectURL(originalFile),
      editedUrl,
      fileName: revokeEditedOnClose ? `${fileName} (Preview)` : fileName,
      originalBytes,
      outputBytes,
    });
  };

  const closeCompareModal = () => {
    if (compareModal?.originalUrl) {
      URL.revokeObjectURL(compareModal.originalUrl);
    }
    setCompareModal(null);
  };

  useEffect(() => {
    return () => {
      if (compareModal?.originalUrl) {
        URL.revokeObjectURL(compareModal.originalUrl);
      }
    };
  }, [compareModal]);

  const handleAddFiles = useCallback((files: FileList | File[] | null) => {
    if (!files) return;
    const list = Array.isArray(files) ? files : Array.from(files);
    if (list.length === 0) return;
    setBatchError(null);
    const next: BatchItem[] = list.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      file,
      status: 'pending',
      originalBytes: file.size,
    }));
    setItems((prev) => [...prev, ...next]);
  }, []);

  const loadSampleBatch = async () => {
    setBatchError(null);
    try {
      const files: File[] = [];
      for (const s of SAMPLE_BATCH_FILES) {
        const res = await fetch(s.src);
        const blob = await res.blob();
        files.push(new File([blob], s.name, { type: blob.type || 'image/jpeg' }));
      }
      handleAddFiles(files);
    } catch {
      setBatchError(t('تعذر تحميل صور العينة', 'Failed to load sample images'));
    }
  };

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const clipItems = e.clipboardData?.items;
      if (!clipItems) return;
      const pasted: File[] = [];
      for (const item of Array.from(clipItems)) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) pasted.push(f);
        }
      }
      if (pasted.length > 0) {
        e.preventDefault();
        handleAddFiles(pasted);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleAddFiles]);

  const removeItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target?.outputUrl) URL.revokeObjectURL(target.outputUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const clearAll = () => {
    items.forEach((item) => {
      if (item.outputUrl) URL.revokeObjectURL(item.outputUrl);
    });
    setItems([]);
  };

  const buildBatchProject = useCallback(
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
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          const bytes = new Uint8Array(await it.file.arrayBuffer());
          const assetId = `batch-${i + 1}`;
          const zipPath = `assets/${assetId}-${it.file.name.replace(/[/\\:*?"<>|]/g, '-')}`;
          itemAssetIds.push(assetId);
          assets.push({
            id: assetId,
            role: 'batch-item',
            zipPath,
            fileName: it.file.name,
            mimeType: it.file.type || 'image/png',
            width: it.outputDims?.w ?? 0,
            height: it.outputDims?.h ?? 0,
            byteLength: bytes.length,
          });
          binaryAssets.push({ zipPath, bytes });
        }
      }

      const payload: BatchProjectPayload = {
        kind: 'batch',
        format,
        quality,
        bgFallback,
        resizeMode,
        resizeW,
        resizeH,
        resizePercent,
        rotate90,
        flipH,
        flipV,
        autoEnhance,
        sharpenAmount,
        wmEnabled,
        wmText,
        wmOpacity,
        wmTiled,
        wmPosition,
        frameEnabled,
        frameWidth,
        frameColor,
        frameRadius,
        renameTemplate,
        concurrency,
        itemAssetIds,
      };

      const manifest = createBaseManifestMeta({
        projectName,
        workbench: 'batch',
        toolSlug: 'batch-images',
        includeOriginalAssets,
        requiresSourceRebind: !includeOriginalAssets && items.length > 0,
        fonts: [],
        assets,
        exportSettings: {
          format,
          quality,
          fileName: zipArchiveName || 'image-solutions-batch',
          bgFallback,
        },
        payload,
      });

      return { manifest, binaryAssets };
    },
    [
      autoEnhance,
      bgFallback,
      concurrency,
      flipH,
      flipV,
      format,
      frameColor,
      frameEnabled,
      frameRadius,
      frameWidth,
      items,
      quality,
      renameTemplate,
      resizeH,
      resizeMode,
      resizePercent,
      resizeW,
      rotate90,
      sharpenAmount,
      wmEnabled,
      wmOpacity,
      wmPosition,
      wmText,
      wmTiled,
      zipArchiveName,
    ]
  );

  const restoreBatchProject = useCallback(
    async (decoded: { manifest: MadyProjectManifest; assetMap: Map<string, Uint8Array> }) => {
      const payload = decoded.manifest.payload as BatchProjectPayload;
      setFormat(payload.format);
      setQuality(payload.quality);
      setBgFallback(payload.bgFallback);
      setResizeMode(payload.resizeMode);
      setResizeW(payload.resizeW);
      setResizeH(payload.resizeH);
      setResizePercent(payload.resizePercent);
      setRotate90(payload.rotate90);
      setFlipH(payload.flipH);
      setFlipV(payload.flipV);
      setAutoEnhance(payload.autoEnhance);
      setSharpenAmount(payload.sharpenAmount);
      setWmEnabled(payload.wmEnabled);
      setWmText(payload.wmText);
      setWmOpacity(payload.wmOpacity);
      setWmTiled(payload.wmTiled);
      setWmPosition(payload.wmPosition);
      setFrameEnabled(payload.frameEnabled);
      setFrameWidth(payload.frameWidth);
      setFrameColor(payload.frameColor);
      setFrameRadius(payload.frameRadius);
      setRenameTemplate(payload.renameTemplate);
      setConcurrency(payload.concurrency);
      if (decoded.manifest.exportSettings?.fileName) {
        setZipArchiveName(decoded.manifest.exportSettings.fileName);
      }

      const restoredFiles: File[] = [];
      for (const assetId of payload.itemAssetIds ?? []) {
        const ref = decoded.manifest.assets.find((a) => a.id === assetId);
        const bytes = ref ? decoded.assetMap.get(ref.zipPath) : undefined;
        if (ref && bytes) {
          restoredFiles.push(bytesToFile(bytes, ref.fileName, ref.mimeType));
        }
      }
      if (restoredFiles.length > 0) {
        setItems([]);
        handleAddFiles(restoredFiles);
      }
    },
    [handleAddFiles]
  );

  useEffect(() => {
    const pending = consumePendingMadyProject('batch');
    if (pending) {
      restoreBatchProject(pending).catch(() => {});
    }
  }, [restoreBatchProject]);

  const processSingleBatchFile = async (
    file: File
  ): Promise<{ blob: Blob; dims: { w: number; h: number } }> => {
    const loaded = await loadImageFromFile(file);
    try {
      const dims = computeBatchDimensions(loaded.width, loaded.height, {
        mode: resizeMode,
        width: resizeW,
        height: resizeH,
        percent: resizePercent,
      });

      const canvasFmt =
        format === 'jpg'
          ? 'image/jpeg'
          : format === 'webp'
            ? 'image/webp'
            : 'image/png';

      const editState = createInitialEditState(dims.width, dims.height, canvasFmt);
      editState.rotate90 = rotate90;
      editState.flipH = flipH;
      editState.flipV = flipV;
      editState.bgFallback = bgFallback;
      editState.exportQuality = quality;
      editState.sharpen = sharpenAmount;

      if (autoEnhance) {
        const auto = sampleAutoColorFromSource(loaded.image);
        editState.brightness = auto.brightness;
        editState.contrast = auto.contrast;
        editState.saturation = auto.saturation;
        editState.temperature = auto.temperature;
        editState.tint = auto.tint;
        editState.exposure = auto.exposure;
        editState.shadows = auto.shadows;
        editState.highlights = auto.highlights;
      }

      if (wmEnabled && wmText.trim()) {
        editState.watermark = {
          enabled: true,
          text: wmText.trim(),
          opacity: wmOpacity,
          angle: -30,
          scale: 1,
          tiled: wmTiled,
          position: wmPosition,
          color: '#FFFFFF',
        };
        if (!wmTiled) {
          const isQ = rotate90 === 90 || rotate90 === 270;
          const cw = isQ ? dims.height : dims.width;
          const ch = isQ ? dims.width : dims.height;
          editState.elements.push(createWatermarkDesignElement(editState.watermark, cw, ch, 2));
        }
      }

      if (frameEnabled && frameWidth > 0) {
        editState.frame = {
          width: frameWidth,
          color: frameColor,
          radius: frameRadius,
          innerBorderWidth: 0,
          innerBorderColor: '#1C1C1C',
          shadowBlur: 0,
          shadowOffsetY: 0,
          shadowOpacity: 0,
          shadowColor: '#000000',
        };
      }

      const rendered = renderEditedImageToCanvas(loaded.image, editState);
      let blob: Blob;

      if (format === 'bmp') {
        const ctx = rendered.getContext('2d')!;
        const rgba = ctx.getImageData(0, 0, rendered.width, rendered.height).data;
        const bytes = encodeRgbaToBmp(rgba, rendered.width, rendered.height, false, bgFallback);
        blob = new Blob([bytes.slice().buffer], { type: 'image/bmp' });
      } else if (format === 'tiff') {
        const ctx = rendered.getContext('2d')!;
        const rgba = ctx.getImageData(0, 0, rendered.width, rendered.height).data;
        const bytes = encodeRgbaToTiff(rgba, rendered.width, rendered.height, true);
        blob = new Blob([bytes.slice().buffer], { type: 'image/tiff' });
      } else if (format === 'avif') {
        blob = await canvasToBlob(rendered, 'image/avif' as unknown as 'image/webp', quality);
        if (blob.type !== 'image/avif') {
          throw new Error(t('تشفير AVIF غير مدعوم في هذا المتصفح', 'AVIF encoding unavailable here'));
        }
      } else {
        blob = await canvasToBlob(rendered, canvasFmt, quality);
      }

      return { blob, dims: { w: rendered.width, h: rendered.height } };
    } finally {
      URL.revokeObjectURL(loaded.objectUrl);
    }
  };

  const previewSettingsBeforeRun = async () => {
    const sampleTarget = items[0];
    if (!sampleTarget || isPreviewingSettings || isRunning) return;
    setIsPreviewingSettings(true);
    setBatchError(null);
    try {
      const { blob, dims } = await processSingleBatchFile(sampleTarget.file);
      const previewUrl = URL.createObjectURL(blob);
      const previewName = formatBatchFilename({
        template: renameTemplate,
        originalName: sampleTarget.file.name,
        index1Based: 1,
        totalCount: items.length,
        width: dims.w,
        height: dims.h,
        ext: format,
      });
      openCompareModal(
        sampleTarget.file,
        previewUrl,
        previewName,
        sampleTarget.originalBytes,
        blob.size,
        true
      );
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : t('فشلت المعاينة', 'Preview failed'));
    } finally {
      setIsPreviewingSettings(false);
    }
  };

  const runBatch = async (onlyFailedOrPending = false) => {
    if (items.length === 0 || isRunning) return;
    cancelFlagRef.current = false;
    setIsRunning(true);
    setBatchError(null);

    const targets = items
      .map((item, globalIdx) => ({ item, globalIdx }))
      .filter(({ item }) => (onlyFailedOrPending ? item.status !== 'done' : item.status !== 'done'));

    const totalCount = items.length;

    const plannedOutputs: Array<{ globalIdx: number; name: string; blob: Blob }> = [];

    await runControlledQueue(
      targets,
      concurrency,
      () => cancelFlagRef.current,
      async ({ item, globalIdx }) => {
        const res = await processSingleBatchFile(item.file);
        const name = formatBatchFilename({
          template: renameTemplate,
          originalName: item.file.name,
          index1Based: globalIdx + 1,
          totalCount,
          width: res.dims.w,
          height: res.dims.h,
          ext: format,
        });
        plannedOutputs.push({ globalIdx, name, blob: res.blob });
        return { ...res, name };
      },
      ({ index, status, value, error }) => {
        const targetItem = targets[index]?.item;
        if (!targetItem) return;

        if (status === 'start') {
          setItems((prev) =>
            prev.map((it) =>
              it.id === targetItem.id ? { ...it, status: 'processing', errorMsg: undefined } : it
            )
          );
        } else if (status === 'done' && value) {
          const outUrl = URL.createObjectURL(value.blob);
          setItems((prev) =>
            prev.map((it) =>
              it.id === targetItem.id
                ? {
                    ...it,
                    status: 'done',
                    outputBytes: value.blob.size,
                    outputUrl: outUrl,
                    outputBlob: value.blob,
                    outputName: value.name,
                    outputDims: value.dims,
                  }
                : it
            )
          );
        } else if (status === 'error') {
          setItems((prev) =>
            prev.map((it) =>
              it.id === targetItem.id
                ? { ...it, status: 'error', errorMsg: error || t('فشلت المعالجة', 'Failed') }
                : it
            )
          );
        } else if (status === 'cancelled') {
          setItems((prev) =>
            prev.map((it) => (it.id === targetItem.id ? { ...it, status: 'cancelled' } : it))
          );
        }
      }
    );

    setIsRunning(false);
  };

  const resetAllToPending = () => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.outputUrl) URL.revokeObjectURL(it.outputUrl);
        return {
          id: it.id,
          file: it.file,
          status: 'pending',
          originalBytes: it.originalBytes,
        };
      })
    );
  };

  const handleDownloadAllZip = async () => {
    const done = items.filter((i) => i.status === 'done' && i.outputBlob);
    if (done.length === 0 || isZipping) return;
    setIsZipping(true);
    try {
      const dedupedNames = deduplicateBatchFilenames(
        done.map((d, idx) => d.outputName || `image-${idx + 1}.${format}`)
      );
      const entries: ZipEntryInput[] = [];
      for (let i = 0; i < done.length; i++) {
        entries.push({
          name: dedupedNames[i],
          data: new Uint8Array(await done[i].outputBlob!.arrayBuffer()),
        });
      }
      const zipBlob = buildZipBlob(entries);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      const safeZipStem = (zipArchiveName || `image-solutions-batch-${format}`).replace(/\.zip$/i, '');
      a.download = `${safeZipStem}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setIsZipping(false);
    }
  };

  const doneItems = items.filter((i) => i.status === 'done' && typeof i.outputBytes === 'number');
  const errorItems = items.filter((i) => i.status === 'error');
  const pendingOrCancelled = items.filter(
    (i) => i.status === 'pending' || i.status === 'cancelled' || i.status === 'error'
  );
  const totalOriginal = items.reduce((sum, i) => sum + i.originalBytes, 0);
  const totalOutput = doneItems.reduce((sum, i) => sum + (i.outputBytes ?? 0), 0);
  const totalDoneOriginal = doneItems.reduce((sum, i) => sum + i.originalBytes, 0);
  const savingsPct =
    totalDoneOriginal > 0 ? Math.round(((totalDoneOriginal - totalOutput) / totalDoneOriginal) * 100) : 0;
  const progressPct =
    items.length > 0 ? Math.round(((doneItems.length + errorItems.length) / items.length) * 100) : 0;

  const samplePreviewFilename = useMemo(
    () =>
      formatBatchFilename({
        template: renameTemplate,
        originalName: items[0]?.file.name ?? 'product-photo.jpg',
        index1Based: 1,
        totalCount: Math.max(1, items.length),
        width: resizeMode === 'none' ? 1200 : resizeW,
        height: resizeMode === 'none' ? 800 : resizeH,
        ext: format,
      }),
    [format, items, renameTemplate, resizeH, resizeMode, resizeW]
  );

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div className="flex items-center gap-3">
          <Layers className="h-5 w-5 text-[var(--accent-text)]" />
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {t('مساحة المعالجة الجماعية المتقدمة', 'Advanced Local Batch Processor')}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {t(
                'توازي مضبوط، قوالب تسمية، تدوير وتحسين، علامة مائية وإطار، سجل أخطاء منفصل، وتنزيل ZIP.',
                'Controlled concurrency, renaming templates, auto-enhance, watermark/frame, error log, and ZIP bundle.'
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <UploadSourceMenu
            multiple
            onFilesSelected={(files) => handleAddFiles(files)}
            onTriggerDropHint={() => {
              setDropHintActive(true);
              dropZoneRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              window.setTimeout(() => setDropHintActive(false), 3500);
            }}
            onError={(msg) => setBatchError(msg)}
          />
          <ProjectSaveOpenBar
            workbench="batch"
            defaultProjectName={zipArchiveName || 'batch-images-project'}
            canSave={true}
            onBuildProject={buildBatchProject}
            onRestoreProject={restoreBatchProject}
            onError={(msg) => setBatchError(msg)}
          />
          {items.length > 0 && (
            <>
              <button
                type="button"
                disabled={isRunning}
                onClick={resetAllToPending}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40 whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t('إعادة تجهيز الكل', 'Re-Queue All')}
              </button>
              <button
                type="button"
                disabled={isRunning}
                onClick={clearAll}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t('مسح القائمة', 'Clear')}
              </button>
            </>
          )}
        </div>
      </div>

      {batchError && (
        <div className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400">
          {batchError}
        </div>
      )}

      {/* Stage I-6 Full Settings Grid */}
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* Card 1: Format, Quality & Alpha Fallback */}
        <div className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
          <div className="text-sm font-bold text-[var(--text-primary)]">
            {t('1. الصيغة والجودة', '1. Output Format & Quality')}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(['webp', 'jpg', 'png', 'avif', 'bmp', 'tiff'] as BatchOutputFormat[]).map((fmt) => {
              const disabled = fmt === 'avif' && !capabilities.avifEncode;
              return (
                <button
                  key={fmt}
                  type="button"
                  disabled={disabled}
                  onClick={() => setFormat(fmt)}
                  className={`min-h-[36px] rounded-md text-xs font-bold uppercase transition-colors ${
                    format === fmt
                      ? 'brand-gradient text-white'
                      : disabled
                        ? 'cursor-not-allowed border border-[var(--border-subtle)] bg-[var(--bg-surface)] opacity-40 text-[var(--text-secondary)]'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  }`}
                >
                  {fmt}
                </button>
              );
            })}
          </div>
          {(format === 'webp' || format === 'jpg' || format === 'avif') && (
            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[var(--text-secondary)]">{t('الجودة', 'Quality')}</span>
                <span className="font-mono-tabular text-[var(--accent-text)]">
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
          {(format === 'jpg' || format === 'bmp') && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-secondary)]">{t('خلفية الشفافية', 'Alpha Fill')}</span>
              <input
                type="color"
                value={bgFallback}
                onChange={(e) => setBgFallback(e.target.value)}
              />
            </div>
          )}
        </div>

        {/* Card 2: Resize Modes */}
        <div className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
          <div className="text-sm font-bold text-[var(--text-primary)]">
            {t('2. تغيير الحجم الجماعي', '2. Batch Resizing')}
          </div>
          <select
            aria-label={t('وضع التحجيم', 'Resize mode')}
            value={resizeMode}
            onChange={(e) => setResizeMode(e.target.value as BatchResizeMode)}
            className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)]"
          >
            <option value="none">{t('الإبقاء على الأبعاد الأصلية', 'Keep Original Size')}</option>
            <option value="max-width">{t('تقييد العرض الأقصى (px)', 'Max Width (px)')}</option>
            <option value="max-height">{t('تقييد الارتفاع الأقصى (px)', 'Max Height (px)')}</option>
            <option value="fit-box">{t('ملاءمة داخل إطار (عرض×ارتفاع)', 'Fit Inside Box (W×H)')}</option>
            <option value="percent">{t('تغيير بنسبة مئوية (%)', 'Scale by Percentage (%)')}</option>
          </select>

          {resizeMode === 'max-width' && (
            <input
              type="number"
              min={16}
              max={8000}
              value={resizeW}
              onChange={(e) => setResizeW(Number(e.target.value) || 1200)}
              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-mono-tabular text-[var(--text-primary)]"
              placeholder={t('العرض الأقصى بالبكسل', 'Max Width (px)')}
            />
          )}
          {resizeMode === 'max-height' && (
            <input
              type="number"
              min={16}
              max={8000}
              value={resizeH}
              onChange={(e) => setResizeH(Number(e.target.value) || 1200)}
              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-mono-tabular text-[var(--text-primary)]"
              placeholder={t('الارتفاع الأقصى بالبكسل', 'Max Height (px)')}
            />
          )}
          {resizeMode === 'fit-box' && (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={16}
                max={8000}
                value={resizeW}
                onChange={(e) => setResizeW(Number(e.target.value) || 1200)}
                className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-mono-tabular text-[var(--text-primary)]"
              />
              <input
                type="number"
                min={16}
                max={8000}
                value={resizeH}
                onChange={(e) => setResizeH(Number(e.target.value) || 1200)}
                className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-mono-tabular text-[var(--text-primary)]"
              />
            </div>
          )}
          {resizeMode === 'percent' && (
            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span>{t('النسبة', 'Scale')}</span>
                <span className="font-mono-tabular text-[var(--accent-text)]">{resizePercent}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={200}
                step={5}
                value={resizePercent}
                onChange={(e) => setResizePercent(Number(e.target.value))}
                className="w-full accent-[#C209C1]"
              />
            </div>
          )}
        </div>

        {/* Card 3: Rotate, Flip & Auto Color */}
        <div className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
          <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
            <SlidersHorizontal className="h-4 w-4 text-[var(--accent-text)]" />
            {t('3. التدوير وتحسين الصور', '3. Rotate & Auto-Enhance')}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setRotate90((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270))}
              className="inline-flex min-h-[34px] items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              <RotateCw className="h-3.5 w-3.5" />
              {rotate90}°
            </button>
            <button
              type="button"
              onClick={() => setFlipH((v) => !v)}
              className={`inline-flex min-h-[34px] items-center gap-1 rounded border px-2.5 text-xs font-semibold ${
                flipH
                  ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
              }`}
            >
              <FlipHorizontal className="h-3.5 w-3.5" />
              {t('أفقي', 'Flip H')}
            </button>
            <button
              type="button"
              onClick={() => setFlipV((v) => !v)}
              className={`inline-flex min-h-[34px] items-center gap-1 rounded border px-2.5 text-xs font-semibold ${
                flipV
                  ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
              }`}
            >
              <FlipVertical className="h-3.5 w-3.5" />
              {t('رأسي', 'Flip V')}
            </button>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={autoEnhance}
              onChange={(e) => setAutoEnhance(e.target.checked)}
              className="h-4 w-4 accent-[#C209C1]"
            />
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            {t('تحسين تلقائي للتعريض وتوازن الألوان', 'Auto Exposure & Color Balance')}
          </label>
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span>{t('الحدة (Sharpen)', 'Sharpen')}</span>
              <span className="font-mono-tabular text-[var(--accent-text)]">{sharpenAmount}</span>
            </div>
            <input
              type="range"
              min={0}
              max={40}
              value={sharpenAmount}
              onChange={(e) => setSharpenAmount(Number(e.target.value))}
              className="w-full accent-[#C209C1]"
            />
          </div>
        </div>

        {/* Card 4: Batch Watermark */}
        <div className="space-y-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
              <Stamp className="h-4 w-4 text-[var(--accent-text)]" />
              {t('4. العلامة المائية الجماعية', '4. Batch Watermark')}
            </span>
            <input
              type="checkbox"
              checked={wmEnabled}
              onChange={(e) => setWmEnabled(e.target.checked)}
              className="h-4 w-4 accent-[#C209C1]"
            />
          </div>
          <input
            type="text"
            disabled={!wmEnabled}
            value={wmText}
            onChange={(e) => setWmText(e.target.value)}
            placeholder={t('نص العلامة المائية', 'Watermark text')}
            className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] disabled:opacity-40"
          />
          <div className="flex items-center justify-between gap-2 text-xs">
            <select
              disabled={!wmEnabled || wmTiled}
              value={wmPosition}
              onChange={(e) => setWmPosition(e.target.value as typeof wmPosition)}
              className="flex-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--text-primary)] disabled:opacity-40"
            >
              <option value="bottom-right">{t('أسفل يمين', 'Bottom Right')}</option>
              <option value="bottom-left">{t('أسفل يسار', 'Bottom Left')}</option>
              <option value="top-right">{t('أعلى يمين', 'Top Right')}</option>
              <option value="top-left">{t('أعلى يسار', 'Top Left')}</option>
              <option value="center">{t('الوسط', 'Center')}</option>
            </select>
            <label className="flex items-center gap-1 text-[11px]">
              <input
                type="checkbox"
                disabled={!wmEnabled}
                checked={wmTiled}
                onChange={(e) => setWmTiled(e.target.checked)}
              />
              {t('متكرر', 'Tiled')}
            </label>
          </div>
          <div>
            <div className="mb-0.5 flex justify-between text-[11px]">
              <span>{t('الشفافية', 'Opacity')}</span>
              <span className="font-mono-tabular">{Math.round(wmOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={0.9}
              step={0.05}
              disabled={!wmEnabled}
              value={wmOpacity}
              onChange={(e) => setWmOpacity(Number(e.target.value))}
              className="w-full accent-[#C209C1]"
            />
          </div>
        </div>

        {/* Card 5: Batch Frame Overlay */}
        <div className="space-y-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
              <Frame className="h-4 w-4 text-[var(--accent-text)]" />
              {t('5. إطار وزوايا جماعية', '5. Batch Border & Radius')}
            </span>
            <input
              type="checkbox"
              checked={frameEnabled}
              onChange={(e) => setFrameEnabled(e.target.checked)}
              className="h-4 w-4 accent-[#C209C1]"
            />
          </div>
          <div className="flex items-center justify-between text-xs">
            <span>{t('سمك الإطار', 'Border Width')}</span>
            <span className="font-mono-tabular">{frameWidth} px</span>
          </div>
          <input
            type="range"
            min={0}
            max={80}
            disabled={!frameEnabled}
            value={frameWidth}
            onChange={(e) => setFrameWidth(Number(e.target.value))}
            className="w-full accent-[#C209C1]"
          />
          <div className="flex items-center justify-between gap-2 text-xs">
            <label className="flex items-center gap-1.5">
              <span>{t('اللون', 'Color')}</span>
              <input
                type="color"
                disabled={!frameEnabled}
                value={frameColor}
                onChange={(e) => setFrameColor(e.target.value)}
              />
            </label>
            <label className="flex items-center gap-1.5">
              <span>{t('الزوايا', 'Radius')}</span>
              <input
                type="number"
                min={0}
                max={120}
                disabled={!frameEnabled}
                value={frameRadius}
                onChange={(e) => setFrameRadius(Number(e.target.value) || 0)}
                className="w-16 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs font-mono-tabular text-[var(--text-primary)]"
              />
            </label>
          </div>
        </div>

        {/* Card 6: Filename Template & Controlled Concurrency */}
        <div className="space-y-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
          <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
            <Tag className="h-4 w-4 text-[var(--accent-text)]" />
            {t('6. قالب التسمية والتوازي', '6. Rename Template & Workers')}
          </div>
          <input
            type="text"
            value={renameTemplate}
            onChange={(e) => setRenameTemplate(e.target.value)}
            placeholder="{name}-{n}"
            className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-mono-tabular text-[var(--text-primary)]"
          />
          <div className="flex flex-wrap gap-1">
            {['{name}', '{n}', '{w}x{h}', '{date}'].map((tok) => (
              <button
                key={tok}
                type="button"
                onClick={() => setRenameTemplate((prev) => (prev ? `${prev}-${tok}` : tok))}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-mono-tabular text-[var(--accent-text)] hover:border-[var(--btn-primary)]"
              >
                +{tok}
              </button>
            ))}
          </div>
          <div className="truncate rounded bg-[var(--bg-surface)] px-2 py-1 text-[10px] font-mono-tabular text-[var(--text-secondary)]">
            {t('مثال الناتج:', 'Preview:')} {samplePreviewFilename}
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-[var(--text-secondary)]">{t('التوازي المضبوط:', 'Workers:')}</span>
            <div className="inline-flex overflow-hidden rounded border border-[var(--border-subtle)]">
              {([1, 2, 3] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setConcurrency(c)}
                  className={`px-2.5 py-1 text-xs font-mono-tabular font-bold ${
                    concurrency === c
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  }`}
                >
                  {c}×
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Memory Advisory Banner */}
      {items.length > 0 && memoryStatus.heavyQueueWarning && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-300">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {t(
              `حجم الدفعة كبير (${memoryStatus.totalInputMB} MB / ${items.length} ملف)؛ يُوصى بضبط التوازي على 1× لحماية الذاكرة.`,
              `Heavy batch detected (${memoryStatus.totalInputMB} MB / ${items.length} files); 1× concurrency recommended for memory stability.`
            )}
          </span>
          {concurrency !== 1 && (
            <button
              type="button"
              onClick={() => setConcurrency(1)}
              className="rounded bg-amber-500/20 px-2.5 py-1 font-bold hover:bg-amber-500/30"
            >
              {t('تطبيق 1× الآن', 'Set 1× Safe')}
            </button>
          )}
        </div>
      )}

      {/* Drop Zone & Queue List */}
      <div
        ref={dropZoneRef}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleAddFiles(e.dataTransfer.files);
        }}
        className={`mt-5 rounded-xl border border-dashed p-4 md:p-5 transition-colors ${
          dropHintActive
            ? 'border-[var(--btn-highlight)] bg-[var(--purple-panel)]/30'
            : 'border-[var(--border-subtle)] bg-[var(--bg-page)]'
        }`}
      >
        {items.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-base font-semibold text-[var(--text-primary)]">
              {t('اسحب وأفلت عشرات الصور هنا أو اضغط «إضافة صور من الجهاز»', 'Drag & drop dozens of images here or click Add Images')}
            </p>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {t('تعمل كافة العمليات محليًا داخل متصفحك بذاكرة مضبوطة ودون رفع أي ملف.', 'All operations execute strictly in your browser with controlled memory concurrency.')}
            </p>
            <button
              type="button"
              onClick={loadSampleBatch}
              className="mt-4 inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--accent-text)] hover:bg-[var(--bg-elevated)]"
            >
              {t('تحميل صورتي عينة للتجربة الفورية', 'Load Sample Photos for Batch Test')}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Progress Bar */}
            {(isRunning || doneItems.length > 0 || errorItems.length > 0) && (
              <div className="space-y-1.5 pb-1">
                <div className="flex justify-between text-xs font-mono-tabular text-[var(--text-secondary)]">
                  <span>
                    {t('التقدم:', 'Progress:')} {doneItems.length + errorItems.length} / {items.length}
                  </span>
                  <span>{progressPct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                  <div
                    className="h-full brand-gradient transition-all duration-200"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            <div className="max-h-[380px] space-y-2.5 overflow-y-auto pe-1">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                      {item.file.name}
                      {item.outputName && item.outputName !== item.file.name && (
                        <span className="ms-2 font-mono-tabular text-xs font-normal text-[var(--accent-text)]">
                          → {item.outputName}
                        </span>
                      )}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)] font-mono-tabular">
                      <span>{formatBytes(item.originalBytes)}</span>
                      {typeof item.outputBytes === 'number' && (
                        <>
                          <span>→</span>
                          <span className="font-semibold text-[var(--accent-text)]">
                            {formatBytes(item.outputBytes)}
                          </span>
                        </>
                      )}
                      {item.outputDims && (
                        <span>
                          · {item.outputDims.w}×{item.outputDims.h}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                      <div
                        className={`h-full transition-all duration-300 ${
                          item.status === 'done'
                            ? 'bg-emerald-500'
                            : item.status === 'error'
                            ? 'bg-red-500'
                            : item.status === 'cancelled'
                            ? 'bg-amber-500'
                            : item.status === 'processing'
                            ? 'brand-gradient animate-pulse'
                            : 'bg-transparent'
                        }`}
                        style={{
                          width:
                            item.status === 'done'
                              ? '100%'
                              : item.status === 'processing'
                              ? '65%'
                              : item.status === 'error' || item.status === 'cancelled'
                              ? '100%'
                              : '0%',
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    {item.status === 'pending' && (
                      <span className="text-xs text-[var(--text-secondary)]">{t('في الانتظار', 'Queued')}</span>
                    )}
                    {item.status === 'processing' && (
                      <span className="text-xs font-semibold text-[var(--accent-text)]">{t('جارٍ المعالجة...', 'Processing...')}</span>
                    )}
                    {item.status === 'cancelled' && (
                      <span className="text-xs text-amber-500">{t('ملغى', 'Cancelled')}</span>
                    )}
                    {item.status === 'error' && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-500">
                        <AlertCircle className="h-4 w-4" />
                        {t('فشل', 'Failed')}
                      </span>
                    )}
                    {item.status === 'done' && item.outputUrl && (
                      <>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-500">
                          <CheckCircle2 className="h-4 w-4" />
                          {t('جاهز', 'Done')}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            openCompareModal(
                              item.file,
                              item.outputUrl!,
                              item.outputName || item.file.name,
                              item.originalBytes,
                              item.outputBytes ?? item.originalBytes
                            )
                          }
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] whitespace-nowrap"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {t('مقارنة', 'Compare')}
                        </button>
                        <a
                          href={item.outputUrl}
                          download={item.outputName}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-[var(--btn-primary)] px-2.5 text-xs font-semibold text-white hover:opacity-90 whitespace-nowrap"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {t('تنزيل', 'Download')}
                        </a>
                      </>
                    )}
                    {!isRunning && (
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={t('إزالة الملف', 'Remove file')}
                        className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Dedicated Per-File Error Log Panel */}
      {errorItems.length > 0 && (
        <div className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 p-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-red-400">
              <AlertCircle className="h-4 w-4" />
              {t(`سجل أخطاء الملفات (${errorItems.length})`, `Per-File Error Log (${errorItems.length})`)}
            </h3>
            {!isRunning && (
              <button
                type="button"
                onClick={() => runBatch(true)}
                className="inline-flex items-center gap-1 rounded bg-red-500/20 px-2.5 py-1 text-xs font-semibold text-red-200 hover:bg-red-500/30"
              >
                <RefreshCw className="h-3 w-3" />
                {t('إعادة محاولة الفاشلة', 'Retry Failed')}
              </button>
            )}
          </div>
          <ul className="space-y-1.5 text-xs text-red-200">
            {errorItems.map((errItem) => (
              <li key={errItem.id} className="font-mono-tabular">
                <strong>{errItem.file.name}</strong>: {errItem.errorMsg}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Action Footer */}
      {items.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
          <div className="text-sm text-[var(--text-secondary)] font-mono-tabular">
            {t('الملفات:', 'Files:')} <strong className="text-[var(--text-primary)]">{items.length}</strong>
            {' · '}
            {t('الأصل:', 'Original:')} <strong className="text-[var(--text-primary)]">{formatBytes(totalOriginal)}</strong>
            {doneItems.length > 0 && (
              <>
                {' · '}
                {t('الناتج:', 'Output:')} <strong className="text-[var(--text-primary)]">{formatBytes(totalOutput)}</strong>
                {' · '}
                {t('التوفير:', 'Saved:')} <strong className="text-emerald-500">{savingsPct}%</strong>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isRunning || isPreviewingSettings}
              onClick={previewSettingsBeforeRun}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40"
            >
              <Eye className="h-4 w-4 text-[var(--accent-text)]" />
              {isPreviewingSettings
                ? t('جارٍ تجهيز المعاينة...', 'Rendering Preview...')
                : t('معاينة الإعدادات قبل البدء', 'Preview Settings First')}
            </button>

            {doneItems.length > 0 && !isRunning && (
              <div className="inline-flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  value={zipArchiveName}
                  onChange={(e) => setZipArchiveName(e.target.value)}
                  aria-label={t('اسم حزمة ZIP', 'ZIP filename')}
                  placeholder="image-solutions-batch"
                  className="w-40 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  disabled={isZipping}
                  onClick={handleDownloadAllZip}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--btn-primary)] bg-[var(--purple-panel)]/35 px-4 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--purple-panel)] disabled:opacity-50"
                >
                  <Archive className="h-4 w-4 text-[var(--accent-text)]" />
                  {isZipping
                    ? t('جارٍ التجميع...', 'Zipping...')
                    : t(`تحميل الكل في ملف ZIP (${doneItems.length})`, `Download All as ZIP (${doneItems.length})`)}
                </button>
              </div>
            )}

            {isRunning ? (
              <button
                type="button"
                onClick={() => {
                  cancelFlagRef.current = true;
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
              >
                <Square className="h-4 w-4" />
                {t('إيقاف وإلغاء', 'Cancel Queue')}
              </button>
            ) : (
              pendingOrCancelled.length > 0 && (
                <button
                  type="button"
                  onClick={() => runBatch(false)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg brand-gradient px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90"
                >
                  <Play className="h-4 w-4" />
                  {t('بدء المعالجة الجماعية', 'Start Batch Process')}
                </button>
              )
            )}
          </div>
        </div>
      )}

      {compareModal && (
        <BeforeAfterImageModal
          originalSrc={compareModal.originalUrl}
          editedSrc={compareModal.editedUrl}
          originalLabel={t('الأصل', 'Original')}
          editedLabel={t('النتيجة', 'Result')}
          fileName={compareModal.fileName}
          originalSizeText={formatBytes(compareModal.originalBytes)}
          editedSizeText={formatBytes(compareModal.outputBytes)}
          closeLabel={t('إغلاق', 'Close')}
          onClose={closeCompareModal}
        />
      )}
    </div>
  );
}
