import { assertSafeRemoteUrl, MAX_REDIRECTS } from './urlSecurity.ts';
import {
  computeSiteAuditSummary,
  estimateImageSavings,
  extractImageRefsFromHtml,
  inferFormatFromUrlAndMime,
  type AuditedImageItem,
  type DiscoveredImageRef,
  type SiteAuditSummary,
} from './siteImageAuditEngine.ts';

const PAGE_FETCH_TIMEOUT_MS = 10_000;
const IMAGE_PROBE_TIMEOUT_MS = 6_000;
const MAX_HTML_BYTES = 2 * 1024 * 1024; // 2 MB HTML cap
const MAX_PROBE_STREAM_BYTES = 4 * 1024 * 1024; // 4 MB fallback GET cap when Content-Length is missing
const MAX_AUDIT_IMAGES = 24;
const PROBE_CONCURRENCY = 6;

export interface WebsiteAuditResponse {
  targetUrl: string;
  finalUrl: string;
  totalFoundInHtml: number;
  summary: SiteAuditSummary;
  images: AuditedImageItem[];
}

async function fetchSafeHtmlPage(rawUrl: string): Promise<{ html: string; finalUrl: string }> {
  let currentUrl = rawUrl.trim();
  if (!/^https?:\/\//i.test(currentUrl)) {
    currentUrl = `https://${currentUrl}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PAGE_FETCH_TIMEOUT_MS);

  try {
    let response: Response | null = null;
    let finalParsed: URL | null = null;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const checked = await assertSafeRemoteUrl(currentUrl);
      finalParsed = checked.url;

      const res = await fetch(checked.url.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
          'User-Agent':
            'Mozilla/5.0 (compatible; ImageSolutions-SiteAudit/1.0; +https://image-solutions.app)',
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        await res.body?.cancel().catch(() => {});
        if (!location) {
          throw new Error('إعادة توجيه غير مكتملة من الموقع / Incomplete redirect from remote site.');
        }
        if (hop === MAX_REDIRECTS) {
          throw new Error('تجاوز الموقع الحد الأقصى لإعادة التوجيه / Too many redirects.');
        }
        currentUrl = new URL(location, checked.url).toString();
        continue;
      }

      if (!res.ok) {
        await res.body?.cancel().catch(() => {});
        throw new Error(
          `تعذر قراءة صفحة الموقع (HTTP ${res.status}). قد يمنع الموقع الفحص الآلي، جرّب وضع "فحص صورك محلياً" أو لصق كود HTML.`
        );
      }

      response = res;
      break;
    }

    if (!response || !finalParsed) {
      throw new Error('تعذر إتمام الاتصال بالموقع المطلوب.');
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (contentType && !contentType.includes('text/html') && !contentType.includes('xhtml')) {
      await response.body?.cancel().catch(() => {});
      throw new Error('الرابط المدخل لا يعيد صفحة ويب HTML صالحة / URL did not return an HTML page.');
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('محتوى الصفحة فارغ / Empty HTML response.');
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > MAX_HTML_BYTES) {
          chunks.push(value.subarray(0, value.byteLength - (totalBytes - MAX_HTML_BYTES)));
          await reader.cancel().catch(() => {});
          break;
        }
        chunks.push(value);
      }
    }

    const html = Buffer.concat(chunks).toString('utf8');
    return { html, finalUrl: finalParsed.toString() };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('انتهت مهلة قراءة صفحة الموقع (10 ثوانٍ).');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

async function probeSingleImage(ref: DiscoveredImageRef): Promise<AuditedImageItem> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), IMAGE_PROBE_TIMEOUT_MS);

  try {
    let currentUrl = ref.url;
    let res: Response | null = null;
    let method: 'HEAD' | 'GET' = 'HEAD';

    for (let hop = 0; hop <= 2; hop += 1) {
      const checked = await assertSafeRemoteUrl(currentUrl);
      const attempt = await fetch(checked.url.toString(), {
        method,
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'image/avif,image/webp,image/png,image/jpeg,image/svg+xml,image/*;q=0.9,*/*;q=0.1',
          'User-Agent': 'ImageSolutions-SiteAudit/1.0',
        },
      });

      if (attempt.status >= 300 && attempt.status < 400) {
        const location = attempt.headers.get('location');
        await attempt.body?.cancel().catch(() => {});
        if (!location || hop === 2) break;
        currentUrl = new URL(location, checked.url).toString();
        continue;
      }

      if ((attempt.status === 405 || attempt.status === 403 || attempt.status === 400) && method === 'HEAD') {
        await attempt.body?.cancel().catch(() => {});
        method = 'GET';
        continue;
      }

      res = attempt;
      break;
    }

    if (!res || !res.ok) {
      const inferred = inferFormatFromUrlAndMime(ref.url);
      return estimateImageSavings(ref, inferred.formatLabel, inferred.mimeType, null, false);
    }

    const contentType = res.headers.get('content-type') || '';
    const inferred = inferFormatFromUrlAndMime(ref.url, contentType);
    const contentLengthHeader = Number(res.headers.get('content-length') || '0');

    let sizeBytes: number | null =
      Number.isFinite(contentLengthHeader) && contentLengthHeader > 0 ? contentLengthHeader : null;

    if (method === 'HEAD' && sizeBytes === null) {
      await res.body?.cancel().catch(() => {});
      // Fallback bounded GET to measure actual image weight
      const checked = await assertSafeRemoteUrl(currentUrl);
      const getRes = await fetch(checked.url.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'image/*,*/*;q=0.1',
          'User-Agent': 'ImageSolutions-SiteAudit/1.0',
        },
      });
      if (getRes.ok) {
        const cl = Number(getRes.headers.get('content-length') || '0');
        if (Number.isFinite(cl) && cl > 0) {
          sizeBytes = cl;
          await getRes.body?.cancel().catch(() => {});
        } else {
          const reader = getRes.body?.getReader();
          if (reader) {
            let total = 0;
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              if (value) {
                total += value.byteLength;
                if (total >= MAX_PROBE_STREAM_BYTES) {
                  await reader.cancel().catch(() => {});
                  break;
                }
              }
            }
            sizeBytes = total > 0 ? total : null;
          }
        }
      } else {
        await getRes.body?.cancel().catch(() => {});
      }
    } else if (method === 'GET' && sizeBytes === null) {
      const reader = res.body?.getReader();
      if (reader) {
        let total = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            total += value.byteLength;
            if (total >= MAX_PROBE_STREAM_BYTES) {
              await reader.cancel().catch(() => {});
              break;
            }
          }
        }
        sizeBytes = total > 0 ? total : null;
      }
    } else {
      await res.body?.cancel().catch(() => {});
    }

    return estimateImageSavings(ref, inferred.formatLabel, inferred.mimeType, sizeBytes, true);
  } catch {
    const inferred = inferFormatFromUrlAndMime(ref.url);
    return estimateImageSavings(ref, inferred.formatLabel, inferred.mimeType, null, false);
  } finally {
    clearTimeout(timeout);
  }
}

async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const idx = cursor;
      cursor += 1;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx]);
    }
  });

  await Promise.all(workers);
  return results;
}

export async function auditWebsiteImages(rawUrl: string): Promise<WebsiteAuditResponse> {
  const { html, finalUrl } = await fetchSafeHtmlPage(rawUrl);
  const allRefs = extractImageRefsFromHtml(html, finalUrl, 60);
  const selectedRefs = allRefs.slice(0, MAX_AUDIT_IMAGES);

  const audited = await runWithConcurrency(selectedRefs, PROBE_CONCURRENCY, probeSingleImage);

  // Sort heaviest savings opportunities first
  audited.sort((a, b) => b.estimatedSavedBytes - a.estimatedSavedBytes || (b.sizeBytes ?? 0) - (a.sizeBytes ?? 0));

  const summary = computeSiteAuditSummary(audited);

  return {
    targetUrl: rawUrl.trim(),
    finalUrl,
    totalFoundInHtml: allRefs.length,
    summary,
    images: audited,
  };
}
