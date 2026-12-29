import { type Permission, hasPermission } from '@sajag/shared';
import type { Request, RequestHandler } from 'express';
import { env } from '../config/env.ts';
import { authenticate } from '../services/authService.ts';
import type { AuthContext } from '../types/context.ts';
import { forbidden, unauthenticated } from '../utils/errors.ts';

function bearerToken(req: Request): string | undefined {
  return /^Bearer (\S+)$/.exec(req.get('authorization') ?? '')?.[1];
}

/** For public endpoints that show more to signed-in users. A bad token is still an error. */
export const optionalAuth: RequestHandler = async (req, _res, next) => {
  const token = bearerToken(req);
  if (token) req.auth = await authenticate(token);
  next();
};

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = bearerToken(req);
  if (!token) throw unauthenticated();
  req.auth = await authenticate(token);
  next();
};

export const requirePermission = (permission: Permission): RequestHandler[] => [
  requireAuth,
  (req, _res, next) => {
    if (!hasPermission(authOf(req).role, permission)) throw forbidden();
    next();
  },
];

/** The signed-in user, inside a route already protected by requireAuth. */
export function authOf(req: Request): AuthContext {
  if (!req.auth) throw unauthenticated();
  return req.auth;
}

/** Guards the endpoints that rely on a cookie against cross-site requests (CSRF). */
export const requireSameOrigin: RequestHandler = (req, _res, next) => {
  const origin = req.get('origin');
  if (origin && origin !== env.FRONTEND_URL) throw forbidden();
  next();
};
