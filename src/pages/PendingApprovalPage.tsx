import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, KeyRound, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import { useHub } from '../context/HubContext';
import { BrandMark } from '../components/BrandMark';
import { MemberStatus } from '../types';

export function PendingApprovalPage() {
  const { currentUser, signOut, refreshProfile, submitPendingInviteCode } = useHub();
  const navigate = useNavigate();

  const [code, setCode] = useState(currentUser?.invitedByCode ?? '');
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  if (currentUser.membershipStatus === MemberStatus.APPROVED) {
    return <Navigate to={currentUser.onboardingCompleted ? '/' : '/onboarding'} replace />;
  }

  const isSuspended = currentUser.membershipStatus === MemberStatus.SUSPENDED;

  const handleSaveCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setSaving(true);
    await submitPendingInviteCode(code);
    setSaving(false);
  };

  const handleCheckStatus = async () => {
    setChecking(true);
    await refreshProfile();
    setChecking(false);
  };

  return (
    <div className="min-h-[100dvh] washi-surface flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md paper-card rounded-xl p-6 sm:p-8">
        <BrandMark />
        <div className="mt-6 w-10 h-10 rounded-full bg-[#FBF0F2] border border-[#E9B9C2] text-[#C83D35] flex items-center justify-center">
          {isSuspended ? <ShieldAlert className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
        </div>
        <p className="mt-4 font-serif text-xs tracking-[0.16em] text-[#C83D35]">
          {isSuspended ? 'アカウント停止' : '承認待ち'}
        </p>
        <h1 className="mt-1 font-serif text-xl font-semibold text-[#24344D]">
          {isSuspended ? 'Membership currently paused' : 'Awaiting administrator approval'}
        </h1>
        <p className="mt-2 text-sm text-[#5C5B56] leading-relaxed">
          {isSuspended ? (
            <>
              Access for <span className="font-semibold text-[#24344D]">{currentUser.email}</span>{' '}
              has been paused. Please contact a JTJ administrator if you believe this is an error.
            </>
          ) : (
            <>
              Your Google account{' '}
              <span className="font-semibold text-[#24344D]">{currentUser.email}</span> is
              registered and waiting for approval. Shared JTJ resources, events, and directory
              entries remain locked by Firestore security rules until an administrator activates
              your membership.
            </>
          )}
        </p>

        {!isSuspended && (
          <form onSubmit={handleSaveCode} className="mt-5 pt-4 border-t border-[#E2DACB] space-y-2.5">
            <label
              htmlFor="pending-invite-code"
              className="block text-xs font-semibold text-[#24344D]"
            >
              Invitation code
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <KeyRound className="w-3.5 h-3.5 text-[#828078] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="pending-invite-code"
                  type="text"
                  maxLength={40}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="JTJ-2027-XXXX"
                  className="w-full pl-8 pr-3 py-2 text-xs font-mono uppercase bg-white border border-[#E2DACB] rounded-lg focus:outline-none focus:border-[#24344D]"
                />
              </div>
              <button
                type="submit"
                disabled={saving || !code.trim()}
                className="px-3.5 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-lg cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        )}

        <div className="mt-6 flex flex-col gap-2">
          {!isSuspended && (
            <button
              type="button"
              onClick={handleCheckStatus}
              disabled={checking}
              className="w-full py-2.5 px-4 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] hover:bg-[#1B283C] rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Checking…' : 'Check approval status'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              await signOut();
              navigate('/login');
            }}
            className="w-full py-2.5 px-4 text-xs font-semibold text-[#24344D] bg-[#F7F3EA] border border-[#E2DACB] rounded-lg hover:bg-[#EFE9DC] transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>

        <div className="mt-5 pt-4 border-t border-[#ECE5D8] text-center">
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
  );
}
