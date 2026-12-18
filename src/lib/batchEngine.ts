export type BatchResizeMode = 'none' | 'max-width' | 'max-height' | 'fit-box' | 'percent';

export interface BatchResizeConfig {
  mode: BatchResizeConfigMode;
  width: number;
  height: number;
  percent: number;
}

type BatchResizeConfigMode = BatchResizeMode;

export function computeBatchDimensions(
  srcW: number,
  srcH: number,
  config: BatchResizeConfig
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(srcW));
  const safeH = Math.max(1, Math.round(srcH));

  switch (config.mode) {
    case 'none':
      return { width: safeW, height: safeH };
    case 'max-width': {
      const target = Math.max(16, Math.round(config.width));
      if (safeW <= target) return { width: safeW, height: safeH };
      return {
        width: target,
        height: Math.max(1, Math.round((safeH * target) / safeW)),
      };
    }
    case 'max-height': {
      const target = Math.max(16, Math.round(config.height));
      if (safeH <= target) return { width: safeW, height: safeH };
      return {
        width: Math.max(1, Math.round((safeW * target) / safeH)),
        height: target,
      };
    }
    case 'fit-box': {
      const boxW = Math.max(16, Math.round(config.width));
      const boxH = Math.max(16, Math.round(config.height));
      const scale = Math.min(1, boxW / safeW, boxH / safeH);
      return {
        width: Math.max(1, Math.round(safeW * scale)),
        height: Math.max(1, Math.round(safeH * scale)),
      };
    }
    case 'percent': {
      const pct = Math.min(300, Math.max(5, config.percent)) / 100;
      return {
        width: Math.max(1, Math.round(safeW * pct)),
        height: Math.max(1, Math.round(safeH * pct)),
      };
    }
  }
}

export interface BatchRenameParams {
  template: string;
  originalName: string;
  index1Based: number;
  totalCount: number;
  width: number;
  height: number;
  ext: string;
  dateStr?: string;
}

function sanitizeBaseSegment(raw: string): string {
  const clean = raw
    .replace(/\.\.+/g, '')
    .replace(/[/\\:*?"<>|\x00-\x1f]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .trim();
  return clean || 'image';
}

export function formatBatchFilename(params: BatchRenameParams): string {
  const rawFilename = params.originalName.split(/[/\\]/).pop() || params.originalName;
  const base = sanitizeBaseSegment(rawFilename.replace(/\.[^.]+$/, ''));
  const digits = Math.max(3, String(Math.max(1, params.totalCount)).length);
  const padded = String(params.index1Based).padStart(digits, '0');
  const dateStr = params.dateStr ?? new Date().toISOString().slice(0, 10);
  const extClean = params.ext.replace(/^\.+/, '').toLowerCase() || 'webp';

  const tpl = params.template.trim() || '{name}';
  const rendered = tpl
    .replace(/\{name\}/gi, base)
    .replace(/\{n\}|\{index\}/gi, padded)
    .replace(/\{w\}/gi, String(params.width))
    .replace(/\{h\}/gi, String(params.height))
    .replace(/\{date\}/gi, dateStr)
    .replace(/\{ext\}/gi, extClean);

  const safeStem = sanitizeBaseSegment(rendered).slice(0, 120);
  if (safeStem.toLowerCase().endsWith(`.${extClean}`)) {
    return safeStem;
  }
  return `${safeStem}.${extClean}`;
}

export function deduplicateBatchFilenames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((name) => {
    const key = name.toLowerCase();
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    if (count === 0) return name;
    const dot = name.lastIndexOf('.');
    if (dot > 0) {
      return `${name.slice(0, dot)}-${count + 1}${name.slice(dot)}`;
    }
    return `${name}-${count + 1}`;
  });
}

export interface BatchMemoryEstimate {
  totalInputMB: number;
  recommendedConcurrency: 1 | 2 | 3;
  heavyQueueWarning: boolean;
}

export function estimateBatchMemoryStatus(fileSizesBytes: number[]): BatchMemoryEstimate {
  const totalBytes = fileSizesBytes.reduce((sum, s) => sum + Math.max(0, s), 0);
  const totalInputMB = Number((totalBytes / (1024 * 1024)).toFixed(2));
  const maxSingleMB = Math.max(0, ...fileSizesBytes) / (1024 * 1024);

  let recommendedConcurrency: 1 | 2 | 3 = 2;
  if (maxSingleMB > 15 || totalInputMB > 120 || fileSizesBytes.length > 50) {
    recommendedConcurrency = 1;
  } else if (totalInputMB < 25 && fileSizesBytes.length <= 20) {
    recommendedConcurrency = 3;
  }

  return {
    totalInputMB,
    recommendedConcurrency,
    heavyQueueWarning: totalInputMB > 150 || fileSizesBytes.length > 60,
  };
}

export interface ControlledQueueResult<TOut> {
  completed: number;
  failed: number;
  cancelled: number;
  results: Array<{ index: number; ok: boolean; value?: TOut; error?: string }>;
}

/**
 * Worker-pool async runner with bounded concurrency, per-item error isolation,
 * and immediate cooperative cancellation support.
 */
export async function runControlledQueue<TIn, TOut>(
  items: TIn[],
  concurrency: number,
  isCancelled: () => boolean,
  worker: (item: TIn, index: number) => Promise<TOut>,
  onProgress?: (info: { index: number; status: 'start' | 'done' | 'error' | 'cancelled'; value?: TOut; error?: string }) => void
): Promise<ControlledQueueResult<TOut>> {
  const safeConcurrency = Math.max(1, Math.min(4, Math.round(concurrency)));
  const results: Array<{ index: number; ok: boolean; value?: TOut; error?: string }> = new Array(items.length);
  let cursor = 0;
  let completed = 0;
  let failed = 0;
  let cancelled = 0;

  const runWorker = async () => {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) return;
      if (isCancelled()) {
        cancelled++;
        results[idx] = { index: idx, ok: false, error: 'cancelled' };
        onProgress?.({ index: idx, status: 'cancelled' });
        continue;
      }

      onProgress?.({ index: idx, status: 'start' });
      try {
        const value = await worker(items[idx], idx);
        if (isCancelled()) {
          cancelled++;
          results[idx] = { index: idx, ok: false, error: 'cancelled' };
          onProgress?.({ index: idx, status: 'cancelled' });
        } else {
          completed++;
          results[idx] = { index: idx, ok: true, value };
          onProgress?.({ index: idx, status: 'done', value });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Batch item error';
        failed++;
        results[idx] = { index: idx, ok: false, error: msg };
        onProgress?.({ index: idx, status: 'error', error: msg });
      }
    }
  };

  const workers = Array.from({ length: Math.min(safeConcurrency, items.length) }, () => runWorker());
  await Promise.all(workers);

  return { completed, failed, cancelled, results };
}
