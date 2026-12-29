import { JapaneseStamp } from '../lib/achievementStamps';

export function JapaneseStampBadge({
  stamp,
  compact = false,
}: {
  stamp: JapaneseStamp;
  compact?: boolean;
}) {
  const tone = stamp.earned
    ? stamp.category === 'official'
      ? 'border-[#C83D35] text-[#C83D35] bg-[#F9EBEA]/75'
      : stamp.category === 'community'
        ? 'border-[#24344D] text-[#24344D] bg-[#E9EDF3]/75'
        : 'border-[#7A8972] text-[#24344D] bg-[#EEF1EC]/85'
    : 'border-[#E2DACB] text-[#828078] bg-[#FAF7F2] opacity-75';

  const hankoRing = stamp.earned
    ? stamp.category === 'official'
      ? 'border-[#C83D35] text-[#C83D35] bg-white'
      : stamp.category === 'community'
        ? 'border-[#24344D] text-[#24344D] bg-white'
        : 'border-[#7A8972] text-[#7A8972] bg-white'
    : 'border-[#CFC6B4] border-dashed text-[#B3A892] bg-transparent';

  return (
    <div
      className={`rounded-xl border transition-colors ${tone} ${
        compact ? 'p-3 flex items-center gap-3' : 'p-4 flex flex-col justify-between gap-3'
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <span
          className={`inline-flex items-center justify-center rounded-full border-2 font-serif font-bold select-none shrink-0 ${hankoRing} ${
            compact ? 'w-10 h-10 text-base' : 'w-11 h-11 text-lg'
          }`}
          style={stamp.earned ? { transform: 'rotate(-4deg)' } : undefined}
          aria-hidden="true"
        >
          {stamp.stampChar}
        </span>
        {!compact && (
          <span
            className={`text-[10px] font-semibold uppercase tracking-[0.08em] ${
              stamp.earned ? 'text-[#7A8972]' : 'text-[#828078]'
            }`}
          >
            {stamp.earned ? 'Earned' : 'Locked'}
          </span>
        )}
      </div>

      <div className="min-w-0">
        <div className="text-[10.5px] font-serif text-[#828078] tracking-[0.08em]">
          {stamp.jpLabel}
        </div>
        <div className="font-serif text-[13.5px] font-semibold text-[#24344D] leading-snug">
          {stamp.title}
        </div>
        <div className="text-[11px] text-[#5C5B56] mt-0.5 leading-snug">{stamp.detail}</div>
      </div>
    </div>
  );
}
