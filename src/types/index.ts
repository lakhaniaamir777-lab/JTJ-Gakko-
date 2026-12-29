export enum UserRole {
  SUPER_ADMIN = 'super_admin',
  ADMIN = 'admin',
  EVENT_MANAGER = 'event_manager',
  RESOURCE_MANAGER = 'resource_manager',
  MEMBER = 'member',
}

export enum MemberStatus {
  APPROVED = 'approved',
  PENDING = 'pending',
  SUSPENDED = 'suspended',
}

export enum ResourceCategory {
  MEXT_PREPARATION = 'MEXT Preparation',
  MATHEMATICS = 'Mathematics',
  PHYSICS = 'Physics',
  CHEMISTRY = 'Chemistry',
  JAPANESE_LANGUAGE = 'Japanese Language',
  PREVIOUS_YEAR_QUESTIONS = 'Previous Year Questions',
  DOCUMENTATION = 'Documentation',
  GENERAL_JAPAN = 'General Japan Resources',
}

export enum AnnouncementCategory {
  OFFICIAL = 'Official',
  ACADEMIC = 'Academic',
  EVENTS = 'Events',
  SCHOLARSHIPS = 'Scholarships',
  COMMUNITY = 'Community',
}

export enum AchievementType {
  MEXT_SELECTION = 'MEXT Selection',
  COMPETITION = 'Competition Winner',
  CERTIFICATE = 'Certificate',
  CONTRIBUTION = 'Community Contribution',
  MILESTONE = 'JTJ Milestone',
}

export type JapaneseLevel =
  | 'Beginner'
  | 'JLPT N5'
  | 'JLPT N4'
  | 'JLPT N3'
  | 'JLPT N2'
  | 'JLPT N1'
  | 'Native';

export type JlptTarget = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export type MextTrack =
  | 'Undergraduate (Gakubu)'
  | 'Research Student (Kenkyusei)'
  | 'Specialized Training (Senshu)'
  | 'College of Technology (Kosen)'
  | 'Japanese Studies'
  | 'MEXT Scholar / Alumni';

/** Private member document at users/{firebaseUID} (PII isolated to owner & admins) */
export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  profilePicture: string;
  role: UserRole;
  membershipStatus: MemberStatus;
  joinedAt: string;
  updatedAt: string;
  bio: string;
  japaneseLevel: JapaneseLevel;
  jlptTarget: JlptTarget;
  learningGoals: string;
  onboardingCompleted: boolean;
  mextTrack: MextTrack;
  targetYear: string;
  university: string;
  country: string;
  academicInterests: string[];
  isScholar: boolean;
  scholarDesignation: string;
  invitedByCode: string;
  tourCompleted?: boolean;
}

/** Non-PII community member card at directory/{firebaseUID} (no email) */
export interface DirectoryCard {
  uid: string;
  visibility: 'members';
  name: string;
  profilePicture: string;
  role: UserRole;
  isScholar: boolean;
  scholarDesignation: string;
  mextTrack: MextTrack;
  japaneseLevel: JapaneseLevel;
  jlptTarget: JlptTarget;
  university: string;
  country: string;
  bio: string;
  academicInterests: string[];
  joinedAt: string;
  updatedAt: string;
}

/** Strictly owner-only tracker at users/{firebaseUID}/japaneseProgress/main */
export interface JapaneseProgressDoc {
  uid: string;
  hiraganaProgress: { learned: number; total: number };
  katakanaProgress: { learned: number; total: number };
  kanjiProgress: { learned: number; goal: number };
  vocabularyProgress: { learned: number; dailyGoal: number; target: number };
  grammarProgress: { completed: number; total: number; currentLesson: string };
  listeningProgress: { sessionsCompleted: number; goal: number };
  readingProgress: { sessionsCompleted: number; goal: number };
  currentJLPTLevel: JapaneseLevel;
  targetJLPTLevel: JlptTarget;
  dailyGoalMinutes: number;
  startDate: string;
  studyStreak: number;
  totalStudyDays: number;
  totalStudyMinutes: number;
  lastStudyDate: string;
  updatedAt: string;
}

export type StudyTopic =
  | 'Hiragana'
  | 'Katakana'
  | 'Kanji'
  | 'Vocabulary'
  | 'Grammar'
  | 'Listening'
  | 'Reading'
  | 'Speaking'
  | 'Mock Exam';

/** Strictly owner-only study record at users/{firebaseUID}/studyLogs/{logId} */
export interface StudyLogEntry {
  id: string;
  uid: string;
  date: string; // YYYY-MM-DD
  duration: number; // minutes
  topic: StudyTopic;
  completedActivity: string;
  personalNotes: string;
  createdAt: string;
}

/** Strictly owner-only personal achievement at users/{firebaseUID}/personalAchievements/{id} */
export interface PersonalAchievementItem {
  id: string;
  uid: string;
  title: string;
  date: string;
  note: string;
  createdAt: string;
}

export interface Invitation {
  id: string;
  code: string;
  note: string;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  createdById: string;
  createdByName: string;
  createdAt: string;
  expiresAt: string;
}

export type ResourceKind = 'document' | 'link';

export interface ResourceItem {
  id: string;
  visibility: 'members';
  title: string;
  description: string;
  category: ResourceCategory;
  kind: ResourceKind;
  externalUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  fileKey: string;
  sampleContent: string;
  authorId: string;
  authorName: string;
  downloads: number;
  uploadedAt: string;
}

export type EventCategory =
  | 'JTJ Meet'
  | 'Japan Quiz Night'
  | 'Shiritori'
  | 'Nihon no Giron'
  | 'Competition'
  | 'MEXT Guidance'
  | 'Scholar Interaction';

export interface EventItem {
  id: string;
  visibility: 'members';
  title: string;
  jpLabel: string;
  summary: string;
  description: string;
  bannerUrl: string;
  dateTime: string;
  durationMinutes: number;
  meetLink: string;
  capacity: number;
  registrationCount: number;
  category: EventCategory;
  hostName: string;
  recordingUrl: string;
  createdById: string;
  createdAt: string;
}

export interface RegistrationItem {
  eventId: string;
  userId: string;
  userName: string;
  registeredAt: string;
  attended: boolean;
}

export interface AnnouncementItem {
  id: string;
  visibility: 'members';
  title: string;
  body: string;
  category: AnnouncementCategory;
  isPriority: boolean;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  publishedAt: string;
}

export interface AchievementItem {
  id: string;
  visibility: 'members';
  title: string;
  recipientName: string;
  recipientUid: string;
  type: AchievementType;
  year: string;
  institution: string;
  description: string;
  featured: boolean;
  recordedAt: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'default' | 'success' | 'error';
}

// ---------------------------------------------------------------------------
// JTJ Sensei (先生) — Private Gemini-Powered Japanese Tutor
// ---------------------------------------------------------------------------
export type SenseiMode = 'conversation' | 'grammar' | 'vocabulary' | 'kanji' | 'jlpt';

export type JlptPracticeCategory =
  | 'Vocabulary'
  | 'Grammar'
  | 'Reading comprehension'
  | 'Kanji'
  | 'Sentence formation';

export interface SenseiCorrection {
  hasCorrection: boolean;
  original?: string;
  corrected?: string;
  explanation?: string;
}

export interface SenseiNaturalExpression {
  expression: string;
  romaji?: string;
  note: string;
}

export interface SenseiExampleSentence {
  japanese: string;
  romaji: string;
  english: string;
}

export interface SenseiGrammarCard {
  structure: string;
  meaning: string;
  usage: string;
  examples: SenseiExampleSentence[];
  commonMistakes: string;
}

export interface SenseiVocabularyCard {
  word: string;
  kana: string;
  romaji: string;
  meaning: string;
  exampleSentence: SenseiExampleSentence;
  relatedWords: Array<{ word: string; reading: string; meaning: string }>;
}

export interface SenseiKanjiCard {
  character: string;
  meaning: string;
  onyomi: string;
  kunyomi: string;
  strokeOrderGuidance: string;
  exampleWords: Array<{ word: string; reading: string; meaning: string }>;
  exampleSentence: SenseiExampleSentence;
}

export interface SenseiPracticeQuestion {
  id: string;
  prompt: string;
  japanesePrompt?: string;
  options?: Array<{ key: string; label: string; reading?: string }>;
  correctKey?: string;
  explanation?: string;
  wrongOptionExplanations?: Array<{ key: string; reason: string }>;
  hint?: string;
  category?: string;
}

export interface SenseiReplyMeta {
  japaneseText?: string;
  romaji?: string;
  englishTranslation?: string;
  correction?: SenseiCorrection;
  naturalExpression?: SenseiNaturalExpression;
  grammarCard?: SenseiGrammarCard;
  vocabularyCard?: SenseiVocabularyCard;
  kanjiCard?: SenseiKanjiCard;
  practiceQuestion?: SenseiPracticeQuestion;
  followUpQuestion?: string;
  suggestedReplies?: string[];
  detectedTopic?: string;
  newVocabulary?: string[];
  grammarTopics?: string[];
  encouragement?: string;
  /** Recorded locally once the learner selects an answer on an interactive question */
  answeredKey?: string;
  answeredCorrectly?: boolean;
}

export interface SenseiMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  metaJson: string;
  createdAt: string;
}

/** Strictly owner-only session stored at users/{uid}/senseiSessions/{sessionId} */
export interface SenseiSessionDoc {
  id: string;
  uid: string;
  mode: SenseiMode;
  title: string;
  topicStudied: string;
  jlptLevel: JapaneseLevel;
  targetJLPTLevel: JlptTarget;
  jlptCategory: string;
  includeRomaji: boolean;
  includeEnglish: boolean;
  messages: SenseiMessage[];
  exercisesAttempted: number;
  correctAnswers: number;
  newVocabulary: string[];
  grammarTopics: string[];
  durationMinutes: number;
  loggedToStudyLog: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SenseiLearningContext {
  memberFirstName: string;
  currentJLPTLevel: JapaneseLevel;
  targetJLPTLevel: JlptTarget;
  hiraganaLearned: number;
  hiraganaTotal: number;
  katakanaLearned: number;
  katakanaTotal: number;
  kanjiLearned: number;
  kanjiGoal: number;
  vocabularyLearned: number;
  vocabularyTarget: number;
  grammarCompleted: number;
  grammarTotal: number;
  currentGrammarLesson: string;
  listeningSessions: number;
  readingSessions: number;
  recentTopics: string[];
  learningGoals: string;
}

export interface SenseiStatusResponse {
  configured: boolean;
  model: string;
  message?: string;
}

export type TextbookCategory =
  | 'Genki I'
  | 'Genki II'
  | 'Minna no Nihongo I'
  | 'Minna no Nihongo II'
  | 'Other';

export type TextbookIndexStatus = 'pending' | 'indexing' | 'indexed' | 'error';

export interface TextbookDocument {
  id: string;
  title: string;
  edition: string;
  category: TextbookCategory;
  fileName: string;
  fileSize: number;
  fileKey: string;
  indexStatus: TextbookIndexStatus;
  totalChunks: number;
  extractedSummary: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface TextbookChunk {
  id: string;
  documentId: string;
  bookTitle: string;
  lessonNumber: number;
  pageStart: number;
  pageEnd: number;
  content: string;
  keywords: string[];
}

export interface SenseiMemoryDoc {
  uid: string;
  learnedLessons: string[];
  weakTopics: string[];
  recentMistakes: string[];
  milestonesAchieved: string[];
  notes: string;
  updatedAt: string;
}

export interface FocusSettingsDoc {
  uid: string;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLongBreak: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  backgroundImageUrl?: string;
  updatedAt: string;
}


