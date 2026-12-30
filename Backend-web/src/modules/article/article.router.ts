import { Router } from 'express'
import { ADMIN_STALE_MS, cached } from '../../lib/responseCache'
import multer from 'multer'
import { realImage } from '../../utils/realImage'
import { uploadImage } from '../../utils/uploadImage'
import { articleService } from './article.service'

export const articleRouter = Router()

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => cb(null, file.mimetype.startsWith('image/')),
})

articleRouter.get('/', async (req, res) => {
  res.json(await cached(req, 'admin:article', articleService.list, ADMIN_STALE_MS))
})

articleRouter.get('/:id', async (req, res) => {
  const item = await articleService.getById(req.params.id)
  if (!item) {
    res.status(404).json({ message: 'Not found' })
    return
  }
  res.json(item)
})

articleRouter.post('/', async (req, res) => {
  res.status(201).json(await articleService.create(req.body))
})

articleRouter.put('/:id', async (req, res) => {
  res.json(await articleService.update(req.params.id, req.body))
})

articleRouter.delete('/:id', async (req, res) => {
  await articleService.remove(req.params.id)
  res.status(204).send()
})

articleRouter.post('/:id/image', upload.single('file'), async (req, res) => {
  const file = req.file
  if (!file) {
    res.status(400).json({ message: 'image file is required (JPG/PNG, max 5MB)' })
    return
  }
  const id = (req.params as any).id as string
  const { ext, mime } = await realImage(file)
  const path = `articles/${id}-${Date.now()}.${ext}`
  const url = await uploadImage(path, file.buffer, mime)
  res.json(await articleService.setImage(id, url))
})

articleRouter.delete('/:id/image', async (req, res) => {
  res.json(await articleService.clearImage(req.params.id))
})
