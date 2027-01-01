import { apiGet, apiPost, mockDelay, withMockFallback } from './request';
import { loadSession } from './authSession';
import type { AuthUser, ForgotPasswordResponse, LoginRequest, LoginResponse, RegisterRequest } from '../types/api';

/** POST /auth/login — mock accepts any email/password so the UI can be built without a backend. */
export function login(request: LoginRequest): Promise<LoginResponse> {
  return withMockFallback(
    'POST /auth/login',
    () => apiPost<LoginResponse>('/auth/login', request),
    async () => {
      await mockDelay(500);
      return {
        user: { id: 'mock-user', email: request.email, name: request.email.split('@')[0] },
        token: 'mock-token',
      };
    },
  );
}

/**
 * POST /auth/register — creates the account and returns the signed-in user (409 + { message } when the
 * email is already taken). The mock accepts anything so the UI can be built without a backend.
 */
export function register(request: RegisterRequest): Promise<LoginResponse> {
  return withMockFallback(
    'POST /auth/register',
    () => apiPost<LoginResponse>('/auth/register', request),
    async () => {
      await mockDelay(600);
      return { user: { id: 'mock-user', email: request.email, name: request.name }, token: 'mock-token' };
    },
  );
}

/** POST /auth/google — `credential` is the ID token from Google Identity Services. */
export function loginWithGoogle(credential: string, remember = false): Promise<LoginResponse> {
  return withMockFallback(
    'POST /auth/google',
    () => apiPost<LoginResponse>('/auth/google', { credential, remember }),
    async () => {
      await mockDelay(500);
      return { user: { id: 'mock-google-user', email: 'demo@gmail.com', name: 'Demo Google User' }, token: 'mock-token' };
    },
  );
}

/**
 * POST /auth/forgot-password — asks the backend to email a reset link. Always resolves with the
 * backend's generic message, whether or not the email matched an account.
 */
export function requestPasswordReset(email: string): Promise<ForgotPasswordResponse> {
  return withMockFallback(
    'POST /auth/forgot-password',
    () => apiPost<ForgotPasswordResponse>('/auth/forgot-password', { email }),
    async () => {
      await mockDelay(500);
      return { message: 'หากอีเมลนี้มีอยู่ในระบบ เราได้ส่งคำแนะนำในการเข้าสู่ระบบไปให้แล้ว กรุณาตรวจสอบกล่องข้อความ' };
    },
  );
}

/** POST /auth/reset-password — sets a new password from the emailed link's token. */
export function resetPassword(token: string, newPassword: string): Promise<void> {
  return withMockFallback(
    'POST /auth/reset-password',
    () => apiPost<void>('/auth/reset-password', { token, newPassword }),
    async () => {
      await mockDelay(500);
    },
  );
}

/** POST /auth/verify-email — the token from the link in the verification email. */
export function verifyEmail(token: string): Promise<void> {
  return withMockFallback('POST /auth/verify-email', () => apiPost<void>('/auth/verify-email', { token }), () => mockDelay(300));
}

/** POST /auth/resend-verification — sends the signed-in customer a new link. */
export function resendVerification(): Promise<void> {
  return withMockFallback('POST /auth/resend-verification', () => apiPost<void>('/auth/resend-verification'), () => mockDelay(300));
}

/** POST /auth/logout — invalidates the server session/cookie. */
export function logout(): Promise<void> {
  return withMockFallback(
    'POST /auth/logout',
    () => apiPost<void>('/auth/logout'),
    () => undefined,
  );
}

/** GET /auth/me — the logged-in user, used to restore a session on page load. */
export function getCurrentUser(): Promise<AuthUser> {
  return withMockFallback(
    'GET /auth/me',
    // The backend wraps this one in { user: ... } just like login/register/google — unwrap it here
    // so restoreSession() gets the same flat AuthUser shape as every other auth thunk.
    () => apiGet<{ user: AuthUser }>('/auth/me').then((response) => response.user),
    () => {
      const session = loadSession();
      if (!session) throw new Error('No mock session');
      return session.user;
    },
  );
}
