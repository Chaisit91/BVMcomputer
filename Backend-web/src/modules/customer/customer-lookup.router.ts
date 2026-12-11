import { Router } from 'express'
import { ValidationError } from '../../lib/errors'
import { customerService } from './customer.service'

// Separate from customerRouter (which is sales_staff-only) because picking —
// or quick-creating — a customer to link a build/upgrade to is something
// inventory_manager needs too. Deliberately thin: just id/fullName/phone/email,
// not the full customer record sales_staff's CRUD screens expose.
export const customerLookupRouter = Router()

customerLookupRouter.get('/', async (_req, res) => {
  const customers = await customerService.list()
  res.json((customers as any[]).map((c) => ({ id: c.id, fullName: c.fullName, phone: c.phone, email: c.email })))
})

// Quick walk-in creation — username/email are required+unique on Customer
// but meaningless for someone who'll never log in, so generate placeholders
// rather than asking whoever is filling this in to invent them.
customerLookupRouter.post('/', async (req, res) => {
  const { fullName, phone } = req.body
  if (typeof fullName !== 'string' || !fullName.trim()) throw new ValidationError('fullName is required')

  const suffix = Date.now()
  const created = (await customerService.create({
    fullName: fullName.trim(),
    phone: typeof phone === 'string' ? phone : '',
    username: `walkin-${suffix}`,
    email: `walkin-${suffix}@no-email.local`,
  })) as any
  res.status(201).json({ id: created.id, fullName: created.fullName, phone: created.phone, email: created.email })
})
