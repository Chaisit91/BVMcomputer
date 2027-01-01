import { Router } from 'express'
import { prisma } from '../../lib/prisma'
import type { AuthenticatedRequest } from '../../middleware/authMiddleware'
import { customerService } from './customer.service'

export const customerRouter = Router()

customerRouter.get('/', async (req, res) => {
  res.json(await customerService.list())
})

customerRouter.get('/:id', async (req, res) => {
  const item = await customerService.getById(req.params.id)
  if (!item) {
    res.status(404).json({ message: 'Not found' })
    return
  }
  res.json(item)
})

customerRouter.post('/', async (req, res) => {
  res.status(201).json(await customerService.create(req.body))
})

customerRouter.put('/:id', async (req: AuthenticatedRequest, res) => {
  // Whoever controls the sign-in address can take the account with "forgot password", so for an account
  // that can sign in, only a super admin changes it.
  const email = req.body?.email
  if (typeof email === 'string' && req.user?.role !== 'super_admin') {
    const account = await prisma.customer.findUnique({ where: { id: String(req.params.id) }, select: { email: true, passwordHash: true, googleId: true } })
    if (account && (account.passwordHash || account.googleId) && account.email.toLowerCase() !== email.trim().toLowerCase()) {
      res.status(403).json({ message: 'บัญชีนี้ลูกค้าใช้เข้าสู่ระบบ เปลี่ยนอีเมลได้เฉพาะผู้ดูแลสูงสุด' })
      return
    }
  }
  res.json(await customerService.update(String(req.params.id), req.body))
})

customerRouter.delete('/:id', async (req, res) => {
  await customerService.remove(req.params.id)
  res.status(204).send()
})
