import type { Prisma } from '../../generated/prisma'
import { generateSku } from '../modules/product/product.model'
import { ValidationError } from './errors'
import { prisma } from './prisma'

export interface BundleOrderInput {
  customerPhone?: string
  shippingAddress?: string
  subdistrict?: string
  district?: string
  province?: string
  postalCode?: string
  paymentMethod?: string
}

export interface BundleLine {
  productId: string
  name: string
  category: any
  unitPrice: unknown
}

// What the admin lists need to show payment and delivery progress of the resulting order.
export const requestOrderSelect = { id: true, status: true, paymentStatus: true, paymentMethod: true, paymentSlipFilename: true } as const

export function toRequestOrder(order: { paymentSlipFilename: string } | null | undefined) {
  if (!order) return null
  const { paymentSlipFilename, ...rest } = order
  return { ...rest, slipSent: paymentSlipFilename !== '' }
}

// Turns an admin-handled bundle (custom build, upgrade quote) into a real, payable Order.
// All or nothing: stock, the order and the link back to the bundle. `link` must only write
// while the bundle has no order yet and return how many rows it changed, so a double click
// can never create two orders.
export async function createOrderFromBundle(args: {
  customerId: string | null
  customerNameSnapshot: string
  input: BundleOrderInput
  lines: BundleLine[]
  link: (tx: Prisma.TransactionClient, orderId: string) => Promise<number>
  alreadyConvertedMessage: string
}) {
  const { customerId, input, lines } = args
  const total = lines.reduce((sum, l) => sum + Number(l.unitPrice), 0)
  if (total <= 0) throw new ValidationError('กรุณาใส่ราคาก่อนสร้างคำสั่งซื้อ')

  let customerName = args.customerNameSnapshot
  let customerPhone = input.customerPhone ?? ''
  let address: { addressLine: string; subdistrict: string; district: string; province: string; postalCode: string } | null = null
  if (customerId) {
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      include: { addresses: { where: { isDefault: true }, take: 1 } },
    })
    if (customer) {
      customerName = customer.fullName
      customerPhone = input.customerPhone || customer.phone
      address = customer.addresses[0] ?? null
    }
  }

  const order = await prisma.$transaction(
    async (tx) => {
      for (const line of lines) {
        const taken = await tx.product.updateMany({
          where: { id: line.productId, stock: { gte: 1 } },
          data: { stock: { decrement: 1 } },
        })
        if (taken.count === 0) throw new ValidationError(`${line.name} มีสินค้าไม่เพียงพอ`)
      }
      const created = await tx.order.create({
        data: {
          orderCode: generateSku('ORD'),
          customerId,
          customerName,
          customerPhone,
          shippingAddress: input.shippingAddress || address?.addressLine || '',
          subdistrict: input.subdistrict || address?.subdistrict || '',
          district: input.district || address?.district || '',
          province: input.province || address?.province || '',
          postalCode: input.postalCode || address?.postalCode || '',
          paymentMethod: input.paymentMethod ?? 'bank',
          tracksStock: true,
          items: { create: lines.map((l) => ({ productId: l.productId, name: l.name, category: l.category, quantity: 1, unitPrice: l.unitPrice as any })) },
        },
      })
      if ((await args.link(tx, created.id)) === 0) throw new ValidationError(args.alreadyConvertedMessage)
      return created
    },
    { timeout: 15_000 },
  )

  return { orderId: order.id, orderCode: order.orderCode, total }
}
