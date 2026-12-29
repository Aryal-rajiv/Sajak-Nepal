import { emailTokenSchema, forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from '@sajag/shared';
import type { CookieOptions, Request, RequestHandler, Response } from 'express';
import { env, isProduction } from '../config/env.ts';
import { authOf } from '../middleware/auth.ts';
import * as authService from '../services/authService.ts';
import { contextOf, idParam, parse, sendData } from '../utils/http.ts';

const REFRESH_COOKIE = 'sajag_refresh';
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'strict',
  path: '/api/v1/auth',
};

const refreshCookie = (req: Request): string | undefined => {
  const value: unknown = req.cookies[REFRESH_COOKIE];
  return typeof value === 'string' ? value : undefined;
};

function sendSession(
  res: Response,
  { refreshToken, ...body }: { accessToken: string; refreshToken?: string; user: unknown },
  status = 200,
): void {
  if (refreshToken) {
    res.cookie(REFRESH_COOKIE, refreshToken, { ...cookieOptions, maxAge: env.REFRESH_TOKEN_DAYS * 86_400_000 });
  }
  sendData(res, body, status);
}

export const register: RequestHandler = async (req, res) => {
  const user = await authService.register(parse(registerSchema, req.body), contextOf(req));
  sendSession(res, await authService.startSession(user, contextOf(req)), 201);
};

export const login: RequestHandler = async (req, res) => {
  sendSession(res, await authService.login(parse(loginSchema, req.body), contextOf(req)));
};

export const refresh: RequestHandler = async (req, res) => {
  sendSession(res, await authService.refresh(refreshCookie(req), contextOf(req)));
};

export const logout: RequestHandler = async (req, res) => {
  await authService.logout(refreshCookie(req), contextOf(req));
  res.clearCookie(REFRESH_COOKIE, cookieOptions);
  sendData(res, null);
};

export const me: RequestHandler = async (req, res) => {
  sendData(res, await authService.getSelf(authOf(req).userId));
};

export const resendVerification: RequestHandler = async (req, res) => {
  await authService.resendVerification(authOf(req).userId);
  sendData(res, null, 202);
};

export const verifyEmail: RequestHandler = async (req, res) => {
  await authService.verifyEmail(parse(emailTokenSchema, req.body).token, contextOf(req));
  sendData(res, null);
};

export const forgotPassword: RequestHandler = (req, res) => {
  const { email } = parse(forgotPasswordSchema, req.body);
  // Not awaited, so neither the answer nor its timing reveals whether the account exists.
  authService.requestPasswordReset(email).catch((error: unknown) => {
    req.log.error({ err: error }, 'Password reset request failed');
  });
  sendData(res, null, 202);
};

export const resetPassword: RequestHandler = async (req, res) => {
  const { token, password } = parse(resetPasswordSchema, req.body);
  await authService.resetPassword(token, password, contextOf(req));
  sendData(res, null);
};

export const listSessions: RequestHandler = async (req, res) => {
  sendData(res, await authService.listSessions(authOf(req)));
};

export const revokeSession: RequestHandler = async (req, res) => {
  await authService.revokeSession(idParam(req, 'Session'), contextOf(req));
  sendData(res, null);
};
