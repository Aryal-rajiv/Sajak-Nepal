import type { LoginInput, Permission, RegisterInput } from '@sajag/shared';
import { hasPermission } from '@sajag/shared';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, createContext, use, useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, type SessionPayload, api, refreshSession, setAccessToken, setSessionLostHandler } from '@/services/api';
import type { CurrentUser } from '@/types/api';

/** Lets visitors who never signed in skip a pointless request on every page load. */
const HINT = 'sajag_has_session';

interface AuthValue {
  user: CurrentUser | null;
  isLoading: boolean;
  can: (permission: Permission) => boolean;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  reloadUser: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [isLoading, setIsLoading] = useState(() => localStorage.getItem(HINT) !== null);

  const clear = useCallback(() => {
    setAccessToken(null);
    localStorage.removeItem(HINT);
    setUser(null);
    // Phones are shared: leave nothing behind for the next person.
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    setSessionLostHandler(clear);
    if (localStorage.getItem(HINT) === null) return;
    refreshSession()
      .then((session) => setUser(session.user))
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.code !== 'NETWORK' && error.code !== 'UNAVAILABLE') clear();
      })
      .finally(() => setIsLoading(false));
  }, [clear]);

  const value = useMemo<AuthValue>(() => {
    const start = async (path: string, body: unknown) => {
      const { data } = await api<SessionPayload>(path, { method: 'POST', body });
      queryClient.clear();
      setAccessToken(data.accessToken);
      localStorage.setItem(HINT, '1');
      setUser(data.user);
    };
    return {
      user,
      isLoading,
      can: (permission) => !!user && hasPermission(user.role, permission),
      login: (input) => start('/auth/login', input),
      register: (input) => start('/auth/register', input),
      logout: async () => {
        await api('/auth/logout', { method: 'POST' });
        clear();
      },
      reloadUser: async () => setUser((await api<CurrentUser>('/auth/me')).data),
    };
  }, [user, isLoading, queryClient, clear]);

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthValue {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
