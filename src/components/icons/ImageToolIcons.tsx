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

/**
 * Custom colorful modern gradient SVG icon for Seamless Carousel Splitter.
 */
export function CarouselSplitterIcon({ className = 'h-6 w-6' }: IconProps) {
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
          <stop offset="0%" stopColor="#EC4899" />
          <stop offset="50%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
        <linearGradient id={`${uid}-wave`} x1="8" y1="22" x2="40" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="50%" stopColor="#FB7185" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />
      {/* 3 Connected Seamless Slides */}
      <rect x="7" y="13" width="10" height="20" rx="2.2" fill="#0F172A" fillOpacity="0.82" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.2" />
      <rect x="19" y="11" width="10" height="24" rx="2.4" fill="#0F172A" fillOpacity="0.92" stroke="#FFFFFF" strokeWidth="1.4" />
      <rect x="31" y="13" width="10" height="20" rx="2.2" fill="#0F172A" fillOpacity="0.82" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.2" />
      {/* Continuous Panorama Curve Flowing Across All Slides */}
      <path
        d="M8 28C13 21 17 20 22 25C27 30 32 19 40 24"
        stroke={`url(#${uid}-wave)`}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <circle cx="24" cy="18.5" r="2.6" fill="#FDE047" />
      {/* Pagination Dots */}
      <circle cx="19.5" cy="39" r="1.4" fill="#FFFFFF" fillOpacity="0.55" />
      <circle cx="24" cy="39" r="1.8" fill="#FFFFFF" />
      <circle cx="28.5" cy="39" r="1.4" fill="#FFFFFF" fillOpacity="0.55" />
    </svg>
  );
}

/**
 * Custom colorful modern gradient SVG icon for 3D Ken Burns & Motion Photo Maker.
 */
export function KenBurnsMotionIcon({ className = 'h-6 w-6' }: IconProps) {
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
          <stop offset="48%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#F43F5E" />
        </linearGradient>
        <linearGradient id={`${uid}-play`} x1="20" y1="18" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#FDE047" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />
      {/* Outer Motion Depth Frame */}
      <rect
        x="8"
        y="9"
        width="32"
        height="30"
        rx="6"
        stroke="#FFFFFF"
        strokeOpacity="0.4"
        strokeWidth="1.3"
        strokeDasharray="3 2"
      />
      {/* Tilted Inner Cinema Frame */}
      <g transform="rotate(-5 24 24)">
        <rect x="12" y="13" width="24" height="22" rx="4.5" fill="#0F172A" fillOpacity="0.88" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="1.4" />
        {/* Zoom Corner Brackets */}
        <path d="M15.5 18.5V16.5H17.5M30.5 16.5H32.5V18.5M32.5 29.5V31.5H30.5M17.5 31.5H15.5V29.5" stroke="#38BDF8" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        {/* Play Button */}
        <path
          d="M21.5 19.6C21.5 18.8 22.35 18.3 23.05 18.7L29.1 22.3C29.75 22.7 29.75 23.65 29.1 24.05L23.05 27.65C22.35 28.05 21.5 27.55 21.5 26.75V19.6Z"
          fill={`url(#${uid}-play)`}
        />
      </g>
      {/* Sparkle Accent */}
      <path d="M38 10L38.9 12.1L41 13L38.9 13.9L38 16L37.1 13.9L35 13L37.1 12.1L38 10Z" fill="#FDE047" />
    </svg>
  );
}
