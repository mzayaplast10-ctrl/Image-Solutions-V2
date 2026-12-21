import { useId } from 'react';

interface IconProps {
  className?: string;
}

/**
 * Bespoke luxury gradient SVG icon for the Color & Design division.
 */
export function ColorDesignSectionIcon({ className = 'h-6 w-6' }: IconProps) {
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
          <stop offset="50%" stopColor="#DB2777" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
        <linearGradient id={`${uid}-petal1`} x1="12" y1="8" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="55%" stopColor="#F472B6" />
          <stop offset="100%" stopColor="#A855F7" />
        </linearGradient>
        <linearGradient id={`${uid}-petal2`} x1="10" y1="32" x2="38" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="100%" stopColor="#818CF8" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />
      <rect x="4" y="4" width="40" height="40" rx="11" stroke="white" strokeOpacity="0.28" strokeWidth="1.5" />
      <circle cx="24" cy="24" r="12.5" fill="#0F0A18" fillOpacity="0.28" />
      <path
        d="M24 11.5C29.5 11.5 34 15.8 34 21.1C34 25.1 30.8 26.8 28.4 26.8C26.7 26.8 25.7 27.9 25.7 29.4C25.7 31 27.2 32.1 27.2 33.7C27.2 35.3 25.8 36.5 23.6 36.5C16.8 36.5 11.5 31.1 11.5 24C11.5 17.1 17.1 11.5 24 11.5Z"
        fill="white"
        fillOpacity="0.92"
      />
      <circle cx="18.2" cy="20.4" r="2.7" fill={`url(#${uid}-petal1)`} />
      <circle cx="24.2" cy="16.6" r="2.5" fill="#22D3EE" />
      <circle cx="29.6" cy="20.6" r="2.4" fill="#F43F5E" />
      <circle cx="17.8" cy="27.2" r="2.5" fill={`url(#${uid}-petal2)`} />
      <circle cx="22.8" cy="31.5" r="2.1" fill="#FBBF24" />
    </svg>
  );
}

/**
 * Custom colorful SVG icon for the WCAG 2.1 Color Contrast Checker tool.
 */
export function ContrastCheckerIcon({ className = 'h-6 w-6' }: IconProps) {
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
        <linearGradient id={`${uid}-ring`} x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="50%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
        <linearGradient id={`${uid}-half`} x1="24" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id={`${uid}-light`} x1="10" y1="10" x2="24" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E0F2FE" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-ring)`} />
      <circle cx="24" cy="24" r="13" fill={`url(#${uid}-light)`} stroke="white" strokeWidth="1.5" />
      <path d="M24 11A13 13 0 0 1 24 37V11Z" fill={`url(#${uid}-half)`} />
      <circle cx="18.2" cy="24" r="3" fill="#7C3AED" />
      <circle cx="29.8" cy="24" r="3" fill="#22D3EE" />
      <path d="M24 7.5V10M24 38V40.5M7.5 24H10M38 24H40.5" stroke="white" strokeOpacity="0.7" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Custom colorful SVG icon for the Image Color Picker & Eyedropper tool.
 */
export function ImageColorPickerIcon({ className = 'h-6 w-6' }: IconProps) {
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
          <stop offset="50%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#F43F5E" />
        </linearGradient>
        <linearGradient id={`${uid}-drop`} x1="10" y1="26" x2="22" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="100%" stopColor="#FDE047" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />
      <rect x="4" y="4" width="40" height="40" rx="11" stroke="white" strokeOpacity="0.28" strokeWidth="1.5" />
      {/* Mini color swatch fan */}
      <circle cx="15.5" cy="16" r="4.5" fill="#FDE047" stroke="white" strokeWidth="1.4" />
      <circle cx="21.5" cy="13.5" r="4" fill="#FB7185" stroke="white" strokeWidth="1.4" />
      {/* Eyedropper pipette */}
      <path
        d="M35.2 13.8a3.2 3.2 0 0 0-4.5 0l-3.9 3.9-2.1-2.1-2 2 2.2 2.2-9.6 9.6c-.6.6-1 1.4-1.1 2.3l-.5 3.6a1.1 1.1 0 0 0 1.2 1.2l3.6-.5c.9-.1 1.7-.5 2.3-1.1l9.6-9.6 2.2 2.2 2-2-2.1-2.1 3.9-3.9a3.2 3.2 0 0 0 0-4.5l-1.2-1.2Z"
        fill="white"
        fillOpacity="0.96"
      />
      <path
        d="M16.9 31.2l3.5 3.5c-.4.3-.9.5-1.4.6l-3 .4.4-3c.1-.5.3-1 .5-1.5Z"
        fill={`url(#${uid}-drop)`}
      />
      <path d="M22.5 23.2l4.3 4.3" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Custom colorful SVG icon for the Color Palette Generator & Library tool.
 */
export function PaletteGeneratorIcon({ className = 'h-6 w-6' }: IconProps) {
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
          <stop offset="50%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />
      <rect x="4" y="4" width="40" height="40" rx="11" stroke="white" strokeOpacity="0.26" strokeWidth="1.5" />
      {/* 4 fanned swatch cards representing a palette deck */}
      <rect x="10" y="13" width="8.5" height="23" rx="3" fill="#06B6D4" stroke="white" strokeWidth="1.4" transform="rotate(-14 14 25)" />
      <rect x="17" y="11" width="8.5" height="24" rx="3" fill="#FDE047" stroke="white" strokeWidth="1.4" transform="rotate(-4 21 24)" />
      <rect x="24" y="11.5" width="8.5" height="24" rx="3" fill="#FB7185" stroke="white" strokeWidth="1.4" transform="rotate(6 28 24)" />
      <rect x="30" y="13.5" width="8.5" height="23" rx="3" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.4" transform="rotate(16 34 25)" />
      <circle cx="33.5" cy="30.5" r="2" fill="#7C3AED" />
    </svg>
  );
}

/**
 * Custom colorful SVG icon for the CSS Gradient Generator & Library tool.
 */
export function GradientGeneratorIcon({ className = 'h-6 w-6' }: IconProps) {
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
        <linearGradient id={`${uid}-mesh`} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="48%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
        <radialGradient id={`${uid}-orb`} cx="32%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#FDE047" stopOpacity="0.92" />
          <stop offset="55%" stopColor="#FB7185" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#7C3AED" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-mesh)`} />
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-orb)`} />
      <rect x="4" y="4" width="40" height="40" rx="11" stroke="white" strokeOpacity="0.3" strokeWidth="1.5" />
      {/* Gradient stop track & pins */}
      <line x1="12" y1="24" x2="36" y2="24" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.92" />
      <circle cx="13" cy="24" r="4" fill="#FDE047" stroke="white" strokeWidth="2" />
      <circle cx="24" cy="24" r="4" fill="#EC4899" stroke="white" strokeWidth="2" />
      <circle cx="35" cy="24" r="4" fill="#22D3EE" stroke="white" strokeWidth="2" />
    </svg>
  );
}

/**
 * Custom colorful SVG icon for the Interactive Color Wheel & Meanings tool.
 */
export function ColorWheelIcon({ className = 'h-6 w-6' }: IconProps) {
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
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="52%" stopColor="#4C1D95" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />
      <rect x="4" y="4" width="40" height="40" rx="11" stroke="white" strokeOpacity="0.22" strokeWidth="1.5" />
      {/* 6-segment chromatic wheel */}
      <path d="M24 24L24 9.5A14.5 14.5 0 0 1 36.56 16.75Z" fill="#F43F5E" />
      <path d="M24 24L36.56 16.75A14.5 14.5 0 0 1 36.56 31.25Z" fill="#F59E0B" />
      <path d="M24 24L36.56 31.25A14.5 14.5 0 0 1 24 38.5Z" fill="#10B981" />
      <path d="M24 24L24 38.5A14.5 14.5 0 0 1 11.44 31.25Z" fill="#06B6D4" />
      <path d="M24 24L11.44 31.25A14.5 14.5 0 0 1 11.44 16.75Z" fill="#6366F1" />
      <path d="M24 24L11.44 16.75A14.5 14.5 0 0 1 24 9.5Z" fill="#A855F7" />
      {/* White outer rim & harmony triangle */}
      <circle cx="24" cy="24" r="14.5" stroke="white" strokeOpacity="0.45" strokeWidth="1.2" />
      <circle cx="24" cy="24" r="5.5" fill="#FFFFFF" />
      <circle cx="24" cy="24" r="2.6" fill="#7C3AED" />
      {/* Harmony dots */}
      <circle cx="24" cy="11.2" r="2.2" fill="#FFFFFF" stroke="#F43F5E" strokeWidth="1.2" />
      <circle cx="35.1" cy="30.4" r="2.2" fill="#FFFFFF" stroke="#10B981" strokeWidth="1.2" />
      <circle cx="12.9" cy="30.4" r="2.2" fill="#FFFFFF" stroke="#6366F1" strokeWidth="1.2" />
    </svg>
  );
}

/**
 * Custom colorful SVG icon for Universal Color Converter & Shades Generator.
 */
export function ColorConverterIcon({ className = 'h-6 w-6' }: IconProps) {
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
          <stop offset="0%" stopColor="#0284C7" />
          <stop offset="50%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />
      <rect x="4" y="4" width="40" height="40" rx="11" stroke="white" strokeOpacity="0.26" strokeWidth="1.5" />
      {/* Layered shade scale bars (50 -> 950) */}
      <rect x="9.5" y="13" width="5.2" height="22" rx="2.2" fill="#EEF2FF" />
      <rect x="15.7" y="13" width="5.2" height="22" rx="2.2" fill="#A5B4FC" />
      <rect x="21.9" y="13" width="5.2" height="22" rx="2.2" fill="#6366F1" />
      <rect x="28.1" y="13" width="5.2" height="22" rx="2.2" fill="#4338CA" />
      <rect x="34.3" y="13" width="4.4" height="22" rx="2.2" fill="#1E1B4B" />
      {/* Conversion swap arrow pill */}
      <circle cx="24" cy="24" r="7" fill="white" fillOpacity="0.96" />
      <path d="M20.5 22.4H26.5M26.5 22.4L24.7 20.6M27.5 25.6H21.5M21.5 25.6L23.3 27.4" stroke="#4F46E5" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Custom colorful SVG icon for Mesh Gradient & Glassmorphism Generator.
 */
export function MeshGradientIcon({ className = 'h-6 w-6' }: IconProps) {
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
        <linearGradient id={`${uid}-base`} x1="3" y1="3" x2="45" y2="45" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#1E1B4B" />
        </linearGradient>
        <radialGradient id={`${uid}-orb1`} cx="24%" cy="26%" r="55%">
          <stop offset="0%" stopColor="#A855F7" stopOpacity="0.98" />
          <stop offset="100%" stopColor="#A855F7" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-orb2`} cx="78%" cy="30%" r="55%">
          <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#06B6D4" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-orb3`} cx="55%" cy="82%" r="58%">
          <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#F43F5E" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-base)`} />
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-orb1)`} />
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-orb2)`} />
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-orb3)`} />
      <rect x="4" y="4" width="40" height="40" rx="11" stroke="white" strokeOpacity="0.28" strokeWidth="1.5" />
      {/* Frosted glass card overlay */}
      <rect x="12" y="15" width="24" height="18" rx="5" fill="white" fillOpacity="0.22" stroke="white" strokeOpacity="0.68" strokeWidth="1.4" />
      <rect x="16" y="20" width="10" height="2.4" rx="1.2" fill="white" fillOpacity="0.9" />
      <rect x="16" y="25" width="15" height="2" rx="1" fill="white" fillOpacity="0.58" />
    </svg>
  );
}

/**
 * Custom colorful SVG icon for Color Mixer & Pantone/RAL Matcher.
 */
export function ColorMixerIcon({ className = 'h-6 w-6' }: IconProps) {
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
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />
      <rect x="4" y="4" width="40" height="40" rx="11" stroke="white" strokeOpacity="0.22" strokeWidth="1.5" />
      {/* Overlapping blending Venn circles */}
      <circle cx="19.5" cy="24" r="10.5" fill="#F43F5E" fillOpacity="0.82" />
      <circle cx="28.5" cy="24" r="10.5" fill="#06B6D4" fillOpacity="0.82" />
      <circle cx="24" cy="18.5" r="8" fill="#FACC15" fillOpacity="0.6" />
      {/* Crisp white intersection highlights */}
      <circle cx="19.5" cy="24" r="10.5" stroke="white" strokeOpacity="0.45" strokeWidth="1.2" />
      <circle cx="28.5" cy="24" r="10.5" stroke="white" strokeOpacity="0.45" strokeWidth="1.2" />
      <circle cx="24" cy="24" r="3" fill="white" />
    </svg>
  );
}

/**
 * Custom colorful SVG icon for UI Theme & Design System Palette Generator.
 */
export function UiThemeGeneratorIcon({ className = 'h-6 w-6' }: IconProps) {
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
          <stop offset="55%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />
      <rect x="4" y="4" width="40" height="40" rx="11" stroke="white" strokeOpacity="0.28" strokeWidth="1.5" />
      {/* Mini app window frame */}
      <rect x="9" y="11" width="30" height="26" rx="5" fill="white" fillOpacity="0.96" />
      <rect x="9" y="11" width="30" height="7" rx="5" fill="#1E1B4B" />
      <circle cx="14" cy="14.5" r="1.4" fill="#F43F5E" />
      <circle cx="18.2" cy="14.5" r="1.4" fill="#FBBF24" />
      <circle cx="22.4" cy="14.5" r="1.4" fill="#10B981" />
      {/* Semantic UI color blocks inside */}
      <rect x="12.5" y="21" width="11" height="12" rx="2.5" fill="#7C3AED" />
      <rect x="25.5" y="21" width="10" height="5" rx="2" fill="#06B6D4" />
      <rect x="25.5" y="28" width="4.4" height="5" rx="1.6" fill="#10B981" />
      <rect x="31.1" y="28" width="4.4" height="5" rx="1.6" fill="#F59E0B" />
    </svg>
  );
}

/**
 * Custom colorful SVG icon for Image Color Replacer & Duotone Effect.
 */
export function ColorReplacerIcon({ className = 'h-6 w-6' }: IconProps) {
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
        <linearGradient id={`${uid}-left`} x1="4" y1="6" x2="24" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1DB954" />
          <stop offset="100%" stopColor="#064E3B" />
        </linearGradient>
        <linearGradient id={`${uid}-right`} x1="24" y1="4" x2="44" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#4C1D95" />
        </linearGradient>
        <clipPath id={`${uid}-clip`}>
          <rect x="3" y="3" width="42" height="42" rx="12" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${uid}-clip)`}>
        <rect x="3" y="3" width="21" height="42" fill={`url(#${uid}-left)`} />
        <rect x="24" y="3" width="21" height="42" fill={`url(#${uid}-right)`} />
      </g>
      <rect x="4" y="4" width="40" height="40" rx="11" stroke="white" strokeOpacity="0.3" strokeWidth="1.5" />
      {/* Center split line */}
      <line x1="24" y1="7" x2="24" y2="41" stroke="white" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.92" />
      {/* Stylized photo mountain & sun split */}
      <circle cx="15.5" cy="17.5" r="3.4" fill="#FDE047" />
      <path d="M9 35L17 24.5L24 32.5V35H9Z" fill="white" fillOpacity="0.88" />
      <path d="M24 32.5L30.5 22L39 35H24V32.5Z" fill="#22D3EE" fillOpacity="0.9" />
      {/* Swap pill badge */}
      <circle cx="24" cy="24" r="5.5" fill="white" />
      <path d="M21.4 23H26.6M26.6 23L25 21.4M26.6 25H21.4M21.4 25L23 26.6" stroke="#7C3AED" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}




