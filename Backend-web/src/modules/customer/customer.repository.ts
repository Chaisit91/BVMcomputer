import { removeUploaded } from '../../utils/uploadImage'
import { prisma } from '../../lib/prisma'
import { Customer } from './customer.model'

// Sign-in secrets: never sent to a browser, never set from a request.
const omit = { passwordHash: true, passwordResetTokenHash: true, passwordResetExpiresAt: true, googleId: true, sessionsInvalidatedAt: true } as const
const EDITABLE = ['customerCode', 'fullName', 'username', 'email', 'phone', 'registeredAt', 'status', 'shippingAddress', 'note', 'birthDate', 'gender', 'avatarUrl']
const editable = (data: any): any => Object.fromEntries(EDITABLE.filter((key) => data?.[key] !== undefined).map((key) => [key, data[key]]))

export const customerRepository = {
  findMany: () => Customer.findMany({ omit }),
  findById: (id: string) =>
    Customer.findUnique({
      where: { id },
      omit,
      include: { orders: { orderBy: { createdAt: 'desc' }, take: 5, include: { items: true } } },
    }),
  // customerCode is required+unique with no DB default, and the admin-web
  // create form (manually registering a customer) never collects one —
  // generate it here rather than leaving account creation permanently broken.
  create: (data: any) => Customer.create({ data: { customerCode: `CUS-${Date.now()}`, ...editable(data) }, omit }),
  update: async (id: string, data: any) => {
    const fields = editable(data)
    if (typeof fields.email === 'string') {
      const current = await Customer.findUnique({ where: { id }, select: { email: true } })
      // Whoever could sign in or reset the password through the old address no longer can.
      if (current && current.email.toLowerCase() !== fields.email.toLowerCase()) {
        Object.assign(fields, { googleId: null, passwordResetTokenHash: null, passwordResetExpiresAt: null, emailVerifiedAt: null })
      }
    }
    // Suspending ends the open sessions for good, also after the account is switched on again.
    if (fields.status === 'suspended') {
      await Customer.updateMany({ where: { id, status: { not: 'suspended' } }, data: { sessionsInvalidatedAt: new Date() } })
    }
    return Customer.update({ where: { id }, data: fields, omit })
  },
  // The chat belongs to the customer and goes with them; orders stay, as the shop's own records.
  remove: async (id: string) => {
    const [chats, customer] = await Promise.all([
      prisma.chatConversation.findMany({ where: { customerId: id }, select: { messages: { select: { attachments: { select: { url: true } } } } } }),
      Customer.findUnique({ where: { id }, select: { avatarUrl: true } }),
    ])
    const removed = await prisma.$transaction([prisma.chatConversation.deleteMany({ where: { customerId: id } }), Customer.delete({ where: { id }, omit })])
    await removeUploaded(customer?.avatarUrl, ...chats.flatMap((chat) => chat.messages.flatMap((m) => m.attachments.map((a) => a.url))))
    return removed
  },
}
