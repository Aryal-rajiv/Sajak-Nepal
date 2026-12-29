import type { Role } from '@sajag/shared';

/** Who is acting and from where; recorded with every audited action. */
export interface RequestContext {
  actorId?: string;
  organizationId?: string;
  ip?: string;
  userAgent?: string;
  requestId?: string;
}

export interface AuthContext {
  userId: string;
  sessionId: string;
  role: Role;
  organizationId?: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}
