import type { NextFunction, Request, Response } from 'express'
import { forgetAdmins } from '../middleware/authMiddleware'

// Storefront lists are the same for every visitor, so they are kept in memory: fresh for 30 s, then
// served as-is while a new copy loads in the background (up to 10 min old). Any write through the API
// that can change them empties the cache at once, so an admin's edit or a new order shows immediately.
// ponytail: per-process memory; with several backend instances the others catch up within 30 s — move to Redis if that matters.
const FRESH_MS = 30_000
const STALE_MS = 10 * 60_000
const MAX_ENTRIES = 1000
/** For admin lists: staff work from these numbers, so an old copy is shown for two minutes at most. */
export const ADMIN_STALE_MS = 2 * 60_000

interface Entry { value: Promise<unknown>; at: number; refreshing: boolean }
const entries = new Map<string, Entry>()

/** `Cache-Control: no-cache` on the request skips the cache (the test suites write straight to the database). */
export function cached<T>(req: Request, key: string, load: () => Promise<T>, staleMs = STALE_MS): Promise<T> {
  // Honoured for the test suites only: a visitor must not be able to force database work.
  if (process.env.NODE_ENV !== 'production' && req.headers['cache-control']?.includes('no-cache')) return load()
  const hit = entries.get(key)
  const age = hit ? Date.now() - hit.at : Infinity
  if (hit && age < staleMs) {
    if (age >= FRESH_MS && !hit.refreshing) {
      hit.refreshing = true
      load().then(
        // Dropped if the cache was emptied meanwhile: this copy may predate the write.
        (value) => { if (entries.get(key) === hit) entries.set(key, { value: Promise.resolve(value), at: Date.now(), refreshing: false }) },
        () => { hit.refreshing = false },
      )
    }
    return hit.value as Promise<T>
  }
  if (entries.size >= MAX_ENTRIES) entries.clear()
  // Stored before it settles, so visitors arriving together share one query.
  const entry: Entry = { value: load(), at: Date.now(), refreshing: false }
  entries.set(key, entry)
  // "Not found" is not kept: made-up ids would push everyone's real entries out.
  const forget = () => { if (entries.get(key) === entry) entries.delete(key) }
  entry.value.then((value) => value ?? forget(), forget)
  return entry.value as Promise<T>
}

const UNRELATED = /^\/api\/(auth|admins|chats|announcements|public\/(auth|support|wishlist|build|upgrade|coupons|products\/cart-check|articles\/[^/]+\/view|admin-password-setup|account\/(addresses|tax-addresses|payment-methods)))\b/i

/** Empties the cache right before a successful write is answered, so the caller's next read is up to date. */
export function clearCacheOnWrite(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
  const accounts = /^\/api\/(admins|auth|public\/admin-password-setup)\b/i.test(req.path)
  if (!accounts && UNRELATED.test(req.path)) return next()
  const end = res.end.bind(res) as (...args: unknown[]) => Response
  res.end = ((...args: unknown[]) => {
    if (res.statusCode < 400) {
      if (accounts) forgetAdmins()
      else entries.clear()
    }
    return end(...args)
  }) as typeof res.end
  next()
}
