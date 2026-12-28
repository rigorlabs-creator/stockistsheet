import React from 'react';

interface BrandMarkProps {
  size?: number;
  showWordmark?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ size = 32, showWordmark = true }) => (
  <span className="inline-flex items-center gap-2.5 select-none">
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      fill="none"
      role="img"
      aria-label="StockistSheet Logo Mark"
      className="shrink-0"
    >
      <path
        d="M5 3.5C5 2.67157 5.67157 2 6.5 2H20.5L27 8.5V28.5C27 29.3284 26.3284 30 25.5 30H6.5C5.67157 30 5 29.3284 5 28.5V3.5Z"
        fill="#2B2520"
      />
      <path d="M20.5 2L27 8.5H22C21.1716 8.5 20.5 7.82843 20.5 7V2Z" fill="#3D5245" />
      <rect x="8.5" y="7.5" width="7.5" height="9" rx="1" fill="#FAF8F4" />
      <rect x="18" y="11" width="5.5" height="5.5" rx="0.75" fill="#9A6B2F" />
      <line
        x1="8.5"
        y1="20.5"
        x2="23.5"
        y2="20.5"
        stroke="#FAF8F4"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <line
        x1="8.5"
        y1="24.5"
        x2="18.5"
        y2="24.5"
        stroke="#C7BDB0"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="22.5" cy="24.5" r="1.25" fill="#9A6B2F" />
    </svg>
    {showWordmark && (
      <span className="font-serif-editorial text-[20px] leading-none tracking-[-0.02em] text-[#1E1B18]">
        <strong className="font-semibold">Stockist</strong>
        <em className="font-medium italic text-[#3D5245] tracking-[-0.01em]">Sheet</em>
      </span>
    )}
  </span>
);
