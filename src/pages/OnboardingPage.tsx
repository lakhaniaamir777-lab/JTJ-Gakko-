import React, { Suspense, lazy, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useHub } from '../context/HubContext';
import { JapaneseLevel, JlptTarget, MemberStatus, MextTrack } from '../types';
import { BrandMark } from '../components/BrandMark';
import { Avatar } from '../components/Avatar';
import { SakuraBlossom } from '../components/JapaneseMotifs';

const JtjThreeIntro = lazy(() =>
  import('../components/intro3d/JtjThreeIntro').then((m) => ({ default: m.JtjThreeIntro })),
);

function IntroLoadingFallback() {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 text-[#F7F3EA]"
      style={{
        background:
          'linear-gradient(180deg, #182338 0%, #24344D 45%, #E9B9C2 88%, #F7F3EA 100%)',
      }}
    >
      <div className="w-6 h-6 rounded-full border-2 border-[#F7F3EA]/30 border-t-[#E9B9C2] animate-spin" />
      <span className="font-serif text-xs tracking-[0.2em] text-[#F7F3EA]/85">
        JTJ — JOURNEY TO JAPAN
      </span>
    </div>
  );
}

const LEVELS: JapaneseLevel[] = [
  'Beginner',
  'JLPT N5',
  'JLPT N4',
  'JLPT N3',
  'JLPT N2',
  'JLPT N1',
  'Native',
];

const TARGETS: JlptTarget[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

const TRACKS: MextTrack[] = [
  'Undergraduate (Gakubu)',
  'Research Student (Kenkyusei)',
  'Specialized Training (Senshu)',
  'College of Technology (Kosen)',
  'Japanese Studies',
  'MEXT Scholar / Alumni',
];

function getIntroStorageKey(uid: string): string {
  return `jtj_intro_seen_${uid}`;
}

export function OnboardingPage() {
  const { currentUser, completeOnboarding } = useHub();
  const navigate = useNavigate();

  const [step, setStep] = useState<'story' | 'setup'>(() => {
    if (!currentUser) return 'story';
    try {
      return window.localStorage.getItem(getIntroStorageKey(currentUser.uid)) === '1'
        ? 'setup'
        : 'story';
    } catch {
      return 'story';
    }
  });

  const [name, setName] = useState(currentUser?.name ?? '');
  const [profilePicture, setProfilePicture] = useState(currentUser?.profilePicture ?? '');
  const [japaneseLevel, setJapaneseLevel] = useState<JapaneseLevel>(
    currentUser?.japaneseLevel ?? 'Beginner',
  );
  const [jlptTarget, setJlptTarget] = useState<JlptTarget>(currentUser?.jlptTarget ?? 'N5');
  const [learningGoals, setLearningGoals] = useState(currentUser?.learningGoals ?? '');
  const [mextTrack, setMextTrack] = useState<MextTrack>(
    currentUser?.mextTrack ?? 'Research Student (Kenkyusei)',
  );
  const [country, setCountry] = useState(currentUser?.country ?? '');
  const [saving, setSaving] = useState(false);

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  if (currentUser.membershipStatus !== MemberStatus.APPROVED) {
    return <Navigate to="/pending" replace />;
  }
  if (currentUser.onboardingCompleted) {
    return <Navigate to="/" replace />;
  }

  const proceedToSetup = () => {
    try {
      window.localStorage.setItem(getIntroStorageKey(currentUser.uid), '1');
    } catch {
      // ignore storage errors
    }
    setStep('setup');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    const ok = await completeOnboarding({
      name: name.trim(),
      profilePicture: profilePicture.trim(),
      bio: currentUser.bio,
      japaneseLevel,
      jlptTarget,
      learningGoals: learningGoals.trim(),
      mextTrack,
      targetYear: currentUser.targetYear,
      university: currentUser.university,
      country: country.trim(),
      academicInterests: currentUser.academicInterests,
    });
    setSaving(false);
    if (ok) {
      try {
        window.localStorage.setItem(getIntroStorageKey(currentUser.uid), '1');
      } catch {
        // ignore storage errors
      }
      navigate('/');
    }
  };

  if (step === 'story') {
    const firstName = (currentUser.name || 'Friend').trim().split(/\s+/)[0];
    return (
      <Suspense fallback={<IntroLoadingFallback />}>
        <JtjThreeIntro
          welcomeName={firstName}
          enterLabel="ENTER JTJ"
          skipLabel="Skip intro"
          onEnter={proceedToSetup}
        />
      </Suspense>
    );
  }

  return (
    <div className="min-h-[100dvh] washi-surface flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl paper-card rounded-2xl p-6 sm:p-10">
        <div className="flex items-center justify-between">
          <BrandMark />
          <SakuraBlossom size={22} />
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
          <p className="font-serif text-xs tracking-[0.2em] text-[#C83D35]">
            はじめまして · First Visit
          </p>
          <button
            type="button"
            onClick={() => setStep('story')}
            className="text-[11.5px] font-medium text-[#7A8972] hover:text-[#24344D] cursor-pointer"
          >
            Replay 3D intro
          </button>
        </div>
        <h1 className="mt-1.5 font-serif text-2xl sm:text-3xl font-semibold text-[#24344D]">
          Set up your personal journal
        </h1>
        <p className="mt-2 text-sm text-[#5C5B56] leading-relaxed">
          Your account is approved. Tell us how you would like to appear in JTJ and set your
          starting Japanese goals. This will only be shown once.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-[#ECE5D8]">
            <Avatar name={name || currentUser.name} photoUrl={profilePicture} size="xl" />
            <div className="flex-1 min-w-0 w-full">
              <label className="block text-xs font-semibold text-[#24344D] mb-1">
                Profile picture URL (optional)
              </label>
              <input
                type="url"
                value={profilePicture}
                onChange={(e) => setProfilePicture(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg focus:outline-none focus:border-[#24344D]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">
                Display name
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#E2DACB] rounded-lg focus:outline-none focus:border-[#24344D]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Country</label>
              <input
                type="text"
                maxLength={100}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#E2DACB] rounded-lg focus:outline-none focus:border-[#24344D]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">
                Current Japanese level
              </label>
              <select
                value={japaneseLevel}
                onChange={(e) => setJapaneseLevel(e.target.value as JapaneseLevel)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#E2DACB] rounded-lg"
              >
                {LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">
                Target JLPT level
              </label>
              <select
                value={jlptTarget}
                onChange={(e) => setJlptTarget(e.target.value as JlptTarget)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#E2DACB] rounded-lg"
              >
                {TARGETS.map((t) => (
                  <option key={t} value={t}>
                    JLPT {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#24344D] mb-1">MEXT journey</label>
            <select
              value={mextTrack}
              onChange={(e) => setMextTrack(e.target.value as MextTrack)}
              className="w-full px-3 py-2.5 text-sm bg-white border border-[#E2DACB] rounded-lg"
            >
              {TRACKS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#24344D] mb-1">
              Japanese learning goals
            </label>
            <textarea
              rows={3}
              maxLength={500}
              value={learningGoals}
              onChange={(e) => setLearningGoals(e.target.value)}
              placeholder="e.g. Finish Hiragana and Katakana this month, reach JLPT N4 before interview season…"
              className="w-full px-3 py-2.5 text-sm bg-white border border-[#E2DACB] rounded-lg resize-none focus:outline-none focus:border-[#24344D]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 px-4 text-sm font-semibold text-[#F7F3EA] bg-[#24344D] hover:bg-[#1B283C] rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <span>{saving ? 'Saving to Firestore…' : 'Enter JTJ Workspace'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
