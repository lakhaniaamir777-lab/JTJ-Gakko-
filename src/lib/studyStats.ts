import { JapaneseProgressDoc, StudyLogEntry } from '../types';

export interface WeeklyBar {
  /** Exact weekday label: Sun, Mon, Tue, Wed, Thu, Fri, Sat */
  dayLabel: string;
  /** Local calendar date key YYYY-MM-DD */
  dateStr: string;
  /** Human-readable local date (e.g. "Dec 27") */
  shortDate: string;
  /** Total study minutes logged on this local calendar day */
  minutes: number;
  /** Number of individual study log entries counted for this day */
  sessionCount: number;
  /** True if this bar represents the member's local today */
  isToday: boolean;
}

export interface StudyStatsResult {
  totalStudyDays: number;
  totalMinutes: number;
  streak: number;
  /** Strictly ordered Sunday (index 0) → Saturday (index 6) for the member's local week */
  weekly: WeeklyBar[];
  /** Sum of daily minutes across the current Sun–Sat week */
  weeklyTotalMinutes: number;
  /** Local YYYY-MM-DD of Sunday (start of displayed week) */
  weekStartDate: string;
  /** Local YYYY-MM-DD of Saturday (end of displayed week) */
  weekEndDate: string;
  /** Formatted local date range label (handles month & year transitions clearly) */
  weekRangeLabel: string;
}

export interface LearningMilestone {
  id: string;
  jpLabel: string;
  title: string;
  detail: string;
  achieved: boolean;
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Formats a Date into YYYY-MM-DD strictly using local calendar fields (no UTC drift). */
export function toLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Parses a YYYY-MM-DD string safely into a local midnight Date (never UTC midnight). */
export function parseLocalDateString(dateStr: string): Date | null {
  const trimmed = dateStr.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (
    Number.isNaN(d.getTime()) ||
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

/** Normalizes any stored study log date into a valid local YYYY-MM-DD string. */
export function normalizeLogDateToLocal(rawDate: string): string | null {
  if (typeof rawDate !== 'string') return null;
  const trimmed = rawDate.trim();
  if (!trimmed) return null;

  // Preferred format: YYYY-MM-DD (already a calendar date entered by the member)
  const parsedCalendar = parseLocalDateString(trimmed);
  if (parsedCalendar) {
    return toLocalDateString(parsedCalendar);
  }

  // Fallback for full ISO timestamps stored with timezone info — convert into local calendar date
  const parsedInstant = new Date(trimmed);
  if (Number.isNaN(parsedInstant.getTime())) return null;
  return toLocalDateString(parsedInstant);
}

/** Returns local Sunday 00:00:00.000 of the week containing `referenceDate`. */
export function getLocalWeekStartSunday(referenceDate: Date = new Date()): Date {
  const d = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    0,
    0,
    0,
    0,
  );
  // JavaScript getDay(): Sunday = 0, Monday = 1, ..., Saturday = 6
  d.setDate(d.getDate() - d.getDay());
  return d;
}

function formatWeekRange(startSunday: Date, endSaturday: Date): string {
  const sameYear = startSunday.getFullYear() === endSaturday.getFullYear();
  const startLabel = startSunday.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
  const endLabel = endSaturday.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return `${startLabel} – ${endLabel}`;
}

/** Deduplicates study logs by ID and sanitizes durations/dates before aggregation. */
function sanitizeUniqueLogs(logs: StudyLogEntry[]): Array<{
  id: string;
  dateStr: string;
  minutes: number;
}> {
  const seenIds = new Set<string>();
  const cleaned: Array<{ id: string; dateStr: string; minutes: number }> = [];

  for (const log of logs) {
    if (!log) continue;
    const dedupeKey = log.id && log.id.trim() ? log.id.trim() : `${log.uid}|${log.date}|${log.createdAt}|${log.duration}|${log.completedActivity}`;
    if (seenIds.has(dedupeKey)) continue;
    seenIds.add(dedupeKey);

    const dateStr = normalizeLogDateToLocal(log.date);
    if (!dateStr) continue;

    const rawDuration = Number(log.duration);
    const minutes = Number.isFinite(rawDuration) && rawDuration > 0 ? Math.round(rawDuration) : 0;

    cleaned.push({ id: dedupeKey, dateStr, minutes });
  }
  return cleaned;
}

/**
 * Computes member study totals, streak, and the Sun → Sat weekly activity chart
 * strictly in the member's local timezone (handling month/year rollovers and avoiding UTC shifts).
 */
export function computeStudyStats(
  logs: StudyLogEntry[],
  referenceDate: Date = new Date(),
): StudyStatsResult {
  const cleanedLogs = sanitizeUniqueLogs(logs);

  const minutesByDate = new Map<string, number>();
  const countByDate = new Map<string, number>();
  let totalMinutes = 0;

  for (const entry of cleanedLogs) {
    totalMinutes += entry.minutes;
    minutesByDate.set(entry.dateStr, (minutesByDate.get(entry.dateStr) ?? 0) + entry.minutes);
    countByDate.set(entry.dateStr, (countByDate.get(entry.dateStr) ?? 0) + 1);
  }

  const uniqueDates = Array.from(minutesByDate.keys()).sort().reverse();
  const totalStudyDays = uniqueDates.length;

  const localToday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    0,
    0,
    0,
    0,
  );
  const todayStr = toLocalDateString(localToday);

  // Calculate consecutive local study streak ending today (or yesterday if not logged today yet)
  let streak = 0;
  const cursor = new Date(localToday);
  if (!minutesByDate.has(todayStr)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (minutesByDate.has(toLocalDateString(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Always construct Sunday (0) → Saturday (6) for the current local calendar week
  const weekStart = getLocalWeekStartSunday(localToday);
  const weekly: WeeklyBar[] = [];
  let weeklyTotalMinutes = 0;

  for (let offset = 0; offset < 7; offset++) {
    const dayDate = new Date(
      weekStart.getFullYear(),
      weekStart.getMonth(),
      weekStart.getDate() + offset,
      0,
      0,
      0,
      0,
    );
    const dateStr = toLocalDateString(dayDate);
    const minutes = minutesByDate.get(dateStr) ?? 0;
    const sessionCount = countByDate.get(dateStr) ?? 0;
    weeklyTotalMinutes += minutes;

    weekly.push({
      dayLabel: WEEKDAY_LABELS[offset],
      dateStr,
      shortDate: dayDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      minutes,
      sessionCount,
      isToday: dateStr === todayStr,
    });
  }

  const weekEnd = new Date(
    weekStart.getFullYear(),
    weekStart.getMonth(),
    weekStart.getDate() + 6,
    0,
    0,
    0,
    0,
  );

  return {
    totalStudyDays,
    totalMinutes,
    streak,
    weekly,
    weeklyTotalMinutes,
    weekStartDate: toLocalDateString(weekStart),
    weekEndDate: toLocalDateString(weekEnd),
    weekRangeLabel: formatWeekRange(weekStart, weekEnd),
  };
}

export function computeMilestones(
  progress: JapaneseProgressDoc,
  logs: StudyLogEntry[],
): LearningMilestone[] {
  const { totalStudyDays, streak } = computeStudyStats(logs);
  const practiceTotal =
    progress.listeningProgress.sessionsCompleted + progress.readingProgress.sessionsCompleted;

  return [
    {
      id: 'm-hira',
      jpLabel: '平仮名',
      title: 'Hiragana Foundation',
      detail: `${progress.hiraganaProgress.learned} / ${progress.hiraganaProgress.total} characters`,
      achieved: progress.hiraganaProgress.learned >= progress.hiraganaProgress.total,
    },
    {
      id: 'm-kata',
      jpLabel: '片仮名',
      title: 'Katakana Reader',
      detail: `${progress.katakanaProgress.learned} / ${progress.katakanaProgress.total} characters`,
      achieved: progress.katakanaProgress.learned >= progress.katakanaProgress.total,
    },
    {
      id: 'm-kanji',
      jpLabel: '漢字百',
      title: 'First 100 Kanji',
      detail: `${progress.kanjiProgress.learned} kanji self-reported`,
      achieved: progress.kanjiProgress.learned >= 100,
    },
    {
      id: 'm-vocab',
      jpLabel: '語彙五百',
      title: '500 Words Collected',
      detail: `${progress.vocabularyProgress.learned} words logged`,
      achieved: progress.vocabularyProgress.learned >= 500,
    },
    {
      id: 'm-streak',
      jpLabel: '継続',
      title: '7-Day Study Rhythm',
      detail: `${streak}-day current streak · ${totalStudyDays} days total`,
      achieved: streak >= 7 || totalStudyDays >= 7,
    },
    {
      id: 'm-immersion',
      jpLabel: '聴読',
      title: '20 Listening & Reading Sessions',
      detail: `${practiceTotal} sessions completed`,
      achieved: practiceTotal >= 20,
    },
  ];
}
