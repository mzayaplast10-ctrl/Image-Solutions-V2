export function ProQrStudioIcon({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="proQrIconGrad" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7c3aed" />
          <stop offset="100%" stopColor="#c209c1" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="12" fill="url(#proQrIconGrad)" />
      <rect x="9" y="9" width="12" height="12" rx="3" stroke="#fff" strokeWidth="2.8" />
      <rect x="13" y="13" width="4" height="4" rx="1" fill="#fff" />
      <rect x="27" y="9" width="12" height="12" rx="3" stroke="#fff" strokeWidth="2.8" />
      <rect x="31" y="13" width="4" height="4" rx="1" fill="#fff" />
      <rect x="9" y="27" width="12" height="12" rx="3" stroke="#fff" strokeWidth="2.8" />
      <rect x="13" y="31" width="4" height="4" rx="1" fill="#fff" />
      <circle cx="29" cy="29" r="2.2" fill="#fff" />
      <circle cx="36.5" cy="29" r="2.2" fill="#fff" fillOpacity="0.85" />
      <circle cx="29" cy="36.5" r="2.2" fill="#fff" fillOpacity="0.85" />
      <rect x="34" y="34" width="5" height="5" rx="1.4" fill="#fff" />
    </svg>
  );
}

export function BarcodeStudioIcon({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="barcodeIconGrad" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="12" fill="url(#barcodeIconGrad)" />
      <rect x="9" y="12" width="3" height="22" rx="1" fill="#fff" />
      <rect x="14.5" y="12" width="1.8" height="22" rx="0.9" fill="#fff" />
      <rect x="18.5" y="12" width="3.8" height="22" rx="1" fill="#fff" />
      <rect x="24.5" y="12" width="1.8" height="22" rx="0.9" fill="#fff" />
      <rect x="28.5" y="12" width="3" height="22" rx="1" fill="#fff" />
      <rect x="33.5" y="12" width="1.8" height="22" rx="0.9" fill="#fff" />
      <rect x="37" y="12" width="2.4" height="22" rx="1" fill="#fff" />
      <rect x="8" y="36.5" width="32" height="2.6" rx="1.3" fill="#fff" fillOpacity="0.85" />
    </svg>
  );
}
