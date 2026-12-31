import { customerAuthMiddleware, type CustomerAuthenticatedRequest } from './customerAuthMiddleware'
import { ipRateLimit } from './ipRateLimit'

// Every paid AI call needs a customer account, and each account has a daily allowance across all AI features.
// ponytail: counted in this process's memory, so a restart resets it; a table if it ever runs on several instances.
export const aiAccess = [
  customerAuthMiddleware,
  ipRateLimit(50, 24 * 60 * 60_000, 'ใช้ AI ครบโควตาของวันนี้แล้ว กรุณาลองใหม่พรุ่งนี้', (req) => (req as CustomerAuthenticatedRequest).customer!.id),
]
