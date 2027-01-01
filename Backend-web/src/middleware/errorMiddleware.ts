import type { NextFunction, Request, Response } from 'express'
import { MulterError } from 'multer'
import { Prisma } from '../../generated/prisma'
import { AiServiceError, ValidationError } from '../lib/errors'

// Database refusals caused by what was sent, not by a fault of ours.
function prismaAnswer(err: unknown, method: string): [number, string] | undefined {
  if (err instanceof Prisma.PrismaClientValidationError) return [400, 'ข้อมูลที่ส่งมาไม่ถูกต้อง']
  const text = err instanceof Error ? err.message : ''
  if (/violates check constraint/i.test(text)) return [400, 'ข้อมูลที่ส่งมาไม่ถูกต้อง']
  const inUse = method === 'DELETE' ? 'ลบไม่ได้ เพราะยังมีรายการอื่นใช้ข้อมูลนี้อยู่' : 'ข้อมูลที่อ้างถึงไม่มีอยู่แล้ว'
  if (/violates (foreign key|RESTRICT)/i.test(text)) return [409, inUse]
  if (!(err instanceof Prisma.PrismaClientKnownRequestError)) return undefined
  if (err.code === 'P2002') return [409, 'มีข้อมูลนี้อยู่แล้ว']
  if (err.code === 'P2003' || err.code === 'P2014') return [409, inUse]
  if (err.code === 'P2025') return [404, 'ไม่พบข้อมูลนี้']
  if (['P2000', 'P2006', 'P2007', 'P2011', 'P2012', 'P2020', 'P2023'].includes(err.code)) return [400, 'ข้อมูลที่ส่งมาไม่ถูกต้อง']
  return undefined
}

// Express 5 auto-forwards rejected promises from route handlers here,
// so no separate asyncHandler wrapper is needed on routes.
export function errorMiddleware(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ValidationError) {
    res.status(400).json({ message: err.message })
    return
  }

  // An upload that breaks multer's limits (too big, too many files) is the
  // client's mistake, not a server fault.
  if (err instanceof MulterError) {
    res.status(400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'ไฟล์ใหญ่เกินไป (ไม่เกิน 10 MB)' : err.message })
    return
  }

  if (err instanceof AiServiceError) {
    res.status(err.statusCode).json({ message: err.message })
    return
  }

  // Unreadable JSON, a body over the limit, a malformed address: express already says it's the client's.
  const status = (err as { status?: unknown } | null)?.status
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json({ message: status === 413 ? 'ข้อมูลที่ส่งมาใหญ่เกินไป' : 'ข้อมูลที่ส่งมาไม่ถูกต้อง' })
    return
  }

  const answer = prismaAnswer(err, req.method)
  if (answer) {
    console.warn(`[${req.method} ${req.path}]`, err instanceof Error ? err.message : err)
    res.status(answer[0]).json({ message: answer[1] })
    return
  }

  console.error(err)
  res.status(500).json({ message: 'Internal server error' })
}
