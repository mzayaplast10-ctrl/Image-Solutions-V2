import type { RefObject } from 'react';
import { useEffect, useRef } from 'react';

interface HeroPrismBackdropProps {
  hostRef: RefObject<HTMLElement | null>;
}

/**
 * Nested Rotating Squares backdrop with an interactive violet + cyan edge
 * backlight glow. Updates CSS custom properties directly on the DOM via
 * requestAnimationFrame so pointer tracking stays GPU-smooth with zero
 * React re-renders.
 */
export function HeroPrismBackdrop({ hostRef }: HeroPrismBackdropProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const clusterRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    const stage = stageRef.current;
    const cluster = clusterRef.current;
    if (!host || !stage || !cluster) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let animating = false;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let targetOuterX = 130;
    let targetOuterY = 130;
    let currentOuterX = 130;
    let currentOuterY = 130;
    let targetAngle = -35;
    let currentAngle = -35;
    let targetSx = 0;
    let targetSy = 0;
    let currentSx = 0;
    let currentSy = 0;
    let hasMoved = false;

    const clamp = (value: number, min: number, max: number) =>
      Math.max(min, Math.min(max, value));

    const writeVars = (
      hx: number,
      hy: number,
      ox: number,
      oy: number,
      angle: number,
      sx: number,
      sy: number
    ) => {
      stage.style.setProperty('--sq-host-x', `${hx.toFixed(1)}px`);
      stage.style.setProperty('--sq-host-y', `${hy.toFixed(1)}px`);
      stage.style.setProperty('--sq-edge-x', `${ox.toFixed(1)}px`);
      stage.style.setProperty('--sq-edge-y', `${oy.toFixed(1)}px`);
      stage.style.setProperty('--sq-angle', `${angle.toFixed(2)}deg`);
      stage.style.setProperty('--sq-sx', `${sx.toFixed(1)}px`);
      stage.style.setProperty('--sq-sy', `${sy.toFixed(1)}px`);
    };

    const applyVars = () => {
      const dx = targetX - currentX;
      const dy = targetY - currentY;
      const ox = targetOuterX - currentOuterX;
      const oy = targetOuterY - currentOuterY;
      const da = ((targetAngle - currentAngle + 540) % 360) - 180;
      const dsx = targetSx - currentSx;
      const dsy = targetSy - currentSy;

      // Fast, responsive lerp for immediate yet silky tracking
      currentX += dx * 0.22;
      currentY += dy * 0.22;
      currentOuterX += ox * 0.24;
      currentOuterY += oy * 0.24;
      currentAngle += da * 0.16;
      currentSx += dsx * 0.2;
      currentSy += dsy * 0.2;

      writeVars(
        currentX,
        currentY,
        currentOuterX,
        currentOuterY,
        currentAngle,
        currentSx,
        currentSy
      );

      if (
        Math.abs(dx) > 0.2 ||
        Math.abs(dy) > 0.2 ||
        Math.abs(ox) > 0.2 ||
        Math.abs(oy) > 0.2 ||
        Math.abs(da) > 0.2 ||
        Math.abs(dsx) > 0.15 ||
        Math.abs(dsy) > 0.15
      ) {
        rafId = window.requestAnimationFrame(applyVars);
      } else {
        animating = false;
      }
    };

    const kick = () => {
      if (!animating) {
        animating = true;
        rafId = window.requestAnimationFrame(applyVars);
      }
    };

    const handleMouseMove = (event: MouseEvent) => {
      const hostRect = host.getBoundingClientRect();
      const clusterRect = cluster.getBoundingClientRect();
      if (hostRect.width <= 0 || hostRect.height <= 0) return;

      targetX = event.clientX - hostRect.left;
      targetY = event.clientY - hostRect.top;
      targetOuterX = event.clientX - clusterRect.left;
      targetOuterY = event.clientY - clusterRect.top;

      const cx = clusterRect.left + clusterRect.width / 2;
      const cy = clusterRect.top + clusterRect.height / 2;
      targetAngle = (Math.atan2(event.clientY - cy, event.clientX - cx) * 180) / Math.PI + 90;
      targetSx = clamp((event.clientX - cx) / 16, -22, 22);
      targetSy = clamp((event.clientY - cy) / 16, -22, 22);

      if (!hasMoved) {
        hasMoved = true;
        currentX = targetX;
        currentY = targetY;
        currentOuterX = targetOuterX;
        currentOuterY = targetOuterY;
        currentSx = targetSx;
        currentSy = targetSy;
        stage.style.setProperty('--sq-active', '1');
      }

      if (prefersReducedMotion) {
        writeVars(
          targetX,
          targetY,
          targetOuterX,
          targetOuterY,
          targetAngle,
          targetSx,
          targetSy
        );
        return;
      }

      kick();
    };

    const handleMouseLeave = () => {
      stage.style.setProperty('--sq-active', '0');
      const clusterRect = cluster.getBoundingClientRect();
      targetOuterX = clusterRect.width / 2;
      targetOuterY = clusterRect.height / 2;
      targetAngle = -35;
      targetSx = 0;
      targetSy = 0;
      hasMoved = false;
      if (!prefersReducedMotion) kick();
    };

    host.addEventListener('mousemove', handleMouseMove, { passive: true });
    host.addEventListener('mouseleave', handleMouseLeave, { passive: true });

    return () => {
      host.removeEventListener('mousemove', handleMouseMove);
      host.removeEventListener('mouseleave', handleMouseLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [hostRef]);

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className="hero-squares-stage pointer-events-none absolute inset-0 z-[1] overflow-hidden select-none"
    >
      {/* Hero-wide cursor spotlight tinted violet + cyan */}
      <div className="hero-squares-ambient z-0" />

      {/* Centered nested squares directly behind the main headline */}
      <div ref={clusterRef} className="hero-squares-cluster z-[1]">
        {/* Bright blurred violet + cyan backlight behind the square edges tracking the cursor */}
        <div className="hero-squares-backlight" />

        {/* Outer static square (260x260, rounded-2xl, visible purple border + interactive edge glow) */}
        <div className="hero-square-outer rounded-2xl border-2 border-purple-400/50" />

        {/* Inner rotating square (180x180, 45deg diamond start, visible cyan border + slow smooth rotation) */}
        <div className="hero-square-inner-wrap">
          <div className="hero-square-inner-rotor">
            <div className="hero-square-inner rounded-2xl border-2 border-cyan-400/60" />
          </div>
        </div>
      </div>
    </div>
  );
}
