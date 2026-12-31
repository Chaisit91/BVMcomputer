import { createAsyncThunk, createSlice, isAnyOf, type PayloadAction } from '@reduxjs/toolkit';
import * as authApi from '../../api/authApi';
import { clearSession, loadSession, saveSession, sessionOpenElsewhere } from '../../api/authSession';
import { getErrorMessage, toApiError } from '../../api/apiError';
import type { AuthUser, LoginRequest, RegisterRequest, RequestStatus } from '../../types/api';

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  /** Kept alongside `user` because the account menu only needs the email. */
  email: string | null;
  loginStatus: RequestStatus;
  loginError: string | null;
  registerStatus: RequestStatus;
  registerError: string | null;
  /**
   * A page asked for the login dialog to be open (e.g. "เข้าสู่ระบบ" on the sign-up page). The header's account
   * menu reads this while rendering and opens the dialog; closing the dialog clears it. Not persisted.
   */
  loginRequested: boolean;
  /** Startup check of the stored session against GET /auth/me. */
  sessionStatus: RequestStatus;
}

// Show the stored user immediately on page load; restoreSession() then confirms it with the backend.
const storedUser = loadSession()?.user ?? null;

const initialState: AuthState = {
  user: storedUser,
  isAuthenticated: storedUser !== null,
  email: storedUser?.email ?? null,
  loginStatus: 'idle',
  loginError: null,
  registerStatus: 'idle',
  registerError: null,
  loginRequested: false,
  sessionStatus: 'idle',
};

export const loginUser = createAsyncThunk<AuthUser, LoginRequest, { rejectValue: string }>(
  'auth/login',
  async (request, { rejectWithValue }) => {
    try {
      const { user, token } = await authApi.login(request);
      saveSession({ token: token ?? null, user }, request.remember);
      return user;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

/**
 * Create an account. The backend signs the new customer in (session cookie + user), so on success this
 * behaves exactly like a login: the session is stored for this tab and the user becomes the signed-in one.
 */
export const registerUser = createAsyncThunk<AuthUser, RegisterRequest, { rejectValue: string }>(
  'auth/register',
  async (request, { rejectWithValue }) => {
    try {
      const { user, token } = await authApi.register(request);
      saveSession({ token: token ?? null, user }, false);
      return user;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

/** `credential` is the ID token Google Identity Services hands back after the person picks an account. */
export const loginWithGoogle = createAsyncThunk<AuthUser, { credential: string; remember: boolean }, { rejectValue: string }>(
  'auth/loginWithGoogle',
  async ({ credential, remember }, { rejectWithValue }) => {
    try {
      const { user, token } = await authApi.loginWithGoogle(credential, remember);
      saveSession({ token: token ?? null, user }, remember);
      return user;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

/**
 * Matches every way of becoming the signed-in customer (login, registration, Google). Slices that hold
 * one customer's data reset on this, so a newly signed-in customer never sees the previous one's.
 */
export const signedIn = isAnyOf(loginUser.fulfilled, registerUser.fulfilled, loginWithGoogle.fulfilled);

export const logoutUser = createAsyncThunk('auth/logout', async () => {
  try {
    await authApi.logout();
  } catch (error) {
    // The server's cookie is still valid, so showing "signed out" would be untrue on a shared computer.
    window.alert('ออกจากระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    throw error;
  }
  clearSession();
});

/** Called once on app start: verifies the stored session is still valid server-side. */
export const restoreSession = createAsyncThunk<AuthUser | null, void, { state: { auth: AuthState } }>(
  'auth/restoreSession',
  async () => {
    const startedAs = loadSession()?.user.id;
    const stored = startedAs !== undefined;
    // A logout or another sign-in while the backend was answering wins over the answer.
    const changed = () => stored && loadSession()?.user.id !== startedAs;
    if (!stored && !sessionOpenElsewhere()) return null;
    try {
      const user = await authApi.getCurrentUser();
      if (changed()) return loadSession()?.user ?? null;
      if (!stored) saveSession({ token: null, user }, false);
      return user;
    } catch (error) {
      if (changed()) return loadSession()?.user ?? null;
      // Only a refusal ends the session: a backend that is restarting or slow must not sign anyone out.
      const { status } = toApiError(error);
      if (status !== 401 && status !== 403) return loadSession()?.user ?? null;
      clearSession();
      return null;
    }
  },
  // Only once per page load (StrictMode runs mount effects twice in dev).
  { condition: (_, { getState }) => getState().auth.sessionStatus === 'idle' },
);

function setUser(state: AuthState, user: AuthUser | null) {
  state.user = user;
  state.isAuthenticated = user !== null;
  state.email = user?.email ?? null;
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    /** Dispatched by the axios client (which also clears storage) when the backend answers 401. */
    sessionExpired: (state) => {
      setUser(state, null);
    },
    clearLoginError: (state) => {
      state.loginStatus = 'idle';
      state.loginError = null;
    },
    requestLogin: (state) => {
      state.loginRequested = true;
    },
    clearLoginRequest: (state) => {
      state.loginRequested = false;
    },
    clearRegisterError: (state) => {
      state.registerStatus = 'idle';
      state.registerError = null;
    },
    /** After the customer edits their profile, keep the signed-in user's display details current. */
    updateAuthUser: (state, action: PayloadAction<Partial<Omit<AuthUser, 'id'>>>) => {
      if (state.user) setUser(state, { ...state.user, ...action.payload });
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => {
        state.loginStatus = 'loading';
        state.loginError = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loginStatus = 'succeeded';
        state.loginRequested = false;
        setUser(state, action.payload);
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loginStatus = 'failed';
        state.loginError = action.payload ?? 'เข้าสู่ระบบไม่สำเร็จ';
      })
      .addCase(registerUser.pending, (state) => {
        state.registerStatus = 'loading';
        state.registerError = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.registerStatus = 'succeeded';
        setUser(state, action.payload);
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.registerStatus = 'failed';
        state.registerError = action.payload ?? 'สมัครสมาชิกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง';
      })
      .addCase(loginWithGoogle.pending, (state) => {
        state.loginStatus = 'loading';
        state.loginError = null;
      })
      .addCase(loginWithGoogle.fulfilled, (state, action) => {
        state.loginStatus = 'succeeded';
        state.loginRequested = false;
        setUser(state, action.payload);
      })
      .addCase(loginWithGoogle.rejected, (state, action) => {
        state.loginStatus = 'failed';
        state.loginError = action.payload ?? 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ';
      })
      .addCase(logoutUser.fulfilled, (state) => {
        setUser(state, null);
        state.loginStatus = 'idle';
      })
      .addCase(restoreSession.pending, (state) => {
        state.sessionStatus = 'loading';
      })
      .addCase(restoreSession.fulfilled, (state, action) => {
        state.sessionStatus = 'succeeded';
        // A sign-in that finished while the check was in flight wins over a stale "no session".
        const signedInMeanwhile = state.loginStatus === 'succeeded' || state.registerStatus === 'succeeded';
        if (action.payload || !signedInMeanwhile) setUser(state, action.payload);
        // A page that needs an account may have asked for the login dialog before this answer came.
        if (action.payload) state.loginRequested = false;
      });
  },
});

export const { sessionExpired, clearLoginError, clearRegisterError, requestLogin, clearLoginRequest, updateAuthUser } = authSlice.actions;
export default authSlice.reducer;
