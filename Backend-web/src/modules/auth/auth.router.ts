// No model.ts/repository.ts/service.ts here on purpose — this app has no
// separate "User" entity to authenticate. Login IS admin login, so this
// router delegates straight to admin.repository/admin.service instead of
// duplicating a second data-access layer over the same AdminAccount table.
import { Router } from 'express'
import { prisma } from '../../lib/prisma'
import { authMiddleware, SESSION_COOKIE, type AuthenticatedRequest } from '../../middleware/authMiddleware'
import { failedLoginLimit } from '../../middleware/ipRateLimit'
import { passwordMark, revokeToken, signToken } from '../../utils/jwt'
import { reissueSession, setSessionCookie } from './session'
import { adminRepository } from '../admin/admin.repository'
import { adminService } from '../admin/admin.service'

export const authRouter = Router()

function toAuthUser(admin: {
  id: string
  firstName: string
  lastName: string
  email: string
  role: string
  isTeamLead: boolean
  avatarUrl: string | null
}) {
  return {
    id: admin.id,
    name: `${admin.firstName} ${admin.lastName}`,
    email: admin.email,
    role: admin.role,
    isTeamLead: admin.isTeamLead,
    avatarUrl: admin.avatarUrl,
  }
}

authRouter.post('/login', failedLoginLimit('identifier'), async (req, res) => {
  const { identifier, password, remember } = req.body ?? {}
  const admin = await adminService.verifyCredentials(identifier, password)
  if (!admin) {
    res.status(401).json({ message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' })
    return
  }
  if (admin.status !== 'active') {
    res.status(403).json({ message: 'บัญชีนี้ถูกปิดใช้งาน กรุณาติดต่อผู้ดูแลระบบ' })
    return
  }

  await prisma.adminAccount.update({
    where: { id: admin.id },
    data: {
      lastActiveAt: new Date(),
      loginHistory: { create: { date: new Date(), device: (req.headers['user-agent'] ?? 'unknown').slice(0, 300) } },
    },
  })

  const token = signToken({ id: admin.id, role: admin.role, pv: passwordMark(admin.passwordHash) }, remember ? '30d' : '1d')
  setSessionCookie(res, token, Boolean(remember))
  res.json({ user: toAuthUser(admin) })
})

authRouter.get('/me', authMiddleware, async (req: AuthenticatedRequest, res) => {
  const admin = await adminRepository.findById(req.user!.id)
  if (!admin) {
    res.status(401).json({ message: 'Unauthorized' })
    return
  }
  res.json({ user: toAuthUser(admin) })
})

authRouter.post('/logout', (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE]
  if (token) revokeToken(token)
  res.clearCookie(SESSION_COOKIE)
  res.status(204).send()
})

// ponytail: single-token "refresh" (just re-issues on a still-valid cookie),
// not a separate access/refresh-token pair — matches what admin-web's
// interceptor actually calls on 401. Upgrade to real refresh tokens if
// session hijacking/rotation becomes a concern.
authRouter.post('/refresh', authMiddleware, (req: AuthenticatedRequest, res) => {
  if (!reissueSession(req, res)) {
    res.status(401).json({ message: 'กรุณาเข้าสู่ระบบใหม่' })
    return
  }
  res.status(204).send()
})
