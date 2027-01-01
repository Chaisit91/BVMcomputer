import { ValidationError } from '../../lib/errors'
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

// Only these come from the request: an id or customerId in the body must never move a row to someone else.
const FIELDS = ['payerType', 'name', 'taxId', 'phone', 'addressLine', 'subdistrict', 'district', 'province', 'postalCode'] as const
const fields = (input: TaxAddressInput) => Object.fromEntries(FIELDS.map((key) => [key, input?.[key]])) as Omit<TaxAddressInput, 'isDefault'>

const list = (customerId: string) =>
  prisma.customerTaxAddress.findMany({ where: { customerId }, orderBy: { createdAt: 'asc' } })

async function mustExist(customerId: string, id: string) {
  if (!(await prisma.customerTaxAddress.count({ where: { id, customerId } }))) throw new ValidationError('ไม่พบที่อยู่นี้')
}

async function ensureADefaultExists(customerId: string) {
  const hasDefault = await prisma.customerTaxAddress.findFirst({ where: { customerId, isDefault: true } })
  if (hasDefault) return
  const first = await prisma.customerTaxAddress.findFirst({ where: { customerId }, orderBy: { createdAt: 'asc' } })
  if (first) await prisma.customerTaxAddress.update({ where: { id: first.id }, data: { isDefault: true } })
}

export const customerTaxAddressRepository = {
  list,

  create: async (customerId: string, input: TaxAddressInput) => {
    input = { ...fields(input), isDefault: input?.isDefault === true }
    const count = await prisma.customerTaxAddress.count({ where: { customerId } })
    if (count >= 20) throw new ValidationError('บันทึกที่อยู่ได้สูงสุด 20 รายการ')
    const makeDefault = input.isDefault || count === 0
    await prisma.$transaction(async (tx) => {
      if (makeDefault) await tx.customerTaxAddress.updateMany({ where: { customerId, isDefault: true }, data: { isDefault: false } })
      await tx.customerTaxAddress.create({ data: { ...input, customerId, isDefault: makeDefault } })
    })
    return list(customerId)
  },

  update: async (customerId: string, id: string, input: TaxAddressInput) => {
    input = { ...fields(input), isDefault: input?.isDefault === true }
    await mustExist(customerId, id)
    await prisma.$transaction(async (tx) => {
      if (input.isDefault) {
        await tx.customerTaxAddress.updateMany({ where: { customerId, isDefault: true, id: { not: id } }, data: { isDefault: false } })
      }
      await tx.customerTaxAddress.updateMany({ where: { id, customerId }, data: input })
    })
    await ensureADefaultExists(customerId)
    return list(customerId)
  },

  setDefault: async (customerId: string, id: string) => {
    await mustExist(customerId, id)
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
