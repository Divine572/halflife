import { useId } from "react";

/** Halflife mark: a Kaplan-Meier step curve falling through its half-life line. */
export function HalflifeMark({ size = 28 }: { size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id={`${id}-s`} x1="5" y1="7" x2="27" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f2f4f5" />
          <stop offset="1" stopColor="#19d3a2" />
        </linearGradient>
      </defs>
      <rect x="0.5" y="0.5" width="31" height="31" rx="8" fill="#101317" stroke="rgb(255 255 255 / 0.12)" />
      {/* half-life reference line */}
      <line x1="5.5" y1="16" x2="26.5" y2="16" stroke="rgb(255 255 255 / 0.18)" strokeWidth="1" strokeDasharray="1.5 2" />
      {/* survival steps */}
      <path
        d="M7 8.5 H12.5 V16 H19 V23.5 H25"
        fill="none"
        stroke={`url(#${id}-s)`}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="15.75" cy="16" r="2.4" fill="#19d3a2" />
    </svg>
  );
}

export function Wordmark({ size = 28 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2.5">
      <HalflifeMark size={size} />
      <span className="text-[17px] font-semibold tracking-[-0.03em] text-ink">halflife</span>
    </span>
  );
}

/** Official Solana logomark (brand gradient). */
export function SolanaMark({ size = 14 }: { size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={(size * 311.7) / 397.7} viewBox="0 0 397.7 311.7" role="img" aria-label="Solana">
      <defs>
        <linearGradient id={id} x1="360.9" y1="-37.5" x2="141.2" y2="383.3" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#00ffa3" />
          <stop offset="1" stopColor="#dc1fff" />
        </linearGradient>
      </defs>
      <path fill={`url(#${id})`} d="M64.6 237.9c2.4-2.4 5.7-3.8 9.2-3.8h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1l62.7-62.7z" />
      <path fill={`url(#${id})`} d="M64.6 3.8C67.1 1.4 70.4 0 73.8 0h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1L64.6 3.8z" />
      <path fill={`url(#${id})`} d="M333.1 120.1c-2.4-2.4-5.7-3.8-9.2-3.8H6.5c-5.8 0-8.7 7-4.6 11.1l62.7 62.7c2.4 2.4 5.7 3.8 9.2 3.8h317.4c5.8 0 8.7-7 4.6-11.1l-62.7-62.7z" />
    </svg>
  );
}
