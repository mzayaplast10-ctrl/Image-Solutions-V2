import dns from 'node:dns/promises';
import net from 'node:net';

export const MAX_REMOTE_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB
export const REMOTE_FETCH_TIMEOUT_MS = 10_000;
export const MAX_REDIRECTS = 3;

export type SafeRasterMime =
  | 'image/png'
  | 'image/jpeg'
  | 'image/webp'
  | 'image/gif'
  | 'image/bmp';

const ALLOWED_SCHEMES = new Set(['http:', 'https:']);

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata',
  'metadata.google.internal',
  'metadata.goog',
  'instance-data',
]);

function ipv4ToUint32(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const val = Number(part);
    if (val < 0 || val > 255) return null;
    num = (num * 256 + val) >>> 0;
  }
  return num;
}

function inCidr4(ipNum: number, baseIp: string, prefixLen: number): boolean {
  const base = ipv4ToUint32(baseIp);
  if (base === null) return false;
  const mask = prefixLen === 0 ? 0 : (0xffffffff << (32 - prefixLen)) >>> 0;
  return (ipNum & mask) === (base & mask);
}

function isBlockedIpv4(ip: string): boolean {
  const n = ipv4ToUint32(ip);
  if (n === null) return true;
  return (
    inCidr4(n, '0.0.0.0', 8) ||
    inCidr4(n, '10.0.0.0', 8) ||
    inCidr4(n, '100.64.0.0', 10) ||
    inCidr4(n, '127.0.0.0', 8) ||
    inCidr4(n, '169.254.0.0', 16) ||
    inCidr4(n, '172.16.0.0', 12) ||
    inCidr4(n, '192.0.0.0', 24) ||
    inCidr4(n, '192.0.2.0', 24) ||
    inCidr4(n, '192.88.99.0', 24) ||
    inCidr4(n, '192.168.0.0', 16) ||
    inCidr4(n, '198.18.0.0', 15) ||
    inCidr4(n, '198.51.100.0', 24) ||
    inCidr4(n, '203.0.113.0', 24) ||
    inCidr4(n, '224.0.0.0', 4) ||
    inCidr4(n, '240.0.0.0', 4)
  );
}

function expandIpv6(ip: string): number[] | null {
  const clean = ip.split('%')[0].toLowerCase();
  const halves = clean.split('::');
  if (halves.length > 2) return null;

  const parseSide = (side: string): number[] | null => {
    if (!side) return [];
    const tokens = side.split(':');
    const out: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.includes('.')) {
        if (i !== tokens.length - 1) return null;
        const v4 = ipv4ToUint32(tok);
        if (v4 === null) return null;
        out.push((v4 >>> 16) & 0xffff, v4 & 0xffff);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(tok)) return null;
        out.push(parseInt(tok, 16));
      }
    }
    return out;
  };

  const left = parseSide(halves[0]);
  if (!left) return null;
  if (halves.length === 1) {
    return left.length === 8 ? left : null;
  }
  const right = parseSide(halves[1]);
  if (!right) return null;
  const zerosNeeded = 8 - (left.length + right.length);
  if (zerosNeeded < 0) return null;
  return [...left, ...Array<number>(zerosNeeded).fill(0), ...right];
}

export function isBlockedIp(rawIp: string): boolean {
  const ip = rawIp.trim().replace(/^\[|\]$/g, '');
  const version = net.isIP(ip);
  if (version === 4) {
    return isBlockedIpv4(ip);
  }
  if (version === 6) {
    const groups = expandIpv6(ip);
    if (!groups) return true;

    const isAllZero = groups.every((g) => g === 0);
    if (isAllZero) return true; // ::

    const isLoopback = groups.slice(0, 7).every((g) => g === 0) && groups[7] === 1;
    if (isLoopback) return true; // ::1

    // Link-local fe80::/10
    if ((groups[0] & 0xffc0) === 0xfe80) return true;
    // Unique local fc00::/7
    if ((groups[0] & 0xfe00) === 0xfc00) return true;
    // Multicast ff00::/8
    if ((groups[0] & 0xff00) === 0xff00) return true;

    // IPv4-mapped ::ffff:a.b.c.d or IPv4-compatible ::a.b.c.d
    const isV4Mapped =
      groups[0] === 0 &&
      groups[1] === 0 &&
      groups[2] === 0 &&
      groups[3] === 0 &&
      groups[4] === 0 &&
      (groups[5] === 0xffff || groups[5] === 0);
    if (isV4Mapped) {
      const v4 = `${groups[6] >>> 8}.${groups[6] & 0xff}.${groups[7] >>> 8}.${groups[7] & 0xff}`;
      return isBlockedIpv4(v4);
    }

    // 64:ff9b::/96 NAT64 well-known prefix
    if (groups[0] === 0x0064 && groups[1] === 0xff9b && groups[2] === 0 && groups[3] === 0 && groups[4] === 0 && groups[5] === 0) {
      const v4 = `${groups[6] >>> 8}.${groups[6] & 0xff}.${groups[7] >>> 8}.${groups[7] & 0xff}`;
      return isBlockedIpv4(v4);
    }

    return false;
  }
  return true;
}

export type DnsLookupFn = (hostname: string) => Promise<Array<{ address: string; family: number }>>;

const defaultDnsLookup: DnsLookupFn = (hostname) => dns.lookup(hostname, { all: true });

export function validateUrlSyntax(rawUrl: string): URL {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new Error('يرجى إدخال رابط URL صالح / Please provide a valid URL.');
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('صيغة الرابط غير صالحة / Malformed URL.');
  }

  if (!ALLOWED_SCHEMES.has(parsed.protocol)) {
    throw new Error('يُسمح فقط بروابط http و https / Only http and https URLs are allowed.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('الروابط التي تحتوي بيانات دخول غير مسموحة / URLs with embedded credentials are not allowed.');
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) {
    throw new Error('اسم النطاق غير صالح / Invalid hostname.');
  }
  if (
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('الروابط المحلية أو الداخلية غير مسموحة / Local or internal hostnames are blocked.');
  }

  return parsed;
}

export async function assertSafeRemoteUrl(
  rawUrl: string,
  lookupFn: DnsLookupFn = defaultDnsLookup
): Promise<{ url: URL; addresses: string[] }> {
  const url = validateUrlSyntax(rawUrl);
  const host = url.hostname.replace(/^\[|\]$/g, '');

  if (net.isIP(host) !== 0) {
    if (isBlockedIp(host)) {
      throw new Error('عنوان IP الخاص أو المحلي غير مسموح / Private or local IP addresses are blocked.');
    }
    return { url, addresses: [host] };
  }

  let resolved: Array<{ address: string; family: number }>;
  try {
    resolved = await lookupFn(host);
  } catch {
    throw new Error('تعذر تحليل اسم النطاق للرابط المطلوب / Could not resolve remote hostname.');
  }

  if (!resolved || resolved.length === 0) {
    throw new Error('لم يعِد اسم النطاق أي عنوان IP صالح / Hostname returned no IP addresses.');
  }

  for (const entry of resolved) {
    if (isBlockedIp(entry.address)) {
      throw new Error('الرابط يشير إلى شبكة خاصة أو محلية محظورة / Target resolves to a blocked private network.');
    }
  }

  return { url, addresses: resolved.map((r) => r.address) };
}

export function detectImageMimeFromBytes(bytes: Uint8Array): SafeRasterMime | null {
  if (bytes.length < 4) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // GIF: GIF87a or GIF89a
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return 'image/gif';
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
    return 'image/webp';
  }

  // BMP: BM
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'image/bmp';
  }

  return null;
}

export function deriveSafeImageFilename(url: URL, mime: SafeRasterMime): string {
  const extMap: Record<SafeRasterMime, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/bmp': 'bmp',
  };
  const ext = extMap[mime];
  let rawSeg = url.pathname.split('/').filter(Boolean).pop() ?? 'remote-image';
  try {
    rawSeg = decodeURIComponent(rawSeg);
  } catch {
    // keep raw segment if malformed percent encoding
  }
  const stripped =
    rawSeg
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'remote-image';
  return `${stripped}.${ext}`;
}

export interface RemoteImageResult {
  buffer: Buffer;
  mimeType: SafeRasterMime;
  fileName: string;
  finalUrl: string;
}

export async function fetchSafeRemoteImage(rawUrl: string): Promise<RemoteImageResult> {
  let currentUrl = rawUrl;
  let finalParsed: URL | null = null;
  let response: Response | null = null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REMOTE_FETCH_TIMEOUT_MS);

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const checked = await assertSafeRemoteUrl(currentUrl);
      finalParsed = checked.url;

      const res = await fetch(checked.url.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'image/png,image/jpeg,image/webp,image/gif,image/bmp;q=0.9,*/*;q=0.1',
          'User-Agent': 'ImageSolutions-Fetcher/1.0',
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        await res.body?.cancel().catch(() => {});
        if (!location) {
          throw new Error('إعادة توجيه غير مكتملة من الخادم البعيد / Incomplete redirect from remote server.');
        }
        if (hop === MAX_REDIRECTS) {
          throw new Error('تجاوز الرابط الحد الأقصى لإعادة التوجيه / Too many redirects.');
        }
        currentUrl = new URL(location, checked.url).toString();
        continue;
      }

      if (!res.ok) {
        await res.body?.cancel().catch(() => {});
        throw new Error(`فشل جلب الصورة من الرابط (HTTP ${res.status}) / Remote server returned HTTP ${res.status}.`);
      }

      response = res;
      break;
    }

    if (!response || !finalParsed) {
      throw new Error('تعذر إتمام جلب الصورة / Failed to complete remote fetch.');
    }

    const declaredType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (
      declaredType &&
      !declaredType.startsWith('image/') &&
      declaredType !== 'application/octet-stream' &&
      declaredType !== 'binary/octet-stream'
    ) {
      await response.body?.cancel().catch(() => {});
      throw new Error('الرابط لا يشير إلى ملف صورة صالح / URL did not return an image content type.');
    }

    const declaredLength = Number(response.headers.get('content-length') || '0');
    if (Number.isFinite(declaredLength) && declaredLength > MAX_REMOTE_IMAGE_BYTES) {
      await response.body?.cancel().catch(() => {});
      throw new Error('حجم الصورة يتجاوز الحد الأقصى المسموح (20 MB) / Image exceeds the 20 MB limit.');
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('تعذر قراءة محتوى الصورة من الخادم البعيد / Empty response body.');
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > MAX_REMOTE_IMAGE_BYTES) {
          await reader.cancel().catch(() => {});
          throw new Error('حجم الصورة يتجاوز الحد الأقصى المسموح (20 MB) / Image exceeds the 20 MB limit.');
        }
        chunks.push(value);
      }
    }

    const buffer = Buffer.concat(chunks, totalBytes);
    const detectedMime = detectImageMimeFromBytes(buffer);
    if (!detectedMime) {
      throw new Error(
        'الملف المحمّل ليس صورة مدعومة (PNG / JPG / WebP / GIF / BMP) / Downloaded bytes are not a valid supported raster image.'
      );
    }

    return {
      buffer,
      mimeType: detectedMime,
      fileName: deriveSafeImageFilename(finalParsed, detectedMime),
      finalUrl: finalParsed.toString(),
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('انتهت مهلة الاتصال بالرابط (10 ثوانٍ) / Remote image request timed out.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
