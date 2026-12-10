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
async function ensureADefaultExists(customerId: string) {
  const hasDefault = await prisma.customerAddress.findFirst({ where: { customerId, isDefault: true } })
  if (hasDefault) return
  const first = await prisma.customerAddress.findFirst({ where: { customerId }, orderBy: { createdAt: 'asc' } })
  if (first) await prisma.customerAddress.update({ where: { id: first.id }, data: { isDefault: true } })
}

export const customerAddressRepository = {
  list,

  create: async (customerId: string, input: AddressInput) => {
    const count = await prisma.customerAddress.count({ where: { customerId } })
    const makeDefault = input.isDefault || count === 0
    await prisma.$transaction(async (tx) => {
      if (makeDefault) await tx.customerAddress.updateMany({ where: { customerId, isDefault: true }, data: { isDefault: false } })
      await tx.customerAddress.create({ data: { ...input, customerId, isDefault: makeDefault } })
    })
    return list(customerId)
  },

  update: async (customerId: string, id: string, input: AddressInput) => {
    await prisma.$transaction(async (tx) => {
      if (input.isDefault) {
        await tx.customerAddress.updateMany({ where: { customerId, isDefault: true, id: { not: id } }, data: { isDefault: false } })
      }
      await tx.customerAddress.updateMany({ where: { id, customerId }, data: { ...input, isDefault: input.isDefault } })
    })
    return list(customerId)
  },

  setDefault: async (customerId: string, id: string) => {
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
