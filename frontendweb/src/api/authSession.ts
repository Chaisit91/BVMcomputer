import type { AuthUser } from '../types/api';

interface StoredSession {
  token: string | null;
  user: AuthUser;
  /** Which `npm run dev` run saved it (dev only) — see isFromAnotherDevRun. */
  devRunId?: string;
}

const KEY = 'bvm.session';
// Set while a not-remembered sign-in is open in some tab, so a new tab knows to ask the backend who is signed
// in (the session cookie is shared by every tab; sessionStorage isn't). Holds no customer data.
const OPEN_ELSEWHERE_KEY = 'bvm.session.open';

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

/** No session stored in this tab, but one was opened in another tab of this browser. */
export function sessionOpenElsewhere(): boolean {
  try {
    return window.localStorage.getItem(OPEN_ELSEWHERE_KEY) === (__DEV_RUN_ID__ || '1');
  } catch {
    return false;
  }
}

export function saveSession(session: StoredSession, remember: boolean): void {
  clearSession();
  try {
    const stored: StoredSession = __DEV_RUN_ID__ ? { ...session, devRunId: __DEV_RUN_ID__ } : session;
    (remember ? window.localStorage : window.sessionStorage).setItem(KEY, JSON.stringify(stored));
    if (!remember) window.localStorage.setItem(OPEN_ELSEWHERE_KEY, __DEV_RUN_ID__ || '1');
  } catch {
    // Session just won't survive a reload.
  }
}

export function clearSession(): void {
  for (const store of stores()) {
    try {
      store.removeItem(KEY);
      store.removeItem(OPEN_ELSEWHERE_KEY);
    } catch {
      // Nothing to clear.
    }
  }
}

/** Calls back when another tab has logged out (and not signed straight back in). */
export function onSignedOutElsewhere(callback: () => void): void {
  window.addEventListener('storage', (event) => {
    if ((event.key !== KEY && event.key !== OPEN_ELSEWHERE_KEY) || event.newValue !== null) return;
    if (window.localStorage.getItem(KEY) || window.localStorage.getItem(OPEN_ELSEWHERE_KEY)) return;
    clearSession();
    callback();
  });
}

export function getStoredToken(): string | null {
  return loadSession()?.token ?? null;
}
