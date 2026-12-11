import { Router } from 'express'
import multer from 'multer'
import { customerAuthMiddleware, type CustomerAuthenticatedRequest } from '../../middleware/customerAuthMiddleware'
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

customerProfileRouter.post('/profile/avatar', upload.single('avatar'), async (req: CustomerAuthenticatedRequest, res) => {
  const file = req.file
  if (!file) {
    res.status(400).json({ message: 'no avatar file received (JPG/PNG only, max 5MB)' })
    return
  }
  const ext = file.originalname.split('.').pop() ?? 'jpg'
  const path = `customer-avatars/${req.customer!.id}-${Date.now()}.${ext}`
  const url = await uploadImage(path, file.buffer, file.mimetype)
  const avatarUrl = await customerProfileRepository.setAvatar(req.customer!.id, url)
  res.json({ avatarUrl })
})

customerProfileRouter.get('/summary', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerProfileRepository.summary(req.customer!.id))
})
