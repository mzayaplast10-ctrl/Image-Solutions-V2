import {
  assembleApngFromPngFrames,
  decodeBmpToRgba,
  decodeGifFramesToRgba,
  decodeTiffToRgba,
  encodePngBlobsToIco,
  encodeRgbaFramesToGif,
  encodeRgbaToBmp,
  encodeRgbaToTiff,
  extractSvgViewDimensions,
  inspectImageBinary,
  parseIcoDirectory,
  sanitizeSvgText,
  type ImageMetadataSummary,
  type RgbaFrame,
} from './imageCodecBinary.ts';
import { buildZipBlob, type ZipEntryInput } from './zipArchive.ts';

export type ConvertTargetFormat =
  | 'png'
  | 'jpg'
  | 'webp'
  | 'avif'
  | 'bmp'
  | 'tiff'
  | 'ico'
  | 'apng'
  | 'gif';

export interface TargetFormatInfo {
  id: ConvertTargetFormat;
  label: string;
  ext: string;
  mime: string;
  supportsAlpha: boolean;
  supportsQuality: boolean;
  supportsAnimation: boolean;
  descAr: string;
  descEn: string;
}

export const TARGET_FORMATS: TargetFormatInfo[] = [
  {
    id: 'png',
    label: 'PNG',
    ext: 'png',
    mime: 'image/png',
    supportsAlpha: true,
    supportsQuality: false,
    supportsAnimation: false,
    descAr: 'بدون فقد · شفافية كاملة',
    descEn: 'Lossless · Full Alpha',
  },
  {
    id: 'jpg',
    label: 'JPG',
    ext: 'jpg',
    mime: 'image/jpeg',
    supportsAlpha: false,
    supportsQuality: true,
    supportsAnimation: false,
    descAr: 'توافق عالمي · حجم صغير',
    descEn: 'Universal · Compact',
  },
  {
    id: 'webp',
    label: 'WebP',
    ext: 'webp',
    mime: 'image/webp',
    supportsAlpha: true,
    supportsQuality: true,
    supportsAnimation: false,
    descAr: 'حديث للويب · شفافية وضغط',
    descEn: 'Modern Web · Alpha & Small',
  },
  {
    id: 'avif',
    label: 'AVIF',
    ext: 'avif',
    mime: 'image/avif',
    supportsAlpha: true,
    supportsQuality: true,
    supportsAnimation: false,
    descAr: 'ضغط فائق الجيل الجديد',
    descEn: 'Next-Gen High Efficiency',
  },
  {
    id: 'bmp',
    label: 'BMP',
    ext: 'bmp',
    mime: 'image/bmp',
    supportsAlpha: true,
    supportsQuality: false,
    supportsAnimation: false,
    descAr: 'نقطي غير مضغوط 24/32-bit',
    descEn: 'Uncompressed 24/32-bit Bitmap',
  },
  {
    id: 'tiff',
    label: 'TIFF',
    ext: 'tiff',
    mime: 'image/tiff',
    supportsAlpha: true,
    supportsQuality: false,
    supportsAnimation: false,
    descAr: 'أرشفة وطباعة بدون فقد',
    descEn: 'Archival Uncompressed TIFF',
  },
  {
    id: 'ico',
    label: 'ICO',
    ext: 'ico',
    mime: 'image/x-icon',
    supportsAlpha: true,
    supportsQuality: false,
    supportsAnimation: false,
    descAr: 'أيقونة متعددة المقاسات 16–256px',
    descEn: 'Multi-Size Favicon 16–256px',
  },
  {
    id: 'apng',
    label: 'APNG',
    ext: 'png',
    mime: 'image/png',
    supportsAlpha: true,
    supportsQuality: false,
    supportsAnimation: true,
    descAr: 'PNG متحرك بـ 24-bit وشفافية',
    descEn: 'Animated PNG · 24-bit Alpha',
  },
  {
    id: 'gif',
    label: 'GIF',
    ext: 'gif',
    mime: 'image/gif',
    supportsAlpha: true,
    supportsQuality: false,
    supportsAnimation: true,
    descAr: 'GIF89a متحرك أو ثابت',
    descEn: 'GIF89a Animated / Loop',
  },
];

export interface BrowserCodecCapabilities {
  avifEncode: boolean;
  webpEncode: boolean;
  imageDecoderApi: boolean;
}

export async function probeBrowserCodecCapabilities(): Promise<BrowserCodecCapabilities> {
  const testCanvas = document.createElement('canvas');
  testCanvas.width = 4;
  testCanvas.height = 4;

  const checkMime = (mime: string) =>
    new Promise<boolean>((resolve) => {
      try {
        testCanvas.toBlob(
          (blob) => resolve(Boolean(blob && blob.type === mime)),
          mime,
          0.8
        );
      } catch {
        resolve(false);
      }
    });

  const [avifEncode, webpEncode] = await Promise.all([
    checkMime('image/avif'),
    checkMime('image/webp'),
  ]);

  return {
    avifEncode,
    webpEncode,
    imageDecoderApi: typeof (globalThis as { ImageDecoder?: unknown }).ImageDecoder === 'function',
  };
}

export interface DecodedFrameCanvas {
  canvas: HTMLCanvasElement;
  delayMs: number;
}

export interface DecodedImageSource {
  fileName: string;
  baseName: string;
  originalBytes: number;
  width: number;
  height: number;
  detectedFormat: string;
  metadata: ImageMetadataSummary;
  frames: DecodedFrameCanvas[];
  sanitizedSvgText?: string;
  hasAlpha: boolean;
}

function rgbaToCanvas(rgba: Uint8ClampedArray, width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (ctx) {
    const imgData = ctx.createImageData(width, height);
    imgData.data.set(rgba);
    ctx.putImageData(imgData, 0, 0);
  }
  return c;
}

function canvasHasTransparency(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  const stepX = Math.max(1, Math.floor(canvas.width / 80));
  const stepY = Math.max(1, Math.floor(canvas.height / 80));
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let y = 0; y < canvas.height; y += stepY) {
    for (let x = 0; x < canvas.width; x += stepX) {
      if (data[(y * canvas.width + x) * 4 + 3] < 252) return true;
    }
  }
  return false;
}

async function loadBlobViaBrowser(blob: Blob): Promise<HTMLCanvasElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      const c = document.createElement('canvas');
      c.width = bmp.width;
      c.height = bmp.height;
      const ctx = c.getContext('2d');
      ctx?.drawImage(bmp, 0, 0);
      bmp.close();
      return c;
    } catch {
      // Fallback to HTMLImageElement
    }
  }

  return new Promise<HTMLCanvasElement>((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      ctx?.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      resolve(c);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('تعذر فك تشفير هذه الصورة في المتصفح الحالي / Browser could not decode this image file.'));
    };
    img.src = url;
  });
}

async function tryDecodeAnimatedWithImageDecoder(
  bytes: Uint8Array,
  mime: string
): Promise<DecodedFrameCanvas[] | null> {
  type ImageDecoderCtor = new (init: { data: BufferSource; type: string }) => {
    tracks: { selectedTrack?: { frameCount?: number } | null; ready: Promise<void> };
    decode: (opts: { frameIndex: number }) => Promise<{
      image: CanvasImageSource & {
        displayWidth?: number;
        displayHeight?: number;
        duration?: number | null;
        close?: () => void;
      };
    }>;
    close?: () => void;
  };

  const Ctor = (globalThis as unknown as { ImageDecoder?: ImageDecoderCtor }).ImageDecoder;
  if (!Ctor) return null;

  try {
    const decoder = new Ctor({ data: bytes.slice(), type: mime });
    await decoder.tracks.ready;
    const count = Math.min(180, Math.max(1, decoder.tracks.selectedTrack?.frameCount ?? 1));
    const frames: DecodedFrameCanvas[] = [];
    for (let i = 0; i < count; i++) {
      const res = await decoder.decode({ frameIndex: i });
      const img = res.image;
      const w = img.displayWidth ?? 1;
      const h = img.displayHeight ?? 1;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx?.drawImage(img, 0, 0, w, h);
      const durUs = typeof img.duration === 'number' && img.duration > 0 ? img.duration : 100_000;
      img.close?.();
      frames.push({ canvas: c, delayMs: Math.max(20, Math.round(durUs / 1000)) });
    }
    decoder.close?.();
    return frames.length > 0 ? frames : null;
  } catch {
    return null;
  }
}

export async function renderSanitizedSvgAtScale(
  svgText: string,
  targetW: number,
  targetH: number
): Promise<HTMLCanvasElement> {
  const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  return new Promise<HTMLCanvasElement>((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(targetW));
      c.height = Math.max(1, Math.round(targetH));
      const ctx = c.getContext('2d');
      ctx?.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('تعذر رسم ملف SVG / Failed to rasterize SVG markup.'));
    };
    img.src = url;
  });
}

export async function decodeFileForUniversalConverter(file: File): Promise<DecodedImageSource> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const inspection = inspectImageBinary(buf, file.name);
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'converted-image';

  // Camera RAW & HEIC: probe native browser decode (e.g. Safari HEIC) cleanly, otherwise report honest unsupported container
  if (inspection.isCameraRawOrHeic) {
    try {
      const nativeCanvas = await loadBlobViaBrowser(new Blob([buf], { type: inspection.mime }));
      return {
        fileName: file.name,
        baseName,
        originalBytes: file.size,
        width: nativeCanvas.width,
        height: nativeCanvas.height,
        detectedFormat: inspection.detectedFormat,
        metadata: inspection.metadata,
        frames: [{ canvas: nativeCanvas, delayMs: 100 }],
        hasAlpha: canvasHasTransparency(nativeCanvas),
      };
    } catch {
      throw new Error(
        `تم التعرف على الصيغة (${inspection.metadata.formatLabel})، ولكن المتصفح الحالي لا يوفر فك تشفير أصلي لها دون محرك RAW/HEIC متخصص. يُرجى استخدام JPG أو PNG أو WebP أو AVIF أو TIFF أو BMP أو SVG أو GIF. / Detected ${inspection.metadata.formatLabel}, which is not natively decodable in this browser without an external RAW/HEIC engine.`
      );
    }
  }

  // SVG Vector
  if (inspection.detectedFormat === 'svg') {
    const rawSvg = new TextDecoder().decode(buf);
    const cleanSvg = sanitizeSvgText(rawSvg);
    const dims = extractSvgViewDimensions(cleanSvg);
    const canvas = await renderSanitizedSvgAtScale(cleanSvg, dims.width, dims.height);
    return {
      fileName: file.name,
      baseName,
      originalBytes: file.size,
      width: canvas.width,
      height: canvas.height,
      detectedFormat: 'svg',
      metadata: inspection.metadata,
      frames: [{ canvas, delayMs: 100 }],
      sanitizedSvgText: cleanSvg,
      hasAlpha: true,
    };
  }

  // BMP
  if (inspection.detectedFormat === 'bmp') {
    try {
      const decoded = decodeBmpToRgba(buf);
      const canvas = rgbaToCanvas(decoded.data, decoded.width, decoded.height);
      return {
        fileName: file.name,
        baseName,
        originalBytes: file.size,
        width: decoded.width,
        height: decoded.height,
        detectedFormat: 'bmp',
        metadata: inspection.metadata,
        frames: [{ canvas, delayMs: 100 }],
        hasAlpha: canvasHasTransparency(canvas),
      };
    } catch {
      const canvas = await loadBlobViaBrowser(file);
      return {
        fileName: file.name,
        baseName,
        originalBytes: file.size,
        width: canvas.width,
        height: canvas.height,
        detectedFormat: 'bmp',
        metadata: inspection.metadata,
        frames: [{ canvas, delayMs: 100 }],
        hasAlpha: canvasHasTransparency(canvas),
      };
    }
  }

  // TIFF
  if (inspection.detectedFormat === 'tiff') {
    const decoded = decodeTiffToRgba(buf);
    const canvas = rgbaToCanvas(decoded.data, decoded.width, decoded.height);
    return {
      fileName: file.name,
      baseName,
      originalBytes: file.size,
      width: decoded.width,
      height: decoded.height,
      detectedFormat: 'tiff',
      metadata: inspection.metadata,
      frames: [{ canvas, delayMs: 100 }],
      hasAlpha: canvasHasTransparency(canvas),
    };
  }

  // ICO
  if (inspection.detectedFormat === 'ico') {
    const entries = parseIcoDirectory(buf).sort((a, b) => b.width - a.width);
    if (entries.length === 0) {
      const canvas = await loadBlobViaBrowser(file);
      return {
        fileName: file.name,
        baseName,
        originalBytes: file.size,
        width: canvas.width,
        height: canvas.height,
        detectedFormat: 'ico',
        metadata: inspection.metadata,
        frames: [{ canvas, delayMs: 100 }],
        hasAlpha: true,
      };
    }
    const frames: DecodedFrameCanvas[] = [];
    for (const entry of entries) {
      const slice = buf.subarray(entry.offset, entry.offset + entry.size);
      if (entry.isPng) {
        const c = await loadBlobViaBrowser(new Blob([slice], { type: 'image/png' }));
        frames.push({ canvas: c, delayMs: 250 });
      }
    }
    if (frames.length === 0) {
      const fallback = await loadBlobViaBrowser(file);
      frames.push({ canvas: fallback, delayMs: 250 });
    }
    return {
      fileName: file.name,
      baseName,
      originalBytes: file.size,
      width: frames[0].canvas.width,
      height: frames[0].canvas.height,
      detectedFormat: 'ico',
      metadata: {
        ...inspection.metadata,
        frameCount: frames.length,
      },
      frames,
      hasAlpha: canvasHasTransparency(frames[0].canvas),
    };
  }

  // GIF (pure TS decoder + ImageDecoder)
  if (inspection.detectedFormat === 'gif') {
    let frames: DecodedFrameCanvas[] | null = await tryDecodeAnimatedWithImageDecoder(buf, 'image/gif');
    if (!frames) {
      const gif = decodeGifFramesToRgba(buf);
      frames = gif.frames.map((fr) => ({
        canvas: rgbaToCanvas(fr.data, fr.width, fr.height),
        delayMs: fr.delayMs,
      }));
    }
    return {
      fileName: file.name,
      baseName,
      originalBytes: file.size,
      width: frames[0].canvas.width,
      height: frames[0].canvas.height,
      detectedFormat: 'gif',
      metadata: {
        ...inspection.metadata,
        frameCount: frames.length,
        isAnimated: frames.length > 1,
      },
      frames,
      hasAlpha: canvasHasTransparency(frames[0].canvas),
    };
  }

  // Animated WebP / APNG via ImageDecoder
  if (inspection.metadata.isAnimated && (inspection.detectedFormat === 'webp' || inspection.detectedFormat === 'apng')) {
    const frames = await tryDecodeAnimatedWithImageDecoder(buf, inspection.mime);
    if (frames && frames.length > 0) {
      return {
        fileName: file.name,
        baseName,
        originalBytes: file.size,
        width: frames[0].canvas.width,
        height: frames[0].canvas.height,
        detectedFormat: inspection.detectedFormat,
        metadata: {
          ...inspection.metadata,
          frameCount: frames.length,
          isAnimated: frames.length > 1,
        },
        frames,
        hasAlpha: canvasHasTransparency(frames[0].canvas),
      };
    }
  }

  // Standard JPG / PNG / WebP / AVIF
  const canvas = await loadBlobViaBrowser(file);
  return {
    fileName: file.name,
    baseName,
    originalBytes: file.size,
    width: canvas.width,
    height: canvas.height,
    detectedFormat: inspection.detectedFormat === 'unknown' ? 'image' : inspection.detectedFormat,
    metadata: inspection.metadata,
    frames: [{ canvas, delayMs: 100 }],
    hasAlpha: canvasHasTransparency(canvas),
  };
}

export interface UniversalConvertOptions {
  targetFormat: ConvertTargetFormat;
  quality: number; // 0.1..1
  bgFallback: string;
  targetWidth?: number;
  targetHeight?: number;
  svgScale?: number; // 1..4
  icoSizes: number[];
  selectedFrameIndex: number;
  bmpIncludeAlpha?: boolean;
}

export interface UniversalConvertResult {
  blob: Blob;
  previewCanvas: HTMLCanvasElement;
  outputFileName: string;
  outputBytes: number;
  outputWidth: number;
  outputHeight: number;
  warningsAr: string[];
  warningsEn: string[];
}

function canvasEncodeBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('تعذر ترميز الصورة الناتجة / Failed to encode output blob.'));
        else resolve(blob);
      },
      mime,
      quality
    );
  });
}

function resizeCanvasForConvert(
  src: HTMLCanvasElement,
  w: number,
  h: number,
  fillBgHex?: string
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (fillBgHex) {
      ctx.fillStyle = fillBgHex;
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(src, 0, 0, c.width, c.height);
  }
  return c;
}

export async function convertDecodedImage(
  source: DecodedImageSource,
  opts: UniversalConvertOptions
): Promise<UniversalConvertResult> {
  const fmtInfo = TARGET_FORMATS.find((f) => f.id === opts.targetFormat) ?? TARGET_FORMATS[0];
  const warningsAr: string[] = [];
  const warningsEn: string[] = [];

  if (source.hasAlpha && !fmtInfo.supportsAlpha) {
    warningsAr.push(`صيغة ${fmtInfo.label} لا تدعم الشفافية؛ تم ملء الخلفية باللون المختار.`);
    warningsEn.push(`${fmtInfo.label} does not support alpha transparency; filled with fallback background color.`);
  }
  if (source.hasAlpha && opts.targetFormat === 'bmp' && !opts.bmpIncludeAlpha) {
    warningsAr.push('تم التصدير إلى BMP (24-bit) مع تعبئة الشفافية باللون الخلفي البديل (فعّل 32-bit لحفظ الشفافية).');
    warningsEn.push('Exported as 24-bit BMP with fallback fill (enable 32-bit RGBA to preserve transparency).');
  }
  if (source.metadata.isAnimated && !fmtInfo.supportsAnimation) {
    warningsAr.push(`الصيغة المختارة (${fmtInfo.label}) ثابتة؛ تم تصدير الإطار رقم ${opts.selectedFrameIndex + 1} فقط وفقدان الحركة.`);
    warningsEn.push(`${fmtInfo.label} is static; exported frame #${opts.selectedFrameIndex + 1} only without animation.`);
  }
  if (source.metadata.hasExif) {
    warningsAr.push('إعادة الترميز عبر المتصفح تزيل بيانات EXIF الأصلية لحماية الخصوصية (مع الحفاظ على الاتجاه الصحيح).');
    warningsEn.push('Browser re-encoding strips original EXIF tags for privacy while preserving correct pixel orientation.');
  }

  let outW = opts.targetWidth && opts.targetWidth > 0 ? opts.targetWidth : source.width;
  let outH = opts.targetHeight && opts.targetHeight > 0 ? opts.targetHeight : source.height;
  if (source.sanitizedSvgText && opts.svgScale && opts.svgScale !== 1 && !opts.targetWidth && !opts.targetHeight) {
    outW = Math.round(source.width * opts.svgScale);
    outH = Math.round(source.height * opts.svgScale);
  }

  const safeIdx = Math.min(Math.max(0, opts.selectedFrameIndex), source.frames.length - 1);

  const getFrameCanvas = async (idx: number, bgHex?: string): Promise<HTMLCanvasElement> => {
    if (source.sanitizedSvgText) {
      const svgC = await renderSanitizedSvgAtScale(source.sanitizedSvgText, outW, outH);
      return bgHex ? resizeCanvasForConvert(svgC, outW, outH, bgHex) : svgC;
    }
    return resizeCanvasForConvert(source.frames[idx].canvas, outW, outH, bgHex);
  };

  let blob: Blob;
  let previewCanvas: HTMLCanvasElement;

  if (opts.targetFormat === 'jpg') {
    previewCanvas = await getFrameCanvas(safeIdx, opts.bgFallback);
    blob = await canvasEncodeBlob(previewCanvas, 'image/jpeg', opts.quality);
  } else if (opts.targetFormat === 'png' || opts.targetFormat === 'webp' || opts.targetFormat === 'avif') {
    previewCanvas = await getFrameCanvas(safeIdx);
    blob = await canvasEncodeBlob(previewCanvas, fmtInfo.mime, opts.quality);
    if (opts.targetFormat === 'avif' && blob.type !== 'image/avif') {
      throw new Error(
        'هذا المتصفح لا يدعم ترميز AVIF محليًا؛ اختر WebP أو PNG. / This browser does not support native AVIF encoding.'
      );
    }
  } else if (opts.targetFormat === 'bmp') {
    const keepAlpha = Boolean(opts.bmpIncludeAlpha);
    previewCanvas = await getFrameCanvas(safeIdx, keepAlpha ? undefined : opts.bgFallback);
    const ctx = previewCanvas.getContext('2d')!;
    const rgba = ctx.getImageData(0, 0, previewCanvas.width, previewCanvas.height).data;
    const bmpBytes = encodeRgbaToBmp(rgba, previewCanvas.width, previewCanvas.height, keepAlpha, opts.bgFallback);
    blob = new Blob([bmpBytes.slice().buffer], { type: 'image/bmp' });
  } else if (opts.targetFormat === 'tiff') {
    previewCanvas = await getFrameCanvas(safeIdx);
    const ctx = previewCanvas.getContext('2d')!;
    const rgba = ctx.getImageData(0, 0, previewCanvas.width, previewCanvas.height).data;
    const tiffBytes = encodeRgbaToTiff(rgba, previewCanvas.width, previewCanvas.height, source.hasAlpha);
    blob = new Blob([tiffBytes.slice().buffer], { type: 'image/tiff' });
  } else if (opts.targetFormat === 'ico') {
    const sizes = (opts.icoSizes.length > 0 ? opts.icoSizes : [16, 32, 48, 64, 128, 256]).slice(0, 8);
    const baseFrame = await getFrameCanvas(safeIdx);
    const entries = [];
    for (const s of sizes) {
      const iconCanvas = resizeCanvasForConvert(baseFrame, s, s);
      const pngBlob = await canvasEncodeBlob(iconCanvas, 'image/png', 1);
      entries.push({ size: s, pngBytes: new Uint8Array(await pngBlob.arrayBuffer()) });
    }
    const icoBytes = encodePngBlobsToIco(entries);
    const maxS = Math.max(...sizes);
    previewCanvas = resizeCanvasForConvert(baseFrame, maxS, maxS);
    blob = new Blob([icoBytes.slice().buffer], { type: 'image/x-icon' });
  } else if (opts.targetFormat === 'apng') {
    const pngFrames = [];
    for (let i = 0; i < source.frames.length; i++) {
      const fc = await getFrameCanvas(i);
      const pngBlob = await canvasEncodeBlob(fc, 'image/png', 1);
      pngFrames.push({
        pngBytes: new Uint8Array(await pngBlob.arrayBuffer()),
        delayMs: source.frames[i].delayMs,
      });
    }
    const apngBytes = assembleApngFromPngFrames(pngFrames, 0);
    previewCanvas = await getFrameCanvas(safeIdx);
    blob = new Blob([apngBytes.slice().buffer], { type: 'image/png' });
  } else {
    // GIF (GIF89a)
    const rgbaFrames: RgbaFrame[] = [];
    // Cap oversized animated frames slightly for fast client-side LZW encoding
    const maxGifEdge = source.frames.length > 1 ? 640 : 1600;
    const scaleDown = Math.min(1, maxGifEdge / Math.max(outW, outH));
    const gw = Math.max(1, Math.round(outW * scaleDown));
    const gh = Math.max(1, Math.round(outH * scaleDown));
    if (scaleDown < 1) {
      warningsAr.push(`تم ضبط أبعاد GIF المتحرك إلى ${gw}×${gh} لضمان سرعة الترميز وتقليل الحجم.`);
      warningsEn.push(`Scaled animated GIF frame size to ${gw}×${gh} for responsive encoding.`);
    }
    for (let i = 0; i < source.frames.length; i++) {
      const fc = resizeCanvasForConvert(source.frames[i].canvas, gw, gh);
      const ctx = fc.getContext('2d')!;
      rgbaFrames.push({
        width: gw,
        height: gh,
        data: ctx.getImageData(0, 0, gw, gh).data,
        delayMs: source.frames[i].delayMs,
      });
    }
    const gifBytes = encodeRgbaFramesToGif(rgbaFrames);
    previewCanvas = await getFrameCanvas(safeIdx);
    blob = new Blob([gifBytes.slice().buffer], { type: 'image/gif' });
  }

  return {
    blob,
    previewCanvas,
    outputFileName: `${source.baseName}.${fmtInfo.ext}`,
    outputBytes: blob.size,
    outputWidth: opts.targetFormat === 'ico' ? previewCanvas.width : outW,
    outputHeight: opts.targetFormat === 'ico' ? previewCanvas.height : outH,
    warningsAr,
    warningsEn,
  };
}

export async function buildFramesZipBlob(
  source: DecodedImageSource,
  frameFormat: 'png' | 'jpg' | 'webp' = 'png',
  quality = 0.92,
  bgFallback = '#FFFFFF'
): Promise<Blob> {
  const entries: ZipEntryInput[] = [];
  const mime =
    frameFormat === 'jpg' ? 'image/jpeg' : frameFormat === 'webp' ? 'image/webp' : 'image/png';
  for (let i = 0; i < source.frames.length; i++) {
    const src = source.frames[i].canvas;
    const c =
      frameFormat === 'jpg'
        ? resizeCanvasForConvert(src, src.width, src.height, bgFallback)
        : src;
    const blob = await canvasEncodeBlob(c, mime, quality);
    const num = String(i + 1).padStart(3, '0');
    entries.push({
      name: `${source.baseName}-frame-${num}.${frameFormat}`,
      data: new Uint8Array(await blob.arrayBuffer()),
    });
  }
  return buildZipBlob(entries);
}

/**
 * Builds a clean multi-frame Animated GIF sample File directly in memory so users
 * can test animated GIF->APNG conversion and ZIP frame extraction with 1 click.
 */
export function createAnimatedSampleGifFile(): File {
  const width = 280;
  const height = 280;
  const frames: RgbaFrame[] = [];
  const frameColors = ['#6F0DC0', '#C209C1', '#FF47FF', '#3B82F6', '#10B981', '#F59E0B'];

  for (let i = 0; i < frameColors.length; i++) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#12081A';
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2 + Math.cos((i / frameColors.length) * Math.PI * 2) * 56;
    const cy = height / 2 + Math.sin((i / frameColors.length) * Math.PI * 2) * 56;

    ctx.fillStyle = frameColors[i];
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`F${i + 1}/${frameColors.length}`, width / 2, height / 2);

    frames.push({
      width,
      height,
      data: ctx.getImageData(0, 0, width, height).data,
      delayMs: 180,
    });
  }

  const gifBytes = encodeRgbaFramesToGif(frames);
  return new File([gifBytes.slice().buffer], 'animated-orbit-sample.gif', { type: 'image/gif' });
}

export { buildZipBlob };
