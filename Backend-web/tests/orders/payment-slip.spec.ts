import { test, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { createFixtureCustomer, deleteFixtureCustomer, prisma } from '../support/fixtures'
import { customerSessionCookieHeader } from '../support/jwt'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
const slip = { name: 'slip.png', mimeType: 'image/png', buffer: PNG }

test('QR payment: the exact amount is asked, only the owner can send a slip, and it waits for staff to confirm', async ({ request }) => {
  const [owner, stranger] = [await createFixtureCustomer(), await createFixtureCustomer()]
  const order = await prisma.order.create({
    data: {
      orderCode: `PW-SLIP-${Date.now()}`, customerId: owner.id, customerName: 'PW Slip', customerPhone: '0812345678',
      shippingAddress: '1', postalCode: '10500', province: 'กรุงเทพมหานคร', district: 'บางรัก', subdistrict: 'สีลม',
      paymentMethod: 'qr',
      items: { create: [{ name: 'PW Item', category: 'ram', unitPrice: 1500, quantity: 2 }] },
    },
  })
  const url = `/api/public/account/orders/${order.id}`
  const mine = { headers: { Cookie: customerSessionCookieHeader(owner.id) } }
  const theirs = { headers: { Cookie: customerSessionCookieHeader(stranger.id) } }
  const saved = () => prisma.order.findUniqueOrThrow({ where: { id: order.id } })
  try {
    const info = await (await request.get(`${url}/payment`, mine)).json()
    expect(info).toMatchObject({ amount: 3000 + Number(order.shippingFee ?? 0), paymentStatus: 'pending', slip: null })
    // PromptPay's own format: field 54 is the amount, with its length in front.
    if (info.promptpay) expect(info.promptpay.payload).toContain(`54${String(info.amount.toFixed(2).length).padStart(2, '0')}${info.amount.toFixed(2)}`)

    expect((await request.get(`${url}/payment`, theirs)).status()).toBe(404)
    expect((await request.post(`${url}/slip`, { ...theirs, multipart: { slip } })).status()).toBe(404)
    expect((await request.post(`${url}/slip`, { multipart: { slip } })).status()).toBe(401)
    const text = { name: 'slip.txt', mimeType: 'text/plain', buffer: Buffer.from('paid, trust me') }
    expect((await request.post(`${url}/slip`, { ...mine, multipart: { slip: text } })).status()).toBe(400)
    expect((await saved()).paymentSlipFilename).toBe('')

    expect((await request.post(`${url}/slip`, { ...mine, multipart: { slip } })).status()).toBe(200)
    expect((await saved()).paymentSlipFilename).toContain(order.id)
    expect((await saved()).paymentStatus).toBe('pending')

    for (const data of [{ paymentStatus: 'paid' as const }, { paymentStatus: 'pending' as const, status: 'cancelled' as const }]) {
      await prisma.order.update({ where: { id: order.id }, data })
      expect((await request.post(`${url}/slip`, { ...mine, multipart: { slip } })).status(), JSON.stringify(data)).toBe(400)
    }
  } finally {
    const images = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!).storage.from('images')
    const folder = `payment-slips/${order.id}`
    const { data: files } = await images.list(folder)
    if (files?.length) await images.remove(files.map((file) => `${folder}/${file.name}`))
    await prisma.order.deleteMany({ where: { id: order.id } })
    await deleteFixtureCustomer(owner.id)
    await deleteFixtureCustomer(stranger.id)
  }
})
