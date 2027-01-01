import { api, nullIfNotFound } from '../lib/api'
import type { AdminCreateFormValues, AdminEditFormValues } from '../schemas/admin.schema'
import type { AdminAccount, AdminStatus } from '../types/admin'

export function getAdmins(): Promise<AdminAccount[]> {
  return api.get<AdminAccount[]>('/admins').then((res) => res.data)
}

// Own-department roster — what non-super_admin roles see instead of the full
// admin list (backend scopes it server-side to the caller's own role).
export function getTeam(): Promise<AdminAccount[]> {
  return api.get<AdminAccount[]>('/admins/team').then((res) => res.data)
}

export function getAdminDetail(id: string): Promise<AdminAccount | null> {
  return api
    .get<AdminAccount>(`/admins/${id}`)
    .then((res) => res.data)
    .catch(nullIfNotFound)
}

/** Sends only what was changed on screen: a form left open must not undo someone else's later change. */
export function saveAdmin(id: string, data: AdminEditFormValues, changed: Partial<Record<keyof AdminEditFormValues, unknown>>): Promise<void> {
  const { active, confirmPassword, password, currentPassword, ...rest } = data
  const edited = Object.fromEntries(Object.entries(rest).filter(([key]) => changed[key as keyof AdminEditFormValues]))
  return api
    .put(`/admins/${id}`, {
      ...edited,
      ...(changed.active ? { status: active ? 'active' : 'inactive' } : {}),
      ...(password ? { password } : {}),
      ...(currentPassword ? { currentPassword } : {}),
    })
    .then(() => undefined)
}

// passwordSetupLink is only ever present on this create response — a manual
// fallback the admin can copy/send while automatic email delivery isn't
// reliable yet (see email.ts).
export function createAdmin(data: AdminCreateFormValues): Promise<{ id: string; passwordSetupLink?: string }> {
  const { active, confirmPassword, currentPassword, ...rest } = data
  return api
    .post<AdminAccount & { passwordSetupLink?: string }>('/admins', { ...rest, status: active ? 'active' : 'inactive', ...(currentPassword ? { currentPassword } : {}) })
    .then((res) => ({ id: res.data.id, passwordSetupLink: res.data.passwordSetupLink }))
}

export function updateAdminStatus(id: string, status: AdminStatus): Promise<void> {
  return api.put(`/admins/${id}`, { status }).then(() => undefined)
}

export function forceLogoutAdmin(id: string): Promise<void> {
  return api.post(`/admins/${id}/force-logout`).then(() => undefined)
}

export function deleteAdmin(id: string): Promise<void> {
  return api.delete(`/admins/${id}`).then(() => undefined)
}

export function uploadAdminAvatar(id: string, file: File): Promise<AdminAccount> {
  const formData = new FormData()
  formData.append('avatar', file)
  return api.post<AdminAccount>(`/admins/${id}/avatar`, formData).then((res) => res.data)
}

// Public endpoint (no auth) — a brand-new admin has no session yet when they
// click the emailed "set your password" link.
export function setPasswordWithToken(token: string, newPassword: string): Promise<void> {
  return api.post('/public/admin-password-setup', { token, newPassword }).then(() => undefined)
}

// Public endpoint (no auth) — lets the set-password page show which login
// email the token belongs to, before the admin sets their password.
export function getPasswordSetupAccount(token: string): Promise<{ email: string }> {
  return api.post<{ email: string }>('/public/admin-password-setup/check', { token }).then((res) => res.data)
}

// Public endpoint (no auth) — "forgot password" self-service. Always
// resolves with the backend's generic message, whether or not the email
// matched an account (see admin-password-setup.router.ts).
export function requestPasswordReset(personalEmail: string): Promise<string> {
  return api
    .post<{ message: string }>('/public/admin-password-setup/request', { personalEmail })
    .then((res) => res.data.message)
}
