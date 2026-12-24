import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { detectImageMimeFromBytes, fetchSafeRemoteImage } from './src/lib/urlSecurity.ts';
import { auditWebsiteImages } from './src/lib/siteImageAuditServer.ts';
import { OCR_LANGUAGES } from './src/lib/ocrLanguages.ts';
import {
  checkUploadRateLimit,
  deleteHostedImage,
  getHostedImage,
  saveHostedImage,
} from './src/lib/imageToLinkServer.ts';
import { buildRobotsTxt, buildSitemapXml } from './src/lib/seo.ts';
import { parseOcrTableJson } from './src/lib/excelTableOcrEngine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_SIZES = new Set(['1K', '2K', '4K']);
const ALLOWED_RATIOS = new Set(['1:1', '16:9', '9:16', '4:3', '3:4']);

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

async function startServer() {
  const app = express();

  // Explicit Content-Security-Policy allowing Web Workers (blob:), WASM (wasm-unsafe-eval),
  // and trusted Tesseract.js traineddata CDNs with IndexedDB caching.
  // Deliberately omits frame-ancestors so the AI Studio preview iframe works seamlessly.
  const isDev = process.env.NODE_ENV !== 'production';
  const connectSources = [
    "'self'",
    'https://cdn.jsdelivr.net',
    'https://tessdata.projectnaptha.com',
    'https://fonts.googleapis.com',
    'https://fonts.gstatic.com',
    'blob:',
    'data:',
    ...(isDev ? ['ws:', 'wss:'] : []),
  ].join(' ');

  const cspHeader = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net",
    "worker-src 'self' blob:",
    "child-src 'self' blob:",
    `connect-src ${connectSources}`,
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "media-src 'self' data: blob:",
    "object-src 'none'",
    "base-uri 'self'",
  ].join('; ');

  app.use((_req, res, next) => {
    res.setHeader('Content-Security-Policy', cspHeader);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const getPublicOrigin = (req: express.Request): string => {
    const configured = process.env.APP_URL?.trim();
    if (configured) {
      try {
        const parsed = new URL(configured);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          return parsed.origin;
        }
      } catch {
        // Fall through to request headers
      }
    }
    const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
    const proto = rawProto === 'https' ? 'https' : 'http';
    const rawHost = String(req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`)
      .split(',')[0]
      .trim()
      .replace(/[^\w.:-]/g, '');
    return `${proto}://${rawHost}`;
  };

  // Dedicated larger body limit only for direct image hosting uploads (max 5 MB decoded)
  app.post('/api/images/host', express.json({ limit: '8mb' }), (req, res) => {
    const clientIp = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'local')
      .split(',')[0]
      .trim();
    if (!checkUploadRateLimit(clientIp)) {
      res.status(429).json({
        error:
          'تجاوزت الحد المسموح به مؤقتاً للرفع. يرجى المحاولة بعد دقائق قليلة / Too many uploads. Please wait a few minutes and try again.',
      });
      return;
    }

    try {
      const { imageDataUrl, altText, ttlHours, width, height } = req.body ?? {};
      if (typeof imageDataUrl !== 'string' || imageDataUrl.length < 32) {
        res.status(400).json({
          error: 'يرجى اختيار صورة صالحة للرفع / Please select a valid image file to upload.',
        });
        return;
      }

      const saved = saveHostedImage({
        dataUrl: imageDataUrl,
        altText: typeof altText === 'string' ? altText : '',
        ttlHours,
        width: typeof width === 'number' ? width : undefined,
        height: typeof height === 'number' ? height : undefined,
      });

      const origin = getPublicOrigin(req);
      const url = `${origin}/i/${saved.id}`;

      res.status(201).json({
        ...saved,
        url,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to host image';
      res.status(400).json({ error: msg });
    }
  });

  app.get('/i/:id', (req, res) => {
    const id = req.params.id;
    const hosted = getHostedImage(id);
    if (!hosted) {
      res.status(404).type('text/plain; charset=utf-8').send('Image not found or expired.');
      return;
    }
    res.setHeader('Content-Type', hosted.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `inline; filename="${hosted.fileName}"`);
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Content-Length', String(hosted.sizeBytes));
    res.send(hosted.buffer);
  });

  // Dedicated Vision OCR endpoint using server-side Gemini Vision (gemini-helium) for complex layouts
  const OCR_ALLOWED_LANGS = new Map(OCR_LANGUAGES.map((l) => [l.code, l.nameEn]));
  const visionRateBuckets = new Map<string, number[]>();
  const checkVisionRateLimit = (ip: string): boolean => {
    const now = Date.now();
    const windowMs = 60_000;
    const recent = (visionRateBuckets.get(ip) ?? []).filter((ts) => now - ts < windowMs);
    if (recent.length >= 20) {
      visionRateBuckets.set(ip, recent);
      return false;
    }
    recent.push(now);
    visionRateBuckets.set(ip, recent);
    return true;
  };

  app.post('/api/ocr/vision', express.json({ limit: '10mb' }), async (req, res) => {
    const clientIp = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'local')
      .split(',')[0]
      .trim();
    if (!checkVisionRateLimit(clientIp)) {
      res.status(429).json({
        error:
          'تجاوزت الحد المؤقت لطلبات الذكاء الاصطناعي. يرجى الانتظار دقيقة والمحاولة مجدداً. / Too many AI OCR requests. Please wait a minute and try again.',
      });
      return;
    }

    try {
      const { imageDataUrl, languages } = req.body ?? {};
      if (typeof imageDataUrl !== 'string' || !/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(imageDataUrl)) {
        res.status(400).json({
          error: 'يرجى إرسال صورة صالحة (PNG / JPG / WebP). / Please provide a valid PNG, JPG, or WebP image.',
        });
        return;
      }

      const commaIdx = imageDataUrl.indexOf(',');
      const base64Payload = imageDataUrl.slice(commaIdx + 1).trim();
      const buffer = Buffer.from(base64Payload, 'base64');
      if (buffer.byteLength < 32 || buffer.byteLength > 6 * 1024 * 1024) {
        res.status(400).json({
          error: 'حجم الصورة يجب أن يكون أقل من 6 ميجابايت. / Image size must be under 6 MB.',
        });
        return;
      }

      const detectedMime = detectImageMimeFromBytes(new Uint8Array(buffer));
      if (!detectedMime) {
        res.status(400).json({
          error: 'محتوى الملف ليس صورة صالحة مدعومة. / File content is not a supported raster image.',
        });
        return;
      }

      const safeLangNames: string[] = [];
      if (Array.isArray(languages)) {
        for (const item of languages.slice(0, 2)) {
          if (typeof item === 'string' && OCR_ALLOWED_LANGS.has(item as never)) {
            safeLangNames.push(OCR_ALLOWED_LANGS.get(item as never)!);
          }
        }
      }
      const langHint =
        safeLangNames.length > 0
          ? `Expected language(s): ${safeLangNames.join(' and ')}.`
          : 'Auto-detect the language(s) among Arabic, English, French, Spanish, German, Italian, Portuguese, Russian, Simplified Chinese, Japanese, Korean, and Hindi.';

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'مفتاح GEMINI_API_KEY غير متوفر حالياً في إعدادات الخادم (Settings > Secrets). / GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are a precision multilingual OCR engine. Transcribe EVERY legible word verbatim from the provided image. Preserve paragraph breaks, natural reading order (RTL for Arabic, LTR for Latin/CJK/Devanagari), punctuation, and table rows using clean spacing or simple pipe alignment. Completely ignore decorative borders, frames, shapes, background art, and watermarks. Output ONLY the extracted text with zero preamble, zero markdown code fences, and zero explanations. If no readable text exists, return an empty string.',
        input: [
          {
            type: 'image',
            mime_type: detectedMime,
            data: buffer.toString('base64'),
          },
          {
            type: 'text',
            text: `Extract all visible text accurately from this image. ${langHint}`,
          },
        ],
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const extractedText = (interaction.output_text ?? '').trim();
      res.json({
        text: extractedText,
        mode: 'ai-vision',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Vision OCR failed';
      const isQuota =
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('429') ||
        msg.includes('Rate limit exceeded');
      if (isQuota) {
        res.status(429).json({
          error:
            'تم الوصول لحد الاستخدام المؤقت لخدمة الذكاء الاصطناعي. يرجى المحاولة بعد قليل أو استخدام الوضع المحلي السريع. / AI Vision OCR rate limit reached. Please retry shortly or switch to Fast Local OCR.',
        });
        return;
      }
      if (msg.includes('PERMISSION_DENIED') || msg.includes('403') || msg.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error:
            'مفتاح API الحالي لا يملك صلاحية استخدام خدمة الرؤية الذكية. تحقق من Settings > Secrets. / API key lacks permission for AI Vision OCR. Check Settings > Secrets.',
        });
        return;
      }
      console.error('[/api/ocr/vision] Unexpected error:', msg);
      res.status(500).json({
        error:
          'حدث خطأ أثناء معالجة الصورة عبر الذكاء الاصطناعي. يمكنك المحاولة مجدداً أو التبديل إلى الوضع المحلي السريع. / Failed to process image with AI Vision OCR. Please retry or use Fast Local OCR.',
      });
    }
  });

  // Dedicated AI Table Structure OCR endpoint for Excel Table Studio (structured JSON with merges & RTL/LTR)
  app.post('/api/excel/ocr-table', express.json({ limit: '10mb' }), async (req, res) => {
    const clientIp = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'local')
      .split(',')[0]
      .trim();
    if (!checkVisionRateLimit(clientIp)) {
      res.status(429).json({
        error:
          'تجاوزت الحد المؤقت لطلبات الذكاء الاصطناعي. يرجى الانتظار دقيقة والمحاولة مجدداً. / Too many AI Table OCR requests. Please wait a minute and try again.',
      });
      return;
    }

    try {
      const { imageDataUrl, preferredDirection = 'auto' } = req.body ?? {};
      if (typeof imageDataUrl !== 'string' || !/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(imageDataUrl)) {
        res.status(400).json({
          error: 'يرجى إرسال صورة جدول صالحة (PNG / JPG / WebP). / Please upload a valid PNG, JPG, or WebP table image.',
        });
        return;
      }

      const safeDir =
        preferredDirection === 'rtl' || preferredDirection === 'ltr' ? preferredDirection : 'auto';

      const commaIdx = imageDataUrl.indexOf(',');
      const base64Payload = imageDataUrl.slice(commaIdx + 1).trim();
      const buffer = Buffer.from(base64Payload, 'base64');
      if (buffer.byteLength < 32 || buffer.byteLength > 6 * 1024 * 1024) {
        res.status(400).json({
          error: 'حجم الصورة يجب أن يكون أقل من 6 ميجابايت. / Image size must be under 6 MB.',
        });
        return;
      }

      const detectedMime = detectImageMimeFromBytes(new Uint8Array(buffer));
      if (!detectedMime) {
        res.status(400).json({
          error: 'محتوى الملف ليس صورة صالحة مدعومة. / File content is not a supported raster image.',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'مفتاح GEMINI_API_KEY غير متوفر حالياً في إعدادات الخادم (Settings > Secrets). / GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
        return;
      }

      const directionHint =
        safeDir === 'rtl'
          ? 'Treat the table as RTL (Arabic/Hebrew/Persian): column c=0 MUST be the RIGHTMOST column.'
          : safeDir === 'ltr'
          ? 'Treat the table as LTR: column c=0 MUST be the LEFTMOST column.'
          : 'Auto-detect direction: if the table is predominantly Arabic/Hebrew/Persian, set direction="rtl" and make column c=0 the RIGHTMOST column; otherwise set direction="ltr" and make column c=0 the LEFTMOST column.';

      const tableSchema = {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'Short concise worksheet title (max 30 chars) describing the table.',
          },
          direction: {
            type: 'string',
            enum: ['rtl', 'ltr'],
            description: 'Detected reading direction of the table.',
          },
          headerText: {
            type: 'string',
            description: 'Any document header text above the main table (e.g. school/company name, date, exam title). Empty string if none.',
          },
          footerText: {
            type: 'string',
            description: 'Any document footer text below the main table (e.g. signatures, notes, approval lines). Empty string if none.',
          },
          rowCount: {
            type: 'integer',
            description: 'Total number of grid rows (1 to 60).',
          },
          colCount: {
            type: 'integer',
            description: 'Total number of grid columns (1 to 26).',
          },
          cells: {
            type: 'array',
            description: 'All non-empty or merged/styled cells using 0-based row (r) and column (c) coordinates. Merged cells are specified ONLY at their top-left (in LTR) or top-right (in RTL) origin with rowSpan and/or colSpan > 1; do not emit covered cells.',
            items: {
              type: 'object',
              properties: {
                r: { type: 'integer' },
                c: { type: 'integer' },
                text: { type: 'string' },
                rowSpan: { type: 'integer' },
                colSpan: { type: 'integer' },
                bold: { type: 'boolean' },
                align: { type: 'string', enum: ['left', 'center', 'right'] },
                bgColor: { type: 'string', description: 'Optional 6-digit hex fill color like #E2E8F0 only if clearly shaded.' },
                color: { type: 'string', description: 'Optional 6-digit hex text color like #FFFFFF only if light text on dark background.' },
              },
              required: ['r', 'c', 'text'],
            },
          },
        },
        required: ['direction', 'rowCount', 'colCount', 'cells'],
      };

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are a world-class spreadsheet and table-structure OCR engine. Analyze the provided image of a printed, scanned, photographed, or digital table (including Arabic school transcripts, invoices, attendance sheets, schedules, and multi-header reports). Extract EVERY row, column, merged cell (rowSpan / colSpan), and verbatim text value accurately in its original language without translating or summarizing. Never invent missing text. Preserve exact numbers, grades, dates, and codes. For merged cells, emit only the origin cell with rowSpan/colSpan and skip covered coordinates so merges never overlap. In RTL tables, column index c=0 is the RIGHTMOST column and increases leftward. Capture separate document titles/banners/metadata above the table in headerText and signatures/footnotes below the table in footerText. Return ONLY valid JSON matching the schema.',
        input: [
          {
            type: 'image',
            mime_type: detectedMime,
            data: buffer.toString('base64'),
          },
          {
            type: 'text',
            text: `Extract the full table structure, merged cells, text verbatim, headerText, and footerText into the JSON schema. ${directionHint} Keep rowCount <= 60 and colCount <= 26.`,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: tableSchema,
        },
        generation_config: {
          thinking_level: 'medium',
        },
        store: false,
      });

      const rawOutput = (interaction.output_text ?? '').trim();
      if (!rawOutput) {
        res.status(502).json({
          error:
            'لم يُرجع محرك الذكاء الاصطناعي بيانات جدول من هذه الصورة. تأكد من وضوح الصورة وأعد المحاولة. / The AI engine returned no table data for this image. Please try a clearer image.',
        });
        return;
      }

      const tablePayload = parseOcrTableJson(rawOutput);
      if (tablePayload.cells.length === 0) {
        res.status(422).json({
          error:
            'لم يتم اكتشاف جدول واضح داخل هذه الصورة. جرّب قص الصورة حول حدود الجدول أو رفع صورة أوضح. / No clear table structure was detected in this image. Try cropping closer to the table borders or using a sharper photo.',
        });
        return;
      }

      res.json({
        table: tablePayload,
        mode: 'ai-table-ocr',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI Table OCR failed';
      const isQuota =
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('429') ||
        msg.includes('Rate limit exceeded');
      if (isQuota) {
        res.status(429).json({
          error:
            'تم الوصول لحد الاستخدام المؤقت لخدمة الذكاء الاصطناعي. يرجى المحاولة بعد قليل. / AI Table OCR rate limit reached. Please retry shortly.',
        });
        return;
      }
      if (msg.includes('PERMISSION_DENIED') || msg.includes('403') || msg.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error:
            'مفتاح API الحالي لا يملك صلاحية استخدام خدمة الرؤية الذكية. تحقق من Settings > Secrets. / API key lacks permission for AI Table OCR. Check Settings > Secrets.',
        });
        return;
      }
      console.error('[/api/excel/ocr-table] Unexpected error:', msg);
      res.status(500).json({
        error:
          'حدث خطأ أثناء تحليل الجدول بالذكاء الاصطناعي. يرجى المحاولة مجدداً بصورة أوضح. / Failed to analyze table image with AI. Please retry with a clearer image.',
      });
    }
  });

  app.use(express.json({ limit: '2mb' }));

  app.delete('/api/images/host/:id', (req, res) => {
    const id = req.params.id;
    const tokenFromHeader = String(req.headers['x-delete-token'] || '');
    const tokenFromBody = typeof req.body?.deleteToken === 'string' ? req.body.deleteToken : '';
    const token = tokenFromHeader || tokenFromBody;

    const result = deleteHostedImage(id, token);
    if (!result.deleted) {
      if (result.reason === 'invalid_token') {
        res.status(403).json({ error: 'رمز الحذف غير صحيح / Invalid delete token.' });
        return;
      }
      res.status(404).json({ error: 'الصورة غير موجودة أو منتهية الصلاحية / Image not found or already expired.' });
      return;
    }
    res.json({ ok: true });
  });

  const downloadsDir = path.resolve(__dirname, 'public', 'downloads');
  app.use(
    '/downloads',
    express.static(downloadsDir, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.zip')) {
          res.setHeader('Content-Type', 'application/zip');
          res.setHeader('Content-Disposition', `attachment; filename="${path.basename(filePath)}"`);
        }
      },
    })
  );

  // Serve local Tesseract worker, WASM core, and bundled ara/eng traineddata for zero-latency offline OCR
  app.get('/tesseract/worker.min.js', (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(path.resolve(__dirname, 'node_modules/tesseract.js/dist/worker.min.js'));
  });
  app.use(
    '/tesseract/core',
    express.static(path.resolve(__dirname, 'node_modules/tesseract.js-core'), {
      maxAge: '1d',
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.wasm')) {
          res.setHeader('Content-Type', 'application/wasm');
        }
      },
    })
  );
  app.get('/tesseract/lang/ara.traineddata.gz', (_req, res) => {
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.sendFile(
      path.resolve(__dirname, 'node_modules/@tesseract.js-data/ara/4.0.0_best_int/ara.traineddata.gz')
    );
  });
  app.get('/tesseract/lang/eng.traineddata.gz', (_req, res) => {
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.sendFile(path.resolve(__dirname, 'node_modules/@tesseract.js-data/eng/4.0.0/eng.traineddata.gz'));
  });

  app.get('/sw.js', (_req, res) => {
    const swProdPath = path.resolve(__dirname, 'dist', 'sw.js');
    const swPublicPath = path.resolve(__dirname, 'public', 'sw.js');
    const swPath = process.env.NODE_ENV === 'production' && fs.existsSync(swProdPath) ? swProdPath : swPublicPath;
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Service-Worker-Allowed', '/');
    res.sendFile(swPath);
  });

  app.get('/manifest.json', (_req, res) => {
    const mfProdPath = path.resolve(__dirname, 'dist', 'manifest.json');
    const mfPublicPath = path.resolve(__dirname, 'public', 'manifest.json');
    const mfPath = process.env.NODE_ENV === 'production' && fs.existsSync(mfProdPath) ? mfProdPath : mfPublicPath;
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.sendFile(mfPath);
  });

  app.get('/robots.txt', (req, res) => {
    const origin = getPublicOrigin(req);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('text/plain; charset=utf-8').send(buildRobotsTxt(origin));
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = getPublicOrigin(req);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('application/xml; charset=utf-8').send(buildSitemapXml(origin));
  });

  app.post('/api/images/fetch-url', async (req, res) => {
    try {
      const { url } = req.body ?? {};
      if (typeof url !== 'string' || url.trim().length < 8 || url.trim().length > 2048) {
        res.status(400).json({
          error: 'يرجى إدخال رابط صورة صالح يبدأ بـ http أو https / Please enter a valid http/https image URL.',
        });
        return;
      }

      const result = await fetchSafeRemoteImage(url);
      res.json({
        dataUrl: `data:${result.mimeType};base64,${result.buffer.toString('base64')}`,
        mimeType: result.mimeType,
        fileName: result.fileName,
        bytes: result.buffer.byteLength,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch remote image';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/images/audit-site', async (req, res) => {
    try {
      const { url } = req.body ?? {};
      if (typeof url !== 'string' || url.trim().length < 4 || url.trim().length > 2048) {
        res.status(400).json({
          error: 'يرجى إدخال رابط موقع صالح يبدأ بـ https:// أو http:// / Please enter a valid website URL.',
        });
        return;
      }

      const report = await auditWebsiteImages(url.trim());
      res.json(report);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to audit website images';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/images/generate', async (req, res) => {
    try {
      const { prompt, imageSize = '1K', aspectRatio = '1:1' } = req.body ?? {};

      if (typeof prompt !== 'string' || prompt.trim().length < 2 || prompt.trim().length > 2000) {
        res.status(400).json({
          error: 'يرجى إدخال وصف نصي واضح (بين 2 و2000 حرف) / Please provide a valid prompt (2-2000 chars).',
        });
        return;
      }

      if (!ALLOWED_SIZES.has(imageSize)) {
        res.status(400).json({
          error: 'حجم الصورة يجب أن يكون 1K أو 2K أو 4K / Image size must be 1K, 2K, or 4K.',
        });
        return;
      }

      if (!ALLOWED_RATIOS.has(aspectRatio)) {
        res.status(400).json({
          error: 'نسبة الأبعاد غير مدعومة / Unsupported aspect ratio.',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'مفتاح GEMINI_API_KEY غير متوفر حاليًا في إعدادات الخادم (Settings > Secrets) / GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-nano-banana-3',
        input: prompt.trim(),
        response_format: {
          type: 'image',
          aspect_ratio: aspectRatio,
          image_size: imageSize,
        },
        store: false,
      });

      let imgData = interaction.output_image?.data;
      let mimeType = interaction.output_image?.mime_type || 'image/png';

      if (!imgData && Array.isArray(interaction.steps)) {
        for (const step of interaction.steps) {
          if (step.type === 'model_output' && Array.isArray(step.content)) {
            for (const block of step.content) {
              if (block.type === 'image' && block.data) {
                imgData = block.data;
                mimeType = block.mime_type || 'image/png';
              }
            }
          }
        }
      }

      if (!imgData) {
        res.status(502).json({
          error: 'لم يُعد النموذج بيانات صورة / Model returned no image output.',
        });
        return;
      }

      res.json({
        imageDataUrl: `data:${mimeType};base64,${imgData}`,
        mimeType,
        imageSize,
        aspectRatio,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Generation failed';
      const isFreeTierZeroQuota =
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('429') ||
        msg.includes('limit: 0') ||
        msg.includes('Rate limit exceeded');

      if (isFreeTierZeroQuota) {
        res.status(429).json({
          code: 'PAID_TIER_REQUIRED',
          error:
            'توليد الصور عبر gemini-nano-banana-3 غير متاح على الحصة المجانية (0 طلب/دقيقة)، ويتطلب حساب فوترة مفعّل في Google AI Studio. يمكنك استخدام جميع أدوات تحرير الصور المحلية مجانًا بدون حدود. / Image generation via gemini-nano-banana-3 has 0 free-tier quota and requires a billing-enabled Google AI Studio tier. All local image editing tools remain completely free.',
        });
        return;
      }

      if (msg.includes('PERMISSION_DENIED') || msg.includes('403') || msg.includes('API_KEY_INVALID')) {
        res.status(403).json({
          code: 'API_KEY_PERMISSION',
          error:
            'مفتاح API الحالي لا يملك صلاحية الوصول إلى gemini-nano-banana-3 / Current API key lacks permission for gemini-nano-banana-3.',
        });
        return;
      }

      console.error('[/api/images/generate] Unexpected error:', msg);
      res.status(500).json({ error: msg });
    }
  });

  const distDir = path.resolve(__dirname, 'dist');
  const distIndexHtml = path.join(distDir, 'index.html');

  if (process.env.NODE_ENV !== 'production' || !fs.existsSync(distIndexHtml)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (fs.existsSync(distIndexHtml)) {
        res.sendFile(distIndexHtml);
      } else {
        res.status(404).send('Build artifacts not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Image Solutions server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
