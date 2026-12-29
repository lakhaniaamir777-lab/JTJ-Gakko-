import {
  AchievementItem,
  AchievementType,
  JapaneseProgressDoc,
  StudyLogEntry,
  UserProfile,
} from '../types';
import { computeStudyStats } from './studyStats';

export interface JapaneseStamp {
  id: string;
  title: string;
  jpLabel: string;
  stampChar: string;
  category: 'learning' | 'community' | 'official';
  criteria: string;
  detail: string;
  earned: boolean;
  verifiedBy: 'tracker' | 'activity' | 'admin';
}

/**
 * Computes Japanese achievement stamps strictly from the authenticated member's
 * real saved Firestore records and administrator-issued recognition.
 * Zero fake or placeholder stamps are ever awarded.
 */
export function computeMemberStamps(params: {
  user: UserProfile;
  progress: JapaneseProgressDoc;
  studyLogs: StudyLogEntry[];
  registeredEventCount: number;
  officialAchievements: AchievementItem[];
}): JapaneseStamp[] {
  const { user, progress, studyLogs, registeredEventCount, officialAchievements } = params;
  const stats = computeStudyStats(studyLogs);
  const myOfficial = officialAchievements.filter(
    (a) => a.recipientUid && a.recipientUid === user.uid,
  );
  const isCompWinner = myOfficial.some((a) => a.type === AchievementType.COMPETITION);
  const isMextOfficial =
    user.isScholar || myOfficial.some((a) => a.type === AchievementType.MEXT_SELECTION);

  return [
    {
      id: 'stamp-hiragana',
      title: 'Hiragana Master',
      jpLabel: '平仮名',
      stampChar: 'あ',
      category: 'learning',
      criteria: 'Complete all 46 Hiragana characters',
      detail: `${progress.hiraganaProgress.learned} / 46 learned`,
      earned: progress.hiraganaProgress.learned >= progress.hiraganaProgress.total,
      verifiedBy: 'tracker',
    },
    {
      id: 'stamp-katakana',
      title: 'Katakana Master',
      jpLabel: '片仮名',
      stampChar: 'ア',
      category: 'learning',
      criteria: 'Complete all 46 Katakana characters',
      detail: `${progress.katakanaProgress.learned} / 46 learned`,
      earned: progress.katakanaProgress.learned >= progress.katakanaProgress.total,
      verifiedBy: 'tracker',
    },
    {
      id: 'stamp-vocab-50',
      title: 'First 50 Vocabulary Words',
      jpLabel: '語彙五十',
      stampChar: '語',
      category: 'learning',
      criteria: 'Record 50 vocabulary words in your tracker',
      detail: `${progress.vocabularyProgress.learned} words recorded`,
      earned: progress.vocabularyProgress.learned >= 50,
      verifiedBy: 'tracker',
    },
    {
      id: 'stamp-kanji-100',
      title: 'First 100 Kanji',
      jpLabel: '漢字百',
      stampChar: '漢',
      category: 'learning',
      criteria: 'Record 100 kanji in your tracker',
      detail: `${progress.kanjiProgress.learned} kanji recorded`,
      earned: progress.kanjiProgress.learned >= 100,
      verifiedBy: 'tracker',
    },
    {
      id: 'stamp-streak-7',
      title: 'Seven-Day Study Streak',
      jpLabel: '七日継続',
      stampChar: '続',
      category: 'learning',
      criteria: 'Maintain a 7-day study streak in Study Log',
      detail: `${stats.streak}-day current streak`,
      earned: stats.streak >= 7,
      verifiedBy: 'activity',
    },
    {
      id: 'stamp-first-event',
      title: 'First JTJ Event',
      jpLabel: '初参加',
      stampChar: '集',
      category: 'community',
      criteria: 'Register for at least one JTJ community event',
      detail:
        registeredEventCount === 0
          ? 'No events joined yet'
          : `${registeredEventCount} ${registeredEventCount === 1 ? 'event' : 'events'} joined`,
      earned: registeredEventCount >= 1,
      verifiedBy: 'activity',
    },
    {
      id: 'stamp-competition',
      title: 'Competition Winner',
      jpLabel: '優勝',
      stampChar: '勝',
      category: 'official',
      criteria: 'Awarded by JTJ administrators for competition wins',
      detail: isCompWinner ? 'Verified by JTJ admin' : 'Admin recognition',
      earned: isCompWinner,
      verifiedBy: 'admin',
    },
    {
      id: 'stamp-mext-scholar',
      title: 'MEXT Scholar',
      jpLabel: '国費留学',
      stampChar: '祝',
      category: 'official',
      criteria: 'Verified MEXT Scholar status granted by JTJ admin',
      detail: isMextOfficial ? user.scholarDesignation || 'Verified Scholar' : 'Admin recognition',
      earned: isMextOfficial,
      verifiedBy: 'admin',
    },
  ];
}
