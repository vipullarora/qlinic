/**
 * Fixed full-page decorative background for Qlinic.
 * Combines two slow-floating blurred corner blobs (teal and indigo)
 * with stroke-only SVG line art (cross, clock, two notched tickets, and queue curve).
 */
export default function Background() {
  return (
    <div className="bg-fixed" aria-hidden="true">
      <span className="bg-blob bg-blob--teal" />
      <span className="bg-blob bg-blob--indigo" />

      <svg
        className="bg-svg"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Large medical cross outline, top-left */}
        <path
          d="M115 -18 H225 A20 20 0 0 1 245 2 V112 H355 A20 20 0 0 1 375 132 V242 A20 20 0 0 1 355 262 H245 V372 A20 20 0 0 1 225 392 H115 A20 20 0 0 1 95 372 V262 H-15 A20 20 0 0 1 -35 242 V132 A20 20 0 0 1 -15 112 H95 V2 A20 20 0 0 1 115 -18 Z"
          stroke="#0d9488"
          strokeOpacity="0.12"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Dotted flowing curve with 5 dots (last larger) */}
        <path
          d="M40 500 C320 410 560 580 860 475 C1060 405 1230 465 1390 425"
          stroke="#0d9488"
          strokeOpacity="0.12"
          strokeWidth="2"
          strokeDasharray="5 11"
          strokeLinecap="round"
        />
        <circle cx="195" cy="466" r="4.5" stroke="#0d9488" strokeOpacity="0.12" strokeWidth="2" />
        <circle cx="435" cy="496" r="5" stroke="#4f46e5" strokeOpacity="0.12" strokeWidth="2" />
        <circle cx="685" cy="518" r="5.5" stroke="#0d9488" strokeOpacity="0.12" strokeWidth="2" />
        <circle cx="945" cy="452" r="6.5" stroke="#4f46e5" strokeOpacity="0.12" strokeWidth="2" />
        <circle cx="1190" cy="445" r="10.5" stroke="#0d9488" strokeOpacity="0.12" strokeWidth="2.5" />

        {/* Two notched ticket shapes */}
        <g transform="translate(1070 195) rotate(-10)">
          <path
            d="M0 14 A14 14 0 0 1 14 0 H150 A14 14 0 0 1 164 14 V26 A10 10 0 0 0 164 46 V58 A14 14 0 0 1 150 72 H14 A14 14 0 0 1 0 58 V46 A10 10 0 0 0 0 26 Z"
            stroke="#4f46e5"
            strokeOpacity="0.12"
            strokeWidth="2"
          />
          <line
            x1="48"
            y1="8"
            x2="48"
            y2="64"
            stroke="#4f46e5"
            strokeOpacity="0.12"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
        </g>

        <g transform="translate(1165 295) rotate(8)">
          <path
            d="M0 14 A14 14 0 0 1 14 0 H156 A14 14 0 0 1 170 14 V28 A10 10 0 0 0 170 48 V62 A14 14 0 0 1 156 76 H14 A14 14 0 0 1 0 62 V48 A10 10 0 0 0 0 28 Z"
            stroke="#0d9488"
            strokeOpacity="0.12"
            strokeWidth="2"
          />
          <line
            x1="50"
            y1="8"
            x2="50"
            y2="68"
            stroke="#0d9488"
            strokeOpacity="0.12"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
        </g>

        {/* Clock face outline with hands, bottom-right */}
        <g
          stroke="#4f46e5"
          strokeOpacity="0.12"
          strokeWidth="2.5"
          strokeLinecap="round"
        >
          <circle cx="1275" cy="740" r="185" />
          <circle cx="1275" cy="740" r="7" />
          <line x1="1275" y1="740" x2="1208" y2="662" strokeWidth="3.2" />
          <line x1="1275" y1="740" x2="1362" y2="632" strokeWidth="2.4" />
        </g>
      </svg>
    </div>
  );
}
