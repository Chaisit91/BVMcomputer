import type { NextFunction, Request, Response } from 'express'

/** Nothing a shopper types is longer than this; it also has to fit a Google sign-in token. */
const MAX_TEXT = 5000
const MAX_ITEMS = 200

function tooBig(value: unknown, depth = 0): boolean {
  if (typeof value === 'string') return value.length > MAX_TEXT
  if (typeof value !== 'object' || value === null) return false
  const items = Object.values(value)
  return depth > 6 || items.length > MAX_ITEMS || items.some((item) => tooBig(item, depth + 1))
}

/** Size limit for every JSON body the storefront and mobile app send, in one place. */
export function inputSize(req: Request, res: Response, next: NextFunction) {
  if (tooBig(req.body)) {
    res.status(400).json({ message: 'ข้อมูลที่ส่งมายาวเกินไป' })
    return
  }
  next()
}
