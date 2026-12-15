import { useCallback, useRef } from 'react';
import { useAppDispatch } from '../app/hooks';
import { GOOGLE_CLIENT_ID } from '../api/config';
import { loginWithGoogle } from '../features/auth/authSlice';

// Minimal shape of the bits of Google Identity Services this hook uses —
// not worth a full @types package for one button.
declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: { client_id: string; callback: (response: { credential: string }) => void }) => void;
          prompt: () => void;
        };
      };
    };
  }
}

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

function loadGsiScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
  if (existing) {
    return new Promise((resolve) => existing.addEventListener('load', () => resolve(), { once: true }));
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services'));
    document.head.appendChild(script);
  });
}

/**
 * Triggers Google's "One Tap" sign-in prompt from a regular button click, so our own custom-styled
 * "เข้าสู่ระบบด้วย Google" buttons (login dialog, register page) keep their look instead of being
 * replaced by Google's own rendered button.
 *
 * ponytail: One Tap can decline to show (recently dismissed, third-party cookies blocked, no FedCM
 * support) with no error — if that turns out to matter, swap to rendering Google's own button
 * (`renderButton`), which always works but can't be restyled.
 */
export function useGoogleSignIn(onSuccess?: () => void) {
  const dispatch = useAppDispatch();
  const initialized = useRef(false);

  return useCallback(async () => {
    if (!GOOGLE_CLIENT_ID) {
      console.warn('[google-signin] VITE_GOOGLE_CLIENT_ID is not set — Google sign-in is unavailable.');
      return;
    }
    await loadGsiScript();
    if (!window.google) return;

    if (!initialized.current) {
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          const result = await dispatch(loginWithGoogle(response.credential));
          if (loginWithGoogle.fulfilled.match(result)) onSuccess?.();
        },
      });
      initialized.current = true;
    }
    window.google.accounts.id.prompt();
  }, [dispatch, onSuccess]);
}
