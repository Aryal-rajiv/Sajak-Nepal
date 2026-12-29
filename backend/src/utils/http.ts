import type { Request, Response } from 'express';
import type { z } from 'zod';
import { objectIdSchema } from '@sajag/shared';
import type { RequestContext } from '../types/context.ts';
import { AppError, notFound } from './errors.ts';

/** Validates untrusted input and returns the parsed value, or throws a 400. */
export function parse<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;
  throw new AppError(
    400,
    'VALIDATION_ERROR',
    'Some of the information provided is not valid.',
    result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
  );
}

export function idParam(req: Request, what: string): string {
  const result = objectIdSchema.safeParse(req.params.id);
  if (!result.success) throw notFound(what);
  return result.data;
}

export function contextOf(req: Request): RequestContext {
  return {
    actorId: req.auth?.userId,
    organizationId: req.auth?.organizationId,
    ip: req.ip,
    userAgent: req.get('user-agent')?.slice(0, 300),
    requestId: String(req.id),
  };
}

export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
}

export function sendData(res: Response, data: unknown, status = 200): void {
  res.status(status).json({ success: true, data });
}

export function sendPage(res: Response, { items, page, limit, total }: Page<unknown>): void {
  res.json({ success: true, data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
}

export const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
