import { createHash, randomBytes, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { ClientSession, Types } from 'mongoose';
import { env } from '../config/env.ts';
import { AuthToken } from '../models/authToken.ts';
import { Session, type SessionDocument } from '../models/session.ts';
import type { RequestContext } from '../types/context.ts';
import { AppError, unauthenticated } from '../utils/errors.ts';
import { recordAudit } from './auditService.ts';

const DAY = 24 * 60 * 60 * 1000;
/** Two tabs may refresh at the same moment; the slower one is not an attacker. */
const REUSE_GRACE_MS = 20_000;
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

// --- Access tokens ----------------------------------------------------------

export function signAccessToken(userId: Types.ObjectId, sessionId: Types.ObjectId): string {
  return jwt.sign({ sid: String(sessionId) }, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    subject: String(userId),
    expiresIn: env.ACCESS_TOKEN_MINUTES * 60,
  });
}

function verifyJwt(token: string, secret: string): jwt.JwtPayload {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
    if (typeof payload === 'object' && payload.sub && payload.sid) return payload;
  } catch {
    // Fall through: every kind of bad token gets the same answer.
  }
  throw unauthenticated();
}

export function verifyAccessToken(token: string): { userId: string; sessionId: string } {
  const payload = verifyJwt(token, env.JWT_ACCESS_SECRET);
  return { userId: String(payload.sub), sessionId: String(payload.sid) };
}

// --- Sessions and refresh tokens --------------------------------------------

function signRefreshToken(session: SessionDocument, tokenId: string): string {
  return jwt.sign({ sid: String(session._id) }, env.JWT_REFRESH_SECRET, {
    algorithm: 'HS256',
    subject: String(session.userId),
    jwtid: tokenId,
    expiresIn: Math.max(1, Math.floor((session.expiresAt.getTime() - Date.now()) / 1000)),
  });
}

export async function createSession(userId: Types.ObjectId, context: RequestContext) {
  const tokenId = randomUUID();
  const now = new Date();
  const session = await Session.create({
    userId,
    currentTokenHash: sha256(tokenId),
    rotatedAt: now,
    expiresAt: new Date(now.getTime() + env.REFRESH_TOKEN_DAYS * DAY),
    userAgent: context.userAgent,
    ip: context.ip,
  });
  return { session, refreshToken: signRefreshToken(session, tokenId) };
}

/**
 * Exchanges a refresh token for a new one. An already-used token means it may
 * have been stolen, so the whole session is revoked. `refreshToken` is absent in
 * the grace window, when another tab has already received the replacement.
 */
export async function rotateSession(
  token: string,
  context: RequestContext,
): Promise<{ session: SessionDocument; refreshToken?: string }> {
  const payload = verifyJwt(token, env.JWT_REFRESH_SECRET);
  const presentedHash = sha256(String(payload.jti));
  const nextTokenId = randomUUID();
  const now = new Date();
  const sessionId = String(payload.sid);

  // Atomic: of several simultaneous requests with the same token, only one can rotate it.
  const rotated = await Session.findOneAndUpdate(
    { _id: sessionId, revokedAt: null, currentTokenHash: presentedHash },
    { currentTokenHash: sha256(nextTokenId), previousTokenHash: presentedHash, rotatedAt: now },
    { returnDocument: 'after' },
  );
  if (rotated && rotated.expiresAt > now) return { session: rotated, refreshToken: signRefreshToken(rotated, nextTokenId) };

  const session = await Session.findOne({ _id: sessionId, revokedAt: null });
  if (!session || session.expiresAt <= now) throw unauthenticated();

  const justRotated =
    session.previousTokenHash === presentedHash && now.getTime() - session.rotatedAt.getTime() < REUSE_GRACE_MS;
  if (justRotated) return { session };

  session.revokedAt = now;
  await session.save();
  await recordAudit(context, {
    action: 'session.refresh_token_reused',
    resourceType: 'session',
    resourceId: session._id,
    changes: { userId: String(session.userId), revoked: true },
  });
  throw unauthenticated();
}

/** Used by logout, which must work even if the access token has already expired. */
export async function revokeByRefreshToken(token: string): Promise<SessionDocument | null> {
  let payload: jwt.JwtPayload;
  try {
    payload = verifyJwt(token, env.JWT_REFRESH_SECRET);
  } catch {
    return null;
  }
  return Session.findOneAndUpdate({ _id: String(payload.sid), revokedAt: null }, { revokedAt: new Date() });
}

export async function revokeUserSessions(userId: Types.ObjectId | string, transaction?: ClientSession): Promise<void> {
  await Session.updateMany({ userId, revokedAt: null }, { revokedAt: new Date() }, { session: transaction });
}

// --- Single-use email tokens ------------------------------------------------

type Purpose = 'verify_email' | 'reset_password';
const EMAIL_TOKEN_LIFETIME: Record<Purpose, number> = { verify_email: 2 * DAY, reset_password: 60 * 60 * 1000 };

export async function issueEmailToken(userId: Types.ObjectId, purpose: Purpose): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await AuthToken.deleteMany({ userId, purpose });
  await AuthToken.create({
    userId,
    purpose,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + EMAIL_TOKEN_LIFETIME[purpose]),
  });
  return token;
}

export async function consumeEmailToken(token: string, purpose: Purpose, session: ClientSession): Promise<Types.ObjectId> {
  const record = await AuthToken.findOneAndDelete({ tokenHash: sha256(token), purpose }, { session });
  if (!record || record.expiresAt <= new Date()) {
    throw new AppError(400, 'INVALID_TOKEN', 'This link is invalid or has expired. Please request a new one.');
  }
  return record.userId;
}
