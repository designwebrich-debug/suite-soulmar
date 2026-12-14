'use client';

import React from 'react';

export function VasijaProgressRing({
  percentage,
  color,
  trackClass = 'stroke-black/[0.07] dark:stroke-white/[0.12]',
  textClass = 'text-[#131314] dark:text-white',
  size = 52,
  ariaLabel,
}: {
  percentage: number;
  color: string;
  trackClass?: string;
  textClass?: string;
  size?: number;
  ariaLabel?: string;
}) {
  const strokeWidth = 4.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percentage));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0 select-none"
      style={{ width: size, height: size }}
      aria-label={ariaLabel || `${percentage}%`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className={trackClass}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <span className={`absolute text-xs font-bold font-title tabular-nums ${textClass}`}>
        {percentage}%
      </span>
    </div>
  );
}
