import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError, conflict, notFound } from '../utils/errors.ts';

export const notFoundHandler: RequestHandler = () => {
  throw notFound('Endpoint');
};

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const { code, type, keyPattern } = (error ?? {}) as { code?: unknown; type?: unknown; keyPattern?: Record<string, unknown> };
  if (code === 11000) {
    // Two requests raced past the friendly check; the unique index caught it.
    if (keyPattern?.email) return conflict('EMAIL_TAKEN', 'An account with this email already exists.');
    if (keyPattern?.representativeId) {
      return conflict('APPLICATION_PENDING', 'You already have an application waiting for review.');
    }
    return conflict('DUPLICATE', 'This record already exists.');
  }
  if (type === 'entity.parse.failed') return new AppError(400, 'INVALID_JSON', 'The request body is not valid JSON.');
  if (type === 'entity.too.large') return new AppError(413, 'TOO_LARGE', 'The request is too large.');
  return new AppError(500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.');
}

export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);
  const appError = toAppError(error);
  if (appError.status >= 500) req.log.error({ err: error }, 'Unhandled error');
  const { status, code, message, details } = appError;
  res.status(status).json({ success: false, error: { code, message, ...(details && { details }) } });
};
