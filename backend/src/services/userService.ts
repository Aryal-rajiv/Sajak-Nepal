import { type AccountStatusInput, type AssignRoleInput, type UserListQuery, canManageRole } from '@sajag/shared';
import { type ClientSession, type Types, trusted } from 'mongoose';
import { inTransaction } from '../config/database.ts';
import { Organization } from '../models/organization.ts';
import { User, type UserDocument } from '../models/user.ts';
import type { AuthContext, RequestContext } from '../types/context.ts';
import { conflict, forbidden, notFound } from '../utils/errors.ts';
import { type Page, escapeRegex } from '../utils/http.ts';
import { recordAudit } from './auditService.ts';
import { revokeUserSessions } from './tokenService.ts';

interface OrganizationName {
  _id: Types.ObjectId;
  name: string;
}

function adminView(user: UserDocument, organization: OrganizationName | null) {
  return {
    id: String(user._id),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    district: user.district,
    municipality: user.municipality,
    role: user.role,
    accountStatus: user.accountStatus,
    emailVerified: !!user.emailVerifiedAt,
    organization: organization && { id: String(organization._id), name: organization.name },
    createdAt: user.get('createdAt') as Date,
  };
}

export async function listUsers({ page, limit, search, role, status }: UserListQuery): Promise<Page<unknown>> {
  const base = User.find({ ...(role && { role }), ...(status && { accountStatus: status }) });
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    base.or([{ fullName: pattern }, { email: pattern }]);
  }
  const [users, total] = await Promise.all([
    base.clone().sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
    base.clone().countDocuments(),
  ]);
  const organizationIds = users.flatMap((user) => user.organizationId ?? []);
  const organizations = await Organization.find({ _id: trusted({ $in: organizationIds }) }, 'name').lean();
  const byId = new Map(organizations.map((organization) => [String(organization._id), organization]));
  return { items: users.map((user) => adminView(user, byId.get(String(user.organizationId)) ?? null)), page, limit, total };
}

async function loadManageableUser(id: string, auth: AuthContext, session: ClientSession): Promise<UserDocument> {
  if (id === auth.userId) throw forbidden('You cannot change your own role or status.');
  const user = await User.findById(id).session(session);
  if (!user) throw notFound('User');
  if (!canManageRole(auth.role, user.role)) throw forbidden();
  return user;
}

export async function assignRole(id: string, input: AssignRoleInput, auth: AuthContext, context: RequestContext) {
  return inTransaction(async (session) => {
    const user = await loadManageableUser(id, auth, session);
    if (!canManageRole(auth.role, input.role)) throw forbidden();
    if (input.role !== 'citizen' && !user.emailVerifiedAt) {
      throw conflict('EMAIL_NOT_VERIFIED', 'This person must confirm their email before receiving a role.');
    }

    let organization: OrganizationName | null = null;
    if (input.organizationId) {
      const found = await Organization.findById(input.organizationId).session(session);
      if (found?.verificationStatus !== 'verified') {
        throw conflict('ORGANIZATION_NOT_VERIFIED', 'The organization must be verified first.');
      }
      if (input.role === 'hospital_staff' && found.category !== 'hospital') {
        throw conflict('NOT_A_HOSPITAL', 'Hospital staff must belong to a hospital.');
      }
      organization = found;
    }

    const before = { role: user.role, organizationId: user.organizationId ? String(user.organizationId) : null };
    user.role = input.role;
    // Membership ends when a role is assigned without an organization.
    user.organizationId = organization?._id;
    await user.save({ session });
    await recordAudit(
      context,
      {
        action: 'user.role_assigned',
        resourceType: 'user',
        resourceId: user._id,
        changes: { from: before, to: { role: input.role, organizationId: input.organizationId ?? null } },
      },
      session,
    );
    return adminView(user, organization);
  });
}

export async function changeStatus(id: string, input: AccountStatusInput, auth: AuthContext, context: RequestContext) {
  return inTransaction(async (session) => {
    const user = await loadManageableUser(id, auth, session);
    const before = user.accountStatus;
    user.accountStatus = input.status;
    await user.save({ session });
    if (input.status === 'suspended') await revokeUserSessions(user._id, session);
    await recordAudit(
      context,
      {
        action: input.status === 'suspended' ? 'user.suspended' : 'user.reactivated',
        resourceType: 'user',
        resourceId: user._id,
        changes: { status: [before, input.status], reason: input.reason },
      },
      session,
    );
    const organization = user.organizationId ? await Organization.findById(user.organizationId).session(session) : null;
    return adminView(user, organization);
  });
}
