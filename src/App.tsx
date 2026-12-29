import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { HubProvider } from './context/HubContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/AppShell';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ToastContainer } from './components/ToastContainer';
import { LoginPage } from './pages/LoginPage';
import { PendingApprovalPage } from './pages/PendingApprovalPage';
import { DashboardPage } from './pages/DashboardPage';

const OnboardingPage = lazy(() =>
  import('./pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage })),
);
const JapaneseJourneyPage = lazy(() =>
  import('./pages/JapaneseJourneyPage').then((m) => ({ default: m.JapaneseJourneyPage })),
);
const FocusPomodoroPage = lazy(() =>
  import('./pages/FocusPomodoroPage').then((m) => ({ default: m.FocusPomodoroPage })),
);
const ResourcesPage = lazy(() =>
  import('./pages/ResourcesPage').then((m) => ({ default: m.ResourcesPage })),
);
const EventsPage = lazy(() =>
  import('./pages/EventsPage').then((m) => ({ default: m.EventsPage })),
);
const CommunityPage = lazy(() =>
  import('./pages/CommunityPage').then((m) => ({ default: m.CommunityPage })),
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })),
);
const AboutJtjPage = lazy(() =>
  import('./pages/AboutJtjPage').then((m) => ({ default: m.AboutJtjPage })),
);

function RouteLoadingFallback() {
  return (
    <div className="py-16 flex flex-col items-center justify-center gap-2 text-center">
      <div className="w-6 h-6 rounded-full border-2 border-[#E2DACB] border-t-[#C83D35] animate-spin" />
      <span className="font-serif text-xs text-[#828078] tracking-[0.14em]">
        読み込み中…
      </span>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HubProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/pending" element={<PendingApprovalPage />} />
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route path="/about" element={<AboutJtjPage />} />

              {/* 6 primary navigation routes */}
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <AppShell>
                      <DashboardPage />
                    </AppShell>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/japanese-journey"
                element={
                  <ProtectedRoute>
                    <AppShell>
                      <JapaneseJourneyPage />
                    </AppShell>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/focus"
                element={
                  <ProtectedRoute>
                    <AppShell>
                      <FocusPomodoroPage />
                    </AppShell>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/resources"
                element={
                  <ProtectedRoute>
                    <AppShell>
                      <ResourcesPage />
                    </AppShell>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/events"
                element={
                  <ProtectedRoute>
                    <AppShell>
                      <EventsPage />
                    </AppShell>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/community"
                element={
                  <ProtectedRoute>
                    <AppShell>
                      <CommunityPage />
                    </AppShell>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <AppShell>
                      <ProfilePage />
                    </AppShell>
                  </ProtectedRoute>
                }
              />

              {/* Separate role-protected administrator area */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requireAdmin>
                    <AppShell>
                      <AdminPage />
                    </AppShell>
                  </ProtectedRoute>
                }
              />

              <Route path="/directory" element={<Navigate to="/community" replace />} />
              <Route path="/announcements" element={<Navigate to="/community" replace />} />
              <Route path="/achievements" element={<Navigate to="/community" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          <ToastContainer />
        </BrowserRouter>
      </HubProvider>
    </ErrorBoundary>
  );
}
