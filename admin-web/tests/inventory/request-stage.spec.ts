import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

test('the build list says who started a request and follows its order through payment and delivery', async ({ page, context }) => {
  test.setTimeout(90_000) // reloads the list once per stage
  const admin = await createFixtureAdmin('super_admin')
  const suffix = Date.now()
  const address = { customerName: 'PW Stage', customerPhone: '0', shippingAddress: '-', subdistrict: '-', district: '-', province: '-', postalCode: '-' }
  const order = await prisma.order.create({ data: { orderCode: `PW-STG-${suffix}`, ...address, paymentMethod: 'qr' } })
  const asked = await prisma.customBuild.create({ data: { orderNo: `PW-ASK-${suffix}`, customerNameSnapshot: 'PW Stage', requestedByCustomer: true } })
  const made = await prisma.customBuild.create({ data: { orderNo: `PW-OWN-${suffix}`, customerNameSnapshot: 'PW Stage', orderId: order.id, status: 'done' } })
  try {
    await loginAs(context, admin.id, admin.role)
    const row = (no: string) => page.getByRole('row', { name: new RegExp(no) })
    await page.goto('/inventory/custom-build')
    await expect(row(asked.orderNo)).toContainText('ลูกค้าส่งคำขอมา')
    await expect(row(asked.orderNo)).toContainText('ต้องเลือกสินค้าให้ลูกค้า')
    await expect(row(made.orderNo)).toContainText('แอดมินเพิ่มเอง')

    for (const [data, label] of [
      [{}, 'รอลูกค้าชำระเงิน'],
      [{ paymentSlipFilename: 'slip.jpg' }, 'ลูกค้าส่งสลิปแล้ว ต้องตรวจ'],
      [{ paymentStatus: 'paid' }, 'ชำระแล้ว รอจัดส่ง'],
      [{ status: 'shipping' }, 'กำลังจัดส่ง'],
      [{ status: 'completed' }, 'จัดส่งสำเร็จ'],
      [{ status: 'cancelled' }, 'ยกเลิก'],
      [{ status: 'pending', paymentStatus: 'pending', paymentMethod: 'cod', paymentSlipFilename: '' }, 'เก็บเงินปลายทาง รอจัดส่ง'],
    ] as const) {
      await prisma.order.update({ where: { id: order.id }, data })
      await page.reload()
      await expect(row(made.orderNo)).toContainText(label)
    }

    await page.getByLabel('กรองตามขั้นตอน').selectOption({ label: 'แอดมินต้องทำ' })
    await expect(row(asked.orderNo)).toBeVisible()
    await expect(row(made.orderNo)).toHaveCount(0)

    await page.goto('/manage/orders')
    await expect(row(order.orderCode)).toContainText('แอดมินจัดสเปคให้')
  } finally {
    await prisma.customBuild.deleteMany({ where: { id: { in: [asked.id, made.id] } } })
    await prisma.order.delete({ where: { id: order.id } })
    await deleteFixtureAdmin(admin.id)
  }
})
