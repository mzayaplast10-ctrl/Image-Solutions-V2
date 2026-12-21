import { useId } from 'react';

interface IconProps {
  className?: string;
}

/**
 * Custom colorful modern gradient SVG icon for Animated GIF Maker.
 */
export function AnimatedGifMakerIcon({ className = 'h-6 w-6' }: IconProps) {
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
        <linearGradient id={`${uid}-card`} x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E1B4B" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#311042" stopOpacity="0.96" />
        </linearGradient>
        <linearGradient id={`${uid}-play`} x1="19" y1="17" x2="31" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="55%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#A78BFA" />
        </linearGradient>
      </defs>

      {/* Rounded vibrant tile */}
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />

      {/* Back motion film frame */}
      <rect
        x="11"
        y="7.5"
        width="26"
        height="19"
        rx="4"
        fill="#FFFFFF"
        fillOpacity="0.28"
        transform="rotate(4 24 17)"
      />

      {/* Main dark glass frame */}
      <rect x="8.5" y="11" width="31" height="26" rx="5.5" fill={`url(#${uid}-card)`} stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.2" />

      {/* Film strip perforations left & right */}
      <rect x="11.2" y="14.5" width="2.5" height="3.2" rx="0.8" fill="#FFFFFF" fillOpacity="0.55" />
      <rect x="11.2" y="20.4" width="2.5" height="3.2" rx="0.8" fill="#FFFFFF" fillOpacity="0.55" />
      <rect x="11.2" y="26.3" width="2.5" height="3.2" rx="0.8" fill="#FFFFFF" fillOpacity="0.55" />

      <rect x="34.3" y="14.5" width="2.5" height="3.2" rx="0.8" fill="#FFFFFF" fillOpacity="0.55" />
      <rect x="34.3" y="20.4" width="2.5" height="3.2" rx="0.8" fill="#FFFFFF" fillOpacity="0.55" />
      <rect x="34.3" y="26.3" width="2.5" height="3.2" rx="0.8" fill="#FFFFFF" fillOpacity="0.55" />

      {/* Central Play Triangle */}
      <path
        d="M21 17.6C21 16.7 22 16.15 22.8 16.6L30.8 21.15C31.55 21.58 31.55 22.66 30.8 23.09L22.8 27.64C22 28.09 21 27.54 21 26.64V17.6Z"
        fill={`url(#${uid}-play)`}
      />

      {/* Crisp GIF progress indicator dots */}
      <circle cx="19.5" cy="32.2" r="1.5" fill="#FDE047" />
      <circle cx="24" cy="32.2" r="1.5" fill="#38BDF8" />
      <circle cx="28.5" cy="32.2" r="1.5" fill="#F472B6" fillOpacity="0.8" />
    </svg>
  );
}

/**
 * Custom colorful modern gradient SVG icon for Favicon & App Icon Generator.
 */
export function FaviconGeneratorIcon({ className = 'h-6 w-6' }: IconProps) {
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
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="50%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#A855F7" />
        </linearGradient>
        <linearGradient id={`${uid}-badge`} x1="11" y1="20" x2="29" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
      </defs>

      {/* Rounded vibrant tile */}
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />

      {/* Browser window body */}
      <rect x="8" y="9" width="32" height="24" rx="4.5" fill="#0F172A" fillOpacity="0.86" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="1.2" />

      {/* Browser tab header bar */}
      <path d="M8 13.5C8 11.01 10.01 9 12.5 9H35.5C37.99 9 40 11.01 40 13.5V16.5H8V13.5Z" fill="#FFFFFF" fillOpacity="0.16" />

      {/* Tab Favicon mini emblem + tab title pill */}
      <rect x="11.5" y="11" width="3.8" height="3.8" rx="1.1" fill="#38BDF8" />
      <rect x="17" y="12.1" width="9.5" height="1.6" rx="0.8" fill="#FFFFFF" fillOpacity="0.82" />
      <circle cx="35.6" cy="12.9" r="1.2" fill="#F472B6" />
      <circle cx="31.8" cy="12.9" r="1.2" fill="#FDE047" />

      {/* Large app icon preview + smaller size stack */}
      <rect x="11.5" y="20" width="10.5" height="10.5" rx="3" fill={`url(#${uid}-badge)`} />
      <path
        d="M16.75 22.3L17.65 24.35L19.85 25.25L17.65 26.15L16.75 28.2L15.85 26.15L13.65 25.25L15.85 24.35L16.75 22.3Z"
        fill="#FFFFFF"
      />

      {/* Secondary sizes row (PWA/ICO icons) */}
      <rect x="25.5" y="20" width="6.5" height="6.5" rx="1.8" fill="#34D399" />
      <rect x="34" y="20" width="3.2" height="3.2" rx="0.9" fill="#FDE047" />
      <rect x="34" y="24.5" width="3.2" height="3.2" rx="0.9" fill="#F472B6" />
      <rect x="25.5" y="28.3" width="11.7" height="2" rx="1" fill="#FFFFFF" fillOpacity="0.55" />

      {/* Bottom floating multi-size export bar */}
      <rect x="12" y="36" width="24" height="5" rx="2.5" fill="#FFFFFF" fillOpacity="0.92" />
      <rect x="16" y="37.7" width="5" height="1.6" rx="0.8" fill="#6366F1" />
      <rect x="22.5" y="37.7" width="4" height="1.6" rx="0.8" fill="#EC4899" />
      <rect x="28" y="37.7" width="4" height="1.6" rx="0.8" fill="#0EA5E9" />
    </svg>
  );
}
