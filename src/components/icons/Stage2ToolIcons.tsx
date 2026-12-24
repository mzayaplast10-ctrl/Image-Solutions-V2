export function AiBgRemoverStudioIcon({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="aiBgRemIconGrad" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ec4899" />
          <stop offset="100%" stopColor="#6366f1" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="12" fill="url(#aiBgRemIconGrad)" />
      {/* Checkerboard cutout hint */}
      <rect x="9" y="9" width="6" height="6" rx="1" fill="#fff" fillOpacity="0.28" />
      <rect x="21" y="9" width="6" height="6" rx="1" fill="#fff" fillOpacity="0.28" />
      <rect x="33" y="9" width="6" height="6" rx="1" fill="#fff" fillOpacity="0.28" />
      <rect x="15" y="15" width="6" height="6" rx="1" fill="#fff" fillOpacity="0.28" />
      <rect x="27" y="15" width="6" height="6" rx="1" fill="#fff" fillOpacity="0.28" />
      {/* Foreground silhouette */}
      <circle cx="24" cy="19" r="6.5" fill="#fff" />
      <path d="M12.5 38.5c0-6.35 5.15-10.5 11.5-10.5s11.5 4.15 11.5 10.5" fill="#fff" />
      {/* Sparkle */}
      <path d="M37 22l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2L37 22z" fill="#fef08a" />
    </svg>
  );
}

export function VideoCompressorAudioIcon({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="vidCompAudioGrad" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0891b2" />
          <stop offset="100%" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="12" fill="url(#vidCompAudioGrad)" />
      <rect x="8" y="12" width="21" height="17" rx="4" fill="#fff" fillOpacity="0.95" />
      <path d="M16.2 17.5l6 3-6 3v-6z" fill="#0891b2" />
      <path d="M32 21l6-3.5v13L32 27v-6z" fill="#fff" fillOpacity="0.88" />
      {/* Waveform */}
      <rect x="10" y="34" width="2.6" height="5" rx="1.3" fill="#fff" fillOpacity="0.85" />
      <rect x="15" y="31.5" width="2.6" height="9" rx="1.3" fill="#fff" />
      <rect x="20" y="33" width="2.6" height="6.5" rx="1.3" fill="#fff" fillOpacity="0.9" />
      <rect x="25" y="30.5" width="2.6" height="10.5" rx="1.3" fill="#fff" />
      <rect x="30" y="33" width="2.6" height="6.5" rx="1.3" fill="#fff" fillOpacity="0.9" />
      <rect x="35" y="34" width="2.6" height="5" rx="1.3" fill="#fff" fillOpacity="0.85" />
    </svg>
  );
}
