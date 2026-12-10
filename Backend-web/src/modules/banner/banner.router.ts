import { Router } from 'express'
import multer from 'multer'
import { uploadImage } from '../../utils/uploadImage'
import { bannerService } from './banner.service'

export const bannerRouter = Router()

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => cb(null, file.mimetype.startsWith('image/')),
})

bannerRouter.get('/', async (req, res) => {
  res.json(await bannerService.list())
})

bannerRouter.get('/:id', async (req, res) => {
  const item = await bannerService.getById(req.params.id)
  if (!item) {
    res.status(404).json({ message: 'Not found' })
    return
  }
  res.json(item)
})

bannerRouter.post('/', async (req, res) => {
  res.status(201).json(await bannerService.create(req.body))
})

bannerRouter.put('/:id', async (req, res) => {
  res.json(await bannerService.update(req.params.id, req.body))
})

bannerRouter.delete('/:id', async (req, res) => {
  await bannerService.remove(req.params.id)
  res.status(204).send()
})

bannerRouter.post('/:id/image', upload.single('file'), async (req, res) => {
  const file = req.file
  if (!file) {
    res.status(400).json({ message: 'image file is required (JPG/PNG, max 5MB)' })
    return
  }
  const id = (req.params as any).id as string
  const ext = file.originalname.split('.').pop() ?? 'jpg'
  const path = `banners/${id}-${Date.now()}.${ext}`
  const url = await uploadImage(path, file.buffer, file.mimetype)
  res.json(await bannerService.setImage(id, { url, format: ext }))
})

bannerRouter.delete('/:id/image', async (req, res) => {
  res.json(await bannerService.clearImage(req.params.id))
})
