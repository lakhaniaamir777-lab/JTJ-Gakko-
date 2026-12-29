import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  JapaneseLevel,
  JapaneseProgressDoc,
  JlptPracticeCategory,
  JlptTarget,
  SenseiLearningContext,
  SenseiMessage,
  SenseiMode,
  SenseiReplyMeta,
  SenseiSessionDoc,
  SenseiStatusResponse,
  StudyLogEntry,
  UserProfile,
} from '../types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { clampNumber, clipString, LIMITS, makeDocId } from './firestoreValidation';

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function buildSenseiLearningContext(
  user: UserProfile,
  progress: JapaneseProgressDoc,
  studyLogs: StudyLogEntry[],
): SenseiLearningContext {
  const firstName = (user.name || 'Student').trim().split(/\s+/)[0] || 'Student';
  const recentTopics = Array.from(
    new Set(
      studyLogs
        .slice(0, 6)
        .map((l) => `${l.topic}${l.completedActivity ? `: ${l.completedActivity.slice(0, 28)}` : ''}`)
        .filter(Boolean),
    ),
  ).slice(0, 4);

  return {
    memberFirstName: clipString(firstName, 40),
    currentJLPTLevel: progress.currentJLPTLevel,
    targetJLPTLevel: progress.targetJLPTLevel,
    hiraganaLearned: progress.hiraganaProgress.learned,
    hiraganaTotal: progress.hiraganaProgress.total,
    katakanaLearned: progress.katakanaProgress.learned,
    katakanaTotal: progress.katakanaProgress.total,
    kanjiLearned: progress.kanjiProgress.learned,
    kanjiGoal: progress.kanjiProgress.goal,
    vocabularyLearned: progress.vocabularyProgress.learned,
    vocabularyTarget: progress.vocabularyProgress.target,
    grammarCompleted: progress.grammarProgress.completed,
    grammarTotal: progress.grammarProgress.total,
    currentGrammarLesson: clipString(progress.grammarProgress.currentLesson, 80),
    listeningSessions: progress.listeningProgress.sessionsCompleted,
    readingSessions: progress.readingProgress.sessionsCompleted,
    recentTopics,
    learningGoals: clipString(user.learningGoals, 140),
  };
}

/** Sends only the mode-relevant subset of learning context to minimize prompt size & latency */
function sliceContextForMode(
  mode: SenseiMode,
  ctx: SenseiLearningContext,
): Partial<SenseiLearningContext> {
  const base: Partial<SenseiLearningContext> = {
    memberFirstName: ctx.memberFirstName,
    currentJLPTLevel: ctx.currentJLPTLevel,
    targetJLPTLevel: ctx.targetJLPTLevel,
    recentTopics: ctx.recentTopics.slice(0, 3),
    learningGoals: ctx.learningGoals,
  };
  if (mode === 'conversation') {
    return { ...base, hiraganaLearned: ctx.hiraganaLearned, katakanaLearned: ctx.katakanaLearned };
  }
  if (mode === 'grammar') {
    return {
      ...base,
      grammarCompleted: ctx.grammarCompleted,
      grammarTotal: ctx.grammarTotal,
      currentGrammarLesson: ctx.currentGrammarLesson,
    };
  }
  if (mode === 'vocabulary') {
    return { ...base, vocabularyLearned: ctx.vocabularyLearned, vocabularyTarget: ctx.vocabularyTarget };
  }
  if (mode === 'kanji') {
    return { ...base, kanjiLearned: ctx.kanjiLearned, kanjiGoal: ctx.kanjiGoal };
  }
  return {
    ...base,
    hiraganaLearned: ctx.hiraganaLearned,
    kanjiLearned: ctx.kanjiLearned,
    vocabularyLearned: ctx.vocabularyLearned,
    grammarCompleted: ctx.grammarCompleted,
  };
}

export function parseSenseiMeta(metaJson: string): SenseiReplyMeta {
  if (!metaJson) return {};
  try {
    const parsed = JSON.parse(metaJson) as unknown;
    return typeof parsed === 'object' && parsed !== null ? (parsed as SenseiReplyMeta) : {};
  } catch {
    return {};
  }
}

export function serializeSenseiMeta(meta: SenseiReplyMeta): string {
  try {
    const raw = JSON.stringify(meta);
    if (raw.length <= LIMITS.SENSEI_META_JSON) return raw;
    return JSON.stringify({
      japaneseText: meta.japaneseText,
      romaji: meta.romaji,
      englishTranslation: meta.englishTranslation,
      detectedTopic: meta.detectedTopic,
      encouragement: meta.encouragement,
    }).slice(0, LIMITS.SENSEI_META_JSON);
  } catch {
    return '{}';
  }
}

// Cache /api/sensei/status for 60s to avoid redundant status checks when switching tabs
let cachedStatus: { value: SenseiStatusResponse; fetchedAt: number } | null = null;
const STATUS_TTL_MS = 60_000;

export async function fetchSenseiStatus(force = false): Promise<SenseiStatusResponse> {
  if (!force && cachedStatus && Date.now() - cachedStatus.fetchedAt < STATUS_TTL_MS) {
    return cachedStatus.value;
  }
  try {
    const res = await fetch('/api/sensei/status', { method: 'GET' });
    if (!res.ok) {
      return {
        configured: false,
        model: 'gemini-helium',
        message: 'Could not verify server-side Gemini status right now.',
      };
    }
    const data = (await res.json()) as SenseiStatusResponse;
    const value: SenseiStatusResponse = {
      configured: Boolean(data.configured),
      model: typeof data.model === 'string' ? data.model : 'gemini-helium',
      message: data.message,
    };
    cachedStatus = { value, fetchedAt: Date.now() };
    return value;
  } catch {
    return {
      configured: false,
      model: 'gemini-helium',
      message: 'The tutoring API server could not be reached right now.',
    };
  }
}

export interface SenseiChatApiError extends Error {
  status: number;
  code: string;
  retryAfterSeconds?: number;
}

function makeApiError(message: string, status = 500, code = 'REQUEST_FAILED'): SenseiChatApiError {
  const err = new Error(message) as SenseiChatApiError;
  err.status = status;
  err.code = code;
  return err;
}

export interface SenseiStreamResult {
  model: string;
  replyText: string;
  meta: SenseiReplyMeta;
  latencyMs?: number;
}

/** Streams JTJ Sensei's reply via SSE with AbortSignal cancellation support */
export async function streamSenseiTurn(params: {
  mode: SenseiMode;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  learningContext: SenseiLearningContext;
  includeRomaji: boolean;
  includeEnglish: boolean;
  jlptPracticeCategory: JlptPracticeCategory;
  signal?: AbortSignal;
  onDelta: (chunk: string) => void;
}): Promise<SenseiStreamResult> {
  const fbUser = auth.currentUser;
  if (!fbUser) {
    throw makeApiError('Please sign in to chat with JTJ Sensei.', 401, 'AUTH_REQUIRED');
  }

  const idToken = await fbUser.getIdToken();
  const res = await fetch('/api/sensei/chat', {
    method: 'POST',
    signal: params.signal,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      mode: params.mode,
      stream: true,
      messages: params.messages.slice(-8).map((m) => ({
        role: m.role,
        content: clipString(m.content, 1600),
      })),
      learningContext: sliceContextForMode(params.mode, params.learningContext),
      includeRomaji: params.includeRomaji,
      includeEnglish: params.includeEnglish,
      jlptPracticeCategory: params.jlptPracticeCategory,
    }),
  });

  const contentType = res.headers.get('content-type') ?? '';
  if (!res.ok) {
    let payload: Record<string, unknown> = {};
    try {
      payload = (await res.json()) as Record<string, unknown>;
    } catch {
      payload = {};
    }
    const err = makeApiError(
      typeof payload.error === 'string' && payload.error
        ? payload.error
        : 'JTJ Sensei could not respond right now. Please try again.',
      res.status,
      typeof payload.code === 'string' ? payload.code : 'REQUEST_FAILED',
    );
    if (typeof payload.retryAfterSeconds === 'number') {
      err.retryAfterSeconds = payload.retryAfterSeconds;
    }
    throw err;
  }

  // Fallback for non-SSE JSON responses
  if (!contentType.includes('text/event-stream') || !res.body) {
    const data = (await res.json()) as Record<string, unknown>;
    const replyText = typeof data.replyText === 'string' ? data.replyText : '';
    if (replyText) params.onDelta(replyText);
    return {
      model: typeof data.model === 'string' ? data.model : 'gemini-helium',
      replyText,
      meta: typeof data.meta === 'object' && data.meta !== null ? (data.meta as SenseiReplyMeta) : {},
      latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : undefined,
    };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';
  let finalResult: SenseiStreamResult | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIdx = buffer.indexOf('\n\n');
    while (sepIdx !== -1) {
      const rawBlock = buffer.slice(0, sepIdx);
      buffer = buffer.slice(sepIdx + 2);
      sepIdx = buffer.indexOf('\n\n');

      let eventType = 'message';
      let dataLine = '';
      for (const line of rawBlock.split('\n')) {
        if (line.startsWith('event:')) eventType = line.slice(6).trim();
        else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
      }
      if (!dataLine) continue;

      let data: Record<string, unknown>;
      try {
        data = JSON.parse(dataLine) as Record<string, unknown>;
      } catch {
        continue;
      }

      if (eventType === 'delta' && typeof data.text === 'string') {
        accumulated += data.text;
        params.onDelta(data.text);
      } else if (eventType === 'done') {
        finalResult = {
          model: typeof data.model === 'string' ? data.model : 'gemini-helium',
          replyText: typeof data.replyText === 'string' ? data.replyText : accumulated.trim(),
          meta:
            typeof data.meta === 'object' && data.meta !== null
              ? (data.meta as SenseiReplyMeta)
              : {},
          latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : undefined,
        };
      } else if (eventType === 'error') {
        throw makeApiError(
          typeof data.error === 'string' ? data.error : 'Stream interrupted. Please try again.',
          502,
          typeof data.code === 'string' ? data.code : 'STREAM_ERROR',
        );
      }
    }
  }

  if (finalResult) return finalResult;
  if (accumulated.trim()) {
    return { model: 'gemini-helium', replyText: accumulated.trim(), meta: {} };
  }
  throw makeApiError('JTJ Sensei returned an empty reply. Please try again.', 502, 'EMPTY_RESPONSE');
}

// ---------------------------------------------------------------------------
// Strictly owner-only Firestore session persistence
// Path: users/{uid}/senseiSessions/{sessionId}
// ---------------------------------------------------------------------------
function mapSenseiSession(id: string, data: Record<string, unknown>, fallbackUid: string): SenseiSessionDoc {
  const rawMessages = Array.isArray(data.messages) ? data.messages : [];
  const messages: SenseiMessage[] = rawMessages
    .slice(0, LIMITS.SENSEI_MAX_MESSAGES)
    .map((entry, idx) => {
      const m = (entry ?? {}) as Record<string, unknown>;
      return {
        id: typeof m.id === 'string' && m.id ? m.id : `msg-${idx}`,
        role: m.role === 'assistant' ? 'assistant' : 'user',
        text: typeof m.text === 'string' ? m.text : '',
        metaJson: typeof m.metaJson === 'string' ? m.metaJson : '{}',
        createdAt: typeof m.createdAt === 'string' ? m.createdAt : new Date().toISOString(),
      };
    });

  const modeRaw = data.mode;
  const mode: SenseiMode =
    modeRaw === 'grammar' ||
    modeRaw === 'vocabulary' ||
    modeRaw === 'kanji' ||
    modeRaw === 'jlpt' ||
    modeRaw === 'conversation'
      ? modeRaw
      : 'conversation';

  const exercisesAttempted =
    typeof data.exercisesAttempted === 'number' && data.exercisesAttempted >= 0
      ? Math.round(data.exercisesAttempted)
      : 0;
  const correctAnswers = Math.min(
    exercisesAttempted,
    typeof data.correctAnswers === 'number' && data.correctAnswers >= 0
      ? Math.round(data.correctAnswers)
      : 0,
  );

  return {
    id,
    uid: typeof data.uid === 'string' ? data.uid : fallbackUid,
    mode,
    title: typeof data.title === 'string' && data.title ? data.title : 'Japanese Practice',
    topicStudied: typeof data.topicStudied === 'string' ? data.topicStudied : '',
    jlptLevel: (typeof data.jlptLevel === 'string' ? data.jlptLevel : 'Beginner') as JapaneseLevel,
    targetJLPTLevel: (typeof data.targetJLPTLevel === 'string'
      ? data.targetJLPTLevel
      : 'N5') as JlptTarget,
    jlptCategory: typeof data.jlptCategory === 'string' ? data.jlptCategory : 'Vocabulary',
    includeRomaji: Boolean(data.includeRomaji),
    includeEnglish: data.includeEnglish !== false,
    messages,
    exercisesAttempted,
    correctAnswers,
    newVocabulary: Array.isArray(data.newVocabulary)
      ? data.newVocabulary.filter((v): v is string => typeof v === 'string').slice(0, LIMITS.SENSEI_VOCAB_MAX)
      : [],
    grammarTopics: Array.isArray(data.grammarTopics)
      ? data.grammarTopics.filter((g): g is string => typeof g === 'string').slice(0, LIMITS.SENSEI_GRAMMAR_MAX)
      : [],
    durationMinutes: typeof data.durationMinutes === 'number' ? Math.max(0, Math.round(data.durationMinutes)) : 0,
    loggedToStudyLog: Boolean(data.loggedToStudyLog),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

export function createDraftSenseiSession(
  uid: string,
  mode: SenseiMode,
  level: JapaneseLevel,
  target: JlptTarget,
  jlptCategory: JlptPracticeCategory,
): SenseiSessionDoc {
  const now = new Date().toISOString();
  const modeTitles: Record<SenseiMode, string> = {
    conversation: 'Conversation Practice',
    grammar: 'Grammar Lesson',
    vocabulary: 'Vocabulary Training',
    kanji: 'Kanji Practice',
    jlpt: `JLPT ${target} · ${jlptCategory}`,
  };
  return {
    id: makeDocId('sensei'),
    uid,
    mode,
    title: modeTitles[mode],
    topicStudied: '',
    jlptLevel: level,
    targetJLPTLevel: target,
    jlptCategory,
    includeRomaji: level === 'Beginner' || level === 'JLPT N5',
    includeEnglish: true,
    messages: [],
    exercisesAttempted: 0,
    correctAnswers: 0,
    newVocabulary: [],
    grammarTopics: [],
    durationMinutes: 0,
    loggedToStudyLog: false,
    createdAt: now,
    updatedAt: now,
  };
}

export async function fetchMySenseiSessions(uid: string): Promise<SenseiSessionDoc[]> {
  const path = `users/${uid}/senseiSessions`;
  try {
    const q = query(collection(db, path), where('uid', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapSenseiSession(d.id, d.data() as Record<string, unknown>, uid))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveMySenseiSession(
  uid: string,
  session: SenseiSessionDoc,
  isNew: boolean,
): Promise<SenseiSessionDoc> {
  const path = `users/${uid}/senseiSessions/${session.id}`;
  const messages = session.messages.slice(-LIMITS.SENSEI_MAX_MESSAGES).map((m) => ({
    id: clipString(m.id, 80) || makeDocId('m'),
    role: m.role === 'assistant' ? ('assistant' as const) : ('user' as const),
    text: clipString(m.text, LIMITS.SENSEI_MESSAGE_TEXT),
    metaJson: clipString(m.metaJson, LIMITS.SENSEI_META_JSON) || '{}',
    createdAt: clipString(m.createdAt, 40) || new Date().toISOString(),
  }));

  const exercisesAttempted = clampNumber(session.exercisesAttempted, 0, 500, 0);
  const correctAnswers = clampNumber(session.correctAnswers, 0, exercisesAttempted, 0);
  const newVocabulary = Array.from(
    new Set(session.newVocabulary.map((v) => clipString(v, 60)).filter(Boolean)),
  ).slice(0, LIMITS.SENSEI_VOCAB_MAX);
  const grammarTopics = Array.from(
    new Set(session.grammarTopics.map((g) => clipString(g, 60)).filter(Boolean)),
  ).slice(0, LIMITS.SENSEI_GRAMMAR_MAX);

  const payload = {
    uid,
    mode: session.mode,
    title: clipString(session.title, LIMITS.SENSEI_TITLE) || 'Japanese Practice',
    topicStudied: clipString(session.topicStudied, LIMITS.SENSEI_TOPIC),
    jlptLevel: session.jlptLevel,
    targetJLPTLevel: session.targetJLPTLevel,
    jlptCategory: clipString(session.jlptCategory, LIMITS.SENSEI_CATEGORY),
    includeRomaji: Boolean(session.includeRomaji),
    includeEnglish: Boolean(session.includeEnglish),
    messages,
    exercisesAttempted,
    correctAnswers,
    newVocabulary,
    grammarTopics,
    durationMinutes: clampNumber(session.durationMinutes, 0, 600, 0),
    loggedToStudyLog: Boolean(session.loggedToStudyLog),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, path), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        doc(db, path),
        {
          ...payload,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
    return {
      id: session.id,
      ...payload,
      createdAt: session.createdAt,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeMySenseiSession(uid: string, sessionId: string): Promise<void> {
  const path = `users/${uid}/senseiSessions/${sessionId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
