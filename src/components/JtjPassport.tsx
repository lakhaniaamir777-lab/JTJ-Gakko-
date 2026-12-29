import { AchievementItem, EventItem, JapaneseProgressDoc, StudyLogEntry, UserProfile } from '../types';
import { formatDateShort } from '../lib/format';
import { JapaneseStamp } from '../lib/achievementStamps';
import { Avatar } from './Avatar';
import { HankoStamp, SakuraBlossom } from './JapaneseMotifs';
import { JapaneseStampBadge } from './JapaneseStampBadge';

interface JtjPassportProps {
  user: UserProfile;
  progress: JapaneseProgressDoc;
  studyLogs: StudyLogEntry[];
  stamps: JapaneseStamp[];
  myEvents: EventItem[];
  officialAchievements: AchievementItem[];
}

/** Digital Japan-inspired travel journal Passport showing strictly verified member records */
export function JtjPassport({
  user,
  progress,
  studyLogs,
  stamps,
  myEvents,
  officialAchievements,
}: JtjPassportProps) {
  const earnedStamps = stamps.filter((s) => s.earned);
  const myOfficial = officialAchievements.filter(
    (a) => a.recipientUid && a.recipientUid === user.uid,
  );
  const totalStudyMinutes = studyLogs.reduce((acc, l) => acc + l.duration, 0);

  return (
    <section className="rounded-2xl overflow-hidden border-2 border-[#24344D]/25 bg-[#F7F3EA] shadow-sm">
      {/* Indigo passport cover band */}
      <div className="seigaiha-indigo px-6 py-5 sm:px-8 flex items-center justify-between gap-4 text-[#F7F3EA]">
        <div>
          <div className="text-[10.5px] font-serif tracking-[0.26em] text-[#E9B9C2]">
            日本への旅 · 会員旅券
          </div>
          <h2 className="mt-1 font-serif text-xl sm:text-2xl font-semibold tracking-wide">
            JTJ Passport
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <SakuraBlossom size={22} className="opacity-90" />
          <div className="text-right hidden sm:block">
            <div className="text-[10px] uppercase tracking-[0.14em] text-[#E2DACB]/75">
              Passport No.
            </div>
            <div className="font-mono text-xs tracking-wider">
              JTJ-{user.uid.slice(0, 8).toUpperCase()}
            </div>
          </div>
        </div>
      </div>

      {/* Inner passport spread */}
      <div className="p-4 sm:p-8 grid lg:grid-cols-12 gap-5 sm:gap-6">
        {/* Left Identity Page */}
        <div className="lg:col-span-5 rounded-xl bg-white border border-[#E2DACB] p-5 space-y-5 flex flex-col justify-between">
          <div className="flex items-center gap-4">
            <Avatar
              name={user.name}
              photoUrl={user.profilePicture}
              size="xl"
              highlight={user.isScholar}
            />
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#828078]">
                Holder Name
              </div>
              <div className="font-serif text-lg font-semibold text-[#24344D] truncate">
                {user.name}
              </div>
              <div className="text-xs font-medium text-[#C83D35] mt-0.5 truncate">
                {user.isScholar
                  ? user.scholarDesignation || 'MEXT Scholar'
                  : user.mextTrack}
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3 text-xs pt-4 border-t border-[#ECE5D8]">
            <div>
              <dt className="text-[10.5px] text-[#828078]">Member Since</dt>
              <dd className="font-mono font-medium text-[#24344D] mt-0.5">
                {formatDateShort(user.joinedAt)}
              </dd>
            </div>
            <div>
              <dt className="text-[10.5px] text-[#828078]">Country</dt>
              <dd className="font-medium text-[#24344D] mt-0.5">
                {user.country || 'Not set'}
              </dd>
            </div>
            <div>
              <dt className="text-[10.5px] text-[#828078]">Japanese Level</dt>
              <dd className="font-medium text-[#24344D] mt-0.5">
                {progress.currentJLPTLevel} → {progress.targetJLPTLevel}
              </dd>
            </div>
            <div>
              <dt className="text-[10.5px] text-[#828078]">Verified Stamps</dt>
              <dd className="font-mono font-semibold text-[#C83D35] mt-0.5">
                {earnedStamps.length} / {stamps.length}
              </dd>
            </div>
          </dl>

          <div className="rounded-lg bg-[#FAF7F2] border border-[#ECE5D8] p-3.5 text-[11px] text-[#5C5B56] grid grid-cols-3 gap-2 text-center">
            <div>
              <div className="font-mono text-sm font-bold text-[#24344D] tabular-nums">
                {studyLogs.length}
              </div>
              <div className="text-[10px] text-[#828078]">Logs</div>
            </div>
            <div>
              <div className="font-mono text-sm font-bold text-[#7A8972] tabular-nums">
                {Math.round(totalStudyMinutes / 60 * 10) / 10}h
              </div>
              <div className="text-[10px] text-[#828078]">Study</div>
            </div>
            <div>
              <div className="font-mono text-sm font-bold text-[#C83D35] tabular-nums">
                {myEvents.length}
              </div>
              <div className="text-[10px] text-[#828078]">Events</div>
            </div>
          </div>

          <p className="text-[10.5px] text-[#828078] leading-snug">
            Official community stamps are issued solely by administrators and verified Firestore
            activity.
          </p>
        </div>

        {/* Right Stamps & Participation Page */}
        <div className="lg:col-span-7 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs font-serif font-semibold text-[#24344D]">
                Collected Stamps · 押印記録
              </div>
              <span className="text-[11px] font-mono text-[#7A8972]">
                {earnedStamps.length} earned
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
              {stamps.map((stamp) => (
                <JapaneseStampBadge key={stamp.id} stamp={stamp} />
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#E2DACB]">
            <div>
              <div className="text-xs font-serif font-semibold text-[#24344D] mb-2">
                Community Milestones
              </div>
              {myOfficial.length === 0 ? (
                <p className="text-[11.5px] text-[#5C5B56] bg-white border border-[#E2DACB] rounded-lg p-3.5">
                  Verified honors awarded by JTJ administrators will be stamped here.
                </p>
              ) : (
                <div className="space-y-2">
                  {myOfficial.map((ach) => (
                    <div
                      key={ach.id}
                      className="bg-white border border-[#E2DACB] rounded-lg p-3 flex items-start gap-2.5"
                    >
                      <HankoStamp char="祝" size="sm" />
                      <div className="min-w-0">
                        <div className="font-serif text-xs font-semibold text-[#24344D] truncate">
                          {ach.title}
                        </div>
                        <div className="text-[10.5px] text-[#828078]">
                          {ach.type} · {ach.year}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="text-xs font-serif font-semibold text-[#24344D] mb-2">
                Event Entry Stamps
              </div>
              {myEvents.length === 0 ? (
                <p className="text-[11.5px] text-[#5C5B56] bg-white border border-[#E2DACB] rounded-lg p-3.5">
                  Join a JTJ event to collect your first participation stamp.
                </p>
              ) : (
                <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                  {myEvents.slice(0, 5).map((ev) => (
                    <div
                      key={ev.id}
                      className="bg-white border border-[#E2DACB] rounded-lg p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-serif text-xs font-semibold text-[#24344D] truncate">
                          {ev.title}
                        </div>
                        <div className="text-[10.5px] font-mono text-[#828078]">
                          {formatDateShort(ev.dateTime)}
                        </div>
                      </div>
                      <HankoStamp char="参" size="sm" className="text-[#24344D] border-[#24344D]" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
