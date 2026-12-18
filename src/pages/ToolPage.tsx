import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, FileCheck2, HardDrive, Info, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { AiImageGenerator } from '../components/workspace/AiImageGenerator.tsx';
import { Base64ImageWorkbench } from '../components/workspace/Base64ImageWorkbench.tsx';
import { BatchWorkbench } from '../components/workspace/BatchWorkbench.tsx';
import { CollageWorkbench } from '../components/workspace/CollageWorkbench.tsx';
import { ColorExtractorWorkbench } from '../components/workspace/ColorExtractorWorkbench.tsx';
import { ConvertWorkbench } from '../components/workspace/ConvertWorkbench.tsx';
import { ExifRemoverWorkbench } from '../components/workspace/ExifRemoverWorkbench.tsx';
import { FaviconGeneratorWorkbench } from '../components/workspace/FaviconGeneratorWorkbench.tsx';
import { GridSplitterWorkbench } from '../components/workspace/GridSplitterWorkbench.tsx';
import { ImageCompareWorkbench } from '../components/workspace/ImageCompareWorkbench.tsx';
import { ImageWorkbench, type WorkbenchTab } from '../components/workspace/ImageWorkbench.tsx';
import { QrCodeLogoWorkbench } from '../components/workspace/QrCodeLogoWorkbench.tsx';
import { ShadowMockupWorkbench } from '../components/workspace/ShadowMockupWorkbench.tsx';
import { SketchAndPixelWorkbench } from '../components/workspace/SketchAndPixelWorkbench.tsx';
import { SolidBgRemoverWorkbench } from '../components/workspace/SolidBgRemoverWorkbench.tsx';
import { PdfPagesWorkbench } from '../components/workspace/PdfPagesWorkbench.tsx';
import { PdfImagesWorkbench } from '../components/workspace/PdfImagesWorkbench.tsx';
import { PdfOptimizeWorkbench } from '../components/workspace/PdfOptimizeWorkbench.tsx';
import { PdfEditorWorkbench } from '../components/workspace/PdfEditorWorkbench.tsx';
import { PdfExtractWorkbench } from '../components/workspace/PdfExtractWorkbench.tsx';
import { PdfSecurityWorkbench } from '../components/workspace/PdfSecurityWorkbench.tsx';
import { PdfOfficeWorkbench } from '../components/workspace/PdfOfficeWorkbench.tsx';
import { FileSimpleWorkbench } from '../components/workspace/FileSimpleWorkbench.tsx';
import { FileOfficeWorkbench } from '../components/workspace/FileOfficeWorkbench.tsx';
import { FileStage3Workbench } from '../components/workspace/FileStage3Workbench.tsx';
import { FileStage4Workbench } from '../components/workspace/FileStage4Workbench.tsx';
import { FaqOppositeGrid } from '../components/tools/FaqOppositeGrid.tsx';
import { ToolBeforeAfterShowcase } from '../components/tools/ToolBeforeAfterShowcase.tsx';
import { ToolCard } from '../components/tools/ToolCard.tsx';
import { ToolSeoSection } from '../components/tools/ToolSeoSection.tsx';
import {
  getSeoToolBySlug,
  getSeoToolByToolId,
  getToolSeoHref,
} from '../config/seo-tools-config.ts';
import { applyPageSeo, buildToolStructuredData } from '../lib/seo.ts';
import { SECTIONS, TOOLS, getToolBySlug } from '../registry/tools.ts';
import type { Language } from '../types/tools.ts';

interface ToolPageProps {
  forcedLang?: Language;
}

export function ToolPage({ forcedLang }: ToolPageProps = {}) {
  const { sectionId, slug } = useParams<{ sectionId?: string; slug: string }>();
  const { lang, setLang, t } = useApp();

  useEffect(() => {
    if (forcedLang && forcedLang !== lang) {
      setLang(forcedLang);
    }
  }, [forcedLang, lang, setLang]);

  const directSeoConfig = slug ? getSeoToolBySlug(slug) : undefined;
  const tool = directSeoConfig
    ? TOOLS.find((candidate) => candidate.id === directSeoConfig.toolId)
    : sectionId && slug
    ? getToolBySlug(sectionId, slug)
    : slug
    ? TOOLS.find((candidate) => candidate.slug === slug)
    : undefined;

  const seoConfig = directSeoConfig ?? (tool ? getSeoToolByToolId(tool.id) : undefined);
  const section = tool ? SECTIONS.find((s) => s.id === tool.section) : undefined;

  useEffect(() => {
    window.scrollTo(0, 0);
    if (tool && section && typeof window !== 'undefined') {
      const effectiveLang = forcedLang ?? lang;
      const seoLocale = seoConfig ? (effectiveLang === 'ar' ? seoConfig.ar : seoConfig.en) : null;
      const canonicalPath = seoConfig
        ? forcedLang
          ? `/${forcedLang}/${seoConfig.slug}`
          : `/${seoConfig.slug}`
        : `/tools/${tool.section}/${tool.slug}`;

      applyPageSeo({
        title: seoLocale ? seoLocale.title : t(tool.seo.titleAr, tool.seo.titleEn),
        description: seoLocale
          ? seoLocale.description
          : t(tool.seo.descriptionAr, tool.seo.descriptionEn),
        keywords: seoLocale ? seoLocale.keywords : undefined,
        canonicalPath,
        hreflangPaths: seoConfig
          ? {
              ar: `/ar/${seoConfig.slug}`,
              en: `/en/${seoConfig.slug}`,
              xDefault: `/${seoConfig.slug}`,
            }
          : undefined,
        lang: effectiveLang,
        robots: 'index, follow',
        structuredData: buildToolStructuredData(
          tool,
          section,
          effectiveLang,
          window.location.origin,
          seoConfig,
          forcedLang
        ),
      });
    } else if (typeof window !== 'undefined') {
      applyPageSeo({
        title: t('الأداة غير موجودة | Image Solutions – حلول الصور', 'Tool Not Found | Image Solutions'),
        description: t('تعذّر العثور على صفحة الأداة المطلوبة.', 'The requested tool page could not be found.'),
        canonicalPath: sectionId && slug ? `/tools/${sectionId}/${slug}` : slug ? `/${slug}` : '/',
        lang,
        robots: 'noindex, follow',
      });
    }
  }, [tool, section, seoConfig, forcedLang, lang, t, sectionId, slug]);

  if (!tool || !section) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-16 text-center md:px-8">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">
          {t('الأداة غير موجودة', 'Tool Not Found')}
        </h1>
        <Link
          to="/"
          className="mt-4 inline-flex rounded-lg brand-gradient px-5 py-2.5 text-sm font-semibold text-white"
        >
          {t('العودة للرئيسية', 'Back to Home')}
        </Link>
      </div>
    );
  }

  const relatedTools = tool.relatedToolIds
    .map((id) => TOOLS.find((candidate) => candidate.id === id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const seoLocale = seoConfig ? (lang === 'ar' ? seoConfig.ar : seoConfig.en) : null;

  const renderWorkspace = () => {
    if (tool.status !== 'available') {
      return (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
          <Clock className="mx-auto h-10 w-10 text-amber-500" />
          <h2 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
            {t('هذه الأداة قيد التخطيط والجدولة', 'This tool is scheduled on our roadmap')}
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
            {t(tool.longDescAr, tool.longDescEn)}
          </p>
          <p className="mt-3 text-xs text-[var(--text-secondary)]">
            {t(
              'التزامًا بمعايير الجودة، لا نعرض أزرارًا شكلية لأداة قبل بناء محركها الحقيقي واختباره.',
              'Following our quality standards, we never present mock buttons for unbuilt engines.'
            )}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/sections/image"
              className="inline-flex min-h-[42px] items-center rounded-lg brand-gradient px-5 py-2 text-sm font-semibold text-white"
            >
              {t('استكشف أدوات الصور النشطة الآن', 'Explore Active Image Tools')}
            </Link>
            {tool.categoryEn === 'Upcoming AI Tools' && (
              <Link
                to="/ai-governance"
                className="inline-flex min-h-[42px] items-center rounded-lg border border-[var(--btn-primary)] bg-[var(--bg-page)] px-5 py-2 text-sm font-semibold text-[var(--accent-text)] hover:bg-[var(--bg-elevated)]"
              >
                {t('عرض مصفوفة قرارات الذكاء الاصطناعي والتراخيص', 'View AI Governance & Licensing Matrix')}
              </Link>
            )}
            {(() => {
              const firstActiveRelated = relatedTools.find((r) => r.status === 'available');
              if (!firstActiveRelated) return null;
              return (
                <Link
                  to={getToolSeoHref(firstActiveRelated, forcedLang)}
                  className="inline-flex min-h-[42px] items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-5 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  {t(
                    `جرّب البديل المتاح: ${firstActiveRelated.nameAr}`,
                    `Try Active Tool: ${firstActiveRelated.nameEn}`
                  )}
                </Link>
              );
            })()}
          </div>
        </div>
      );
    }

    if (tool.workbenchMode === 'batch') {
      return <BatchWorkbench />;
    }

    if (tool.workbenchMode === 'collage') {
      return <CollageWorkbench />;
    }

    if (tool.workbenchMode === 'convert') {
      return (
        <ConvertWorkbench
          initialTargetFormat={seoConfig?.workbenchPreset?.targetFormat}
          sourceFormatHint={seoConfig?.workbenchPreset?.sourceFormatHint}
        />
      );
    }

    if (tool.workbenchMode === 'ai-generate') {
      return <AiImageGenerator />;
    }

    if (tool.workbenchMode === 'exif-remove') {
      return <ExifRemoverWorkbench />;
    }

    if (tool.workbenchMode === 'color-extract') {
      return <ColorExtractorWorkbench />;
    }

    if (tool.workbenchMode === 'favicon-gen') {
      return <FaviconGeneratorWorkbench />;
    }

    if (tool.workbenchMode === 'solid-bg-remove') {
      return <SolidBgRemoverWorkbench />;
    }

    if (tool.workbenchMode === 'shadow-mockup') {
      return <ShadowMockupWorkbench />;
    }

    if (tool.workbenchMode === 'grid-splitter') {
      return <GridSplitterWorkbench />;
    }

    if (tool.workbenchMode === 'sketch-pixel') {
      return <SketchAndPixelWorkbench />;
    }

    if (tool.workbenchMode === 'qr-logo') {
      return <QrCodeLogoWorkbench />;
    }

    if (tool.workbenchMode === 'image-compare') {
      return <ImageCompareWorkbench />;
    }

    if (tool.workbenchMode === 'image-base64') {
      return <Base64ImageWorkbench />;
    }

    if (tool.workbenchMode === 'pdf-merge') {
      return <PdfPagesWorkbench initialTab="merge" />;
    }

    if (tool.workbenchMode === 'pdf-split') {
      return <PdfPagesWorkbench initialTab="split" />;
    }

    if (tool.workbenchMode === 'pdf-organize') {
      return <PdfPagesWorkbench initialTab="organize" />;
    }

    if (tool.workbenchMode === 'images-to-pdf') {
      return <PdfImagesWorkbench initialTab="images-to-pdf" />;
    }

    if (tool.workbenchMode === 'pdf-to-images') {
      return <PdfImagesWorkbench initialTab="pdf-to-images" />;
    }

    if (tool.workbenchMode === 'pdf-compress') {
      return <PdfOptimizeWorkbench initialTab="compress" />;
    }

    if (tool.workbenchMode === 'pdf-stamp-crop') {
      return <PdfOptimizeWorkbench initialTab="stamp-crop" />;
    }

    if (tool.workbenchMode === 'pdf-editor') {
      return <PdfEditorWorkbench initialTab="edit" />;
    }

    if (tool.workbenchMode === 'pdf-sign') {
      return <PdfEditorWorkbench initialTab="sign" />;
    }

    if (tool.workbenchMode === 'pdf-extract-search') {
      return <PdfExtractWorkbench initialTab="search" />;
    }

    if (tool.workbenchMode === 'pdf-extract-tables') {
      return <PdfExtractWorkbench initialTab="tables" />;
    }

    if (tool.workbenchMode === 'pdf-protect-unlock') {
      return <PdfSecurityWorkbench initialTab="protect" />;
    }

    if (tool.workbenchMode === 'pdf-redact-clean') {
      return <PdfSecurityWorkbench initialTab="redact" />;
    }

    if (tool.workbenchMode === 'pdf-compare') {
      return <PdfSecurityWorkbench initialTab="compare" />;
    }

    if (tool.workbenchMode === 'pdf-office-word') {
      return (
        <PdfOfficeWorkbench
          initialPair={seoConfig?.workbenchPreset?.pdfOfficePair ?? 'word'}
          initialDirection={seoConfig?.workbenchPreset?.pdfOfficeDirection ?? 'office-to-pdf'}
        />
      );
    }

    if (tool.workbenchMode === 'pdf-office-excel') {
      return (
        <PdfOfficeWorkbench
          initialPair={seoConfig?.workbenchPreset?.pdfOfficePair ?? 'excel'}
          initialDirection={seoConfig?.workbenchPreset?.pdfOfficeDirection ?? 'office-to-pdf'}
        />
      );
    }

    if (tool.workbenchMode === 'pdf-office-ppt-html') {
      return (
        <PdfOfficeWorkbench
          initialPair={seoConfig?.workbenchPreset?.pdfOfficePair ?? 'powerpoint'}
          initialDirection={seoConfig?.workbenchPreset?.pdfOfficeDirection ?? 'office-to-pdf'}
        />
      );
    }

    if (tool.workbenchMode === 'file-csv-json') {
      return <FileSimpleWorkbench initialMode="csv-json" />;
    }

    if (tool.workbenchMode === 'file-txt-markdown') {
      return <FileSimpleWorkbench initialMode="txt-markdown" />;
    }

    if (tool.workbenchMode === 'file-metadata') {
      return <FileSimpleWorkbench initialMode="metadata" />;
    }

    if (tool.workbenchMode === 'file-office-pdf') {
      return <FileOfficeWorkbench initialMode="office-pdf-images" />;
    }

    if (tool.workbenchMode === 'file-opendocument') {
      return <FileOfficeWorkbench initialMode="opendocument" />;
    }

    if (tool.workbenchMode === 'file-csv-xlsx') {
      return <FileOfficeWorkbench initialMode="csv-xlsx" />;
    }

    if (tool.workbenchMode === 'file-archive-manager') {
      return <FileStage3Workbench initialMode="archive-manager" />;
    }

    if (tool.workbenchMode === 'file-epub-converter') {
      return <FileStage3Workbench initialMode="epub-converter" />;
    }

    if (tool.workbenchMode === 'file-data-formats') {
      return <FileStage3Workbench initialMode="data-formats" />;
    }

    if (tool.workbenchMode === 'file-sql-converter') {
      return <FileStage4Workbench initialMode="sql-converter" />;
    }

    if (tool.workbenchMode === 'file-subtitle-converter') {
      return <FileStage4Workbench initialMode="subtitle-converter" />;
    }

    if (tool.workbenchMode === 'file-hash-compare') {
      return (
        <FileStage4Workbench
          initialMode="hash-compare"
          initialHashSubMode={seoConfig?.workbenchPreset?.fileStage4SubMode ?? 'checksum'}
        />
      );
    }

    return <ImageWorkbench initialTab={(tool.workbenchMode as WorkbenchTab) ?? 'resize'} />;
  };

  const homeHref = forcedLang ? `/${forcedLang}` : '/';
  const sectionHref = forcedLang ? `/${forcedLang}/sections/${section.id}` : `/sections/${section.id}`;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 md:px-8 md:py-10">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
        <Link to={homeHref} className="hover:text-[var(--text-primary)] hover:underline">
          {t('الرئيسية', 'Home')}
        </Link>
        <span>/</span>
        <Link to={sectionHref} className="hover:text-[var(--text-primary)] hover:underline">
          {t(section.nameAr, section.nameEn)}
        </Link>
        <span>/</span>
        <span className="font-semibold text-[var(--text-primary)]">
          {seoLocale ? seoLocale.name : t(tool.nameAr, tool.nameEn)}
        </span>
      </nav>

      {/* Tool Heading & Summary Specs */}
      <header className="mb-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
          <span className="font-semibold text-[var(--accent-text)]">{t(tool.categoryAr, tool.categoryEn)}</span>
          <span aria-hidden="true">·</span>
          <span>
            {tool.engineLocation === 'browser'
              ? t('معالجة محلية في المتصفح', 'Local Browser Engine')
              : tool.engineLocation === 'server'
              ? t('معالجة عبر الخادم الآمن', 'Server Engine')
              : t('مجدولة لاحقًا', 'Scheduled')}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            {t(`آخر تحقق: ${tool.lastVerified}`, `Verified: ${tool.lastVerified}`)}
          </span>
        </div>

        {seoConfig ? (
          <p className="mt-2.5 text-2xl md:text-3xl font-bold text-[var(--text-primary)]">
            {seoLocale?.name}
          </p>
        ) : (
          <h1 className="mt-2.5 text-3xl md:text-4xl font-bold text-[var(--text-primary)]">
            {t(tool.nameAr, tool.nameEn)}
          </h1>
        )}
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-[var(--text-secondary)]">
          {seoLocale ? seoLocale.intro : t(tool.longDescAr, tool.longDescEn)}
        </p>

        {/* Clear Structured Formats & Limits Summary Strip */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              <FileCheck2 className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>{t('صيغ الإدخال المدعومة', 'Input Formats')}</span>
            </div>
            <p className="mt-1 font-mono-tabular text-xs font-bold text-[var(--text-primary)]">
              {tool.supportedInputFormats.join(' · ')}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              <FileCheck2 className="h-3.5 w-3.5 text-emerald-500" />
              <span>{t('صيغ الإخراج والتصدير', 'Output Formats')}</span>
            </div>
            <p className="mt-1 font-mono-tabular text-xs font-bold text-[var(--text-primary)]">
              {tool.supportedOutputFormats.join(' · ')}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              <HardDrive className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>{t('الحد الأقصى لحجم الملف', 'Max File Limit')}</span>
            </div>
            <p className="mt-1 font-mono-tabular text-xs font-bold text-[var(--text-primary)]">
              {tool.maxFileSizeMB > 0
                ? t(`${tool.maxFileSizeMB} ميجابايت للملف`, `${tool.maxFileSizeMB} MB per file`)
                : t('إدخال نصي (حتى 2000 حرف)', 'Text prompt (up to 2000 chars)')}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              <span>{t('الخصوصية ومكان التنفيذ', 'Execution & Privacy')}</span>
            </div>
            <p className="mt-1 text-xs font-bold text-[var(--text-primary)]">
              {tool.engineLocation === 'browser'
                ? t('محلي 100% — ملفك لا يغادر جهازك', '100% Local — Zero Server Uploads')
                : tool.engineLocation === 'server'
                ? t('معالجة خادمية معزولة (store: false)', 'Stateless Server API (store: false)')
                : t('قيد الجدولة في خارطة الطريق', 'Scheduled Roadmap Tool')}
            </p>
          </div>
        </div>
      </header>

      {/* Workspace / Upload Area */}
      {renderWorkspace()}

      {/* Interactive Before & After Example (for active tools) */}
      <ToolBeforeAfterShowcase tool={tool} />

      {seoConfig ? (
        <ToolSeoSection seoConfig={seoConfig} tool={tool} langPrefix={forcedLang} />
      ) : (
        <>
          {/* Legacy Steps, Features, Limitations (for tools pending Batch 2 & 3) */}
          {tool.status === 'available' ? (
            <section className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  {t('طريقة الاستخدام خطوة بخطوة', 'Step-by-Step Guide')}
                </h2>
                <ol className="mt-4 space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {(t('ar', 'en') === 'ar' ? tool.stepsAr : tool.stepsEn).map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                        {idx + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  {t('المميزات الفعلية', 'Key Capabilities')}
                </h2>
                <ul className="mt-4 space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {(t('ar', 'en') === 'ar' ? tool.featuresAr : tool.featuresEn).map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  {t('الصيغ والقيود الحالية', 'Formats & Limitations')}
                </h2>
                <div className="mt-4 space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                  <p className="font-mono-tabular text-xs text-[var(--text-primary)]">
                    {t('الإخراج:', 'Output:')} {tool.supportedOutputFormats.join(' · ')}
                  </p>
                  {(t('ar', 'en') === 'ar' ? tool.limitationsAr : tool.limitationsEn).map((lim, idx) => (
                    <div key={idx} className="flex items-start gap-2.5">
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                      <span>{lim}</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          ) : (
            <section className="mt-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                {t('تفاصيل المرحلة والقيود الحالية', 'Roadmap Stage & Limitations')}
              </h2>
              <div className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
                {(t('ar', 'en') === 'ar' ? tool.limitationsAr : tool.limitationsEn).map((lim, idx) => (
                  <div key={idx} className="flex items-start gap-2.5">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                    <span>{lim}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 10 Opposite-Box FAQs */}
          <FaqOppositeGrid faqs={tool.faqs} toolNameAr={tool.nameAr} toolNameEn={tool.nameEn} />

          {/* Related Tools */}
          {relatedTools.length > 0 && (
            <section className="mt-14">
              <h2 className="text-2xl font-bold text-[var(--text-primary)]">
                {t('أدوات ذات صلة', 'Related Tools')}
              </h2>
              <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {relatedTools.map((rel) => (
                  <ToolCard key={rel.id} tool={rel} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
