import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  Home,
  Info,
  Library,
  LogOut,
  Menu,
  Shield,
  UserCircle2,
  Users,
  X,
  Timer,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { canAccessAdmin, ROLE_LABELS } from '../lib/permissions';
import { MemberStatus } from '../types';
import { BrandMark } from './BrandMark';
import { SakuraBlossom } from './JapaneseMotifs';
import { InteractiveTour } from './InteractiveTour';

const PRIMARY_NAV = [
  { to: '/', label: 'Home', end: true, icon: Home },
  { to: '/japanese-journey', label: 'Japanese Journey', icon: BookOpen },
  { to: '/focus', label: 'JTJ Focus', icon: Timer },
  { to: '/resources', label: 'Resources', icon: Library },
  { to: '/events', label: 'Events', icon: Calendar },
  { to: '/community', label: 'Community', icon: Users },
  { to: '/profile', label: 'My Profile', icon: UserCircle2 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { currentUser, adminUsers, signOut } = useHub();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const showAdmin = currentUser ? canAccessAdmin(currentUser.role) : false;
  const pendingCount = useMemo(
    () => adminUsers.filter((u) => u.membershipStatus === MemberStatus.PENDING).length,
    [adminUsers],
  );

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  // Lock background scroll & close mobile drawer on Escape or route change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen]);

  return (
    <div className="min-h-[100dvh] washi-surface text-[#292A28] flex flex-col overflow-x-clip">
      <div className="h-[2px] w-full bg-[#C83D35]/85" aria-hidden="true" />

      <header className="sticky top-0 z-30 bg-[#F7F3EA]/95 backdrop-blur-sm border-b border-[#E2DACB]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 lg:gap-6">
          <NavLink
            to="/"
            className="focus-visible:outline-none focus-visible:ring-2 rounded-sm shrink-0"
          >
            <BrandMark />
          </NavLink>

          <nav className="hidden lg:flex items-center gap-4 xl:gap-6" aria-label="Primary navigation">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `relative inline-flex items-center gap-1.5 py-1 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'text-[#24344D] font-semibold'
                        : 'text-[#5C5B56] hover:text-[#24344D]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={`w-3.5 h-3.5 transition-colors ${
                          isActive ? 'text-[#C83D35]' : 'text-[#828078]'
                        }`}
                        strokeWidth={isActive ? 2.2 : 1.75}
                      />
                      <span>{item.label}</span>
                      {isActive && (
                        <span
                          className="absolute left-0 right-0 -bottom-[21px] h-[2px] bg-[#C83D35]"
                          aria-hidden="true"
                        />
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {showAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#24344D] text-[#F7F3EA] border-[#24344D]'
                      : 'bg-white text-[#24344D] border-[#E2DACB] hover:border-[#24344D]/40'
                  }`
                }
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Admin</span>
                {pendingCount > 0 && (
                  <span className="font-mono tabular-nums text-[#C83D35] ml-0.5">
                    {pendingCount}
                  </span>
                )}
              </NavLink>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5B56] hover:text-[#C83D35] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              aria-label="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -mr-2 rounded-md text-[#24344D] hover:bg-[#EFE9DC] cursor-pointer transition-colors"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-[#24344D]/35 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-[285px] max-w-[85vw] h-[100dvh] bg-[#F7F3EA] border-l border-[#E2DACB] z-10 flex flex-col animate-fade-in">
            <div className="h-16 px-5 border-b border-[#E2DACB] flex items-center justify-between shrink-0">
              <BrandMark />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-2 -mr-2 rounded-md text-[#5C5B56] hover:text-[#24344D] cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
              {PRIMARY_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3.5 py-3 rounded-lg text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-white text-[#24344D] font-semibold border border-[#E2DACB] border-l-2 border-l-[#C83D35]'
                          : 'text-[#5C5B56] hover:text-[#24344D] hover:bg-white/60'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-[#C83D35]' : 'text-[#828078]'
                          }`}
                        />
                        <span>{item.label}</span>
                      </>
                    )}
                  </NavLink>
                );
              })}
              <NavLink
                to="/about"
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3.5 py-3 mt-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-white text-[#24344D] font-semibold border border-[#E2DACB] border-l-2 border-l-[#C83D35]'
                      : 'text-[#5C5B56] hover:text-[#24344D] hover:bg-white/60'
                  }`
                }
              >
                <Info className="w-4 h-4 shrink-0 text-[#828078]" />
                <span>About JTJ</span>
              </NavLink>
              {showAdmin && (
                <NavLink
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between px-3.5 py-3 mt-4 rounded-lg text-sm font-semibold text-[#C83D35] bg-[#F9EBEA] border border-[#E9B9C2]/60"
                >
                  <span className="inline-flex items-center gap-2">
                    <Shield className="w-4 h-4" />
                    <span>Admin Panel</span>
                  </span>
                  {pendingCount > 0 && (
                    <span className="font-mono tabular-nums text-xs">{pendingCount}</span>
                  )}
                </NavLink>
              )}
            </nav>
            {currentUser && (
              <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#E2DACB] space-y-3 shrink-0">
                <div className="text-xs">
                  <div className="font-semibold text-[#24344D] truncate">{currentUser.name}</div>
                  <div className="text-[#5C5B56]">{ROLE_LABELS[currentUser.role]}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void handleLogout();
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 text-xs font-semibold text-[#24344D] bg-white border border-[#E2DACB] rounded-lg cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      <main
        key={location.pathname}
        className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 animate-fade-in min-w-0"
      >
        {children}
      </main>

      <footer className="mt-12 sm:mt-16 border-t border-[#E2DACB] seigaiha-subtle pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-7 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 text-xs text-[#5C5B56] text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2.5 gap-y-1">
            <SakuraBlossom size={16} />
            <span className="font-serif font-medium text-[#24344D]">
              JTJ — Journey to Japan
            </span>
            <span aria-hidden="true" className="text-[#CFC6B4] hidden sm:inline">·</span>
            <span className="w-full sm:w-auto">Learn Together. Grow Together. Reach Japan Together.</span>
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-4 gap-y-1.5">
            <NavLink
              to="/about"
              className="font-medium text-[#24344D] hover:text-[#C83D35] transition-colors whitespace-nowrap"
            >
              About JTJ
            </NavLink>
            <span aria-hidden="true" className="text-[#CFC6B4] hidden sm:inline">·</span>
            <div className="font-serif text-[11px] tracking-[0.12em] text-[#828078]">
              学び · 成長 · 日本へ
            </div>
          </div>
        </div>
      </footer>
      <InteractiveTour />
    </div>
  );
}
