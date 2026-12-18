import type { BatchResizeMode } from './batchEngine.ts';
import type { CollageLayoutId } from './collageEngine.ts';
import type { PaintStroke, SelectionRegion } from './drawAndSelection.ts';
import type { CropRect, ImageEditState } from './imageEngine.ts';
import type { ConvertTargetFormat } from './universalConverter.ts';
import { buildZipArchive, parseZipArchive } from './zipArchive.ts';

export const MADY_PROJECT_SCHEMA = 'image-solutions.madyproject' as const;
export const MADY_PROJECT_VERSION = 1 as const;
export const EDITOR_COMPAT_VERSION = '1.7.0' as const;

export type MadyProjectWorkbenchKind =
  | 'image-editor'
  | 'collage'
  | 'converter'
  | 'batch'
  | 'ai-generator';

export interface LicensedFontRef {
  family: string;
  license: string;
  provider: string;
}

export interface MadyAssetRef {
  id: string;
  role: 'source' | 'overlay' | 'collage-slot' | 'batch-item' | 'ai-output';
  zipPath: string;
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  byteLength: number;
}

export interface MadyExportSettings {
  format: string;
  quality: number;
  width?: number;
  height?: number;
  scale?: number;
  fileName: string;
  bgFallback?: string;
}

export interface ImageEditorProjectPayload {
  kind: 'image-editor';
  activeTab: string;
  sourceName: string;
  isBlankDesign: boolean;
  sourceDims: { w: number; h: number };
  originalBytes: number;
  cropRect: CropRect;
  cropRatio: number | null;
  editState: ImageEditState;
  paintStrokes: PaintStroke[];
  imageMask: SelectionRegion | null;
  /** Maps original overlay element.src -> embedded assetId */
  overlayAssetIds: Record<string, string>;
}

export interface CollageSlotSerialized {
  name: string;
  naturalWidth: number;
  naturalHeight: number;
  zoom: number;
  panX: number;
  panY: number;
  assetId?: string;
  sampleSrc?: string;
}

export interface CollageProjectPayload {
  kind: 'collage';
  layoutId: CollageLayoutId;
  canvasW: number;
  canvasH: number;
  gap: number;
  padding: number;
  cornerRadius: number;
  bgColor: string;
  useGradient: boolean;
  bgGradientEnd: string;
  slots: Array<CollageSlotSerialized | null>;
}

export interface ConverterProjectPayload {
  kind: 'converter';
  targetFormat: ConvertTargetFormat;
  quality: number;
  bgFallback: string;
  bmpIncludeAlpha: boolean;
  customWidth: string;
  customHeight: string;
  lockRatio: boolean;
  svgScale: number;
  icoSizes: number[];
  selectedFrameIndex: number;
  itemAssetIds: string[];
}

export interface BatchProjectPayload {
  kind: 'batch';
  format: 'webp' | 'jpg' | 'png' | 'avif' | 'bmp' | 'tiff';
  quality: number;
  bgFallback: string;
  resizeMode: BatchResizeMode;
  resizeW: number;
  resizeH: number;
  resizePercent: number;
  rotate90: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
  autoEnhance: boolean;
  sharpenAmount: number;
  wmEnabled: boolean;
  wmText: string;
  wmOpacity: number;
  wmTiled: boolean;
  wmPosition: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left' | 'center';
  frameEnabled: boolean;
  frameWidth: number;
  frameColor: string;
  frameRadius: number;
  renameTemplate: string;
  concurrency: 1 | 2 | 3;
  itemAssetIds: string[];
}

export interface AiGeneratorProjectPayload {
  kind: 'ai-generator';
  prompt: string;
  imageSize: '1K' | '2K' | '4K';
  aspectRatio: '1:1' | '16:9' | '9:16' | '4:3' | '3:4';
  outputAssetId?: string;
}

export type MadyProjectPayload =
  | ImageEditorProjectPayload
  | CollageProjectPayload
  | ConverterProjectPayload
  | BatchProjectPayload
  | AiGeneratorProjectPayload;

export interface MadyProjectManifest {
  schema: typeof MADY_PROJECT_SCHEMA;
  version: typeof MADY_PROJECT_VERSION;
  appName: 'Image Solutions';
  editorVersion: typeof EDITOR_COMPAT_VERSION;
  compatibility: {
    minEditorVersion: string;
    nativeOnlyNotice: string;
    externalFormatsNotice: string;
  };
  createdAt: string;
  updatedAt: string;
  projectName: string;
  workbench: MadyProjectWorkbenchKind;
  toolSlug: string;
  includeOriginalAssets: boolean;
  requiresSourceRebind: boolean;
  fonts: LicensedFontRef[];
  assets: MadyAssetRef[];
  exportSettings: MadyExportSettings;
  payload: MadyProjectPayload;
}

export interface BinaryAssetEntry {
  zipPath: string;
  bytes: Uint8Array;
}

const KNOWN_FONT_LICENSES: Array<{ match: string; family: string; license: string; provider: string }> = [
  { match: 'ibm plex sans arabic', family: 'IBM Plex Sans Arabic', license: 'SIL Open Font License 1.1', provider: 'IBM / Bundled Local' },
  { match: 'plus jakarta sans', family: 'Plus Jakarta Sans', license: 'SIL Open Font License 1.1', provider: 'Tokotype / Webfont' },
  { match: 'cairo', family: 'Cairo', license: 'SIL Open Font License 1.1', provider: 'Mohamed Gaber' },
  { match: 'tajawal', family: 'Tajawal', license: 'SIL Open Font License 1.1', provider: 'Boutros' },
  { match: 'amiri', family: 'Amiri', license: 'SIL Open Font License 1.1', provider: 'Khaled Hosny' },
  { match: 'playfair display', family: 'Playfair Display', license: 'SIL Open Font License 1.1', provider: 'Claus Eggers Sørensen' },
];

export function extractLicensedFontsUsed(fontFamilies: string[]): LicensedFontRef[] {
  const seen = new Set<string>();
  const refs: LicensedFontRef[] = [];

  for (const raw of fontFamilies) {
    const clean = raw.trim();
    if (!clean) continue;
    const lower = clean.toLowerCase();
    const matched = KNOWN_FONT_LICENSES.find((f) => lower.includes(f.match));
    const key = matched ? matched.family : clean;
    if (seen.has(key)) continue;
    seen.add(key);

    if (matched) {
      refs.push({
        family: matched.family,
        license: matched.license,
        provider: matched.provider,
      });
    } else {
      refs.push({
        family: clean,
        license: 'System / Browser Installed Font',
        provider: 'OS Local Runtime',
      });
    }
  }

  return refs;
}

export function createBaseManifestMeta(params: {
  projectName: string;
  workbench: MadyProjectWorkbenchKind;
  toolSlug: string;
  includeOriginalAssets: boolean;
  requiresSourceRebind: boolean;
  fonts: LicensedFontRef[];
  assets: MadyAssetRef[];
  exportSettings: MadyExportSettings;
  payload: MadyProjectPayload;
}): MadyProjectManifest {
  const now = new Date().toISOString();
  return {
    schema: MADY_PROJECT_SCHEMA,
    version: MADY_PROJECT_VERSION,
    appName: 'Image Solutions',
    editorVersion: EDITOR_COMPAT_VERSION,
    compatibility: {
      minEditorVersion: '1.7.0',
      nativeOnlyNotice:
        'تنسيق مشروع أصلي خاص بمنصة Image Solutions لاستكمال التحرير بنفس الطبقات والإعدادات.',
      externalFormatsNotice:
        'Native Image Solutions format; does NOT claim binary compatibility with Adobe PSD, Canva, or Figma.',
    },
    createdAt: now,
    updatedAt: now,
    projectName: params.projectName.trim() || 'image-solutions-project',
    workbench: params.workbench,
    toolSlug: params.toolSlug,
    includeOriginalAssets: params.includeOriginalAssets,
    requiresSourceRebind: params.requiresSourceRebind,
    fonts: params.fonts,
    assets: params.assets,
    exportSettings: params.exportSettings,
    payload: params.payload,
  };
}

export function sanitizeProjectFilename(raw: string, extension: '.madyproject' | '.madyproject.zip' = '.madyproject'): string {
  const stem =
    raw
      .replace(/\.(madyproject|zip|json)+$/gi, '')
      .replace(/\.\.+/g, '')
      .replace(/[/\\:*?"<>|\x00-\x1f]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .trim() || 'image-solutions-project';
  return `${stem}${extension}`;
}

export function encodeMadyProjectArchive(
  manifest: MadyProjectManifest,
  binaryAssets: BinaryAssetEntry[]
): Uint8Array {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(manifest, null, 2));
  const entries = [
    { name: 'project.json', data: jsonBytes },
    ...binaryAssets.map((a) => ({
      name: a.zipPath,
      data: a.bytes,
    })),
  ];
  return buildZipArchive(entries);
}

export function decodeMadyProjectArchive(rawBytes: Uint8Array): {
  manifest: MadyProjectManifest;
  assetMap: Map<string, Uint8Array>;
} {
  if (rawBytes.length < 10) {
    throw new Error('ملف المشروع فارغ أو غير صالح / Project file is empty or invalid.');
  }

  let manifestJsonBytes: Uint8Array | undefined;
  let assetMap = new Map<string, Uint8Array>();

  // Check if plain JSON was provided
  const firstChar = rawBytes[0];
  if (firstChar === 0x7b /* '{' */ || firstChar === 0x20 /* ' ' */) {
    manifestJsonBytes = rawBytes;
  } else {
    assetMap = parseZipArchive(rawBytes);
    manifestJsonBytes = assetMap.get('project.json');
  }

  if (!manifestJsonBytes) {
    throw new Error('ملف project.json مفقود داخل حزمة المشروع / Missing project.json inside archive.');
  }

  let parsed: MadyProjectManifest;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8').decode(manifestJsonBytes)) as MadyProjectManifest;
  } catch {
    throw new Error('تعذر قراءة بيانات JSON داخل ملف المشروع / Malformed JSON inside project file.');
  }

  if (!parsed || parsed.schema !== MADY_PROJECT_SCHEMA) {
    throw new Error(
      'صيغة هذا الملف لا تطابق مشاريع Image Solutions (.madyproject)؛ لا ندعم فتح ملفات PSD أو Canva مباشرة. / Unrecognized project schema (expected .madyproject).'
    );
  }

  if (typeof parsed.version !== 'number' || parsed.version > MADY_PROJECT_VERSION) {
    throw new Error(
      `إصدار المشروع (${String(parsed.version)}) أحدث من إصدار المحرر الحالي (${EDITOR_COMPAT_VERSION}). / Unsupported project version.`
    );
  }

  if (!parsed.payload || !parsed.workbench) {
    throw new Error('بيانات مساحة العمل مفقودة داخل ملف المشروع / Missing workbench payload in project file.');
  }

  return {
    manifest: parsed,
    assetMap,
  };
}

const IMAGE_EDITOR_TAB_TO_SLUG: Record<string, string> = {
  design: 'design-studio',
  layers: 'design-studio',
  resize: 'resize-image',
  crop: 'crop-image',
  rotate: 'rotate-image',
  adjust: 'adjust-image',
  filters: 'filters-image',
  draw: 'draw-blur-image',
  select: 'select-mask-image',
  text: 'add-text-image',
  watermark: 'watermark-image',
  frame: 'frames-borders-image',
  compress: 'compress-image',
  convert: 'convert-image',
};

export function resolveRouteForMadyProject(manifest: MadyProjectManifest): string {
  switch (manifest.workbench) {
    case 'collage':
      return '/tools/image/collage-maker';
    case 'converter':
      return '/tools/image/convert-image';
    case 'batch':
      return '/tools/image/batch-images';
    case 'ai-generator':
      return '/tools/image/ai-image-generator';
    case 'image-editor': {
      const payload = manifest.payload as ImageEditorProjectPayload;
      const slug = manifest.toolSlug || IMAGE_EDITOR_TAB_TO_SLUG[payload.activeTab] || 'resize-image';
      return `/tools/image/${slug}`;
    }
  }
}
