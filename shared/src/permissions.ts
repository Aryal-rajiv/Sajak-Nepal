export const ROLES = [
  'citizen',
  'volunteer',
  'organization_member',
  'hospital_staff',
  'local_authority',
  'verification_officer',
  'national_admin',
  'super_admin',
] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  'organization:register',
  'organization:read_all',
  'organization:verify',
  'user:read',
  'user:assign_role',
  'user:change_status',
  'audit:read',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/**
 * The single source of truth for what each role may do. The API enforces it;
 * the UI only uses it to decide what to show. Unauthenticated visitors ("Public"
 * in the PRD) have no role and therefore no permissions.
 */
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  citizen: ['organization:register'],
  volunteer: ['organization:register'],
  organization_member: [],
  hospital_staff: [],
  local_authority: [],
  verification_officer: ['organization:read_all'],
  national_admin: [
    'organization:read_all',
    'organization:verify',
    'user:read',
    'user:assign_role',
    'user:change_status',
    'audit:read',
  ],
  super_admin: PERMISSIONS,
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/** Roles that only make sense as part of an organization. */
export const ORGANIZATION_ROLES: readonly Role[] = ['organization_member', 'hospital_staff'];

/**
 * Prevents privilege escalation: national admins manage every role below their
 * own, and only a super administrator can create or change administrators.
 */
export function canManageRole(actor: Role, target: Role): boolean {
  if (actor === 'super_admin') return true;
  if (actor === 'national_admin') return target !== 'national_admin' && target !== 'super_admin';
  return false;
}
