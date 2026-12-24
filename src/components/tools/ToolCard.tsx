import { Link, useLocation } from 'react-router-dom';
import { extractLangPrefix } from '../../i18n/languages.ts';
import { getLocalizedTool, TOOL_STATUS_LABELS } from '../../i18n/toolCatalogTranslations.ts';
import {
  AlignRight,
  AppWindow,
  ArrowLeftRight,
  ArrowUpLeft,
  ArrowUpRight,
  BookOpen,
  Braces,
  Briefcase,
  Captions,
  CaseSensitive,
  Clock,
  Code2,
  Crop,
  Database,
  Eraser,
  EyeOff,
  FileArchive,
  FileAudio,
  FileCode2,
  FileImage,
  FileJson2,
  FilePlus2,
  FileScan,
  FileSignature,
  FileSpreadsheet,
  FileText,
  Film,
  Frame,
  Gauge,
  GitCompare,
  Grid3x3,
  IdCard,
  ImagePlus,
  KeyRound,
  Lasso,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Link2,
  ListFilter,
  Lock,
  Maximize2,
  Megaphone,
  Minimize2,
  Monitor,
  Paintbrush,
  Palette,
  Pencil,
  PenTool,
  Presentation,
  QrCode,
  Receipt,
  RotateCw,
  ScanLine,
  ScanText,
  Scissors,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Stamp,
  Star,
  Sticker,
  Table2,
  Type,
  Wand2,
  ZoomIn,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { getToolSeoHref } from '../../config/seo-tools-config.ts';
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
} from '../icons/ColorDesignIcons.tsx';
import {
  AnimatedGifMakerIcon,
  CarouselSplitterIcon,
  FaviconGeneratorIcon,
  KenBurnsMotionIcon,
} from '../icons/ImageToolIcons.tsx';
import {
  BgPatternIcon,
  BoxShadowIcon,
} from '../icons/DesignStudioExtraIcons.tsx';
import {
  ArabicNameSplitterIcon,
  DuplicateComparatorIcon,
  NameIdSorterIcon,
  SheetSplitterMergerIcon,
} from '../icons/ExcelToolIcons.tsx';
import {
  BulkListTransformerIcon,
  SlugSeoOptimizerIcon,
  SmartTextDiffIcon,
} from '../icons/TextToolIcons.tsx';
import {
  BarcodeStudioIcon,
  ProQrStudioIcon,
} from '../icons/ProCodeToolIcons.tsx';
import {
  AiBgRemoverStudioIcon,
  VideoCompressorAudioIcon,
} from '../icons/Stage2ToolIcons.tsx';
import { ScreenRecorderStudioIcon } from '../icons/ScreenRecorderIcon.tsx';
import { VideoTrimmerResizerIcon } from '../icons/VideoTrimmerIcon.tsx';
import type { Language, ToolDefinition } from '../../types/tools.ts';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Maximize2,
  Crop,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Type,
  Stamp,
  Frame,
  Lasso,
  Paintbrush,
  Minimize2,
  ArrowLeftRight,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Wand2,
  Scissors,
  Eraser,
  ZoomIn,
  FilePlus2,
  FileImage,
  FileSignature,
  ImagePlus,
  FileSpreadsheet,
  FileCode2,
  AlignRight,
  PenTool,
  ScanText,
  Search,
  Table2,
  Lock,
  ShieldCheck,
  GitCompare,
  Presentation,
  FileJson2,
  FileScan,
  Database,
  Captions,
  FileArchive,
  BookOpen,
  Braces,
  EyeOff,
  Palette,
  AppWindow,
  Monitor,
  Grid3x3,
  Pencil,
  QrCode,
  Code2,
  Gauge,
  Link2,
  CaseSensitive,
  FileText,
  KeyRound,
  ListFilter,
  Clock,
  ScanLine,
  Briefcase,
  Receipt,
  FileAudio,
  Sticker,
  IdCard,
  Film,
  Megaphone,
};

export function ToolCard({ tool, langPrefix }: { tool: ToolDefinition; langPrefix?: Language }) {
  const { lang, t, ui, isFavorite, toggleFavorite } = useApp();
  const location = useLocation();
  const detectedPrefix: Language | undefined =
    langPrefix ??
    extractLangPrefix(location.pathname);
  const Icon = ICON_MAP[tool.iconName] ?? Sparkles;
  const ArrowIcon = lang === 'ar' ? ArrowUpLeft : ArrowUpRight;
  const isAvailable = tool.status === 'available';
  const starred = isFavorite(tool.id);
  const localizedTool = getLocalizedTool(tool, lang);
  const statusLabels = TOOL_STATUS_LABELS[lang];

  return (
    <Link
      to={getToolSeoHref(tool, detectedPrefix)}
      className="group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-[border-color,background-color,box-shadow] duration-200 hover:border-[var(--btn-primary)]/45 hover:bg-[var(--bg-elevated)] hover:shadow-[0_8px_22px_-12px_rgba(111,13,192,0.14)]"
    >
      <div>
        <div className="flex items-center justify-between gap-3">
          {tool.iconName === 'ColorContrastCustom' ? (
            <ContrastCheckerIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'ImageColorPickerCustom' ? (
            <ImageColorPickerIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'PaletteGeneratorCustom' ? (
            <PaletteGeneratorIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'GradientGeneratorCustom' ? (
            <GradientGeneratorIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'ColorWheelCustom' ? (
            <ColorWheelIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'ColorConverterCustom' ? (
            <ColorConverterIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'MeshGradientCustom' ? (
            <MeshGradientIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'ColorMixerCustom' ? (
            <ColorMixerIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'UiThemeGeneratorCustom' ? (
            <UiThemeGeneratorIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'ColorReplacerCustom' ? (
            <ColorReplacerIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'AnimatedGifCustom' ? (
            <AnimatedGifMakerIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'FaviconGeneratorCustom' ? (
            <FaviconGeneratorIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'CarouselSplitterCustom' ? (
            <CarouselSplitterIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'KenBurnsMotionCustom' ? (
            <KenBurnsMotionIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'BoxShadowCustom' ? (
            <BoxShadowIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'BgPatternCustom' ? (
            <BgPatternIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'NameIdSorterCustom' ? (
            <NameIdSorterIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'DuplicateComparatorCustom' ? (
            <DuplicateComparatorIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'ArabicNameSplitterCustom' ? (
            <ArabicNameSplitterIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'SheetSplitterMergerCustom' ? (
            <SheetSplitterMergerIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'SmartTextDiffCustom' ? (
            <SmartTextDiffIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'SlugSeoOptimizerCustom' ? (
            <SlugSeoOptimizerIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'BulkListTransformerCustom' ? (
            <BulkListTransformerIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'ProQrStudioCustom' ? (
            <ProQrStudioIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'BarcodeStudioCustom' ? (
            <BarcodeStudioIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'AiBgRemoverStudioCustom' ? (
            <AiBgRemoverStudioIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'VideoCompressorAudioCustom' ? (
            <VideoCompressorAudioIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'ScreenRecorderStudioCustom' ? (
            <ScreenRecorderStudioIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : tool.iconName === 'VideoTrimmerResizerCustom' ? (
            <VideoTrimmerResizerIcon className="h-10 w-10 shrink-0 drop-shadow-sm" />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--purple-panel)] text-[var(--accent-text)]">
              <Icon className="h-5 w-5" />
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                toggleFavorite(tool.id);
              }}
              aria-pressed={starred}
              aria-label={
                starred
                  ? statusLabels.favRemoveAria(localizedTool.name)
                  : statusLabels.favAddAria(localizedTool.name)
              }
              title={starred ? statusLabels.favRemove : statusLabels.favSave}
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                starred
                  ? 'border-amber-400/50 bg-amber-400/15 text-amber-400 hover:bg-amber-400/25'
                  : 'border-transparent text-[var(--text-secondary)] hover:border-[var(--border-subtle)] hover:bg-[var(--bg-page)] hover:text-amber-400'
              }`}
            >
              <Star className={`h-4 w-4 ${starred ? 'fill-amber-400' : ''}`} />
            </button>
            <ArrowIcon className="h-4 w-4 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent-text)]" />
          </div>
        </div>

        {/* Unboxed metadata line per Zero-Pill Discipline */}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
          <span>{localizedTool.category}</span>
          <span aria-hidden="true">·</span>
          <span className={isAvailable ? 'font-semibold text-emerald-500' : 'font-semibold text-amber-500'}>
            {localizedTool.statusLabel}
          </span>
          {tool.isNew && (
            <span className="rounded-md bg-gradient-to-r from-fuchsia-600 to-cyan-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
              {ui.newBadge}
            </span>
          )}
        </div>

        <h3 className="mt-2 text-lg font-bold text-[var(--text-primary)]">
          {localizedTool.name}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
          {localizedTool.shortDesc}
        </p>
      </div>

      <div className="mt-4 border-t border-[var(--border-subtle)] pt-3 text-xs font-mono-tabular text-[var(--text-secondary)]">
        {tool.supportedInputFormats.slice(0, 4).join(' · ')}
      </div>
    </Link>
  );
}
