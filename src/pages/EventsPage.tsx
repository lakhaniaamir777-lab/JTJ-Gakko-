import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Plus,
  Trash2,
  Trophy,
  Users,
  Video,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { AchievementType, EventCategory, EventItem, RegistrationItem } from '../types';
import { canManageEvents } from '../lib/permissions';
import { formatEventDateTime, formatMonthDay, isFutureDate } from '../lib/format';
import {
  EVENT_PANEL_IMAGE,
  EVENT_QUIZ_IMAGE,
  EVENT_SHIRITORI_IMAGE,
  HERO_KYOTO_WASHI_IMAGE,
  LIBRARY_ARCHIVE_IMAGE,
} from '../lib/mediaAssets';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { EventCountdown } from '../components/EventCountdown';
import { HankoStamp } from '../components/JapaneseMotifs';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { triggerBlobDownload } from '../lib/fileStore';

const EVENT_CATEGORIES: EventCategory[] = [
  'JTJ Meet',
  'Japan Quiz Night',
  'Shiritori',
  'Nihon no Giron',
  'Competition',
  'MEXT Guidance',
  'Scholar Interaction',
];

const BANNER_OPTIONS = [
  { label: 'Tea Table & Lantern (Quiz Night)', url: EVENT_QUIZ_IMAGE },
  { label: 'Washi Notebook & Sakura (Shiritori)', url: EVENT_SHIRITORI_IMAGE },
  { label: 'Kyoto Shoji Courtyard (Nihon no Giron)', url: HERO_KYOTO_WASHI_IMAGE },
  { label: 'Reading Room (MEXT Guidance)', url: LIBRARY_ARCHIVE_IMAGE },
  { label: 'University Hall (Scholar Talk)', url: EVENT_PANEL_IMAGE },
];

export function EventsPage() {
  const {
    currentUser,
    events,
    achievements,
    myRegisteredEventIds,
    addEvent,
    updateEventRecording,
    deleteEvent,
    toggleEventRegistration,
    loadEventRegistrations,
    updateAttendance,
    pushToast,
  } = useHub();
  const canManage = currentUser ? canManageEvents(currentUser.role) : false;

  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [attendanceEvent, setAttendanceEvent] = useState<EventItem | null>(null);
  const [attendanceRegs, setAttendanceRegs] = useState<RegistrationItem[]>([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);

  const [title, setTitle] = useState('');
  const [jpLabel, setJpLabel] = useState('');
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<EventCategory>('JTJ Meet');
  const [dateTime, setDateTime] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400000);
    d.setMinutes(0, 0, 0);
    return d.toISOString().slice(0, 16);
  });
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [meetLink, setMeetLink] = useState('');
  const [capacity, setCapacity] = useState(30);
  const [hostName, setHostName] = useState(currentUser?.name ?? '');
  const [bannerUrl, setBannerUrl] = useState(EVENT_QUIZ_IMAGE);
  const [recordingInput, setRecordingInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filteredEvents = useMemo(() => {
    return events
      .filter((ev) => (tab === 'upcoming' ? isFutureDate(ev.dateTime) : !isFutureDate(ev.dateTime)))
      .filter((ev) => (catFilter === 'ALL' ? true : ev.category === catFilter))
      .sort((a, b) =>
        tab === 'upcoming'
          ? new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime()
          : new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime(),
      );
  }, [events, tab, catFilter]);

  /** Strictly real competition winners published by administrators */
  const competitionWinners = useMemo(
    () => achievements.filter((a) => a.type === AchievementType.COMPETITION).slice(0, 3),
    [achievements],
  );

  const handleOpenAttendance = async (ev: EventItem) => {
    setAttendanceEvent(ev);
    setAttendanceLoading(true);
    const list = await loadEventRegistrations(ev.id);
    setAttendanceRegs(list);
    setAttendanceLoading(false);
  };

  const handleToggleAttendance = async (reg: RegistrationItem) => {
    const next = !reg.attended;
    const ok = await updateAttendance(reg.eventId, reg.userId, next);
    if (ok) {
      setAttendanceRegs((prev) =>
        prev.map((r) => (r.userId === reg.userId ? { ...r, attended: next } : r)),
      );
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) return;
    setSubmitting(true);
    const ok = await addEvent({
      title: title.trim(),
      jpLabel: jpLabel.trim(),
      summary: summary.trim(),
      description: description.trim() || summary.trim(),
      category,
      dateTime: new Date(dateTime).toISOString(),
      durationMinutes: Number(durationMinutes) || 60,
      meetLink: meetLink.trim(),
      capacity: Math.max(1, Number(capacity) || 30),
      hostName: hostName.trim() || currentUser?.name || 'JTJ Organizer',
      bannerUrl,
      recordingUrl: recordingInput.trim(),
    });
    setSubmitting(false);
    if (ok) {
      setTitle('');
      setJpLabel('');
      setSummary('');
      setDescription('');
      setMeetLink('');
      setRecordingInput('');
      setCreateOpen(false);
    }
  };

  const exportAttendanceCsv = (ev: EventItem) => {
    const header = 'Name,Member UID,Registered At,Attended\n';
    const rows = attendanceRegs
      .map(
        (r) =>
          `"${r.userName.replace(/"/g, '""')}","${r.userId}","${r.registeredAt}","${r.attended ? 'Yes' : 'No'}"`,
      )
      .join('\n');
    triggerBlobDownload(
      new Blob([header + rows], { type: 'text/csv;charset=utf-8;' }),
      `${ev.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-attendance.csv`,
    );
    pushToast('CSV exported', `${attendanceRegs.length} attendees exported.`, 'success');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2DACB]">
        <div>
          <div className="text-xs font-serif tracking-[0.2em] text-[#C83D35]">
            イベント — Gatherings
          </div>
          <h1 className="mt-1.5 font-serif text-3xl font-semibold text-[#24344D]">
            Community Events
          </h1>
          <p className="mt-1.5 text-sm text-[#5C5B56] max-w-2xl">
            Quiz nights, Shiritori circles, Nihon no Giron roundtables, MEXT guidance sessions, and
            conversations with current scholars in Japan.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-[#EFE9DC] border border-[#E2DACB] rounded-lg">
            <button
              type="button"
              onClick={() => setTab('upcoming')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                tab === 'upcoming' ? 'bg-white text-[#24344D] shadow-xs' : 'text-[#5C5B56]'
              }`}
            >
              Upcoming
            </button>
            <button
              type="button"
              onClick={() => setTab('past')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                tab === 'past' ? 'bg-white text-[#24344D] shadow-xs' : 'text-[#5C5B56]'
              }`}
            >
              Recordings
            </button>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] hover:bg-[#1B283C] rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>New Event</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
        <button
          type="button"
          onClick={() => setCatFilter('ALL')}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
            catFilter === 'ALL'
              ? 'bg-[#24344D] text-[#F7F3EA] border-[#24344D]'
              : 'bg-white text-[#5C5B56] border-[#E2DACB] hover:text-[#24344D]'
          }`}
        >
          All gatherings
        </button>
        {EVENT_CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCatFilter(c)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer transition-colors whitespace-nowrap ${
              catFilter === c
                ? 'bg-[#24344D] text-[#F7F3EA] border-[#24344D]'
                : 'bg-white text-[#5C5B56] border-[#E2DACB] hover:text-[#24344D]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {competitionWinners.length > 0 && (
        <section className="rounded-xl border border-[#E9B9C2]/75 bg-[#FBF0F2]/55 p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#C83D35]">
            <Trophy className="w-4 h-4" />
            <span className="font-serif tracking-[0.08em]">
              優勝者発表 — Recent Competition Winners
            </span>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {competitionWinners.map((win) => (
              <div
                key={win.id}
                className="bg-white border border-[#E2DACB] rounded-lg p-3.5 flex items-center gap-3"
              >
                <HankoStamp char="勝" size="sm" />
                <div className="min-w-0">
                  <div className="font-serif text-sm font-semibold text-[#24344D] truncate">
                    {win.recipientName}
                  </div>
                  <div className="text-[11px] text-[#5C5B56] truncate">
                    {win.title} · <span className="font-mono">{win.year}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {filteredEvents.length === 0 ? (
        <EmptyState
          icon={<Calendar className="w-5 h-5" />}
          title={
            events.length === 0
              ? 'Upcoming events will appear here.'
              : 'No events match this view.'
          }
          description={
            events.length === 0
              ? canManage
                ? 'Schedule the first community gathering using New Event.'
                : 'When organizers publish new sessions, you will be able to reserve your seat here.'
              : 'Try switching between Upcoming and Recordings, or clear the event category filter.'
          }
          actionLabel={events.length > 0 ? 'View all events' : undefined}
          onAction={
            events.length > 0
              ? () => {
                  setCatFilter('ALL');
                  setTab('upcoming');
                }
              : undefined
          }
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {filteredEvents.map((ev) => {
            const isRegistered = myRegisteredEventIds.includes(ev.id);
            const isFull = ev.registrationCount >= ev.capacity;
            const fillPct = Math.min(
              100,
              Math.round((ev.registrationCount / Math.max(1, ev.capacity)) * 100),
            );
            const { month, day } = formatMonthDay(ev.dateTime);
            const upcoming = isFutureDate(ev.dateTime);

            return (
              <article key={ev.id} className="paper-card rounded-xl overflow-hidden flex flex-col">
                <div className="relative aspect-[16/9] bg-[#EFE9DC] overflow-hidden">
                  <ImageWithFallback
                    src={ev.bannerUrl}
                    alt={ev.title}
                    loading="lazy"
                    className="w-full h-full object-cover"
                    fallbackLabel={ev.category}
                  />
                  <div className="absolute top-3 left-3 bg-[#F7F3EA]/95 border border-[#E2DACB] rounded-md px-2.5 py-1.5 text-center min-w-[46px]">
                    <div className="text-[10px] font-semibold uppercase text-[#C83D35] leading-none">
                      {month}
                    </div>
                    <div className="font-serif text-sm font-bold text-[#24344D] tabular-nums leading-tight mt-0.5">
                      {day}
                    </div>
                  </div>
                  {isRegistered && upcoming && (
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#7A8972] text-white text-[11px] font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Registered</span>
                    </span>
                  )}
                </div>

                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-[#C83D35]">{ev.category}</span>
                    {upcoming ? (
                      <EventCountdown dateTime={ev.dateTime} compact />
                    ) : ev.jpLabel ? (
                      <span className="font-serif text-[#828078]">{ev.jpLabel}</span>
                    ) : null}
                  </div>
                  <h2 className="mt-1.5 font-serif text-lg font-semibold text-[#24344D] leading-snug">
                    <button
                      type="button"
                      onClick={() => setSelectedEvent(ev)}
                      className="text-left hover:text-[#C83D35] transition-colors cursor-pointer"
                    >
                      {ev.title}
                    </button>
                  </h2>
                  <p className="mt-2 text-xs text-[#5C5B56] leading-relaxed line-clamp-2">
                    {ev.summary}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C5B56]">
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-[#7A8972]" />
                      {formatEventDateTime(ev.dateTime)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <Users className="w-3.5 h-3.5 text-[#7A8972]" />
                      {ev.registrationCount}/{ev.capacity}
                    </span>
                  </div>

                  <div className="mt-3 h-1.5 w-full bg-[#EFE9DC] rounded-full overflow-hidden">
                    <div
                      className={`h-full progress-fill ${isFull ? 'bg-[#C83D35]' : 'bg-[#7A8972]'}`}
                      style={{ width: `${fillPct}%` }}
                    />
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#ECE5D8] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {upcoming ? (
                        <button
                          type="button"
                          onClick={() => void toggleEventRegistration(ev.id)}
                          disabled={!isRegistered && isFull}
                          className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                            isRegistered
                              ? 'bg-[#F7F3EA] text-[#24344D] border border-[#E2DACB] hover:bg-[#EFE9DC]'
                              : 'bg-[#24344D] text-[#F7F3EA] hover:bg-[#1B283C]'
                          }`}
                        >
                          {isRegistered ? 'Registered · Cancel' : isFull ? 'Full' : 'Join Event'}
                        </button>
                      ) : ev.recordingUrl ? (
                        <a
                          href={ev.recordingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] hover:bg-[#1B283C] rounded-lg whitespace-nowrap"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>Watch Recording</span>
                        </a>
                      ) : (
                        <span className="text-xs text-[#828078]">Gathering ended</span>
                      )}

                      {upcoming && isRegistered && ev.meetLink && (
                        <a
                          href={ev.meetLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#C83D35] bg-[#F9EBEA] border border-[#E9B9C2]/70 rounded-lg whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Meet Link</span>
                        </a>
                      )}
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleOpenAttendance(ev)}
                          className="px-2.5 py-1.5 text-xs font-medium text-[#5C5B56] hover:text-[#24344D] cursor-pointer"
                        >
                          Attendance
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ev)}
                          className="p-1.5 text-[#828078] hover:text-[#C83D35] cursor-pointer"
                          aria-label={`Delete ${ev.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.title ?? ''}
        subtitle={
          selectedEvent
            ? `${selectedEvent.category} · ${formatEventDateTime(selectedEvent.dateTime)} · ${selectedEvent.durationMinutes} min`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {selectedEvent && (
          <div className="space-y-4">
            <div className="aspect-[16/9] rounded-lg overflow-hidden bg-[#EFE9DC]">
              <ImageWithFallback
                src={selectedEvent.bannerUrl}
                alt={selectedEvent.title}
                className="w-full h-full object-cover"
              />
            </div>
            <p className="text-sm text-[#5C5B56] leading-relaxed">{selectedEvent.description}</p>
            <div className="pt-3 border-t border-[#ECE5D8] grid grid-cols-2 gap-4 text-xs">
              <div>
                <div className="text-[#828078]">Hosted by</div>
                <div className="font-semibold text-[#24344D] mt-0.5">{selectedEvent.hostName}</div>
              </div>
              <div>
                <div className="text-[#828078]">Attendance</div>
                <div className="font-mono tabular-nums font-semibold text-[#24344D] mt-0.5">
                  {selectedEvent.registrationCount} / {selectedEvent.capacity} joined
                </div>
              </div>
            </div>
            {canManage && !isFutureDate(selectedEvent.dateTime) && (
              <div className="pt-3 border-t border-[#ECE5D8]">
                <label className="block text-xs font-semibold text-[#24344D] mb-1">
                  Recording URL
                </label>
                <input
                  type="url"
                  defaultValue={selectedEvent.recordingUrl}
                  placeholder="https://drive.google.com/..."
                  onBlur={(e) => void updateEventRecording(selectedEvent.id, e.target.value.trim())}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
                />
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(attendanceEvent)}
        onClose={() => setAttendanceEvent(null)}
        title={`Attendance — ${attendanceEvent?.title ?? ''}`}
        subtitle={`${attendanceRegs.filter((r) => r.attended).length} of ${attendanceRegs.length} present`}
      >
        {attendanceEvent && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => exportAttendanceCsv(attendanceEvent)}
                disabled={attendanceRegs.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#24344D] bg-[#F7F3EA] border border-[#E2DACB] rounded-lg cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
            {attendanceLoading ? (
              <p className="text-xs text-[#5C5B56] py-6 text-center">Loading registrations…</p>
            ) : attendanceRegs.length === 0 ? (
              <p className="text-xs text-[#5C5B56] py-6 text-center">No registrations yet.</p>
            ) : (
              <div className="border border-[#E2DACB] rounded-lg divide-y divide-[#ECE5D8]">
                {attendanceRegs.map((r) => (
                  <div key={r.userId} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#24344D] truncate">{r.userName}</div>
                      <div className="text-[10.5px] font-mono text-[#828078] truncate">
                        UID: {r.userId.slice(0, 12)}…
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleAttendance(r)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                        r.attended
                          ? 'bg-[#7A8972] text-white'
                          : 'bg-[#F7F3EA] text-[#5C5B56] border border-[#E2DACB]'
                      }`}
                    >
                      {r.attended && <Check className="w-3.5 h-3.5" />}
                      <span>{r.attended ? 'Present' : 'Mark present'}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Schedule community gathering">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Event name</label>
              <input
                type="text"
                required
                maxLength={180}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Japanese label</label>
              <input
                type="text"
                maxLength={80}
                value={jpLabel}
                onChange={(e) => setJpLabel(e.target.value)}
                placeholder="しりとり会"
                className="w-full px-3 py-2 text-sm font-serif bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as EventCategory)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E2DACB] rounded-lg"
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Banner art</label>
              <select
                value={bannerUrl}
                onChange={(e) => setBannerUrl(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E2DACB] rounded-lg"
              >
                {BANNER_OPTIONS.map((b) => (
                  <option key={b.url} value={b.url}>{b.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#24344D] mb-1">Short summary</label>
            <input
              type="text"
              required
              maxLength={400}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#E2DACB] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#24344D] mb-1">Description</label>
            <textarea
              rows={3}
              maxLength={2500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#E2DACB] rounded-lg resize-none"
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Date & time</label>
              <input
                type="datetime-local"
                required
                value={dateTime}
                onChange={(e) => setDateTime(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Minutes</label>
              <input
                type="number"
                min={5}
                max={1440}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Capacity</label>
              <input
                type="number"
                min={1}
                max={1000}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Meeting link</label>
              <input
                type="url"
                value={meetLink}
                onChange={(e) => setMeetLink(e.target.value)}
                placeholder="https://meet.google.com/..."
                className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Host</label>
              <input
                type="text"
                required
                maxLength={120}
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#24344D] border border-[#E2DACB] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-lg cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Publishing…' : 'Publish Event'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) void deleteEvent(deleteTarget.id);
        }}
        title="Remove event"
        description={`Delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
