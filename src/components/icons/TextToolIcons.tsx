import { useId } from 'react';

interface IconProps {
  className?: string;
}

/**
 * Custom colorful modern gradient SVG icon for Smart Text Diff & Similarity Comparator.
 */
export function SmartTextDiffIcon({ className = 'h-6 w-6' }: IconProps) {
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
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="50%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />
      <rect x="8.5" y="10" width="13.5" height="28" rx="4" fill="rgba(15,23,42,0.88)" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
      <rect x="26" y="10" width="13.5" height="28" rx="4" fill="rgba(15,23,42,0.92)" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
      {/* Left panel lines (removed highlight) */}
      <rect x="11.5" y="15" width="7.5" height="2.4" rx="1.2" fill="#94A3B8" />
      <rect x="11.5" y="21" width="7.5" height="3.2" rx="1.2" fill="#FB7185" />
      <rect x="11.5" y="27.5" width="5.5" height="2.4" rx="1.2" fill="#94A3B8" />
      <rect x="11.5" y="32.5" width="7" height="2" rx="1" fill="#64748B" />
      {/* Right panel lines (added highlight) */}
      <rect x="29" y="15" width="7.5" height="2.4" rx="1.2" fill="#94A3B8" />
      <rect x="29" y="21" width="7.5" height="3.2" rx="1.2" fill="#34D399" />
      <rect x="29" y="27.5" width="6.5" height="2.4" rx="1.2" fill="#38BDF8" />
      <rect x="29" y="32.5" width="7" height="2" rx="1" fill="#64748B" />
      {/* Center compare badge */}
      <circle cx="24" cy="24" r="5" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.5" />
      <path d="M21.8 24H26.2M24.6 22.3L26.4 24L24.6 25.7" stroke="#34D399" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Custom colorful modern gradient SVG icon for Slug, Hashtag & SEO Text Optimizer.
 */
export function SlugSeoOptimizerIcon({ className = 'h-6 w-6' }: IconProps) {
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
          <stop offset="0%" stopColor="#7C3AED" />
          <stop offset="52%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />
      <rect x="8.5" y="10" width="31" height="28" rx="6" fill="rgba(15,23,42,0.88)" stroke="rgba(255,255,255,0.24)" strokeWidth="1.2" />
      {/* URL Slug bar */}
      <rect x="12" y="14.5" width="24" height="6" rx="3" fill="rgba(255,255,255,0.12)" />
      <circle cx="15.5" cy="17.5" r="1.5" fill="#FDE047" />
      <rect x="19" y="16.4" width="13.5" height="2.2" rx="1.1" fill="#E2E8F0" />
      {/* Hashtag symbol */}
      <path d="M16 25.5L14.8 33.5M20.8 25.5L19.6 33.5M12.8 27.8H22.6M12.2 31.3H22" stroke="#F472B6" strokeWidth="2.1" strokeLinecap="round" />
      {/* SEO Trend arrow */}
      <path d="M25.5 32L29.2 28.2L31.8 30.6L35.8 25.6" stroke="#34D399" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M32.8 25.6H35.8V28.6" stroke="#34D399" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Custom colorful modern gradient SVG icon for Bulk Text & List Transformer.
 */
export function BulkListTransformerIcon({ className = 'h-6 w-6' }: IconProps) {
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
          <stop offset="0%" stopColor="#0891B2" />
          <stop offset="50%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#9333EA" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />
      <rect x="8.5" y="10" width="31" height="28" rx="6" fill="rgba(15,23,42,0.88)" stroke="rgba(255,255,255,0.24)" strokeWidth="1.2" />
      {/* List bullets + lines */}
      <circle cx="14.5" cy="17.5" r="2" fill="#38BDF8" />
      <rect x="19" y="16" width="11.5" height="3" rx="1.5" fill="#E0F2FE" />
      <circle cx="14.5" cy="24" r="2" fill="#A78BFA" />
      <rect x="19" y="22.5" width="9" height="3" rx="1.5" fill="#DDD6FE" />
      <circle cx="14.5" cy="30.5" r="2" fill="#34D399" />
      <rect x="19" y="29" width="12.5" height="3" rx="1.5" fill="#A7F3D0" />
      {/* Filter/Extract sparkle */}
      <path d="M34 15L35 17.5L37.5 18.5L35 19.5L34 22L33 19.5L30.5 18.5L33 17.5L34 15Z" fill="#FDE047" />
    </svg>
  );
}
