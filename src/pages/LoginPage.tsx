import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, Lock } from 'lucide-react';
import { useHub } from '../context/HubContext';
import { BrandMark } from '../components/BrandMark';
import { HankoStamp, SakuraBlossom } from '../components/JapaneseMotifs';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { HERO_FUJI_IMAGE } from '../lib/mediaAssets';
import { MemberStatus } from '../types';

export function LoginPage() {
  const { currentUser, authReady, signInWithGoogle } = useHub();
  const navigate = useNavigate();

  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (authReady && currentUser) {
    if (
      currentUser.membershipStatus === MemberStatus.PENDING ||
      currentUser.membershipStatus === MemberStatus.SUSPENDED
    ) {
      return <Navigate to="/pending" replace />;
    }
    if (!currentUser.onboardingCompleted) {
      return <Navigate to="/onboarding" replace />;
    }
    return <Navigate to="/" replace />;
  }

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    const result = await signInWithGoogle(inviteCode.trim());
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? 'Unable to sign in with Google.');
      return;
    }
    navigate('/');
  };

  return (
    <div className="min-h-[100dvh] washi-surface grid lg:grid-cols-12 overflow-x-clip">
      {/* Left Japanese travel journal landscape */}
      <div className="relative hidden lg:flex lg:col-span-7 flex-col justify-between overflow-hidden bg-[#24344D]">
        <ImageWithFallback
          src={HERO_FUJI_IMAGE}
          alt="Mount Fuji reflected in calm Lake Kawaguchiko at dawn"
          className="absolute inset-0 w-full h-full object-cover"
          fallbackLabel="JTJ — Journey to Japan"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#24344D]/88 via-[#24344D]/35 to-[#24344D]/22"
          aria-hidden="true"
        />

        <div className="relative z-10 p-10 flex items-center justify-between">
          <BrandMark inverted />
          <div className="writing-vertical font-serif text-xs text-[#F7F3EA]/80 select-none">
            日本への旅
          </div>
        </div>

        <div className="relative z-10 p-10 max-w-xl">
          <p className="font-serif text-xs tracking-[0.2em] text-[#E9B9C2]">
            ようこそ · Private Student Community
          </p>
          <h1 className="mt-3 font-serif text-[clamp(2.1rem,3.4vw,3.1rem)] font-semibold leading-[1.18] text-[#F7F3EA]">
            Learn Together. Grow Together. Reach Japan Together.
          </h1>
          <p className="mt-4 text-[14.5px] text-[#F7F3EA]/88 leading-relaxed max-w-md">
            A private headquarters for approved JTJ members preparing for MEXT scholarships,
            keeping personal Japanese study records, and learning together across borders.
          </p>
          <p className="mt-8 pt-6 border-t border-[#F7F3EA]/20 text-xs text-[#F7F3EA]/78">
            Individual member accounts and personal progress are protected with Firebase
            Authentication and database-level isolation rules.
          </p>
        </div>
      </div>

      {/* Right warm stationery Google Sign-In panel */}
      <div className="lg:col-span-5 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-14">
        <div className="w-full max-w-md mx-auto">
          <div className="lg:hidden mb-8 flex items-center justify-between">
            <BrandMark />
            <SakuraBlossom size={22} />
          </div>

          <div className="mb-7">
            <div className="flex items-center gap-2 text-xs font-medium text-[#7A8972]">
              <Lock className="w-3.5 h-3.5 text-[#C83D35]" />
              <span>Private, Approval-Gated Community</span>
            </div>
            <h2 className="mt-2 font-serif text-2xl font-semibold text-[#24344D]">
              ようこそ — Sign in to JTJ
            </h2>
            <p className="mt-2 text-sm text-[#5C5B56] leading-relaxed">
              Continue with your verified Google account. Existing members return directly to
              their saved journal; new accounts require administrator approval before opening
              shared community spaces.
            </p>
          </div>

          {error && (
            <div className="mb-5 px-3.5 py-2.5 rounded-lg bg-[#F9EBEA] border border-[#E9B9C2] text-xs text-[#AA3029] font-medium leading-relaxed">
              {error}
            </div>
          )}

          <div className="paper-card rounded-xl p-6 space-y-5">
            <div>
              <label
                htmlFor="optional-invite"
                className="block text-xs font-semibold text-[#24344D] mb-1.5"
              >
                Invitation code <span className="font-normal text-[#828078]">(optional, for new members)</span>
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#828078] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="optional-invite"
                  type="text"
                  maxLength={40}
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="Enter code if invited by JTJ"
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm font-mono uppercase bg-white border border-[#E2DACB] rounded-lg text-[#292A28] placeholder:text-[#828078] focus:outline-none focus:border-[#24344D]"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={submitting || !authReady}
              onClick={handleGoogleSignIn}
              className="w-full py-3 px-4 text-sm font-semibold text-[#F7F3EA] bg-[#24344D] hover:bg-[#1B283C] rounded-lg transition-colors flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                />
              </svg>
              <span>{submitting ? 'Connecting to Google…' : 'Continue with Google'}</span>
            </button>

            <div className="pt-4 border-t border-[#ECE5D8] flex items-center gap-3 text-xs text-[#5C5B56] leading-relaxed">
              <HankoStamp char="学" size="sm" />
              <p>
                Every member is identified solely by their verified Firebase account ID. Your
                personal Japanese progress and study logs are private to your account.
              </p>
            </div>
          </div>

          <div className="mt-6 text-center">
            <Link
              to="/about"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#24344D] hover:text-[#C83D35] transition-colors"
            >
              <span>Read our story — About JTJ</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
