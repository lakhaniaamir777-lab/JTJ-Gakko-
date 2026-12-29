import { useState } from 'react';
import { getInitials } from '../lib/format';

interface AvatarProps {
  name: string;
  photoUrl?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  highlight?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'w-8 h-8 text-[11px] rounded-full',
  md: 'w-10 h-10 text-xs rounded-full',
  lg: 'w-12 h-12 text-sm rounded-full',
  xl: 'w-16 h-16 text-lg rounded-full',
};

const TONES = [
  'bg-[#24344D] text-[#F7F3EA]',
  'bg-[#7A8972] text-white',
  'bg-[#EFE9DC] text-[#24344D] border border-[#E2DACB]',
  'bg-[#FBF0F2] text-[#A6353B] border border-[#E9B9C2]',
  'bg-[#292A28] text-[#F7F3EA]',
];

function getToneClass(name: string, highlight?: boolean): string {
  if (highlight) return 'bg-[#C83D35] text-[#F7F3EA]';
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return TONES[Math.abs(hash) % TONES.length];
}

export function Avatar({ name, photoUrl, size = 'md', highlight = false }: AvatarProps) {
  const [failed, setFailed] = useState(false);

  if (photoUrl && !failed) {
    return (
      <img
        src={photoUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${SIZE_CLASSES[size]} object-cover shrink-0 border border-[#E2DACB]`}
      />
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} ${getToneClass(name, highlight)} flex items-center justify-center font-serif font-semibold tracking-tight shrink-0 select-none`}
      aria-label={name}
    >
      {getInitials(name)}
    </div>
  );
}
