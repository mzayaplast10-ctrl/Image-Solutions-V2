import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { computeComparePercentFromPointer } from '../../lib/compareMath.ts';

interface CompareDividerHandleProps {
  containerRef: React.RefObject<HTMLElement | null>;
  percent: number;
  onChange: (nextPercent: number) => void;
  originalLabel: string;
  editedLabel: string;
}

/**
 * Interactive vertical divider line with left/right arrows that sits over any
 * synchronized Before/After stage (canvas pair or image pair).
 */
export function CompareDividerOverlay({
  containerRef,
  percent,
  onChange,
  originalLabel,
  editedLabel,
}: CompareDividerHandleProps) {
  const draggingRef = useRef(false);

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      onChange(computeComparePercentFromPointer(clientX, rect.left, rect.width));
    },
    [containerRef, onChange]
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      updateFromClientX(e.clientX);
    };
    const onUp = () => {
      draggingRef.current = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [updateFromClientX]);

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    draggingRef.current = true;
    updateFromClientX(e.clientX);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange(Math.max(0, Math.round((percent - (e.shiftKey ? 10 : 2)) * 10) / 10));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onChange(Math.min(100, Math.round((percent + (e.shiftKey ? 10 : 2)) * 10) / 10));
    }
  };

  return (
    <div
      dir="ltr"
      onPointerDown={handlePointerDown}
      className="absolute inset-0 z-30 cursor-ew-resize select-none touch-none"
    >
      {/* Top corner labels */}
      {percent > 14 && (
        <span className="pointer-events-none absolute top-2.5 left-2.5 rounded bg-black/75 px-2 py-0.5 text-[11px] font-bold text-white shadow">
          {originalLabel}
        </span>
      )}
      {percent < 86 && (
        <span className="pointer-events-none absolute top-2.5 right-2.5 rounded bg-[#C209C1]/90 px-2 py-0.5 text-[11px] font-bold text-white shadow">
          {editedLabel}
        </span>
      )}

      {/* Vertical divider line + circular double-arrow handle */}
      <div
        role="slider"
        tabIndex={0}
        aria-label={`${originalLabel} / ${editedLabel}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        onKeyDown={handleKeyDown}
        style={{ left: `${percent}%` }}
        className="absolute top-0 bottom-0 -translate-x-1/2 focus:outline-none"
      >
        <div className="mx-auto h-full w-0.5 bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.55),0_0_12px_rgba(255,71,255,0.85)]" />
        <div
          className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#C209C1] text-white shadow-[0_4px_16px_rgba(0,0,0,0.45)] transition-transform hover:scale-110"
        >
          <ChevronLeft className="h-4 w-4 -me-0.5" />
          <ChevronRight className="h-4 w-4 -ms-0.5" />
        </div>
      </div>
    </div>
  );
}

interface BeforeAfterImageModalProps {
  originalSrc: string;
  editedSrc: string;
  originalLabel: string;
  editedLabel: string;
  fileName?: string;
  originalSizeText?: string;
  editedSizeText?: string;
  closeLabel: string;
  onClose: () => void;
}

export function BeforeAfterImageModal({
  originalSrc,
  editedSrc,
  originalLabel,
  editedLabel,
  fileName,
  originalSizeText,
  editedSizeText,
  closeLabel,
  onClose,
}: BeforeAfterImageModalProps) {
  const [percent, setPercent] = useState(50);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">{fileName || editedLabel}</h3>
            {(originalSizeText || editedSizeText) && (
              <p className="mt-0.5 font-mono-tabular text-xs text-[var(--text-secondary)]">
                {originalSizeText ? `${originalLabel}: ${originalSizeText}` : ''}
                {originalSizeText && editedSizeText ? '  →  ' : ''}
                {editedSizeText ? `${editedLabel}: ${editedSizeText}` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            {closeLabel}
          </button>
        </div>

        <div
          ref={stageRef}
          dir="ltr"
          className="relative mx-auto flex max-h-[68vh] w-full items-center justify-center overflow-hidden rounded-lg bg-[var(--bg-card-contrast)]"
        >
          {/* Edited (base full layer on right side) */}
          <img
            src={editedSrc}
            alt={editedLabel}
            draggable={false}
            className="block max-h-[68vh] w-full object-contain select-none"
          />

          {/* Original clipped to [0 .. percent%] on left side */}
          <img
            src={originalSrc}
            alt={originalLabel}
            draggable={false}
            style={{ clipPath: `inset(0 ${100 - percent}% 0 0)` }}
            className="pointer-events-none absolute inset-0 block h-full w-full object-contain select-none"
          />

          <CompareDividerOverlay
            containerRef={stageRef}
            percent={percent}
            onChange={setPercent}
            originalLabel={originalLabel}
            editedLabel={editedLabel}
          />
        </div>
      </div>
    </div>
  );
}
