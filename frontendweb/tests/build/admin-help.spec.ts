import { test, expect } from '@playwright/test'
import { signIn } from '../support/app'

for (const [path, name] of [
  ['/build', 'ให้แอดมินช่วยจัดสเปค'],
  ['/upgrade-pc', 'ให้แอดมินช่วยอัปเกรด'],
] as const) {
  test.describe(`${path} — asking staff for help`, () => {
    test('a signed-out visitor gets the login dialog, not the form', async ({ page }) => {
      await page.goto(path)
      await page.getByRole('button', { name }).click()
      await expect(page.getByRole('button', { name: 'ส่งคำขอให้แอดมิน' })).toHaveCount(0)
      await expect(page.getByRole('dialog')).toBeVisible()
    })

    test('the form validates, and a request that never reached the backend is not shown as sent', async ({ page }) => {
      await page.goto(path)
      await signIn(page)
      await page.getByRole('button', { name }).click()
      await page.getByRole('button', { name: 'ส่งคำขอให้แอดมิน' }).click()
      await expect(page.getByText('กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง')).toBeVisible()
      await expect(page.getByText('กรอกเป็นตัวเลข ไม่น้อยกว่า 500 บาท')).toBeVisible()

      await page.route('**/account/service-requests', (route) => route.abort())
      await page.getByLabel(/เบอร์โทรศัพท์/).fill('081-234-5678')
      await page.getByLabel(/ใช้งานหลักเพื่อ/).last().selectOption('เล่นเกม')
      await page.getByRole('dialog').getByLabel(/งบประมาณ/).fill('25,000')
      await page.getByRole('button', { name: 'ส่งคำขอให้แอดมิน' }).click()
      await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
      await expect(page.getByText('ส่งคำขอเรียบร้อยแล้ว')).toHaveCount(0)
    })
  })
}
