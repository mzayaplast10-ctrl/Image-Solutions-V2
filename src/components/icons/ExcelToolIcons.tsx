import { useId } from 'react';

interface IconProps {
  className?: string;
}

/**
 * Custom colorful modern gradient SVG icon for Smart Name & National ID List Sorter.
 */
export function NameIdSorterIcon({ className = 'h-6 w-6' }: IconProps) {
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
          <stop offset="0%" stopColor="#059669" />
          <stop offset="52%" stopColor="#0D9488" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
        <linearGradient id={`${uid}-card`} x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#1E293B" stopOpacity="0.96" />
        </linearGradient>
      </defs>

      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />
      <rect x="9" y="10" width="30" height="28" rx="6" fill={`url(#${uid}-card)`} stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />

      {/* Sorted list bars */}
      <rect x="13" y="15.5" width="13" height="3" rx="1.5" fill="#6EE7B7" />
      <rect x="13" y="22.5" width="10" height="3" rx="1.5" fill="#38BDF8" />
      <rect x="13" y="29.5" width="7" height="3" rx="1.5" fill="#FDE047" />

      {/* Vertical smart sort arrows */}
      <path d="M31.5 16V31.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M27.8 27.8L31.5 31.8L35.2 27.8" stroke="#FDE047" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M28.5 19.2L31.5 15.8L34.5 19.2" stroke="#6EE7B7" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Custom colorful modern gradient SVG icon for Excel Duplicate Detector & List Comparator.
 */
export function DuplicateComparatorIcon({ className = 'h-6 w-6' }: IconProps) {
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
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="52%" stopColor="#0891B2" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
      </defs>

      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />

      {/* Left sheet A */}
      <rect x="8.5" y="12" width="14" height="22" rx="3.5" fill="rgba(15,23,42,0.88)" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
      <rect x="11.5" y="16" width="8" height="2.4" rx="1.2" fill="#38BDF8" />
      <rect x="11.5" y="21" width="6.5" height="2.4" rx="1.2" fill="#6EE7B7" />
      <rect x="11.5" y="26" width="8" height="2.4" rx="1.2" fill="#FCA5A5" />

      {/* Right sheet B */}
      <rect x="25.5" y="14" width="14" height="22" rx="3.5" fill="rgba(15,23,42,0.92)" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
      <rect x="28.5" y="18" width="8" height="2.4" rx="1.2" fill="#38BDF8" />
      <rect x="28.5" y="23" width="6.5" height="2.4" rx="1.2" fill="#6EE7B7" />
      <rect x="28.5" y="28" width="7.5" height="2.4" rx="1.2" fill="#FDE047" />

      {/* Center overlap / compare arrows */}
      <circle cx="24" cy="24" r="5.5" fill="#FFFFFF" />
      <path d="M21.2 22.8H26.8M25 21L26.8 22.8L25 24.6" stroke="#2563EB" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M26.8 25.4H21.2M23 27.2L21.2 25.4L23 23.6" stroke="#7C3AED" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Custom colorful modern gradient SVG icon for Arabic Name Splitter & Text Normalizer.
 */
export function ArabicNameSplitterIcon({ className = 'h-6 w-6' }: IconProps) {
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
          <stop offset="0%" stopColor="#9333EA" />
          <stop offset="52%" stopColor="#DB2777" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>

      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />

      {/* Top merged full-name bar */}
      <rect x="10" y="10.5" width="28" height="7" rx="3" fill="rgba(15,23,42,0.9)" stroke="rgba(255,255,255,0.28)" strokeWidth="1.1" />
      <rect x="14" y="13" width="20" height="2" rx="1" fill="#FDE047" />

      {/* Split connector lines */}
      <path d="M24 18V22M14 22H34M14 22V25M24 22V25M34 22V25" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />

      {/* Split columns */}
      <rect x="9" y="25.5" width="9" height="12" rx="2.5" fill="rgba(15,23,42,0.9)" stroke="rgba(255,255,255,0.25)" strokeWidth="1" />
      <rect x="11" y="29" width="5" height="2.2" rx="1" fill="#6EE7B7" />
      <rect x="11" y="33" width="5" height="2.2" rx="1" fill="#6EE7B7" opacity="0.65" />

      <rect x="19.5" y="25.5" width="9" height="12" rx="2.5" fill="rgba(15,23,42,0.9)" stroke="rgba(255,255,255,0.25)" strokeWidth="1" />
      <rect x="21.5" y="29" width="5" height="2.2" rx="1" fill="#38BDF8" />
      <rect x="21.5" y="33" width="5" height="2.2" rx="1" fill="#38BDF8" opacity="0.65" />

      <rect x="30" y="25.5" width="9" height="12" rx="2.5" fill="rgba(15,23,42,0.9)" stroke="rgba(255,255,255,0.25)" strokeWidth="1" />
      <rect x="32" y="29" width="5" height="2.2" rx="1" fill="#F9A8D4" />
      <rect x="32" y="33" width="5" height="2.2" rx="1" fill="#F9A8D4" opacity="0.65" />
    </svg>
  );
}

/**
 * Custom colorful modern gradient SVG icon for Excel Sheet Splitter & Merger.
 */
export function SheetSplitterMergerIcon({ className = 'h-6 w-6' }: IconProps) {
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
          <stop offset="0%" stopColor="#059669" />
          <stop offset="50%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
      </defs>

      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />

      {/* Back stacked sheet */}
      <rect x="11" y="9" width="21" height="15" rx="3" fill="rgba(15,23,42,0.68)" stroke="rgba(255,255,255,0.26)" strokeWidth="1.1" />
      <rect x="14" y="13" width="9" height="2" rx="1" fill="#6EE7B7" />
      <rect x="14" y="17.5" width="14" height="2" rx="1" fill="rgba(255,255,255,0.45)" />

      {/* Bottom left split sheet */}
      <rect x="9" y="27" width="13.5" height="12" rx="2.8" fill="rgba(15,23,42,0.9)" stroke="rgba(255,255,255,0.28)" strokeWidth="1.1" />
      <rect x="11.5" y="30.5" width="8.5" height="2" rx="1" fill="#38BDF8" />
      <rect x="11.5" y="34.2" width="6" height="2" rx="1" fill="#6EE7B7" />

      {/* Bottom right split sheet */}
      <rect x="25.5" y="27" width="13.5" height="12" rx="2.8" fill="rgba(15,23,42,0.9)" stroke="rgba(255,255,255,0.28)" strokeWidth="1.1" />
      <rect x="28" y="30.5" width="8.5" height="2" rx="1" fill="#FDE047" />
      <rect x="28" y="34.2" width="6" height="2" rx="1" fill="#F9A8D4" />

      {/* Center bidirectional split/merge arrows */}
      <path d="M21.5 21.5L16 26.5M21.5 21.5L32 26.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="33.5" cy="15.5" r="5" fill="#FFFFFF" />
      <path d="M31.5 15.5H35.5M33.5 13.5V17.5" stroke="#059669" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}
