import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useHub } from '../context/HubContext';
import { MemberStatus } from '../types';
import { canAccessAdmin } from '../lib/permissions';

export function ProtectedRoute({
  children,
  requireAdmin = false,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
}) {
  const { currentUser, authReady, dataLoading } = useHub();
  const location = useLocation();

  if (!authReady || (currentUser && dataLoading && !currentUser.onboardingCompleted)) {
    return (
      <div className="min-h-screen washi-surface flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="font-serif text-sm text-[#24344D]">Opening your journal…</div>
          <div className="text-xs text-[#828078]">Verifying your account securely</div>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (
    currentUser.membershipStatus === MemberStatus.PENDING ||
    currentUser.membershipStatus === MemberStatus.SUSPENDED
  ) {
    return <Navigate to="/pending" replace />;
  }

  if (!currentUser.onboardingCompleted && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />;
  }

  if (requireAdmin && !canAccessAdmin(currentUser.role)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
