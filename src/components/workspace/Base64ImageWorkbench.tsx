import { useCallback, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  Image as ImageIcon,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes, loadImageFromSrc } from '../../lib/imageEngine.ts';
import {
  buildEncodedBase64Outputs,
  bytesToBase64,
  parseBase64ImageInput,
  type EncodedBase64Outputs,
} from '../../lib/base64ImageEngine.ts';
import { UploadSourceMenu } from '../upload/UploadSourceMenu.tsx';

type ConverterTab = 'encode' | 'decode';
type OutputSnippetKind = 'dataUri' | 'rawBase64' | 'css' | 'html' | 'markdown';

const SAMPLE_SVG_BASE64 =
  'data:image/svg+xml;base64,' +
  btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#8b5cf6"/><stop offset="100%" stop-color="#ec4899"/></linearGradient></defs><rect width="320" height="180" rx="20" fill="url(#g)"/><circle cx="160" cy="78" r="34" fill="#ffffff" fill-opacity="0.92"/><rect x="88" y="128" width="144" height="18" rx="9" fill="#ffffff" fill-opacity="0.88"/></svg>'
  );

export function Base64ImageWorkbench() {
  const { t } = useApp();
  const decodedImgRef = useRef<HTMLImageElement | null>(null);

  const [activeTab, setActiveTab] = useState<ConverterTab>('encode');

  // Encode state (Image -> Base64)
  const [sourceName, setSourceName] = useState('');
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState<string | null>(null);
  const [sourceDims, setSourceDims] = useState<{ w: number; h: number } | null>(null);
  const [encoded, setEncoded] = useState<EncodedBase64Outputs | null>(null);
  const [snippetKind, setSnippetKind] = useState<OutputSnippetKind>('dataUri');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Decode state (Base64 -> Image)
  const [base64Input, setBase64Input] = useState('');
  const [decodedDims, setDecodedDims] = useState<{ w: number; h: number } | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const copyText = useCallback((value: string, key: string) => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
  }, []);

  const encodeBlob = useCallback(
    async (blob: Blob, filename: string) => {
      setErrorMsg(null);
      try {
        const buffer = await blob.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const rawBase64 = bytesToBase64(bytes);
        const mimeType = blob.type || 'image/png';
        const dataUri = `data:${mimeType};base64,${rawBase64}`;

        const img = await loadImageFromSrc(dataUri);
        const dims = { w: img.naturalWidth || 0, h: img.naturalHeight || 0 };
        setSourceDims(dims);
        setSourceName(filename);
        setSourcePreviewUrl(dataUri);
        setEncoded(
          buildEncodedBase64Outputs({
            rawBase64,
            mimeType,
            binaryBytes: bytes.length,
            width: dims.w || undefined,
            height: dims.h || undefined,
            altText: filename.replace(/\.[^.]+$/, '') || 'image',
          })
        );
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('تعذر قراءة الصورة وتحويلها إلى Base64.', 'Failed to encode selected image into Base64.')
        );
      }
    },
    [t]
  );

  const handleFilesSelected = useCallback(
    async (files: File[]) => {
      const file = files[0];
      if (!file) return;
      await encodeBlob(file, file.name);
    },
    [encodeBlob]
  );

  const loadSampleImage = useCallback(
    async (kind: 'studio' | 'svg') => {
      setErrorMsg(null);
      try {
        if (kind === 'svg') {
          const resp = await fetch(SAMPLE_SVG_BASE64);
          const blob = await resp.blob();
          await encodeBlob(blob, 'brand-badge.svg');
        } else {
          const resp = await fetch('/src/assets/images/sample_product_studio_1797357890560.jpg');
          const blob = await resp.blob();
          await encodeBlob(blob, 'product-studio.jpg');
        }
      } catch {
        setErrorMsg(t('تعذر تحميل صورة العينة.', 'Failed to load sample image.'));
      }
    },
    [encodeBlob, t]
  );

  const currentSnippet = useMemo(() => {
    if (!encoded) return '';
    if (snippetKind === 'rawBase64') return encoded.rawBase64;
    if (snippetKind === 'css') return encoded.cssBackgroundSnippet;
    if (snippetKind === 'html') return encoded.htmlImgTag;
    if (snippetKind === 'markdown') return encoded.markdownSnippet;
    return encoded.dataUri;
  }, [encoded, snippetKind]);

  const decodedResult = useMemo(() => parseBase64ImageInput(base64Input), [base64Input]);

  const downloadSnippetFile = useCallback(() => {
    if (!encoded || !currentSnippet) return;
    const ext = snippetKind === 'css' ? 'css' : snippetKind === 'html' ? 'html' : 'txt';
    const blob = new Blob([currentSnippet], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(sourceName || 'image').replace(/\.[^.]+$/, '')}-base64.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [currentSnippet, encoded, snippetKind, sourceName]);

  const downloadDecodedOriginal = useCallback(() => {
    if (!decodedResult.ok) return;
    const copy = new Uint8Array(decodedResult.bytes.length);
    copy.set(decodedResult.bytes);
    const blob = new Blob([copy.buffer], { type: decodedResult.mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `decoded-image.${decodedResult.fileExtension}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [decodedResult]);

  const downloadDecodedConverted = useCallback(
    (targetMime: 'image/png' | 'image/jpeg' | 'image/webp') => {
      const img = decodedImgRef.current;
      if (!img || !decodedResult.ok) return;
      const w = img.naturalWidth || 512;
      const h = img.naturalHeight || 512;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      if (targetMime === 'image/jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        (blob) => {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          const ext = targetMime === 'image/png' ? 'png' : targetMime === 'image/jpeg' ? 'jpg' : 'webp';
          a.href = url;
          a.download = `decoded-image.${ext}`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        },
        targetMime,
        0.94
      );
    },
    [decodedResult.ok]
  );

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
          <Code2 className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('محول الصور إلى Base64 والعكس (Data URI & CSS/HTML)', 'Image ↔ Base64 & Data URI Converter')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t(
            'حوّل أي صورة فوراً إلى نص Base64 أو كود CSS background-image أو وسم HTML <img>، أو الصق كود Base64 لفك ترميزه وعرضه وتنزيله كصورة محلياً.',
            'Convert images into Base64 strings, Data URIs, CSS background-image snippets, or HTML <img> tags—or paste Base64 to decode and download locally.'
          )}
        </p>

        <div className="mt-4 inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('encode')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 text-xs font-bold transition-colors ${
              activeTab === 'encode'
                ? 'brand-gradient text-white'
                : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>{t('صورة ← Base64', 'Image → Base64')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('decode')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 text-xs font-bold transition-colors ${
              activeTab === 'decode'
                ? 'brand-gradient text-white'
                : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>{t('Base64 ← صورة', 'Base64 → Image')}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-400">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {activeTab === 'encode' ? (
        <div className="space-y-6">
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
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
              isDragging
                ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-center gap-3">
              <UploadSourceMenu
                size="lg"
                primaryLabelAr="اختر صورة لتحويلها إلى Base64"
                primaryLabelEn="Choose Image to Encode"
                onFilesSelected={(files) => void handleFilesSelected(files)}
                onError={(msg) => setErrorMsg(msg)}
              />
              <button
                type="button"
                onClick={() => void loadSampleImage('svg')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
                <span>{t('عينة شعار SVG خفيف', 'Sample SVG Icon')}</span>
              </button>
              <button
                type="button"
                onClick={() => void loadSampleImage('studio')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
                <span>{t('عينة صورة منتج JPG', 'Sample Product JPG')}</span>
              </button>
            </div>
          </div>

          {encoded && sourcePreviewUrl && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              {/* Preview & Byte Metrics */}
              <div className="space-y-4 lg:sticky lg:top-[72px] lg:col-span-4 lg:self-start">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                  <div
                    className="flex h-56 items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3"
                    style={{
                      backgroundImage:
                        'linear-gradient(45deg, rgba(148,163,184,0.12) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.12) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.12) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.12) 75%)',
                      backgroundSize: '20px 20px',
                      backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                    }}
                  >
                    <img
                      src={sourcePreviewUrl}
                      alt={sourceName}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>

                  <div className="mt-4 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">{t('الصيغة والأبعاد:', 'Format & Size:')}</span>
                      <span className="font-mono-tabular font-bold text-[var(--text-primary)]">
                        {encoded.formatLabel} · {sourceDims ? `${sourceDims.w}×${sourceDims.h}` : '—'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">{t('حجم الصورة الأصلي:', 'Binary Weight:')}</span>
                      <span className="font-mono-tabular font-bold text-[var(--text-primary)]">
                        {formatBytes(encoded.binaryBytes)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">{t('طول نص Data URI:', 'Data URI Length:')}</span>
                      <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                        {encoded.base64Length.toLocaleString('en-US')} chars (+{encoded.overheadPercent}%)
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Code Snippets & Copy */}
              <div className="lg:col-span-8">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'dataUri', labelAr: 'Data URI كامل', labelEn: 'Full Data URI' },
                          { id: 'rawBase64', labelAr: 'Base64 فقط', labelEn: 'Raw Base64' },
                          { id: 'css', labelAr: 'كود CSS', labelEn: 'CSS background' },
                          { id: 'html', labelAr: 'وسم HTML <img>', labelEn: 'HTML <img>' },
                          { id: 'markdown', labelAr: 'Markdown', labelEn: 'Markdown' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setSnippetKind(tab.id)}
                          className={`min-h-[34px] rounded-lg px-3 text-xs font-bold transition-colors ${
                            snippetKind === tab.id
                              ? 'bg-[var(--btn-primary)] text-white'
                              : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                          }`}
                        >
                          {t(tab.labelAr, tab.labelEn)}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={downloadSnippetFile}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{t('تنزيل ملف', 'Save File')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(currentSnippet, `copy-${snippetKind}`)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg brand-gradient px-4 text-xs font-bold text-white"
                      >
                        {copiedKey === `copy-${snippetKind}` ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>{t('تم النسخ!', 'Copied!')}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>{t('نسخ سريع', 'Copy Code')}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <textarea
                    readOnly
                    dir="ltr"
                    value={currentSnippet}
                    rows={11}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Decode Base64 -> Image */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                  <FileCode2 className="h-4 w-4 text-[var(--accent-text)]" />
                  <span>{t('الصق نص Base64 أو Data URI أو وسم <img>', 'Paste Base64, Data URI, or <img> Snippet')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBase64Input(SAMPLE_SVG_BASE64);
                      setDecodedDims(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <Sparkles className="h-3 w-3 text-[var(--accent-text)]" />
                    <span>{t('مثال Base64', 'Sample')}</span>
                  </button>
                  {base64Input && (
                    <button
                      type="button"
                      onClick={() => {
                        setBase64Input('');
                        setDecodedDims(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>{t('مسح', 'Clear')}</span>
                    </button>
                  )}
                </div>
              </div>

              <textarea
                dir="ltr"
                value={base64Input}
                onChange={(e) => {
                  setBase64Input(e.target.value);
                  setDecodedDims(null);
                }}
                rows={12}
                placeholder="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:border-[var(--btn-primary)] focus:outline-none"
              />

              {base64Input.trim().length > 0 && !decodedResult.ok && (
                <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-400">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    {decodedResult.errorCode === 'invalid-base64'
                      ? t('النص المدخل لا يمثل سلسلة Base64 صالحة.', 'The pasted text is not valid Base64 data.')
                      : t('تعذر التعرف على ترويسة صورة صالحة داخل كود Base64.', 'Could not detect a valid image signature inside this Base64 payload.')}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {t('معاينة وتنزيل الصورة المستخرجة', 'Decoded Image Preview & Export')}
                </h3>
                {decodedResult.ok && (
                  <span className="font-mono-tabular text-xs font-bold text-emerald-500">
                    {decodedResult.formatLabel} · {formatBytes(decodedResult.bytes.length)}
                    {decodedDims ? ` · ${decodedDims.w}×${decodedDims.h} px` : ''}
                  </span>
                )}
              </div>

              <div
                className="flex min-h-[260px] items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, rgba(148,163,184,0.12) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.12) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.12) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.12) 75%)',
                  backgroundSize: '20px 20px',
                  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                }}
              >
                {decodedResult.ok ? (
                  <img
                    ref={decodedImgRef}
                    src={decodedResult.dataUri}
                    alt="Decoded Base64 Preview"
                    onLoad={(e) =>
                      setDecodedDims({
                        w: e.currentTarget.naturalWidth,
                        h: e.currentTarget.naturalHeight,
                      })
                    }
                    className="max-h-[340px] max-w-full rounded-lg object-contain"
                  />
                ) : (
                  <p className="text-center text-xs text-[var(--text-secondary)]">
                    {t(
                      'الصق كود Base64 في الصندوق المجاور لتظهر الصورة هنا جاهزة للتنزيل.',
                      'Paste a Base64 string or Data URI on the left to preview and download your image.'
                    )}
                  </p>
                )}
              </div>

              {decodedResult.ok && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={downloadDecodedOriginal}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl brand-gradient px-4 text-xs font-bold text-white"
                  >
                    <Download className="h-4 w-4" />
                    <span>
                      {t(`تنزيل بالصيغة الأصلية (${decodedResult.formatLabel})`, `Download Original (${decodedResult.formatLabel})`)}
                    </span>
                  </button>
                  {(
                    [
                      { mime: 'image/png', label: 'PNG' },
                      { mime: 'image/jpeg', label: 'JPG' },
                      { mime: 'image/webp', label: 'WebP' },
                    ] as const
                  ).map((fmt) => (
                    <button
                      key={fmt.mime}
                      type="button"
                      onClick={() => downloadDecodedConverted(fmt.mime)}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
