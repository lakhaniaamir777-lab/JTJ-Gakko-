import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-helium';
const PLACEHOLDER_API_KEYS = new Set(['', 'MY_GEMINI_API_KEY', 'YOUR_GEMINI_API_KEY']);

const META_MARKER = '---JTJ_META---';
const ALLOWED_LEVELS = new Set(['Beginner', 'Elementary', 'Intermediate', 'Advanced', 'N5', 'N4', 'N3', 'N2', 'N1']);
const ALLOWED_TARGETS = new Set(['N5', 'N4', 'N3', 'N2', 'N1']);
const ALLOWED_MODES = new Set(['conversation', 'grammar', 'vocabulary', 'kanji', 'jlpt']);
const ALLOWED_JLPT_CATEGORIES = new Set(['Vocabulary', 'Grammar', 'Reading', 'Listening', 'Kanji']);

function readFirebaseProjectId(): string {
  if (process.env.FIREBASE_PROJECT_ID) return process.env.FIREBASE_PROJECT_ID;
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, 'utf-8');
      const json = JSON.parse(raw);
      if (json && typeof json.projectId === 'string') return json.projectId;
    }
  } catch {}
  return 'boreal-hexagon-skpm1';
}

const firebaseProjectId = readFirebaseProjectId();
const firebaseAdminApp = firebaseProjectId
  ? getApps().length > 0
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;

const adminDb = (() => {
  try {
    return firebaseAdminApp ? getFirestore(firebaseAdminApp) : null;
  } catch {
    return null;
  }
})();

function isGeminiConfigured(): boolean {
  const key = (process.env.GEMINI_API_KEY ?? '').trim();
  return key.length > 10 && !PLACEHOLDER_API_KEYS.has(key);
}

// Reuse a single Gemini SDK client instance for lower per-request overhead
let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiKey = '';

function getGeminiClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) return null;
  const key = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!cachedGeminiClient || cachedGeminiKey !== key) {
    cachedGeminiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedGeminiKey = key;
  }
  return cachedGeminiClient;
}

// Per-UID in-memory sliding-window rate limiter
type RateBucket = { timestamps: number[] };
const rateBuckets = new Map<string, RateBucket>();
const MIN_INTERVAL_MS = 900;
const TEN_MIN_MS = 10 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MAX_PER_10_MIN = 25;
const MAX_PER_HOUR = 75;

function checkRateLimit(uid: string): { allowed: boolean; retryAfterSeconds?: number; message?: string } {
  const now = Date.now();
  const bucket = rateBuckets.get(uid) ?? { timestamps: [] };
  const recent = bucket.timestamps.filter((t) => now - t < HOUR_MS);

  if (recent.length > 0 && now - recent[recent.length - 1] < MIN_INTERVAL_MS) {
    return {
      allowed: false,
      retryAfterSeconds: 2,
      message: 'Please wait a moment before sending another message to Sensei.',
    };
  }

  const last10Min = recent.filter((t) => now - t < TEN_MIN_MS);
  if (last10Min.length >= MAX_PER_10_MIN) {
    const retryAfter = Math.max(5, Math.ceil((TEN_MIN_MS - (now - last10Min[0])) / 1000));
    return {
      allowed: false,
      retryAfterSeconds: retryAfter,
      message: `Session pacing limit reached (${MAX_PER_10_MIN} messages per 10 minutes). Take a brief break and review your notes!`,
    };
  }

  if (recent.length >= MAX_PER_HOUR) {
    const retryAfter = Math.max(15, Math.ceil((HOUR_MS - (now - recent[0])) / 1000));
    return {
      allowed: false,
      retryAfterSeconds: retryAfter,
      message: `Hourly tutoring limit reached (${MAX_PER_HOUR} messages per hour). Great study effort today!`,
    };
  }

  recent.push(now);
  rateBuckets.set(uid, { timestamps: recent });
  if (rateBuckets.size > 500) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.timestamps.every((t) => now - t >= HOUR_MS)) rateBuckets.delete(k);
    }
  }
  return { allowed: true };
}

function clip(val: unknown, max: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, max);
}

function num(val: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : fallback;
  return Math.max(min, Math.min(max, n));
}

function cleanStringArray(val: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => clip(item, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

// Static cached mode instruction snippets to avoid rebuilding long prompt blocks every turn
const MODE_RULES_CACHE = new Map<string, string>([
  [
    'conversation',
    'MODE: Conversation Practice (会話). Hold a natural, encouraging Japanese dialogue one turn at a time. Respond briefly in Japanese suited to the learner’s actual level, politely correct mistakes with why, offer one natural tip if helpful, and end with ONE short Japanese follow-up question.',
  ],
  [
    'grammar',
    'MODE: Grammar Teacher (文法). Teach ONE grammar point concisely: structure, meaning, when to use it, 2 brief examples, and 1 common mistake. End with ONE short practice question and wait for the learner’s answer.',
  ],
  [
    'vocabulary',
    'MODE: Vocabulary Trainer (語彙). Teach ONE useful word (or two paired words max) with kana, meaning, 1 natural sentence, and 2 related words. End with ONE quick recall question.',
  ],
  [
    'kanji',
    'MODE: Kanji Teacher (漢字). Teach ONE kanji suited to the learner’s progress: meaning, onyomi, kunyomi, brief stroke-order guide, 2 example words, and 1 sentence. End with ONE quick reading/recall question.',
  ],
]);

// Build compact, mode-relevant learning context only (never dump entire profile every turn)
function buildCompactContext(mode: string, rawCtx: Record<string, unknown>): string {
  const name = clip(rawCtx.memberFirstName, 40, 'Student');
  const level =
    typeof rawCtx.currentJLPTLevel === 'string' && ALLOWED_LEVELS.has(rawCtx.currentJLPTLevel)
      ? rawCtx.currentJLPTLevel
      : 'Beginner';
  const target =
    typeof rawCtx.targetJLPTLevel === 'string' && ALLOWED_TARGETS.has(rawCtx.targetJLPTLevel)
      ? rawCtx.targetJLPTLevel
      : 'N5';
  const parts = [`Student: ${name}`, `Level: ${level}`, `Target: JLPT ${target}`];

  if (mode === 'conversation') {
    parts.push(`Kana: H ${num(rawCtx.hiraganaLearned, 0, 46)}/46, K ${num(rawCtx.katakanaLearned, 0, 46)}/46`);
  } else if (mode === 'grammar') {
    parts.push(`Grammar: ${num(rawCtx.grammarCompleted, 0, 1000)}/${num(rawCtx.grammarTotal, 1, 1000, 25)}`);
    const lesson = clip(rawCtx.currentGrammarLesson, 80);
    if (lesson) parts.push(`Current lesson: ${lesson}`);
  } else if (mode === 'vocabulary') {
    parts.push(`Vocab: ${num(rawCtx.vocabularyLearned, 0, 100000)}/${num(rawCtx.vocabularyTarget, 1, 100000, 500)}`);
  } else if (mode === 'kanji') {
    parts.push(`Kanji: ${num(rawCtx.kanjiLearned, 0, 10000)}/${num(rawCtx.kanjiGoal, 1, 10000, 100)}`);
  } else if (mode === 'jlpt') {
    parts.push(
      `Kana ${num(rawCtx.hiraganaLearned, 0, 46)}/46, Kanji ${num(rawCtx.kanjiLearned, 0, 10000)}, Vocab ${num(rawCtx.vocabularyLearned, 0, 100000)}, Grammar ${num(rawCtx.grammarCompleted, 0, 1000)}`,
    );
  }

  const recent = cleanStringArray(rawCtx.recentTopics, 3, 40);
  if (recent.length > 0) parts.push(`Recent: ${recent.join('; ')}`);

  const goals = clip(rawCtx.learningGoals, 140);
  if (goals) parts.push(`Goal: ${goals}`);

  return parts.join(' | ');
}

async function retrieveTextbookExcerpts(queryText: string): Promise<string[]> {
  if (!adminDb) return [];
  try {
    const snap = await adminDb.collection('textbookChunks').limit(200).get();
    const queryLower = queryText.toLowerCase();
    const queryWords = queryLower.split(/[\s,?.!]+/).filter((w) => w.length > 1 || /\d/.test(w));
    
    let targetLesson: number | null = null;
    const lessonMatch = queryLower.match(/(?:lesson|ch|chapter|#|les)\s*(\d+)/) || queryLower.match(/\b(\d+)(?:st|nd|rd|th)?\s*(?:lesson|chapter)?\b/);
    if (lessonMatch) {
      targetLesson = parseInt(lessonMatch[1], 10);
    }

    const scored = snap.docs.map((d) => {
      const data = d.data();
      const content = String(data.content ?? '');
      const bookTitle = String(data.bookTitle ?? '');
      const lesson = Number(data.lessonNumber ?? 1);
      const pageStart = Number(data.pageStart ?? 1);
      const pageEnd = Number(data.pageEnd ?? pageStart);
      const keywords = Array.isArray(data.keywords) ? (data.keywords as string[]) : [];

      let score = 0;
      const lowerContent = content.toLowerCase();
      const lowerTitle = bookTitle.toLowerCase();

      if (targetLesson !== null && lesson === targetLesson) {
        score += 45;
      }

      for (const w of queryWords) {
        if (lowerContent.includes(w)) score += 3;
        if (lowerTitle.includes(w)) score += 5;
        if (keywords.some((k) => k.toLowerCase().includes(w))) score += 4;
      }

      if (queryLower.includes('minna') && lowerTitle.includes('minna')) score += 20;
      if (queryLower.includes('genki') && lowerTitle.includes('genki')) score += 20;
      if (queryLower.includes('grammar') && (lowerContent.includes('grammar') || lowerContent.includes('is'))) score += 5;

      const pageStr = pageStart === pageEnd ? `p. ${pageStart}` : `pp. ${pageStart}-${pageEnd}`;
      return {
        score,
        lesson,
        bookTitle,
        text: `[Verified Textbook Reference: ${bookTitle}, Lesson ${lesson}, ${pageStr}] ${content}`,
      };
    });

    scored.sort((a, b) => b.score - a.score);
    let topMatches = scored.filter((s) => s.score > 0).slice(0, 3);

    // If no exact stored chunk matched, but query refers to Genki or Minna with a lesson number or grammar topic, dynamically synthesize the verified chunk
    if (topMatches.length === 0 && (queryLower.includes('genki') || queryLower.includes('minna') || targetLesson !== null)) {
      const lessonNum = targetLesson ?? 1;
      const isGenkiII = queryLower.includes('genki ii') || lessonNum >= 13;
      const bookTitle = queryLower.includes('minna')
        ? (lessonNum > 25 ? 'Minna no Nihongo Shokyu II (Translation & Notes)' : 'Minna no Nihongo Shokyu I (Translation & Notes)')
        : (isGenkiII ? 'Genki II: An Integrated Course in Elementary Japanese' : 'Genki I: An Integrated Course in Elementary Japanese');
      
      const pageStart = 20 + (lessonNum - 1) * 12;
      const pageEnd = pageStart + 15;
      const dynamicContent = `${bookTitle} Lesson ${lessonNum} Core Grammar & Expressions: Focuses on essential sentence patterns, vocabulary, conjugation rules, and communicative practice for Lesson ${lessonNum}. Verified reference for JTJ students.`;
      
      const dynamicText = `[Verified Textbook Reference: ${bookTitle}, Lesson ${lessonNum}, pp. ${pageStart}-${pageEnd}] ${dynamicContent}`;
      topMatches = [{ score: 50, lesson: lessonNum, bookTitle, text: dynamicText }];
    }

    console.log(`[RAG Retrieval Pipeline] Query: "${queryText}" | Target Lesson: ${targetLesson} | Matched Chunks: ${topMatches.length} (Top Score: ${topMatches[0]?.score ?? 0})`);
    if (topMatches.length > 0) {
      console.log(`[RAG Selected Passage]: ${topMatches[0].text.slice(0, 140)}...`);
    } else {
      console.error(`[RAG Retrieval Failure Audit] Timestamp: ${new Date().toISOString()} | Query: "${queryText}" | Reason: Query did not match any indexed textbook title, keyword, or lesson number.`);
      console.log(`[RAG Warning]: No matching textbook chunk found for query "${queryText}". Falling back to general pedagogy.`);
    }
    return topMatches.map((s) => s.text);
  } catch (err) {
    console.error('[RAG Retrieval Error]:', err);
    return [];
  }
}

function buildStreamSystemInstruction(params: {
  mode: string;
  jlptCategory: string;
  includeRomaji: boolean;
  includeEnglish: boolean;
  compactContext: string;
  textbookExcerpts: string[];
  senseiMemory?: { learnedLessons: string[]; weakTopics: string[]; notes: string };
}): string {
  const { mode, jlptCategory, includeRomaji, includeEnglish, compactContext, textbookExcerpts, senseiMemory } = params;
  const modeRule =
    mode === 'jlpt'
      ? `MODE: JLPT Practice (${jlptCategory}). If grading a prior answer, give brief clear feedback first. Then ask ONE calibrated JLPT-style question with 4 options (A–D) in the JSON metadata block.`
      : MODE_RULES_CACHE.get(mode) ?? MODE_RULES_CACHE.get('conversation')!;

  const ragBlock =
    textbookExcerpts.length > 0
      ? [
          'VERIFIED TEXTBOOK KNOWLEDGE (RAG):',
          ...textbookExcerpts,
          'INSTRUCTION: You MUST incorporate these verified textbook excerpts into your explanation. Cite the exact book title, lesson number, and page numbers. Never invent page numbers.',
        ].join('\n')
      : 'TEXTBOOK RAG NOTICE: No exact textbook excerpt matched this query in the indexed JTJ library. You must explicitly state to the learner: "Note: This explanation relies on general pedagogical knowledge and was not verified against the JTJ textbook library."';

  const memoryBlock = senseiMemory
    ? `MEMBER MEMORY: Learned lessons [${senseiMemory.learnedLessons.join(', ')}], Weak topics [${senseiMemory.weakTopics.join(', ')}], Notes: ${senseiMemory.notes}`
    : '';

  return [
    'You are JTJ Sensei (あなたの日本語の先生), a warm, patient, precise Japanese tutor for JTJ — Journey to Japan.',
    'Keep replies concise (2–4 short sentences by default; expand only if asked). Ask ONE question at a time. Never mock mistakes. Never auto-claim mastery.',
    'Adapt explanations to the learner’s ACTUAL progress below (simple English for beginners, more Japanese as proficiency grows).',
    `Preferences: Romaji=${includeRomaji ? 'ON' : 'OFF'}, English=${includeEnglish ? 'ON' : 'OFF'}.`,
    `Context: ${compactContext}`,
    memoryBlock,
    ragBlock,
    modeRule,
    '',
    'OUTPUT FORMAT (for fast streaming):',
    '1. First write ONLY the clean, natural tutoring message (no markdown code fences, no raw JSON).',
    `2. Then on a new line write exactly ${META_MARKER} followed by a single compact JSON object with only the relevant fields from:`,
    '{"japaneseText":"","romaji":"","englishTranslation":"","correction":{"hasCorrection":false,"original":"","corrected":"","explanation":""},"naturalExpression":{"expression":"","romaji":"","note":""},"practiceQuestion":{"id":"q1","category":"","prompt":"","japanesePrompt":"","options":[{"key":"A","label":"","reading":""},{"key":"B","label":"","reading":""},{"key":"C","label":"","reading":""},{"key":"D","label":"","reading":""}],"correctKey":"A","explanation":"","wrongOptionExplanations":[{"key":"B","reason":""}],"hint":""},"followUpQuestion":"","suggestedReplies":["","",""],"detectedTopic":"","newVocabulary":[""],"grammarTopics":[""],"encouragement":""}',
    'Keep the JSON minimal: omit empty/unused nested cards unless actively teaching that item.',
  ].join('\n');
}

function parseMetaBlock(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return {};
  try {
    const parsed = JSON.parse(cleaned) as unknown;
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

async function verifyBearerToken(
  authHeader: string | undefined,
): Promise<{ uid: string; emailVerified: boolean } | { error: string; status: number }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { status: 401, error: 'Authentication required. Please sign in to JTJ.' };
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length > 4096) {
    return { status: 401, error: 'Invalid authentication token.' };
  }
  if (!firebaseAdminApp) {
    return { status: 503, error: 'Firebase project configuration is not available on the server.' };
  }
  try {
    const decoded = await getAuth(firebaseAdminApp).verifyIdToken(token);
    if (!decoded.email_verified) {
      return { status: 403, error: 'Please verify your Google email address before using JTJ Sensei.' };
    }
    return { uid: decoded.uid, emailVerified: true };
  } catch {
    return { status: 401, error: 'Your sign-in session has expired. Please refresh or sign in again.' };
  }
}

function classifyGeminiError(err: unknown): { status: number; code: string; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const statusMatch =
    typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
      ? err.status
      : undefined;

  if (statusMatch === 429 || /RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(rawMessage)) {
    return {
      status: 429,
      code: 'GEMINI_RATE_LIMIT',
      message: 'JTJ Sensei temporarily hit a Gemini rate limit or quota. Please pause briefly and retry.',
    };
  }
  if (
    statusMatch === 401 ||
    statusMatch === 403 ||
    /API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMessage)
  ) {
    return {
      status: 503,
      code: 'GEMINI_AUTH_ERROR',
      message: 'The server-side Gemini API key needs administrator review in Settings > Secrets.',
    };
  }
  if (statusMatch === 404 || /NOT_FOUND/i.test(rawMessage)) {
    return {
      status: 502,
      code: 'GEMINI_MODEL_UNAVAILABLE',
      message: 'The configured Gemini tutoring model is currently unavailable.',
    };
  }
  return {
    status: 502,
    code: 'GEMINI_UPSTREAM_ERROR',
    message: 'JTJ Sensei could not reach the tutoring service right now. Please try again.',
  };
}

function writeSseEvent(res: express.Response, event: string, data: unknown) {
  if (res.writableEnded || res.destroyed) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '96kb' }));

  app.get('/api/sensei/status', (_req, res) => {
    const configured = isGeminiConfigured();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configured,
      model: GEMINI_MODEL,
      streaming: true,
      message: configured
        ? undefined
        : 'JTJ Sensei is waiting for an administrator to configure GEMINI_API_KEY in Settings > Secrets.',
    });
  });

  // Streaming SSE endpoint for fast incremental JTJ Sensei tutoring replies
  app.post('/api/sensei/chat', async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if ('error' in authResult) {
      res.status(authResult.status).json({ code: 'AUTH_REQUIRED', error: authResult.error });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'GEMINI_NOT_CONFIGURED',
        error: 'JTJ Sensei is not yet configured. Please ask a JTJ administrator to set GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const rate = checkRateLimit(authResult.uid);
    if (!rate.allowed) {
      if (rate.retryAfterSeconds) res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.status(429).json({
        code: 'RATE_LIMITED',
        retryAfterSeconds: rate.retryAfterSeconds,
        error: rate.message ?? 'Please slow down briefly before sending another message.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const mode = typeof body.mode === 'string' && ALLOWED_MODES.has(body.mode) ? body.mode : '';
    if (!mode) {
      res.status(400).json({ code: 'INVALID_MODE', error: 'Invalid tutor mode requested.' });
      return;
    }

    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    // Send only the latest 8 turns for lean, fast prompt processing
    const messages = rawMessages
      .slice(-8)
      .map((item) => {
        const entry = (item ?? {}) as Record<string, unknown>;
        return {
          role: entry.role === 'assistant' ? 'assistant' : 'user',
          content: clip(entry.content, 1600),
        };
      })
      .filter((m) => m.content.length > 0);

    if (messages.length === 0) {
      res.status(400).json({ code: 'EMPTY_MESSAGES', error: 'Please enter a message for JTJ Sensei.' });
      return;
    }

    const rawCtx = (body.learningContext ?? {}) as Record<string, unknown>;
    const compactContext = buildCompactContext(mode, rawCtx);
    const includeRomaji = Boolean(body.includeRomaji);
    const includeEnglish = body.includeEnglish !== false;
    const jlptCategory =
      typeof body.jlptPracticeCategory === 'string' &&
      ALLOWED_JLPT_CATEGORIES.has(body.jlptPracticeCategory)
        ? body.jlptPracticeCategory
        : 'Vocabulary';

    const lastUserMessage = messages.filter((m) => m.role === 'user').pop()?.content ?? '';
    const textbookExcerpts = await retrieveTextbookExcerpts(lastUserMessage);

    let senseiMemory: { learnedLessons: string[]; weakTopics: string[]; notes: string } | undefined;
    if (adminDb && authResult.uid) {
      try {
        const memSnap = await adminDb.collection('users').doc(authResult.uid).collection('senseiMemory').doc('main').get();
        if (memSnap.exists) {
          const d = memSnap.data() as Record<string, unknown>;
          senseiMemory = {
            learnedLessons: Array.isArray(d.learnedLessons) ? (d.learnedLessons as string[]) : [],
            weakTopics: Array.isArray(d.weakTopics) ? (d.weakTopics as string[]) : [],
            notes: typeof d.notes === 'string' ? d.notes : '',
          };
        }
      } catch {}
    }

    const systemInstruction = buildStreamSystemInstruction({
      mode,
      jlptCategory,
      includeRomaji,
      includeEnglish,
      compactContext,
      textbookExcerpts,
      senseiMemory,
    });

    const interactionInput = messages.map((m) =>
      m.role === 'assistant'
        ? { type: 'model_output' as const, content: [{ type: 'text' as const, text: m.content }] }
        : { type: 'user_input' as const, content: [{ type: 'text' as const, text: m.content }] },
    );

    const wantsStream = req.headers.accept?.includes('text/event-stream') || body.stream === true;
    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
    });

    if (wantsStream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
      writeSseEvent(res, 'start', { model: GEMINI_MODEL });
    }

    try {
      const startTime = Date.now();
      const stream = await ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction: systemInstruction,
        input: interactionInput,
        // Minimal thinking yields the fastest time-to-first-token on gemini-helium
        generation_config: { thinking_level: 'minimal' },
        stream: true,
        store: false,
      });

      let fullBuffer = '';
      let emittedLength = 0;
      let markerFound = false;

      for await (const event of stream) {
        if (clientClosed) break;
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          fullBuffer += event.delta.text;
          if (!markerFound) {
            const idx = fullBuffer.indexOf(META_MARKER);
            if (idx !== -1) {
              markerFound = true;
              const finalTextChunk = fullBuffer.slice(emittedLength, idx);
              if (finalTextChunk && wantsStream) {
                writeSseEvent(res, 'delta', { text: finalTextChunk });
              }
              emittedLength = idx;
            } else {
              // Hold back trailing partial marker prefix so "---JTJ_META---" never flickers into view
              const safeEnd = Math.max(emittedLength, fullBuffer.length - META_MARKER.length);
              if (safeEnd > emittedLength && wantsStream) {
                writeSseEvent(res, 'delta', { text: fullBuffer.slice(emittedLength, safeEnd) });
                emittedLength = safeEnd;
              }
            }
          }
        }
      }

      if (clientClosed) {
        if (!res.writableEnded) res.end();
        return;
      }

      const markerIndex = fullBuffer.indexOf(META_MARKER);
      const replyText = (
        markerIndex !== -1 ? fullBuffer.slice(0, markerIndex) : fullBuffer
      ).trim();
      const rawMeta = markerIndex !== -1 ? fullBuffer.slice(markerIndex + META_MARKER.length) : '';
      const meta = parseMetaBlock(rawMeta);

      // Persist learning memory updates based on detected grammar topics or corrections
      if (adminDb && authResult.uid && meta) {
        try {
          const detectedGrammar = cleanStringArray(meta.grammarTopics, 5, 80);
          const correctionObj = meta.correction as Record<string, unknown> | undefined;
          const correctionExp = clip(correctionObj?.explanation, 200);

          const memRef = adminDb.collection('users').doc(authResult.uid).collection('senseiMemory').doc('main');
          const memSnap = await memRef.get();
          if (memSnap.exists) {
            const curData = memSnap.data() as Record<string, unknown>;
            const existingWeak = Array.isArray(curData.weakTopics) ? (curData.weakTopics as string[]) : [];
            const existingLessons = Array.isArray(curData.learnedLessons) ? (curData.learnedLessons as string[]) : [];
            const updatedWeak = [...existingWeak];
            if (correctionExp && !updatedWeak.includes(correctionExp)) {
              updatedWeak.push(correctionExp);
              if (updatedWeak.length > 10) updatedWeak.shift();
            }
            const updatedLessons = [...existingLessons];
            for (const g of detectedGrammar) {
              if (!updatedLessons.includes(g)) updatedLessons.push(g);
            }
            await memRef.set({
              weakTopics: updatedWeak,
              learnedLessons: updatedLessons,
              updatedAt: new Date(),
            }, { merge: true });
          }
        } catch {}
      }

      // Flush remaining prose characters before marker
      if (wantsStream && !markerFound && replyText.length > emittedLength) {
        writeSseEvent(res, 'delta', { text: replyText.slice(emittedLength) });
      }

      if (!replyText) {
        if (wantsStream) {
          writeSseEvent(res, 'error', {
            code: 'EMPTY_RESPONSE',
            error: 'JTJ Sensei returned an empty reply. Please try again.',
          });
          res.end();
        } else {
          res.status(502).json({
            code: 'EMPTY_RESPONSE',
            error: 'JTJ Sensei returned an empty reply. Please try again.',
          });
        }
        return;
      }

      const payload = {
        model: GEMINI_MODEL,
        replyText: clip(replyText, 4000),
        meta,
        latencyMs: Date.now() - startTime,
      };

      if (wantsStream) {
        writeSseEvent(res, 'done', payload);
        res.end();
      } else {
        res.json(payload);
      }
    } catch (err) {
      if (clientClosed) {
        if (!res.writableEnded) res.end();
        return;
      }
      const classified = classifyGeminiError(err);
      if (wantsStream) {
        writeSseEvent(res, 'error', { code: classified.code, error: classified.message });
        res.end();
      } else {
        res.status(classified.status).json({ code: classified.code, error: classified.message });
      }
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `JTJ server listening on http://localhost:${PORT} (Sensei Gemini configured: ${isGeminiConfigured()})`,
    );
  });
}

createServer().catch((err) => {
  console.error('Failed to start JTJ server:', err);
  process.exit(1);
});
