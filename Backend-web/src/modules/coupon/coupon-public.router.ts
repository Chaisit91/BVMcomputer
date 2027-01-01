import { Router } from 'express'
import { ValidationError } from '../../lib/errors'
import { ipRateLimit } from '../../middleware/ipRateLimit'
import { optionalCustomerId } from '../../middleware/customerAuthMiddleware'
import { couponService } from './coupon.service'

export const couponPublicRouter = Router()

// No auth needed; when a customer is signed in, their own remaining uses are checked too.
const guesses = ipRateLimit(30, 10 * 60_000, 'ลองโค้ดบ่อยเกินไป กรุณารอสักครู่')
couponPublicRouter.post('/validate', guesses, async (req, res) => {
  const { code, subtotal } = req.body
  if (typeof code !== 'string' || !code.trim()) throw new ValidationError('code is required')
  if (typeof subtotal !== 'number' || subtotal < 0) throw new ValidationError('subtotal must be a non-negative number')
  res.json(await couponService.validate(code, subtotal, optionalCustomerId(req)))
})
