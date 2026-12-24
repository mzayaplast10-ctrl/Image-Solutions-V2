import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Cloud,
  Columns2,
  Compass,
  Copy,
  Download,
  Eye,
  Play,
  Redo2,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Undo2,
  Upload,
  Zap,
} from 'lucide-react';
import { getToolSeoHref } from '../../config/seo-tools-config.ts';
import { useApp } from '../../context/AppContext.tsx';
import { MEDIA_CHROME_LABELS } from '../../i18n/mediaWorkspaceChromeStrings.ts';
import { getLocalizedTool } from '../../i18n/toolCatalogTranslations.ts';
import { TOOLS } from '../../registry/tools.ts';
import type { Language, ToolDefinition } from '../../types/tools.ts';

interface MediaWorkspaceShellProps {
  tool: ToolDefinition;
  toolTitle: string;
  lang: Language;
  forcedLang?: Language;
  /** Render only the quick related/favorites switcher (for tools that already own a sticky toolbar). */
  navOnly?: boolean;
  children: ReactNode;
}

interface WorkbenchCapabilities {
  hasFileInput: boolean;
  hasUndo: boolean;
  undoDisabled: boolean;
  hasRedo: boolean;
  redoDisabled: boolean;
  hasCopy: boolean;
  hasDownload: boolean;
  hasSample: boolean;
  hasCompare: boolean;
  hasReset: boolean;
}

interface PillSpec {
  key: string;
  labelKey: keyof (typeof MEDIA_CHROME_LABELS)['en'];
  targetToolId?: string;
  action?: 'sample' | 'compare' | 'upload' | 'copy' | 'download' | 'reset';
  tone?: 'violet' | 'emerald' | 'amber' | 'sky';
}

function findUndoRedoButtons(root: HTMLElement): {
  undoBtn: HTMLButtonElement | null;
  redoBtn: HTMLButtonElement | null;
} {
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button'));
  let undoBtn: HTMLButtonElement | null = null;
  let redoBtn: HTMLButtonElement | null = null;
  for (const btn of buttons) {
    if (btn.closest('[data-mw-chrome="true"]')) continue;
    const hint = `${btn.getAttribute('title') || ''} ${btn.getAttribute('aria-label') || ''} ${btn.textContent || ''}`.toLowerCase();
    if (!undoBtn && ((hint.includes('ctrl+z') && !hint.includes('shift')) || /\bundo\b/.test(hint) || hint.includes('تراجع'))) {
      undoBtn = btn;
    } else if (!redoBtn && (hint.includes('ctrl+shift+z') || hint.includes('ctrl+y') || /\bredo\b/.test(hint) || hint.includes('إعادة'))) {
      redoBtn = btn;
    }
    if (undoBtn && redoBtn) break;
  }
  return { undoBtn, redoBtn };
}

function findCopyButton(root: HTMLElement): HTMLButtonElement | null {
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button'));
  for (const btn of buttons) {
    if (btn.closest('[data-mw-chrome="true"]') || btn.disabled) continue;
    const txt = `${btn.getAttribute('title') || ''} ${btn.getAttribute('aria-label') || ''} ${btn.textContent || ''}`.toLowerCase();
    if (/\bcopy\b/.test(txt) || txt.includes('نسخ')) {
      return btn;
    }
  }
  return null;
}

function findDownloadTarget(root: HTMLElement): HTMLElement | null {
  const anchors = Array.from(root.querySelectorAll<HTMLAnchorElement>('a[download]'));
  for (const a of anchors) {
    if (a.closest('[data-mw-chrome="true"]')) continue;
    return a;
  }
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button'));
  for (const btn of buttons) {
    if (btn.closest('[data-mw-chrome="true"]') || btn.disabled) continue;
    const txt = `${btn.getAttribute('title') || ''} ${btn.getAttribute('aria-label') || ''} ${btn.textContent || ''}`.toLowerCase();
    if (
      txt.includes('download') ||
      txt.includes('export') ||
      txt.includes('تنزيل') ||
      txt.includes('تحميل النتيجة') ||
      txt.includes('تصدير')
    ) {
      return btn;
    }
  }
  return null;
}

function findSampleButton(root: HTMLElement): HTMLButtonElement | null {
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button'));
  for (const btn of buttons) {
    if (btn.closest('[data-mw-chrome="true"]') || btn.disabled) continue;
    const txt = `${btn.getAttribute('title') || ''} ${btn.textContent || ''}`.toLowerCase();
    if (txt.includes('sample') || txt.includes('demo') || txt.includes('تجريبي') || txt.includes('عينة')) {
      return btn;
    }
  }
  return null;
}

function findCompareButton(root: HTMLElement): HTMLButtonElement | null {
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button'));
  for (const btn of buttons) {
    if (btn.closest('[data-mw-chrome="true"]') || btn.disabled) continue;
    const txt = `${btn.getAttribute('title') || ''} ${btn.textContent || ''}`.toLowerCase();
    if (txt.includes('before / after') || txt.includes('مقارنة الأصل') || txt.includes('إغلاق المقارنة') || txt.includes('close compare')) {
      return btn;
    }
  }
  return null;
}

function findResetButton(root: HTMLElement): HTMLButtonElement | null {
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button'));
  for (const btn of buttons) {
    if (btn.closest('[data-mw-chrome="true"]') || btn.disabled) continue;
    const txt = `${btn.getAttribute('title') || ''} ${btn.textContent || ''}`.toLowerCase();
    if (/\breset\b/.test(txt) || txt.includes('إعادة ضبط') || txt.includes('استعادة الأصل')) {
      return btn;
    }
  }
  return null;
}

function findPrimaryActionButton(root: HTMLElement): HTMLButtonElement | null {
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button.brand-gradient'));
  for (const btn of buttons) {
    if (btn.closest('[data-mw-chrome="true"]') || btn.disabled) continue;
    return btn;
  }
  return null;
}

function buildQuickPills(tool: ToolDefinition): PillSpec[] {
  if (tool.section === 'pdf') {
    const mode = tool.workbenchMode;
    if (mode === 'pdf-merge' || mode === 'pdf-split' || mode === 'pdf-organize') {
      return [
        { key: 'merge', labelKey: 'pdfMerge', targetToolId: 'merge-pdf' },
        { key: 'split', labelKey: 'pdfSplit', targetToolId: 'split-pdf' },
        { key: 'organize', labelKey: 'pdfOrganize', targetToolId: 'organize-pdf' },
        { key: 'compress', labelKey: 'pdfCompress', targetToolId: 'compress-pdf', tone: 'emerald' },
        { key: 'sample', labelKey: 'pdfLoadSample', action: 'sample', tone: 'sky' },
      ];
    }
    if (mode === 'images-to-pdf' || mode === 'pdf-to-images') {
      return [
        { key: 'i2p', labelKey: 'imagesToPdf', targetToolId: 'images-to-pdf' },
        { key: 'p2i', labelKey: 'pdfToImages', targetToolId: 'pdf-to-images' },
        { key: 'merge', labelKey: 'pdfMerge', targetToolId: 'merge-pdf' },
        { key: 'compress', labelKey: 'pdfCompress', targetToolId: 'compress-pdf', tone: 'emerald' },
      ];
    }
    if (mode === 'pdf-compress' || mode === 'pdf-stamp-crop') {
      return [
        { key: 'compress', labelKey: 'pdfCompress', targetToolId: 'compress-pdf', tone: 'emerald' },
        { key: 'stamp', labelKey: 'pdfWatermark', targetToolId: 'pdf-watermark-numbers' },
        { key: 'flatten', labelKey: 'pdfFlatten', targetToolId: 'flatten-pdf', tone: 'amber' },
        { key: 'sample', labelKey: 'pdfLoadSample', action: 'sample', tone: 'sky' },
      ];
    }
    if (mode === 'pdf-editor' || mode === 'pdf-sign') {
      return [
        { key: 'edit', labelKey: 'pdfEdit', targetToolId: 'pdf-editor' },
        { key: 'sign', labelKey: 'pdfSign', targetToolId: 'sign-pdf', tone: 'emerald' },
        { key: 'flatten', labelKey: 'pdfFlatten', targetToolId: 'flatten-pdf', tone: 'amber' },
        { key: 'sample', labelKey: 'pdfLoadSample', action: 'sample', tone: 'sky' },
      ];
    }
    if (mode === 'pdf-extract-search' || mode === 'pdf-extract-tables') {
      return [
        { key: 'search', labelKey: 'pdfSearch', targetToolId: 'pdf-search-extract' },
        { key: 'tables', labelKey: 'pdfTables', targetToolId: 'pdf-table-extract', tone: 'emerald' },
        { key: 'sample', labelKey: 'pdfLoadSample', action: 'sample', tone: 'sky' },
      ];
    }
    if (
      mode === 'pdf-protect-unlock' ||
      mode === 'pdf-redact-clean' ||
      mode === 'pdf-compare' ||
      mode === 'pdf-flatten'
    ) {
      return [
        { key: 'protect', labelKey: 'pdfProtect', targetToolId: 'protect-unlock-pdf' },
        { key: 'redact', labelKey: 'pdfRedact', targetToolId: 'redact-clean-pdf', tone: 'amber' },
        { key: 'compare', labelKey: 'pdfCompare', targetToolId: 'compare-pdf' },
        { key: 'flatten', labelKey: 'pdfFlatten', targetToolId: 'flatten-pdf', tone: 'emerald' },
        { key: 'sample', labelKey: 'pdfLoadSample', action: 'sample', tone: 'sky' },
      ];
    }
    return [
      { key: 'merge', labelKey: 'pdfMerge', targetToolId: 'merge-pdf' },
      { key: 'compress', labelKey: 'pdfCompress', targetToolId: 'compress-pdf', tone: 'emerald' },
      { key: 'download', labelKey: 'download', action: 'download', tone: 'sky' },
    ];
  }

  if (tool.section === 'file') {
    const mode = tool.workbenchMode;
    if (mode === 'file-csv-json' || mode === 'file-csv-xlsx' || mode === 'file-csv-list-cleaner' || mode === 'json-formatter' || mode === 'file-data-formats') {
      return [
        { key: 'csvjson', labelKey: 'fileCsvJson', targetToolId: 'csv-json-converter' },
        { key: 'jsonfmt', labelKey: 'fileJsonFormat', targetToolId: 'json-formatter-validator', tone: 'emerald' },
        { key: 'csvxlsx', labelKey: 'fileCsvExcel', targetToolId: 'excel-csv-converter' },
        { key: 'data', labelKey: 'fileDataFormats', targetToolId: 'data-format-converter' },
        { key: 'cleaner', labelKey: 'fileCleaner', targetToolId: 'csv-list-cleaner', tone: 'sky' },
      ];
    }
    if (mode === 'file-archive-manager' || mode === 'file-hash-compare' || mode === 'file-metadata' || mode === 'file-password-generator') {
      return [
        { key: 'archive', labelKey: 'fileArchive', targetToolId: 'archive-zip-manager' },
        { key: 'hash', labelKey: 'fileHash', targetToolId: 'file-hash-compare-split', tone: 'emerald' },
        { key: 'pwd', labelKey: 'filePassword', targetToolId: 'password-generator-checker', tone: 'amber' },
        { key: 'fake', labelKey: 'fileFakeData', targetToolId: 'fake-test-data-generator', tone: 'sky' },
      ];
    }
    if (mode === 'file-video-to-audio' || mode === 'file-audio-trimmer') {
      return [
        { key: 'audio', labelKey: 'fileAudio', targetToolId: 'audio-trimmer-ringtone-maker', tone: 'emerald' },
        { key: 'sub', labelKey: 'fileSubtitles', targetToolId: 'subtitle-srt-vtt-converter', tone: 'sky' },
        { key: 'upload', labelKey: 'uploadFile', action: 'upload' },
      ];
    }
    return [
      { key: 'office', labelKey: 'fileOfficePdf', targetToolId: 'office-to-pdf' },
      { key: 'sql', labelKey: 'fileSql', targetToolId: 'sql-sqlite-converter', tone: 'emerald' },
      { key: 'md', labelKey: 'fileTxtMd', targetToolId: 'txt-markdown-converter' },
      { key: 'ts', labelKey: 'fileTimestamp', targetToolId: 'unix-timestamp-converter', tone: 'sky' },
      { key: 'sample', labelKey: 'pdfLoadSample', action: 'sample' },
    ];
  }

  if (tool.section === 'text') {
    const mode = tool.workbenchMode;
    if (mode === 'text-diff' || mode === 'text-cleaner' || mode === 'text-word-counter' || mode === 'text-case') {
      return [
        { key: 'wc', labelKey: 'textWordCount', targetToolId: 'word-character-counter' },
        { key: 'clean', labelKey: 'textCleaner', targetToolId: 'text-cleaner-formatter', tone: 'emerald' },
        { key: 'diff', labelKey: 'textSmartDiff', targetToolId: 'smart-text-diff-similarity', tone: 'sky' },
        { key: 'case', labelKey: 'textCase', targetToolId: 'text-case-converter' },
        { key: 'bulk', labelKey: 'textBulkList', targetToolId: 'bulk-text-list-transformer', tone: 'amber' },
      ];
    }
    if (mode === 'text-regex-tester' || mode === 'text-codec' || mode === 'text-url-jwt-inspector' || mode === 'text-extractor') {
      return [
        { key: 'regex', labelKey: 'textRegex', targetToolId: 'regex-tester' },
        { key: 'extract', labelKey: 'textExtract', targetToolId: 'text-data-extractor', tone: 'emerald' },
        { key: 'jwt', labelKey: 'textJwt', targetToolId: 'url-jwt-inspector', tone: 'sky' },
        { key: 'codec', labelKey: 'textCodec', targetToolId: 'text-encoder-decoder' },
        { key: 'seo', labelKey: 'textSeoSlug', targetToolId: 'slug-hashtag-seo-optimizer', tone: 'amber' },
      ];
    }
    return [
      { key: 'md', labelKey: 'textMarkdown', targetToolId: 'live-markdown-editor' },
      { key: 'ocr', labelKey: 'textOcr', targetToolId: 'image-to-text-ocr', tone: 'emerald' },
      { key: 'lorem', labelKey: 'textLorem', targetToolId: 'lorem-ipsum-generator' },
      { key: 'seo', labelKey: 'textSeoSlug', targetToolId: 'slug-hashtag-seo-optimizer', tone: 'sky' },
      { key: 'copy', labelKey: 'copy', action: 'copy' },
    ];
  }

  if (tool.section === 'color-design') {
    const mode = tool.workbenchMode;
    if (mode === 'color-contrast-checker' || mode === 'color-palette-generator' || mode === 'color-wheel-meanings' || mode === 'ui-theme-generator') {
      return [
        { key: 'contrast', labelKey: 'colorContrast', targetToolId: 'color-contrast-checker', tone: 'emerald' },
        { key: 'palette', labelKey: 'colorPalette', targetToolId: 'color-palette-generator' },
        { key: 'wheel', labelKey: 'colorWheel', targetToolId: 'color-wheel-meanings', tone: 'sky' },
        { key: 'theme', labelKey: 'colorTheme', targetToolId: 'ui-theme-generator', tone: 'amber' },
        { key: 'copy', labelKey: 'copy', action: 'copy' },
      ];
    }
    if (mode === 'css-gradient-generator' || mode === 'mesh-gradient-glass' || mode === 'box-shadow-neumorphism' || mode === 'svg-background-pattern') {
      return [
        { key: 'grad', labelKey: 'colorGradient', targetToolId: 'css-gradient-generator' },
        { key: 'mesh', labelKey: 'colorMesh', targetToolId: 'mesh-gradient-glass', tone: 'sky' },
        { key: 'shadow', labelKey: 'colorShadow', targetToolId: 'css-box-shadow-neumorphism', tone: 'emerald' },
        { key: 'pattern', labelKey: 'colorPattern', targetToolId: 'svg-background-pattern', tone: 'amber' },
        { key: 'copy', labelKey: 'copy', action: 'copy' },
      ];
    }
    return [
      { key: 'picker', labelKey: 'colorPicker', targetToolId: 'image-color-picker' },
      { key: 'conv', labelKey: 'colorConverter', targetToolId: 'color-converter-shades', tone: 'emerald' },
      { key: 'mixer', labelKey: 'colorMixer', targetToolId: 'color-mixer-matcher', tone: 'sky' },
      { key: 'rep', labelKey: 'colorReplacer', targetToolId: 'color-replacer-duotone', tone: 'amber' },
      { key: 'copy', labelKey: 'copy', action: 'copy' },
    ];
  }

  // Image Solutions quick pills
  const mode = tool.workbenchMode;
  if (
    mode === 'resize' ||
    mode === 'crop' ||
    mode === 'rotate' ||
    mode === 'adjust' ||
    mode === 'filters' ||
    mode === 'text' ||
    mode === 'watermark' ||
    mode === 'frame' ||
    mode === 'draw' ||
    mode === 'select' ||
    mode === 'compress' ||
    mode === 'design'
  ) {
    return [
      { key: 'cmp', labelKey: 'compareOriginal', action: 'compare', tone: 'sky' },
      { key: 'resize', labelKey: 'presetSquare', targetToolId: 'resize-image' },
      { key: 'compress', labelKey: 'autoCompress', targetToolId: 'compress-image', tone: 'emerald' },
      { key: 'rotate', labelKey: 'rotate90', targetToolId: 'rotate-flip-image' },
      { key: 'watermark', labelKey: 'addWatermark', targetToolId: 'watermark-image' },
      { key: 'convert', labelKey: 'convertWebp', targetToolId: 'convert-image', tone: 'amber' },
    ];
  }

  if (mode === 'convert' || mode === 'batch' || mode === 'exif-remove') {
    return [
      { key: 'webp', labelKey: 'convertWebp', targetToolId: 'convert-image' },
      { key: 'compress', labelKey: 'autoCompress', targetToolId: 'compress-image', tone: 'emerald' },
      { key: 'compare', labelKey: 'pdfCompare', targetToolId: 'image-compare-slider', tone: 'sky' },
      { key: 'sample', labelKey: 'pdfLoadSample', action: 'sample' },
    ];
  }

  return [
    { key: 'upload', labelKey: 'uploadFile', action: 'upload' },
    { key: 'sample', labelKey: 'pdfLoadSample', action: 'sample', tone: 'sky' },
    { key: 'compare', labelKey: 'compareOriginal', targetToolId: 'image-compare-slider' },
    { key: 'compress', labelKey: 'autoCompress', targetToolId: 'compress-image', tone: 'emerald' },
    { key: 'reset', labelKey: 'reset', action: 'reset', tone: 'amber' },
  ];
}

export function MediaWorkspaceShell({
  tool,
  toolTitle,
  lang,
  forcedLang,
  navOnly = false,
  children,
}: MediaWorkspaceShellProps) {
  const { favoriteToolIds } = useApp();
  const labels = MEDIA_CHROME_LABELS[lang];
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [navMode, setNavMode] = useState<'section' | 'favorites'>('section');
  const [caps, setCaps] = useState<WorkbenchCapabilities>({
    hasFileInput: false,
    hasUndo: false,
    undoDisabled: true,
    hasRedo: false,
    redoDisabled: true,
    hasCopy: false,
    hasDownload: false,
    hasSample: false,
    hasCompare: false,
    hasReset: false,
  });

  const sectionTools = useMemo(
    () => TOOLS.filter((candidate) => candidate.section === tool.section && candidate.status === 'available'),
    [tool.section]
  );

  const favoriteTools = useMemo(
    () =>
      favoriteToolIds
        .map((id) => TOOLS.find((candidate) => candidate.id === id && candidate.status === 'available'))
        .filter((x): x is ToolDefinition => Boolean(x)),
    [favoriteToolIds]
  );

  const showQuickNav =
    tool.section === 'file' || tool.section === 'text' || tool.section === 'color-design';

  const scanCapabilities = useCallback(() => {
    if (navOnly) return;
    const root = rootRef.current;
    if (!root) return;
    const body = root.querySelector<HTMLElement>('[data-mw-body="true"]');
    if (!body) return;
    const hasFileInput = Boolean(body.querySelector('input[type="file"]'));
    const { undoBtn, redoBtn } = findUndoRedoButtons(body);
    const hasCopy = Boolean(findCopyButton(body));
    const hasDownload = Boolean(findDownloadTarget(body));
    const hasSample = Boolean(findSampleButton(body));
    const hasCompare = Boolean(findCompareButton(body));
    const hasReset = Boolean(findResetButton(body));
    setCaps((prev) => {
      const next: WorkbenchCapabilities = {
        hasFileInput,
        hasUndo: Boolean(undoBtn),
        undoDisabled: undoBtn ? undoBtn.disabled : true,
        hasRedo: Boolean(redoBtn),
        redoDisabled: redoBtn ? redoBtn.disabled : true,
        hasCopy,
        hasDownload,
        hasSample,
        hasCompare,
        hasReset,
      };
      if (
        prev.hasFileInput === next.hasFileInput &&
        prev.hasUndo === next.hasUndo &&
        prev.undoDisabled === next.undoDisabled &&
        prev.hasRedo === next.hasRedo &&
        prev.redoDisabled === next.redoDisabled &&
        prev.hasCopy === next.hasCopy &&
        prev.hasDownload === next.hasDownload &&
        prev.hasSample === next.hasSample &&
        prev.hasCompare === next.hasCompare &&
        prev.hasReset === next.hasReset
      ) {
        return prev;
      }
      return next;
    });
  }, [navOnly]);

  useEffect(() => {
    if (navOnly) return;
    const root = rootRef.current;
    if (!root) return;
    const timer = window.setTimeout(scanCapabilities, 180);
    let raf = 0;
    const observer = new MutationObserver(() => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        scanCapabilities();
      });
    });
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'href'],
    });
    return () => {
      window.clearTimeout(timer);
      if (raf) window.cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [navOnly, scanCapabilities, tool.id]);

  const getBody = () => rootRef.current?.querySelector<HTMLElement>('[data-mw-body="true"]') ?? null;

  const triggerUpload = () => {
    const body = getBody();
    const input = body?.querySelector<HTMLInputElement>('input[type="file"]');
    if (input) input.click();
  };

  const triggerUndo = () => {
    const body = getBody();
    if (!body) return;
    findUndoRedoButtons(body).undoBtn?.click();
  };

  const triggerRedo = () => {
    const body = getBody();
    if (!body) return;
    findUndoRedoButtons(body).redoBtn?.click();
  };

  const triggerCopy = () => {
    const body = getBody();
    if (!body) return;
    findCopyButton(body)?.click();
  };

  const triggerPrimary = () => {
    const body = getBody();
    if (!body) return;
    const primary = findPrimaryActionButton(body);
    if (primary) {
      primary.click();
    } else {
      body.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const triggerDownload = () => {
    const body = getBody();
    if (!body) return;
    findDownloadTarget(body)?.click();
  };

  const triggerPillAction = (action: PillSpec['action']) => {
    const body = getBody();
    if (!body || !action) return;
    if (action === 'upload') {
      triggerUpload();
    } else if (action === 'sample') {
      findSampleButton(body)?.click();
    } else if (action === 'compare') {
      findCompareButton(body)?.click();
    } else if (action === 'copy') {
      triggerCopy();
    } else if (action === 'download') {
      triggerDownload();
    } else if (action === 'reset') {
      findResetButton(body)?.click();
    }
  };

  const scrollToWorkspace = () => {
    getBody()?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const pills = buildQuickPills(tool);
  const isCloud = tool.engineLocation === 'server';
  const navList = navMode === 'favorites' && favoriteTools.length > 0 ? favoriteTools : sectionTools;

  return (
    <div ref={rootRef} className="space-y-3">
      {/* Quick Related / Favorites Navigation Strip (File, Text & Color-Design sections) */}
      {showQuickNav && (
        <nav
          data-mw-chrome="true"
          aria-label={labels.sectionNavLabel}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2"
        >
          <div className="inline-flex shrink-0 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)]">
            <button
              type="button"
              onClick={() => setNavMode('section')}
              className={`inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-[11px] font-bold transition-colors ${
                navMode === 'section'
                  ? 'bg-[var(--btn-primary)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Compass className="h-3 w-3" />
              <span>{labels.sectionNavLabel}</span>
            </button>
            {favoriteTools.length > 0 && (
              <button
                type="button"
                onClick={() => setNavMode('favorites')}
                className={`inline-flex cursor-pointer items-center gap-1 border-s border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  navMode === 'favorites'
                    ? 'bg-amber-500 text-white'
                    : 'text-[var(--text-secondary)] hover:text-amber-500'
                }`}
              >
                <Star className="h-3 w-3 fill-current" />
                <span>
                  {labels.favoritesNavLabel} ({favoriteTools.length})
                </span>
              </button>
            )}
          </div>

          <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:thin]">
            {navList.map((candidate) => {
              const active = candidate.id === tool.id;
              const loc = getLocalizedTool(candidate, lang);
              return (
                <Link
                  key={candidate.id}
                  to={getToolSeoHref(candidate, forcedLang)}
                  className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-page)]/70 text-[var(--text-secondary)] hover:border-[var(--btn-primary)]/40 hover:text-[var(--text-primary)]'
                  }`}
                >
                  {loc.name}
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      {!navOnly && (
        <>
          {/* Sticky Docked Action Toolbar */}
          <div
            data-mw-chrome="true"
            className="sticky top-0 z-30 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-3.5 py-2.5 shadow-sm backdrop-blur-md transition-colors"
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    isCloud
                      ? 'bg-sky-500/12 text-sky-600 dark:text-sky-400'
                      : 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {isCloud ? <Cloud className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-xs font-bold text-[var(--text-primary)] sm:text-sm">
                      {toolTitle}
                    </p>
                    <span
                      className={`hidden shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold sm:inline-block ${
                        isCloud
                          ? 'border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                          : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {isCloud ? labels.cloudBadge : labels.localBadge}
                    </span>
                    <span className="hidden shrink-0 items-center gap-1 rounded-md border border-[var(--btn-primary)]/25 bg-[var(--purple-panel)]/50 px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-text)] lg:inline-flex">
                      <Columns2 className="h-3 w-3" />
                      <span>{labels.splitBadge}</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {caps.hasFileInput && (
                  <button
                    type="button"
                    onClick={triggerUpload}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--btn-primary)]/50 hover:bg-[var(--bg-elevated)]"
                  >
                    <Upload className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    <span>{labels.uploadFile}</span>
                  </button>
                )}

                {caps.hasUndo && (
                  <button
                    type="button"
                    disabled={caps.undoDisabled}
                    onClick={triggerUndo}
                    title={labels.undo}
                    aria-label={labels.undo}
                    className="inline-flex min-h-[34px] cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                  </button>
                )}

                {caps.hasRedo && (
                  <button
                    type="button"
                    disabled={caps.redoDisabled}
                    onClick={triggerRedo}
                    title={labels.redo}
                    aria-label={labels.redo}
                    className="inline-flex min-h-[34px] cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Redo2 className="h-3.5 w-3.5" />
                  </button>
                )}

                {caps.hasCopy && (
                  <button
                    type="button"
                    onClick={triggerCopy}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-emerald-500/50 hover:text-emerald-600 dark:hover:text-emerald-400"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{labels.copy}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={scrollToWorkspace}
                  className="hidden min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] sm:inline-flex"
                >
                  {tool.section === 'image' || tool.section === 'color-design' ? (
                    <Eye className="h-3.5 w-3.5" />
                  ) : (
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {tool.section === 'image' || tool.section === 'color-design'
                      ? labels.jumpPreview
                      : labels.jumpControls}
                  </span>
                </button>

                <span
                  className="mx-0.5 hidden h-5 w-px bg-[var(--border-subtle)] sm:inline-block"
                  aria-hidden="true"
                />

                {caps.hasDownload ? (
                  <button
                    type="button"
                    onClick={triggerDownload}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg brand-gradient px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-95"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{labels.download}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={triggerPrimary}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg brand-gradient px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-95"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{labels.apply}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Quick Feature Pills Strip */}
          <div
            data-mw-chrome="true"
            className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2"
          >
            <span className="me-1 inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
              <Zap className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>{labels.quickLabel}:</span>
            </span>

            {pills.map((pill) => {
              const pillLabel = labels[pill.labelKey];
              const isCurrentTool = Boolean(pill.targetToolId && pill.targetToolId === tool.id);
              const toneClass =
                pill.tone === 'emerald'
                  ? 'hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-300'
                  : pill.tone === 'amber'
                  ? 'hover:border-amber-500/50 hover:text-amber-700 dark:hover:text-amber-300'
                  : pill.tone === 'sky'
                  ? 'hover:border-sky-500/50 hover:text-sky-700 dark:hover:text-sky-300'
                  : 'hover:border-[var(--btn-primary)]/45 hover:text-[var(--text-primary)]';

              const baseClass = `inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                isCurrentTool
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                  : `border-[var(--border-subtle)] bg-[var(--bg-page)]/70 text-[var(--text-secondary)] ${toneClass}`
              }`;

              if (pill.targetToolId) {
                const target = TOOLS.find((candidate) => candidate.id === pill.targetToolId);
                if (!target) return null;
                return (
                  <Link key={pill.key} to={getToolSeoHref(target, forcedLang)} className={baseClass}>
                    <span>{pillLabel}</span>
                  </Link>
                );
              }

              if (pill.action === 'upload' && !caps.hasFileInput) return null;
              if (pill.action === 'sample' && !caps.hasSample) return null;
              if (pill.action === 'compare' && !caps.hasCompare) return null;
              if (pill.action === 'copy' && !caps.hasCopy) return null;
              if (pill.action === 'reset' && !caps.hasReset) return null;
              if (pill.action === 'download' && !caps.hasDownload) return null;

              const icon =
                pill.action === 'sample' ? (
                  <Sparkles className="h-3 w-3 text-[var(--accent-text)]" />
                ) : pill.action === 'upload' ? (
                  <Upload className="h-3 w-3 text-[var(--accent-text)]" />
                ) : pill.action === 'copy' ? (
                  <Copy className="h-3 w-3 text-emerald-500" />
                ) : pill.action === 'reset' ? (
                  <RotateCcw className="h-3 w-3" />
                ) : pill.action === 'compare' ? (
                  <Eye className="h-3 w-3 text-sky-500" />
                ) : pill.action === 'download' ? (
                  <Download className="h-3 w-3" />
                ) : null;

              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => triggerPillAction(pill.action)}
                  className={baseClass}
                >
                  {icon}
                  <span>{pillLabel}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* Actual Tool Workbench */}
      <div data-mw-body="true">{children}</div>
    </div>
  );
}
