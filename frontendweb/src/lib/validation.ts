/** Full local@domain.tld shape — rejects "admin@gmail" (no TLD), accepts "admin@gmail.com". */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Thai phone number: a leading 0 then 8–9 digits (mobile 0XX-XXX-XXXX, landline 0X-XXX-XXXX). Spaces and dashes are ignored. */
export function isValidThaiPhone(value: string): boolean {
  return /^0\d{8,9}$/.test(value.replace(/[\s-]/g, ''));
}

/** Minimum password length the backend enforces on registration. */
export const MIN_PASSWORD_LENGTH = 8;
