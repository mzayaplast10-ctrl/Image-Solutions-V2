import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { fetchSafeRemoteImage } from './src/lib/urlSecurity.ts';
import { buildRobotsTxt, buildSitemapXml } from './src/lib/seo.ts';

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
  app.use(express.json({ limit: '2mb' }));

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

  // Serve local Tesseract worker, WASM core, and ara/eng traineddata without external CDN dependency
  app.get('/tesseract/worker.min.js', (_req, res) => {
    res.sendFile(path.resolve(__dirname, 'node_modules/tesseract.js/dist/worker.min.js'));
  });
  app.use('/tesseract/core', express.static(path.resolve(__dirname, 'node_modules/tesseract.js-core')));
  app.get('/tesseract/lang/ara.traineddata.gz', (_req, res) => {
    res.setHeader('Content-Type', 'application/octet-stream');
    res.sendFile(
      path.resolve(__dirname, 'node_modules/@tesseract.js-data/ara/4.0.0_best_int/ara.traineddata.gz')
    );
  });
  app.get('/tesseract/lang/eng.traineddata.gz', (_req, res) => {
    res.setHeader('Content-Type', 'application/octet-stream');
    res.sendFile(path.resolve(__dirname, 'node_modules/@tesseract.js-data/eng/4.0.0/eng.traineddata.gz'));
  });

  app.get('/robots.txt', (req, res) => {
    const origin = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain; charset=utf-8').send(buildRobotsTxt(origin));
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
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
