import type { NextFunction, Request, Response } from 'express'

/** One IPv6 visitor holds a whole /64 of addresses, so those count as one. */
export function clientKey(ip = 'unknown') {
  if (!ip.includes(':') || ip.includes('.')) return ip
  const [head, tail] = ip.split('::')
  const groups = head ? head.split(':') : []
  if (tail !== undefined) {
    const end = tail ? tail.split(':') : []
    groups.push(...Array<string>(Math.max(0, 8 - groups.length - end.length)).fill('0'), ...end)
  }
  return groups.slice(0, 4).join(':')
}

/** Makes room by forgetting the longest-unused keys, never everyone's counts at once. */
function trim(map: Map<string, unknown>) {
  for (const key of map.keys()) {
    if (map.size <= 10_000) return
    map.delete(key)
  }
}

/**
 * Per-IP sliding-window limit for anonymous public routes. In-memory, like
 * chat-public.router.ts: per process, resets on restart. Behind a reverse
 * proxy, set Express "trust proxy" so req.ip is the visitor, not the proxy.
 */
export function ipRateLimit(maxRequests: number, windowMs: number, message: string, keyOf = (req: Request) => clientKey(req.ip), onlyFailures = false) {
  const recentByIp = new Map<string, number[]>()
  return (req: Request, res: Response, next: NextFunction) => {
    const key = keyOf(req)
    const now = Date.now()
    const recent = (recentByIp.get(key) ?? []).filter((t) => now - t < windowMs)
    // Refused requests are not stored, so a flood can't grow the list it is checked against.
    if (recent.length >= maxRequests) {
      res.status(429).json({ message })
      return
    }
    recent.push(now)
    recentByIp.delete(key) // re-inserted, so trim() drops the idle ones first
    recentByIp.set(key, recent)
    trim(recentByIp)
    if (onlyFailures)
      res.on('finish', () => {
        if (res.statusCode !== 401) recent.splice(recent.indexOf(now), 1)
      })
    next()
  }
}

/**
 * Slows password guessing: after `maxFailures` wrong answers for one account from one address, further tries are
 * refused until the window passes. Successful sign-ins never count.
 */
export function failedLoginLimit(field: string, maxFailures = 10, windowMs = 15 * 60_000) {
  const failures = new Map<string, number[]>()
  // One address trying a password or two on many accounts is stopped by its own, higher, count.
  const perAddress = ipRateLimit(100, windowMs, 'พยายามเข้าสู่ระบบผิดหลายครั้งเกินไป กรุณาลองใหม่ในอีก 15 นาที', undefined, true)
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${clientKey(req.ip)}|${String(req.body?.[field] ?? '').trim().toLowerCase().slice(0, 200)}`
    const now = Date.now()
    const recent = (failures.get(key) ?? []).filter((t) => now - t < windowMs)
    if (recent.length >= maxFailures) {
      res.status(429).json({ message: 'ใส่รหัสผ่านผิดหลายครั้งเกินไป กรุณาลองใหม่ในอีก 15 นาที' })
      return
    }
    // Counted before the password is checked: tries sent all at once must not slip through together.
    failures.delete(key)
    failures.set(key, [...recent, now])
    res.on('finish', () => {
      if (res.statusCode < 400) failures.delete(key)
      else if (res.statusCode !== 401) {
        const list = failures.get(key) ?? []
        const at = list.indexOf(now)
        if (at >= 0) list.splice(at, 1)
      }
      trim(failures)
    })
    perAddress(req, res, next)
  }
}
