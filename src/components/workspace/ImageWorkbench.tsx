import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  BadgeCheck,
  CircleDashed,
  Contrast,
  Copy,
  Crop,
  Crown,
  Download,
  Droplets,
  Eraser,
  Expand,
  Eye,
  FlipHorizontal,
  FlipVertical,
  Frame,
  Grid2X2,
  Grid3X3,
  Hand,
  Heart,
  Lasso,
  Layers,
  LayoutTemplate,
  Magnet,
  Maximize2,
  Megaphone,
  Minimize2,
  MousePointer2,
  Paintbrush,
  Palette,
  PenTool,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Ruler,
  Search,
  Shrink,
  SlidersHorizontal,
  Sparkles,
  SquareDashed,
  Stamp,
  Tag,
  Trash2,
  Type,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { useEditHistory } from '../../hooks/useEditHistory.ts';
import { HistoryControls } from './HistoryControls.tsx';
import { consumeWorkflowHandoff } from '../../lib/workflowHandoff.ts';
import {
  BACKGROUND_PRESETS,
  DESIGN_TEMPLATES,
  SOCIAL_CANVAS_PRESETS,
  STICKER_PRESETS,
  searchDesignFonts,
  type BackgroundMode,
  type DesignTemplate,
  type FontCategory,
  type StickerPreset,
  type TemplateCategory,
} from '../../lib/designStudio.ts';
import {
  adjustSelectionExpand,
  getSelectionBoundingRect,
  isPointInsideSelection,
  type PaintStroke,
  type PaintToolKind,
  type SelectionRegion,
  type SelectionToolKind,
} from '../../lib/drawAndSelection.ts';
import {
  canvasToBlob,
  clampCropRect,
  computeAspectDimensions,
  createBaseImageElement,
  createBlankDesignCanvas,
  createInitialEditState,
  createOverlayImageElement,
  createShapeDesignElement,
  createStickerDesignElement,
  createTextDesignElement,
  createWatermarkDesignElement,
  cropSourceImage,
  estimateTextBoxDimensions,
  formatBytes,
  getCanvasContentDimensions,
  getFrameShadowMargin,
  loadImageFromFile,
  loadImageFromSrc,
  renderEditedImageToCanvas,
  sampleAutoColorFromSource,
  type CropRect,
  type ExportFormat,
  type FilterPreset,
  type ImageEditState,
} from '../../lib/imageEngine.ts';
import {
  groupElements,
  ungroupElements,
  type CanvasElement,
  type ShapeKind,
  type StickerKind,
  type TextDesignElement,
} from '../../lib/transformMath.ts';
import {
  extractLicensedFontsUsed,
  createBaseManifestMeta,
  type BinaryAssetEntry,
  type ImageEditorProjectPayload,
  type MadyAssetRef,
  type MadyProjectManifest,
} from '../../lib/madyProject.ts';
import {
  bytesToLoadedImage,
  consumePendingMadyProject,
  serializeImageElementOrCanvas,
} from '../../lib/projectBrowserBridge.ts';
import { UploadSourceMenu } from '../upload/UploadSourceMenu.tsx';
import { CompareDividerOverlay } from './BeforeAfterCompare.tsx';
import { DrawAndSelectOverlay } from './DrawAndSelectOverlay.tsx';
import { ExportResultModal, type AdvancedExportFormat } from './ExportResultModal.tsx';
import { ProjectSaveOpenBar } from './ProjectSaveOpenBar.tsx';
import { TransformInspector } from './TransformInspector.tsx';
import { TransformOverlay } from './TransformOverlay.tsx';

export type WorkbenchTab =
  | 'design'
  | 'resize'
  | 'crop'
  | 'rotate'
  | 'adjust'
  | 'filters'
  | 'draw'
  | 'select'
  | 'text'
  | 'watermark'
  | 'frame'
  | 'compress'
  | 'convert'
  | 'layers';

interface ImageWorkbenchProps {
  initialTab?: WorkbenchTab;
}

const SAMPLE_IMAGES = [
  {
    src: '/src/assets/images/sample_architecture_photo_1797357888687.jpg',
    labelAr: 'مبنى معماري (عينة)',
    labelEn: 'Architecture Sample',
  },
  {
    src: '/src/assets/images/sample_product_studio_1797357890560.jpg',
    labelAr: 'صورة منتج (عينة)',
    labelEn: 'Product Sample',
  },
];

const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.5, 2] as const;

export function ImageWorkbench({ initialTab = 'resize' }: ImageWorkbenchProps) {
  const { t } = useApp();
  const dropZoneRef = useRef<HTMLDivElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayStageRef = useRef<HTMLDivElement>(null);
  const overlayAssetsRef = useRef<Map<string, HTMLImageElement | HTMLCanvasElement>>(new Map());

  const [activeTab, setActiveTab] = useState<WorkbenchTab>(initialTab);
  const [sourceEl, setSourceEl] = useState<HTMLImageElement | HTMLCanvasElement | null>(null);
  const [sourceName, setSourceName] = useState<string>('image');
  const [originalBytes, setOriginalBytes] = useState<number>(0);
  const [originalDims, setOriginalDims] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [estimatedBytes, setEstimatedBytes] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [dropHintActive, setDropHintActive] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const [compareSplit, setCompareSplit] = useState(50);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [isBlankDesign, setIsBlankDesign] = useState(false);
  const [projectNotice, setProjectNotice] = useState<string | null>(null);

  // Independent Stage I-3 Viewport States: Pan, Zoom, Guides, Rulers, Grid, Selection
  const [zoomMode, setZoomMode] = useState<'fit' | number>('fit');
  const [panMode, setPanMode] = useState(false);
  const [spacePanHeld, setSpacePanHeld] = useState(false);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const panDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const [snapEnabled, setSnapEnabled] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [showRulers, setShowRulers] = useState(false);
  const [scaleFromCenter, setScaleFromCenter] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Crop overlay state
  const [cropRect, setCropRect] = useState<CropRect>({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 });
  const [cropRatio, setCropRatio] = useState<number | null>(null);

  // Stage I-4B Draw, Retouch & Selection states
  const [paintTool, setPaintTool] = useState<PaintToolKind>('brush');
  const [brushSize, setBrushSize] = useState<number>(22);
  const [brushColor, setBrushColor] = useState<string>('#FF47FF');
  const [brushOpacity, setBrushOpacity] = useState<number>(1);
  const [blurStrength, setBlurStrength] = useState<number>(16);
  const [selectionTool, setSelectionTool] = useState<SelectionToolKind>('rect');
  const [selectionBrushRadius, setSelectionBrushRadius] = useState<number>(28);
  const [activeSelection, setActiveSelection] = useState<SelectionRegion | null>(null);

  // Text & Design Studio state
  const [newTextValue, setNewTextValue] = useState('');
  const [defaultFontFamily, setDefaultFontFamily] = useState(
    '"IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif'
  );
  const [fontSearch, setFontSearch] = useState('');
  const [fontCategory, setFontCategory] = useState<FontCategory>('all');
  const [templateCategory, setTemplateCategory] = useState<'all' | TemplateCategory>('all');

  const defaultFmt: ExportFormat =
    initialTab === 'compress' ? 'image/webp' : initialTab === 'convert' ? 'image/jpeg' : 'image/png';

  const {
    state,
    canUndo,
    canRedo,
    commit,
    setLive,
    pushPastSnapshot,
    undo,
    redo,
    reset: resetHistory,
  } = useEditHistory<ImageEditState>(createInitialEditState(1200, 900, defaultFmt));

  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Check if an AI generated image or workflow file was handed off
  useEffect(() => {
    const workflow = consumeWorkflowHandoff('image');
    if (workflow?.files[0]) {
      void loadFromFile(workflow.files[0]);
      return;
    }
    const handoff = window.sessionStorage.getItem('image_solutions_handoff_image');
    if (handoff) {
      window.sessionStorage.removeItem('image_solutions_handoff_image');
      loadFromUrl(handoff, 'ai-generated.png');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearOverlayAssets = useCallback(() => {
    for (const url of overlayAssetsRef.current.keys()) {
      if (url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
      }
    }
    overlayAssetsRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      clearOverlayAssets();
    };
  }, [clearOverlayAssets]);

  const loadFromFile = useCallback(
    async (file: File) => {
      setErrorMsg(null);
      try {
        const loaded = await loadImageFromFile(file);
        clearOverlayAssets();
        setSourceEl(loaded.image);
        setIsBlankDesign(false);
        setProjectNotice(null);
        setSourceName(file.name.replace(/\.[^.]+$/, '') || 'image');
        setOriginalBytes(file.size);
        setOriginalDims({ w: loaded.width, h: loaded.height });
        setCropRect({ x: 0.08, y: 0.08, width: 0.84, height: 0.84 });
        setActiveSelection(null);
        setSelectedIds([]);
        setPanOffset({ x: 0, y: 0 });
        setZoomMode('fit');
        setCompareSplit(50);
        resetHistory(createInitialEditState(loaded.width, loaded.height, defaultFmt));
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : t('تعذر قراءة ملف الصورة', 'Failed to read image file'));
      }
    },
    [clearOverlayAssets, defaultFmt, resetHistory, t]
  );

  const loadFromUrl = useCallback(
    async (url: string, labelName: string) => {
      setErrorMsg(null);
      try {
        const img = await loadImageFromSrc(url);
        let byteLen = 0;
        try {
          const resp = await fetch(url);
          const blob = await resp.blob();
          byteLen = blob.size;
        } catch {
          byteLen = 0;
        }
        clearOverlayAssets();
        setSourceEl(img);
        setIsBlankDesign(false);
        setProjectNotice(null);
        setSourceName(labelName.replace(/\.[^.]+$/, ''));
        setOriginalBytes(byteLen);
        setOriginalDims({ w: img.naturalWidth, h: img.naturalHeight });
        setCropRect({ x: 0.08, y: 0.08, width: 0.84, height: 0.84 });
        setActiveSelection(null);
        setSelectedIds([]);
        setPanOffset({ x: 0, y: 0 });
        setZoomMode('fit');
        setCompareSplit(50);
        resetHistory(createInitialEditState(img.naturalWidth, img.naturalHeight, defaultFmt));
      } catch {
        setErrorMsg(t('تعذر تحميل الصورة المختارة', 'Failed to load selected image'));
      }
    },
    [clearOverlayAssets, defaultFmt, resetHistory, t]
  );

  const handleAddOverlayFiles = useCallback(
    async (files: File[]) => {
      if (!sourceEl || files.length === 0) return;
      setErrorMsg(null);
      const { width: contentW, height: contentH } = getCanvasContentDimensions(stateRef.current);
      const addedIds: string[] = [];

      for (const file of files) {
        try {
          const loaded = await loadImageFromFile(file);
          overlayAssetsRef.current.set(loaded.objectUrl, loaded.image);
          const maxZ = Math.max(0, ...stateRef.current.elements.map((e) => e.zIndex));
          const el = createOverlayImageElement(
            loaded.objectUrl,
            file.name.replace(/\.[^.]+$/, ''),
            loaded.width,
            loaded.height,
            contentW,
            contentH,
            maxZ + 1 + addedIds.length
          );
          addedIds.push(el.id);
          commit((prev) => ({
            ...prev,
            elements: [...prev.elements, el],
          }));
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : t('تعذر إضافة الصورة', 'Failed to add overlay image'));
        }
      }

      if (addedIds.length > 0) {
        setSelectedIds(addedIds);
      }
    },
    [commit, sourceEl, t]
  );

  // Global clipboard paste support when workbench is mounted
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            loadFromFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadFromFile]);

  const duplicateSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const targetIds = new Set(selectedIds);
    const candidates = stateRef.current.elements.filter((e) => targetIds.has(e.id) && e.id !== 'base-image');
    if (candidates.length === 0) return;

    let maxZ = Math.max(0, ...stateRef.current.elements.map((e) => e.zIndex));
    const groupRemap = new Map<string, string>();
    const clones: CanvasElement[] = candidates.map((el) => {
      maxZ += 1;
      let nextGroup = el.groupId;
      if (el.groupId) {
        if (!groupRemap.has(el.groupId)) {
          groupRemap.set(el.groupId, `grp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`);
        }
        nextGroup = groupRemap.get(el.groupId) ?? null;
      }
      return {
        ...el,
        id: `${el.type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        x: el.x + 24,
        y: el.y + 24,
        zIndex: maxZ,
        groupId: nextGroup,
      };
    });

    commit((prev) => ({
      ...prev,
      elements: [...prev.elements, ...clones],
    }));
    setSelectedIds(clones.map((c) => c.id));
  }, [commit, selectedIds]);

  const deleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const sel = new Set(selectedIds);
    const removable = stateRef.current.elements.filter(
      (e) => sel.has(e.id) && e.id !== 'base-image' && !e.locked
    );
    if (removable.length === 0) return;
    const rmSet = new Set(removable.map((r) => r.id));
    const watermarkRemoved = removable.some((r) => r.id === 'watermark-main');

    commit((prev) => ({
      ...prev,
      elements: prev.elements.filter((e) => !rmSet.has(e.id)),
      watermark: watermarkRemoved ? { ...prev.watermark, enabled: false } : prev.watermark,
    }));
    setSelectedIds([]);
  }, [commit, selectedIds]);

  // Keyboard shortcuts: Space Pan, Undo/Redo, Duplicate, Group/Ungroup, Delete, Escape, Arrow Nudge
  useEffect(() => {
    const isInputFocused = () => {
      const tag = document.activeElement?.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isInputFocused()) return;

      if (e.code === 'Space' && sourceEl) {
        e.preventDefault();
        setSpacePanHeld(true);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedIds.length > 0) {
        e.preventDefault();
        duplicateSelected();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g' && selectedIds.length > 0) {
        e.preventDefault();
        if (e.shiftKey) {
          commit((prev) => ({ ...prev, elements: ungroupElements(prev.elements, selectedIds) }));
        } else {
          commit((prev) => ({ ...prev, elements: groupElements(prev.elements, selectedIds) }));
        }
        return;
      }

      if (e.key === 'Escape') {
        setSelectedIds([]);
        setActiveSelection(null);
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
        e.preventDefault();
        deleteSelected();
        return;
      }

      if (
        (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') &&
        selectedIds.length > 0 &&
        activeTab !== 'crop'
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        const selSet = new Set(selectedIds);
        commit((prev) => ({
          ...prev,
          elements: prev.elements.map((el) =>
            selSet.has(el.id) && !el.locked ? { ...el, x: el.x + dx, y: el.y + dy } : el
          ),
        }));
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePanHeld(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activeTab, commit, deleteSelected, duplicateSelected, redo, selectedIds, sourceEl, undo]);

  // Canvas Pan mouse/pointer listeners
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!panDragRef.current) return;
      setPanOffset({
        x: panDragRef.current.origX + (e.clientX - panDragRef.current.startX),
        y: panDragRef.current.origY + (e.clientY - panDragRef.current.startY),
      });
    };
    const onUp = () => {
      panDragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  // Render edited preview canvas + synchronized original canvas when split compare is active
  useEffect(() => {
    if (!sourceEl || !previewCanvasRef.current) return;
    const rendered = renderEditedImageToCanvas(sourceEl, state, previewCanvasRef.current, overlayAssetsRef.current);

    if (showOriginal && originalCanvasRef.current) {
      const origCanvas = originalCanvasRef.current;
      origCanvas.width = rendered.width;
      origCanvas.height = rendered.height;
      const oCtx = origCanvas.getContext('2d');
      if (oCtx) {
        oCtx.clearRect(0, 0, origCanvas.width, origCanvas.height);
        const { width: cw, height: ch } = getCanvasContentDimensions(state);
        const originOffset = Math.max(0, state.frame.width) + getFrameShadowMargin(state.frame);
        const srcW = sourceEl instanceof HTMLImageElement ? sourceEl.naturalWidth : sourceEl.width;
        const srcH = sourceEl instanceof HTMLImageElement ? sourceEl.naturalHeight : sourceEl.height;
        const srcRatio = srcW > 0 && srcH > 0 ? srcW / srcH : 1;
        const targetRatio = cw / Math.max(1, ch);
        if (Math.abs(srcRatio - targetRatio) < 0.02) {
          oCtx.drawImage(sourceEl, originOffset, originOffset, cw, ch);
        } else {
          const fitScale = Math.min(cw / Math.max(1, srcW), ch / Math.max(1, srcH));
          const drawW = srcW * fitScale;
          const drawH = srcH * fitScale;
          oCtx.drawImage(
            sourceEl,
            originOffset + (cw - drawW) / 2,
            originOffset + (ch - drawH) / 2,
            drawW,
            drawH
          );
        }
      }
    }
  }, [sourceEl, state, showOriginal]);

  // Debounced output file size estimation
  useEffect(() => {
    if (!sourceEl) return;
    const timer = window.setTimeout(async () => {
      try {
        const offscreen = renderEditedImageToCanvas(sourceEl, state, undefined, overlayAssetsRef.current);
        const blob = await canvasToBlob(offscreen, state.exportFormat, state.exportQuality);
        setEstimatedBytes(blob.size);
      } catch {
        setEstimatedBytes(0);
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [sourceEl, state]);

  const applyCrop = async () => {
    if (!sourceEl) return;
    const croppedCanvas = await cropSourceImage(sourceEl, cropRect);
    setSourceEl(croppedCanvas);
    setOriginalDims({ w: croppedCanvas.width, h: croppedCanvas.height });
    setCropRect({ x: 0.05, y: 0.05, width: 0.9, height: 0.9 });
    commit((prev) => ({
      ...prev,
      targetWidth: croppedCanvas.width,
      targetHeight: croppedCanvas.height,
      imageMask: null,
      paintStrokes: [],
      elements: prev.elements.map((el) =>
        el.id === 'base-image'
          ? {
              ...createBaseImageElement(croppedCanvas.width, croppedCanvas.height),
              zIndex: el.zIndex,
              opacity: el.opacity,
              locked: el.locked,
              visible: el.visible,
            }
          : el
      ),
    }));
  };

  const applySelectionCrop = async () => {
    if (!sourceEl || !activeSelection) return;
    const { width: cw, height: ch } = getCanvasContentDimensions(stateRef.current);
    const b = getSelectionBoundingRect(activeSelection, cw, ch);
    const norm = clampCropRect({
      x: b.x / Math.max(1, cw),
      y: b.y / Math.max(1, ch),
      width: b.width / Math.max(1, cw),
      height: b.height / Math.max(1, ch),
    });
    const croppedCanvas = await cropSourceImage(sourceEl, norm);
    setSourceEl(croppedCanvas);
    setOriginalDims({ w: croppedCanvas.width, h: croppedCanvas.height });
    setActiveSelection(null);
    commit((prev) => ({
      ...prev,
      targetWidth: croppedCanvas.width,
      targetHeight: croppedCanvas.height,
      imageMask: null,
      paintStrokes: [],
      elements: prev.elements.map((el) =>
        el.id === 'base-image'
          ? {
              ...createBaseImageElement(croppedCanvas.width, croppedCanvas.height),
              zIndex: el.zIndex,
              opacity: el.opacity,
              locked: el.locked,
              visible: el.visible,
            }
          : el
      ),
    }));
  };

  const applySelectionBlur = () => {
    if (!activeSelection) return;
    const { width: cw, height: ch } = getCanvasContentDimensions(stateRef.current);
    const box = activeSelection.inverted
      ? { x: 0, y: 0, width: cw, height: ch }
      : getSelectionBoundingRect(activeSelection, cw, ch);
    const step = Math.max(12, Math.min(28, Math.round(Math.min(box.width, box.height) / 6)));
    const brushW = Math.max(16, Math.round(step * 1.65));
    const strokes: PaintStroke[] = [];

    for (let y = box.y + step * 0.5; y <= box.y + box.height; y += step) {
      let startX: number | null = null;
      const xStep = Math.max(6, Math.round(box.width / 40));
      for (let x = box.x; x <= box.x + box.width; x += xStep) {
        const inside = isPointInsideSelection(x, y, activeSelection);
        if (inside && startX === null) {
          startX = x;
        } else if (!inside && startX !== null) {
          strokes.push({
            id: `selblur-${Date.now()}-${strokes.length}`,
            tool: 'blur-brush',
            points: [{ x: startX, y }, { x, y }],
            color: '#000000',
            size: brushW,
            opacity: 1,
            blurStrength,
          });
          startX = null;
        }
      }
      if (startX !== null) {
        strokes.push({
          id: `selblur-${Date.now()}-${strokes.length}`,
          tool: 'blur-brush',
          points: [{ x: startX, y }, { x: box.x + box.width, y }],
          color: '#000000',
          size: brushW,
          opacity: 1,
          blurStrength,
        });
      }
    }

    if (strokes.length > 0) {
      commit((prev) => ({
        ...prev,
        paintStrokes: [...prev.paintStrokes, ...strokes],
      }));
    }
  };

  const applyAspectPreset = (ratio: number | null) => {
    setCropRatio(ratio);
    if (!ratio || originalDims.w <= 0 || originalDims.h <= 0) return;
    const canvasAspect = originalDims.w / originalDims.h;
    const normRatio = ratio / canvasAspect;
    let w = 0.75;
    let h = w / normRatio;
    if (h > 0.85) {
      h = 0.85;
      w = h * normRatio;
    }
    setCropRect(
      clampCropRect({
        x: (1 - w) / 2,
        y: (1 - h) / 2,
        width: w,
        height: h,
      })
    );
  };

  const handleAddTextLayer = (initialText?: string) => {
    const content = (initialText ?? newTextValue).trim() || t('نص جديد', 'New Text');
    const { width: cw, height: ch } = getCanvasContentDimensions(stateRef.current);
    const maxZ = Math.max(0, ...stateRef.current.elements.map((e) => e.zIndex));
    const el: TextDesignElement = {
      ...createTextDesignElement(content, cw, ch, maxZ + 1),
      fontFamily: defaultFontFamily,
    };
    commit((prev) => ({ ...prev, elements: [...prev.elements, el] }));
    setSelectedIds([el.id]);
    if (!initialText) setNewTextValue('');
  };

  const handleAddShape = (kind: ShapeKind) => {
    const { width: cw, height: ch } = getCanvasContentDimensions(stateRef.current);
    const maxZ = Math.max(0, ...stateRef.current.elements.map((e) => e.zIndex));
    const el = createShapeDesignElement(kind, cw, ch, maxZ + 1);
    commit((prev) => ({ ...prev, elements: [...prev.elements, el] }));
    setSelectedIds([el.id]);
  };

  const handleAddSticker = (preset: StickerPreset) => {
    const { width: cw, height: ch } = getCanvasContentDimensions(stateRef.current);
    const maxZ = Math.max(0, ...stateRef.current.elements.map((e) => e.zIndex));
    const el = createStickerDesignElement(
      preset.kind,
      preset.nameAr,
      preset.nameEn,
      preset.defaultPrimary,
      preset.defaultAccent,
      cw,
      ch,
      maxZ + 1,
      preset.defaultLabel
    );
    commit((prev) => ({ ...prev, elements: [...prev.elements, el] }));
    setSelectedIds([el.id]);
  };

  const startBlankDesign = useCallback(
    (width = 1080, height = 1080, template?: DesignTemplate) => {
      setErrorMsg(null);
      clearOverlayAssets();
      const blank = createBlankDesignCanvas(2, 2);
      setSourceEl(blank);
      setIsBlankDesign(true);
      setProjectNotice(null);
      setSourceName(template ? template.id : `design-${width}x${height}`);
      setOriginalBytes(0);
      setOriginalDims({ w: width, h: height });
      setCropRect({ x: 0.08, y: 0.08, width: 0.84, height: 0.84 });
      setActiveSelection(null);
      setPanOffset({ x: 0, y: 0 });
      setZoomMode('fit');
      setCompareSplit(50);

      const baseState = createInitialEditState(width, height, 'image/png');
      const hiddenBase = baseState.elements.map((el) =>
        el.id === 'base-image' ? { ...el, visible: false } : el
      );
      const starterElements: CanvasElement[] = template
        ? template.buildElements(false)
        : [
            {
              ...createTextDesignElement(
                t('اكتب عنوان تصميمك هنا', 'Your Design Headline'),
                width,
                height,
                2
              ),
              fontFamily: defaultFontFamily,
            },
          ];

      const bg = template
        ? { ...template.background }
        : {
            mode: 'linear-gradient' as const,
            color: '#30023F',
            gradientStart: '#17041F',
            gradientEnd: '#680580',
            gradientAngle: 135,
          };

      resetHistory({
        ...baseState,
        background: bg,
        elements: [...hiddenBase, ...starterElements],
      });
      const firstText = starterElements.find((el) => el.type === 'text');
      setSelectedIds(firstText ? [firstText.id] : []);
      setActiveTab('design');
    },
    [clearOverlayAssets, defaultFontFamily, resetHistory, t]
  );

  const applyDesignTemplate = useCallback(
    (tpl: DesignTemplate) => {
      if (!sourceEl) {
        startBlankDesign(tpl.width, tpl.height, tpl);
        return;
      }
      const baseVisible = stateRef.current.elements.find((e) => e.id === 'base-image')?.visible ?? true;
      const tplElements = tpl.buildElements(baseVisible);
      commit((prev) => {
        const preserved = prev.elements
          .filter((el) => !el.id.startsWith('tpl-'))
          .map((el) =>
            el.id === 'base-image'
              ? { ...el, x: 0, y: 0, width: tpl.width, height: tpl.height }
              : el
          );
        const maxZ = Math.max(0, ...preserved.map((e) => e.zIndex));
        const shiftedTpl = tplElements.map((el, idx) => ({ ...el, zIndex: maxZ + idx + 1 }));
        return {
          ...prev,
          targetWidth: tpl.width,
          targetHeight: tpl.height,
          rotate90: 0,
          background: { ...tpl.background },
          elements: [...preserved, ...shiftedTpl],
        };
      });
      if (!baseVisible) {
        setOriginalDims({ w: tpl.width, h: tpl.height });
      }
      const firstText = tplElements.find((el) => el.type === 'text');
      setSelectedIds(firstText ? [firstText.id] : []);
    },
    [commit, sourceEl, startBlankDesign]
  );

  const syncWatermarkState = (nextWm: ImageEditState['watermark']) => {
    const { width: cw, height: ch } = getCanvasContentDimensions(stateRef.current);
    commit((prev) => {
      const others = prev.elements.filter((el) => el.id !== 'watermark-main');
      if (!nextWm.enabled || nextWm.tiled) {
        return { ...prev, watermark: nextWm, elements: others };
      }
      const existing = prev.elements.find((el) => el.id === 'watermark-main');
      const maxZ = Math.max(0, ...others.map((e) => e.zIndex));
      const fresh = createWatermarkDesignElement(nextWm, cw, ch, existing?.zIndex ?? maxZ + 1);
      return {
        ...prev,
        watermark: nextWm,
        elements: [
          ...others,
          {
            ...fresh,
            flipH: existing?.flipH ?? false,
            flipV: existing?.flipV ?? false,
            locked: existing?.locked ?? false,
            visible: existing?.visible ?? true,
          },
        ],
      };
    });
  };

  const buildImageProject = useCallback(
    async ({
      projectName,
      includeOriginalAssets,
    }: {
      projectName: string;
      includeOriginalAssets: boolean;
    }) => {
      const cur = stateRef.current;
      const assets: MadyAssetRef[] = [];
      const binaryAssets: BinaryAssetEntry[] = [];
      const overlayAssetIds: Record<string, string> = {};

      if (includeOriginalAssets && sourceEl && !isBlankDesign) {
        const encoded = await serializeImageElementOrCanvas(sourceEl);
        const ext = encoded.mimeType.includes('jpeg')
          ? 'jpg'
          : encoded.mimeType.includes('webp')
            ? 'webp'
            : 'png';
        const zipPath = `assets/source-main.${ext}`;
        assets.push({
          id: 'source-main',
          role: 'source',
          zipPath,
          fileName: `${sourceName || 'source'}.${ext}`,
          mimeType: encoded.mimeType,
          width: encoded.width,
          height: encoded.height,
          byteLength: encoded.bytes.length,
        });
        binaryAssets.push({ zipPath, bytes: encoded.bytes });
      }

      if (includeOriginalAssets) {
        let ovIdx = 0;
        for (const el of cur.elements) {
          if (el.type !== 'overlay-image') continue;
          const imgOrCanvas = overlayAssetsRef.current.get(el.src);
          if (!imgOrCanvas) continue;
          ovIdx++;
          const assetId = `overlay-${ovIdx}`;
          const encoded = await serializeImageElementOrCanvas(imgOrCanvas);
          const zipPath = `assets/${assetId}.png`;
          overlayAssetIds[el.src] = assetId;
          assets.push({
            id: assetId,
            role: 'overlay',
            zipPath,
            fileName: `${el.nameEn || assetId}.png`,
            mimeType: encoded.mimeType,
            width: encoded.width,
            height: encoded.height,
            byteLength: encoded.bytes.length,
          });
          binaryAssets.push({ zipPath, bytes: encoded.bytes });
        }
      }

      const usedFontFamilies = cur.elements
        .filter((el): el is TextDesignElement => el.type === 'text')
        .map((el) => el.fontFamily ?? '')
        .filter(Boolean);
      const fonts = extractLicensedFontsUsed(usedFontFamilies);

      const payload: ImageEditorProjectPayload = {
        kind: 'image-editor',
        activeTab,
        sourceName,
        isBlankDesign,
        sourceDims: originalDims,
        originalBytes,
        cropRect,
        cropRatio,
        editState: cur,
        paintStrokes: cur.paintStrokes,
        imageMask: cur.imageMask,
        overlayAssetIds,
      };

      const manifest = createBaseManifestMeta({
        projectName,
        workbench: 'image-editor',
        toolSlug:
          activeTab === 'design' || activeTab === 'layers'
            ? 'design-studio'
            : `${activeTab}-image`,
        includeOriginalAssets,
        requiresSourceRebind: !includeOriginalAssets && !isBlankDesign,
        fonts,
        assets,
        exportSettings: {
          format: cur.exportFormat,
          quality: cur.exportQuality,
          width: cur.targetWidth,
          height: cur.targetHeight,
          fileName: `${sourceName || 'image-solutions'}-output`,
          bgFallback: cur.bgFallback,
        },
        payload,
      });

      return { manifest, binaryAssets };
    },
    [activeTab, cropRatio, cropRect, isBlankDesign, originalBytes, originalDims, sourceEl, sourceName]
  );

  const restoreImageProject = useCallback(
    async (decoded: { manifest: MadyProjectManifest; assetMap: Map<string, Uint8Array> }) => {
      const payload = decoded.manifest.payload as ImageEditorProjectPayload;
      clearOverlayAssets();
      setErrorMsg(null);
      setProjectNotice(null);

      let nextSource: HTMLImageElement | HTMLCanvasElement;
      if (payload.isBlankDesign) {
        nextSource = createBlankDesignCanvas(2, 2);
      } else {
        const srcRef = decoded.manifest.assets.find((a) => a.role === 'source');
        const srcBytes = srcRef ? decoded.assetMap.get(srcRef.zipPath) : undefined;
        if (srcRef && srcBytes) {
          const loaded = await bytesToLoadedImage(srcBytes, srcRef.mimeType);
          overlayAssetsRef.current.set(loaded.objectUrl, loaded.image);
          nextSource = loaded.image;
        } else {
          nextSource = createBlankDesignCanvas(
            Math.max(100, payload.sourceDims.w || 1200),
            Math.max(100, payload.sourceDims.h || 900)
          );
          setProjectNotice(
            t(
              'تم فتح المشروع بدون الصورة الأصلية المضمنة (وضع الإعدادات والطبقات). يمكنك استكمال التعديل أو رفع صورة جديدة.',
              'Opened preset project without embedded original photo. All layers and settings are restored.'
            )
          );
        }
      }

      const restoredElements: CanvasElement[] = [];
      for (const el of payload.editState.elements) {
        if (el.type === 'overlay-image') {
          const mappedAssetId = payload.overlayAssetIds?.[el.src];
          const assetRef = decoded.manifest.assets.find((a) => a.id === mappedAssetId);
          const assetBytes = assetRef ? decoded.assetMap.get(assetRef.zipPath) : undefined;
          if (assetRef && assetBytes) {
            const loaded = await bytesToLoadedImage(assetBytes, assetRef.mimeType);
            overlayAssetsRef.current.set(loaded.objectUrl, loaded.image);
            restoredElements.push({ ...el, src: loaded.objectUrl });
          } else {
            restoredElements.push(el);
          }
        } else {
          restoredElements.push(el);
        }
      }

      const restoredState: ImageEditState = {
        ...payload.editState,
        elements: restoredElements,
        paintStrokes: payload.paintStrokes ?? payload.editState.paintStrokes ?? [],
        imageMask: payload.imageMask ?? payload.editState.imageMask ?? null,
      };

      setSourceEl(nextSource);
      setIsBlankDesign(payload.isBlankDesign);
      setSourceName(payload.sourceName || decoded.manifest.projectName);
      setOriginalDims(payload.sourceDims);
      setOriginalBytes(payload.originalBytes ?? 0);
      setCropRect(payload.cropRect ?? { x: 0.08, y: 0.08, width: 0.84, height: 0.84 });
      setCropRatio(payload.cropRatio ?? null);
      setSelectedIds([]);
      setActiveSelection(null);
      setPanOffset({ x: 0, y: 0 });
      setZoomMode('fit');
      if (payload.activeTab) {
        setActiveTab(payload.activeTab as WorkbenchTab);
      }
      resetHistory(restoredState);
    },
    [clearOverlayAssets, resetHistory, t]
  );

  useEffect(() => {
    const pending = consumePendingMadyProject('image-editor');
    if (pending) {
      restoreImageProject(pending).catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : t('تعذر استكمال المشروع', 'Failed to restore project'));
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const triggerDropHint = useCallback(() => {
    setDropHintActive(true);
    dropZoneRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => setDropHintActive(false), 3500);
  }, []);

  const stepZoom = (dir: -1 | 1) => {
    const current = zoomMode === 'fit' ? 1 : zoomMode;
    if (dir === 1) {
      const next = ZOOM_STEPS.find((z) => z > current + 0.01) ?? 2;
      setZoomMode(next);
    } else {
      const next = [...ZOOM_STEPS].reverse().find((z) => z < current - 0.01) ?? 0.25;
      setZoomMode(next);
    }
  };

  const { width: contentW, height: contentH } = getCanvasContentDimensions(state);
  const framePad = Math.max(0, state.frame.width);
  const shadowMargin = getFrameShadowMargin(state.frame);
  const canvasOriginOffset = framePad + shadowMargin;
  const totalCanvasW = contentW + canvasOriginOffset * 2;
  const totalCanvasH = contentH + canvasOriginOffset * 2;

  const textElements = useMemo(
    () => state.elements.filter((el): el is TextDesignElement => el.type === 'text'),
    [state.elements]
  );

  const selectedTextLayer = useMemo(() => {
    if (selectedIds.length !== 1) return null;
    return textElements.find((l) => l.id === selectedIds[0]) ?? null;
  }, [selectedIds, textElements]);

  const effectivePanMode = panMode || spacePanHeld;

  const tabs: Array<{ id: WorkbenchTab; labelAr: string; labelEn: string; icon: React.ReactNode }> = [
    { id: 'design', labelAr: 'التصميم والقوالب', labelEn: 'Design & Templates', icon: <LayoutTemplate className="h-4 w-4" /> },
    { id: 'layers', labelAr: 'العناصر والتحويل', labelEn: 'Transform & Layers', icon: <Layers className="h-4 w-4" /> },
    { id: 'resize', labelAr: 'تغيير الحجم', labelEn: 'Resize', icon: <Maximize2 className="h-4 w-4" /> },
    { id: 'crop', labelAr: 'قص', labelEn: 'Crop', icon: <Crop className="h-4 w-4" /> },
    { id: 'rotate', labelAr: 'تدوير وقلب', labelEn: 'Rotate', icon: <RotateCw className="h-4 w-4" /> },
    { id: 'adjust', labelAr: 'الألوان', labelEn: 'Adjust', icon: <SlidersHorizontal className="h-4 w-4" /> },
    { id: 'filters', labelAr: 'فلاتر', labelEn: 'Filters', icon: <Sparkles className="h-4 w-4" /> },
    { id: 'draw', labelAr: 'الرسم والطمس', labelEn: 'Draw & Blur', icon: <Paintbrush className="h-4 w-4" /> },
    { id: 'select', labelAr: 'التحديد والأقنعة', labelEn: 'Select & Mask', icon: <Lasso className="h-4 w-4" /> },
    { id: 'text', labelAr: 'نصوص وخطوط', labelEn: 'Text & Fonts', icon: <Type className="h-4 w-4" /> },
    { id: 'watermark', labelAr: 'علامة مائية', labelEn: 'Watermark', icon: <Stamp className="h-4 w-4" /> },
    { id: 'frame', labelAr: 'إطار', labelEn: 'Frame', icon: <Frame className="h-4 w-4" /> },
    { id: 'compress', labelAr: 'ضغط', labelEn: 'Compress', icon: <Minimize2 className="h-4 w-4" /> },
    { id: 'convert', labelAr: 'تحويل', labelEn: 'Convert', icon: <ArrowLeftRight className="h-4 w-4" /> },
  ];

  const renderStickerMiniIcon = (kind: StickerKind) => {
    switch (kind) {
      case 'badge-sale':
        return <Tag className="h-4 w-4" />;
      case 'badge-new':
        return <Sparkles className="h-4 w-4" />;
      case 'verified-check':
        return <BadgeCheck className="h-4 w-4" />;
      case 'sparkle-burst':
        return <Sparkles className="h-4 w-4" />;
      case 'heart':
        return <Heart className="h-4 w-4" />;
      case 'crown':
        return <Crown className="h-4 w-4" />;
      case 'megaphone':
        return <Megaphone className="h-4 w-4" />;
      case 'price-tag':
        return <Award className="h-4 w-4" />;
    }
  };

  const filteredFonts = useMemo(
    () => searchDesignFonts(fontSearch, fontCategory),
    [fontSearch, fontCategory]
  );

  const filteredTemplates = useMemo(
    () =>
      templateCategory === 'all'
        ? DESIGN_TEMPLATES
        : DESIGN_TEMPLATES.filter((tpl) => tpl.category === templateCategory),
    [templateCategory]
  );

  const savingsPct =
    originalBytes > 0 && estimatedBytes > 0
      ? Math.round(((originalBytes - estimatedBytes) / originalBytes) * 100)
      : null;

  const rulerStep = contentW > 2000 ? 400 : contentW > 900 ? 200 : 100;
  const horizontalTicks = useMemo(() => {
    const arr: number[] = [];
    for (let x = 0; x <= contentW; x += rulerStep) arr.push(x);
    return arr;
  }, [contentW, rulerStep]);
  const verticalTicks = useMemo(() => {
    const arr: number[] = [];
    for (let y = 0; y <= contentH; y += rulerStep) arr.push(y);
    return arr;
  }, [contentH, rulerStep]);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        const file = e.dataTransfer.files?.[0];
        if (file) loadFromFile(file);
      }}
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      {/* Top Workbench Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <UploadSourceMenu
            onFilesSelected={(files) => {
              if (files[0]) loadFromFile(files[0]);
            }}
            onTriggerDropHint={triggerDropHint}
            onError={(msg) => setErrorMsg(msg)}
          />

          <ProjectSaveOpenBar
            workbench="image-editor"
            defaultProjectName={sourceName || 'image-solutions-project'}
            canSave={Boolean(sourceEl)}
            onBuildProject={buildImageProject}
            onRestoreProject={restoreImageProject}
            onError={(msg) => setErrorMsg(msg)}
          />

          {sourceEl && (
            <>
              <button
                type="button"
                disabled={!canUndo}
                onClick={undo}
                title={t('تراجع (Ctrl+Z)', 'Undo (Ctrl+Z)')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40"
              >
                <Undo2 className="h-4 w-4" />
                {t('تراجع', 'Undo')}
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={redo}
                title={t('إعادة (Ctrl+Shift+Z)', 'Redo')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40"
              >
                <Redo2 className="h-4 w-4" />
                {t('إعادة', 'Redo')}
              </button>
              <button
                type="button"
                onClick={() => setShowOriginal((v) => !v)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                  showOriginal
                    ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                }`}
              >
                <Eye className="h-4 w-4" />
                {showOriginal ? t('إغلاق المقارنة', 'Close Compare') : t('مقارنة الأصل', 'Before / After')}
              </button>
            </>
          )}
        </div>

        {sourceEl && (
          <div className="flex flex-wrap items-center gap-2">
            {/* Independent Select vs Canvas Pan Toggle */}
            <div className="inline-flex overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)]">
              <button
                type="button"
                onClick={() => setPanMode(false)}
                title={t('تحديد وتحريك العناصر', 'Select & Transform Elements')}
                className={`inline-flex min-h-[38px] items-center gap-1 px-2.5 text-xs font-semibold ${
                  !effectivePanMode
                    ? 'bg-[var(--btn-primary)] text-white'
                    : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <MousePointer2 className="h-3.5 w-3.5" />
                {t('تحرير', 'Select')}
              </button>
              <button
                type="button"
                onClick={() => setPanMode(true)}
                title={t('تحريك مساحة العمل (أو استمر بالضغط على Space)', 'Canvas Pan (or hold Space)')}
                className={`inline-flex min-h-[38px] items-center gap-1 border-s border-[var(--border-subtle)] px-2.5 text-xs font-semibold ${
                  effectivePanMode
                    ? 'bg-[var(--btn-primary)] text-white'
                    : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <Hand className="h-3.5 w-3.5" />
                {t('تحريك العرض', 'Pan')}
              </button>
            </div>

            {/* Snap, Grid, Rulers */}
            <button
              type="button"
              onClick={() => setSnapEnabled((v) => !v)}
              title={t('التقاط ومحاذاة تلقائية', 'Smart Snap & Guides')}
              className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold ${
                snapEnabled
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
              }`}
            >
              <Magnet className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('التقاط', 'Snap')}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              title={t('إظهار/إخفاء الشبكة', 'Toggle Grid')}
              className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold ${
                showGrid
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowRulers((v) => !v)}
              title={t('إظهار/إخفاء المساطر', 'Toggle Rulers')}
              className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold ${
                showRulers
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
              }`}
            >
              <Ruler className="h-3.5 w-3.5" />
            </button>

            {/* Independent Zoom Controls */}
            <div className="inline-flex items-center overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)]">
              <button
                type="button"
                onClick={() => stepZoom(-1)}
                aria-label={t('تصغير العرض', 'Zoom out')}
                className="min-h-[38px] px-2 text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <select
                aria-label={t('مستوى التكبير', 'Zoom level')}
                value={String(zoomMode)}
                onChange={(e) => {
                  const v = e.target.value;
                  setZoomMode(v === 'fit' ? 'fit' : Number(v));
                }}
                className="min-h-[38px] border-x border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 text-xs font-mono-tabular text-[var(--text-primary)]"
              >
                <option value="fit">{t('ملاءمة', 'Fit')}</option>
                <option value="0.25">25%</option>
                <option value="0.5">50%</option>
                <option value="0.75">75%</option>
                <option value="1">100%</option>
                <option value="1.5">150%</option>
                <option value="2">200%</option>
              </select>
              <button
                type="button"
                onClick={() => stepZoom(1)}
                aria-label={t('تكبير العرض', 'Zoom in')}
                className="min-h-[38px] px-2 text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>

            {(panOffset.x !== 0 || panOffset.y !== 0) && (
              <button
                type="button"
                onClick={() => setPanOffset({ x: 0, y: 0 })}
                className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs font-semibold text-[var(--accent-text)] hover:bg-[var(--bg-elevated)]"
              >
                {t('توسيط', 'Reset Pan')}
              </button>
            )}

            <button
              type="button"
              onClick={() => setExportModalOpen(true)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg brand-gradient px-5 py-2 text-sm font-bold text-white hover:opacity-90 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              {t('تنزيل النتيجة', 'Download Result')}
            </button>
          </div>
        )}
      </div>

      {/* Tool Tabs Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2.5">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? 'bg-[var(--btn-primary)] text-white'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
            }`}
          >
            {tab.icon}
            {t(tab.labelAr, tab.labelEn)}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="mx-4 mt-4 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400">
          {errorMsg}
        </div>
      )}

      {projectNotice && (
        <div className="mx-4 mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-300">
          {projectNotice}
        </div>
      )}

      {dropHintActive && (
        <div className="mx-4 mt-4 rounded-lg border border-[var(--btn-primary)] bg-[var(--purple-panel)]/35 p-3 text-sm font-medium text-[var(--text-primary)]">
          {t(
            'اسحب ملف الصورة من جهازك وأفلته مباشرة فوق هذه المساحة لفتحه فورًا.',
            'Drag an image file from your device and drop it directly onto this workspace to open it.'
          )}
        </div>
      )}

      {/* Main Split: Canvas + Controls */}
      {!sourceEl ? (
        <div
          ref={dropZoneRef}
          className={`m-4 md:m-6 flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-14 text-center transition-colors ${
            isDraggingFile || dropHintActive
              ? 'border-[var(--btn-highlight)] bg-[var(--purple-panel)]/30'
              : 'border-[var(--border-subtle)] bg-[var(--bg-page)]'
          }`}
        >
          <Upload className="h-10 w-10 text-[var(--accent-text)]" />
          <h3 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
            {t('ارفع صورة لبدء العمل الفوري', 'Upload an image to start editing')}
          </h3>
          <p className="mt-2 max-w-lg text-sm text-[var(--text-secondary)]">
            {t(
              'اختر صورة من جهازك أو من القائمة المنسدلة (السحب والإفلات، الحافظة، الكاميرا، أو رابط مباشر). المعالجة محلية 100%.',
              'Select an image from your device or via the source menu (Drag & Drop, Clipboard, Camera, or Direct URL).'
            )}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <UploadSourceMenu
              size="lg"
              onFilesSelected={(files) => {
                if (files[0]) loadFromFile(files[0]);
              }}
              onTriggerDropHint={triggerDropHint}
              onError={(msg) => setErrorMsg(msg)}
            />
          </div>

          <div className="mt-8 w-full max-w-3xl border-t border-[var(--border-subtle)] pt-5">
            <p className="mb-3 text-xs font-medium text-[var(--text-secondary)]">
              {t('أو جرّب فورًا بإحدى العينات الجاهزة:', 'Or test immediately with a sample image:')}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              {SAMPLE_IMAGES.map((sample) => (
                <button
                  key={sample.src}
                  type="button"
                  onClick={() => loadFromUrl(sample.src, sample.labelEn)}
                  className="inline-flex items-center gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <img
                    src={sample.src}
                    alt={t(sample.labelAr, sample.labelEn)}
                    referrerPolicy="no-referrer"
                    className="h-8 w-10 rounded object-cover"
                  />
                  <span>{t(sample.labelAr, sample.labelEn)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8 w-full max-w-4xl border-t border-[var(--border-subtle)] pt-6">
            <p className="mb-3 text-xs font-semibold text-[var(--accent-text)]">
              {t(
                'أو ابدأ استوديو التصميم من لوحة فارغة أو قالب جاهز بدون رفع صورة:',
                'Or start the Design Studio with a blank canvas or ready template:'
              )}
            </p>
            <div className="mb-4 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => startBlankDesign(1080, 1080)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--btn-primary)] bg-[var(--purple-panel)]/40 px-3.5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--purple-panel)]"
              >
                <LayoutTemplate className="h-4 w-4 text-[var(--accent-text)]" />
                {t('مساحة تصميم فارغة 1:1 (1080×1080)', 'Blank Square 1080×1080')}
              </button>
              <button
                type="button"
                onClick={() => startBlankDesign(1080, 1920)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                {t('ستوري فارغة 9:16 (1080×1920)', 'Blank Story 1080×1920')}
              </button>
              <button
                type="button"
                onClick={() => startBlankDesign(1280, 720)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                {t('غلاف يوتيوب 16:9 (1280×720)', 'Blank 16:9 1280×720')}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 text-start sm:grid-cols-2 lg:grid-cols-3">
              {DESIGN_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => startBlankDesign(tpl.width, tpl.height, tpl)}
                  className="group flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-start transition-colors hover:border-[var(--btn-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <div
                    className="h-12 w-12 shrink-0 rounded-lg border border-white/15"
                    style={{
                      background:
                        tpl.background.mode === 'linear-gradient'
                          ? `linear-gradient(${tpl.background.gradientAngle}deg, ${tpl.background.gradientStart}, ${tpl.background.gradientEnd})`
                          : tpl.background.color,
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-text)]">
                      {t(tpl.nameAr, tpl.nameEn)}
                    </div>
                    <div className="truncate text-[11px] text-[var(--text-secondary)]">
                      {t(tpl.subtitleAr, tpl.subtitleEn)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:items-start">
          {/* Canvas Viewport */}
          <div className="flex flex-col justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-card-contrast)] p-4 lg:sticky lg:top-[72px] lg:col-span-8 lg:self-start lg:border-b-0 lg:border-e">
            <div
              onWheel={(e) => {
                if (e.ctrlKey || e.metaKey) {
                  e.preventDefault();
                  stepZoom(e.deltaY < 0 ? 1 : -1);
                }
              }}
              onPointerDown={(e) => {
                if (effectivePanMode || e.button === 1) {
                  e.preventDefault();
                  panDragRef.current = {
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: panOffset.x,
                    origY: panOffset.y,
                  };
                  return;
                }
                if (e.target === e.currentTarget) {
                  setSelectedIds([]);
                }
              }}
              className={`relative flex min-h-[420px] flex-1 items-center justify-center overflow-auto p-6 ${
                effectivePanMode ? 'cursor-grab active:cursor-grabbing' : ''
              }`}
            >
              <div
                style={{
                  transform: `translate(${panOffset.x}px, ${panOffset.y}px)`,
                }}
                className="relative inline-block"
              >
                {/* Top Pixel Ruler */}
                {showRulers && (
                  <div
                    dir="ltr"
                    className="pointer-events-none relative mb-1 h-5 w-full overflow-hidden rounded-t border border-[var(--border-subtle)] bg-[var(--bg-surface)] font-mono-tabular text-[9px] text-[var(--text-secondary)]"
                  >
                    {horizontalTicks.map((tick) => (
                      <span
                        key={tick}
                        style={{ left: `${((canvasOriginOffset + tick) / Math.max(1, totalCanvasW)) * 100}%` }}
                        className="absolute top-0 bottom-0 border-s border-[var(--border-subtle)] ps-0.5 leading-5"
                      >
                        {tick}
                      </span>
                    ))}
                  </div>
                )}

                <div className="relative flex items-stretch">
                  {/* Left Pixel Ruler */}
                  {showRulers && (
                    <div
                      dir="ltr"
                      className="pointer-events-none relative me-1 w-7 shrink-0 overflow-hidden rounded-s border border-[var(--border-subtle)] bg-[var(--bg-surface)] font-mono-tabular text-[9px] text-[var(--text-secondary)]"
                    >
                      {verticalTicks.map((tick) => (
                        <span
                          key={tick}
                          style={{ top: `${((canvasOriginOffset + tick) / Math.max(1, totalCanvasH)) * 100}%` }}
                          className="absolute left-0 right-0 border-t border-[var(--border-subtle)] px-0.5 pt-0.5"
                        >
                          {tick}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Stage containing Canvas + Unified Transform / Crop Overlay */}
                  <div
                    ref={overlayStageRef}
                    dir="ltr"
                    className="relative inline-block select-none"
                    style={{
                      maxWidth: zoomMode === 'fit' ? '100%' : undefined,
                    }}
                  >
                    <canvas
                      ref={previewCanvasRef}
                      className="block rounded shadow-sm"
                      style={
                        zoomMode === 'fit'
                          ? { maxWidth: '100%', maxHeight: '520px', width: 'auto', height: 'auto' }
                          : {
                              width: `${Math.round(totalCanvasW * zoomMode)}px`,
                              height: 'auto',
                            }
                      }
                    />

                    {showOriginal && (
                      <>
                        <canvas
                          ref={originalCanvasRef}
                          className="pointer-events-none absolute inset-0 block h-full w-full rounded"
                          style={{
                            clipPath: `inset(0 ${100 - compareSplit}% 0 0)`,
                          }}
                        />
                        {!effectivePanMode && (
                          <CompareDividerOverlay
                            containerRef={overlayStageRef}
                            percent={compareSplit}
                            onChange={setCompareSplit}
                            originalLabel={t('الأصل', 'Original')}
                            editedLabel={t('التعديل', 'Edited')}
                          />
                        )}
                      </>
                    )}

                    <TransformOverlay
                      stageRef={overlayStageRef}
                      canvasWidth={totalCanvasW}
                      canvasHeight={totalCanvasH}
                      framePad={canvasOriginOffset}
                      contentWidth={contentW}
                      contentHeight={contentH}
                      elements={state.elements}
                      selectedIds={selectedIds}
                      isCropMode={activeTab === 'crop'}
                      isPanMode={effectivePanMode}
                      suspendTransform={activeTab === 'draw' || activeTab === 'select'}
                      showOriginal={showOriginal}
                      cropRect={cropRect}
                      cropRatio={cropRatio}
                      cropSourceAspect={originalDims.w > 0 && originalDims.h > 0 ? originalDims.w / originalDims.h : 1}
                      snapEnabled={snapEnabled}
                      showGrid={showGrid}
                      scaleFromCenter={scaleFromCenter}
                      onCropChange={setCropRect}
                      onSelectIds={setSelectedIds}
                      onInteractionStart={() => pushPastSnapshot(stateRef.current)}
                      onUpdateElements={(updater) =>
                        setLive((prev) => ({ ...prev, elements: updater(prev.elements) }))
                      }
                    />

                    <DrawAndSelectOverlay
                      stageRef={overlayStageRef}
                      canvasWidth={totalCanvasW}
                      canvasHeight={totalCanvasH}
                      framePad={canvasOriginOffset}
                      contentWidth={contentW}
                      contentHeight={contentH}
                      mode={activeTab === 'draw' ? 'draw' : activeTab === 'select' ? 'select' : 'off'}
                      isPanMode={effectivePanMode}
                      showOriginal={showOriginal}
                      paintTool={paintTool}
                      brushSize={brushSize}
                      brushColor={brushColor}
                      brushOpacity={brushOpacity}
                      blurStrength={blurStrength}
                      selectionTool={selectionTool}
                      selectionBrushRadius={selectionBrushRadius}
                      activeSelection={activeSelection}
                      onCommitStroke={(stroke) =>
                        commit((prev) => ({
                          ...prev,
                          paintStrokes: [...prev.paintStrokes, stroke],
                        }))
                      }
                      onSelectionChange={(region) => setActiveSelection(region)}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Metrics & Undo/Redo Controls Bar */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-secondary)]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-tabular">
                <span>
                  {t('الأصل:', 'Original:')} {originalDims.w}×{originalDims.h} px
                  {originalBytes > 0 ? ` · ${formatBytes(originalBytes)}` : ''}
                </span>
                <span>
                  {t('الناتج:', 'Output:')} {contentW}×{contentH} px ·{' '}
                  {state.exportFormat.replace('image/', '').toUpperCase()}
                  {estimatedBytes > 0 ? ` · ~${formatBytes(estimatedBytes)}` : ''}
                  {savingsPct !== null && savingsPct > 0 ? ` (-${savingsPct}%)` : ''}
                </span>
              </div>
              <HistoryControls
                canUndo={canUndo}
                canRedo={canRedo}
                onUndo={undo}
                onRedo={redo}
                compact
              />
            </div>
          </div>

          {/* Properties Inspector */}
          <div className="space-y-5 p-4 md:p-5 lg:col-span-4">
            {activeTab === 'design' && (
              <div className="space-y-5">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
                    <LayoutTemplate className="h-4 w-4 text-[var(--accent-text)]" />
                    {t('استوديو التصميم والقوالب', 'Design & Template Studio')}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {t(
                      'خصّص الخلفيات والتدرجات، أضف الملصقات المتجهة، أو طبّق قالبًا ومقاسًا جاهزًا فورًا.',
                      'Customize backgrounds and gradients, add vector stickers, or apply social templates.'
                    )}
                  </p>
                </div>

                {/* Vector Stickers Gallery */}
                <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    {t('الملصقات المتجهة (Vector Stickers)', 'Vector Stickers')}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {STICKER_PRESETS.map((preset) => (
                      <button
                        key={preset.kind}
                        type="button"
                        onClick={() => handleAddSticker(preset)}
                        className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <span
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded"
                          style={{ backgroundColor: preset.defaultPrimary, color: preset.defaultAccent }}
                        >
                          {renderStickerMiniIcon(preset.kind)}
                        </span>
                        <span className="truncate">{t(preset.nameAr, preset.nameEn)}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Canvas Background & Gradient Studio */}
                <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                    <Palette className="h-4 w-4 text-[var(--accent-text)]" />
                    {t('خلفية اللوحة والتدرجات', 'Canvas Background & Gradients')}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { mode: 'transparent', ar: 'شفاف', en: 'Transparent' },
                        { mode: 'solid', ar: 'لون موحد', en: 'Solid Color' },
                        { mode: 'linear-gradient', ar: 'تدرج خطي', en: 'Linear' },
                        { mode: 'radial-gradient', ar: 'تدرج دائري', en: 'Radial' },
                      ] as Array<{ mode: BackgroundMode; ar: string; en: string }>
                    ).map((m) => (
                      <button
                        key={m.mode}
                        type="button"
                        onClick={() =>
                          commit((prev) => ({
                            ...prev,
                            background: { ...prev.background, mode: m.mode },
                          }))
                        }
                        className={`min-h-[34px] rounded-lg border px-2 text-xs font-semibold ${
                          state.background.mode === m.mode
                            ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                        }`}
                      >
                        {t(m.ar, m.en)}
                      </button>
                    ))}
                  </div>

                  {state.background.mode === 'solid' && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-secondary)]">
                        {t('لون الخلفية', 'Background Color')}
                      </span>
                      <input
                        type="color"
                        value={state.background.color}
                        onChange={(e) =>
                          commit((prev) => ({
                            ...prev,
                            background: { ...prev.background, color: e.target.value },
                          }))
                        }
                      />
                    </div>
                  )}

                  {(state.background.mode === 'linear-gradient' ||
                    state.background.mode === 'radial-gradient') && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <label className="flex items-center gap-1.5">
                          <span>{t('بداية التدرج', 'Start')}</span>
                          <input
                            type="color"
                            value={state.background.gradientStart}
                            onChange={(e) =>
                              commit((prev) => ({
                                ...prev,
                                background: { ...prev.background, gradientStart: e.target.value },
                              }))
                            }
                          />
                        </label>
                        <label className="flex items-center gap-1.5">
                          <span>{t('نهاية التدرج', 'End')}</span>
                          <input
                            type="color"
                            value={state.background.gradientEnd}
                            onChange={(e) =>
                              commit((prev) => ({
                                ...prev,
                                background: { ...prev.background, gradientEnd: e.target.value },
                              }))
                            }
                          />
                        </label>
                      </div>

                      {state.background.mode === 'linear-gradient' && (
                        <div>
                          <div className="mb-1 flex justify-between text-xs">
                            <span>{t('زاوية التدرج', 'Gradient Angle')}</span>
                            <span className="font-mono-tabular text-[var(--accent-text)]">
                              {state.background.gradientAngle}°
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={360}
                            value={state.background.gradientAngle}
                            onChange={(e) =>
                              commit((prev) => ({
                                ...prev,
                                background: {
                                  ...prev.background,
                                  gradientAngle: Number(e.target.value),
                                },
                              }))
                            }
                            className="w-full accent-[#C209C1]"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {BACKGROUND_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        title={t(preset.nameAr, preset.nameEn)}
                        onClick={() =>
                          commit((prev) => ({
                            ...prev,
                            background: { ...preset.config },
                          }))
                        }
                        className="flex flex-col items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-[10px] font-semibold text-[var(--text-secondary)] hover:border-[var(--btn-primary)] hover:text-[var(--text-primary)]"
                      >
                        <span
                          className="block h-5 w-full rounded"
                          style={{
                            background:
                              preset.config.mode === 'transparent'
                                ? 'repeating-conic-gradient(#71717A 0% 25%, #27272A 0% 50%) 50% / 10px 10px'
                                : preset.config.mode === 'linear-gradient'
                                  ? `linear-gradient(${preset.config.gradientAngle}deg, ${preset.config.gradientStart}, ${preset.config.gradientEnd})`
                                  : preset.config.mode === 'radial-gradient'
                                    ? `radial-gradient(circle, ${preset.config.gradientStart}, ${preset.config.gradientEnd})`
                                    : preset.config.color,
                          }}
                        />
                        <span className="w-full truncate text-center">
                          {t(preset.nameAr, preset.nameEn)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Social Canvas Presets */}
                <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    {t('مقاسات المنصات والسوشيال', 'Social Canvas Sizes')}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SOCIAL_CANVAS_PRESETS.map((sz) => (
                      <button
                        key={sz.id}
                        type="button"
                        onClick={() =>
                          commit((prev) => ({
                            ...prev,
                            targetWidth: sz.width,
                            targetHeight: sz.height,
                            rotate90: 0,
                            elements: prev.elements.map((el) =>
                              el.id === 'base-image'
                                ? { ...el, x: 0, y: 0, width: sz.width, height: sz.height }
                                : el
                            ),
                          }))
                        }
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 text-start hover:border-[var(--btn-primary)]"
                      >
                        <div className="truncate text-[11px] font-semibold text-[var(--text-primary)]">
                          {t(sz.nameAr, sz.nameEn)}
                        </div>
                        <div className="font-mono-tabular text-[10px] text-[var(--accent-text)]">
                          {sz.width}×{sz.height}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Ready-Made Templates Gallery */}
                <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    {t('القوالب الاحترافية الجاهزة', 'Ready-to-Use Templates')}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { id: 'all', ar: 'الكل', en: 'All' },
                        { id: 'promo', ar: 'عروض', en: 'Promo' },
                        { id: 'youtube', ar: 'يوتيوب', en: 'YouTube' },
                        { id: 'social', ar: 'سوشيال', en: 'Social' },
                        { id: 'quote', ar: 'اقتباس', en: 'Quote' },
                      ] as Array<{ id: 'all' | TemplateCategory; ar: string; en: string }>
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setTemplateCategory(cat.id)}
                        className={`rounded px-2 py-1 text-[11px] font-semibold ${
                          templateCategory === cat.id
                            ? 'bg-[var(--btn-primary)] text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {t(cat.ar, cat.en)}
                      </button>
                    ))}
                  </div>

                  <div className="max-h-[260px] space-y-2 overflow-y-auto pe-1">
                    {filteredTemplates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyDesignTemplate(tpl)}
                        className="flex w-full items-center gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-start hover:border-[var(--btn-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <span
                          className="h-10 w-10 shrink-0 rounded border border-white/15"
                          style={{
                            background:
                              tpl.background.mode === 'linear-gradient'
                                ? `linear-gradient(${tpl.background.gradientAngle}deg, ${tpl.background.gradientStart}, ${tpl.background.gradientEnd})`
                                : tpl.background.color,
                          }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold text-[var(--text-primary)]">
                            {t(tpl.nameAr, tpl.nameEn)}
                          </div>
                          <div className="truncate text-[10px] text-[var(--text-secondary)]">
                            {t(tpl.subtitleAr, tpl.subtitleEn)}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'layers' && (
              <TransformInspector
                elements={state.elements}
                selectedIds={selectedIds}
                canvasWidth={contentW}
                canvasHeight={contentH}
                scaleFromCenter={scaleFromCenter}
                onToggleScaleFromCenter={() => setScaleFromCenter((v) => !v)}
                onSelectIds={setSelectedIds}
                onCommitElements={(updater) => commit((prev) => ({ ...prev, elements: updater(prev.elements) }))}
                onAddText={() => handleAddTextLayer()}
                onAddShape={handleAddShape}
                onAddOverlayFiles={handleAddOverlayFiles}
                onDuplicateSelected={duplicateSelected}
                onDeleteSelected={deleteSelected}
                onError={(msg) => setErrorMsg(msg)}
              />
            )}

            {activeTab === 'resize' && (
              <div className="space-y-4">
                <h3 className="text-base font-bold text-[var(--text-primary)]">{t('أبعاد الصورة', 'Image Dimensions')}</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                      {t('العرض (px)', 'Width (px)')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12000}
                      value={state.targetWidth}
                      onChange={(e) => {
                        const next = computeAspectDimensions(
                          originalDims.w,
                          originalDims.h,
                          'width',
                          Number(e.target.value),
                          state.lockAspect,
                          state.targetWidth,
                          state.targetHeight
                        );
                        commit((prev) => ({
                          ...prev,
                          targetWidth: next.width,
                          targetHeight: next.height,
                          elements: prev.elements.map((el) =>
                            el.id === 'base-image' ? { ...el, width: next.width, height: next.height } : el
                          ),
                        }));
                      }}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm font-mono-tabular text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                      {t('الارتفاع (px)', 'Height (px)')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12000}
                      value={state.targetHeight}
                      onChange={(e) => {
                        const next = computeAspectDimensions(
                          originalDims.w,
                          originalDims.h,
                          'height',
                          Number(e.target.value),
                          state.lockAspect,
                          state.targetWidth,
                          state.targetHeight
                        );
                        commit((prev) => ({
                          ...prev,
                          targetWidth: next.width,
                          targetHeight: next.height,
                          elements: prev.elements.map((el) =>
                            el.id === 'base-image' ? { ...el, width: next.width, height: next.height } : el
                          ),
                        }));
                      }}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm font-mono-tabular text-[var(--text-primary)]"
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={state.lockAspect}
                    onChange={(e) => commit((prev) => ({ ...prev, lockAspect: e.target.checked }))}
                    className="h-4 w-4 accent-[#C209C1]"
                  />
                  {t('قفل نسبة العرض إلى الارتفاع', 'Lock aspect ratio')}
                </label>

                <div>
                  <span className="mb-2 block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('تحجيم بالنسبة المئوية', 'Scale by Percentage')}
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {[0.25, 0.5, 0.75, 1].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => {
                          const nw = Math.max(1, Math.round(originalDims.w * pct));
                          const nh = Math.max(1, Math.round(originalDims.h * pct));
                          commit((prev) => ({
                            ...prev,
                            targetWidth: nw,
                            targetHeight: nh,
                            elements: prev.elements.map((el) =>
                              el.id === 'base-image' ? { ...el, width: nw, height: nh } : el
                            ),
                          }));
                        }}
                        className="min-h-[38px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono-tabular font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        {Math.round(pct * 100)}%
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-2 block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('مقاسات جاهزة', 'Quick Presets')}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: '1080×1080', w: 1080, h: 1080 },
                      { label: '1920×1080', w: 1920, h: 1080 },
                      { label: '1280×720', w: 1280, h: 720 },
                      { label: '1080×1920', w: 1080, h: 1920 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          commit((prev) => ({
                            ...prev,
                            lockAspect: false,
                            targetWidth: preset.w,
                            targetHeight: preset.h,
                            elements: prev.elements.map((el) =>
                              el.id === 'base-image' ? { ...el, width: preset.w, height: preset.h } : el
                            ),
                          }))
                        }
                        className="min-h-[38px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 text-xs font-mono-tabular text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'crop' && (
              <div className="space-y-4">
                <h3 className="text-base font-bold text-[var(--text-primary)]">{t('إعدادات القص', 'Crop Controls')}</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {t(
                    'اسحب المقابض الثمانية فوق الصورة لتحديد الجزء المطلوب ثم اضغط تطبيق القص.',
                    'Drag the 8 handles directly over the image preview, then click Apply Crop.'
                  )}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: t('حر', 'Free'), val: null },
                    { label: '1:1', val: 1 },
                    { label: '4:3', val: 4 / 3 },
                    { label: '16:9', val: 16 / 9 },
                    { label: '9:16', val: 9 / 16 },
                  ].map((r) => (
                    <button
                      key={r.label}
                      type="button"
                      onClick={() => applyAspectPreset(r.val)}
                      className={`min-h-[38px] rounded-md text-xs font-semibold ${
                        cropRatio === r.val
                          ? 'bg-[var(--btn-primary)] text-white'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>

                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-xs font-mono-tabular text-[var(--text-secondary)]">
                  {t('المساحة المحددة:', 'Selection:')}{' '}
                  {Math.round(cropRect.width * originalDims.w)} × {Math.round(cropRect.height * originalDims.h)} px
                </div>

                <button
                  type="button"
                  onClick={applyCrop}
                  className="min-h-[42px] w-full rounded-lg brand-gradient px-4 py-2 text-sm font-bold text-white hover:opacity-90"
                >
                  {t('تطبيق القص', 'Apply Crop')}
                </button>
              </div>
            )}

            {activeTab === 'rotate' && (
              <div className="space-y-4">
                <h3 className="text-base font-bold text-[var(--text-primary)]">{t('التدوير والقلب', 'Rotate & Flip')}</h3>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      commit((prev) => {
                        const nextRot = ((prev.rotate90 + 270) % 360) as 0 | 90 | 180 | 270;
                        const isQ = nextRot === 90 || nextRot === 270;
                        const cw = isQ ? prev.targetHeight : prev.targetWidth;
                        const ch = isQ ? prev.targetWidth : prev.targetHeight;
                        return {
                          ...prev,
                          rotate90: nextRot,
                          elements: prev.elements.map((el) =>
                            el.id === 'base-image' ? { ...el, width: cw, height: ch } : el
                          ),
                        };
                      })
                    }
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    {t('90° يسار', '90° Left')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      commit((prev) => {
                        const nextRot = ((prev.rotate90 + 90) % 360) as 0 | 90 | 180 | 270;
                        const isQ = nextRot === 90 || nextRot === 270;
                        const cw = isQ ? prev.targetHeight : prev.targetWidth;
                        const ch = isQ ? prev.targetWidth : prev.targetHeight;
                        return {
                          ...prev,
                          rotate90: nextRot,
                          elements: prev.elements.map((el) =>
                            el.id === 'base-image' ? { ...el, width: cw, height: ch } : el
                          ),
                        };
                      })
                    }
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <RotateCw className="h-4 w-4" />
                    {t('90° يمين', '90° Right')}
                  </button>
                  <button
                    type="button"
                    onClick={() => commit((prev) => ({ ...prev, flipH: !prev.flipH }))}
                    className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border text-xs font-semibold ${
                      state.flipH
                        ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                    }`}
                  >
                    <FlipHorizontal className="h-4 w-4" />
                    {t('قلب أفقي', 'Flip H')}
                  </button>
                  <button
                    type="button"
                    onClick={() => commit((prev) => ({ ...prev, flipV: !prev.flipV }))}
                    className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border text-xs font-semibold ${
                      state.flipV
                        ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                    }`}
                  >
                    <FlipVertical className="h-4 w-4" />
                    {t('قلب رأسي', 'Flip V')}
                  </button>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-semibold text-[var(--text-primary)]">{t('زاوية دقيقة', 'Fine Angle')}</span>
                    <span className="font-mono-tabular text-[var(--accent-text)]">{state.fineAngle}°</span>
                  </div>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    step={1}
                    value={state.fineAngle}
                    onChange={(e) => commit((prev) => ({ ...prev, fineAngle: Number(e.target.value) }))}
                    className="w-full accent-[#C209C1]"
                  />
                </div>
              </div>
            )}

            {activeTab === 'adjust' && (
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[var(--text-primary)]">{t('الإضاءة والألوان والحدة', 'Color, Tone & Sharpness')}</h3>
                  <button
                    type="button"
                    onClick={() =>
                      commit((prev) => ({
                        ...prev,
                        brightness: 0,
                        contrast: 0,
                        saturation: 0,
                        exposure: 0,
                        highlights: 0,
                        shadows: 0,
                        temperature: 0,
                        tint: 0,
                        vibrance: 0,
                        grayscale: 0,
                        blur: 0,
                        sharpen: 0,
                        denoise: 0,
                      }))
                    }
                    className="text-xs font-semibold text-[var(--accent-text)] hover:underline"
                  >
                    {t('تصفير الكل', 'Reset All')}
                  </button>
                </div>

                {/* Auto Color Correction */}
                <button
                  type="button"
                  onClick={() => {
                    if (!sourceEl) return;
                    const auto = sampleAutoColorFromSource(sourceEl);
                    commit((prev) => ({
                      ...prev,
                      brightness: auto.brightness,
                      contrast: auto.contrast,
                      saturation: auto.saturation,
                      temperature: auto.temperature,
                      tint: auto.tint,
                      exposure: auto.exposure,
                      shadows: auto.shadows,
                      highlights: auto.highlights,
                    }));
                  }}
                  className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg brand-gradient px-3 text-xs font-bold text-white hover:opacity-90"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {t('تصحيح وتوازن تلقائي للألوان', 'Auto Color & Exposure Balance')}
                </button>

                <div className="max-h-[420px] space-y-3 overflow-y-auto pe-1">
                  <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                    {t('الإضاءة والتعريض', 'Light & Exposure')}
                  </div>
                  {(
                    [
                      { key: 'exposure', labelAr: 'التعريض الضوئي', labelEn: 'Exposure', min: -80, max: 80 },
                      { key: 'brightness', labelAr: 'السطوع', labelEn: 'Brightness', min: -80, max: 80 },
                      { key: 'contrast', labelAr: 'التباين', labelEn: 'Contrast', min: -80, max: 80 },
                      { key: 'highlights', labelAr: 'الإضاءات العالية', labelEn: 'Highlights', min: -100, max: 100 },
                      { key: 'shadows', labelAr: 'الظلال', labelEn: 'Shadows', min: -100, max: 100 },
                    ] as const
                  ).map((slider) => (
                    <div key={slider.key}>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="font-medium text-[var(--text-primary)]">{t(slider.labelAr, slider.labelEn)}</span>
                        <span className="font-mono-tabular text-[var(--accent-text)]">{state[slider.key]}</span>
                      </div>
                      <input
                        type="range"
                        min={slider.min}
                        max={slider.max}
                        value={state[slider.key]}
                        onChange={(e) => commit((prev) => ({ ...prev, [slider.key]: Number(e.target.value) }))}
                        className="w-full accent-[#C209C1]"
                      />
                    </div>
                  ))}

                  <div className="border-t border-[var(--border-subtle)] pt-2.5 text-[11px] font-bold text-[var(--text-secondary)]">
                    {t('توازن الألوان والتشبع', 'Color Balance & Saturation')}
                  </div>
                  {(
                    [
                      { key: 'saturation', labelAr: 'التشبع', labelEn: 'Saturation', min: -100, max: 100 },
                      { key: 'vibrance', labelAr: 'حيوية الألوان الذكية', labelEn: 'Vibrance', min: -100, max: 100 },
                      { key: 'temperature', labelAr: 'حرارة اللون (دافئ/بارد)', labelEn: 'Temperature', min: -100, max: 100 },
                      { key: 'tint', labelAr: 'الصبغة (أخضر/أرجواني)', labelEn: 'Tint', min: -100, max: 100 },
                      { key: 'grayscale', labelAr: 'درجات الرمادي', labelEn: 'Grayscale', min: 0, max: 100 },
                    ] as const
                  ).map((slider) => (
                    <div key={slider.key}>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="font-medium text-[var(--text-primary)]">{t(slider.labelAr, slider.labelEn)}</span>
                        <span className="font-mono-tabular text-[var(--accent-text)]">{state[slider.key]}</span>
                      </div>
                      <input
                        type="range"
                        min={slider.min}
                        max={slider.max}
                        value={state[slider.key]}
                        onChange={(e) => commit((prev) => ({ ...prev, [slider.key]: Number(e.target.value) }))}
                        className="w-full accent-[#C209C1]"
                      />
                    </div>
                  ))}

                  <div className="border-t border-[var(--border-subtle)] pt-2.5 text-[11px] font-bold text-[var(--text-secondary)]">
                    {t('الحدة وتقليل التشويش والتمويه', 'Detail, Denoise & Blur')}
                  </div>
                  {(
                    [
                      { key: 'sharpen', labelAr: 'شحذ التفاصيل', labelEn: 'Sharpen', min: 0, max: 100 },
                      { key: 'denoise', labelAr: 'تقليل التشويش المحلي', labelEn: 'Reduce Noise', min: 0, max: 100 },
                      { key: 'blur', labelAr: 'تمويه عام (px)', labelEn: 'Gaussian Blur (px)', min: 0, max: 15 },
                    ] as const
                  ).map((slider) => (
                    <div key={slider.key}>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="font-medium text-[var(--text-primary)]">{t(slider.labelAr, slider.labelEn)}</span>
                        <span className="font-mono-tabular text-[var(--accent-text)]">{state[slider.key]}</span>
                      </div>
                      <input
                        type="range"
                        min={slider.min}
                        max={slider.max}
                        value={state[slider.key]}
                        onChange={(e) => commit((prev) => ({ ...prev, [slider.key]: Number(e.target.value) }))}
                        className="w-full accent-[#C209C1]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'filters' && (
              <div className="space-y-4">
                <h3 className="text-base font-bold text-[var(--text-primary)]">{t('فلاتر جاهزة', 'Filter Presets')}</h3>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'none', ar: 'الأصلي', en: 'Original' },
                      { id: 'vivid', ar: 'حيوي', en: 'Vivid' },
                      { id: 'warm', ar: 'دافئ', en: 'Warm' },
                      { id: 'cool', ar: 'بارد', en: 'Cool' },
                      { id: 'bw', ar: 'أبيض وأسود', en: 'B&W' },
                      { id: 'sepia', ar: 'سيبيا', en: 'Sepia' },
                      { id: 'vintage', ar: 'فينتاج', en: 'Vintage' },
                      { id: 'dramatic', ar: 'درامي', en: 'Dramatic' },
                    ] as Array<{ id: FilterPreset; ar: string; en: string }>
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => commit((prev) => ({ ...prev, filterPreset: f.id }))}
                      className={`min-h-[40px] rounded-lg px-3 text-xs font-semibold ${
                        state.filterPreset === f.id
                          ? 'brand-gradient text-white'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      {t(f.ar, f.en)}
                    </button>
                  ))}
                </div>

                {state.filterPreset !== 'none' && (
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">{t('شدة الفلتر', 'Intensity')}</span>
                      <span className="font-mono-tabular text-[var(--accent-text)]">{state.filterIntensity}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={state.filterIntensity}
                      onChange={(e) => commit((prev) => ({ ...prev, filterIntensity: Number(e.target.value) }))}
                      className="w-full accent-[#C209C1]"
                    />
                  </div>
                )}
              </div>
            )}

            {activeTab === 'draw' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-[var(--text-primary)]">{t('الرسم والممحاة والطمس الموضعي', 'Draw, Erase & Local Blur')}</h3>
                  <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                    {state.paintStrokes.length} {t('ضربة', 'strokes')}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'brush', ar: 'فرشاة ناعمة', en: 'Soft Brush', icon: <Paintbrush className="h-3.5 w-3.5" /> },
                      { id: 'pen', ar: 'قلم حاد', en: 'Crisp Pen', icon: <PenTool className="h-3.5 w-3.5" /> },
                      { id: 'blur-brush', ar: 'فرشاة تمويه', en: 'Blur Brush', icon: <Droplets className="h-3.5 w-3.5" /> },
                      { id: 'mosaic-brush', ar: 'بكسلة / فسيفساء', en: 'Mosaic Brush', icon: <Grid2X2 className="h-3.5 w-3.5" /> },
                      { id: 'eraser', ar: 'ممحاة الرسم', en: 'Paint Eraser', icon: <Eraser className="h-3.5 w-3.5" /> },
                      { id: 'image-eraser', ar: 'ممحاة الصورة (شفافية)', en: 'Image Eraser', icon: <Eraser className="h-3.5 w-3.5" /> },
                    ] as Array<{ id: PaintToolKind; ar: string; en: string; icon: React.ReactNode }>
                  ).map((toolBtn) => (
                    <button
                      key={toolBtn.id}
                      type="button"
                      onClick={() => setPaintTool(toolBtn.id)}
                      className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-semibold ${
                        paintTool === toolBtn.id
                          ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      {toolBtn.icon}
                      {t(toolBtn.ar, toolBtn.en)}
                    </button>
                  ))}
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-semibold text-[var(--text-primary)]">{t('حجم الفرشاة', 'Brush Size')}</span>
                    <span className="font-mono-tabular text-[var(--accent-text)]">{brushSize} px</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={120}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="w-full accent-[#C209C1]"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-semibold text-[var(--text-primary)]">{t('الشفافية', 'Opacity')}</span>
                    <span className="font-mono-tabular text-[var(--accent-text)]">{Math.round(brushOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={brushOpacity}
                    onChange={(e) => setBrushOpacity(Number(e.target.value))}
                    className="w-full accent-[#C209C1]"
                  />
                </div>

                {(paintTool === 'blur-brush' || paintTool === 'mosaic-brush') && (
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {paintTool === 'blur-brush' ? t('شدة التمويه', 'Blur Strength') : t('حجم مربعات البكسلة', 'Mosaic Block Size')}
                      </span>
                      <span className="font-mono-tabular text-[var(--accent-text)]">{blurStrength} px</span>
                    </div>
                    <input
                      type="range"
                      min={6}
                      max={36}
                      value={blurStrength}
                      onChange={(e) => setBlurStrength(Number(e.target.value))}
                      className="w-full accent-[#C209C1]"
                    />
                  </div>
                )}

                {(paintTool === 'brush' || paintTool === 'pen') && (
                  <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">{t('لون الرسم', 'Stroke Color')}</span>
                      <input
                        type="color"
                        value={brushColor}
                        onChange={(e) => setBrushColor(e.target.value)}
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {['#FF47FF', '#FFFFFF', '#000000', '#EF4444', '#F59E0B', '#10B981', '#3B82F6'].map((swatch) => (
                        <button
                          key={swatch}
                          type="button"
                          onClick={() => setBrushColor(swatch)}
                          aria-label={swatch}
                          style={{ backgroundColor: swatch }}
                          className={`h-6 w-6 rounded border ${
                            brushColor.toLowerCase() === swatch.toLowerCase()
                              ? 'border-[#FF47FF] ring-2 ring-[#FF47FF]'
                              : 'border-[var(--border-subtle)]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={state.paintStrokes.length === 0}
                    onClick={() =>
                      commit((prev) => ({
                        ...prev,
                        paintStrokes: prev.paintStrokes.slice(0, -1),
                      }))
                    }
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    {t('تراجع عن ضربة', 'Undo Stroke')}
                  </button>
                  <button
                    type="button"
                    disabled={state.paintStrokes.length === 0}
                    onClick={() => commit((prev) => ({ ...prev, paintStrokes: [] }))}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-red-400 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t('مسح الرسم', 'Clear Strokes')}
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'select' && (
              <div className="space-y-4">
                <h3 className="text-base font-bold text-[var(--text-primary)]">{t('التحديد الموضعي والأقنعة', 'Selection & Mask Tools')}</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {t(
                    'ارسم منطقة التحديد مباشرة فوق الصورة ثم طبّق عزلًا شفافًا، تمويهًا موضعيًا، أو قصًا على حدود التحديد.',
                    'Draw your selection directly over the canvas, then apply a transparent mask, local blur, or precision crop.'
                  )}
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'rect', ar: 'تحديد مستطيل', en: 'Rectangle', icon: <SquareDashed className="h-3.5 w-3.5" /> },
                      { id: 'ellipse', ar: 'تحديد دائري/بيضاوي', en: 'Ellipse', icon: <CircleDashed className="h-3.5 w-3.5" /> },
                      { id: 'lasso', ar: 'تحديد حر (لاسو)', en: 'Freehand Lasso', icon: <Lasso className="h-3.5 w-3.5" /> },
                      { id: 'brush-mask', ar: 'تحديد بالفرشاة', en: 'Selection Brush', icon: <Paintbrush className="h-3.5 w-3.5" /> },
                    ] as Array<{ id: SelectionToolKind; ar: string; en: string; icon: React.ReactNode }>
                  ).map((selBtn) => (
                    <button
                      key={selBtn.id}
                      type="button"
                      onClick={() => setSelectionTool(selBtn.id)}
                      className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-semibold ${
                        selectionTool === selBtn.id
                          ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      {selBtn.icon}
                      {t(selBtn.ar, selBtn.en)}
                    </button>
                  ))}
                </div>

                {selectionTool === 'brush-mask' && (
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">{t('قطر فرشاة التحديد', 'Selection Brush Radius')}</span>
                      <span className="font-mono-tabular text-[var(--accent-text)]">{selectionBrushRadius} px</span>
                    </div>
                    <input
                      type="range"
                      min={8}
                      max={100}
                      value={selectionBrushRadius}
                      onChange={(e) => setSelectionBrushRadius(Number(e.target.value))}
                      className="w-full accent-[#C209C1]"
                    />
                  </div>
                )}

                {activeSelection ? (
                  <div className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveSelection((prev) => (prev ? { ...prev, inverted: !prev.inverted } : prev))
                        }
                        className={`inline-flex min-h-[34px] items-center justify-center gap-1 rounded border text-[11px] font-semibold ${
                          activeSelection.inverted
                            ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                        }`}
                      >
                        <Contrast className="h-3.5 w-3.5" />
                        {t('عكس التحديد', 'Invert')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveSelection((prev) =>
                            prev ? adjustSelectionExpand(prev, 6, contentW, contentH) : prev
                          )
                        }
                        className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <Expand className="h-3.5 w-3.5" />
                        {t('توسيع +6', 'Expand')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveSelection((prev) =>
                            prev ? adjustSelectionExpand(prev, -6, contentW, contentH) : prev
                          )
                        }
                        className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <Shrink className="h-3.5 w-3.5" />
                        {t('تقليص -6', 'Contract')}
                      </button>
                    </div>

                    <div>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="font-semibold text-[var(--text-primary)]">{t('تنعيم حواف القناع (Feather)', 'Feather Edges')}</span>
                        <span className="font-mono-tabular text-[var(--accent-text)]">{activeSelection.feather} px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={24}
                        value={activeSelection.feather}
                        onChange={(e) => {
                          const f = Number(e.target.value);
                          setActiveSelection((prev) => (prev ? { ...prev, feather: f } : prev));
                        }}
                        className="w-full accent-[#C209C1]"
                      />
                    </div>

                    <div className="space-y-2 pt-1">
                      <button
                        type="button"
                        onClick={() => commit((prev) => ({ ...prev, imageMask: activeSelection }))}
                        className="min-h-[38px] w-full rounded-lg brand-gradient px-3 text-xs font-bold text-white hover:opacity-90"
                      >
                        {t('تطبيق كقناع شفاف (إبقاء المحدد فقط)', 'Apply Selection as Transparent Mask')}
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={applySelectionBlur}
                          className="min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                        >
                          {t('تمويه داخل التحديد', 'Blur Inside')}
                        </button>
                        <button
                          type="button"
                          onClick={applySelectionCrop}
                          className="min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                        >
                          {t('قص على التحديد', 'Crop Selection')}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveSelection(null)}
                        className="w-full text-center text-xs font-semibold text-[var(--text-secondary)] hover:underline"
                      >
                        {t('إلغاء التحديد (Escape)', 'Deselect (Esc)')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-xs text-[var(--text-secondary)]">
                    {t('لا يوجد تحديد نشط حاليًا — اسحب فوق الصورة لبدء التحديد.', 'No active selection — drag over the image to create one.')}
                  </div>
                )}

                {state.imageMask && (
                  <button
                    type="button"
                    onClick={() => commit((prev) => ({ ...prev, imageMask: null }))}
                    className="min-h-[38px] w-full rounded-lg border border-red-500/40 bg-red-500/10 px-3 text-xs font-semibold text-red-400 hover:bg-red-500/20"
                  >
                    {t('إزالة القناع الشفاف المطبق واسترجاع كامل الصورة', 'Remove Applied Mask')}
                  </button>
                )}
              </div>
            )}

            {activeTab === 'text' && (
              <div className="space-y-4">
                <h3 className="text-base font-bold text-[var(--text-primary)]">{t('طبقات النصوص', 'Text Layers')}</h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newTextValue}
                    onChange={(e) => setNewTextValue(e.target.value)}
                    placeholder={t('اكتب نصًا لإضافته...', 'Type caption text...')}
                    className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddTextLayer()}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg brand-gradient px-3.5 text-xs font-bold text-white"
                  >
                    <Plus className="h-4 w-4" />
                    {t('إضافة', 'Add')}
                  </button>
                </div>

                {textElements.length > 0 && (
                  <div className="space-y-2">
                    {textElements.map((layer) => (
                      <div
                        key={layer.id}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                          selectedIds.includes(layer.id)
                            ? 'border-[var(--btn-primary)] bg-[var(--bg-page)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-page)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedIds([layer.id])}
                          className="flex-1 truncate text-start font-semibold text-[var(--text-primary)]"
                        >
                          {layer.text}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            commit((prev) => ({
                              ...prev,
                              elements: prev.elements.filter((l) => l.id !== layer.id),
                            }));
                            setSelectedIds((prev) => prev.filter((id) => id !== layer.id));
                          }}
                          className="p-1 text-red-400 hover:text-red-300"
                          aria-label={t('حذف النص', 'Delete layer')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {selectedTextLayer && (
                  <div className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
                    <input
                      type="text"
                      value={selectedTextLayer.text}
                      onChange={(e) => {
                        const txt = e.target.value;
                        const dims = estimateTextBoxDimensions(txt, selectedTextLayer.fontSize, contentW);
                        commit((prev) => ({
                          ...prev,
                          elements: prev.elements.map((l) =>
                            l.id === selectedTextLayer.id && l.type === 'text'
                              ? {
                                  ...l,
                                  text: txt,
                                  nameAr: txt.slice(0, 18) || 'نص',
                                  nameEn: txt.slice(0, 18) || 'Text',
                                  width: Math.max(l.width, dims.width),
                                }
                              : l
                          ),
                        }));
                      }}
                      className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                    />
                    <div>
                      <div className="mb-1 flex justify-between text-xs">
                        <span>{t('الحجم', 'Size')}</span>
                        <span className="font-mono-tabular">{selectedTextLayer.fontSize}</span>
                      </div>
                      <input
                        type="range"
                        min={16}
                        max={180}
                        value={selectedTextLayer.fontSize}
                        onChange={(e) => {
                          const fSize = Number(e.target.value);
                          const dims = estimateTextBoxDimensions(selectedTextLayer.text, fSize, contentW);
                          commit((prev) => ({
                            ...prev,
                            elements: prev.elements.map((l) =>
                              l.id === selectedTextLayer.id && l.type === 'text'
                                ? { ...l, fontSize: fSize, width: dims.width, height: dims.height }
                                : l
                            ),
                          }));
                        }}
                        className="w-full accent-[#C209C1]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <label className="flex items-center gap-1.5">
                        <span>{t('اللون', 'Color')}</span>
                        <input
                          type="color"
                          value={selectedTextLayer.color}
                          onChange={(e) =>
                            commit((prev) => ({
                              ...prev,
                              elements: prev.elements.map((l) =>
                                l.id === selectedTextLayer.id && l.type === 'text'
                                  ? { ...l, color: e.target.value }
                                  : l
                              ),
                            }))
                          }
                        />
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={selectedTextLayer.bold}
                          onChange={(e) =>
                            commit((prev) => ({
                              ...prev,
                              elements: prev.elements.map((l) =>
                                l.id === selectedTextLayer.id && l.type === 'text'
                                  ? { ...l, bold: e.target.checked }
                                  : l
                              ),
                            }))
                          }
                        />
                        {t('عريض', 'Bold')}
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedTextLayer.bgColor)}
                          onChange={(e) =>
                            commit((prev) => ({
                              ...prev,
                              elements: prev.elements.map((l) =>
                                l.id === selectedTextLayer.id && l.type === 'text'
                                  ? { ...l, bgColor: e.target.checked ? 'rgba(10,10,14,0.72)' : null }
                                  : l
                              ),
                            }))
                          }
                        />
                        {t('خلفية', 'Backdrop')}
                      </label>
                    </div>
                  </div>
                )}

                {/* Searchable Font Library */}
                <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
                  <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
                    <span>{t('مكتبة الخطوط الاحترافية', 'Searchable Font Library')}</span>
                    <span className="font-mono-tabular text-[11px] text-[var(--accent-text)]">
                      {filteredFonts.length}
                    </span>
                  </div>

                  <div className="relative">
                    <Search className="pointer-events-none absolute start-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-secondary)]" />
                    <input
                      type="text"
                      value={fontSearch}
                      onChange={(e) => setFontSearch(e.target.value)}
                      placeholder={t('ابحث بالاسم: القاهرة، أميري، Oswald...', 'Search fonts: Cairo, Amiri, Oswald...')}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1.5 pe-2.5 ps-8 text-xs text-[var(--text-primary)]"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { id: 'all', ar: 'الكل', en: 'All' },
                        { id: 'ar', ar: 'عربي', en: 'Arabic' },
                        { id: 'en', ar: 'إنجليزي', en: 'Latin' },
                        { id: 'serif', ar: 'كلاسيكي', en: 'Serif' },
                        { id: 'mono', ar: 'أحادي', en: 'Mono' },
                      ] as Array<{ id: FontCategory; ar: string; en: string }>
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setFontCategory(cat.id)}
                        className={`rounded px-2 py-1 text-[11px] font-semibold ${
                          fontCategory === cat.id
                            ? 'bg-[var(--btn-primary)] text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {t(cat.ar, cat.en)}
                      </button>
                    ))}
                  </div>

                  <div className="max-h-[210px] space-y-1.5 overflow-y-auto pe-1">
                    {filteredFonts.map((font) => {
                      const activeFont =
                        (selectedTextLayer?.fontFamily ?? defaultFontFamily) === font.cssFamily;
                      return (
                        <button
                          key={font.id}
                          type="button"
                          onClick={() => {
                            setDefaultFontFamily(font.cssFamily);
                            if (selectedTextLayer) {
                              commit((prev) => ({
                                ...prev,
                                elements: prev.elements.map((l) =>
                                  l.id === selectedTextLayer.id && l.type === 'text'
                                    ? { ...l, fontFamily: font.cssFamily }
                                    : l
                                ),
                              }));
                            }
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-start transition-colors ${
                            activeFont
                              ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/45'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div
                              style={{ fontFamily: font.cssFamily }}
                              className="truncate text-sm font-bold text-[var(--text-primary)]"
                            >
                              {t(font.sampleAr, font.sampleEn)}
                            </div>
                            <div className="truncate text-[10px] text-[var(--text-secondary)]">
                              {t(font.nameAr, font.nameEn)}
                            </div>
                          </div>
                          {activeFont && (
                            <span className="text-[10px] font-bold text-[var(--accent-text)]">
                              {t('مُفعّل', 'Active')}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'watermark' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-[var(--text-primary)]">{t('العلامة المائية', 'Watermark')}</h3>
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={state.watermark.enabled}
                      onChange={(e) =>
                        syncWatermarkState({ ...state.watermark, enabled: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#C209C1]"
                    />
                    {t('تفعيل', 'Enable')}
                  </label>
                </div>

                <input
                  type="text"
                  value={state.watermark.text}
                  onChange={(e) =>
                    syncWatermarkState({ ...state.watermark, enabled: true, text: e.target.value })
                  }
                  placeholder={t('نص العلامة المائية', 'Watermark text')}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />

                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={state.watermark.tiled}
                    onChange={(e) =>
                      syncWatermarkState({ ...state.watermark, enabled: true, tiled: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#C209C1]"
                  />
                  {t('نمط متكرر (شبكة على كامل الصورة)', 'Tiled full-canvas pattern')}
                </label>

                {!state.watermark.tiled && (
                  <select
                    value={state.watermark.position}
                    onChange={(e) =>
                      syncWatermarkState({
                        ...state.watermark,
                        enabled: true,
                        position: e.target.value as ImageEditState['watermark']['position'],
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs text-[var(--text-primary)]"
                  >
                    <option value="bottom-right">{t('أسفل اليمين', 'Bottom Right')}</option>
                    <option value="bottom-left">{t('أسفل اليسار', 'Bottom Left')}</option>
                    <option value="top-right">{t('أعلى اليمين', 'Top Right')}</option>
                    <option value="top-left">{t('أعلى اليسار', 'Top Left')}</option>
                    <option value="center">{t('المنتصف', 'Center')}</option>
                  </select>
                )}

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span>{t('الشفافية', 'Opacity')}</span>
                    <span className="font-mono-tabular">{Math.round(state.watermark.opacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={state.watermark.opacity}
                    onChange={(e) =>
                      syncWatermarkState({
                        ...state.watermark,
                        enabled: true,
                        opacity: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#C209C1]"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span>{t('الزاوية', 'Angle')}</span>
                    <span className="font-mono-tabular">{state.watermark.angle}°</span>
                  </div>
                  <input
                    type="range"
                    min={-60}
                    max={60}
                    step={5}
                    value={state.watermark.angle}
                    onChange={(e) =>
                      syncWatermarkState({
                        ...state.watermark,
                        enabled: true,
                        angle: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#C209C1]"
                  />
                </div>
              </div>
            )}

            {activeTab === 'frame' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-[var(--text-primary)]">{t('الإطارات والحدود والظلال', 'Frames, Borders & Shadows')}</h3>
                  <button
                    type="button"
                    onClick={() =>
                      commit((prev) => ({
                        ...prev,
                        frame: {
                          width: 0,
                          color: '#FFFFFF',
                          radius: 0,
                          innerBorderWidth: 0,
                          innerBorderColor: '#1C1C1C',
                          shadowBlur: 0,
                          shadowOffsetY: 12,
                          shadowOpacity: 0.35,
                          shadowColor: '#000000',
                        },
                      }))
                    }
                    className="text-xs font-semibold text-[var(--accent-text)] hover:underline"
                  >
                    {t('إزالة', 'Clear')}
                  </button>
                </div>

                {/* Quick Frame Presets */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      labelAr: 'كلاسيكي أبيض',
                      labelEn: 'White Card',
                      cfg: { width: 28, color: '#FFFFFF', radius: 24, innerBorderWidth: 1, innerBorderColor: '#E4DCE8', shadowBlur: 24, shadowOffsetY: 10, shadowOpacity: 0.28, shadowColor: '#000000' },
                    },
                    {
                      labelAr: 'بطاقة داكنة',
                      labelEn: 'Dark Studio',
                      cfg: { width: 24, color: '#141414', radius: 28, innerBorderWidth: 2, innerBorderColor: '#C209C1', shadowBlur: 30, shadowOffsetY: 14, shadowOpacity: 0.45, shadowColor: '#000000' },
                    },
                    {
                      labelAr: 'حواف ناعمة',
                      labelEn: 'Soft Shadow',
                      cfg: { width: 0, color: '#FFFFFF', radius: 48, innerBorderWidth: 0, innerBorderColor: '#1C1C1C', shadowBlur: 28, shadowOffsetY: 12, shadowOpacity: 0.35, shadowColor: '#000000' },
                    },
                  ].map((preset) => (
                    <button
                      key={preset.labelEn}
                      type="button"
                      onClick={() => commit((prev) => ({ ...prev, frame: preset.cfg }))}
                      className="min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      {t(preset.labelAr, preset.labelEn)}
                    </button>
                  ))}
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span>{t('سمك الإطار الخارجي (px)', 'Outer Frame Width (px)')}</span>
                    <span className="font-mono-tabular">{state.frame.width} px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={120}
                    value={state.frame.width}
                    onChange={(e) =>
                      commit((prev) => ({ ...prev, frame: { ...prev.frame, width: Number(e.target.value) } }))
                    }
                    className="w-full accent-[#C209C1]"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span>{t('تدوير الزوايا (px)', 'Corner Radius (px)')}</span>
                    <span className="font-mono-tabular">{state.frame.radius} px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={160}
                    value={state.frame.radius}
                    onChange={(e) =>
                      commit((prev) => ({ ...prev, frame: { ...prev.frame, radius: Number(e.target.value) } }))
                    }
                    className="w-full accent-[#C209C1]"
                  />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--text-primary)]">{t('لون الإطار', 'Border Color')}</span>
                  <input
                    type="color"
                    value={state.frame.color}
                    onChange={(e) =>
                      commit((prev) => ({ ...prev, frame: { ...prev.frame, color: e.target.value } }))
                    }
                  />
                </div>

                <div className="border-t border-[var(--border-subtle)] pt-3 space-y-3">
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span>{t('حد داخلي فاصل (px)', 'Inner Hairline Border (px)')}</span>
                      <span className="font-mono-tabular">{state.frame.innerBorderWidth} px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={20}
                      value={state.frame.innerBorderWidth}
                      onChange={(e) =>
                        commit((prev) => ({ ...prev, frame: { ...prev.frame, innerBorderWidth: Number(e.target.value) } }))
                      }
                      className="w-full accent-[#C209C1]"
                    />
                  </div>
                  {state.frame.innerBorderWidth > 0 && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">{t('لون الحد الداخلي', 'Inner Border Color')}</span>
                      <input
                        type="color"
                        value={state.frame.innerBorderColor}
                        onChange={(e) =>
                          commit((prev) => ({ ...prev, frame: { ...prev.frame, innerBorderColor: e.target.value } }))
                        }
                      />
                    </div>
                  )}
                </div>

                <div className="border-t border-[var(--border-subtle)] pt-3 space-y-3">
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span>{t('نعومة الظل الخارجي (px)', 'Drop Shadow Blur (px)')}</span>
                      <span className="font-mono-tabular">{state.frame.shadowBlur} px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={64}
                      value={state.frame.shadowBlur}
                      onChange={(e) =>
                        commit((prev) => ({ ...prev, frame: { ...prev.frame, shadowBlur: Number(e.target.value) } }))
                      }
                      className="w-full accent-[#C209C1]"
                    />
                  </div>

                  {state.frame.shadowBlur > 0 && (
                    <>
                      <div>
                        <div className="mb-1 flex justify-between text-xs">
                          <span>{t('إزاحة الظل للأسفل (px)', 'Shadow Y Offset')}</span>
                          <span className="font-mono-tabular">{state.frame.shadowOffsetY} px</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={40}
                          value={state.frame.shadowOffsetY}
                          onChange={(e) =>
                            commit((prev) => ({ ...prev, frame: { ...prev.frame, shadowOffsetY: Number(e.target.value) } }))
                          }
                          className="w-full accent-[#C209C1]"
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--text-primary)]">{t('لون الظل', 'Shadow Color')}</span>
                        <input
                          type="color"
                          value={state.frame.shadowColor}
                          onChange={(e) =>
                            commit((prev) => ({ ...prev, frame: { ...prev.frame, shadowColor: e.target.value } }))
                          }
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {(activeTab === 'compress' || activeTab === 'convert') && (
              <div className="space-y-4">
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {activeTab === 'compress'
                    ? t('الضغط وجودة التصدير', 'Compression & Quality')
                    : t('تحويل الصيغة', 'Format Conversion')}
                </h3>

                <div>
                  <span className="mb-2 block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('صيغة الملف النهائي', 'Target Format')}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['image/webp', 'image/jpeg', 'image/png'] as ExportFormat[]).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => commit((prev) => ({ ...prev, exportFormat: fmt }))}
                        className={`min-h-[40px] rounded-lg text-xs font-bold ${
                          state.exportFormat === fmt
                            ? 'brand-gradient text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                        }`}
                      >
                        {fmt.replace('image/', '').toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                {state.exportFormat !== 'image/png' ? (
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span>{t('الجودة', 'Quality')}</span>
                      <span className="font-mono-tabular text-[var(--accent-text)]">
                        {Math.round(state.exportQuality * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.15}
                      max={1}
                      step={0.02}
                      value={state.exportQuality}
                      onChange={(e) => commit((prev) => ({ ...prev, exportQuality: Number(e.target.value) }))}
                      className="w-full accent-[#C209C1]"
                    />
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-secondary)]">
                    {t(
                      'صيغة PNG بدون فقد؛ لتقليل حجم الملف بشكل كبير اختر WebP أو JPG.',
                      'PNG is lossless; switch to WebP or JPG for smaller file sizes.'
                    )}
                  </p>
                )}

                {state.exportFormat === 'image/jpeg' && (
                  <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {t('لون الخلفية البديل للشفافية', 'Transparency Fallback Color')}
                      </span>
                      <input
                        type="color"
                        value={state.bgFallback}
                        onChange={(e) => commit((prev) => ({ ...prev, bgFallback: e.target.value }))}
                      />
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {t(
                        'JPG لا يدعم الخلفية الشفافة، لذا تُملأ بهذا اللون تلقائيًا.',
                        'JPG does not support alpha transparency, so transparent areas fill with this color.'
                      )}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Shared Unified Transform & Layers Inspector whenever not already on layers tab */}
            {activeTab !== 'layers' && activeTab !== 'crop' && (
              <div className="border-t border-[var(--border-subtle)] pt-4">
                <TransformInspector
                  elements={state.elements}
                  selectedIds={selectedIds}
                  canvasWidth={contentW}
                  canvasHeight={contentH}
                  scaleFromCenter={scaleFromCenter}
                  onToggleScaleFromCenter={() => setScaleFromCenter((v) => !v)}
                  onSelectIds={setSelectedIds}
                  onCommitElements={(updater) => commit((prev) => ({ ...prev, elements: updater(prev.elements) }))}
                  onAddText={() => handleAddTextLayer()}
                  onAddShape={handleAddShape}
                  onAddOverlayFiles={handleAddOverlayFiles}
                  onDuplicateSelected={duplicateSelected}
                  onDeleteSelected={deleteSelected}
                  onError={(msg) => setErrorMsg(msg)}
                />
              </div>
            )}

            {/* Quick Export summary inside panel */}
            <div className="border-t border-[var(--border-subtle)] pt-4">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>{t('الحجم التقديري:', 'Estimated Size:')}</span>
                <span className="font-mono-tabular font-bold text-[var(--text-primary)]">
                  {estimatedBytes > 0 ? formatBytes(estimatedBytes) : '—'}
                </span>
              </div>
              {selectedIds.length > 0 && (
                <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                  <span>{t('اختصارات: Delete حذف · Ctrl+D تكرار · الأسهم تحريك', 'Shortcuts: Del · Ctrl+D · Arrows')}</span>
                  <button
                    type="button"
                    onClick={duplicateSelected}
                    className="inline-flex items-center gap-1 text-[var(--accent-text)] hover:underline"
                  >
                    <Copy className="h-3 w-3" />
                    {t('تكرار', 'Dup')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {sourceEl && (
        <ExportResultModal
          open={exportModalOpen}
          onClose={() => setExportModalOpen(false)}
          defaultFileName={`${sourceName || 'image'}-image-solutions`}
          initialFormat={
            (state.exportFormat === 'image/jpeg'
              ? 'jpg'
              : state.exportFormat === 'image/webp'
                ? 'webp'
                : 'png') as AdvancedExportFormat
          }
          initialQuality={state.exportQuality}
          initialBgFallback={state.bgFallback}
          baseWidth={totalCanvasW}
          baseHeight={totalCanvasH}
          renderSourceCanvas={() =>
            renderEditedImageToCanvas(sourceEl, stateRef.current, undefined, overlayAssetsRef.current)
          }
        />
      )}
    </div>
  );
}
