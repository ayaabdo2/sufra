'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, readCookie } from './api';
import { TOKEN_COOKIE, USER_COOKIE } from './config';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'customer' | 'staff' | 'courier' | 'admin';
  area?: string | null;
  avatarColor?: string;
}

interface AuthCtx {
  user: User | null;
  token: string | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string, area?: string) => Promise<User>;
  logout: () => void;
}

const Ctx = createContext<AuthCtx>(null as any);

/**
 * The JWT lives in a cookie (7 days) so that:
 *  - client components can send it as a Bearer token / socket.io auth
 *  - SSR pages (notifications, payment receipt) can read it on the server with cookies()
 */
function save(token: string | null, user: User | null) {
  const max = token ? 60 * 60 * 24 * 7 : 0;
  document.cookie = `${TOKEN_COOKIE}=${token ?? ''}; path=/; max-age=${max}; samesite=lax`;
  document.cookie = `${USER_COOKIE}=${encodeURIComponent(JSON.stringify(user))}; path=/; max-age=${max}; samesite=lax`;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const t = readCookie(TOKEN_COOKIE);
    if (t) {
      setToken(t);
      try {
        setUser(JSON.parse(readCookie(USER_COOKIE) ?? 'null'));
      } catch {
        /* ignore */
      }
    }
    setReady(true);
  }, []);

  const finish = useCallback((res: { accessToken: string; user: User }) => {
    save(res.accessToken, res.user);
    setToken(res.accessToken);
    setUser(res.user);
    return res.user;
  }, []);

  const login = useCallback(async (email: string, password: string) => finish(await api('/api/auth/login', { method: 'POST', json: { email, password } })), [finish]);
  const register = useCallback(
    async (name: string, email: string, password: string, area?: string) =>
      finish(await api('/api/auth/register', { method: 'POST', json: { name, email, password, area: area || undefined } })),
    [finish],
  );
  const logout = useCallback(() => {
    save(null, null);
    setToken(null);
    setUser(null);
  }, []);

  return <Ctx.Provider value={{ user, token, ready, login, register, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
