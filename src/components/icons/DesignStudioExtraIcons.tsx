import { useId } from 'react';

interface IconProps {
  className?: string;
}

/**
 * Custom colorful modern gradient SVG icon for CSS Box Shadow & Neumorphism Generator.
 */
export function BoxShadowIcon({ className = 'h-6 w-6' }: IconProps) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="52%" stopColor="#9333EA" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
        <linearGradient id={`${uid}-front`} x1="12" y1="10" x2="34" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E0E7FF" />
        </linearGradient>
      </defs>

      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />

      {/* Multi-layered soft shadow steps */}
      <rect x="17" y="18" width="21" height="20" rx="6" fill="#0F172A" fillOpacity="0.28" />
      <rect x="14" y="14.5" width="21" height="20" rx="6" fill="#0F172A" fillOpacity="0.34" />

      {/* Crisp elevated foreground card */}
      <rect x="10" y="10" width="22" height="21" rx="6.5" fill={`url(#${uid}-front)`} />

      {/* Top highlight bevel + micro UI lines */}
      <rect x="14" y="15" width="10" height="2.4" rx="1.2" fill="#6366F1" />
      <rect x="14" y="19.8" width="14" height="2" rx="1" fill="#A855F7" fillOpacity="0.65" />
      <rect x="14" y="24" width="7.5" height="2" rx="1" fill="#06B6D4" fillOpacity="0.8" />
    </svg>
  );
}

/**
 * Custom colorful modern gradient SVG icon for SVG & CSS Background Pattern Generator.
 */
export function BgPatternIcon({ className = 'h-6 w-6' }: IconProps) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0D9488" />
          <stop offset="50%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
      </defs>

      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />

      {/* Crisp geometric grid & dots tile */}
      <path d="M16 9V39M24 9V39M32 9V39M9 16H39M9 24H39M9 32H39" stroke="white" strokeOpacity="0.26" strokeWidth="1.2" strokeLinecap="round" />

      {/* Diamond & dots motif */}
      <path d="M24 11L30 17L24 23L18 17L24 11Z" fill="#FDE047" fillOpacity="0.92" />
      <path d="M15 24L20 29L15 34L10 29L15 24Z" fill="#38BDF8" fillOpacity="0.9" />
      <path d="M33 24L38 29L33 34L28 29L33 24Z" fill="#F472B6" fillOpacity="0.92" />
      <circle cx="24" cy="31" r="3.4" fill="white" fillOpacity="0.95" />
      <circle cx="14" cy="14" r="2.2" fill="white" fillOpacity="0.8" />
      <circle cx="34" cy="14" r="2.2" fill="#5EEAD4" />
    </svg>
  );
}
