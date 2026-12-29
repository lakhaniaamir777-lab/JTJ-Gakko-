import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BookmarkCheck,
  Clock,
  GraduationCap,
  History,
  Languages,
  Loader2,
  MessageCircle,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import {
  JapaneseProgressDoc,
  JlptPracticeCategory,
  SenseiMessage,
  SenseiMode,
  SenseiReplyMeta,
  SenseiSessionDoc,
  SenseiStatusResponse,
  StudyTopic,
} from '../types';
import {
  buildSenseiLearningContext,
  createDraftSenseiSession,
  fetchMySenseiSessions,
  fetchSenseiStatus,
  parseSenseiMeta,
  removeMySenseiSession,
  saveMySenseiSession,
  SenseiChatApiError,
  serializeSenseiMeta,
  streamSenseiTurn,
} from '../lib/senseiService';
import { makeDocId } from '../lib/firestoreValidation';
import { toLocalDateString } from '../lib/studyStats';
import { SENSEI_AVATAR_IMAGE, SENSEI_DOJO_HERO_IMAGE } from '../lib/mediaAssets';
import { SenseiMessageBubble } from './SenseiMessageBubble';
import { ImageWithFallback } from './ImageWithFallback';
import { Modal } from './Modal';
import { HankoStamp, JournalDivider, SakuraBlossom } from './JapaneseMotifs';

interface ModeOption {
  id: SenseiMode;
  label: string;
  jpLabel: string;
  stampChar: string;
  actionLabel: string;
  description: string;
  defaultTopic: StudyTopic;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
  starters: (target: string, jlptCategory: JlptPracticeCategory) => string[];
}

const TUTOR_MODES: ModeOption[] = [
  {
    id: 'conversation',
    label: 'Conversation Practice',
    jpLabel: '会話練習',
    stampChar: '話',
    actionLabel: 'Start conversation',
    description: 'Practice natural Japanese conversations.',
    defaultTopic: 'Speaking',
    icon: MessageCircle,
    starters: () => [
      'こんにちは！ Let’s practice a simple everyday greeting.',
      'Role-play ordering ramen at a quiet Tokyo shop.',
      'Help me introduce myself politely in Japanese.',
    ],
  },
  {
    id: 'grammar',
    label: 'Grammar Classroom',
    jpLabel: '文法教室',
    stampChar: '文',
    actionLabel: 'Enter classroom',
    description: 'Understand grammar from the basics to advanced levels.',
    defaultTopic: 'Grammar',
    icon: BookOpen,
    starters: (target) => [
      `Teach me one essential ${target} grammar pattern with examples.`,
      'Explain the difference between は and が clearly.',
      'How do I form polite て-form requests?',
    ],
  },
  {
    id: 'vocabulary',
    label: 'Vocabulary Trainer',
    jpLabel: '語彙練習',
    stampChar: '語',
    actionLabel: 'Train vocabulary',
    description: 'Build and strengthen your vocabulary.',
    defaultTopic: 'Vocabulary',
    icon: Languages,
    starters: (target) => [
      `Teach me one useful everyday ${target} word.`,
      'Teach me vocabulary for Japanese university life.',
      'Quiz me on one common verb for my current level.',
    ],
  },
  {
    id: 'kanji',
    label: 'Kanji Studio',
    jpLabel: '漢字工房',
    stampChar: '漢',
    actionLabel: 'Open studio',
    description: 'Learn Kanji, readings, meanings, and usage.',
    defaultTopic: 'Kanji',
    icon: GraduationCap,
    starters: (target) => [
      `Teach me one foundational ${target} kanji step by step.`,
      'Break down 学 (study) with readings and compounds.',
      'Let’s study a kanji used in daily life in Japan.',
    ],
  },
  {
    id: 'jlpt',
    label: 'JLPT Preparation',
    jpLabel: 'JLPT 対策',
    stampChar: '試',
    actionLabel: 'Begin practice',
    description: 'Practice according to your target JLPT level.',
    defaultTopic: 'Mock Exam',
    icon: BookmarkCheck,
    starters: (target, cat) => [
      `Give me a JLPT ${target} ${cat} question.`,
      `Start a short ${cat} drill suited to my level.`,
      `Walk me through a typical ${target} reading prompt.`,
    ],
  },
];

const JLPT_CATEGORIES: JlptPracticeCategory[] = [
  'Vocabulary',
  'Grammar',
  'Reading comprehension',
  'Kanji',
  'Sentence formation',
];

const STUDY_TOPICS: StudyTopic[] = [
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

function getModeConfig(mode: SenseiMode): ModeOption {
  return TUTOR_MODES.find((m) => m.id === mode) ?? TUTOR_MODES[0];
}

function formatSessionDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function SenseiTutorSection({ progress }: { progress: JapaneseProgressDoc }) {
  const { currentUser, studyLogs, addStudyLog, pushToast } = useHub();

  const [view, setView] = useState<'hub' | 'workspace'>('hub');
  const [historyFilter, setHistoryFilter] = useState<'all' | SenseiMode>('all');
  const [mobileRailOpen, setMobileRailOpen] = useState(false);

  const [status, setStatus] = useState<SenseiStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  const [sessions, setSessions] = useState<SenseiSessionDoc[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [persistedIds, setPersistedIds] = useState<Set<string>>(() => new Set());

  const [activeSession, setActiveSession] = useState<SenseiSessionDoc | null>(null);
  const [input, setInput] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorState, setErrorState] = useState<{ message: string; retryText?: string } | null>(null);
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null);

  const [sessionStartMs, setSessionStartMs] = useState<number>(() => Date.now());
  const [elapsedMinutes, setElapsedMinutes] = useState(0);

  // Explicit "Save Session to Study Log" modal
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logSaving, setLogSaving] = useState(false);
  const [logTopic, setLogTopic] = useState<StudyTopic>('Speaking');
  const [logDate, setLogDate] = useState(() => toLocalDateString());
  const [logDuration, setLogDuration] = useState(15);
  const [logActivity, setLogActivity] = useState('');
  const [logVocab, setLogVocab] = useState('');
  const [logGrammar, setLogGrammar] = useState('');
  const [logNotes, setLogNotes] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);

  const learningContext = useMemo(() => {
    if (!currentUser) return null;
    return buildSenseiLearningContext(currentUser, progress, studyLogs);
  }, [currentUser, progress, studyLogs]);

  const filteredSessions = useMemo(
    () =>
      historyFilter === 'all'
        ? sessions
        : sessions.filter((s) => s.mode === historyFilter),
    [sessions, historyFilter],
  );

  // Abort any in-flight request when unmounting
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Cached Gemini status check
  useEffect(() => {
    let active = true;
    fetchSenseiStatus().then((res) => {
      if (!active) return;
      setStatus(res);
      setStatusLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load ONLY the authenticated member's private Sensei sessions once per UID
  useEffect(() => {
    if (!currentUser) return;
    let active = true;
    setSessionsLoading(true);
    fetchMySenseiSessions(currentUser.uid)
      .then((list) => {
        if (!active) return;
        setSessions(list);
        setPersistedIds(new Set(list.map((s) => s.id)));
      })
      .catch(() => {
        if (!active) return;
        setSessions([]);
      })
      .finally(() => {
        if (active) setSessionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentUser]);

  // Timer tracks elapsed study duration while in focused workspace
  useEffect(() => {
    if (view !== 'workspace') return;
    const update = () => {
      setElapsedMinutes(Math.max(0, Math.round((Date.now() - sessionStartMs) / 60000)));
    };
    update();
    const timer = window.setInterval(update, 30000);
    return () => window.clearInterval(timer);
  }, [view, sessionStartMs]);

  useEffect(() => {
    if (view === 'workspace') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [view, activeSession?.messages.length, streamingText]);

  // Keep JTJ Sensei composer visible when Android/iOS soft keyboards resize visualViewport
  useEffect(() => {
    if (view !== 'workspace' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const handleResize = () => {
      if (document.activeElement === composerRef.current) {
        window.setTimeout(() => {
          composerRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }, 60);
      }
    };
    vv.addEventListener('resize', handleResize);
    return () => vv.removeEventListener('resize', handleResize);
  }, [view]);

  // Close mobile studio/history drawer on Escape and lock background scroll
  useEffect(() => {
    if (!mobileRailOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileRailOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [mobileRailOpen]);

  const cancelActiveRequest = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    inFlightRef.current = false;
    setSending(false);
    setStreamingText('');
  }, []);

  const persistSession = useCallback(
    async (session: SenseiSessionDoc) => {
      if (!currentUser || session.messages.length === 0) return session;
      const isNew = !persistedIds.has(session.id);
      try {
        const saved = await saveMySenseiSession(currentUser.uid, session, isNew);
        setPersistedIds((prev) => {
          const next = new Set(prev);
          next.add(saved.id);
          return next;
        });
        setSessions((prev) => {
          const filtered = prev.filter((s) => s.id !== saved.id);
          return [saved, ...filtered].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        });
        return saved;
      } catch {
        pushToast('Session sync paused', 'Could not save this session to Firestore.', 'error');
        return session;
      }
    },
    [currentUser, persistedIds, pushToast],
  );

  if (!currentUser || !learningContext) {
    return (
      <div className="paper-card rounded-2xl p-10 text-center text-xs text-[#5C5B56] flex items-center justify-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#C83D35]" />
        <span>Loading JTJ Sensei…</span>
      </div>
    );
  }

  const firstName = (currentUser.name || 'Student').trim().split(/\s+/)[0] || 'Student';

  const openModeWorkspace = (
    mode: SenseiMode,
    jlptCategory: JlptPracticeCategory = 'Vocabulary',
  ) => {
    cancelActiveRequest();
    const fresh = createDraftSenseiSession(
      currentUser.uid,
      mode,
      progress.currentJLPTLevel,
      progress.targetJLPTLevel,
      jlptCategory,
    );
    setActiveSession(fresh);
    setSessionStartMs(Date.now());
    setElapsedMinutes(0);
    setErrorState(null);
    setLastLatencyMs(null);
    setInput('');
    setMobileRailOpen(false);
    setView('workspace');
  };

  const openSavedSession = (session: SenseiSessionDoc) => {
    cancelActiveRequest();
    setActiveSession(session);
    setSessionStartMs(Date.now() - Math.max(0, session.durationMinutes) * 60000);
    setElapsedMinutes(session.durationMinutes);
    setErrorState(null);
    setLastLatencyMs(null);
    setInput('');
    setMobileRailOpen(false);
    setView('workspace');
  };

  const returnToModes = () => {
    cancelActiveRequest();
    setMobileRailOpen(false);
    setView('hub');
  };

  const handleDeleteSession = async (sessionId: string) => {
    try {
      await removeMySenseiSession(currentUser.uid, sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      setPersistedIds((prev) => {
        const next = new Set(prev);
        next.delete(sessionId);
        return next;
      });
      if (activeSession?.id === sessionId) {
        setView('hub');
        setActiveSession(null);
      }
      pushToast('Session removed', undefined, 'success');
    } catch {
      pushToast('Could not remove session', undefined, 'error');
    }
  };

  const handleSendMessage = async (textOverride?: string) => {
    if (!activeSession || inFlightRef.current) return;
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed) return;

    if (status && !status.configured) {
      setErrorState({
        message:
          status.message ||
          'JTJ Sensei requires GEMINI_API_KEY to be configured on the server by an administrator.',
      });
      return;
    }

    inFlightRef.current = true;
    setErrorState(null);
    setStreamingText('');
    setSending(true);

    const priorSession = activeSession;
    const modeCfg = getModeConfig(priorSession.mode);
    const jlptCategory = (
      JLPT_CATEGORIES.includes(priorSession.jlptCategory as JlptPracticeCategory)
        ? priorSession.jlptCategory
        : 'Vocabulary'
    ) as JlptPracticeCategory;

    const userMsg: SenseiMessage = {
      id: makeDocId('u'),
      role: 'user',
      text: trimmed.slice(0, 2000),
      metaJson: '{}',
      createdAt: new Date().toISOString(),
    };

    const nextMessages = [...priorSession.messages, userMsg];
    const draftSession: SenseiSessionDoc = {
      ...priorSession,
      title:
        priorSession.messages.length === 0
          ? trimmed.slice(0, 46) + (trimmed.length > 46 ? '…' : '')
          : priorSession.title,
      messages: nextMessages,
      durationMinutes: Math.max(priorSession.durationMinutes, elapsedMinutes, 1),
      updatedAt: new Date().toISOString(),
    };

    setActiveSession(draftSession);
    setInput('');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await streamSenseiTurn({
        mode: draftSession.mode,
        messages: nextMessages.slice(-8).map((m) => ({
          role: m.role,
          content: m.text,
        })),
        learningContext,
        includeRomaji: draftSession.includeRomaji,
        includeEnglish: draftSession.includeEnglish,
        jlptPracticeCategory: jlptCategory,
        signal: controller.signal,
        onDelta: (chunk) => {
          setStreamingText((prev) => prev + chunk);
        },
      });

      if (controller.signal.aborted) return;

      if (typeof result.latencyMs === 'number') setLastLatencyMs(result.latencyMs);

      const assistantMsg: SenseiMessage = {
        id: makeDocId('a'),
        role: 'assistant',
        text: result.replyText,
        metaJson: serializeSenseiMeta(result.meta),
        createdAt: new Date().toISOString(),
      };

      const nextVocab = Array.from(
        new Set([
          ...draftSession.newVocabulary,
          ...(Array.isArray(result.meta.newVocabulary) ? result.meta.newVocabulary : []),
        ]),
      ).slice(0, 30);

      const nextGrammar = Array.from(
        new Set([
          ...draftSession.grammarTopics,
          ...(Array.isArray(result.meta.grammarTopics) ? result.meta.grammarTopics : []),
        ]),
      ).slice(0, 20);

      const finalSession: SenseiSessionDoc = {
        ...draftSession,
        topicStudied: result.meta.detectedTopic || draftSession.topicStudied || modeCfg.label,
        messages: [...draftSession.messages, assistantMsg].slice(-40),
        newVocabulary: nextVocab,
        grammarTopics: nextGrammar,
        durationMinutes: Math.max(
          draftSession.durationMinutes,
          Math.max(1, Math.round((Date.now() - sessionStartMs) / 60000)),
        ),
        updatedAt: new Date().toISOString(),
      };

      setStreamingText('');
      setActiveSession(finalSession);
      void persistSession(finalSession);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' || controller.signal.aborted) {
        setActiveSession(priorSession);
        return;
      }
      const apiErr = err as SenseiChatApiError;
      if (apiErr.code === 'GEMINI_NOT_CONFIGURED') {
        setStatus({ configured: false, model: 'gemini-helium', message: apiErr.message });
      }
      setActiveSession(priorSession);
      setStreamingText('');
      setErrorState({
        message: apiErr.message || 'JTJ Sensei could not reply right now.',
        retryText: trimmed,
      });
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      inFlightRef.current = false;
      setSending(false);
    }
  };

  const handleSelectQuizAnswer = async (
    messageId: string,
    selectedKey: string,
    isCorrect: boolean,
  ) => {
    if (!activeSession) return;
    const nextMessages = activeSession.messages.map((m) => {
      if (m.id !== messageId) return m;
      const meta: SenseiReplyMeta = parseSenseiMeta(m.metaJson);
      if (meta.answeredKey) return m;
      return {
        ...m,
        metaJson: serializeSenseiMeta({
          ...meta,
          answeredKey: selectedKey,
          answeredCorrectly: isCorrect,
        }),
      };
    });

    const nextSession: SenseiSessionDoc = {
      ...activeSession,
      messages: nextMessages,
      exercisesAttempted: activeSession.exercisesAttempted + 1,
      correctAnswers: activeSession.correctAnswers + (isCorrect ? 1 : 0),
      durationMinutes: Math.max(activeSession.durationMinutes, elapsedMinutes, 1),
      updatedAt: new Date().toISOString(),
    };
    setActiveSession(nextSession);
    void persistSession(nextSession);
  };

  const openLogModal = () => {
    if (!activeSession) return;
    const modeCfg = getModeConfig(activeSession.mode);
    const dur = Math.max(activeSession.durationMinutes, elapsedMinutes, 5);
    setLogTopic(modeCfg.defaultTopic);
    setLogDate(toLocalDateString());
    setLogDuration(dur);
    setLogActivity(
      activeSession.topicStudied
        ? `JTJ Sensei (${modeCfg.label}): ${activeSession.topicStudied}`
        : `JTJ Sensei — ${modeCfg.label}`,
    );
    setLogVocab(activeSession.newVocabulary.join(', '));
    setLogGrammar(activeSession.grammarTopics.join(', '));
    setLogNotes(
      activeSession.exercisesAttempted > 0
        ? `Exercises: ${activeSession.correctAnswers}/${activeSession.exercisesAttempted} correct.`
        : '',
    );
    setLogModalOpen(true);
  };

  const handleConfirmLogSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || !logActivity.trim()) return;
    setLogSaving(true);

    const noteParts: string[] = [];
    if (logVocab.trim()) noteParts.push(`Vocabulary: ${logVocab.trim()}`);
    if (logGrammar.trim()) noteParts.push(`Grammar: ${logGrammar.trim()}`);
    if (activeSession.exercisesAttempted > 0) {
      noteParts.push(
        `Exercises: ${activeSession.correctAnswers}/${activeSession.exercisesAttempted} correct`,
      );
    }
    if (logNotes.trim()) noteParts.push(logNotes.trim());

    const ok = await addStudyLog({
      date: logDate,
      duration: Math.max(1, Math.min(600, Number(logDuration) || 10)),
      topic: logTopic,
      completedActivity: logActivity.trim().slice(0, 200),
      personalNotes: noteParts.join(' · ').slice(0, 1000),
    });

    if (ok) {
      const updated: SenseiSessionDoc = {
        ...activeSession,
        durationMinutes: Math.max(1, Math.min(600, Number(logDuration) || 10)),
        loggedToStudyLog: true,
        updatedAt: new Date().toISOString(),
      };
      setActiveSession(updated);
      void persistSession(updated);
      setLogModalOpen(false);
    }
    setLogSaving(false);
  };

  const unconfiguredNotice =
    !statusLoading && status && !status.configured ? (
      <div className="rounded-xl border border-[#C83D35]/40 bg-[#FBF0F2] p-4 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-[#C83D35] shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs">
          <div className="font-serif font-semibold text-[#24344D] text-sm">
            JTJ Sensei is waiting for Gemini configuration
          </div>
          <p className="text-[#5C5B56] leading-relaxed">
            {status.message ||
              'An administrator must set GEMINI_API_KEY on the server before live tutoring can begin.'}
          </p>
        </div>
      </div>
    ) : null;

  // ---------------------------------------------------------------------------
  // SENSEI LANDING EXPERIENCE — Dedicated Editorial Japanese Learning Studio
  // ---------------------------------------------------------------------------
  if (view === 'hub' || !activeSession) {
    const latestSession = sessions[0] ?? null;
    return (
      <div className="space-y-10 animate-fade-in">
        {/* 1. Introductory Hero Section */}
        <section className="relative overflow-hidden rounded-2xl border border-[#E2DACB] bg-[#F7F3EA]">
          <ImageWithFallback
            src={SENSEI_DOJO_HERO_IMAGE}
            alt="Minimalist Japanese study desk with calligraphy brush, open notebook, indigo book, and sakura branch"
            loading="eager"
            className="absolute inset-0 w-full h-full object-cover object-right"
            fallbackLabel="JTJ Sensei"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#F7F3EA] via-[#F7F3EA]/92 to-[#F7F3EA]/35 sm:to-transparent"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#F7F3EA]/80 via-transparent to-transparent sm:hidden"
            aria-hidden="true"
          />

          <div className="relative z-10 px-6 py-9 sm:px-10 sm:py-12 lg:py-14 flex items-center justify-between gap-8">
            <div className="max-w-xl space-y-4">
              <div className="flex items-center gap-3">
                <img
                  src={SENSEI_AVATAR_IMAGE}
                  alt="JTJ Sensei portrait"
                  loading="eager"
                  className="w-11 h-11 rounded-full object-cover border border-[#E2DACB] bg-white shrink-0"
                />
                <div className="text-xs text-[#5C5B56]">
                  <span className="font-serif text-[#C83D35] tracking-[0.14em]">
                    こんにちは、{firstName}さん
                  </span>
                </div>
              </div>

              <div>
                <h1 className="font-serif text-[clamp(2rem,4vw,3rem)] font-semibold text-[#24344D] leading-[1.1] tracking-tight">
                  JTJ Sensei <span className="text-[#C83D35] font-normal">先生</span>
                </h1>
                <p className="mt-2 font-serif text-base sm:text-lg text-[#24344D]/85 italic">
                  Your personal companion on the journey to Japanese.
                </p>
              </div>

              <p className="text-sm sm:text-[15px] text-[#5C5B56] leading-[1.75] max-w-[56ch]">
                Every new language begins with a single word. Whether you&apos;re starting with
                Hiragana or preparing for JLPT N1, JTJ Sensei is here to guide your journey, one
                step at a time.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C5B56]">
                <span>
                  Current level:{' '}
                  <strong className="font-semibold text-[#24344D]">
                    {progress.currentJLPTLevel}
                  </strong>
                </span>
                <span aria-hidden="true" className="text-[#CFC6B4]">·</span>
                <span>
                  Target:{' '}
                  <strong className="font-semibold text-[#C83D35]">
                    JLPT {progress.targetJLPTLevel}
                  </strong>
                </span>
                <span aria-hidden="true" className="text-[#CFC6B4]">·</span>
                <span className="tabular-nums">{sessions.length} saved sessions</span>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => openModeWorkspace(latestSession?.mode ?? 'conversation')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] hover:bg-[#1B283C] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Begin a study session</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                {latestSession && (
                  <button
                    type="button"
                    onClick={() => openSavedSession(latestSession)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#24344D] bg-white/90 hover:bg-white border border-[#E2DACB] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <History className="w-3.5 h-3.5 text-[#7A8972]" />
                    <span>Resume last session</span>
                  </button>
                )}
              </div>
            </div>

            <div className="hidden lg:flex flex-col items-center gap-3 pr-2 select-none" aria-hidden="true">
              <div className="writing-vertical font-serif text-xs text-[#24344D]/75 tracking-[0.26em]">
                一歩ずつ進む
              </div>
              <HankoStamp char="学" size="sm" />
            </div>
          </div>
        </section>

        {unconfiguredNotice}

        {/* 2. Five Learning Modes */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b border-[#E2DACB]">
            <div>
              <div className="font-serif text-xs tracking-[0.16em] text-[#C83D35]">
                学び方を選ぶ
              </div>
              <h2 className="mt-1 font-serif text-2xl font-semibold text-[#24344D]">
                Choose your learning studio
              </h2>
            </div>
            <p className="text-xs text-[#5C5B56] max-w-sm">
              Each studio adapts its lessons, examples, and exercises to your saved progress.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {TUTOR_MODES.map((m, idx) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => openModeWorkspace(m.id)}
                  className="paper-card rounded-2xl p-6 text-left hover:border-[#C83D35]/50 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer flex flex-col justify-between group min-h-[224px]"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] border border-[#E2DACB] flex items-center justify-center text-[#24344D] group-hover:bg-[#C83D35] group-hover:border-[#C83D35] group-hover:text-[#F7F3EA] transition-colors">
                        <Icon className="w-5 h-5" strokeWidth={1.75} />
                      </div>
                      <HankoStamp char={m.stampChar} size="sm" />
                    </div>

                    <div>
                      <div className="text-[11px] font-serif text-[#828078] tracking-[0.12em]">
                        0{idx + 1} · {m.jpLabel}
                      </div>
                      <h3 className="mt-1 font-serif text-[19px] font-semibold text-[#24344D] leading-snug">
                        {m.label}
                      </h3>
                      <p className="mt-2 text-[13px] text-[#5C5B56] leading-relaxed">
                        {m.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 pt-3.5 border-t border-[#ECE5D8] flex items-center justify-between text-xs font-semibold text-[#C83D35]">
                    <span>{m.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </div>
                </button>
              );
            })}

            {/* Quiet 6th Balance Panel: Your Personal Learning Snapshot */}
            <div className="rounded-2xl border border-[#E2DACB] seigaiha-indigo p-6 flex flex-col justify-between text-[#F7F3EA] min-h-[224px]">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-serif text-xs tracking-[0.16em] text-[#E9B9C2]">
                    あなたの記録
                  </span>
                  <SakuraBlossom size={20} className="opacity-90" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-semibold leading-snug">
                    Personalized to your journal
                  </h3>
                  <p className="mt-1.5 text-xs text-[#F7F3EA]/78 leading-relaxed">
                    Sensei references only the progress needed for your chosen studio — keeping
                    replies fast and focused.
                  </p>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[#F7F3EA]/18 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-[#F7F3EA]">
                    {progress.hiraganaProgress.learned}/46
                  </div>
                  <div className="text-[10.5px] text-[#F7F3EA]/65">Hiragana</div>
                </div>
                <div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-[#F7F3EA]">
                    {progress.kanjiProgress.learned}
                  </div>
                  <div className="text-[10.5px] text-[#F7F3EA]/65">Kanji</div>
                </div>
                <div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-[#F7F3EA]">
                    {progress.vocabularyProgress.learned}
                  </div>
                  <div className="text-[10.5px] text-[#F7F3EA]/65">Words</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <JournalDivider label="学習履歴" />

        {/* 3. Organized Conversation History */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#24344D]">
                Saved Conversations
              </h2>
              <p className="text-xs text-[#5C5B56] mt-0.5">
                Private study sessions stored exclusively under your account.
              </p>
            </div>

            {sessions.length > 0 && (
              <div className="flex items-center gap-1 p-1 bg-[#EFE9DC] border border-[#E2DACB] rounded-lg overflow-x-auto no-scrollbar flex-nowrap w-full sm:w-fit">
                <button
                  type="button"
                  onClick={() => setHistoryFilter('all')}
                  className={`px-3 py-1.5 text-[11.5px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    historyFilter === 'all'
                      ? 'bg-white text-[#24344D] shadow-xs'
                      : 'text-[#5C5B56] hover:text-[#24344D]'
                  }`}
                >
                  All ({sessions.length})
                </button>
                {TUTOR_MODES.map((m) => {
                  const count = sessions.filter((s) => s.mode === m.id).length;
                  if (count === 0) return null;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setHistoryFilter(m.id)}
                      className={`px-3 py-1.5 text-[11.5px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        historyFilter === m.id
                          ? 'bg-white text-[#24344D] shadow-xs'
                          : 'text-[#5C5B56] hover:text-[#24344D]'
                      }`}
                    >
                      {m.label.split(' ')[0]} ({count})
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="paper-card rounded-2xl overflow-hidden">
            {sessionsLoading ? (
              <div className="p-8 text-center text-xs text-[#828078] flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#C83D35]" />
                <span>Loading your saved conversations…</span>
              </div>
            ) : filteredSessions.length === 0 ? (
              <div className="p-8 sm:p-10 text-center space-y-2">
                <p className="font-serif text-sm font-medium text-[#24344D]">
                  No saved conversations yet
                </p>
                <p className="text-xs text-[#5C5B56] max-w-md mx-auto leading-relaxed">
                  Select any learning studio above to begin your first lesson. Your exchanges,
                  vocabulary notes, and quiz results will stay organized here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#ECE5D8]">
                {filteredSessions.map((s) => {
                  const cfg = getModeConfig(s.mode);
                  return (
                    <div
                      key={s.id}
                      className="px-4 sm:px-6 py-4 flex items-center justify-between gap-3 hover:bg-[#FAF7F2] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => openSavedSession(s)}
                        className="flex items-center gap-3.5 text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <HankoStamp char={cfg.stampChar} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="font-serif text-sm font-semibold text-[#24344D] truncate">
                            {s.title}
                          </div>
                          <div className="mt-0.5 text-[11.5px] text-[#828078] flex flex-wrap items-center gap-x-2">
                            <span className="text-[#5C5B56]">{cfg.label}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{s.messages.length} msgs</span>
                            {formatSessionDate(s.updatedAt) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{formatSessionDate(s.updatedAt)}</span>
                              </>
                            )}
                            {s.loggedToStudyLog && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#7A8972] font-medium">Logged</span>
                              </>
                            )}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openSavedSession(s)}
                          className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#24344D] hover:text-[#C83D35] cursor-pointer whitespace-nowrap"
                        >
                          <span>Continue</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSession(s.id)}
                          className="p-2 text-[#828078] hover:text-[#C83D35] cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md hover:bg-[#FBF0F2]"
                          aria-label="Delete session"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // IMMERSIVE LEARNING WORKSPACE — Dedicated Rail + Calm Study Canvas
  // ---------------------------------------------------------------------------
  const modeCfg = getModeConfig(activeSession.mode);
  const jlptCategory = (
    JLPT_CATEGORIES.includes(activeSession.jlptCategory as JlptPracticeCategory)
      ? activeSession.jlptCategory
      : 'Vocabulary'
  ) as JlptPracticeCategory;
  const effectiveDuration = Math.max(
    activeSession.durationMinutes,
    elapsedMinutes,
    activeSession.messages.length > 0 ? 1 : 0,
  );
  const latestAssistantId = [...activeSession.messages]
    .reverse()
    .find((m) => m.role === 'assistant')?.id;
  const starters = modeCfg.starters(progress.targetJLPTLevel, jlptCategory);

  const railContent = (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-[#E2DACB] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={SENSEI_AVATAR_IMAGE}
            alt="JTJ Sensei"
            loading="lazy"
            className="w-9 h-9 rounded-full object-cover border border-[#E2DACB] shrink-0"
          />
          <div className="min-w-0">
            <div className="font-serif text-sm font-semibold text-[#24344D] truncate">
              JTJ Sensei <span className="text-[#C83D35]">先生</span>
            </div>
            <div className="text-[11px] text-[#828078] truncate">
              {progress.currentJLPTLevel} → JLPT {progress.targetJLPTLevel}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileRailOpen(false)}
          className="lg:hidden p-1.5 text-[#5C5B56] hover:text-[#24344D] cursor-pointer"
          aria-label="Close studio menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-5">
        {/* Studios */}
        <div className="space-y-1">
          <div className="px-2 pb-1 text-[11px] font-serif text-[#828078] tracking-[0.08em]">
            Learning Studios
          </div>
          {TUTOR_MODES.map((m) => {
            const Icon = m.icon;
            const active = m.id === activeSession.mode;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => openModeWorkspace(m.id)}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#24344D] font-semibold border border-[#E2DACB] shadow-2xs'
                    : 'text-[#5C5B56] hover:bg-white/70 hover:text-[#24344D] border border-transparent'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#C83D35]' : 'text-[#828078]'}`}
                />
                <span className="truncate flex-1">{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Saved Sessions */}
        <div className="space-y-1.5">
          <div className="px-2 flex items-center justify-between text-[11px] font-serif text-[#828078]">
            <span>History</span>
            <span className="font-mono tabular-nums">{sessions.length}</span>
          </div>
          {sessions.length === 0 ? (
            <p className="px-2 text-[11px] text-[#828078] leading-relaxed">
              Your lessons will appear here once you send a message.
            </p>
          ) : (
            <div className="space-y-1">
              {sessions.slice(0, 12).map((s) => {
                const isCurrent = s.id === activeSession.id;
                const cfg = getModeConfig(s.mode);
                return (
                  <div
                    key={s.id}
                    className={`flex items-center gap-1 rounded-lg px-2 py-1.5 transition-colors ${
                      isCurrent
                        ? 'bg-white border border-[#E2DACB]'
                        : 'hover:bg-white/60 border border-transparent'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => openSavedSession(s)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="text-[11.5px] font-medium text-[#24344D] truncate">
                        {s.title}
                      </div>
                      <div className="text-[10px] text-[#828078] truncate">
                        {cfg.jpLabel} · {s.messages.length} msgs
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSession(s.id)}
                      className="p-1.5 text-[#828078] hover:text-[#C83D35] cursor-pointer shrink-0 rounded hover:bg-[#FBF0F2]"
                      aria-label="Delete session"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="p-3 border-t border-[#E2DACB] space-y-2 shrink-0">
        <button
          type="button"
          onClick={() => openModeWorkspace(activeSession.mode, jlptCategory)}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] hover:bg-[#1B283C] rounded-lg transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Conversation</span>
        </button>
        <button
          type="button"
          onClick={returnToModes}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#5C5B56] hover:text-[#24344D] hover:bg-white rounded-lg transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>All Studios</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4 animate-fade-in">
      {unconfiguredNotice}

      <div
        ref={workspaceRef}
        className="paper-card rounded-2xl overflow-hidden grid lg:grid-cols-12 h-[calc(100dvh-10rem)] min-h-[460px] max-h-[780px] sm:h-[680px] lg:h-[720px]"
      >
        {/* Desktop Studio Sidebar */}
        <aside className="hidden lg:flex lg:col-span-3 flex-col bg-[#FAF7F2] border-r border-[#E2DACB] min-h-0">
          {railContent}
        </aside>

        {/* Mobile History / Studio Drawer */}
        {mobileRailOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-[#24344D]/35 backdrop-blur-[1px]"
              onClick={() => setMobileRailOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative w-[290px] max-w-[85vw] h-[100dvh] bg-[#FAF7F2] border-r border-[#E2DACB] z-10 flex flex-col animate-fade-in">
              {railContent}
            </aside>
          </div>
        )}

        {/* Right Immersive Learning Canvas */}
        <div className="lg:col-span-9 flex flex-col min-w-0 min-h-0 bg-[#F7F3EA]">
          {/* Focused Workspace Toolbar */}
          <div className="px-3.5 sm:px-6 py-3 border-b border-[#E2DACB] bg-white/90 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileRailOpen(true)}
                className="lg:hidden p-1.5 -ml-1 rounded-md text-[#24344D] hover:bg-[#EFE9DC] cursor-pointer shrink-0"
                aria-label="Open studios and history"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
              <HankoStamp char={modeCfg.stampChar} size="sm" />
              <div className="min-w-0">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-serif text-sm sm:text-[15px] font-semibold text-[#24344D] truncate">
                    {modeCfg.label}
                  </span>
                  <span className="hidden sm:inline text-[11px] font-serif text-[#828078]">
                    {modeCfg.jpLabel}
                  </span>
                </div>
                <div className="text-[10.5px] text-[#828078] truncate">
                  {progress.currentJLPTLevel} → JLPT {progress.targetJLPTLevel}
                  {lastLatencyMs !== null && (
                    <span className="font-mono ml-1.5">({(lastLatencyMs / 1000).toFixed(1)}s)</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {activeSession.mode === 'jlpt' && (
                <select
                  value={jlptCategory}
                  onChange={(e) =>
                    openModeWorkspace('jlpt', e.target.value as JlptPracticeCategory)
                  }
                  className="px-2.5 py-1 text-[11px] font-medium bg-[#FAF7F2] border border-[#E2DACB] rounded-md text-[#24344D]"
                  aria-label="JLPT Practice Category"
                >
                  {JLPT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      JLPT {progress.targetJLPTLevel} · {cat}
                    </option>
                  ))}
                </select>
              )}
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-[#5C5B56] mr-1 tabular-nums">
                <Clock className="w-3 h-3 text-[#7A8972]" />
                {effectiveDuration}m
              </span>
              <button
                type="button"
                onClick={() =>
                  setActiveSession({
                    ...activeSession,
                    includeRomaji: !activeSession.includeRomaji,
                  })
                }
                className={`text-[11px] font-semibold px-2.5 py-1 rounded-md border cursor-pointer transition-colors whitespace-nowrap ${
                  activeSession.includeRomaji
                    ? 'bg-[#EEF1EC] text-[#24344D] border-[#7A8972]/60'
                    : 'bg-white text-[#828078] border-[#E2DACB]'
                }`}
              >
                Romaji {activeSession.includeRomaji ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveSession({
                    ...activeSession,
                    includeEnglish: !activeSession.includeEnglish,
                  })
                }
                className={`text-[11px] font-semibold px-2.5 py-1 rounded-md border cursor-pointer transition-colors whitespace-nowrap ${
                  activeSession.includeEnglish
                    ? 'bg-[#EEF1EC] text-[#24344D] border-[#7A8972]/60'
                    : 'bg-white text-[#828078] border-[#E2DACB]'
                }`}
              >
                English {activeSession.includeEnglish ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() => openModeWorkspace(activeSession.mode, jlptCategory)}
                className="p-1.5 text-[#5C5B56] hover:text-[#C83D35] bg-white border border-[#E2DACB] rounded-md cursor-pointer"
                title="Start fresh conversation"
                aria-label="Reset conversation"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={returnToModes}
                className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#24344D] bg-white border border-[#E2DACB] rounded-md cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Modes</span>
              </button>
            </div>
          </div>

          {/* Conversation Canvas */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5 washi-surface">
            {activeSession.messages.length === 0 && !sending ? (
              <div className="min-h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto py-6 space-y-6">
                <div className="space-y-3">
                  <div className="relative inline-block">
                    <img
                      src={SENSEI_AVATAR_IMAGE}
                      alt="JTJ Sensei"
                      loading="lazy"
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-2 border-[#E2DACB] bg-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <p className="font-serif text-xs tracking-[0.16em] text-[#C83D35]">
                      こんにちは、{firstName}さん
                    </p>
                    <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#24344D]">
                      Welcome to {modeCfg.label}
                    </h3>
                    <p className="text-xs sm:text-[13.5px] text-[#5C5B56] leading-relaxed">
                      I&apos;ll tailor every lesson to your current level (
                      <strong className="text-[#24344D] font-medium">
                        {progress.currentJLPTLevel}
                      </strong>
                      ) and target (
                      <strong className="text-[#C83D35] font-medium">
                        JLPT {progress.targetJLPTLevel}
                      </strong>
                      ) — guiding you clearly, one step at a time.
                    </p>
                  </div>
                </div>

                <div className="w-full space-y-2.5 text-left">
                  <div className="text-[11px] font-serif text-[#828078] text-center tracking-[0.1em]">
                    Suggested prompts
                  </div>
                  {starters.map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => void handleSendMessage(prompt)}
                      disabled={sending || (status !== null && !status.configured)}
                      className="w-full text-left px-4 py-3 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#E2DACB] hover:border-[#C83D35]/45 text-[13px] text-[#24344D] transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-between gap-3 group"
                    >
                      <span className="leading-snug">{prompt}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#828078] group-hover:text-[#C83D35] shrink-0 transition-transform group-hover:translate-x-0.5" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {activeSession.messages.map((msg) => (
                  <SenseiMessageBubble
                    key={msg.id}
                    message={msg}
                    includeRomaji={activeSession.includeRomaji}
                    includeEnglish={activeSession.includeEnglish}
                    onSelectAnswer={handleSelectQuizAnswer}
                    isLatestAssistant={msg.id === latestAssistantId && !sending}
                    onQuickReply={sending ? undefined : (text) => void handleSendMessage(text)}
                  />
                ))}

                {/* Live streaming tutor bubble */}
                {sending && (
                  <div className="flex items-start gap-3">
                    <img
                      src={SENSEI_AVATAR_IMAGE}
                      alt="JTJ Sensei"
                      className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover border border-[#E2DACB] shrink-0 mt-0.5 bg-white"
                    />
                    <div className="bg-white border border-[#E2DACB] rounded-2xl rounded-tl-sm px-4 py-3.5 sm:px-5 sm:py-4 max-w-[88%] text-[13.5px] leading-[1.75] text-[#292A28]">
                      {streamingText ? (
                        <span className="whitespace-pre-wrap">{streamingText}</span>
                      ) : (
                        <span className="inline-flex items-center gap-2 text-xs text-[#5C5B56]">
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C83D35]" />
                          <span>JTJ Sensei is preparing your lesson…</span>
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Helpful Error & Retry Strip */}
          {errorState && (
            <div className="mx-4 sm:mx-6 mb-2 rounded-xl border border-[#E9B9C2] bg-[#FBF0F2] px-3.5 py-2.5 text-xs text-[#C83D35] flex items-center justify-between gap-3">
              <div className="flex items-start gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{errorState.message}</span>
              </div>
              {errorState.retryText && (
                <button
                  type="button"
                  onClick={() => void handleSendMessage(errorState.retryText)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-white border border-[#C83D35]/40 text-[#C83D35] rounded-md cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          {/* Calm Pinned Message Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendMessage();
            }}
            className="p-3 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#E2DACB] bg-white space-y-2 shrink-0"
          >
            <div className="flex items-end gap-2.5">
              <textarea
                ref={composerRef}
                rows={2}
                maxLength={2000}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onFocus={() => {
                  window.setTimeout(() => {
                    composerRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                  }, 120);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
                placeholder={
                  status && !status.configured
                    ? 'Waiting for administrator Gemini API setup…'
                    : 'Write to JTJ Sensei in Japanese or English…'
                }
                disabled={sending || (status !== null && !status.configured)}
                className="flex-1 min-w-0 px-3.5 py-2.5 text-base sm:text-[13.5px] bg-[#FAF7F2] border border-[#E2DACB] rounded-xl resize-none focus:bg-white focus:border-[#24344D] transition-colors disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={sending || !input.trim() || (status !== null && !status.configured)}
                className="inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] px-4 py-3 text-xs font-semibold text-[#F7F3EA] bg-[#C83D35] hover:bg-[#AA3029] rounded-xl transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                aria-label="Send message to JTJ Sensei"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">Send</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#828078]">
              <span className="tabular-nums">
                Exercises:{' '}
                <strong className="text-[#24344D]">
                  {activeSession.correctAnswers}/{activeSession.exercisesAttempted}
                </strong>
                {activeSession.newVocabulary.length > 0 && (
                  <> · {activeSession.newVocabulary.length} vocab noted</>
                )}
                {activeSession.grammarTopics.length > 0 && (
                  <> · {activeSession.grammarTopics.length} grammar noted</>
                )}
              </span>
              {activeSession.messages.length > 0 && (
                <button
                  type="button"
                  onClick={openLogModal}
                  className="font-semibold text-[#24344D] hover:text-[#C83D35] cursor-pointer"
                >
                  {activeSession.loggedToStudyLog
                    ? 'Saved to Study Log · Log again'
                    : 'Save Session to Study Log →'}
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      {/* Explicit Study Log Confirmation Modal */}
      <Modal
        open={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        title="Save Sensei session to Study Log"
        subtitle="Review what you completed. Progress counters in My Progress remain under your manual control."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleConfirmLogSession} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Date</label>
              <input
                type="date"
                required
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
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
                className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Topic</label>
              <select
                value={logTopic}
                onChange={(e) => setLogTopic(e.target.value as StudyTopic)}
                className="w-full px-2.5 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
              >
                {STUDY_TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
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
              className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">
                New vocabulary learned
              </label>
              <input
                type="text"
                maxLength={300}
                value={logVocab}
                onChange={(e) => setLogVocab(e.target.value)}
                placeholder="e.g. 食べる, 勉強"
                className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">
                Grammar topics completed
              </label>
              <input
                type="text"
                maxLength={300}
                value={logGrammar}
                onChange={(e) => setLogGrammar(e.target.value)}
                placeholder="e.g. 〜てもいい"
                className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#24344D] mb-1">Personal notes</label>
            <textarea
              rows={2}
              maxLength={400}
              value={logNotes}
              onChange={(e) => setLogNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg resize-none"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setLogModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#24344D] border border-[#E2DACB] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={logSaving}
              className="px-4 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#C83D35] hover:bg-[#AA3029] rounded-lg cursor-pointer disabled:opacity-60"
            >
              {logSaving ? 'Saving…' : 'Confirm & Save'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
