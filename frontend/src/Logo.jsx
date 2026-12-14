import { useId } from "react";

/**
 * Qlinic inline SVG brand mark (48-unit viewBox).
 * Rounded square with teal-to-blue gradient (#0d9488 -> #2563eb),
 * white medical plus sign, and three small white dots forming a queue flow motif.
 */
export default function Logo({ size = 40 }) {
  const gradId = useId().replace(/:/g, "");

  return (
    <svg
      className="qlinic-logo-mark"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={`qlinic-logo-${gradId}`}
          x1="4"
          y1="4"
          x2="44"
          y2="44"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0d9488" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>
      </defs>

      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="12"
        fill={`url(#qlinic-logo-${gradId})`}
      />

      {/* White medical plus sign */}
      <rect x="21" y="9" width="6" height="16" rx="2.2" fill="#ffffff" />
      <rect x="16" y="14" width="16" height="6" rx="2.2" fill="#ffffff" />

      {/* Three small white dots as a flow motif */}
      <circle cx="15" cy="35" r="2.1" fill="#ffffff" fillOpacity="0.65" />
      <circle cx="24" cy="35" r="2.5" fill="#ffffff" fillOpacity="0.85" />
      <circle cx="33" cy="35" r="3" fill="#ffffff" />
    </svg>
  );
}
