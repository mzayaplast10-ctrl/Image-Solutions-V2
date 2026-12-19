// Clean, non-destructive OCR image preprocessing (soft grayscale + mild contrast + small-image upscale),
// smart decorative/frame noise filtering, Arabic word cleanup, AI Vision data-URL prep,
// and automatic RTL/LTR direction detection.

export interface OcrPreprocessStats {
  originalWidth: number;
  originalHeight: number;
  processedWidth: number;
  processedHeight: number;
  scaleFactor: number;
  softGrayscaleApplied: boolean;
  mildContrastApplied: boolean;
}

export interface OcrPreprocessResult {
  blob: Blob;
  previewDataUrl: string;
  stats: OcrPreprocessStats;
}

export interface OcrWordLike {
  text: string;
  confidence: number;
}

export interface OcrLineLike {
  text: string;
  confidence: number;
  words?: OcrWordLike[];
}

export interface OcrParagraphLike {
  lines?: OcrLineLike[];
}

export interface OcrBlockLike {
  paragraphs?: OcrParagraphLike[];
}

export interface OcrPostProcessResult {
  text: string;
  removedLowConfidenceWords: number;
  removedNoiseLines: number;
}

const SMALL_IMAGE_THRESHOLD_PX = 1000;
const MAX_LOCAL_OCR_DIM = 2600;
const MAX_VISION_OCR_DIM = 2048;
const QUIET_BORDER_PX = 16;
const MILD_CONTRAST_FACTOR = 1.18;

/**
 * Pure RGBA pixel pipeline:
 * 1) Composites transparent pixels over white (#ffffff)
 * 2) Soft perceptual grayscale (Rec.709 luminance)
 * 3) Mild centered contrast boost (1.18x) — NO harsh binarization and NO dark-background inversion,
 *    keeping natural anti-aliasing and preventing colored backgrounds/ornaments from turning into noise.
 */
export function preprocessRgbaPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: { contrastFactor?: number } = {}
): {
  output: Uint8ClampedArray;
  stats: Pick<OcrPreprocessStats, 'softGrayscaleApplied' | 'mildContrastApplied'>;
} {
  const pixelCount = width * height;
  if (pixelCount === 0 || rgba.length < pixelCount * 4) {
    return {
      output: new Uint8ClampedArray(rgba),
      stats: {
        softGrayscaleApplied: false,
        mildContrastApplied: false,
      },
    };
  }

  const contrast = options.contrastFactor ?? MILD_CONTRAST_FACTOR;
  const output = new Uint8ClampedArray(pixelCount * 4);

  for (let i = 0; i < pixelCount; i += 1) {
    const p = i * 4;
    const alpha = rgba[p + 3] / 255;
    // Composite transparent backgrounds cleanly onto white
    const r = rgba[p] * alpha + 255 * (1 - alpha);
    const g = rgba[p + 1] * alpha + 255 * (1 - alpha);
    const b = rgba[p + 2] * alpha + 255 * (1 - alpha);
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const adjusted = Math.max(0, Math.min(255, Math.round((lum - 128) * contrast + 128)));
    output[p] = adjusted;
    output[p + 1] = adjusted;
    output[p + 2] = adjusted;
    output[p + 3] = 255;
  }

  return {
    output,
    stats: {
      softGrayscaleApplied: true,
      mildContrastApplied: Math.abs(contrast - 1) > 0.01,
    },
  };
}

/**
 * Browser Canvas wrapper for local Tesseract.js:
 * - Upscales ONLY small images (max dimension < 1000px) up to 2x.
 * - Applies soft grayscale + mild contrast (no inversion, no binarization).
 * - Adds a subtle white quiet border so edge glyphs never clip.
 */
export async function preprocessOcrBlob(blob: Blob): Promise<OcrPreprocessResult> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image for preprocessing'));
      el.src = objectUrl;
    });

    const originalWidth = Math.max(1, img.naturalWidth || img.width);
    const originalHeight = Math.max(1, img.naturalHeight || img.height);
    const maxDim = Math.max(originalWidth, originalHeight);

    let scaleFactor = 1;
    if (maxDim < SMALL_IMAGE_THRESHOLD_PX) {
      scaleFactor = Math.min(2, 1800 / maxDim);
    } else if (maxDim > MAX_LOCAL_OCR_DIM) {
      scaleFactor = MAX_LOCAL_OCR_DIM / maxDim;
    }

    const scaledW = Math.max(1, Math.round(originalWidth * scaleFactor));
    const scaledH = Math.max(1, Math.round(originalHeight * scaleFactor));

    const workCanvas = document.createElement('canvas');
    workCanvas.width = scaledW;
    workCanvas.height = scaledH;
    const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
    if (!workCtx) {
      throw new Error('Canvas 2D context unavailable');
    }

    workCtx.fillStyle = '#ffffff';
    workCtx.fillRect(0, 0, scaledW, scaledH);
    workCtx.imageSmoothingEnabled = true;
    workCtx.imageSmoothingQuality = 'high';
    workCtx.drawImage(img, 0, 0, scaledW, scaledH);

    const imgData = workCtx.getImageData(0, 0, scaledW, scaledH);
    const processed = preprocessRgbaPixels(imgData.data, scaledW, scaledH);
    const outImgData = new ImageData(new Uint8ClampedArray(processed.output), scaledW, scaledH);
    workCtx.putImageData(outImgData, 0, 0);

    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = scaledW + QUIET_BORDER_PX * 2;
    finalCanvas.height = scaledH + QUIET_BORDER_PX * 2;
    const finalCtx = finalCanvas.getContext('2d');
    if (!finalCtx) {
      throw new Error('Canvas 2D context unavailable');
    }
    finalCtx.fillStyle = '#ffffff';
    finalCtx.fillRect(0, 0, finalCanvas.width, finalCanvas.height);
    finalCtx.drawImage(workCanvas, QUIET_BORDER_PX, QUIET_BORDER_PX);

    const outBlob = await new Promise<Blob>((resolve, reject) => {
      finalCanvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error('Failed to export preprocessed PNG'));
        },
        'image/png'
      );
    });

    return {
      blob: outBlob,
      previewDataUrl: finalCanvas.toDataURL('image/png'),
      stats: {
        originalWidth,
        originalHeight,
        processedWidth: finalCanvas.width,
        processedHeight: finalCanvas.height,
        scaleFactor: Math.round(scaleFactor * 100) / 100,
        ...processed.stats,
      },
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Prepares the original FULL-COLOR image as a clean data URL for AI Vision OCR.
 * Gently downscales only very large images (> 2048px) to keep requests fast and compact.
 */
export async function prepareBlobForVisionOcr(blob: Blob): Promise<string> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to read image for AI Vision OCR'));
      el.src = objectUrl;
    });

    const w = Math.max(1, img.naturalWidth || img.width);
    const h = Math.max(1, img.naturalHeight || img.height);
    const maxDim = Math.max(w, h);
    const scale = maxDim > MAX_VISION_OCR_DIM ? MAX_VISION_OCR_DIM / maxDim : 1;
    const outW = Math.max(1, Math.round(w * scale));
    const outH = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, outW, outH);

    // JPEG 0.92 keeps sharp text edges while dramatically shrinking large screenshots/photos
    return canvas.toDataURL('image/jpeg', 0.92);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/* ---------- 2. Smart Frame/Decoration Noise Filter & Arabic Cleanup ---------- */

const HAS_LETTER_OR_DIGIT_RE = /[\p{L}\p{N}]/u;
const NOISE_ONLY_RE = /^[^\p{L}\p{N}]+$/u;
const ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF\u00A0]/g;
const BOX_DRAWING_AND_DECOR_RE = /[│┃┌┐└┘├┤┬┴┼═║╔╗╚╝╠╣╦╩╬─━■□▪▫●○◆◇★☆◈❖✦✧♦♣♠♥]+/g;
const REPEATED_ORNAMENT_RUN_RE = /[-_=~*•·\\/|¦¬§¢¨^`]{3,}/g;
const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/g;
const NON_ARABIC_LETTER_RE =
  /[A-Za-z\u00C0-\u024F\u0400-\u04FF\u0900-\u097F\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/g;

/**
 * Cleans a single OCR line:
 * - strips box-drawing characters, border lines, and decorative ornament noise
 * - removes zero-width / stray control glyphs and tatweel elongation
 * - repairs common Arabic OCR word splits ("ال كتاب" -> "الكتاب", floating diacritics, 3+ lone Arabic letters)
 * - tightens punctuation spacing
 */
export function cleanOcrLine(line: string): string {
  let out = line
    .replace(ZERO_WIDTH_RE, ' ')
    .replace(/\t+/g, ' ')
    .replace(/\u0640+/g, '')
    .replace(BOX_DRAWING_AND_DECOR_RE, ' ')
    .replace(REPEATED_ORNAMENT_RUN_RE, ' ');

  // Drop isolated pipe/bracket/symbol artifacts standing alone between spaces
  out = out.replace(/(?:^|\s)[|~¦¬§¢¨^`\\_<>[\]{}]+(?=\s|$)/g, ' ');
  // Remove leading/trailing stray decorative edge symbols produced by card frames
  out = out.replace(/^[.,;:!?\-_|/\\•·*]+(?=\s)/, '').replace(/(?<=\s)[|\-_/\\•·*]+$/, '');
  out = out.replace(/ {2,}/g, ' ').trim();
  if (!out) return '';

  // Attach floating Arabic diacritics back to the preceding letter
  out = out.replace(/([\u0621-\u064A])\s+([\u064B-\u0652]+)/g, '$1$2');

  // Rejoin mistakenly split Arabic definite article "ال"
  out = out.replace(/(^|\s)ال\s+([\u0621-\u064A]{2,})/g, '$1ال$2');

  // Rejoin runs of 3+ broken single Arabic letters (excluding standalone conjunction "و")
  out = out.replace(
    /(?:^|(?<=\s))([\u0621-\u063A\u0641-\u064A])(?:\s+([\u0621-\u063A\u0641-\u064A])){2,}(?=\s|$)/g,
    (match) => {
      const tokens = match.trim().split(/\s+/);
      const wawCount = tokens.filter((tk) => tk === 'و').length;
      if (tokens.length >= 3 && wawCount <= 1 && tokens[0] !== 'و') {
        return tokens.join('');
      }
      return match;
    }
  );

  // Clean spacing around punctuation and brackets
  out = out
    .replace(/\s+([،؛؟.,!:;)\]])/g, '$1')
    .replace(/([(\[«])\s+/g, '$1')
    .replace(/\s+([»])/g, '$1')
    .replace(/ {2,}/g, ' ')
    .trim();

  return out;
}

/**
 * Filters low-confidence border/decoration garbage tokens & lines when Tesseract blocks are provided,
 * and formats the remaining text cleanly.
 */
export function postProcessOcrResult(
  rawText: string,
  blocks?: OcrBlockLike[] | null,
  options: { minWordConfidence?: number; minLineConfidence?: number } = {}
): OcrPostProcessResult {
  const minWordConfidence = options.minWordConfidence ?? 38;
  const minLineConfidence = options.minLineConfidence ?? 30;
  let removedLowConfidenceWords = 0;
  let removedNoiseLines = 0;

  if (Array.isArray(blocks) && blocks.length > 0) {
    const cleanedLines: string[] = [];

    for (const block of blocks) {
      const paragraphs = block.paragraphs ?? [];
      for (const paragraph of paragraphs) {
        const lines = paragraph.lines ?? [];
        for (const line of lines) {
          const words = line.words ?? [];
          if (words.length > 0) {
            const keptWords: string[] = [];
            for (const word of words) {
              const token = (word.text || '').trim();
              if (!token) continue;
              const isNoiseOnly = NOISE_ONLY_RE.test(token);
              const isLowConfNoise =
                (isNoiseOnly && word.confidence < 70) ||
                (word.confidence < minWordConfidence &&
                  (token.length <= 2 || isNoiseOnly || !HAS_LETTER_OR_DIGIT_RE.test(token)));
              if (isLowConfNoise) {
                removedLowConfidenceWords += 1;
                continue;
              }
              keptWords.push(token);
            }

            if (keptWords.length === 0) {
              removedNoiseLines += 1;
              continue;
            }

            const joined = cleanOcrLine(keptWords.join(' '));
            const hasLettersOrDigits = HAS_LETTER_OR_DIGIT_RE.test(joined);
            if (!joined || (!hasLettersOrDigits && line.confidence < 75)) {
              removedNoiseLines += 1;
              continue;
            }
            if (line.confidence < minLineConfidence && joined.replace(/[^\p{L}\p{N}]/gu, '').length < 2) {
              removedNoiseLines += 1;
              continue;
            }
            cleanedLines.push(joined);
          } else {
            const cleaned = cleanOcrLine(line.text || '');
            if (!cleaned || (!HAS_LETTER_OR_DIGIT_RE.test(cleaned) && line.confidence < 75)) {
              removedNoiseLines += 1;
              continue;
            }
            cleanedLines.push(cleaned);
          }
        }
      }
      if (cleanedLines.length > 0 && cleanedLines[cleanedLines.length - 1] !== '') {
        cleanedLines.push('');
      }
    }

    const joinedAll = cleanedLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    if (joinedAll) {
      return { text: joinedAll, removedLowConfidenceWords, removedNoiseLines };
    }
  }

  const fallbackLines = (rawText || '')
    .split(/\r?\n/)
    .map((line) => cleanOcrLine(line))
    .filter((line) => {
      if (!line) return true;
      if (NOISE_ONLY_RE.test(line)) {
        removedNoiseLines += 1;
        return false;
      }
      return true;
    });

  const finalText = fallbackLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return {
    text: finalText,
    removedLowConfidenceWords,
    removedNoiseLines,
  };
}

/**
 * Automatically detects whether the extracted OCR output textarea should be RTL or LTR.
 */
export function detectExtractedTextDirection(text: string, primaryLangCode: string): 'rtl' | 'ltr' {
  const arabicMatches = text.match(ARABIC_CHAR_RE) ?? [];
  const otherMatches = text.match(NON_ARABIC_LETTER_RE) ?? [];
  const arabicCount = arabicMatches.length;
  const otherCount = otherMatches.length;

  if (arabicCount === 0 && otherCount === 0) {
    return primaryLangCode === 'ara' ? 'rtl' : 'ltr';
  }
  if (arabicCount > 0 && otherCount === 0) {
    return 'rtl';
  }
  if (arabicCount === 0 && otherCount > 0) {
    return 'ltr';
  }
  if (primaryLangCode === 'ara') {
    return arabicCount >= otherCount * 0.15 ? 'rtl' : 'ltr';
  }
  return arabicCount >= otherCount * 0.4 ? 'rtl' : 'ltr';
}
