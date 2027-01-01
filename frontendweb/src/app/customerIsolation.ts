import type { Middleware, Reducer, UnknownAction } from '@reduxjs/toolkit';
import { clearBuild } from '../features/build/buildStorage';

/*
 * One computer, several customers: once the signed-in customer leaves (logout, expired session, another
 * account), nothing of theirs may stay behind. A guest signing in keeps what they were doing.
 */

/** Slices holding one customer's data. The cart has its own per-customer storage (cartStorage.ts). */
const PERSONAL = [
  'account', 'address', 'cartRecommendation', 'chat', 'checkout', 'order', 'orderHistory',
  'paymentMethod', 'taxAddress', 'upgrade', 'upgradeAnalysis', 'wishlist',
];

type WithAuth = { auth: { user: { id: string } | null } };

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the store's reducer goes in and comes out with its own type
export function forgetPreviousCustomer<R extends Reducer<any, any, any>>(reducer: R): R {
  return ((state, action) => {
    const next = reducer(state, action);
    const before = (state as WithAuth | undefined)?.auth.user?.id;
    if (!before || before === next.auth.user?.id) return next;
    const wiped = { ...next };
    for (const name of PERSONAL) wiped[name] = undefined; // undefined = the slice starts over
    return reducer(wiped, { type: 'auth/customerLeft' });
  }) as R;
}

/** Also drops a reply that was asked for by a customer who has since left, and their saved PC build. */
export const customerGuard: Middleware<object, WithAuth> = (api) => {
  const askedBy = new Map<string, string>();
  return (next) => (action) => {
    const before = api.getState().auth.user?.id;
    const { type, meta } = action as UnknownAction & { meta?: { requestId?: string; requestStatus?: string } };
    if (meta?.requestId && PERSONAL.includes(type.split('/')[0])) {
      if (meta.requestStatus === 'pending') {
        if (before) askedBy.set(meta.requestId, before);
      } else {
        const owner = askedBy.get(meta.requestId);
        askedBy.delete(meta.requestId);
        if (owner && owner !== before) return action;
      }
    }
    const result = next(action);
    if (before && before !== api.getState().auth.user?.id) clearBuild();
    return result;
  };
};
