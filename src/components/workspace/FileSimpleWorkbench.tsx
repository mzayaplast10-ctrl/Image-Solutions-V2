import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  FileJson2,
  FileScan,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes } from '../../lib/imageEngine.ts';
import {
  buildSampleSimpleFiles,
  convertCsvToJson,
  convertHtmlToMarkdown,
  convertJsonToCsv,
  convertTextOrMarkdownToHtml,
  decodeUploadedTextBytes,
  type CsvDelimiterOption,
  type CsvToJsonResult,
  type FileMetadataReport,
  type FileSimpleMode,
  type JsonToCsvResult,
  type MarkdownHtmlResult,
  type SmartDecodedTextResult,
} from '../../lib/fileSimpleEngine.ts';
import {
  buildSampleDocxForInspectorBrowser,
  convertTextOrMarkdownToPdfBrowser,
  inspectUploadedFileBrowser,
  type TextMarkdownPdfBundle,
} from '../../lib/fileSimpleBrowser.ts';
import { WorkflowHandoffBar } from './WorkflowHandoffBar.tsx';
import { textToDataFile } from '../../lib/workflowHandoff.ts';

interface FileSimpleWorkbenchProps {
  initialMode?: FileSimpleMode;
}

function downloadTextBlob(content: string, mimeType: string, fileName: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadBytesBlob(bytes: Uint8Array, mimeType: string, fileName: string) {
  const blob = new Blob([new Uint8Array(bytes)], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function FileSimpleWorkbench({ initialMode = 'csv-json' }: FileSimpleWorkbenchProps) {
  const { lang, t } = useApp();
  const samples = useMemo(() => buildSampleSimpleFiles(), []);

  const [mode, setMode] = useState<FileSimpleMode>(initialMode);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Sync mode when navigating across tools in the SPA
  useEffect(() => {
    setMode(initialMode);
    setErrorMsg(null);
  }, [initialMode]);

  // ---------------- TAB 1: CSV <-> JSON ----------------
  const csvFileRef = useRef<HTMLInputElement>(null);
  const [csvJsonDirection, setCsvJsonDirection] = useState<'csv-to-json' | 'json-to-csv'>('csv-to-json');
  const [tabularInput, setTabularInput] = useState<string>(samples.csvSample);
  const [tabularFileName, setTabularFileName] = useState<string>('data-records');
  const [delimiterOpt, setDelimiterOpt] = useState<CsvDelimiterOption>('auto');
  const [jsonDelimiterOut, setJsonDelimiterOut] = useState<',' | ';' | '\t'>(',');
  const [inferTypes, setInferTypes] = useState<boolean>(false);
  const [includeBom, setIncludeBom] = useState<boolean>(true);
  const [flattenNested, setFlattenNested] = useState<boolean>(true);
  const [escapeFormulas, setEscapeFormulas] = useState<boolean>(true);
  const [csvToJsonRes, setCsvToJsonRes] = useState<CsvToJsonResult | null>(null);
  const [jsonToCsvRes, setJsonToCsvRes] = useState<JsonToCsvResult | null>(null);
  const [tabularEncodingInfo, setTabularEncodingInfo] = useState<SmartDecodedTextResult | null>(null);

  // ---------------- TAB 2: TXT / Markdown <-> HTML / PDF ----------------
  const mdFileRef = useRef<HTMLInputElement>(null);
  const [docSourceKind, setDocSourceKind] = useState<'markdown' | 'txt' | 'html-to-md'>('markdown');
  const [docTextInput, setDocTextInput] = useState<string>(samples.markdownSample);
  const [docTitle, setDocTitle] = useState<string>('ملف محول - Image Solutions');
  const [docDirection, setDocDirection] = useState<'auto' | 'rtl' | 'ltr'>('auto');
  const [docFileStem, setDocFileStem] = useState<string>('markdown-export');
  const [mdHtmlRes, setMdHtmlRes] = useState<MarkdownHtmlResult | null>(null);
  const [htmlToMdOutput, setHtmlToMdOutput] = useState<{ markdown: string; stripped: number } | null>(null);
  const [pdfBundle, setPdfBundle] = useState<TextMarkdownPdfBundle | null>(null);
  const [isRenderingPdf, setIsRenderingPdf] = useState<boolean>(false);
  const [docEncodingInfo, setDocEncodingInfo] = useState<SmartDecodedTextResult | null>(null);

  // ---------------- TAB 3: File Metadata & Signature Inspector ----------------
  const metaFileRef = useRef<HTMLInputElement>(null);
  const [metaReport, setMetaReport] = useState<FileMetadataReport | null>(null);
  const [isInspectingMeta, setIsInspectingMeta] = useState<boolean>(false);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setErrorMsg(t('تعذر النسخ إلى الحافظة تلقائيًا.', 'Clipboard copy failed.'));
    }
  };

  // Run CSV <-> JSON conversion
  const runTabularConversion = () => {
    setErrorMsg(null);
    try {
      if (csvJsonDirection === 'csv-to-json') {
        const res = convertCsvToJson(tabularInput, {
          delimiter: delimiterOpt,
          inferTypes,
          prettyPrint: true,
        });
        setCsvToJsonRes(res);
        setJsonToCsvRes(null);
      } else {
        const res = convertJsonToCsv(tabularInput, {
          delimiter: jsonDelimiterOut,
          includeBom,
          flattenNested,
          escapeFormulas,
        });
        setJsonToCsvRes(res);
        setCsvToJsonRes(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('فشل تحويل البيانات.', 'Data conversion failed.'));
    }
  };

  // Auto-run initial sample for immediate preview when switching into csv-json mode
  useEffect(() => {
    if (mode === 'csv-json' && !csvToJsonRes && !jsonToCsvRes) {
      try {
        const res = convertCsvToJson(samples.csvSample, { delimiter: 'auto', inferTypes: false, prettyPrint: true });
        setCsvToJsonRes(res);
      } catch {
        // ignore initial preview error
      }
    }
  }, [mode, csvToJsonRes, jsonToCsvRes, samples.csvSample]);

  // Auto-update Markdown/HTML preview cleanly
  useEffect(() => {
    if (mode !== 'txt-markdown') return;
    setErrorMsg(null);
    if (docSourceKind === 'html-to-md') {
      const converted = convertHtmlToMarkdown(docTextInput);
      setHtmlToMdOutput({ markdown: converted.markdown, stripped: converted.strippedUnsafeTagsCount });
      setMdHtmlRes(null);
      setPdfBundle(null);
    } else {
      const res = convertTextOrMarkdownToHtml(docTextInput, {
        mode: docSourceKind,
        title: docTitle,
        direction: docDirection,
      });
      setMdHtmlRes(res);
      setHtmlToMdOutput(null);
    }
  }, [mode, docSourceKind, docTextInput, docTitle, docDirection]);

  const handleUploadTabular = async (file: File) => {
    setErrorMsg(null);
    if (file.size > 25 * 1024 * 1024) {
      setErrorMsg(t('الحد الأقصى لملف CSV/JSON هو 25 ميجابايت.', 'Max CSV/JSON file size is 25 MB.'));
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const decoded = decodeUploadedTextBytes(bytes);
    const text = decoded.text;
    const stem = file.name.replace(/\.[^.]+$/, '') || 'converted';
    setTabularFileName(stem);
    setTabularInput(text);
    setTabularEncodingInfo(decoded);

    const isJson = file.name.toLowerCase().endsWith('.json') || text.trim().startsWith('{') || text.trim().startsWith('[');
    const nextDir = isJson ? 'json-to-csv' : 'csv-to-json';
    setCsvJsonDirection(nextDir);

    try {
      if (nextDir === 'csv-to-json') {
        setCsvToJsonRes(convertCsvToJson(text, { delimiter: delimiterOpt, inferTypes, prettyPrint: true }));
        setJsonToCsvRes(null);
      } else {
        setJsonToCsvRes(convertJsonToCsv(text, { delimiter: jsonDelimiterOut, includeBom, flattenNested, escapeFormulas }));
        setCsvToJsonRes(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر قراءة الملف.', 'Failed to parse file.'));
    }
  };

  const handleUploadDoc = async (file: File) => {
    setErrorMsg(null);
    if (file.size > 15 * 1024 * 1024) {
      setErrorMsg(t('الحد الأقصى لملف النصوص/Markdown هو 15 ميجابايت.', 'Max text/Markdown size is 15 MB.'));
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const decoded = decodeUploadedTextBytes(bytes);
    const text = decoded.text;
    const lower = file.name.toLowerCase();
    setDocFileStem(file.name.replace(/\.[^.]+$/, '') || 'document');
    setDocTextInput(text);
    setDocEncodingInfo(decoded);
    setPdfBundle(null);
    if (lower.endsWith('.html') || lower.endsWith('.htm')) {
      setDocSourceKind('html-to-md');
    } else if (lower.endsWith('.md') || lower.endsWith('.markdown')) {
      setDocSourceKind('markdown');
    } else {
      setDocSourceKind('txt');
    }
  };

  const handleRenderDocPdf = async () => {
    setErrorMsg(null);
    setIsRenderingPdf(true);
    try {
      const effectiveMode = docSourceKind === 'txt' ? 'txt' : 'markdown';
      const markdownText =
        docSourceKind === 'html-to-md'
          ? convertHtmlToMarkdown(docTextInput).markdown
          : docTextInput;
      const bundle = await convertTextOrMarkdownToPdfBrowser(markdownText, {
        mode: effectiveMode,
        title: docTitle,
        direction: docDirection,
        fileNameStem: docFileStem,
      });
      setPdfBundle(bundle);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر تصيير ملف PDF.', 'Failed to render PDF.'));
    } finally {
      setIsRenderingPdf(false);
    }
  };

  const handleInspectFile = async (file: File) => {
    setErrorMsg(null);
    setIsInspectingMeta(true);
    try {
      const report = await inspectUploadedFileBrowser(file);
      setMetaReport(report);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر فحص الملف.', 'Failed to inspect file.'));
    } finally {
      setIsInspectingMeta(false);
    }
  };

  const handleLoadSampleDocxForMeta = async () => {
    setIsInspectingMeta(true);
    setErrorMsg(null);
    try {
      const sampleFile = await buildSampleDocxForInspectorBrowser();
      const report = await inspectUploadedFileBrowser(sampleFile);
      setMetaReport(report);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('تعذر توليد نموذج الفحص.', 'Failed to generate sample file.'));
    } finally {
      setIsInspectingMeta(false);
    }
  };

  const previewTableHeaders = useMemo(() => {
    if (csvToJsonRes) return csvToJsonRes.headers;
    if (jsonToCsvRes) return jsonToCsvRes.headers;
    return [];
  }, [csvToJsonRes, jsonToCsvRes]);

  const previewTableRows = useMemo(() => {
    if (csvToJsonRes) {
      return csvToJsonRes.records.slice(0, 25).map((rec) =>
        csvToJsonRes.headers.map((h) => {
          const val = rec[h];
          return val === null || val === undefined ? '' : typeof val === 'object' ? JSON.stringify(val) : String(val);
        })
      );
    }
    if (jsonToCsvRes) {
      return jsonToCsvRes.rows.slice(1, 26);
    }
    return [];
  }, [csvToJsonRes, jsonToCsvRes]);

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-7">
      {/* Top Stage F-1 Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('csv-json');
              setErrorMsg(null);
            }}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
              mode === 'csv-json'
                ? 'bg-[var(--btn-primary)] text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{t('CSV ↔ JSON', 'CSV ↔ JSON')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('txt-markdown');
              setErrorMsg(null);
            }}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
              mode === 'txt-markdown'
                ? 'bg-[var(--btn-primary)] text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <FileCode2 className="h-4 w-4" />
            <span>{t('TXT وMarkdown ↔ HTML وPDF', 'TXT & Markdown ↔ HTML / PDF')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('metadata');
              setErrorMsg(null);
            }}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
              mode === 'metadata'
                ? 'bg-[var(--btn-primary)] text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <FileScan className="h-4 w-4" />
            <span>{t('فحص البيانات الوصفية والبصمة', 'Metadata & Magic-Bytes Inspector')}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          <span>{t('معالجة فورية 100% داخل متصفحك', '100% Client-Side Processing')}</span>
        </div>
      </div>

      {/* Global Error Alert */}
      {errorMsg && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 1: CSV <-> JSON CONVERTER                                         */}
      {/* ===================================================================== */}
      {mode === 'csv-json' && (
        <div className="mt-6 space-y-6">
          {/* Direction & Upload Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCsvJsonDirection('csv-to-json');
                  setErrorMsg(null);
                }}
                className={`min-h-[40px] rounded-lg px-4 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                  csvJsonDirection === 'csv-to-json'
                    ? 'bg-[var(--purple-panel)] text-[var(--accent-text)] border border-[var(--btn-primary)]'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                }`}
              >
                {t('CSV إلى JSON', 'CSV → JSON')}
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = csvJsonDirection === 'csv-to-json' ? 'json-to-csv' : 'csv-to-json';
                  if (next === 'json-to-csv' && csvToJsonRes) {
                    setTabularInput(csvToJsonRes.jsonText);
                  } else if (next === 'csv-to-json' && jsonToCsvRes) {
                    setTabularInput(jsonToCsvRes.csvText.replace(/^\uFEFF/, ''));
                  }
                  setCsvJsonDirection(next);
                  setErrorMsg(null);
                }}
                title={t('عكس الاتجاه وتمرير النتيجة', 'Swap direction using current output')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>{t('عكس الاتجاه', 'Swap')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCsvJsonDirection('json-to-csv');
                  setErrorMsg(null);
                }}
                className={`min-h-[40px] rounded-lg px-4 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                  csvJsonDirection === 'json-to-csv'
                    ? 'bg-[var(--purple-panel)] text-[var(--accent-text)] border border-[var(--btn-primary)]'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                }`}
              >
                {t('JSON إلى CSV', 'JSON → CSV')}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={csvFileRef}
                type="file"
                accept=".csv,.tsv,.json,.txt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUploadTabular(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => csvFileRef.current?.click()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Upload className="h-4 w-4" />
                <span>{t('رفع ملف CSV / JSON', 'Upload CSV / JSON File')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const nextText =
                    csvJsonDirection === 'csv-to-json' ? samples.csvSample : samples.jsonSample;
                  setTabularInput(nextText);
                  setTabularFileName(csvJsonDirection === 'csv-to-json' ? 'arabic-sales-sample' : 'nested-team-sample');
                  setTabularEncodingInfo(null);
                  setErrorMsg(null);
                  try {
                    if (csvJsonDirection === 'csv-to-json') {
                      setCsvToJsonRes(convertCsvToJson(nextText, { delimiter: delimiterOpt, inferTypes, prettyPrint: true }));
                      setJsonToCsvRes(null);
                    } else {
                      setJsonToCsvRes(convertJsonToCsv(nextText, { delimiter: jsonDelimiterOut, includeBom, flattenNested, escapeFormulas }));
                      setCsvToJsonRes(null);
                    }
                  } catch {
                    // ignore
                  }
                }}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-text)] hover:bg-[var(--bg-elevated)]"
              >
                <Sparkles className="h-4 w-4" />
                <span>{t('تجربة مثال عربي/إنجليزي', 'Load Bilingual Sample')}</span>
              </button>
            </div>
          </div>

          {/* Options Row */}
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 md:grid-cols-4">
            {csvJsonDirection === 'csv-to-json' ? (
              <>
                <label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                  <span>{t('الفاصل في CSV', 'CSV Delimiter')}</span>
                  <select
                    value={delimiterOpt}
                    onChange={(e) => setDelimiterOpt(e.target.value as CsvDelimiterOption)}
                    className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                  >
                    <option value="auto">{t('اكتشاف تلقائي', 'Auto Detect')}</option>
                    <option value=",">{t('فاصلة (,)', 'Comma (,)')}</option>
                    <option value=";">{t('فاصلة منقوطة (;)', 'Semicolon (;)')}</option>
                    <option value={'\t'}>{t('جدولة (Tab)', 'Tab (\\t)')}</option>
                  </select>
                </label>

                <label className="flex items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)] md:col-span-2">
                  <input
                    type="checkbox"
                    checked={inferTypes}
                    onChange={(e) => setInferTypes(e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                  <span>
                    {t(
                      'تحويل الأرقام والقيم المنطقية تلقائيًا (يحافظ على الأصفار البادئة كنص)',
                      'Infer numbers & booleans (keeps leading-zero IDs as strings)'
                    )}
                  </span>
                </label>
              </>
            ) : (
              <>
                <label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                  <span>{t('فاصل التصدير', 'Output Delimiter')}</span>
                  <select
                    value={jsonDelimiterOut}
                    onChange={(e) => setJsonDelimiterOut(e.target.value as ',' | ';' | '\t')}
                    className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                  >
                    <option value=",">{t('فاصلة قياسية (,)', 'Standard Comma (,)')}</option>
                    <option value=";">{t('فاصلة منقوطة (Excel العربي)', 'Semicolon (;)')}</option>
                    <option value={'\t'}>{t('جدولة (TSV Tab)', 'Tab (\\t)')}</option>
                  </select>
                </label>

                <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={includeBom}
                    onChange={(e) => setIncludeBom(e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                  <span>{t('تضمين UTF-8 BOM (لتوافق Excel العربي)', 'Include UTF-8 BOM')}</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={flattenNested}
                    onChange={(e) => setFlattenNested(e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                  <span>{t('تسطيح الكائنات المتداخلة (key.sub)', 'Flatten nested keys')}</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={escapeFormulas}
                    onChange={(e) => setEscapeFormulas(e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                  <span>{t('حماية من حقن الصيغ (=,+)', 'CSV Formula Guard')}</span>
                </label>
              </>
            )}

            <div className="flex items-end justify-end md:col-start-4">
              <button
                type="button"
                onClick={runTabularConversion}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg brand-gradient px-5 py-2 text-sm font-bold text-white hover:opacity-90"
              >
                <RefreshCw className="h-4 w-4" />
                <span>{t('تنفيذ التحويل الآن', 'Convert Data Now')}</span>
              </button>
            </div>
          </div>

          {tabularEncodingInfo && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
              <span>
                {t('الترميز المكتشف تلقائيًا:', 'Detected Encoding:')}{' '}
                <strong className="font-mono-tabular">{tabularEncodingInfo.encodingLabel}</strong>
                {tabularEncodingInfo.detectedScripts.length > 0 && (
                  <> · {t('اللغات/الخطوط:', 'Scripts:')} {tabularEncodingInfo.detectedScripts.join(', ')}</>
                )}
              </span>
              {tabularEncodingInfo.wasRepairedMojibake && (
                <span className="font-bold">
                  {t('تم إصلاح تداخل الأحرف تلقائيًا', 'Auto-repaired mojibake')}
                </span>
              )}
            </div>
          )}

          {/* Alerts for schema variance, flattened keys, or BOM/injection */}
          {(csvToJsonRes?.alerts.length || jsonToCsvRes?.alerts.length) ? (
            <div className="space-y-2">
              {(csvToJsonRes?.alerts ?? jsonToCsvRes?.alerts ?? []).map((al, i) => (
                <div
                  key={i}
                  className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs leading-relaxed ${
                    al.severity === 'warning'
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                      : 'border-sky-500/30 bg-sky-500/10 text-sky-900 dark:text-sky-200'
                  }`}
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{lang === 'ar' ? al.messageAr : al.messageEn}</span>
                </div>
              ))}
            </div>
          ) : null}

          {/* Side-by-Side Source Editor & Output */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-[var(--text-secondary)]">
                <span>
                  {csvJsonDirection === 'csv-to-json'
                    ? t('الإدخال (نص CSV)', 'Input CSV Data')
                    : t('الإدخال (نص JSON)', 'Input JSON Data')}
                </span>
                <span className="font-mono-tabular">
                  {formatBytes(new TextEncoder().encode(tabularInput).byteLength)}
                </span>
              </div>
              <textarea
                dir="auto"
                value={tabularInput}
                onChange={(e) => {
                  setTabularInput(e.target.value);
                  setTabularEncodingInfo(null);
                }}
                rows={12}
                spellCheck={false}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-secondary)]">
                <span>
                  {csvJsonDirection === 'csv-to-json'
                    ? t('النتيجة (JSON مهيكلة)', 'Output JSON')
                    : t('النتيجة (CSV قياسي)', 'Output CSV')}
                </span>
                <div className="flex items-center gap-2">
                  {(csvToJsonRes || jsonToCsvRes) && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopy(
                            csvToJsonRes ? csvToJsonRes.jsonText : jsonToCsvRes!.csvText,
                            'tabular-out'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>{copiedKey === 'tabular-out' ? t('تم النسخ', 'Copied') : t('نسخ', 'Copy')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (csvToJsonRes) {
                            downloadTextBlob(
                              csvToJsonRes.jsonText,
                              'application/json;charset=utf-8',
                              `${tabularFileName}.json`
                            );
                          } else if (jsonToCsvRes) {
                            downloadTextBlob(
                              jsonToCsvRes.csvText,
                              'text/csv;charset=utf-8',
                              `${tabularFileName}.csv`
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-500"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{csvToJsonRes ? t('تنزيل .json', 'Download .json') : t('تنزيل .csv', 'Download .csv')}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
              <textarea
                dir="ltr"
                readOnly
                value={csvToJsonRes ? csvToJsonRes.jsonText : jsonToCsvRes ? jsonToCsvRes.csvText : ''}
                rows={12}
                placeholder={t('اضغط «تنفيذ التحويل الآن» لمعاينة النتيجة...', 'Click Convert Data Now to preview output...')}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)]"
              />
              {(csvToJsonRes || jsonToCsvRes) && (
                <WorkflowHandoffBar
                  kind="data"
                  sourceLabel={tabularFileName}
                  className="mt-2.5"
                  getFiles={() => {
                    if (csvToJsonRes) {
                      return [
                        textToDataFile(
                          csvToJsonRes.jsonText,
                          `${tabularFileName}.json`,
                          'application/json;charset=utf-8'
                        ),
                      ];
                    }
                    if (jsonToCsvRes) {
                      return [
                        textToDataFile(
                          jsonToCsvRes.csvText,
                          `${tabularFileName}.csv`,
                          'text/csv;charset=utf-8'
                        ),
                      ];
                    }
                    return [];
                  }}
                />
              )}
            </div>
          </div>

          {/* Interactive Tabular Preview before Download */}
          {previewTableHeaders.length > 0 && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {t('معاينة الأعمدة والصفوف قبل التنزيل', 'Pre-Download Schema & Table Preview')}
                </h3>
                <div className="flex items-center gap-3 font-mono-tabular text-xs text-[var(--text-secondary)]">
                  <span>{t(`الأعمدة: ${previewTableHeaders.length}`, `Columns: ${previewTableHeaders.length}`)}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t(
                      `الصفوف: ${csvToJsonRes ? csvToJsonRes.rowCount : jsonToCsvRes?.rowCount ?? 0}`,
                      `Rows: ${csvToJsonRes ? csvToJsonRes.rowCount : jsonToCsvRes?.rowCount ?? 0}`
                    )}
                  </span>
                  {csvToJsonRes && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{t(`الفاصل: "${csvToJsonRes.delimiter === '\t' ? '\\t' : csvToJsonRes.delimiter}"`, `Delimiter: "${csvToJsonRes.delimiter === '\t' ? '\\t' : csvToJsonRes.delimiter}"`)}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                      {previewTableHeaders.map((h, i) => (
                        <th key={i} dir="auto" className="px-3 py-2 text-start font-bold text-[var(--text-primary)]">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewTableRows.map((row, rIdx) => (
                      <tr key={rIdx} className="border-b border-[var(--border-subtle)]/60 hover:bg-[var(--bg-elevated)]/40">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} dir="auto" className="max-w-[240px] truncate px-3 py-2 font-mono-tabular text-[var(--text-secondary)]">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: TXT & MARKDOWN <-> HTML / PDF                                  */}
      {/* ===================================================================== */}
      {mode === 'txt-markdown' && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDocSourceKind('markdown');
                  setPdfBundle(null);
                }}
                className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  docSourceKind === 'markdown'
                    ? 'bg-[var(--purple-panel)] text-[var(--accent-text)] border border-[var(--btn-primary)]'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                }`}
              >
                {t('Markdown (.md) ← HTML وPDF', 'Markdown (.md) → HTML / PDF')}
              </button>

              <button
                type="button"
                onClick={() => {
                  setDocSourceKind('txt');
                  if (docTextInput === samples.markdownSample) setDocTextInput(samples.txtSample);
                  setPdfBundle(null);
                }}
                className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  docSourceKind === 'txt'
                    ? 'bg-[var(--purple-panel)] text-[var(--accent-text)] border border-[var(--btn-primary)]'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                }`}
              >
                {t('نص عادي (.txt) ← HTML وPDF', 'Plain TXT → HTML / PDF')}
              </button>

              <button
                type="button"
                onClick={() => {
                  setDocSourceKind('html-to-md');
                  if (mdHtmlRes) setDocTextInput(mdHtmlRes.sanitizedHtmlFragment);
                  setPdfBundle(null);
                }}
                className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  docSourceKind === 'html-to-md'
                    ? 'bg-[var(--purple-panel)] text-[var(--accent-text)] border border-[var(--btn-primary)]'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                }`}
              >
                {t('HTML ← Markdown', 'HTML → Markdown')}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={mdFileRef}
                type="file"
                accept=".md,.markdown,.txt,.html,.htm"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUploadDoc(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => mdFileRef.current?.click()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Upload className="h-4 w-4" />
                <span>{t('رفع ملف MD / TXT / HTML', 'Upload MD / TXT / HTML')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDocSourceKind('markdown');
                  setDocTextInput(samples.markdownSample);
                  setDocFileStem('stage-f1-markdown-report');
                  setDocEncodingInfo(null);
                  setPdfBundle(null);
                }}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-text)] hover:bg-[var(--bg-elevated)]"
              >
                <Sparkles className="h-4 w-4" />
                <span>{t('تحميل نموذج Markdown عربي', 'Load Arabic Markdown Sample')}</span>
              </button>
            </div>
          </div>

          {/* Formatting & Export Options */}
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 md:grid-cols-4">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-secondary)] md:col-span-2">
              <span>{t('عنوان المستند المصدّر', 'Export Document Title')}</span>
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              <span>{t('اتجاه النص', 'Text Direction')}</span>
              <select
                value={docDirection}
                onChange={(e) => setDocDirection(e.target.value as 'auto' | 'rtl' | 'ltr')}
                className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
              >
                <option value="auto">{t('تلقائي (عربي RTL / إنجليزي LTR)', 'Auto Detect RTL/LTR')}</option>
                <option value="rtl">{t('من اليمين لليسار (RTL)', 'Force RTL')}</option>
                <option value="ltr">{t('من اليسار لليمين (LTR)', 'Force LTR')}</option>
              </select>
            </label>

            <div className="flex items-end">
              <button
                type="button"
                disabled={isRenderingPdf || !docTextInput.trim()}
                onClick={() => void handleRenderDocPdf()}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg brand-gradient px-4 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
              >
                <FileText className="h-4 w-4" />
                <span>{isRenderingPdf ? t('جاري التوليد...', 'Rendering...') : t('توليد PDF ومعاينته', 'Build PDF Preview')}</span>
              </button>
            </div>
          </div>

          {docEncodingInfo && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
              <span>
                {t('الترميز المكتشف للملف:', 'Detected File Encoding:')}{' '}
                <strong className="font-mono-tabular">{docEncodingInfo.encodingLabel}</strong>
                {docEncodingInfo.detectedScripts.length > 0 && (
                  <> · {t('اللغات/الخطوط:', 'Scripts:')} {docEncodingInfo.detectedScripts.join(', ')}</>
                )}
              </span>
              {docEncodingInfo.wasRepairedMojibake && (
                <span className="font-bold">
                  {t('تم إصلاح تداخل الأحرف تلقائيًا', 'Auto-repaired mojibake')}
                </span>
              )}
            </div>
          )}

          {/* Alerts for stripped XSS tags */}
          {(mdHtmlRes?.alerts.length || (htmlToMdOutput && htmlToMdOutput.stripped > 0)) ? (
            <div className="space-y-2">
              {mdHtmlRes?.alerts.map((al, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200"
                >
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{lang === 'ar' ? al.messageAr : al.messageEn}</span>
                </div>
              ))}
              {htmlToMdOutput && htmlToMdOutput.stripped > 0 && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {t(
                      `تمت إزالة ${htmlToMdOutput.stripped} وسمًا/حدثًا غير آمن أثناء تحويل HTML إلى Markdown.`,
                      `Sanitized ${htmlToMdOutput.stripped} unsafe HTML constructs during HTML to Markdown conversion.`
                    )}
                  </span>
                </div>
              )}
            </div>
          ) : null}

          {/* Editor + Live Preview Split */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-[var(--text-secondary)]">
                <span>
                  {docSourceKind === 'markdown'
                    ? t('محرر Markdown', 'Markdown Source')
                    : docSourceKind === 'txt'
                    ? t('محرر النص العادي TXT', 'Plain Text Source')
                    : t('مصدر HTML المراد تحويله', 'HTML Source Input')}
                </span>
                <span className="font-mono-tabular">
                  {mdHtmlRes
                    ? t(
                        `عناوين: ${mdHtmlRes.headingCount} · جداول: ${mdHtmlRes.tableCount} · أكواد: ${mdHtmlRes.codeBlockCount}`,
                        `Headings: ${mdHtmlRes.headingCount} · Tables: ${mdHtmlRes.tableCount} · Code: ${mdHtmlRes.codeBlockCount}`
                      )
                    : null}
                </span>
              </div>
              <textarea
                dir="auto"
                value={docTextInput}
                onChange={(e) => {
                  setDocTextInput(e.target.value);
                  setDocEncodingInfo(null);
                  setPdfBundle(null);
                }}
                rows={14}
                spellCheck={false}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[var(--text-secondary)]">
                <span>
                  {docSourceKind === 'html-to-md'
                    ? t('مخرج Markdown النظيف', 'Generated Markdown Output')
                    : t('معاينة HTML الآمنة (Sandbox)', 'Sanitized HTML Preview')}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  {mdHtmlRes && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleCopy(mdHtmlRes.fullHtmlDocument, 'html-copy')}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>{copiedKey === 'html-copy' ? t('تم النسخ', 'Copied') : t('نسخ HTML', 'Copy HTML')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          downloadTextBlob(
                            mdHtmlRes.fullHtmlDocument,
                            'text/html;charset=utf-8',
                            `${docFileStem}.html`
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-500"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{t('تنزيل .html', 'Download .html')}</span>
                      </button>
                    </>
                  )}

                  {htmlToMdOutput && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleCopy(htmlToMdOutput.markdown, 'md-copy')}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>{copiedKey === 'md-copy' ? t('تم النسخ', 'Copied') : t('نسخ', 'Copy')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          downloadTextBlob(
                            htmlToMdOutput.markdown,
                            'text/markdown;charset=utf-8',
                            `${docFileStem}.md`
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-500"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{t('تنزيل .md', 'Download .md')}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {docSourceKind === 'html-to-md' ? (
                <textarea
                  readOnly
                  value={htmlToMdOutput?.markdown ?? ''}
                  rows={14}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)]"
                />
              ) : (
                <iframe
                  title={t('معاينة HTML المعزولة', 'Sandboxed HTML Preview')}
                  sandbox=""
                  srcDoc={mdHtmlRes?.fullHtmlDocument ?? ''}
                  className="h-[310px] w-full rounded-xl border border-[var(--border-subtle)] bg-white"
                />
              )}
            </div>
          </div>

          {/* Paginated PDF Output Thumbnails + Download */}
          {pdfBundle && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('تم تجهيز ملف PDF بنجاح', 'PDF Document Ready')}
                  </h3>
                  <p className="mt-0.5 font-mono-tabular text-xs text-[var(--text-secondary)]">
                    {pdfBundle.pdfFileName} · {t(`${pdfBundle.pdfBundle.pageCount} صفحات`, `${pdfBundle.pdfBundle.pageCount} pages`)} ·{' '}
                    {formatBytes(pdfBundle.pdfBundle.pdfBytes.byteLength)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    downloadBytesBlob(pdfBundle.pdfBundle.pdfBytes, 'application/pdf', pdfBundle.pdfFileName)
                  }
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-500"
                >
                  <Download className="h-4 w-4" />
                  <span>{t('تنزيل ملف PDF', 'Download PDF')}</span>
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {pdfBundle.pdfBundle.previewPageDataUrls.map((url, idx) => (
                  <div
                    key={idx}
                    className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-white"
                  >
                    <img
                      src={url}
                      alt={t(`معاينة صفحة ${idx + 1}`, `Page ${idx + 1} preview`)}
                      className="w-full object-contain"
                    />
                    <div className="border-t border-neutral-200 bg-neutral-50 px-2 py-1 text-center font-mono-tabular text-[11px] text-neutral-700">
                      {t(`صفحة ${idx + 1}`, `Page ${idx + 1}`)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: FILE METADATA & BINARY SIGNATURE INSPECTOR                     */}
      {/* ===================================================================== */}
      {mode === 'metadata' && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] p-8 text-center">
            <FileScan className="h-10 w-10 text-[var(--accent-text)]" />
            <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
              {t('فحص البصمة الثنائية والبيانات الوصفية لأي ملف', 'Inspect True Magic Bytes & Embedded Metadata')}
            </h2>
            <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-[var(--text-secondary)]">
              {t(
                'يتحقق المحرك محليًا من التوقيع الثنائي الحقيقي (PDF / DOCX / XLSX / PPTX / ODT / ZIP / PNG / JPEG / JSON / UTF-8) ويكشف تعارض الامتداد وبصمة SHA-256 دون إرسال الملف خارج جهازك.',
                'Verifies authentic binary headers, detects spoofed extensions, computes local SHA-256, and parses PDF, OOXML, ODF, ZIP, Image, and UTF text metadata completely offline.'
              )}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <input
                ref={metaFileRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleInspectFile(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                disabled={isInspectingMeta}
                onClick={() => metaFileRef.current?.click()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg brand-gradient px-5 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                <span>{isInspectingMeta ? t('جاري الفحص...', 'Inspecting...') : t('اختر ملفًا للفحص (حتى 50 MB)', 'Choose File to Inspect (max 50 MB)')}</span>
              </button>

              <button
                type="button"
                disabled={isInspectingMeta}
                onClick={() => void handleLoadSampleDocxForMeta()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--accent-text)] hover:bg-[var(--bg-elevated)]"
              >
                <Sparkles className="h-4 w-4" />
                <span>{t('فحص ملف DOCX تجريبي', 'Inspect Sample DOCX')}</span>
              </button>
            </div>
          </div>

          {metaReport && (
            <div className="space-y-5">
              {/* Signature Verification Summary */}
              <div
                className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 ${
                  metaReport.extensionMatchesSignature
                    ? 'border-emerald-500/40 bg-emerald-500/10'
                    : 'border-amber-500/40 bg-amber-500/10'
                }`}
              >
                <div className="flex items-start gap-3">
                  {metaReport.extensionMatchesSignature ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
                  )}
                  <div>
                    <div className="text-sm font-bold text-[var(--text-primary)]">
                      {metaReport.extensionMatchesSignature
                        ? t('البصمة الثنائية متطابقة مع امتداد الملف', 'Binary Signature Matches Extension')
                        : t('تنبيه: الامتداد لا يطابق البصمة الثنائية!', 'Warning: Extension Mismatches Binary Signature')}
                    </div>
                    <p className="mt-1 font-mono-tabular text-xs text-[var(--text-secondary)]">
                      {metaReport.fileName} · {t(metaReport.detectedFormatLabelAr, metaReport.detectedFormatLabelEn)} ({metaReport.detectedMime})
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextBlob(
                        JSON.stringify(metaReport, null, 2),
                        'application/json;charset=utf-8',
                        `${metaReport.fileName}-metadata.json`
                      )
                    }
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--btn-primary)] px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    <FileJson2 className="h-3.5 w-3.5" />
                    <span>{t('تصدير التقرير JSON', 'Export JSON')}</span>
                  </button>
                </div>
              </div>

              {/* Warnings */}
              {metaReport.warnings.map((w, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200"
                >
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{lang === 'ar' ? w.messageAr : w.messageEn}</span>
                </div>
              ))}

              {/* Core Fingerprint Table */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
                  <span className="text-xs text-[var(--text-secondary)]">{t('الحجم الفعلي', 'Exact Size')}</span>
                  <p className="mt-1 font-mono-tabular text-sm font-bold text-[var(--text-primary)]">
                    {formatBytes(metaReport.byteLength)} ({metaReport.byteLength.toLocaleString('en-US')} B)
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
                  <span className="text-xs text-[var(--text-secondary)]">{t('الترميز وBOM', 'Encoding & BOM')}</span>
                  <p className="mt-1 font-mono-tabular text-sm font-bold text-[var(--text-primary)]">
                    {metaReport.encodingLabel} {metaReport.hasBom ? '· BOM Present' : ''}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
                  <span className="text-xs text-[var(--text-secondary)]">{t('أول 16 بايت (Magic Bytes)', 'Header Magic Bytes (Hex)')}</span>
                  <p dir="ltr" className="mt-1 truncate font-mono text-xs font-bold text-[var(--text-primary)]">
                    {metaReport.magicBytesHex || '(empty)'}
                  </p>
                </div>
              </div>

              {metaReport.sha256Hex && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <span className="text-xs text-[var(--text-secondary)]">SHA-256</span>
                    <p dir="ltr" className="truncate font-mono text-xs font-semibold text-[var(--text-primary)]">
                      {metaReport.sha256Hex}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy(metaReport.sha256Hex!, 'sha256')}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{copiedKey === 'sha256' ? t('تم النسخ', 'Copied') : t('نسخ SHA-256', 'Copy Hash')}</span>
                  </button>
                </div>
              )}

              {/* Extracted Container / Format Properties */}
              {metaReport.properties.length > 0 && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                  <h3 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
                    {t('الخصائص المستخرجة من بنية الملف', 'Extracted Structural & Document Properties')}
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-xs">
                      <tbody>
                        {metaReport.properties.map((prop) => (
                          <tr key={prop.key} className="border-b border-[var(--border-subtle)]/70">
                            <th className="w-48 px-3 py-2 text-start font-semibold text-[var(--text-secondary)]">
                              {lang === 'ar' ? prop.labelAr : prop.labelEn}
                            </th>
                            <td className="px-3 py-2 font-mono-tabular text-[var(--text-primary)]">{prop.value}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ZIP / OOXML Internal Entry Tree Preview */}
              {metaReport.zipEntriesPreview && metaReport.zipEntriesPreview.length > 0 && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                  <h3 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
                    {t(
                      `محتويات الحاوية المضغوطة (أول ${metaReport.zipEntriesPreview.length} عنصرًا)`,
                      `Container Entries Preview (first ${metaReport.zipEntriesPreview.length})`
                    )}
                  </h3>
                  <div className="max-h-60 overflow-y-auto overflow-x-auto">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                          <th className="px-3 py-1.5 text-start">{t('المسار الداخلي', 'Internal Path')}</th>
                          <th className="px-3 py-1.5 text-start">{t('الحالة', 'Safety')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {metaReport.zipEntriesPreview.map((entry, idx) => (
                          <tr key={idx} className="border-b border-[var(--border-subtle)]/50">
                            <td dir="ltr" className="px-3 py-1.5 font-mono text-[var(--text-primary)]">
                              {entry.name}
                            </td>
                            <td className="px-3 py-1.5">
                              {entry.hasUnsafePath ? (
                                <span className="font-bold text-red-500">{t('مسار خطر (..)', 'Unsafe (..)')}</span>
                              ) : (
                                <span className="text-emerald-500">{t('سليم', 'Clean')}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
