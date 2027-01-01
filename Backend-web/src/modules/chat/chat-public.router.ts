import type { NextFunction, Response } from 'express'
import { Router } from 'express'
import { z } from 'zod'
import { ValidationError } from '../../lib/errors'
import { customerAuthMiddleware, type CustomerAuthenticatedRequest } from '../../middleware/customerAuthMiddleware'
import { chatAttachmentUpload, uploadChatAttachments } from './chat-attachment-upload'
import { chatService } from './chat.service'

// Mounted at /api/public/support — matches frontendweb's documented contract
// (src/services/chat/chatService.ts) exactly: status, ensure/resume the
// customer's one conversation, read its history, send into it. Everything
// here requires a real customer session — identity, rate-limit key, and the
// Storage path all come from the verified session, never a client-suppliable id.
export const chatPublicRouter = Router()

chatPublicRouter.use(customerAuthMiddleware)

const sharedSpecItemSchema = z.object({
  field: z.string(),
  label: z.string(),
  value: z.string(),
  productId: z.string().optional(),
  sku: z.string().optional(),
})

// Either plain text or a shared spec, same as frontendweb's SendChatMessageBody union.
// Field is `text` (not `content`) to match that union exactly — frontendweb
// sends { text } for a plain message, so a `content` field here silently
// dropped every text message (accepted by zod as an unknown key, but never
// read), which always failed the "something was sent" check below.
const incomingMessageSchema = z.object({
  text: z.string().trim().max(2000).optional(),
  spec: z.array(sharedSpecItemSchema).min(1).optional(),
})

const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_REQUESTS = 20
// ponytail: in-memory Map, resets on restart and only works within a single
// Backend-web process — fine for one instance; move to a shared store
// (Redis) if this ever runs behind multiple instances/a load balancer.
const recentRequestsByCustomer = new Map<string, number[]>()

// Runs before multer even starts buffering a file, so a customerId already
// over its limit never costs us the upload work, not just the DB write.
function rateLimitByCustomerId(req: CustomerAuthenticatedRequest, res: Response, next: NextFunction) {
  const customerId = req.customer!.id
  const now = Date.now()
  const recent = (recentRequestsByCustomer.get(customerId) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS)
  recentRequestsByCustomer.set(customerId, recent)
  // Refused requests are not recorded, so hammering cannot grow the list.
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    res.status(429).json({ message: 'ส่งข้อความถี่เกินไป กรุณาลองใหม่อีกครั้งในอีกสักครู่' })
    return
  }
  recent.push(now)
  next()
}

function toWireMessage(message: {
  id: string
  sender: string
  createdAt: Date
  content: string
  spec: unknown
  attachments?: { url: string; fileName: string; contentType: string; fileSizeBytes: number }[]
}) {
  return {
    id: message.id,
    sender: message.sender,
    createdAt: message.createdAt.toISOString(),
    ...(message.spec ? { spec: message.spec } : { text: message.content }),
    ...(message.attachments?.length
      ? { attachments: message.attachments.map(({ url, fileName, contentType, fileSizeBytes }) => ({ url, fileName, contentType, fileSizeBytes })) }
      : {}),
  }
}

chatPublicRouter.get('/status', async (_req, res) => {
  res.json(await chatService.getSupportStatus())
})

// Body's conversationId (frontendweb's own legacy guest-resume field) is
// ignored — a logged-in customer's conversation is always their own,
// resolved from the session, never a client-supplied id.
chatPublicRouter.post('/conversations', async (req: CustomerAuthenticatedRequest, res) => {
  const conversation = await chatService.ensureConversation(req.customer!.id)
  res.status(201).json({ id: conversation.id })
})

chatPublicRouter.get('/conversations/:id/messages', async (req: CustomerAuthenticatedRequest, res) => {
  const after = typeof req.query.after === 'string' ? req.query.after : undefined
  const messages = await chatService.getMessagesForCustomer(req.customer!.id, req.params.id as string, after)
  if (!messages) {
    res.status(404).json({ message: 'Not found' })
    return
  }
  res.json(messages.map(toWireMessage))
})

// frontendweb's SendChatMessageBody type only documents { text } / { spec },
// but the widget can still attach files via multipart (same as admin's reply
// endpoint) — kept working rather than dropped, since nothing about login
// being required changes whether a customer can send a photo.
chatPublicRouter.post(
  '/conversations/:id/messages',
  rateLimitByCustomerId,
  chatAttachmentUpload.array('files', 5),
  async (req: CustomerAuthenticatedRequest, res) => {
    const customerId = req.customer!.id
    const conversation = await chatService.ensureConversation(customerId)
    if (conversation.id !== req.params.id) {
      res.status(404).json({ message: 'Not found' })
      return
    }

    const result = incomingMessageSchema.safeParse(req.body)
    if (!result.success) throw new ValidationError(result.error.issues.map((issue) => issue.message).join(', '))
    const content = result.data.text?.trim() ?? ''
    const spec = result.data.spec
    const files = (req.files as Express.Multer.File[] | undefined) ?? []
    if (!content && !spec && files.length === 0) throw new ValidationError('text, spec, or at least one file is required')

    const attachments = files.length > 0 ? await uploadChatAttachments(customerId, files) : []
    const message = await chatService.receiveFromCustomer(customerId, content, attachments, spec)
    res.status(201).json(toWireMessage(message))
  },
)
