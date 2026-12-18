export type HandleId = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export type ElementType = 'base-image' | 'overlay-image' | 'text' | 'watermark' | 'shape' | 'sticker';

export type ShapeKind = 'rect' | 'circle' | 'triangle' | 'star' | 'arrow' | 'hexagon' | 'line' | 'badge';

export type StickerKind =
  | 'badge-sale'
  | 'badge-new'
  | 'heart'
  | 'sparkle-burst'
  | 'verified-check'
  | 'megaphone'
  | 'crown'
  | 'price-tag';

export interface TransformBox {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees -180..180
  flipH: boolean;
  flipV: boolean;
  aspectLocked: boolean;
}

export interface CanvasElementBase extends TransformBox {
  id: string;
  type: ElementType;
  nameAr: string;
  nameEn: string;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0..1
  zIndex: number;
  groupId: string | null;
}

export interface BaseImageElement extends CanvasElementBase {
  type: 'base-image';
}

export interface OverlayImageElement extends CanvasElementBase {
  type: 'overlay-image';
  src: string;
  naturalWidth: number;
  naturalHeight: number;
}

export interface TextDesignElement extends CanvasElementBase {
  type: 'text';
  text: string;
  fontSize: number;
  fontFamily?: string;
  color: string;
  bold: boolean;
  shadow: boolean;
  bgColor: string | null;
}

export interface WatermarkDesignElement extends CanvasElementBase {
  type: 'watermark';
  text: string;
  color: string;
  tiled: boolean;
}

export interface ShapeDesignElement extends CanvasElementBase {
  type: 'shape';
  shapeKind: ShapeKind;
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  cornerRadius: number;
}

export interface StickerDesignElement extends CanvasElementBase {
  type: 'sticker';
  stickerKind: StickerKind;
  primaryColor: string;
  accentColor: string;
  label?: string;
}

export type CanvasElement =
  | BaseImageElement
  | OverlayImageElement
  | TextDesignElement
  | WatermarkDesignElement
  | ShapeDesignElement
  | StickerDesignElement;

export interface SnapGuide {
  axis: 'x' | 'y';
  position: number; // original canvas coordinate
}

export interface NormalizedRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function normalizeAngle(deg: number): number {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (a === -180) a = 180;
  return Math.round(a * 10) / 10;
}

/**
 * Shared 8-handle normalized crop resize math (0..1 space).
 */
export function computeNormalizedCropResize(
  startRect: NormalizedRect,
  mode: 'move' | HandleId,
  dx: number,
  dy: number,
  lockedAspectRatio: number | null,
  canvasAspect: number,
  minSize = 0.05
): NormalizedRect {
  const next = { ...startRect };
  if (mode === 'move') {
    next.x = Math.max(0, Math.min(1 - startRect.width, startRect.x + dx));
    next.y = Math.max(0, Math.min(1 - startRect.height, startRect.y + dy));
    return next;
  }

  if (mode.includes('w')) {
    const newX = Math.max(0, Math.min(startRect.x + startRect.width - minSize, startRect.x + dx));
    next.width = startRect.width + (startRect.x - newX);
    next.x = newX;
  }
  if (mode.includes('e')) {
    next.width = Math.max(minSize, Math.min(1 - startRect.x, startRect.width + dx));
  }
  if (mode.includes('n')) {
    const newY = Math.max(0, Math.min(startRect.y + startRect.height - minSize, startRect.y + dy));
    next.height = startRect.height + (startRect.y - newY);
    next.y = newY;
  }
  if (mode.includes('s')) {
    next.height = Math.max(minSize, Math.min(1 - startRect.y, startRect.height + dy));
  }

  if (lockedAspectRatio && canvasAspect > 0) {
    const normRatio = lockedAspectRatio / canvasAspect;
    next.height = Math.min(1 - next.y, Math.max(minSize, next.width / normRatio));
  }

  next.x = Math.max(0, Math.min(1 - minSize, next.x));
  next.y = Math.max(0, Math.min(1 - minSize, next.y));
  next.width = Math.max(minSize, Math.min(1 - next.x, next.width));
  next.height = Math.max(minSize, Math.min(1 - next.y, next.height));
  return next;
}

/**
 * Unified 8-handle resize in original canvas pixel coordinates,
 * supporting arbitrary rotation, aspect ratio lock, and center-anchored scaling.
 */
export function computeRotatedBoxResize(
  startBox: TransformBox,
  handle: HandleId,
  dxCanvas: number,
  dyCanvas: number,
  options: {
    preserveAspect?: boolean;
    fromCenter?: boolean;
    minSize?: number;
  } = {}
): TransformBox {
  const minSize = options.minSize ?? 16;
  const rad = (startBox.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  // Project global canvas delta onto the element's local rotated axes
  const localDx = dxCanvas * cos + dyCanvas * sin;
  const localDy = -dxCanvas * sin + dyCanvas * cos;

  const hasW = handle.includes('w');
  const hasE = handle.includes('e');
  const hasN = handle.includes('n');
  const hasS = handle.includes('s');

  const signX = hasE ? 1 : hasW ? -1 : 0;
  const signY = hasS ? 1 : hasN ? -1 : 0;

  let newW = startBox.width;
  let newH = startBox.height;

  const factor = options.fromCenter ? 2 : 1;

  if (signX !== 0) {
    newW = Math.max(minSize, startBox.width + signX * localDx * factor);
  }
  if (signY !== 0) {
    newH = Math.max(minSize, startBox.height + signY * localDy * factor);
  }

  const startRatio = startBox.height > 0 ? startBox.width / startBox.height : 1;
  const isCorner = signX !== 0 && signY !== 0;

  if (options.preserveAspect && startRatio > 0) {
    if (isCorner) {
      const ratioW = newW / Math.max(1, startBox.width);
      const ratioH = newH / Math.max(1, startBox.height);
      if (Math.abs(ratioW - 1) >= Math.abs(ratioH - 1)) {
        newH = Math.max(minSize, newW / startRatio);
        if (newH === minSize) newW = Math.max(minSize, minSize * startRatio);
      } else {
        newW = Math.max(minSize, newH * startRatio);
        if (newW === minSize) newH = Math.max(minSize, minSize / startRatio);
      }
    } else if (signX !== 0) {
      newH = Math.max(minSize, newW / startRatio);
    } else if (signY !== 0) {
      newW = Math.max(minSize, newH * startRatio);
    }
  }

  const startCx = startBox.x + startBox.width / 2;
  const startCy = startBox.y + startBox.height / 2;

  if (options.fromCenter) {
    return {
      ...startBox,
      x: Math.round((startCx - newW / 2) * 10) / 10,
      y: Math.round((startCy - newH / 2) * 10) / 10,
      width: Math.round(newW * 10) / 10,
      height: Math.round(newH * 10) / 10,
    };
  }

  // Keep opposite edge/corner anchored in local rotated space
  const dW = newW - startBox.width;
  const dH = newH - startBox.height;
  const localCenterShiftX = signX !== 0 ? (signX * dW) / 2 : 0;
  const localCenterShiftY = signY !== 0 ? (signY * dH) / 2 : 0;

  const worldShiftX = localCenterShiftX * cos - localCenterShiftY * sin;
  const worldShiftY = localCenterShiftX * sin + localCenterShiftY * cos;

  const nextCx = startCx + worldShiftX;
  const nextCy = startCy + worldShiftY;

  return {
    ...startBox,
    x: Math.round((nextCx - newW / 2) * 10) / 10,
    y: Math.round((nextCy - newH / 2) * 10) / 10,
    width: Math.round(newW * 10) / 10,
    height: Math.round(newH * 10) / 10,
  };
}

export function computePointerAngleDeg(
  centerX: number,
  centerY: number,
  pointerX: number,
  pointerY: number,
  snap15 = false
): number {
  const rad = Math.atan2(pointerY - centerY, pointerX - centerX);
  // Top handle points straight up (-90deg), so add 90deg to make top = 0deg
  let deg = normalizeAngle((rad * 180) / Math.PI + 90);
  if (snap15) {
    deg = normalizeAngle(Math.round(deg / 15) * 15);
  }
  return deg;
}

export function computeSnapAndGuides(
  targetBox: { x: number; y: number; width: number; height: number },
  siblingBoxes: Array<{ id: string; x: number; y: number; width: number; height: number }>,
  canvasWidth: number,
  canvasHeight: number,
  threshold = 8,
  enabled = true
): { x: number; y: number; guides: SnapGuide[] } {
  if (!enabled) {
    return { x: targetBox.x, y: targetBox.y, guides: [] };
  }

  const targetXAnchors = [
    { offset: 0, pos: targetBox.x },
    { offset: targetBox.width / 2, pos: targetBox.x + targetBox.width / 2 },
    { offset: targetBox.width, pos: targetBox.x + targetBox.width },
  ];
  const targetYAnchors = [
    { offset: 0, pos: targetBox.y },
    { offset: targetBox.height / 2, pos: targetBox.y + targetBox.height / 2 },
    { offset: targetBox.height, pos: targetBox.y + targetBox.height },
  ];

  const candidateXs = [0, canvasWidth / 2, canvasWidth];
  const candidateYs = [0, canvasHeight / 2, canvasHeight];

  for (const sib of siblingBoxes) {
    candidateXs.push(sib.x, sib.x + sib.width / 2, sib.x + sib.width);
    candidateYs.push(sib.y, sib.y + sib.height / 2, sib.y + sib.height);
  }

  let bestDx = 0;
  let bestDistX = threshold + 1;
  let snappedGuideX: number | null = null;

  for (const anchor of targetXAnchors) {
    for (const cand of candidateXs) {
      const dist = Math.abs(cand - anchor.pos);
      if (dist <= threshold && dist < bestDistX) {
        bestDistX = dist;
        bestDx = cand - anchor.pos;
        snappedGuideX = cand;
      }
    }
  }

  let bestDy = 0;
  let bestDistY = threshold + 1;
  let snappedGuideY: number | null = null;

  for (const anchor of targetYAnchors) {
    for (const cand of candidateYs) {
      const dist = Math.abs(cand - anchor.pos);
      if (dist <= threshold && dist < bestDistY) {
        bestDistY = dist;
        bestDy = cand - anchor.pos;
        snappedGuideY = cand;
      }
    }
  }

  const guides: SnapGuide[] = [];
  if (snappedGuideX !== null) guides.push({ axis: 'x', position: snappedGuideX });
  if (snappedGuideY !== null) guides.push({ axis: 'y', position: snappedGuideY });

  return {
    x: Math.round((targetBox.x + bestDx) * 10) / 10,
    y: Math.round((targetBox.y + bestDy) * 10) / 10,
    guides,
  };
}

export type AlignmentKind = 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom';

export function alignElementsInCanvas<T extends CanvasElementBase>(
  elements: T[],
  selectedIds: string[],
  alignment: AlignmentKind,
  canvasWidth: number,
  canvasHeight: number
): T[] {
  const targets = elements.filter((el) => selectedIds.includes(el.id) && !el.locked);
  if (targets.length === 0) return elements;

  let refLeft = 0;
  let refRight = canvasWidth;
  let refTop = 0;
  let refBottom = canvasHeight;

  if (targets.length > 1) {
    refLeft = Math.min(...targets.map((t) => t.x));
    refRight = Math.max(...targets.map((t) => t.x + t.width));
    refTop = Math.min(...targets.map((t) => t.y));
    refBottom = Math.max(...targets.map((t) => t.y + t.height));
  }

  const refMidX = (refLeft + refRight) / 2;
  const refMidY = (refTop + refBottom) / 2;
  const idSet = new Set(targets.map((t) => t.id));

  return elements.map((el) => {
    if (!idSet.has(el.id)) return el;
    let nx = el.x;
    let ny = el.y;
    switch (alignment) {
      case 'left':
        nx = refLeft;
        break;
      case 'center-h':
        nx = refMidX - el.width / 2;
        break;
      case 'right':
        nx = refRight - el.width;
        break;
      case 'top':
        ny = refTop;
        break;
      case 'center-v':
        ny = refMidY - el.height / 2;
        break;
      case 'bottom':
        ny = refBottom - el.height;
        break;
    }
    return { ...el, x: Math.round(nx * 10) / 10, y: Math.round(ny * 10) / 10 };
  });
}

export function distributeElementsInCanvas<T extends CanvasElementBase>(
  elements: T[],
  selectedIds: string[],
  axis: 'horizontal' | 'vertical'
): T[] {
  const targets = elements.filter((el) => selectedIds.includes(el.id) && !el.locked);
  if (targets.length < 3) return elements;

  const sorted = [...targets].sort((a, b) => (axis === 'horizontal' ? a.x - b.x : a.y - b.y));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];

  const totalSpan =
    axis === 'horizontal' ? last.x + last.width - first.x : last.y + last.height - first.y;
  const sumSizes = sorted.reduce((acc, el) => acc + (axis === 'horizontal' ? el.width : el.height), 0);
  const gap = (totalSpan - sumSizes) / (sorted.length - 1);

  const updates = new Map<string, number>();
  let cursor = axis === 'horizontal' ? first.x : first.y;
  for (const el of sorted) {
    updates.set(el.id, Math.round(cursor * 10) / 10);
    cursor += (axis === 'horizontal' ? el.width : el.height) + gap;
  }

  return elements.map((el) => {
    const val = updates.get(el.id);
    if (val === undefined) return el;
    return axis === 'horizontal' ? { ...el, x: val } : { ...el, y: val };
  });
}

export function reorderElementsZ<T extends CanvasElementBase>(
  elements: T[],
  selectedIds: string[],
  action: 'front' | 'forward' | 'backward' | 'back'
): T[] {
  if (selectedIds.length === 0) return elements;
  const sorted = [...elements].sort((a, b) => a.zIndex - b.zIndex);
  const selectedSet = new Set(selectedIds);

  if (action === 'front') {
    const rest = sorted.filter((e) => !selectedSet.has(e.id));
    const sel = sorted.filter((e) => selectedSet.has(e.id));
    return [...rest, ...sel].map((e, i) => ({ ...e, zIndex: i }));
  }

  if (action === 'back') {
    const base = sorted.filter((e) => e.id === 'base-image');
    const rest = sorted.filter((e) => e.id !== 'base-image' && !selectedSet.has(e.id));
    const sel = sorted.filter((e) => e.id !== 'base-image' && selectedSet.has(e.id));
    const selBase = sorted.some((e) => e.id === 'base-image' && selectedSet.has(e.id));
    const ordered = selBase ? [...sel, ...base, ...rest] : [...base, ...sel, ...rest];
    return ordered.map((e, i) => ({ ...e, zIndex: i }));
  }

  const list = [...sorted];
  if (action === 'forward') {
    for (let i = list.length - 2; i >= 0; i--) {
      if (selectedSet.has(list[i].id) && !selectedSet.has(list[i + 1].id)) {
        const tmp = list[i];
        list[i] = list[i + 1];
        list[i + 1] = tmp;
      }
    }
  } else {
    for (let i = 1; i < list.length; i++) {
      if (selectedSet.has(list[i].id) && !selectedSet.has(list[i - 1].id)) {
        const tmp = list[i];
        list[i] = list[i - 1];
        list[i - 1] = tmp;
      }
    }
  }

  return list.map((e, i) => ({ ...e, zIndex: i }));
}

export function groupElements<T extends CanvasElementBase>(elements: T[], selectedIds: string[]): T[] {
  const targets = elements.filter((e) => selectedIds.includes(e.id) && e.id !== 'base-image');
  if (targets.length < 2) return elements;
  const groupId = `grp-${Date.now()}`;
  const set = new Set(targets.map((t) => t.id));
  return elements.map((e) => (set.has(e.id) ? { ...e, groupId } : e));
}

export function ungroupElements<T extends CanvasElementBase>(elements: T[], selectedIds: string[]): T[] {
  const selectedGroups = new Set(
    elements.filter((e) => selectedIds.includes(e.id) && e.groupId).map((e) => e.groupId as string)
  );
  if (selectedGroups.size === 0) return elements;
  return elements.map((e) =>
    selectedIds.includes(e.id) || (e.groupId && selectedGroups.has(e.groupId))
      ? { ...e, groupId: null }
      : e
  );
}

export function getSelectionBoundingBox(elements: CanvasElementBase[]): {
  x: number;
  y: number;
  width: number;
  height: number;
} | null {
  if (elements.length === 0) return null;
  const minX = Math.min(...elements.map((e) => e.x));
  const minY = Math.min(...elements.map((e) => e.y));
  const maxX = Math.max(...elements.map((e) => e.x + e.width));
  const maxY = Math.max(...elements.map((e) => e.y + e.height));
  return {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}
