import { Suspense, lazy, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Play } from 'lucide-react';
import { useHub } from '../context/HubContext';
import { MemberStatus } from '../types';
import { AppShell } from '../components/AppShell';
import { BrandMark } from '../components/BrandMark';
import { JtjStoryView } from '../components/JtjStoryView';
import { SakuraBlossom } from '../components/JapaneseMotifs';

const JtjThreeIntro = lazy(() =>
  import('../components/intro3d/JtjThreeIntro').then((m) => ({ default: m.JtjThreeIntro })),
);

function ReplayLoadingFallback() {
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

export function AboutJtjPage() {
  const { currentUser } = useHub();
  const navigate = useNavigate();
  const [replayOpen, setReplayOpen] = useState(false);

  const isApprovedMember = Boolean(
    currentUser &&
      currentUser.membershipStatus === MemberStatus.APPROVED &&
      currentUser.onboardingCompleted,
  );

  const handleEnterFromReplay = () => {
    setReplayOpen(false);
    navigate(isApprovedMember ? '/' : currentUser ? '/pending' : '/login');
  };

  const storyContent = (
    <JtjStoryView
      topAction={
        <button
          type="button"
          onClick={() => setReplayOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#24344D] bg-white hover:bg-[#FAF7F2] border border-[#E2DACB] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          <Play className="w-3.5 h-3.5 text-[#C83D35]" />
          <span>Replay introduction</span>
        </button>
      }
      closingActions={
        isApprovedMember ? (
          <>
            <Link
              to="/japanese-journey?tab=sensei"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#F7F3EA] bg-[#C83D35] hover:bg-[#AA3029] rounded-lg transition-colors whitespace-nowrap"
            >
              <span>Meet JTJ Sensei</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/community"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#24344D] bg-white hover:bg-[#FAF7F2] border border-[#E2DACB] rounded-lg transition-colors whitespace-nowrap"
            >
              <span>Explore Community</span>
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[#5C5B56] hover:text-[#24344D] transition-colors whitespace-nowrap"
            >
              <span>Return to Home</span>
            </Link>
          </>
        ) : (
          <Link
            to={currentUser ? '/pending' : '/login'}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] hover:bg-[#1B283C] rounded-lg transition-colors whitespace-nowrap"
          >
            <span>{currentUser ? 'Return to Membership Status' : 'Sign in to JTJ'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )
      }
    />
  );

  const replayOverlay = replayOpen ? (
    <Suspense fallback={<ReplayLoadingFallback />}>
      <JtjThreeIntro
        welcomeName={
          currentUser ? (currentUser.name || 'Friend').trim().split(/\s+/)[0] : undefined
        }
        enterLabel="ENTER JTJ"
        skipLabel="Back to About"
        onEnter={handleEnterFromReplay}
        onClose={() => setReplayOpen(false)}
      />
    </Suspense>
  ) : null;

  if (isApprovedMember) {
    return (
      <AppShell>
        {storyContent}
        {replayOverlay}
      </AppShell>
    );
  }

  return (
    <div className="min-h-[100dvh] washi-surface text-[#292A28] flex flex-col overflow-x-clip">
      <div className="h-[2px] w-full bg-[#C83D35]/85" aria-hidden="true" />
      <header className="sticky top-0 z-30 bg-[#F7F3EA]/95 backdrop-blur-sm border-b border-[#E2DACB]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/login" className="shrink-0">
            <BrandMark />
          </Link>
          <Link
            to={currentUser ? '/pending' : '/login'}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#24344D] bg-white hover:bg-[#FAF7F2] border border-[#E2DACB] rounded-lg transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{currentUser ? 'Back' : 'Sign in'}</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 min-w-0">
        {storyContent}
      </main>

      <footer className="mt-12 border-t border-[#E2DACB] seigaiha-subtle pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5C5B56] text-center sm:text-left">
          <div className="flex items-center gap-2">
            <SakuraBlossom size={16} />
            <span className="font-serif font-medium text-[#24344D]">
              JTJ — Journey to Japan
            </span>
          </div>
          <div className="font-serif text-[11px] tracking-[0.12em] text-[#828078]">
            学び · 成長 · 日本へ
          </div>
        </div>
      </footer>
      {replayOverlay}
    </div>
  );
}
