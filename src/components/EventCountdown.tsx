import { useEffect, useState } from 'react';

function getRemaining(targetIso: string) {
  const diff = new Date(targetIso).getTime() - Date.now();
  if (!Number.isFinite(diff) || diff <= 0) {
    return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);
  return { expired: false, days, hours, minutes, seconds };
}

export function EventCountdown({
  dateTime,
  compact = false,
  className = '',
}: {
  dateTime: string;
  compact?: boolean;
  className?: string;
}) {
  const [rem, setRem] = useState(() => getRemaining(dateTime));

  useEffect(() => {
    setRem(getRemaining(dateTime));
    const timer = window.setInterval(() => {
      const next = getRemaining(dateTime);
      setRem(next);
      if (next.expired) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [dateTime]);

  if (rem.expired) {
    return (
      <span className={`text-[11px] font-semibold text-[#C83D35] ${className}`}>
        Starting now / Ended
      </span>
    );
  }

  const pad = (n: number) => String(n).padStart(2, '0');

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold tabular-nums text-[#C83D35] ${className}`}
      >
        {rem.days > 0 && <span>{rem.days}d</span>}
        <span>{pad(rem.hours)}h</span>
        <span>{pad(rem.minutes)}m</span>
        <span>{pad(rem.seconds)}s</span>
      </span>
    );
  }

  const units = [
    { label: 'Days', value: String(rem.days) },
    { label: 'Hours', value: pad(rem.hours) },
    { label: 'Min', value: pad(rem.minutes) },
    { label: 'Sec', value: pad(rem.seconds) },
  ];

  return (
    <div className={`grid grid-cols-4 gap-1.5 sm:gap-2 ${className}`} aria-label="Countdown to event">
      {units.map((u) => (
        <div
          key={u.label}
          className="rounded-lg bg-[#F7F3EA] border border-[#E2DACB] px-1.5 sm:px-2.5 py-2 text-center min-w-0"
        >
          <div className="font-mono text-sm sm:text-lg font-bold tabular-nums text-[#24344D] leading-none">
            {u.value}
          </div>
          <div className="text-[9.5px] sm:text-[10px] uppercase tracking-[0.06em] sm:tracking-[0.08em] text-[#828078] mt-1">
            {u.label}
          </div>
        </div>
      ))}
    </div>
  );
}
