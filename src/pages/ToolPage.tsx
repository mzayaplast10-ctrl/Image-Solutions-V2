import { Suspense, lazy, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, FileCheck2, HardDrive, Info, ShieldCheck, Star } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ShareToolMenu } from '../components/workspace/ShareToolMenu.tsx';
import type { WorkbenchTab } from '../components/workspace/ImageWorkbench.tsx';

const AiImageGenerator = lazy(() =>
  import('../components/workspace/AiImageGenerator.tsx').then((m) => ({ default: m.AiImageGenerator }))
);
const Base64ImageWorkbench = lazy(() =>
  import('../components/workspace/Base64ImageWorkbench.tsx').then((m) => ({ default: m.Base64ImageWorkbench }))
);
const BatchWorkbench = lazy(() =>
  import('../components/workspace/BatchWorkbench.tsx').then((m) => ({ default: m.BatchWorkbench }))
);
const CollageWorkbench = lazy(() =>
  import('../components/workspace/CollageWorkbench.tsx').then((m) => ({ default: m.CollageWorkbench }))
);
const ColorExtractorWorkbench = lazy(() =>
  import('../components/workspace/ColorExtractorWorkbench.tsx').then((m) => ({ default: m.ColorExtractorWorkbench }))
);
const ConvertWorkbench = lazy(() =>
  import('../components/workspace/ConvertWorkbench.tsx').then((m) => ({ default: m.ConvertWorkbench }))
);
const ExifRemoverWorkbench = lazy(() =>
  import('../components/workspace/ExifRemoverWorkbench.tsx').then((m) => ({ default: m.ExifRemoverWorkbench }))
);
const FaviconGeneratorWorkbench = lazy(() =>
  import('../components/workspace/FaviconGeneratorWorkbench.tsx').then((m) => ({ default: m.FaviconGeneratorWorkbench }))
);
const GridSplitterWorkbench = lazy(() =>
  import('../components/workspace/GridSplitterWorkbench.tsx').then((m) => ({ default: m.GridSplitterWorkbench }))
);
const ImageCompareWorkbench = lazy(() =>
  import('../components/workspace/ImageCompareWorkbench.tsx').then((m) => ({ default: m.ImageCompareWorkbench }))
);
const ImageToLinkWorkbench = lazy(() =>
  import('../components/workspace/ImageToLinkWorkbench.tsx').then((m) => ({ default: m.ImageToLinkWorkbench }))
);
const ImageWorkbench = lazy(() =>
  import('../components/workspace/ImageWorkbench.tsx').then((m) => ({ default: m.ImageWorkbench }))
);
const QrCodeLogoWorkbench = lazy(() =>
  import('../components/workspace/QrCodeLogoWorkbench.tsx').then((m) => ({ default: m.QrCodeLogoWorkbench }))
);
const ShadowMockupWorkbench = lazy(() =>
  import('../components/workspace/ShadowMockupWorkbench.tsx').then((m) => ({ default: m.ShadowMockupWorkbench }))
);
const SiteImageAuditWorkbench = lazy(() =>
  import('../components/workspace/SiteImageAuditWorkbench.tsx').then((m) => ({ default: m.SiteImageAuditWorkbench }))
);
const SketchAndPixelWorkbench = lazy(() =>
  import('../components/workspace/SketchAndPixelWorkbench.tsx').then((m) => ({ default: m.SketchAndPixelWorkbench }))
);
const SolidBgRemoverWorkbench = lazy(() =>
  import('../components/workspace/SolidBgRemoverWorkbench.tsx').then((m) => ({ default: m.SolidBgRemoverWorkbench }))
);
const PdfPagesWorkbench = lazy(() =>
  import('../components/workspace/PdfPagesWorkbench.tsx').then((m) => ({ default: m.PdfPagesWorkbench }))
);
const PdfImagesWorkbench = lazy(() =>
  import('../components/workspace/PdfImagesWorkbench.tsx').then((m) => ({ default: m.PdfImagesWorkbench }))
);
const PdfOptimizeWorkbench = lazy(() =>
  import('../components/workspace/PdfOptimizeWorkbench.tsx').then((m) => ({ default: m.PdfOptimizeWorkbench }))
);
const PdfEditorWorkbench = lazy(() =>
  import('../components/workspace/PdfEditorWorkbench.tsx').then((m) => ({ default: m.PdfEditorWorkbench }))
);
const PdfExtractWorkbench = lazy(() =>
  import('../components/workspace/PdfExtractWorkbench.tsx').then((m) => ({ default: m.PdfExtractWorkbench }))
);
const PdfSecurityWorkbench = lazy(() =>
  import('../components/workspace/PdfSecurityWorkbench.tsx').then((m) => ({ default: m.PdfSecurityWorkbench }))
);
const PdfOfficeWorkbench = lazy(() =>
  import('../components/workspace/PdfOfficeWorkbench.tsx').then((m) => ({ default: m.PdfOfficeWorkbench }))
);
const FileSimpleWorkbench = lazy(() =>
  import('../components/workspace/FileSimpleWorkbench.tsx').then((m) => ({ default: m.FileSimpleWorkbench }))
);
const FileOfficeWorkbench = lazy(() =>
  import('../components/workspace/FileOfficeWorkbench.tsx').then((m) => ({ default: m.FileOfficeWorkbench }))
);
const FileStage3Workbench = lazy(() =>
  import('../components/workspace/FileStage3Workbench.tsx').then((m) => ({ default: m.FileStage3Workbench }))
);
const FileStage4Workbench = lazy(() =>
  import('../components/workspace/FileStage4Workbench.tsx').then((m) => ({ default: m.FileStage4Workbench }))
);
const TextSolutionsWorkbench = lazy(() =>
  import('../components/workspace/TextSolutionsWorkbench.tsx').then((m) => ({ default: m.TextSolutionsWorkbench }))
);
const TextStage2Workbench = lazy(() =>
  import('../components/workspace/TextStage2Workbench.tsx').then((m) => ({ default: m.TextStage2Workbench }))
);
const FlattenPdfWorkbench = lazy(() =>
  import('../components/workspace/FlattenPdfWorkbench.tsx').then((m) => ({ default: m.FlattenPdfWorkbench }))
);
const JsonToolWorkbench = lazy(() =>
  import('../components/workspace/JsonToolWorkbench.tsx').then((m) => ({ default: m.JsonToolWorkbench }))
);
const PasswordToolWorkbench = lazy(() =>
  import('../components/workspace/PasswordToolWorkbench.tsx').then((m) => ({ default: m.PasswordToolWorkbench }))
);
const QrBarcodeReaderWorkbench = lazy(() =>
  import('../components/workspace/QrBarcodeReaderWorkbench.tsx').then((m) => ({ default: m.QrBarcodeReaderWorkbench }))
);
const RegexTesterWorkbench = lazy(() =>
  import('../components/workspace/RegexTesterWorkbench.tsx').then((m) => ({ default: m.RegexTesterWorkbench }))
);
const UnixTimestampWorkbench = lazy(() =>
  import('../components/workspace/UnixTimestampWorkbench.tsx').then((m) => ({ default: m.UnixTimestampWorkbench }))
);
const FakeDataGeneratorWorkbench = lazy(() =>
  import('../components/workspace/FakeDataGeneratorWorkbench.tsx').then((m) => ({ default: m.FakeDataGeneratorWorkbench }))
);
const InvoiceQuoteWorkbench = lazy(() =>
  import('../components/workspace/InvoiceQuoteWorkbench.tsx').then((m) => ({ default: m.InvoiceQuoteWorkbench }))
);
const CvResumeBuilderWorkbench = lazy(() =>
  import('../components/workspace/CvResumeBuilderWorkbench.tsx').then((m) => ({ default: m.CvResumeBuilderWorkbench }))
);
const CsvListCleanerWorkbench = lazy(() =>
  import('../components/workspace/CsvListCleanerWorkbench.tsx').then((m) => ({ default: m.CsvListCleanerWorkbench }))
);
const LiveMarkdownWorkbench = lazy(() =>
  import('../components/workspace/LiveMarkdownWorkbench.tsx').then((m) => ({ default: m.LiveMarkdownWorkbench }))
);
const VideoToAudioWorkbench = lazy(() =>
  import('../components/workspace/VideoToAudioWorkbench.tsx').then((m) => ({ default: m.VideoToAudioWorkbench }))
);
const UrlJwtInspectorWorkbench = lazy(() =>
  import('../components/workspace/UrlJwtInspectorWorkbench.tsx').then((m) => ({ default: m.UrlJwtInspectorWorkbench }))
);
const WhatsAppStickerWorkbench = lazy(() =>
  import('../components/workspace/WhatsAppStickerWorkbench.tsx').then((m) => ({ default: m.WhatsAppStickerWorkbench }))
);
const PhotoColorizerWorkbench = lazy(() =>
  import('../components/workspace/PhotoColorizerWorkbench.tsx').then((m) => ({ default: m.PhotoColorizerWorkbench }))
);
const PassportPhotoWorkbench = lazy(() =>
  import('../components/workspace/PassportPhotoWorkbench.tsx').then((m) => ({ default: m.PassportPhotoWorkbench }))
);
const ImagesToGifWorkbench = lazy(() =>
  import('../components/workspace/ImagesToGifWorkbench.tsx').then((m) => ({ default: m.ImagesToGifWorkbench }))
);
const SignatureMakerWorkbench = lazy(() =>
  import('../components/workspace/SignatureMakerWorkbench.tsx').then((m) => ({ default: m.SignatureMakerWorkbench }))
);
const AudioTrimmerWorkbench = lazy(() =>
  import('../components/workspace/AudioTrimmerWorkbench.tsx').then((m) => ({ default: m.AudioTrimmerWorkbench }))
);
const TearOffFlyerWorkbench = lazy(() =>
  import('../components/workspace/TearOffFlyerWorkbench.tsx').then((m) => ({ default: m.TearOffFlyerWorkbench }))
);
const ExcelTableStudioWorkbench = lazy(() =>
  import('../components/workspace/ExcelTableStudioWorkbench.tsx').then((m) => ({ default: m.ExcelTableStudioWorkbench }))
);
const ColorContrastWorkbench = lazy(() =>
  import('../components/workspace/ColorContrastWorkbench.tsx').then((m) => ({ default: m.ColorContrastWorkbench }))
);
const ImageColorPickerWorkbench = lazy(() =>
  import('../components/workspace/ImageColorPickerWorkbench.tsx').then((m) => ({ default: m.ImageColorPickerWorkbench }))
);
const ColorPaletteGeneratorWorkbench = lazy(() =>
  import('../components/workspace/ColorPaletteGeneratorWorkbench.tsx').then((m) => ({ default: m.ColorPaletteGeneratorWorkbench }))
);
const CssGradientGeneratorWorkbench = lazy(() =>
  import('../components/workspace/CssGradientGeneratorWorkbench.tsx').then((m) => ({ default: m.CssGradientGeneratorWorkbench }))
);
const ColorWheelMeaningsWorkbench = lazy(() =>
  import('../components/workspace/ColorWheelMeaningsWorkbench.tsx').then((m) => ({ default: m.ColorWheelMeaningsWorkbench }))
);
const ColorConverterShadesWorkbench = lazy(() =>
  import('../components/workspace/ColorConverterShadesWorkbench.tsx').then((m) => ({ default: m.ColorConverterShadesWorkbench }))
);
const MeshGradientGlassWorkbench = lazy(() =>
  import('../components/workspace/MeshGradientGlassWorkbench.tsx').then((m) => ({ default: m.MeshGradientGlassWorkbench }))
);
const ColorMixerMatcherWorkbench = lazy(() =>
  import('../components/workspace/ColorMixerMatcherWorkbench.tsx').then((m) => ({ default: m.ColorMixerMatcherWorkbench }))
);
const UiThemeGeneratorWorkbench = lazy(() =>
  import('../components/workspace/UiThemeGeneratorWorkbench.tsx').then((m) => ({ default: m.UiThemeGeneratorWorkbench }))
);
const ColorReplacerDuotoneWorkbench = lazy(() =>
  import('../components/workspace/ColorReplacerDuotoneWorkbench.tsx').then((m) => ({ default: m.ColorReplacerDuotoneWorkbench }))
);
import {
  ColorConverterIcon,
  ColorMixerIcon,
  ColorReplacerIcon,
  ColorWheelIcon,
  ContrastCheckerIcon,
  GradientGeneratorIcon,
  ImageColorPickerIcon,
  MeshGradientIcon,
  PaletteGeneratorIcon,
  UiThemeGeneratorIcon,
} from '../components/icons/ColorDesignIcons.tsx';
import {
  AnimatedGifMakerIcon,
  FaviconGeneratorIcon,
} from '../components/icons/ImageToolIcons.tsx';
import {
  BgPatternIcon,
  BoxShadowIcon,
} from '../components/icons/DesignStudioExtraIcons.tsx';
const BoxShadowNeumorphismWorkbench = lazy(() =>
  import('../components/workspace/BoxShadowNeumorphismWorkbench.tsx').then((m) => ({
    default: m.BoxShadowNeumorphismWorkbench,
  }))
);
const BgPatternGeneratorWorkbench = lazy(() =>
  import('../components/workspace/BgPatternGeneratorWorkbench.tsx').then((m) => ({
    default: m.BgPatternGeneratorWorkbench,
  }))
);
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
  const { lang, setLang, t, isFavorite, toggleFavorite, recordRecentTool } = useApp();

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

  useEffect(() => {
    if (tool && tool.status === 'available') {
      recordRecentTool(tool.id);
    }
  }, [tool, recordRecentTool]);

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

    if (tool.workbenchMode === 'site-image-audit') {
      return <SiteImageAuditWorkbench />;
    }

    if (tool.workbenchMode === 'image-to-link') {
      return <ImageToLinkWorkbench />;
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

    if (tool.workbenchMode === 'text-word-counter') {
      return <TextSolutionsWorkbench mode="word-counter" />;
    }

    if (tool.workbenchMode === 'text-cleaner') {
      return <TextSolutionsWorkbench mode="text-cleaner" />;
    }

    if (tool.workbenchMode === 'text-diff') {
      return <TextSolutionsWorkbench mode="text-diff" />;
    }

    if (tool.workbenchMode === 'text-case') {
      return <TextSolutionsWorkbench mode="text-case" />;
    }

    if (tool.workbenchMode === 'text-ocr') {
      return <TextStage2Workbench mode="ocr" />;
    }

    if (tool.workbenchMode === 'text-lorem') {
      return <TextStage2Workbench mode="lorem" />;
    }

    if (tool.workbenchMode === 'text-codec') {
      return <TextStage2Workbench mode="codec" />;
    }

    if (tool.workbenchMode === 'text-extractor') {
      return <TextStage2Workbench mode="extractor" />;
    }

    if (tool.workbenchMode === 'pdf-flatten') {
      return <FlattenPdfWorkbench />;
    }

    if (tool.workbenchMode === 'json-formatter') {
      return <JsonToolWorkbench />;
    }

    if (tool.workbenchMode === 'file-password-generator') {
      return <PasswordToolWorkbench />;
    }

    if (tool.workbenchMode === 'qr-barcode-reader') {
      return <QrBarcodeReaderWorkbench />;
    }

    if (tool.workbenchMode === 'text-regex-tester') {
      return <RegexTesterWorkbench />;
    }

    if (tool.workbenchMode === 'file-unix-timestamp') {
      return <UnixTimestampWorkbench />;
    }

    if (tool.workbenchMode === 'file-fake-data') {
      return <FakeDataGeneratorWorkbench />;
    }

    if (tool.workbenchMode === 'pdf-invoice-quote') {
      return <InvoiceQuoteWorkbench />;
    }

    if (tool.workbenchMode === 'pdf-cv-builder') {
      return <CvResumeBuilderWorkbench />;
    }

    if (tool.workbenchMode === 'file-csv-list-cleaner') {
      return <CsvListCleanerWorkbench />;
    }

    if (tool.workbenchMode === 'text-live-markdown') {
      return <LiveMarkdownWorkbench />;
    }

    if (tool.workbenchMode === 'file-video-to-audio') {
      return <VideoToAudioWorkbench />;
    }

    if (tool.workbenchMode === 'text-url-jwt-inspector') {
      return <UrlJwtInspectorWorkbench />;
    }

    if (tool.workbenchMode === 'image-whatsapp-sticker') {
      return <WhatsAppStickerWorkbench />;
    }

    if (tool.workbenchMode === 'image-photo-colorizer') {
      return <PhotoColorizerWorkbench />;
    }

    if (tool.workbenchMode === 'image-passport-photo') {
      return <PassportPhotoWorkbench />;
    }

    if (tool.workbenchMode === 'image-gif-maker') {
      return <ImagesToGifWorkbench />;
    }

    if (tool.workbenchMode === 'image-signature-maker') {
      return <SignatureMakerWorkbench />;
    }

    if (tool.workbenchMode === 'file-audio-trimmer') {
      return <AudioTrimmerWorkbench />;
    }

    if (tool.workbenchMode === 'image-tear-off-flyer') {
      return <TearOffFlyerWorkbench />;
    }

    if (tool.workbenchMode === 'excel-table-studio') {
      return <ExcelTableStudioWorkbench />;
    }

    if (tool.workbenchMode === 'color-contrast-checker') {
      return <ColorContrastWorkbench />;
    }

    if (tool.workbenchMode === 'image-color-picker') {
      return <ImageColorPickerWorkbench />;
    }

    if (tool.workbenchMode === 'color-palette-generator') {
      return <ColorPaletteGeneratorWorkbench />;
    }

    if (tool.workbenchMode === 'css-gradient-generator') {
      return <CssGradientGeneratorWorkbench />;
    }

    if (tool.workbenchMode === 'color-wheel-meanings') {
      return <ColorWheelMeaningsWorkbench />;
    }

    if (tool.workbenchMode === 'color-converter-shades') {
      return <ColorConverterShadesWorkbench />;
    }

    if (tool.workbenchMode === 'mesh-gradient-glass') {
      return <MeshGradientGlassWorkbench />;
    }

    if (tool.workbenchMode === 'color-mixer-matcher') {
      return <ColorMixerMatcherWorkbench />;
    }

    if (tool.workbenchMode === 'ui-theme-generator') {
      return <UiThemeGeneratorWorkbench />;
    }

    if (tool.workbenchMode === 'color-replacer-duotone') {
      return <ColorReplacerDuotoneWorkbench />;
    }

    if (tool.workbenchMode === 'box-shadow-neumorphism') {
      return <BoxShadowNeumorphismWorkbench />;
    }

    if (tool.workbenchMode === 'svg-background-pattern') {
      return <BgPatternGeneratorWorkbench />;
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

        <div className="mt-2.5 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {tool.iconName === 'ColorContrastCustom' && (
              <ContrastCheckerIcon className="h-11 w-11 shrink-0 drop-shadow-sm" />
            )}
            {tool.iconName === 'ImageColorPickerCustom' && (
              <ImageColorPickerIcon className="h-11 w-11 shrink-0 drop-shadow-sm" />
            )}
            {tool.iconName === 'PaletteGeneratorCustom' && (
              <PaletteGeneratorIcon className="h-11 w-11 shrink-0 drop-shadow-sm" />
            )}
            {tool.iconName === 'GradientGeneratorCustom' && (
              <GradientGeneratorIcon className="h-11 w-11 shrink-0 drop-shadow-sm" />
            )}
            {tool.iconName === 'ColorWheelCustom' && (
              <ColorWheelIcon className="h-11 w-11 shrink-0 drop-shadow-sm" />
            )}
            {tool.iconName === 'ColorConverterCustom' && (
              <ColorConverterIcon className="h-11 w-11 shrink-0 drop-shadow-sm" />
            )}
            {tool.iconName === 'MeshGradientCustom' && (
              <MeshGradientIcon className="h-11 w-11 shrink-0 drop-shadow-sm" />
            )}
            {tool.iconName === 'ColorMixerCustom' && (
              <ColorMixerIcon className="h-11 w-11 shrink-0 drop-shadow-sm" />
            )}
            {tool.iconName === 'UiThemeGeneratorCustom' && (
              <UiThemeGeneratorIcon className="h-11 w-11 shrink-0 drop-shadow-sm" />
            )}
            {tool.iconName === 'ColorReplacerCustom' && (
              <ColorReplacerIcon className="h-11 w-11 shrink-0 drop-shadow-sm" />
            )}
            {tool.iconName === 'AnimatedGifCustom' && (
              <AnimatedGifMakerIcon className="h-11 w-11 shrink-0 drop-shadow-sm" />
            )}
            {tool.iconName === 'FaviconGeneratorCustom' && (
              <FaviconGeneratorIcon className="h-11 w-11 shrink-0 drop-shadow-sm" />
            )}
            {tool.iconName === 'BoxShadowCustom' && (
              <BoxShadowIcon className="h-11 w-11 shrink-0 drop-shadow-sm" />
            )}
            {tool.iconName === 'BgPatternCustom' && (
              <BgPatternIcon className="h-11 w-11 shrink-0 drop-shadow-sm" />
            )}
            {seoConfig ? (
              <p className="text-2xl md:text-3xl font-bold text-[var(--text-primary)]">
                {seoLocale?.name}
              </p>
            ) : (
              <h1 className="text-3xl md:text-4xl font-bold text-[var(--text-primary)]">
                {t(tool.nameAr, tool.nameEn)}
              </h1>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => toggleFavorite(tool.id)}
              aria-pressed={isFavorite(tool.id)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                isFavorite(tool.id)
                  ? 'border-amber-400/50 bg-amber-400/15 text-amber-400 hover:bg-amber-400/25'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-amber-400/50 hover:text-amber-400'
              }`}
            >
              <Star className={`h-3.5 w-3.5 ${isFavorite(tool.id) ? 'fill-amber-400' : ''}`} />
              <span>{isFavorite(tool.id) ? t('في المفضلة', 'Saved') : t('حفظ بالمفضلة', 'Favorite')}</span>
            </button>
            <ShareToolMenu
              title={seoLocale ? seoLocale.name : t(tool.nameAr, tool.nameEn)}
              shareText={t(
                `جرّب أداة «${seoLocale ? seoLocale.name : tool.nameAr}» المجانية محلياً في المتصفح`,
                `Try "${seoLocale ? seoLocale.name : tool.nameEn}" free directly in your browser`
              )}
              compact
              className="shrink-0"
            />
          </div>
        </div>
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
      <Suspense
        fallback={
          <div
            role="status"
            aria-live="polite"
            className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center"
          >
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--border-subtle)] border-t-[var(--btn-primary)]" />
            <p className="text-sm font-medium text-[var(--text-secondary)]">
              {t('جاري تحميل مساحة عمل الأداة...', 'Loading tool workspace...')}
            </p>
          </div>
        }
      >
        {renderWorkspace()}
      </Suspense>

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
                  {(lang === 'ar' ? tool.stepsAr : tool.stepsEn).map((step, idx) => (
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
                  {(lang === 'ar' ? tool.featuresAr : tool.featuresEn).map((feat, idx) => (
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
                  {(lang === 'ar' ? tool.limitationsAr : tool.limitationsEn).map((lim, idx) => (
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
                {(lang === 'ar' ? tool.limitationsAr : tool.limitationsEn).map((lim, idx) => (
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
                  <ToolCard key={rel.id} tool={rel} langPrefix={forcedLang} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
