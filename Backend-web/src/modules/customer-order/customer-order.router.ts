import { ipRateLimit } from '../../middleware/ipRateLimit'
import { Router } from 'express'
import multer from 'multer'
import { customerAuthMiddleware, type CustomerAuthenticatedRequest } from '../../middleware/customerAuthMiddleware'
import { customerOrderRepository, oncePerKey } from './customer-order.repository'

// Mounted at /api/public/orders — checkout now requires a real session, same
// as every other customer-* router (guest checkout was removed; browsing the
// storefront still needs no account at all, only placing an order does).
export const customerOrderCreateRouter = Router()

customerOrderCreateRouter.use(customerAuthMiddleware)

customerOrderCreateRouter.post('/', async (req: CustomerAuthenticatedRequest, res) => {
  const customerId = req.customer!.id
  const attempt = req.get('Idempotency-Key')?.slice(0, 100)
  const place = () => customerOrderRepository.create(customerId, req.body)
  res.status(201).json(await oncePerKey(attempt && `${customerId}:${attempt}`, place))
})

// Mounted at /api/public/account/orders — history always needs a real session.
export const customerOrderHistoryRouter = Router()

customerOrderHistoryRouter.use(customerAuthMiddleware)

customerOrderHistoryRouter.get('/', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerOrderRepository.listForCustomer(req.customer!.id))
})

// A transfer slip is a photo or screenshot: images only, 10 MB at most (the
// storefront shrinks it first; this is the ceiling for anything that wasn't).
// Some phones send HEIC photos with no image/* type — judged by extension too.
const slipUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    cb(null, file.mimetype.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.originalname))
  },
})

customerOrderHistoryRouter.get('/:id/payment', async (req: CustomerAuthenticatedRequest, res) => {
  const info = await customerOrderRepository.paymentInfo(req.customer!.id, req.params.id as string)
  if (!info) {
    res.status(404).json({ message: 'Not found' })
    return
  }
  res.json(info)
})

customerOrderHistoryRouter.post('/:id/cancel', async (req: CustomerAuthenticatedRequest, res) => {
  const result = await customerOrderRepository.cancel(req.customer!.id, req.params.id as string)
  if (!result) {
    res.status(404).json({ message: 'Not found' })
    return
  }
  res.json(result)
})

const slips = ipRateLimit(30, 60 * 60_000, 'อัปโหลดบ่อยเกินไป กรุณารอสักครู่', (req) => (req as CustomerAuthenticatedRequest).customer!.id)
customerOrderHistoryRouter.post('/:id/slip', slips, slipUpload.single('slip'), async (req: CustomerAuthenticatedRequest, res) => {
  if (!req.file) {
    res.status(400).json({ message: 'กรุณาแนบรูปสลิป (ไฟล์รูปภาพ ไม่เกิน 10 MB)' })
    return
  }
  const slip = await customerOrderRepository.attachSlip(req.customer!.id, req.params.id as string, req.file)
  if (!slip) {
    res.status(404).json({ message: 'Not found' })
    return
  }
  res.json(slip)
})

customerOrderHistoryRouter.get('/:id', async (req: CustomerAuthenticatedRequest, res) => {
  const order = await customerOrderRepository.getForCustomer(req.customer!.id, req.params.id as string)
  if (!order) {
    res.status(404).json({ message: 'Not found' })
    return
  }
  res.json(order)
})
