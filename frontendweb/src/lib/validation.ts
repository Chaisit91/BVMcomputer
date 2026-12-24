/** Full local@domain.tld shape — rejects "admin@gmail" (no TLD), accepts "admin@gmail.com". */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Thai phone number: a leading 0 then 8–9 digits (mobile 0XX-XXX-XXXX, landline 0X-XXX-XXXX). Spaces and dashes are ignored. */
export function isValidThaiPhone(value: string): boolean {
  return /^0\d{8,9}$/.test(value.replace(/[\s-]/g, ''));
}

/** Minimum password length the backend enforces on registration. */
export const MIN_PASSWORD_LENGTH = 8;

/** At least MIN_PASSWORD_LENGTH characters and at least one English letter (any case) —
 * blocks an all-digit password (e.g. a phone number), matching the backend's own check. */
export function passwordPolicyError(password: string): string | undefined {
  if (password.length < MIN_PASSWORD_LENGTH) return `รหัสผ่านต้องมีอย่างน้อย ${MIN_PASSWORD_LENGTH} ตัวอักษร`;
  if (!/[A-Za-z]/.test(password)) return 'รหัสผ่านต้องมีตัวอักษรภาษาอังกฤษอย่างน้อย 1 ตัว ไม่ใช่ตัวเลขล้วน';
  return undefined;
}
