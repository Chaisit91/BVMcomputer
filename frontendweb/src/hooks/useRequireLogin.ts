import { useStore } from 'react-redux';
import { useAppDispatch } from '../app/hooks';
import type { RootState } from '../app/store';
import { requestLogin } from '../features/auth/authSlice';

/**
 * For actions that need an account (add to cart, buy now, checkout). Returns a check to call at the start of
 * the handler: true when signed in; otherwise it opens the existing login dialog and returns false, and the
 * handler should stop. Nothing is queued to run after login — the visitor stays where they were and presses
 * the button again, so nothing can be added or ordered twice.
 */
export function useRequireLogin() {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();

  return () => {
    // Read the store at call time (not a value captured at render), so a login a moment ago counts.
    if (store.getState().auth.isAuthenticated) return true;
    dispatch(requestLogin());
    return false;
  };
}
