export interface EncodedBase64Outputs {
  mimeType: string;
  formatLabel: string;
  rawBase64: string;
  dataUri: string;
  cssBackgroundSnippet: string;
  htmlImgTag: string;
  markdownSnippet: string;
  binaryBytes: number;
  base64Length: number;
  overheadPercent: number;
}

export interface DecodedBase64ImageResult {
  ok: true;
  mimeType: string;
  formatLabel: string;
  fileExtension: string;
  bytes: Uint8Array;
  normalizedBase64: string;
  dataUri: string;
}

export interface DecodedBase64ImageError {
  ok: false;
  errorCode: 'empty' | 'invalid-base64' | 'unsupported-or-corrupt';
}

export function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  const clean = normalizeBase64Token(base64);
  const binary = atob(clean);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function normalizeBase64Token(raw: string): string {
  let cleaned = raw.trim().replace(/\s+/g, '');
  cleaned = cleaned.replace(/-/g, '+').replace(/_/g, '/');
  const mod = cleaned.length % 4;
  if (mod === 2) cleaned += '==';
  else if (mod === 3) cleaned += '=';
  return cleaned;
}

export function detectImageMimeFromMagicBytes(bytes: Uint8Array): {
  mimeType: string;
  formatLabel: string;
  fileExtension: string;
} | null {
  if (bytes.length < 4) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { mimeType: 'image/png', formatLabel: 'PNG', fileExtension: 'png' };
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mimeType: 'image/jpeg', formatLabel: 'JPG', fileExtension: 'jpg' };
  }

  // GIF: GIF87a / GIF89a
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return { mimeType: 'image/gif', formatLabel: 'GIF', fileExtension: 'gif' };
  }

  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mimeType: 'image/webp', formatLabel: 'WebP', fileExtension: 'webp' };
  }

  // BMP: BM
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return { mimeType: 'image/bmp', formatLabel: 'BMP', fileExtension: 'bmp' };
  }

  // ICO: 00 00 01 00
  if (bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0x01 && bytes[3] === 0x00) {
    return { mimeType: 'image/x-icon', formatLabel: 'ICO', fileExtension: 'ico' };
  }

  // AVIF: ....ftypavif
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70 &&
    bytes[8] === 0x61 &&
    bytes[9] === 0x76 &&
    bytes[10] === 0x69 &&
    bytes[11] === 0x66
  ) {
    return { mimeType: 'image/avif', formatLabel: 'AVIF', fileExtension: 'avif' };
  }

  // SVG text signature check
  const headText = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, Math.min(bytes.length, 512)))
    .trimStart()
    .toLowerCase();
  if (headText.startsWith('<svg') || (headText.startsWith('<?xml') && headText.includes('<svg'))) {
    return { mimeType: 'image/svg+xml', formatLabel: 'SVG', fileExtension: 'svg' };
  }

  return null;
}

export function mimeToExtensionAndLabel(mimeType: string): {
  formatLabel: string;
  fileExtension: string;
} {
  const m = mimeType.toLowerCase();
  if (m.includes('png')) return { formatLabel: 'PNG', fileExtension: 'png' };
  if (m.includes('jpeg') || m.includes('jpg')) return { formatLabel: 'JPG', fileExtension: 'jpg' };
  if (m.includes('webp')) return { formatLabel: 'WebP', fileExtension: 'webp' };
  if (m.includes('gif')) return { formatLabel: 'GIF', fileExtension: 'gif' };
  if (m.includes('svg')) return { formatLabel: 'SVG', fileExtension: 'svg' };
  if (m.includes('bmp')) return { formatLabel: 'BMP', fileExtension: 'bmp' };
  if (m.includes('icon') || m.includes('ico')) return { formatLabel: 'ICO', fileExtension: 'ico' };
  if (m.includes('avif')) return { formatLabel: 'AVIF', fileExtension: 'avif' };
  return { formatLabel: 'PNG', fileExtension: 'png' };
}

export function buildEncodedBase64Outputs(params: {
  rawBase64: string;
  mimeType: string;
  binaryBytes: number;
  width?: number;
  height?: number;
  altText?: string;
}): EncodedBase64Outputs {
  const mimeType = params.mimeType || 'image/png';
  const { formatLabel } = mimeToExtensionAndLabel(mimeType);
  const rawBase64 = params.rawBase64.replace(/\s+/g, '');
  const dataUri = `data:${mimeType};base64,${rawBase64}`;
  const escapedAlt = (params.altText || 'Embedded image').replace(/"/g, '&quot;');
  const sizeAttrs =
    params.width && params.height ? ` width="${params.width}" height="${params.height}"` : '';

  const cssBackgroundSnippet = `.image-asset {\n  background-image: url("${dataUri}");\n  background-size: contain;\n  background-repeat: no-repeat;\n  background-position: center;\n}`;
  const htmlImgTag = `<img src="${dataUri}" alt="${escapedAlt}"${sizeAttrs} />`;
  const markdownSnippet = `![${params.altText || 'image'}](${dataUri})`;

  const base64Length = dataUri.length;
  const overheadPercent =
    params.binaryBytes > 0
      ? Math.round(((base64Length - params.binaryBytes) / params.binaryBytes) * 1000) / 10
      : 0;

  return {
    mimeType,
    formatLabel,
    rawBase64,
    dataUri,
    cssBackgroundSnippet,
    htmlImgTag,
    markdownSnippet,
    binaryBytes: params.binaryBytes,
    base64Length,
    overheadPercent,
  };
}

export function parseBase64ImageInput(
  rawInput: string
): DecodedBase64ImageResult | DecodedBase64ImageError {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, errorCode: 'empty' };
  }

  let candidate = trimmed;
  let declaredMime: string | null = null;

  // Support pasting HTML <img src="..."> or CSS url(...) directly
  const dataUriMatch = trimmed.match(
    /data:(image\/[a-z0-9.+-]+)(?:;[a-z0-9=+-]+)*;base64,([A-Za-z0-9+/=_\-\s]+)/i
  );
  if (dataUriMatch) {
    declaredMime = dataUriMatch[1].toLowerCase();
    candidate = dataUriMatch[2];
  } else if (candidate.startsWith('data:')) {
    const commaIdx = candidate.indexOf(',');
    if (commaIdx !== -1) {
      const header = candidate.slice(5, commaIdx);
      const mimePart = header.split(';')[0].trim().toLowerCase();
      if (mimePart.startsWith('image/')) declaredMime = mimePart;
      candidate = candidate.slice(commaIdx + 1);
    }
  }

  const normalized = normalizeBase64Token(candidate);
  if (!normalized || normalized.length % 4 === 1 || !/^[A-Za-z0-9+/]+={0,2}$/.test(normalized)) {
    return { ok: false, errorCode: 'invalid-base64' };
  }

  let bytes: Uint8Array;
  try {
    bytes = base64ToBytes(normalized);
  } catch {
    return { ok: false, errorCode: 'invalid-base64' };
  }

  if (bytes.length === 0) {
    return { ok: false, errorCode: 'invalid-base64' };
  }

  const detected = detectImageMimeFromMagicBytes(bytes);
  if (!detected && !declaredMime) {
    return { ok: false, errorCode: 'unsupported-or-corrupt' };
  }

  const resolvedMime = detected?.mimeType ?? declaredMime ?? 'image/png';
  const formatMeta = detected ?? mimeToExtensionAndLabel(resolvedMime);

  return {
    ok: true,
    mimeType: resolvedMime,
    formatLabel: formatMeta.formatLabel,
    fileExtension: formatMeta.fileExtension,
    bytes,
    normalizedBase64: normalized,
    dataUri: `data:${resolvedMime};base64,${normalized}`,
  };
}
