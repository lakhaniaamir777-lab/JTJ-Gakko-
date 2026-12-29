import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Copy,
  KeyRound,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import {
  ALL_ROLES,
  canAssignRole,
  canManageAchievements,
  canManageAnnouncements,
  canManageEvents,
  canManageInvitations,
  canManageMembers,
  canManageResources,
  ROLE_LABELS,
} from '../lib/permissions';
import {
  AchievementType,
  AnnouncementCategory,
  MemberStatus,
  UserProfile,
  UserRole,
} from '../types';
import { formatDateShort, formatEventDateTime } from '../lib/format';
import { Avatar } from '../components/Avatar';
import { Modal } from '../components/Modal';

type AdminTab = 'overview' | 'members' | 'invitations' | 'resources' | 'events' | 'content' | 'sensei';

export function AdminPage() {
  const {
    currentUser,
    adminUsers,
    adminInvitations,
    resources,
    events,
    announcements,
    achievements,
    textbooks,
    seedSenseiKnowledgeBase,
    refreshAdminData,
    updateMemberStatus,
    updateMemberRole,
    updateMemberScholarBadge,
    createInvitation,
    toggleInvitationActive,
    deleteInvitation,
    deleteResource,
    deleteEvent,
    addAnnouncement,
    deleteAnnouncement,
    addAchievement,
    deleteAchievement,
    pushToast,
  } = useHub();

  const canMembers = currentUser ? canManageMembers(currentUser.role) : false;
  const canInvites = currentUser ? canManageInvitations(currentUser.role) : false;
  const canResources = currentUser ? canManageResources(currentUser.role) : false;
  const canEvents = currentUser ? canManageEvents(currentUser.role) : false;
  const canAnnounce = currentUser ? canManageAnnouncements(currentUser.role) : false;
  const canAchieve = currentUser ? canManageAchievements(currentUser.role) : false;

  const availableTabs: { id: AdminTab; label: string }[] = useMemo(() => {
    const list: { id: AdminTab; label: string }[] = [{ id: 'overview', label: 'Overview' }];
    if (canMembers) list.push({ id: 'members', label: 'Members' });
    if (canInvites) list.push({ id: 'invitations', label: 'Invitations' });
    if (canResources) list.push({ id: 'resources', label: 'Resources' });
    if (canResources) list.push({ id: 'sensei', label: 'Sensei RAG & Textbooks' });
    if (canEvents) list.push({ id: 'events', label: 'Events' });
    if (canAnnounce || canAchieve) list.push({ id: 'content', label: 'Notices & Honors' });
    return list;
  }, [canMembers, canInvites, canResources, canEvents, canAnnounce, canAchieve]);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [refreshing, setRefreshing] = useState(false);

  const [inviteNote, setInviteNote] = useState('');
  const [inviteMaxUses, setInviteMaxUses] = useState(10);
  const [inviteExpiry, setInviteExpiry] = useState(60);

  const [scholarTarget, setScholarTarget] = useState<UserProfile | null>(null);
  const [scholarTitle, setScholarTitle] = useState('');

  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annCategory, setAnnCategory] = useState<AnnouncementCategory>(AnnouncementCategory.OFFICIAL);
  const [annPriority, setAnnPriority] = useState(false);

  const [achTitle, setAchTitle] = useState('');
  const [achRecipient, setAchRecipient] = useState('');
  const [achRecipientUid, setAchRecipientUid] = useState('');
  const [achType, setAchType] = useState<AchievementType>(AchievementType.MEXT_SELECTION);
  const [achYear, setAchYear] = useState(String(new Date().getFullYear()));
  const [achDesc, setAchDesc] = useState('');

  if (!currentUser) return null;

  const pendingMembers = adminUsers.filter((u) => u.membershipStatus === MemberStatus.PENDING);
  const approvedMembers = adminUsers.filter((u) => u.membershipStatus === MemberStatus.APPROVED);
  const totalDownloads = resources.reduce((acc, r) => acc + r.downloads, 0);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshAdminData();
    setRefreshing(false);
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await createInvitation(
      inviteNote,
      Number(inviteMaxUses) || 10,
      Number(inviteExpiry) || undefined,
    );
    if (created) setInviteNote('');
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      pushToast('Code copied', code, 'success');
    } catch {
      pushToast('Copy failed', `Code: ${code}`, 'error');
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    const ok = await addAnnouncement({
      title: annTitle.trim(),
      body: annBody.trim(),
      category: annCategory,
      isPriority: annPriority,
    });
    if (ok) {
      setAnnTitle('');
      setAnnBody('');
      setAnnPriority(false);
    }
  };

  const handleAddAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!achTitle.trim() || !achRecipient.trim()) return;
    const ok = await addAchievement({
      title: achTitle.trim(),
      recipientName: achRecipient.trim(),
      recipientUid: achRecipientUid.trim(),
      type: achType,
      year: achYear.trim(),
      institution: '',
      description: achDesc.trim() || `${achRecipient.trim()} recognized in ${achYear}.`,
      featured: false,
    });
    if (ok) {
      setAchTitle('');
      setAchRecipient('');
      setAchRecipientUid('');
      setAchDesc('');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2DACB]">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-serif tracking-[0.16em] text-[#C83D35]">
            <Shield className="w-3.5 h-3.5" />
            <span>管理 — {ROLE_LABELS[currentUser.role]}</span>
          </div>
          <h1 className="mt-1.5 font-serif text-3xl font-semibold text-[#24344D]">Admin Panel</h1>
          <p className="mt-1 text-sm text-[#5C5B56]">
            Approve genuine member accounts, manage trusted roles, and curate shared JTJ content.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#24344D] bg-white border border-[#E2DACB] rounded-lg hover:bg-[#F7F3EA] cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh Records</span>
        </button>
      </div>

      <div className="flex gap-1.5 p-1 bg-[#EFE9DC] border border-[#E2DACB] rounded-lg w-full sm:w-fit max-w-full overflow-x-auto no-scrollbar flex-nowrap">
        {availableTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === t.id ? 'bg-white text-[#24344D] shadow-xs' : 'text-[#5C5B56] hover:text-[#24344D]'
            }`}
          >
            {t.label}
            {t.id === 'members' && pendingMembers.length > 0 && (
              <span className="ml-1.5 font-mono text-[#C83D35]">({pendingMembers.length})</span>
            )}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="paper-card rounded-xl px-5 py-4">
              <div className="text-xs text-[#5C5B56]">Approved members</div>
              <div className="mt-1 font-serif text-2xl font-semibold text-[#24344D] tabular-nums">
                {canMembers ? approvedMembers.length : '—'}
              </div>
            </div>
            <div className="paper-card rounded-xl px-5 py-4">
              <div className="text-xs text-[#5C5B56]">Awaiting approval</div>
              <div className="mt-1 font-serif text-2xl font-semibold text-[#C83D35] tabular-nums">
                {canMembers ? pendingMembers.length : '—'}
              </div>
            </div>
            <div className="paper-card rounded-xl px-5 py-4">
              <div className="text-xs text-[#5C5B56]">Library downloads</div>
              <div className="mt-1 font-serif text-2xl font-semibold text-[#24344D] tabular-nums">
                {totalDownloads}
              </div>
            </div>
            <div className="paper-card rounded-xl px-5 py-4">
              <div className="text-xs text-[#5C5B56]">Community events</div>
              <div className="mt-1 font-serif text-2xl font-semibold text-[#7A8972] tabular-nums">
                {events.length}
              </div>
            </div>
          </div>

          {canMembers && (
            <section className="paper-card rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E2DACB] bg-[#F7F3EA]/60 flex items-center justify-between">
                <h2 className="font-serif text-base font-semibold text-[#24344D]">
                  Pending member requests
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('members')}
                  className="text-xs font-semibold text-[#C83D35] cursor-pointer"
                >
                  All members
                </button>
              </div>
              {pendingMembers.length === 0 ? (
                <p className="p-6 text-xs text-[#5C5B56] text-center">
                  No pending member requests right now.
                </p>
              ) : (
                <div className="divide-y divide-[#ECE5D8]">
                  {pendingMembers.map((m) => (
                    <div
                      key={m.uid}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={m.name} photoUrl={m.profilePicture} size="md" />
                        <div className="min-w-0">
                          <div className="font-serif text-sm font-semibold text-[#24344D] truncate">
                            {m.name}
                          </div>
                          <div className="text-xs text-[#5C5B56] truncate">
                            {m.email} · Invite:{' '}
                            <span className="font-mono">{m.invitedByCode || 'None'}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void updateMemberStatus(m, MemberStatus.APPROVED)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-lg cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void updateMemberStatus(m, MemberStatus.SUSPENDED)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#5C5B56] bg-[#F7F3EA] border border-[#E2DACB] rounded-lg hover:text-[#C83D35] cursor-pointer"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          <span>Pause</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {activeTab === 'members' && canMembers && (
        <div className="paper-card rounded-xl overflow-hidden">
          {adminUsers.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#5C5B56]">No members have joined yet.</p>
          ) : (
            <>
              {/* Mobile stacked member cards (no horizontal table scrolling required) */}
              <div className="md:hidden divide-y divide-[#ECE5D8]">
                {adminUsers.map((user) => {
                  const isSelf = user.uid === currentUser.uid;
                  return (
                    <div key={user.uid} className="p-4 space-y-3 text-xs">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          name={user.name}
                          photoUrl={user.profilePicture}
                          size="md"
                          highlight={user.isScholar}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-[#24344D] truncate">
                            {user.name}
                            {isSelf && <span className="text-[#828078] font-normal"> (You)</span>}
                          </div>
                          <div className="text-[11px] text-[#5C5B56] truncate">{user.email}</div>
                          <div className="mt-0.5 text-[11px] capitalize text-[#7A8972] font-medium">
                            {user.membershipStatus}
                            {user.invitedByCode ? ` · ${user.invitedByCode}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={user.role}
                          disabled={isSelf || !canAssignRole(currentUser.role, user.role, user.role)}
                          onChange={(e) =>
                            void updateMemberRole(user, e.target.value as UserRole)
                          }
                          aria-label={`Role for ${user.name}`}
                          className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-white border border-[#E2DACB] rounded-md disabled:opacity-50"
                        >
                          {ALL_ROLES.map((r) => (
                            <option
                              key={r}
                              value={r}
                              disabled={!canAssignRole(currentUser.role, user.role, r)}
                            >
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            setScholarTarget(user);
                            setScholarTitle(user.scholarDesignation || 'MEXT Scholar');
                          }}
                          className={`px-3 py-2 rounded-md border border-[#E2DACB] bg-[#FAF7F2] font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                            user.isScholar ? 'text-[#C83D35]' : 'text-[#5C5B56]'
                          }`}
                        >
                          {user.isScholar ? 'Scholar ✓' : 'Scholar'}
                        </button>
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        {user.membershipStatus === MemberStatus.PENDING && (
                          <button
                            type="button"
                            onClick={() => void updateMemberStatus(user, MemberStatus.APPROVED)}
                            className="px-3.5 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-md cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {user.membershipStatus === MemberStatus.SUSPENDED && (
                          <button
                            type="button"
                            onClick={() => void updateMemberStatus(user, MemberStatus.APPROVED)}
                            className="px-3.5 py-2 text-xs font-semibold text-[#24344D] bg-[#F7F3EA] border border-[#E2DACB] rounded-md cursor-pointer"
                          >
                            Reactivate
                          </button>
                        )}
                        {user.membershipStatus === MemberStatus.APPROVED && !isSelf && (
                          <button
                            type="button"
                            onClick={() => void updateMemberStatus(user, MemberStatus.SUSPENDED)}
                            className="px-3 py-1.5 text-xs font-medium text-[#5C5B56] hover:text-[#C83D35] cursor-pointer"
                          >
                            Pause
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop table view */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[740px]">
                <thead>
                  <tr className="border-b border-[#E2DACB] bg-[#F7F3EA]/70 text-[11px] font-semibold text-[#5C5B56]">
                    <th className="py-3 px-5">Member</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Invite</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Scholar</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE5D8] text-xs">
                  {adminUsers.map((user) => {
                    const isSelf = user.uid === currentUser.uid;
                    return (
                      <tr key={user.uid} className="hover:bg-[#F7F3EA]/40">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <Avatar
                              name={user.name}
                              photoUrl={user.profilePicture}
                              size="sm"
                              highlight={user.isScholar}
                            />
                            <div>
                              <div className="font-semibold text-[#24344D]">
                                {user.name}
                                {isSelf && <span className="text-[#828078] font-normal"> (You)</span>}
                              </div>
                              <div className="text-[11px] text-[#5C5B56]">{user.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 capitalize text-[#24344D]">
                          {user.membershipStatus}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[11px] text-[#5C5B56]">
                          {user.invitedByCode || '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            value={user.role}
                            disabled={isSelf || !canAssignRole(currentUser.role, user.role, user.role)}
                            onChange={(e) =>
                              void updateMemberRole(user, e.target.value as UserRole)
                            }
                            className="px-2.5 py-1.5 text-xs bg-white border border-[#E2DACB] rounded-md disabled:opacity-50"
                          >
                            {ALL_ROLES.map((r) => (
                              <option
                                key={r}
                                value={r}
                                disabled={!canAssignRole(currentUser.role, user.role, r)}
                              >
                                {ROLE_LABELS[r]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => {
                              setScholarTarget(user);
                              setScholarTitle(user.scholarDesignation || 'MEXT Scholar');
                            }}
                            className={`font-medium cursor-pointer hover:underline ${
                              user.isScholar ? 'text-[#C83D35]' : 'text-[#828078]'
                            }`}
                          >
                            {user.isScholar ? 'Scholar ✓' : 'Assign'}
                          </button>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          {user.membershipStatus === MemberStatus.PENDING && (
                            <button
                              type="button"
                              onClick={() => void updateMemberStatus(user, MemberStatus.APPROVED)}
                              className="px-2.5 py-1 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-md mr-1.5 cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          {user.membershipStatus === MemberStatus.SUSPENDED && (
                            <button
                              type="button"
                              onClick={() => void updateMemberStatus(user, MemberStatus.APPROVED)}
                              className="px-2.5 py-1 text-xs font-semibold text-[#24344D] bg-[#F7F3EA] border border-[#E2DACB] rounded-md cursor-pointer"
                            >
                              Reactivate
                            </button>
                          )}
                          {user.membershipStatus === MemberStatus.APPROVED && !isSelf && (
                            <button
                              type="button"
                              onClick={() => void updateMemberStatus(user, MemberStatus.SUSPENDED)}
                              className="text-xs font-medium text-[#5C5B56] hover:text-[#C83D35] cursor-pointer"
                            >
                              Pause
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'invitations' && canInvites && (
        <div className="space-y-5">
          <form
            onSubmit={handleCreateInvite}
            className="paper-card rounded-xl p-5 grid grid-cols-2 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="col-span-2 sm:col-span-5">
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Note</label>
              <input
                type="text"
                required
                maxLength={200}
                value={inviteNote}
                onChange={(e) => setInviteNote(e.target.value)}
                placeholder="e.g. Spring 2027 Reading Circle"
                className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
            <div className="col-span-1 sm:col-span-2">
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Max uses</label>
              <input
                type="number"
                min={1}
                max={500}
                value={inviteMaxUses}
                onChange={(e) => setInviteMaxUses(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
            <div className="col-span-1 sm:col-span-2">
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Days valid</label>
              <input
                type="number"
                min={1}
                value={inviteExpiry}
                onChange={(e) => setInviteExpiry(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
            <div className="col-span-2 sm:col-span-3">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Generate Code</span>
              </button>
            </div>
          </form>

          <div className="paper-card rounded-xl divide-y divide-[#ECE5D8]">
            {adminInvitations.length === 0 ? (
              <p className="p-6 text-xs text-[#5C5B56] text-center">
                No invitation codes created yet.
              </p>
            ) : (
              adminInvitations.map((inv) => (
                <div
                  key={inv.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <KeyRound className="w-4 h-4 text-[#7A8972] mt-0.5 shrink-0" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#24344D]">
                          {inv.code}
                        </span>
                        <span
                          className={`text-[11px] font-medium ${
                            inv.isActive ? 'text-[#7A8972]' : 'text-[#C83D35]'
                          }`}
                        >
                          {inv.isActive ? 'Active' : 'Revoked'}
                        </span>
                      </div>
                      <p className="text-xs text-[#5C5B56] mt-0.5">
                        {inv.note} ·{' '}
                        <span className="font-mono tabular-nums">
                          {inv.usedCount}/{inv.maxUses}
                        </span>{' '}
                        used
                        {inv.expiresAt ? ` · Expires ${formatDateShort(inv.expiresAt)}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyCode(inv.code)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#24344D] bg-[#F7F3EA] border border-[#E2DACB] rounded-md cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleInvitationActive(inv.id, !inv.isActive)}
                      className="text-xs font-medium text-[#5C5B56] hover:text-[#24344D] cursor-pointer px-2"
                    >
                      {inv.isActive ? 'Revoke' : 'Restore'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteInvitation(inv.id)}
                      className="p-1.5 text-[#828078] hover:text-[#C83D35] cursor-pointer"
                      aria-label={`Delete ${inv.code}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'resources' && canResources && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Link
              to="/resources"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add in Library</span>
            </Link>
          </div>
          <div className="paper-card rounded-xl divide-y divide-[#ECE5D8]">
            {resources.length === 0 ? (
              <p className="p-6 text-xs text-[#5C5B56] text-center">
                No resources have been added yet.
              </p>
            ) : (
              resources.map((r) => (
                <div key={r.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-serif text-sm font-semibold text-[#24344D] break-words">
                      {r.title}
                    </div>
                    <div className="text-xs text-[#5C5B56] mt-0.5">
                      {r.category} · {r.authorName} · <span className="font-mono">{r.downloads}</span>{' '}
                      downloads
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteResource(r.id)}
                    className="text-xs font-medium text-[#5C5B56] hover:text-[#C83D35] cursor-pointer shrink-0 self-start sm:self-center"
                  >
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'sensei' && canResources && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 paper-card rounded-xl">
            <div>
              <h2 className="font-serif text-lg font-semibold text-[#24344D]">JTJ Sensei Knowledge Base & RAG Index</h2>
              <p className="text-xs text-[#5C5B56] mt-1">
                Index all 10 core Japanese learning resources (Genki I & II, Minna no Nihongo I & II, answer keys, grammar notes & audio transcripts) into JTJ Sensei's secure RAG retrieval system.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void seedSenseiKnowledgeBase()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#F7F3EA] bg-[#C83D35] rounded-lg cursor-pointer whitespace-nowrap shadow-sm hover:bg-[#b0342d]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Index / Verify All 10 Resources</span>
            </button>
          </div>

          <div className="paper-card rounded-xl overflow-hidden divide-y divide-[#ECE5D8]">
            {textbooks.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-xs text-[#5C5B56]">No resources indexed in JTJ Sensei yet.</p>
                <button
                  type="button"
                  onClick={() => void seedSenseiKnowledgeBase()}
                  className="mt-3 px-4 py-2 text-xs font-semibold text-[#24344D] bg-[#F7F3EA] border border-[#E2DACB] rounded-lg cursor-pointer"
                >
                  Index 10 Core Resources Now
                </button>
              </div>
            ) : (
              textbooks.map((tb) => (
                <div key={tb.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="inline-block px-2 py-0.5 text-[10px] font-semibold bg-[#7A8972]/15 text-[#7A8972] rounded">
                        {tb.category}
                      </span>
                      <span className="text-[11px] font-mono text-[#828078]">{tb.edition}</span>
                      <span className="inline-block px-2 py-0.5 text-[10px] font-semibold bg-[#24344D]/10 text-[#24344D] rounded">
                        Indexed ✓
                      </span>
                    </div>
                    <div className="font-serif text-sm font-semibold text-[#24344D] break-words">
                      {tb.title}
                    </div>
                    <p className="text-xs text-[#5C5B56] line-clamp-2">{tb.extractedSummary}</p>
                    <div className="text-[11px] text-[#828078] font-mono">
                      File: {tb.fileName} · Size: {Math.round(tb.fileSize / 1024 / 1024 * 10) / 10} MB · Chunks: {tb.totalChunks}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#7A8972] bg-[#7A8972]/10 rounded-lg">
                      Ready for RAG
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'events' && canEvents && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Link
              to="/events"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Manage Events</span>
            </Link>
          </div>
          {events.length === 0 ? (
            <div className="paper-card rounded-xl p-6 text-center text-xs text-[#5C5B56]">
              Upcoming events will appear here.
            </div>
          ) : (
            events.map((ev) => (
              <div key={ev.id} className="paper-card rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-serif text-sm font-semibold text-[#24344D] break-words">
                    {ev.title}
                  </div>
                  <div className="text-xs font-mono text-[#5C5B56] mt-0.5">
                    {formatEventDateTime(ev.dateTime)} · {ev.registrationCount}/{ev.capacity} joined
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteEvent(ev.id)}
                  className="text-xs font-medium text-[#5C5B56] hover:text-[#C83D35] cursor-pointer self-start sm:self-center shrink-0"
                >
                  Delete
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'content' && (canAnnounce || canAchieve) && (
        <div className="grid lg:grid-cols-2 gap-6 items-start">
          {canAnnounce && (
            <section className="space-y-4">
              <form
                onSubmit={handlePublishAnnouncement}
                className="paper-card rounded-xl p-5 space-y-3"
              >
                <h2 className="font-serif text-base font-semibold text-[#24344D]">
                  Publish announcement
                </h2>
                <input
                  type="text"
                  required
                  maxLength={180}
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement title"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
                />
                <div className="flex items-center gap-3">
                  <select
                    value={annCategory}
                    onChange={(e) => setAnnCategory(e.target.value as AnnouncementCategory)}
                    className="px-3 py-1.5 text-xs bg-white border border-[#E2DACB] rounded-lg"
                  >
                    {Object.values(AnnouncementCategory).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1.5 text-xs text-[#24344D] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={annPriority}
                      onChange={(e) => setAnnPriority(e.target.checked)}
                      className="accent-[#C83D35]"
                    />
                    <span>Priority</span>
                  </label>
                </div>
                <textarea
                  rows={3}
                  required
                  maxLength={4000}
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder="Write your notice…"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg resize-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-lg cursor-pointer"
                >
                  Publish
                </button>
              </form>

              <div className="paper-card rounded-xl divide-y divide-[#ECE5D8]">
                {announcements.length === 0 ? (
                  <p className="p-5 text-xs text-[#5C5B56] text-center">No announcements yet.</p>
                ) : (
                  announcements.map((a) => (
                    <div key={a.id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#24344D] truncate">{a.title}</div>
                        <div className="text-[11px] text-[#828078]">
                          {a.category} · {formatDateShort(a.publishedAt)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteAnnouncement(a.id)}
                        className="p-1.5 text-[#828078] hover:text-[#C83D35] cursor-pointer"
                        aria-label={`Delete ${a.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          {canAchieve && (
            <section className="space-y-4">
              <form
                onSubmit={handleAddAchievement}
                className="paper-card rounded-xl p-5 space-y-3"
              >
                <h2 className="font-serif text-base font-semibold text-[#24344D]">
                  Add official achievement
                </h2>
                <input
                  type="text"
                  required
                  maxLength={180}
                  value={achTitle}
                  onChange={(e) => setAchTitle(e.target.value)}
                  placeholder="Achievement title"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={achRecipient}
                    onChange={(e) => setAchRecipient(e.target.value)}
                    placeholder="Recipient name"
                    className="px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
                  />
                  <input
                    type="text"
                    maxLength={10}
                    value={achYear}
                    onChange={(e) => setAchYear(e.target.value)}
                    placeholder="Year"
                    className="px-3 py-2 text-xs font-mono bg-white border border-[#E2DACB] rounded-lg"
                  />
                </div>
                <select
                  value={achType}
                  onChange={(e) => setAchType(e.target.value as AchievementType)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
                >
                  {Object.values(AchievementType).map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                {canMembers && adminUsers.length > 0 && (
                  <select
                    value={achRecipientUid}
                    onChange={(e) => setAchRecipientUid(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg"
                  >
                    <option value="">Link to member account (optional)</option>
                    {adminUsers.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.name} ({u.email})
                      </option>
                    ))}
                  </select>
                )}
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={achDesc}
                  onChange={(e) => setAchDesc(e.target.value)}
                  placeholder="Brief recognition note…"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E2DACB] rounded-lg resize-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#C83D35] rounded-lg cursor-pointer"
                >
                  Record Achievement
                </button>
              </form>

              <div className="paper-card rounded-xl divide-y divide-[#ECE5D8]">
                {achievements.length === 0 ? (
                  <p className="p-5 text-xs text-[#5C5B56] text-center">
                    No community achievements recorded yet.
                  </p>
                ) : (
                  achievements.map((a) => (
                    <div key={a.id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#24344D] truncate">{a.title}</div>
                        <div className="text-[11px] text-[#828078]">
                          {a.recipientName} · {a.year}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteAchievement(a.id)}
                        className="p-1.5 text-[#828078] hover:text-[#C83D35] cursor-pointer"
                        aria-label={`Delete ${a.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}
        </div>
      )}

      <Modal
        open={Boolean(scholarTarget)}
        onClose={() => setScholarTarget(null)}
        title={`Scholar designation — ${scholarTarget?.name ?? ''}`}
        maxWidthClass="max-w-md"
      >
        {scholarTarget && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">Designation</label>
              <input
                type="text"
                maxLength={120}
                value={scholarTitle}
                onChange={(e) => setScholarTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
            <div className="flex flex-wrap justify-between gap-2 pt-2">
              {scholarTarget.isScholar ? (
                <button
                  type="button"
                  onClick={() => {
                    void updateMemberScholarBadge(scholarTarget, false);
                    setScholarTarget(null);
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-[#C83D35] cursor-pointer"
                >
                  Remove badge
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setScholarTarget(null)}
                  className="px-3.5 py-2 text-xs font-semibold text-[#24344D] border border-[#E2DACB] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void updateMemberScholarBadge(scholarTarget, true, scholarTitle);
                    setScholarTarget(null);
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-lg cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
