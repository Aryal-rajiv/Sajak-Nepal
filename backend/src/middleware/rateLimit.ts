import type { Request } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

/*
 * Counters live in memory, so each API instance counts separately. Move to a
 * shared store before running more than one instance.
 *
 * Nepali mobile carriers put many subscribers behind one IP address, so limits
 * per IP are generous and the strict limits are per IP *and* account.
 */
const limiter = (minutes: number, limit: number, keyGenerator?: (req: Request) => string) =>
  rateLimit({
    windowMs: minutes * 60_000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    ...(keyGenerator && { keyGenerator }),
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please wait and try again.' },
      });
    },
  });

const ipAndEmail = (req: Request) => {
  const email: unknown = req.body?.email;
  return `${ipKeyGenerator(req.ip ?? '')}|${typeof email === 'string' ? email.trim().toLowerCase().slice(0, 254) : ''}`;
};

/** Built per app instance so that tests do not share counters. */
export const createRateLimits = () => ({
  api: limiter(1, 300),
  authPerIp: limiter(15, 100),
  login: limiter(15, 10, ipAndEmail),
  emailRequest: limiter(60, 5, ipAndEmail),
  resend: limiter(60, 5, (req) => req.auth?.userId ?? ipKeyGenerator(req.ip ?? '')),
});
export type RateLimits = ReturnType<typeof createRateLimits>;
