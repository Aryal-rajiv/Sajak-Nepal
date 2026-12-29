/** Bump whenever the privacy policy or terms change; the accepted version is stored per user. */
export const POLICY_VERSION = '2026-12-draft';

export const ACCOUNT_STATUSES = ['active', 'suspended'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const ORGANIZATION_CATEGORIES = [
  'rescue',
  'ngo',
  'ingo',
  'hospital',
  'police',
  'local_government',
  'national_government',
  'community',
  'other',
] as const;
export type OrganizationCategory = (typeof ORGANIZATION_CATEGORIES)[number];

export const ORGANIZATION_STATUSES = ['pending', 'verified', 'rejected', 'suspended'] as const;
export type OrganizationStatus = (typeof ORGANIZATION_STATUSES)[number];

export const ORGANIZATION_DECISIONS = ['verify', 'reject', 'suspend'] as const;
export type OrganizationDecision = (typeof ORGANIZATION_DECISIONS)[number];

/** Which decisions are allowed from each status, and where they lead. */
export const ORGANIZATION_TRANSITIONS: Record<
  OrganizationStatus,
  Partial<Record<OrganizationDecision, OrganizationStatus>>
> = {
  pending: { verify: 'verified', reject: 'rejected' },
  verified: { suspend: 'suspended' },
  suspended: { verify: 'verified' },
  rejected: {},
};
