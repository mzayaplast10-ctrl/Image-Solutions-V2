import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Download,
  Grid3x3,
  Layers,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  GRID_SPLIT_PRESETS,
  buildGridTilesZipPackage,
  clampGridCount,
  computeGridSplitPlan,
  type GridFitMode,
  type GridOrderMode,
  type GridSplitPreset,
  type GridTileSpec,
} from '../../lib/gridSplitterEngine.ts';
import { formatBytes, loadImageFromFile, loadImageFromSrc } from '../../lib/imageEngine.ts';
import { useHistory } from '../../hooks/useHistory.ts';
import { HistoryControls } from './HistoryControls.tsx';
import { UploadSourceMenu } from '../upload/UploadSourceMenu.tsx';

interface GridSplitConfig {
  presetId: GridSplitPreset['id'];
  cols: number;
  rows: number;
  fitMode: GridFitMode;
  orderMode: GridOrderMode;
  exportFormat: 'png' | 'jpg' | 'webp';
  prefix: string;
}

const DEFAULT_GRID_SPLIT_CONFIG: GridSplitConfig = {
  presetId: '3x3',
  cols: 3,
  rows: 3,
  fitMode: 'center-crop-square',
  orderMode: 'instagram-upload',
  exportFormat: 'png',
  prefix: 'ig-grid',
};

interface RenderedGridTile extends GridTileSpec {
  bytes: Uint8Array;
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

function drawGridCutOverlay(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  cols: number,
  rows: number,
  fitMode: GridFitMode,
  orderMode: GridOrderMode
) {
  const natW = img.naturalWidth || 1080;
  const natH = img.naturalHeight || 1080;
  const maxDim = 1100;
  const scale = Math.max(natW, natH) > maxDim ? maxDim / Math.max(natW, natH) : 1;

  const cw = Math.max(1, Math.round(natW * scale));
  const ch = Math.max(1, Math.round(natH * scale));
  canvas.width = cw;
  canvas.height = ch;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, cw, ch);
  ctx.drawImage(img, 0, 0, cw, ch);

  const plan = computeGridSplitPlan(natW, natH, { cols, rows, fitMode, orderMode });
  const bx = plan.cropBounds.x * scale;
  const by = plan.cropBounds.y * scale;
  const bw = plan.cropBounds.width * scale;
  const bh = plan.cropBounds.height * scale;

  // Dim cropped-out excess margins if fitMode crops
  if (fitMode !== 'full-image') {
    ctx.save();
    ctx.fillStyle = 'rgba(9, 9, 11, 0.58)';
    // Top
    if (by > 0) ctx.fillRect(0, 0, cw, by);
    // Bottom
    if (by + bh < ch) ctx.fillRect(0, by + bh, cw, ch - (by + bh));
    // Left
    if (bx > 0) ctx.fillRect(0, by, bx, bh);
    // Right
    if (bx + bw < cw) ctx.fillRect(bx + bw, by, cw - (bx + bw), bh);
    ctx.restore();
  }

  // Outer active border
  ctx.save();
  ctx.strokeStyle = '#C209C1';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(bx, by, bw, bh);

  // Dashed inner cut lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);

  for (let c = 1; c < cols; c++) {
    const x = bx + (bw * c) / cols;
    ctx.beginPath();
    ctx.moveTo(x, by);
    ctx.lineTo(x, by + bh);
    ctx.stroke();
  }
  for (let r = 1; r < rows; r++) {
    const y = by + (bh * r) / rows;
    ctx.beginPath();
    ctx.moveTo(bx, y);
    ctx.lineTo(bx + bw, y);
    ctx.stroke();
  }
  ctx.restore();

  // Order badges centered in each cell
  for (const tile of plan.tiles) {
    const tx = tile.sx * scale;
    const ty = tile.sy * scale;
    const tw = tile.sw * scale;
    const th = tile.sh * scale;
    const badgeR = Math.max(12, Math.min(24, Math.min(tw, th) * 0.2));

    ctx.save();
    ctx.beginPath();
    ctx.arc(tx + tw / 2, ty + th / 2, badgeR, 0, Math.PI * 2);
    ctx.fillStyle = tile.postOrder === 1 ? '#C209C1' : 'rgba(15, 23, 42, 0.84)';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(badgeR * 0.95)}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(tile.postOrder), tx + tw / 2, ty + th / 2 + 1);
    ctx.restore();
  }
}

export function GridSplitterWorkbench() {
  const { t } = useApp();
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const currentObjectUrlRef = useRef<string | null>(null);
  const tilePreviewUrlsRef = useRef<string[]>([]);

  const [sourceName, setSourceName] = useState('');
  const [sourceDims, setSourceDims] = useState<{ w: number; h: number } | null>(null);
  const gridHistory = useHistory<GridSplitConfig>(DEFAULT_GRID_SPLIT_CONFIG, {
    maxSteps: 20,
    debounceMs: 220,
  });
  const { presetId, cols, rows, fitMode, orderMode, exportFormat, prefix } = gridHistory.state;

  const setPresetId = (v: GridSplitPreset['id']) =>
    gridHistory.set((p) => ({ ...p, presetId: v }), { immediate: true });
  const setCols = (v: number) => gridHistory.set((p) => ({ ...p, cols: v }), { immediate: true });
  const setRows = (v: number) => gridHistory.set((p) => ({ ...p, rows: v }), { immediate: true });
  const setFitMode = (v: GridFitMode) =>
    gridHistory.set((p) => ({ ...p, fitMode: v }), { immediate: true });
  const setOrderMode = (v: GridOrderMode) =>
    gridHistory.set((p) => ({ ...p, orderMode: v }), { immediate: true });
  const setExportFormat = (v: 'png' | 'jpg' | 'webp') =>
    gridHistory.set((p) => ({ ...p, exportFormat: v }), { immediate: true });
  const setPrefix = (v: string) => gridHistory.set((p) => ({ ...p, prefix: v }));

  const [tiles, setTiles] = useState<RenderedGridTile[]>([]);
  const [busy, setBusy] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const revokeTileUrls = useCallback(() => {
    for (const url of tilePreviewUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    tilePreviewUrlsRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      revokeTileUrls();
      if (currentObjectUrlRef.current) {
        URL.revokeObjectURL(currentObjectUrlRef.current);
      }
    };
  }, [revokeTileUrls]);

  const rebuildTilesAndPreview = useCallback(
    async (img: HTMLImageElement) => {
      setBusy(true);
      setErrorMsg(null);
      try {
        if (overlayCanvasRef.current) {
          drawGridCutOverlay(overlayCanvasRef.current, img, cols, rows, fitMode, orderMode);
        }

        const natW = img.naturalWidth || 1080;
        const natH = img.naturalHeight || 1080;
        const plan = computeGridSplitPlan(natW, natH, {
          cols,
          rows,
          fitMode,
          orderMode,
          prefix,
          ext: exportFormat,
        });

        const mimeType =
          exportFormat === 'png'
            ? 'image/png'
            : exportFormat === 'jpg'
            ? 'image/jpeg'
            : 'image/webp';

        const nextTiles: RenderedGridTile[] = [];
        const sliceCanvas = document.createElement('canvas');
        const sliceCtx = sliceCanvas.getContext('2d');
        if (!sliceCtx) throw new Error('Canvas 2D unavailable');

        for (const spec of plan.tiles) {
          sliceCanvas.width = spec.sw;
          sliceCanvas.height = spec.sh;
          sliceCtx.clearRect(0, 0, spec.sw, spec.sh);
          if (exportFormat === 'jpg') {
            sliceCtx.fillStyle = '#FFFFFF';
            sliceCtx.fillRect(0, 0, spec.sw, spec.sh);
          }
          sliceCtx.imageSmoothingEnabled = true;
          sliceCtx.imageSmoothingQuality = 'high';
          sliceCtx.drawImage(img, spec.sx, spec.sy, spec.sw, spec.sh, 0, 0, spec.sw, spec.sh);

          const blob = await new Promise<Blob | null>((resolve) =>
            sliceCanvas.toBlob(resolve, mimeType, 0.94)
          );
          if (!blob) throw new Error('Failed to render grid tile');
          const bytes = new Uint8Array(await blob.arrayBuffer());
          const previewUrl = URL.createObjectURL(blob);
          nextTiles.push({
            ...spec,
            bytes,
            previewUrl,
          });
        }

        revokeTileUrls();
        tilePreviewUrlsRef.current = nextTiles.map((item) => item.previewUrl);
        setTiles(nextTiles);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('تعذر تقسيم الصورة إلى أجزاء.', 'Failed to split image into tiles.')
        );
      } finally {
        setBusy(false);
      }
    },
    [cols, exportFormat, fitMode, orderMode, prefix, revokeTileUrls, rows, t]
  );

  useEffect(() => {
    if (imageRef.current && sourceDims) {
      void rebuildTilesAndPreview(imageRef.current);
    }
  }, [rebuildTilesAndPreview, sourceDims]);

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
          w: loaded.image.naturalWidth || 1080,
          h: loaded.image.naturalHeight || 1080,
        });
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('تعذر قراءة ملف الصورة.', 'Failed to decode uploaded photo.')
        );
      }
    },
    [t]
  );

  const loadSample = useCallback(
    async (sample: 'studio' | 'arch') => {
      setErrorMsg(null);
      try {
        if (currentObjectUrlRef.current) {
          URL.revokeObjectURL(currentObjectUrlRef.current);
          currentObjectUrlRef.current = null;
        }
        const src =
          sample === 'studio'
            ? '/src/assets/images/sample_product_studio_1797357890560.jpg'
            : '/src/assets/images/sample_architecture_photo_1797357888687.jpg';
        const img = await loadImageFromSrc(src);
        imageRef.current = img;
        setSourceName(sample === 'studio' ? 'studio-showcase.jpg' : 'architecture-grid.jpg');
        setSourceDims({
          w: img.naturalWidth || 1200,
          h: img.naturalHeight || 900,
        });
      } catch {
        setErrorMsg(t('تعذر تحميل صورة العينة.', 'Failed to load sample photo.'));
      }
    },
    [t]
  );

  const applyPreset = useCallback(
    (preset: GridSplitPreset) => {
      gridHistory.set(
        (p) => ({
          ...p,
          presetId: preset.id,
          cols: preset.id !== 'custom' ? preset.cols : p.cols,
          rows: preset.id !== 'custom' ? preset.rows : p.rows,
        }),
        { immediate: true }
      );
    },
    [gridHistory.set]
  );

  const orderedTilesForList = useMemo(
    () => [...tiles].sort((a, b) => a.postOrder - b.postOrder),
    [tiles]
  );

  const totalZipBytesEstimate = useMemo(
    () => tiles.reduce((sum, tile) => sum + tile.bytes.length, 0),
    [tiles]
  );

  const downloadAllZip = useCallback(() => {
    if (tiles.length === 0) return;
    const pkg = buildGridTilesZipPackage({
      tiles: tiles.map((item) => ({
        filename: item.filename,
        postOrder: item.postOrder,
        row: item.row,
        col: item.col,
        bytes: item.bytes,
      })),
      cols,
      rows,
      orderMode,
    });
    triggerBytesDownload(pkg.zipBytes, 'application/zip', `${prefix || 'instagram-grid'}-${cols}x${rows}.zip`);
  }, [cols, orderMode, prefix, rows, tiles]);

  const mimeForExt =
    exportFormat === 'png'
      ? 'image/png'
      : exportFormat === 'jpg'
      ? 'image/jpeg'
      : 'image/webp';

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
          <Grid3x3 className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('مقسّم الصور لشبكة انستجرام (3×1 / 3×2 / 3×3 / شبكة مخصصة)', 'Instagram Grid & Carousel Photo Splitter')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'قسّم أي صورة إلى شبكة متناسقة لملفك الشخصي في انستجرام مع معاينة حية لخطوط القص وأرقام ترتيب النشر، وتنزيل كل قطعة منفردة أو جميعها في ملف ZIP واحد.',
            'Split any high-res photo into aligned Instagram profile grid tiles (3×1, 3×2, 3×3, or custom) with live cut guides, upload order badges, individual saves, and one-click ZIP export.'
          )}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <UploadSourceMenu
            size="lg"
            primaryLabelAr="اختر صورة لتقسيمها للشبكة"
            primaryLabelEn="Choose Image to Split"
            onFilesSelected={(files) => void handleFilesSelected(files)}
            onError={(msg) => setErrorMsg(msg)}
          />
          <button
            type="button"
            onClick={() => void loadSample('studio')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t('صورة منتج عينة', 'Studio Photo Sample')}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadSample('arch')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t('صورة معمارية عينة', 'Architecture Sample')}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-400">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Workspace Grid (Canvas stays mounted for ref stability) */}
      <div className={sourceDims ? 'grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start' : 'hidden'}>
        {/* Controls Column */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[var(--accent-text)]" />
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {t('إعدادات الشبكة والتقسيم', 'Grid & Cut Settings')}
                </h3>
              </div>
              {sourceDims && (
                <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                  {sourceDims.w}×{sourceDims.h}
                </span>
              )}
            </div>

            {/* Grid Presets */}
            <div>
              <label className="mb-2 block text-xs font-bold text-[var(--text-primary)]">
                {t('تخطيط الشبكة (أعمدة × صفوف)', 'Grid Layout (Cols × Rows)')}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {GRID_SPLIT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`min-h-[38px] rounded-lg px-2 text-xs font-bold transition-colors ${
                      presetId === preset.id
                        ? 'bg-[var(--btn-primary)] text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    {t(preset.labelAr, preset.labelEn)}
                  </button>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t('الأعمدة (Columns)', 'Columns')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={cols}
                    onChange={(e) => {
                      setPresetId('custom');
                      setCols(clampGridCount(Number(e.target.value), 1, 6));
                    }}
                    className="min-h-[36px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 font-mono-tabular text-xs font-bold text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t('الصفوف (Rows)', 'Rows')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={rows}
                    onChange={(e) => {
                      setPresetId('custom');
                      setRows(clampGridCount(Number(e.target.value), 1, 6));
                    }}
                    className="min-h-[36px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 font-mono-tabular text-xs font-bold text-[var(--text-primary)]"
                  />
                </div>
              </div>
            </div>

            {/* Tile Aspect Fit Mode */}
            <div>
              <label className="mb-2 block text-xs font-bold text-[var(--text-primary)]">
                {t('نسبة قص كل قطعة', 'Tile Aspect Ratio')}
              </label>
              <div className="space-y-1.5">
                {(
                  [
                    {
                      id: 'center-crop-square',
                      ar: 'مربع انستجرام القياسي (1:1 لكل قطعة)',
                      en: 'Square Grid Tile (1:1 per tile)',
                    },
                    {
                      id: 'center-crop-portrait',
                      ar: 'شبكة انستجرام الطولية الحديثة (4:5 لكل قطعة)',
                      en: 'Portrait Grid Tile (4:5 per tile)',
                    },
                    {
                      id: 'full-image',
                      ar: 'تقسيم كامل الصورة دون اقتصاص أطراف',
                      en: 'Full Image (No Edge Cropping)',
                    },
                  ] as Array<{ id: GridFitMode; ar: string; en: string }>
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setFitMode(mode.id)}
                    className={`flex min-h-[38px] w-full items-center rounded-lg px-3 text-start text-xs font-semibold transition-colors ${
                      fitMode === mode.id
                        ? 'bg-[var(--btn-primary)] text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    {t(mode.ar, mode.en)}
                  </button>
                ))}
              </div>
            </div>

            {/* Upload Numbering Order */}
            <div>
              <label className="mb-2 block text-xs font-bold text-[var(--text-primary)]">
                {t('ترقيم وتسمية القطع', 'Tile Numbering Order')}
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                <button
                  type="button"
                  onClick={() => setOrderMode('instagram-upload')}
                  className={`min-h-[38px] rounded-lg px-3 text-start text-xs font-semibold ${
                    orderMode === 'instagram-upload'
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                  }`}
                >
                  {t(
                    'ترتيب النشر في انستجرام (ابدأ برقم 1 أسفل اليمين)',
                    'Instagram Upload Order (#1 = Bottom-Right first)'
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setOrderMode('reading-order')}
                  className={`min-h-[38px] rounded-lg px-3 text-start text-xs font-semibold ${
                    orderMode === 'reading-order'
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                  }`}
                >
                  {t(
                    'ترتيب قرائي تقليدي (من الأعلى يساراً ← للأسفل)',
                    'Reading Order (#1 = Top-Left to Bottom-Right)'
                  )}
                </button>
              </div>
            </div>

            {/* Output Format & Prefix */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--text-primary)]">
                  {t('صيغة القطع', 'Format')}
                </label>
                <select
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value as 'png' | 'jpg' | 'webp')}
                  className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs font-bold text-[var(--text-primary)]"
                >
                  <option value="png">PNG (Lossless)</option>
                  <option value="jpg">JPG (94%)</option>
                  <option value="webp">WebP (94%)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--text-primary)]">
                  {t('بادئة الاسم', 'File Prefix')}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 font-mono-tabular text-xs text-[var(--text-primary)]"
                />
              </div>
            </div>

            {/* ZIP Export */}
            <div className="border-t border-[var(--border-subtle)] pt-4">
              <button
                type="button"
                disabled={busy || tiles.length === 0}
                onClick={downloadAllZip}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl brand-gradient px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <Archive className="h-4 w-4" />
                <span>
                  {t(
                    `تنزيل جميع القطع (${tiles.length}) في ZIP`,
                    `Download All ${tiles.length} Tiles (ZIP)`
                  )}{' '}
                  {totalZipBytesEstimate > 0 ? `(${formatBytes(totalZipBytesEstimate)})` : ''}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Overlay Preview + Individual Tiles Column */}
        <div className="space-y-5 lg:sticky lg:top-[72px] lg:col-span-8 lg:self-start">
          {/* Cut Guide Canvas Preview */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[var(--accent-text)]" />
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {t(
                    `معاينة خطوط القص وأرقام الترتيب (${cols}×${rows} = ${cols * rows} قطعة)`,
                    `Live Cut Guide & Upload Order (${cols}×${rows} = ${cols * rows} tiles)`
                  )}
                </h3>
              </div>
              <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                {sourceName}
              </span>
            </div>

            <div className="flex min-h-[240px] items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
              <canvas
                ref={overlayCanvasRef}
                className="max-h-[420px] max-w-full rounded-lg object-contain"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[var(--text-secondary)]">
                {orderMode === 'instagram-upload'
                  ? t(
                      'ملاحظة النشر: انشر القطعة رقم 1 أولاً، ثم 2، وصولاً إلى آخر قطعة لتظهر الشبكة مكتملة ومتصلة في حسابك.',
                      'Posting tip: Upload tile #1 first, then #2 sequentially so your final Instagram profile grid aligns seamlessly.'
                    )
                  : t(
                      'تم ترقيم القطع بالترتيب القرائي من الأعلى يساراً إلى الأسفل يميناً.',
                      'Tiles are numbered sequentially in top-left to bottom-right reading order.'
                    )}
              </p>
              <HistoryControls
                canUndo={gridHistory.canUndo}
                canRedo={gridHistory.canRedo}
                onUndo={gridHistory.undo}
                onRedo={gridHistory.redo}
                historyCount={gridHistory.historyCount}
                futureCount={gridHistory.futureCount}
                onReset={() => gridHistory.set(DEFAULT_GRID_SPLIT_CONFIG, { immediate: true })}
                compact
              />
            </div>
          </div>

          {/* Individual Tiles Grid */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {t('القطع المقسّمة جاهزة للتنزيل الفردي', 'Split Tiles Ready for Individual Download')}
              </h3>
              <span className="font-mono-tabular text-xs text-[var(--accent-text)]">
                {orderedTilesForList.length} {t('قطعة', 'tiles')}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {orderedTilesForList.map((tile) => (
                <div
                  key={tile.readingIndex}
                  className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3"
                >
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-1.5">
                      <span
                        className={`rounded px-2 py-0.5 font-mono-tabular text-xs font-bold ${
                          tile.postOrder === 1
                            ? 'bg-[var(--btn-primary)] text-white'
                            : 'bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        }`}
                      >
                        #{tile.postOrder}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                        {tile.sw}×{tile.sh}
                      </span>
                    </div>

                    <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                      <img
                        src={tile.previewUrl}
                        alt={tile.filename}
                        className="h-full w-full object-contain"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => triggerBytesDownload(tile.bytes, mimeForExt, tile.filename)}
                    className="mt-2.5 flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)] hover:text-[var(--accent-text)]"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate font-mono-tabular">{tile.filename}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
