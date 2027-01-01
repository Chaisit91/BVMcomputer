import { removeUploaded } from '../../utils/uploadImage'
import { assertProfileLengths } from '../../lib/profileLimits'
import { ValidationError } from '../../lib/errors'
import { prisma } from '../../lib/prisma'

// frontendweb stores first/last name separately; our Customer only has one
// fullName column — split/join at this boundary rather than migrating the
// column, since nothing else in the system needs the two parts separate.
function toProfile(customer: {
  id: string
  email: string
  fullName: string
  phone: string
  birthDate: Date | null
  gender: string | null
  avatarUrl: string | null
  registeredAt: Date
}) {
  const [firstName = '', ...rest] = customer.fullName.trim().split(/\s+/)
  return {
    id: customer.id,
    email: customer.email,
    firstName,
    lastName: rest.join(' '),
    phone: customer.phone,
    birthDate: customer.birthDate ? customer.birthDate.toISOString().slice(0, 10) : undefined,
    gender: customer.gender ?? undefined,
    avatarUrl: customer.avatarUrl ?? undefined,
    memberSince: customer.registeredAt.toISOString(),
  }
}

export const customerProfileRepository = {
  get: async (customerId: string) => toProfile(await prisma.customer.findUniqueOrThrow({ where: { id: customerId } })),

  update: async (
    customerId: string,
    input: { firstName?: string; lastName?: string; phone?: string; birthDate?: string | null; gender?: string | null },
  ) => {
    if (input?.birthDate && Number.isNaN(Date.parse(input.birthDate))) throw new ValidationError('วันเกิดไม่ถูกต้อง')
    assertProfileLengths(input ?? {})
    // Only what was sent changes.
    let fullName: string | undefined
    if (input?.firstName !== undefined || input?.lastName !== undefined) {
      const current = await customerProfileRepository.get(customerId)
      fullName = [input.firstName ?? current.firstName, input.lastName ?? current.lastName].map((part) => String(part).trim()).filter(Boolean).join(' ')
      if (!fullName) throw new ValidationError('กรุณากรอกชื่อ')
    }
    const customer = await prisma.customer.update({
      where: { id: customerId },
      data: {
        fullName,
        phone: input.phone,
        birthDate: input.birthDate ? new Date(input.birthDate) : input.birthDate === null ? null : undefined,
        gender: input.gender,
      },
    })
    return toProfile(customer)
  },

  setAvatar: async (customerId: string, avatarUrl: string) => {
    const before = await prisma.customer.findUnique({ where: { id: customerId }, select: { avatarUrl: true } })
    await prisma.customer.update({ where: { id: customerId }, data: { avatarUrl } })
    await removeUploaded(before?.avatarUrl)
    return avatarUrl
  },

  summary: async (customerId: string) => {
    const [orders, wishlist, shipping, pendingPayment] = await Promise.all([
      prisma.order.count({ where: { customerId } }),
      prisma.customerWishlistItem.count({ where: { customerId } }),
      prisma.order.count({ where: { customerId, status: 'shipping' } }),
      prisma.order.count({ where: { customerId, paymentStatus: 'pending', status: { not: 'cancelled' } } }),
    ])
    return { orders, wishlist, shipping, pendingPayment }
  },
}
