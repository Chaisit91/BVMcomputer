import { prisma } from '../../lib/prisma'
import type { TaxPayerType } from '../../../generated/prisma'

export interface TaxAddressInput {
  payerType: TaxPayerType
  name: string
  taxId: string
  phone: string
  addressLine: string
  subdistrict: string
  district: string
  province: string
  postalCode: string
  isDefault: boolean
}

const list = (customerId: string) =>
  prisma.customerTaxAddress.findMany({ where: { customerId }, orderBy: { createdAt: 'asc' } })

async function ensureADefaultExists(customerId: string) {
  const hasDefault = await prisma.customerTaxAddress.findFirst({ where: { customerId, isDefault: true } })
  if (hasDefault) return
  const first = await prisma.customerTaxAddress.findFirst({ where: { customerId }, orderBy: { createdAt: 'asc' } })
  if (first) await prisma.customerTaxAddress.update({ where: { id: first.id }, data: { isDefault: true } })
}

export const customerTaxAddressRepository = {
  list,

  create: async (customerId: string, input: TaxAddressInput) => {
    const count = await prisma.customerTaxAddress.count({ where: { customerId } })
    const makeDefault = input.isDefault || count === 0
    await prisma.$transaction(async (tx) => {
      if (makeDefault) await tx.customerTaxAddress.updateMany({ where: { customerId, isDefault: true }, data: { isDefault: false } })
      await tx.customerTaxAddress.create({ data: { ...input, customerId, isDefault: makeDefault } })
    })
    return list(customerId)
  },

  update: async (customerId: string, id: string, input: TaxAddressInput) => {
    await prisma.$transaction(async (tx) => {
      if (input.isDefault) {
        await tx.customerTaxAddress.updateMany({ where: { customerId, isDefault: true, id: { not: id } }, data: { isDefault: false } })
      }
      await tx.customerTaxAddress.updateMany({ where: { id, customerId }, data: { ...input, isDefault: input.isDefault } })
    })
    return list(customerId)
  },

  setDefault: async (customerId: string, id: string) => {
    await prisma.customerTaxAddress.updateMany({ where: { customerId, isDefault: true, id: { not: id } }, data: { isDefault: false } })
    await prisma.customerTaxAddress.updateMany({ where: { id, customerId }, data: { isDefault: true } })
    return list(customerId)
  },

  remove: async (customerId: string, id: string) => {
    await prisma.customerTaxAddress.deleteMany({ where: { id, customerId } })
    await ensureADefaultExists(customerId)
    return list(customerId)
  },
}
