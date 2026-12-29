import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { HERO_FUJI_IMAGE } from '../lib/mediaAssets';
import { formatDateShort, formatEventDateTime, formatMonthDay, formatRelativeDate, isFutureDate } from '../lib/format';
import { computeStudyStats } from '../lib/studyStats';
import { computeMemberStamps } from '../lib/achievementStamps';
import { getDailyJapanPhoto } from '../lib/dailyJapanPhotos';
import { AchievementType } from '../types';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { Avatar } from '../components/Avatar';
import { EventCountdown } from '../components/EventCountdown';
import {
  EditorialHeading,
  HankoStamp,
  JournalDivider,
  SakuraBlossom,
} from '../components/JapaneseMotifs';
import { getUploadedFile, triggerBlobDownload } from '../lib/fileStore';
import { createEmptyJapaneseProgress } from '../lib/firestoreService';

export function DashboardPage() {
  const {
    currentUser,
    japaneseProgress,
    studyLogs,
    events,
    myRegisteredEventIds,
    resources,
    announcements,
    directory,
    achievements,
    incrementResourceDownload,
    pushToast,
  } = useHub();

  const progress =
    japaneseProgress ??
    (currentUser
      ? createEmptyJapaneseProgress(
          currentUser.uid,
          currentUser.japaneseLevel,
          currentUser.jlptTarget,
        )
      : null);

  const stats = useMemo(() => computeStudyStats(studyLogs), [studyLogs]);
  const dailyPhoto = useMemo(() => getDailyJapanPhoto(), []);

  const upcomingEvents = useMemo(
    () =>
      events
        .filter((ev) => isFutureDate(ev.dateTime))
        .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime()),
    [events],
  );

  const nextEvent = upcomingEvents[0] ?? null;
  const secondaryEvents = upcomingEvents.slice(1, 3);

  const latestAnnouncements = useMemo(
    () =>
      [...announcements]
        .sort((a, b) => {
          if (a.isPriority !== b.isPriority) return a.isPriority ? -1 : 1;
          return b.publishedAt.localeCompare(a.publishedAt);
        })
        .slice(0, 4),
    [announcements],
  );

  const recentResources = useMemo(
    () =>
      [...resources]
        .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
        .slice(0, 4),
    [resources],
  );

  /** Strictly real approved members — scholars first, then real community members. Zero fake profiles. */
  const spotlightMembers = useMemo(() => {
    const scholars = directory.filter((m) => m.isScholar);
    const others = directory.filter((m) => !m.isScholar);
    return [...scholars, ...others].slice(0, 3);
  }, [directory]);

  const recentAchievements = useMemo(() => achievements.slice(0, 4), [achievements]);

  const earnedStampCount = useMemo(() => {
    if (!currentUser || !progress) return 0;
    return computeMemberStamps({
      user: currentUser,
      progress,
      studyLogs,
      registeredEventCount: myRegisteredEventIds.length,
      officialAchievements: achievements,
    }).filter((s) => s.earned).length;
  }, [currentUser, progress, studyLogs, myRegisteredEventIds.length, achievements]);

  if (!currentUser || !progress) return null;

  const firstName = currentUser.name.split(' ')[0];
  const hiraPct = Math.round(
    (progress.hiraganaProgress.learned / Math.max(1, progress.hiraganaProgress.total)) * 100,
  );
  const kataPct = Math.round(
    (progress.katakanaProgress.learned / Math.max(1, progress.katakanaProgress.total)) * 100,
  );
  const kanjiPct = Math.min(
    100,
    Math.round((progress.kanjiProgress.learned / Math.max(1, progress.kanjiProgress.goal)) * 100),
  );
  const vocabPct = Math.min(
    100,
    Math.round(
      (progress.vocabularyProgress.learned / Math.max(1, progress.vocabularyProgress.target)) * 100,
    ),
  );

  const hasAnyProgress =
    progress.hiraganaProgress.learned > 0 ||
    progress.katakanaProgress.learned > 0 ||
    progress.kanjiProgress.learned > 0 ||
    progress.vocabularyProgress.learned > 0 ||
    progress.grammarProgress.completed > 0 ||
    studyLogs.length > 0;

  const handleDownload = async (resId: string) => {
    const res = resources.find((r) => r.id === resId);
    if (!res) return;
    if (res.kind === 'link' && res.externalUrl) {
      await incrementResourceDownload(res.id);
      window.open(res.externalUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    try {
      if (res.fileKey) {
        const blob = await getUploadedFile(res.fileKey);
        if (blob) {
          triggerBlobDownload(blob, res.fileName || 'resource');
          await incrementResourceDownload(res.id);
          pushToast('Download started', res.fileName, 'success');
          return;
        }
      }
      const content = res.sampleContent || `${res.title}\n\n${res.description}`;
      triggerBlobDownload(
        new Blob([content], { type: res.mimeType || 'text/plain' }),
        res.fileName || `${res.id}.txt`,
      );
      await incrementResourceDownload(res.id);
      pushToast('Download started', res.fileName || res.title, 'success');
    } catch {
      pushToast('Download unavailable', undefined, 'error');
    }
  };

  return (
    <div className="space-y-12">
      {/* 1. Welcome Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-[#E2DACB] bg-[#24344D]">
        <ImageWithFallback
          src={HERO_FUJI_IMAGE}
          alt="Mount Fuji over Lake Kawaguchiko in calm morning mist"
          loading="eager"
          className="absolute inset-0 w-full h-full object-cover"
          fallbackLabel="JTJ — Journey to Japan"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#24344D]/90 via-[#24344D]/62 to-[#24344D]/24"
          aria-hidden="true"
        />
        <div className="relative z-10 px-6 py-10 sm:px-10 sm:py-13 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs font-serif tracking-[0.2em] text-[#E9B9C2]">
              <span>ようこそ</span>
              <span aria-hidden="true">·</span>
              <span>Welcome</span>
            </div>
            <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-semibold text-[#F7F3EA] leading-[1.2]">
              Good to see you, {firstName}.
            </h1>
            <p className="mt-3 text-[15px] text-[#F7F3EA]/88 leading-relaxed">
              Learn Together. Grow Together. Reach Japan Together. Every milestone shown here comes
              directly from your personal JTJ account and our approved community.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to="/japanese-journey?tab=sensei"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-[#C83D35] text-white rounded-lg hover:bg-[#AA3029] transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Practice with JTJ Sensei</span>
              </Link>
              <Link
                to="/japanese-journey"
                className="px-5 py-2.5 text-xs font-semibold bg-[#F7F3EA] text-[#24344D] rounded-lg hover:bg-white transition-colors whitespace-nowrap"
              >
                Open Japanese Journey
              </Link>
            </div>
          </div>

          <div className="hidden lg:flex items-end gap-6 text-[#F7F3EA]">
            <div className="text-right">
              <div className="font-serif text-2xl font-semibold tabular-nums">{stats.streak}</div>
              <div className="text-[11px] text-[#F7F3EA]/75">day streak</div>
            </div>
            <div className="h-9 w-px bg-[#F7F3EA]/25" aria-hidden="true" />
            <div className="text-right">
              <div className="font-serif text-2xl font-semibold tabular-nums">
                {earnedStampCount}
              </div>
              <div className="text-[11px] text-[#F7F3EA]/75">stamps earned</div>
            </div>
            <div className="h-9 w-px bg-[#F7F3EA]/25" aria-hidden="true" />
            <div className="text-right">
              <div className="font-serif text-2xl font-semibold tabular-nums">
                JLPT {progress.targetJLPTLevel}
              </div>
              <div className="text-[11px] text-[#F7F3EA]/75">target level</div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Personal Japanese Learning Summary */}
      <section>
        <EditorialHeading
          jpLabel="日本語の旅 — My Japanese Journey"
          title="Personal Learning Summary"
          action={
            <Link
              to="/japanese-journey"
              className="text-xs font-semibold text-[#24344D] hover:text-[#C83D35] transition-colors inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>{hasAnyProgress ? 'Open tracker' : 'Start tracking'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        />

        <div className="mt-6 grid lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-8 paper-card rounded-xl p-6 sm:p-7 flex flex-col justify-between">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6">
              <p className="text-xs text-[#5C5B56]">
                Current level:{' '}
                <span className="font-semibold text-[#24344D]">{progress.currentJLPTLevel}</span>
                <span aria-hidden="true"> · </span>
                Target:{' '}
                <span className="font-semibold text-[#C83D35]">
                  JLPT {progress.targetJLPTLevel}
                </span>
              </p>
              <span className="font-mono text-xs tabular-nums text-[#7A8972]">
                {stats.totalStudyDays} study days logged
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-5">
              <div>
                <div className="flex items-baseline justify-between text-xs mb-1.5">
                  <span className="font-semibold text-[#24344D]">
                    Hiragana <span className="font-serif font-normal text-[#828078]">ひらがな</span>
                  </span>
                  <span className="font-mono tabular-nums text-[#5C5B56]">
                    {progress.hiraganaProgress.learned}/{progress.hiraganaProgress.total} ({hiraPct}%)
                  </span>
                </div>
                <div className="h-2 bg-[#EFE9DC] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#24344D] rounded-full progress-fill"
                    style={{ width: `${hiraPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between text-xs mb-1.5">
                  <span className="font-semibold text-[#24344D]">
                    Katakana <span className="font-serif font-normal text-[#828078]">カタカナ</span>
                  </span>
                  <span className="font-mono tabular-nums text-[#5C5B56]">
                    {progress.katakanaProgress.learned}/{progress.katakanaProgress.total} ({kataPct}%)
                  </span>
                </div>
                <div className="h-2 bg-[#EFE9DC] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#7A8972] rounded-full progress-fill"
                    style={{ width: `${kataPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between text-xs mb-1.5">
                  <span className="font-semibold text-[#24344D]">
                    Kanji <span className="font-serif font-normal text-[#828078]">漢字</span>
                  </span>
                  <span className="font-mono tabular-nums text-[#5C5B56]">
                    {progress.kanjiProgress.learned}/{progress.kanjiProgress.goal}
                  </span>
                </div>
                <div className="h-2 bg-[#EFE9DC] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#C83D35] rounded-full progress-fill"
                    style={{ width: `${kanjiPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between text-xs mb-1.5">
                  <span className="font-semibold text-[#24344D]">
                    Vocabulary <span className="font-serif font-normal text-[#828078]">語彙</span>
                  </span>
                  <span className="font-mono tabular-nums text-[#5C5B56]">
                    {progress.vocabularyProgress.learned}/{progress.vocabularyProgress.target}
                  </span>
                </div>
                <div className="h-2 bg-[#EFE9DC] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#E9B9C2] rounded-full progress-fill"
                    style={{ width: `${vocabPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[#ECE5D8] text-xs text-[#5C5B56] flex flex-wrap items-center justify-between gap-2">
              {hasAnyProgress ? (
                <>
                  <span>
                    Current lesson:{' '}
                    <span className="font-medium text-[#24344D]">
                      {progress.grammarProgress.currentLesson || 'Not set yet'}
                    </span>
                  </span>
                  <Link
                    to="/profile"
                    className="inline-flex items-center gap-1 font-medium text-[#C83D35] hover:underline"
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>{earnedStampCount} verified passport stamps</span>
                  </Link>
                </>
              ) : (
                <span>
                  Start recording your first kana, kanji, or Sensei session inside Japanese Journey
                  to unlock verified achievement stamps.
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 rounded-xl border border-[#E9B9C2]/70 bg-[#FBF0F2]/65 p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <SakuraBlossom size={22} />
                <HankoStamp char="学" size="sm" />
              </div>
              <p className="mt-4 font-serif text-lg font-medium text-[#24344D] leading-snug">
                七転び八起き
              </p>
              <p className="mt-1 text-xs text-[#5C5B56] italic">
                Nanakorobi yaoki — Fall seven times, rise eight.
              </p>
              <p className="mt-4 text-xs text-[#5C5B56] leading-relaxed">
                Practice natural Japanese conversation, grammar, vocabulary, kanji, and JLPT drills
                with your personal JTJ Sensei tutor.
              </p>
            </div>
            <Link
              to="/japanese-journey?tab=sensei"
              className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#C83D35] hover:underline"
            >
              <span>Open JTJ Sensei 先生</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      <JournalDivider label="イベント · お知らせ" />

      {/* 3. Next JTJ Event (with Live Countdown) & 4. Important Announcements */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-7 space-y-4">
          <EditorialHeading
            jpLabel="次の集まり — Next Event"
            title="Upcoming JTJ Event"
            action={
              <Link
                to="/events"
                className="text-xs font-semibold text-[#24344D] hover:text-[#C83D35] inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>All events</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            }
          />

          {!nextEvent ? (
            <div className="paper-card rounded-xl p-8 text-center">
              <Calendar className="w-5 h-5 text-[#7A8972] mx-auto" />
              <p className="mt-2 font-serif text-sm font-medium text-[#24344D]">
                No upcoming gatherings scheduled yet.
              </p>
              <p className="mt-1 text-xs text-[#5C5B56]">
                When JTJ organizers publish the next session, a live countdown will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <article className="paper-card rounded-2xl overflow-hidden">
                <div className="relative aspect-[16/8] bg-[#EFE9DC] overflow-hidden">
                  <ImageWithFallback
                    src={nextEvent.bannerUrl}
                    alt={nextEvent.title}
                    loading="lazy"
                    className="w-full h-full object-cover"
                    fallbackLabel={nextEvent.category}
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#24344D]/75 via-[#24344D]/20 to-transparent"
                    aria-hidden="true"
                  />
                  <div className="absolute top-3.5 left-3.5 bg-[#F7F3EA]/95 border border-[#E2DACB] rounded-md px-2.5 py-1.5 text-center min-w-[46px]">
                    <div className="text-[10px] font-semibold uppercase text-[#C83D35] leading-none">
                      {formatMonthDay(nextEvent.dateTime).month}
                    </div>
                    <div className="font-serif text-sm font-bold text-[#24344D] tabular-nums leading-tight mt-0.5">
                      {formatMonthDay(nextEvent.dateTime).day}
                    </div>
                  </div>
                  {myRegisteredEventIds.includes(nextEvent.id) && (
                    <span className="absolute top-3.5 right-3.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#7A8972] text-white text-[11px] font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Registered</span>
                    </span>
                  )}
                  <div className="absolute bottom-3.5 left-4 right-4 text-[#F7F3EA]">
                    <div className="text-[11px] font-medium text-[#E9B9C2]">
                      {nextEvent.category}
                      {nextEvent.jpLabel ? ` · ${nextEvent.jpLabel}` : ''}
                    </div>
                    <h3 className="font-serif text-lg sm:text-xl font-semibold leading-snug">
                      {nextEvent.title}
                    </h3>
                  </div>
                </div>

                <div className="p-5 sm:p-6 space-y-4">
                  <p className="text-xs text-[#5C5B56] leading-relaxed">{nextEvent.summary}</p>
                  <EventCountdown dateTime={nextEvent.dateTime} />
                  <div className="pt-3 border-t border-[#ECE5D8] flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="font-mono text-[#5C5B56] tabular-nums">
                      {formatEventDateTime(nextEvent.dateTime)} · {nextEvent.registrationCount}/
                      {nextEvent.capacity} joined
                    </span>
                    <Link
                      to="/events"
                      className="inline-flex items-center gap-1.5 font-semibold text-[#C83D35] hover:underline"
                    >
                      <span>
                        {myRegisteredEventIds.includes(nextEvent.id)
                          ? 'View event details'
                          : 'Reserve your spot'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </article>

              {secondaryEvents.map((ev) => {
                const { month, day } = formatMonthDay(ev.dateTime);
                return (
                  <Link
                    key={ev.id}
                    to="/events"
                    className="paper-card rounded-xl p-4 flex items-center justify-between gap-4 hover:border-[#24344D]/35 transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-11 h-11 rounded-lg bg-[#F7F3EA] border border-[#E2DACB] flex flex-col items-center justify-center shrink-0">
                        <span className="text-[9.5px] font-semibold uppercase text-[#C83D35] leading-none">
                          {month}
                        </span>
                        <span className="font-serif text-sm font-bold text-[#24344D] tabular-nums leading-tight">
                          {day}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-[#7A8972]">{ev.category}</div>
                        <div className="font-serif text-sm font-semibold text-[#24344D] truncate">
                          {ev.title}
                        </div>
                      </div>
                    </div>
                    <EventCountdown dateTime={ev.dateTime} compact className="shrink-0 hidden sm:inline-flex" />
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-5">
          <EditorialHeading
            jpLabel="お知らせ — Journal Notes"
            title="Important Announcements"
            action={
              <Link
                to="/community"
                className="text-xs font-semibold text-[#24344D] hover:text-[#C83D35] whitespace-nowrap"
              >
                All updates
              </Link>
            }
          />
          <div className="mt-5 paper-card rounded-xl divide-y divide-[#ECE5D8]">
            {latestAnnouncements.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#5C5B56]">
                No announcements yet. Official JTJ notes will appear here.
              </p>
            ) : (
              latestAnnouncements.map((ann) => (
                <article
                  key={ann.id}
                  className={`p-5 ${ann.isPriority ? 'bg-[#FBF0F2]/45 border-l-2 border-l-[#C83D35]' : ''}`}
                >
                  <div className="text-[11px] font-medium text-[#828078]">
                    {ann.isPriority ? (
                      <span className="text-[#C83D35] font-semibold">Priority</span>
                    ) : (
                      <span className="text-[#7A8972]">{ann.category}</span>
                    )}
                    <span aria-hidden="true"> · </span>
                    <span>{formatRelativeDate(ann.publishedAt)}</span>
                  </div>
                  <h3 className="mt-1.5 font-serif text-[15px] font-semibold text-[#24344D] leading-snug">
                    {ann.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-[#5C5B56] leading-relaxed line-clamp-3">
                    {ann.body}
                  </p>
                </article>
              ))
            )}
          </div>
        </section>
      </div>

      {/* 5. Recently Added Resources & Daily Japan Photograph */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-7">
          <EditorialHeading
            jpLabel="図書館 — Shared Library"
            title="Recently Added Resources"
            action={
              <Link
                to="/resources"
                className="text-xs font-semibold text-[#24344D] hover:text-[#C83D35] inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>Browse library</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            }
          />
          <div className="mt-5 paper-card rounded-xl divide-y divide-[#ECE5D8]">
            {recentResources.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#5C5B56]">
                No resources have been added yet. Approved study guides and links will appear here.
              </p>
            ) : (
              recentResources.map((res) => (
                <div
                  key={res.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <BookOpen className="w-4 h-4 text-[#7A8972] mt-1 shrink-0" />
                    <div className="min-w-0">
                      <h3 className="font-serif text-[15px] font-semibold text-[#24344D] truncate">
                        {res.title}
                      </h3>
                      <p className="text-xs text-[#5C5B56] mt-0.5 truncate">
                        {res.category} · {res.authorName} · {formatDateShort(res.uploadedAt)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDownload(res.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#24344D] bg-[#F7F3EA] border border-[#E2DACB] rounded-lg hover:bg-[#EFE9DC] transition-colors cursor-pointer shrink-0 whitespace-nowrap self-start sm:self-center"
                  >
                    {res.kind === 'link' ? (
                      <>
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </>
                    )}
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="lg:col-span-5 min-w-0">
          <EditorialHeading jpLabel="今日の日本 — Daily Japan" title="Daily Japan Photograph" />
          <figure className="mt-5 paper-card rounded-2xl overflow-hidden min-w-0 max-w-full">
            <div className="aspect-[16/10] bg-[#EFE9DC] overflow-hidden">
              <ImageWithFallback
                src={dailyPhoto.imageUrl}
                alt={dailyPhoto.title}
                loading="lazy"
                className="w-full h-full object-cover"
                fallbackLabel={dailyPhoto.title}
              />
            </div>
            <figcaption className="p-4 sm:p-5 space-y-2 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-2">
                <h3 className="font-serif text-base font-semibold text-[#24344D] break-words">
                  {dailyPhoto.title}
                </h3>
                <span className="font-serif text-xs text-[#C83D35] shrink-0">
                  {dailyPhoto.jpTitle}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#7A8972]">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="break-words">{dailyPhoto.location}</span>
                <span aria-hidden="true">·</span>
                <span>{dailyPhoto.season}</span>
              </div>
              <p className="text-xs text-[#5C5B56] leading-relaxed break-words">{dailyPhoto.description}</p>
            </figcaption>
          </figure>
        </section>
      </div>

      {/* 6. Community Spotlight & 7. Scholar Achievements */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-6">
          <EditorialHeading
            jpLabel="コミュニティ — Spotlight"
            title="Community Spotlight"
            action={
              <Link
                to="/community"
                className="text-xs font-semibold text-[#24344D] hover:text-[#C83D35]"
              >
                Directory
              </Link>
            }
          />
          <div className="mt-5 grid sm:grid-cols-1 gap-3.5">
            {spotlightMembers.length === 0 ? (
              <div className="paper-card rounded-xl p-6 text-center text-xs text-[#5C5B56]">
                Approved JTJ members and scholars will be spotlighted here as they join.
              </div>
            ) : (
              spotlightMembers.map((member) => (
                <Link
                  key={member.uid}
                  to="/community"
                  className="paper-card rounded-xl p-5 flex items-center gap-4 hover:border-[#24344D]/35 transition-colors"
                >
                  <Avatar
                    name={member.name}
                    photoUrl={member.profilePicture}
                    size="lg"
                    highlight={member.isScholar}
                  />
                  <div className="min-w-0">
                    <div className="font-serif text-[15px] font-semibold text-[#24344D] truncate">
                      {member.name}
                    </div>
                    <div className="text-xs font-medium text-[#C83D35] truncate mt-0.5">
                      {member.isScholar
                        ? member.scholarDesignation || 'MEXT Scholar'
                        : member.mextTrack}
                    </div>
                    <div className="text-xs text-[#5C5B56] truncate mt-0.5">
                      {member.university || member.country || 'JTJ Member'} ·{' '}
                      {member.japaneseLevel}
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>

        <section className="lg:col-span-6">
          <EditorialHeading
            jpLabel="実績 — Honors"
            title="Scholar Achievements"
            action={
              <Link
                to="/community"
                className="text-xs font-semibold text-[#24344D] hover:text-[#C83D35]"
              >
                All honors
              </Link>
            }
          />
          <div className="mt-5 paper-card rounded-xl divide-y divide-[#ECE5D8]">
            {recentAchievements.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#5C5B56]">
                No scholar achievements recorded yet. Verified honors added by admins appear here.
              </p>
            ) : (
              recentAchievements.map((ach) => (
                <div key={ach.id} className="p-5 flex items-start gap-3.5">
                  <HankoStamp
                    char={ach.type === AchievementType.MEXT_SELECTION ? '祝' : '認'}
                    size="sm"
                    className="mt-0.5"
                  />
                  <div className="min-w-0">
                    <h3 className="font-serif text-[14.5px] font-semibold text-[#24344D] leading-snug">
                      {ach.title}
                    </h3>
                    <p className="text-xs text-[#5C5B56] mt-0.5">
                      {ach.recipientName} ·{' '}
                      <span className="font-mono tabular-nums">{ach.year}</span>
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
