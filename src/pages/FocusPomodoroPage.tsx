import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Settings,
  SkipForward,
  Timer,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { FocusSettingsDoc, StudyTopic } from '../types';
import { fetchFocusSettings, saveFocusSettings } from '../lib/firestoreService';
import { SakuraBlossom } from '../components/JapaneseMotifs';
import { Modal } from '../components/Modal';

type TimerMode = 'focus' | 'shortBreak' | 'longBreak';

const SUBJECT_OPTIONS: StudyTopic[] = [
  'Kanji',
  'Grammar',
  'Vocabulary',
  'Listening',
  'Reading',
  'Hiragana',
  'Katakana',
  'Mock Exam',
];

const DEFAULT_BG_IMAGE = '/assets/aistudio/__12___________________Travel_with_Ingrid_f6f8e34c.jpg';

export function FocusPomodoroPage() {
  const { currentUser, addStudyLog, pushToast } = useHub();

  const [settings, setSettings] = useState<FocusSettingsDoc>({
    uid: currentUser?.uid ?? 'guest',
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    sessionsBeforeLongBreak: 4,
    autoStartBreaks: false,
    autoStartFocus: false,
    backgroundImageUrl: DEFAULT_BG_IMAGE,
    updatedAt: new Date().toISOString(),
  });

  const [mode, setMode] = useState<TimerMode>('focus');
  const [isRunning, setIsRunning] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(25 * 60);
  const [completedSessionsCount, setCompletedSessionsCount] = useState(0);

  const [subject, setSubject] = useState<StudyTopic>('Grammar');
  const [intention, setIntention] = useState('Mastering JLPT N5 particle usage & verb tenses');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Editable settings draft form
  const [draftFocus, setDraftFocus] = useState(25);
  const [draftShort, setDraftShort] = useState(5);
  const [draftLong, setDraftLong] = useState(15);
  const [draftSessions, setDraftSessions] = useState(4);
  const [draftAutoBreak, setDraftAutoBreak] = useState(false);
  const [draftAutoFocus, setDraftAutoFocus] = useState(false);
  const [draftBgUrl, setDraftBgUrl] = useState(DEFAULT_BG_IMAGE);

  const containerRef = useRef<HTMLDivElement>(null);
  const targetEndTimeRef = useRef<number | null>(null);

  // Load user settings on mount
  useEffect(() => {
    if (!currentUser) return;
    fetchFocusSettings(currentUser.uid)
      .then((s) => {
        setSettings(s);
        setDraftFocus(s.focusMinutes);
        setDraftShort(s.shortBreakMinutes);
        setDraftLong(s.longBreakMinutes);
        setDraftSessions(s.sessionsBeforeLongBreak);
        setDraftAutoBreak(s.autoStartBreaks);
        setDraftAutoFocus(s.autoStartFocus);
        setDraftBgUrl(s.backgroundImageUrl || DEFAULT_BG_IMAGE);
        if (!isRunning && mode === 'focus') {
          setSecondsRemaining(s.focusMinutes * 60);
        }
      })
      .catch(() => {});
  }, [currentUser, isRunning, mode]);

  const currentDurationSeconds = useMemo(() => {
    if (mode === 'focus') return settings.focusMinutes * 60;
    if (mode === 'shortBreak') return settings.shortBreakMinutes * 60;
    return settings.longBreakMinutes * 60;
  }, [mode, settings]);

  // Handle timer ticks using precise timestamps (tab-switch robust)
  useEffect(() => {
    if (!isRunning) return;

    if (!targetEndTimeRef.current) {
      targetEndTimeRef.current = Date.now() + secondsRemaining * 1000;
    }

    const interval = window.setInterval(() => {
      const now = Date.now();
      const leftMs = (targetEndTimeRef.current ?? now) - now;
      const leftSec = Math.max(0, Math.ceil(leftMs / 1000));

      setSecondsRemaining(leftSec);

      if (leftSec <= 0) {
        window.clearInterval(interval);
        targetEndTimeRef.current = null;
        setIsRunning(false);
        void handleTimerCompletion();
      }
    }, 250);

    return () => window.clearInterval(interval);
  }, [isRunning, mode, settings, completedSessionsCount, subject, intention, currentUser]);

  const handleTimerCompletion = async () => {
    if (soundEnabled) {
      try {
        const audio = new Audio('https://cdn.freesound.org/previews/536/536108_11861866-lq.mp3');
        void audio.play();
      } catch {}
    }

    if (mode === 'focus') {
      const nextCount = completedSessionsCount + 1;
      setCompletedSessionsCount(nextCount);
      pushToast('Focus Session Complete! 🌸', `Great focus on ${subject}. Time for a well-earned break.`, 'success');

      if (currentUser) {
        try {
          await addStudyLog({
            date: new Date().toISOString().split('T')[0],
            duration: settings.focusMinutes,
            topic: subject,
            completedActivity: intention ? `Pomodoro: ${intention}` : `Completed ${settings.focusMinutes} min focus`,
            personalNotes: `JTJ Focus Pomodoro session completed successfully.`,
          });
        } catch {}
      }

      const isLong = nextCount % settings.sessionsBeforeLongBreak === 0;
      const nextMode: TimerMode = isLong ? 'longBreak' : 'shortBreak';
      const nextSec = (isLong ? settings.longBreakMinutes : settings.shortBreakMinutes) * 60;

      setMode(nextMode);
      setSecondsRemaining(nextSec);

      if (settings.autoStartBreaks) {
        targetEndTimeRef.current = Date.now() + nextSec * 1000;
        setIsRunning(true);
      }
    } else {
      pushToast('Break Finished', 'Refresh your mind and start the next focus session.', 'default');
      setMode('focus');
      const nextSec = settings.focusMinutes * 60;
      setSecondsRemaining(nextSec);

      if (settings.autoStartFocus) {
        targetEndTimeRef.current = Date.now() + nextSec * 1000;
        setIsRunning(true);
      }
    }
  };

  const handleStart = () => {
    targetEndTimeRef.current = Date.now() + secondsRemaining * 1000;
    setIsRunning(true);
  };

  const handlePause = () => {
    setIsRunning(false);
    targetEndTimeRef.current = null;
  };

  const handleReset = () => {
    setIsRunning(false);
    targetEndTimeRef.current = null;
    setSecondsRemaining(currentDurationSeconds);
  };

  const handleSkip = () => {
    setIsRunning(false);
    targetEndTimeRef.current = null;
    if (mode === 'focus') {
      const isLong = (completedSessionsCount + 1) % settings.sessionsBeforeLongBreak === 0;
      const nextMode = isLong ? 'longBreak' : 'shortBreak';
      setMode(nextMode);
      setSecondsRemaining((isLong ? settings.longBreakMinutes : settings.shortBreakMinutes) * 60);
    } else {
      setMode('focus');
      setSecondsRemaining(settings.focusMinutes * 60);
    }
  };

  const handleSwitchMode = (nextMode: TimerMode) => {
    setIsRunning(false);
    targetEndTimeRef.current = null;
    setMode(nextMode);
    if (nextMode === 'focus') setSecondsRemaining(settings.focusMinutes * 60);
    else if (nextMode === 'shortBreak') setSecondsRemaining(settings.shortBreakMinutes * 60);
    else setSecondsRemaining(settings.longBreakMinutes * 60);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      pushToast('File too large', 'Please choose an image under 8MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      if (typeof event.target?.result === 'string') {
        setDraftBgUrl(event.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const next: Omit<FocusSettingsDoc, 'uid' | 'updatedAt'> = {
      focusMinutes: Number(draftFocus) || 25,
      shortBreakMinutes: Number(draftShort) || 5,
      longBreakMinutes: Number(draftLong) || 15,
      sessionsBeforeLongBreak: Number(draftSessions) || 4,
      autoStartBreaks: draftAutoBreak,
      autoStartFocus: draftAutoFocus,
      backgroundImageUrl: draftBgUrl || DEFAULT_BG_IMAGE,
    };
    try {
      const saved = await saveFocusSettings(currentUser.uid, next);
      setSettings(saved);
      setSettingsOpen(false);
      pushToast('Settings Saved', 'Your timer preferences and background have been updated.', 'success');
      if (!isRunning) {
        if (mode === 'focus') setSecondsRemaining(saved.focusMinutes * 60);
        else if (mode === 'shortBreak') setSecondsRemaining(saved.shortBreakMinutes * 60);
        else setSecondsRemaining(saved.longBreakMinutes * 60);
      }
    } catch {
      pushToast('Save failed', undefined, 'error');
    }
  };

  const handleResetDefaults = () => {
    setDraftFocus(25);
    setDraftShort(5);
    setDraftLong(15);
    setDraftSessions(4);
    setDraftAutoBreak(false);
    setDraftAutoFocus(false);
    setDraftBgUrl(DEFAULT_BG_IMAGE);
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const minutesStr = String(Math.floor(secondsRemaining / 60)).padStart(2, '0');
  const secondsStr = String(secondsRemaining % 60).padStart(2, '0');
  const progressPercent = Math.max(0, Math.min(100, ((currentDurationSeconds - secondsRemaining) / currentDurationSeconds) * 100));

  const bgImageToUse = settings.backgroundImageUrl || DEFAULT_BG_IMAGE;

  return (
    <div
      ref={containerRef}
      className="relative min-h-[85vh] rounded-2xl overflow-hidden flex flex-col justify-between p-6 sm:p-10 transition-all text-white shadow-2xl"
    >
      {/* Background Image with Subtle Translucent Overlay */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <img
          src={bgImageToUse}
          alt="JTJ Focus Background"
          className="w-full h-full object-cover object-center scale-105 filter brightness-95"
        />
        <div className="absolute inset-0 bg-black/40 backdrop-blur-[0.5px]" />
      </div>

      {/* Top Bar Controls */}
      <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-4 pb-6 border-b border-white/20">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-serif tracking-[0.16em] text-[#FFB3B0]">
            <Timer className="w-3.5 h-3.5" />
            <span>JTJ 集中 — 集中力タイマー</span>
          </div>
          <h1 className="font-serif text-2xl font-semibold text-white mt-0.5 drop-shadow-md">JTJ Focus Pomodoro</h1>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-2 bg-black/40 hover:bg-black/60 border border-white/20 rounded-lg text-white/90 cursor-pointer transition-colors"
            title={soundEnabled ? 'Mute sound' : 'Enable sound'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-black/40 hover:bg-black/60 border border-white/20 rounded-lg text-white cursor-pointer transition-colors shadow-sm"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings & Background</span>
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2 bg-black/40 hover:bg-black/60 border border-white/20 rounded-lg text-white/90 cursor-pointer transition-colors"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Mode'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Timer Display Area */}
      <div className="relative z-10 my-auto py-8 flex flex-col items-center justify-center text-center">
        {/* Mode Selector Tabs */}
        <div className="inline-flex p-1.5 bg-black/40 backdrop-blur-md border border-white/20 rounded-xl mb-8 shadow-lg">
          <button
            type="button"
            onClick={() => handleSwitchMode('focus')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'focus' ? 'bg-[#24344D] text-white shadow-md' : 'text-white/70 hover:text-white'
            }`}
          >
            Focus ({settings.focusMinutes}m)
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('shortBreak')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'shortBreak' ? 'bg-[#7A8972] text-white shadow-md' : 'text-white/70 hover:text-white'
            }`}
          >
            Short Break ({settings.shortBreakMinutes}m)
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('longBreak')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'longBreak' ? 'bg-[#C83D35] text-white shadow-md' : 'text-white/70 hover:text-white'
            }`}
          >
            Long Break ({settings.longBreakMinutes}m)
          </button>
        </div>

        {/* Circular / Large Digital Countdown Clock */}
        <div className="relative flex items-center justify-center">
          <div className="w-64 h-64 sm:w-80 sm:h-80 rounded-full border-4 border-white/30 bg-black/40 backdrop-blur-md flex flex-col items-center justify-center shadow-2xl">
            <div className="font-mono text-6xl sm:text-7xl font-bold tracking-tight text-white drop-shadow-md">
              {minutesStr}:{secondsStr}
            </div>
            <div className="mt-2 text-xs font-serif uppercase tracking-[0.2em] text-white/80">
              {mode === 'focus' ? 'Focus Session' : mode === 'shortBreak' ? 'Short Rest' : 'Long Rest'}
            </div>
            <div className="mt-1 text-[11px] font-mono text-[#A8C39E]">
              Cycle {(completedSessionsCount % settings.sessionsBeforeLongBreak) + 1} of {settings.sessionsBeforeLongBreak}
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="w-full max-w-md mt-8 bg-white/20 h-2 rounded-full overflow-hidden shadow-inner">
          <div
            className={`h-full transition-all duration-300 ${
              mode === 'focus' ? 'bg-[#4A90E2]' : mode === 'shortBreak' ? 'bg-[#7A8972]' : 'bg-[#C83D35]'
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Control Action Buttons */}
        <div className="flex items-center gap-3 mt-8">
          {isRunning ? (
            <button
              type="button"
              onClick={handlePause}
              className="inline-flex items-center gap-2 px-8 py-3.5 bg-[#24344D] text-white rounded-xl font-semibold text-sm shadow-xl hover:bg-[#1b273b] cursor-pointer border border-white/20"
            >
              <Pause className="w-4 h-4" />
              <span>Pause</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStart}
              className="inline-flex items-center gap-2 px-8 py-3.5 bg-[#C83D35] text-white rounded-xl font-semibold text-sm shadow-xl hover:bg-[#b0342d] cursor-pointer border border-white/20"
            >
              <Play className="w-4 h-4" />
              <span>Start Focus</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            className="p-3 bg-black/40 hover:bg-black/60 border border-white/20 rounded-xl text-white/90 cursor-pointer shadow-md transition-colors"
            title="Reset timer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleSkip}
            className="p-3 bg-black/40 hover:bg-black/60 border border-white/20 rounded-xl text-white/90 cursor-pointer shadow-md transition-colors"
            title="Skip to next phase"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom Study Intention Panel */}
      <div className="relative z-10 pt-6 border-t border-white/20 grid grid-cols-1 md:grid-cols-12 gap-4 items-center bg-black/30 backdrop-blur-xs p-4 rounded-xl">
        <div className="md:col-span-4">
          <label className="block text-xs font-semibold text-white/90 mb-1">Subject / Skill</label>
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value as StudyTopic)}
            className="w-full px-3 py-2 text-xs bg-black/60 border border-white/30 rounded-lg text-white"
          >
            {SUBJECT_OPTIONS.map((top) => (
              <option key={top} value={top} className="bg-[#24344D] text-white">{top}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-8">
          <label className="block text-xs font-semibold text-white/90 mb-1">Study Intention & Notes</label>
          <input
            type="text"
            maxLength={140}
            value={intention}
            onChange={(e) => setIntention(e.target.value)}
            placeholder="e.g. Practicing Minna no Nihongo Lesson 1 sentence patterns"
            className="w-full px-3 py-2 text-xs bg-black/60 border border-white/30 rounded-lg text-white placeholder:text-white/40"
          />
        </div>
      </div>

      {/* Settings & Background Modal */}
      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="JTJ Focus Settings & Background"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveSettings} className="space-y-5 text-[#24344D]">
          {/* Background Customisation Section */}
          <div className="space-y-2 pb-4 border-b border-[#E2DACB]">
            <label className="block text-xs font-semibold text-[#24344D]">Pomodoro Background Image</label>
            <div className="flex items-center gap-3">
              <div className="w-20 h-14 rounded-lg overflow-hidden border border-[#E2DACB] shrink-0 bg-[#F7F3EA]">
                <img src={draftBgUrl} alt="Preview" className="w-full h-full object-cover" />
              </div>
              <div className="flex-1 space-y-1.5">
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#24344D] bg-[#F7F3EA] border border-[#E2DACB] rounded-lg cursor-pointer hover:bg-[#EFE9DC]">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload from Device</span>
                    <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                  </label>
                  <button
                    type="button"
                    onClick={() => setDraftBgUrl(DEFAULT_BG_IMAGE)}
                    className="px-3 py-1.5 text-xs font-medium text-[#5C5B56] hover:text-[#C83D35] cursor-pointer"
                  >
                    Reset to Default Mount Fuji
                  </button>
                </div>
                <input
                  type="url"
                  value={draftBgUrl}
                  onChange={(e) => setDraftBgUrl(e.target.value)}
                  placeholder="Or paste image URL…"
                  className="w-full px-2.5 py-1 text-[11px] bg-white border border-[#E2DACB] rounded-md font-mono"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Focus Duration (min)</label>
              <input
                type="number"
                min={5}
                max={120}
                value={draftFocus}
                onChange={(e) => setDraftFocus(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Short Break (min)</label>
              <input
                type="number"
                min={1}
                max={30}
                value={draftShort}
                onChange={(e) => setDraftShort(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Long Break (min)</label>
              <input
                type="number"
                min={5}
                max={60}
                value={draftLong}
                onChange={(e) => setDraftLong(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Long Break Interval</label>
              <input
                type="number"
                min={2}
                max={8}
                value={draftSessions}
                onChange={(e) => setDraftSessions(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
              />
              <span className="text-[10px] text-[#828078]">Sessions before long break</span>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#E2DACB]">
            <label className="flex items-center gap-2 text-xs text-[#24344D] cursor-pointer">
              <input
                type="checkbox"
                checked={draftAutoBreak}
                onChange={(e) => setDraftAutoBreak(e.target.checked)}
                className="accent-[#C83D35]"
              />
              <span>Auto-start breaks</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-[#24344D] cursor-pointer">
              <input
                type="checkbox"
                checked={draftAutoFocus}
                onChange={(e) => setDraftAutoFocus(e.target.checked)}
                className="accent-[#C83D35]"
              />
              <span>Auto-start next focus session</span>
            </label>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-[#E2DACB]">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="text-xs font-medium text-[#C83D35] hover:underline cursor-pointer"
            >
              Reset to Default (25/5/15/4)
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-[#24344D] border border-[#E2DACB] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-lg cursor-pointer"
              >
                Save Preferences
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
