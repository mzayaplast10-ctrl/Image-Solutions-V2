import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Download,
  FilePlus2,
  FileText,
  FolderPlus,
  GripVertical,
  LayoutGrid,
  Loader2,
  RotateCcw,
  RotateCw,
  Scissors,
  Square,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes } from '../../lib/imageEngine.ts';
import { consumeWorkflowHandoff, uint8ArrayToPdfFile } from '../../lib/workflowHandoff.ts';
import { WorkflowHandoffBar } from './WorkflowHandoffBar.tsx';
import {
  buildPdfFromPlan,
  createBlankPagePlanItem,
  deletePageItemsByIds,
  extractPagesSubsetPdf,
  insertPageItemsAt,
  inspectPdfDocument,
  nextPdfItemId,
  packageSplitPdfsToZip,
  parsePageRangesExpression,
  reorderPageItems,
  rotatePageItemsByIds,
  splitPlanIntoMultiplePdfs,
  type PdfPagePlanItem,
  type PdfSourceDoc,
  type SplitPdfOutputFile,
} from '../../lib/pdfPagesEngine.ts';
import { renderPdfThumbnails } from '../../lib/pdfThumbnails.ts';
import { HistoryControls } from './HistoryControls.tsx';

export type PdfWorkbenchTab = 'merge' | 'split' | 'organize';

interface PdfPagesWorkbenchProps {
  initialTab?: PdfWorkbenchTab;
}

const MAX_PDF_FILE_BYTES = 100 * 1024 * 1024;

function triggerBytesDownload(bytes: Uint8Array, mimeType: string, filename: string) {
  const safeCopy = new Uint8Array(bytes);
  const blob = new Blob([safeCopy], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function formatPtToMm(widthPt: number, heightPt: number): string {
  const wMm = Math.round((widthPt * 25.4) / 72);
  const hMm = Math.round((heightPt * 25.4) / 72);
  return `${wMm}×${hMm} mm`;
}

async function generateTwoSamplePdfs(): Promise<File[]> {
  // Sample PDF A: 3 pages (Cover, Specs, Summary)
  const docA = await PDFDocument.create();
  const fontBold = await docA.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await docA.embedFont(StandardFonts.Helvetica);

  const pagesA: Array<{ title: string; subtitle: string; accent: [number, number, number] }> = [
    {
      title: 'IMAGE SOLUTIONS - SAMPLE PDF A (PAGE 1)',
      subtitle: 'Executive Cover Sheet · A4 Portrait · Try Dragging, Rotating, or Splitting',
      accent: [0.76, 0.04, 0.76],
    },
    {
      title: 'SAMPLE PDF A - PAGE 2 (SPECIFICATIONS)',
      subtitle: 'Vector Text & Graphics Remain Sharp After Structural Merge or Extract',
      accent: [0.36, 0.13, 0.65],
    },
    {
      title: 'SAMPLE PDF A - PAGE 3 (CHECKLIST)',
      subtitle: 'Reorder Pages Visually, Insert Blank Sheets, or Export as Separate ZIP Files',
      accent: [0.06, 0.58, 0.42],
    },
  ];

  for (let i = 0; i < pagesA.length; i += 1) {
    const page = docA.addPage([595.28, 841.89]);
    const spec = pagesA[i];
    page.drawRectangle({ x: 36, y: 740, width: 523, height: 64, color: rgb(...spec.accent) });
    page.drawText(spec.title, { x: 52, y: 768, size: 16, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText(spec.subtitle, { x: 52, y: 700, size: 11, font: fontRegular, color: rgb(0.15, 0.15, 0.2) });
    page.drawRectangle({
      x: 52,
      y: 220,
      width: 490,
      height: 440,
      borderWidth: 2,
      borderColor: rgb(...spec.accent),
      color: rgb(0.97, 0.97, 0.99),
    });
    page.drawText(`Document A · Page ${i + 1} of 3`, {
      x: 195,
      y: 440,
      size: 20,
      font: fontBold,
      color: rgb(...spec.accent),
    });
  }

  // Sample PDF B: 2 pages (Appendix)
  const docB = await PDFDocument.create();
  const fontBBold = await docB.embedFont(StandardFonts.HelveticaBold);
  const fontBRegular = await docB.embedFont(StandardFonts.Helvetica);

  for (let j = 0; j < 2; j += 1) {
    const page = docB.addPage([595.28, 841.89]);
    page.drawRectangle({ x: 36, y: 740, width: 523, height: 64, color: rgb(0.08, 0.44, 0.72) });
    page.drawText(`APPENDIX PDF B - PAGE ${j + 1}`, {
      x: 52,
      y: 768,
      size: 16,
      font: fontBBold,
      color: rgb(1, 1, 1),
    });
    page.drawText('Inserted / Merged Second Document · Original Source Never Modified', {
      x: 52,
      y: 700,
      size: 11,
      font: fontBRegular,
      color: rgb(0.15, 0.15, 0.2),
    });
    page.drawRectangle({
      x: 52,
      y: 260,
      width: 490,
      height: 390,
      borderWidth: 2,
      borderColor: rgb(0.08, 0.44, 0.72),
      color: rgb(0.95, 0.98, 1),
    });
    page.drawText(`Document B · Sheet ${j + 1}`, {
      x: 205,
      y: 445,
      size: 20,
      font: fontBBold,
      color: rgb(0.08, 0.44, 0.72),
    });
  }

  const [bytesA, bytesB] = await Promise.all([docA.save(), docB.save()]);
  const fileA = new File([new Uint8Array(bytesA)], 'sample-contract-A.pdf', { type: 'application/pdf' });
  const fileB = new File([new Uint8Array(bytesB)], 'sample-appendix-B.pdf', { type: 'application/pdf' });
  return [fileA, fileB];
}

export function PdfPagesWorkbench({ initialTab = 'organize' }: PdfPagesWorkbenchProps) {
  const { lang, t } = useApp();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const insertPdfInputRef = useRef<HTMLInputElement>(null);
  const abortControllersRef = useRef<AbortController[]>([]);

  const [activeTab, setActiveTab] = useState<PdfWorkbenchTab>(initialTab);
  const [sources, setSources] = useState<PdfSourceDoc[]>([]);
  const [plan, setPlan] = useState<PdfPagePlanItem[]>([]);
  const [history, setHistory] = useState<PdfPagePlanItem[][]>([]);
  const [future, setFuture] = useState<PdfPagePlanItem[][]>([]);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isDragOverDropzone, setIsDragOverDropzone] = useState(false);
  const [draggedPlanIndex, setDraggedPlanIndex] = useState<number | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ title: string; detail: string } | null>(null);
  const [lastOutputPdf, setLastOutputPdf] = useState<File | null>(null);

  // Blank page & output file controls
  const [blankPreset, setBlankPreset] = useState<'match' | 'a4-portrait' | 'a4-landscape'>('a4-portrait');
  const [blankPosition, setBlankPosition] = useState<'end' | 'start' | 'after-selected'>('after-selected');
  const [outputFileName, setOutputFileName] = useState('image-solutions-merged.pdf');

  // Insert from another PDF inline panel
  const [insertPanelOpen, setInsertPanelOpen] = useState(false);
  const [insertPositionMode, setInsertPositionMode] = useState<'end' | 'start' | 'after-selected' | 'at-number'>('after-selected');
  const [insertAtPageNumber, setInsertAtPageNumber] = useState<number>(1);
  const [insertRangeExpr, setInsertRangeExpr] = useState<string>('');

  // Extract & Split controls
  const [extractExpr, setExtractExpr] = useState('1');
  const [splitMode, setSplitMode] = useState<'every-page' | 'every-n-pages' | 'custom-groups'>('every-page');
  const [splitChunkSize, setSplitChunkSize] = useState<number>(2);
  const [splitCustomGroupsExpr, setSplitCustomGroupsExpr] = useState('1-2; 3-4');
  const [splitBaseName, setSplitBaseName] = useState('split-document');
  const [splitOutputs, setSplitOutputs] = useState<SplitPdfOutputFile[]>([]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    return () => {
      for (const ctrl of abortControllersRef.current) {
        ctrl.abort();
      }
      abortControllersRef.current = [];
    };
  }, []);

  const sourcesMap = useMemo(() => {
    const map = new Map<string, Uint8Array>();
    for (const doc of sources) {
      map.set(doc.sourceId, doc.bytes);
    }
    return map;
  }, [sources]);

  const selectedCount = selectedIds.size;

  const planRef = useRef(plan);
  planRef.current = plan;
  const historyRef = useRef(history);
  historyRef.current = history;
  const futureRef = useRef(future);
  futureRef.current = future;

  const pushPlanUpdate = useCallback(
    (updater: (prev: PdfPagePlanItem[]) => PdfPagePlanItem[]) => {
      const prev = planRef.current;
      const next = updater(prev);
      if (next === prev) return;
      planRef.current = next;
      const nextHistory = [...historyRef.current.slice(-19), prev];
      historyRef.current = nextHistory;
      futureRef.current = [];
      setPlan(next);
      setHistory(nextHistory);
      setFuture([]);
      setSplitOutputs([]);
    },
    []
  );

  const handleUndo = useCallback(() => {
    const h = historyRef.current;
    if (h.length === 0) return;
    const prevSnapshot = h[h.length - 1];
    const curr = planRef.current;
    const nextHistory = h.slice(0, -1);
    const nextFuture = [curr, ...futureRef.current].slice(0, 20);
    historyRef.current = nextHistory;
    futureRef.current = nextFuture;
    planRef.current = prevSnapshot;
    setHistory(nextHistory);
    setFuture(nextFuture);
    setPlan(prevSnapshot);
    setSelectedIds((old) => {
      const valid = new Set(prevSnapshot.map((p) => p.id));
      return new Set(Array.from(old).filter((id) => valid.has(id)));
    });
    setSplitOutputs([]);
    setErrorMsg(null);
  }, []);

  const handleRedo = useCallback(() => {
    const f = futureRef.current;
    if (f.length === 0) return;
    const nextSnapshot = f[0];
    const curr = planRef.current;
    const nextFuture = f.slice(1);
    const nextHistory = [...historyRef.current.slice(-19), curr];
    historyRef.current = nextHistory;
    futureRef.current = nextFuture;
    planRef.current = nextSnapshot;
    setHistory(nextHistory);
    setFuture(nextFuture);
    setPlan(nextSnapshot);
    setSelectedIds((old) => {
      const valid = new Set(nextSnapshot.map((p) => p.id));
      return new Set(Array.from(old).filter((id) => valid.has(id)));
    });
    setSplitOutputs([]);
    setErrorMsg(null);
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

  const ingestPdfFiles = useCallback(
    async (
      files: File[],
      mode: 'append' | { insertAt: number; rangeExpr?: string } = 'append'
    ) => {
      const pdfFiles = files.filter(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
      );
      if (pdfFiles.length === 0) {
        setErrorMsg(
          t('يرجى اختيار ملفات بصيغة PDF صالحة فقط.', 'Please choose valid PDF (.pdf) files only.')
        );
        return;
      }

      setErrorMsg(null);
      setIsLoadingFiles(true);

      try {
        const newSources: PdfSourceDoc[] = [];
        const newPlanPages: PdfPagePlanItem[] = [];

        for (const file of pdfFiles) {
          if (file.size > MAX_PDF_FILE_BYTES) {
            throw new Error(
              t(
                `الملف «${file.name}» يتجاوز الحد المسموح (100 ميجابايت).`,
                `File "${file.name}" exceeds the 100 MB per-file limit.`
              )
            );
          }

          const rawBuf = await file.arrayBuffer();
          const bytes = new Uint8Array(rawBuf);
          const sourceId = nextPdfItemId('doc');
          const { source, pages } = await inspectPdfDocument(bytes, file.name, sourceId);

          let chosenPages = pages;
          if (mode !== 'append' && mode.rangeExpr && mode.rangeExpr.trim()) {
            const indices = parsePageRangesExpression(mode.rangeExpr, pages.length);
            chosenPages = indices.map((idx) => pages[idx]);
          }

          newSources.push(source);
          newPlanPages.push(...chosenPages);

          // Render thumbnails asynchronously without blocking page state
          const controller = new AbortController();
          abortControllersRef.current.push(controller);
          void renderPdfThumbnails(bytes, {
            targetWidthPx: 260,
            signal: controller.signal,
            onPageRendered: (pageIdx, dataUrl) => {
              const key = `${sourceId}:${pageIdx}`;
              setThumbnails((prev) => ({ ...prev, [key]: dataUrl }));
            },
          }).catch(() => {
            // Thumbnail render fallback gracefully keeps page metadata visible
          });
        }

        setSources((prev) => [...prev, ...newSources]);

        if (mode === 'append') {
          pushPlanUpdate((prev) => [...prev, ...newPlanPages]);
          if (sources.length === 0 && newSources[0]) {
            const firstBase = newSources[0].fileName.replace(/\.pdf$/i, '');
            setSplitBaseName(firstBase || 'split-document');
            setOutputFileName(
              newSources.length > 1 ? `${firstBase}-merged.pdf` : `${firstBase}-edited.pdf`
            );
          }
          setStatusBanner({
            title: t('تم تحميل مستندات PDF بنجاح', 'PDF Documents Loaded'),
            detail: t(
              `تمت إضافة ${newPlanPages.length} صفحة من ${newSources.length} ملف محليًا دون رفعها لأي خادم.`,
              `Loaded ${newPlanPages.length} page(s) from ${newSources.length} file(s) locally in your browser.`
            ),
          });
        } else {
          pushPlanUpdate((prev) => insertPageItemsAt(prev, mode.insertAt, newPlanPages));
          setInsertPanelOpen(false);
          setInsertRangeExpr('');
          setStatusBanner({
            title: t('تم إدراج الصفحات في الموضع المحدد', 'Pages Inserted at Chosen Position'),
            detail: t(
              `أُدرجت ${newPlanPages.length} صفحة بنجاح ويمكنك إعادة ترتيبها أو تنزيل ملف PDF جديد.`,
              `Inserted ${newPlanPages.length} page(s). Adjust order anytime or download a new PDF.`
            ),
          });
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('تعذر قراءة ملف PDF المرفوع.', 'Failed to read uploaded PDF file.')
        );
      } finally {
        setIsLoadingFiles(false);
      }
    },
    [pushPlanUpdate, sources.length, t]
  );

  const handleLoadSamples = async () => {
    setIsLoadingFiles(true);
    setErrorMsg(null);
    try {
      const samples = await generateTwoSamplePdfs();
      await ingestPdfFiles(samples, 'append');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create sample PDFs');
      setIsLoadingFiles(false);
    }
  };

  const resolveInsertIndex = (posMode: 'end' | 'start' | 'after-selected' | 'at-number', customNum = 1): number => {
    if (posMode === 'start') return 0;
    if (posMode === 'end' || plan.length === 0) return plan.length;
    if (posMode === 'at-number') {
      return Math.max(0, Math.min(plan.length, Math.round(customNum) - 1));
    }
    // after-selected
    let lastSelectedIdx = -1;
    plan.forEach((item, idx) => {
      if (selectedIds.has(item.id)) lastSelectedIdx = idx;
    });
    return lastSelectedIdx >= 0 ? lastSelectedIdx + 1 : plan.length;
  };

  const handleAddBlankPage = () => {
    setErrorMsg(null);
    let w = 595.28;
    let h = 841.89;
    if (blankPreset === 'a4-landscape') {
      w = 841.89;
      h = 595.28;
    } else if (blankPreset === 'match' && plan.length > 0) {
      const refItem = plan.find((p) => selectedIds.has(p.id)) ?? plan[plan.length - 1];
      w = refItem.widthPt;
      h = refItem.heightPt;
    }
    const blankItem = createBlankPagePlanItem(w, h, t('صفحة فارغة', 'Blank Page'));
    const idx = resolveInsertIndex(blankPosition);
    pushPlanUpdate((prev) => insertPageItemsAt(prev, idx, [blankItem]));
    setStatusBanner({
      title: t('تمت إضافة صفحة فارغة', 'Blank Page Inserted'),
      detail: t(
        `أضيفت صفحة فارغة جديدة في الموضع رقم ${idx + 1}.`,
        `Added a blank page at position #${idx + 1}.`
      ),
    });
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = () => {
    if (selectedIds.size === plan.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(plan.map((p) => p.id)));
    }
  };

  const handleRotateSelected = (delta: 90 | -90 | 180) => {
    const targets = selectedIds.size > 0 ? selectedIds : new Set(plan.map((p) => p.id));
    if (targets.size === 0) return;
    pushPlanUpdate((prev) => rotatePageItemsByIds(prev, targets, delta));
  };

  const handleDeleteSelected = () => {
    if (selectedIds.size === 0) return;
    const toDelete = new Set(selectedIds);
    pushPlanUpdate((prev) => deletePageItemsByIds(prev, toDelete));
    setSelectedIds(new Set());
  };

  const handleClearWorkspace = () => {
    for (const ctrl of abortControllersRef.current) {
      ctrl.abort();
    }
    abortControllersRef.current = [];
    setSources([]);
    setPlan([]);
    setHistory([]);
    setFuture([]);
    setThumbnails({});
    setSelectedIds(new Set());
    setSplitOutputs([]);
    setErrorMsg(null);
    setStatusBanner(null);
    setLastOutputPdf(null);
  };

  useEffect(() => {
    const workflow = consumeWorkflowHandoff('pdf');
    if (workflow?.files.length) {
      void ingestPdfFiles(workflow.files, 'append');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleBuildMergedPdf = async () => {
    if (plan.length === 0 || isExporting) return;
    setIsExporting(true);
    setErrorMsg(null);
    try {
      const bytes = await buildPdfFromPlan(sourcesMap, plan);
      const cleanName = outputFileName.trim().toLowerCase().endsWith('.pdf')
        ? outputFileName.trim()
        : `${outputFileName.trim() || 'image-solutions-merged'}.pdf`;
      triggerBytesDownload(bytes, 'application/pdf', cleanName);
      setLastOutputPdf(uint8ArrayToPdfFile(bytes, cleanName));
      setStatusBanner({
        title: t('تم تصدير ملف PDF الجديد بنجاح', 'Brand-New PDF Downloaded'),
        detail: t(
          `الملف «${cleanName}» (${plan.length} صفحة · ${formatBytes(bytes.byteLength)}) جاهز دون أي تعديل على ملفاتك الأصلية.`,
          `Downloaded "${cleanName}" (${plan.length} pages · ${formatBytes(bytes.byteLength)}). Original files remained untouched.`
        ),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('فشل بناء ملف PDF.', 'Failed to build PDF.'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleExtractRangePdf = async (useSelectedOnly = false) => {
    if (plan.length === 0 || isExporting) return;
    setIsExporting(true);
    setErrorMsg(null);
    try {
      let indices: number[] = [];
      if (useSelectedOnly) {
        plan.forEach((p, idx) => {
          if (selectedIds.has(p.id)) indices.push(idx);
        });
        if (indices.length === 0) {
          throw new Error(t('حدد صفحة واحدة على الأقل لاستخراجها.', 'Select at least one page to extract.'));
        }
      } else {
        indices = parsePageRangesExpression(extractExpr, plan.length);
      }

      const bytes = await extractPagesSubsetPdf(sourcesMap, plan, indices);
      const outName = `${splitBaseName.trim() || 'extracted'}-selected-pages.pdf`;
      triggerBytesDownload(bytes, 'application/pdf', outName);
      setLastOutputPdf(uint8ArrayToPdfFile(bytes, outName));
      setStatusBanner({
        title: t('تم استخراج الصفحات إلى ملف PDF جديد', 'Extracted Pages Downloaded'),
        detail: t(
          `تم استخراج ${indices.length} صفحة في الملف «${outName}» (${formatBytes(bytes.byteLength)}).`,
          `Extracted ${indices.length} page(s) into "${outName}" (${formatBytes(bytes.byteLength)}).`
        ),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('صيغة الصفحات غير صالحة.', 'Invalid page range.'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleGenerateSplitFiles = async () => {
    if (plan.length === 0 || isExporting) return;
    setIsExporting(true);
    setErrorMsg(null);
    try {
      const files = await splitPlanIntoMultiplePdfs({
        sources: sourcesMap,
        plan,
        baseName: splitBaseName.trim() || 'split-document',
        mode: splitMode,
        pagesPerChunk: splitChunkSize,
        customGroupsExpr: splitCustomGroupsExpr,
      });
      setSplitOutputs(files);
      setStatusBanner({
        title: t('تم تجهيز ملفات التقسيم بنجاح', 'Split Parts Generated'),
        detail: t(
          `تم إنشاء ${files.length} ملف PDF منفصل؛ يمكنك تنزيل كل ملف على حدة أو تنزيلها كلها في أرشيف ZIP.`,
          `Created ${files.length} separate PDF file(s). Download individually or bundle all into one ZIP archive.`
        ),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر تنفيذ التقسيم.', 'Failed to split PDF.'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadSplitZip = () => {
    if (splitOutputs.length === 0) return;
    const zipBytes = packageSplitPdfsToZip(splitOutputs);
    const zipName = `${splitBaseName.trim() || 'split-document'}-parts.zip`;
    triggerBytesDownload(zipBytes, 'application/zip', zipName);
  };

  const syncSelectionToExtractInput = () => {
    const selectedOneBased: number[] = [];
    plan.forEach((p, i) => {
      if (selectedIds.has(p.id)) selectedOneBased.push(i + 1);
    });
    if (selectedOneBased.length > 0) {
      setExtractExpr(selectedOneBased.join(', '));
    }
  };

  const PrevIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const NextIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <section
      aria-label={t('مساحة عمل صفحات PDF', 'PDF Pages Workbench')}
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-6 shadow-sm"
    >
      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length > 0) void ingestPdfFiles(files, 'append');
          e.target.value = '';
        }}
      />
      <input
        ref={insertPdfInputRef}
        type="file"
        multiple
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length > 0) {
            const idx = resolveInsertIndex(insertPositionMode, insertAtPageNumber);
            void ingestPdfFiles(files, { insertAt: idx, rangeExpr: insertRangeExpr });
          }
          e.target.value = '';
        }}
      />

      {/* Mode Tabs + Global Upload Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('merge')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-xs font-bold transition-colors ${
              activeTab === 'merge'
                ? 'brand-gradient text-white shadow-sm'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <FilePlus2 className="h-4 w-4" />
            <span>{t('دمج ملفات PDF', 'Merge PDFs')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('organize')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-xs font-bold transition-colors ${
              activeTab === 'organize'
                ? 'brand-gradient text-white shadow-sm'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
            <span>{t('ترتيب وحذف وتدوير', 'Organize, Rotate & Blank')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('split')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-xs font-bold transition-colors ${
              activeTab === 'split'
                ? 'brand-gradient text-white shadow-sm'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Scissors className="h-4 w-4" />
            <span>{t('تقسيم واستخراج (PDF / ZIP)', 'Split & Extract (PDF / ZIP)')}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoadingFiles}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg brand-gradient px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
          >
            {isLoadingFiles ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            <span>
              {plan.length === 0
                ? t('اختر ملفات PDF من جهازك', 'Choose PDF Files')
                : t('إضافة ملفات PDF أخرى', 'Add More PDFs')}
            </span>
          </button>

          <button
            type="button"
            onClick={handleLoadSamples}
            disabled={isLoadingFiles}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
          >
            <FileText className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t('تحميل ملفَي PDF للتجربة', 'Load Sample PDFs')}</span>
          </button>

          {plan.length > 0 && (
            <button
              type="button"
              onClick={handleClearWorkspace}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('تفريغ', 'Clear')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Feedback Alerts */}
      {errorMsg && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs leading-relaxed text-red-400"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusBanner && (
        <div className="mt-4 space-y-2.5">
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs leading-relaxed text-emerald-400">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-bold">{statusBanner.title}</p>
              <p className="mt-0.5 opacity-90">{statusBanner.detail}</p>
            </div>
          </div>
          {lastOutputPdf && (
            <WorkflowHandoffBar
              kind="pdf"
              sourceLabel={lastOutputPdf.name}
              getFiles={() => [lastOutputPdf]}
            />
          )}
        </div>
      )}

      {/* Empty Dropzone State */}
      {plan.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOverDropzone(true);
          }}
          onDragLeave={() => setIsDragOverDropzone(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOverDropzone(false);
            const dropped = Array.from(e.dataTransfer.files);
            if (dropped.length > 0) void ingestPdfFiles(dropped, 'append');
          }}
          className={`mt-5 flex min-h-[300px] flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
            isDragOverDropzone
              ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
              : 'border-[var(--border-subtle)] bg-[var(--bg-page)]'
          }`}
        >
          <FilePlus2 className="h-12 w-12 text-[var(--accent-text)]" />
          <h2 className="mt-4 text-lg font-bold text-[var(--text-primary)]">
            {t('اسحب وأفلت ملفات PDF هنا أو اخترها من جهازك', 'Drag & Drop PDF Files Here or Browse Device')}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
            {t(
              'ادمج عدة مستندات، أعد ترتيب الصفحات بالسحب والإفلات مع المعاينة المصغرة، دوّر الصفحات 90° أو 180°، احذف أو استخرج صفحات محددة، وأضف صفحات فارغة أو من ملف PDF آخر — كل ذلك محليًا في متصفحك دون المساس بملفاتك الأصلية.',
              'Merge multiple documents, drag-and-drop reorder thumbnails, rotate 90°/180°, delete or extract exact pages, insert blank sheets or pages from another PDF—100% locally in your browser without altering originals.'
            )}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg brand-gradient px-6 text-sm font-bold text-white hover:opacity-90"
            >
              <Upload className="h-4 w-4" />
              <span>{t('رفع ملفات PDF', 'Select PDF Files')}</span>
            </button>
            <button
              type="button"
              onClick={handleLoadSamples}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <FileText className="h-4 w-4 text-[var(--accent-text)]" />
              <span>{t('إنشاء وتجربة ملفين نموذجيّين', 'Try 2 Built-in Sample PDFs')}</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
              setIsDragOverDropzone(true);
            }
          }}
          onDragLeave={() => setIsDragOverDropzone(false)}
          onDrop={(e) => {
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
              e.preventDefault();
              setIsDragOverDropzone(false);
              void ingestPdfFiles(Array.from(e.dataTransfer.files), 'append');
            }
          }}
          className="mt-5 space-y-5"
        >
          {/* Active Page Actions Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSelectAll}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                {selectedCount === plan.length ? (
                  <CheckSquare className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                ) : (
                  <Square className="h-3.5 w-3.5" />
                )}
                <span>
                  {selectedCount === plan.length
                    ? t('إلغاء تحديد الكل', 'Deselect All')
                    : t(`تحديد الكل (${plan.length})`, `Select All (${plan.length})`)}
                </span>
              </button>

              <span className="text-xs font-mono-tabular text-[var(--text-secondary)]">
                {t(
                  `${selectedCount} محدد من أصل ${plan.length} صفحة`,
                  `${selectedCount} selected / ${plan.length} total`
                )}
              </span>

              <div className="mx-1 h-5 w-px bg-[var(--border-subtle)]" aria-hidden="true" />

              <button
                type="button"
                onClick={() => handleRotateSelected(-90)}
                title={t('تدوير يسار 90°', 'Rotate Left 90°')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>-90°</span>
              </button>

              <button
                type="button"
                onClick={() => handleRotateSelected(90)}
                title={t('تدوير يمين 90°', 'Rotate Right 90°')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>+90°</span>
              </button>

              <button
                type="button"
                onClick={() => handleRotateSelected(180)}
                title={t('تدوير 180°', 'Rotate 180°')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>180°</span>
              </button>

              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={handleDeleteSelected}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 text-xs font-semibold text-red-400 hover:bg-red-500/20 disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t('حذف المحدد', 'Delete Selected')}</span>
              </button>

              <button
                type="button"
                disabled={history.length === 0}
                onClick={handleUndo}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>{t('تراجع', 'Undo')}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setInsertPanelOpen((prev) => !prev)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--btn-primary)] bg-[var(--purple-panel)] px-3 text-xs font-bold text-[var(--accent-text)] hover:opacity-90"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                <span>{t('إدراج من PDF آخر', 'Insert from PDF')}</span>
              </button>
            </div>
          </div>

          {/* Add Blank Page & Insert from Another PDF Control Strips */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Blank Page Adder */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {t('إضافة صفحة فارغة داخل المستند', 'Insert Blank Page')}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={t('مقاس الصفحة الفارغة', 'Blank page size')}
                    value={blankPreset}
                    onChange={(e) => setBlankPreset(e.target.value as typeof blankPreset)}
                    className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                  >
                    <option value="a4-portrait">{t('A4 عمودي', 'A4 Portrait')}</option>
                    <option value="a4-landscape">{t('A4 أفقي', 'A4 Landscape')}</option>
                    <option value="match">{t('مطابق لمقاس المستند', 'Match Document Size')}</option>
                  </select>
                  <select
                    aria-label={t('موضع الصفحة الفارغة', 'Blank page placement')}
                    value={blankPosition}
                    onChange={(e) => setBlankPosition(e.target.value as typeof blankPosition)}
                    className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                  >
                    <option value="after-selected">{t('بعد المحدد أو النهاية', 'After Selected / End')}</option>
                    <option value="start">{t('في بداية المستند', 'At Start')}</option>
                    <option value="end">{t('في نهاية المستند', 'At End')}</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddBlankPage}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <FilePlus2 className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    <span>{t('إضافة صفحة فارغة', 'Add Blank')}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Insert Pages from Another PDF */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {t('إدراج صفحات من ملف PDF آخر في موضع محدد', 'Insert Pages from Another PDF at Position')}
                </span>
                <button
                  type="button"
                  onClick={() => setInsertPanelOpen((prev) => !prev)}
                  className="text-xs font-semibold text-[var(--accent-text)] hover:underline"
                >
                  {insertPanelOpen ? t('إخفاء الخيارات', 'Hide Options') : t('ضبط الموضع والاختيار', 'Configure & Pick PDF')}
                </button>
              </div>
              {insertPanelOpen && (
                <div className="mt-3 flex flex-wrap items-end gap-2.5 border-t border-[var(--border-subtle)] pt-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                      {t('موضع الإدراج', 'Insert Position')}
                    </label>
                    <select
                      value={insertPositionMode}
                      onChange={(e) => setInsertPositionMode(e.target.value as typeof insertPositionMode)}
                      className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                    >
                      <option value="after-selected">{t('بعد الصفحة المحددة', 'After Selected Page')}</option>
                      <option value="start">{t('قبل الصفحة 1 (البداية)', 'Before Page 1 (Start)')}</option>
                      <option value="end">{t('في نهاية المستند', 'At Document End')}</option>
                      <option value="at-number">{t('قبل رقم صفحة محدد', 'Before Page Number')}</option>
                    </select>
                  </div>

                  {insertPositionMode === 'at-number' && (
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                        {t('رقم الصفحة', 'Page #')}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={plan.length + 1}
                        value={insertAtPageNumber}
                        onChange={(e) => setInsertAtPageNumber(Math.max(1, Number(e.target.value) || 1))}
                        className="min-h-[34px] w-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono-tabular text-xs text-[var(--text-primary)]"
                      />
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                      {t('نطاق صفحات الملف المضاف (اختياري)', 'Pages to import (optional, e.g. 1-2)')}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={insertRangeExpr}
                      onChange={(e) => setInsertRangeExpr(e.target.value)}
                      placeholder={t('كل الصفحات أو مثل 1-2, 4', 'All pages or 1-2, 4')}
                      className="min-h-[34px] w-44 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono-tabular text-xs text-[var(--text-primary)]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => insertPdfInputRef.current?.click()}
                    disabled={isLoadingFiles}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg brand-gradient px-3.5 text-xs font-bold text-white hover:opacity-90"
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    <span>{t('اختيار ملف PDF وإدراجه', 'Pick PDF & Insert')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Visual Thumbnail Page Grid with Drag & Drop */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                {t(
                  'اسحب أي بطاقة صفحة وأفلتها في الموضع الجديد، أو استخدم أزرار الترتيب والتدوير السريعة أسفل كل صفحة.',
                  'Drag and drop any page card to reorder, or use quick Move / Rotate / Delete buttons below each preview.'
                )}
              </p>
              <span className="text-xs font-mono-tabular text-[var(--text-secondary)]">
                {t(`ملفات المصدر: ${sources.length}`, `Source Files: ${sources.length}`)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {plan.map((item, idx) => {
                const isSelected = selectedIds.has(item.id);
                const thumbKey =
                  item.kind === 'source-page' && item.sourceId !== undefined && item.sourcePageIndex !== undefined
                    ? `${item.sourceId}:${item.sourcePageIndex}`
                    : '';
                const thumbSrc = thumbKey ? thumbnails[thumbKey] : undefined;
                const isDropTarget = dropTargetIndex === idx && draggedPlanIndex !== idx;

                return (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={(e) => {
                      setDraggedPlanIndex(idx);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', String(idx));
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (draggedPlanIndex !== null && dropTargetIndex !== idx) {
                        setDropTargetIndex(idx);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggedPlanIndex !== null && draggedPlanIndex !== idx) {
                        pushPlanUpdate((prev) => reorderPageItems(prev, draggedPlanIndex, idx));
                      }
                      setDraggedPlanIndex(null);
                      setDropTargetIndex(null);
                    }}
                    onDragEnd={() => {
                      setDraggedPlanIndex(null);
                      setDropTargetIndex(null);
                    }}
                    className={`group flex flex-col rounded-xl border bg-[var(--bg-surface)] p-2.5 transition-all ${
                      isDropTarget
                        ? 'border-2 border-dashed border-[var(--btn-primary)] scale-[1.02]'
                        : isSelected
                        ? 'border-[var(--btn-primary)] ring-2 ring-[var(--btn-primary)]/35'
                        : 'border-[var(--border-subtle)] hover:border-[var(--text-secondary)]'
                    }`}
                  >
                    {/* Card Top Meta Row */}
                    <div className="mb-2 flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleSelectId(item.id)}
                        aria-label={t(`تحديد الصفحة ${idx + 1}`, `Select page ${idx + 1}`)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]"
                      >
                        {isSelected ? (
                          <CheckSquare className="h-4 w-4 text-[var(--accent-text)]" />
                        ) : (
                          <Square className="h-4 w-4 text-[var(--text-secondary)]" />
                        )}
                        <span className="font-mono-tabular">#{idx + 1}</span>
                      </button>

                      <div className="flex items-center gap-1">
                        {item.addedRotationDeg !== 0 && (
                          <span className="font-mono-tabular text-[10px] font-bold text-[var(--accent-text)]">
                            {item.addedRotationDeg}°
                          </span>
                        )}
                        <span
                          title={t('اسحب لإعادة الترتيب', 'Drag to reorder')}
                          className="cursor-grab text-[var(--text-secondary)] active:cursor-grabbing"
                        >
                          <GripVertical className="h-4 w-4" />
                        </span>
                      </div>
                    </div>

                    {/* Visual Page Preview Frame */}
                    <button
                      type="button"
                      onClick={() => toggleSelectId(item.id)}
                      className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[#141418] p-2"
                    >
                      {item.kind === 'blank-page' ? (
                        <div
                          style={{ transform: `rotate(${item.addedRotationDeg}deg)` }}
                          className="flex h-full w-full flex-col items-center justify-center rounded border border-dashed border-zinc-400 bg-white text-zinc-600 transition-transform"
                        >
                          <FileText className="h-7 w-7 opacity-45" />
                          <span className="mt-1.5 text-[11px] font-bold">{t('صفحة فارغة', 'Blank Page')}</span>
                        </div>
                      ) : thumbSrc ? (
                        <img
                          src={thumbSrc}
                          alt={t(`معاينة صفحة ${idx + 1}`, `Page ${idx + 1} thumbnail`)}
                          draggable={false}
                          style={{ transform: `rotate(${item.addedRotationDeg}deg)` }}
                          className="max-h-full max-w-full rounded object-contain shadow transition-transform select-none"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center text-zinc-400">
                          <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-text)]" />
                          <span className="mt-1.5 text-[10px]">{t('توليد المعاينة...', 'Rendering...')}</span>
                        </div>
                      )}
                    </button>

                    {/* Source & Dimensions */}
                    <div className="mt-2 min-w-0">
                      <p
                        className="truncate text-[11px] font-semibold text-[var(--text-primary)]"
                        title={item.sourceFileName}
                      >
                        {item.kind === 'blank-page'
                          ? t('صفحة فارغة مضافة', 'Inserted Blank Page')
                          : `${item.sourceFileName} · p.${(item.sourcePageIndex ?? 0) + 1}`}
                      </p>
                      <p className="font-mono-tabular text-[10px] text-[var(--text-secondary)]">
                        {formatPtToMm(item.widthPt, item.heightPt)}
                      </p>
                    </div>

                    {/* Quick Per-Card Controls */}
                    <div className="mt-2 flex items-center justify-between gap-1 border-t border-[var(--border-subtle)] pt-2">
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => pushPlanUpdate((prev) => reorderPageItems(prev, idx, idx - 1))}
                          aria-label={t('تقديم الصفحة', 'Move page earlier')}
                          title={t('نقل للخلف', 'Move earlier')}
                          className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] disabled:opacity-30"
                        >
                          <PrevIcon className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === plan.length - 1}
                          onClick={() => pushPlanUpdate((prev) => reorderPageItems(prev, idx, idx + 1))}
                          aria-label={t('تأخير الصفحة', 'Move page later')}
                          title={t('نقل للأمام', 'Move later')}
                          className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] disabled:opacity-30"
                        >
                          <NextIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => pushPlanUpdate((prev) => rotatePageItemsByIds(prev, new Set([item.id]), -90))}
                          aria-label={t('تدوير -90°', 'Rotate -90°')}
                          title="-90°"
                          className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => pushPlanUpdate((prev) => rotatePageItemsByIds(prev, new Set([item.id]), 90))}
                          aria-label={t('تدوير +90°', 'Rotate +90°')}
                          title="+90°"
                          className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            pushPlanUpdate((prev) => deletePageItemsByIds(prev, new Set([item.id])));
                            setSelectedIds((prev) => {
                              const next = new Set(prev);
                              next.delete(item.id);
                              return next;
                            });
                          }}
                          aria-label={t('حذف الصفحة', 'Delete page')}
                          title={t('حذف الصفحة', 'Delete page')}
                          className="rounded p-1 text-[var(--text-secondary)] hover:bg-red-500/15 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-end border-t border-[var(--border-subtle)] pt-3">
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

          {/* Action / Export Panels */}
          {activeTab !== 'split' ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 md:p-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-[240px] flex-1">
                  <label
                    htmlFor="merged-pdf-filename"
                    className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]"
                  >
                    {t('اسم ملف PDF الجديد الناتج', 'Output New PDF Filename')}
                  </label>
                  <input
                    id="merged-pdf-filename"
                    type="text"
                    dir="ltr"
                    value={outputFileName}
                    onChange={(e) => setOutputFileName(e.target.value)}
                    className="min-h-[42px] w-full max-w-md rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 font-mono-tabular text-xs text-[var(--text-primary)]"
                  />
                  <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                    {t(
                      'يتم إنشاء ملف PDF جديد كليًا بترتيبك وتعديلاتك الحالية مع بقاء ملفاتك الأصلية سليمة تمامًا.',
                      'Generates a brand-new PDF file following your exact page order and rotations without touching source files.'
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {selectedCount > 0 && (
                    <button
                      type="button"
                      disabled={isExporting}
                      onClick={() => void handleExtractRangePdf(true)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--btn-primary)] bg-[var(--bg-surface)] px-4 text-xs font-bold text-[var(--accent-text)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
                    >
                      <Scissors className="h-4 w-4" />
                      <span>
                        {t(
                          `استخراج المحدد فقط (${selectedCount})`,
                          `Extract Selected Only (${selectedCount})`
                        )}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isExporting || plan.length === 0}
                    onClick={() => void handleBuildMergedPdf()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg brand-gradient px-6 text-sm font-bold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
                  >
                    {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                    <span>
                      {t(`تنزيل ملف PDF الجديد (${plan.length} صفحة)`, `Download New PDF (${plan.length} Pages)`)}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Extract Specific Pages to 1 PDF */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 md:p-5 space-y-3.5">
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('أولًا: استخراج صفحات محددة إلى ملف PDF واحد', '1. Extract Specific Pages into One PDF')}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {t(
                      'اكتب أرقام الصفحات أو النطاقات مثل 1, 3-5 أو اسحب أرقام الصفحات المحددة من المعاينة مباشرة.',
                      'Enter page numbers or ranges such as 1, 3-5, or import your currently checked page thumbnails.'
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={extractExpr}
                    onChange={(e) => setExtractExpr(e.target.value)}
                    placeholder="1, 3-5"
                    className="min-h-[40px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono-tabular text-xs text-[var(--text-primary)]"
                  />
                  {selectedCount > 0 && (
                    <button
                      type="button"
                      onClick={syncSelectionToExtractInput}
                      className="min-h-[40px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      {t(`تعبئة المحدد (${selectedCount})`, `Use Checked (${selectedCount})`)}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => void handleExtractRangePdf(false)}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg brand-gradient px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                >
                  {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  <span>{t('استخراج وتنزيل PDF الجديد', 'Extract & Download Single PDF')}</span>
                </button>
              </div>

              {/* Split Into Separate PDFs + ZIP */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 md:p-5 space-y-3.5">
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('ثانيًا: تقسيم المستند إلى عدة ملفات PDF أو أرشيف ZIP', '2. Split PDF into Separate Files / ZIP')}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {t(
                      'افصل كل صفحة في ملف مستقل، أو كل عدة صفحات معًا، أو وفق مجموعات مخصصة بفاصلة منقوطة.',
                      'Split every page individually, in fixed N-page chunks, or via custom semicolon-separated ranges.'
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                      {t('طريقة التقسيم', 'Split Mode')}
                    </label>
                    <select
                      value={splitMode}
                      onChange={(e) => {
                        setSplitMode(e.target.value as typeof splitMode);
                        setSplitOutputs([]);
                      }}
                      className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                    >
                      <option value="every-page">{t('كل صفحة في ملف PDF مستقل', 'Every Page (1 PDF per page)')}</option>
                      <option value="every-n-pages">{t('كل عدد محدد من الصفحات (N)', 'Every N Pages')}</option>
                      <option value="custom-groups">{t('نطاقات مخصصة (1-2; 3-5)', 'Custom Groups (1-2; 3-5)')}</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                      {t('بادئة اسم الملفات', 'Output Filename Prefix')}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={splitBaseName}
                      onChange={(e) => setSplitBaseName(e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono-tabular text-xs text-[var(--text-primary)]"
                    />
                  </div>
                </div>

                {splitMode === 'every-n-pages' && (
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                      {t('عدد الصفحات في كل ملف', 'Pages Per Output PDF')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, plan.length)}
                      value={splitChunkSize}
                      onChange={(e) => setSplitChunkSize(Math.max(1, Number(e.target.value) || 1))}
                      className="min-h-[38px] w-28 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono-tabular text-xs text-[var(--text-primary)]"
                    />
                  </div>
                )}

                {splitMode === 'custom-groups' && (
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                      {t('مجموعات النطاقات (افصل بـ ;)', 'Group Ranges (semicolon-separated)')}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={splitCustomGroupsExpr}
                      onChange={(e) => setSplitCustomGroupsExpr(e.target.value)}
                      placeholder="1-2; 3-4; 5"
                      className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono-tabular text-xs text-[var(--text-primary)]"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => void handleGenerateSplitFiles()}
                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg brand-gradient px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scissors className="h-4 w-4" />}
                    <span>{t('تقسيم ومعاينة الملفات', 'Split & Prepare Files')}</span>
                  </button>

                  {splitOutputs.length > 0 && (
                    <button
                      type="button"
                      onClick={handleDownloadSplitZip}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-4 text-xs font-bold text-emerald-400 hover:bg-emerald-500/25"
                    >
                      <Archive className="h-4 w-4" />
                      <span>{t(`تنزيل الكل (ZIP · ${splitOutputs.length})`, `Download All ZIP (${splitOutputs.length})`)}</span>
                    </button>
                  )}
                </div>

                {splitOutputs.length > 0 && (
                  <ul className="max-h-52 space-y-1.5 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                    {splitOutputs.map((outFile, idx) => (
                      <li
                        key={`${outFile.name}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-[var(--bg-elevated)]"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-mono-tabular font-semibold text-[var(--text-primary)]">
                            {outFile.name}
                          </p>
                          <p className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                            {t(`${outFile.pageCount} صفحة · ${formatBytes(outFile.bytes.byteLength)}`, `${outFile.pageCount} pg · ${formatBytes(outFile.bytes.byteLength)}`)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => triggerBytesDownload(outFile.bytes, 'application/pdf', outFile.name)}
                          className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-[11px] font-bold text-[var(--accent-text)] hover:bg-[var(--bg-elevated)]"
                        >
                          <Download className="h-3 w-3" />
                          <span>PDF</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
