import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, setSessionToken, setUnauthorizedHandler } from '../lib/api';
import type { AuthUser } from '../lib/types';

const TOKEN_KEY = 'bvm_session_token';
const USER_KEY = 'bvm_session_user';

/** The parts picked in the PC builder. Forgotten when the customer leaves, as on the web. */
export const BUILD_KEY = 'bvm_build';

interface AuthState {
  user: AuthUser | null;
  /** False until the saved session has been read from secure storage. */
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (body: { name: string; email: string; phone: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  /** After the customer edits their name or picture. */
  updateUser: (changes: Partial<AuthUser>) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  const clear = useCallback(async () => {
    setSessionToken(null);
    setUser(null);
    await Promise.all([SecureStore.deleteItemAsync(TOKEN_KEY), SecureStore.deleteItemAsync(USER_KEY), AsyncStorage.removeItem(BUILD_KEY)]);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [token, saved] = await Promise.all([SecureStore.getItemAsync(TOKEN_KEY), SecureStore.getItemAsync(USER_KEY)]);
        if (token && saved) {
          setSessionToken(token);
          setUser(JSON.parse(saved) as AuthUser);
        }
      } catch {
        // A broken saved session just means signing in again.
      } finally {
        setReady(true);
      }
    })();
    setUnauthorizedHandler(() => void clear());
    return () => setUnauthorizedHandler(null);
  }, [clear]);

  const save = useCallback(async (res: { user: AuthUser; token?: string }) => {
    if (!res.token) throw new Error('เซิร์ฟเวอร์ไม่ได้ส่งข้อมูลการเข้าสู่ระบบกลับมา (อัปเดต Backend-web เป็นเวอร์ชันล่าสุด)');
    setSessionToken(res.token);
    setUser(res.user);
    await Promise.all([
      SecureStore.setItemAsync(TOKEN_KEY, res.token),
      SecureStore.setItemAsync(USER_KEY, JSON.stringify(res.user)),
    ]);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      ready,
      login: async (email, password) => save(await api.login(email.trim(), password)),
      register: async (body) => save(await api.register({ ...body, email: body.email.trim() })),
      logout: async () => {
        // Ends the session on the server too; offline, signing out of this phone still works.
        await api.logout().catch(() => {});
        await clear();
      },
      updateUser: (changes) => {
        if (!user) return;
        const next = { ...user, ...changes };
        setUser(next);
        SecureStore.setItemAsync(USER_KEY, JSON.stringify(next)).catch(() => {});
      },
    }),
    [user, ready, save, clear],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
