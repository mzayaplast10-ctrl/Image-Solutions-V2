import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import {
  Check,
  Copy,
  Download,
  FileArchive,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  RefreshCw,
  Scissors,
  Search,
  Sparkles,
  Table2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes } from '../../lib/imageEngine.ts';
import { renderPdfThumbnails } from '../../lib/pdfThumbnails.ts';
import { buildZipArchive } from '../../lib/zipArchive.ts';
import {
  extractPagesSubsetPdf,
  inspectPdfDocument,
  parseSplitGroupsExpression,
  type PdfPagePlanItem,
} from '../../lib/pdfPagesEngine.ts';
import {
  renderPdfPageForEditor,
  type RenderedPdfEditorPage,
} from '../../lib/pdfEditorBrowser.ts';
import {
  buildDocxFromExtractedPages,
  buildPlainTextFromPages,
  buildXlsxFromTables,
  containsArabicText,
  detectTablesFromTokens,
  searchAcrossExtractedPages,
  serializeTableToCsv,
  type PdfDetectedTable,
  type PdfExtractedPageText,
  type PdfPositionedTextToken,
  type PdfRawExtractedImage,
  type PdfSearchMatch,
} from '../../lib/pdfExtractEngine.ts';
import {
  buildSampleSearchAndExtractPdf,
  extractAllPdfImagesBrowser,
  inspectPdfTextAndTokensBrowser,
  recoverPdfPagesViaOcrBrowser,
} from '../../lib/pdfExtractBrowser.ts';

export type PdfExtractWorkbenchTab = 'search' | 'text-docx' | 'tables' | 'images' | 'pages';

interface PdfExtractWorkbenchProps {
  initialTab?: PdfExtractWorkbenchTab;
}

interface ExtractedImagePreviewItem extends PdfRawExtractedImage {
  previewUrl: string;
}

function downloadBlobBytes(bytes: Uint8Array, mime: string, fileName: string) {
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export function PdfExtractWorkbench({ initialTab = 'search' }: PdfExtractWorkbenchProps) {
  const { lang, t } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<PdfExtractWorkbenchTab>(initialTab);
  const [sourceBytes, setSourceBytes] = useState<Uint8Array | null>(null);
  const [sourceName, setSourceName] = useState('document.pdf');
  const [pageCount, setPageCount] = useState(0);
  const [thumbnails, setThumbnails] = useState<string[]>([]);

  // Text & tokens state
  const [pagesText, setPagesText] = useState<PdfExtractedPageText[]>([]);
  const [allTokens, setAllTokens] = useState<PdfPositionedTextToken[]>([]);
  const [rawTokensByPage, setRawTokensByPage] = useState<Record<number, PdfPositionedTextToken[]>>({});
  const [pdfLayerData, setPdfLayerData] = useState<{
    pages: PdfExtractedPageText[];
    tokens: PdfPositionedTextToken[];
  } | null>(null);
  const [ocrLayerData, setOcrLayerData] = useState<{
    pages: PdfExtractedPageText[];
    tokens: PdfPositionedTextToken[];
  } | null>(null);
  const [activeExtractionSource, setActiveExtractionSource] = useState<'pdf-layer' | 'ocr-recovered'>('pdf-layer');
  const [isLikelyScanned, setIsLikelyScanned] = useState(false);
  const [hasGarbledEncoding, setHasGarbledEncoding] = useState(false);
  const [hadShiftedCmapRepaired, setHadShiftedCmapRepaired] = useState(false);
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrStatusMsg, setOcrStatusMsg] = useState<string | null>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [normalizeArabic, setNormalizeArabic] = useState(true);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [previewPageNum, setPreviewPageNum] = useState(1);
  const [renderedPreview, setRenderedPreview] = useState<RenderedPdfEditorPage | null>(null);
  const [selectedCanvasText, setSelectedCanvasText] = useState('');

  // Text & DOCX options
  const [includePageHeaders, setIncludePageHeaders] = useState(true);
  const [forceRtlDoc, setForceRtlDoc] = useState(lang === 'ar');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Tables state
  const [tableDirection, setTableDirection] = useState<'auto' | 'rtl' | 'ltr'>('auto');
  const [colGapNorm, setColGapNorm] = useState(0.025);
  const [editedTables, setEditedTables] = useState<PdfDetectedTable[]>([]);

  // Images extraction state
  const [extractedImages, setExtractedImages] = useState<ExtractedImagePreviewItem[]>([]);
  const [extractingImages, setExtractingImages] = useState(false);

  // Specific Pages extraction state
  const [pagePlan, setPagePlan] = useState<PdfPagePlanItem[]>([]);
  const [selectedPageNums, setSelectedPageNums] = useState<number[]>([]);
  const [rangeExpr, setRangeExpr] = useState('');
  const [extractedSubsetPdf, setExtractedSubsetPdf] = useState<{
    bytes: Uint8Array;
    name: string;
    pageCount: number;
  } | null>(null);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Cleanup image preview object URLs
  useEffect(() => {
    return () => {
      for (const img of extractedImages) {
        URL.revokeObjectURL(img.previewUrl);
      }
    };
  }, [extractedImages]);

  // Re-detect tables cleanly when tokens or clustering controls update
  useEffect(() => {
    const detected = detectTablesFromTokens(allTokens, {
      direction: tableDirection,
      colGapNorm,
    });
    setEditedTables(detected);
  }, [allTokens, tableDirection, colGapNorm]);

  // Render preview page for Search & Copy view
  useEffect(() => {
    if (!sourceBytes) return;
    let active = true;
    void renderPdfPageForEditor(sourceBytes, previewPageNum, 780)
      .then((res) => {
        if (active) setRenderedPreview(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [sourceBytes, previewPageNum]);

  const activeLoadIdRef = useRef(0);

  const runVisualOcrRecovery = useCallback(
    async (
      bytes: Uint8Array,
      rawByPage: Record<number, PdfPositionedTextToken[]>,
      loadId: number
    ) => {
      setOcrRunning(true);
      setOcrStatusMsg(
        t(
          'تم رصد خطوط عربية تالفة الترميز — جاري الاستعادة البصرية التلقائية (عربي + إنجليزي)...',
          'Corrupted font CMap detected — running automatic visual OCR recovery...'
        )
      );
      try {
        const recovered = await recoverPdfPagesViaOcrBrowser(bytes, rawByPage, (prog) => {
          if (activeLoadIdRef.current === loadId) {
            setOcrStatusMsg(t(prog.messageAr, prog.messageEn));
          }
        });
        if (activeLoadIdRef.current !== loadId) return;
        setOcrLayerData({ pages: recovered.pages, tokens: recovered.allTokens });
        setPagesText(recovered.pages);
        setAllTokens(recovered.allTokens);
        setActiveExtractionSource('ocr-recovered');
        setOcrStatusMsg(null);
      } catch (err) {
        if (activeLoadIdRef.current !== loadId) return;
        setOcrStatusMsg(null);
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('تعذر إتمام الاستعادة البصرية للخطوط.', 'Visual OCR recovery failed.')
        );
      } finally {
        if (activeLoadIdRef.current === loadId) {
          setOcrRunning(false);
        }
      }
    },
    [t]
  );

  const loadPdfDocument = useCallback(
    async (bytes: Uint8Array, name: string) => {
      const loadId = activeLoadIdRef.current + 1;
      activeLoadIdRef.current = loadId;

      setLoading(true);
      setErrorMsg(null);
      setOcrStatusMsg(null);
      setOcrRunning(false);
      setOcrLayerData(null);
      setPdfLayerData(null);
      setActiveExtractionSource('pdf-layer');
      setExtractedSubsetPdf(null);
      setSelectedCanvasText('');
      setExtractedImages((prev) => {
        prev.forEach((p) => URL.revokeObjectURL(p.previewUrl));
        return [];
      });

      try {
        const [inspectedDoc, textInspect] = await Promise.all([
          inspectPdfDocument(bytes, name, 'extract-src'),
          inspectPdfTextAndTokensBrowser(bytes),
        ]);

        if (activeLoadIdRef.current !== loadId) return;

        setSourceBytes(bytes);
        setSourceName(name);
        setPageCount(textInspect.pageCount);
        setPagePlan(inspectedDoc.pages);
        setSelectedPageNums(inspectedDoc.pages.map((_, idx) => idx + 1));
        setRangeExpr(`1-${textInspect.pageCount}`);
        setPreviewPageNum(1);
        setPagesText(textInspect.pages);
        setAllTokens(textInspect.allTokens);
        setRawTokensByPage(textInspect.rawTokensByPage);
        setPdfLayerData({ pages: textInspect.pages, tokens: textInspect.allTokens });
        setIsLikelyScanned(textInspect.isLikelyScanned);
        setHasGarbledEncoding(textInspect.hasGarbledEncoding);
        setHadShiftedCmapRepaired(textInspect.hadShiftedCmapRepaired);
        setThumbnails(Array.from({ length: textInspect.pageCount }, () => ''));

        void renderPdfThumbnails(bytes, {
          targetWidthPx: 180,
          onPageRendered: (idx, url) => {
            if (activeLoadIdRef.current !== loadId) return;
            setThumbnails((prev) => {
              const next = [...prev];
              next[idx] = url;
              return next;
            });
          },
        });

        // Also run embedded images scan automatically
        setExtractingImages(true);
        void extractAllPdfImagesBrowser(bytes)
          .then((rawImgs) => {
            if (activeLoadIdRef.current !== loadId) return;
            const withUrls: ExtractedImagePreviewItem[] = rawImgs.map((img) => ({
              ...img,
              previewUrl: URL.createObjectURL(
                new Blob([img.bytes.buffer as ArrayBuffer], { type: img.mimeType })
              ),
            }));
            setExtractedImages(withUrls);
          })
          .finally(() => {
            if (activeLoadIdRef.current === loadId) setExtractingImages(false);
          });

        // Auto-trigger visual OCR recovery when PDF uses broken ToUnicode CMaps / raw Glyph IDs
        if (textInspect.hasGarbledEncoding) {
          void runVisualOcrRecovery(bytes, textInspect.rawTokensByPage, loadId);
        }
      } catch (err) {
        if (activeLoadIdRef.current !== loadId) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('تعذر تحليل ملف PDF للاستخراج.', 'Failed inspecting PDF for extraction.')
        );
      } finally {
        if (activeLoadIdRef.current === loadId) {
          setLoading(false);
        }
      }
    },
    [t, runVisualOcrRecovery]
  );

  const handleFileUpload = async (file: File | undefined | null) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setErrorMsg(t('الرجاء اختيار ملف بصيغة PDF فقط.', 'Please pick a valid PDF file.'));
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      setErrorMsg(t('الحد الأقصى للملف 100 ميجابايت.', 'Maximum file size is 100 MB.'));
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    await loadPdfDocument(bytes, file.name);
  };

  const handleLoadSample = async () => {
    setLoading(true);
    try {
      const sampleBytes = await buildSampleSearchAndExtractPdf();
      await loadPdfDocument(sampleBytes, 'q4-report-sample.pdf');
    } finally {
      setLoading(false);
    }
  };

  const searchMatches: PdfSearchMatch[] = useMemo(
    () =>
      searchAcrossExtractedPages(pagesText, searchQuery, {
        normalizeArabic,
        caseSensitive,
      }),
    [pagesText, searchQuery, normalizeArabic, caseSensitive]
  );

  const previewPlainText = useMemo(
    () => buildPlainTextFromPages(pagesText, { includePageHeaders }),
    [pagesText, includePageHeaders]
  );

  const [editedPlainText, setEditedPlainText] = useState('');
  useEffect(() => {
    setEditedPlainText(previewPlainText);
  }, [previewPlainText]);

  const copyString = async (val: string, key: string) => {
    if (!val.trim()) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard denied fallback
    }
  };

  const handleDownloadTxt = () => {
    const enc = new TextEncoder();
    const textOut = editedPlainText.trim() ? editedPlainText : previewPlainText;
    const bytes = enc.encode(`\uFEFF${textOut}`);
    const base = sourceName.replace(/\.pdf$/i, '') || 'extracted';
    downloadBlobBytes(bytes, 'text/plain;charset=utf-8', `${base}.txt`);
  };

  const handleDownloadDocx = () => {
    const textOut = editedPlainText.trim() ? editedPlainText : previewPlainText;
    const exportPages: PdfExtractedPageText[] =
      textOut !== previewPlainText
        ? textOut
            .split(/^===\s*Page\s+\d+\s*===$/m)
            .map((chunk) => chunk.trim())
            .filter(Boolean)
            .map((chunk, idx) => ({
              pageNumber: idx + 1,
              text: chunk,
              hasArabic: containsArabicText(chunk),
              tokens: [],
            }))
        : pagesText;

    const bytes = buildDocxFromExtractedPages(
      exportPages.length > 0 ? exportPages : pagesText,
      {
        docTitle: sourceName.replace(/\.pdf$/i, ''),
        forceRtl: forceRtlDoc,
      }
    );
    const base = sourceName.replace(/\.pdf$/i, '') || 'extracted';
    downloadBlobBytes(
      bytes,
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      `${base}.docx`
    );
  };

  const handleDownloadCsv = (tbl: PdfDetectedTable, idx: number) => {
    const csvStr = serializeTableToCsv(tbl.rows, true);
    const bytes = new TextEncoder().encode(csvStr);
    const base = sourceName.replace(/\.pdf$/i, '') || 'table';
    downloadBlobBytes(bytes, 'text/csv;charset=utf-8', `${base}-table-${idx + 1}.csv`);
  };

  const handleDownloadAllXlsx = () => {
    if (editedTables.length === 0) return;
    const xlsxBytes = buildXlsxFromTables(editedTables);
    const base = sourceName.replace(/\.pdf$/i, '') || 'tables';
    downloadBlobBytes(
      xlsxBytes,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      `${base}-tables.xlsx`
    );
  };

  const handleDownloadAllImagesZip = () => {
    if (extractedImages.length === 0) return;
    const zipBytes = buildZipArchive(
      extractedImages.map((img) => ({ name: img.fileName, data: img.bytes }))
    );
    const base = sourceName.replace(/\.pdf$/i, '') || 'pdf-images';
    downloadBlobBytes(zipBytes, 'application/zip', `${base}-images.zip`);
  };

  const handleExtractSpecificPages = async () => {
    if (!sourceBytes || pagePlan.length === 0) return;
    setErrorMsg(null);
    try {
      let zeroIndices: number[] = [];
      if (rangeExpr.trim()) {
        const parsedGroups = parseSplitGroupsExpression(rangeExpr, pagePlan.length);
        zeroIndices = parsedGroups.flat();
      } else {
        zeroIndices = selectedPageNums.map((p) => p - 1).filter((idx) => idx >= 0 && idx < pagePlan.length);
      }

      if (zeroIndices.length === 0) {
        setErrorMsg(t('اختر صفحة واحدة على الأقل للاستخراج.', 'Select at least one page to extract.'));
        return;
      }

      const srcMap = new Map<string, Uint8Array>([['extract-src', sourceBytes]]);
      const outBytes = await extractPagesSubsetPdf(srcMap, pagePlan, zeroIndices);
      const base = sourceName.replace(/\.pdf$/i, '') || 'document';
      setExtractedSubsetPdf({
        bytes: outBytes,
        name: `${base}-extracted-${zeroIndices.length}p.pdf`,
        pageCount: zeroIndices.length,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر استخراج الصفحات.', 'Failed extracting pages.'));
    }
  };

  const handleTableCellEdit = (tableIdx: number, rowIdx: number, colIdx: number, val: string) => {
    setEditedTables((prev) =>
      prev.map((tbl, tIdx) =>
        tIdx === tableIdx
          ? {
              ...tbl,
              rows: tbl.rows.map((r, rI) =>
                rI === rowIdx ? r.map((c, cI) => (cI === colIdx ? val : c)) : r
              ),
            }
          : tbl
      )
    );
  };

  const activePreviewMatches = useMemo(
    () => searchMatches.filter((m) => m.pageNumber === previewPageNum),
    [searchMatches, previewPageNum]
  );

  const activePreviewPage = useMemo(
    () => pagesText.find((p) => p.pageNumber === previewPageNum) ?? null,
    [pagesText, previewPageNum]
  );

  // Order selectable overlay tokens into reading-order rows (RTL within Arabic rows)
  // so mouse drag-selection copies natural readable Arabic instead of raw corrupt glyph codes.
  const activeOverlayTokens = useMemo(() => {
    const rawToks = activePreviewPage?.tokens ?? [];
    if (rawToks.length > 0) {
      const rows: Array<{ avgY: number; items: PdfPositionedTextToken[] }> = [];
      for (const tok of [...rawToks].sort((a, b) => a.y - b.y || a.x - b.x)) {
        const row = rows.find((r) => Math.abs(r.avgY - tok.y) <= 0.012);
        if (row) {
          row.items.push(tok);
          row.avgY = row.items.reduce((acc, c) => acc + c.y, 0) / row.items.length;
        } else {
          rows.push({ avgY: tok.y, items: [tok] });
        }
      }
      return rows.flatMap((row, rIdx) => {
        const isRowRtl = containsArabicText(row.items.map((i) => i.str).join(' '));
        const ordered = [...row.items].sort((a, b) => (isRowRtl ? b.x - a.x : a.x - b.x));
        return ordered.map((tok, tIdx) => ({
          id: `ov-${previewPageNum}-${rIdx}-${tIdx}`,
          str: tok.str,
          x: tok.x,
          y: tok.y,
          width: tok.width,
          height: tok.height,
        }));
      });
    }
    return (renderedPreview?.textSpans ?? []).map((sp) => ({
      id: sp.id,
      str: sp.str,
      x: sp.x,
      y: sp.y,
      width: sp.width,
      height: sp.height,
    }));
  }, [activePreviewPage, previewPageNum, renderedPreview]);

  const tabs: Array<{
    id: PdfExtractWorkbenchTab;
    labelAr: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'search', labelAr: 'البحث ونسخ النص', labelEn: 'Search & Copy', icon: Search },
    { id: 'text-docx', labelAr: 'استخراج TXT / DOCX', labelEn: 'Extract TXT / DOCX', icon: FileText },
    { id: 'tables', labelAr: 'الجداول CSV / Excel', labelEn: 'Tables CSV / XLSX', icon: Table2 },
    { id: 'images', labelAr: 'استخراج الصور', labelEn: 'Extract Images', icon: ImageIcon },
    { id: 'pages', labelAr: 'استخراج صفحات محددة', labelEn: 'Extract Pages', icon: Scissors },
  ];

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-6 shadow-sm space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          void handleFileUpload(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {!sourceBytes ? (
        <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] p-8 text-center">
          <div className="mx-auto max-w-xl space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
              <Search className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {t('البحث والاستخراج الذكي من مستندات PDF (مع دعم العربية RTL)', 'Search & Extract Text, DOCX, Tables, Images & Pages from PDF')}
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {t(
                'ابحث بالكلمات العربية والإنجليزية، وانسخ النصوص، واستخرج ملفات Word (DOCX) وجداول CSV / Excel (XLSX) والصور المضمنة وصفحات محددة مع معاينة كاملة قبل التنزيل.',
                'Search bilingual phrases, copy embedded text, convert to TXT/DOCX with Arabic RTL support, detect multi-column tables for CSV/XLSX, extract embedded images, and split subsets locally.'
              )}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--btn-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--btn-primary-hover)] disabled:opacity-60"
              >
                <Upload className="h-4 w-4" />
                <span>{loading ? t('جارٍ التحليل...', 'Inspecting...') : t('رفع ملف PDF من جهازك', 'Upload PDF Document')}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleLoadSample()}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent-text)] disabled:opacity-60"
              >
                <span>{t('تحميل مستند تقرير + جدول + صورة للتجربة', 'Load Sample Report + Table + Image PDF')}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Source Summary Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-semibold text-[var(--text-primary)] hover:border-[var(--accent-text)]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t('ملف آخر', 'Change PDF')}</span>
              </button>
              <div>
                <span className="font-bold text-[var(--text-primary)]">{sourceName}</span>
                <span className="mx-2 text-[var(--text-muted)]">·</span>
                <span className="text-[var(--text-secondary)]">
                  {formatBytes(sourceBytes.byteLength)} · {pageCount} {t('صفحات', 'pages')} · {editedTables.length}{' '}
                  {t('جداول', 'tables')} · {extractedImages.length} {t('صور', 'images')}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hadShiftedCmapRepaired && !ocrRunning && !ocrLayerData && (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{t('تم إصلاح ترميز الخط العربي جزئيًا', 'Shifted CMap Repaired')}</span>
                </span>
              )}

              {ocrLayerData && pdfLayerData && (
                <button
                  type="button"
                  onClick={() => {
                    if (activeExtractionSource === 'ocr-recovered') {
                      setActiveExtractionSource('pdf-layer');
                      setPagesText(pdfLayerData.pages);
                      setAllTokens(pdfLayerData.tokens);
                    } else {
                      setActiveExtractionSource('ocr-recovered');
                      setPagesText(ocrLayerData.pages);
                      setAllTokens(ocrLayerData.tokens);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 font-semibold text-[var(--accent-text)] hover:border-[var(--accent-text)]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {activeExtractionSource === 'ocr-recovered'
                      ? t('الوضع: مستعاد بصريًا OCR (تبديل إلى طبقة PDF)', 'Mode: Visual OCR (Switch to PDF Layer)')
                      : t('الوضع: طبقة PDF (تبديل إلى OCR المستعاد)', 'Mode: PDF Layer (Switch to Recovered OCR)')}
                  </span>
                </button>
              )}

              {!ocrRunning && (isLikelyScanned || hasGarbledEncoding || !ocrLayerData) && (
                <button
                  type="button"
                  onClick={() => {
                    if (sourceBytes) {
                      void runVisualOcrRecovery(sourceBytes, rawTokensByPage, activeLoadIdRef.current);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-400 hover:bg-amber-500/20"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>
                    {isLikelyScanned
                      ? t('ملف مصوّر: تشغيل OCR محلي (عربي + إنجليزي)', 'Scanned PDF: Run Local OCR (AR+EN)')
                      : t('استعادة النص بالمسح البصري (OCR محلي)', 'Recover Text via Local OCR')}
                  </span>
                </button>
              )}
            </div>
          </div>

          {ocrRunning && ocrStatusMsg && (
            <div className="flex items-center gap-2.5 rounded-xl border border-[var(--accent-text)]/40 bg-[var(--purple-panel)]/20 px-4 py-3 text-xs font-semibold text-[var(--text-primary)]">
              <RefreshCw className="h-4 w-4 animate-spin text-[var(--accent-text)]" />
              <span>{ocrStatusMsg}</span>
            </div>
          )}

          {hasGarbledEncoding && !ocrRunning && ocrLayerData && activeExtractionSource === 'ocr-recovered' && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-400">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>
                {t(
                  'تم اكتشاف خطوط ذات ترميز تالف داخل ملف PDF (ToUnicode/GID) واستعادة النص والجداول العربية تلقائياً بدقة عبر المسح البصري المحلي — يمكنك تعديل أي خلية مباشرة قبل التصدير.',
                  'Detected corrupt PDF font encoding (broken ToUnicode/GID) and automatically recovered readable Arabic text & tables via local OCR — edit any cell directly before exporting.'
                )}
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-medium text-red-400">
              {errorMsg}
            </div>
          )}

          {/* Mode Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    isActive
                      ? 'bg-[var(--btn-primary)] text-white shadow-sm'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{t(tab.labelAr, tab.labelEn)}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: SEARCH & COPY */}
          {activeTab === 'search' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
              <div className="space-y-4 lg:col-span-5">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 space-y-3">
                  <label className="block space-y-1.5 text-xs">
                    <span className="font-bold text-[var(--text-primary)]">
                      {t('ابحث عن كلمة أو عبارة داخل المستند', 'Search Keyword or Phrase')}
                    </span>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        dir="auto"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t('مثال: Report أو Batch أو المبيعات', 'e.g. Report or Analytics')}
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
                      />
                    </div>
                  </label>

                  <div className="flex flex-wrap gap-4 text-xs text-[var(--text-secondary)]">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={normalizeArabic}
                        onChange={(e) => setNormalizeArabic(e.target.checked)}
                      />
                      <span>{t('تطبيع العربية (الألف/التشكيل)', 'Arabic Normalization')}</span>
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={caseSensitive}
                        onChange={(e) => setCaseSensitive(e.target.checked)}
                      />
                      <span>{t('حساس لحالة الأحرف', 'Case Sensitive')}</span>
                    </label>
                  </div>
                </div>

                {/* Search Results List */}
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
                    <span>{t('نتائج البحث', 'Search Results')}</span>
                    <span className="text-[var(--accent-text)]">
                      {searchQuery.trim()
                        ? t(`${searchMatches.length} تطابق`, `${searchMatches.length} hits`)
                        : t('أدخل كلمة للبحث', 'Enter a query')}
                    </span>
                  </div>

                  <div className="max-h-[420px] space-y-2 overflow-y-auto">
                    {searchQuery.trim() && searchMatches.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-muted)]">
                        {isLikelyScanned
                          ? t('لا يحتوي الملف على طبقة نص مضمنة للبحث؛ المستند مصوّر.', 'No embedded text layer found—document appears scanned.')
                          : t('لم يُعثر على تطابق لهذه العبارة داخل الصفحات.', 'No matching occurrences found in this PDF.')}
                      </p>
                    ) : (
                      searchMatches.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPreviewPageNum(m.pageNumber)}
                          className={`w-full rounded-lg border p-3 text-start text-xs transition ${
                            previewPageNum === m.pageNumber
                              ? 'border-[var(--accent-text)] bg-[var(--purple-panel)]/20'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--text-muted)]'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] font-bold">
                            <span className="text-[var(--accent-text)]">
                              {t(`صفحة ${m.pageNumber} · تطابق #${m.matchIndexInPage}`, `Page ${m.pageNumber} · Hit #${m.matchIndexInPage}`)}
                            </span>
                            <span className="text-[var(--text-muted)]">{m.matchedText}</span>
                          </div>
                          <p dir="auto" className="mt-1 leading-relaxed text-[var(--text-secondary)]">
                            {m.snippet}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Selectable Page Preview + Search Hit Boxes */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[var(--text-primary)]">
                      {t(`معاينة صفحة ${previewPageNum} من ${pageCount}`, `Preview Page ${previewPageNum} / ${pageCount}`)}
                    </span>
                    <div className="flex gap-1">
                      {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPreviewPageNum(p)}
                          className={`h-6 w-6 rounded text-[11px] font-bold ${
                            previewPageNum === p
                              ? 'bg-[var(--btn-primary)] text-white'
                              : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activePreviewPage?.text.trim() && (
                      <button
                        type="button"
                        onClick={() => void copyString(activePreviewPage.text, 'page-all')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 font-semibold text-[var(--text-primary)] hover:border-[var(--accent-text)]"
                      >
                        {copiedKey === 'page-all' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedKey === 'page-all' ? t('تم النسخ!', 'Copied!') : t('نسخ كل نص الصفحة', 'Copy Full Page')}</span>
                      </button>
                    )}

                    {selectedCanvasText && (
                      <button
                        type="button"
                        onClick={() => void copyString(selectedCanvasText, 'canvas-sel')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--btn-primary)] px-3 py-1 font-semibold text-white"
                      >
                        {copiedKey === 'canvas-sel' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>
                          {copiedKey === 'canvas-sel'
                            ? t('تم النسخ!', 'Copied!')
                            : t('نسخ النص المحدد', 'Copy Selected')}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {renderedPreview && (
                  <div
                    onMouseUp={() => {
                      const sel = window.getSelection()?.toString().replace(/\s+/g, ' ').trim() ?? '';
                      setSelectedCanvasText(sel);
                    }}
                    style={{
                      aspectRatio: String(renderedPreview.pageWidthPt / Math.max(1, renderedPreview.pageHeightPt)),
                    }}
                    className="relative mx-auto w-full max-w-[600px] overflow-hidden rounded bg-white shadow-lg"
                  >
                    <img
                      src={renderedPreview.imageDataUrl}
                      alt={`Page ${previewPageNum}`}
                      draggable={false}
                      className="h-full w-full object-contain pointer-events-none select-none"
                    />
                    {/* Highlighted Search Hit Token Boxes */}
                    {activePreviewMatches.flatMap((m) =>
                      m.boxes.map((b, bIdx) => (
                        <div
                          key={`${m.id}-${bIdx}`}
                          style={{
                            left: `${b.x * 100}%`,
                            top: `${b.y * 100}%`,
                            width: `${b.width * 100}%`,
                            height: `${b.height * 100}%`,
                          }}
                          className="pointer-events-none absolute z-10 rounded-sm bg-yellow-400/45 ring-2 ring-amber-500"
                        />
                      ))
                    )}
                    {/* Selectable Repaired / OCR-Recovered Reading-Order Text Layer */}
                    <div dir="auto" className="absolute inset-0 z-20 select-text">
                      {activeOverlayTokens.map((sp) => (
                        <span
                          key={sp.id}
                          dir="auto"
                          style={{
                            left: `${sp.x * 100}%`,
                            top: `${sp.y * 100}%`,
                            width: `${sp.width * 100}%`,
                            height: `${sp.height * 100}%`,
                            fontSize: `${Math.max(8, Math.round(sp.height * 600 * 0.85))}px`,
                          }}
                          className="absolute overflow-hidden whitespace-nowrap leading-none text-transparent selection:bg-violet-500/35"
                        >
                          {sp.str}{' '}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: TEXT & DOCX EXTRACTION + PRE-DOWNLOAD PREVIEW */}
          {activeTab === 'text-docx' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={includePageHeaders}
                      onChange={(e) => setIncludePageHeaders(e.target.checked)}
                    />
                    <span>{t('فصل الصفحات بعناوين (Page 1..)', 'Include page break headers')}</span>
                  </label>
                  <label className="flex items-center gap-2 text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={forceRtlDoc}
                      onChange={(e) => setForceRtlDoc(e.target.checked)}
                    />
                    <span>{t('فرض اتجاه RTL للعربية في DOCX والمعاينة', 'Force Arabic RTL layout in DOCX & preview')}</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyString(editedPlainText, 'all-txt')}
                    disabled={!editedPlainText.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 font-semibold text-[var(--text-primary)] hover:border-[var(--accent-text)] disabled:opacity-40"
                  >
                    {copiedKey === 'all-txt' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedKey === 'all-txt' ? t('تم النسخ!', 'Copied!') : t('نسخ النص الكامل', 'Copy All Text')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTxt}
                    disabled={!editedPlainText.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 font-semibold text-[var(--text-primary)] hover:border-[var(--accent-text)] disabled:opacity-40"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t('تنزيل TXT', 'Download .TXT')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadDocx}
                    disabled={!editedPlainText.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--btn-primary)] px-4 py-2 font-semibold text-white hover:bg-[var(--btn-primary-hover)] disabled:opacity-40"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t('تنزيل ملف Word (DOCX)', 'Download Word (.DOCX)')}</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--text-primary)]">
                    {t('معاينة وتحرير النص قبل التنزيل (TXT / DOCX)', 'Editable Pre-Download Preview (TXT / DOCX)')}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {editedPlainText.length} {t('حرفًا', 'characters')}
                  </span>
                </div>
                <textarea
                  rows={14}
                  dir={forceRtlDoc ? 'rtl' : 'auto'}
                  value={editedPlainText}
                  onChange={(e) => setEditedPlainText(e.target.value)}
                  placeholder={t(
                    'لم يُكتشف نص قابل للاستخراج في هذا الملف — يمكنك تشغيل المسح البصري (OCR محلي) من الشريط العلوي.',
                    'No extractable text found in this PDF — use Local OCR in the top bar to recover scanned or broken-font text.'
                  )}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-sm leading-relaxed text-[var(--text-primary)]"
                />
              </div>
            </div>
          )}

          {/* TAB 3: TABLE EXTRACTION -> CSV / EXCEL XLSX */}
          {activeTab === 'tables' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--text-secondary)]">{t('ترتيب الأعمدة:', 'Column Direction:')}</span>
                    <select
                      value={tableDirection}
                      onChange={(e) => setTableDirection(e.target.value as 'auto' | 'rtl' | 'ltr')}
                      className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[var(--text-primary)]"
                    >
                      <option value="auto">{t('تلقائي (عربي RTL / إنجليزي LTR)', 'Auto Detect')}</option>
                      <option value="rtl">{t('من اليمين لليسار (RTL)', 'Arabic RTL')}</option>
                      <option value="ltr">{t('من اليسار لليمين (LTR)', 'English LTR')}</option>
                    </select>
                  </label>

                  <label className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--text-secondary)]">{t('حساسية فصل الأعمدة:', 'Column Split Gap:')}</span>
                    <input
                      type="range"
                      min={0.012}
                      max={0.06}
                      step={0.004}
                      value={colGapNorm}
                      onChange={(e) => setColGapNorm(Number(e.target.value))}
                    />
                    <span className="font-mono text-[var(--text-primary)]">{colGapNorm.toFixed(3)}</span>
                  </label>
                </div>

                {editedTables.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDownloadAllXlsx}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-500"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    <span>{t('تنزيل كل الجداول كـ Excel (.XLSX)', 'Export All Tables to Excel (.XLSX)')}</span>
                  </button>
                )}
              </div>

              {editedTables.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] p-8 text-center text-xs text-[var(--text-muted)]">
                  {t(
                    'لم يُعثر على جداول متعددة الأعمدة واضحة بهذا الإعداد. جرّب ضبط «حساسية فصل الأعمدة» أو تحميل مستند يحتوي جدولًا نصيًا.',
                    'No structured multi-column tables matched the current threshold. Try lowering Column Split Gap or test the built-in sample report PDF.'
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {editedTables.map((tbl, tIdx) => (
                    <div
                      key={tbl.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-bold text-[var(--text-primary)]">
                            {t(tbl.titleAr, tbl.titleEn)}
                          </span>
                          <span className="mx-2 text-[var(--text-muted)]">·</span>
                          <span className="text-[var(--text-secondary)]">
                            {tbl.rows.length} {t('صفوف', 'rows')} × {tbl.rows[0]?.length ?? 0} {t('أعمدة', 'cols')}
                            {tbl.isRtl ? ' · RTL' : ' · LTR'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void copyString(serializeTableToCsv(tbl.rows, false), `csv-${tbl.id}`)
                            }
                            className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 font-medium text-[var(--text-primary)]"
                          >
                            {copiedKey === `csv-${tbl.id}` ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                            <span>{t('نسخ CSV', 'Copy CSV')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadCsv(tbl, tIdx)}
                            className="inline-flex items-center gap-1 rounded bg-[var(--btn-primary)] px-3 py-1 font-semibold text-white hover:bg-[var(--btn-primary-hover)]"
                          >
                            <Download className="h-3 w-3" />
                            <span>CSV (UTF-8 BOM)</span>
                          </button>
                        </div>
                      </div>

                      {/* Editable Preview Table Grid */}
                      <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                        <table dir={tbl.isRtl ? 'rtl' : 'ltr'} className="w-full text-xs border-collapse">
                          <tbody>
                            {tbl.rows.map((row, rIdx) => (
                              <tr
                                key={rIdx}
                                className={
                                  rIdx === 0
                                    ? 'bg-[var(--purple-panel)]/30 font-bold text-[var(--text-primary)]'
                                    : 'border-t border-[var(--border-subtle)] text-[var(--text-secondary)]'
                                }
                              >
                                {row.map((cell, cIdx) => (
                                  <td key={cIdx} className="border-e border-[var(--border-subtle)] p-1 last:border-e-0">
                                    <input
                                      type="text"
                                      value={cell}
                                      onChange={(e) => handleTableCellEdit(tIdx, rIdx, cIdx, e.target.value)}
                                      className="w-full bg-transparent px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-[var(--accent-text)] rounded"
                                    />
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: EMBEDDED IMAGES EXTRACTION */}
          {activeTab === 'images' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-xs">
                <div>
                  <span className="font-bold text-[var(--text-primary)]">
                    {extractingImages
                      ? t('جارٍ فحص الصور المضمنة داخل PDF...', 'Scanning embedded image assets inside PDF...')
                      : t(`تم استخراج ${extractedImages.length} صورة مضمنة`, `Extracted ${extractedImages.length} embedded images`)}
                  </span>
                  <p className="mt-0.5 text-[var(--text-secondary)]">
                    {t(
                      'تُستخرج صور JPEG المضمنة بصيغتها الأصلية دون إعادة ضغط، وتُفك صور PNG/Flate تلقائيًا.',
                      'Native JPEG XObjects export losslessly without re-encoding; Flate/indexed assets convert cleanly to PNG.'
                    )}
                  </p>
                </div>

                {extractedImages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDownloadAllImagesZip}
                    className="inline-flex items-center gap-2 rounded-lg bg-[var(--btn-primary)] px-4 py-2 font-semibold text-white hover:bg-[var(--btn-primary-hover)]"
                  >
                    <FileArchive className="h-4 w-4" />
                    <span>{t('تنزيل كل الصور في ZIP', 'Download All Images (ZIP)')}</span>
                  </button>
                )}
              </div>

              {extractedImages.length === 0 && !extractingImages ? (
                <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] p-8 text-center text-xs text-[var(--text-muted)]">
                  {t('لا يحتوي هذا المستند على صور نقطية مضمنة قابلة للاستخراج.', 'No embedded raster image XObjects found in this PDF.')}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {extractedImages.map((img) => (
                    <div
                      key={img.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 space-y-2.5 text-xs"
                    >
                      <div className="aspect-video overflow-hidden rounded-lg bg-zinc-950/60 flex items-center justify-center p-2">
                        <img src={img.previewUrl} alt={img.fileName} className="max-h-full max-w-full object-contain" />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-[var(--text-primary)] truncate max-w-[170px]">
                          {img.fileName}
                        </span>
                        <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--accent-text)]">
                          {img.extractionMethod === 'raw-dct-jpeg' ? 'JPG Native' : 'PNG Decoded'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[var(--text-secondary)]">
                        <span>
                          P{img.pageNumber} · {img.widthPx}×{img.heightPx} px · {formatBytes(img.bytes.byteLength)}
                        </span>
                        <button
                          type="button"
                          onClick={() => downloadBlobBytes(img.bytes, img.mimeType, img.fileName)}
                          className="inline-flex items-center gap-1 rounded bg-[var(--bg-surface)] px-2.5 py-1 font-semibold text-[var(--text-primary)] hover:text-[var(--accent-text)]"
                        >
                          <Download className="h-3 w-3" />
                          <span>{t('تنزيل', 'Save')}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: EXTRACT SPECIFIC PAGES TO NEW PDF */}
          {activeTab === 'pages' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-xs">
                <div className="flex-1 min-w-[240px] space-y-1.5">
                  <label className="block font-bold text-[var(--text-primary)]">
                    {t('نطاق الصفحات المطلوب استخراجها (مثال: 1, 3-5)', 'Target Page Range (e.g., 1, 3-5)')}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={rangeExpr}
                    onChange={(e) => setRangeExpr(e.target.value)}
                    placeholder="1-2, 4"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleExtractSpecificPages()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[var(--btn-primary)] px-4 py-2 font-semibold text-white hover:bg-[var(--btn-primary-hover)]"
                >
                  <Scissors className="h-4 w-4" />
                  <span>{t('استخراج الصفحات المحددة إلى PDF', 'Extract Subset to New PDF')}</span>
                </button>
              </div>

              {extractedSubsetPdf && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs">
                  <span className="font-bold text-emerald-400">
                    {t(
                      `تم استخراج ${extractedSubsetPdf.pageCount} صفحات بنجاح (${formatBytes(extractedSubsetPdf.bytes.byteLength)})`,
                      `Extracted ${extractedSubsetPdf.pageCount} pages (${formatBytes(extractedSubsetPdf.bytes.byteLength)})`
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlobBytes(
                        extractedSubsetPdf.bytes,
                        'application/pdf',
                        extractedSubsetPdf.name
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 font-semibold text-white hover:bg-emerald-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t('تنزيل ملف PDF المستخرج', 'Download Extracted PDF')}</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
                {Array.from({ length: pageCount }, (_, i) => i + 1).map((pNum) => {
                  const checked = selectedPageNums.includes(pNum);
                  return (
                    <button
                      key={pNum}
                      type="button"
                      onClick={() => {
                        const next = checked
                          ? selectedPageNums.filter((n) => n !== pNum)
                          : [...selectedPageNums, pNum].sort((a, b) => a - b);
                        setSelectedPageNums(next);
                        setRangeExpr(next.join(', '));
                      }}
                      className={`rounded-xl border p-2 text-center transition ${
                        checked
                          ? 'border-[var(--accent-text)] bg-[var(--purple-panel)]/25'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)]'
                      }`}
                    >
                      <div className="aspect-[3/4] overflow-hidden rounded bg-white flex items-center justify-center">
                        {thumbnails[pNum - 1] ? (
                          <img src={thumbnails[pNum - 1]} alt={`Page ${pNum}`} className="h-full w-full object-contain" />
                        ) : (
                          <span className="text-xs text-zinc-400">#{pNum}</span>
                        )}
                      </div>
                      <div className="mt-1.5 text-[11px] font-bold text-[var(--text-primary)]">
                        {checked ? '✓ ' : ''}P{pNum}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
