import React, { useEffect, useId, useRef, useState } from 'react';
import {
  normalizeRectBounds,
  simplifyStrokePoints,
  type PaintStroke,
  type PaintToolKind,
  type SelectionRegion,
  type SelectionToolKind,
  type StrokePoint,
} from '../../lib/drawAndSelection.ts';

interface DrawAndSelectOverlayProps {
  stageRef: React.RefObject<HTMLDivElement | null>;
  canvasWidth: number;
  canvasHeight: number;
  framePad: number;
  contentWidth: number;
  contentHeight: number;
  mode: 'draw' | 'select' | 'off';
  isPanMode: boolean;
  showOriginal: boolean;
  paintTool: PaintToolKind;
  brushSize: number;
  brushColor: string;
  brushOpacity: number;
  blurStrength: number;
  selectionTool: SelectionToolKind;
  selectionBrushRadius: number;
  activeSelection: SelectionRegion | null;
  onCommitStroke: (stroke: PaintStroke) => void;
  onSelectionChange: (region: SelectionRegion | null) => void;
}

type DraftAction =
  | { kind: 'draw'; points: StrokePoint[] }
  | { kind: 'rect' | 'ellipse'; start: StrokePoint; current: StrokePoint }
  | { kind: 'lasso' | 'brush-mask'; points: StrokePoint[] };

export function DrawAndSelectOverlay({
  stageRef,
  canvasWidth,
  canvasHeight,
  framePad,
  contentWidth,
  contentHeight,
  mode,
  isPanMode,
  showOriginal,
  paintTool,
  brushSize,
  brushColor,
  brushOpacity,
  blurStrength,
  selectionTool,
  selectionBrushRadius,
  activeSelection,
  onCommitStroke,
  onSelectionChange,
}: DrawAndSelectOverlayProps) {
  const maskUid = useId().replace(/:/g, '');
  const [draft, setDraft] = useState<DraftAction | null>(null);
  const [hoverPoint, setHoverPoint] = useState<StrokePoint | null>(null);
  const draftRef = useRef<DraftAction | null>(null);
  draftRef.current = draft;

  const isEnabled = mode !== 'off' && !isPanMode && !showOriginal;

  const toContentPoint = (clientX: number, clientY: number): StrokePoint | null => {
    const stage = stageRef.current;
    if (!stage) return null;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const xTotal = ((clientX - rect.left) / rect.width) * canvasWidth;
    const yTotal = ((clientY - rect.top) / rect.height) * canvasHeight;
    return {
      x: Math.round(Math.max(0, Math.min(contentWidth, xTotal - framePad)) * 10) / 10,
      y: Math.round(Math.max(0, Math.min(contentHeight, yTotal - framePad)) * 10) / 10,
    };
  };

  useEffect(() => {
    if (!isEnabled) {
      setDraft(null);
      setHoverPoint(null);
      return;
    }

    const onWindowMove = (e: PointerEvent) => {
      const active = draftRef.current;
      if (!active) return;
      const pt = toContentPoint(e.clientX, e.clientY);
      if (!pt) return;
      setHoverPoint(pt);

      switch (active.kind) {
        case 'rect':
        case 'ellipse':
          setDraft({ kind: active.kind, start: active.start, current: pt });
          break;
        case 'draw':
        case 'lasso':
        case 'brush-mask': {
          const prev = active.points[active.points.length - 1];
          if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 1.5) return;
          setDraft({ kind: active.kind, points: [...active.points, pt] });
          break;
        }
      }
    };

    const onWindowUp = () => {
      const active = draftRef.current;
      if (!active) return;
      setDraft(null);

      if (active.kind === 'draw') {
        const cleaned = simplifyStrokePoints(active.points, 2);
        if (cleaned.length === 0) return;
        onCommitStroke({
          id: `stroke-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          tool: paintTool,
          points: cleaned,
          color: brushColor,
          size: brushSize,
          opacity: brushOpacity,
          blurStrength:
            paintTool === 'blur-brush' || paintTool === 'mosaic-brush' ? blurStrength : undefined,
        });
        return;
      }

      if (active.kind === 'rect' || active.kind === 'ellipse') {
        const bounds = normalizeRectBounds(
          active.start.x,
          active.start.y,
          active.current.x,
          active.current.y
        );
        if (bounds.width < 4 || bounds.height < 4) return;
        onSelectionChange({
          id: `sel-${Date.now()}`,
          kind: active.kind,
          bounds,
          inverted: activeSelection?.inverted ?? false,
          feather: activeSelection?.feather ?? 0,
          expandPx: 0,
        });
        return;
      }

      if (active.kind === 'lasso') {
        const cleaned = simplifyStrokePoints(active.points, 3);
        if (cleaned.length < 3) return;
        onSelectionChange({
          id: `sel-${Date.now()}`,
          kind: 'lasso',
          points: cleaned,
          inverted: activeSelection?.inverted ?? false,
          feather: activeSelection?.feather ?? 0,
          expandPx: 0,
        });
        return;
      }

      if (active.kind === 'brush-mask') {
        const cleaned = simplifyStrokePoints(active.points, 2.5);
        if (cleaned.length === 0) return;
        onSelectionChange({
          id: `sel-${Date.now()}`,
          kind: 'brush-mask',
          points: cleaned,
          brushRadius: selectionBrushRadius,
          inverted: activeSelection?.inverted ?? false,
          feather: activeSelection?.feather ?? 0,
          expandPx: 0,
        });
      }
    };

    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('pointerup', onWindowUp);
    return () => {
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowUp);
    };
  });

  if (!isEnabled) return null;

  // Build SVG selection path or live preview selection
  let displayedSelection: SelectionRegion | null = mode === 'select' ? activeSelection : null;
  if (draft) {
    switch (draft.kind) {
      case 'rect':
      case 'ellipse':
        displayedSelection = {
          id: 'draft',
          kind: draft.kind,
          bounds: normalizeRectBounds(draft.start.x, draft.start.y, draft.current.x, draft.current.y),
          inverted: false,
          feather: 0,
          expandPx: 0,
        };
        break;
      case 'lasso':
      case 'brush-mask':
        displayedSelection = {
          id: 'draft',
          kind: draft.kind,
          points: draft.points,
          brushRadius: selectionBrushRadius,
          inverted: false,
          feather: 0,
          expandPx: 0,
        };
        break;
      case 'draw':
        break;
    }
  }

  const renderSelectionShape = (sel: SelectionRegion, stroke: string, fill: string, dash?: string) => {
    const ox = framePad;
    const oy = framePad;
    if (sel.kind === 'rect' && sel.bounds) {
      return (
        <rect
          x={ox + sel.bounds.x}
          y={oy + sel.bounds.y}
          width={sel.bounds.width}
          height={sel.bounds.height}
          fill={fill}
          stroke={stroke}
          strokeWidth={Math.max(1.5, canvasWidth / 550)}
          strokeDasharray={dash}
        />
      );
    }
    if (sel.kind === 'ellipse' && sel.bounds) {
      return (
        <ellipse
          cx={ox + sel.bounds.x + sel.bounds.width / 2}
          cy={oy + sel.bounds.y + sel.bounds.height / 2}
          rx={Math.max(1, sel.bounds.width / 2)}
          ry={Math.max(1, sel.bounds.height / 2)}
          fill={fill}
          stroke={stroke}
          strokeWidth={Math.max(1.5, canvasWidth / 550)}
          strokeDasharray={dash}
        />
      );
    }
    if (sel.kind === 'lasso' && sel.points && sel.points.length >= 2) {
      const ptsAttr = sel.points.map((p) => `${ox + p.x},${oy + p.y}`).join(' ');
      return (
        <polygon
          points={ptsAttr}
          fill={fill}
          stroke={stroke}
          strokeWidth={Math.max(1.5, canvasWidth / 550)}
          strokeDasharray={dash}
          strokeLinejoin="round"
        />
      );
    }
    if (sel.kind === 'brush-mask' && sel.points && sel.points.length > 0) {
      const d = sel.points
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${ox + p.x} ${oy + p.y}`)
        .join(' ');
      return (
        <path
          d={d}
          fill="none"
          stroke={fill === '#000000' || fill === '#FFFFFF' ? fill : stroke}
          strokeWidth={Math.max(6, (sel.brushRadius ?? 28) * 2)}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={dash}
          opacity={fill === 'none' ? 0.85 : 1}
        />
      );
    }
    return null;
  };

  const cursorRadius =
    mode === 'draw'
      ? Math.max(2, brushSize / 2)
      : selectionTool === 'brush-mask'
        ? Math.max(4, selectionBrushRadius)
        : 0;

  return (
    <div
      className="absolute inset-0 z-40 touch-none cursor-crosshair"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        const pt = toContentPoint(e.clientX, e.clientY);
        if (!pt) return;
        setHoverPoint(pt);

        if (mode === 'draw') {
          setDraft({ kind: 'draw', points: [pt] });
        } else if (selectionTool === 'rect' || selectionTool === 'ellipse') {
          setDraft({ kind: selectionTool, start: pt, current: pt });
        } else if (selectionTool === 'lasso') {
          setDraft({ kind: 'lasso', points: [pt] });
        } else {
          setDraft({ kind: 'brush-mask', points: [pt] });
        }
      }}
      onPointerMove={(e) => {
        const pt = toContentPoint(e.clientX, e.clientY);
        if (pt) setHoverPoint(pt);
      }}
      onPointerLeave={() => {
        if (!draftRef.current) setHoverPoint(null);
      }}
    >
      <svg
        viewBox={`0 0 ${Math.max(1, canvasWidth)} ${Math.max(1, canvasHeight)}`}
        className="pointer-events-none h-full w-full"
        preserveAspectRatio="none"
      >
        {/* Selection Mask Dimming + Animated Dashed Marquee */}
        {displayedSelection && (
          <>
            {displayedSelection.kind !== 'brush-mask' && (
              <>
                <defs>
                  <mask id={`sel-mask-${maskUid}`}>
                    <rect
                      x={0}
                      y={0}
                      width={canvasWidth}
                      height={canvasHeight}
                      fill={displayedSelection.inverted ? '#000000' : '#FFFFFF'}
                    />
                    {renderSelectionShape(
                      displayedSelection,
                      'none',
                      displayedSelection.inverted ? '#FFFFFF' : '#000000'
                    )}
                  </mask>
                </defs>
                <rect
                  x={framePad}
                  y={framePad}
                  width={contentWidth}
                  height={contentHeight}
                  fill="rgba(0, 0, 0, 0.44)"
                  mask={`url(#sel-mask-${maskUid})`}
                />
              </>
            )}
            {renderSelectionShape(displayedSelection, '#FFFFFF', 'none')}
            {renderSelectionShape(
              displayedSelection,
              '#FF47FF',
              displayedSelection.kind === 'brush-mask' ? 'rgba(255, 71, 255, 0.28)' : 'none',
              `${Math.max(6, canvasWidth / 90)} ${Math.max(4, canvasWidth / 120)}`
            )}
          </>
        )}

        {/* Live Paint Stroke Preview */}
        {draft && draft.kind === 'draw' && draft.points.length > 0 && (
          <path
            d={draft.points
              .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${framePad + p.x} ${framePad + p.y}`)
              .join(' ')}
            fill="none"
            stroke={
              paintTool === 'eraser' || paintTool === 'image-eraser'
                ? '#EF4444'
                : paintTool === 'blur-brush' || paintTool === 'mosaic-brush'
                  ? '#FF47FF'
                  : brushColor
            }
            strokeWidth={Math.max(2, brushSize)}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={
              paintTool === 'eraser' || paintTool === 'image-eraser' || paintTool === 'blur-brush' || paintTool === 'mosaic-brush'
                ? `${Math.max(6, brushSize * 0.6)} ${Math.max(4, brushSize * 0.4)}`
                : undefined
            }
            opacity={
              paintTool === 'brush' || paintTool === 'pen' ? Math.max(0.15, brushOpacity) : 0.72
            }
          />
        )}

        {/* Precision Brush Cursor Ring */}
        {hoverPoint && cursorRadius > 0 && (
          <circle
            cx={framePad + hoverPoint.x}
            cy={framePad + hoverPoint.y}
            r={cursorRadius}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={Math.max(1.5, canvasWidth / 500)}
            strokeDasharray={`${Math.max(3, canvasWidth / 220)}`}
          />
        )}
      </svg>
    </div>
  );
}
