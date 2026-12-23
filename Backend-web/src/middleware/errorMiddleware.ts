import type { NextFunction, Request, Response } from 'express'
import { MulterError } from 'multer'
import { AiServiceError, ValidationError } from '../lib/errors'

// Express 5 auto-forwards rejected promises from route handlers here,
// so no separate asyncHandler wrapper is needed on routes.
export function errorMiddleware(err: unknown, _req: Request, res: Response, _next: NextFunction) {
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

  console.error(err)
  res.status(500).json({ message: 'Internal server error' })
}
