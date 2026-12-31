import { useEffect, useRef } from 'react';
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
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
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
 * Renders Google's own "Sign in with Google" button into the returned ref's element —
 * its account picker opens as a real, browser-centered popup instead of One Tap's
 * fixed top-right corner. Trade-off: the button itself is Google's stock look, not
 * ours (One Tap let us keep a custom-styled trigger button; this doesn't).
 */
export function useGoogleSignIn(onSuccess?: () => void, wantsRemember: () => boolean = () => false) {
  const dispatch = useAppDispatch();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendered = useRef(false);

  useEffect(() => {
    const clientId = GOOGLE_CLIENT_ID;
    if (!clientId) {
      console.warn('[google-signin] VITE_GOOGLE_CLIENT_ID is not set — Google sign-in is unavailable.');
      return;
    }
    if (rendered.current) return;
    let cancelled = false;

    loadGsiScript().then(() => {
      if (cancelled || !window.google || !containerRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          const result = await dispatch(loginWithGoogle({ credential: response.credential, remember: wantsRemember() }));
          if (loginWithGoogle.fulfilled.match(result)) onSuccess?.();
        },
      });
      const width = Math.min(400, Math.max(200, containerRef.current.offsetWidth || 400));
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width,
      });
      rendered.current = true;
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return containerRef;
}
