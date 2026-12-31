import { ipRateLimit } from '../../middleware/ipRateLimit'
import { Router } from 'express'
import multer from 'multer'
import { customerAuthMiddleware, type CustomerAuthenticatedRequest } from '../../middleware/customerAuthMiddleware'
import { realImage } from '../../utils/realImage'
import { uploadImage } from '../../utils/uploadImage'
import { customerProfileRepository } from './customer-profile.repository'

export const customerProfileRouter = Router()

customerProfileRouter.use(customerAuthMiddleware)

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, file.mimetype.startsWith('image/')),
})

customerProfileRouter.get('/profile', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerProfileRepository.get(req.customer!.id))
})

customerProfileRouter.put('/profile', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerProfileRepository.update(req.customer!.id, req.body))
})

const avatars = ipRateLimit(30, 60 * 60_000, 'อัปโหลดบ่อยเกินไป กรุณารอสักครู่', (req) => (req as CustomerAuthenticatedRequest).customer!.id)
customerProfileRouter.post('/profile/avatar', avatars, upload.single('avatar'), async (req: CustomerAuthenticatedRequest, res) => {
  const file = req.file
  if (!file) {
    res.status(400).json({ message: 'no avatar file received (JPG/PNG only, max 5MB)' })
    return
  }
  const { ext, mime } = await realImage(file)
  const path = `customer-avatars/${req.customer!.id}-${Date.now()}.${ext}`
  const url = await uploadImage(path, file.buffer, mime)
  const avatarUrl = await customerProfileRepository.setAvatar(req.customer!.id, url)
  res.json({ avatarUrl })
})

customerProfileRouter.get('/summary', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerProfileRepository.summary(req.customer!.id))
})
