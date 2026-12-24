export function VideoTrimmerResizerIcon({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="vidTrimResizeGrad" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0ea5e9" />
          <stop offset="100%" stopColor="#9333ea" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="12" fill="url(#vidTrimResizeGrad)" />
      <rect x="10" y="10" width="28" height="20" rx="3.5" stroke="#fff" strokeWidth="2.5" strokeDasharray="4 2" strokeOpacity="0.65" />
      <rect x="18" y="8" width="12" height="24" rx="2.5" fill="#fff" fillOpacity="0.22" stroke="#fff" strokeWidth="2.4" />
      <path d="M22 16l6 4-6 4v-8z" fill="#fff" />
      <rect x="9" y="36" width="30" height="4" rx="2" fill="#fff" fillOpacity="0.35" />
      <rect x="15" y="36" width="18" height="4" rx="2" fill="#fff" />
      <circle cx="15" cy="38" r="2.6" fill="#fff" />
      <circle cx="33" cy="38" r="2.6" fill="#fff" />
    </svg>
  );
}
