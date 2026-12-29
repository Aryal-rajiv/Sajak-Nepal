import type { CurrentUser } from '@/types/api';

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly details: { path: string; message: string }[] = [],
  ) {
    super(message);
  }
}

/** Kept in memory only, never in localStorage, so injected scripts cannot find it later. */
let accessToken: string | null = null;
export const setAccessToken = (token: string | null) => {
  accessToken = token;
};

let onSessionLost = () => {};
export const setSessionLostHandler = (handler: () => void) => {
  onSessionLost = handler;
};

interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
}
interface Result<T> {
  data: T;
  meta?: PageMeta;
}

async function send<T>(path: string, { method = 'GET', body }: Options): Promise<Result<T>> {
  let response: Response;
  let payload: { success?: boolean; data?: T; meta?: PageMeta; error?: { code: string; message: string; details?: [] } } | null;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      credentials: 'same-origin',
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(45_000),
    });
    payload = await response.json().catch(() => null);
  } catch {
    throw new ApiError('NETWORK', 'Could not reach the server.');
  }
  // Only an explicit confirmation from our API counts as success.
  if (!response.ok || !payload?.success) {
    throw new ApiError(payload?.error?.code ?? 'UNAVAILABLE', payload?.error?.message ?? 'Unavailable', payload?.error?.details);
  }
  return { data: payload.data as T, meta: payload.meta };
}

export interface SessionPayload {
  accessToken: string;
  user: CurrentUser;
}

let refreshing: Promise<SessionPayload> | null = null;
/** Several requests may find the token expired at once; they share one refresh. */
export function refreshSession(): Promise<SessionPayload> {
  refreshing ??= send<SessionPayload>('/auth/refresh', { method: 'POST' })
    .then(({ data }) => {
      setAccessToken(data.accessToken);
      return data;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export async function api<T>(path: string, options: Options = {}): Promise<Result<T>> {
  try {
    return await send<T>(path, options);
  } catch (error) {
    if (!(error instanceof ApiError) || error.code !== 'UNAUTHENTICATED' || !accessToken) throw error;
  }
  try {
    await refreshSession();
  } catch (error) {
    // Being offline is not the same as being signed out.
    if (error instanceof ApiError && ['UNAUTHENTICATED', 'ACCOUNT_SUSPENDED'].includes(error.code)) onSessionLost();
    throw error;
  }
  return send<T>(path, options);
}

export function queryString(params: Record<string, string | number | undefined>): string {
  const entries = Object.entries(params).flatMap(([key, value]) => (value ? [[key, String(value)]] : []));
  return entries.length ? `?${new URLSearchParams(entries)}` : '';
}
