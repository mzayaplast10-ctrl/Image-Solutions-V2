import type { RefObject } from 'react';
import { useEffect, useRef } from 'react';

interface HomeAmbientGlowProps {
  hostRef: RefObject<HTMLElement | null>;
}

const ORB_HALF_SIZE = 380;

/**
 * Soft violet + cyan cursor-tracking backlight glow scoped strictly to the
 * HomePage sections below the Hero. Moves a GPU-composited orb using CSS
 * variables and requestAnimationFrame so pointer tracking stays silky-smooth
 * behind cards and text with zero React re-renders.
 */
export function HomeAmbientGlow({ hostRef }: HomeAmbientGlowProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    const stage = stageRef.current;
    if (!host || !stage || typeof window === 'undefined') return;

    const prefersReducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let animating = false;
    let hasMoved = false;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const writeVars = (x: number, y: number) => {
      stage.style.setProperty('--home-glow-x', `${(x - ORB_HALF_SIZE).toFixed(1)}px`);
      stage.style.setProperty('--home-glow-y', `${(y - ORB_HALF_SIZE).toFixed(1)}px`);
    };

    const tick = () => {
      const dx = targetX - currentX;
      const dy = targetY - currentY;

      currentX += dx * 0.18;
      currentY += dy * 0.18;
      writeVars(currentX, currentY);

      if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        animating = false;
      }
    };

    const kick = () => {
      if (!animating) {
        animating = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const rect = host.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      targetX = event.clientX - rect.left;
      targetY = event.clientY - rect.top;

      if (!hasMoved) {
        hasMoved = true;
        currentX = targetX;
        currentY = targetY;
        writeVars(currentX, currentY);
        stage.style.setProperty('--home-glow-active', '1');
      }

      if (prefersReducedMotion) {
        writeVars(targetX, targetY);
        return;
      }

      kick();
    };

    const handlePointerLeave = () => {
      hasMoved = false;
      stage.style.setProperty('--home-glow-active', '0');
    };

    host.addEventListener('pointermove', handlePointerMove, { passive: true });
    host.addEventListener('pointerleave', handlePointerLeave, { passive: true });

    return () => {
      host.removeEventListener('pointermove', handlePointerMove);
      host.removeEventListener('pointerleave', handlePointerLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [hostRef]);

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className="home-ambient-stage pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
    >
      <div className="home-ambient-orb" />
    </div>
  );
}
