import { HankoStamp } from './JapaneseMotifs';

interface BrandMarkProps {
  compact?: boolean;
  inverted?: boolean;
}

export function BrandMark({ compact = false, inverted = false }: BrandMarkProps) {
  return (
    <div className="flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <HankoStamp
        char="旅"
        size="md"
        className={
          inverted
            ? 'text-[#F7F3EA] border-[#E9B9C2] bg-[#C83D35]/70'
            : 'text-[#C83D35] border-[#C83D35] bg-[#C83D35]/[0.05]'
        }
      />
      {!compact && (
        <span
          className={`font-serif text-[16px] font-semibold tracking-tight ${
            inverted ? 'text-[#F7F3EA]' : 'text-[#24344D]'
          }`}
        >
          JTJ
        </span>
      )}
    </div>
  );
}
