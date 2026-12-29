import type { AccountStatus, OrganizationCategory, OrganizationStatus, Role } from '@sajag/shared';

export interface CurrentUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  district: string;
  municipality: string;
  role: Role;
  emailVerified: boolean;
  organization: { id: string; name: string; verificationStatus: OrganizationStatus } | null;
}

export interface DeviceSession {
  id: string;
  userAgent: string | null;
  lastActiveAt: string;
  current: boolean;
}

export interface PublicOrganization {
  id: string;
  name: string;
  category: OrganizationCategory;
  district: string;
  municipality: string;
  operatingDistricts: string[];
  verificationStatus: OrganizationStatus;
}

export interface Organization extends PublicOrganization {
  registrationNumber: string;
  address: string;
  contactEmail: string;
  contactPhone: string;
  representativeId: string;
  decisionReason: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  district: string;
  municipality: string;
  role: Role;
  accountStatus: AccountStatus;
  emailVerified: boolean;
  organization: { id: string; name: string } | null;
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  action: string;
  actor: { id: string; fullName: string } | null;
  resourceType: string;
  resourceId: string | null;
  changes: Record<string, unknown> | null;
  ip: string | null;
  timestamp: string;
}
