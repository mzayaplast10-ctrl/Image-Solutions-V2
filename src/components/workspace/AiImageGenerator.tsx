import React, { useCallback, useEffect, useState } from 'react';
import { Download, Loader2, Sparkles, Wand2, AlertCircle, ArrowUpRight } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext.tsx';
import { loadImageFromSrc } from '../../lib/imageEngine.ts';
import {
  createBaseManifestMeta,
  type AiGeneratorProjectPayload,
  type BinaryAssetEntry,
  type MadyAssetRef,
  type MadyProjectManifest,
} from '../../lib/madyProject.ts';
import { consumePendingMadyProject } from '../../lib/projectBrowserBridge.ts';
import { ExportResultModal } from './ExportResultModal.tsx';
import { ProjectSaveOpenBar } from './ProjectSaveOpenBar.tsx';

type ImageResolution = '1K' | '2K' | '4K';
type AspectOption = '1:1' | '16:9' | '9:16' | '4:3' | '3:4';

export function AiImageGenerator() {
  const { t } = useApp();
  const navigate = useNavigate();

  const [prompt, setPrompt] = useState('');
  const [imageSize, setImageSize] = useState<ImageResolution>('1K');
  const [aspectRatio, setAspectRatio] = useState<AspectOption>('1:1');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isQuotaError, setIsQuotaError] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [generatedDims, setGeneratedDims] = useState<{ w: number; h: number }>({ w: 1024, h: 1024 });
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isLoading) return;

    setIsLoading(true);
    setErrorMsg(null);
    setIsQuotaError(false);

    try {
      const res = await fetch('/api/images/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          imageSize,
          aspectRatio,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 429 || data.code === 'PAID_TIER_REQUIRED') {
          setIsQuotaError(true);
        }
        throw new Error(data.error || t('تعذر توليد الصورة حاليًا', 'Image generation failed'));
      }

      if (!data.imageDataUrl) {
        throw new Error(t('لم يعِد الخادم بيانات صورة صالحة', 'No image data returned by server'));
      }

      setGeneratedUrl(data.imageDataUrl);
      try {
        const img = await loadImageFromSrc(data.imageDataUrl);
        setGeneratedDims({ w: img.naturalWidth || 1024, h: img.naturalHeight || 1024 });
      } catch {
        setGeneratedDims({ w: 1024, h: 1024 });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('حدث خطأ غير متوقع', 'Unexpected error'));
    } finally {
      setIsLoading(false);
    }
  };

  const sendToEditor = () => {
    if (!generatedUrl) return;
    window.sessionStorage.setItem('image_solutions_handoff_image', generatedUrl);
    navigate('/resize-image');
  };

  const buildAiProject = useCallback(
    async ({
      projectName,
      includeOriginalAssets,
    }: {
      projectName: string;
      includeOriginalAssets: boolean;
    }) => {
      const assets: MadyAssetRef[] = [];
      const binaryAssets: BinaryAssetEntry[] = [];
      let outputAssetId: string | undefined;

      if (includeOriginalAssets && generatedUrl) {
        const resp = await fetch(generatedUrl);
        const blob = await resp.blob();
        const bytes = new Uint8Array(await blob.arrayBuffer());
        outputAssetId = 'ai-output-1';
        const zipPath = 'assets/ai-output.png';
        assets.push({
          id: outputAssetId,
          role: 'ai-output',
          zipPath,
          fileName: `ai-${imageSize.toLowerCase()}.png`,
          mimeType: blob.type || 'image/png',
          width: generatedDims.w,
          height: generatedDims.h,
          byteLength: bytes.length,
        });
        binaryAssets.push({ zipPath, bytes });
      }

      const payload: AiGeneratorProjectPayload = {
        kind: 'ai-generator',
        prompt,
        imageSize,
        aspectRatio,
        outputAssetId,
      };

      const manifest = createBaseManifestMeta({
        projectName,
        workbench: 'ai-generator',
        toolSlug: 'ai-image-generator',
        includeOriginalAssets,
        requiresSourceRebind: false,
        fonts: [],
        assets,
        exportSettings: {
          format: 'image/png',
          quality: 0.92,
          width: generatedDims.w,
          height: generatedDims.h,
          fileName: `image-solutions-ai-${imageSize.toLowerCase()}`,
        },
        payload,
      });

      return { manifest, binaryAssets };
    },
    [aspectRatio, generatedDims.h, generatedDims.w, generatedUrl, imageSize, prompt]
  );

  const restoreAiProject = useCallback(
    async (decoded: { manifest: MadyProjectManifest; assetMap: Map<string, Uint8Array> }) => {
      const payload = decoded.manifest.payload as AiGeneratorProjectPayload;
      setPrompt(payload.prompt ?? '');
      setImageSize(payload.imageSize ?? '1K');
      setAspectRatio(payload.aspectRatio ?? '1:1');
      setErrorMsg(null);

      if (payload.outputAssetId) {
        const ref = decoded.manifest.assets.find((a) => a.id === payload.outputAssetId);
        const bytes = ref ? decoded.assetMap.get(ref.zipPath) : undefined;
        if (ref && bytes) {
          const blob = new Blob([bytes.slice().buffer], { type: ref.mimeType || 'image/png' });
          const url = URL.createObjectURL(blob);
          setGeneratedUrl(url);
          setGeneratedDims({ w: ref.width, h: ref.height });
          return;
        }
      }
      setGeneratedUrl(null);
    },
    []
  );

  useEffect(() => {
    const pending = consumePendingMadyProject('ai-generator');
    if (pending) {
      restoreAiProject(pending).catch(() => {});
    }
  }, [restoreAiProject]);

  const renderGeneratedCanvas = async (): Promise<HTMLCanvasElement> => {
    if (!generatedUrl) throw new Error('No generated image');
    const img = await loadImageFromSrc(generatedUrl);
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || generatedDims.w;
    c.height = img.naturalHeight || generatedDims.h;
    c.getContext('2d')!.drawImage(img, 0, 0);
    return c;
  };

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-7">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div className="flex items-center gap-2.5">
          <Wand2 className="h-5 w-5 text-[var(--accent-text)]" />
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            {t('إعدادات التوليد الذكي (gemini-nano-banana-3)', 'AI Generation Controls (gemini-nano-banana-3)')}
          </h2>
        </div>

        <ProjectSaveOpenBar
          workbench="ai-generator"
          defaultProjectName={`ai-art-${imageSize.toLowerCase()}`}
          canSave={Boolean(prompt.trim() || generatedUrl)}
          onBuildProject={buildAiProject}
          onRestoreProject={restoreAiProject}
          onError={(msg) => setErrorMsg(msg)}
        />
      </div>

      {/* Explicit Commercial Billing & Stateless Retention Notice (Stage I-9) */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-2.5 text-xs">
        <span className="text-[var(--text-secondary)]">
          {t(
            'شفافية التكلفة والخصوصية: يتطلب نموذج gemini-nano-banana-3 مفتاح API مدفوعًا مفعّل الفوترة (0 حصة مجانية) ويعمل عبر الخادم دون حفظ الصور (store: false).',
            'Billing & Privacy Disclosure: gemini-nano-banana-3 requires a billing-enabled paid API key (0 free-tier tokens) and executes statelessly via server (store: false).'
          )}
        </span>
        <Link
          to="/ai-governance"
          className="font-bold text-[var(--accent-text)] hover:underline whitespace-nowrap"
        >
          {t('مصفوفة قرارات الذكاء والتراخيص (I-9) →', 'AI Governance & Cost Matrix (I-9) →')}
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        <form onSubmit={handleGenerate} className="space-y-5 lg:col-span-5">
          <div>
            <label htmlFor="ai-prompt-input" className="mb-2 block text-sm font-semibold text-[var(--text-primary)]">
              {t('وصف الصورة المطلوب توليدها', 'Image Prompt')}
            </label>
            <textarea
              id="ai-prompt-input"
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={t(
                'مثال: تصوير استوديو فائق الدقة لزجاجة عطر زجاجية داكنة على صخر بركاني بإضاءة أرجوانية ناعمة...',
                'Example: Studio macro photography of a dark glass perfume bottle on volcanic stone with soft violet rim lighting...'
              )}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
            />
          </div>

          {/* Image Resolution 1K / 2K / 4K */}
          <div>
            <span className="mb-2 block text-sm font-semibold text-[var(--text-primary)]">
              {t('دقة الصورة النهائية', 'Output Image Size')}
            </span>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t('دقة الصورة', 'Image size')}>
              {(['1K', '2K', '4K'] as ImageResolution[]).map((size) => (
                <button
                  key={size}
                  type="button"
                  role="radio"
                  aria-checked={imageSize === size}
                  onClick={() => setImageSize(size)}
                  className={`min-h-[44px] rounded-lg px-3 py-2 text-sm font-bold font-mono-tabular transition-colors ${
                    imageSize === size
                      ? 'brand-gradient text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
              {t(
                'اختر 1K للمعاينة السريعة، أو 2K و4K للتفاصيل الفائقة والطباعة.',
                'Choose 1K for quick drafts, or 2K and 4K for ultra-crisp detail and print.'
              )}
            </p>
          </div>

          {/* Aspect Ratio */}
          <div>
            <span className="mb-2 block text-sm font-semibold text-[var(--text-primary)]">
              {t('نسبة الأبعاد', 'Aspect Ratio')}
            </span>
            <div className="grid grid-cols-5 gap-2">
              {(['1:1', '16:9', '9:16', '4:3', '3:4'] as AspectOption[]).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => setAspectRatio(ratio)}
                  className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold font-mono-tabular transition-colors ${
                    aspectRatio === ratio
                      ? 'bg-[var(--btn-primary)] text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </div>

          {errorMsg && (
            <div className="space-y-2.5 rounded-lg border border-red-500/40 bg-red-500/10 p-3.5 text-sm text-red-400">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
              {isQuotaError && (
                <button
                  type="button"
                  onClick={() => navigate('/sections/image')}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                  {t('استخدام أدوات تحرير الصور المحلية المجانية', 'Open Free Local Image Tools')}
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading || !prompt.trim()}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg brand-gradient px-5 py-3 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t(`جارٍ التوليد بدقة ${imageSize}...`, `Generating ${imageSize} image...`)}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {t(`توليد الصورة (${imageSize})`, `Generate Image (${imageSize})`)}
              </>
            )}
          </button>
        </form>

        {/* Output Preview */}
        <div className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start">
          <div className="flex min-h-[340px] flex-1 items-center justify-center overflow-hidden rounded-lg bg-[var(--bg-card-contrast)] p-3">
            {generatedUrl ? (
              <img
                src={generatedUrl}
                alt={prompt || t('صورة مولدة بالذكاء الاصطناعي', 'AI generated image')}
                referrerPolicy="no-referrer"
                className="max-h-[460px] w-auto rounded object-contain"
              />
            ) : (
              <div className="max-w-md text-center px-4">
                <p className="text-base font-semibold text-[var(--text-primary)]">
                  {t('ستظهر الصورة المولدة هنا', 'Your generated image will appear here')}
                </p>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  {t(
                    'اكتب وصفًا وحدد الدقة (1K أو 2K أو 4K) ثم اضغط زر التوليد.',
                    'Enter a prompt, select 1K, 2K, or 4K size, and click Generate.'
                  )}
                </p>
              </div>
            )}
          </div>

          {generatedUrl && (
            <div className="mt-4 flex flex-wrap items-center justify-end gap-3 border-t border-[var(--border-subtle)] pt-4">
              <button
                type="button"
                onClick={sendToEditor}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <ArrowUpRight className="h-4 w-4" />
                {t('تحرير في مساحة عمل الصور', 'Edit in Image Workbench')}
              </button>
              <button
                type="button"
                onClick={() => setExportModalOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg brand-gradient px-5 py-2 text-sm font-bold text-white hover:opacity-90"
              >
                <Download className="h-4 w-4" />
                {t(`تنزيل النتيجة (${imageSize})`, `Export Result (${imageSize})`)}
              </button>
            </div>
          )}
        </div>
      </div>

      {generatedUrl && (
        <ExportResultModal
          open={exportModalOpen}
          onClose={() => setExportModalOpen(false)}
          defaultFileName={`image-solutions-ai-${imageSize.toLowerCase()}`}
          initialFormat="png"
          initialQuality={0.92}
          baseWidth={generatedDims.w}
          baseHeight={generatedDims.h}
          renderSourceCanvas={renderGeneratedCanvas}
        />
      )}
    </div>
  );
}
