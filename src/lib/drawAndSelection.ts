export type PaintToolKind = 'brush' | 'pen' | 'eraser' | 'image-eraser' | 'blur-brush' | 'mosaic-brush';

export interface StrokePoint {
  x: number;
  y: number;
}

export interface PaintStroke {
  id: string;
  tool: PaintToolKind;
  points: StrokePoint[];
  color: string;
  size: number;
  opacity: number;
  blurStrength?: number;
}

export type SelectionToolKind = 'rect' | 'ellipse' | 'lasso' | 'brush-mask';

export interface SelectionBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SelectionRegion {
  id: string;
  kind: SelectionToolKind;
  bounds?: SelectionBounds;
  points?: StrokePoint[];
  brushRadius?: number;
  inverted: boolean;
  feather: number; // 0..24 px
  expandPx: number; // -40..40 px
}

export function normalizeRectBounds(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): SelectionBounds {
  const x = Math.min(x1, x2);
  const y = Math.min(y1, y2);
  const width = Math.abs(x2 - x1);
  const height = Math.abs(y2 - y1);
  return {
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    width: Math.max(1, Math.round(width * 10) / 10),
    height: Math.max(1, Math.round(height * 10) / 10),
  };
}

export function simplifyStrokePoints(points: StrokePoint[], minDist = 2.5): StrokePoint[] {
  if (points.length <= 2) return points;
  const out: StrokePoint[] = [points[0]];
  let last = points[0];
  const minSq = minDist * minDist;

  for (let i = 1; i < points.length - 1; i++) {
    const pt = points[i];
    const dx = pt.x - last.x;
    const dy = pt.y - last.y;
    if (dx * dx + dy * dy >= minSq) {
      out.push(pt);
      last = pt;
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

export function adjustSelectionExpand(
  selection: SelectionRegion,
  deltaPx: number,
  canvasW: number,
  canvasH: number
): SelectionRegion {
  const nextExpand = Math.max(-40, Math.min(40, selection.expandPx + deltaPx));

  if ((selection.kind === 'rect' || selection.kind === 'ellipse') && selection.bounds) {
    const b = selection.bounds;
    const newW = Math.max(8, Math.min(canvasW, b.width + deltaPx * 2));
    const newH = Math.max(8, Math.min(canvasH, b.height + deltaPx * 2));
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    const nx = Math.max(0, Math.min(canvasW - newW, cx - newW / 2));
    const ny = Math.max(0, Math.min(canvasH - newH, cy - newH / 2));
    return {
      ...selection,
      expandPx: nextExpand,
      bounds: {
        x: Math.round(nx * 10) / 10,
        y: Math.round(ny * 10) / 10,
        width: Math.round(newW * 10) / 10,
        height: Math.round(newH * 10) / 10,
      },
    };
  }

  if (selection.kind === 'lasso' && selection.points && selection.points.length >= 3) {
    let cx = 0;
    let cy = 0;
    for (const p of selection.points) {
      cx += p.x;
      cy += p.y;
    }
    cx /= selection.points.length;
    cy /= selection.points.length;

    const scaled = selection.points.map((p) => {
      const vx = p.x - cx;
      const vy = p.y - cy;
      const dist = Math.hypot(vx, vy);
      if (dist < 1e-3) return p;
      const nextDist = Math.max(4, dist + deltaPx);
      const scale = nextDist / dist;
      return {
        x: Math.max(0, Math.min(canvasW, Math.round((cx + vx * scale) * 10) / 10)),
        y: Math.max(0, Math.min(canvasH, Math.round((cy + vy * scale) * 10) / 10)),
      };
    });

    return {
      ...selection,
      expandPx: nextExpand,
      points: scaled,
    };
  }

  if (selection.kind === 'brush-mask') {
    const curRadius = selection.brushRadius ?? 28;
    return {
      ...selection,
      expandPx: nextExpand,
      brushRadius: Math.max(6, Math.min(140, curRadius + deltaPx)),
    };
  }

  return { ...selection, expandPx: nextExpand };
}

export function getSelectionBoundingRect(
  selection: SelectionRegion,
  canvasW: number,
  canvasH: number
): SelectionBounds {
  if ((selection.kind === 'rect' || selection.kind === 'ellipse') && selection.bounds) {
    return {
      x: Math.max(0, selection.bounds.x),
      y: Math.max(0, selection.bounds.y),
      width: Math.max(1, Math.min(canvasW, selection.bounds.width)),
      height: Math.max(1, Math.min(canvasH, selection.bounds.height)),
    };
  }

  const pts = selection.points ?? [];
  if (pts.length === 0) {
    return { x: 0, y: 0, width: canvasW, height: canvasH };
  }

  const pad = selection.kind === 'brush-mask' ? (selection.brushRadius ?? 28) : 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const x = Math.max(0, Math.floor(minX - pad));
  const y = Math.max(0, Math.floor(minY - pad));
  const right = Math.min(canvasW, Math.ceil(maxX + pad));
  const bottom = Math.min(canvasH, Math.ceil(maxY + pad));
  return {
    x,
    y,
    width: Math.max(1, right - x),
    height: Math.max(1, bottom - y),
  };
}

function pointInPolygon(px: number, py: number, polygon: StrokePoint[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isPointInsideSelection(px: number, py: number, selection: SelectionRegion): boolean {
  let inside = false;
  if (selection.kind === 'rect' && selection.bounds) {
    const b = selection.bounds;
    inside = px >= b.x && px <= b.x + b.width && py >= b.y && py <= b.y + b.height;
  } else if (selection.kind === 'ellipse' && selection.bounds) {
    const b = selection.bounds;
    const rx = Math.max(0.5, b.width / 2);
    const ry = Math.max(0.5, b.height / 2);
    const cx = b.x + rx;
    const cy = b.y + ry;
    const nx = (px - cx) / rx;
    const ny = (py - cy) / ry;
    inside = nx * nx + ny * ny <= 1;
  } else if (selection.kind === 'lasso' && selection.points && selection.points.length >= 3) {
    inside = pointInPolygon(px, py, selection.points);
  } else if (selection.kind === 'brush-mask' && selection.points && selection.points.length > 0) {
    const r = selection.brushRadius ?? 28;
    const rSq = r * r;
    inside = selection.points.some((pt) => (px - pt.x) ** 2 + (py - pt.y) ** 2 <= rSq);
  }
  return selection.inverted ? !inside : inside;
}
