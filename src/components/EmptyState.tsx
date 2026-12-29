import React from 'react';
import { SakuraBlossom } from './JapaneseMotifs';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="paper-card rounded-xl px-6 py-12 text-center flex flex-col items-center">
      <div className="w-11 h-11 rounded-full bg-[#F7F3EA] border border-[#E2DACB] flex items-center justify-center text-[#5C5B56] mb-3">
        {icon ?? <SakuraBlossom size={20} />}
      </div>
      <h3 className="font-serif text-base font-semibold text-[#24344D]">{title}</h3>
      <p className="text-xs text-[#5C5B56] mt-1.5 max-w-sm leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-4 py-2 text-xs font-semibold text-white bg-[#24344D] rounded-lg hover:bg-[#1B283C] transition-colors cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
