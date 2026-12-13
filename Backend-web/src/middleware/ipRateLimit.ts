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
