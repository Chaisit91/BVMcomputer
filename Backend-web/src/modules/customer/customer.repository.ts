import { prisma } from '../../lib/prisma'
import { Customer } from './customer.model'

// Sign-in secrets: never sent to a browser, never set from a request.
const omit = { passwordHash: true, passwordResetTokenHash: true, passwordResetExpiresAt: true, googleId: true } as const
const EDITABLE = ['customerCode', 'fullName', 'username', 'email', 'phone', 'registeredAt', 'status', 'shippingAddress', 'note', 'birthDate', 'gender', 'avatarUrl']
const editable = (data: any): any => Object.fromEntries(EDITABLE.filter((key) => data?.[key] !== undefined).map((key) => [key, data[key]]))

export const customerRepository = {
  findMany: () => Customer.findMany({ omit }),
  // Cheap existence check for public (no-auth) endpoints that take a raw
  // customerId from the URL — check this before doing any real work (like
  // uploading a file) with an attacker-supplied id that might not exist.
  exists: (id: string) => Customer.count({ where: { id } }).then((count) => count > 0),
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
  update: (id: string, data: any) => Customer.update({ where: { id }, data: editable(data), omit }),
  // The chat belongs to the customer and goes with them; orders stay, as the shop's own records.
  remove: (id: string) =>
    prisma.$transaction([prisma.chatConversation.deleteMany({ where: { customerId: id } }), Customer.delete({ where: { id }, omit })]),
}
