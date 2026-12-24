interface ToyboxLogoProps {
  compact?: boolean;
}

export function ToyboxLogo({ compact = false }: ToyboxLogoProps) {
  return (
    <svg
      viewBox="0 0 360 128"
      className={compact ? 'w-[148px] md:w-[168px] h-auto' : 'w-[280px] md:w-[320px] h-auto'}
      aria-label="TOYBOX RC RUSH"
      role="img"
    >
      <defs>
        <linearGradient id="tbGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="52%" stopColor="#facc15" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
        <linearGradient id="tbCyan" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e0f2fe" />
          <stop offset="48%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
        <linearGradient id="tbNavy" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1e3a8a" />
          <stop offset="100%" stopColor="#0b1834" />
        </linearGradient>
      </defs>

      {/* Bold tilted racing badge backing */}
      <path
        d="M 22 24 L 342 12 L 328 112 L 10 122 Z"
        fill="url(#tbNavy)"
        stroke="#facc15"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path
        d="M 30 31 L 332 21 L 320 104 L 19 113 Z"
        fill="none"
        stroke="#38bdf8"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Checkered racing accent corner */}
      <g transform="translate(278, 22) rotate(-3)">
        <rect x="0" y="0" width="12" height="10" fill="#ffffff" />
        <rect x="12" y="0" width="12" height="10" fill="#0f172a" />
        <rect x="24" y="0" width="12" height="10" fill="#ffffff" />
        <rect x="0" y="10" width="12" height="10" fill="#0f172a" />
        <rect x="12" y="10" width="12" height="10" fill="#ffffff" />
        <rect x="24" y="10" width="12" height="10" fill="#0f172a" />
      </g>

      {/* Lightning icon accent */}
      <polygon
        points="42,26 28,50 40,50 32,70 54,43 42,43"
        fill="#facc15"
        stroke="#0b1834"
        strokeWidth="2"
      />

      {/* TOYBOX top display wordmark */}
      <text
        x="182"
        y="61"
        textAnchor="middle"
        fontFamily="'Chakra Petch', sans-serif"
        fontWeight="700"
        fontStyle="italic"
        fontSize="44"
        letterSpacing="2"
        fill="url(#tbCyan)"
        stroke="#0b1834"
        strokeWidth="7"
        paintOrder="stroke"
      >
        TOYBOX
      </text>

      {/* RC RUSH bottom championship wordmark */}
      <text
        x="178"
        y="105"
        textAnchor="middle"
        fontFamily="'Chakra Petch', sans-serif"
        fontWeight="700"
        fontStyle="italic"
        fontSize="48"
        letterSpacing="2.5"
        fill="url(#tbGold)"
        stroke="#0b1834"
        strokeWidth="8"
        paintOrder="stroke"
      >
        RC RUSH
      </text>
    </svg>
  );
}
