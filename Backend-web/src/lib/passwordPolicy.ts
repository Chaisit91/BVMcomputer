const HAS_LETTER = /[A-Za-z]/

/** At least 8 characters and at least one English letter (any case) — blocks an
 * all-digit password (e.g. a phone number or birthdate) while allowing any mix
 * of upper/lowercase and digits. Returns the Thai error message, or null if valid. */
export function passwordPolicyError(password: string): string | null {
  if (password.length < 8) return 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร'
  if (!HAS_LETTER.test(password)) return 'รหัสผ่านต้องมีตัวอักษรภาษาอังกฤษอย่างน้อย 1 ตัว ไม่ใช่ตัวเลขล้วน'
  return null
}
