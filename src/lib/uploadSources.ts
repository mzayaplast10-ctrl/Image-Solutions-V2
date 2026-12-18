export type UploadSourceKind = 'local' | 'server-fetch' | 'cloud-plugin';

export interface UploadSourcePlugin {
  id: string;
  labelAr: string;
  labelEn: string;
  descriptionAr: string;
  descriptionEn: string;
  kind: UploadSourceKind;
  supportsMultiple: boolean;
  enabled: boolean;
  isSupported?: () => boolean;
}

const BUILTIN_UPLOAD_SOURCES: UploadSourcePlugin[] = [
  {
    id: 'device',
    labelAr: 'من الجهاز',
    labelEn: 'From Device',
    descriptionAr: 'اختيار ملف أو عدة ملفات من جهازك مباشرة',
    descriptionEn: 'Browse local image files on your device',
    kind: 'local',
    supportsMultiple: true,
    enabled: true,
  },
  {
    id: 'drop',
    labelAr: 'السحب والإفلات',
    labelEn: 'Drag & Drop',
    descriptionAr: 'اسحب الصورة وأفلتها داخل مساحة العمل',
    descriptionEn: 'Drop image files directly into the workspace',
    kind: 'local',
    supportsMultiple: true,
    enabled: true,
  },
  {
    id: 'clipboard',
    labelAr: 'اللصق من الحافظة',
    labelEn: 'Paste from Clipboard',
    descriptionAr: 'لصق صورة منسوخة مباشرة أو عبر Ctrl+V',
    descriptionEn: 'Read copied images from clipboard or Ctrl+V',
    kind: 'local',
    supportsMultiple: true,
    enabled: true,
    isSupported: () =>
      typeof navigator !== 'undefined' &&
      typeof navigator.clipboard !== 'undefined' &&
      typeof navigator.clipboard.read === 'function',
  },
  {
    id: 'camera',
    labelAr: 'التقاط صورة بالكاميرا',
    labelEn: 'Camera Capture',
    descriptionAr: 'التقاط صورة فورية بكاميرا الجهاز بعد الإذن',
    descriptionEn: 'Snap a live photo with your device camera',
    kind: 'local',
    supportsMultiple: false,
    enabled: true,
    isSupported: () =>
      typeof navigator !== 'undefined' &&
      typeof navigator.mediaDevices !== 'undefined' &&
      typeof navigator.mediaDevices.getUserMedia === 'function',
  },
  {
    id: 'url',
    labelAr: 'من رابط URL مباشر',
    labelEn: 'From Direct URL',
    descriptionAr: 'جلب صورة عبر رابط مباشر مع فحص الصيغة والأمان',
    descriptionEn: 'Import an image URL with server validation',
    kind: 'server-fetch',
    supportsMultiple: false,
    enabled: true,
  },
];

const customPlugins: UploadSourcePlugin[] = [];

export function registerUploadSourcePlugin(plugin: UploadSourcePlugin): void {
  const existingIdx = customPlugins.findIndex((p) => p.id === plugin.id);
  if (existingIdx >= 0) {
    customPlugins[existingIdx] = plugin;
  } else {
    customPlugins.push(plugin);
  }
}

export function clearCustomUploadPlugins(): void {
  customPlugins.length = 0;
}

export function getRegisteredUploadSources(): UploadSourcePlugin[] {
  return [...BUILTIN_UPLOAD_SOURCES, ...customPlugins].filter((plugin) => {
    if (!plugin.enabled) return false;
    if (plugin.isSupported && !plugin.isSupported()) return false;
    return true;
  });
}

export function dataUrlToFile(dataUrl: string, fileName: string, mimeType: string): File {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    throw new Error('Invalid image data payload');
  }
  const base64 = dataUrl.slice(commaIdx + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], fileName, { type: mimeType });
}

export async function readImagesFromClipboard(): Promise<File[]> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.read !== 'function'
  ) {
    throw new Error(
      'متصفحك لا يدعم القراءة البرمجية من الحافظة؛ يمكنك الضغط على Ctrl+V مباشرة داخل الصفحة / Browser clipboard read is unavailable; press Ctrl+V directly inside the page.'
    );
  }

  const items = await navigator.clipboard.read();
  const files: File[] = [];
  let index = 1;

  for (const item of items) {
    const imageType = item.types.find((type) => type.startsWith('image/'));
    if (imageType) {
      const blob = await item.getType(imageType);
      const ext = imageType.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'png';
      files.push(new File([blob], `clipboard-${Date.now()}-${index}.${ext}`, { type: imageType }));
      index++;
    }
  }

  if (files.length === 0) {
    throw new Error(
      'لا توجد صورة في الحافظة حاليًا. انسخ صورة أولًا ثم أعد المحاولة / No image found in clipboard.'
    );
  }

  return files;
}
