import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ArrowDown,
  ArrowDownZA,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpAZ,
  Bold,
  ChevronDown,
  Combine,
  Download,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  FolderOpen,
  Grid,
  Grid3x3,
  Italic,
  LayoutGrid,
  LayoutTemplate,
  ListOrdered,
  Maximize2,
  Minus,
  PaintBucket,
  Paintbrush,
  PanelTop,
  Pencil,
  Percent,
  Plus,
  Printer,
  Replace,
  Ruler,
  ScanLine,
  Search,
  Split,
  Trash2,
  Type as TypeIcon,
  WrapText,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { useHistory } from '../../hooks/useHistory.ts';
import { HistoryControls } from './HistoryControls.tsx';
import { ExcelTableOcrModal } from './ExcelTableOcrModal.tsx';
import { ExcelTemplatesModal } from './ExcelTemplatesModal.tsx';
import { ShareToolMenu } from './ShareToolMenu.tsx';
import { exportExcelTableToPdf } from '../../lib/excelPdfExporter.ts';
import {
  AVAILABLE_FONTS,
  DEFAULT_COL_WIDTH,
  DEFAULT_ROW_HEIGHT,
  MAX_COLS,
  MAX_COL_WIDTH,
  MAX_ROWS,
  MAX_ROW_HEIGHT,
  MIN_COL_WIDTH,
  MIN_ROW_HEIGHT,
  NUM_FMT_CURRENCY,
  NUM_FMT_PERCENT,
  addColumn,
  addRow,
  adjustDecimalsInRange,
  applyBordersToRange,
  applyColumnWidthsToIndices,
  applyNumberFormatToRange,
  applyRowHeightsToIndices,
  applyStyleToRange,
  applyUniformColumnWidth,
  applyUniformRowHeight,
  autoFitColumnWidths,
  autoNumberColumn,
  canMoveColumn,
  canMoveRow,
  cellKey,
  clamp,
  cmToPx,
  colIndexToLetter,
  createBlankExcelSheetState,
  createDefaultExcelTableState,
  deleteColumn,
  deleteRow,
  exportWorkbookToXlsx,
  findMatchesInTable,
  findMergeForCell,
  formatValueWithNumFmt,
  isCellInRange,
  isMergeOrigin,
  mergeCellsInRange,
  moveColumn,
  moveRow,
  normalizeRange,
  pxToCm,
  replaceInTable,
  resizeGrid,
  sanitizeSheetName,
  setColumnWidth,
  setRowHeight,
  sortRowsByColumn,
  unmergeCellsInRange,
  updateCellValue,
  type CellAlign,
  type CellBorderLineStyle,
  type CellBorderStyle,
  type CellVerticalAlign,
  type ExcelCellStyle,
  type ExcelMergeRange,
  type ExcelTableState,
} from '../../lib/excelTableStudioEngine.ts';
import {
  importCsvTextToWorkbook,
  importXlsxBufferToWorkbook,
} from '../../lib/excelWorkbookIo.ts';
import { evaluateAllFormulas, isFormulaString } from '../../lib/excelFormulaEngine.ts';

interface SelectionState {
  startR: number;
  startC: number;
  endR: number;
  endC: number;
}

interface ResizeDragState {
  kind: 'col' | 'row';
  index: number;
  startPos: number;
  startSize: number;
  currentSize: number;
  clientX: number;
  clientY: number;
}

interface ContextMenuState {
  x: number;
  y: number;
  rowIdx: number;
  colIdx: number;
  target: 'cell' | 'row' | 'col';
}

const FONT_SIZES = [9, 10, 11, 12, 14, 16, 18, 20, 24, 28];

const QUICK_TEXT_COLORS = ['#111827', '#FFFFFF', '#4F46E5', '#0F766E', '#B91C1C', '#1D4ED8'];
const QUICK_BG_COLORS = ['#FFFFFF', '#F8FAFC', '#EEF2FF', '#DCFCE7', '#FEF3C7', '#1E1B4B'];

const COL_SELECT_CURSOR =
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16'%3E%3Cpath d='M8 15L2.5 8.5H6V1h4v7.5h3.5L8 15z' fill='%230f172a' stroke='%23ffffff' stroke-width='1.1'/%3E%3C/svg%3E") 8 15, s-resize`;
const ROW_SELECT_CURSOR_LTR =
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16'%3E%3Cpath d='M15 8L8.5 2.5V6H1v4h7.5v3.5L15 8z' fill='%230f172a' stroke='%23ffffff' stroke-width='1.1'/%3E%3C/svg%3E") 15 8, e-resize`;
const ROW_SELECT_CURSOR_RTL =
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16'%3E%3Cpath d='M1 8l6.5-5.5V6H15v4H7.5v3.5L1 8z' fill='%230f172a' stroke='%23ffffff' stroke-width='1.1'/%3E%3C/svg%3E") 1 8, w-resize`;

interface SizeDialogState {
  kind: 'col' | 'row';
  indices: number[];
  unit: 'px' | 'cm';
  valueDraft: string;
}

interface HeaderDragState {
  kind: 'col' | 'row';
  anchor: number;
  baseIndices: number[];
}

function makeRangeArray(a: number, b: number): number[] {
  const start = Math.min(a, b);
  const end = Math.max(a, b);
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

function formatIndexListLabel(indices: number[], kind: 'col' | 'row'): string {
  const sorted = [...new Set(indices)].sort((a, b) => a - b);
  if (sorted.length === 0) return '';
  const fmt = (i: number) => (kind === 'col' ? colIndexToLetter(i) : String(i + 1));
  if (sorted.length <= 4) return sorted.map(fmt).join(', ');
  return `${fmt(sorted[0])}..${fmt(sorted[sorted.length - 1])} (${sorted.length})`;
}

function formatRangeRef(sel: ExcelMergeRange): string {
  const start = `${colIndexToLetter(sel.c1)}${sel.r1 + 1}`;
  if (sel.r1 === sel.r2 && sel.c1 === sel.c2) return start;
  return `${start}:${colIndexToLetter(sel.c2)}${sel.r2 + 1}`;
}

interface SheetEntry {
  id: string;
  state: ExcelTableState;
}

let sheetUidCounter = 1;
function createSheetId(): string {
  sheetUidCounter += 1;
  return `sheet-${Date.now().toString(36)}-${sheetUidCounter}`;
}

function formatPrintHeaderFooterText(text: string): string {
  if (!text) return '';
  return text.replace(/&P/gi, '1').replace(/&N/gi, '1').replace(/&D/gi, new Date().toLocaleDateString());
}

export function ExcelTableStudioWorkbench() {
  const { lang, t } = useApp();

  const initialSheets = useMemo<SheetEntry[]>(
    () => [{ id: 'sheet-init-1', state: createDefaultExcelTableState(lang === 'ar' ? 'ar' : 'en') }],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const {
    state: sheets,
    set: setSheets,
    undo,
    redo,
    reset: resetSheets,
    canUndo,
    canRedo,
    historyCount,
    futureCount,
  } = useHistory<SheetEntry[]>(initialSheets, {
    maxSteps: 20,
    debounceMs: 0,
    allowInTextInputs: false,
  });

  const [activeSheetId, setActiveSheetId] = useState<string>(initialSheets[0].id);
  const [renamingSheet, setRenamingSheet] = useState<{ id: string; draft: string } | null>(null);
  const [isImportingFile, setIsImportingFile] = useState(false);

  const activeSheet = useMemo(
    () => sheets.find((s) => s.id === activeSheetId) ?? sheets[0],
    [sheets, activeSheetId]
  );
  const state = activeSheet.state;

  const set = useCallback(
    (
      updater: ExcelTableState | ((prev: ExcelTableState) => ExcelTableState),
      opts?: { immediate?: boolean }
    ) => {
      setSheets((prevSheets) => {
        const targetId = prevSheets.some((s) => s.id === activeSheetId)
          ? activeSheetId
          : prevSheets[0].id;
        let changed = false;
        const nextSheets = prevSheets.map((entry) => {
          if (entry.id !== targetId) return entry;
          const nextState =
            typeof updater === 'function'
              ? (updater as (p: ExcelTableState) => ExcelTableState)(entry.state)
              : updater;
          if (nextState === entry.state) return entry;
          changed = true;
          return { ...entry, state: nextState };
        });
        return changed ? nextSheets : prevSheets;
      }, opts);
    },
    [activeSheetId, setSheets]
  );

  useEffect(() => {
    if (!sheets.some((s) => s.id === activeSheetId) && sheets[0]) {
      setActiveSheetId(sheets[0].id);
    }
  }, [sheets, activeSheetId]);

  const [selection, setSelection] = useState<SelectionState>({
    startR: 1,
    startC: 0,
    endR: 1,
    endC: 0,
  });
  const [editingCell, setEditingCell] = useState<{ r: number; c: number; draft: string } | null>(null);
  const [isSelectingDrag, setIsSelectingDrag] = useState(false);
  const [resizeDrag, setResizeDrag] = useState<ResizeDragState | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfMenuOpen, setPdfMenuOpen] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<{ url: string; fileName: string } | null>(null);
  const [isOcrModalOpen, setIsOcrModalOpen] = useState(false);
  const [isTemplatesModalOpen, setIsTemplatesModalOpen] = useState(false);
  const [bordersMenuOpen, setBordersMenuOpen] = useState(false);
  const [borderColorDraft, setBorderColorDraft] = useState<string>('#475569');
  const [borderLineStyleDraft, setBorderLineStyleDraft] = useState<CellBorderLineStyle>('thin');
  const [sizingMenuOpen, setSizingMenuOpen] = useState(false);
  const [sizingUnit, setSizingUnit] = useState<'px' | 'cm'>('px');
  const [uniformColDraft, setUniformColDraft] = useState<string>(String(DEFAULT_COL_WIDTH));
  const [uniformRowDraft, setUniformRowDraft] = useState<string>(String(DEFAULT_ROW_HEIGHT));
  const [selectedColSet, setSelectedColSet] = useState<number[]>([]);
  const [selectedRowSet, setSelectedRowSet] = useState<number[]>([]);
  const [headerDrag, setHeaderDrag] = useState<HeaderDragState | null>(null);
  const [sizeDialog, setSizeDialog] = useState<SizeDialogState | null>(null);
  const [isFindOpen, setIsFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [findMatchCase, setFindMatchCase] = useState(false);
  const [findWholeCell, setFindWholeCell] = useState(false);
  const [findActiveIndex, setFindActiveIndex] = useState(0);
  const [painterStyle, setPainterStyle] = useState<ExcelCellStyle | null>(null);
  const [draftRows, setDraftRows] = useState<string>(String(initialSheets[0].state.rowCount));
  const [draftCols, setDraftCols] = useState<string>(String(initialSheets[0].state.colCount));
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const inlineInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);
  const pdfMenuRef = useRef<HTMLDivElement>(null);
  const bordersMenuRef = useRef<HTMLDivElement>(null);
  const sizingMenuRef = useRef<HTMLDivElement>(null);
  const sizeDialogInputRef = useRef<HTMLInputElement>(null);
  const findInputRef = useRef<HTMLInputElement>(null);
  const lastHeaderAnchorRef = useRef<{ kind: 'col' | 'row'; index: number }>({ kind: 'col', index: 0 });
  const pendingPaintRef = useRef(false);

  useEffect(() => {
    if (!headerDrag) return;
    const endHeaderDrag = () => setHeaderDrag(null);
    window.addEventListener('pointerup', endHeaderDrag);
    return () => window.removeEventListener('pointerup', endHeaderDrag);
  }, [headerDrag]);

  useEffect(() => {
    if (!sizeDialog) return;
    window.setTimeout(() => {
      sizeDialogInputRef.current?.focus();
      sizeDialogInputRef.current?.select();
    }, 20);
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSizeDialog(null);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [sizeDialog?.kind, sizeDialog?.indices.length]);

  useEffect(() => {
    if (!pdfMenuOpen && !bordersMenuOpen && !sizingMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (pdfMenuOpen && pdfMenuRef.current && !pdfMenuRef.current.contains(target)) {
        setPdfMenuOpen(false);
      }
      if (bordersMenuOpen && bordersMenuRef.current && !bordersMenuRef.current.contains(target)) {
        setBordersMenuOpen(false);
      }
      if (sizingMenuOpen && sizingMenuRef.current && !sizingMenuRef.current.contains(target)) {
        setSizingMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPdfMenuOpen(false);
        setBordersMenuOpen(false);
        setSizingMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [pdfMenuOpen, bordersMenuOpen, sizingMenuOpen]);

  useEffect(() => {
    if (!painterStyle) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPainterStyle(null);
        pendingPaintRef.current = false;
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [painterStyle]);

  useEffect(() => {
    return () => {
      if (pdfPreview?.url) {
        URL.revokeObjectURL(pdfPreview.url);
      }
    };
  }, [pdfPreview]);

  useEffect(() => {
    if (renamingSheet && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingSheet?.id]);

  useEffect(() => {
    setDraftRows(String(state.rowCount));
    setDraftCols(String(state.colCount));
  }, [state.rowCount, state.colCount]);

  useEffect(() => {
    if (!contextMenu) return;
    const closeMenu = () => setContextMenu(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    window.addEventListener('click', closeMenu);
    window.addEventListener('scroll', closeMenu, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('scroll', closeMenu, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [contextMenu]);

  const evaluatedFormulas = useMemo(() => evaluateAllFormulas(state), [state]);

  const evaluatedDisplayMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const [k, ev] of Object.entries(evaluatedFormulas)) {
      map[k] = ev.display;
    }
    return map;
  }, [evaluatedFormulas]);

  const findMatches = useMemo(
    () =>
      isFindOpen && findQuery
        ? findMatchesInTable(state, findQuery, {
            matchCase: findMatchCase,
            wholeCell: findWholeCell,
          })
        : [],
    [isFindOpen, findQuery, findMatchCase, findWholeCell, state]
  );

  const findMatchKeySet = useMemo(
    () => new Set(findMatches.map((m) => cellKey(m.r, m.c))),
    [findMatches]
  );

  const safeFindIdx =
    findMatches.length > 0 ? Math.min(findActiveIndex, findMatches.length - 1) : 0;
  const activeFindMatch = findMatches[safeFindIdx];

  useEffect(() => {
    setFindActiveIndex(0);
  }, [findQuery, findMatchCase, findWholeCell, activeSheetId]);

  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        if (isOcrModalOpen || isTemplatesModalOpen || pdfPreview) return;
        e.preventDefault();
        setIsFindOpen(true);
        window.setTimeout(() => {
          findInputRef.current?.focus();
          findInputRef.current?.select();
        }, 20);
      } else if (e.key === 'Escape' && isFindOpen) {
        setIsFindOpen(false);
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [isFindOpen, isOcrModalOpen, isTemplatesModalOpen, pdfPreview]);

  const activeRange = useMemo(
    () => normalizeRange(selection.startR, selection.startC, selection.endR, selection.endC),
    [selection]
  );

  const safeActiveRange = useMemo<ExcelMergeRange>(
    () => ({
      r1: clamp(activeRange.r1, 0, Math.max(0, state.rowCount - 1)),
      c1: clamp(activeRange.c1, 0, Math.max(0, state.colCount - 1)),
      r2: clamp(activeRange.r2, 0, Math.max(0, state.rowCount - 1)),
      c2: clamp(activeRange.c2, 0, Math.max(0, state.colCount - 1)),
    }),
    [activeRange, state.rowCount, state.colCount]
  );

  const activeCellKey = cellKey(safeActiveRange.r1, safeActiveRange.c1);
  const activeCellData = state.cells[activeCellKey];
  const activeCellEval = evaluatedFormulas[activeCellKey];
  const activeStyle = activeCellData?.style ?? {};
  const isSingleCellSelected =
    safeActiveRange.r1 === safeActiveRange.r2 && safeActiveRange.c1 === safeActiveRange.c2;

  const selectionOverlapsMerge = useMemo(() => {
    return state.merges.some(
      (m) =>
        m.r1 <= safeActiveRange.r2 &&
        m.r2 >= safeActiveRange.r1 &&
        m.c1 <= safeActiveRange.c2 &&
        m.c2 >= safeActiveRange.c1
    );
  }, [safeActiveRange, state.merges]);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setStatusMessage({ type, text });
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    if (editingCell && inlineInputRef.current) {
      inlineInputRef.current.focus();
      inlineInputRef.current.select();
    }
  }, [editingCell?.r, editingCell?.c]);

  const commitInlineEdit = useCallback(
    (moveDelta?: { dr: number; dc: number }) => {
      if (!editingCell) return;
      const { r, c, draft } = editingCell;
      const prevVal = state.cells[cellKey(r, c)]?.value ?? '';
      if (draft !== prevVal) {
        set((prev) => updateCellValue(prev, r, c, draft), { immediate: true });
      }
      setEditingCell(null);
      if (moveDelta) {
        const nextR = clamp(r + moveDelta.dr, 0, state.rowCount - 1);
        const nextC = clamp(c + moveDelta.dc, 0, state.colCount - 1);
        setSelection({ startR: nextR, startC: nextC, endR: nextR, endC: nextC });
      }
    },
    [editingCell, set, state.cells, state.colCount, state.rowCount]
  );

  // Column & Row Resize Pointer Handlers
  useEffect(() => {
    if (!resizeDrag) return;

    const onPointerMove = (e: PointerEvent) => {
      const isRtl = state.direction === 'rtl';
      const delta =
        resizeDrag.kind === 'col'
          ? (e.clientX - resizeDrag.startPos) * (isRtl ? -1 : 1)
          : e.clientY - resizeDrag.startPos;

      const currentSize =
        resizeDrag.kind === 'col'
          ? clamp(resizeDrag.startSize + delta, MIN_COL_WIDTH, MAX_COL_WIDTH)
          : clamp(resizeDrag.startSize + delta, MIN_ROW_HEIGHT, MAX_ROW_HEIGHT);

      setResizeDrag((prev) =>
        prev
          ? {
              ...prev,
              currentSize,
              clientX: e.clientX,
              clientY: e.clientY,
            }
          : null
      );
    };

    const onPointerUp = () => {
      setResizeDrag((prev) => {
        if (!prev) return null;
        if (prev.currentSize !== prev.startSize) {
          set(
            (s) =>
              prev.kind === 'col'
                ? setColumnWidth(s, prev.index, prev.currentSize)
                : setRowHeight(s, prev.index, prev.currentSize),
            { immediate: true }
          );
        }
        return null;
      });
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    document.body.style.cursor = resizeDrag.kind === 'col' ? 'col-resize' : 'row-resize';
    document.body.style.userSelect = 'none';

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [resizeDrag, set, state.direction]);

  // Range Selection Drag End (+ Format Painter application on click/drag release)
  useEffect(() => {
    if (!isSelectingDrag) return;
    const endDrag = () => setIsSelectingDrag(false);
    window.addEventListener('pointerup', endDrag);
    return () => window.removeEventListener('pointerup', endDrag);
  }, [isSelectingDrag]);

  useEffect(() => {
    if (isSelectingDrag || !pendingPaintRef.current || !painterStyle) return;
    pendingPaintRef.current = false;
    const copiedStyle = painterStyle;
    setPainterStyle(null);
    set((prev) => applyStyleToRange(prev, safeActiveRange, copiedStyle), { immediate: true });
    showToast(
      'ok',
      t(
        'تم تطبيق التنسيق المنسوخ بنجاح (Ctrl+Z للتراجع).',
        'Copied formatting applied (press Ctrl+Z to undo).'
      )
    );
  }, [isSelectingDrag, painterStyle, safeActiveRange, set, showToast, t]);

  const startResizeCol = (e: React.PointerEvent, colIdx: number) => {
    e.preventDefault();
    e.stopPropagation();
    const startSize = state.colWidths[colIdx] ?? 140;
    setResizeDrag({
      kind: 'col',
      index: colIdx,
      startPos: e.clientX,
      startSize,
      currentSize: startSize,
      clientX: e.clientX,
      clientY: e.clientY,
    });
  };

  const startResizeRow = (e: React.PointerEvent, rowIdx: number) => {
    e.preventDefault();
    e.stopPropagation();
    const startSize = state.rowHeights[rowIdx] ?? 38;
    setResizeDrag({
      kind: 'row',
      index: rowIdx,
      startPos: e.clientY,
      startSize,
      currentSize: startSize,
      clientX: e.clientX,
      clientY: e.clientY,
    });
  };

  const handleColHeaderPointerDown = (e: React.PointerEvent, colIdx: number) => {
    if (e.button !== 0) return;
    if (editingCell) commitInlineEdit();
    setSelectedRowSet([]);

    if (e.ctrlKey || e.metaKey) {
      setSelectedColSet((prev) => {
        const exists = prev.includes(colIdx);
        const next = exists ? prev.filter((i) => i !== colIdx) : [...prev, colIdx].sort((a, b) => a - b);
        if (next.length > 0) {
          setSelection({
            startR: 0,
            startC: next[0],
            endR: state.rowCount - 1,
            endC: next[next.length - 1],
          });
        }
        return next;
      });
      lastHeaderAnchorRef.current = { kind: 'col', index: colIdx };
      return;
    }

    if (e.shiftKey && lastHeaderAnchorRef.current.kind === 'col') {
      const range = makeRangeArray(lastHeaderAnchorRef.current.index, colIdx);
      setSelectedColSet(range);
      setSelection({
        startR: 0,
        startC: range[0],
        endR: state.rowCount - 1,
        endC: range[range.length - 1],
      });
      setHeaderDrag({ kind: 'col', anchor: lastHeaderAnchorRef.current.index, baseIndices: [] });
      return;
    }

    lastHeaderAnchorRef.current = { kind: 'col', index: colIdx };
    setSelectedColSet([colIdx]);
    setSelection({ startR: 0, startC: colIdx, endR: state.rowCount - 1, endC: colIdx });
    setHeaderDrag({ kind: 'col', anchor: colIdx, baseIndices: [] });
  };

  const handleColHeaderPointerEnter = (colIdx: number) => {
    if (!headerDrag || headerDrag.kind !== 'col') return;
    const range = makeRangeArray(headerDrag.anchor, colIdx);
    const merged = [...new Set([...headerDrag.baseIndices, ...range])].sort((a, b) => a - b);
    setSelectedColSet(merged);
    setSelection({
      startR: 0,
      startC: range[0],
      endR: state.rowCount - 1,
      endC: range[range.length - 1],
    });
  };

  const handleRowHeaderPointerDown = (e: React.PointerEvent, rowIdx: number) => {
    if (e.button !== 0) return;
    if (editingCell) commitInlineEdit();
    setSelectedColSet([]);

    if (e.ctrlKey || e.metaKey) {
      setSelectedRowSet((prev) => {
        const exists = prev.includes(rowIdx);
        const next = exists ? prev.filter((i) => i !== rowIdx) : [...prev, rowIdx].sort((a, b) => a - b);
        if (next.length > 0) {
          setSelection({
            startR: next[0],
            startC: 0,
            endR: next[next.length - 1],
            endC: state.colCount - 1,
          });
        }
        return next;
      });
      lastHeaderAnchorRef.current = { kind: 'row', index: rowIdx };
      return;
    }

    if (e.shiftKey && lastHeaderAnchorRef.current.kind === 'row') {
      const range = makeRangeArray(lastHeaderAnchorRef.current.index, rowIdx);
      setSelectedRowSet(range);
      setSelection({
        startR: range[0],
        startC: 0,
        endR: range[range.length - 1],
        endC: state.colCount - 1,
      });
      setHeaderDrag({ kind: 'row', anchor: lastHeaderAnchorRef.current.index, baseIndices: [] });
      return;
    }

    lastHeaderAnchorRef.current = { kind: 'row', index: rowIdx };
    setSelectedRowSet([rowIdx]);
    setSelection({ startR: rowIdx, startC: 0, endR: rowIdx, endC: state.colCount - 1 });
    setHeaderDrag({ kind: 'row', anchor: rowIdx, baseIndices: [] });
  };

  const handleRowHeaderPointerEnter = (rowIdx: number) => {
    if (!headerDrag || headerDrag.kind !== 'row') return;
    const range = makeRangeArray(headerDrag.anchor, rowIdx);
    const merged = [...new Set([...headerDrag.baseIndices, ...range])].sort((a, b) => a - b);
    setSelectedRowSet(merged);
    setSelection({
      startR: range[0],
      startC: 0,
      endR: range[range.length - 1],
      endC: state.colCount - 1,
    });
  };

  const openSizeDialog = useCallback(
    (kind: 'col' | 'row', indices: number[], preferredUnit: 'px' | 'cm' = sizingUnit) => {
      const safeIndices = [...new Set(indices)]
        .filter((i) => i >= 0 && i < (kind === 'col' ? state.colCount : state.rowCount))
        .sort((a, b) => a - b);
      if (safeIndices.length === 0) return;
      const samplePx =
        kind === 'col'
          ? (state.colWidths[safeIndices[0]] ?? DEFAULT_COL_WIDTH)
          : (state.rowHeights[safeIndices[0]] ?? DEFAULT_ROW_HEIGHT);
      const valueDraft =
        preferredUnit === 'cm' ? String(pxToCm(samplePx)) : String(Math.round(samplePx));
      setContextMenu(null);
      setSizingMenuOpen(false);
      setSizeDialog({ kind, indices: safeIndices, unit: preferredUnit, valueDraft });
    },
    [sizingUnit, state.colCount, state.colWidths, state.rowCount, state.rowHeights]
  );

  const handleApplySizeDialog = useCallback(() => {
    if (!sizeDialog) return;
    const rawNum = Number(sizeDialog.valueDraft);
    if (!Number.isFinite(rawNum) || rawNum <= 0) return;
    const targetPx = sizeDialog.unit === 'cm' ? cmToPx(rawNum) : Math.round(rawNum);
    const clampedPx =
      sizeDialog.kind === 'col'
        ? clamp(targetPx, MIN_COL_WIDTH, MAX_COL_WIDTH)
        : clamp(targetPx, MIN_ROW_HEIGHT, MAX_ROW_HEIGHT);

    if (sizeDialog.kind === 'col') {
      set((prev) => applyColumnWidthsToIndices(prev, sizeDialog.indices, clampedPx), {
        immediate: true,
      });
      showToast(
        'ok',
        t(
          `تم تعديل عرض ${sizeDialog.indices.length} عمود إلى ${clampedPx}px (${pxToCm(clampedPx)} سم) فقط دون تغيير الباقي.`,
          `Updated width of ${sizeDialog.indices.length} column(s) to ${clampedPx}px (${pxToCm(clampedPx)} cm).`
        )
      );
    } else {
      set((prev) => applyRowHeightsToIndices(prev, sizeDialog.indices, clampedPx), {
        immediate: true,
      });
      showToast(
        'ok',
        t(
          `تم تعديل ارتفاع ${sizeDialog.indices.length} صف إلى ${clampedPx}px (${pxToCm(clampedPx)} سم) فقط دون تغيير الباقي.`,
          `Updated height of ${sizeDialog.indices.length} row(s) to ${clampedPx}px (${pxToCm(clampedPx)} cm).`
        )
      );
    }
    setSizeDialog(null);
  }, [set, showToast, sizeDialog, t]);

  const handleCellPointerDown = (e: React.PointerEvent, r: number, c: number) => {
    if (e.button !== 0) return;
    if (editingCell && (editingCell.r !== r || editingCell.c !== c)) {
      commitInlineEdit();
    }
    setSelectedColSet([]);
    setSelectedRowSet([]);
    const merge = findMergeForCell(state.merges, r, c);
    const targetR = merge ? merge.r1 : r;
    const targetC = merge ? merge.c1 : c;
    const endR = merge ? merge.r2 : r;
    const endC = merge ? merge.c2 : c;

    if (painterStyle) {
      pendingPaintRef.current = true;
    }

    if (e.shiftKey) {
      setSelection((prev) => ({ ...prev, endR, endC }));
    } else {
      setSelection({ startR: targetR, startC: targetC, endR, endC });
      setIsSelectingDrag(true);
    }
  };

  const handleCellPointerEnter = (r: number, c: number) => {
    if (!isSelectingDrag) return;
    setSelection((prev) => ({ ...prev, endR: r, endC: c }));
  };

  const startEditing = (r: number, c: number, seedChar?: string) => {
    const merge = findMergeForCell(state.merges, r, c);
    const or = merge ? merge.r1 : r;
    const oc = merge ? merge.c1 : c;
    const current = state.cells[cellKey(or, oc)]?.value ?? '';
    setEditingCell({ r: or, c: oc, draft: seedChar !== undefined ? seedChar : current });
  };

  const handleGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (editingCell) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
      return;
    }

    const r = safeActiveRange.r1;
    const c = safeActiveRange.c1;

    if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault();
      startEditing(r, c);
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      set((prev) => {
        let next = prev;
        for (let rr = safeActiveRange.r1; rr <= safeActiveRange.r2; rr++) {
          for (let cc = safeActiveRange.c1; cc <= safeActiveRange.c2; cc++) {
            next = updateCellValue(next, rr, cc, '');
          }
        }
        return next;
      }, { immediate: true });
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nr = clamp(r + 1, 0, state.rowCount - 1);
      setSelection({ startR: nr, startC: c, endR: nr, endC: c });
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const nr = clamp(r - 1, 0, state.rowCount - 1);
      setSelection({ startR: nr, startC: c, endR: nr, endC: c });
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const dir = state.direction === 'rtl' ? -1 : 1;
      const step = e.key === 'ArrowRight' ? dir : -dir;
      const nc = clamp(c + step, 0, state.colCount - 1);
      setSelection({ startR: r, startC: nc, endR: r, endC: nc });
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      startEditing(r, c, e.key);
    }
  };

  const applyStyle = (patch: Partial<ExcelCellStyle>) => {
    set((prev) => applyStyleToRange(prev, safeActiveRange, patch), { immediate: true });
  };

  const handleToggleDirection = () => {
    set(
      (prev) => ({
        ...prev,
        direction: prev.direction === 'rtl' ? 'ltr' : 'rtl',
      }),
      { immediate: true }
    );
  };

  const handleMerge = () => {
    if (isSingleCellSelected) return;
    set((prev) => mergeCellsInRange(prev, safeActiveRange), { immediate: true });
  };

  const handleUnmerge = () => {
    set((prev) => unmergeCellsInRange(prev, safeActiveRange), { immediate: true });
  };

  const handleAddRowBelow = () => {
    const insertAt = safeActiveRange.r2 + 1;
    set((prev) => addRow(prev, insertAt), { immediate: true });
    setSelection({ startR: insertAt, startC: safeActiveRange.c1, endR: insertAt, endC: safeActiveRange.c1 });
  };

  const handleDeleteRow = () => {
    if (state.rowCount <= 1) return;
    const idx = safeActiveRange.r1;
    set((prev) => deleteRow(prev, idx), { immediate: true });
    const nextR = Math.max(0, Math.min(idx, state.rowCount - 2));
    setSelection({ startR: nextR, startC: safeActiveRange.c1, endR: nextR, endC: safeActiveRange.c1 });
  };

  const handleMoveRow = (delta: -1 | 1) => {
    const from = safeActiveRange.r1;
    const to = from + delta;
    if (!canMoveRow(state, from, to)) {
      showToast(
        'err',
        t(
          'لا يمكن نقل الصف عبر خلايا مدمجة عمودياً — فكّ الدمج أولاً.',
          'Cannot move a row across vertically merged cells — unmerge first.'
        )
      );
      return;
    }
    set((prev) => moveRow(prev, from, to), { immediate: true });
    setSelection({ startR: to, startC: safeActiveRange.c1, endR: to, endC: safeActiveRange.c1 });
  };

  const handleAddColAfter = () => {
    const insertAt = safeActiveRange.c2 + 1;
    set((prev) => addColumn(prev, insertAt), { immediate: true });
    setSelection({ startR: safeActiveRange.r1, startC: insertAt, endR: safeActiveRange.r1, endC: insertAt });
  };

  const handleDeleteCol = () => {
    if (state.colCount <= 1) return;
    const idx = safeActiveRange.c1;
    set((prev) => deleteColumn(prev, idx), { immediate: true });
    const nextC = Math.max(0, Math.min(idx, state.colCount - 2));
    setSelection({ startR: safeActiveRange.r1, startC: nextC, endR: safeActiveRange.r1, endC: nextC });
  };

  const handleApplyDimensions = useCallback(() => {
    const parsedRows = Number.parseInt(draftRows, 10);
    const parsedCols = Number.parseInt(draftCols, 10);
    const targetRows = Number.isFinite(parsedRows) ? clamp(parsedRows, 1, MAX_ROWS) : state.rowCount;
    const targetCols = Number.isFinite(parsedCols) ? clamp(parsedCols, 1, MAX_COLS) : state.colCount;
    setDraftRows(String(targetRows));
    setDraftCols(String(targetCols));

    if (targetRows === state.rowCount && targetCols === state.colCount) {
      return;
    }

    if (editingCell) commitInlineEdit();
    set((prev) => resizeGrid(prev, targetRows, targetCols), { immediate: true });
    setSelection((prev) => ({
      startR: clamp(prev.startR, 0, targetRows - 1),
      startC: clamp(prev.startC, 0, targetCols - 1),
      endR: clamp(prev.endR, 0, targetRows - 1),
      endC: clamp(prev.endC, 0, targetCols - 1),
    }));
    showToast(
      'ok',
      t(
        `تم تحديث أبعاد الجدول إلى ${targetRows} صف × ${targetCols} عمود. يمكنك التراجع في أي وقت بـ Ctrl+Z.`,
        `Updated grid dimensions to ${targetRows} rows × ${targetCols} columns. Press Ctrl+Z anytime to undo.`
      )
    );
  }, [commitInlineEdit, draftCols, draftRows, editingCell, set, showToast, state.colCount, state.rowCount, t]);

  const openContextMenu = useCallback(
    (
      e: React.MouseEvent,
      target: 'cell' | 'row' | 'col',
      rowIdx: number,
      colIdx: number
    ) => {
      e.preventDefault();
      e.stopPropagation();
      if (editingCell) commitInlineEdit();
      if (target === 'col' && !selectedColSet.includes(colIdx)) {
        setSelectedRowSet([]);
        setSelectedColSet([colIdx]);
        setSelection({ startR: 0, startC: colIdx, endR: state.rowCount - 1, endC: colIdx });
      } else if (target === 'row' && !selectedRowSet.includes(rowIdx)) {
        setSelectedColSet([]);
        setSelectedRowSet([rowIdx]);
        setSelection({ startR: rowIdx, startC: 0, endR: rowIdx, endC: state.colCount - 1 });
      } else if (target === 'cell' && !isCellInRange(safeActiveRange, rowIdx, colIdx)) {
        setSelectedColSet([]);
        setSelectedRowSet([]);
        setSelection({ startR: rowIdx, startC: colIdx, endR: rowIdx, endC: colIdx });
      }
      const menuW = 248;
      const menuH = 340;
      const x = Math.min(e.clientX, Math.max(8, window.innerWidth - menuW - 8));
      const y = Math.min(e.clientY, Math.max(8, window.innerHeight - menuH - 8));
      setContextMenu({ x, y, rowIdx, colIdx, target });
    },
    [commitInlineEdit, editingCell, safeActiveRange, selectedColSet, selectedRowSet, state.colCount, state.rowCount]
  );

  const handleInsertRowAt = useCallback(
    (insertAt: number) => {
      if (state.rowCount >= MAX_ROWS) {
        showToast(
          'err',
          t(`الحد الأقصى لعدد الصفوف هو ${MAX_ROWS}.`, `Maximum row count is ${MAX_ROWS}.`)
        );
        return;
      }
      const safeIdx = clamp(insertAt, 0, state.rowCount);
      set((prev) => addRow(prev, safeIdx), { immediate: true });
      setSelection({
        startR: safeIdx,
        startC: safeActiveRange.c1,
        endR: safeIdx,
        endC: safeActiveRange.c1,
      });
      setContextMenu(null);
    },
    [safeActiveRange.c1, set, showToast, state.rowCount, t]
  );

  const handleDeleteRowAt = useCallback(
    (rowIdx: number) => {
      if (state.rowCount <= 1) return;
      const safeIdx = clamp(rowIdx, 0, state.rowCount - 1);
      set((prev) => deleteRow(prev, safeIdx), { immediate: true });
      const nextR = Math.max(0, Math.min(safeIdx, state.rowCount - 2));
      setSelection({
        startR: nextR,
        startC: safeActiveRange.c1,
        endR: nextR,
        endC: safeActiveRange.c1,
      });
      setContextMenu(null);
    },
    [safeActiveRange.c1, set, state.rowCount]
  );

  const handleInsertColAt = useCallback(
    (insertAt: number) => {
      if (state.colCount >= MAX_COLS) {
        showToast(
          'err',
          t(`الحد الأقصى لعدد الأعمدة هو ${MAX_COLS}.`, `Maximum column count is ${MAX_COLS}.`)
        );
        return;
      }
      const safeIdx = clamp(insertAt, 0, state.colCount);
      set((prev) => addColumn(prev, safeIdx), { immediate: true });
      setSelection({
        startR: safeActiveRange.r1,
        startC: safeIdx,
        endR: safeActiveRange.r1,
        endC: safeIdx,
      });
      setContextMenu(null);
    },
    [safeActiveRange.r1, set, showToast, state.colCount, t]
  );

  const handleDeleteColAt = useCallback(
    (colIdx: number) => {
      if (state.colCount <= 1) return;
      const safeIdx = clamp(colIdx, 0, state.colCount - 1);
      set((prev) => deleteColumn(prev, safeIdx), { immediate: true });
      const nextC = Math.max(0, Math.min(safeIdx, state.colCount - 2));
      setSelection({
        startR: safeActiveRange.r1,
        startC: nextC,
        endR: safeActiveRange.r1,
        endC: nextC,
      });
      setContextMenu(null);
    },
    [safeActiveRange.r1, set, state.colCount]
  );

  const handleMoveCol = (delta: -1 | 1) => {
    const from = safeActiveRange.c1;
    const to = from + delta;
    if (!canMoveColumn(state, from, to)) {
      showToast(
        'err',
        t(
          'لا يمكن نقل العمود عبر خلايا مدمجة أفقياً — فكّ الدمج أولاً.',
          'Cannot move a column across horizontally merged cells — unmerge first.'
        )
      );
      return;
    }
    set((prev) => moveColumn(prev, from, to), { immediate: true });
    setSelection({ startR: safeActiveRange.r1, startC: to, endR: safeActiveRange.r1, endC: to });
  };

  const handleSwitchSheet = useCallback(
    (sheetId: string) => {
      if (sheetId === activeSheetId) return;
      if (editingCell) commitInlineEdit();
      setActiveSheetId(sheetId);
      setSelection({ startR: 0, startC: 0, endR: 0, endC: 0 });
      setContextMenu(null);
    },
    [activeSheetId, commitInlineEdit, editingCell]
  );

  const handleAddSheet = useCallback(() => {
    if (editingCell) commitInlineEdit();
    const newId = createSheetId();
    const newNum = sheets.length + 1;
    const blank = createBlankExcelSheetState(lang === 'ar' ? 'ar' : 'en', newNum, state.direction);
    setSheets((prev) => [...prev, { id: newId, state: blank }], { immediate: true });
    setActiveSheetId(newId);
    setSelection({ startR: 0, startC: 0, endR: 0, endC: 0 });
    showToast(
      'ok',
      t(`تمت إضافة ورقة عمل جديدة «${blank.title}».`, `Added new worksheet "${blank.title}".`)
    );
  }, [commitInlineEdit, editingCell, lang, setSheets, sheets.length, showToast, state.direction, t]);

  const handleDeleteSheet = useCallback(
    (sheetId: string) => {
      if (sheets.length <= 1) return;
      const idx = sheets.findIndex((s) => s.id === sheetId);
      if (idx === -1) return;
      const removedTitle = sheets[idx].state.title;
      const nextSheets = sheets.filter((s) => s.id !== sheetId);
      setSheets(nextSheets, { immediate: true });
      if (activeSheetId === sheetId) {
        const fallback = nextSheets[Math.max(0, idx - 1)];
        setActiveSheetId(fallback.id);
        setSelection({ startR: 0, startC: 0, endR: 0, endC: 0 });
      }
      showToast(
        'ok',
        t(
          `تم حذف الورقة «${removedTitle}». يمكنك التراجع بـ Ctrl+Z.`,
          `Deleted worksheet "${removedTitle}". Press Ctrl+Z to undo.`
        )
      );
    },
    [activeSheetId, setSheets, sheets, showToast, t]
  );

  const handleCommitRenameSheet = useCallback(() => {
    if (!renamingSheet) return;
    const cleaned = sanitizeSheetName(renamingSheet.draft);
    const targetId = renamingSheet.id;
    setRenamingSheet(null);
    if (!cleaned) return;
    setSheets(
      (prev) =>
        prev.map((entry) =>
          entry.id === targetId && entry.state.title !== cleaned
            ? { ...entry, state: { ...entry.state, title: cleaned } }
            : entry
        ),
      { immediate: true }
    );
  }, [renamingSheet, setSheets]);

  const handleImportFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      setIsImportingFile(true);
      try {
        const nameLower = file.name.toLowerCase();
        const fallbackDir = state.direction;
        const imported = nameLower.endsWith('.csv')
          ? importCsvTextToWorkbook(await file.text(), file.name, fallbackDir)
          : await importXlsxBufferToWorkbook(await file.arrayBuffer(), fallbackDir);

        const nextEntries: SheetEntry[] = imported.sheets.map((s) => ({
          id: createSheetId(),
          state: s,
        }));
        setSheets(nextEntries, { immediate: true });
        setActiveSheetId(nextEntries[0].id);
        setEditingCell(null);
        setSelection({ startR: 0, startC: 0, endR: 0, endC: 0 });

        const sheetCount = nextEntries.length;
        const truncNoteAr = imported.truncated ? ` (تم اقتطاع الحجم الأقصى عند ${MAX_ROWS}×${MAX_COLS})` : '';
        const truncNoteEn = imported.truncated ? ` (capped at ${MAX_ROWS}×${MAX_COLS})` : '';
        showToast(
          'ok',
          t(
            `تم فتح الملف «${file.name}» (${sheetCount} ${sheetCount === 1 ? 'ورقة' : 'أوراق'}) بنجاح للتعديل الفوري${truncNoteAr}.`,
            `Opened "${file.name}" (${sheetCount} sheet${sheetCount === 1 ? '' : 's'}) ready for editing${truncNoteEn}.`
          )
        );
      } catch (err) {
        showToast(
          'err',
          err instanceof Error
            ? err.message
            : t(
                'تعذّر قراءة الملف. تأكد أنه ملف .xlsx أو .csv صالح.',
                'Failed to read file. Please ensure it is a valid .xlsx or .csv file.'
              )
        );
      } finally {
        setIsImportingFile(false);
      }
    },
    [setSheets, showToast, state.direction, t]
  );

  const handlePrintPdf = useCallback(() => {
    if (editingCell) commitInlineEdit();
    setContextMenu(null);
    setPdfMenuOpen(false);
    document.body.classList.add('excel-printing');
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      document.body.classList.remove('excel-printing');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.setTimeout(() => {
      window.print();
    }, 60);
    window.setTimeout(cleanup, 60000);
  }, [commitInlineEdit, editingCell]);

  const buildPdfFileName = useCallback(() => {
    const safeName = sanitizeSheetName(state.title).replace(/\s+/g, '-');
    return `${safeName || 'excel-table'}.pdf`;
  }, [state.title]);

  const handleDownloadPdf = useCallback(async () => {
    setPdfMenuOpen(false);
    setIsGeneratingPdf(true);
    try {
      if (editingCell) commitInlineEdit();
      const pdfBytes = await exportExcelTableToPdf(state);
      const fileName = buildPdfFileName();
      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(
        'ok',
        t(
          'تم توليد وتنزيل ملف PDF عالي الجودة متضمناً رأس وتذييل الصفحة والتنسيقات.',
          'Generated and downloaded print-ready PDF with page header, footer, and styles.'
        )
      );
    } catch (err) {
      showToast(
        'err',
        err instanceof Error
          ? err.message
          : t('تعذّر إنشاء ملف PDF، حاول مرة أخرى.', 'Failed to generate PDF file.')
      );
    } finally {
      setIsGeneratingPdf(false);
    }
  }, [buildPdfFileName, commitInlineEdit, editingCell, showToast, state, t]);

  const handlePreviewPdf = useCallback(async () => {
    setPdfMenuOpen(false);
    setIsGeneratingPdf(true);
    try {
      if (editingCell) commitInlineEdit();
      const pdfBytes = await exportExcelTableToPdf(state);
      const fileName = buildPdfFileName();
      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setPdfPreview((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return { url, fileName };
      });
    } catch (err) {
      showToast(
        'err',
        err instanceof Error
          ? err.message
          : t('تعذّر فتح معاينة PDF، حاول التحميل المباشر.', 'Failed to preview PDF; try direct download.')
      );
    } finally {
      setIsGeneratingPdf(false);
    }
  }, [buildPdfFileName, commitInlineEdit, editingCell, showToast, state, t]);

  const getShareableXlsxFile = useCallback(async (): Promise<File | null> => {
    try {
      if (editingCell) commitInlineEdit();
      const bytes = await exportWorkbookToXlsx(sheets.map((s) => s.state));
      const baseTitle = sheets.length > 1 ? sheets[0].state.title : state.title;
      const safeName = sanitizeSheetName(baseTitle).replace(/\s+/g, '-');
      return new File(
        [bytes.buffer as ArrayBuffer],
        `${safeName || 'excel-workbook'}.xlsx`,
        {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }
      );
    } catch {
      return null;
    }
  }, [commitInlineEdit, editingCell, sheets, state.title]);

  const handleExportXlsx = async () => {
    setIsExporting(true);
    try {
      if (editingCell) commitInlineEdit();
      const bytes = await exportWorkbookToXlsx(sheets.map((s) => s.state));
      const baseTitle = sheets.length > 1 ? sheets[0].state.title : state.title;
      const safeName = sanitizeSheetName(baseTitle).replace(/\s+/g, '-');
      const blob = new Blob([bytes.buffer as ArrayBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeName || 'excel-workbook'}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(
        'ok',
        t(
          `تم تصدير مصنف Excel (.xlsx) يحتوي على ${sheets.length} ${sheets.length === 1 ? 'ورقة عمل' : 'أوراق عمل'} بجميع المقاسات والدمج والمعادلات والتنسيقات.`,
          `Exported Excel workbook (.xlsx) with ${sheets.length} sheet(s), preserving all sizes, merges, formulas, and styles.`
        )
      );
    } catch (err) {
      showToast(
        'err',
        err instanceof Error
          ? err.message
          : t('تعذّر تصدير ملف Excel، حاول مرة أخرى.', 'Failed to export Excel workbook.')
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleReset = () => {
    const freshId = createSheetId();
    const fresh: SheetEntry[] = [{ id: freshId, state: createDefaultExcelTableState(lang === 'ar' ? 'ar' : 'en') }];
    resetSheets(fresh);
    setActiveSheetId(freshId);
    setEditingCell(null);
    setSelection({ startR: 1, startC: 0, endR: 1, endC: 0 });
  };

  const handleImportOcrTable = useCallback(
    (imported: ExcelTableState, meta: { mergesCount: number; sourceName: string }) => {
      set(imported, { immediate: true });
      setEditingCell(null);
      setSelection({ startR: 0, startC: 0, endR: 0, endC: 0 });
      showToast(
        'ok',
        t(
          `تم استيراد جدول (${imported.rowCount}×${imported.colCount}) مع ${meta.mergesCount} دمج خلايا من الصورة «${meta.sourceName}». يمكنك التعديل الآن أو التراجع بـ Ctrl+Z.`,
          `Imported ${imported.rowCount}×${imported.colCount} table with ${meta.mergesCount} merged region(s) from "${meta.sourceName}". Edit freely or press Ctrl+Z to undo.`
        )
      );
    },
    [set, showToast, t]
  );

  const handleSelectTemplate = useCallback(
    (builtState: ExcelTableState, templateName: string) => {
      set(builtState, { immediate: true });
      setEditingCell(null);
      setSelection({ startR: 0, startC: 0, endR: 0, endC: 0 });
      showToast(
        'ok',
        t(
          `تم فتح القالب «${templateName}» (${builtState.rowCount}×${builtState.colCount}). يمكنك التعديل فوراً أو التصدير إلى Excel أو التراجع بـ Ctrl+Z.`,
          `Opened template "${templateName}" (${builtState.rowCount}×${builtState.colCount}). Edit directly, export to .xlsx, or press Ctrl+Z to undo.`
        )
      );
    },
    [set, showToast, t]
  );

  const handleSortColumn = useCallback(
    (order: 'asc' | 'desc') => {
      const colIdx = selectedColSet.length > 0 ? selectedColSet[0] : safeActiveRange.c1;
      const colLetter = colIndexToLetter(colIdx);
      const customBounds =
        selectedRowSet.length >= 2
          ? {
              startRow: Math.min(...selectedRowSet),
              endRow: Math.max(...selectedRowSet),
            }
          : safeActiveRange.r2 > safeActiveRange.r1
          ? {
              startRow: safeActiveRange.r1,
              endRow: safeActiveRange.r2,
            }
          : undefined;

      const result = sortRowsByColumn(state, colIdx, order, {
        ...customBounds,
        evaluatedDisplayMap,
      });

      if (result.skippedReason === 'merged') {
        showToast(
          'err',
          t(
            'لا يمكن فرز النطاق لأنه يحتوي على خلايا مدمجة — فك الدمج أولاً أو حدّد صفوف البيانات فقط.',
            'Cannot sort rows that contain merged cells — unmerge first or select only data rows.'
          )
        );
        return;
      }
      if (result.skippedReason === 'too-few-rows') {
        showToast(
          'err',
          t(
            'أضف صفّين من البيانات على الأقل لتشغيل الفرز.',
            'Add at least two data rows to sort.'
          )
        );
        return;
      }

      set(result.state, { immediate: true });
      showToast(
        'ok',
        order === 'asc'
          ? t(
              `تم فرز ${result.sortedCount} صف تصاعدياً (A→Z) حسب العمود ${colLetter}.`,
              `Sorted ${result.sortedCount} row(s) ascending (A→Z) by column ${colLetter}.`
            )
          : t(
              `تم فرز ${result.sortedCount} صف تنازلياً (Z→A) حسب العمود ${colLetter}.`,
              `Sorted ${result.sortedCount} row(s) descending (Z→A) by column ${colLetter}.`
            )
      );
    },
    [state, selectedColSet, selectedRowSet, safeActiveRange, evaluatedDisplayMap, set, showToast, t]
  );

  const handleAutoNumber = useCallback(() => {
    const colIdx = selectedColSet.length > 0 ? selectedColSet[0] : safeActiveRange.c1;
    const colLetter = colIndexToLetter(colIdx);
    const customBounds =
      selectedRowSet.length >= 2
        ? {
            startRow: Math.min(...selectedRowSet),
            endRow: Math.max(...selectedRowSet),
          }
        : safeActiveRange.r2 > safeActiveRange.r1
        ? {
            startRow: safeActiveRange.r1,
            endRow: safeActiveRange.r2,
          }
        : undefined;

    const { state: nextState, filledCount } = autoNumberColumn(state, colIdx, customBounds);
    set(nextState, { immediate: true });
    showToast(
      'ok',
      t(
        `تم ترقيم العمود ${colLetter} تلقائياً من 1 إلى ${filledCount}.`,
        `Auto-numbered column ${colLetter} sequentially from 1 to ${filledCount}.`
      )
    );
  }, [state, selectedColSet, selectedRowSet, safeActiveRange, set, showToast, t]);

  const handleApplyNumberFormat = useCallback(
    (numFmt: string, labelAr: string, labelEn: string) => {
      const targetRange: ExcelMergeRange =
        selectedColSet.length > 0
          ? {
              r1: 0,
              r2: Math.max(0, state.rowCount - 1),
              c1: Math.min(...selectedColSet),
              c2: Math.max(...selectedColSet),
            }
          : selectedRowSet.length > 0
          ? {
              r1: Math.min(...selectedRowSet),
              r2: Math.max(...selectedRowSet),
              c1: 0,
              c2: Math.max(0, state.colCount - 1),
            }
          : safeActiveRange;

      const isAlreadySame = (activeStyle.numFmt ?? '') === numFmt;
      const nextFmt = isAlreadySame ? undefined : numFmt;
      set((prev) => applyNumberFormatToRange(prev, targetRange, nextFmt), { immediate: true });
      showToast(
        'ok',
        nextFmt
          ? t(`تم تطبيق تنسيق: ${labelAr}.`, `Applied format: ${labelEn}.`)
          : t('تمت إعادة تنسيق الرقم إلى العام (General).', 'Reset number format to General.')
      );
    },
    [selectedColSet, selectedRowSet, state.rowCount, state.colCount, safeActiveRange, activeStyle.numFmt, set, showToast, t]
  );

  const handleAdjustDecimals = useCallback(
    (delta: 1 | -1) => {
      const targetRange: ExcelMergeRange =
        selectedColSet.length > 0
          ? {
              r1: 0,
              r2: Math.max(0, state.rowCount - 1),
              c1: Math.min(...selectedColSet),
              c2: Math.max(...selectedColSet),
            }
          : selectedRowSet.length > 0
          ? {
              r1: Math.min(...selectedRowSet),
              r2: Math.max(...selectedRowSet),
              c1: 0,
              c2: Math.max(0, state.colCount - 1),
            }
          : safeActiveRange;

      set((prev) => adjustDecimalsInRange(prev, targetRange, delta, evaluatedDisplayMap), {
        immediate: true,
      });
    },
    [selectedColSet, selectedRowSet, state.rowCount, state.colCount, safeActiveRange, evaluatedDisplayMap, set]
  );

  const jumpToFindMatch = useCallback((match: { r: number; c: number }) => {
    setSelectedColSet([]);
    setSelectedRowSet([]);
    setSelection({ startR: match.r, startC: match.c, endR: match.r, endC: match.c });
  }, []);

  const handleFindStep = useCallback(
    (dir: 1 | -1) => {
      if (findMatches.length === 0) return;
      const nextIdx = (safeFindIdx + dir + findMatches.length) % findMatches.length;
      setFindActiveIndex(nextIdx);
      jumpToFindMatch(findMatches[nextIdx]);
    },
    [findMatches, safeFindIdx, jumpToFindMatch]
  );

  const handleReplaceCurrent = useCallback(() => {
    if (!activeFindMatch || !findQuery) return;
    const { state: nextState, replacedCount } = replaceInTable(state, findQuery, replaceQuery, {
      matchCase: findMatchCase,
      wholeCell: findWholeCell,
      targetCell: activeFindMatch,
    });
    if (replacedCount > 0) {
      set(nextState, { immediate: true });
      showToast(
        'ok',
        t(
          `تم استبدال الخلية ${colIndexToLetter(activeFindMatch.c)}${activeFindMatch.r + 1}.`,
          `Replaced cell ${colIndexToLetter(activeFindMatch.c)}${activeFindMatch.r + 1}.`
        )
      );
    }
  }, [activeFindMatch, findQuery, replaceQuery, findMatchCase, findWholeCell, state, set, showToast, t]);

  const handleReplaceAll = useCallback(() => {
    if (!findQuery) return;
    const { state: nextState, replacedCount } = replaceInTable(state, findQuery, replaceQuery, {
      matchCase: findMatchCase,
      wholeCell: findWholeCell,
    });
    if (replacedCount > 0) {
      set(nextState, { immediate: true });
      showToast(
        'ok',
        t(
          `تم استبدال ${replacedCount} خلية بنجاح.`,
          `Replaced ${replacedCount} matching cell(s).`
        )
      );
    } else {
      showToast('err', t('لم يتم العثور على نتائج مطابقة للاستبدال.', 'No matching cells found to replace.'));
    }
  }, [findQuery, replaceQuery, findMatchCase, findWholeCell, state, set, showToast, t]);

  const effectiveColWidth = (c: number) =>
    resizeDrag?.kind === 'col' && resizeDrag.index === c
      ? resizeDrag.currentSize
      : (state.colWidths[c] ?? 140);

  const effectiveRowHeight = (r: number) =>
    resizeDrag?.kind === 'row' && resizeDrag.index === r
      ? resizeDrag.currentSize
      : (state.rowHeights[r] ?? 38);

  const totalGridWidth = useMemo(() => {
    let sum = 44 + 34; // row header width + quick add-column button width
    for (let c = 0; c < state.colCount; c++) {
      sum += effectiveColWidth(c);
    }
    return sum;
  }, [state.colCount, state.colWidths, resizeDrag]);

  const toolBtnClass =
    'inline-flex h-8 min-w-[32px] items-center justify-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)] hover:bg-[var(--bg-elevated)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer';

  const toolBtnActive =
    'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]';

  return (
    <div className="space-y-4">
      {/* Compact Sticky Top Action Bar */}
      <div className="sticky top-0 z-40 flex flex-wrap xl:flex-nowrap items-center justify-between gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-2.5 py-2 shadow-sm backdrop-blur-md">
        {/* Left Group: Sheet Identity, Direction, Gridlines, Dimensions */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
          <label
            className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] shrink-0"
            title={t('اسم ورقة العمل', 'Worksheet title')}
          >
            <LayoutTemplate className="h-3.5 w-3.5 text-[var(--accent-text)] shrink-0" />
            <input
              type="text"
              value={state.title}
              onChange={(e) => set((prev) => ({ ...prev, title: e.target.value }))}
              maxLength={31}
              aria-label={t('اسم ورقة العمل', 'Worksheet title')}
              placeholder={t('اسم الورقة', 'Sheet name')}
              className="h-8 w-28 sm:w-32 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 text-xs font-bold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
            />
          </label>

          <span className="hidden sm:inline-block h-5 w-px bg-[var(--border-subtle)] shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={handleToggleDirection}
            className={`${toolBtnClass} h-8 px-2 shrink-0 whitespace-nowrap ${toolBtnActive}`}
            title={t('تبديل اتجاه الجدول بين RTL وLTR', 'Switch table direction RTL / LTR')}
          >
            {state.direction === 'rtl' ? (
              <>
                <AlignRight className="h-3.5 w-3.5" />
                <span>RTL</span>
              </>
            ) : (
              <>
                <AlignLeft className="h-3.5 w-3.5" />
                <span>LTR</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => set((prev) => ({ ...prev, showGridLines: !prev.showGridLines }), { immediate: true })}
            className={`${toolBtnClass} h-8 px-2 shrink-0 whitespace-nowrap ${state.showGridLines ? toolBtnActive : ''}`}
            title={t('إظهار أو إخفاء خطوط الشبكة في Excel', 'Show or hide Excel gridlines')}
            aria-label={t('خطوط الشبكة', 'Gridlines')}
          >
            <Grid className="h-3.5 w-3.5" />
            <span className="hidden 2xl:inline">{t('الشبكة', 'Grid')}</span>
          </button>

          <span className="hidden sm:inline-block h-5 w-px bg-[var(--border-subtle)] shrink-0" aria-hidden="true" />

          {/* Direct Editable Dimensions (Rows × Columns) */}
          <div
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-1.5"
            title={t(
              `تعديل أبعاد الجدول مباشرة (حتى ${MAX_ROWS} صف × ${MAX_COLS} عمود)`,
              `Resize grid directly (up to ${MAX_ROWS} rows × ${MAX_COLS} cols)`
            )}
          >
            <input
              type="number"
              min={1}
              max={MAX_ROWS}
              value={draftRows}
              onChange={(e) => setDraftRows(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleApplyDimensions();
                }
              }}
              aria-label={t('عدد الصفوف', 'Number of rows')}
              title={t('عدد الصفوف', 'Rows')}
              className="h-6 w-11 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1 text-center font-mono-tabular text-[11px] font-bold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
            />
            <span className="text-[11px] font-bold text-[var(--text-secondary)]">×</span>
            <input
              type="number"
              min={1}
              max={MAX_COLS}
              value={draftCols}
              onChange={(e) => setDraftCols(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleApplyDimensions();
                }
              }}
              aria-label={t('عدد الأعمدة', 'Number of columns')}
              title={t('عدد الأعمدة', 'Columns')}
              className="h-6 w-10 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1 text-center font-mono-tabular text-[11px] font-bold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleApplyDimensions}
              className="h-6 rounded bg-[var(--btn-primary)] px-1.5 text-[11px] font-bold text-white transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap"
              title={t('تطبيق أبعاد الجدول الجديدة', 'Apply new grid dimensions')}
            >
              {t('تطبيق', 'Apply')}
            </button>
          </div>
        </div>

        {/* Right Group: File Actions & Export */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            onChange={handleImportFile}
            className="hidden"
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isImportingFile}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-600/40 bg-emerald-500/10 px-2.5 text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-600 hover:text-white disabled:opacity-50 dark:text-emerald-300 cursor-pointer"
            title={t(
              'فتح ملف Excel (.xlsx) أو CSV من جهازك للتعديل الفوري',
              'Open a local .xlsx or .csv file for editing'
            )}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>
              {isImportingFile ? t('جارٍ...', 'Loading...') : t('فتح ملف', 'Open')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsTemplatesModalOpen(true)}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-bold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)] hover:bg-[var(--purple-panel)] hover:text-[var(--accent-text)] cursor-pointer"
            title={t(
              'مكتبة القوالب الجاهزة (+100 قالب) شاملة المدارس والمعلمين',
              'Browse 100+ ready-to-use Excel templates'
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <span>{t('القوالب', 'Templates')}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsOcrModalOpen(true)}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--btn-primary)] bg-[var(--purple-panel)] px-2.5 text-xs font-bold text-[var(--accent-text)] transition-colors hover:bg-[var(--btn-primary)] hover:text-white cursor-pointer"
            title={t(
              'استيراد جدول من صورة محلياً داخل المتصفح (OCR)',
              'Import table from image locally (OCR)'
            )}
          >
            <ScanLine className="h-3.5 w-3.5" />
            <span>{t('من صورة', 'Image OCR')}</span>
          </button>

          <span className="hidden sm:inline-block h-5 w-px bg-[var(--border-subtle)] shrink-0" aria-hidden="true" />

          <div ref={pdfMenuRef} className="relative inline-block shrink-0">
            <button
              type="button"
              disabled={isGeneratingPdf}
              onClick={() => setPdfMenuOpen((v) => !v)}
              aria-expanded={pdfMenuOpen}
              aria-haspopup="menu"
              className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-bold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50 cursor-pointer"
              title={t(
                'توليد ملف PDF حقيقي جاهز للطباعة أو فتحه في تبويب مستقل',
                'Generate a real print-ready PDF or open it in a separate tab'
              )}
            >
              <Printer className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>{isGeneratingPdf ? '...' : 'PDF'}</span>
              <ChevronDown className="h-3 w-3 opacity-70" />
            </button>

            {pdfMenuOpen && (
              <div
                role="menu"
                className="absolute end-0 z-50 mt-2 w-64 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 shadow-2xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleDownloadPdf()}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-xs font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--purple-panel)] hover:text-[var(--accent-text)] cursor-pointer"
                >
                  <FileDown className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                  <div className="min-w-0">
                    <div className="truncate">
                      {t('تحميل ملف PDF جاهز للطباعة', 'Download Print-Ready PDF')}
                    </div>
                    <div className="text-[10px] font-normal text-[var(--text-secondary)]">
                      {t('يعمل في كل المتصفحات مع العربية', 'Works everywhere with Arabic RTL')}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handlePreviewPdf()}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-xs font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--purple-panel)] hover:text-[var(--accent-text)] cursor-pointer"
                >
                  <ExternalLink className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                  <div className="min-w-0">
                    <div className="truncate">
                      {t('معاينة وفتح للطباعة', 'Preview & Open to Print')}
                    </div>
                    <div className="text-[10px] font-normal text-[var(--text-secondary)]">
                      {t('مع خيار فتحه في تبويب مستقل', 'Includes open-in-new-tab option')}
                    </div>
                  </div>
                </button>
                <div className="my-1 border-t border-[var(--border-subtle)]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={handlePrintPdf}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <Printer className="h-4 w-4 shrink-0" />
                  <span>{t('طباعة مباشرة عبر المتصفح', 'Browser Print Dialog')}</span>
                </button>
              </div>
            )}
          </div>

          <ShareToolMenu
            compact
            title={state.title || t('استوديو جداول Excel', 'Excel Table Studio')}
            shareText={t(
              `استوديو تصميم جداول Excel المجاني — جدول «${state.title}» (${state.rowCount}×${state.colCount})`,
              `Free Excel Table Studio — "${state.title}" (${state.rowCount}×${state.colCount})`
            )}
            getFile={getShareableXlsxFile}
            onDownloadFile={handleExportXlsx}
          />

          <button
            type="button"
            onClick={handleExportXlsx}
            disabled={isExporting}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg brand-gradient px-3 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>
              {isExporting ? t('جارٍ...', 'Saving...') : t('تصدير Excel', 'Export .xlsx')}
            </span>
          </button>
        </div>
      </div>

      {/* Formatting & Structure Toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
        {/* Font Family & Size */}
        <select
          aria-label={t('نوع الخط', 'Font family')}
          value={activeStyle.fontFamily ?? state.defaultFontFamily}
          onChange={(e) => applyStyle({ fontFamily: e.target.value })}
          className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 text-xs font-semibold text-[var(--text-primary)]"
        >
          {AVAILABLE_FONTS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>

        <select
          aria-label={t('حجم الخط', 'Font size')}
          value={activeStyle.fontSize ?? 11}
          onChange={(e) => applyStyle({ fontSize: Number(e.target.value) })}
          className="h-8 w-16 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-1.5 font-mono-tabular text-xs font-semibold text-[var(--text-primary)]"
        >
          {FONT_SIZES.map((sz) => (
            <option key={sz} value={sz}>
              {sz}
            </option>
          ))}
        </select>

        {/* Bold / Italic */}
        <button
          type="button"
          onClick={() => applyStyle({ bold: !activeStyle.bold })}
          className={`${toolBtnClass} ${activeStyle.bold ? toolBtnActive : ''}`}
          title={t('غامق', 'Bold')}
          aria-label={t('خط غامق', 'Bold')}
        >
          <Bold className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => applyStyle({ italic: !activeStyle.italic })}
          className={`${toolBtnClass} ${activeStyle.italic ? toolBtnActive : ''}`}
          title={t('مائل', 'Italic')}
          aria-label={t('خط مائل', 'Italic')}
        >
          <Italic className="h-3.5 w-3.5" />
        </button>

        {/* Horizontal Alignment */}
        <div className="flex items-center gap-1 border-s border-[var(--border-subtle)] ps-2">
          {(['left', 'center', 'right'] as CellAlign[]).map((align) => {
            const Icon = align === 'left' ? AlignLeft : align === 'center' ? AlignCenter : AlignRight;
            const active = activeStyle.align === align;
            return (
              <button
                key={align}
                type="button"
                onClick={() => applyStyle({ align })}
                className={`${toolBtnClass} ${active ? toolBtnActive : ''}`}
                title={align}
                aria-label={`Align ${align}`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            );
          })}
        </div>

        {/* Vertical Alignment (Top / Middle / Bottom) */}
        <div className="flex items-center gap-1 border-s border-[var(--border-subtle)] ps-2">
          {(
            [
              { val: 'top', label: t('محاذاة لأعلى', 'Align Top'), Icon: AlignVerticalJustifyStart },
              { val: 'middle', label: t('توسيط عمودي', 'Align Middle'), Icon: AlignVerticalJustifyCenter },
              { val: 'bottom', label: t('محاذاة لأسفل', 'Align Bottom'), Icon: AlignVerticalJustifyEnd },
            ] as Array<{ val: CellVerticalAlign; label: string; Icon: React.ComponentType<{ className?: string }> }>
          ).map(({ val, label, Icon }) => {
            const active = (activeStyle.verticalAlign ?? 'middle') === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => applyStyle({ verticalAlign: val })}
                className={`${toolBtnClass} ${active ? toolBtnActive : ''}`}
                title={label}
                aria-label={label}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            );
          })}
        </div>

        {/* Wrap Text, Format Painter, Freeze Header Row */}
        <div className="flex items-center gap-1 border-s border-[var(--border-subtle)] ps-2">
          <button
            type="button"
            onClick={() => applyStyle({ wrapText: (activeStyle.wrapText ?? true) ? false : true })}
            className={`${toolBtnClass} ${(activeStyle.wrapText ?? true) ? toolBtnActive : ''}`}
            title={t('التفاف النص داخل الخلية (Wrap Text)', 'Toggle Wrap Text')}
            aria-label={t('التفاف النص', 'Wrap Text')}
          >
            <WrapText className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (painterStyle) {
                setPainterStyle(null);
                pendingPaintRef.current = false;
              } else {
                const { borderSides: _omit, ...copyable } = activeStyle;
                void _omit;
                setPainterStyle(copyable);
                showToast(
                  'ok',
                  t(
                    'تم نسخ التنسيق — انقر أو اسحب على خلية أو نطاق لتطبيقه (Esc للإلغاء).',
                    'Format copied — click or drag over target cells to apply (Esc to cancel).'
                  )
                );
              }
            }}
            className={`${toolBtnClass} ${painterStyle ? 'border-amber-500 bg-amber-500/20 text-amber-700 dark:text-amber-300 ring-1 ring-amber-500/50' : ''}`}
            title={t('نسخ التنسيق (Format Painter)', 'Format Painter')}
            aria-label={t('نسخ التنسيق', 'Format Painter')}
          >
            <Paintbrush className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              set((prev) => ({ ...prev, freezeFirstRow: !prev.freezeFirstRow }), { immediate: true });
              showToast(
                'ok',
                !state.freezeFirstRow
                  ? t(
                      'تم تجميد الصف الأول أثناء التمرير وعند التصدير إلى Excel.',
                      'Header row frozen for scrolling and Excel export.'
                    )
                  : t('تم إلغاء تجميد الصف الأول.', 'Header row unfrozen.')
              );
            }}
            className={`${toolBtnClass} ${state.freezeFirstRow ? toolBtnActive : ''}`}
            title={t('تجميد الصف الأول أثناء التمرير (Freeze Header Row)', 'Freeze First Row')}
            aria-label={t('تجميد الصف الأول', 'Freeze First Row')}
          >
            <PanelTop className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Text Color */}
        <div className="flex items-center gap-1.5 border-s border-[var(--border-subtle)] ps-2">
          <TypeIcon className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
          <input
            type="color"
            value={activeStyle.color ?? '#111827'}
            onChange={(e) => applyStyle({ color: e.target.value })}
            aria-label={t('لون النص', 'Text color')}
            className="h-7 w-7 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0"
          />
          <div className="hidden xl:flex items-center gap-1">
            {QUICK_TEXT_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => applyStyle({ color: hex })}
                style={{ backgroundColor: hex }}
                aria-label={`Text color ${hex}`}
                className="h-4 w-4 rounded-sm border border-[var(--border-subtle)] cursor-pointer"
              />
            ))}
          </div>
        </div>

        {/* Cell Background Color */}
        <div className="flex items-center gap-1.5 border-s border-[var(--border-subtle)] ps-2">
          <PaintBucket className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
          <input
            type="color"
            value={activeStyle.bgColor ?? '#FFFFFF'}
            onChange={(e) => applyStyle({ bgColor: e.target.value })}
            aria-label={t('لون تعبئة الخلية', 'Cell fill color')}
            className="h-7 w-7 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0"
          />
          <div className="hidden xl:flex items-center gap-1">
            {QUICK_BG_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => applyStyle({ bgColor: hex })}
                style={{ backgroundColor: hex }}
                aria-label={`Fill color ${hex}`}
                className="h-4 w-4 rounded-sm border border-[var(--border-subtle)] cursor-pointer"
              />
            ))}
          </div>
        </div>

        {/* Professional Borders Menu */}
        <div ref={bordersMenuRef} className="relative inline-block border-s border-[var(--border-subtle)] ps-2">
          <button
            type="button"
            onClick={() => setBordersMenuOpen((v) => !v)}
            aria-expanded={bordersMenuOpen}
            aria-haspopup="menu"
            className={`${toolBtnClass} ${bordersMenuOpen ? toolBtnActive : ''}`}
            title={t('قائمة الحدود الاحترافية (نمط، سُمك، لون)', 'Professional Borders Menu')}
          >
            <Grid3x3 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('الحدود', 'Borders')}</span>
            <span
              className="h-2.5 w-2.5 rounded-full border border-slate-400/50"
              style={{ backgroundColor: borderColorDraft }}
            />
            <ChevronDown className="h-3 w-3 opacity-70" />
          </button>

          {bordersMenuOpen && (
            <div
              role="menu"
              className="absolute start-0 z-50 mt-2 w-72 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-2xl"
            >
              <p className="mb-2 text-[11px] font-bold text-[var(--text-secondary)]">
                {t('تطبيق نمط الحدود على التحديد', 'Apply Border Preset')}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'all', ar: 'كافة الحدود (شبكة)', en: 'All Borders' },
                    { id: 'outer', ar: 'حدود خارجية فقط', en: 'Outer Borders' },
                    { id: 'outer-thick', ar: 'خارجية عريضة', en: 'Thick Outer Box' },
                    { id: 'top', ar: 'حد علوي', en: 'Top Border' },
                    { id: 'bottom', ar: 'حد سفلي', en: 'Bottom Border' },
                    { id: 'none', ar: 'بلا حدود (محو)', en: 'Clear Borders' },
                  ] as Array<{ id: CellBorderStyle; ar: string; en: string }>
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      set(
                        (prev) =>
                          applyBordersToRange(
                            prev,
                            safeActiveRange,
                            preset.id,
                            borderColorDraft,
                            borderLineStyleDraft
                          ),
                        { immediate: true }
                      );
                      setBordersMenuOpen(false);
                    }}
                    className={`rounded-lg border px-2 py-1.5 text-start text-[11px] font-semibold transition-colors cursor-pointer ${
                      activeStyle.border === preset.id
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--btn-primary)]'
                    }`}
                  >
                    {t(preset.ar, preset.en)}
                  </button>
                ))}
              </div>

              <div className="my-2.5 border-t border-[var(--border-subtle)]" />

              {/* Border Color Picker */}
              <div className="mb-2.5">
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[var(--text-secondary)]">
                  <span>{t('لون الحدود', 'Border Color')}</span>
                  <span className="font-mono-tabular text-[10px]">{borderColorDraft}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={borderColorDraft}
                    onChange={(e) => setBorderColorDraft(e.target.value)}
                    aria-label={t('لون الحدود', 'Border color')}
                    className="h-7 w-8 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0"
                  />
                  {['#111827', '#475569', '#94A3B8', '#4F46E5', '#059669', '#DC2626', '#D97706'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setBorderColorDraft(hex)}
                      style={{ backgroundColor: hex }}
                      aria-label={`Border color ${hex}`}
                      className={`h-5 w-5 rounded border cursor-pointer ${
                        borderColorDraft.toLowerCase() === hex.toLowerCase()
                          ? 'border-indigo-500 ring-2 ring-indigo-400/50'
                          : 'border-[var(--border-subtle)]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Border Line Style & Thickness */}
              <div>
                <p className="mb-1.5 text-[11px] font-bold text-[var(--text-secondary)]">
                  {t('نمط وسُمك الخط', 'Line Style & Thickness')}
                </p>
                <div className="grid grid-cols-5 gap-1">
                  {(
                    [
                      { id: 'thin', ar: 'رفيع', en: 'Thin', borderCss: '1px solid' },
                      { id: 'medium', ar: 'متوسط', en: 'Med', borderCss: '2px solid' },
                      { id: 'thick', ar: 'عريض', en: 'Thick', borderCss: '3px solid' },
                      { id: 'dashed', ar: 'متقطع', en: 'Dash', borderCss: '2px dashed' },
                      { id: 'double', ar: 'مزدوج', en: 'Dbl', borderCss: '3px double' },
                    ] as Array<{ id: CellBorderLineStyle; ar: string; en: string; borderCss: string }>
                  ).map((ln) => (
                    <button
                      key={ln.id}
                      type="button"
                      onClick={() => setBorderLineStyleDraft(ln.id)}
                      className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-1.5 text-[10px] font-semibold cursor-pointer ${
                        borderLineStyleDraft === ln.id
                          ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span
                        className="w-full"
                        style={{ borderTop: `${ln.borderCss} ${borderColorDraft}` }}
                      />
                      <span>{t(ln.ar, ln.en)}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Batch Column/Row Sizing & Auto-Fit */}
        <div ref={sizingMenuRef} className="relative flex items-center gap-1 border-s border-[var(--border-subtle)] ps-2">
          <button
            type="button"
            onClick={() => {
              const sampleCol = selectedColSet.length > 0 ? selectedColSet[0] : safeActiveRange.c1;
              const sampleRow = selectedRowSet.length > 0 ? selectedRowSet[0] : safeActiveRange.r1;
              const colPx = state.colWidths[sampleCol] ?? DEFAULT_COL_WIDTH;
              const rowPx = state.rowHeights[sampleRow] ?? DEFAULT_ROW_HEIGHT;
              setUniformColDraft(String(sizingUnit === 'cm' ? pxToCm(colPx) : colPx));
              setUniformRowDraft(String(sizingUnit === 'cm' ? pxToCm(rowPx) : rowPx));
              setSizingMenuOpen((v) => !v);
            }}
            aria-expanded={sizingMenuOpen}
            aria-haspopup="menu"
            className={`${toolBtnClass} ${sizingMenuOpen ? toolBtnActive : ''}`}
            title={t('توحيد عرض الأعمدة وارتفاع الصفوف جملة واحدة', 'Uniform Column Width & Row Height')}
          >
            <Ruler className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('المقاسات', 'Sizing')}</span>
            <ChevronDown className="h-3 w-3 opacity-70" />
          </button>

          <button
            type="button"
            onClick={() => {
              const displayMap: Record<string, string> = {};
              for (const [k, ev] of Object.entries(evaluatedFormulas)) {
                displayMap[k] = ev.display;
              }
              set((prev) => autoFitColumnWidths(prev, displayMap), { immediate: true });
              showToast(
                'ok',
                t(
                  'تم ضبط عرض كافة الأعمدة تلقائياً حسب طول النصوص (Auto-Fit).',
                  'All column widths auto-fitted to their contents.'
                )
              );
            }}
            className={toolBtnClass}
            title={t('احتواء تلقائي لعرض الأعمدة حسب طول النص (Auto-Fit)', 'Auto-Fit Column Widths')}
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">{t('احتواء تلقائي', 'Auto-Fit')}</span>
          </button>

          {sizingMenuOpen && (
            <div
              role="menu"
              className="absolute start-0 top-full z-50 mt-2 w-72 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-2xl"
            >
              {/* Unit Toggle: px / cm */}
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                  {t('وحدة القياس', 'Unit')}
                </span>
                <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-0.5 text-[11px] font-bold">
                  {(['px', 'cm'] as const).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => {
                        if (u === sizingUnit) return;
                        const cNum = Number(uniformColDraft);
                        const rNum = Number(uniformRowDraft);
                        if (Number.isFinite(cNum) && cNum > 0) {
                          setUniformColDraft(
                            u === 'cm' ? String(pxToCm(cNum)) : String(cmToPx(cNum))
                          );
                        }
                        if (Number.isFinite(rNum) && rNum > 0) {
                          setUniformRowDraft(
                            u === 'cm' ? String(pxToCm(rNum)) : String(cmToPx(rNum))
                          );
                        }
                        setSizingUnit(u);
                      }}
                      className={`rounded-md px-2.5 py-0.5 transition-colors cursor-pointer ${
                        sizingUnit === u
                          ? 'bg-[var(--btn-primary)] text-white'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {u === 'px' ? 'px' : t('سم (cm)', 'cm')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-3">
                <label className="mb-1 block text-[11px] font-bold text-[var(--text-primary)]">
                  {sizingUnit === 'cm'
                    ? t('توحيد عرض الأعمدة (سم)', 'Uniform Column Width (cm)')
                    : t('توحيد عرض الأعمدة (بكسل)', 'Uniform Column Width (px)')}
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step={sizingUnit === 'cm' ? '0.1' : '1'}
                    min={sizingUnit === 'cm' ? pxToCm(MIN_COL_WIDTH) : MIN_COL_WIDTH}
                    max={sizingUnit === 'cm' ? pxToCm(MAX_COL_WIDTH) : MAX_COL_WIDTH}
                    value={uniformColDraft}
                    onChange={(e) => setUniformColDraft(e.target.value)}
                    className="h-8 w-20 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 font-mono-tabular text-xs font-bold text-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const raw = Number(uniformColDraft);
                      if (!Number.isFinite(raw) || raw <= 0) return;
                      const pxVal = sizingUnit === 'cm' ? cmToPx(raw) : Math.round(raw);
                      const targetCols =
                        selectedColSet.length > 0
                          ? selectedColSet
                          : makeRangeArray(safeActiveRange.c1, safeActiveRange.c2);
                      set((prev) => applyColumnWidthsToIndices(prev, targetCols, pxVal), {
                        immediate: true,
                      });
                      setSizingMenuOpen(false);
                      showToast(
                        'ok',
                        t(
                          `تم تعديل عرض ${targetCols.length} عمود محدد فقط.`,
                          `Updated width for ${targetCols.length} selected column(s) only.`
                        )
                      );
                    }}
                    className="flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1.5 text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] cursor-pointer"
                  >
                    {t('المحدد', 'Selected')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const raw = Number(uniformColDraft);
                      if (!Number.isFinite(raw) || raw <= 0) return;
                      const pxVal = sizingUnit === 'cm' ? cmToPx(raw) : Math.round(raw);
                      set((prev) => applyUniformColumnWidth(prev, pxVal), { immediate: true });
                      setSizingMenuOpen(false);
                      showToast(
                        'ok',
                        t('تم توحيد عرض جميع أعمدة الجدول.', 'Applied uniform width to all columns.')
                      );
                    }}
                    className="flex-1 rounded-md brand-gradient px-2 py-1.5 text-[11px] font-bold text-white hover:opacity-90 cursor-pointer"
                  >
                    {t('الكل', 'All')}
                  </button>
                </div>
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-3">
                <label className="mb-1 block text-[11px] font-bold text-[var(--text-primary)]">
                  {sizingUnit === 'cm'
                    ? t('توحيد ارتفاع الصفوف (سم)', 'Uniform Row Height (cm)')
                    : t('توحيد ارتفاع الصفوف (بكسل)', 'Uniform Row Height (px)')}
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step={sizingUnit === 'cm' ? '0.1' : '1'}
                    min={sizingUnit === 'cm' ? pxToCm(MIN_ROW_HEIGHT) : MIN_ROW_HEIGHT}
                    max={sizingUnit === 'cm' ? pxToCm(MAX_ROW_HEIGHT) : MAX_ROW_HEIGHT}
                    value={uniformRowDraft}
                    onChange={(e) => setUniformRowDraft(e.target.value)}
                    className="h-8 w-20 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 font-mono-tabular text-xs font-bold text-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const raw = Number(uniformRowDraft);
                      if (!Number.isFinite(raw) || raw <= 0) return;
                      const pxVal = sizingUnit === 'cm' ? cmToPx(raw) : Math.round(raw);
                      const targetRows =
                        selectedRowSet.length > 0
                          ? selectedRowSet
                          : makeRangeArray(safeActiveRange.r1, safeActiveRange.r2);
                      set((prev) => applyRowHeightsToIndices(prev, targetRows, pxVal), {
                        immediate: true,
                      });
                      setSizingMenuOpen(false);
                      showToast(
                        'ok',
                        t(
                          `تم تعديل ارتفاع ${targetRows.length} صف محدد فقط.`,
                          `Updated height for ${targetRows.length} selected row(s) only.`
                        )
                      );
                    }}
                    className="flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1.5 text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] cursor-pointer"
                  >
                    {t('المحدد', 'Selected')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const raw = Number(uniformRowDraft);
                      if (!Number.isFinite(raw) || raw <= 0) return;
                      const pxVal = sizingUnit === 'cm' ? cmToPx(raw) : Math.round(raw);
                      set((prev) => applyUniformRowHeight(prev, pxVal), { immediate: true });
                      setSizingMenuOpen(false);
                      showToast(
                        'ok',
                        t('تم توحيد ارتفاع جميع صفوف الجدول.', 'Applied uniform height to all rows.')
                      );
                    }}
                    className="flex-1 rounded-md brand-gradient px-2 py-1.5 text-[11px] font-bold text-white hover:opacity-90 cursor-pointer"
                  >
                    {t('الكل', 'All')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Merge / Unmerge */}
        <div className="flex items-center gap-1 border-s border-[var(--border-subtle)] ps-2">
          <button
            type="button"
            onClick={handleMerge}
            disabled={isSingleCellSelected}
            className={toolBtnClass}
            title={t('دمج الخلايا المحددة', 'Merge selected cells')}
          >
            <Combine className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('دمج', 'Merge')}</span>
          </button>
          <button
            type="button"
            onClick={handleUnmerge}
            disabled={!selectionOverlapsMerge}
            className={toolBtnClass}
            title={t('فك دمج الخلايا', 'Unmerge selected cells')}
          >
            <Split className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('فك الدمج', 'Unmerge')}</span>
          </button>
        </div>

        {/* Row Operations */}
        <div className="flex items-center gap-1 border-s border-[var(--border-subtle)] ps-2">
          <span className="text-[11px] font-bold text-[var(--text-secondary)] me-0.5">
            {t('صف', 'Row')}
          </span>
          <button
            type="button"
            onClick={handleAddRowBelow}
            disabled={state.rowCount >= MAX_ROWS}
            className={toolBtnClass}
            title={t('إضافة صف أسفل', 'Add row below')}
            aria-label={t('إضافة صف', 'Add row')}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleMoveRow(-1)}
            disabled={safeActiveRange.r1 <= 0}
            className={toolBtnClass}
            title={t('نقل الصف لأعلى', 'Move row up')}
            aria-label={t('نقل الصف لأعلى', 'Move row up')}
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleMoveRow(1)}
            disabled={safeActiveRange.r1 >= state.rowCount - 1}
            className={toolBtnClass}
            title={t('نقل الصف لأسفل', 'Move row down')}
            aria-label={t('نقل الصف لأسفل', 'Move row down')}
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleDeleteRow}
            disabled={state.rowCount <= 1}
            className={toolBtnClass}
            title={t('حذف الصف المحدد', 'Delete selected row')}
            aria-label={t('حذف الصف', 'Delete row')}
          >
            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
          </button>
        </div>

        {/* Column Operations */}
        <div className="flex items-center gap-1 border-s border-[var(--border-subtle)] ps-2">
          <span className="text-[11px] font-bold text-[var(--text-secondary)] me-0.5">
            {t('عمود', 'Col')}
          </span>
          <button
            type="button"
            onClick={handleAddColAfter}
            disabled={state.colCount >= MAX_COLS}
            className={toolBtnClass}
            title={t('إضافة عمود', 'Add column')}
            aria-label={t('إضافة عمود', 'Add column')}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleMoveCol(state.direction === 'rtl' ? 1 : -1)}
            disabled={
              state.direction === 'rtl'
                ? safeActiveRange.c1 >= state.colCount - 1
                : safeActiveRange.c1 <= 0
            }
            className={toolBtnClass}
            title={t('نقل العمود لليسار', 'Move column left')}
            aria-label={t('نقل العمود لليسار', 'Move column left')}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleMoveCol(state.direction === 'rtl' ? -1 : 1)}
            disabled={
              state.direction === 'rtl'
                ? safeActiveRange.c1 <= 0
                : safeActiveRange.c1 >= state.colCount - 1
            }
            className={toolBtnClass}
            title={t('نقل العمود لليمين', 'Move column right')}
            aria-label={t('نقل العمود لليمين', 'Move column right')}
          >
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleDeleteCol}
            disabled={state.colCount <= 1}
            className={toolBtnClass}
            title={t('حذف العمود المحدد', 'Delete selected column')}
            aria-label={t('حذف العمود', 'Delete column')}
          >
            <Minus className="h-3.5 w-3.5 text-rose-500" />
          </button>
        </div>

        {/* Pro Excel Tools: Sort, Auto-Number, Find & Replace, Number Formatting */}
        <div className="flex items-center gap-1 border-s border-[var(--border-subtle)] ps-2">
          <button
            type="button"
            onClick={() => handleSortColumn('asc')}
            className={toolBtnClass}
            title={t('فرز تصاعدي (A→Z) للعمود المحدد', 'Sort ascending (A→Z) by selected column')}
            aria-label={t('فرز تصاعدي', 'Sort ascending')}
          >
            <ArrowUpAZ className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <span className="hidden lg:inline">{t('فرز', 'Sort')}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSortColumn('desc')}
            className={toolBtnClass}
            title={t('فرز تنازلي (Z→A) للعمود المحدد', 'Sort descending (Z→A) by selected column')}
            aria-label={t('فرز تنازلي', 'Sort descending')}
          >
            <ArrowDownZA className="h-3.5 w-3.5 text-[var(--accent-text)]" />
          </button>
        </div>

        <div className="flex items-center gap-1 border-s border-[var(--border-subtle)] ps-2">
          <button
            type="button"
            onClick={handleAutoNumber}
            className={toolBtnClass}
            title={t('ترقيم وتعبئة تلقائية للعمود المحدد (1، 2، 3...)', 'Auto-number selected column (1, 2, 3...)')}
            aria-label={t('ترقيم تلقائي', 'Auto-number')}
          >
            <ListOrdered className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <span className="hidden sm:inline">{t('ترقيم', '1,2,3')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsFindOpen((v) => {
                const next = !v;
                if (next) {
                  window.setTimeout(() => {
                    findInputRef.current?.focus();
                    findInputRef.current?.select();
                  }, 20);
                }
                return next;
              });
            }}
            className={`${toolBtnClass} ${isFindOpen ? toolBtnActive : ''}`}
            title={t('البحث والاستبدال داخل الجدول (Ctrl+F)', 'Find & Replace (Ctrl+F)')}
            aria-label={t('البحث والاستبدال', 'Find & Replace')}
          >
            <Search className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <span className="hidden sm:inline">{t('بحث', 'Find')}</span>
          </button>
        </div>

        <div className="flex items-center gap-1 border-s border-[var(--border-subtle)] ps-2">
          <button
            type="button"
            onClick={() => handleApplyNumberFormat(NUM_FMT_CURRENCY, 'عملة / فاصلة آلاف', 'Currency / Thousands')}
            className={`${toolBtnClass} font-mono-tabular ${activeStyle.numFmt?.includes(',') ? toolBtnActive : ''}`}
            title={t('تنسيق عملة / فاصلة آلاف (#,##0.00)', 'Format as Currency / Thousands (#,##0.00)')}
            aria-label={t('فاصلة آلاف / عملة', 'Currency format')}
          >
            <span>,00</span>
          </button>
          <button
            type="button"
            onClick={() => handleApplyNumberFormat(NUM_FMT_PERCENT, 'نسبة مئوية (%)', 'Percentage (%)')}
            className={`${toolBtnClass} ${activeStyle.numFmt?.includes('%') ? toolBtnActive : ''}`}
            title={t('تنسيق نسبة مئوية (%)', 'Format as Percentage (%)')}
            aria-label={t('نسبة مئوية', 'Percentage format')}
          >
            <Percent className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleAdjustDecimals(1)}
            className={`${toolBtnClass} font-mono-tabular text-[11px]`}
            title={t('زيادة الخانات العشرية (.0 → .00)', 'Increase Decimal Places')}
            aria-label={t('زيادة الخانات العشرية', 'Increase decimals')}
          >
            <span>.0+</span>
          </button>
          <button
            type="button"
            onClick={() => handleAdjustDecimals(-1)}
            className={`${toolBtnClass} font-mono-tabular text-[11px]`}
            title={t('إنقاص الخانات العشرية (.00 → .0)', 'Decrease Decimal Places')}
            aria-label={t('إنقاص الخانات العشرية', 'Decrease decimals')}
          >
            <span>.0-</span>
          </button>
        </div>
      </div>

      {/* Dedicated Header & Footer Fields */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="flex flex-col gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs font-semibold text-[var(--text-secondary)]">
          <span>{t('رأس الصفحة عند الطباعة والتصدير (Page Header)', 'Print & Export Page Header')}</span>
          <input
            type="text"
            dir="auto"
            value={state.headerText}
            onChange={(e) => set((prev) => ({ ...prev, headerText: e.target.value }))}
            placeholder={t('مثال: اسم الشركة — تقرير المبيعات | صفحة &P', 'Example: Company Name — Sales Report | Page &P')}
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs font-semibold text-[var(--text-secondary)]">
          <span>{t('تذييل الصفحة عند الطباعة والتصدير (Page Footer)', 'Print & Export Page Footer')}</span>
          <input
            type="text"
            dir="auto"
            value={state.footerText}
            onChange={(e) => set((prev) => ({ ...prev, footerText: e.target.value }))}
            placeholder={t('مثال: جميع الحقوق محفوظة أو تاريخ الإصدار', 'Example: Confidential — Generated locally')}
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
          />
        </label>
      </div>

      {/* Active Cell / Formula Bar */}
      <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
        <span className="inline-flex min-w-[68px] items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1 font-mono-tabular text-xs font-bold text-[var(--accent-text)]">
          {formatRangeRef(safeActiveRange)}
        </span>
        <span className="text-xs font-bold italic text-[var(--text-secondary)] select-none">fx</span>
        <input
          type="text"
          dir="auto"
          value={editingCell ? editingCell.draft : (activeCellData?.value ?? '')}
          onChange={(e) => {
            const val = e.target.value;
            if (editingCell) {
              setEditingCell({ ...editingCell, draft: val });
            } else {
              set(
                (prev) => updateCellValue(prev, safeActiveRange.r1, safeActiveRange.c1, val),
                { immediate: false }
              );
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && editingCell) {
              e.preventDefault();
              commitInlineEdit({ dr: 1, dc: 0 });
            }
          }}
          placeholder={t('اكتب قيمة نصية أو رقمية أو صيغة مثل =SUM(E3:E6) أو =AVERAGE(E3:E6)', 'Type text, number, or formula like =SUM(E3:E6) or =AVERAGE(E3:E6)')}
          className="h-8 flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
        />
        {!editingCell && activeCellEval?.isFormula && (
          <span
            className={`shrink-0 rounded-md border px-2 py-1 font-mono-tabular text-xs font-bold ${
              activeCellEval.error
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300'
                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            }`}
            title={t('الناتج المحسوب تلقائياً للصيغة', 'Live calculated formula result')}
          >
            = {activeCellEval.display}
          </span>
        )}
      </div>

      {/* Toast Notification */}
      {statusMessage && (
        <div
          role="status"
          className={`rounded-lg border px-3.5 py-2 text-xs font-semibold ${
            statusMessage.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Spreadsheet Canvas Frame (Clean Printable Area) */}
      <div
        id="excel-print-area"
        className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm focus:outline-none"
        tabIndex={0}
        onKeyDown={handleGridKeyDown}
        aria-label={t('مساحة عمل جدول Excel التفاعلية', 'Interactive Excel table canvas')}
      >
        {/* Live Page Header Preview Band */}
        <div
          dir={state.direction}
          className="flex items-center justify-between border-b border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)]/60 px-4 py-2 text-xs text-[var(--text-secondary)]"
        >
          <span className="truncate font-semibold">
            {formatPrintHeaderFooterText(state.headerText) || t('(بلا رأس صفحة)', '(No page header)')}
          </span>
          <span className="excel-no-print shrink-0 font-mono-tabular text-[11px] opacity-70">
            {t('رأس الصفحة', 'Header')}
          </span>
        </div>

        {/* Scrollable Grid (vertically scrollable when First Row is frozen) */}
        <div
          className={`excel-print-scroll overflow-x-auto bg-white dark:bg-slate-900 ${
            state.freezeFirstRow ? 'max-h-[68vh] overflow-y-auto' : ''
          } ${painterStyle ? 'cursor-crosshair' : ''}`}
        >
          <div dir={state.direction} style={{ width: `${totalGridWidth}px`, minWidth: '100%' }}>
            <table
              className="border-collapse table-fixed"
              style={{ width: `${totalGridWidth}px` }}
            >
              <colgroup>
                <col className="excel-no-print" style={{ width: '44px' }} />
                {Array.from({ length: state.colCount }).map((_, c) => (
                  <col key={c} style={{ width: `${effectiveColWidth(c)}px` }} />
                ))}
                <col className="excel-no-print" style={{ width: '34px' }} />
              </colgroup>
              <thead className="excel-no-print">
                <tr>
                  <th
                    className={`excel-no-print h-8 select-none border border-slate-300 bg-slate-100 text-[11px] font-bold text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 ${
                      state.freezeFirstRow ? 'sticky top-0 z-30' : ''
                    }`}
                  >
                    #
                  </th>
                  {Array.from({ length: state.colCount }).map((_, c) => {
                    const isExplicitColSel = selectedColSet.includes(c);
                    const isColSelected =
                      isExplicitColSel ||
                      (selectedRowSet.length === 0 &&
                        c >= safeActiveRange.c1 &&
                        c <= safeActiveRange.c2);
                    return (
                      <th
                        key={c}
                        onPointerDown={(e) => handleColHeaderPointerDown(e, c)}
                        onPointerEnter={() => handleColHeaderPointerEnter(c)}
                        onContextMenu={(e) => openContextMenu(e, 'col', safeActiveRange.r1, c)}
                        style={{ cursor: COL_SELECT_CURSOR }}
                        title={t(
                          'انقر أو اسحب لتحديد الأعمدة بالكامل (Shift للنطاق، Ctrl لعدة أعمدة متفرقة)',
                          'Click or drag to select entire columns (Shift for range, Ctrl for multi-select)'
                        )}
                        className={`h-8 select-none border border-slate-300 text-xs font-bold transition-colors dark:border-slate-700 ${
                          state.freezeFirstRow ? 'sticky top-0 z-30' : 'relative'
                        } ${
                          isExplicitColSel
                            ? 'border-b-2 border-b-indigo-600 bg-indigo-600 text-white'
                            : isColSelected
                            ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-200'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-center gap-1 px-2">
                          <span>{colIndexToLetter(c)}</span>
                          <span className="font-mono-tabular text-[10px] font-normal opacity-75">
                            {effectiveColWidth(c)}px
                          </span>
                        </div>
                        {/* Column Resize Handle */}
                        <div
                          onPointerDown={(e) => startResizeCol(e, c)}
                          role="separator"
                          aria-orientation="vertical"
                          title={t('اسحب لتغيير عرض العمود', 'Drag to resize column width')}
                          className={`absolute top-0 bottom-0 z-20 w-2 cursor-col-resize hover:bg-indigo-500/70 ${
                            state.direction === 'rtl' ? 'left-[-4px]' : 'right-[-4px]'
                          }`}
                        />
                      </th>
                    );
                  })}
                  {/* Quick Add Column (+) Header */}
                  <th
                    className={`excel-no-print h-8 border border-slate-300 bg-slate-100 p-0 dark:border-slate-700 dark:bg-slate-800 ${
                      state.freezeFirstRow ? 'sticky top-0 z-30' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleInsertColAt(state.colCount)}
                      disabled={state.colCount >= MAX_COLS}
                      title={t('إضافة عمود جديد', 'Add new column')}
                      aria-label={t('إضافة عمود جديد', 'Add new column')}
                      className="flex h-full w-full items-center justify-center text-indigo-600 transition-colors hover:bg-indigo-100 disabled:opacity-40 dark:text-indigo-300 dark:hover:bg-indigo-900/50 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: state.rowCount }).map((_, r) => {
                  const rowHeight = effectiveRowHeight(r);
                  const isExplicitRowSel = selectedRowSet.includes(r);
                  const isRowSelected =
                    isExplicitRowSel ||
                    (selectedColSet.length === 0 &&
                      r >= safeActiveRange.r1 &&
                      r <= safeActiveRange.r2);
                  const isFrozenRow = Boolean(state.freezeFirstRow && r === 0);
                  return (
                    <tr key={r} style={{ height: `${rowHeight}px` }}>
                      {/* Row Number + Resize Handle */}
                      <th
                        onPointerDown={(e) => handleRowHeaderPointerDown(e, r)}
                        onPointerEnter={() => handleRowHeaderPointerEnter(r)}
                        onContextMenu={(e) => openContextMenu(e, 'row', r, safeActiveRange.c1)}
                        style={{
                          cursor:
                            state.direction === 'rtl'
                              ? ROW_SELECT_CURSOR_RTL
                              : ROW_SELECT_CURSOR_LTR,
                        }}
                        title={t(
                          'انقر أو اسحب لتحديد الصفوف بالكامل (Shift للنطاق، Ctrl لعدة صفوف متفرقة)',
                          'Click or drag to select entire rows (Shift for range, Ctrl for multi-select)'
                        )}
                        className={`excel-no-print select-none border border-slate-300 font-mono-tabular text-xs font-bold transition-colors dark:border-slate-700 ${
                          isFrozenRow
                            ? 'sticky top-8 z-25 shadow-[0_2px_4px_-1px_rgba(15,23,42,0.12)]'
                            : 'relative'
                        } ${
                          isExplicitRowSel
                            ? 'border-e-2 border-e-indigo-600 bg-indigo-600 text-white'
                            : isRowSelected
                            ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-200'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {r + 1}
                        <div
                          onPointerDown={(e) => startResizeRow(e, r)}
                          role="separator"
                          aria-orientation="horizontal"
                          title={t('اسحب لتغيير ارتفاع الصف', 'Drag to resize row height')}
                          className="absolute right-0 bottom-[-4px] left-0 z-20 h-2 cursor-row-resize hover:bg-indigo-500/70"
                        />
                      </th>

                      {Array.from({ length: state.colCount }).map((__, c) => {
                        const merge = findMergeForCell(state.merges, r, c);
                        if (merge && !isMergeOrigin(merge, r, c)) {
                          return null;
                        }

                        const rowSpan = merge ? merge.r2 - merge.r1 + 1 : 1;
                        const colSpan = merge ? merge.c2 - merge.c1 + 1 : 1;

                        const k = cellKey(r, c);
                        const data = state.cells[k];
                        const evalInfo = evaluatedFormulas[k];
                        const isFormula = isFormulaString(data?.value);
                        const rawDisplayValue = isFormula ? (evalInfo?.display ?? data?.value ?? '') : (data?.value ?? '');
                        const st = data?.style ?? {};
                        const displayValue = evalInfo?.error
                          ? rawDisplayValue
                          : formatValueWithNumFmt(rawDisplayValue, st.numFmt);
                        const isFindMatch = isFindOpen && findMatchKeySet.has(k);
                        const isActiveFindCell =
                          isFindOpen && activeFindMatch?.r === r && activeFindMatch?.c === c;
                        const isEditing = editingCell?.r === r && editingCell?.c === c;
                        const inHeaderColSel =
                          selectedColSet.length > 0 &&
                          (merge
                            ? Array.from({ length: colSpan }, (_, off) => c + off).some((cc) =>
                                selectedColSet.includes(cc)
                              )
                            : selectedColSet.includes(c));
                        const inHeaderRowSel =
                          selectedRowSet.length > 0 &&
                          (merge
                            ? Array.from({ length: rowSpan }, (_, off) => r + off).some((rr) =>
                                selectedRowSet.includes(rr)
                              )
                            : selectedRowSet.includes(r));
                        const isSelected =
                          inHeaderColSel ||
                          inHeaderRowSel ||
                          (selectedColSet.length === 0 &&
                            selectedRowSet.length === 0 &&
                            (merge
                              ? merge.r1 <= safeActiveRange.r2 &&
                                merge.r2 >= safeActiveRange.r1 &&
                                merge.c1 <= safeActiveRange.c2 &&
                                merge.c2 >= safeActiveRange.c1
                              : isCellInRange(safeActiveRange, r, c)));
                        const isPrimary =
                          selectedColSet.length === 0 &&
                          selectedRowSet.length === 0 &&
                          safeActiveRange.r1 === r &&
                          safeActiveRange.c1 === c;

                        const borderMode = st.border ?? 'all';
                        const lineStyle =
                          borderMode === 'outer-thick' ? 'thick' : (st.borderLineStyle ?? 'thin');
                        const cssBorderStyle =
                          lineStyle === 'dashed' ? 'dashed' : lineStyle === 'double' ? 'double' : 'solid';
                        const cssBorderW =
                          lineStyle === 'thick' || lineStyle === 'double'
                            ? '3px'
                            : lineStyle === 'medium'
                            ? '2px'
                            : '1px';
                        const cssBorderColor = st.borderColor || '#CBD5E1';
                        const borderValue = `${cssBorderW} ${cssBorderStyle} ${cssBorderColor}`;
                        const faintBorder = state.showGridLines ? '1px dashed #E2E8F0' : 'none';

                        const cellBorderCss: React.CSSProperties =
                          borderMode === 'none'
                            ? {
                                borderTop: faintBorder,
                                borderRight: faintBorder,
                                borderBottom: faintBorder,
                                borderLeft: faintBorder,
                              }
                            : st.borderSides
                            ? {
                                borderTop: st.borderSides.top ? borderValue : faintBorder,
                                borderRight: st.borderSides.right ? borderValue : faintBorder,
                                borderBottom: st.borderSides.bottom ? borderValue : faintBorder,
                                borderLeft: st.borderSides.left ? borderValue : faintBorder,
                              }
                            : borderMode === 'bottom'
                            ? {
                                borderTop: faintBorder,
                                borderRight: faintBorder,
                                borderBottom: borderValue,
                                borderLeft: faintBorder,
                              }
                            : borderMode === 'top'
                            ? {
                                borderTop: borderValue,
                                borderRight: faintBorder,
                                borderBottom: faintBorder,
                                borderLeft: faintBorder,
                              }
                            : {
                                borderTop: borderValue,
                                borderRight: borderValue,
                                borderBottom: borderValue,
                                borderLeft: borderValue,
                              };

                        const vAlign = st.verticalAlign ?? 'middle';
                        const flexAlignItems =
                          vAlign === 'top' ? 'flex-start' : vAlign === 'bottom' ? 'flex-end' : 'center';
                        const shouldWrap = st.wrapText !== false;

                        return (
                          <td
                            key={c}
                            rowSpan={rowSpan}
                            colSpan={colSpan}
                            onPointerDown={(e) => handleCellPointerDown(e, r, c)}
                            onPointerEnter={() => handleCellPointerEnter(r, c)}
                            onContextMenu={(e) => openContextMenu(e, 'cell', r, c)}
                            onDoubleClick={() => startEditing(r, c)}
                            title={isFormula ? `fx: ${data?.value}` : undefined}
                            style={{
                              backgroundColor: st.bgColor || '#FFFFFF',
                              color: evalInfo?.error ? '#DC2626' : (st.color || '#111827'),
                              fontWeight: st.bold ? 700 : 400,
                              fontStyle: st.italic ? 'italic' : 'normal',
                              fontSize: `${st.fontSize ?? 11}pt`,
                              fontFamily: st.fontFamily || state.defaultFontFamily,
                              textAlign: st.align || (state.direction === 'rtl' ? 'right' : 'left'),
                              verticalAlign: vAlign,
                              ...cellBorderCss,
                            }}
                            className={`p-0 select-none transition-shadow ${
                              isFrozenRow
                                ? 'sticky top-8 z-20 shadow-[0_2px_4px_-1px_rgba(15,23,42,0.12)]'
                                : 'relative'
                            } ${
                              isPrimary
                                ? `${isFrozenRow ? 'z-25' : 'z-10'} outline outline-2 outline-indigo-600 -outline-offset-2`
                                : isActiveFindCell
                                ? `${isFrozenRow ? 'z-25' : 'z-10'} outline outline-2 outline-amber-500 -outline-offset-2 after:pointer-events-none after:absolute after:inset-0 after:bg-amber-400/25`
                                : isFindMatch
                                ? `${isFrozenRow ? 'z-20' : 'z-[6]'} after:pointer-events-none after:absolute after:inset-0 after:bg-amber-300/20`
                                : isSelected
                                ? `${isFrozenRow ? 'z-20' : 'z-[5]'} ring-1 ring-inset ring-indigo-500/70 after:pointer-events-none after:absolute after:inset-0 after:bg-indigo-500/12`
                                : ''
                            }`}
                          >
                            {isEditing ? (
                              <input
                                ref={inlineInputRef}
                                type="text"
                                dir="auto"
                                value={editingCell.draft}
                                onChange={(e) =>
                                  setEditingCell((prev) => (prev ? { ...prev, draft: e.target.value } : null))
                                }
                                onBlur={() => commitInlineEdit()}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    commitInlineEdit({ dr: 1, dc: 0 });
                                  } else if (e.key === 'Tab') {
                                    e.preventDefault();
                                    commitInlineEdit({
                                      dr: 0,
                                      dc: e.shiftKey ? -1 : 1,
                                    });
                                  } else if (e.key === 'Escape') {
                                    e.preventDefault();
                                    setEditingCell(null);
                                  }
                                }}
                                style={{
                                  textAlign: st.align || (state.direction === 'rtl' ? 'right' : 'left'),
                                  fontWeight: st.bold ? 700 : 400,
                                  fontStyle: st.italic ? 'italic' : 'normal',
                                  fontSize: `${st.fontSize ?? 11}pt`,
                                  fontFamily: st.fontFamily || state.defaultFontFamily,
                                  color: st.color || '#111827',
                                  backgroundColor: st.bgColor || '#FFFFFF',
                                }}
                                className="h-full w-full px-2 py-1 focus:outline-none"
                              />
                            ) : (
                              <div
                                dir="auto"
                                className="flex h-full w-full px-2 py-1 leading-snug break-words"
                                style={{
                                  alignItems: flexAlignItems,
                                  justifyContent:
                                    (st.align || (state.direction === 'rtl' ? 'right' : 'left')) === 'center'
                                      ? 'center'
                                      : (st.align || (state.direction === 'rtl' ? 'right' : 'left')) === 'right'
                                      ? state.direction === 'rtl'
                                        ? 'flex-start'
                                        : 'flex-end'
                                      : state.direction === 'rtl'
                                      ? 'flex-end'
                                      : 'flex-start',
                                }}
                              >
                                <span
                                  className={`w-full overflow-hidden text-ellipsis ${
                                    shouldWrap ? 'whitespace-pre-wrap' : 'whitespace-nowrap'
                                  } ${isFormula ? 'font-mono-tabular' : ''}`}
                                >
                                  {displayValue}
                                </span>
                              </div>
                            )}
                          </td>
                        );
                      })}
                      {/* Right-edge Quick Add Column Strip */}
                      <td className="excel-no-print border border-dashed border-slate-200 bg-slate-50/40 p-0 dark:border-slate-700/70 dark:bg-slate-800/30" />
                    </tr>
                  );
                })}
                {/* Quick Add Row (+) Bar directly below last row */}
                <tr className="excel-no-print">
                  <td
                    colSpan={state.colCount + 2}
                    className="border border-slate-300 bg-slate-50/80 p-0 dark:border-slate-700 dark:bg-slate-800/60"
                  >
                    <button
                      type="button"
                      onClick={() => handleInsertRowAt(state.rowCount)}
                      disabled={state.rowCount >= MAX_ROWS}
                      className="flex h-8 w-full items-center justify-center gap-1.5 text-xs font-bold text-indigo-600 transition-colors hover:bg-indigo-100/70 disabled:opacity-40 dark:text-indigo-300 dark:hover:bg-indigo-900/40 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{t('إضافة صف جديد', 'Add New Row')}</span>
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Live Page Footer Preview Band */}
        <div
          dir={state.direction}
          className="flex items-center justify-between border-t border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)]/60 px-4 py-2 text-xs text-[var(--text-secondary)]"
        >
          <span className="truncate font-semibold">
            {formatPrintHeaderFooterText(state.footerText) || t('(بلا تذييل صفحة)', '(No page footer)')}
          </span>
          <span className="excel-no-print shrink-0 font-mono-tabular text-[11px] opacity-70">
            {t('تذييل الصفحة', 'Footer')}
          </span>
        </div>
      </div>

      {/* Multi-Sheet Workbook Tabs Bar */}
      <div
        role="tablist"
        aria-label={t('أوراق عمل المصنف', 'Workbook worksheets')}
        className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2"
      >
        <FileSpreadsheet className="me-1 h-4 w-4 shrink-0 text-[var(--accent-text)]" />
        {sheets.map((sheetEntry) => {
          const isActive = sheetEntry.id === activeSheet.id;
          const isRenaming = renamingSheet?.id === sheetEntry.id;
          return (
            <div
              key={sheetEntry.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSwitchSheet(sheetEntry.id)}
              onDoubleClick={() =>
                setRenamingSheet({ id: sheetEntry.id, draft: sheetEntry.state.title })
              }
              className={`group inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition-colors cursor-pointer ${
                isActive
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)] shadow-xs'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--btn-primary)]/50 hover:text-[var(--text-primary)]'
              }`}
              title={t('انقر للتبديل أو انقر مرتين لإعادة التسمية', 'Click to switch or double-click to rename')}
            >
              {isRenaming ? (
                <input
                  ref={renameInputRef}
                  type="text"
                  maxLength={31}
                  value={renamingSheet.draft}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    setRenamingSheet((prev) =>
                      prev ? { ...prev, draft: e.target.value } : null
                    )
                  }
                  onBlur={handleCommitRenameSheet}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCommitRenameSheet();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      setRenamingSheet(null);
                    }
                  }}
                  className="h-5 w-28 rounded border border-[var(--btn-primary)] bg-[var(--bg-page)] px-1.5 text-xs font-bold text-[var(--text-primary)] focus:outline-none"
                />
              ) : (
                <>
                  <span className="max-w-[140px] truncate">{sheetEntry.state.title}</span>
                  {isActive && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRenamingSheet({ id: sheetEntry.id, draft: sheetEntry.state.title });
                      }}
                      title={t('إعادة تسمية الورقة', 'Rename sheet')}
                      aria-label={t('إعادة تسمية الورقة', 'Rename sheet')}
                      className="rounded p-0.5 opacity-60 transition-opacity hover:opacity-100 cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  )}
                  {sheets.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteSheet(sheetEntry.id);
                      }}
                      title={t('حذف هذه الورقة', 'Delete this sheet')}
                      aria-label={t('حذف هذه الورقة', 'Delete this sheet')}
                      className="rounded p-0.5 text-rose-500 opacity-60 transition-opacity hover:bg-rose-500/10 hover:opacity-100 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={handleAddSheet}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-dashed border-[var(--btn-primary)]/60 bg-transparent px-2.5 text-xs font-bold text-[var(--accent-text)] transition-colors hover:bg-[var(--purple-panel)] cursor-pointer"
          title={t('إضافة ورقة عمل جديدة إلى المصنف', 'Add a new worksheet to the workbook')}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t('ورقة جديدة', 'New Sheet')}</span>
        </button>

        <span className="ms-auto hidden text-[11px] font-semibold text-[var(--text-secondary)] sm:inline">
          {t(
            `${sheets.length} ${sheets.length === 1 ? 'ورقة' : 'أوراق'} — تُصدَّر معاً في مصنف .xlsx واحد`,
            `${sheets.length} sheet${sheets.length === 1 ? '' : 's'} — exported together in one .xlsx`
          )}
        </span>
      </div>

      {/* Unified Undo / Redo Bar directly below workspace */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5">
        <HistoryControls
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={undo}
          onRedo={redo}
          historyCount={historyCount}
          futureCount={futureCount}
          onReset={handleReset}
          resetLabelAr="إعادة ضبط الجدول"
          resetLabelEn="Reset Table"
        />
        <p className="text-xs text-[var(--text-secondary)]">
          {t(
            'نصيحة: انقر مرتين للكتابة داخل الخلية، اسحب حدود الأعمدة والصفوف لتغيير المقاس لحظياً، واسحب لتحديد نطاق ودمج الخلايا.',
            'Tip: Double-click to edit inline, drag column/row borders to resize live, and drag cells to select & merge.'
          )}
        </p>
      </div>

      {/* Floating Live Dimension Readout Tooltip while Resizing */}
      {resizeDrag && (
        <div
          className="pointer-events-none fixed z-50 rounded-md bg-slate-900 px-2.5 py-1 font-mono-tabular text-xs font-bold text-white shadow-lg"
          style={{
            left: `${resizeDrag.clientX + 14}px`,
            top: `${resizeDrag.clientY + 14}px`,
          }}
        >
          {resizeDrag.kind === 'col'
            ? `${colIndexToLetter(resizeDrag.index)}: ${resizeDrag.currentSize} px (${(resizeDrag.currentSize / 7).toFixed(1)} ch)`
            : `Row ${resizeDrag.index + 1}: ${resizeDrag.currentSize} px (${(resizeDrag.currentSize * 0.75).toFixed(1)} pt)`}
        </div>
      )}
      {/* Right-Click Context Menu for Row & Column Insertion/Deletion */}
      {contextMenu && (
        <div
          role="menu"
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
          style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
          className="fixed z-50 w-60 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 shadow-xl"
        >
          <div className="mb-1 border-b border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-secondary)]">
            {contextMenu.target === 'col' && selectedColSet.length > 0
              ? t(
                  `الأعمدة المحددة: ${formatIndexListLabel(selectedColSet, 'col')}`,
                  `Selected Cols: ${formatIndexListLabel(selectedColSet, 'col')}`
                )
              : contextMenu.target === 'row' && selectedRowSet.length > 0
              ? t(
                  `الصفوف المحددة: ${formatIndexListLabel(selectedRowSet, 'row')}`,
                  `Selected Rows: ${formatIndexListLabel(selectedRowSet, 'row')}`
                )
              : t(
                  `صف ${contextMenu.rowIdx + 1} · عمود ${colIndexToLetter(contextMenu.colIdx)}`,
                  `Row ${contextMenu.rowIdx + 1} · Col ${colIndexToLetter(contextMenu.colIdx)}`
                )}
          </div>
          {(contextMenu.target === 'col' || selectedColSet.length > 0 || contextMenu.target === 'cell') && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const cols =
                  selectedColSet.length > 0
                    ? selectedColSet
                    : contextMenu.target === 'col'
                    ? [contextMenu.colIdx]
                    : makeRangeArray(safeActiveRange.c1, safeActiveRange.c2);
                openSizeDialog('col', cols);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-start text-xs font-bold text-[var(--accent-text)] transition-colors hover:bg-[var(--purple-panel)] cursor-pointer"
            >
              <Ruler className="h-3.5 w-3.5" />
              <span>{t('تحديد عرض الأعمدة المحددة...', 'Set Column Width...')}</span>
            </button>
          )}
          {(contextMenu.target === 'row' || selectedRowSet.length > 0 || contextMenu.target === 'cell') && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const rows =
                  selectedRowSet.length > 0
                    ? selectedRowSet
                    : contextMenu.target === 'row'
                    ? [contextMenu.rowIdx]
                    : makeRangeArray(safeActiveRange.r1, safeActiveRange.r2);
                openSizeDialog('row', rows);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-start text-xs font-bold text-[var(--accent-text)] transition-colors hover:bg-[var(--purple-panel)] cursor-pointer"
            >
              <Ruler className="h-3.5 w-3.5" />
              <span>{t('تحديد ارتفاع الصفوف المحددة...', 'Set Row Height...')}</span>
            </button>
          )}
          <div className="my-1 border-t border-[var(--border-subtle)]" />
          <button
            type="button"
            role="menuitem"
            disabled={state.rowCount >= MAX_ROWS}
            onClick={() => handleInsertRowAt(contextMenu.rowIdx)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-start text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--purple-panel)] hover:text-[var(--accent-text)] disabled:opacity-40 cursor-pointer"
          >
            <ArrowUp className="h-3.5 w-3.5" />
            <span>{t('إدراج صف أعلى', 'Insert Row Above')}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={state.rowCount >= MAX_ROWS}
            onClick={() => handleInsertRowAt(contextMenu.rowIdx + 1)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-start text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--purple-panel)] hover:text-[var(--accent-text)] disabled:opacity-40 cursor-pointer"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            <span>{t('إدراج صف أسفل', 'Insert Row Below')}</span>
          </button>
          <div className="my-1 border-t border-[var(--border-subtle)]" />
          <button
            type="button"
            role="menuitem"
            disabled={state.colCount >= MAX_COLS}
            onClick={() =>
              handleInsertColAt(
                state.direction === 'rtl' ? contextMenu.colIdx : contextMenu.colIdx + 1
              )
            }
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-start text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--purple-panel)] hover:text-[var(--accent-text)] disabled:opacity-40 cursor-pointer"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>{t('إدراج عمود يمين', 'Insert Column Right')}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={state.colCount >= MAX_COLS}
            onClick={() =>
              handleInsertColAt(
                state.direction === 'rtl' ? contextMenu.colIdx + 1 : contextMenu.colIdx
              )
            }
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-start text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--purple-panel)] hover:text-[var(--accent-text)] disabled:opacity-40 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t('إدراج عمود يسار', 'Insert Column Left')}</span>
          </button>
          <div className="my-1 border-t border-[var(--border-subtle)]" />
          <button
            type="button"
            role="menuitem"
            disabled={state.rowCount <= 1}
            onClick={() => handleDeleteRowAt(contextMenu.rowIdx)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-start text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-500/10 disabled:opacity-40 dark:text-rose-400 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{t('حذف هذا الصف', 'Delete Row')}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={state.colCount <= 1}
            onClick={() => handleDeleteColAt(contextMenu.colIdx)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-start text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-500/10 disabled:opacity-40 dark:text-rose-400 cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" />
            <span>{t('حذف هذا العمود', 'Delete Column')}</span>
          </button>
        </div>
      )}
      {/* Ready Templates Library Modal (+100 Templates) */}
      <ExcelTemplatesModal
        open={isTemplatesModalOpen}
        onClose={() => setIsTemplatesModalOpen(false)}
        onSelectTemplate={handleSelectTemplate}
      />
      {/* AI Table OCR Modal */}
      <ExcelTableOcrModal
        open={isOcrModalOpen}
        onClose={() => setIsOcrModalOpen(false)}
        onImport={handleImportOcrTable}
      />

      {/* PDF Preview & Open-in-New-Tab Print Modal */}
      {pdfPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setPdfPreview(null)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-[var(--text-primary)]">
                  {t('معاينة ملف PDF للطباعة', 'Print-Ready PDF Preview')}
                </h3>
                <p className="truncate text-xs text-[var(--text-secondary)]">
                  {pdfPreview.fileName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPdfPreview(null)}
                aria-label={t('إغلاق', 'Close')}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 bg-slate-100 dark:bg-slate-900">
              <iframe
                src={pdfPreview.url}
                title={pdfPreview.fileName}
                className="h-[60vh] w-full border-0"
              />
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3">
              <a
                href={pdfPreview.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--btn-primary)] bg-[var(--purple-panel)] px-4 text-xs font-bold text-[var(--accent-text)] transition-colors hover:bg-[var(--btn-primary)] hover:text-white"
              >
                <ExternalLink className="h-4 w-4" />
                <span>
                  {t('فتح في تبويب مستقل للطباعة', 'Open in New Tab to Print')}
                </span>
              </a>

              <div className="flex items-center gap-2">
                <a
                  href={pdfPreview.url}
                  download={pdfPreview.fileName}
                  className="inline-flex h-9 items-center gap-2 rounded-lg brand-gradient px-4 text-xs font-bold text-white transition-opacity hover:opacity-90"
                >
                  <FileDown className="h-4 w-4" />
                  <span>{t('تحميل PDF', 'Download PDF')}</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPdfPreview(null)}
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] px-3.5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  {t('إغلاق', 'Close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Floating Mini-Dialog for Exact Column Width / Row Height (px or cm) */}
      {sizeDialog && (() => {
        const parsedVal = Number(sizeDialog.valueDraft);
        const equivPx =
          Number.isFinite(parsedVal) && parsedVal > 0
            ? sizeDialog.unit === 'cm'
              ? cmToPx(parsedVal)
              : Math.round(parsedVal)
            : 0;
        const clampedPx =
          equivPx > 0
            ? sizeDialog.kind === 'col'
              ? clamp(equivPx, MIN_COL_WIDTH, MAX_COL_WIDTH)
              : clamp(equivPx, MIN_ROW_HEIGHT, MAX_ROW_HEIGHT)
            : 0;
        const targetLabel = formatIndexListLabel(sizeDialog.indices, sizeDialog.kind);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
            onClick={() => setSizeDialog(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-2xl"
            >
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {sizeDialog.kind === 'col'
                      ? t('تحديد عرض الأعمدة المحددة', 'Set Column Width')
                      : t('تحديد ارتفاع الصفوف المحددة', 'Set Row Height')}
                  </h3>
                  <p className="mt-0.5 text-[11px] font-semibold text-[var(--accent-text)]">
                    {sizeDialog.kind === 'col'
                      ? t(`الأعمدة: ${targetLabel}`, `Columns: ${targetLabel}`)
                      : t(`الصفوف: ${targetLabel}`, `Rows: ${targetLabel}`)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSizeDialog(null)}
                  aria-label={t('إغلاق', 'Close')}
                  className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Unit Selector (px / cm) */}
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  {t('وحدة القياس', 'Unit')}
                </span>
                <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-0.5 text-xs font-bold">
                  {(['px', 'cm'] as const).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => {
                        if (u === sizeDialog.unit) return;
                        const num = Number(sizeDialog.valueDraft);
                        const converted =
                          Number.isFinite(num) && num > 0
                            ? u === 'cm'
                              ? String(pxToCm(num))
                              : String(cmToPx(num))
                            : sizeDialog.valueDraft;
                        setSizingUnit(u);
                        setSizeDialog((prev) =>
                          prev ? { ...prev, unit: u, valueDraft: converted } : null
                        );
                      }}
                      className={`rounded-md px-3 py-1 transition-colors cursor-pointer ${
                        sizeDialog.unit === u
                          ? 'bg-[var(--btn-primary)] text-white'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {u === 'px' ? t('بكسل (px)', 'px') : t('سنتيمتر (cm)', 'cm')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Numeric Value Input */}
              <div className="mb-2 flex items-center gap-2">
                <input
                  ref={sizeDialogInputRef}
                  type="number"
                  step={sizeDialog.unit === 'cm' ? '0.1' : '1'}
                  min={
                    sizeDialog.unit === 'cm'
                      ? pxToCm(sizeDialog.kind === 'col' ? MIN_COL_WIDTH : MIN_ROW_HEIGHT)
                      : sizeDialog.kind === 'col'
                      ? MIN_COL_WIDTH
                      : MIN_ROW_HEIGHT
                  }
                  max={
                    sizeDialog.unit === 'cm'
                      ? pxToCm(sizeDialog.kind === 'col' ? MAX_COL_WIDTH : MAX_ROW_HEIGHT)
                      : sizeDialog.kind === 'col'
                      ? MAX_COL_WIDTH
                      : MAX_ROW_HEIGHT
                  }
                  value={sizeDialog.valueDraft}
                  onChange={(e) =>
                    setSizeDialog((prev) =>
                      prev ? { ...prev, valueDraft: e.target.value } : null
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleApplySizeDialog();
                    }
                  }}
                  className="h-10 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 font-mono-tabular text-sm font-bold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                />
                <span className="w-10 text-center font-mono-tabular text-xs font-bold text-[var(--text-secondary)]">
                  {sizeDialog.unit}
                </span>
              </div>

              {/* Live Unit Equivalent Preview */}
              <p className="mb-4 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                {clampedPx > 0
                  ? sizeDialog.kind === 'col'
                    ? t(
                        `≈ ${clampedPx} px · ${pxToCm(clampedPx)} سم · ${(clampedPx / 7).toFixed(1)} ch`,
                        `≈ ${clampedPx} px · ${pxToCm(clampedPx)} cm · ${(clampedPx / 7).toFixed(1)} ch`
                      )
                    : t(
                        `≈ ${clampedPx} px · ${pxToCm(clampedPx)} سم · ${(clampedPx * 0.75).toFixed(1)} pt`,
                        `≈ ${clampedPx} px · ${pxToCm(clampedPx)} cm · ${(clampedPx * 0.75).toFixed(1)} pt`
                      )
                  : t('أدخل قيمة رقمية موجبة.', 'Enter a positive numeric value.')}
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplySizeDialog}
                  disabled={clampedPx <= 0}
                  className="flex-1 rounded-lg brand-gradient px-3 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-40 cursor-pointer"
                >
                  {t('تطبيق على المحدد فقط', 'Apply to Selected Only')}
                </button>
                <button
                  type="button"
                  onClick={() => setSizeDialog(null)}
                  className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  {t('إلغاء', 'Cancel')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Floating Find & Replace Mini-Dialog */}
      {isFindOpen && (
        <div
          role="dialog"
          aria-label={t('البحث والاستبدال داخل الجدول', 'Find and Replace')}
          className="fixed bottom-5 end-5 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 shadow-2xl"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
              <Replace className="h-4 w-4 text-[var(--accent-text)]" />
              <span>{t('البحث والاستبدال', 'Find & Replace')}</span>
            </div>
            <button
              type="button"
              onClick={() => setIsFindOpen(false)}
              aria-label={t('إغلاق', 'Close')}
              className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-2">
            <div className="relative">
              <input
                ref={findInputRef}
                type="text"
                dir="auto"
                value={findQuery}
                onChange={(e) => setFindQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleFindStep(e.shiftKey ? -1 : 1);
                  }
                }}
                placeholder={t('ابحث عن نص أو رقم...', 'Find text or number...')}
                className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 pe-14 text-xs text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
              />
              {findQuery && (
                <span className="pointer-events-none absolute end-2 top-1/2 -translate-y-1/2 font-mono-tabular text-[10px] font-bold text-[var(--text-secondary)]">
                  {findMatches.length > 0 ? `${safeFindIdx + 1}/${findMatches.length}` : '0'}
                </span>
              )}
            </div>

            <input
              type="text"
              dir="auto"
              value={replaceQuery}
              onChange={(e) => setReplaceQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleReplaceCurrent();
                }
              }}
              placeholder={t('استبدال بـ...', 'Replace with...')}
              className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
            />

            <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
              <label className="inline-flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={findMatchCase}
                  onChange={(e) => setFindMatchCase(e.target.checked)}
                  className="rounded border-[var(--border-subtle)]"
                />
                <span>{t('مطابقة حالة الأحرف', 'Match case')}</span>
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={findWholeCell}
                  onChange={(e) => setFindWholeCell(e.target.checked)}
                  className="rounded border-[var(--border-subtle)]"
                />
                <span>{t('خلية كاملة', 'Whole cell')}</span>
              </label>
            </div>

            <div className="flex items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => handleFindStep(-1)}
                disabled={findMatches.length === 0}
                className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] disabled:opacity-40 cursor-pointer"
                title={t('النتيجة السابقة', 'Previous match')}
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleFindStep(1)}
                disabled={findMatches.length === 0}
                className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] disabled:opacity-40 cursor-pointer"
                title={t('النتيجة التالية', 'Next match')}
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleReplaceCurrent}
                disabled={findMatches.length === 0}
                className="h-8 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] disabled:opacity-40 cursor-pointer"
              >
                {t('استبدال', 'Replace')}
              </button>
              <button
                type="button"
                onClick={handleReplaceAll}
                disabled={findMatches.length === 0}
                className="h-8 flex-1 rounded-lg brand-gradient px-2 text-[11px] font-bold text-white hover:opacity-90 disabled:opacity-40 cursor-pointer"
              >
                {t('استبدال الكل', 'Replace All')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
