import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Compass,
  Home,
  Library,
  Sparkles,
  Timer,
  Users,
  UserCircle2,
  X,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { updateTourStatus } from '../lib/firestoreService';

export interface TourStep {
  title: string;
  path: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TOUR_STEPS: TourStep[] = [
  {
    title: 'Home Dashboard',
    path: '/',
    description: 'Your central hub for official announcements, personal study overview, streak tracker, and upcoming community events.',
    icon: Home,
  },
  {
    title: 'Japanese Journey',
    path: '/japanese-journey',
    description: 'Track your Hiragana, Katakana, Kanji, and grammar progress, view the JLPT roadmap, and log daily study sessions.',
    icon: BookOpen,
  },
  {
    title: 'Resources Library',
    path: '/resources',
    description: 'Explore textbooks, PDFs, translation notes, answer keys, and audio materials shared by the JTJ community.',
    icon: Library,
  },
  {
    title: 'JTJ Sensei (AI Tutor)',
    path: '/japanese-journey',
    description: 'Your personal AI Japanese teacher with persistent memory and textbook RAG retrieval (Genki & Minna no Nihongo).',
    icon: Sparkles,
  },
  {
    title: 'JTJ Focus Pomodoro',
    path: '/focus',
    description: 'Immersive Mount Fuji focus timer with custom durations, ambient sound, study intentions, and auto-logged study minutes.',
    icon: Timer,
  },
  {
    title: 'Community Directory',
    path: '/community',
    description: 'Connect with fellow MEXT applicants, students, and scholars across the globe in the member directory.',
    icon: Users,
  },
  {
    title: 'Events & Achievements',
    path: '/events',
    description: 'Participate in Japanese quiz nights, study meetups, and view official MEXT scholar recognition and honors.',
    icon: Calendar,
  },
  {
    title: 'My Profile & JTJ Passport',
    path: '/profile',
    description: 'Manage your personal MEXT track, bio, academic interests, and view your verified JTJ Passport stamp badge.',
    icon: UserCircle2,
  },
];

export function InteractiveTour() {
  const { currentUser, refreshProfile, pushToast } = useHub();
  const navigate = useNavigate();
  const location = useLocation();

  const [isOpen, setIsOpen] = useState(false);
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [showEndModal, setShowEndModal] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  // Automatically trigger tour for newly approved members who haven't completed it yet
  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.membershipStatus === 'approved' && !currentUser.tourCompleted) {
      // Show welcome intro before starting tour
      setShowWelcomeModal(true);
    }
  }, [currentUser]);

  // Expose a global or window trigger if needed, or listen to custom event
  useEffect(() => {
    const handleStartTour = () => {
      setCurrentStepIndex(0);
      setIsOpen(true);
    };
    window.addEventListener('start-jtj-tour', handleStartTour);
    return () => window.removeEventListener('start-jtj-tour', handleStartTour);
  }, []);

  const currentStep = TOUR_STEPS[currentStepIndex];
  const StepIcon = currentStep?.icon || Compass;

  const handleStartFromWelcome = () => {
    setShowWelcomeModal(false);
    setCurrentStepIndex(0);
    setIsOpen(true);
    if (TOUR_STEPS[0].path !== location.pathname) {
      navigate(TOUR_STEPS[0].path);
    }
  };

  const handleSkipWelcome = async () => {
    setShowWelcomeModal(false);
    if (currentUser) {
      await updateTourStatus(currentUser.uid, true);
      void refreshProfile();
    }
  };

  const handleNext = () => {
    if (currentStepIndex < TOUR_STEPS.length - 1) {
      const nextIndex = currentStepIndex + 1;
      setCurrentStepIndex(nextIndex);
      navigate(TOUR_STEPS[nextIndex].path);
    } else {
      // Tour completed
      setIsOpen(false);
      setShowEndModal(true);
    }
  };

  const handlePrev = () => {
    if (currentStepIndex > 0) {
      const prevIndex = currentStepIndex - 1;
      setCurrentStepIndex(prevIndex);
      navigate(TOUR_STEPS[prevIndex].path);
    }
  };

  const handleFinishTour = async () => {
    setShowEndModal(false);
    if (currentUser) {
      await updateTourStatus(currentUser.uid, true);
      void refreshProfile();
      pushToast('Tour Completed! 🌸', 'Your journey starts here. Welcome to JTJ!', 'success');
    }
  };

  const handleSkipTour = async () => {
    setIsOpen(false);
    if (currentUser) {
      await updateTourStatus(currentUser.uid, true);
      void refreshProfile();
    }
  };

  return (
    <>
      {/* Welcome Intro Modal for New Members */}
      {showWelcomeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#24344D]/60 backdrop-blur-sm animate-fade-in">
          <div className="paper-card rounded-2xl max-w-lg w-full p-6 sm:p-8 text-center space-y-6 shadow-2xl border border-[#E2DACB]">
            <div className="w-16 h-16 mx-auto rounded-full bg-[#C83D35]/15 flex items-center justify-center text-[#C83D35]">
              <Compass className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <div className="text-xs font-serif tracking-[0.2em] text-[#C83D35]">
                JTJ — JOURNEY TO JAPAN
              </div>
              <h2 className="font-serif text-3xl font-semibold text-[#24344D]">
                One Dream. One Journey. Japan. 🇯🇵
              </h2>
              <p className="text-sm text-[#5C5B56] leading-relaxed pt-2">
                JTJ is a community of aspiring students, MEXT applicants, Japanese learners and scholars working towards a shared dream of Japan. Let’s take a quick interactive tour of your new student platform.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={handleSkipWelcome}
                className="flex-1 px-4 py-3 text-xs font-semibold text-[#5C5B56] bg-white border border-[#E2DACB] rounded-xl hover:text-[#24344D] cursor-pointer"
              >
                Skip Tour
              </button>
              <button
                type="button"
                onClick={handleStartFromWelcome}
                className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-xl shadow-md hover:bg-[#1b273b] cursor-pointer"
              >
                <span>Start Interactive Tour</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Floating Tour Card */}
      {isOpen && currentStep && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm w-full animate-fade-in">
          <div className="paper-card rounded-2xl p-5 shadow-2xl border-2 border-[#C83D35]/30 bg-[#F9F6EE]">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2DACB]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#24344D] text-[#F7F3EA] flex items-center justify-center">
                  <StepIcon className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[10px] font-serif uppercase tracking-[0.14em] text-[#C83D35]">
                    Step {currentStepIndex + 1} of {TOUR_STEPS.length}
                  </div>
                  <div className="font-serif text-sm font-semibold text-[#24344D]">
                    {currentStep.title}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSkipTour}
                className="p-1.5 text-[#828078] hover:text-[#C83D35] cursor-pointer rounded-lg hover:bg-black/5"
                aria-label="Close tour"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 text-xs text-[#5C5B56] leading-relaxed">
              {currentStep.description}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[#E2DACB]">
              <button
                type="button"
                onClick={handlePrev}
                disabled={currentStepIndex === 0}
                className="px-3 py-1.5 text-xs font-medium text-[#5C5B56] hover:text-[#24344D] disabled:opacity-30 cursor-pointer"
              >
                Previous
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSkipTour}
                  className="text-xs text-[#828078] hover:text-[#C83D35] cursor-pointer px-2"
                >
                  Skip
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-xl shadow-md hover:bg-[#1b273b] cursor-pointer"
                >
                  <span>{currentStepIndex === TOUR_STEPS.length - 1 ? 'Finish' : 'Next'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tour Completion Congratulatory Modal */}
      {showEndModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#24344D]/60 backdrop-blur-sm animate-fade-in">
          <div className="paper-card rounded-2xl max-w-md w-full p-6 sm:p-8 text-center space-y-6 shadow-2xl border border-[#E2DACB]">
            <div className="w-16 h-16 mx-auto rounded-full bg-[#7A8972]/15 flex items-center justify-center text-[#7A8972]">
              <Sparkles className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <div className="text-xs font-serif tracking-[0.2em] text-[#7A8972]">
                JTJ — JOURNEY TO JAPAN
              </div>
              <h2 className="font-serif text-2xl font-semibold text-[#24344D]">
                Your journey starts here. Welcome to JTJ! 🌸
              </h2>
              <p className="text-xs text-[#5C5B56] leading-relaxed pt-1">
                You are now fully acquainted with JTJ. Explore the Japanese Journey, practice with Sensei, start a focus timer, and connect with fellow scholars.
              </p>
            </div>
            <button
              type="button"
              onClick={handleFinishTour}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-xl shadow-md hover:bg-[#1b273b] cursor-pointer"
            >
              <span>Enter JTJ Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
