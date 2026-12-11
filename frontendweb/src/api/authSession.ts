import type { AuthUser } from '../types/api';

interface StoredSession {
  token: string | null;
  user: AuthUser;
  /** Which `npm run dev` run saved it (dev only) — see isFromAnotherDevRun. */
  devRunId?: string;
}

const KEY = 'bvm.session';

/**
 * Dev only: a session saved during an earlier `npm run dev` run doesn't count, so every dev run
 * starts signed out. Without a backend the mock GET /auth/me can't tell a stale login from a valid
 * one, so without this a test login would stick around forever. Production builds skip the check
 * (__DEV_RUN_ID__ is ''), so "remember me" works as usual and the backend decides validity.
 */
function isFromAnotherDevRun(session: StoredSession): boolean {
  return __DEV_RUN_ID__ !== '' && session.devRunId !== __DEV_RUN_ID__;
}

// "Remember me" keeps the session in localStorage (survives closing the browser);
// otherwise sessionStorage (cleared with the tab). Every access is wrapped — storage
// can throw in private mode or when site data is blocked.
function stores(): Storage[] {
  try {
    return [window.localStorage, window.sessionStorage];
  } catch {
    return [];
  }
}

export function loadSession(): StoredSession | null {
  for (const store of stores()) {
    try {
      const raw = store.getItem(KEY);
      if (!raw) continue;
      const session = JSON.parse(raw) as StoredSession;
      if (isFromAnotherDevRun(session)) {
        store.removeItem(KEY);
        continue;
      }
      return session;
    } catch {
      // Corrupt or inaccessible — treat as logged out.
    }
  }
  return null;
}

export function saveSession(session: StoredSession, remember: boolean): void {
  clearSession();
  try {
    const stored: StoredSession = __DEV_RUN_ID__ ? { ...session, devRunId: __DEV_RUN_ID__ } : session;
    (remember ? window.localStorage : window.sessionStorage).setItem(KEY, JSON.stringify(stored));
  } catch {
    // Session just won't survive a reload.
  }
}

export function clearSession(): void {
  for (const store of stores()) {
    try {
      store.removeItem(KEY);
    } catch {
      // Nothing to clear.
    }
  }
}

export function getStoredToken(): string | null {
  return loadSession()?.token ?? null;
}
