export function ScreenRecorderStudioIcon({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="screenRecIconGrad" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e11d48" />
          <stop offset="100%" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="12" fill="url(#screenRecIconGrad)" />
      <rect x="8" y="11" width="32" height="22" rx="4" stroke="#fff" strokeWidth="2.6" />
      <path d="M18 37h12M24 33v4" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="24" cy="22" r="5" fill="#fff" />
      <circle cx="33.5" cy="27" r="4" fill="#fff" fillOpacity="0.9" stroke="#7c3aed" strokeWidth="1.4" />
    </svg>
  );
}
