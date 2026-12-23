import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  FileArchive,
  FileAudio,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileUp,
  FolderOpen,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { getToolSeoHref } from '../../config/seo-tools-config.ts';
import { TOOLS } from '../../registry/tools.ts';
import type { Language, ToolDefinition } from '../../types/tools.ts';

type FileKind =
  | 'image'
  | 'pdf'
  | 'spreadsheet'
  | 'archive'
  | 'document'
  | 'text'
  | 'media'
  | 'other';

interface FileRouteConfig {
  labelAr: string;
  labelEn: string;
  toolIds: string[];
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}

const ROUTE_CONFIG: Record<FileKind, FileRouteConfig> = {
  image: {
    labelAr: 'ملف صورة',
    labelEn: 'Image File',
    toolIds: [
      'resize-image',
      'compress-image',
      'convert-image',
      'crop-image',
      'remove-solid-background',
      'color-replacer-duotone',
      'image-color-picker',
      'images-to-pdf',
      'favicon-generator',
    ],
    icon: FileImage,
    accentClass: 'text-fuchsia-500 bg-fuchsia-500/10 border-fuchsia-500/20',
  },
  pdf: {
    labelAr: 'مستند PDF',
    labelEn: 'PDF Document',
    toolIds: [
      'compress-pdf',
      'pdf-editor',
      'merge-pdf',
      'split-pdf',
      'pdf-to-images',
      'sign-pdf',
      'word-pdf-converter',
      'pdf-search-extract',
      'protect-unlock-pdf',
    ],
    icon: FileText,
    accentClass: 'text-rose-500 bg-rose-500/10 border-rose-500/20',
  },
  spreadsheet: {
    labelAr: 'جدول بيانات / Excel / CSV',
    labelEn: 'Spreadsheet / Excel / CSV',
    toolIds: [
      'excel-table-studio',
      'csv-json-converter',
      'excel-csv-converter',
      'excel-csv-pdf-converter',
      'csv-list-cleaner',
      'data-format-converter',
      'file-metadata-inspector',
    ],
    icon: FileSpreadsheet,
    accentClass: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
  },
  archive: {
    labelAr: 'ملف مضغوط / أرشيف',
    labelEn: 'Archive / Compressed File',
    toolIds: [
      'archive-zip-manager',
      'file-metadata-inspector',
      'file-hash-compare-split',
    ],
    icon: FileArchive,
    accentClass: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
  },
  document: {
    labelAr: 'مستند مكتبي أو كتاب إلكتروني',
    labelEn: 'Office Document / eBook',
    toolIds: [
      'word-pdf-converter',
      'office-to-pdf',
      'opendocument-converter',
      'powerpoint-html-pdf-converter',
      'epub-ebook-converter',
      'file-metadata-inspector',
    ],
    icon: FileText,
    accentClass: 'text-sky-500 bg-sky-500/10 border-sky-500/20',
  },
  text: {
    labelAr: 'ملف نصي / كود / بيانات',
    labelEn: 'Text / Code / Data File',
    toolIds: [
      'json-formatter-validator',
      'csv-json-converter',
      'txt-markdown-converter',
      'data-format-converter',
      'sql-sqlite-converter',
      'subtitle-srt-vtt-converter',
      'live-markdown-editor',
      'text-cleaner-formatter',
      'word-character-counter',
    ],
    icon: FileCode2,
    accentClass: 'text-violet-500 bg-violet-500/10 border-violet-500/20',
  },
  media: {
    labelAr: 'ملف صوت أو فيديو',
    labelEn: 'Audio / Video File',
    toolIds: [
      'video-to-audio',
      'audio-trimmer-ringtone-maker',
      'file-metadata-inspector',
      'file-hash-compare-split',
    ],
    icon: FileAudio,
    accentClass: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20',
  },
  other: {
    labelAr: 'ملف عام',
    labelEn: 'General File',
    toolIds: [
      'file-metadata-inspector',
      'file-hash-compare-split',
      'archive-zip-manager',
      'resize-image',
      'compress-pdf',
      'csv-json-converter',
    ],
    icon: FolderOpen,
    accentClass: 'text-[var(--accent-text)] bg-[var(--purple-panel)] border-[var(--border-subtle)]',
  },
};

function getExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  if (dot === -1 || dot === name.length - 1) return '';
  return name.slice(dot + 1).toLowerCase();
}

function classifyFile(file: File): FileKind {
  const mime = (file.type || '').toLowerCase();
  const ext = getExtension(file.name);

  if (
    mime.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'svg', 'bmp', 'ico', 'heic', 'heif', 'tiff', 'tif'].includes(ext)
  ) {
    return 'image';
  }
  if (mime === 'application/pdf' || ext === 'pdf') {
    return 'pdf';
  }
  if (
    ['csv', 'tsv', 'xlsx', 'xls', 'ods', 'xlsm'].includes(ext) ||
    mime.includes('spreadsheet') ||
    mime === 'text/csv' ||
    mime === 'application/vnd.ms-excel'
  ) {
    return 'spreadsheet';
  }
  if (
    ['zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz'].includes(ext) ||
    mime.includes('zip') ||
    mime.includes('compressed') ||
    mime.includes('x-tar')
  ) {
    return 'archive';
  }
  if (
    ['doc', 'docx', 'ppt', 'pptx', 'odt', 'odp', 'rtf', 'epub', 'mobi'].includes(ext) ||
    mime.includes('wordprocessing') ||
    mime.includes('presentation') ||
    mime.includes('epub')
  ) {
    return 'document';
  }
  if (
    mime.startsWith('audio/') ||
    mime.startsWith('video/') ||
    ['mp4', 'webm', 'mov', 'mkv', 'avi', 'mp3', 'wav', 'm4a', 'ogg', 'flac', 'aac'].includes(ext)
  ) {
    return 'media';
  }
  if (
    mime.startsWith('text/') ||
    mime.includes('json') ||
    mime.includes('xml') ||
    ['txt', 'md', 'markdown', 'json', 'xml', 'yaml', 'yml', 'sql', 'sqlite', 'db', 'srt', 'vtt', 'html', 'htm', 'css', 'js', 'ts', 'tsx', 'log', 'ini', 'toml'].includes(ext)
  ) {
    return 'text';
  }
  return 'other';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface GlobalDropOverlayProps {
  forcedLang?: Language;
}

export function GlobalDropOverlay({ forcedLang }: GlobalDropOverlayProps) {
  const { lang, t, setPendingDroppedFile } = useApp();
  const navigate = useNavigate();
  const [isDragging, setIsDragging] = useState(false);
  const [droppedFile, setDroppedFile] = useState<File | null>(null);

  useEffect(() => {
    let dragDepth = 0;

    const hasFiles = (e: DragEvent) =>
      Boolean(e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files'));

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth += 1;
      setIsDragging(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
      setIsDragging(true);
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) {
        setIsDragging(false);
      }
    };

    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth = 0;
      setIsDragging(false);
      const file = e.dataTransfer?.files?.[0];
      if (file) {
        setDroppedFile(file);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);

    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, []);

  useEffect(() => {
    if (!droppedFile) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDroppedFile(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [droppedFile]);

  const fileKind = useMemo(() => (droppedFile ? classifyFile(droppedFile) : null), [droppedFile]);
  const routeInfo = fileKind ? ROUTE_CONFIG[fileKind] : null;

  const suggestedTools = useMemo<ToolDefinition[]>(() => {
    if (!routeInfo) return [];
    const byId = new Map(TOOLS.filter((tool) => tool.status === 'available').map((tool) => [tool.id, tool]));
    return routeInfo.toolIds
      .map((id) => byId.get(id))
      .filter((item): item is ToolDefinition => Boolean(item));
  }, [routeInfo]);

  const handleOpenTool = (tool: ToolDefinition) => {
    if (!droppedFile) return;
    setPendingDroppedFile(droppedFile);
    setDroppedFile(null);
    navigate(getToolSeoHref(tool, forcedLang));
  };

  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;
  const KindIcon = routeInfo?.icon ?? FileUp;
  const ext = droppedFile ? getExtension(droppedFile.name).toUpperCase() : '';

  return (
    <>
      {/* Full-Viewport Dragging Indicator */}
      {isDragging && !droppedFile && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-6 backdrop-blur-sm"
        >
          <div className="flex w-full max-w-lg flex-col items-center justify-center rounded-3xl border border-dashed border-[var(--btn-highlight)] bg-[var(--bg-surface)]/95 px-8 py-14 text-center shadow-xl">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
              <Upload className="h-8 w-8" />
            </div>
            <h2 className="mt-5 text-2xl font-bold text-[var(--text-primary)]">
              {t('أفلت ملفك في أي مكان هنا', 'Drop your file anywhere here')}
            </h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-[var(--text-secondary)]">
              {t(
                'سنتعرف على نوع ملفك تلقائياً ونقترح لك أفضل الأدوات المناسبة لفتحه مباشرة.',
                'We will detect the file type automatically and suggest the best matching tools to open it instantly.'
              )}
            </p>
            <div className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('معالجة محلية داخل متصفحك فقط', 'Processed locally in your browser only')}</span>
            </div>
          </div>
        </div>
      )}

      {/* Smart Tool Suggestion Modal After Drop */}
      {droppedFile && routeInfo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="smart-drop-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setDroppedFile(null)}
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-5">
              <div className="flex min-w-0 items-center gap-3.5">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${routeInfo.accentClass}`}
                >
                  <KindIcon className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--accent-text)]">
                      {t(routeInfo.labelAr, routeInfo.labelEn)}
                    </span>
                    {ext && (
                      <>
                        <span aria-hidden="true" className="text-xs text-[var(--text-secondary)]">
                          ·
                        </span>
                        <span className="font-mono-tabular text-xs font-bold text-[var(--text-secondary)]">
                          {ext}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true" className="text-xs text-[var(--text-secondary)]">
                      ·
                    </span>
                    <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                      {formatBytes(droppedFile.size)}
                    </span>
                  </div>
                  <h2
                    id="smart-drop-title"
                    className="mt-1 truncate text-lg font-bold text-[var(--text-primary)]"
                    title={droppedFile.name}
                  >
                    {droppedFile.name}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDroppedFile(null)}
                aria-label={t('إغلاق النافذة', 'Close dialog')}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Suggested Tools Grid */}
            <div className="max-h-[65vh] overflow-y-auto px-6 py-5">
              <p className="text-sm font-medium text-[var(--text-secondary)]">
                {t(
                  'اختر الأداة المناسبة لفتح ملفك والبدء في معالجته فوراً:',
                  'Choose a matching tool to open your file and start processing right away:'
                )}
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {suggestedTools.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => handleOpenTool(tool)}
                    className="group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-start shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-[border-color,background-color,box-shadow] hover:border-[var(--btn-primary)]/45 hover:bg-[var(--bg-elevated)] hover:shadow-[0_8px_20px_-12px_rgba(111,13,192,0.16)] cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[var(--accent-text)]">
                          {t(tool.categoryAr, tool.categoryEn)}
                        </span>
                        <ArrowIcon className="h-4 w-4 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent-text)]" />
                      </div>
                      <h3 className="mt-1.5 text-sm font-bold text-[var(--text-primary)]">
                        {t(tool.nameAr, tool.nameEn)}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {t(tool.shortDescAr, tool.shortDescEn)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Footer Privacy Note */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-3.5 text-xs">
              <div className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>
                  {t(
                    'خصوصية 100% · الملف محفوظ مؤقتاً في ذاكرة المتصفح ولم يُرفع لأي سيرفر',
                    '100% Private · File stays in browser memory, never uploaded'
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDroppedFile(null)}
                className="font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {t('إلغاء', 'Cancel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
