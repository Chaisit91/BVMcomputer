import { ValidationError } from '../../lib/errors'
import { prisma } from '../../lib/prisma'

const list = (customerId: string) =>
  prisma.customerPaymentMethod.findMany({ where: { customerId }, orderBy: { createdAt: 'asc' } })

async function ensureADefaultExists(customerId: string) {
  const hasDefault = await prisma.customerPaymentMethod.findFirst({ where: { customerId, isDefault: true } })
  if (hasDefault) return
  const first = await prisma.customerPaymentMethod.findFirst({ where: { customerId }, orderBy: { createdAt: 'asc' } })
  if (first) await prisma.customerPaymentMethod.update({ where: { id: first.id }, data: { isDefault: true } })
}

export const customerPaymentMethodRepository = {
  list,

  setDefault: async (customerId: string, id: string) => {
    if (!(await prisma.customerPaymentMethod.count({ where: { id, customerId } }))) throw new ValidationError('ไม่พบบัตรนี้')
    await prisma.customerPaymentMethod.updateMany({ where: { customerId, isDefault: true, id: { not: id } }, data: { isDefault: false } })
    await prisma.customerPaymentMethod.updateMany({ where: { id, customerId }, data: { isDefault: true } })
    return list(customerId)
  },

  remove: async (customerId: string, id: string) => {
    await prisma.customerPaymentMethod.deleteMany({ where: { id, customerId } })
    await ensureADefaultExists(customerId)
    return list(customerId)
  },
}
