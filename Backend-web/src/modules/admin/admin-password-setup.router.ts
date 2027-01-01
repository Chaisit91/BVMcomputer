import { Router } from 'express'
import { ipRateLimit } from '../../middleware/ipRateLimit'
import { sendPasswordSetupEmail } from '../../utils/email'
import { hashPassword } from '../../utils/password'
import { createPasswordSetupToken, hashPasswordSetupToken } from '../../utils/passwordSetupToken'
import { passwordPolicyError } from '../../lib/passwordPolicy'
import { adminRepository } from './admin.repository'

export const adminPasswordSetupRouter = Router()

// No auth — "forgot password" self-service.
// ponytail: reports whether the email matched an account (400 vs 200) rather
// than always answering generically — a deliberate choice for this internal,
// small-team admin panel, not a public user-facing signup. This does let
// someone probe which personal emails belong to admins here; fine at this
// scale, but don't carry this pattern over to a public-facing account system.
const perEmail = ipRateLimit(3, 60 * 60_000, 'ส่งลิงก์ให้อีเมลนี้หลายครั้งแล้ว กรุณาตรวจกล่องข้อความ หรือลองใหม่ในอีก 1 ชั่วโมง', (req) => String(req.body?.personalEmail ?? '').trim().toLowerCase().slice(0, 200))

adminPasswordSetupRouter.post('/request', ipRateLimit(10, 15 * 60_000, 'ขอลิงก์ถี่เกินไป กรุณาลองใหม่ในอีกสักครู่'), perEmail, async (req, res) => {
  const { personalEmail } = req.body ?? {}

  if (typeof personalEmail !== 'string' || !personalEmail) {
    res.status(400).json({ message: 'กรุณากรอกอีเมล' })
    return
  }

  const account = await adminRepository.findByPersonalEmail(personalEmail)
  if (!account) {
    res.status(404).json({ message: 'ไม่มีอีเมลนี้อยู่ในระบบ' })
    return
  }

  const { rawToken, tokenHash, expiresAt } = createPasswordSetupToken()
  await adminRepository.update(account.id, { passwordSetupTokenHash: tokenHash, passwordSetupExpiresAt: expiresAt })
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173'
  void sendPasswordSetupEmail(personalEmail, `${frontendUrl}/set-password?token=${rawToken}`, account.firstName, account.email)

  res.json({ message: 'ส่งลิงก์สำหรับตั้งรหัสผ่านไปที่อีเมลนี้แล้ว กรุณาตรวจสอบกล่องข้อความ' })
})

// No auth — lets the set-password page show which login email the token
// belongs to, so the admin knows what to log in with after setting a password.
// A POST, so the one-time token isn't written into web server access logs as part of the address.
adminPasswordSetupRouter.post('/check', async (req, res) => {
  const account = await adminRepository.findByPasswordSetupTokenHash(hashPasswordSetupToken(String(req.body?.token ?? '')))
  if (!account || !account.passwordSetupExpiresAt || account.passwordSetupExpiresAt < new Date()) {
    res.status(400).json({ message: 'ลิงก์ไม่ถูกต้องหรือหมดอายุแล้ว กรุณาติดต่อผู้ดูแลระบบสูงสุด' })
    return
  }
  res.json({ email: account.email })
})

// No auth — the whole point is letting a brand-new admin who has never
// logged in set their own password from the emailed link.
adminPasswordSetupRouter.post('/', async (req, res) => {
  const { token, newPassword } = req.body ?? {}

  if (typeof token !== 'string' || typeof newPassword !== 'string') {
    res.status(400).json({ message: 'ข้อมูลไม่ถูกต้อง' })
    return
  }
  const passwordError = passwordPolicyError(newPassword)
  if (passwordError) {
    res.status(400).json({ message: passwordError })
    return
  }

  const account = await adminRepository.findByPasswordSetupTokenHash(hashPasswordSetupToken(token))
  if (!account || !account.passwordSetupExpiresAt || account.passwordSetupExpiresAt < new Date()) {
    res.status(400).json({ message: 'ลิงก์ไม่ถูกต้องหรือหมดอายุแล้ว กรุณาติดต่อผู้ดูแลระบบสูงสุด' })
    return
  }

  await adminRepository.update(account.id, {
    passwordHash: await hashPassword(newPassword),
    sessionsInvalidatedAt: new Date(Math.floor(Date.now() / 1000) * 1000),
    // One-time use: clear the token so the same link can't be replayed.
    passwordSetupTokenHash: null,
    passwordSetupExpiresAt: null,
  })

  res.status(204).send()
})
