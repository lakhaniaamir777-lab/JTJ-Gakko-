import { UserRole } from '../types';

export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.SUPER_ADMIN]: 'Super Admin',
  [UserRole.ADMIN]: 'Admin',
  [UserRole.EVENT_MANAGER]: 'Event Manager',
  [UserRole.RESOURCE_MANAGER]: 'Resource Manager',
  [UserRole.MEMBER]: 'Member',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  [UserRole.SUPER_ADMIN]: 'Full platform authority including role assignment and governance.',
  [UserRole.ADMIN]: 'Manage member approvals, invitations, announcements, achievements, and content.',
  [UserRole.EVENT_MANAGER]: 'Create and manage community events, registrations, and attendance.',
  [UserRole.RESOURCE_MANAGER]: 'Upload, organize, and moderate educational resources in the library.',
  [UserRole.MEMBER]: 'Access approved community resources, events, directory, and updates.',
};

export const ALL_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.EVENT_MANAGER,
  UserRole.RESOURCE_MANAGER,
  UserRole.MEMBER,
];

export function canAccessAdmin(role: UserRole): boolean {
  return (
    role === UserRole.SUPER_ADMIN ||
    role === UserRole.ADMIN ||
    role === UserRole.EVENT_MANAGER ||
    role === UserRole.RESOURCE_MANAGER
  );
}

export function canManageMembers(role: UserRole): boolean {
  return role === UserRole.SUPER_ADMIN || role === UserRole.ADMIN;
}

export function canAssignRole(actorRole: UserRole, targetCurrentRole: UserRole, nextRole: UserRole): boolean {
  if (actorRole === UserRole.SUPER_ADMIN) {
    return true;
  }
  if (actorRole === UserRole.ADMIN) {
    // Admins cannot modify Super Admins or grant Admin/Super Admin privileges
    const elevated = [UserRole.SUPER_ADMIN, UserRole.ADMIN];
    return !elevated.includes(targetCurrentRole) && !elevated.includes(nextRole);
  }
  return false;
}

export function canManageInvitations(role: UserRole): boolean {
  return role === UserRole.SUPER_ADMIN || role === UserRole.ADMIN;
}

export function canManageResources(role: UserRole): boolean {
  return (
    role === UserRole.SUPER_ADMIN ||
    role === UserRole.ADMIN ||
    role === UserRole.RESOURCE_MANAGER
  );
}

export function canManageEvents(role: UserRole): boolean {
  return (
    role === UserRole.SUPER_ADMIN ||
    role === UserRole.ADMIN ||
    role === UserRole.EVENT_MANAGER
  );
}

export function canManageAnnouncements(role: UserRole): boolean {
  return role === UserRole.SUPER_ADMIN || role === UserRole.ADMIN;
}

export function canManageAchievements(role: UserRole): boolean {
  return role === UserRole.SUPER_ADMIN || role === UserRole.ADMIN;
}
