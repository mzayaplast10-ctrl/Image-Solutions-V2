interface BrandLogoMarkProps {
  className?: string;
}

/**
 * Handcrafted flat geometric inline SVG mark of the running figure inside the F frame.
 * Zero 3D shading or gradients; uses currentColor for crisp white (dark mode) and black (light mode) rendering.
 */
export function BrandLogoMark({ className = 'h-[50px] w-auto shrink-0' }: BrandLogoMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 92 104"
      fill="none"
      stroke="currentColor"
      strokeWidth={4.2}
      strokeLinecap="butt"
      strokeLinejoin="miter"
      strokeMiterlimit={4}
      aria-hidden="true"
      className={className}
    >
      {/* Outer F-frame: left vertical + top horizontal */}
      <path d="M 4 99 L 4 4 L 53 4" />
      {/* Top-right frame bracket beside the head */}
      <path d="M 68 4 L 86 4 L 86 22 L 71 22" />
      {/* Inner F crossbar and descending stem */}
      <path d="M 22 45 L 22 27 L 41 27" />
      {/* Runner head, shoulder, rear swinging arm, and hand curl */}
      <path
        strokeLinecap="round"
        d="M 62 23 C 69 22 72 15 69 9 C 66 4 58 4 55 11 C 53 15 52 19 48 18 C 43 16 38 15 30 16 C 20 17 17 18 15 21 C 12 27 10 34 11 38 C 12 42 16 42 18 37"
      />
      {/* Runner front arm bent forward */}
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M 58 24 C 60 29 63 35 67 37 C 71 38 77 35 83 31 C 85 33 85 35 82 37 C 76 41 70 46 66 47 C 61 46 57 40 55 34"
      />
      {/* Torso S-curve sweeping into hip and horizontal thigh */}
      <path d="M 37 27 C 33 38 26 48 24 55 C 23 62 27 67 34 67 L 57 67" />
      {/* Front leg outer contour: chest diagonal -> bent knee -> shin -> foot */}
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M 55 34 L 41 51 C 54 54 68 58 70 63 C 72 67 65 73 56 80 C 49 85 45 89 47 94 L 49 99"
      />
      {/* Front leg inner calf */}
      <path strokeLinecap="round" d="M 51 67 C 46 74 41 80 39 85 C 38 89 42 94 48 99" />
      {/* Trailing back leg outer and inner speed lines */}
      <path d="M 25 65 L 4 99" />
      <path d="M 37 67 L 12 99" />
    </svg>
  );
}
