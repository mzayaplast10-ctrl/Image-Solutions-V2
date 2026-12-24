import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PSM, createWorker } from 'tesseract.js';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Check,
  Cloud,
  Copy,
  Download,
  FileText,
  Globe,
  KeyRound,
  ListFilter,
  Loader2,
  RefreshCw,
  ScanText,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  OCR_CORE_PATH,
  OCR_LANGUAGES,
  OCR_LOCAL_LANG_PATH,
  OCR_QUICK_PRESETS,
  OCR_STANDARD_TESSDATA_PATH,
  OCR_WORKER_PATH,
  buildOcrLangList,
  filterOcrLanguages,
  formatOcrLangLabel,
  isLocalOnlyOcrLangs,
  readCachedOcrLanguageCodes,
  type OcrLanguageCode,
} from '../../lib/ocrLanguages.ts';
import {
  detectExtractedTextDirection,
  postProcessOcrResult,
  prepareBlobForVisionOcr,
  preprocessOcrBlob,
  type OcrPreprocessStats,
} from '../../lib/ocrProcessing.ts';
import {
  TEXT_HANDOFF_KEY,
  extractStructuredData,
  formatExtractedCsv,
  generatePlaceholderText,
  transformEncodedText,
  type ExtractorKind,
  type PlaceholderLang,
  type PlaceholderUnit,
  type TextCodecDirection,
  type TextCodecKind,
} from '../../lib/textStage2Engine.ts';
import { UploadSourceMenu } from '../upload/UploadSourceMenu.tsx';

export type TextStage2Mode = 'ocr' | 'lorem' | 'codec' | 'extractor';

interface TextStage2WorkbenchProps {
  mode: TextStage2Mode;
}

const SAMPLE_EXTRACT_TEXT = `Contact our team at support@example.com or SALES@example.com for details.
Visit https://example.com/docs and https://example.com/docs or www.demo-site.org/guide.
Call us at +966 50 123 4567, +1 (415) 555-0199, or 00971 50 987 6543 (duplicate: +966 50 123 4567).
Follow tags: #تصميم_ويب #حلول_النصوص #TextTools #OCR #تصميم_ويب`;

const SAMPLE_CODEC_TEXT = 'مرحباً بك في حلول النصوص! <a href="https://example.com?q=test">Open</a>';

function downloadTextFile(content: string, filename: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function TextStage2Workbench({ mode }: TextStage2WorkbenchProps) {
  const { t } = useApp();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = useCallback((value: string, key: string) => {
    if (!value) return;
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
  }, []);

  if (mode === 'ocr') {
    return <OcrImageToTextView copiedKey={copiedKey} onCopy={copyText} t={t} />;
  }
  if (mode === 'lorem') {
    return <LoremGeneratorView copiedKey={copiedKey} onCopy={copyText} t={t} />;
  }
  if (mode === 'codec') {
    return <TextCodecView copiedKey={copiedKey} onCopy={copyText} t={t} />;
  }
  return <DataExtractorView copiedKey={copiedKey} onCopy={copyText} t={t} />;
}

interface SharedProps {
  copiedKey: string | null;
  onCopy: (value: string, key: string) => void;
  t: (ar: string, en: string) => string;
}

/* ---------- 1. Image to Text OCR (12 Languages, Tesseract.js + IndexedDB cache) ---------- */

type OcrEngineMode = 'local' | 'ai-vision';

function OcrImageToTextView({ copiedKey, onCopy, t }: SharedProps) {
  const { lang } = useApp();
  const isAr = lang === 'ar';
  const navigate = useNavigate();
  const previewUrlRef = useRef<string | null>(null);
  const lastBlobRef = useRef<{ blob: Blob; name: string } | null>(null);

  const [ocrEngine, setOcrEngine] = useState<OcrEngineMode>('local');
  const [lastUsedEngine, setLastUsedEngine] = useState<OcrEngineMode | null>(null);
  const [primaryLang, setPrimaryLang] = useState<OcrLanguageCode>('ara');
  const [secondaryLang, setSecondaryLang] = useState<OcrLanguageCode | null>('eng');
  const [langSearch, setLangSearch] = useState('');
  const [cachedCodes, setCachedCodes] = useState<Set<OcrLanguageCode>>(() => new Set());

  const [smartPreprocess, setSmartPreprocess] = useState(true);
  const [showProcessedPreview, setShowProcessedPreview] = useState(false);
  const [processedPreviewUrl, setProcessedPreviewUrl] = useState<string | null>(null);
  const [preprocessStats, setPreprocessStats] = useState<OcrPreprocessStats | null>(null);
  const [cleanupCount, setCleanupCount] = useState<number>(0);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);

  const [isRunning, setIsRunning] = useState(false);
  const [isFirstTimeDownload, setIsFirstTimeDownload] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [confidence, setConfidence] = useState<number | null>(null);
  const [extractedText, setExtractedText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedLangs = useMemo(
    () => buildOcrLangList(primaryLang, secondaryLang),
    [primaryLang, secondaryLang]
  );

  const filteredLanguages = useMemo(() => filterOcrLanguages(langSearch), [langSearch]);
  const outputDir = useMemo(
    () => detectExtractedTextDirection(extractedText, primaryLang),
    [extractedText, primaryLang]
  );
  const allSelectedLocal = useMemo(() => isLocalOnlyOcrLangs(selectedLangs), [selectedLangs]);
  const missingCdnLangs = useMemo(
    () => selectedLangs.filter((code) => !isLocalOnlyOcrLangs([code]) && !cachedCodes.has(code)),
    [selectedLangs, cachedCodes]
  );
  const selectedLabel = useMemo(() => formatOcrLangLabel(selectedLangs, isAr), [selectedLangs, isAr]);

  const refreshCachedLanguages = useCallback(async () => {
    const found = await readCachedOcrLanguageCodes();
    setCachedCodes(found);
  }, []);

  useEffect(() => {
    void refreshCachedLanguages();
  }, [refreshCachedLanguages]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const runWorkerAttempt = useCallback(
    async (
      blob: Blob,
      langs: OcrLanguageCode[],
      langPathOverride: string | undefined,
      showingFirstDownloadNotice: boolean
    ) => {
      let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
      try {
        worker = await createWorker(langs, 1, {
          workerPath: OCR_WORKER_PATH,
          corePath: OCR_CORE_PATH,
          ...(langPathOverride ? { langPath: langPathOverride } : {}),
          gzip: true,
          cacheMethod: 'write',
          logger: (msg) => {
            const pct = Math.round((msg.progress ?? 0) * 100);
            if (msg.status === 'loading tesseract core') {
              setProgressPct(Math.max(8, Math.min(25, pct)));
              setProgressLabel(t('جاري تحميل نواة المحرك محلياً...', 'Loading OCR core locally...'));
            } else if (msg.status === 'loading language traineddata') {
              setProgressPct(Math.max(25, Math.min(58, 25 + Math.round(pct * 0.33))));
              setProgressLabel(
                showingFirstDownloadNotice
                  ? t(
                      'جاري تحميل حزمة اللغة لأول مرة، سيتم حفظها في متصفحك لتعمل فورياً مستقبلاً...',
                      'Downloading language pack for the first time — it will be saved in your browser for instant future use...'
                    )
                  : t(
                      'جاري تجهيز بيانات اللغة من الذاكرة المحلية...',
                      'Loading language pack from local browser cache...'
                    )
              );
            } else if (msg.status === 'initializing api') {
              setProgressPct(62);
              setProgressLabel(t('جاري إعداد التحليل البصري...', 'Preparing text recognition...'));
            } else if (msg.status === 'recognizing text') {
              setProgressPct(Math.max(62, Math.min(99, 62 + Math.round(pct * 0.37))));
              setProgressLabel(t(`جاري استخراج النص من الصورة... ${pct}%`, `Recognizing text... ${pct}%`));
            }
          },
        });
        await worker.setParameters({
          tessedit_pageseg_mode: PSM.AUTO,
        });
        const result = await worker.recognize(blob, {}, { text: true, blocks: true });
        const cleaned = postProcessOcrResult(result.data.text || '', result.data.blocks);
        return {
          text: cleaned.text,
          removedNoiseCount: cleaned.removedLowConfidenceWords + cleaned.removedNoiseLines,
          confidence: typeof result.data.confidence === 'number' ? Math.round(result.data.confidence) : null,
        };
      } finally {
        if (worker) {
          await worker.terminate().catch(() => {});
        }
      }
    },
    [t]
  );

  const runOcrOnBlob = useCallback(
    async (
      blob: Blob,
      name: string,
      langsToUse: OcrLanguageCode[],
      usePreprocess = smartPreprocess,
      engineOverride: OcrEngineMode = ocrEngine
    ) => {
      setErrorMsg(null);
      setIsRunning(true);
      setConfidence(null);
      setCleanupCount(0);
      setProgressPct(6);
      setProcessedPreviewUrl(null);
      setPreprocessStats(null);
      setShowProcessedPreview(false);
      setIsFirstTimeDownload(false);
      lastBlobRef.current = { blob, name };

      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(blob);
      previewUrlRef.current = nextUrl;
      setPreviewUrl(nextUrl);
      setFileName(name);

      // AI Vision OCR cloud branch (preserves full color, layouts, tables & ignores ornaments)
      if (engineOverride === 'ai-vision') {
        try {
          setProgressPct(20);
          setProgressLabel(
            t(
              'جاري تجهيز الصورة بالألوان الكاملة لوضع الذكاء الاصطناعي الفائق...',
              'Preparing full-color image for AI Vision OCR...'
            )
          );
          const imageDataUrl = await prepareBlobForVisionOcr(blob);
          setProgressPct(52);
          setProgressLabel(
            t(
              'جاري تحليل الصورة سحابياً عبر Gemini Vision وتجاهل الزخارف والإطارات...',
              'Analyzing image via Gemini Vision cloud OCR and ignoring decorative borders...'
            )
          );

          const resp = await fetch('/api/ocr/vision', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageDataUrl,
              languages: langsToUse,
            }),
          });
          const data = (await resp.json().catch(() => ({}))) as { text?: string; error?: string };
          if (!resp.ok) {
            throw new Error(
              data.error ||
                t(
                  'تعذر استخراج النص عبر الذكاء الاصطناعي. يمكنك المحاولة مجدداً أو التبديل إلى الوضع المحلي السريع.',
                  'AI Vision OCR failed. Please retry or switch to Fast Local OCR.'
                )
            );
          }

          setExtractedText((data.text || '').trim());
          setLastUsedEngine('ai-vision');
          setConfidence(null);
          setProgressPct(100);
          setProgressLabel(
            t(
              'تم استخراج النص بنجاح عبر الذكاء الاصطناعي الفائق (AI Vision)!',
              'Text extracted with AI Vision OCR!'
            )
          );
        } catch (err) {
          setProgressPct(0);
          setErrorMsg(
            err instanceof Error
              ? err.message
              : t(
                  'حدث خطأ في الاتصال بخدمة الذكاء الاصطناعي. جرّب الوضع المحلي السريع.',
                  'Network error contacting AI Vision OCR. Try Fast Local OCR.'
                )
          );
        } finally {
          setIsRunning(false);
        }
        return;
      }

      // Local Tesseract.js branch (clean soft grayscale + mild contrast + PSM.AUTO + standard tessdata)
      let recognitionBlob: Blob = blob;
      if (usePreprocess) {
        setProgressLabel(
          t(
            'جاري تحسين الصورة محلياً (تدرج رمادي ناعم وتباين خفيف)...',
            'Applying clean soft grayscale & mild contrast enhancement...'
          )
        );
        try {
          const pre = await preprocessOcrBlob(blob);
          recognitionBlob = pre.blob;
          setProcessedPreviewUrl(pre.previewDataUrl);
          setPreprocessStats(pre.stats);
          setShowProcessedPreview(true);
        } catch {
          recognitionBlob = blob;
        }
      }

      const currentCached = await readCachedOcrLanguageCodes(langsToUse);
      const localOnly = isLocalOnlyOcrLangs(langsToUse);
      const needsFirstTimeDownload = !localOnly && langsToUse.some((code) => !currentCached.has(code));
      setIsFirstTimeDownload(needsFirstTimeDownload);

      setProgressPct(10);
      setProgressLabel(
        needsFirstTimeDownload
          ? t(
              'جاري تحميل حزمة اللغة القياسية لأول مرة، سيتم حفظها في متصفحك لتعمل فورياً مستقبلاً...',
              'Downloading standard tessdata pack for the first time — it will be saved in your browser for instant future use...'
            )
          : t('جاري تهيئة محرك التعرف الضوئي وتجهيز اللغة...', 'Initializing local OCR engine & language data...')
      );

      try {
        let outcome: { text: string; removedNoiseCount: number; confidence: number | null };

        if (localOnly) {
          outcome = await runWorkerAttempt(recognitionBlob, langsToUse, OCR_LOCAL_LANG_PATH, false);
        } else {
          try {
            // Prefer standard full tessdata models (tessdata.projectnaptha.com/4.0.0) for higher accuracy
            outcome = await runWorkerAttempt(
              recognitionBlob,
              langsToUse,
              OCR_STANDARD_TESSDATA_PATH,
              needsFirstTimeDownload
            );
          } catch {
            setProgressLabel(
              t(
                'جاري المحاولة عبر خادم بديل موثوق (jsDelivr) لتحميل حزمة اللغة...',
                'Trying backup trusted CDN (jsDelivr) for the language pack...'
              )
            );
            outcome = await runWorkerAttempt(recognitionBlob, langsToUse, undefined, needsFirstTimeDownload);
          }
        }

        setExtractedText(outcome.text);
        setLastUsedEngine('local');
        setCleanupCount(outcome.removedNoiseCount);
        setConfidence(outcome.confidence);
        setProgressPct(100);
        setProgressLabel(t('تم استخراج النص وتنظيفه بنجاح محلياً!', 'Text extracted & cleaned locally!'));
        setIsFirstTimeDownload(false);
        await refreshCachedLanguages();
      } catch (err) {
        setIsFirstTimeDownload(false);
        setProgressPct(0);
        const detail = err instanceof Error ? err.message : '';
        const isNetworkIssue =
          /fetch|network|failed|load|cors|timeout|abort|404|502|503|offline/i.test(detail) || !localOnly;
        setErrorMsg(
          isNetworkIssue && !localOnly
            ? t(
                'تعذر تحميل حزمة اللغة المطلوبة بسبب خطأ في الاتصال بالشبكة أو حظر مؤقت. تحقق من اتصالك وأعد المحاولة، أو استخدم العربية/الإنجليزية المدمجتين محلياً بدون إنترنت.',
                'Could not download the selected language pack due to a network error. Please check your connection and retry, or switch to bundled offline Arabic/English.'
              )
            : detail ||
                t(
                  'تعذر استخراج النص من الصورة. جرّب صورة أوضح أو أعد المحاولة.',
                  'Failed to extract text from image. Try a clearer image or retry.'
                )
        );
      } finally {
        setIsRunning(false);
      }
    },
    [ocrEngine, refreshCachedLanguages, runWorkerAttempt, smartPreprocess, t]
  );

  const handleFilesSelected = useCallback(
    (files: File[]) => {
      const file = files[0];
      if (!file) return;
      void runOcrOnBlob(file, file.name, selectedLangs);
    },
    [selectedLangs, runOcrOnBlob]
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void runOcrOnBlob(file, `clipboard-ocr.${file.type.split('/')[1] || 'png'}`, selectedLangs);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [selectedLangs, runOcrOnBlob]);

  const loadSampleOcrImage = useCallback(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.font = 'bold 46px "IBM Plex Sans Arabic", Arial, sans-serif';
    ctx.fillText('Text Solutions OCR Test 2026', canvas.width / 2, 130);
    ctx.font = '34px "IBM Plex Sans Arabic", Arial, sans-serif';
    ctx.fillText('Local browser text extraction — 12 languages.', canvas.width / 2, 210);
    ctx.font = 'bold 40px "IBM Plex Sans Arabic", Arial, sans-serif';
    ctx.fillText('استخراج النص من الصور محليا بسرعة', canvas.width / 2, 290);

    canvas.toBlob((blob) => {
      if (blob) {
        void runOcrOnBlob(blob, 'sample-ocr.png', selectedLangs);
      }
    }, 'image/png');
  }, [selectedLangs, runOcrOnBlob]);

  const handleRetryLast = useCallback(() => {
    if (!lastBlobRef.current || isRunning) return;
    void runOcrOnBlob(lastBlobRef.current.blob, lastBlobRef.current.name, selectedLangs);
  }, [isRunning, runOcrOnBlob, selectedLangs]);

  const sendToCleaner = useCallback(() => {
    if (!extractedText.trim()) return;
    try {
      sessionStorage.setItem(TEXT_HANDOFF_KEY, extractedText);
    } catch {
      // Ignore storage error
    }
    navigate('/text-cleaner-formatter');
  }, [extractedText, navigate]);

  const getLangStatusBadgeText = (code: OcrLanguageCode) => {
    if (isLocalOnlyOcrLangs([code])) return t('مدمج', 'Built-in');
    if (cachedCodes.has(code)) return t('محفوظ', 'Cached');
    return t('تحميل أول مرة', '1st load');
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
            <ScanText className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
            {t('استخراج النص من الصور (OCR) — يدعم 12 لغة عالمية', 'Image to Text OCR — 12 Global Languages')}
          </h2>
          <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
            {ocrEngine === 'ai-vision'
              ? t(
                  'يعمل بوضع الذكاء الاصطناعي الفائق (Gemini Vision) عبر معالجة سحابية ذكية لاستخراج النصوص من تصاميم السوشيال ميديا، الخلفيات الملونة، والجداول بدقة عالية وتجاهل الزخارف.',
                  'Uses cloud-based Gemini Vision AI OCR to transcribe social media designs, colored backgrounds, and tables accurately while ignoring decorations.'
                )
              : t(
                  'يعمل بمحرك Tesseract.js محلياً داخل متصفحك بدون رفع صورك لأي خادم. العربية والإنجليزية مدمجتان للعمل الفوري دون إنترنت، وتُحفظ بقية اللغات القياسية في IndexedDB بعد أول تحميل.',
                  'Runs Tesseract.js locally in your browser with zero image uploads. Arabic & English are bundled offline; standard tessdata packs cache in IndexedDB after their first load.'
                )}
          </p>
        </div>

        {/* Engine Mode Switcher: Fast Local vs AI Vision OCR */}
        <div className="mx-auto mt-5 grid max-w-3xl grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setOcrEngine('local')}
            className={`flex items-start gap-3 rounded-xl border p-3.5 text-start transition-colors ${
              ocrEngine === 'local'
                ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/50'
                : 'border-[var(--border-subtle)] bg-[var(--bg-page)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                ocrEngine === 'local' ? 'brand-gradient text-white' : 'bg-[var(--bg-surface)] text-[var(--accent-text)]'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[var(--text-primary)]">
                {t('الوضع المحلي السريع (مجاني 100%)', 'Fast Local OCR (100% Free)')}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {t(
                  'يعمل داخل متصفحك دون رفع الصور — مناسب للمستندات والنصوص الواضحة.',
                  'Runs privately in your browser — best for documents and clear text.'
                )}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setOcrEngine('ai-vision')}
            className={`flex items-start gap-3 rounded-xl border p-3.5 text-start transition-colors ${
              ocrEngine === 'ai-vision'
                ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/50'
                : 'border-[var(--border-subtle)] bg-[var(--bg-page)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                ocrEngine === 'ai-vision' ? 'brand-gradient text-white' : 'bg-[var(--bg-surface)] text-[var(--accent-text)]'
              }`}
            >
              <Cloud className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[var(--text-primary)]">
                {t('وضع الذكاء الاصطناعي الفائق (AI OCR)', 'AI Vision OCR (High Accuracy)')}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {t(
                  'مخصص لتصاميم السوشيال ميديا، الخلفيات الملونة، الجداول، والنصوص المعقدة في 12 لغة.',
                  'Built for social designs, colored backgrounds, tables & complex text in 12 languages.'
                )}
              </p>
            </div>
          </button>
        </div>

        {ocrEngine === 'ai-vision' && (
          <div className="mx-auto mt-3 flex max-w-3xl items-center gap-2 rounded-xl border border-sky-500/35 bg-sky-500/10 px-3.5 py-2.5 text-xs font-medium text-sky-400">
            <Cloud className="h-4 w-4 shrink-0" />
            <span>
              {t(
                'ملاحظة: يستخدم هذا الوضع المعالجة السحابية الذكية عبر Gemini Vision لاستخراج النص بدقة عالية وتجاهل الزخارف والإطارات.',
                'Note: This mode uses smart cloud processing (Gemini Vision) to extract text accurately while ignoring decorations and frames.'
              )}
            </span>
          </div>
        )}

        {/* One-Click Dual/Single Presets */}
        <div className="mt-5 flex flex-wrap justify-center gap-1.5">
          {OCR_QUICK_PRESETS.map((preset) => {
            const active = primaryLang === preset.primary && secondaryLang === preset.secondary;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setPrimaryLang(preset.primary);
                  setSecondaryLang(preset.secondary);
                }}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-bold transition-colors ${
                  active
                    ? 'brand-gradient text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {t(preset.labelAr, preset.labelEn)}
              </button>
            );
          })}
        </div>

        {/* Smart 12-Language Picker (Primary + Optional Secondary + Search Filter) */}
        <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label htmlFor="ocr-lang-search" className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                <Search className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>{t('ابحث في اللغات الـ 12', 'Filter 12 Languages')}</span>
              </label>
              <input
                id="ocr-lang-search"
                type="search"
                value={langSearch}
                onChange={(e) => setLangSearch(e.target.value)}
                placeholder={t('مثال: فرنسي، fra، 日本語...', 'e.g. French, fra, chi_sim...')}
                className="min-h-[40px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:border-[var(--btn-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ocr-primary-lang" className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                <Globe className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>{t('اللغة الأساسية', 'Primary Language')}</span>
              </label>
              <select
                id="ocr-primary-lang"
                value={primaryLang}
                onChange={(e) => {
                  const next = e.target.value as OcrLanguageCode;
                  setPrimaryLang(next);
                  if (secondaryLang === next) setSecondaryLang(null);
                }}
                className="min-h-[40px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
              >
                {OCR_LANGUAGES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {isAr
                      ? `${item.nameAr} — ${item.nativeName} (${item.code}) [${getLangStatusBadgeText(item.code)}]`
                      : `${item.nameEn} — ${item.nativeName} (${item.code}) [${getLangStatusBadgeText(item.code)}]`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ocr-secondary-lang" className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                <ArrowLeftRight className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>{t('دمج لغة ثانية (اختياري)', 'Combine 2nd Language (Optional)')}</span>
              </label>
              <select
                id="ocr-secondary-lang"
                value={secondaryLang ?? ''}
                onChange={(e) => {
                  const val = e.target.value as OcrLanguageCode | '';
                  setSecondaryLang(val === '' ? null : val);
                }}
                className="min-h-[40px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
              >
                <option value="">{t('بدون لغة ثانية (لغة واحدة فقط)', 'Single language only')}</option>
                {OCR_LANGUAGES.filter((l) => l.code !== primaryLang).map((item) => (
                  <option key={item.code} value={item.code}>
                    {isAr
                      ? `${item.nameAr} — ${item.nativeName} (${item.code}) [${getLangStatusBadgeText(item.code)}]`
                      : `${item.nameEn} — ${item.nativeName} (${item.code}) [${getLangStatusBadgeText(item.code)}]`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Instant Search Matches */}
          {langSearch.trim().length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-3">
              {filteredLanguages.length > 0 ? (
                filteredLanguages.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => {
                      setPrimaryLang(item.code);
                      if (secondaryLang === item.code) setSecondaryLang(null);
                      setLangSearch('');
                    }}
                    className={`min-h-[30px] rounded-md px-2.5 text-xs font-bold transition-colors ${
                      primaryLang === item.code
                        ? 'brand-gradient text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    {isAr ? `${item.nameAr} (${item.code})` : `${item.nameEn} (${item.code})`}
                  </button>
                ))
              ) : (
                <span className="text-xs text-[var(--text-secondary)]">
                  {t('لا توجد لغة مطابقة للبحث.', 'No matching language found.')}
                </span>
              )}
            </div>
          )}

          {/* Active Language Selection Summary & Clean Preprocessing Toggle */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="font-bold text-[var(--text-primary)]">
                {t('الوضع النشط:', 'Active:')} <span className="text-[var(--accent-text)]">{selectedLabel}</span>
              </span>
              {ocrEngine === 'ai-vision' ? (
                <span className="font-semibold text-sky-400">
                  {t('معالجة سحابية ذكية — بدون تحميل حزم لغة', 'Smart cloud OCR — no language pack download')}
                </span>
              ) : (
                <span
                  className={`font-semibold ${
                    allSelectedLocal || missingCdnLangs.length === 0 ? 'text-emerald-500' : 'text-amber-500'
                  }`}
                >
                  {allSelectedLocal
                    ? t('مدمجة محلياً — تعمل فوراً بدون إنترنت', 'Bundled locally — works offline immediately')
                    : missingCdnLangs.length === 0
                    ? t('محفوظة في متصفحك (IndexedDB) — تعمل فوراً', 'Cached in IndexedDB — ready instantly')
                    : t(
                        'ستُحمّل حزمة اللغة القياسية لأول مرة ثم تُحفظ محلياً',
                        'First run downloads this standard tessdata pack once'
                      )}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {ocrEngine === 'local' && (
                <label className="inline-flex cursor-pointer items-center gap-2 font-bold text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={smartPreprocess}
                    onChange={(e) => setSmartPreprocess(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[var(--btn-primary)]"
                  />
                  <span>
                    {t('تحسين ناعم للصورة (تدرج رمادي وتباين خفيف)', 'Soft grayscale & mild contrast')}
                  </span>
                </label>
              )}
              {lastBlobRef.current && (
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={handleRetryLast}
                  className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
                >
                  <RefreshCw className="h-3 w-3 text-[var(--accent-text)]" />
                  <span>{t('إعادة التحليل', 'Re-scan')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFilesSelected(Array.from(e.dataTransfer.files || []));
        }}
        className={`rounded-2xl border-2 border-dashed p-7 text-center transition-colors ${
          isDragging
            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
        }`}
      >
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-page)] text-[var(--accent-text)]">
          <Upload className="h-5 w-5" />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
          <UploadSourceMenu
            size="lg"
            primaryLabelAr="اختر صورة لاستخراج النص"
            primaryLabelEn="Choose Image for OCR"
            onFilesSelected={handleFilesSelected}
            onError={(msg) => setErrorMsg(msg)}
          />
          <button
            type="button"
            disabled={isRunning}
            onClick={loadSampleOcrImage}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t('تجربة بصورة نموذجية', 'Try Sample Image')}</span>
          </button>
        </div>
        <p className="mt-2.5 text-xs text-[var(--text-secondary)]">
          {t(
            'يدعم JPG وPNG وWebP أو اسحب الصورة هنا أو اضغط Ctrl+V للصق لقطة شاشة مباشرة.',
            'Supports JPG, PNG, WebP—drag & drop or press Ctrl+V to paste a screenshot directly.'
          )}
        </p>
      </div>

      {/* Progress Bar & First-Time Language Notice */}
      {(isRunning || progressPct === 100) && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-2 text-[var(--text-primary)]">
              {isRunning ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent-text)]" />
              ) : (
                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
              )}
              <span>{progressLabel}</span>
            </span>
            <span className="font-mono-tabular text-[var(--accent-text)]">{progressPct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-page)]">
            <div
              className="h-full rounded-full brand-gradient transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {isRunning && isFirstTimeDownload && (
            <p className="text-xs font-medium text-amber-500">
              {t(
                'ملاحظة: يتم تحميل حزمة اللغة لأول مرة من خادم موثوق (jsDelivr / Project Naptha) وحفظها داخل متصفحك لتعمل بسرعة فورية في المرات القادمة.',
                'Note: Downloading this language pack for the first time from a trusted CDN (jsDelivr / Project Naptha) and saving it in IndexedDB for instant future scans.'
              )}
            </p>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-400">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          {lastBlobRef.current && (
            <button
              type="button"
              disabled={isRunning}
              onClick={handleRetryLast}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-rose-500/40 bg-[var(--bg-surface)] px-3 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t('إعادة المحاولة', 'Retry')}</span>
            </button>
          )}
        </div>
      )}

      {/* Preview & Extracted Text */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:sticky lg:top-[72px] lg:col-span-5 lg:self-start">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="truncate text-xs font-bold text-[var(--text-primary)]">
              {fileName || t('معاينة الصورة المحددة', 'Selected Image Preview')}
            </h3>
            {processedPreviewUrl && (
              <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setShowProcessedPreview(false)}
                  className={`rounded-md px-2 py-1 transition-colors ${
                    !showProcessedPreview ? 'bg-[var(--btn-primary)] text-white' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {t('الأصلية', 'Original')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowProcessedPreview(true)}
                  className={`rounded-md px-2 py-1 transition-colors ${
                    showProcessedPreview ? 'bg-[var(--btn-primary)] text-white' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {t('المعالجة', 'Enhanced')}
                </button>
              </div>
            )}
          </div>
          <div className="flex min-h-[260px] items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
            {previewUrl ? (
              <img
                src={showProcessedPreview && processedPreviewUrl ? processedPreviewUrl : previewUrl}
                alt={showProcessedPreview ? 'Preprocessed OCR input' : 'Original OCR source'}
                className="max-h-[320px] max-w-full rounded object-contain"
              />
            ) : (
              <p className="text-center text-xs text-[var(--text-secondary)]">
                {t('ارفع أو الصق صورة لعرضها هنا واستخراج نصها.', 'Upload or paste an image to preview and extract text.')}
              </p>
            )}
          </div>
          {preprocessStats && (
            <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold text-[var(--text-secondary)]">
              {preprocessStats.scaleFactor > 1 && (
                <span>
                  {t(`تكبير ${preprocessStats.scaleFactor}x`, `Scaled ${preprocessStats.scaleFactor}x`)}
                </span>
              )}
              {preprocessStats.softGrayscaleApplied && (
                <span>{t('تدرج رمادي ناعم', 'Soft grayscale')}</span>
              )}
              {preprocessStats.mildContrastApplied && (
                <span>{t('تحسين خفيف للتباين', 'Mild contrast')}</span>
              )}
              <span>{t('تحليل الفقرات تلقائياً (PSM 3)', 'Auto paragraph detection (PSM 3)')}</span>
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {t('النص المستخرج (قابل للتعديل)', 'Extracted Text (Editable)')}
              </h3>
              {lastUsedEngine === 'ai-vision' && (
                <span className="text-xs font-bold text-sky-400">
                  {t('AI Vision الفائق', 'AI Vision')}
                </span>
              )}
              {lastUsedEngine === 'local' && confidence !== null && (
                <span className="font-mono-tabular text-xs font-bold text-emerald-500">
                  {t(`الدقة: ${confidence}%`, `Confidence: ${confidence}%`)}
                </span>
              )}
              {lastUsedEngine === 'local' && cleanupCount > 0 && (
                <span className="text-xs font-semibold text-[var(--accent-text)]">
                  {t(`نُظّف ${cleanupCount} رموز وزخارف`, `${cleanupCount} noise tokens filtered`)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!extractedText}
                onClick={() => onCopy(extractedText, 'ocr-copy')}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg brand-gradient px-3 text-xs font-bold text-white disabled:opacity-40"
              >
                {copiedKey === 'ocr-copy' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'ocr-copy' ? t('تم النسخ', 'Copied') : t('نسخ النص', 'Copy Text')}</span>
              </button>
              <button
                type="button"
                disabled={!extractedText}
                onClick={() => downloadTextFile(extractedText, 'ocr-extracted-text.txt')}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>.txt</span>
              </button>
              <button
                type="button"
                disabled={!extractedText}
                onClick={sendToCleaner}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--btn-primary)] bg-[var(--bg-page)] px-3 text-xs font-bold text-[var(--accent-text)] hover:bg-[var(--bg-elevated)] disabled:opacity-40"
              >
                <span>{t('إرسال لتنظيف وتنسيق النصوص', 'Send to Text Cleaner')}</span>
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setExtractedText('');
                  setConfidence(null);
                  setCleanupCount(0);
                  setProgressPct(0);
                  setErrorMsg(null);
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-secondary)] hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <textarea
            dir={outputDir}
            value={extractedText}
            onChange={(e) => setExtractedText(e.target.value)}
            rows={12}
            placeholder={t('سيظهر النص المستخرج من الصورة هنا تلقائياً...', 'Recognized text will appear here automatically...')}
            className={`w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:border-[var(--btn-primary)] focus:outline-none ${
              outputDir === 'rtl' ? 'text-right' : 'text-left'
            }`}
          />
        </div>
      </div>
    </div>
  );
}

/* ---------- 2. Lorem Ipsum / Arabic Placeholder Generator ---------- */

function LoremGeneratorView({ copiedKey, onCopy, t }: SharedProps) {
  const [textLang, setTextLang] = useState<PlaceholderLang>('ar');
  const [unit, setUnit] = useState<PlaceholderUnit>('paragraphs');
  const [count, setCount] = useState(3);
  const [startWithClassic, setStartWithClassic] = useState(true);
  const [seedOffset, setSeedOffset] = useState(0);

  const generated = useMemo(
    () =>
      generatePlaceholderText({
        lang: textLang,
        unit,
        count,
        startWithClassic,
        seedOffset,
      }),
    [textLang, unit, count, startWithClassic, seedOffset]
  );

  const maxCount = unit === 'words' ? 500 : 30;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
          <FileText className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('مولد النصوص العشوائية والوهمية (عربي / Lorem Ipsum)', 'Arabic & Lorem Ipsum Placeholder Generator')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'أنشئ نصوصاً تجريبية متوازنة بالعربية الفصحى أو بالإنجليزية (Lorem Ipsum) حسب عدد الفقرات أو الجمل أو الكلمات.',
            'Generate balanced Modern Standard Arabic or classic English Lorem Ipsum copy by paragraphs, sentences, or words.'
          )}
        </p>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:grid-cols-4">
        <div>
          <span className="block text-xs font-bold text-[var(--text-primary)]">
            {t('لغة النص التجريبي', 'Output Language')}
          </span>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'ar', label: 'العربية الفصحى' },
                { id: 'en', label: 'English' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTextLang(opt.id)}
                className={`min-h-[38px] rounded-lg text-xs font-bold ${
                  textLang === opt.id
                    ? 'bg-[var(--btn-primary)] text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="block text-xs font-bold text-[var(--text-primary)]">
            {t('طريقة التوليد', 'Generate By')}
          </span>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'paragraphs', ar: 'فقرات', en: 'Paras' },
                { id: 'sentences', ar: 'جمل', en: 'Sent.' },
                { id: 'words', ar: 'كلمات', en: 'Words' },
              ] as const
            ).map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => {
                  setUnit(u.id);
                  setCount((prev) => (u.id === 'words' ? Math.max(prev, 40) : Math.min(prev, 8)));
                }}
                className={`min-h-[38px] rounded-lg text-xs font-bold ${
                  unit === u.id
                    ? 'bg-[var(--btn-primary)] text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                }`}
              >
                {t(u.ar, u.en)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="lorem-count" className="block text-xs font-bold text-[var(--text-primary)]">
            {t(`العدد (${count})`, `Count (${count})`)}
          </label>
          <input
            id="lorem-count"
            type="number"
            min={1}
            max={maxCount}
            value={count}
            onChange={(e) => setCount(Math.max(1, Math.min(maxCount, Number(e.target.value) || 1)))}
            className="mt-2 min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 font-mono-tabular text-sm font-bold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
          />
        </div>

        <div className="flex flex-col justify-end gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={startWithClassic}
              onChange={(e) => setStartWithClassic(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--btn-primary)]"
            />
            <span>{t('البدء بالجملة التقليدية', 'Start with classic opening')}</span>
          </label>
          <button
            type="button"
            onClick={() => setSeedOffset((prev) => prev + 1)}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <span>{t('توليد تنويعة جديدة', 'Shuffle Text')}</span>
          </button>
        </div>
      </div>

      {/* Output */}
      <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            {t('النص المولّد الجاهز للنسخ', 'Generated Placeholder Text')}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCopy(generated, 'lorem-copy')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg brand-gradient px-4 text-xs font-bold text-white"
            >
              {copiedKey === 'lorem-copy' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedKey === 'lorem-copy' ? t('تم النسخ!', 'Copied!') : t('نسخ سريع', 'Copy Text')}</span>
            </button>
            <button
              type="button"
              onClick={() => downloadTextFile(generated, `placeholder-${textLang}.txt`)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>.txt</span>
            </button>
          </div>
        </div>

        <textarea
          readOnly
          dir={textLang === 'ar' ? 'rtl' : 'ltr'}
          value={generated}
          rows={12}
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-sm leading-relaxed text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
        />
      </div>
    </div>
  );
}

/* ---------- 3. Text Encoder / Decoder ---------- */

function TextCodecView({ copiedKey, onCopy, t }: SharedProps) {
  const [codec, setCodec] = useState<TextCodecKind>('base64');
  const [direction, setDirection] = useState<TextCodecDirection>('encode');
  const [input, setInput] = useState('');

  const result = useMemo(
    () => transformEncodedText(input, codec, direction),
    [input, codec, direction]
  );

  const output = result.ok ? result.output : '';

  const handleSwap = useCallback(() => {
    setDirection((prev) => (prev === 'encode' ? 'decode' : 'encode'));
    if (result.ok) {
      setInput(result.output);
    }
  }, [result]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
          <KeyRound className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('تشفير وفك تشفير النصوص (Base64 / URL / HTML / ROT13)', 'Text Encoder & Decoder Workbench')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'مساحة عمل مزدوجة فورية للتشفير وفك التشفير محلياً مع دعم UTF-8 للغة العربية والرموز التعبيرية وزر تبديل سريع.',
            'Instant local encoder and decoder supporting UTF-8 Arabic text & emojis across Base64, URL encoding, HTML Entities, and ROT13.'
          )}
        </p>
      </div>

      {/* Codec & Direction Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'base64', label: 'Base64' },
              { id: 'url', label: 'URL Encode/Decode' },
              { id: 'html-entities', label: 'HTML Entities' },
              { id: 'rot13', label: 'ROT13' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setCodec(opt.id)}
              className={`min-h-[36px] rounded-lg px-3.5 text-xs font-bold ${
                codec === opt.id
                  ? 'brand-gradient text-white'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
            <button
              type="button"
              onClick={() => setDirection('encode')}
              className={`min-h-[32px] rounded-md px-3 text-xs font-bold ${
                direction === 'encode' ? 'bg-[var(--btn-primary)] text-white' : 'text-[var(--text-primary)]'
              }`}
            >
              {t('تشفير / Encode', 'Encode')}
            </button>
            <button
              type="button"
              onClick={() => setDirection('decode')}
              className={`min-h-[32px] rounded-md px-3 text-xs font-bold ${
                direction === 'decode' ? 'bg-[var(--btn-primary)] text-white' : 'text-[var(--text-primary)]'
              }`}
            >
              {t('فك التشفير / Decode', 'Decode')}
            </button>
          </div>
          <button
            type="button"
            onClick={handleSwap}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>{t('تبديل', 'Swap')}</span>
          </button>
        </div>
      </div>

      {/* Dual Pane */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center justify-between">
            <label htmlFor="codec-input" className="text-sm font-bold text-[var(--text-primary)]">
              {direction === 'encode' ? t('النص الأصلي', 'Plain Input') : t('النص المرمّز', 'Encoded Input')}
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setInput(SAMPLE_CODEC_TEXT)}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs font-semibold text-[var(--text-primary)]"
              >
                <Sparkles className="h-3 w-3 text-[var(--accent-text)]" />
                <span>{t('مثال', 'Sample')}</span>
              </button>
              <button
                type="button"
                onClick={() => setInput('')}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-rose-400"
              >
                <Trash2 className="h-3 w-3" />
                <span>{t('تفريغ', 'Clear')}</span>
              </button>
            </div>
          </div>
          <textarea
            id="codec-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={11}
            placeholder={t('أدخل النص هنا...', 'Enter text here...')}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
          />
        </div>

        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-[var(--text-primary)]">
              {direction === 'encode' ? t('الناتج المرمّز', 'Encoded Output') : t('الناتج المفكوك', 'Decoded Output')}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!output}
                onClick={() => onCopy(output, 'codec-copy')}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg brand-gradient px-3 text-xs font-bold text-white disabled:opacity-40"
              >
                {copiedKey === 'codec-copy' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'codec-copy' ? t('تم النسخ', 'Copied') : t('نسخ النتيجة', 'Copy')}</span>
              </button>
              <button
                type="button"
                disabled={!output}
                onClick={() => downloadTextFile(output, `${codec}-${direction}.txt`)}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>.txt</span>
              </button>
            </div>
          </div>

          {!result.ok ? (
            <div className="flex h-[242px] items-center justify-center rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-center text-xs font-semibold text-rose-400">
              <span>
                {result.errorCode === 'invalid-url'
                  ? t('النص المدخل ليس ترميز URL صالحاً.', 'Invalid URL-encoded input string.')
                  : t('النص المدخل ليس سلسلة Base64 صالحة.', 'Invalid Base64 encoded string.')}
              </span>
            </div>
          ) : (
            <textarea
              readOnly
              dir="ltr"
              value={output}
              rows={11}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
            />
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- 4. Data Extractor (URLs, Emails, Phones, Hashtags) ---------- */

function DataExtractorView({ copiedKey, onCopy, t }: SharedProps) {
  const [sourceText, setSourceText] = useState('');
  const [kind, setKind] = useState<ExtractorKind>('urls');
  const [deduplicate, setDeduplicate] = useState(true);
  const [sortAlpha, setSortAlpha] = useState(true);

  const extraction = useMemo(
    () => extractStructuredData(sourceText, kind, { deduplicate, sort: sortAlpha }),
    [sourceText, kind, deduplicate, sortAlpha]
  );

  const outputLines = extraction.items.join('\n');

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
          <ListFilter className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('مستخرج الروابط والإيميلات وأرقام الهواتف والهاشتاجات', 'URL, Email, Phone & Hashtag Extractor')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'الصق أي نص طويل أو كود مصدري لاستخراج الروابط أو البريد الإلكتروني أو الهواتف أو الهاشتاجات في قائمة مرتبة مع إزالة التكرارات وتصدير CSV/TXT.',
            'Paste any long text or source code to extract URLs, emails, phone numbers, or hashtags with automatic deduplication and CSV/TXT export.'
          )}
        </p>
      </div>

      {/* Category & Options */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'urls', ar: 'الروابط (URLs)', en: 'URLs' },
              { id: 'emails', ar: 'البريد الإلكتروني', en: 'Emails' },
              { id: 'phones', ar: 'أرقام الهواتف', en: 'Phones' },
              { id: 'hashtags', ar: 'الهاشتاجات', en: 'Hashtags' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setKind(opt.id)}
              className={`min-h-[36px] rounded-lg px-3.5 text-xs font-bold ${
                kind === opt.id
                  ? 'brand-gradient text-white'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
              }`}
            >
              {t(opt.ar, opt.en)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[var(--text-secondary)]">
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={deduplicate}
              onChange={(e) => setDeduplicate(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--btn-primary)]"
            />
            <span>{t('إزالة التكرارات تلقائياً', 'Deduplicate')}</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={sortAlpha}
              onChange={(e) => setSortAlpha(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--btn-primary)]"
            />
            <span>{t('ترتيب أبجدي', 'Sort A→Z')}</span>
          </label>
        </div>
      </div>

      {/* Dual Panes */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center justify-between">
            <label htmlFor="extractor-input" className="text-sm font-bold text-[var(--text-primary)]">
              {t('النص أو الكود المصدري', 'Source Text or Markup')}
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSourceText(SAMPLE_EXTRACT_TEXT)}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs font-semibold text-[var(--text-primary)]"
              >
                <Sparkles className="h-3 w-3 text-[var(--accent-text)]" />
                <span>{t('نص تجريبي', 'Sample')}</span>
              </button>
              <button
                type="button"
                onClick={() => setSourceText('')}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-rose-400"
              >
                <Trash2 className="h-3 w-3" />
                <span>{t('تفريغ', 'Clear')}</span>
              </button>
            </div>
          </div>
          <textarea
            id="extractor-input"
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            rows={12}
            placeholder={t('الصق أي نص أو كود HTML أو JSON هنا لاستخراج البيانات منه...', 'Paste text, HTML, or logs here to extract matching items...')}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
          />
        </div>

        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="text-sm text-[var(--text-primary)]">
                {t('العناصر المستخرجة', 'Extracted List')}
              </span>
              <span className="font-mono-tabular text-[var(--accent-text)]">
                {extraction.items.length} {t('عنصر', 'items')}
              </span>
              {extraction.duplicatesRemoved > 0 && deduplicate && (
                <span className="font-mono-tabular text-emerald-500">
                  ({t(`حُذف ${extraction.duplicatesRemoved} مكرر`, `${extraction.duplicatesRemoved} dupes removed`)})
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!outputLines}
                onClick={() => onCopy(outputLines, 'ext-copy')}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg brand-gradient px-3 text-xs font-bold text-white disabled:opacity-40"
              >
                {copiedKey === 'ext-copy' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'ext-copy' ? t('تم النسخ', 'Copied') : t('نسخ القائمة', 'Copy')}</span>
              </button>
              <button
                type="button"
                disabled={!outputLines}
                onClick={() =>
                  downloadTextFile(formatExtractedCsv(extraction.items, kind), `extracted-${kind}.csv`, 'text/csv;charset=utf-8')
                }
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                disabled={!outputLines}
                onClick={() => downloadTextFile(outputLines, `extracted-${kind}.txt`)}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>TXT</span>
              </button>
            </div>
          </div>

          <textarea
            readOnly
            dir="ltr"
            value={outputLines}
            rows={12}
            placeholder={t('ستظهر القائمة المستخرجة هنا سطراً بسطر...', 'Extracted items will appear here one per line...')}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}
