import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  User as FirebaseUser,
} from 'firebase/auth';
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
  ToastMessage,
  UserProfile,
  UserRole,
  TextbookDocument,
} from '../types';
import { auth, googleProvider } from '../lib/firebase';
import {
  adminSetMemberRole,
  adminSetMemberStatus,
  adminSetScholarBadge,
  bumpResourceDownload,
  createAchievementDoc,
  createAnnouncementDoc,
  createEmptyJapaneseProgress,
  createEventDoc,
  createInvitationDoc,
  createMyPersonalAchievement,
  createMyStudyLog,
  createResourceDoc,
  ensureUserProfile,
  fetchAchievements,
  fetchAllUsersForAdmin,
  fetchAnnouncements,
  fetchDirectory,
  fetchEventRegistrationsForManager,
  fetchEvents,
  fetchInvitationsForAdmin,
  fetchMyEventRegistrations,
  fetchMyJapaneseProgress,
  fetchMyPersonalAchievements,
  fetchMyStudyLogs,
  fetchResources,
  removeAchievementDoc,
  removeAnnouncementDoc,
  removeEventDoc,
  removeInvitationDoc,
  removeMyPersonalAchievement,
  removeMyStudyLog,
  removeResourceDoc,
  saveMyJapaneseProgress,
  saveOwnProfile,
  setEventAttendance,
  toggleEventRsvpTransaction,
  toggleInvitationDoc,
  updateEventRecordingUrl,
  updatePendingInviteCode,
  fetchTextbooks,
  seedAndIndexAllTenResources,
} from '../lib/firestoreService';
import {
  canAccessAdmin,
  canAssignRole,
  canManageAchievements,
  canManageAnnouncements,
  canManageEvents,
  canManageInvitations,
  canManageMembers,
  canManageResources,
} from '../lib/permissions';
import { deleteUploadedFile } from '../lib/fileStore';

interface OwnProfilePatch {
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
}

interface HubContextValue {
  firebaseUser: FirebaseUser | null;
  currentUser: UserProfile | null;
  authReady: boolean;
  dataLoading: boolean;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (title: string, description?: string, tone?: ToastMessage['tone']) => void;
  // Shared community data (approved members only)
  directory: DirectoryCard[];
  resources: ResourceItem[];
  events: EventItem[];
  myRegisteredEventIds: string[];
  announcements: AnnouncementItem[];
  achievements: AchievementItem[];
  // Strictly owner-only personal data
  japaneseProgress: JapaneseProgressDoc | null;
  studyLogs: StudyLogEntry[];
  personalAchievements: PersonalAchievementItem[];
  // Admin-only collections
  adminUsers: UserProfile[];
  adminInvitations: Invitation[];
  textbooks: TextbookDocument[];
  seedSenseiKnowledgeBase: () => Promise<boolean>;
  // Auth
  signInWithGoogle: (inviteCode?: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  submitPendingInviteCode: (code: string) => Promise<boolean>;
  // Profile & Onboarding
  updateOwnProfile: (patch: OwnProfilePatch) => Promise<boolean>;
  completeOnboarding: (patch: OwnProfilePatch) => Promise<boolean>;
  // Personal Japanese Journey (strictly owner-scoped in Firestore)
  updateMyJapaneseProgress: (next: JapaneseProgressDoc) => Promise<boolean>;
  addStudyLog: (entry: {
    date: string;
    duration: number;
    topic: StudyTopic;
    completedActivity: string;
    personalNotes: string;
  }) => Promise<boolean>;
  deleteStudyLog: (logId: string) => Promise<boolean>;
  // Personal Achievements
  addPersonalAchievement: (input: { title: string; date: string; note: string }) => Promise<boolean>;
  deletePersonalAchievement: (id: string) => Promise<boolean>;
  // Shared Content Operations
  addResource: (
    item: Omit<
      ResourceItem,
      'id' | 'visibility' | 'authorId' | 'authorName' | 'downloads' | 'uploadedAt'
    >,
  ) => Promise<boolean>;
  deleteResource: (resourceId: string) => Promise<boolean>;
  incrementResourceDownload: (resourceId: string) => Promise<void>;
  addEvent: (
    item: Omit<EventItem, 'id' | 'visibility' | 'registrationCount' | 'createdById' | 'createdAt'>,
  ) => Promise<boolean>;
  updateEventRecording: (eventId: string, recordingUrl: string) => Promise<boolean>;
  deleteEvent: (eventId: string) => Promise<boolean>;
  toggleEventRegistration: (eventId: string) => Promise<boolean>;
  loadEventRegistrations: (eventId: string) => Promise<RegistrationItem[]>;
  updateAttendance: (eventId: string, userId: string, attended: boolean) => Promise<boolean>;
  addAnnouncement: (
    item: Omit<
      AnnouncementItem,
      'id' | 'visibility' | 'authorId' | 'authorName' | 'authorRole' | 'publishedAt'
    >,
  ) => Promise<boolean>;
  deleteAnnouncement: (announcementId: string) => Promise<boolean>;
  addAchievement: (
    item: Omit<AchievementItem, 'id' | 'visibility' | 'recordedAt'>,
  ) => Promise<boolean>;
  deleteAchievement: (achievementId: string) => Promise<boolean>;
  // Admin Operations
  refreshAdminData: () => Promise<void>;
  updateMemberStatus: (target: UserProfile, status: MemberStatus) => Promise<boolean>;
  updateMemberRole: (target: UserProfile, role: UserRole) => Promise<boolean>;
  updateMemberScholarBadge: (
    target: UserProfile,
    isScholar: boolean,
    scholarDesignation?: string,
  ) => Promise<boolean>;
  createInvitation: (
    note: string,
    maxUses: number,
    expiresInDays?: number,
  ) => Promise<Invitation | null>;
  toggleInvitationActive: (invitationId: string, nextActive: boolean) => Promise<boolean>;
  deleteInvitation: (invitationId: string) => Promise<boolean>;
}

const HubContext = createContext<HubContextValue | null>(null);

function makeToastId(): string {
  return `toast-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function HubProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Shared collections (empty by default — zero demo data)
  const [directory, setDirectory] = useState<DirectoryCard[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [myRegisteredEventIds, setMyRegisteredEventIds] = useState<string[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);

  // Owner-only private collections
  const [japaneseProgress, setJapaneseProgress] = useState<JapaneseProgressDoc | null>(null);
  const [studyLogs, setStudyLogs] = useState<StudyLogEntry[]>([]);
  const [personalAchievements, setPersonalAchievements] = useState<PersonalAchievementItem[]>([]);

  // Admin collections
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminInvitations, setAdminInvitations] = useState<Invitation[]>([]);
  const [textbooks, setTextbooks] = useState<TextbookDocument[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, description?: string, tone: ToastMessage['tone'] = 'default') => {
      const id = makeToastId();
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    [],
  );

  const seedSenseiKnowledgeBase = useCallback(async (): Promise<boolean> => {
    if (!currentUser || !canManageResources(currentUser.role)) {
      pushToast('Permission denied', 'Only administrators or resource managers can index textbooks.', 'error');
      return false;
    }
    try {
      const indexed = await seedAndIndexAllTenResources(currentUser);
      setTextbooks(indexed);
      pushToast('Knowledge Base Indexed', 'Successfully indexed all 10 core Japanese textbooks into JTJ Sensei RAG.', 'success');
      return true;
    } catch {
      pushToast('Indexing failed', undefined, 'error');
      return false;
    }
  }, [currentUser, pushToast]);

  const clearAllState = useCallback(() => {
    setCurrentUser(null);
    setDirectory([]);
    setResources([]);
    setEvents([]);
    setMyRegisteredEventIds([]);
    setAnnouncements([]);
    setAchievements([]);
    setJapaneseProgress(null);
    setStudyLogs([]);
    setPersonalAchievements([]);
    setAdminUsers([]);
    setAdminInvitations([]);
  }, []);

  const loadMemberData = useCallback(async (profile: UserProfile) => {
    setDataLoading(true);
    try {
      // Strictly owner-only personal Japanese journey & private records
      const [prog, logs, pAch] = await Promise.all([
        fetchMyJapaneseProgress(profile.uid, profile.japaneseLevel, profile.jlptTarget),
        fetchMyStudyLogs(profile.uid),
        fetchMyPersonalAchievements(profile.uid),
      ]);
      // Prevent stale async responses from leaking across rapid account switches
      if (auth.currentUser && auth.currentUser.uid !== profile.uid) {
        return;
      }
      setJapaneseProgress(prog);
      setStudyLogs(logs);
      setPersonalAchievements(pAch);

      // Shared collections are ONLY readable by approved members (also enforced in Firestore rules)
      if (profile.membershipStatus === MemberStatus.APPROVED) {
        const [dir, res, evs, anns, achs] = await Promise.all([
          fetchDirectory(),
          fetchResources(),
          fetchEvents(),
          fetchAnnouncements(),
          fetchAchievements(),
        ]);
        setDirectory(dir);
        setResources(res);
        setEvents(evs);
        setAnnouncements(anns);
        setAchievements(achs);

        if (evs.length > 0) {
          const joined = await fetchMyEventRegistrations(
            evs.map((e) => e.id),
            profile.uid,
          );
          setMyRegisteredEventIds(joined);
        } else {
          setMyRegisteredEventIds([]);
        }

        if (canAccessAdmin(profile.role)) {
          const tasks: Promise<void>[] = [];
          if (canManageMembers(profile.role)) {
            tasks.push(fetchAllUsersForAdmin().then(setAdminUsers));
          }
          if (canManageInvitations(profile.role)) {
            tasks.push(fetchInvitationsForAdmin().then(setAdminInvitations));
          }
          tasks.push(fetchTextbooks().then(setTextbooks));
          await Promise.all(tasks);
        } else {
          setAdminUsers([]);
          setAdminInvitations([]);
          setTextbooks([]);
        }
      } else {
        setDirectory([]);
        setResources([]);
        setEvents([]);
        setMyRegisteredEventIds([]);
        setAnnouncements([]);
        setAchievements([]);
        setAdminUsers([]);
        setAdminInvitations([]);
      }
    } catch (err) {
      console.error('Error loading member workspace:', err);
      pushToast(
        'Could not load workspace data',
        err instanceof Error ? 'Please verify your permissions and try again.' : undefined,
        'error',
      );
    } finally {
      setDataLoading(false);
    }
  }, [pushToast]);

  // Listen to Firebase Auth state changes — source of truth for identity
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        clearAllState();
        setAuthReady(true);
        return;
      }

      try {
        const profile = await ensureUserProfile(fbUser);
        setCurrentUser(profile);
        await loadMemberData(profile);
      } catch (err) {
        console.error('Failed to hydrate Firebase user profile:', err);
        clearAllState();
        pushToast(
          'Sign-in setup issue',
          'We could not load your member profile from Firestore.',
          'error',
        );
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [clearAllState, loadMemberData, pushToast]);

  const signInWithGoogle = useCallback(
    async (inviteCode = ''): Promise<{ ok: boolean; error?: string }> => {
      try {
        const result = await signInWithPopup(auth, googleProvider);
        const fbUser = result.user;
        if (!fbUser.emailVerified) {
          await firebaseSignOut(auth);
          return { ok: false, error: 'Your Google account email must be verified to continue.' };
        }
        const profile = await ensureUserProfile(fbUser, inviteCode);
        if (inviteCode.trim() && profile.membershipStatus === MemberStatus.PENDING && !profile.invitedByCode) {
          await updatePendingInviteCode(profile.uid, inviteCode);
          profile.invitedByCode = inviteCode.trim().toUpperCase();
        }
        setCurrentUser(profile);
        await loadMemberData(profile);
        pushToast(
          `ようこそ、${profile.name.split(' ')[0]}`,
          profile.membershipStatus === MemberStatus.PENDING
            ? 'Your account is awaiting administrator approval.'
            : 'Signed in securely with Google.',
          'success',
        );
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
        if (msg.includes('popup-closed-by-user')) {
          return { ok: false, error: 'Sign-in window was closed before completing.' };
        }
        return { ok: false, error: msg };
      }
    },
    [loadMemberData, pushToast],
  );

  const signOut = useCallback(async () => {
    try {
      await firebaseSignOut(auth);
      clearAllState();
      pushToast('Signed out', 'Your personal data remains saved safely in Firestore.');
    } catch {
      pushToast('Sign-out failed', 'Please try again.', 'error');
    }
  }, [clearAllState, pushToast]);

  const refreshProfile = useCallback(async () => {
    if (!firebaseUser) return;
    try {
      const profile = await ensureUserProfile(firebaseUser);
      setCurrentUser(profile);
      await loadMemberData(profile);
    } catch {
      pushToast('Refresh failed', undefined, 'error');
    }
  }, [firebaseUser, loadMemberData, pushToast]);

  const submitPendingInviteCode = useCallback(
    async (code: string): Promise<boolean> => {
      if (!currentUser || currentUser.membershipStatus !== MemberStatus.PENDING) return false;
      const trimmed = code.trim().toUpperCase();
      if (!trimmed) return false;
      try {
        await updatePendingInviteCode(currentUser.uid, trimmed);
        setCurrentUser({ ...currentUser, invitedByCode: trimmed });
        pushToast('Invitation code saved', 'Administrators can now verify your code.', 'success');
        return true;
      } catch {
        pushToast('Could not save code', undefined, 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const updateOwnProfile = useCallback(
    async (patch: OwnProfilePatch): Promise<boolean> => {
      if (!currentUser) return false;
      try {
        const updated = await saveOwnProfile(currentUser, patch);
        setCurrentUser(updated);
        if (updated.membershipStatus === MemberStatus.APPROVED) {
          const dir = await fetchDirectory();
          setDirectory(dir);
        }
        pushToast('Profile saved', 'Changes saved to Firestore.', 'success');
        return true;
      } catch {
        pushToast('Save failed', 'Could not update your profile.', 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const completeOnboarding = useCallback(
    async (patch: OwnProfilePatch): Promise<boolean> => {
      if (!currentUser) return false;
      try {
        const updated = await saveOwnProfile(currentUser, {
          ...patch,
          onboardingCompleted: true,
        });
        setCurrentUser(updated);

        // Mirror initial level & target JLPT into the user's personal Japanese tracker
        const baseProgress =
          japaneseProgress ??
          createEmptyJapaneseProgress(currentUser.uid, patch.japaneseLevel, patch.jlptTarget);
        const savedProgress = await saveMyJapaneseProgress(currentUser.uid, {
          ...baseProgress,
          currentJLPTLevel: patch.japaneseLevel,
          targetJLPTLevel: patch.jlptTarget,
        });
        setJapaneseProgress(savedProgress);

        if (updated.membershipStatus === MemberStatus.APPROVED) {
          const dir = await fetchDirectory();
          setDirectory(dir);
        }
        pushToast('Welcome to JTJ', 'Your profile and learning goals are saved.', 'success');
        return true;
      } catch {
        pushToast('Onboarding failed', 'Could not save your setup. Please try again.', 'error');
        return false;
      }
    },
    [currentUser, japaneseProgress, pushToast],
  );

  const updateMyJapaneseProgress = useCallback(
    async (next: JapaneseProgressDoc): Promise<boolean> => {
      if (!currentUser) return false;
      try {
        const saved = await saveMyJapaneseProgress(currentUser.uid, next);
        setJapaneseProgress(saved);
        pushToast('Progress saved', 'Stored privately under your account.', 'success');
        return true;
      } catch {
        pushToast('Save failed', 'Could not save your Japanese progress.', 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const addStudyLog = useCallback(
    async (entry: {
      date: string;
      duration: number;
      topic: StudyTopic;
      completedActivity: string;
      personalNotes: string;
    }): Promise<boolean> => {
      if (!currentUser) return false;
      const baseProgress =
        japaneseProgress ??
        createEmptyJapaneseProgress(
          currentUser.uid,
          currentUser.japaneseLevel,
          currentUser.jlptTarget,
        );
      try {
        const { log, progress } = await createMyStudyLog(
          currentUser.uid,
          entry,
          studyLogs,
          baseProgress,
        );
        setStudyLogs((prev) =>
          [log, ...prev.filter((item) => item.id !== log.id && item.uid === currentUser.uid)].sort(
            (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
          ),
        );
        setJapaneseProgress(progress);
        pushToast('Study session saved', `${log.topic} · ${log.duration} min`, 'success');
        return true;
      } catch {
        pushToast('Could not save session', undefined, 'error');
        return false;
      }
    },
    [currentUser, japaneseProgress, studyLogs, pushToast],
  );

  const deleteStudyLog = useCallback(
    async (logId: string): Promise<boolean> => {
      if (!currentUser) return false;
      const remaining = studyLogs.filter((l) => l.id !== logId);
      const baseProgress =
        japaneseProgress ??
        createEmptyJapaneseProgress(
          currentUser.uid,
          currentUser.japaneseLevel,
          currentUser.jlptTarget,
        );
      try {
        const updatedProgress = await removeMyStudyLog(
          currentUser.uid,
          logId,
          remaining,
          baseProgress,
        );
        setStudyLogs(remaining);
        setJapaneseProgress(updatedProgress);
        pushToast('Study entry removed', undefined, 'success');
        return true;
      } catch {
        pushToast('Permission denied', 'Could not delete this entry.', 'error');
        return false;
      }
    },
    [currentUser, japaneseProgress, studyLogs, pushToast],
  );

  const addPersonalAchievement = useCallback(
    async (input: { title: string; date: string; note: string }): Promise<boolean> => {
      if (!currentUser) return false;
      try {
        const created = await createMyPersonalAchievement(currentUser.uid, input);
        setPersonalAchievements((prev) => [created, ...prev]);
        pushToast('Personal milestone saved', created.title, 'success');
        return true;
      } catch {
        pushToast('Could not save milestone', undefined, 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const deletePersonalAchievement = useCallback(
    async (id: string): Promise<boolean> => {
      if (!currentUser) return false;
      try {
        await removeMyPersonalAchievement(currentUser.uid, id);
        setPersonalAchievements((prev) => prev.filter((a) => a.id !== id));
        pushToast('Milestone removed', undefined, 'success');
        return true;
      } catch {
        pushToast('Could not remove milestone', undefined, 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  // Shared Resource actions
  const addResource = useCallback(
    async (
      item: Omit<
        ResourceItem,
        'id' | 'visibility' | 'authorId' | 'authorName' | 'downloads' | 'uploadedAt'
      >,
    ): Promise<boolean> => {
      if (!currentUser || !canManageResources(currentUser.role)) {
        pushToast('Permission denied', 'Only Resource Managers and Admins can upload.', 'error');
        return false;
      }
      try {
        const created = await createResourceDoc(currentUser, item);
        setResources((prev) => [created, ...prev]);
        pushToast('Added to library', created.title, 'success');
        return true;
      } catch {
        pushToast('Upload failed', 'Could not save resource record.', 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const deleteResource = useCallback(
    async (resourceId: string): Promise<boolean> => {
      if (!currentUser || !canManageResources(currentUser.role)) return false;
      const target = resources.find((r) => r.id === resourceId);
      try {
        await removeResourceDoc(resourceId);
        if (target?.fileKey) {
          deleteUploadedFile(target.fileKey).catch(() => {});
        }
        setResources((prev) => prev.filter((r) => r.id !== resourceId));
        pushToast('Resource removed', undefined, 'success');
        return true;
      } catch {
        pushToast('Delete failed', undefined, 'error');
        return false;
      }
    },
    [currentUser, resources, pushToast],
  );

  const incrementResourceDownload = useCallback(async (resourceId: string) => {
    try {
      await bumpResourceDownload(resourceId);
      setResources((prev) =>
        prev.map((r) => (r.id === resourceId ? { ...r, downloads: r.downloads + 1 } : r)),
      );
    } catch {
      // Non-blocking count update
    }
  }, []);

  // Shared Event actions
  const addEvent = useCallback(
    async (
      item: Omit<EventItem, 'id' | 'visibility' | 'registrationCount' | 'createdById' | 'createdAt'>,
    ): Promise<boolean> => {
      if (!currentUser || !canManageEvents(currentUser.role)) {
        pushToast('Permission denied', 'Only Event Managers and Admins can create events.', 'error');
        return false;
      }
      try {
        const created = await createEventDoc(currentUser, item);
        setEvents((prev) => [created, ...prev]);
        pushToast('Event published', created.title, 'success');
        return true;
      } catch {
        pushToast('Could not create event', undefined, 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const updateEventRecording = useCallback(
    async (eventId: string, recordingUrl: string): Promise<boolean> => {
      if (!currentUser || !canManageEvents(currentUser.role)) return false;
      try {
        await updateEventRecordingUrl(eventId, recordingUrl);
        setEvents((prev) =>
          prev.map((ev) => (ev.id === eventId ? { ...ev, recordingUrl } : ev)),
        );
        pushToast('Recording link updated', undefined, 'success');
        return true;
      } catch {
        pushToast('Update failed', undefined, 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const deleteEvent = useCallback(
    async (eventId: string): Promise<boolean> => {
      if (!currentUser || !canManageEvents(currentUser.role)) return false;
      try {
        await removeEventDoc(eventId);
        setEvents((prev) => prev.filter((ev) => ev.id !== eventId));
        setMyRegisteredEventIds((prev) => prev.filter((id) => id !== eventId));
        pushToast('Event removed', undefined, 'success');
        return true;
      } catch {
        pushToast('Delete failed', undefined, 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const toggleEventRegistration = useCallback(
    async (eventId: string): Promise<boolean> => {
      if (!currentUser || currentUser.membershipStatus !== MemberStatus.APPROVED) return false;
      try {
        const { registered, registrationCount } = await toggleEventRsvpTransaction(
          eventId,
          currentUser,
        );
        setEvents((prev) =>
          prev.map((ev) => (ev.id === eventId ? { ...ev, registrationCount } : ev)),
        );
        setMyRegisteredEventIds((prev) =>
          registered ? Array.from(new Set([...prev, eventId])) : prev.filter((id) => id !== eventId),
        );
        pushToast(
          registered ? 'Seat reserved' : 'Registration canceled',
          registered ? 'Meeting link is now visible on the event card.' : undefined,
          registered ? 'success' : 'default',
        );
        return true;
      } catch (err) {
        pushToast(
          'RSVP failed',
          err instanceof Error ? err.message : 'Unable to update registration.',
          'error',
        );
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const loadEventRegistrations = useCallback(
    async (eventId: string): Promise<RegistrationItem[]> => {
      if (!currentUser || !canManageEvents(currentUser.role)) return [];
      try {
        return await fetchEventRegistrationsForManager(eventId);
      } catch {
        pushToast('Could not load attendance list', undefined, 'error');
        return [];
      }
    },
    [currentUser, pushToast],
  );

  const updateAttendance = useCallback(
    async (eventId: string, userId: string, attended: boolean): Promise<boolean> => {
      if (!currentUser || !canManageEvents(currentUser.role)) return false;
      try {
        await setEventAttendance(eventId, userId, attended);
        return true;
      } catch {
        pushToast('Attendance update failed', undefined, 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const addAnnouncement = useCallback(
    async (
      item: Omit<
        AnnouncementItem,
        'id' | 'visibility' | 'authorId' | 'authorName' | 'authorRole' | 'publishedAt'
      >,
    ): Promise<boolean> => {
      if (!currentUser || !canManageAnnouncements(currentUser.role)) return false;
      try {
        const created = await createAnnouncementDoc(currentUser, item);
        setAnnouncements((prev) => [created, ...prev]);
        pushToast('Announcement published', created.title, 'success');
        return true;
      } catch {
        pushToast('Publish failed', undefined, 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const deleteAnnouncement = useCallback(
    async (announcementId: string): Promise<boolean> => {
      if (!currentUser || !canManageAnnouncements(currentUser.role)) return false;
      try {
        await removeAnnouncementDoc(announcementId);
        setAnnouncements((prev) => prev.filter((a) => a.id !== announcementId));
        pushToast('Announcement removed', undefined, 'success');
        return true;
      } catch {
        pushToast('Delete failed', undefined, 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const addAchievement = useCallback(
    async (
      item: Omit<AchievementItem, 'id' | 'visibility' | 'recordedAt'>,
    ): Promise<boolean> => {
      if (!currentUser || !canManageAchievements(currentUser.role)) return false;
      try {
        const created = await createAchievementDoc(item);
        setAchievements((prev) => [created, ...prev]);
        pushToast('Achievement added', created.title, 'success');
        return true;
      } catch {
        pushToast('Save failed', undefined, 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const deleteAchievement = useCallback(
    async (achievementId: string): Promise<boolean> => {
      if (!currentUser || !canManageAchievements(currentUser.role)) return false;
      try {
        await removeAchievementDoc(achievementId);
        setAchievements((prev) => prev.filter((a) => a.id !== achievementId));
        pushToast('Achievement removed', undefined, 'success');
        return true;
      } catch {
        pushToast('Delete failed', undefined, 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  // Admin operations
  const refreshAdminData = useCallback(async () => {
    if (!currentUser || !canAccessAdmin(currentUser.role)) return;
    try {
      const tasks: Promise<void>[] = [];
      if (canManageMembers(currentUser.role)) {
        tasks.push(fetchAllUsersForAdmin().then(setAdminUsers));
      }
      if (canManageInvitations(currentUser.role)) {
        tasks.push(fetchInvitationsForAdmin().then(setAdminInvitations));
      }
      await Promise.all(tasks);
    } catch {
      pushToast('Refresh failed', undefined, 'error');
    }
  }, [currentUser, pushToast]);

  const updateMemberStatus = useCallback(
    async (target: UserProfile, status: MemberStatus): Promise<boolean> => {
      if (!currentUser || !canManageMembers(currentUser.role)) return false;
      if (target.role === UserRole.SUPER_ADMIN && currentUser.role !== UserRole.SUPER_ADMIN) {
        pushToast('Restricted', 'Only a Super Admin can modify a Super Admin.', 'error');
        return false;
      }
      try {
        await adminSetMemberStatus(target, status);
        setAdminUsers((prev) =>
          prev.map((u) => (u.uid === target.uid ? { ...u, membershipStatus: status } : u)),
        );
        const dir = await fetchDirectory();
        setDirectory(dir);
        pushToast('Membership updated', `${target.name} is now ${status}.`, 'success');
        return true;
      } catch {
        pushToast('Update failed', 'Could not update member status.', 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const updateMemberRole = useCallback(
    async (target: UserProfile, role: UserRole): Promise<boolean> => {
      if (!currentUser || target.uid === currentUser.uid) return false;
      if (!canAssignRole(currentUser.role, target.role, role)) {
        pushToast('Permission denied', 'Insufficient privileges for that role.', 'error');
        return false;
      }
      try {
        await adminSetMemberRole(currentUser, target, role);
        setAdminUsers((prev) =>
          prev.map((u) => (u.uid === target.uid ? { ...u, role } : u)),
        );
        const dir = await fetchDirectory();
        setDirectory(dir);
        pushToast('Role updated', `${target.name} role saved.`, 'success');
        return true;
      } catch {
        pushToast('Update failed', 'Could not assign role.', 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const updateMemberScholarBadge = useCallback(
    async (
      target: UserProfile,
      isScholar: boolean,
      scholarDesignation = 'MEXT Scholar',
    ): Promise<boolean> => {
      if (!currentUser || !canManageMembers(currentUser.role)) return false;
      try {
        await adminSetScholarBadge(target, isScholar, scholarDesignation);
        const cleanDes = isScholar ? scholarDesignation.trim() || 'MEXT Scholar' : '';
        setAdminUsers((prev) =>
          prev.map((u) =>
            u.uid === target.uid ? { ...u, isScholar, scholarDesignation: cleanDes } : u,
          ),
        );
        const dir = await fetchDirectory();
        setDirectory(dir);
        pushToast('Scholar recognition saved', undefined, 'success');
        return true;
      } catch {
        pushToast('Update failed', undefined, 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const createInvitation = useCallback(
    async (note: string, maxUses: number, expiresInDays?: number): Promise<Invitation | null> => {
      if (!currentUser || !canManageInvitations(currentUser.role)) return null;
      try {
        const inv = await createInvitationDoc(currentUser, note, maxUses, expiresInDays);
        setAdminInvitations((prev) => [inv, ...prev]);
        pushToast('Invitation created', inv.code, 'success');
        return inv;
      } catch {
        pushToast('Creation failed', undefined, 'error');
        return null;
      }
    },
    [currentUser, pushToast],
  );

  const toggleInvitationActive = useCallback(
    async (invitationId: string, nextActive: boolean): Promise<boolean> => {
      if (!currentUser || !canManageInvitations(currentUser.role)) return false;
      try {
        await toggleInvitationDoc(invitationId, nextActive);
        setAdminInvitations((prev) =>
          prev.map((i) => (i.id === invitationId ? { ...i, isActive: nextActive } : i)),
        );
        return true;
      } catch {
        pushToast('Update failed', undefined, 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const deleteInvitation = useCallback(
    async (invitationId: string): Promise<boolean> => {
      if (!currentUser || !canManageInvitations(currentUser.role)) return false;
      try {
        await removeInvitationDoc(invitationId);
        setAdminInvitations((prev) => prev.filter((i) => i.id !== invitationId));
        return true;
      } catch {
        pushToast('Delete failed', undefined, 'error');
        return false;
      }
    },
    [currentUser, pushToast],
  );

  const value = useMemo<HubContextValue>(
    () => ({
      firebaseUser,
      currentUser,
      authReady,
      dataLoading,
      toasts,
      dismissToast,
      pushToast,
      directory,
      resources,
      events,
      myRegisteredEventIds,
      announcements,
      achievements,
      japaneseProgress,
      studyLogs,
      personalAchievements,
      adminUsers,
      adminInvitations,
      signInWithGoogle,
      signOut,
      refreshProfile,
      submitPendingInviteCode,
      updateOwnProfile,
      completeOnboarding,
      updateMyJapaneseProgress,
      addStudyLog,
      deleteStudyLog,
      addPersonalAchievement,
      deletePersonalAchievement,
      addResource,
      deleteResource,
      incrementResourceDownload,
      addEvent,
      updateEventRecording,
      deleteEvent,
      toggleEventRegistration,
      loadEventRegistrations,
      updateAttendance,
      addAnnouncement,
      deleteAnnouncement,
      addAchievement,
      deleteAchievement,
      refreshAdminData,
      updateMemberStatus,
      updateMemberRole,
      updateMemberScholarBadge,
      createInvitation,
      toggleInvitationActive,
      deleteInvitation,
      textbooks,
      seedSenseiKnowledgeBase,
    }),
    [
      firebaseUser,
      currentUser,
      authReady,
      dataLoading,
      toasts,
      dismissToast,
      pushToast,
      directory,
      resources,
      events,
      myRegisteredEventIds,
      announcements,
      achievements,
      japaneseProgress,
      studyLogs,
      personalAchievements,
      adminUsers,
      adminInvitations,
      textbooks,
      signInWithGoogle,
      signOut,
      refreshProfile,
      submitPendingInviteCode,
      updateOwnProfile,
      completeOnboarding,
      updateMyJapaneseProgress,
      addStudyLog,
      deleteStudyLog,
      addPersonalAchievement,
      deletePersonalAchievement,
      addResource,
      deleteResource,
      incrementResourceDownload,
      addEvent,
      updateEventRecording,
      deleteEvent,
      toggleEventRegistration,
      loadEventRegistrations,
      updateAttendance,
      addAnnouncement,
      deleteAnnouncement,
      addAchievement,
      deleteAchievement,
      refreshAdminData,
      updateMemberStatus,
      updateMemberRole,
      updateMemberScholarBadge,
      createInvitation,
      toggleInvitationActive,
      deleteInvitation,
      seedSenseiKnowledgeBase,
    ],
  );

  return <HubContext.Provider value={value}>{children}</HubContext.Provider>;
}

export function useHub(): HubContextValue {
  const ctx = useContext(HubContext);
  if (!ctx) throw new Error('useHub must be used within HubProvider');
  return ctx;
}
