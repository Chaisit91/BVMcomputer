import { ValidationError } from './errors'

const LIMITS = { name: 120, firstName: 60, lastName: 60, phone: 20, gender: 20 } as const

/** Names and numbers end up on staff screens and printed orders, so none may be a wall of text. */
export function assertProfileLengths(input: Partial<Record<keyof typeof LIMITS, unknown>>) {
  for (const [field, max] of Object.entries(LIMITS)) {
    const value = input[field as keyof typeof LIMITS]
    if (value === undefined || value === null) continue
    if (typeof value !== 'string' || value.trim().length > max) throw new ValidationError(`ข้อมูลยาวเกินไปหรือรูปแบบไม่ถูกต้อง (${field} ไม่เกิน ${max} ตัวอักษร)`)
  }
}
