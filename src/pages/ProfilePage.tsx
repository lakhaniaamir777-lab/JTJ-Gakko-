import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { useHub } from '../context/HubContext';
import { JapaneseLevel, JlptTarget, MextTrack } from '../types';
import { ROLE_LABELS } from '../lib/permissions';
import { computeStudyStats, toLocalDateString } from '../lib/studyStats';
import { computeMemberStamps } from '../lib/achievementStamps';
import { formatDateShort, formatEventDateTime } from '../lib/format';
import { Avatar } from '../components/Avatar';
import { EditorialHeading, HankoStamp } from '../components/JapaneseMotifs';
import { JtjPassport } from '../components/JtjPassport';
import { Modal } from '../components/Modal';
import { createEmptyJapaneseProgress } from '../lib/firestoreService';

const MEXT_TRACKS: MextTrack[] = [
  'Undergraduate (Gakubu)',
  'Research Student (Kenkyusei)',
  'Specialized Training (Senshu)',
  'College of Technology (Kosen)',
  'Japanese Studies',
  'MEXT Scholar / Alumni',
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

export function ProfilePage() {
  const {
    currentUser,
    japaneseProgress,
    studyLogs,
    personalAchievements,
    achievements,
    events,
    myRegisteredEventIds,
    updateOwnProfile,
    addPersonalAchievement,
    deletePersonalAchievement,
  } = useHub();

  const [editOpen, setEditOpen] = useState(false);
  const [pAchTitle, setPAchTitle] = useState('');
  const [pAchDate, setPAchDate] = useState(() => toLocalDateString());
  const [pAchNote, setPAchNote] = useState('');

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

  const myOfficialAchievements = useMemo(
    () =>
      currentUser
        ? achievements.filter((a) => a.recipientUid && a.recipientUid === currentUser.uid)
        : [],
    [achievements, currentUser],
  );

  const myEvents = useMemo(() => {
    const idSet = new Set(myRegisteredEventIds);
    return events
      .filter((ev) => idSet.has(ev.id))
      .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());
  }, [events, myRegisteredEventIds]);

  const passportStamps = useMemo(() => {
    if (!currentUser || !progress) return [];
    return computeMemberStamps({
      user: currentUser,
      progress,
      studyLogs,
      registeredEventCount: myRegisteredEventIds.length,
      officialAchievements: achievements,
    });
  }, [currentUser, progress, studyLogs, myRegisteredEventIds.length, achievements]);

  const [editName, setEditName] = useState('');
  const [editPhoto, setEditPhoto] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editGoals, setEditGoals] = useState('');
  const [editInterests, setEditInterests] = useState('');
  const [editLevel, setEditLevel] = useState<JapaneseLevel>('Beginner');
  const [editTarget, setEditTarget] = useState<JlptTarget>('N5');
  const [editTrack, setEditTrack] = useState<MextTrack>('Research Student (Kenkyusei)');
  const [editUniversity, setEditUniversity] = useState('');
  const [editCountry, setEditCountry] = useState('');
  const [saving, setSaving] = useState(false);

  if (!currentUser || !progress) return null;

  const openEdit = () => {
    setEditName(currentUser.name);
    setEditPhoto(currentUser.profilePicture);
    setEditBio(currentUser.bio);
    setEditGoals(currentUser.learningGoals);
    setEditInterests(currentUser.academicInterests.join(', '));
    setEditLevel(currentUser.japaneseLevel);
    setEditTarget(currentUser.jlptTarget);
    setEditTrack(currentUser.mextTrack);
    setEditUniversity(currentUser.university);
    setEditCountry(currentUser.country);
    setEditOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const ok = await updateOwnProfile({
      name: editName.trim() || currentUser.name,
      profilePicture: editPhoto.trim(),
      bio: editBio.trim(),
      learningGoals: editGoals.trim(),
      academicInterests: editInterests
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8),
      japaneseLevel: editLevel,
      jlptTarget: editTarget,
      mextTrack: editTrack,
      targetYear: currentUser.targetYear,
      university: editUniversity.trim(),
      country: editCountry.trim(),
    });
    setSaving(false);
    if (ok) setEditOpen(false);
  };

  const handleAddPersonalMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pAchTitle.trim()) return;
    const ok = await addPersonalAchievement({
      title: pAchTitle.trim(),
      date: pAchDate,
      note: pAchNote.trim(),
    });
    if (ok) {
      setPAchTitle('');
      setPAchNote('');
    }
  };

  return (
    <div className="space-y-8">
      <section className="paper-card rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-5">
          <Avatar
            name={currentUser.name}
            photoUrl={currentUser.profilePicture}
            size="xl"
            highlight={currentUser.isScholar}
          />
          <div>
            <div className="text-xs font-medium text-[#C83D35]">
              {currentUser.isScholar
                ? currentUser.scholarDesignation || 'MEXT Scholar'
                : ROLE_LABELS[currentUser.role]}
            </div>
            <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#24344D]">
              {currentUser.name}
            </h1>
            <p className="mt-1 text-xs text-[#5C5B56]">
              {currentUser.mextTrack}
              {currentUser.country ? ` · ${currentUser.country}` : ''} · Joined{' '}
              {formatDateShort(currentUser.joinedAt)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('start-jtj-tour'))}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#24344D] bg-[#F7F3EA] border border-[#E2DACB] rounded-lg hover:bg-[#EFE9DC] cursor-pointer whitespace-nowrap"
          >
            <span>Take Interactive Tour</span>
          </button>
          <button
            type="button"
            onClick={openEdit}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-lg hover:bg-[#1b273b] cursor-pointer whitespace-nowrap"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit Profile</span>
          </button>
        </div>
      </section>

      <JtjPassport
        user={currentUser}
        progress={progress}
        studyLogs={studyLogs}
        stamps={passportStamps}
        myEvents={myEvents}
        officialAchievements={achievements}
      />

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-8">
          <section>
            <EditorialHeading jpLabel="プロフィール" title="About Me" />
            <div className="mt-4 paper-card rounded-xl p-6 space-y-4">
              <p className="text-sm text-[#5C5B56] leading-relaxed">
                {currentUser.bio || 'No biography written yet.'}
              </p>
              {currentUser.learningGoals && (
                <div className="pt-3 border-t border-[#ECE5D8]">
                  <div className="text-[11px] font-semibold text-[#7A8972]">
                    Japanese learning goals
                  </div>
                  <p className="mt-1 text-xs text-[#292A28] leading-relaxed">
                    {currentUser.learningGoals}
                  </p>
                </div>
              )}
              <div className="pt-4 border-t border-[#ECE5D8] grid sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-[#828078]">Email (private)</span>
                  <div className="font-medium text-[#24344D] mt-0.5 break-all">{currentUser.email}</div>
                </div>
                <div>
                  <span className="text-[#828078]">University</span>
                  <div className="font-medium text-[#24344D] mt-0.5">
                    {currentUser.university || 'Not listed yet'}
                  </div>
                </div>
                <div>
                  <span className="text-[#828078]">Japanese Level</span>
                  <div className="font-medium text-[#24344D] mt-0.5">
                    {currentUser.japaneseLevel} → JLPT {currentUser.jlptTarget}
                  </div>
                </div>
                <div>
                  <span className="text-[#828078]">Academic Interests</span>
                  <div className="font-medium text-[#24344D] mt-0.5">
                    {currentUser.academicInterests.join(' · ') || '—'}
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section>
            <EditorialHeading
              jpLabel="学習履歴"
              title="Recent Study History"
              action={
                <Link
                  to="/japanese-journey"
                  className="text-xs font-semibold text-[#24344D] hover:text-[#C83D35] inline-flex items-center gap-1"
                >
                  <span>Full journal</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              }
            />
            <div className="mt-4 paper-card rounded-xl divide-y divide-[#ECE5D8]">
              {studyLogs.length === 0 ? (
                <p className="p-6 text-xs text-[#5C5B56]">
                  You haven&apos;t recorded any study sessions.
                </p>
              ) : (
                studyLogs.slice(0, 5).map((log) => (
                  <div key={log.id} className="px-5 py-4">
                    <div className="text-[11px] text-[#828078]">
                      <span className="text-[#C83D35] font-semibold">{log.topic}</span> ·{' '}
                      <span className="font-mono tabular-nums">{log.date}</span> ·{' '}
                      <span className="font-mono tabular-nums">{log.duration} min</span>
                    </div>
                    <div className="font-serif text-sm font-semibold text-[#24344D] mt-1">
                      {log.completedActivity}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section>
            <EditorialHeading jpLabel="個人実績" title="Personal Achievements" />
            <div className="mt-4 space-y-3">
              <form
                onSubmit={handleAddPersonalMilestone}
                className="paper-card rounded-xl p-5 grid sm:grid-cols-12 gap-2.5 items-end"
              >
                <div className="sm:col-span-5">
                  <label className="block text-[11px] font-semibold text-[#24344D] mb-1">
                    Milestone or certificate
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={pAchTitle}
                    onChange={(e) => setPAchTitle(e.target.value)}
                    placeholder="e.g. Passed JLPT N5 mock"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-[#24344D] mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={pAchDate}
                    onChange={(e) => setPAchDate(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
                  />
                </div>
                <div className="sm:col-span-4">
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add private note</span>
                  </button>
                </div>
                <div className="sm:col-span-12">
                  <input
                    type="text"
                    maxLength={500}
                    value={pAchNote}
                    onChange={(e) => setPAchNote(e.target.value)}
                    placeholder="Optional reflection or score…"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
                  />
                </div>
              </form>

              <div className="paper-card rounded-xl divide-y divide-[#ECE5D8]">
                {personalAchievements.length === 0 ? (
                  <p className="p-5 text-xs text-[#5C5B56]">
                    Record private certificates or study wins visible only to you.
                  </p>
                ) : (
                  personalAchievements.map((p) => (
                    <div key={p.id} className="p-4 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <HankoStamp char="達" size="sm" />
                        <div className="min-w-0">
                          <div className="font-serif text-sm font-semibold text-[#24344D]">
                            {p.title}
                          </div>
                          <div className="text-[11px] text-[#828078] font-mono">{p.date}</div>
                          {p.note && <p className="text-xs text-[#5C5B56] mt-1">{p.note}</p>}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void deletePersonalAchievement(p.id)}
                        className="p-2 text-[#828078] hover:text-[#C83D35] cursor-pointer shrink-0 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md hover:bg-[#F9EBEA]"
                        aria-label="Delete personal milestone"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        </div>

        <div className="lg:col-span-5 space-y-8">
          <section>
            <EditorialHeading jpLabel="目標" title="Japanese Progress" />
            <div className="mt-4 paper-card rounded-xl p-6 space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-[#5C5B56]">Current / Target JLPT</span>
                <span className="font-semibold text-[#24344D]">
                  {progress.currentJLPTLevel} →{' '}
                  <span className="text-[#C83D35]">JLPT {progress.targetJLPTLevel}</span>
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5C5B56]">Study Streak</span>
                <span className="font-mono font-semibold text-[#7A8972] tabular-nums">
                  {stats.streak} days
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5C5B56]">Hiragana / Katakana</span>
                <span className="font-mono text-[#24344D] tabular-nums">
                  {progress.hiraganaProgress.learned}/46 · {progress.katakanaProgress.learned}/46
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5C5B56]">Kanji / Vocabulary</span>
                <span className="font-mono text-[#24344D] tabular-nums">
                  {progress.kanjiProgress.learned} · {progress.vocabularyProgress.learned}
                </span>
              </div>
              <Link
                to="/japanese-journey"
                className="mt-3 block text-center py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-lg hover:bg-[#1B283C]"
              >
                Update Japanese Journey
              </Link>
            </div>
          </section>

          <section>
            <EditorialHeading jpLabel="実績" title="Official JTJ Honors" />
            <div className="mt-4 paper-card rounded-xl divide-y divide-[#ECE5D8]">
              {myOfficialAchievements.length === 0 ? (
                <p className="p-5 text-xs text-[#5C5B56]">
                  No official community honors linked to your account yet.
                </p>
              ) : (
                myOfficialAchievements.map((ach) => (
                  <div key={ach.id} className="p-4 flex items-start gap-3">
                    <HankoStamp char="祝" size="sm" />
                    <div>
                      <div className="font-serif text-sm font-semibold text-[#24344D]">
                        {ach.title}
                      </div>
                      <div className="text-[11px] text-[#828078] mt-0.5">
                        {ach.type} · {ach.year}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section>
            <EditorialHeading jpLabel="参加予定" title="Events Joined" />
            <div className="mt-4 paper-card rounded-xl divide-y divide-[#ECE5D8]">
              {myEvents.length === 0 ? (
                <p className="p-5 text-xs text-[#5C5B56]">
                  You haven&apos;t joined any JTJ events yet.
                </p>
              ) : (
                myEvents.map((ev) => (
                  <Link key={ev.id} to="/events" className="block p-4 hover:bg-[#F7F3EA]/50">
                    <div className="font-serif text-sm font-semibold text-[#24344D]">
                      {ev.title}
                    </div>
                    <div className="text-[11px] font-mono text-[#828078] mt-0.5">
                      {ev.category} · {formatEventDateTime(ev.dateTime)}
                    </div>
                  </Link>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit my profile">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Display name</label>
              <input
                type="text"
                required
                maxLength={100}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Country</label>
              <input
                type="text"
                maxLength={100}
                value={editCountry}
                onChange={(e) => setEditCountry(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#24344D] mb-1">
              Profile picture URL
            </label>
            <input
              type="url"
              maxLength={500}
              value={editPhoto}
              onChange={(e) => setEditPhoto(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 text-sm bg-white border border-[#E2DACB] rounded-lg"
            />
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">MEXT Track</label>
              <select
                value={editTrack}
                onChange={(e) => setEditTrack(e.target.value as MextTrack)}
                className="w-full px-2.5 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
              >
                {MEXT_TRACKS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Japanese Level</label>
              <select
                value={editLevel}
                onChange={(e) => setEditLevel(e.target.value as JapaneseLevel)}
                className="w-full px-2.5 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
              >
                {JLPT_LEVELS.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">JLPT Target</label>
              <select
                value={editTarget}
                onChange={(e) => setEditTarget(e.target.value as JlptTarget)}
                className="w-full px-2.5 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
              >
                {TARGETS.map((t) => (
                  <option key={t} value={t}>JLPT {t}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#24344D] mb-1">University</label>
            <input
              type="text"
              maxLength={140}
              value={editUniversity}
              onChange={(e) => setEditUniversity(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#E2DACB] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#24344D] mb-1">
              Academic interests (comma separated)
            </label>
            <input
              type="text"
              value={editInterests}
              onChange={(e) => setEditInterests(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#E2DACB] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#24344D] mb-1">
              Japanese learning goals
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={editGoals}
              onChange={(e) => setEditGoals(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#E2DACB] rounded-lg resize-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#24344D] mb-1">Bio</label>
            <textarea
              rows={3}
              maxLength={1000}
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#E2DACB] rounded-lg resize-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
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
              className="px-4 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
