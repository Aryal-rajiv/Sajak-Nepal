import { hash, verify } from '@node-rs/argon2';
import { type LoginInput, POLICY_VERSION, type RegisterInput } from '@sajag/shared';
import { env } from '../config/env.ts';
import { inTransaction } from '../config/database.ts';
import { Organization } from '../models/organization.ts';
import { Session } from '../models/session.ts';
import { User, type UserDocument } from '../models/user.ts';
import type { AuthContext, RequestContext } from '../types/context.ts';
import { AppError, conflict, notFound, unauthenticated } from '../utils/errors.ts';
import { recordAudit } from './auditService.ts';
import { sendEmail } from './emailService.ts';
import * as tokens from './tokenService.ts';

// Argon2id with OWASP's recommended minimum cost.
const HASH_OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };
export const hashPassword = (password: string) => hash(password, HASH_OPTIONS);
// Checked when the email is unknown, so response time does not reveal which accounts exist.
const decoyHash = hashPassword('not-a-real-password');

const suspended = () => new AppError(403, 'ACCOUNT_SUSPENDED', 'This account has been suspended.');

/** What users may see about their own account. */
export async function describeSelf(user: UserDocument) {
  const organization = user.organizationId ? await Organization.findById(user.organizationId).lean() : null;
  return {
    id: String(user._id),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    district: user.district,
    municipality: user.municipality,
    role: user.role,
    emailVerified: !!user.emailVerifiedAt,
    organization: organization && {
      id: String(organization._id),
      name: organization.name,
      verificationStatus: organization.verificationStatus,
    },
  };
}

async function sendVerificationEmail(user: UserDocument): Promise<void> {
  const token = await tokens.issueEmailToken(user._id, 'verify_email');
  // The token is in the fragment (#), which browsers never send to servers or in Referer headers.
  await sendEmail({
    to: user.email,
    subject: 'Confirm your email / इमेल पुष्टि गर्नुहोस् - Sajag Nepal',
    text: `Confirm your email address within 48 hours by opening this link:\n४८ घण्टाभित्र यो लिङ्क खोलेर आफ्नो इमेल पुष्टि गर्नुहोस्:\n\n${env.FRONTEND_URL}/verify-email#${token}\n\nIf you did not create a Sajag Nepal account, you can ignore this message.`,
  });
}

export async function register(input: RegisterInput, context: RequestContext): Promise<UserDocument> {
  const { password, acceptedTerms: _accepted, ...profile } = input;
  if (await User.exists({ email: profile.email })) {
    throw conflict('EMAIL_TAKEN', 'An account with this email already exists.');
  }
  const passwordHash = await hashPassword(password);
  const user = await inTransaction(async (session) => {
    const [created] = await User.create(
      [{ ...profile, passwordHash, consent: { policyVersion: POLICY_VERSION, acceptedAt: new Date() } }],
      { session },
    );
    await recordAudit(
      { ...context, actorId: String(created!._id) },
      { action: 'user.registered', resourceType: 'user', resourceId: created!._id, changes: { policyVersion: POLICY_VERSION } },
      session,
    );
    return created!;
  });
  await sendVerificationEmail(user);
  return user;
}

export async function startSession(user: UserDocument, context: RequestContext) {
  const { session, refreshToken } = await tokens.createSession(user._id, context);
  return { accessToken: tokens.signAccessToken(user._id, session._id), refreshToken, user: await describeSelf(user) };
}

export async function login({ email, password }: LoginInput, context: RequestContext) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const valid = await verify(user?.passwordHash ?? (await decoyHash), password);
  if (!user || !valid) {
    if (user) await recordAudit(context, { action: 'auth.login_failed', resourceType: 'user', resourceId: user._id });
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
  }
  if (user.accountStatus !== 'active') throw suspended();

  await recordAudit(
    { ...context, actorId: String(user._id), organizationId: user.organizationId ? String(user.organizationId) : undefined },
    { action: 'auth.login', resourceType: 'user', resourceId: user._id },
  );
  return startSession(user, context);
}

export async function refresh(token: string | undefined, context: RequestContext) {
  if (!token) throw unauthenticated();
  const { session, refreshToken } = await tokens.rotateSession(token, context);
  const user = await User.findById(session.userId);
  if (!user) throw unauthenticated();
  if (user.accountStatus !== 'active') throw suspended();
  return { accessToken: tokens.signAccessToken(user._id, session._id), refreshToken, user: await describeSelf(user) };
}

export async function logout(token: string | undefined, context: RequestContext): Promise<void> {
  const session = token ? await tokens.revokeByRefreshToken(token) : null;
  if (!session) return;
  await recordAudit(
    { ...context, actorId: String(session.userId) },
    { action: 'auth.logout', resourceType: 'session', resourceId: session._id },
  );
}

/** Loads current account state on every request, so suspensions and role changes apply at once. */
export async function authenticate(accessToken: string): Promise<AuthContext> {
  const { userId, sessionId } = tokens.verifyAccessToken(accessToken);
  const [user, session] = await Promise.all([
    User.findById(userId, 'role organizationId accountStatus').lean(),
    Session.exists({ _id: sessionId, userId, revokedAt: null }),
  ]);
  if (!user || !session) throw unauthenticated();
  if (user.accountStatus !== 'active') throw suspended();
  return {
    userId,
    sessionId,
    role: user.role,
    organizationId: user.organizationId ? String(user.organizationId) : undefined,
  };
}

export async function getSelf(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw unauthenticated();
  return describeSelf(user);
}

export async function resendVerification(userId: string): Promise<void> {
  const user = await User.findById(userId);
  if (user && !user.emailVerifiedAt) await sendVerificationEmail(user);
}

export async function verifyEmail(token: string, context: RequestContext): Promise<void> {
  await inTransaction(async (session) => {
    const userId = await tokens.consumeEmailToken(token, 'verify_email', session);
    await User.updateOne({ _id: userId }, { emailVerifiedAt: new Date() }, { session });
    await recordAudit(
      { ...context, actorId: String(userId) },
      { action: 'user.email_verified', resourceType: 'user', resourceId: userId },
      session,
    );
  });
}

/** Never reveals whether the account exists; the caller always answers the same way. */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await User.findOne({ email });
  if (!user || user.accountStatus !== 'active') return;
  const token = await tokens.issueEmailToken(user._id, 'reset_password');
  await sendEmail({
    to: user.email,
    subject: 'Reset your password / पासवर्ड रिसेट - Sajag Nepal',
    text: `Choose a new password within 1 hour by opening this link:\n१ घण्टाभित्र यो लिङ्क खोलेर नयाँ पासवर्ड राख्नुहोस्:\n\n${env.FRONTEND_URL}/reset-password#${token}\n\nIf you did not ask for this, you can ignore this message. Your password has not changed.`,
  });
}

/** Also signs out every device, in case the old password was compromised. */
export async function resetPassword(token: string, password: string, context: RequestContext): Promise<void> {
  const passwordHash = await hashPassword(password);
  await inTransaction(async (session) => {
    const userId = await tokens.consumeEmailToken(token, 'reset_password', session);
    // Receiving the link also proves ownership of the address.
    await User.updateOne({ _id: userId }, { passwordHash }, { session });
    await User.updateOne({ _id: userId, emailVerifiedAt: null }, { emailVerifiedAt: new Date() }, { session });
    await tokens.revokeUserSessions(userId, session);
    await recordAudit(
      { ...context, actorId: String(userId) },
      { action: 'user.password_reset', resourceType: 'user', resourceId: userId },
      session,
    );
  });
}

export async function listSessions({ userId, sessionId }: AuthContext) {
  const sessions = await Session.find({ userId, revokedAt: null }).sort({ rotatedAt: -1 }).lean();
  return sessions
    .filter((session) => session.expiresAt > new Date())
    .map((session) => ({
      id: String(session._id),
      userAgent: session.userAgent ?? null,
      lastActiveAt: session.rotatedAt,
      current: String(session._id) === sessionId,
    }));
}

export async function revokeSession(id: string, context: RequestContext): Promise<void> {
  const session = await Session.findOneAndUpdate(
    { _id: id, userId: context.actorId, revokedAt: null },
    { revokedAt: new Date() },
  );
  if (!session) throw notFound('Session');
  await recordAudit(context, { action: 'session.revoked', resourceType: 'session', resourceId: session._id });
}
