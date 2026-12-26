import type { NextFunction, Response } from 'express'
import type { AuthenticatedRequest } from './authMiddleware'

/** Sales choose parts for custom builds and upgrades, so they may read product lists; never change them or see cost prices. */
export function salesReadProducts(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (req.user?.role !== 'sales_staff') return next()
  if (req.method !== 'GET') {
    res.status(403).json({ message: 'Forbidden' })
    return
  }
  const json = res.json.bind(res)
  const hideCost = <T,>(row: T) => (row && typeof row === 'object' ? { ...row, costPrice: undefined } : row)
  res.json = (body) => json(Array.isArray(body) ? body.map(hideCost) : hideCost(body))
  next()
}

// super_admin always passes, matching the RBAC rule agreed for admin-web:
// only super_admin sees/does everything, everyone else is scoped to their roles.
export function requireRole(...roles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ message: 'Unauthorized' })
      return
    }
    if (req.user.role !== 'super_admin' && !roles.includes(req.user.role)) {
      res.status(403).json({ message: 'Forbidden' })
      return
    }
    next()
  }
}
