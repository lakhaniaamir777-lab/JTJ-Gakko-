import React from 'react';

/** Small minimalist vermilion hanko stamp mark (kanji chosen meaningfully per context) */
export function HankoStamp({
  char,
  size = 'md',
  className = '',
}: {
  char: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizes = {
    sm: 'w-6 h-6 text-[11px] border',
    md: 'w-8 h-8 text-[14px] border-[1.5px]',
    lg: 'w-11 h-11 text-[19px] border-2',
  };
  return (
    <span
      className={`${sizes[size]} inline-flex items-center justify-center font-serif font-semibold text-[#C83D35] border-[#C83D35] rounded-[3px] select-none leading-none bg-[#C83D35]/[0.03] shrink-0 ${className}`}
      aria-hidden="true"
    >
      {char}
    </span>
  );
}

/** Delicate line-and-tint sakura blossom illustration */
export function SakuraBlossom({
  size = 20,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {[0, 72, 144, 216, 288].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 18 18)`}>
          <path
            d="M18 16.5C15 13 13 8 15.2 4.8C16.2 3.4 17.3 4.8 18 6C18.7 4.8 19.8 3.4 20.8 4.8C23 8 21 13 18 16.5Z"
            fill="#E9B9C2"
            fillOpacity="0.65"
            stroke="#C83D35"
            strokeOpacity="0.32"
            strokeWidth="0.7"
          />
        </g>
      ))}
      <circle cx="18" cy="18" r="2.1" fill="#C83D35" fillOpacity="0.55" />
    </svg>
  );
}

/** Subtle Japanese horizontal divider featuring centered sakura blossom */
export function JournalDivider({
  label,
  className = '',
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-4 ${className}`} aria-hidden="true">
      <div className="flex-1 h-px bg-[#E2DACB]" />
      {label ? (
        <span className="font-serif text-[11px] tracking-[0.18em] text-[#828078] whitespace-nowrap">
          {label}
        </span>
      ) : (
        <SakuraBlossom size={16} className="opacity-80" />
      )}
      <div className="flex-1 h-px bg-[#E2DACB]" />
    </div>
  );
}

/** Editorial section heading with restrained Japanese subtitle and English title */
export function EditorialHeading({
  jpLabel,
  title,
  action,
  className = '',
}: {
  jpLabel: string;
  title: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-end justify-between gap-4 pb-3 border-b border-[#E2DACB] ${className}`}>
      <div className="min-w-0">
        <div className="text-[11px] font-medium tracking-[0.12em] text-[#C83D35] flex items-center gap-2">
          <span className="font-serif">{jpLabel}</span>
        </div>
        <h2 className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-[#24344D] tracking-tight">
          {title}
        </h2>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
