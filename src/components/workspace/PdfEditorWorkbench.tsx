import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  Download,
  Eraser,
  FilePlus2,
  FileSignature,
  FormInput,
  Highlighter,
  ImagePlus,
  Info,
  MessageSquare,
  Minus,
  MousePointer2,
  PenTool,
  RotateCcw,
  Square,
  Strikethrough,
  Trash2,
  Type,
  Underline,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes } from '../../lib/imageEngine.ts';
import { consumeWorkflowHandoff } from '../../lib/workflowHandoff.ts';
import { WorkflowHandoffBar } from './WorkflowHandoffBar.tsx';
import { renderPdfThumbnails } from '../../lib/pdfThumbnails.ts';
import { renderUnicodeTextStampToPng } from '../../lib/pdfOptimizeBrowser.ts';
import { computeNormalizedCropResize, type HandleId } from '../../lib/transformMath.ts';
import {
  applyPdfEditorEdits,
  inspectPdfFormFields,
  type PdfAcroFieldEntry,
  type PdfEditorApplyReport,
  type PdfEditorToolMode,
  type PdfFormFillUpdate,
  type PdfNoteOverlayItem,
  type PdfPageOverlayItem,
} from '../../lib/pdfEditorEngine.ts';
import {
  buildSampleEditableContractPdf,
  readImageFileAsPngDataUrl,
  renderPdfPageForEditor,
  type PdfExtractedTextSpan,
  type RenderedPdfEditorPage,
} from '../../lib/pdfEditorBrowser.ts';
import { HistoryControls } from './HistoryControls.tsx';

export type PdfEditorInitialTab = 'edit' | 'sign';

interface PdfEditorWorkbenchProps {
  initialTab?: PdfEditorInitialTab;
}

const HANDLES: HandleId[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

function getHandlePositionStyle(h: HandleId): React.CSSProperties {
  const map: Record<HandleId, React.CSSProperties> = {
    nw: { top: -5, left: -5, cursor: 'nwse-resize' },
    n: { top: -5, left: '50%', transform: 'translateX(-50%)', cursor: 'ns-resize' },
    ne: { top: -5, right: -5, cursor: 'nesw-resize' },
    e: { top: '50%', right: -5, transform: 'translateY(-50%)', cursor: 'ew-resize' },
    se: { bottom: -5, right: -5, cursor: 'nwse-resize' },
    s: { bottom: -5, left: '50%', transform: 'translateX(-50%)', cursor: 'ns-resize' },
    sw: { bottom: -5, left: -5, cursor: 'nesw-resize' },
    w: { top: '50%', left: -5, transform: 'translateY(-50%)', cursor: 'ew-resize' },
  };
  return map[h];
}

function makeUid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function PdfEditorWorkbench({ initialTab = 'edit' }: PdfEditorWorkbenchProps) {
  const { lang, t } = useApp();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const insertImgInputRef = useRef<HTMLInputElement>(null);
  const insertSigImgInputRef = useRef<HTMLInputElement>(null);
  const stageContainerRef = useRef<HTMLDivElement>(null);
  const sigPadCanvasRef = useRef<HTMLCanvasElement>(null);

  const [sourceBytes, setSourceBytes] = useState<Uint8Array | null>(null);
  const [sourceName, setSourceName] = useState('document.pdf');
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [thumbnails, setThumbnails] = useState<string[]>([]);
  const [renderedPage, setRenderedPage] = useState<RenderedPdfEditorPage | null>(null);
  const [zoomPct, setZoomPct] = useState<number>(100);

  const [toolMode, setToolMode] = useState<PdfEditorToolMode>(initialTab === 'sign' ? 'signature' : 'select');
  const [inspectorTab, setInspectorTab] = useState<'props' | 'signature' | 'forms' | 'notes'>(
    initialTab === 'sign' ? 'signature' : 'props'
  );

  const [items, setItems] = useState<PdfPageOverlayItem[]>([]);
  const [history, setHistory] = useState<PdfPageOverlayItem[][]>([]);
  const [future, setFuture] = useState<PdfPageOverlayItem[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [formFields, setFormFields] = useState<PdfAcroFieldEntry[]>([]);
  const [formUpdates, setFormUpdates] = useState<Record<string, PdfFormFillUpdate>>({});
  const [flattenOnExport, setFlattenOnExport] = useState(false);

  // Active defaults for drawing / typing / color
  const [activeColor, setActiveColor] = useState('#C209C1');
  const [highlightColor, setHighlightColor] = useState('#FACC15');
  const [strokeWidthPt, setStrokeWidthPt] = useState(2.5);

  // Selected native PDF text from the page text layer
  const [selectedPdfText, setSelectedPdfText] = useState('');
  const [selectedSpanBoxes, setSelectedSpanBoxes] = useState<PdfExtractedTextSpan[]>([]);
  const [copiedBanner, setCopiedBanner] = useState(false);

  // Signature pad state
  const [sigInkColor, setSigInkColor] = useState('#0F172A');
  const [sigHasStrokes, setSigHasStrokes] = useState(false);
  const [savedSignatureDataUrl, setSavedSignatureDataUrl] = useState<string | null>(null);
  const sigDrawingRef = useRef<{ drawing: boolean; lastX: number; lastY: number }>({
    drawing: false,
    lastX: 0,
    lastY: 0,
  });

  // Live drawing preview on document stage
  const [dragState, setDragState] = useState<
    | {
        mode: 'move' | HandleId;
        itemId: string;
        startX: number;
        startY: number;
        origBox: { x: number; y: number; width: number; height: number };
      }
    | {
        mode: 'draw-box';
        tool: PdfEditorToolMode;
        startX: number;
        startY: number;
        currX: number;
        currY: number;
      }
    | {
        mode: 'draw-pen';
        points: Array<{ x: number; y: number }>;
      }
    | null
  >(null);

  const [loadingPdf, setLoadingPdf] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exportResult, setExportResult] = useState<{
    bytes: Uint8Array;
    url: string;
    fileName: string;
    report: PdfEditorApplyReport;
  } | null>(null);

  // Keep toolMode/inspectorTab synced when switching between /pdf-editor and /sign-pdf routes
  useEffect(() => {
    setToolMode(initialTab === 'sign' ? 'signature' : 'select');
    setInspectorTab(initialTab === 'sign' ? 'signature' : 'props');
  }, [initialTab]);

  // Clean up object URL on unmount or replacement
  useEffect(() => {
    return () => {
      if (exportResult?.url) URL.revokeObjectURL(exportResult.url);
    };
  }, [exportResult]);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const historyRef = useRef(history);
  historyRef.current = history;
  const futureRef = useRef(future);
  futureRef.current = future;

  const commitItems = useCallback((updater: (prev: PdfPageOverlayItem[]) => PdfPageOverlayItem[]) => {
    const prev = itemsRef.current;
    const next = updater(prev);
    if (next === prev) return;
    itemsRef.current = next;
    setItems(next);
    const nextHistory = [...historyRef.current.slice(-19), prev];
    historyRef.current = nextHistory;
    setHistory(nextHistory);
    futureRef.current = [];
    setFuture([]);
  }, []);

  const handleUndo = useCallback(() => {
    const h = historyRef.current;
    if (h.length === 0) return;
    const previous = h[h.length - 1];
    const curr = itemsRef.current;
    const nextHistory = h.slice(0, -1);
    const nextFuture = [curr, ...futureRef.current].slice(0, 20);
    historyRef.current = nextHistory;
    futureRef.current = nextFuture;
    itemsRef.current = previous;
    setHistory(nextHistory);
    setFuture(nextFuture);
    setItems(previous);
    setSelectedId(null);
  }, []);

  const handleRedo = useCallback(() => {
    const f = futureRef.current;
    if (f.length === 0) return;
    const next = f[0];
    const curr = itemsRef.current;
    const nextFuture = f.slice(1);
    const nextHistory = [...historyRef.current.slice(-19), curr];
    historyRef.current = nextHistory;
    futureRef.current = nextFuture;
    itemsRef.current = next;
    setHistory(nextHistory);
    setFuture(nextFuture);
    setItems(next);
    setSelectedId(null);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const hasMod = e.ctrlKey || e.metaKey;
      if (!hasMod || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName.toLowerCase();
      if (target?.isContentEditable || tag === 'input' || tag === 'textarea') return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRedo, handleUndo]);

  const loadDocumentBytes = useCallback(async (bytes: Uint8Array, name: string) => {
    setLoadingPdf(true);
    setErrorMsg(null);
    setExportResult((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setItems([]);
    setHistory([]);
    setFuture([]);
    setSelectedId(null);
    setFormUpdates({});
    setSelectedPdfText('');
    setSelectedSpanBoxes([]);

    try {
      const inspected = await inspectPdfFormFields(bytes, true);
      setSourceBytes(bytes);
      setSourceName(name);
      setPageCount(inspected.pageCount);
      setCurrentPage(1);
      setFormFields(inspected.fields);
      setThumbnails(Array.from({ length: inspected.pageCount }, () => ''));

      const firstRender = await renderPdfPageForEditor(bytes, 1, 860);
      setRenderedPage(firstRender);

      // Render thumbnails asynchronously
      void renderPdfThumbnails(bytes, {
        targetWidthPx: 170,
        onPageRendered: (idx, url) => {
          setThumbnails((prev) => {
            const copy = [...prev];
            copy[idx] = url;
            return copy;
          });
        },
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t('تعذر قراءة ملف PDF. تحقق من أن الملف غير مشفر.', 'Could not open PDF. Check that it is not password-encrypted.')
      );
    } finally {
      setLoadingPdf(false);
    }
  }, [t]);

  // Re-render page whenever currentPage or sourceBytes changes
  useEffect(() => {
    if (!sourceBytes) return;
    let active = true;
    setSelectedPdfText('');
    setSelectedSpanBoxes([]);
    void renderPdfPageForEditor(sourceBytes, currentPage, 860)
      .then((res) => {
        if (active) setRenderedPage(res);
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : t('تعذر عرض الصفحة.', 'Failed rendering page.'));
        }
      });
    return () => {
      active = false;
    };
  }, [sourceBytes, currentPage, t]);

  const handlePdfUpload = useCallback(
    async (file: File | undefined | null) => {
      if (!file) return;
      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
        setErrorMsg(t('الرجاء اختيار ملف بصيغة PDF فقط.', 'Please select a valid PDF file.'));
        return;
      }
      if (file.size > 100 * 1024 * 1024) {
        setErrorMsg(t('الحد الأقصى للملف 100 ميجابايت.', 'Maximum supported file size is 100 MB.'));
        return;
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      await loadDocumentBytes(bytes, file.name);
    },
    [loadDocumentBytes, t]
  );

  useEffect(() => {
    const workflow = consumeWorkflowHandoff('pdf', 'edit-pdf');
    if (workflow?.files[0]) {
      void handlePdfUpload(workflow.files[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLoadSamplePdf = useCallback(async () => {
    setLoadingPdf(true);
    try {
      const bytes = await buildSampleEditableContractPdf();
      await loadDocumentBytes(bytes, 'sample-contract-editor.pdf');
    } finally {
      setLoadingPdf(false);
    }
  }, [loadDocumentBytes]);

  // Insert uploaded image or logo onto active page
  const handleInsertImageFile = useCallback(
    async (file: File | undefined | null, asSignature: boolean) => {
      if (!file || !renderedPage) return;
      try {
        const { dataUrl, aspectRatio } = await readImageFileAsPngDataUrl(file);
        const boxW = asSignature ? 0.28 : 0.24;
        const pageAspect = renderedPage.pageWidthPt / Math.max(1, renderedPage.pageHeightPt);
        const boxH = Math.max(0.05, Math.min(0.45, (boxW * pageAspect) / Math.max(0.25, aspectRatio)));

        if (asSignature) {
          setSavedSignatureDataUrl(dataUrl);
        }

        const id = makeUid(asSignature ? 'sig' : 'img');
        const newItem: PdfPageOverlayItem = {
          id,
          kind: asSignature ? 'signature' : 'image',
          pageNumber: currentPage,
          x: 0.34,
          y: 0.42,
          width: boxW,
          height: boxH,
          imageDataUrl: dataUrl,
          label: file.name,
          opacity: 1,
        };
        commitItems((prev) => [...prev, newItem]);
        setSelectedId(id);
        setToolMode('select');
        setInspectorTab('props');
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : t('فشل إدراج الصورة.', 'Failed inserting image.'));
      }
    },
    [commitItems, currentPage, renderedPage, t]
  );

  // Place drawn signature from Signature Studio onto current page
  const savePadSignatureAndPlace = useCallback(
    (placeImmediately: boolean) => {
      const pad = sigPadCanvasRef.current;
      if (!pad || !sigHasStrokes) return;
      const dataUrl = pad.toDataURL('image/png');
      setSavedSignatureDataUrl(dataUrl);

      if (placeImmediately && renderedPage) {
        const id = makeUid('sig');
        const newItem: PdfPageOverlayItem = {
          id,
          kind: 'signature',
          pageNumber: currentPage,
          x: 0.12,
          y: 0.72,
          width: 0.28,
          height: 0.1,
          imageDataUrl: dataUrl,
          label: t('توقيع إلكتروني', 'Handwritten Signature'),
          opacity: 1,
        };
        commitItems((prev) => [...prev, newItem]);
        setSelectedId(id);
        setToolMode('select');
      }
    },
    [commitItems, currentPage, renderedPage, sigHasStrokes, t]
  );

  const clearSignaturePad = useCallback(() => {
    const pad = sigPadCanvasRef.current;
    if (!pad) return;
    const ctx = pad.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, pad.width, pad.height);
    setSigHasStrokes(false);
  }, []);

  // Capture mouse selection inside native PDF text layer
  const handleTextLayerMouseUp = useCallback(() => {
    if (toolMode !== 'select' || !renderedPage) return;
    const sel = window.getSelection();
    const text = sel ? sel.toString().trim() : '';
    if (!text) {
      setSelectedPdfText('');
      setSelectedSpanBoxes([]);
      return;
    }
    setSelectedPdfText(text);

    // Collect intersecting span boxes so user can 1-click Highlight/Underline/Strikeout selected text!
    const stageEl = stageContainerRef.current;
    if (!sel || sel.rangeCount === 0 || !stageEl) return;
    const range = sel.getRangeAt(0);
    const matching: PdfExtractedTextSpan[] = [];
    stageEl.querySelectorAll<HTMLElement>('[data-pdf-span-id]').forEach((el) => {
      if (range.intersectsNode(el)) {
        const spanId = el.getAttribute('data-pdf-span-id');
        const found = renderedPage.textSpans.find((sp) => sp.id === spanId);
        if (found) matching.push(found);
      }
    });
    setSelectedSpanBoxes(matching);
  }, [renderedPage, toolMode]);

  const handleCopySelectedPdfText = useCallback(async (textToCopy?: string) => {
    const content = (textToCopy ?? selectedPdfText).trim();
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedBanner(true);
      window.setTimeout(() => setCopiedBanner(false), 1800);
    } catch {
      // Clipboard blocked fallback
    }
  }, [selectedPdfText]);

  const applyMarkupToSelectedSpans = useCallback(
    (markupKind: 'highlight' | 'underline' | 'strikeout') => {
      if (selectedSpanBoxes.length === 0) return;
      const color =
        markupKind === 'highlight'
          ? highlightColor
          : markupKind === 'underline'
            ? '#2563EB'
            : '#DC2626';
      const created: PdfPageOverlayItem[] = selectedSpanBoxes.map((sp) => ({
        id: makeUid(markupKind),
        kind: markupKind,
        pageNumber: currentPage,
        x: sp.x,
        y: sp.y,
        width: sp.width,
        height: sp.height,
        colorHex: color,
        strokeWidthPt: 2,
        opacity: markupKind === 'highlight' ? 0.36 : 0.92,
      }));
      commitItems((prev) => [...prev, ...created]);
      setSelectedId(created[created.length - 1]?.id ?? null);
      window.getSelection()?.removeAllRanges();
      setSelectedPdfText('');
      setSelectedSpanBoxes([]);
    },
    [commitItems, currentPage, highlightColor, selectedSpanBoxes]
  );

  // Convert pointer client coordinates -> normalized 0..1 on current page stage
  const getNormalizedPoint = useCallback((clientX: number, clientY: number): { x: number; y: number } => {
    const el = stageContainerRef.current;
    if (!el) return { x: 0.5, y: 0.5 };
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    return { x, y };
  }, []);

  const handleStagePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!renderedPage) return;
      if (toolMode === 'select') {
        // Deselect if clicking empty backdrop
        if (e.target === stageContainerRef.current || (e.target as HTMLElement).dataset.stageBg === 'true') {
          setSelectedId(null);
        }
        return;
      }

      const pt = getNormalizedPoint(e.clientX, e.clientY);

      if (toolMode === 'pen') {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragState({ mode: 'draw-pen', points: [pt] });
        return;
      }

      if (
        toolMode === 'highlight' ||
        toolMode === 'underline' ||
        toolMode === 'strikeout' ||
        toolMode === 'rect' ||
        toolMode === 'ellipse' ||
        toolMode === 'arrow'
      ) {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragState({
          mode: 'draw-box',
          tool: toolMode,
          startX: pt.x,
          startY: pt.y,
          currX: pt.x,
          currY: pt.y,
        });
        return;
      }

      // Single-click placement tools (text, note, signature stamp, form fields)
      if (toolMode === 'text') {
        const id = makeUid('txt');
        const newItem: PdfPageOverlayItem = {
          id,
          kind: 'text',
          pageNumber: currentPage,
          x: Math.min(0.65, pt.x),
          y: Math.min(0.9, pt.y),
          width: 0.32,
          height: 0.065,
          text: lang === 'ar' ? 'نص جديد' : 'New text note',
          fontSizePt: 14,
          colorHex: activeColor,
          backgroundHex: null,
          align: lang === 'ar' ? 'right' : 'left',
          opacity: 1,
        };
        commitItems((prev) => [...prev, newItem]);
        setSelectedId(id);
        setToolMode('select');
        setInspectorTab('props');
      } else if (toolMode === 'note') {
        const id = makeUid('note');
        const newItem: PdfPageOverlayItem = {
          id,
          kind: 'note',
          pageNumber: currentPage,
          x: Math.min(0.92, pt.x),
          y: Math.min(0.92, pt.y),
          width: 0.05,
          height: 0.038,
          author: t('المراجع', 'Reviewer'),
          text: t('ملاحظة للمراجعة على هذه الفقرة.', 'Review comment on this paragraph.'),
          colorHex: '#F59E0B',
          createdAtIso: new Date().toISOString(),
          opacity: 1,
        };
        commitItems((prev) => [...prev, newItem]);
        setSelectedId(id);
        setToolMode('select');
        setInspectorTab('props');
      } else if (toolMode === 'signature') {
        if (savedSignatureDataUrl) {
          const id = makeUid('sig');
          const newItem: PdfPageOverlayItem = {
            id,
            kind: 'signature',
            pageNumber: currentPage,
            x: Math.max(0.02, Math.min(0.7, pt.x - 0.13)),
            y: Math.max(0.02, Math.min(0.88, pt.y - 0.04)),
            width: 0.26,
            height: 0.09,
            imageDataUrl: savedSignatureDataUrl,
            label: t('توقيع إلكتروني', 'Electronic Signature'),
            opacity: 1,
          };
          commitItems((prev) => [...prev, newItem]);
          setSelectedId(id);
          setToolMode('select');
        } else {
          setInspectorTab('signature');
        }
      } else if (toolMode === 'form-text' || toolMode === 'form-checkbox' || toolMode === 'form-signature') {
        const fType =
          toolMode === 'form-text' ? 'text' : toolMode === 'form-checkbox' ? 'checkbox' : 'signature';
        const id = makeUid('form');
        const countOnDoc = items.filter((it) => it.kind === 'form-field').length + 1;
        const newItem: PdfPageOverlayItem = {
          id,
          kind: 'form-field',
          pageNumber: currentPage,
          x: Math.min(0.68, pt.x),
          y: Math.min(0.9, pt.y),
          width: fType === 'checkbox' ? 0.04 : fType === 'signature' ? 0.28 : 0.28,
          height: fType === 'checkbox' ? 0.032 : fType === 'signature' ? 0.08 : 0.048,
          fieldType: fType,
          fieldName: `${fType}_field_${countOnDoc}`,
          defaultValue: fType === 'text' ? '' : '',
          checked: false,
          opacity: 1,
        };
        commitItems((prev) => [...prev, newItem]);
        setSelectedId(id);
        setToolMode('select');
        setInspectorTab('props');
      } else if (toolMode === 'image') {
        insertImgInputRef.current?.click();
      }
    },
    [
      activeColor,
      commitItems,
      currentPage,
      getNormalizedPoint,
      items,
      lang,
      renderedPage,
      savedSignatureDataUrl,
      t,
      toolMode,
    ]
  );

  const handleStagePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragState) return;
      const pt = getNormalizedPoint(e.clientX, e.clientY);

      if (dragState.mode !== 'draw-box' && dragState.mode !== 'draw-pen') {
        const dx = pt.x - dragState.startX;
        const dy = pt.y - dragState.startY;
        const updated = computeNormalizedCropResize(dragState.origBox, dragState.mode, dx, dy, null, 0.025);
        setItems((prev) =>
          prev.map((it) => (it.id === dragState.itemId ? { ...it, ...updated } : it))
        );
      } else if (dragState.mode === 'draw-box') {
        setDragState({ ...dragState, currX: pt.x, currY: pt.y });
      } else if (dragState.mode === 'draw-pen') {
        setDragState((prev) =>
          prev && prev.mode === 'draw-pen' ? { ...prev, points: [...prev.points, pt] } : prev
        );
      }
    },
    [dragState, getNormalizedPoint]
  );

  const handleStagePointerUp = useCallback(() => {
    if (!dragState) return;

    if (dragState.mode !== 'draw-box' && dragState.mode !== 'draw-pen') {
      // Push drag/resize state into undo history snapshot cleanly if needed
      setDragState(null);
      return;
    }

    if (dragState.mode === 'draw-box') {
      const minX = Math.min(dragState.startX, dragState.currX);
      const minY = Math.min(dragState.startY, dragState.currY);
      const w = Math.max(0.05, Math.abs(dragState.currX - dragState.startX));
      const h = Math.max(
        dragState.tool === 'underline' || dragState.tool === 'strikeout' || dragState.tool === 'highlight'
          ? 0.024
          : 0.04,
        Math.abs(dragState.currY - dragState.startY)
      );

      const id = makeUid(dragState.tool);
      let newItem: PdfPageOverlayItem | null = null;

      if (dragState.tool === 'highlight' || dragState.tool === 'underline' || dragState.tool === 'strikeout') {
        newItem = {
          id,
          kind: dragState.tool,
          pageNumber: currentPage,
          x: minX,
          y: minY,
          width: w,
          height: h,
          colorHex: dragState.tool === 'highlight' ? highlightColor : activeColor,
          strokeWidthPt: strokeWidthPt,
          opacity: dragState.tool === 'highlight' ? 0.36 : 0.92,
        };
      } else if (dragState.tool === 'rect' || dragState.tool === 'ellipse' || dragState.tool === 'arrow') {
        newItem = {
          id,
          kind: 'shape',
          pageNumber: currentPage,
          x: minX,
          y: minY,
          width: w,
          height: h,
          shapeType: dragState.tool,
          strokeHex: activeColor,
          fillHex: null,
          strokeWidthPt,
          opacity: 0.95,
        };
      }

      if (newItem) {
        commitItems((prev) => [...prev, newItem!]);
        setSelectedId(id);
        setToolMode('select');
      }
      setDragState(null);
      return;
    }

    if (dragState.mode === 'draw-pen') {
      const pts = dragState.points;
      if (pts.length >= 2) {
        const xs = pts.map((p) => p.x);
        const ys = pts.map((p) => p.y);
        const minX = Math.max(0, Math.min(...xs) - 0.005);
        const maxX = Math.min(1, Math.max(...xs) + 0.005);
        const minY = Math.max(0, Math.min(...ys) - 0.005);
        const maxY = Math.min(1, Math.max(...ys) + 0.005);
        const boxW = Math.max(0.02, maxX - minX);
        const boxH = Math.max(0.02, maxY - minY);

        const normPts = pts.map((p) => ({
          nx: Math.max(0, Math.min(1, (p.x - minX) / boxW)),
          ny: Math.max(0, Math.min(1, (p.y - minY) / boxH)),
        }));

        const id = makeUid('pen');
        const newPen: PdfPageOverlayItem = {
          id,
          kind: 'pen',
          pageNumber: currentPage,
          x: minX,
          y: minY,
          width: boxW,
          height: boxH,
          points: normPts,
          strokeHex: activeColor,
          strokeWidthPt,
          opacity: 1,
        };
        commitItems((prev) => [...prev, newPen]);
        setSelectedId(id);
        setToolMode('select');
      }
      setDragState(null);
    }
  }, [activeColor, commitItems, currentPage, dragState, highlightColor, strokeWidthPt]);

  // Signature Pad drawing handlers
  const handleSigPadDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pad = sigPadCanvasRef.current;
    if (!pad) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = pad.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * pad.width;
    const y = ((e.clientY - rect.top) / rect.height) * pad.height;
    sigDrawingRef.current = { drawing: true, lastX: x, lastY: y };
  };

  const handleSigPadMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!sigDrawingRef.current.drawing) return;
    const pad = sigPadCanvasRef.current;
    if (!pad) return;
    const ctx = pad.getContext('2d');
    if (!ctx) return;
    const rect = pad.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * pad.width;
    const y = ((e.clientY - rect.top) / rect.height) * pad.height;
    ctx.strokeStyle = sigInkColor;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(sigDrawingRef.current.lastX, sigDrawingRef.current.lastY);
    ctx.lineTo(x, y);
    ctx.stroke();
    sigDrawingRef.current.lastX = x;
    sigDrawingRef.current.lastY = y;
    setSigHasStrokes(true);
  };

  const handleSigPadUp = () => {
    sigDrawingRef.current.drawing = false;
  };

  // Export & apply edits into downloadable PDF
  const handleExportPdf = async () => {
    if (!sourceBytes) return;
    setExporting(true);
    setErrorMsg(null);

    try {
      const updatesArray = Object.values(formUpdates);
      const { bytes, report } = await applyPdfEditorEdits(sourceBytes, {
        items,
        formUpdates: updatesArray,
        flattenForms: flattenOnExport,
        repairStructure: true,
        renderUnicodeText: renderUnicodeTextStampToPng,
      });

      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const cleanBase = sourceName.replace(/\.pdf$/i, '') || 'document';
      const outName = `${cleanBase}-edited.pdf`;

      setExportResult((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return { bytes, url, fileName: outName, report };
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('فشل تصدير ملف PDF.', 'Failed exporting edited PDF.'));
    } finally {
      setExporting(false);
    }
  };

  const pageItems = useMemo(
    () => items.filter((it) => it.pageNumber === currentPage),
    [items, currentPage]
  );

  const selectedItem = useMemo(
    () => items.find((it) => it.id === selectedId) ?? null,
    [items, selectedId]
  );

  const allNotes = useMemo(
    () => items.filter((it): it is PdfNoteOverlayItem => it.kind === 'note'),
    [items]
  );

  const updateSelectedItem = useCallback(
    (patch: Partial<PdfPageOverlayItem>) => {
      if (!selectedId) return;
      setItems((prev) =>
        prev.map((it) => (it.id === selectedId ? ({ ...it, ...patch } as PdfPageOverlayItem) : it))
      );
    },
    [selectedId]
  );

  const deleteSelectedItem = useCallback(() => {
    if (!selectedId) return;
    commitItems((prev) => prev.filter((it) => it.id !== selectedId));
    setSelectedId(null);
  }, [commitItems, selectedId]);

  const PrevIcon = lang === 'ar' ? ChevronRight : ChevronLeft;
  const NextIcon = lang === 'ar' ? ChevronLeft : ChevronRight;

  // Tool Dock definitions
  const dockButtons: Array<{
    mode: PdfEditorToolMode;
    labelAr: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { mode: 'select', labelAr: 'تحديد / نسخ', labelEn: 'Select / Copy', icon: MousePointer2 },
    { mode: 'text', labelAr: 'طبقة نص', labelEn: 'Text Layer', icon: Type },
    { mode: 'signature', labelAr: 'توقيع', labelEn: 'Signature', icon: FileSignature },
    { mode: 'image', labelAr: 'صورة / شعار', labelEn: 'Image / Logo', icon: ImagePlus },
    { mode: 'highlight', labelAr: 'تظليل', labelEn: 'Highlight', icon: Highlighter },
    { mode: 'underline', labelAr: 'تسطير', labelEn: 'Underline', icon: Underline },
    { mode: 'strikeout', labelAr: 'شطب', labelEn: 'Strikeout', icon: Strikethrough },
    { mode: 'note', labelAr: 'تعليق', labelEn: 'Comment', icon: MessageSquare },
    { mode: 'pen', labelAr: 'قلم حر', labelEn: 'Pen', icon: PenTool },
    { mode: 'rect', labelAr: 'مربع', labelEn: 'Rectangle', icon: Square },
    { mode: 'ellipse', labelAr: 'دائرة', labelEn: 'Ellipse', icon: Circle },
    { mode: 'arrow', labelAr: 'سهم', labelEn: 'Arrow', icon: ArrowUpRight },
    { mode: 'form-text', labelAr: 'حقل نص', labelEn: 'Text Field', icon: FormInput },
    { mode: 'form-checkbox', labelAr: 'خانة اختيار', labelEn: 'Checkbox', icon: CheckSquare },
    { mode: 'form-signature', labelAr: 'حقل توقيع', labelEn: 'Sig Field', icon: FilePlus2 },
  ];

  const pageAspectRatio = renderedPage
    ? renderedPage.pageWidthPt / Math.max(1, renderedPage.pageHeightPt)
    : 595.28 / 841.89;

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-5 shadow-sm space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          void handlePdfUpload(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={insertImgInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          void handleInsertImageFile(e.target.files?.[0], false);
          e.target.value = '';
        }}
      />
      <input
        ref={insertSigImgInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          void handleInsertImageFile(e.target.files?.[0], true);
          e.target.value = '';
        }}
      />

      {/* Empty Upload State */}
      {!sourceBytes ? (
        <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] p-8 text-center">
          <div className="mx-auto max-w-xl space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
              <FileSignature className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {initialTab === 'sign'
                ? t('توقيع ملفات PDF بالرسم الحر أو صورة التوقيع', 'Sign PDF with Handwritten Pad or Signature Image')
                : t('محرر PDF المتكامل: نصوص، تعليقات، أشكال، نماذج، وتوقيع', 'Interactive PDF Editor: Overlays, Annotations, Forms & Sign-Off')}
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {t(
                'معالجة 100% محليًا في متصفحك: تحديد ونسخ النصوص القابلة للتحديد، إضافة طبقات نص عربي/إنجليزي، تظليل وتسطير وشطب، رسم بالقلم وأشكال، تعبئة وإنشاء حقول النماذج والتوقيع.',
                '100% browser-local workspace: select & copy embedded text, add Arabic/English text layers, highlight/underline/strike, sketch shapes, draw signatures, and fill or build AcroForm fields.'
              )}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loadingPdf}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--btn-primary)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--btn-primary-hover)] disabled:opacity-60"
              >
                <Upload className="h-4 w-4" />
                <span>{loadingPdf ? t('جارٍ القراءة...', 'Loading...') : t('رفع ملف PDF من جهازك', 'Upload PDF Document')}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleLoadSamplePdf()}
                disabled={loadingPdf}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent-text)] disabled:opacity-60"
              >
                <span>{t('تحميل نموذج عقد تفاعلي للتجربة', 'Load Interactive Sample Contract')}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Top Document Bar + Honest Technical Edit Mode Notice */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-text)]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t('ملف آخر', 'Open PDF')}</span>
              </button>
              <div className="text-xs">
                <span className="font-semibold text-[var(--text-primary)]">{sourceName}</span>
                <span className="mx-2 text-[var(--text-muted)]">·</span>
                <span className="text-[var(--text-secondary)]">
                  {formatBytes(sourceBytes.byteLength)} · {pageCount} {t('صفحات', 'pages')}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-text)] disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t('تراجع', 'Undo')}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleExportPdf()}
                disabled={exporting}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--btn-primary)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--btn-primary-hover)] disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {exporting
                    ? t('جارٍ التصدير...', 'Exporting...')
                    : t('تطبيق وتنزيل PDF المعدّل', 'Apply & Export PDF')}
                </span>
              </button>
            </div>
          </div>

          {/* Honest Technical Notice: Text Overlay vs Structural Original Text */}
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-sky-500/35 bg-sky-500/5 px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
              <div>
                <strong className="text-[var(--text-primary)]">
                  {t('التمييز الصادق في التحرير: ', 'Honest Edit Scope: ')}
                </strong>
                {t(
                  'أداة «طبقة نص» تضيف طبقة نص جديدة فوق الصفحة (دون الادعاء بأنها تعديل أو حذف للنص الأصلي المضغوط بالخطوط المضمنة). يمكنك تحديد ونسخ النص الأصلي أو تعديل حقول النماذج التفاعلية أدناه مباشرة.',
                  '"Text Layer" places new text overlays cleanly onto pages without pretending white boxes delete embedded PDF glyph streams. Use Select mode to copy original text or update AcroForm fields directly.'
                )}
              </div>
            </div>
            {renderedPage && (
              <span
                className={`shrink-0 rounded-md px-2 py-0.5 font-medium ${
                  renderedPage.hasSelectableText
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-amber-500/15 text-amber-400'
                }`}
              >
                {renderedPage.hasSelectableText
                  ? t(`الصفحة ${currentPage}: نص قابل للتحديد (${renderedPage.textSpans.length} مقطع)`, `Page ${currentPage}: Selectable text (${renderedPage.textSpans.length} runs)`)
                  : t(`الصفحة ${currentPage}: صفحة مصوّرة دون نص مضمن`, `Page ${currentPage}: Raster/scanned without text layer`)}
              </span>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-medium text-red-400">
              {errorMsg}
            </div>
          )}

          {/* Export Report Banner when Ready */}
          {exportResult && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs">
              <div className="space-y-1">
                <div className="font-bold text-emerald-400">
                  {t('تم تجهيز ملف PDF المعدّل بنجاح داخل المتصفح', 'Edited PDF built cleanly in browser memory')}
                </div>
                <div className="flex flex-wrap gap-3 text-[var(--text-secondary)]">
                  <span>{t('الحجم قبل:', 'Before:')} <strong>{formatBytes(exportResult.report.originalBytes)}</strong></span>
                  <span>{t('الحجم بعد:', 'After:')} <strong>{formatBytes(exportResult.report.outputBytes)}</strong></span>
                  <span>{t('نصوص:', 'Text:')} <strong>{exportResult.report.addedTextCount}</strong></span>
                  <span>{t('تواقيع/صور:', 'Sign/Img:')} <strong>{exportResult.report.addedSignatureCount + exportResult.report.addedImageCount}</strong></span>
                  <span>{t('تعليقات/تظليل:', 'Notes/Marks:')} <strong>{exportResult.report.addedNoteCount + exportResult.report.addedMarkupCount}</strong></span>
                  <span>{t('حقول نماذج:', 'Forms:')} <strong>{exportResult.report.createdFormFieldCount + exportResult.report.updatedFormFieldCount}</strong></span>
                </div>
              </div>
              <a
                href={exportResult.url}
                download={exportResult.fileName}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-500"
              >
                <Download className="h-4 w-4" />
                <span>{t('تنزيل الملف الناتج', 'Download Output PDF')}</span>
              </a>
              <div className="w-full pt-1">
                <WorkflowHandoffBar
                  kind="pdf"
                  sourceLabel={exportResult.fileName}
                  getFiles={async () => {
                    const resp = await fetch(exportResult.url);
                    const blob = await resp.blob();
                    return [new File([blob], exportResult.fileName, { type: 'application/pdf' })];
                  }}
                />
              </div>
            </div>
          )}

          {/* Tool Dock Bar */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2">
            {dockButtons.map((btn) => {
              const Icon = btn.icon;
              const active = toolMode === btn.mode;
              return (
                <button
                  key={btn.mode}
                  type="button"
                  onClick={() => {
                    if (btn.mode === 'image') {
                      insertImgInputRef.current?.click();
                      return;
                    }
                    setToolMode(btn.mode);
                    if (btn.mode === 'signature' && !savedSignatureDataUrl) {
                      setInspectorTab('signature');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-[var(--btn-primary)] text-white shadow-sm'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t(btn.labelAr, btn.labelEn)}</span>
                </button>
              );
            })}
          </div>

          {/* 3-Column Independent Document Workspace: Thumbnails | Interactive Page Canvas | Inspector */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
            {/* 1. Thumbnails Strip (2 cols) */}
            <aside className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 lg:col-span-2">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
                <span>{t('الصفحات', 'Pages')}</span>
                <span>{pageCount}</span>
              </div>
              <div className="flex gap-2 overflow-x-auto lg:max-h-[680px] lg:flex-col lg:overflow-y-auto">
                {Array.from({ length: pageCount }, (_, i) => i + 1).map((pNum) => {
                  const thumbUrl = thumbnails[pNum - 1];
                  const itemCount = items.filter((it) => it.pageNumber === pNum).length;
                  const active = pNum === currentPage;
                  return (
                    <button
                      key={pNum}
                      type="button"
                      onClick={() => setCurrentPage(pNum)}
                      className={`shrink-0 rounded-lg border p-1.5 text-center transition ${
                        active
                          ? 'border-[var(--accent-text)] bg-[var(--purple-panel)]/30'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--text-muted)]'
                      }`}
                    >
                      <div className="aspect-[3/4] w-20 lg:w-full overflow-hidden rounded bg-white flex items-center justify-center">
                        {thumbUrl ? (
                          <img src={thumbUrl} alt={`Page ${pNum}`} className="h-full w-full object-contain" />
                        ) : (
                          <span className="text-[10px] text-zinc-400">#{pNum}</span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center justify-between px-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                        <span>P{pNum}</span>
                        {itemCount > 0 && (
                          <span className="rounded bg-[var(--btn-primary)]/20 px-1 text-[var(--accent-text)]">
                            +{itemCount}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* 2. Interactive Center Stage (6 cols) */}
            <div className="flex flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 lg:sticky lg:top-[72px] lg:col-span-6 lg:self-start">
              {/* Stage Subheader: Page Switcher + Zoom + Quick Full-Page Text Copy */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5 text-xs">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-[var(--text-primary)] disabled:opacity-40"
                    aria-label={t('الصفحة السابقة', 'Previous Page')}
                  >
                    <PrevIcon className="h-4 w-4" />
                  </button>
                  <span className="px-2 font-semibold text-[var(--text-primary)]">
                    {t(`صفحة ${currentPage} من ${pageCount}`, `Page ${currentPage} / ${pageCount}`)}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= pageCount}
                    onClick={() => setCurrentPage((p) => Math.min(pageCount, p + 1))}
                    className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-[var(--text-primary)] disabled:opacity-40"
                    aria-label={t('الصفحة التالية', 'Next Page')}
                  >
                    <NextIcon className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {renderedPage?.hasSelectableText && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopySelectedPdfText(
                          renderedPage.textSpans.map((s) => s.str).join(' ')
                        )
                      }
                      className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-text)]"
                    >
                      {copiedBanner ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedBanner ? t('تم النسخ!', 'Copied!') : t('نسخ نص الصفحة', 'Copy Page Text')}</span>
                    </button>
                  )}

                  <div className="flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5">
                    <button
                      type="button"
                      onClick={() => setZoomPct((z) => Math.max(70, z - 15))}
                      className="p-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      aria-label={t('تصغير', 'Zoom Out')}
                    >
                      <ZoomOut className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-10 text-center text-[11px] font-medium text-[var(--text-primary)]">
                      {zoomPct}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoomPct((z) => Math.min(160, z + 15))}
                      className="p-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      aria-label={t('تكبير', 'Zoom In')}
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Floating Quick Toolbar when native PDF text is highlighted with mouse */}
              {selectedPdfText && (
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs">
                  <span className="truncate max-w-[240px] font-medium text-[var(--text-primary)]">
                    “{selectedPdfText}”
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopySelectedPdfText()}
                      className="rounded bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent-text)]"
                    >
                      {t('نسخ', 'Copy')}
                    </button>
                    {selectedSpanBoxes.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => applyMarkupToSelectedSpans('highlight')}
                          className="rounded bg-yellow-400/90 px-2 py-1 text-[11px] font-semibold text-zinc-900"
                        >
                          {t('تظليل', 'Highlight')}
                        </button>
                        <button
                          type="button"
                          onClick={() => applyMarkupToSelectedSpans('underline')}
                          className="rounded bg-blue-600 px-2 py-1 text-[11px] font-semibold text-white"
                        >
                          {t('تسطير', 'Underline')}
                        </button>
                        <button
                          type="button"
                          onClick={() => applyMarkupToSelectedSpans('strikeout')}
                          className="rounded bg-red-600 px-2 py-1 text-[11px] font-semibold text-white"
                        >
                          {t('شطب', 'Strike')}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Scrollable Page Viewport */}
              <div className="flex-1 overflow-auto rounded-lg bg-zinc-900/40 p-3 flex justify-center">
                <div
                  ref={stageContainerRef}
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  onMouseUp={handleTextLayerMouseUp}
                  style={{
                    width: `${zoomPct}%`,
                    maxWidth: `${Math.round(680 * (zoomPct / 100))}px`,
                    aspectRatio: String(pageAspectRatio),
                  }}
                  className={`relative shrink-0 select-none overflow-hidden rounded bg-white shadow-xl ${
                    toolMode === 'select' ? 'cursor-default' : 'cursor-crosshair'
                  }`}
                >
                  {renderedPage && (
                    <img
                      src={renderedPage.imageDataUrl}
                      alt={`Page ${currentPage}`}
                      draggable={false}
                      data-stage-bg="true"
                      className="h-full w-full object-contain pointer-events-none select-none"
                    />
                  )}

                  {/* Selectable Native PDF Text Layer */}
                  {toolMode === 'select' && renderedPage && renderedPage.textSpans.length > 0 && (
                    <div
                      dir="ltr"
                      className="absolute inset-0 z-10 select-text"
                      aria-label={t('طبقة النص القابل للتحديد', 'Selectable PDF text layer')}
                    >
                      {renderedPage.textSpans.map((sp) => (
                        <span
                          key={sp.id}
                          data-pdf-span-id={sp.id}
                          style={{
                            left: `${sp.x * 100}%`,
                            top: `${sp.y * 100}%`,
                            width: `${sp.width * 100}%`,
                            height: `${sp.height * 100}%`,
                            fontSize: `${Math.max(8, Math.round(sp.fontSizeNorm * 680 * (zoomPct / 100)))}px`,
                          }}
                          className="absolute overflow-hidden whitespace-nowrap leading-none text-transparent selection:bg-violet-500/30"
                        >
                          {sp.str}{' '}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Existing AcroForm Interactive Highlights */}
                  {formFields.map((field) =>
                    field.widgets
                      .filter((w) => w.pageNumber === currentPage)
                      .map((w, idx) => (
                        <button
                          key={`${field.name}-${idx}`}
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setInspectorTab('forms');
                          }}
                          title={`${field.name} (${field.kind})`}
                          style={{
                            left: `${w.box.x * 100}%`,
                            top: `${w.box.y * 100}%`,
                            width: `${w.box.width * 100}%`,
                            height: `${w.box.height * 100}%`,
                          }}
                          className="absolute z-15 rounded border border-dashed border-sky-500/70 bg-sky-400/10 hover:bg-sky-400/20"
                        />
                      ))
                  )}

                  {/* Live Rubber-Band Preview while Dragging Shape / Markup / Pen */}
                  {dragState?.mode === 'draw-box' && (
                    <div
                      style={{
                        left: `${Math.min(dragState.startX, dragState.currX) * 100}%`,
                        top: `${Math.min(dragState.startY, dragState.currY) * 100}%`,
                        width: `${Math.abs(dragState.currX - dragState.startX) * 100}%`,
                        height: `${Math.max(0.02, Math.abs(dragState.currY - dragState.startY)) * 100}%`,
                      }}
                      className="pointer-events-none absolute z-30 border-2 border-dashed border-[var(--accent-text)] bg-[var(--btn-primary)]/15"
                    />
                  )}
                  {dragState?.mode === 'draw-pen' && dragState.points.length >= 2 && (
                    <svg
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-0 z-30 h-full w-full"
                    >
                      <polyline
                        fill="none"
                        stroke={activeColor}
                        strokeWidth={0.7}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={dragState.points.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
                      />
                    </svg>
                  )}

                  {/* Placed Overlay Items + 8 Transform Resize Handles */}
                  {pageItems.map((item) => {
                    const isSelected = item.id === selectedId;
                    const noteNum =
                      item.kind === 'note'
                        ? allNotes.findIndex((n) => n.id === item.id) + 1
                        : 0;
                    return (
                      <div
                        key={item.id}
                        onPointerDown={(e) => {
                          if (toolMode !== 'select') return;
                          e.stopPropagation();
                          setSelectedId(item.id);
                          setInspectorTab('props');
                          const pt = getNormalizedPoint(e.clientX, e.clientY);
                          e.currentTarget.setPointerCapture(e.pointerId);
                          setDragState({
                            mode: 'move',
                            itemId: item.id,
                            startX: pt.x,
                            startY: pt.y,
                            origBox: {
                              x: item.x,
                              y: item.y,
                              width: item.width,
                              height: item.height,
                            },
                          });
                        }}
                        style={{
                          left: `${item.x * 100}%`,
                          top: `${item.y * 100}%`,
                          width: `${item.width * 100}%`,
                          height: `${item.height * 100}%`,
                          opacity: item.opacity,
                        }}
                        className={`absolute z-20 ${
                          toolMode === 'select' ? 'cursor-move' : 'pointer-events-none'
                        } ${isSelected ? 'ring-2 ring-[var(--accent-text)]' : ''}`}
                      >
                        {item.kind === 'text' && (
                          <div
                            dir="auto"
                            style={{
                              color: item.colorHex,
                              backgroundColor: item.backgroundHex ?? 'transparent',
                              fontSize: `${Math.max(9, Math.round(item.fontSizePt * 0.9 * (zoomPct / 100)))}px`,
                              textAlign: item.align,
                            }}
                            className="h-full w-full overflow-hidden p-1 font-semibold leading-snug whitespace-pre-wrap"
                          >
                            {item.text}
                          </div>
                        )}

                        {(item.kind === 'image' || item.kind === 'signature') && (
                          <img
                            src={item.imageDataUrl}
                            alt={item.label}
                            draggable={false}
                            className="h-full w-full object-contain pointer-events-none"
                          />
                        )}

                        {item.kind === 'highlight' && (
                          <div
                            style={{ backgroundColor: item.colorHex }}
                            className="h-full w-full rounded-sm mix-blend-multiply"
                          />
                        )}

                        {item.kind === 'underline' && (
                          <div className="flex h-full w-full items-end">
                            <div
                              style={{ backgroundColor: item.colorHex, height: `${Math.max(2, item.strokeWidthPt)}px` }}
                              className="w-full"
                            />
                          </div>
                        )}

                        {item.kind === 'strikeout' && (
                          <div className="flex h-full w-full items-center">
                            <div
                              style={{ backgroundColor: item.colorHex, height: `${Math.max(2, item.strokeWidthPt)}px` }}
                              className="w-full"
                            />
                          </div>
                        )}

                        {item.kind === 'note' && (
                          <div
                            style={{ backgroundColor: item.colorHex }}
                            title={item.text}
                            className="flex h-full w-full items-center justify-center rounded-full border-2 border-white text-[10px] font-bold text-white shadow"
                          >
                            #{noteNum}
                          </div>
                        )}

                        {item.kind === 'shape' && (
                          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible">
                            {item.shapeType === 'rect' && (
                              <rect
                                x="2"
                                y="2"
                                width="96"
                                height="96"
                                fill={item.fillHex ?? 'none'}
                                fillOpacity={item.fillHex ? 0.28 : 0}
                                stroke={item.strokeHex}
                                strokeWidth={item.strokeWidthPt * 1.4}
                              />
                            )}
                            {item.shapeType === 'ellipse' && (
                              <ellipse
                                cx="50"
                                cy="50"
                                rx="48"
                                ry="48"
                                fill={item.fillHex ?? 'none'}
                                fillOpacity={item.fillHex ? 0.28 : 0}
                                stroke={item.strokeHex}
                                strokeWidth={item.strokeWidthPt * 1.4}
                              />
                            )}
                            {item.shapeType === 'arrow' && (
                              <g stroke={item.strokeHex} strokeWidth={item.strokeWidthPt * 1.6} strokeLinecap="round">
                                <line x1="2" y1="50" x2="96" y2="50" />
                                <line x1="96" y1="50" x2="74" y2="18" />
                                <line x1="96" y1="50" x2="74" y2="82" />
                              </g>
                            )}
                          </svg>
                        )}

                        {item.kind === 'pen' && (
                          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible">
                            <polyline
                              fill="none"
                              stroke={item.strokeHex}
                              strokeWidth={item.strokeWidthPt * 1.6}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              points={item.points.map((p) => `${p.nx * 100},${p.ny * 100}`).join(' ')}
                            />
                          </svg>
                        )}

                        {item.kind === 'form-field' && (
                          <div className="flex h-full w-full items-center justify-between rounded border border-dashed border-violet-600 bg-violet-50/80 px-2 text-[10px] font-semibold text-violet-900">
                            <span className="truncate">
                              {item.fieldType === 'checkbox'
                                ? item.checked
                                  ? '☑'
                                  : '☐'
                                : item.fieldType === 'signature'
                                  ? `✍ ${item.fieldName}`
                                  : item.defaultValue || `[${item.fieldName}]`}
                            </span>
                          </div>
                        )}

                        {/* 8 Resize Handles */}
                        {isSelected &&
                          toolMode === 'select' &&
                          HANDLES.map((h) => (
                            <span
                              key={h}
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                const pt = getNormalizedPoint(e.clientX, e.clientY);
                                (e.target as HTMLElement).setPointerCapture(e.pointerId);
                                setDragState({
                                  mode: h,
                                  itemId: item.id,
                                  startX: pt.x,
                                  startY: pt.y,
                                  origBox: {
                                    x: item.x,
                                    y: item.y,
                                    width: item.width,
                                    height: item.height,
                                  },
                                });
                              }}
                              style={getHandlePositionStyle(h)}
                              className="absolute z-30 h-2.5 w-2.5 rounded-sm border border-white bg-[var(--accent-text)] shadow"
                            />
                          ))}
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="mt-3 flex w-full flex-wrap items-center justify-end border-t border-[var(--border-subtle)] pt-3">
                <HistoryControls
                  canUndo={history.length > 0}
                  canRedo={future.length > 0}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  historyCount={history.length}
                  futureCount={future.length}
                  compact
                />
              </div>
            </div>

            {/* 3. Right Context Inspector (4 cols) */}
            <aside className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 lg:col-span-4 space-y-4">
              {/* Inspector Sub-tabs */}
              <div className="grid grid-cols-4 gap-1 rounded-lg bg-[var(--bg-surface)] p-1 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setInspectorTab('props')}
                  className={`rounded-md py-1.5 transition ${
                    inspectorTab === 'props'
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t('الخصائص', 'Props')}
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorTab('signature')}
                  className={`rounded-md py-1.5 transition ${
                    inspectorTab === 'signature'
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t('التوقيع', 'Sign')}
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorTab('forms')}
                  className={`rounded-md py-1.5 transition ${
                    inspectorTab === 'forms'
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t('النماذج', 'Forms')} ({formFields.length})
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorTab('notes')}
                  className={`rounded-md py-1.5 transition ${
                    inspectorTab === 'notes'
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t('ملاحظات', 'Notes')} ({allNotes.length})
                </button>
              </div>

              {/* TAB 1: Element Properties + Global Brush/Color Settings */}
              {inspectorTab === 'props' && (
                <div className="space-y-4">
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-2.5 text-xs">
                    <div className="font-semibold text-[var(--text-primary)]">
                      {t('إعدادات الرسم والنص الافتراضية', 'Default Brush & Text Style')}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <label className="space-y-1">
                        <span className="text-[11px] text-[var(--text-secondary)]">{t('لون الأداة', 'Stroke / Ink')}</span>
                        <input
                          type="color"
                          value={activeColor}
                          onChange={(e) => setActiveColor(e.target.value)}
                          className="h-8 w-full cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-[var(--text-secondary)]">{t('لون التظليل', 'Highlight')}</span>
                        <input
                          type="color"
                          value={highlightColor}
                          onChange={(e) => setHighlightColor(e.target.value)}
                          className="h-8 w-full cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-[var(--text-secondary)]">{t('سُمك الخط', 'Stroke pt')}</span>
                        <input
                          type="number"
                          min={1}
                          max={12}
                          step={0.5}
                          value={strokeWidthPt}
                          onChange={(e) => setStrokeWidthPt(Number(e.target.value) || 2)}
                          className="h-8 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 text-xs text-[var(--text-primary)]"
                        />
                      </label>
                    </div>
                  </div>

                  {!selectedItem ? (
                    <p className="rounded-lg border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-muted)]">
                      {t(
                        'اختر أي عنصر على الصفحة لتعديل خصائصه وتحريكه وتغيير حجمه بمقابض التحكم الثمانية.',
                        'Select any added overlay element on the page to edit its properties or drag/resize with its 8 handles.'
                      )}
                    </p>
                  ) : (
                    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[var(--text-primary)]">
                          {t('تعديل العنصر المحدد', 'Edit Selected Item')} ({selectedItem.kind})
                        </span>
                        <button
                          type="button"
                          onClick={deleteSelectedItem}
                          className="inline-flex items-center gap-1 rounded bg-red-500/15 px-2 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-500/25"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>{t('حذف', 'Delete')}</span>
                        </button>
                      </div>

                      {selectedItem.kind === 'text' && (
                        <>
                          <label className="block space-y-1">
                            <span className="text-[var(--text-secondary)]">{t('النص (عربي / إنجليزي)', 'Text (AR / EN)')}</span>
                            <textarea
                              rows={3}
                              dir="auto"
                              value={selectedItem.text}
                              onChange={(e) => updateSelectedItem({ text: e.target.value })}
                              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2 text-xs text-[var(--text-primary)]"
                            />
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <label className="space-y-1">
                              <span className="text-[var(--text-secondary)]">{t('حجم الخط', 'Font Size')}</span>
                              <input
                                type="number"
                                min={8}
                                max={64}
                                value={selectedItem.fontSizePt}
                                onChange={(e) =>
                                  updateSelectedItem({ fontSizePt: Math.max(8, Number(e.target.value) || 14) })
                                }
                                className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[var(--text-secondary)]">{t('لون النص', 'Color')}</span>
                              <input
                                type="color"
                                value={selectedItem.colorHex}
                                onChange={(e) => updateSelectedItem({ colorHex: e.target.value })}
                                className="h-8 w-full cursor-pointer rounded border border-[var(--border-subtle)]"
                              />
                            </label>
                          </div>
                        </>
                      )}

                      {selectedItem.kind === 'note' && (
                        <>
                          <label className="block space-y-1">
                            <span className="text-[var(--text-secondary)]">{t('اسم المراجع', 'Author')}</span>
                            <input
                              type="text"
                              value={selectedItem.author}
                              onChange={(e) => updateSelectedItem({ author: e.target.value })}
                              className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[var(--text-secondary)]">{t('نص التعليق', 'Comment')}</span>
                            <textarea
                              rows={3}
                              dir="auto"
                              value={selectedItem.text}
                              onChange={(e) => updateSelectedItem({ text: e.target.value })}
                              className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2 text-xs text-[var(--text-primary)]"
                            />
                          </label>
                        </>
                      )}

                      {selectedItem.kind === 'form-field' && (
                        <>
                          <label className="block space-y-1">
                            <span className="text-[var(--text-secondary)]">{t('اسم الحقل البرمجي', 'AcroForm Field Name')}</span>
                            <input
                              type="text"
                              dir="ltr"
                              value={selectedItem.fieldName}
                              onChange={(e) => updateSelectedItem({ fieldName: e.target.value })}
                              className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                            />
                          </label>
                          {selectedItem.fieldType === 'text' && (
                            <label className="block space-y-1">
                              <span className="text-[var(--text-secondary)]">{t('القيمة الافتراضية', 'Default Value')}</span>
                              <input
                                type="text"
                                value={selectedItem.defaultValue}
                                onChange={(e) => updateSelectedItem({ defaultValue: e.target.value })}
                                className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
                              />
                            </label>
                          )}
                          {selectedItem.fieldType === 'checkbox' && (
                            <label className="flex items-center gap-2 pt-1">
                              <input
                                type="checkbox"
                                checked={selectedItem.checked}
                                onChange={(e) => updateSelectedItem({ checked: e.target.checked })}
                              />
                              <span className="text-[var(--text-primary)]">{t('مُعلّم افتراضيًا', 'Checked by default')}</span>
                            </label>
                          )}
                        </>
                      )}

                      <label className="block space-y-1">
                        <span className="text-[var(--text-secondary)]">
                          {t('الشفافية:', 'Opacity:')} {Math.round(selectedItem.opacity * 100)}%
                        </span>
                        <input
                          type="range"
                          min={0.1}
                          max={1}
                          step={0.05}
                          value={selectedItem.opacity}
                          onChange={(e) => updateSelectedItem({ opacity: Number(e.target.value) })}
                          className="w-full"
                        />
                      </label>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: Signature Studio (Freehand Draw + Image Upload + Honesty Disclaimer) */}
              {inspectorTab === 'signature' && (
                <div className="space-y-3 text-xs">
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[var(--text-primary)]">
                        {t('لوحة التوقيع بالرسم الحر', 'Handwritten Signature Pad')}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {['#0F172A', '#1D4ED8', '#C209C1'].map((ink) => (
                          <button
                            key={ink}
                            type="button"
                            onClick={() => setSigInkColor(ink)}
                            style={{ backgroundColor: ink }}
                            className={`h-4 w-4 rounded-full border ${
                              sigInkColor === ink ? 'ring-2 ring-[var(--accent-text)] border-white' : 'border-zinc-500'
                            }`}
                            aria-label={ink}
                          />
                        ))}
                      </div>
                    </div>

                    <canvas
                      ref={sigPadCanvasRef}
                      width={420}
                      height={170}
                      onPointerDown={handleSigPadDown}
                      onPointerMove={handleSigPadMove}
                      onPointerUp={handleSigPadUp}
                      className="w-full h-36 touch-none rounded-lg border border-dashed border-zinc-400 bg-white cursor-crosshair"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => savePadSignatureAndPlace(true)}
                        disabled={!sigHasStrokes}
                        className="flex-1 rounded-lg bg-[var(--btn-primary)] px-3 py-2 font-semibold text-white hover:bg-[var(--btn-primary-hover)] disabled:opacity-40"
                      >
                        {t('إدراج التوقيع في الصفحة', 'Insert Signature onto Page')}
                      </button>
                      <button
                        type="button"
                        onClick={clearSignaturePad}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        <Eraser className="h-3.5 w-3.5" />
                        <span>{t('مسح', 'Clear')}</span>
                      </button>
                    </div>
                  </div>

                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-2">
                    <div className="font-semibold text-[var(--text-primary)]">
                      {t('أو إدراج صورة توقيع جاهزة', 'Or Upload a Signature Image')}
                    </div>
                    <button
                      type="button"
                      onClick={() => insertSigImgInputRef.current?.click()}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] py-2 font-semibold text-[var(--text-primary)] hover:border-[var(--accent-text)]"
                    >
                      <ImagePlus className="h-4 w-4" />
                      <span>{t('اختيار صورة توقيع PNG / JPG', 'Upload Signature PNG / JPG')}</span>
                    </button>
                  </div>

                  <div className="rounded-lg border border-amber-500/35 bg-amber-500/5 p-2.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    <strong className="text-[var(--text-primary)]">{t('تنبيه مهني صادق:', 'Honest Signature Scope:')}</strong>{' '}
                    {t(
                      'هذا توقيع إلكتروني مرئي للاعتماد والمستندات، ولا يُعد توقيعًا رقميًا مشفرًا مؤهلًا قانونيًا (Qualified CA PKI Certificate) دون مزود مصادقة معتمد.',
                      'Visual electronic signatures confirm intent visually on PDFs but do not represent legally qualified CA-issued cryptographic PKI certificates.'
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: AcroForm Inspector & Form Builder */}
              {inspectorTab === 'forms' && (
                <div className="space-y-3 text-xs">
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-2">
                    <div className="font-bold text-[var(--text-primary)]">
                      {t('إنشاء حقول نماذج PDF جديدة', 'Create New Interactive PDF Form Fields')}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setToolMode('form-text')}
                        className="rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] py-1.5 text-[11px] font-medium hover:border-[var(--accent-text)]"
                      >
                        + {t('حقل نص', 'Text')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setToolMode('form-checkbox')}
                        className="rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] py-1.5 text-[11px] font-medium hover:border-[var(--accent-text)]"
                      >
                        + {t('اختيار', 'Check')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setToolMode('form-signature')}
                        className="rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] py-1.5 text-[11px] font-medium hover:border-[var(--accent-text)]"
                      >
                        + {t('توقيع', 'Sig Box')}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-[380px] overflow-y-auto">
                    {formFields.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-[var(--border-subtle)] p-4 text-center text-[var(--text-muted)]">
                        {t('لا توجد حقول نماذج مسبقة داخل هذا الملف.', 'No pre-existing AcroForm fields detected in this PDF.')}
                      </p>
                    ) : (
                      formFields.map((field) => {
                        const pending = formUpdates[field.name];
                        const val = pending?.value ?? field.value;
                        const chk = pending?.checked ?? field.checked;
                        return (
                          <div
                            key={field.name}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                                {field.name}
                              </span>
                              <span className="rounded bg-[var(--bg-page)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]">
                                {field.kind}
                              </span>
                            </div>

                            {field.kind === 'text' && (
                              <input
                                type="text"
                                value={val}
                                disabled={field.isReadOnly}
                                onChange={(e) =>
                                  setFormUpdates((prev) => ({
                                    ...prev,
                                    [field.name]: { name: field.name, kind: 'text', value: e.target.value },
                                  }))
                                }
                                className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1 text-xs text-[var(--text-primary)]"
                              />
                            )}

                            {field.kind === 'checkbox' && (
                              <label className="flex items-center gap-2 text-xs text-[var(--text-primary)]">
                                <input
                                  type="checkbox"
                                  checked={chk}
                                  disabled={field.isReadOnly}
                                  onChange={(e) =>
                                    setFormUpdates((prev) => ({
                                      ...prev,
                                      [field.name]: { name: field.name, kind: 'checkbox', checked: e.target.checked },
                                    }))
                                  }
                                />
                                <span>{chk ? t('مُفعل', 'Checked') : t('غير مُفعل', 'Unchecked')}</span>
                              </label>
                            )}

                            {(field.kind === 'dropdown' || field.kind === 'radio' || field.kind === 'optionlist') && (
                              <select
                                value={val}
                                disabled={field.isReadOnly}
                                onChange={(e) =>
                                  setFormUpdates((prev) => ({
                                    ...prev,
                                    [field.name]: { name: field.name, kind: field.kind, value: e.target.value },
                                  }))
                                }
                                className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1 text-xs text-[var(--text-primary)]"
                              >
                                {field.options.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            )}

                            {field.kind === 'signature' && (
                              <div className="text-[11px] text-[var(--text-muted)]">
                                {t('حقل توقيع AcroForm موجود بالمستند', 'Existing AcroForm signature placeholder')}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  <label className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={flattenOnExport}
                      onChange={(e) => setFlattenOnExport(e.target.checked)}
                    />
                    <span>{t('تسوية الحقول (Flatten) بعد التصدير', 'Flatten form fields upon export')}</span>
                  </label>
                </div>
              )}

              {/* TAB 4: Comments & Notes Thread */}
              {inspectorTab === 'notes' && (
                <div className="space-y-2.5 text-xs">
                  {allNotes.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-[var(--border-subtle)] p-4 text-center text-[var(--text-muted)]">
                      {t(
                        'اختر أداة «تعليق» من الشريط العلوي ثم انقر على الصفحة لإضافة ملاحظة للمراجعة.',
                        'Pick the Comment tool above and click anywhere on the document to drop a review note.'
                      )}
                    </p>
                  ) : (
                    allNotes.map((note, idx) => (
                      <button
                        key={note.id}
                        type="button"
                        onClick={() => {
                          setCurrentPage(note.pageNumber);
                          setSelectedId(note.id);
                          setInspectorTab('props');
                        }}
                        className={`w-full rounded-lg border p-3 text-start transition ${
                          selectedId === note.id
                            ? 'border-[var(--accent-text)] bg-[var(--purple-panel)]/20'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--text-muted)]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-[var(--text-primary)]">
                            #{idx + 1} · {note.author}
                          </span>
                          <span className="text-[var(--text-muted)]">P{note.pageNumber}</span>
                        </div>
                        <p className="mt-1 text-[var(--text-secondary)]">{note.text}</p>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* Active Page Elements Summary Footer */}
              <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-muted)]">
                <span>
                  {t(`عناصر الصفحة ${currentPage}:`, `Page ${currentPage} overlays:`)} {pageItems.length}
                </span>
                {pageItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => commitItems((prev) => prev.filter((it) => it.pageNumber !== currentPage))}
                    className="inline-flex items-center gap-1 text-red-400 hover:underline"
                  >
                    <Minus className="h-3 w-3" />
                    <span>{t('مسح الصفحة', 'Clear page')}</span>
                  </button>
                )}
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
