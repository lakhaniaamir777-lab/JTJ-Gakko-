import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search, Users } from 'lucide-react';
import { useHub } from '../context/HubContext';
import { AchievementType, DirectoryCard } from '../types';
import { ROLE_LABELS } from '../lib/permissions';
import { formatDateShort } from '../lib/format';
import { Avatar } from '../components/Avatar';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { HankoStamp } from '../components/JapaneseMotifs';

type CommunityTab = 'members' | 'scholars' | 'achievements' | 'updates';

export function CommunityPage() {
  const { directory, achievements, announcements } = useHub();
  const [tab, setTab] = useState<CommunityTab>('members');
  const [query, setQuery] = useState('');
  const [selectedMember, setSelectedMember] = useState<DirectoryCard | null>(null);

  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return directory
      .filter((u) => (tab === 'scholars' ? u.isScholar : true))
      .filter((u) => {
        if (!q) return true;
        return (
          u.name.toLowerCase().includes(q) ||
          u.country.toLowerCase().includes(q) ||
          u.university.toLowerCase().includes(q) ||
          u.mextTrack.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(b.isScholar) - Number(a.isScholar) || a.name.localeCompare(b.name));
  }, [directory, tab, query]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2DACB]">
        <div>
          <div className="text-xs font-serif tracking-[0.2em] text-[#C83D35]">
            コミュニティ — People & Updates
          </div>
          <h1 className="mt-1.5 font-serif text-3xl font-semibold text-[#24344D]">Community</h1>
          <p className="mt-1.5 text-sm text-[#5C5B56] max-w-2xl">
            Approved JTJ members appear here without exposing private email addresses or private
            study logs.
          </p>
        </div>

        <Link
          to="/about"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#24344D] bg-white hover:bg-[#FAF7F2] border border-[#E2DACB] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <span>About JTJ</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#C83D35]" />
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex gap-1 p-1 bg-[#EFE9DC] border border-[#E2DACB] rounded-lg w-full sm:w-fit overflow-x-auto no-scrollbar flex-nowrap">
          {(
            [
              ['members', 'Members'],
              ['scholars', 'Scholar Recognition'],
              ['achievements', 'Achievements'],
              ['updates', 'Latest Updates'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                tab === id ? 'bg-white text-[#24344D] shadow-xs' : 'text-[#5C5B56] hover:text-[#24344D]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {(tab === 'members' || tab === 'scholars') && (
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#828078] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search members…"
              className="w-full pl-9 pr-3.5 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg focus:outline-none focus:border-[#24344D]"
            />
          </div>
        )}
      </div>

      {(tab === 'members' || tab === 'scholars') && (
        filteredMembers.length === 0 ? (
          <EmptyState
            icon={<Users className="w-5 h-5" />}
            title={
              directory.length === 0
                ? 'No members have joined yet.'
                : tab === 'scholars'
                  ? 'No scholars designated yet.'
                  : 'No matching members found.'
            }
            description={
              directory.length === 0
                ? 'Approved community profiles will appear here once members complete onboarding.'
                : 'Try adjusting your search query.'
            }
          />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredMembers.map((member) => (
              <article
                key={member.uid}
                onClick={() => setSelectedMember(member)}
                className="paper-card rounded-xl p-6 hover:border-[#24344D]/35 transition-colors cursor-pointer flex flex-col"
              >
                <div className="flex items-start gap-3.5">
                  <Avatar
                    name={member.name}
                    photoUrl={member.profilePicture}
                    size="lg"
                    highlight={member.isScholar}
                  />
                  <div className="min-w-0">
                    <h2 className="font-serif text-[16px] font-semibold text-[#24344D] truncate">
                      {member.name}
                    </h2>
                    <p className="text-xs font-medium mt-0.5 truncate">
                      {member.isScholar ? (
                        <span className="text-[#C83D35]">
                          {member.scholarDesignation || 'MEXT Scholar'}
                        </span>
                      ) : (
                        <span className="text-[#7A8972]">{ROLE_LABELS[member.role]}</span>
                      )}
                    </p>
                    <p className="text-[11px] text-[#828078] mt-0.5 truncate">
                      {member.country || 'International'} · {member.japaneseLevel}
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-xs text-[#5C5B56] leading-relaxed line-clamp-3 flex-1">
                  {member.bio || 'Preparing for the journey to Japan.'}
                </p>
                <div className="mt-4 pt-3.5 border-t border-[#ECE5D8] text-[11px] text-[#828078] truncate">
                  {member.mextTrack}
                  {member.university ? ` · ${member.university}` : ''}
                </div>
              </article>
            ))}
          </div>
        )
      )}

      {tab === 'achievements' && (
        achievements.length === 0 ? (
          <EmptyState
            title="No community achievements recorded yet."
            description="Official selections, competition winners, and honors published by admins will appear here."
          />
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            {achievements.map((ach) => (
              <article key={ach.id} className="paper-card rounded-xl p-6 flex items-start gap-4">
                <HankoStamp
                  char={ach.type === AchievementType.MEXT_SELECTION ? '祝' : '認'}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[#828078]">
                    <span
                      className={
                        ach.type === AchievementType.MEXT_SELECTION ? 'text-[#C83D35] font-semibold' : ''
                      }
                    >
                      {ach.type}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums">{ach.year}</span>
                  </div>
                  <h2 className="mt-1 font-serif text-base font-semibold text-[#24344D]">
                    {ach.title}
                  </h2>
                  <p className="mt-1 text-xs font-medium text-[#292A28]">
                    {ach.recipientName}
                    {ach.institution ? ` · ${ach.institution}` : ''}
                  </p>
                  <p className="mt-2 text-xs text-[#5C5B56] leading-relaxed">{ach.description}</p>
                </div>
              </article>
            ))}
          </div>
        )
      )}

      {tab === 'updates' && (
        announcements.length === 0 ? (
          <EmptyState
            title="No announcements yet."
            description="Official updates from JTJ administrators will appear here."
          />
        ) : (
          <div className="max-w-3xl space-y-4">
            {announcements.map((ann) => (
              <article key={ann.id} className="paper-card rounded-xl p-6">
                <div className="text-xs text-[#828078]">
                  {ann.isPriority && (
                    <>
                      <span className="text-[#C83D35] font-semibold">Priority notice</span>
                      <span aria-hidden="true"> · </span>
                    </>
                  )}
                  <span className="text-[#7A8972]">{ann.category}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{formatDateShort(ann.publishedAt)}</span>
                </div>
                <h2 className="mt-2 font-serif text-lg font-semibold text-[#24344D]">
                  {ann.title}
                </h2>
                <p className="mt-2.5 text-sm text-[#5C5B56] leading-relaxed whitespace-pre-line">
                  {ann.body}
                </p>
                <div className="mt-4 pt-3 border-t border-[#ECE5D8] text-xs text-[#828078]">
                  Written by <span className="font-medium text-[#24344D]">{ann.authorName}</span>
                </div>
              </article>
            ))}
          </div>
        )
      )}

      <Modal
        open={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        title={selectedMember?.name ?? ''}
        subtitle={
          selectedMember
            ? `${selectedMember.isScholar ? selectedMember.scholarDesignation || 'MEXT Scholar' : ROLE_LABELS[selectedMember.role]} · Joined ${formatDateShort(selectedMember.joinedAt)}`
            : undefined
        }
      >
        {selectedMember && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <Avatar
                name={selectedMember.name}
                photoUrl={selectedMember.profilePicture}
                size="xl"
                highlight={selectedMember.isScholar}
              />
              <div>
                <div className="font-serif text-sm font-semibold text-[#24344D]">
                  {selectedMember.mextTrack}
                </div>
                <div className="text-xs text-[#5C5B56] mt-0.5">
                  {selectedMember.university || selectedMember.country || 'JTJ Member'} ·{' '}
                  {selectedMember.japaneseLevel}
                </div>
              </div>
            </div>
            <p className="text-sm text-[#5C5B56] leading-relaxed">
              {selectedMember.bio || 'No biography provided yet.'}
            </p>
            {selectedMember.academicInterests.length > 0 && (
              <div className="pt-3 border-t border-[#ECE5D8] text-xs text-[#5C5B56]">
                <span className="font-semibold text-[#24344D]">Interests: </span>
                {selectedMember.academicInterests.join(' · ')}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
