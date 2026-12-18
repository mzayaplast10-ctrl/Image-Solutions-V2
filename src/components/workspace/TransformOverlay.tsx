import React, { useEffect, useRef, useState } from 'react';
import { Lock, RotateCw } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import type { CropRect } from '../../lib/imageEngine.ts';
import {
  computeNormalizedCropResize,
  computePointerAngleDeg,
  computeRotatedBoxResize,
  computeSnapAndGuides,
  getSelectionBoundingBox,
  type CanvasElement,
  type HandleId,
  type SnapGuide,
  type TransformBox,
} from '../../lib/transformMath.ts';

interface TransformOverlayProps {
  stageRef: React.RefObject<HTMLDivElement | null>;
  canvasWidth: number; // total canvas width including frame
  canvasHeight: number; // total canvas height including frame
  framePad: number;
  contentWidth: number;
  contentHeight: number;
  elements: CanvasElement[];
  selectedIds: string[];
  isCropMode: boolean;
  isPanMode: boolean;
  suspendTransform?: boolean;
  showOriginal: boolean;
  cropRect: CropRect;
  cropRatio: number | null;
  cropSourceAspect: number;
  snapEnabled: boolean;
  showGrid: boolean;
  scaleFromCenter: boolean;
  onCropChange: (rect: CropRect) => void;
  onSelectIds: (ids: string[]) => void;
  onInteractionStart?: () => void;
  onUpdateElements: (updater: (prev: CanvasElement[]) => CanvasElement[]) => void;
}

const HANDLES: Array<{ id: HandleId; posClass: string; cursor: string }> = [
  { id: 'nw', posClass: '-top-2 -left-2', cursor: 'nwse-resize' },
  { id: 'n', posClass: '-top-2 left-1/2 -translate-x-1/2', cursor: 'ns-resize' },
  { id: 'ne', posClass: '-top-2 -right-2', cursor: 'nesw-resize' },
  { id: 'e', posClass: 'top-1/2 -right-2 -translate-y-1/2', cursor: 'ew-resize' },
  { id: 'se', posClass: '-bottom-2 -right-2', cursor: 'nwse-resize' },
  { id: 's', posClass: '-bottom-2 left-1/2 -translate-x-1/2', cursor: 'ns-resize' },
  { id: 'sw', posClass: '-bottom-2 -left-2', cursor: 'nesw-resize' },
  { id: 'w', posClass: 'top-1/2 -left-2 -translate-y-1/2', cursor: 'ew-resize' },
];

type DragSession =
  | {
      kind: 'crop';
      mode: 'move' | HandleId;
      startX: number;
      startY: number;
      startRect: CropRect;
    }
  | {
      kind: 'move';
      startX: number;
      startY: number;
      startElements: Map<string, { x: number; y: number; width: number; height: number }>;
      primaryId: string;
    }
  | {
      kind: 'resize';
      targetId: string;
      handle: HandleId;
      startX: number;
      startY: number;
      startBox: TransformBox;
    }
  | {
      kind: 'rotate';
      targetId: string;
      centerXScreen: number;
      centerYScreen: number;
    };

export function TransformOverlay({
  stageRef,
  canvasWidth,
  canvasHeight,
  framePad,
  contentWidth,
  contentHeight,
  elements,
  selectedIds,
  isCropMode,
  isPanMode,
  suspendTransform = false,
  showOriginal,
  cropRect,
  cropRatio,
  cropSourceAspect,
  snapEnabled,
  showGrid,
  scaleFromCenter,
  onCropChange,
  onSelectIds,
  onInteractionStart,
  onUpdateElements,
}: TransformOverlayProps) {
  const { t } = useApp();
  const dragRef = useRef<DragSession | null>(null);
  const interactionStartedRef = useRef(false);
  const [guides, setGuides] = useState<SnapGuide[]>([]);
  const [liveAngle, setLiveAngle] = useState<number | null>(null);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const session = dragRef.current;
      const stage = stageRef.current;
      if (!session || !stage) return;

      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      if (session.kind === 'crop') {
        const dx = (e.clientX - session.startX) / rect.width;
        const dy = (e.clientY - session.startY) / rect.height;
        const next = computeNormalizedCropResize(
          session.startRect,
          session.mode,
          dx,
          dy,
          cropRatio,
          cropSourceAspect
        );
        onCropChange(next);
        return;
      }

      if (!interactionStartedRef.current) {
        interactionStartedRef.current = true;
        onInteractionStart?.();
      }

      const displayScaleX = rect.width / Math.max(1, canvasWidth);
      const displayScaleY = rect.height / Math.max(1, canvasHeight);

      if (session.kind === 'move') {
        const dxCanvas = (e.clientX - session.startX) / displayScaleX;
        const dyCanvas = (e.clientY - session.startY) / displayScaleY;
        const primaryStart = session.startElements.get(session.primaryId);
        if (!primaryStart) return;

        const rawPrimaryX = primaryStart.x + dxCanvas;
        const rawPrimaryY = primaryStart.y + dyCanvas;

        const siblingBoxes = elements
          .filter((el) => el.visible && !session.startElements.has(el.id))
          .map((el) => ({ id: el.id, x: el.x, y: el.y, width: el.width, height: el.height }));

        const snapped = computeSnapAndGuides(
          {
            x: rawPrimaryX,
            y: rawPrimaryY,
            width: primaryStart.width,
            height: primaryStart.height,
          },
          siblingBoxes,
          contentWidth,
          contentHeight,
          Math.max(6, Math.round(8 / displayScaleX)),
          snapEnabled && !e.altKey
        );

        const appliedDx = snapped.x - primaryStart.x;
        const appliedDy = snapped.y - primaryStart.y;
        setGuides(snapped.guides);

        onUpdateElements((prev) =>
          prev.map((el) => {
            const orig = session.startElements.get(el.id);
            if (!orig || el.locked) return el;
            return {
              ...el,
              x: Math.round((orig.x + appliedDx) * 10) / 10,
              y: Math.round((orig.y + appliedDy) * 10) / 10,
            };
          })
        );
        return;
      }

      if (session.kind === 'resize') {
        const dxCanvas = (e.clientX - session.startX) / displayScaleX;
        const dyCanvas = (e.clientY - session.startY) / displayScaleY;
        const preserveAspect = e.shiftKey ? !session.startBox.aspectLocked : session.startBox.aspectLocked;
        const nextBox = computeRotatedBoxResize(session.startBox, session.handle, dxCanvas, dyCanvas, {
          preserveAspect,
          fromCenter: scaleFromCenter || e.altKey,
          minSize: 16,
        });

        onUpdateElements((prev) =>
          prev.map((el) => (el.id === session.targetId && !el.locked ? { ...el, ...nextBox } : el))
        );
        return;
      }

      if (session.kind === 'rotate') {
        const angle = computePointerAngleDeg(
          session.centerXScreen,
          session.centerYScreen,
          e.clientX,
          e.clientY,
          e.shiftKey
        );
        setLiveAngle(angle);
        onUpdateElements((prev) =>
          prev.map((el) => (el.id === session.targetId && !el.locked ? { ...el, rotation: angle } : el))
        );
      }
    };

    const onPointerUp = () => {
      dragRef.current = null;
      interactionStartedRef.current = false;
      setGuides([]);
      setLiveAngle(null);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [
    stageRef,
    canvasWidth,
    canvasHeight,
    contentWidth,
    contentHeight,
    cropRatio,
    cropSourceAspect,
    elements,
    snapEnabled,
    scaleFromCenter,
    onCropChange,
    onInteractionStart,
    onUpdateElements,
  ]);

  if (showOriginal) return null;

  const toPctX = (xContent: number) => ((framePad + xContent) / Math.max(1, canvasWidth)) * 100;
  const toPctY = (yContent: number) => ((framePad + yContent) / Math.max(1, canvasHeight)) * 100;
  const toPctW = (w: number) => (w / Math.max(1, canvasWidth)) * 100;
  const toPctH = (h: number) => (h / Math.max(1, canvasHeight)) * 100;

  // Crop overlay shares the exact 8-handle visual pattern
  if (isCropMode) {
    return (
      <div className="absolute inset-0">
        <div
          className="pointer-events-none absolute inset-0 bg-black/50"
          style={{
            clipPath: `polygon(0% 0%, 0% 100%, ${cropRect.x * 100}% 100%, ${cropRect.x * 100}% ${
              cropRect.y * 100
            }%, ${(cropRect.x + cropRect.width) * 100}% ${cropRect.y * 100}%, ${
              (cropRect.x + cropRect.width) * 100
            }% ${(cropRect.y + cropRect.height) * 100}%, ${cropRect.x * 100}% ${
              (cropRect.y + cropRect.height) * 100
            }%, ${cropRect.x * 100}% 100%, 100% 100%, 100% 0%)`,
          }}
        />
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            dragRef.current = {
              kind: 'crop',
              mode: 'move',
              startX: e.clientX,
              startY: e.clientY,
              startRect: cropRect,
            };
          }}
          className="absolute cursor-move touch-none border-2 border-[#FF47FF]"
          style={{
            left: `${cropRect.x * 100}%`,
            top: `${cropRect.y * 100}%`,
            width: `${cropRect.width * 100}%`,
            height: `${cropRect.height * 100}%`,
          }}
        >
          <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
            <div className="border-e border-b border-white/25" />
            <div className="border-e border-b border-white/25" />
            <div className="border-b border-white/25" />
            <div className="border-e border-b border-white/25" />
            <div className="border-e border-b border-white/25" />
            <div className="border-b border-white/25" />
            <div className="border-e border-white/25" />
            <div className="border-e border-white/25" />
            <div />
          </div>

          {HANDLES.map((handle) => (
            <div
              key={handle.id}
              onPointerDown={(e) => {
                e.stopPropagation();
                dragRef.current = {
                  kind: 'crop',
                  mode: handle.id,
                  startX: e.clientX,
                  startY: e.clientY,
                  startRect: cropRect,
                };
              }}
              style={{ cursor: handle.cursor }}
              className={`absolute h-4 w-4 touch-none rounded-sm border border-white bg-[#C209C1] ${handle.posClass}`}
            />
          ))}
        </div>
      </div>
    );
  }

  const visibleElements = [...elements].filter((el) => el.visible).sort((a, b) => a.zIndex - b.zIndex);
  const selectedElements = visibleElements.filter((el) => selectedIds.includes(el.id));
  const singleSelected = selectedElements.length === 1 ? selectedElements[0] : null;
  const multiBox = selectedElements.length > 1 ? getSelectionBoundingBox(selectedElements) : null;

  const startMoveSession = (clickedId: string, clientX: number, clientY: number, currentSel: string[]) => {
    const startMap = new Map<string, { x: number; y: number; width: number; height: number }>();
    for (const el of elements) {
      if (currentSel.includes(el.id) && !el.locked) {
        startMap.set(el.id, { x: el.x, y: el.y, width: el.width, height: el.height });
      }
    }
    if (startMap.size === 0) return;
    const primaryId = startMap.has(clickedId) ? clickedId : Array.from(startMap.keys())[0];
    dragRef.current = {
      kind: 'move',
      startX: clientX,
      startY: clientY,
      startElements: startMap,
      primaryId,
    };
  };

  const resolveSelectionForClick = (el: CanvasElement, shiftKey: boolean): string[] => {
    const groupMembers = el.groupId
      ? elements.filter((item) => item.groupId === el.groupId && item.visible).map((item) => item.id)
      : [el.id];

    if (shiftKey) {
      const already = selectedIds.includes(el.id);
      if (already) {
        return selectedIds.filter((id) => !groupMembers.includes(id));
      }
      return Array.from(new Set([...selectedIds, ...groupMembers]));
    }

    if (selectedIds.includes(el.id) && selectedIds.length > 1) {
      return selectedIds;
    }
    return groupMembers;
  };

  return (
    <div
      className={`absolute inset-0 ${isPanMode || suspendTransform ? 'pointer-events-none' : ''}`}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          onSelectIds([]);
        }
      }}
    >
      {/* Grid Overlay */}
      {showGrid && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255, 71, 255, 0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 71, 255, 0.14) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />
      )}

      {suspendTransform ? null : (
        <>

      {/* Smart Snap Guides */}
      {guides.map((g, idx) =>
        g.axis === 'x' ? (
          <div
            key={`gx-${idx}`}
            className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#FF47FF] shadow-[0_0_6px_#FF47FF]"
            style={{ left: `${toPctX(g.position)}%` }}
          />
        ) : (
          <div
            key={`gy-${idx}`}
            className="pointer-events-none absolute left-0 right-0 h-px bg-[#FF47FF] shadow-[0_0_6px_#FF47FF]"
            style={{ top: `${toPctY(g.position)}%` }}
          />
        )
      )}

      {/* Interactive Hit Boxes for Visible Elements */}
      {visibleElements.map((el) => {
        const isSelected = selectedIds.includes(el.id);
        return (
          <div
            key={el.id}
            onPointerDown={(e) => {
              e.stopPropagation();
              const nextSel = resolveSelectionForClick(el, e.shiftKey);
              onSelectIds(nextSel);
              if (!el.locked && nextSel.includes(el.id)) {
                startMoveSession(el.id, e.clientX, e.clientY, nextSel);
              }
            }}
            style={{
              left: `${toPctX(el.x)}%`,
              top: `${toPctY(el.y)}%`,
              width: `${toPctW(el.width)}%`,
              height: `${toPctH(el.height)}%`,
              transform: `rotate(${el.rotation}deg)`,
              zIndex: el.zIndex + 1,
            }}
            className={`absolute touch-none transition-colors ${
              el.locked
                ? 'cursor-not-allowed'
                : isSelected
                  ? 'cursor-move'
                  : 'cursor-pointer hover:outline hover:outline-1 hover:outline-[#E541C9]/60'
            } ${
              isSelected && selectedElements.length > 1
                ? 'outline outline-1 outline-dashed outline-[#FF47FF]'
                : ''
            }`}
          >
            {isSelected && el.locked && (
              <div className="pointer-events-none absolute inset-0 flex items-start justify-end border border-dashed border-amber-400 bg-amber-400/5 p-1">
                <span className="inline-flex items-center gap-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                  <Lock className="h-3 w-3" />
                  {t('مقفل', 'Locked')}
                </span>
              </div>
            )}
          </div>
        );
      })}

      {/* Single Selected Unlocked Element: 8 Handles + Independent Rotation Handle */}
      {singleSelected && !singleSelected.locked && (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            startMoveSession(singleSelected.id, e.clientX, e.clientY, [singleSelected.id]);
          }}
          style={{
            left: `${toPctX(singleSelected.x)}%`,
            top: `${toPctY(singleSelected.y)}%`,
            width: `${toPctW(singleSelected.width)}%`,
            height: `${toPctH(singleSelected.height)}%`,
            transform: `rotate(${singleSelected.rotation}deg)`,
            zIndex: 90,
          }}
          className="absolute cursor-move touch-none border-2 border-[#FF47FF] shadow-[0_0_0_1px_rgba(0,0,0,0.45)]"
        >
          {/* Independent Rotation Handle Stem + Knob */}
          <div className="absolute -top-8 left-1/2 flex -translate-x-1/2 flex-col items-center">
            <button
              type="button"
              aria-label={t('تدوير العنصر', 'Rotate element')}
              title={t('اسحب لتدوير العنصر (Shift كل 15°)', 'Drag to rotate (Shift for 15° snap)')}
              onPointerDown={(e) => {
                e.stopPropagation();
                const stage = stageRef.current;
                if (!stage) return;
                const rect = stage.getBoundingClientRect();
                const cx =
                  rect.left + ((framePad + singleSelected.x + singleSelected.width / 2) / Math.max(1, canvasWidth)) * rect.width;
                const cy =
                  rect.top + ((framePad + singleSelected.y + singleSelected.height / 2) / Math.max(1, canvasHeight)) * rect.height;
                dragRef.current = {
                  kind: 'rotate',
                  targetId: singleSelected.id,
                  centerXScreen: cx,
                  centerYScreen: cy,
                };
              }}
              className="flex h-6 w-6 touch-none items-center justify-center rounded-full border border-white bg-[#C209C1] text-white shadow hover:bg-[#FF47FF]"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
            <div className="h-2.5 w-0.5 bg-[#FF47FF]" />
          </div>

          {liveAngle !== null && (
            <div className="pointer-events-none absolute -top-14 left-1/2 -translate-x-1/2 rounded bg-black/85 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-white whitespace-nowrap">
              {liveAngle}°
            </div>
          )}

          {/* 8 Direction Resize Handles */}
          {HANDLES.map((handle) => (
            <div
              key={handle.id}
              onPointerDown={(e) => {
                e.stopPropagation();
                dragRef.current = {
                  kind: 'resize',
                  targetId: singleSelected.id,
                  handle: handle.id,
                  startX: e.clientX,
                  startY: e.clientY,
                  startBox: {
                    x: singleSelected.x,
                    y: singleSelected.y,
                    width: singleSelected.width,
                    height: singleSelected.height,
                    rotation: singleSelected.rotation,
                    flipH: singleSelected.flipH,
                    flipV: singleSelected.flipV,
                    aspectLocked: singleSelected.aspectLocked,
                  },
                };
              }}
              style={{ cursor: handle.cursor }}
              className={`absolute h-3.5 w-3.5 touch-none rounded-sm border border-white bg-[#C209C1] shadow hover:bg-[#FF47FF] ${handle.posClass}`}
            />
          ))}
        </div>
      )}

      {/* Multi-Selection Shared Bounding Box */}
      {multiBox && (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            const firstUnlocked = selectedElements.find((s) => !s.locked);
            if (firstUnlocked) {
              startMoveSession(firstUnlocked.id, e.clientX, e.clientY, selectedIds);
            }
          }}
          style={{
            left: `${toPctX(multiBox.x)}%`,
            top: `${toPctY(multiBox.y)}%`,
            width: `${toPctW(multiBox.width)}%`,
            height: `${toPctH(multiBox.height)}%`,
            zIndex: 88,
          }}
          className="absolute cursor-move touch-none border-2 border-dashed border-[#FF47FF] bg-[#FF47FF]/5"
        >
          <span className="pointer-events-none absolute -top-6 start-0 rounded bg-[#C209C1] px-2 py-0.5 text-[10px] font-bold text-white whitespace-nowrap">
            {t(`${selectedElements.length} عناصر محددة`, `${selectedElements.length} selected`)}
          </span>
        </div>
      )}
        </>
      )}
    </div>
  );
}
