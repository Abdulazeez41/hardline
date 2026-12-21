"use client";

import { clsx } from "clsx";
import { useId } from "react";

interface HardlineLogoProps {
  className?: string;
  size?: number;
}

export function HardlineLogo({ className, size = 40 }: HardlineLogoProps) {
  const uid = useId().replace(/:/g, "");
  const bgId = `hl-bg-${uid}`;
  const strokeId = `hl-stroke-${uid}`;
  const accentId = `hl-accent-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={clsx("shrink-0 drop-shadow-[0_0_16px_rgba(255,122,89,0.28)]", className)}
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2A1812" />
          <stop offset="100%" stopColor="#140C09" />
        </linearGradient>
        <linearGradient id={strokeId} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F0A47F" stopOpacity="0.85" />
          <stop offset="50%" stopColor="#FF7A59" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#E35D3D" stopOpacity="0.4" />
        </linearGradient>
        <linearGradient id={accentId} x1="12" y1="12" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF3EA" />
          <stop offset="45%" stopColor="#F0A47F" />
          <stop offset="100%" stopColor="#FF7A59" />
        </linearGradient>
      </defs>

      {/* Rounded architectural container */}
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="12"
        fill={`url(#${bgId})`}
        stroke={`url(#${strokeId})`}
        strokeWidth="1.5"
      />

      {/* Subtle inner shield bevel */}
      <path
        d="M24 7.5L37.5 12.2V23.4C37.5 31.3 31.8 37.6 24 40.5C16.2 37.6 10.5 31.3 10.5 23.4V12.2L24 7.5Z"
        stroke="#F0A47F"
        strokeOpacity="0.22"
        strokeWidth="1.25"
      />

      {/* Hardline geometric H pillars */}
      <rect x="14.5" y="13.5" width="4.5" height="21" rx="2.25" fill={`url(#${accentId})`} />
      <rect x="29" y="13.5" width="4.5" height="21" rx="2.25" fill={`url(#${accentId})`} />

      {/* Precision horizontal boundary bar ("the hard line") */}
      <rect x="11" y="22" width="26" height="4" rx="2" fill="#FF7A59" />
      <rect x="14.5" y="22.8" width="19" height="2.4" rx="1.2" fill="#FFF3EA" fillOpacity="0.92" />

      {/* Verified boundary core node */}
      <circle cx="24" cy="24" r="2.2" fill="#120C0A" stroke="#62D7A5" strokeWidth="1.4" />
    </svg>
  );
}
