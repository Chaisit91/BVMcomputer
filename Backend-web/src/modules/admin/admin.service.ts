import { prisma } from '../../lib/prisma'
import { sendPasswordSetupEmail } from '../../utils/email'
import { comparePassword, hashPassword } from '../../utils/password'
import { createPasswordSetupToken } from '../../utils/passwordSetupToken'
import { ValidationError } from '../../lib/errors'
import { passwordPolicyError } from '../../lib/passwordPolicy'
import { adminRepository } from './admin.repository'

function checkPassword(password: unknown): asserts password is string {
  const error = typeof password === 'string' ? passwordPolicyError(password) : 'กรุณากรอกรหัสผ่าน'
  if (error) throw new ValidationError(error)
}

const decoy = hashPassword('no such account')

// ponytail: passes data straight through otherwise — swap in a Zod schema
// (mirroring admin-web/src/schemas/admin.schema.ts) before this handles real traffic.
export const adminService = {
  list: () => adminRepository.findMany(),
  listByRole: (role: string) => adminRepository.findMany(role),
  getById: (id: string) => adminRepository.findById(id),

  // Every method below returns the same fully-shaped object findById does
  // (createdBy resolved to a name, roleHistory/loginHistory included) — the
  // raw Prisma create/update result is missing all three, and admin-web's
  // edit page reads roleHistory.length/loginHistory.length unconditionally,
  // so handing back the raw row crashes the page on the very next render.
  create: async (data: any) => {
    const { password, ...rest } = data
    checkPassword(password)
    const passwordHash = await hashPassword(password)
    const { rawToken, tokenHash, expiresAt } = createPasswordSetupToken()
    const created = await adminRepository.create({
      ...rest,
      passwordHash,
      passwordSetupTokenHash: tokenHash,
      passwordSetupExpiresAt: expiresAt,
    })

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173'
    const setupLink = `${frontendUrl}/set-password?token=${rawToken}`

    if (rest.personalEmail) {
      // Fire-and-forget: a slow/failed email provider shouldn't make account
      // creation hang or fail — sendPasswordSetupEmail logs its own errors.
      void sendPasswordSetupEmail(rest.personalEmail, setupLink, `${rest.firstName} ${rest.lastName}`, rest.email)
    }

    // Returned once, only from create — lets the admin-web UI show/copy the
    // link as a manual fallback while email delivery isn't reliable yet.
    const full = await adminRepository.findById(created.id)
    return { ...full, passwordSetupLink: setupLink }
  },

  update: async (id: string, data: any) => {
    const { password, ...rest } = data
    const current = await adminRepository.findById(id)

    // A set-password link sent earlier must not outlive a change to how this account is signed in.
    const moved = (key: 'email' | 'personalEmail') => rest[key] !== undefined && rest[key] !== current?.[key]
    if (password || moved('email') || moved('personalEmail')) Object.assign(rest, { passwordSetupTokenHash: null, passwordSetupExpiresAt: null })

    // Suspending ends the sessions too, so they don't come back when the account is switched on again.
    if (rest.status && rest.status !== 'active' && current?.status === 'active') rest.sessionsInvalidatedAt = new Date()

    if (password) {
      checkPassword(password)
      // A new password ends every session opened with the old one (whole seconds, like a token's own issue time).
      await adminRepository.update(id, {
        ...rest,
        passwordHash: await hashPassword(password),
        sessionsInvalidatedAt: new Date(Math.floor(Date.now() / 1000) * 1000),
      })
    } else {
      await adminRepository.update(id, rest)
    }

    if (current && rest.role && rest.role !== current.role) {
      await prisma.adminRoleHistory.create({
        data: { adminId: id, date: new Date(), description: `เปลี่ยนบทบาทจาก ${current.role} เป็น ${rest.role}` },
      })
    }

    return adminRepository.findById(id)
  },

  remove: (id: string) => adminRepository.remove(id),

  // Every token issued before "now" for this admin stops working on their
  // next request — see authMiddleware.ts. Their session cookie itself is
  // untouched (we can't reach into their browser), just rejected server-side.
  forceLogout: async (id: string) => {
    await adminRepository.update(id, { sessionsInvalidatedAt: new Date(), passwordSetupTokenHash: null, passwordSetupExpiresAt: null })
    return adminRepository.findById(id)
  },

  // Verifies credentials only — src/modules/auth owns token issuing and the
  // response shape admin-web expects.
  verifyCredentials: async (email: unknown, password: unknown) => {
    if (typeof email !== 'string' || typeof password !== 'string') return null
    const admin = await adminRepository.findByEmail(email)
    // Same work whether or not the account exists, so the answer time doesn't tell which emails do.
    const valid = await comparePassword(password, admin?.passwordHash ?? (await decoy))
    return admin && valid ? admin : null
  },
}
