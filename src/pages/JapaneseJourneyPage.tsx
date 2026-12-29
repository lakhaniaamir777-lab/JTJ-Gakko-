import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useHub } from '../context/HubContext';
import { JapaneseLevel, JapaneseProgressDoc, JlptTarget, StudyTopic } from '../types';
import { computeMilestones, computeStudyStats, toLocalDateString } from '../lib/studyStats';
import { computeMemberStamps } from '../lib/achievementStamps';
import { formatDateShort } from '../lib/format';
import { EditorialHeading, HankoStamp, SakuraBlossom } from '../components/JapaneseMotifs';
import { JapaneseBasicsSection } from '../components/JapaneseBasicsSection';
import { SenseiTutorSection } from '../components/SenseiTutorSection';
import { JlptRoadmap } from '../components/JlptRoadmap';
import { JapaneseStampBadge } from '../components/JapaneseStampBadge';
import { Modal } from '../components/Modal';
import { createEmptyJapaneseProgress } from '../lib/firestoreService';

const TOPICS: StudyTopic[] = [
  'Hiragana',
  'Katakana',
  'Kanji',
  'Vocabulary',
  'Grammar',
  'Listening',
  'Reading',
  'Speaking',
  'Mock Exam',
];

const JLPT_LEVELS: JapaneseLevel[] = [
  'Beginner',
  'JLPT N5',
  'JLPT N4',
  'JLPT N3',
  'JLPT N2',
  'JLPT N1',
  'Native',
];

const TARGETS: JlptTarget[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

export function JapaneseJourneyPage() {
  const {
    currentUser,
    japaneseProgress,
    studyLogs,
    myRegisteredEventIds,
    achievements,
    updateMyJapaneseProgress,
    addStudyLog,
    deleteStudyLog,
  } = useHub();

  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (() => {
    const t = searchParams.get('tab');
    if (t === 'log' || t === 'basics' || t === 'sensei' || t === 'progress') return t;
    return 'progress';
  })();

  const [tab, setTabState] = useState<'progress' | 'log' | 'basics' | 'sensei'>(initialTab);
  const setTab = (next: 'progress' | 'log' | 'basics' | 'sensei') => {
    setTabState(next);
    if (next === 'progress') {
      searchParams.delete('tab');
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ tab: next }, { replace: true });
    }
  };
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);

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
  const milestones = useMemo(
    () => (progress ? computeMilestones(progress, studyLogs) : []),
    [progress, studyLogs],
  );
  const stamps = useMemo(() => {
    if (!currentUser || !progress) return [];
    return computeMemberStamps({
      user: currentUser,
      progress,
      studyLogs,
      registeredEventCount: myRegisteredEventIds.length,
      officialAchievements: achievements,
    });
  }, [currentUser, progress, studyLogs, myRegisteredEventIds.length, achievements]);

  // Study log form state
  const [logDate, setLogDate] = useState(() => toLocalDateString());
  const [logDuration, setLogDuration] = useState(30);
  const [logTopic, setLogTopic] = useState<StudyTopic>('Kanji');
  const [logActivity, setLogActivity] = useState('');
  const [logNotes, setLogNotes] = useState('');

  // Draft edit state
  const [draft, setDraft] = useState<JapaneseProgressDoc | null>(null);

  if (!currentUser || !progress) return null;

  const openEditModal = () => {
    setDraft(JSON.parse(JSON.stringify(progress)) as JapaneseProgressDoc);
    setEditOpen(true);
  };

  const handleSaveProgress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    const ok = await updateMyJapaneseProgress({
      ...draft,
      studyStreak: stats.streak,
      totalStudyDays: stats.totalStudyDays,
      totalStudyMinutes: stats.totalMinutes,
      lastStudyDate:
        studyLogs
          .map((l) => l.date)
          .sort()
          .reverse()[0] ?? '',
    });
    setSaving(false);
    if (ok) setEditOpen(false);
  };

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logActivity.trim()) return;
    setSaving(true);
    const ok = await addStudyLog({
      date: logDate,
      duration: Number(logDuration) || 20,
      topic: logTopic,
      completedActivity: logActivity.trim(),
      personalNotes: logNotes.trim(),
    });
    setSaving(false);
    if (ok) {
      setLogActivity('');
      setLogNotes('');
    }
  };

  const hiraRem = Math.max(0, progress.hiraganaProgress.total - progress.hiraganaProgress.learned);
  const hiraPct = Math.round(
    (progress.hiraganaProgress.learned / Math.max(1, progress.hiraganaProgress.total)) * 100,
  );
  const kataRem = Math.max(0, progress.katakanaProgress.total - progress.katakanaProgress.learned);
  const kataPct = Math.round(
    (progress.katakanaProgress.learned / Math.max(1, progress.katakanaProgress.total)) * 100,
  );
  const kanjiRem = Math.max(0, progress.kanjiProgress.goal - progress.kanjiProgress.learned);
  const kanjiPct = Math.min(
    100,
    Math.round((progress.kanjiProgress.learned / Math.max(1, progress.kanjiProgress.goal)) * 100),
  );
  const vocabRem = Math.max(0, progress.vocabularyProgress.target - progress.vocabularyProgress.learned);
  const vocabPct = Math.min(
    100,
    Math.round(
      (progress.vocabularyProgress.learned / Math.max(1, progress.vocabularyProgress.target)) * 100,
    ),
  );
  const gramRem = Math.max(0, progress.grammarProgress.total - progress.grammarProgress.completed);
  const gramPct = Math.min(
    100,
    Math.round(
      (progress.grammarProgress.completed / Math.max(1, progress.grammarProgress.total)) * 100,
    ),
  );
  const listenPct = Math.min(
    100,
    Math.round(
      (progress.listeningProgress.sessionsCompleted /
        Math.max(1, progress.listeningProgress.goal)) *
        100,
    ),
  );
  const readPct = Math.min(
    100,
    Math.round(
      (progress.readingProgress.sessionsCompleted / Math.max(1, progress.readingProgress.goal)) *
        100,
    ),
  );
  const dailyGoalMinutes = Math.max(5, progress.dailyGoalMinutes || 30);
  const maxWeeklyMin = Math.max(
    dailyGoalMinutes,
    ...stats.weekly.map((w) => w.minutes),
    30,
  );
  const goalLineBottomPct = Math.min(100, Math.round((dailyGoalMinutes / maxWeeklyMin) * 100));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2DACB]">
        <div>
          <div className="flex items-center gap-2 text-xs font-serif tracking-[0.18em] text-[#C83D35]">
            <span>日本語の旅</span>
            <span aria-hidden="true">·</span>
            <span>学習記録</span>
          </div>
          <h1 className="mt-1.5 font-serif text-3xl font-semibold text-[#24344D]">
            Japanese Journey
          </h1>
          <p className="mt-1.5 text-sm text-[#5C5B56] max-w-2xl">
            Private to your account ({currentUser.name}). All progress updates and study sessions
            save directly to Firestore under your unique account ID.
          </p>
        </div>

        <button
          type="button"
          onClick={openEditModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] hover:bg-[#1B283C] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Pencil className="w-3.5 h-3.5" />
          <span>Update My Progress</span>
        </button>
      </div>

      {/* Standout JTJ Sensei Help Panel */}
      <div className="relative overflow-hidden rounded-2xl border border-[#24344D]/25 bg-gradient-to-r from-[#24344D] via-[#1E2D44] to-[#2B3B55] text-[#F7F3EA] p-5 sm:p-8 shadow-md">
        <div className="absolute right-4 top-1/2 -translate-y-1/2 opacity-10 pointer-events-none select-none">
          <span className="font-serif text-[90px] sm:text-[130px] leading-none text-[#E9B9C2]">先生</span>
        </div>
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5 lg:gap-8">
          <div className="space-y-2 max-w-xl min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C83D35]/28 border border-[#E9B9C2]/35 text-xs font-serif tracking-[0.14em] text-[#E9B9C2]">
              <Sparkles className="w-3.5 h-3.5 text-[#E9B9C2]" />
              <span>AI Japanese Language Tutor · 先生</span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl lg:text-3xl font-semibold text-[#F7F3EA] tracking-tight">
              Wanna have help in Japanese?
            </h2>
            <p className="text-xs sm:text-sm text-[#F7F3EA]/88 leading-relaxed font-sans">
              Get patient grammar explanations, kanji breakdowns with furigana, natural conversation practice, and JLPT targeted guidance from your personal AI tutor.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setTab('sensei')}
              className="group inline-flex items-center justify-center gap-2 px-5 py-3 text-xs sm:text-sm font-semibold text-[#F7F3EA] bg-[#C83D35] hover:bg-[#B2332C] rounded-xl transition-all shadow-lg hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#FBF0F2]" />
              <span>Ask JTJ Sensei (先生)</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </button>
            <button
              type="button"
              onClick={() => setTab('basics')}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-medium text-[#F7F3EA] bg-white/10 hover:bg-white/18 border border-white/25 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Explore Basics</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main section switch */}
      <div className="flex items-center gap-1.5 p-1 bg-[#EFE9DC] border border-[#E2DACB] rounded-lg w-full sm:w-fit overflow-x-auto no-scrollbar flex-nowrap">
        <button
          type="button"
          onClick={() => setTab('progress')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'progress' ? 'bg-white text-[#24344D] shadow-xs' : 'text-[#5C5B56] hover:text-[#24344D]'
          }`}
        >
          My Progress
        </button>
        <button
          type="button"
          onClick={() => setTab('log')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'log' ? 'bg-white text-[#24344D] shadow-xs' : 'text-[#5C5B56] hover:text-[#24344D]'
          }`}
        >
          Study Log ({studyLogs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('basics')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'basics' ? 'bg-white text-[#24344D] shadow-xs' : 'text-[#5C5B56] hover:text-[#24344D]'
          }`}
        >
          Learn Basic Japanese
        </button>
        <button
          type="button"
          onClick={() => setTab('sensei')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
            tab === 'sensei' ? 'bg-[#C83D35] text-[#F7F3EA] shadow-xs' : 'text-[#C83D35] hover:bg-white/70'
          }`}
        >
          <span>JTJ Sensei</span>
          <span className="font-serif text-[11px]">先生</span>
        </button>
      </div>

      {/* TAB 1: PROGRESS OVERVIEW */}
      {tab === 'progress' && (
        <div className="space-y-8">
          {/* Authentic celebration banner — only rendered when real milestone/streak earned */}
          {(hiraRem === 0 || kataRem === 0 || stats.streak >= 7) && (
            <div className="rounded-xl border border-[#C83D35]/35 bg-[#FBF0F2]/80 px-5 py-4 flex items-center justify-between gap-4 animate-fade-in">
              <div className="flex items-center gap-3.5 min-w-0">
                <HankoStamp char="祝" size="sm" />
                <div className="min-w-0">
                  <div className="font-serif text-sm font-semibold text-[#24344D]">
                    おめでとうございます — Milestone Reached!
                  </div>
                  <p className="text-xs text-[#5C5B56] mt-0.5">
                    {stats.streak >= 7
                      ? `You have maintained a ${stats.streak}-day study streak in your Study Log.`
                      : hiraRem === 0 && kataRem === 0
                        ? 'You completed all 46 Hiragana and 46 Katakana characters.'
                        : hiraRem === 0
                          ? 'All 46 basic Hiragana characters completed!'
                          : 'All 46 basic Katakana characters completed!'}
                  </p>
                </div>
              </div>
              <Sparkles className="w-5 h-5 text-[#C83D35] shrink-0 hidden sm:block" />
            </div>
          )}

          <div className="paper-card rounded-xl p-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5">
            <div>
              <div className="text-[11px] text-[#828078]">Current level</div>
              <div className="mt-1 font-serif text-base font-semibold text-[#24344D]">
                {progress.currentJLPTLevel}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#828078]">Target JLPT</div>
              <div className="mt-1 font-serif text-base font-semibold text-[#C83D35]">
                JLPT {progress.targetJLPTLevel}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#828078]">Start date</div>
              <div className="mt-1 font-mono text-xs font-medium text-[#24344D]">
                {formatDateShort(progress.startDate)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#828078]">Daily goal</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#24344D]">
                {progress.dailyGoalMinutes} min
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#828078]">Total study days</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#24344D]">
                {stats.totalStudyDays} days
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#828078]">Current streak</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#7A8972]">
                {stats.streak} {stats.streak === 1 ? 'day' : 'days'}
              </div>
            </div>
          </div>

          <JlptRoadmap
            currentLevel={progress.currentJLPTLevel}
            targetLevel={progress.targetJLPTLevel}
          />

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            <article className="paper-card rounded-xl p-6">
              <div className="flex items-baseline justify-between">
                <h2 className="font-serif text-base font-semibold text-[#24344D]">A. Hiragana</h2>
                <span className="font-serif text-xs text-[#828078]">ひらがな</span>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-bold tabular-nums text-[#24344D]">
                  {hiraPct}%
                </span>
                <span className="text-xs font-mono tabular-nums text-[#5C5B56]">
                  {progress.hiraganaProgress.learned} / {progress.hiraganaProgress.total}
                </span>
              </div>
              <div className="mt-2.5 h-2 rounded-full bg-[#EFE9DC] overflow-hidden">
                <div className="h-full bg-[#24344D] rounded-full progress-fill" style={{ width: `${hiraPct}%` }} />
              </div>
              <p className="mt-3 text-xs text-[#5C5B56]">
                {hiraRem === 0 ? 'All basic characters learned.' : `${hiraRem} characters remaining.`}
              </p>
            </article>

            <article className="paper-card rounded-xl p-6">
              <div className="flex items-baseline justify-between">
                <h2 className="font-serif text-base font-semibold text-[#24344D]">B. Katakana</h2>
                <span className="font-serif text-xs text-[#828078]">カタカナ</span>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-bold tabular-nums text-[#24344D]">
                  {kataPct}%
                </span>
                <span className="text-xs font-mono tabular-nums text-[#5C5B56]">
                  {progress.katakanaProgress.learned} / {progress.katakanaProgress.total}
                </span>
              </div>
              <div className="mt-2.5 h-2 rounded-full bg-[#EFE9DC] overflow-hidden">
                <div className="h-full bg-[#7A8972] rounded-full progress-fill" style={{ width: `${kataPct}%` }} />
              </div>
              <p className="mt-3 text-xs text-[#5C5B56]">
                {kataRem === 0 ? 'All basic characters learned.' : `${kataRem} characters remaining.`}
              </p>
            </article>

            <article className="paper-card rounded-xl p-6">
              <div className="flex items-baseline justify-between">
                <h2 className="font-serif text-base font-semibold text-[#24344D]">C. Kanji</h2>
                <span className="font-serif text-xs text-[#828078]">漢字</span>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-bold tabular-nums text-[#C83D35]">
                  {progress.kanjiProgress.learned}
                </span>
                <span className="text-xs font-mono tabular-nums text-[#5C5B56]">
                  goal {progress.kanjiProgress.goal}
                </span>
              </div>
              <div className="mt-2.5 h-2 rounded-full bg-[#EFE9DC] overflow-hidden">
                <div className="h-full bg-[#C83D35] rounded-full progress-fill" style={{ width: `${kanjiPct}%` }} />
              </div>
              <p className="mt-3 text-xs text-[#5C5B56]">
                {kanjiRem === 0 ? 'Personal kanji goal reached.' : `${kanjiRem} kanji remaining.`}
              </p>
            </article>

            <article className="paper-card rounded-xl p-6">
              <div className="flex items-baseline justify-between">
                <h2 className="font-serif text-base font-semibold text-[#24344D]">D. Vocabulary</h2>
                <span className="font-serif text-xs text-[#828078]">語彙</span>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-bold tabular-nums text-[#24344D]">
                  {progress.vocabularyProgress.learned}
                </span>
                <span className="text-xs font-mono tabular-nums text-[#5C5B56]">
                  target {progress.vocabularyProgress.target}
                </span>
              </div>
              <div className="mt-2.5 h-2 rounded-full bg-[#EFE9DC] overflow-hidden">
                <div className="h-full bg-[#E9B9C2] rounded-full progress-fill" style={{ width: `${vocabPct}%` }} />
              </div>
              <p className="mt-3 text-xs text-[#5C5B56]">
                Daily goal: {progress.vocabularyProgress.dailyGoal} words · {vocabRem} remaining.
              </p>
            </article>

            <article className="paper-card rounded-xl p-6">
              <div className="flex items-baseline justify-between">
                <h2 className="font-serif text-base font-semibold text-[#24344D]">E. Grammar</h2>
                <span className="font-serif text-xs text-[#828078]">文法</span>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-bold tabular-nums text-[#24344D]">
                  {progress.grammarProgress.completed}
                </span>
                <span className="text-xs font-mono tabular-nums text-[#5C5B56]">
                  / {progress.grammarProgress.total} lessons
                </span>
              </div>
              <div className="mt-2.5 h-2 rounded-full bg-[#EFE9DC] overflow-hidden">
                <div className="h-full bg-[#24344D] rounded-full progress-fill" style={{ width: `${gramPct}%` }} />
              </div>
              <p className="mt-3 text-xs text-[#5C5B56] truncate">
                {progress.grammarProgress.currentLesson || 'No active lesson set'} ({gramRem} left)
              </p>
            </article>

            <article className="paper-card rounded-xl p-6 space-y-3">
              <div className="flex items-baseline justify-between">
                <h2 className="font-serif text-base font-semibold text-[#24344D]">
                  F. Listening & Reading
                </h2>
                <span className="font-serif text-xs text-[#828078]">聴解・読解</span>
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-[#5C5B56] mb-1">
                  <span>Listening</span>
                  <span className="font-mono tabular-nums">
                    {progress.listeningProgress.sessionsCompleted}/{progress.listeningProgress.goal}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#EFE9DC] overflow-hidden">
                  <div className="h-full bg-[#7A8972] rounded-full progress-fill" style={{ width: `${listenPct}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-[#5C5B56] mb-1">
                  <span>Reading</span>
                  <span className="font-mono tabular-nums">
                    {progress.readingProgress.sessionsCompleted}/{progress.readingProgress.goal}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#EFE9DC] overflow-hidden">
                  <div className="h-full bg-[#24344D] rounded-full progress-fill" style={{ width: `${readPct}%` }} />
                </div>
              </div>
            </article>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 paper-card rounded-xl p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
                <div className="min-w-0">
                  <div className="font-serif text-[11px] tracking-[0.12em] text-[#C83D35]">
                    週間記録 · Sun–Sat
                  </div>
                  <h2 className="mt-0.5 font-serif text-base sm:text-lg font-semibold text-[#24344D]">
                    Weekly Study Activity
                  </h2>
                  <p className="text-xs text-[#5C5B56] mt-0.5">
                    {stats.weekRangeLabel} · Daily goal:{' '}
                    <span className="font-medium text-[#24344D] tabular-nums">
                      {dailyGoalMinutes} min
                    </span>
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-lg font-semibold tabular-nums text-[#C83D35] leading-tight">
                    {stats.weeklyTotalMinutes} min
                  </div>
                  <div className="text-[10.5px] text-[#828078]">this week</div>
                </div>
              </div>

              {/* Chart Canvas with Daily Goal Line */}
              <div className="relative pt-5">
                {/* Bar Plot Area */}
                <div className="relative h-40 sm:h-44">
                  {/* Horizontal Daily Goal Reference Line */}
                  <div
                    className="absolute left-0 right-0 border-t border-dashed border-[#C83D35]/50 pointer-events-none z-10 flex justify-end"
                    style={{ bottom: `${goalLineBottomPct}%` }}
                    aria-hidden="true"
                  >
                    <span className="-translate-y-full text-[9.5px] font-mono font-medium text-[#C83D35] bg-white/90 px-1 rounded-sm mb-0.5">
                      {dailyGoalMinutes}m goal
                    </span>
                  </div>

                  <div className="grid grid-cols-7 gap-1.5 sm:gap-3 h-full items-end relative z-0">
                    {stats.weekly.map((bar) => {
                      const heightPct =
                        bar.minutes > 0
                          ? Math.min(100, Math.max(6, Math.round((bar.minutes / maxWeeklyMin) * 100)))
                          : 0;
                      const metGoal = bar.minutes >= dailyGoalMinutes;
                      const tooltip = `${bar.dayLabel}, ${bar.shortDate} · ${bar.minutes} min${
                        bar.sessionCount > 0
                          ? ` (${bar.sessionCount} ${bar.sessionCount === 1 ? 'session' : 'sessions'})`
                          : ''
                      }`;

                      return (
                        <div
                          key={bar.dateStr}
                          title={tooltip}
                          aria-label={tooltip}
                          className="flex flex-col items-center h-full justify-end min-w-0"
                        >
                          <div className="w-full max-w-[40px] h-full flex items-end bg-[#F7F3EA] rounded-md overflow-hidden border border-[#ECE5D8]">
                            {bar.minutes > 0 && (
                              <div
                                className={`w-full rounded-t-sm transition-all duration-300 ${
                                  metGoal ? 'bg-[#C83D35]' : 'bg-[#24344D]'
                                }`}
                                style={{ height: `${heightPct}%` }}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Minute Totals & Day Labels (Sun → Sat) */}
                <div className="grid grid-cols-7 gap-1.5 sm:gap-3 mt-2 text-center">
                  {stats.weekly.map((bar) => (
                    <div key={`lbl-${bar.dateStr}`} className="min-w-0 flex flex-col items-center">
                      <span
                        className={`font-mono text-[10px] sm:text-[10.5px] tabular-nums leading-tight ${
                          bar.minutes >= dailyGoalMinutes
                            ? 'text-[#C83D35] font-semibold'
                            : bar.minutes > 0
                              ? 'text-[#24344D] font-medium'
                              : 'text-[#828078]'
                        }`}
                      >
                        {bar.minutes}m
                      </span>
                      <span
                        className={`mt-1 text-[10.5px] sm:text-[11px] font-semibold leading-tight ${
                          bar.isToday ? 'text-[#C83D35]' : 'text-[#5C5B56]'
                        }`}
                      >
                        {bar.dayLabel}
                      </span>
                      <span className="text-[9px] sm:text-[9.5px] text-[#828078] tabular-nums leading-tight truncate max-w-full">
                        {bar.shortDate.replace(/^[A-Za-z]+\s/, '')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Legend or Honest Empty State */}
              {stats.weeklyTotalMinutes === 0 ? (
                <div className="mt-5 pt-4 border-t border-[#ECE5D8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-serif text-sm font-medium text-[#24344D]">
                      {studyLogs.length === 0
                        ? 'Your learning journey starts here.'
                        : 'No study sessions logged this week yet.'}
                    </p>
                    <p className="text-xs text-[#5C5B56] mt-0.5">
                      {studyLogs.length === 0
                        ? 'Record your first study session to see your Sunday–Saturday rhythm grow.'
                        : 'Add today’s session to update your weekly total and daily streak.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('log')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#C83D35] hover:bg-[#AA3029] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add a study session</span>
                  </button>
                </div>
              ) : (
                <div className="mt-5 pt-3.5 border-t border-[#ECE5D8] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5C5B56]">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#C83D35]" aria-hidden="true" />
                      <span>Goal met ({dailyGoalMinutes}+ min)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#24344D]" aria-hidden="true" />
                      <span>Studied</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('log')}
                    className="font-semibold text-[#24344D] hover:text-[#C83D35] cursor-pointer whitespace-nowrap"
                  >
                    + Add study session
                  </button>
                </div>
              )}
            </section>

            <section className="lg:col-span-5 paper-card rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-serif text-base font-semibold text-[#24344D]">
                  Personal Milestones
                </h2>
                <SakuraBlossom size={18} />
              </div>
              <div className="divide-y divide-[#ECE5D8]">
                {milestones.map((m) => (
                  <div key={m.id} className="py-3 flex items-center gap-3.5">
                    <HankoStamp
                      char={m.jpLabel[0]}
                      size="sm"
                      className={
                        m.achieved
                          ? 'text-[#C83D35] border-[#C83D35] bg-[#F9EBEA]'
                          : 'text-[#B3A892] border-[#E2DACB] bg-transparent opacity-60'
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[#24344D] truncate">{m.title}</div>
                      <div className="text-[11px] text-[#5C5B56] truncate">{m.detail}</div>
                    </div>
                    <span
                      className={`text-[11px] font-medium shrink-0 ${
                        m.achieved ? 'text-[#7A8972]' : 'text-[#828078]'
                      }`}
                    >
                      {m.achieved ? 'Earned' : 'In progress'}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className="space-y-4">
            <EditorialHeading
              jpLabel="スタンプ — Verified Stamps"
              title="Japanese Achievement Stamps"
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {stamps.map((stamp) => (
                <JapaneseStampBadge key={stamp.id} stamp={stamp} />
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: STUDY LOG */}
      {tab === 'log' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleAddLog} className="lg:col-span-4 paper-card rounded-xl p-6 space-y-4">
            <EditorialHeading jpLabel="記録を追加" title="Log Study Session" className="border-b-0 pb-0" />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#24344D] mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#24344D] mb-1">Minutes</label>
                <input
                  type="number"
                  min={1}
                  max={600}
                  required
                  value={logDuration}
                  onChange={(e) => setLogDuration(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Topic</label>
              <select
                value={logTopic}
                onChange={(e) => setLogTopic(e.target.value as StudyTopic)}
                className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
              >
                {TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">
                Completed activity
              </label>
              <input
                type="text"
                required
                maxLength={200}
                value={logActivity}
                onChange={(e) => setLogActivity(e.target.value)}
                placeholder="e.g. Practiced 10 kanji and read one short story"
                className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Personal notes</label>
              <textarea
                rows={3}
                maxLength={1000}
                value={logNotes}
                onChange={(e) => setLogNotes(e.target.value)}
                placeholder="Reflections, tricky words, or reminders…"
                className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg resize-none"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-[#F7F3EA] bg-[#C83D35] hover:bg-[#AA3029] rounded-lg cursor-pointer disabled:opacity-60"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving…' : 'Save Study Log'}</span>
            </button>
          </form>

          <section className="lg:col-span-8 paper-card rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2DACB] bg-[#F7F3EA]/60 flex items-center justify-between">
              <h2 className="font-serif text-base font-semibold text-[#24344D]">
                Personal Study History
              </h2>
              <span className="font-mono text-xs tabular-nums text-[#5C5B56]">
                {stats.totalMinutes} minutes logged
              </span>
            </div>
            {studyLogs.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#5C5B56]">
                You haven&apos;t recorded any study sessions.
              </p>
            ) : (
              <div className="divide-y divide-[#ECE5D8]">
                {studyLogs.map((log) => (
                  <article key={log.id} className="p-5 sm:px-6 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[#828078]">
                        <span className="text-[#C83D35] font-semibold">{log.topic}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">{log.date}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">{log.duration} min</span>
                      </div>
                      <h3 className="mt-1 font-serif text-[15px] font-semibold text-[#24344D]">
                        {log.completedActivity}
                      </h3>
                      {log.personalNotes && (
                        <p className="mt-1 text-xs text-[#5C5B56] leading-relaxed">
                          {log.personalNotes}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteStudyLog(log.id)}
                      className="p-2 text-[#828078] hover:text-[#C83D35] cursor-pointer shrink-0 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md hover:bg-[#F9EBEA]"
                      aria-label="Delete study log entry"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: SHARED BASIC JAPANESE LEARNING AREA */}
      {tab === 'basics' && <JapaneseBasicsSection />}

      {/* TAB 4: JTJ SENSEI — PRIVATE AI JAPANESE TUTOR */}
      {tab === 'sensei' && <SenseiTutorSection progress={progress} />}

      {/* Edit Personal Progress Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Update Japanese learning tracker"
        subtitle="Saved privately to Firestore under your unique account ID."
        maxWidthClass="max-w-2xl"
      >
        {draft && (
          <form onSubmit={handleSaveProgress} className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#24344D] mb-1">Current level</label>
                <select
                  value={draft.currentJLPTLevel}
                  onChange={(e) =>
                    setDraft({ ...draft, currentJLPTLevel: e.target.value as JapaneseLevel })
                  }
                  className="w-full px-2.5 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
                >
                  {JLPT_LEVELS.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#24344D] mb-1">Target JLPT</label>
                <select
                  value={draft.targetJLPTLevel}
                  onChange={(e) =>
                    setDraft({ ...draft, targetJLPTLevel: e.target.value as JlptTarget })
                  }
                  className="w-full px-2.5 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
                >
                  {TARGETS.map((t) => (
                    <option key={t} value={t}>JLPT {t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#24344D] mb-1">Start date</label>
                <input
                  type="date"
                  value={draft.startDate}
                  onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#24344D] mb-1">Daily goal (m)</label>
                <input
                  type="number"
                  min={5}
                  max={600}
                  value={draft.dailyGoalMinutes}
                  onChange={(e) =>
                    setDraft({ ...draft, dailyGoalMinutes: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-[#ECE5D8]">
              <div>
                <label className="block text-xs font-semibold text-[#24344D] mb-1">Hiragana learned (of 46)</label>
                <input
                  type="number"
                  min={0}
                  max={46}
                  value={draft.hiraganaProgress.learned}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      hiraganaProgress: { learned: Number(e.target.value), total: 46 },
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#24344D] mb-1">Katakana learned (of 46)</label>
                <input
                  type="number"
                  min={0}
                  max={46}
                  value={draft.katakanaProgress.learned}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      katakanaProgress: { learned: Number(e.target.value), total: 46 },
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#24344D] mb-1">Kanji learned</label>
                <input
                  type="number"
                  min={0}
                  value={draft.kanjiProgress.learned}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      kanjiProgress: { ...draft.kanjiProgress, learned: Number(e.target.value) },
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#24344D] mb-1">Kanji goal</label>
                <input
                  type="number"
                  min={1}
                  value={draft.kanjiProgress.goal}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      kanjiProgress: { ...draft.kanjiProgress, goal: Number(e.target.value) },
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#24344D] mb-1">Vocabulary learned</label>
                <input
                  type="number"
                  min={0}
                  value={draft.vocabularyProgress.learned}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      vocabularyProgress: {
                        ...draft.vocabularyProgress,
                        learned: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#24344D] mb-1">Vocabulary target</label>
                <input
                  type="number"
                  min={1}
                  value={draft.vocabularyProgress.target}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      vocabularyProgress: {
                        ...draft.vocabularyProgress,
                        target: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#24344D] mb-1">Grammar lessons done</label>
                <input
                  type="number"
                  min={0}
                  value={draft.grammarProgress.completed}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      grammarProgress: {
                        ...draft.grammarProgress,
                        completed: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#24344D] mb-1">Grammar total lessons</label>
                <input
                  type="number"
                  min={1}
                  value={draft.grammarProgress.total}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      grammarProgress: { ...draft.grammarProgress, total: Number(e.target.value) },
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#24344D] mb-1">Current grammar lesson</label>
                <input
                  type="text"
                  maxLength={140}
                  value={draft.grammarProgress.currentLesson}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      grammarProgress: { ...draft.grammarProgress, currentLesson: e.target.value },
                    })
                  }
                  placeholder="e.g. Lesson 1 — は and です"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#24344D] mb-1">Listening sessions</label>
                <input
                  type="number"
                  min={0}
                  value={draft.listeningProgress.sessionsCompleted}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      listeningProgress: {
                        ...draft.listeningProgress,
                        sessionsCompleted: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#24344D] mb-1">Reading sessions</label>
                <input
                  type="number"
                  min={0}
                  value={draft.readingProgress.sessionsCompleted}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      readingProgress: {
                        ...draft.readingProgress,
                        sessionsCompleted: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-[#24344D] border border-[#E2DACB] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] hover:bg-[#1B283C] rounded-lg cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save to Firestore'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
