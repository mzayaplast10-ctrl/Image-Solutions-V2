import { buildZipArchive } from './zipArchive.ts';

export type GridFitMode = 'center-crop-square' | 'center-crop-portrait' | 'full-image';
export type GridOrderMode = 'instagram-upload' | 'reading-order';

export interface GridSplitPreset {
  id: '3x1' | '3x2' | '3x3' | '2x2' | '4x3' | 'custom';
  labelAr: string;
  labelEn: string;
  cols: number;
  rows: number;
}

export const GRID_SPLIT_PRESETS: GridSplitPreset[] = [
  { id: '3x1', labelAr: 'بانر 3×1', labelEn: '3×1 Banner', cols: 3, rows: 1 },
  { id: '3x2', labelAr: 'شبكة 3×2', labelEn: '3×2 Grid', cols: 3, rows: 2 },
  { id: '3x3', labelAr: 'شبكة 3×3', labelEn: '3×3 Full Grid', cols: 3, rows: 3 },
  { id: '2x2', labelAr: 'شبكة 2×2', labelEn: '2×2 Split', cols: 2, rows: 2 },
  { id: '4x3', labelAr: 'شبكة 4×3', labelEn: '4×3 Mosaic', cols: 4, rows: 3 },
  { id: 'custom', labelAr: 'مخصصة', labelEn: 'Custom Grid', cols: 3, rows: 3 },
];

export interface GridSplitOptions {
  cols: number;
  rows: number;
  fitMode: GridFitMode;
  orderMode: GridOrderMode;
  prefix?: string;
  ext?: 'png' | 'jpg' | 'webp';
}

export interface GridTileSpec {
  readingIndex: number; // 1..N (top-left -> bottom-right)
  postOrder: number; // 1..N (upload order depending on orderMode)
  row: number; // 0-indexed
  col: number; // 0-indexed
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  filename: string;
}

export interface GridSplitPlan {
  cols: number;
  rows: number;
  totalTiles: number;
  cropBounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  tiles: GridTileSpec[];
}

export function clampGridCount(value: number, min = 1, max = 6): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function formatGridTileFilename(
  prefix: string,
  postOrder: number,
  totalTiles: number,
  ext: string
): string {
  const cleanPrefix =
    prefix
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'grid';
  const digits = Math.max(2, String(totalTiles).length);
  const padded = String(postOrder).padStart(digits, '0');
  return `${cleanPrefix}-${padded}.${ext}`;
}

export function computeGridSplitPlan(
  imgWidth: number,
  imgHeight: number,
  options: GridSplitOptions
): GridSplitPlan {
  const safeW = Math.max(12, Math.round(imgWidth));
  const safeH = Math.max(12, Math.round(imgHeight));
  const cols = clampGridCount(options.cols, 1, 6);
  const rows = clampGridCount(options.rows, 1, 6);
  const totalTiles = cols * rows;
  const ext = options.ext ?? 'png';
  const prefix = options.prefix ?? 'ig-grid';

  let cropW = safeW;
  let cropH = safeH;
  let offsetX = 0;
  let offsetY = 0;

  if (options.fitMode !== 'full-image') {
    const tileAspect = options.fitMode === 'center-crop-portrait' ? 4 / 5 : 1;
    const targetTotalRatio = (cols * tileAspect) / rows;
    const sourceRatio = safeW / safeH;

    if (sourceRatio > targetTotalRatio) {
      cropH = safeH;
      cropW = Math.max(cols, Math.round(safeH * targetTotalRatio));
      offsetX = Math.max(0, Math.floor((safeW - cropW) / 2));
      offsetY = 0;
    } else {
      cropW = safeW;
      cropH = Math.max(rows, Math.round(safeW / targetTotalRatio));
      offsetX = 0;
      offsetY = Math.max(0, Math.floor((safeH - cropH) / 2));
    }
  }

  const colEdges: number[] = [];
  for (let c = 0; c <= cols; c++) {
    colEdges.push(offsetX + Math.round((c / cols) * cropW));
  }
  const rowEdges: number[] = [];
  for (let r = 0; r <= rows; r++) {
    rowEdges.push(offsetY + Math.round((r / rows) * cropH));
  }

  const tiles: GridTileSpec[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const zeroIdx = r * cols + c;
      const readingIndex = zeroIdx + 1;
      const postOrder =
        options.orderMode === 'instagram-upload' ? totalTiles - zeroIdx : readingIndex;

      const sx = colEdges[c];
      const sy = rowEdges[r];
      const sw = Math.max(1, colEdges[c + 1] - sx);
      const sh = Math.max(1, rowEdges[r + 1] - sy);

      tiles.push({
        readingIndex,
        postOrder,
        row: r,
        col: c,
        sx,
        sy,
        sw,
        sh,
        filename: formatGridTileFilename(prefix, postOrder, totalTiles, ext),
      });
    }
  }

  return {
    cols,
    rows,
    totalTiles,
    cropBounds: {
      x: offsetX,
      y: offsetY,
      width: cropW,
      height: cropH,
    },
    tiles,
  };
}

export function buildGridTilesZipPackage(params: {
  tiles: Array<{ filename: string; postOrder: number; row: number; col: number; bytes: Uint8Array }>;
  cols: number;
  rows: number;
  orderMode: GridOrderMode;
}): { zipBytes: Uint8Array; entryCount: number } {
  const ordered = [...params.tiles].sort((a, b) => a.postOrder - b.postOrder);
  const guideLines = [
    'Instagram Grid Splitter — Image Solutions',
    `Grid Size: ${params.cols} columns x ${params.rows} rows (${ordered.length} tiles)`,
    `Numbering Mode: ${
      params.orderMode === 'instagram-upload'
        ? 'Instagram Upload Order (Upload 01 first, ending with last tile top-left)'
        : 'Reading Order (Top-Left 01 -> Bottom-Right)'
    }`,
    '',
    'Files:',
    ...ordered.map(
      (t) => `- ${t.filename}  (Upload #${t.postOrder} · Row ${t.row + 1}, Col ${t.col + 1})`
    ),
  ];

  const entries = [
    ...ordered.map((tile) => ({
      name: tile.filename,
      data: tile.bytes,
    })),
    {
      name: 'upload-order-guide.txt',
      data: new TextEncoder().encode(guideLines.join('\n')),
    },
  ];

  return {
    zipBytes: buildZipArchive(entries),
    entryCount: entries.length,
  };
}
