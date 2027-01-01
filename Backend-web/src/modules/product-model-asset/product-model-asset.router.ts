import { ValidationError } from '../../lib/errors'
import { Router } from 'express'
import multer from 'multer'
import { removeUploaded, safeExtension, uploadImage } from '../../utils/uploadImage'
import { productModelAssetRepository } from './product-model-asset.repository'
import { isConverted, isModelSource, queueModelConversion } from './modelConversion'

export const productModelAssetRouter = Router({ mergeParams: true })

// Model files rarely carry a useful mimetype, so the extension is what's checked, and the server picks the type the
// public bucket serves them as: nothing stored here can open as a web page.
const MODEL_EXTENSIONS = new Set(['blend', 'glb', 'gltf', 'fbx', 'obj', 'mtl', 'stl', 'step', 'stp', '3ds', 'zip'])
const typeOf = (ext: string) => (ext === 'glb' ? 'model/gltf-binary' : 'application/octet-stream')
//
// Each uploaded model is converted in the background into the web .glb the
// storefront's 3D build view loads (modelConversion.ts).
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024, files: 10 },
})

productModelAssetRouter.get('/', async (req, res) => {
  res.json(await productModelAssetRepository.list((req.params as any).productId))
})

productModelAssetRouter.post('/', upload.array('files', 10), async (req, res) => {
  const productId = (req.params as any).productId as string
  const files = (req.files as Express.Multer.File[] | undefined) ?? []

  if (files.some((file) => !MODEL_EXTENSIONS.has(safeExtension(file.originalname)))) {
    throw new ValidationError(`รองรับเฉพาะไฟล์โมเดล 3 มิติ (${[...MODEL_EXTENSIONS].join(', ')})`)
  }

  const created = await Promise.all(
    files.map(async (file, index) => {
      const ext = safeExtension(file.originalname)
      const path = `product-model-assets/${productId}-${Date.now()}-${index}.${ext}`
      const url = await uploadImage(path, file.buffer, typeOf(ext))
      return productModelAssetRepository.add(productId, {
        url,
        fileName: file.originalname,
        contentType: typeOf(ext),
        fileSizeBytes: file.size,
      })
    }),
  )

  if (created.some(isModelSource)) queueModelConversion(productId)
  res.status(201).json(created)
})

productModelAssetRouter.delete('/:assetId', async (req, res) => {
  const productId = (req.params as any).productId as string
  const removed = (await productModelAssetRepository.list(productId)).find((a) => a.id === req.params.assetId)
  await productModelAssetRepository.remove(productId, req.params.assetId)
  await removeUploaded(removed?.url)
  // The web .glb follows the newest remaining source model (or goes when none is left).
  if (removed && !isConverted(removed) && isModelSource(removed)) queueModelConversion(productId)
  res.status(204).send()
})
