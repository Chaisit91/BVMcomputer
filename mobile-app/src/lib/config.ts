import Constants from 'expo-constants';

/**
 * Where the Backend-web API lives.
 *
 * Set EXPO_PUBLIC_API_URL (in mobile-app/.env) to point at a deployed server.
 * Without it, in development the app talks to port 8080 on the same computer
 * that runs `npx expo start` — Expo tells the phone that computer's LAN
 * address (hostUri), so a phone on the same Wi-Fi reaches the local backend.
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/+$/, '');

  const hostUri = Constants.expoConfig?.hostUri; // e.g. "192.168.1.20:8081"
  const host = hostUri?.split(':')[0];
  return `http://${host || 'localhost'}:8080`;
}

export const API_URL = resolveApiUrl();
export const API_BASE = `${API_URL}/api/public`;

/** The storefront's address, for the 3D view of a build. Without EXPO_PUBLIC_STORE_URL the app leaves that button out. */
export const STORE_URL = process.env.EXPO_PUBLIC_STORE_URL?.replace(/\/+$/, '') || null;
