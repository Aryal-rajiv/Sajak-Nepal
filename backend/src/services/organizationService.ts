import {
  ORGANIZATION_TRANSITIONS,
  type OrganizationDecisionInput,
  type OrganizationInput,
  type OrganizationListQuery,
  type OrganizationUpdate,
  hasPermission,
} from '@sajag/shared';
import type { ClientSession } from 'mongoose';
import { inTransaction } from '../config/database.ts';
import { Organization, type OrganizationDocument } from '../models/organization.ts';
import { User } from '../models/user.ts';
import type { AuthContext, RequestContext } from '../types/context.ts';
import { AppError, conflict, forbidden, notFound } from '../utils/errors.ts';
import { type Page, escapeRegex } from '../utils/http.ts';
import { recordAudit } from './auditService.ts';
import { sendEmail } from './emailService.ts';

/** The only fields the public ever sees. Contact details are deliberately left out. */
function publicView(organization: OrganizationDocument) {
  return {
    id: String(organization._id),
    name: organization.name,
    category: organization.category,
    district: organization.district,
    municipality: organization.municipality,
    operatingDistricts: organization.operatingDistricts,
    verificationStatus: organization.verificationStatus,
  };
}

function fullView(organization: OrganizationDocument) {
  return {
    ...publicView(organization),
    registrationNumber: organization.registrationNumber,
    address: organization.address,
    contactEmail: organization.contactEmail,
    contactPhone: organization.contactPhone,
    representativeId: String(organization.representativeId),
    decisionReason: organization.lastDecision?.reason ?? null,
    decidedAt: organization.lastDecision?.decidedAt ?? null,
    createdAt: organization.get('createdAt') as Date,
  };
}

const isRepresentative = (organization: OrganizationDocument, auth?: AuthContext) =>
  !!auth && String(organization.representativeId) === auth.userId;

export async function registerOrganization(input: OrganizationInput, auth: AuthContext, context: RequestContext) {
  const user = await User.findById(auth.userId);
  if (!user?.emailVerifiedAt) {
    throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Please confirm your email address first.');
  }
  if (user.organizationId) throw conflict('ALREADY_IN_ORGANIZATION', 'You already belong to an organization.');

  return inTransaction(async (session) => {
    const [organization] = await Organization.create([{ ...input, representativeId: user._id }], { session });
    await recordAudit(
      context,
      { action: 'organization.registered', resourceType: 'organization', resourceId: organization!._id, changes: { name: input.name } },
      session,
    );
    return fullView(organization!);
  });
}

export async function listOrganizations(query: OrganizationListQuery, auth?: AuthContext): Promise<Page<unknown>> {
  const { page, limit, search, status, category, district } = query;
  const canReadAll = !!auth && hasPermission(auth.role, 'organization:read_all');
  // Everyone else sees verified organizations only, whatever they ask for.
  const verificationStatus = canReadAll ? status : 'verified';
  const base = Organization.find({
    ...(verificationStatus && { verificationStatus }),
    ...(category && { category }),
    ...(district && { district }),
    ...(search && { name: new RegExp(escapeRegex(search), 'i') }),
  });

  const [organizations, total] = await Promise.all([
    base.clone().sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
    base.clone().countDocuments(),
  ]);
  return { items: organizations.map(canReadAll ? fullView : publicView), page, limit, total };
}

/** Applications submitted by this user, including rejected ones they may correct. */
export async function listOwnOrganizations(userId: string) {
  const organizations = await Organization.find({ representativeId: userId }).sort({ createdAt: -1 });
  return organizations.map(fullView);
}

export async function getOrganization(id: string, auth?: AuthContext) {
  const organization = await Organization.findById(id);
  if (!organization) throw notFound('Organization');
  const canSeeAll =
    !!auth &&
    (hasPermission(auth.role, 'organization:read_all') || isRepresentative(organization, auth) || auth.organizationId === id);
  if (canSeeAll) return fullView(organization);
  // Do not reveal that an unverified application exists.
  if (organization.verificationStatus !== 'verified') throw notFound('Organization');
  return publicView(organization);
}

/** Fields that were checked during verification and so are frozen afterwards. */
const VERIFIED_FIELDS = ['name', 'category', 'registrationNumber'] as const;

export async function updateOrganization(id: string, input: OrganizationUpdate, auth: AuthContext, context: RequestContext) {
  return inTransaction(async (session) => {
    const organization = await Organization.findById(id).session(session);
    if (!organization) throw notFound('Organization');
    const isAdmin = hasPermission(auth.role, 'organization:verify');
    if (!isAdmin && !isRepresentative(organization, auth)) {
      throw organization.verificationStatus === 'verified' ? forbidden() : notFound('Organization');
    }

    const status = organization.verificationStatus;
    if (!isAdmin) {
      if (status === 'suspended') throw forbidden('A suspended organization cannot be edited.');
      if (status === 'verified' && VERIFIED_FIELDS.some((field) => input[field] !== undefined && input[field] !== organization[field])) {
        throw conflict('VERIFIED_FIELDS_LOCKED', 'Name, category and registration number cannot change after verification.');
      }
    }

    organization.set(input);
    const changed = organization.modifiedPaths().filter((path) => path in input);
    // Correcting a rejected application sends it back for review.
    if (!isAdmin && status === 'rejected') organization.verificationStatus = 'pending';
    await organization.save({ session });
    await recordAudit(
      context,
      {
        action: 'organization.updated',
        resourceType: 'organization',
        resourceId: organization._id,
        changes: { fields: changed, ...(status !== organization.verificationStatus && { status: [status, organization.verificationStatus] }) },
      },
      session,
    );
    return fullView(organization);
  });
}

async function attachRepresentative(organization: OrganizationDocument, session: ClientSession): Promise<void> {
  const user = await User.findById(organization.representativeId).session(session);
  if (!user) throw conflict('REPRESENTATIVE_UNAVAILABLE', 'The representative account no longer exists.');
  if (user.organizationId && !user.organizationId.equals(organization._id)) {
    throw conflict('REPRESENTATIVE_UNAVAILABLE', 'The representative now belongs to another organization.');
  }
  user.organizationId = organization._id;
  // Government and police roles carry wider access, so an administrator grants those separately.
  if (user.role === 'citizen' || user.role === 'volunteer') {
    user.role = organization.category === 'hospital' ? 'hospital_staff' : 'organization_member';
  }
  await user.save({ session });
}

export async function decideOrganization(
  id: string,
  { decision, reason }: OrganizationDecisionInput,
  auth: AuthContext,
  context: RequestContext,
) {
  const organization = await inTransaction(async (session) => {
    const organization = await Organization.findById(id).session(session);
    if (!organization) throw notFound('Organization');
    if (isRepresentative(organization, auth)) throw forbidden('You cannot review your own organization.');

    const from = organization.verificationStatus;
    const to = ORGANIZATION_TRANSITIONS[from][decision];
    if (!to) throw conflict('INVALID_TRANSITION', `Cannot ${decision} an organization that is ${from}.`);

    if (from === 'pending' && to === 'verified') await attachRepresentative(organization, session);
    organization.verificationStatus = to;
    organization.set('lastDecision', { decision, reason, decidedBy: auth.userId, decidedAt: new Date() });
    await organization.save({ session });
    await recordAudit(
      context,
      {
        action: `organization.${to}`,
        resourceType: 'organization',
        resourceId: organization._id,
        changes: { status: [from, to], reason },
      },
      session,
    );
    return organization;
  });

  await sendEmail({
    to: organization.contactEmail,
    subject: 'Organization status update / संस्थाको स्थिति - Sajag Nepal',
    text: 'The verification status of your organization has changed. Sign in to Sajag Nepal to see the details.\n\nतपाईंको संस्थाको प्रमाणीकरण स्थिति परिवर्तन भएको छ। विवरण हेर्न सजग नेपालमा साइन इन गर्नुहोस्।',
  });
  return fullView(organization);
}
