import { ValidationError } from '../../lib/errors'
import { prisma } from '../../lib/prisma'

export interface AddressInput {
  recipientName: string
  phone: string
  addressLine: string
  subdistrict: string
  district: string
  province: string
  postalCode: string
  isDefault: boolean
}

// Only these come from the request: an id or customerId in the body must never move a row to someone else.
const FIELDS = ['recipientName', 'phone', 'addressLine', 'subdistrict', 'district', 'province', 'postalCode'] as const
const fields = (input: AddressInput) => Object.fromEntries(FIELDS.map((key) => [key, input?.[key]])) as Omit<AddressInput, 'isDefault'>

const list = (customerId: string) =>
  prisma.customerAddress.findMany({ where: { customerId }, orderBy: { createdAt: 'asc' } })

// Only one row may have isDefault true at a time — enforced here with a
// transaction rather than trusted to whatever the client last sent.
async function unsetOtherDefaults(customerId: string, keepId?: string) {
  await prisma.customerAddress.updateMany({
    where: { customerId, isDefault: true, ...(keepId ? { id: { not: keepId } } : {}) },
    data: { isDefault: false },
  })
}

// If the list ends up with no default (first address ever, or the default
// one got deleted), promote the first remaining row — mirrors frontendweb's
// own withOneDefault() fallback so both sides agree on the invariant.
async function mustExist(customerId: string, id: string) {
  if (!(await prisma.customerAddress.count({ where: { id, customerId } }))) throw new ValidationError('ไม่พบที่อยู่นี้')
}

async function ensureADefaultExists(customerId: string) {
  const hasDefault = await prisma.customerAddress.findFirst({ where: { customerId, isDefault: true } })
  if (hasDefault) return
  const first = await prisma.customerAddress.findFirst({ where: { customerId }, orderBy: { createdAt: 'asc' } })
  if (first) await prisma.customerAddress.update({ where: { id: first.id }, data: { isDefault: true } })
}

export const customerAddressRepository = {
  list,

  create: async (customerId: string, input: AddressInput) => {
    input = { ...fields(input), isDefault: input?.isDefault === true }
    const count = await prisma.customerAddress.count({ where: { customerId } })
    if (count >= 20) throw new ValidationError('บันทึกที่อยู่ได้สูงสุด 20 รายการ')
    const makeDefault = input.isDefault || count === 0
    await prisma.$transaction(async (tx) => {
      if (makeDefault) await tx.customerAddress.updateMany({ where: { customerId, isDefault: true }, data: { isDefault: false } })
      await tx.customerAddress.create({ data: { ...input, customerId, isDefault: makeDefault } })
    })
    return list(customerId)
  },

  update: async (customerId: string, id: string, input: AddressInput) => {
    input = { ...fields(input), isDefault: input?.isDefault === true }
    await mustExist(customerId, id)
    await prisma.$transaction(async (tx) => {
      if (input.isDefault) {
        await tx.customerAddress.updateMany({ where: { customerId, isDefault: true, id: { not: id } }, data: { isDefault: false } })
      }
      await tx.customerAddress.updateMany({ where: { id, customerId }, data: input })
    })
    await ensureADefaultExists(customerId)
    return list(customerId)
  },

  setDefault: async (customerId: string, id: string) => {
    await mustExist(customerId, id)
    await unsetOtherDefaults(customerId, id)
    await prisma.customerAddress.updateMany({ where: { id, customerId }, data: { isDefault: true } })
    return list(customerId)
  },

  remove: async (customerId: string, id: string) => {
    await prisma.customerAddress.deleteMany({ where: { id, customerId } })
    await ensureADefaultExists(customerId)
    return list(customerId)
  },
}
