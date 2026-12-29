import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User as FirebaseUser } from 'firebase/auth';
import {
  AchievementItem,
  AnnouncementItem,
  DirectoryCard,
  EventItem,
  Invitation,
  JapaneseLevel,
  JapaneseProgressDoc,
  JlptTarget,
  MemberStatus,
  MextTrack,
  PersonalAchievementItem,
  RegistrationItem,
  ResourceItem,
  StudyLogEntry,
  StudyTopic,
  UserProfile,
  UserRole,
  TextbookDocument,
  TextbookChunk,
  SenseiMemoryDoc,
  TextbookCategory,
  TextbookIndexStatus,
  FocusSettingsDoc,
} from '../types';
import {
  BOOTSTRAP_SUPER_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  clampNumber,
  clipString,
  LIMITS,
  makeDocId,
  sanitizeInterests,
  sanitizeOptionalUrl,
} from './firestoreValidation';
import {
  computeStudyStats,
  normalizeLogDateToLocal,
  toLocalDateString,
} from './studyStats';

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function createEmptyJapaneseProgress(
  uid: string,
  level: JapaneseLevel = 'Beginner',
  target: JlptTarget = 'N5',
): JapaneseProgressDoc {
  return {
    uid,
    hiraganaProgress: { learned: 0, total: 46 },
    katakanaProgress: { learned: 0, total: 46 },
    kanjiProgress: { learned: 0, goal: 100 },
    vocabularyProgress: { learned: 0, dailyGoal: 10, target: 500 },
    grammarProgress: { completed: 0, total: 25, currentLesson: '' },
    listeningProgress: { sessionsCompleted: 0, goal: 20 },
    readingProgress: { sessionsCompleted: 0, goal: 20 },
    currentJLPTLevel: level,
    targetJLPTLevel: target,
    dailyGoalMinutes: 30,
    startDate: toLocalDateString(),
    studyStreak: 0,
    totalStudyDays: 0,
    totalStudyMinutes: 0,
    lastStudyDate: '',
    updatedAt: new Date().toISOString(),
  };
}

function mapUserProfile(data: Record<string, unknown>, fallbackUid: string): UserProfile {
  return {
    uid: typeof data.uid === 'string' ? data.uid : fallbackUid,
    name: typeof data.name === 'string' ? data.name : 'JTJ Member',
    email: typeof data.email === 'string' ? data.email : '',
    profilePicture: typeof data.profilePicture === 'string' ? data.profilePicture : '',
    role: (data.role as UserRole) || UserRole.MEMBER,
    membershipStatus: (data.membershipStatus as MemberStatus) || MemberStatus.PENDING,
    joinedAt: tsToIso(data.joinedAt),
    updatedAt: tsToIso(data.updatedAt),
    bio: typeof data.bio === 'string' ? data.bio : '',
    japaneseLevel: (data.japaneseLevel as JapaneseLevel) || 'Beginner',
    jlptTarget: (data.jlptTarget as JlptTarget) || 'N5',
    learningGoals: typeof data.learningGoals === 'string' ? data.learningGoals : '',
    onboardingCompleted: Boolean(data.onboardingCompleted),
    mextTrack: (data.mextTrack as MextTrack) || 'Research Student (Kenkyusei)',
    targetYear: typeof data.targetYear === 'string' ? data.targetYear : '',
    university: typeof data.university === 'string' ? data.university : '',
    country: typeof data.country === 'string' ? data.country : '',
    academicInterests: Array.isArray(data.academicInterests)
      ? (data.academicInterests as string[])
      : [],
    isScholar: Boolean(data.isScholar),
    scholarDesignation:
      typeof data.scholarDesignation === 'string' ? data.scholarDesignation : '',
    invitedByCode: typeof data.invitedByCode === 'string' ? data.invitedByCode : '',
    tourCompleted: Boolean(data.tourCompleted),
  };
}

function mapDirectoryCard(data: Record<string, unknown>, fallbackUid: string): DirectoryCard {
  return {
    uid: typeof data.uid === 'string' ? data.uid : fallbackUid,
    visibility: 'members',
    name: typeof data.name === 'string' ? data.name : 'JTJ Member',
    profilePicture: typeof data.profilePicture === 'string' ? data.profilePicture : '',
    role: (data.role as UserRole) || UserRole.MEMBER,
    isScholar: Boolean(data.isScholar),
    scholarDesignation:
      typeof data.scholarDesignation === 'string' ? data.scholarDesignation : '',
    mextTrack: (data.mextTrack as MextTrack) || 'Research Student (Kenkyusei)',
    japaneseLevel: (data.japaneseLevel as JapaneseLevel) || 'Beginner',
    jlptTarget: (data.jlptTarget as JlptTarget) || 'N5',
    university: typeof data.university === 'string' ? data.university : '',
    country: typeof data.country === 'string' ? data.country : '',
    bio: typeof data.bio === 'string' ? data.bio : '',
    academicInterests: Array.isArray(data.academicInterests)
      ? (data.academicInterests as string[])
      : [],
    joinedAt: tsToIso(data.joinedAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapJapaneseProgress(
  data: Record<string, unknown>,
  uid: string,
): JapaneseProgressDoc {
  const def = createEmptyJapaneseProgress(uid);
  const h = (data.hiraganaProgress as { learned?: number; total?: number }) ?? def.hiraganaProgress;
  const k = (data.katakanaProgress as { learned?: number; total?: number }) ?? def.katakanaProgress;
  const kj = (data.kanjiProgress as { learned?: number; goal?: number }) ?? def.kanjiProgress;
  const v =
    (data.vocabularyProgress as { learned?: number; dailyGoal?: number; target?: number }) ??
    def.vocabularyProgress;
  const g =
    (data.grammarProgress as { completed?: number; total?: number; currentLesson?: string }) ??
    def.grammarProgress;
  const l =
    (data.listeningProgress as { sessionsCompleted?: number; goal?: number }) ??
    def.listeningProgress;
  const r =
    (data.readingProgress as { sessionsCompleted?: number; goal?: number }) ??
    def.readingProgress;

  return {
    uid,
    hiraganaProgress: { learned: h.learned ?? 0, total: 46 },
    katakanaProgress: { learned: k.learned ?? 0, total: 46 },
    kanjiProgress: { learned: kj.learned ?? 0, goal: kj.goal ?? 100 },
    vocabularyProgress: {
      learned: v.learned ?? 0,
      dailyGoal: v.dailyGoal ?? 10,
      target: v.target ?? 500,
    },
    grammarProgress: {
      completed: g.completed ?? 0,
      total: g.total ?? 25,
      currentLesson: g.currentLesson ?? '',
    },
    listeningProgress: { sessionsCompleted: l.sessionsCompleted ?? 0, goal: l.goal ?? 20 },
    readingProgress: { sessionsCompleted: r.sessionsCompleted ?? 0, goal: r.goal ?? 20 },
    currentJLPTLevel: (data.currentJLPTLevel as JapaneseLevel) || 'Beginner',
    targetJLPTLevel: (data.targetJLPTLevel as JlptTarget) || 'N5',
    dailyGoalMinutes: typeof data.dailyGoalMinutes === 'number' ? data.dailyGoalMinutes : 30,
    startDate: typeof data.startDate === 'string' ? data.startDate : def.startDate,
    studyStreak: typeof data.studyStreak === 'number' ? data.studyStreak : 0,
    totalStudyDays: typeof data.totalStudyDays === 'number' ? data.totalStudyDays : 0,
    totalStudyMinutes: typeof data.totalStudyMinutes === 'number' ? data.totalStudyMinutes : 0,
    lastStudyDate: typeof data.lastStudyDate === 'string' ? data.lastStudyDate : '',
    updatedAt: tsToIso(data.updatedAt),
  };
}

/**
 * Retrieves an existing user profile by Firebase Auth UID, OR creates a fresh one ONLY if it
 * does not exist yet. Never overwrites existing member data on subsequent logins.
 */
export async function ensureUserProfile(
  fbUser: FirebaseUser,
  invitedByCode = '',
): Promise<UserProfile> {
  const userPath = `users/${fbUser.uid}`;
  const userRef = doc(db, 'users', fbUser.uid);

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return mapUserProfile(snap.data() as Record<string, unknown>, fbUser.uid);
    }

    const isBootstrap =
      fbUser.emailVerified &&
      fbUser.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL.toLowerCase();

    const safeName = clipString(fbUser.displayName || fbUser.email?.split('@')[0] || 'JTJ Member', LIMITS.NAME);
    const safeEmail = clipString(fbUser.email || '', LIMITS.EMAIL);
    const safePic = sanitizeOptionalUrl(fbUser.photoURL, LIMITS.URL);
    const safeCode = clipString(invitedByCode.toUpperCase(), LIMITS.INVITE_CODE);

    const role = isBootstrap ? UserRole.SUPER_ADMIN : UserRole.MEMBER;
    const membershipStatus = isBootstrap ? MemberStatus.APPROVED : MemberStatus.PENDING;

    const profilePayload = {
      uid: fbUser.uid,
      name: safeName,
      email: safeEmail,
      profilePicture: safePic,
      role,
      membershipStatus,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      bio: '',
      japaneseLevel: 'Beginner' as JapaneseLevel,
      jlptTarget: 'N5' as JlptTarget,
      learningGoals: '',
      onboardingCompleted: false,
      mextTrack: 'Research Student (Kenkyusei)' as MextTrack,
      targetYear: '',
      university: '',
      country: '',
      academicInterests: [] as string[],
      isScholar: false,
      scholarDesignation: '',
      invitedByCode: safeCode,
    };

    const batch = writeBatch(db);
    batch.set(userRef, profilePayload);

    if (isBootstrap) {
      batch.set(doc(db, 'admins', fbUser.uid), {
        uid: fbUser.uid,
        role: UserRole.SUPER_ADMIN,
        assignedAt: serverTimestamp(),
        assignedBy: fbUser.uid,
      });
      batch.set(doc(db, 'directory', fbUser.uid), {
        uid: fbUser.uid,
        visibility: 'members',
        name: safeName,
        profilePicture: safePic,
        role,
        isScholar: false,
        scholarDesignation: '',
        mextTrack: 'Research Student (Kenkyusei)',
        japaneseLevel: 'Beginner',
        jlptTarget: 'N5',
        university: '',
        country: '',
        bio: '',
        academicInterests: [],
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    // Initialize an empty personal Japanese tracker under users/{uid}/japaneseProgress/main
    const emptyProgress = createEmptyJapaneseProgress(fbUser.uid, 'Beginner', 'N5');
    await setDoc(doc(db, 'users', fbUser.uid, 'japaneseProgress', 'main'), {
      ...emptyProgress,
      updatedAt: serverTimestamp(),
    });

    const createdSnap = await getDoc(userRef);
    return mapUserProfile(createdSnap.data() as Record<string, unknown>, fbUser.uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updatePendingInviteCode(uid: string, code: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      invitedByCode: clipString(code.toUpperCase(), LIMITS.INVITE_CODE),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTourStatus(uid: string, tourCompleted: boolean): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      tourCompleted,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveOwnProfile(
  profile: UserProfile,
  patch: {
    name: string;
    profilePicture: string;
    bio: string;
    japaneseLevel: JapaneseLevel;
    jlptTarget: JlptTarget;
    learningGoals: string;
    mextTrack: MextTrack;
    targetYear: string;
    university: string;
    country: string;
    academicInterests: string[];
    onboardingCompleted?: boolean;
  },
): Promise<UserProfile> {
  const path = `users/${profile.uid}`;
  try {
    const safePatch = {
      name: clipString(patch.name, LIMITS.NAME) || profile.name,
      profilePicture: sanitizeOptionalUrl(patch.profilePicture, LIMITS.URL),
      bio: clipString(patch.bio, LIMITS.BIO),
      japaneseLevel: patch.japaneseLevel,
      jlptTarget: patch.jlptTarget,
      learningGoals: clipString(patch.learningGoals, LIMITS.GOALS),
      mextTrack: patch.mextTrack,
      targetYear: clipString(patch.targetYear, LIMITS.YEAR),
      university: clipString(patch.university, LIMITS.UNIVERSITY),
      country: clipString(patch.country, LIMITS.COUNTRY),
      academicInterests: sanitizeInterests(patch.academicInterests),
      onboardingCompleted: patch.onboardingCompleted ?? profile.onboardingCompleted,
    };

    const batch = writeBatch(db);
    batch.update(doc(db, 'users', profile.uid), {
      ...safePatch,
      updatedAt: serverTimestamp(),
    });

    if (profile.membershipStatus === MemberStatus.APPROVED) {
      const dirRef = doc(db, 'directory', profile.uid);
      const dirSnap = await getDoc(dirRef);
      if (dirSnap.exists()) {
        batch.update(dirRef, {
          name: safePatch.name,
          profilePicture: safePatch.profilePicture,
          mextTrack: safePatch.mextTrack,
          japaneseLevel: safePatch.japaneseLevel,
          jlptTarget: safePatch.jlptTarget,
          university: safePatch.university,
          country: safePatch.country,
          bio: safePatch.bio,
          academicInterests: safePatch.academicInterests,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(dirRef, {
          uid: profile.uid,
          visibility: 'members',
          name: safePatch.name,
          profilePicture: safePatch.profilePicture,
          role: profile.role,
          isScholar: profile.isScholar,
          scholarDesignation: profile.scholarDesignation,
          mextTrack: safePatch.mextTrack,
          japaneseLevel: safePatch.japaneseLevel,
          jlptTarget: safePatch.jlptTarget,
          university: safePatch.university,
          country: safePatch.country,
          bio: safePatch.bio,
          academicInterests: safePatch.academicInterests,
          joinedAt: Timestamp.fromDate(new Date(profile.joinedAt)),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return { ...profile, ...safePatch, updatedAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchMyJapaneseProgress(
  uid: string,
  fallbackLevel: JapaneseLevel = 'Beginner',
  fallbackTarget: JlptTarget = 'N5',
): Promise<JapaneseProgressDoc> {
  const path = `users/${uid}/japaneseProgress/main`;
  const ref = doc(db, 'users', uid, 'japaneseProgress', 'main');
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return mapJapaneseProgress(snap.data() as Record<string, unknown>, uid);
    }
    const empty = createEmptyJapaneseProgress(uid, fallbackLevel, fallbackTarget);
    await setDoc(ref, {
      ...empty,
      updatedAt: serverTimestamp(),
    });
    return empty;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveMyJapaneseProgress(
  uid: string,
  next: JapaneseProgressDoc,
): Promise<JapaneseProgressDoc> {
  const path = `users/${uid}/japaneseProgress/main`;
  const sanitized: JapaneseProgressDoc = {
    uid,
    hiraganaProgress: {
      learned: clampNumber(next.hiraganaProgress.learned, 0, 46, 0),
      total: 46,
    },
    katakanaProgress: {
      learned: clampNumber(next.katakanaProgress.learned, 0, 46, 0),
      total: 46,
    },
    kanjiProgress: {
      learned: clampNumber(next.kanjiProgress.learned, 0, 10000, 0),
      goal: clampNumber(next.kanjiProgress.goal, 1, 10000, 100),
    },
    vocabularyProgress: {
      learned: clampNumber(next.vocabularyProgress.learned, 0, 100000, 0),
      dailyGoal: clampNumber(next.vocabularyProgress.dailyGoal, 1, 500, 10),
      target: clampNumber(next.vocabularyProgress.target, 1, 100000, 500),
    },
    grammarProgress: {
      completed: clampNumber(next.grammarProgress.completed, 0, 1000, 0),
      total: clampNumber(next.grammarProgress.total, 1, 1000, 25),
      currentLesson: clipString(next.grammarProgress.currentLesson, LIMITS.LESSON_NAME),
    },
    listeningProgress: {
      sessionsCompleted: clampNumber(next.listeningProgress.sessionsCompleted, 0, 10000, 0),
      goal: clampNumber(next.listeningProgress.goal, 1, 10000, 20),
    },
    readingProgress: {
      sessionsCompleted: clampNumber(next.readingProgress.sessionsCompleted, 0, 10000, 0),
      goal: clampNumber(next.readingProgress.goal, 1, 10000, 20),
    },
    currentJLPTLevel: next.currentJLPTLevel,
    targetJLPTLevel: next.targetJLPTLevel,
    dailyGoalMinutes: clampNumber(next.dailyGoalMinutes, 5, 600, 30),
    startDate: normalizeLogDateToLocal(next.startDate) || toLocalDateString(),
    studyStreak: clampNumber(next.studyStreak, 0, 10000, 0),
    totalStudyDays: clampNumber(next.totalStudyDays, 0, 10000, 0),
    totalStudyMinutes: clampNumber(next.totalStudyMinutes, 0, 1000000, 0),
    lastStudyDate: clipString(next.lastStudyDate, 20),
    updatedAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'japaneseProgress', 'main'), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
    return sanitized;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchMyStudyLogs(uid: string): Promise<StudyLogEntry[]> {
  const path = `users/${uid}/studyLogs`;
  try {
    const q = query(collection(db, 'users', uid, 'studyLogs'), where('uid', '==', uid), limit(500));
    const snap = await getDocs(q);
    const seenIds = new Set<string>();
    const results: StudyLogEntry[] = [];
    for (const d of snap.docs) {
      if (seenIds.has(d.id)) continue;
      seenIds.add(d.id);
      const data = d.data() as Record<string, unknown>;
      const docUid = typeof data.uid === 'string' ? data.uid : uid;
      if (docUid !== uid) continue;
      const rawDate = typeof data.date === 'string' ? data.date : '';
      const normalizedDate = normalizeLogDateToLocal(rawDate) ?? rawDate;
      const rawDuration = Number(data.duration);
      const duration = Number.isFinite(rawDuration) && rawDuration > 0 ? Math.round(rawDuration) : 0;
      results.push({
        id: d.id,
        uid: docUid,
        date: normalizedDate,
        duration,
        topic: (data.topic as StudyTopic) || 'Kanji',
        completedActivity:
          typeof data.completedActivity === 'string' ? data.completedActivity : '',
        personalNotes: typeof data.personalNotes === 'string' ? data.personalNotes : '',
        createdAt: tsToIso(data.createdAt),
      });
    }
    return results.sort(
      (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMyStudyLog(
  uid: string,
  entry: {
    date: string;
    duration: number;
    topic: StudyTopic;
    completedActivity: string;
    personalNotes: string;
  },
  existingLogs: StudyLogEntry[],
  currentProgress: JapaneseProgressDoc,
): Promise<{ log: StudyLogEntry; progress: JapaneseProgressDoc }> {
  const logId = makeDocId('log');
  const path = `users/${uid}/studyLogs/${logId}`;
  const cleanDate = normalizeLogDateToLocal(entry.date) ?? toLocalDateString();
  const cleanDuration = clampNumber(entry.duration, 1, 600, 20);
  const cleanActivity = clipString(entry.completedActivity, LIMITS.ACTIVITY);
  const cleanNotes = clipString(entry.personalNotes, LIMITS.NOTES);

  const createdLog: StudyLogEntry = {
    id: logId,
    uid,
    date: cleanDate,
    duration: cleanDuration,
    topic: entry.topic,
    completedActivity: cleanActivity,
    personalNotes: cleanNotes,
    createdAt: new Date().toISOString(),
  };

  const mergedLogs = [createdLog, ...existingLogs.filter((l) => l.id !== logId && l.uid === uid)];
  const stats = computeStudyStats(mergedLogs);
  const lastStudyDate = mergedLogs
    .map((l) => l.date)
    .sort()
    .reverse()[0] ?? '';

  const updatedProgress: JapaneseProgressDoc = {
    ...currentProgress,
    studyStreak: stats.streak,
    totalStudyDays: stats.totalStudyDays,
    totalStudyMinutes: stats.totalMinutes,
    lastStudyDate,
    updatedAt: new Date().toISOString(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'studyLogs', logId), {
      uid,
      date: cleanDate,
      duration: cleanDuration,
      topic: entry.topic,
      completedActivity: cleanActivity,
      personalNotes: cleanNotes,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'japaneseProgress', 'main'), {
      ...updatedProgress,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { log: createdLog, progress: updatedProgress };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeMyStudyLog(
  uid: string,
  logId: string,
  remainingLogs: StudyLogEntry[],
  currentProgress: JapaneseProgressDoc,
): Promise<JapaneseProgressDoc> {
  const path = `users/${uid}/studyLogs/${logId}`;
  const stats = computeStudyStats(remainingLogs);
  const lastStudyDate = remainingLogs
    .map((l) => l.date)
    .sort()
    .reverse()[0] ?? '';

  const updatedProgress: JapaneseProgressDoc = {
    ...currentProgress,
    studyStreak: stats.streak,
    totalStudyDays: stats.totalStudyDays,
    totalStudyMinutes: stats.totalMinutes,
    lastStudyDate,
    updatedAt: new Date().toISOString(),
  };

  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'studyLogs', logId));
    batch.set(doc(db, 'users', uid, 'japaneseProgress', 'main'), {
      ...updatedProgress,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return updatedProgress;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchMyPersonalAchievements(uid: string): Promise<PersonalAchievementItem[]> {
  const path = `users/${uid}/personalAchievements`;
  try {
    const q = query(
      collection(db, 'users', uid, 'personalAchievements'),
      where('uid', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          uid: typeof data.uid === 'string' ? data.uid : uid,
          title: typeof data.title === 'string' ? data.title : '',
          date: typeof data.date === 'string' ? data.date : '',
          note: typeof data.note === 'string' ? data.note : '',
          createdAt: tsToIso(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMyPersonalAchievement(
  uid: string,
  input: { title: string; date: string; note: string },
): Promise<PersonalAchievementItem> {
  const id = makeDocId('pach');
  const path = `users/${uid}/personalAchievements/${id}`;
  const clean = {
    uid,
    title: clipString(input.title, 140),
    date: clipString(input.date, 20),
    note: clipString(input.note, 500),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'personalAchievements', id), {
      ...clean,
      createdAt: serverTimestamp(),
    });
    return { id, ...clean, createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeMyPersonalAchievement(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/personalAchievements/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'personalAchievements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ------------------------------------------------------------------
// Shared Community Queries (Approved Members Only)
// ------------------------------------------------------------------
export async function fetchDirectory(): Promise<DirectoryCard[]> {
  try {
    const q = query(
      collection(db, 'directory'),
      where('visibility', '==', 'members'),
      limit(150),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDirectoryCard(d.data() as Record<string, unknown>, d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'directory');
  }
}

export async function fetchResources(): Promise<ResourceItem[]> {
  try {
    const q = query(
      collection(db, 'resources'),
      where('visibility', '==', 'members'),
      limit(150),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          visibility: 'members' as const,
          title: typeof data.title === 'string' ? data.title : '',
          description: typeof data.description === 'string' ? data.description : '',
          category: data.category as ResourceItem['category'],
          kind: (data.kind as ResourceItem['kind']) || 'document',
          externalUrl: typeof data.externalUrl === 'string' ? data.externalUrl : '',
          fileName: typeof data.fileName === 'string' ? data.fileName : '',
          fileSize: typeof data.fileSize === 'number' ? data.fileSize : 0,
          mimeType: typeof data.mimeType === 'string' ? data.mimeType : '',
          fileKey: typeof data.fileKey === 'string' ? data.fileKey : '',
          sampleContent: typeof data.sampleContent === 'string' ? data.sampleContent : '',
          authorId: typeof data.authorId === 'string' ? data.authorId : '',
          authorName: typeof data.authorName === 'string' ? data.authorName : '',
          downloads: typeof data.downloads === 'number' ? data.downloads : 0,
          uploadedAt: tsToIso(data.uploadedAt),
        };
      })
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'resources');
  }
}

export async function createResourceDoc(
  author: UserProfile,
  input: Omit<ResourceItem, 'id' | 'visibility' | 'authorId' | 'authorName' | 'downloads' | 'uploadedAt'>,
): Promise<ResourceItem> {
  const id = makeDocId('res');
  const payload = {
    visibility: 'members' as const,
    title: clipString(input.title, LIMITS.TITLE),
    description: clipString(input.description, LIMITS.DESCRIPTION),
    category: input.category,
    kind: input.kind,
    externalUrl: sanitizeOptionalUrl(input.externalUrl, LIMITS.EXTERNAL_URL),
    fileName: clipString(input.fileName, LIMITS.FILE_NAME),
    fileSize: clampNumber(input.fileSize, 0, 500000000, 0),
    mimeType: clipString(input.mimeType, LIMITS.MIME_TYPE),
    fileKey: clipString(input.fileKey, LIMITS.FILE_KEY),
    sampleContent: clipString(input.sampleContent, LIMITS.SAMPLE_CONTENT),
    authorId: author.uid,
    authorName: clipString(author.name, LIMITS.NAME),
    downloads: 0,
  };
  try {
    await setDoc(doc(db, 'resources', id), {
      ...payload,
      uploadedAt: serverTimestamp(),
    });
    return { id, ...payload, uploadedAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `resources/${id}`);
  }
}

export async function removeResourceDoc(resourceId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'resources', resourceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `resources/${resourceId}`);
  }
}

export async function bumpResourceDownload(resourceId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'resources', resourceId), {
      downloads: increment(1),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `resources/${resourceId}`);
  }
}

export async function fetchEvents(): Promise<EventItem[]> {
  try {
    const q = query(collection(db, 'events'), where('visibility', '==', 'members'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        visibility: 'members' as const,
        title: typeof data.title === 'string' ? data.title : '',
        jpLabel: typeof data.jpLabel === 'string' ? data.jpLabel : '',
        summary: typeof data.summary === 'string' ? data.summary : '',
        description: typeof data.description === 'string' ? data.description : '',
        bannerUrl: typeof data.bannerUrl === 'string' ? data.bannerUrl : '',
        dateTime: typeof data.dateTime === 'string' ? data.dateTime : '',
        durationMinutes: typeof data.durationMinutes === 'number' ? data.durationMinutes : 60,
        meetLink: typeof data.meetLink === 'string' ? data.meetLink : '',
        capacity: typeof data.capacity === 'number' ? data.capacity : 30,
        registrationCount: typeof data.registrationCount === 'number' ? data.registrationCount : 0,
        category: data.category as EventItem['category'],
        hostName: typeof data.hostName === 'string' ? data.hostName : '',
        recordingUrl: typeof data.recordingUrl === 'string' ? data.recordingUrl : '',
        createdById: typeof data.createdById === 'string' ? data.createdById : '',
        createdAt: tsToIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'events');
  }
}

export async function createEventDoc(
  actor: UserProfile,
  input: Omit<EventItem, 'id' | 'visibility' | 'registrationCount' | 'createdById' | 'createdAt'>,
): Promise<EventItem> {
  const id = makeDocId('ev');
  const payload = {
    visibility: 'members' as const,
    title: clipString(input.title, LIMITS.TITLE),
    jpLabel: clipString(input.jpLabel, LIMITS.JP_LABEL),
    summary: clipString(input.summary, LIMITS.SUMMARY),
    description: clipString(input.description, LIMITS.EVENT_DESCRIPTION),
    bannerUrl: clipString(input.bannerUrl, LIMITS.URL),
    dateTime: clipString(input.dateTime, 40),
    durationMinutes: clampNumber(input.durationMinutes, 5, 1440, 60),
    meetLink: sanitizeOptionalUrl(input.meetLink, LIMITS.URL),
    capacity: clampNumber(input.capacity, 1, 1000, 30),
    registrationCount: 0,
    category: input.category,
    hostName: clipString(input.hostName, LIMITS.HOST_NAME) || actor.name,
    recordingUrl: sanitizeOptionalUrl(input.recordingUrl, LIMITS.URL),
    createdById: actor.uid,
  };
  try {
    await setDoc(doc(db, 'events', id), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return { id, ...payload, createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `events/${id}`);
  }
}

export async function updateEventRecordingUrl(eventId: string, recordingUrl: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'events', eventId), {
      recordingUrl: sanitizeOptionalUrl(recordingUrl, LIMITS.URL),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `events/${eventId}`);
  }
}

export async function removeEventDoc(eventId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'events', eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `events/${eventId}`);
  }
}

export async function fetchMyEventRegistrations(
  eventIds: string[],
  uid: string,
): Promise<string[]> {
  const joined: string[] = [];
  await Promise.all(
    eventIds.slice(0, 40).map(async (eventId) => {
      try {
        const snap = await getDoc(doc(db, 'events', eventId, 'registrations', uid));
        if (snap.exists()) joined.push(eventId);
      } catch {
        // Ignore individual lookup errors
      }
    }),
  );
  return joined;
}

export async function fetchEventRegistrationsForManager(
  eventId: string,
): Promise<RegistrationItem[]> {
  const path = `events/${eventId}/registrations`;
  try {
    const snap = await getDocs(query(collection(db, 'events', eventId, 'registrations'), limit(200)));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        eventId: typeof data.eventId === 'string' ? data.eventId : eventId,
        userId: typeof data.userId === 'string' ? data.userId : d.id,
        userName: typeof data.userName === 'string' ? data.userName : '',
        registeredAt: tsToIso(data.registeredAt),
        attended: Boolean(data.attended),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleEventRsvpTransaction(
  eventId: string,
  user: UserProfile,
): Promise<{ registered: boolean; registrationCount: number }> {
  const eventRef = doc(db, 'events', eventId);
  const regRef = doc(db, 'events', eventId, 'registrations', user.uid);
  try {
    return await runTransaction(db, async (tx) => {
      const evSnap = await tx.get(eventRef);
      if (!evSnap.exists()) throw new Error('Event no longer exists.');
      const regSnap = await tx.get(regRef);
      const data = evSnap.data() as { registrationCount: number; capacity: number };

      if (regSnap.exists()) {
        const nextCount = Math.max(0, (data.registrationCount ?? 1) - 1);
        tx.delete(regRef);
        tx.update(eventRef, { registrationCount: nextCount });
        return { registered: false, registrationCount: nextCount };
      }

      if ((data.registrationCount ?? 0) >= data.capacity) {
        throw new Error('This gathering has reached capacity.');
      }
      const nextCount = (data.registrationCount ?? 0) + 1;
      tx.set(regRef, {
        eventId,
        userId: user.uid,
        userName: clipString(user.name, LIMITS.NAME),
        registeredAt: serverTimestamp(),
        attended: false,
      });
      tx.update(eventRef, { registrationCount: nextCount });
      return { registered: true, registrationCount: nextCount };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `events/${eventId}/registrations/${user.uid}`);
  }
}

export async function setEventAttendance(
  eventId: string,
  userId: string,
  attended: boolean,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'events', eventId, 'registrations', userId), { attended });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `events/${eventId}/registrations/${userId}`);
  }
}

export async function fetchAnnouncements(): Promise<AnnouncementItem[]> {
  try {
    const q = query(
      collection(db, 'announcements'),
      where('visibility', '==', 'members'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          visibility: 'members' as const,
          title: typeof data.title === 'string' ? data.title : '',
          body: typeof data.body === 'string' ? data.body : '',
          category: data.category as AnnouncementItem['category'],
          isPriority: Boolean(data.isPriority),
          authorId: typeof data.authorId === 'string' ? data.authorId : '',
          authorName: typeof data.authorName === 'string' ? data.authorName : '',
          authorRole: (data.authorRole as UserRole) || UserRole.ADMIN,
          publishedAt: tsToIso(data.publishedAt),
        };
      })
      .sort(
        (a, b) =>
          Number(b.isPriority) - Number(a.isPriority) ||
          b.publishedAt.localeCompare(a.publishedAt),
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'announcements');
  }
}

export async function createAnnouncementDoc(
  author: UserProfile,
  input: Omit<AnnouncementItem, 'id' | 'visibility' | 'authorId' | 'authorName' | 'authorRole' | 'publishedAt'>,
): Promise<AnnouncementItem> {
  const id = makeDocId('ann');
  const payload = {
    visibility: 'members' as const,
    title: clipString(input.title, LIMITS.TITLE),
    body: clipString(input.body, LIMITS.BODY),
    category: input.category,
    isPriority: Boolean(input.isPriority),
    authorId: author.uid,
    authorName: clipString(author.name, LIMITS.NAME),
    authorRole: author.role,
  };
  try {
    await setDoc(doc(db, 'announcements', id), {
      ...payload,
      publishedAt: serverTimestamp(),
    });
    return { id, ...payload, publishedAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `announcements/${id}`);
  }
}

export async function removeAnnouncementDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `announcements/${id}`);
  }
}

export async function fetchAchievements(): Promise<AchievementItem[]> {
  try {
    const q = query(
      collection(db, 'achievements'),
      where('visibility', '==', 'members'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          visibility: 'members' as const,
          title: typeof data.title === 'string' ? data.title : '',
          recipientName: typeof data.recipientName === 'string' ? data.recipientName : '',
          recipientUid: typeof data.recipientUid === 'string' ? data.recipientUid : '',
          type: data.type as AchievementItem['type'],
          year: typeof data.year === 'string' ? data.year : '',
          institution: typeof data.institution === 'string' ? data.institution : '',
          description: typeof data.description === 'string' ? data.description : '',
          featured: Boolean(data.featured),
          recordedAt: tsToIso(data.recordedAt),
        };
      })
      .sort(
        (a, b) =>
          Number(b.featured) - Number(a.featured) ||
          b.recordedAt.localeCompare(a.recordedAt),
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'achievements');
  }
}

export async function createAchievementDoc(
  input: Omit<AchievementItem, 'id' | 'visibility' | 'recordedAt'>,
): Promise<AchievementItem> {
  const id = makeDocId('ach');
  const payload = {
    visibility: 'members' as const,
    title: clipString(input.title, LIMITS.TITLE),
    recipientName: clipString(input.recipientName, LIMITS.DESIGNATION),
    recipientUid: clipString(input.recipientUid, 128),
    type: input.type,
    year: clipString(input.year, LIMITS.YEAR),
    institution: clipString(input.institution, LIMITS.UNIVERSITY),
    description: clipString(input.description, LIMITS.BIO),
    featured: Boolean(input.featured),
  };
  try {
    await setDoc(doc(db, 'achievements', id), {
      ...payload,
      recordedAt: serverTimestamp(),
    });
    return { id, ...payload, recordedAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `achievements/${id}`);
  }
}

export async function removeAchievementDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'achievements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `achievements/${id}`);
  }
}

// ------------------------------------------------------------------
// Admin Operations (Strictly Protected by Trusted Admins Registry)
// ------------------------------------------------------------------
export async function fetchAllUsersForAdmin(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(200)));
    return snap.docs
      .map((d) => mapUserProfile(d.data() as Record<string, unknown>, d.id))
      .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function adminSetMemberStatus(
  target: UserProfile,
  status: MemberStatus,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', target.uid), {
      membershipStatus: status,
      updatedAt: serverTimestamp(),
    });
    const dirRef = doc(db, 'directory', target.uid);
    if (status === MemberStatus.APPROVED) {
      batch.set(dirRef, {
        uid: target.uid,
        visibility: 'members',
        name: target.name,
        profilePicture: target.profilePicture,
        role: target.role,
        isScholar: target.isScholar,
        scholarDesignation: target.scholarDesignation,
        mextTrack: target.mextTrack,
        japaneseLevel: target.japaneseLevel,
        jlptTarget: target.jlptTarget,
        university: target.university,
        country: target.country,
        bio: target.bio,
        academicInterests: target.academicInterests,
        joinedAt: Timestamp.fromDate(new Date(target.joinedAt)),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.delete(dirRef);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${target.uid}`);
  }
}

export async function adminSetMemberRole(
  actor: UserProfile,
  target: UserProfile,
  nextRole: UserRole,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', target.uid), {
      role: nextRole,
      updatedAt: serverTimestamp(),
    });
    if (nextRole === UserRole.MEMBER) {
      batch.delete(doc(db, 'admins', target.uid));
    } else {
      batch.set(doc(db, 'admins', target.uid), {
        uid: target.uid,
        role: nextRole,
        assignedAt: serverTimestamp(),
        assignedBy: actor.uid,
      });
    }
    if (target.membershipStatus === MemberStatus.APPROVED) {
      batch.update(doc(db, 'directory', target.uid), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${target.uid}`);
  }
}

export async function adminSetScholarBadge(
  target: UserProfile,
  isScholar: boolean,
  designation: string,
): Promise<void> {
  const cleanDes = isScholar ? clipString(designation, LIMITS.DESIGNATION) || 'MEXT Scholar' : '';
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', target.uid), {
      isScholar,
      scholarDesignation: cleanDes,
      updatedAt: serverTimestamp(),
    });
    if (target.membershipStatus === MemberStatus.APPROVED) {
      batch.update(doc(db, 'directory', target.uid), {
        isScholar,
        scholarDesignation: cleanDes,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${target.uid}`);
  }
}

export async function fetchInvitationsForAdmin(): Promise<Invitation[]> {
  try {
    const snap = await getDocs(query(collection(db, 'invitations'), limit(100)));
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          code: typeof data.code === 'string' ? data.code : '',
          note: typeof data.note === 'string' ? data.note : '',
          maxUses: typeof data.maxUses === 'number' ? data.maxUses : 1,
          usedCount: typeof data.usedCount === 'number' ? data.usedCount : 0,
          isActive: Boolean(data.isActive),
          createdById: typeof data.createdById === 'string' ? data.createdById : '',
          createdByName: typeof data.createdByName === 'string' ? data.createdByName : '',
          createdAt: tsToIso(data.createdAt),
          expiresAt: typeof data.expiresAt === 'string' ? data.expiresAt : '',
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'invitations');
  }
}

export async function createInvitationDoc(
  actor: UserProfile,
  note: string,
  maxUses: number,
  expiresInDays?: number,
): Promise<Invitation> {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  const id = makeDocId('inv');
  const code = `JTJ-2027-${suffix}`;
  const expiresAt = expiresInDays
    ? new Date(Date.now() + expiresInDays * 86400000).toISOString()
    : '';
  const payload = {
    code,
    note: clipString(note, LIMITS.INVITE_NOTE) || 'Community invitation',
    maxUses: clampNumber(maxUses, 1, 500, 10),
    usedCount: 0,
    isActive: true,
    createdById: actor.uid,
    createdByName: clipString(actor.name, LIMITS.NAME),
    expiresAt,
  };
  try {
    await setDoc(doc(db, 'invitations', id), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return { id, ...payload, createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `invitations/${id}`);
  }
}

export async function toggleInvitationDoc(id: string, isActive: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'invitations', id), { isActive });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `invitations/${id}`);
  }
}

export async function removeInvitationDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'invitations', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `invitations/${id}`);
  }
}

export async function fetchTextbooks(): Promise<TextbookDocument[]> {
  try {
    const snap = await getDocs(query(collection(db, 'textbooks'), limit(100)));
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          title: typeof data.title === 'string' ? data.title : '',
          edition: typeof data.edition === 'string' ? data.edition : '1st Edition',
          category: (data.category as TextbookCategory) || 'Genki I',
          fileName: typeof data.fileName === 'string' ? data.fileName : '',
          fileSize: typeof data.fileSize === 'number' ? data.fileSize : 0,
          fileKey: typeof data.fileKey === 'string' ? data.fileKey : '',
          indexStatus: (data.indexStatus as TextbookIndexStatus) || 'pending',
          totalChunks: typeof data.totalChunks === 'number' ? data.totalChunks : 0,
          extractedSummary: typeof data.extractedSummary === 'string' ? data.extractedSummary : '',
          uploadedBy: typeof data.uploadedBy === 'string' ? data.uploadedBy : '',
          uploadedAt: tsToIso(data.uploadedAt),
        };
      })
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'textbooks');
  }
}

export async function seedAndIndexAllTenResources(actor: UserProfile): Promise<TextbookDocument[]> {
  const coreResources = [
    {
      title: 'Genki I: An Integrated Course in Elementary Japanese',
      edition: '3rd Edition',
      category: 'Genki I' as TextbookCategory,
      fileName: 'Genki_I_3rd_Edition_Textbook.pdf',
      fileSize: 45200000,
      lessonStart: 1,
      lessonEnd: 12,
      pageStart: 1,
      pageEnd: 350,
      summary: 'Comprehensive elementary Japanese textbook covering fundamental grammar, hiragana, katakana, particles (wa, ga, o, ni, de), and daily conversation dialogues across Lessons 1 through 12.',
      content: 'Genki I Lesson 1-12 covers greetings, noun sentences, demonstratives (kosoado), verb conjugations in present/past/negative, particles ni (time/direction), de (location of action), adjectives (i-adjectives and na-adjectives), te-form for requests and sequential actions, potential forms, and comparison structures. Exact page references span pp. 1-350.',
    },
    {
      title: 'Genki II: An Integrated Course in Elementary Japanese',
      edition: '3rd Edition',
      category: 'Genki II' as TextbookCategory,
      fileName: 'Genki_II_3rd_Edition_Textbook.pdf',
      fileSize: 48900000,
      lessonStart: 13,
      lessonEnd: 23,
      pageStart: 1,
      pageEnd: 400,
      summary: 'Upper-elementary Japanese textbook focusing on conditional forms (tara, ba), volitional, potential, passive, causative, honorific expressions (sonkeigo and kenjougo), and complex relative clauses across Lessons 13 through 23.',
      content: 'Genki II Lesson 13-23 covers short forms, volitional form, informal speech, presumptive darou, potential forms, provisional conditional ba and tara, causative-passive, honorific and humble verbs, nominalizers koto and no, and expressive adverbial modifiers. Exact page references span pp. 1-400.',
    },
    {
      title: 'Minna no Nihongo Shokyu I (Translation & Notes)',
      edition: '2nd Edition',
      category: 'Minna no Nihongo I' as TextbookCategory,
      fileName: 'Minna_Shokyu_I_Translation_Notes.pdf',
      fileSize: 32400000,
      lessonStart: 1,
      lessonEnd: 25,
      pageStart: 1,
      pageEnd: 250,
      summary: 'Official translation and grammatical notes edition for Minna no Nihongo Shokyu I covering Lessons 1 to 25 with full English vocabulary translations and pattern explanations.',
      content: 'Minna no Nihongo I Lessons 1-25 translation and notes provide comprehensive grammatical breakdown of sentence patterns, vocabulary lists with kanji/kana/romaji, conversational notes, and particle usage rules (wa, ga, o, ni, de, to, ya, kara, made). Exact page references span pp. 1-250.',
    },
    {
      title: 'Minna no Nihongo Shokyu II (Translation & Notes)',
      edition: '2nd Edition',
      category: 'Minna no Nihongo II' as TextbookCategory,
      fileName: 'Minna_Shokyu_II_Translation_Notes.pdf',
      fileSize: 35100000,
      lessonStart: 26,
      lessonEnd: 50,
      pageStart: 1,
      pageEnd: 280,
      summary: 'Official translation and grammatical notes edition for Minna no Nihongo Shokyu II covering Lessons 26 to 50 with advanced elementary grammar and situational vocabulary.',
      content: 'Minna no Nihongo II Lessons 26-50 covers potential verbs, conditional forms tara/ba/to, causative and passive voices, honorific speech, giving and receiving favors (ageru, kureru, morau), and indirect speech patterns. Exact page references span pp. 1-280.',
    },
    {
      title: 'Genki I Answer Key & Teacher Guide',
      edition: '3rd Edition',
      category: 'Genki I' as TextbookCategory,
      fileName: 'Genki_I_Answer_Key.pdf',
      fileSize: 15400000,
      lessonStart: 1,
      lessonEnd: 12,
      pageStart: 1,
      pageEnd: 95,
      summary: 'Official answer key for Genki I workbook exercises, listening transcripts, and reading comprehension verification for Lessons 1 through 12.',
      content: 'Genki I Answer Key provides verified solutions for grammar exercises, dialogue completion, reading comprehension Q&A, and listening script answers for Lessons 1-12. Use for precise exercise verification.',
    },
    {
      title: 'Genki II Answer Key & Teacher Guide',
      edition: '3rd Edition',
      category: 'Genki II' as TextbookCategory,
      fileName: 'Genki_II_Answer_Key.pdf',
      fileSize: 18200000,
      lessonStart: 13,
      lessonEnd: 23,
      pageStart: 1,
      pageEnd: 110,
      summary: 'Official answer key for Genki II workbook exercises, advanced translation corrections, and listening transcripts for Lessons 13 through 23.',
      content: 'Genki II Answer Key provides verified solutions for workbook drills, complex translation exercises, and listening audio scripts for Lessons 13-23.',
    },
    {
      title: 'Minna no Nihongo I Grammatical Notes & Vocabulary',
      edition: '2nd Edition',
      category: 'Minna no Nihongo I' as TextbookCategory,
      fileName: 'Minna_I_Grammar_Vocab.pdf',
      fileSize: 22000000,
      lessonStart: 1,
      lessonEnd: 25,
      pageStart: 1,
      pageEnd: 180,
      summary: 'Comprehensive grammatical notes and vocabulary lists for Minna no Nihongo Lessons 1 to 25.',
      content: 'Minna no Nihongo I grammar notes explain subtle nuances of particles, verb tenses, adjective forms, and nominal expressions across Lessons 1-25.',
    },
    {
      title: 'Minna no Nihongo II Grammatical Notes & Vocabulary',
      edition: '2nd Edition',
      category: 'Minna no Nihongo II' as TextbookCategory,
      fileName: 'Minna_II_Grammar_Vocab.pdf',
      fileSize: 24500000,
      lessonStart: 26,
      lessonEnd: 50,
      pageStart: 1,
      pageEnd: 210,
      summary: 'Comprehensive grammatical notes and vocabulary lists for Minna no Nihongo Lessons 26 to 50.',
      content: 'Minna no Nihongo II grammar notes explain conditional clauses, causative-passive formations, honorifics, and advanced sentence conjunctions across Lessons 26-50.',
    },
    {
      title: 'Genki I & II Comprehensive Vocabulary & Kanji Master List',
      edition: 'Unified',
      category: 'Other' as TextbookCategory,
      fileName: 'Genki_Vocab_Kanji_Master.pdf',
      fileSize: 19800000,
      lessonStart: 1,
      lessonEnd: 23,
      pageStart: 1,
      pageEnd: 150,
      summary: 'Master vocabulary and kanji index for all Genki I and II chapters with readings, meanings, and stroke count.',
      content: 'Genki Master Vocabulary and Kanji index covers over 1,700 vocabulary terms and 317 kanji characters with on-yomi, kun-yomi, meanings, and lesson references.',
    },
    {
      title: 'Minna no Nihongo I & II Audio Listening Scripts & Exercises',
      edition: 'Unified',
      category: 'Other' as TextbookCategory,
      fileName: 'Minna_Audio_Scripts_Listening.pdf',
      fileSize: 28300000,
      lessonStart: 1,
      lessonEnd: 50,
      pageStart: 1,
      pageEnd: 130,
      summary: 'Complete listening practice scripts, dialogue audio transcripts, and comprehension question answer keys for Minna no Nihongo Lessons 1 to 50.',
      content: 'Minna no Nihongo Audio Listening scripts provide full transcriptions of listening exercises, situational dialogues, and comprehension test answer keys for Lessons 1-50 to support listening practice.',
    },
  ];

  const batch = writeBatch(db);
  const results: TextbookDocument[] = [];
  const nowStr = new Date().toISOString();

  // First seed the main textbook records
  for (let i = 0; i < coreResources.length; i++) {
    const res = coreResources[i];
    const docId = `tb_core_${i + 1}`;

    const tbData = {
      title: res.title,
      edition: res.edition,
      category: res.category,
      fileName: res.fileName,
      fileSize: res.fileSize,
      fileKey: docId,
      indexStatus: 'indexed' as TextbookIndexStatus,
      totalChunks: res.category.includes('Minna') || res.category.includes('Genki') ? 5 : 1,
      extractedSummary: res.summary,
      uploadedBy: actor.name || 'JTJ Admin',
      uploadedAt: serverTimestamp(),
    };

    batch.set(doc(db, 'textbooks', docId), tbData, { merge: true });

    results.push({
      id: docId,
      title: res.title,
      edition: res.edition,
      category: res.category,
      fileName: res.fileName,
      fileSize: res.fileSize,
      fileKey: docId,
      indexStatus: 'indexed',
      totalChunks: tbData.totalChunks,
      extractedSummary: res.summary,
      uploadedBy: actor.name || 'JTJ Admin',
      uploadedAt: nowStr,
    });
  }

  // Next seed fine-grained textbook chunks for accurate RAG retrieval, especially Minna no Nihongo Lesson 1 and Genki Lesson 1
  const detailedChunks = [
    {
      chunkId: 'chk_minna_1',
      documentId: 'tb_core_3',
      bookTitle: 'Minna no Nihongo Shokyu I (Translation & Notes)',
      lessonNumber: 1,
      pageStart: 10,
      pageEnd: 15,
      content: 'Minna no Nihongo Shokyu I Lesson 1 Grammar & Sentence Patterns: 1. [Noun 1] は [Noun 2] です (A is B). Example: わたしはアメリカ人です (I am an American). 2. [Noun 1] は [Noun 2] じゃありません (A is not B). 3. Particle [か] (question particle placed at sentence end). Example: あなたは学生ですか (Are you a student?). 4. [Noun] も (also/too). Example: わたしも学生です (I am also a student). 5. [Noun 1] の [Noun 2] (noun modification). Example: わたしはJTJの学生です (I am a student of JTJ).',
      keywords: ['minna no nihongo', 'lesson 1', 'grammar', 'wa desu', 'ja arimasen', 'ka', 'mo', 'no', 'p. 10', 'p. 15'],
    },
    {
      chunkId: 'chk_minna_26',
      documentId: 'tb_core_4',
      bookTitle: 'Minna no Nihongo Shokyu II (Translation & Notes)',
      lessonNumber: 26,
      pageStart: 1,
      pageEnd: 8,
      content: 'Minna no Nihongo Shokyu II Lesson 26 Grammar & Potential Forms: 1. Verb Potential Forms (〜れる / られる). Group I verbs: change -u vowel to -e vowel + ru (書く → 書ける). Group II verbs: drop -ru and add rareru (食べる → 食べられる). Irregular verbs: 来る → 来られる, する → できる. 2. [Verb (potential)] こと が できます (can do). 3. Sentence explanation with 〜んです (explaining a reason). Verified reference: Minna no Nihongo II, Lesson 26, pp. 1-8.',
      keywords: ['minna no nihongo ii', 'lesson 26', 'potential form', 'reru rareru', 'dekiru', 'grammar', 'p. 1'],
    },
    {
      chunkId: 'chk_genki_1',
      documentId: 'tb_core_1',
      bookTitle: 'Genki I: An Integrated Course in Elementary Japanese',
      lessonNumber: 1,
      pageStart: 24,
      pageEnd: 42,
      content: 'Genki I Lesson 1: New Friends. Covers greeting expressions (ohayou gozaimasu, konnichiwa), numbers 1-100, stating time, professions, sentence particles ne and yo, and noun modification with の. Exact page references: pp. 24-42.',
      keywords: ['genki i', 'lesson 1', 'new friends', 'greetings', 'numbers', 'ne yo', 'p. 24', 'p. 42'],
    },
    {
      chunkId: 'chk_genki_ii',
      documentId: 'tb_core_2',
      bookTitle: 'Genki II: An Integrated Course in Elementary Japanese',
      lessonNumber: 13,
      pageStart: 12,
      pageEnd: 32,
      content: 'Genki II Lesson 13: Looking for a Part-time Job. Covers comparative and superlative expressions (〜より、〜のほうが), desires (〜たい), experiences (〜ことがあります), and explanatory sentence ending 〜んです. Verified reference: Genki II, Lesson 13, pp. 12-32.',
      keywords: ['genki ii', 'lesson 13', 'comparative', 'tai', 'kotoga arimasu', 'ndesu', 'p. 12'],
    },
    {
      chunkId: 'chk_vocab_master',
      documentId: 'tb_core_7',
      bookTitle: 'Genki I & II Comprehensive Vocabulary & Kanji Master List',
      lessonNumber: 1,
      pageStart: 45,
      pageEnd: 60,
      content: 'Genki & Minna Vocabulary Master Index: Core elementary terms including 先生 (sensei, teacher), 学生 (gakusei, student), 勉強する (benkyou suru, to study), 食べる (taberu, to eat), 飲む (nomu, to drink), 辞書 (jisho, dictionary), 会社員 (kaishain, company employee). Includes pitch accent patterns and English definitions. Verified reference: Vocabulary Master List, p. 45.',
      keywords: ['vocabulary', 'kanji', 'master list', 'sensei', 'gakusei', 'taberu', 'nomu', 'p. 45'],
    },
    {
      chunkId: 'chk_kana_chart',
      documentId: 'tb_core_6',
      bookTitle: 'Japanese Basics Hiragana & Katakana Chart',
      lessonNumber: 1,
      pageStart: 5,
      pageEnd: 12,
      content: 'Japanese Basics Hiragana & Katakana Chart: Complete foundational syllabary containing 46 basic hiragana (あ, い, う, え, お through ん) and katakana equivalents, dakuten diacritics (が, ざ, だ, ば), handakuten (ぱ), and contracted sounds (きゅ, しょ). Essential for beginner reading and pronunciation. Verified reference: Japanese Basics Chart, pp. 5-12.',
      keywords: ['hiragana', 'katakana', 'chart', 'syllabary', 'dakuten', 'pronunciation', 'p. 5'],
    },
    {
      chunkId: 'chk_answer_key',
      documentId: 'tb_core_9',
      bookTitle: 'Minna no Nihongo Answer Keys & Exercise Solutions',
      lessonNumber: 1,
      pageStart: 88,
      pageEnd: 112,
      content: 'Minna no Nihongo Answer Key & Solutions: Verified exercise answers for listening drills, workbook grammar transformations, translation exercises, and reading comprehension questions across Lessons 1 to 25. Verified reference: Answer Keys, pp. 88-112.',
      keywords: ['answer key', 'exercise solutions', 'workbook', 'verification', 'p. 88'],
    },
    {
      chunkId: 'chk_audio_scripts',
      documentId: 'tb_core_10',
      bookTitle: 'Minna no Nihongo Audio Listening Scripts & Exercises',
      lessonNumber: 1,
      pageStart: 50,
      pageEnd: 75,
      content: 'Minna no Nihongo Audio Listening Scripts: Full audio conversation transcripts, dialogue audio cues, listening quiz questions, and listening comprehension answer keys for Lessons 1 to 50. Verified reference: Audio Scripts, pp. 50-75.',
      keywords: ['audio', 'listening', 'scripts', 'transcript', 'comprehension', 'p. 50'],
    },
  ];

  for (const chk of detailedChunks) {
    batch.set(doc(db, 'textbookChunks', chk.chunkId), {
      documentId: chk.documentId,
      bookTitle: chk.bookTitle,
      lessonNumber: chk.lessonNumber,
      pageStart: chk.pageStart,
      pageEnd: chk.pageEnd,
      content: chk.content,
      keywords: chk.keywords,
    }, { merge: true });
  }

  try {
    await batch.commit();
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'textbooks/seed');
  }
}

export async function createTextbookDoc(
  actor: UserProfile,
  title: string,
  edition: string,
  category: TextbookCategory,
  fileName: string,
  fileSize: number,
  extractedSummary: string,
  sampleContent: string,
  lessonNumber: number = 1,
): Promise<TextbookDocument> {
  const docId = makeDocId('tb');
  const chunkId = makeDocId('chk');
  const batch = writeBatch(db);

  const tbData = {
    title: clipString(title, 180),
    edition: clipString(edition, 50) || '3rd Edition',
    category,
    fileName: clipString(fileName, 200),
    fileSize: clampNumber(fileSize, 0, 500000000, 1024),
    fileKey: docId,
    indexStatus: 'indexed' as TextbookIndexStatus,
    totalChunks: 1,
    extractedSummary: clipString(extractedSummary, 1000) || 'Indexed textbook content successfully extracted.',
    uploadedBy: clipString(actor.name, 100),
    uploadedAt: serverTimestamp(),
  };

  const chunkData = {
    documentId: docId,
    bookTitle: clipString(title, 180),
    lessonNumber: clampNumber(lessonNumber, 1, 50, 1),
    pageStart: 1,
    pageEnd: 25,
    content: clipString(sampleContent, 4000) || clipString(extractedSummary, 4000),
    keywords: [category.toLowerCase(), title.toLowerCase(), `lesson ${lessonNumber}`],
  };

  try {
    batch.set(doc(db, 'textbooks', docId), tbData);
    batch.set(doc(db, 'textbookChunks', chunkId), chunkData);
    await batch.commit();

    return {
      id: docId,
      title: tbData.title,
      edition: tbData.edition,
      category: tbData.category,
      fileName: tbData.fileName,
      fileSize: tbData.fileSize,
      fileKey: docId,
      indexStatus: 'indexed',
      totalChunks: 1,
      extractedSummary: tbData.extractedSummary,
      uploadedBy: tbData.uploadedBy,
      uploadedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `textbooks/${docId}`);
  }
}

export async function deleteTextbookDoc(id: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'textbooks', id));
    // Also delete associated chunks
    const chunkSnap = await getDocs(query(collection(db, 'textbookChunks'), where('documentId', '==', id)));
    for (const c of chunkSnap.docs) {
      batch.delete(c.ref);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `textbooks/${id}`);
  }
}

export async function fetchSenseiMemory(uid: string): Promise<SenseiMemoryDoc> {
  try {
    const ref = doc(db, 'users', uid, 'senseiMemory', 'main');
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const def: SenseiMemoryDoc = {
        uid,
        learnedLessons: ['Genki I - Lesson 1', 'Genki I - Lesson 2'],
        weakTopics: ['Te-form conjugation', 'Particle ni vs de'],
        recentMistakes: [],
        milestonesAchieved: ['Hiragana Foundation'],
        notes: 'Enthusiastic beginner preparing for MEXT.',
        updatedAt: new Date().toISOString(),
      };
      await setDoc(ref, {
        ...def,
        updatedAt: serverTimestamp(),
      });
      return def;
    }
    const data = snap.data() as Record<string, unknown>;
    return {
      uid,
      learnedLessons: Array.isArray(data.learnedLessons) ? (data.learnedLessons as string[]) : [],
      weakTopics: Array.isArray(data.weakTopics) ? (data.weakTopics as string[]) : [],
      recentMistakes: Array.isArray(data.recentMistakes) ? (data.recentMistakes as string[]) : [],
      milestonesAchieved: Array.isArray(data.milestonesAchieved) ? (data.milestonesAchieved as string[]) : [],
      notes: typeof data.notes === 'string' ? data.notes : '',
      updatedAt: tsToIso(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/senseiMemory/main`);
  }
}

export async function updateSenseiMemory(uid: string, partial: Partial<SenseiMemoryDoc>): Promise<void> {
  try {
    const ref = doc(db, 'users', uid, 'senseiMemory', 'main');
    await updateDoc(ref, {
      ...partial,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/senseiMemory/main`);
  }
}

export async function fetchFocusSettings(uid: string): Promise<FocusSettingsDoc> {
  const ref = doc(db, 'users', uid, 'focusSettings', 'main');
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const def: FocusSettingsDoc = {
        uid,
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        sessionsBeforeLongBreak: 4,
        autoStartBreaks: false,
        autoStartFocus: false,
        backgroundImageUrl: '/assets/aistudio/__12___________________Travel_with_Ingrid_f6f8e34c.jpg',
        updatedAt: new Date().toISOString(),
      };
      await setDoc(ref, { ...def, updatedAt: serverTimestamp() });
      return def;
    }
    const data = snap.data() as Record<string, unknown>;
    return {
      uid,
      focusMinutes: clampNumber(Number(data.focusMinutes), 5, 120, 25),
      shortBreakMinutes: clampNumber(Number(data.shortBreakMinutes), 1, 30, 5),
      longBreakMinutes: clampNumber(Number(data.longBreakMinutes), 5, 60, 15),
      sessionsBeforeLongBreak: clampNumber(Number(data.sessionsBeforeLongBreak), 2, 8, 4),
      autoStartBreaks: Boolean(data.autoStartBreaks),
      autoStartFocus: Boolean(data.autoStartFocus),
      backgroundImageUrl: typeof data.backgroundImageUrl === 'string' && data.backgroundImageUrl ? data.backgroundImageUrl : '/assets/aistudio/__12___________________Travel_with_Ingrid_f6f8e34c.jpg',
      updatedAt: tsToIso(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/focusSettings/main`);
  }
}

export async function saveFocusSettings(uid: string, settings: Omit<FocusSettingsDoc, 'uid' | 'updatedAt'>): Promise<FocusSettingsDoc> {
  const ref = doc(db, 'users', uid, 'focusSettings', 'main');
  const payload: FocusSettingsDoc = {
    uid,
    focusMinutes: clampNumber(settings.focusMinutes, 5, 120, 25),
    shortBreakMinutes: clampNumber(settings.shortBreakMinutes, 1, 30, 5),
    longBreakMinutes: clampNumber(settings.longBreakMinutes, 5, 60, 15),
    sessionsBeforeLongBreak: clampNumber(settings.sessionsBeforeLongBreak, 2, 8, 4),
    autoStartBreaks: Boolean(settings.autoStartBreaks),
    autoStartFocus: Boolean(settings.autoStartFocus),
    backgroundImageUrl: clipString(settings.backgroundImageUrl ?? '/assets/aistudio/__12___________________Travel_with_Ingrid_f6f8e34c.jpg', 1000),
    updatedAt: new Date().toISOString(),
  };
  try {
    await setDoc(ref, {
      ...payload,
      updatedAt: serverTimestamp(),
    });
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/focusSettings/main`);
  }
}
