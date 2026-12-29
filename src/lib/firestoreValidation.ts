// Verbatim client-side constraints mirrored from firebase-blueprint.json and firestore.rules
export const LIMITS = {
  NAME: 100,
  EMAIL: 160,
  URL: 500,
  EXTERNAL_URL: 600,
  BIO: 1000,
  GOALS: 500,
  YEAR: 10,
  UNIVERSITY: 140,
  COUNTRY: 100,
  INTERESTS_MAX: 8,
  INTEREST_LEN: 60,
  DESIGNATION: 120,
  INVITE_CODE: 40,
  INVITE_NOTE: 200,
  TITLE: 180,
  SUMMARY: 400,
  DESCRIPTION: 1500,
  EVENT_DESCRIPTION: 2500,
  BODY: 4000,
  LESSON_NAME: 140,
  ACTIVITY: 200,
  NOTES: 1000,
  SAMPLE_CONTENT: 5000,
  FILE_NAME: 200,
  MIME_TYPE: 120,
  FILE_KEY: 128,
  HOST_NAME: 120,
  JP_LABEL: 80,
  SENSEI_TITLE: 120,
  SENSEI_TOPIC: 140,
  SENSEI_CATEGORY: 40,
  SENSEI_MESSAGE_TEXT: 4000,
  SENSEI_META_JSON: 8000,
  SENSEI_MAX_MESSAGES: 40,
  SENSEI_VOCAB_MAX: 30,
  SENSEI_GRAMMAR_MAX: 20,
} as const;

export function clipString(value: string | undefined | null, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

export function sanitizeOptionalUrl(value: string | undefined | null, maxLen: number = LIMITS.URL): string {
  const trimmed = (value ?? '').trim().slice(0, maxLen);
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
}

export function sanitizeInterests(list: string[]): string[] {
  return list
    .map((item) => clipString(item, LIMITS.INTEREST_LEN))
    .filter(Boolean)
    .slice(0, LIMITS.INTERESTS_MAX);
}

export function clampNumber(value: number, min: number, max: number, fallback = min): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function makeDocId(prefix: string): string {
  const raw = `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return raw.replace(/[^a-zA-Z0-9_-]/g, '');
}
