import type { NextFunction, Request, Response } from 'express'

/**
 * Per-IP sliding-window limit for anonymous public routes. In-memory, like
 * chat-public.router.ts: per process, resets on restart. Behind a reverse
 * proxy, set Express "trust proxy" so req.ip is the visitor, not the proxy.
 */
export function ipRateLimit(maxRequests: number, windowMs: number, message: string) {
  const recentByIp = new Map<string, number[]>()
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip ?? 'unknown'
    const now = Date.now()
    const recent = (recentByIp.get(key) ?? []).filter((t) => now - t < windowMs)
    recent.push(now)
    recentByIp.set(key, recent)
    if (recent.length > maxRequests) {
      res.status(429).json({ message })
      return
    }
    next()
  }
}

/**
 * Slows password guessing: after `maxFailures` wrong answers for one account from one address, further tries are
 * refused until the window passes. Successful sign-ins never count.
 */
export function failedLoginLimit(field: string, maxFailures = 10, windowMs = 15 * 60_000) {
  const failures = new Map<string, number[]>()
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip ?? 'unknown'}|${String(req.body?.[field] ?? '').trim().toLowerCase().slice(0, 200)}`
    const now = Date.now()
    const recent = (failures.get(key) ?? []).filter((t) => now - t < windowMs)
    if (recent.length >= maxFailures) {
      res.status(429).json({ message: 'ใส่รหัสผ่านผิดหลายครั้งเกินไป กรุณาลองใหม่ในอีก 15 นาที' })
      return
    }
    res.on('finish', () => {
      if (res.statusCode === 401) failures.set(key, [...recent, Date.now()])
      else if (res.statusCode < 400) failures.delete(key)
      if (failures.size > 10_000) failures.clear()
    })
    next()
  }
}
