import { z } from 'zod'
import { zodResponseFormat } from 'openai/helpers/zod'
import { AI_MODEL, openai, toAiServiceError } from '../../lib/openai'
import { AiServiceError } from '../../lib/errors'
import { loadAdvisorStock } from '../build-advisor/advisorStock'
import { SHOP_PART_CATEGORIES, PART_LABELS, type ShopPartCategory } from './categories'

// The AI half of the upgrade advisor (upgrade.service.ts): given the customer's
// current parts, the upgrades they picked, what they use the PC for, their own
// budget and the compatibility check results, the model proposes which shop
// products to upgrade to and explains why. It only proposes: upgrade.service.ts
// keeps nothing it can't verify (real, active, in-stock products of the right
// slot that pass the compatibility rules and fit the budget).

const slotEnum = z.enum(SHOP_PART_CATEGORIES)

const outputSchema = z.object({
  insight: z.string().describe('สรุปภาพรวม 2-4 ประโยคเป็นภาษาไทย: คอขวดของเครื่องตอนนี้ ควรอัปเกรดอะไรก่อน และงบพอหรือไม่'),
  picks: z.array(z.object({
    slot: slotEnum,
    productId: z.string().describe('id ของสินค้าจากรายการสต็อกเท่านั้น'),
    tier: z.enum(['primary', 'sequential']).describe('primary = ซื้อรอบนี้ภายในงบ, sequential = อัปเกรดรอบถัดไปเมื่อมีงบเพิ่ม'),
    label: z.string().describe('ป้ายสั้น ๆ เช่น "แนะนำที่สุด", "คุ้มค่า", "แก้ปัญหาที่พบ", "อัปเกรดลำดับถัดไป"'),
    reasons: z.array(z.string()).describe('เหตุผล 1-3 ข้อ สั้น ๆ ภาษาไทย อิงจากสเปคจริงและการใช้งานของลูกค้า'),
  })),
  skip: z.array(z.object({
    slot: slotEnum,
    reason: z.string().describe('ทำไมชิ้นนี้ยังไม่ต้องอัปเกรด'),
  })),
})

export type AiUpgradePlan = z.infer<typeof outputSchema>

const INSTRUCTIONS = `คุณคือผู้ช่วยแนะนำการอัปเกรดคอมพิวเตอร์ของร้าน MAXCOM ตอบเป็นภาษาไทย

หน้าที่: ดูสเปคเครื่องปัจจุบันของลูกค้า ชิ้นที่ลูกค้าเลือกจะอัปเกรดเอง การใช้งาน งบประมาณ และผลตรวจความเข้ากันได้ แล้วเสนอชิ้นส่วนจากสต็อกของร้านที่คุ้มค่าที่สุด

กฎ:
1. เลือกสินค้าจากรายการสต็อกด้านล่างเท่านั้น ใช้ id ตามที่เขียนไว้ และต้องมีสต็อกมากกว่า 0
2. picks ที่เป็น primary ต้องรวมราคากันแล้วไม่เกินงบ (นับรวมชิ้นที่ลูกค้าเลือกไว้เองในหมวดที่คุณไม่ได้เสนอทดแทนด้วย) ถ้างบไม่พอสำหรับทุกอย่าง ให้เลือกชิ้นที่ช่วยการใช้งานของลูกค้ามากที่สุดก่อน ที่เหลือใส่เป็น sequential
3. ถ้าชิ้นที่ลูกค้าเลือกเองทำให้เกินงบ หรือเข้ากับเครื่องไม่ได้ ให้เสนอรุ่นอื่นในหมวดเดียวกันที่แก้ปัญหานั้นเป็น primary พร้อมบอกเหตุผล
4. ทุกชิ้นต้องเข้ากันได้กับเครื่องหลังอัปเกรด: socket CPU ตรงกับเมนบอร์ด, แรมชนิดเดียวกับที่เมนบอร์ดรองรับ (DDR4/DDR5), PSU จ่ายไฟพอ, การ์ดจอยาวไม่เกินที่เคสรับได้, ชุดระบายความร้อนรองรับ socket ห้ามเสนอ CPU ที่ต้องเปลี่ยนเมนบอร์ดโดยไม่เสนอเมนบอร์ด (และแรมถ้าจำเป็น) ที่เข้ากันมาด้วย
5. ต้องดีกว่าของเดิมจริงสำหรับการใช้งานของลูกค้า ห้ามเสนอรุ่นที่ด้อยกว่าหรือเท่ากับของเดิม
6. เน้นตามการใช้งาน: เล่นเกม = การ์ดจอสำคัญที่สุด, ตัดต่อ/กราฟิก = CPU แรม และการ์ดจอ, ทำงาน/ทั่วไป = SSD และแรมก่อน
7. ชิ้นที่ยังดีพออยู่แล้วให้ใส่ใน skip พร้อมเหตุผล
8. แต่ละหมวดเสนอได้ไม่เกิน 1 ชิ้น ยกเว้นแรม: ถ้าจะแนะนำให้ซื้อแรมรุ่นเดิมเพิ่มอีกแถว ให้ใส่ id ของแรมเดิมเป็น pick ของ ram ได้
9. เหตุผลต้องอ้างสเปคจริง เช่น จำนวนคอร์, VRAM, ความจุ อย่าแต่งตัวเลขขึ้นเอง
10. ทุกชิ้นที่คุณแนะนำใน insight (รวมถึงที่บอกว่าให้อัปเกรดรอบถัดไป) ต้องมีอยู่ใน picks ด้วยเสมอ เพื่อให้ลูกค้ากดเลือกได้
11. เหตุผลแต่ละข้อเป็นประโยคสั้น ๆ ไม่เกินประมาณ 100 ตัวอักษร ไม่ต้องใส่ชื่อรุ่นหรือราคาซ้ำ เพราะการ์ดแสดงอยู่แล้ว

# สต็อกสินค้าของร้าน (ราคาเป็นบาท)
`

export interface AiUpgradeInput {
  budget: number | null
  usage: string
  current: Partial<Record<ShopPartCategory, string>>
  chosen: Partial<Record<ShopPartCategory, string>>
  unknownParts: ShopPartCategory[]
  /** One line per compatibility check of the build with the chosen upgrades. */
  checks: string[]
}

/** Asks the model for an upgrade plan. Throws AiServiceError when the AI can't answer. */
export async function askUpgradePlan(input: AiUpgradeInput): Promise<AiUpgradePlan> {
  const api = openai()
  const stock = await loadAdvisorStock()

  const line = (ids: Partial<Record<ShopPartCategory, string>>) =>
    SHOP_PART_CATEGORIES.filter((slot) => ids[slot]).map((slot) => `- ${PART_LABELS[slot]} (${slot}): id=${ids[slot]}`).join('\n') || '- (ไม่มี)'

  const question = [
    `งบประมาณอัปเกรด: ${input.budget ? `${input.budget.toLocaleString('en-US')} บาท` : 'ไม่ได้ระบุ'}`,
    `การใช้งาน: ${input.usage || 'ไม่ได้ระบุ'}`,
    `\nสเปคเครื่องปัจจุบัน (ดูรายละเอียดจาก id ในรายการสต็อก):\n${line(input.current)}`,
    input.unknownParts.length ? `ลูกค้าไม่ได้ระบุ: ${input.unknownParts.map((s) => PART_LABELS[s]).join(', ')}` : '',
    `\nชิ้นที่ลูกค้าเลือกจะอัปเกรดเอง:\n${line(input.chosen)}`,
    `\nผลตรวจความเข้ากันได้ของเครื่องหลังอัปเกรดตามที่ลูกค้าเลือก:\n${input.checks.join('\n') || '- ไม่มีข้อมูล'}`,
  ].filter(Boolean).join('\n')

  let response
  try {
    response = await api.chat.completions.parse(
      {
        model: AI_MODEL,
        max_completion_tokens: 12000,
        reasoning_effort: 'low',
        messages: [
          { role: 'system', content: INSTRUCTIONS + stock.text },
          { role: 'user', content: question },
        ],
        response_format: zodResponseFormat(outputSchema, 'upgrade_plan'),
      },
      // The storefront waits 90 s (frontendweb services/upgrade/aiService.ts).
      { timeout: 75_000 },
    )
  } catch (error) {
    toAiServiceError(error, 'upgrade-ai')
  }

  const output = response.choices[0]?.message.parsed
  if (!output) throw new Error(`[upgrade-ai] no parsable output (finish_reason=${response.choices[0]?.finish_reason})`)
  return output
}

// ---- whole upgrade sets (step 2 of the upgrade flow) ----

const setsSchema = z.object({
  sets: z.array(z.object({
    name: z.string().describe('ชื่อชุดสั้น ๆ เช่น "คุ้มค่าที่สุด", "สมดุล", "แรงสุดในงบ"'),
    summary: z.string().describe('1-2 ประโยค: ชุดนี้เน้นอะไร เหมาะกับใคร'),
    picks: z.array(z.object({
      slot: slotEnum,
      productId: z.string().describe('id ของสินค้าจากรายการสต็อกเท่านั้น'),
      reason: z.string().describe('เหตุผลสั้น ๆ ไม่เกินประมาณ 80 ตัวอักษร'),
    })),
  })),
})

export type AiUpgradeSets = z.infer<typeof setsSchema>

const SETS_INSTRUCTIONS = `คุณคือผู้ช่วยจัดชุดอัปเกรดคอมพิวเตอร์ของร้าน MAXCOM ตอบเป็นภาษาไทย

หน้าที่: จากสเปคเครื่องปัจจุบันของลูกค้า การใช้งาน และงบประมาณ ให้จัด "ชุดอัปเกรด" 3 ชุดที่แตกต่างกันจริง ๆ ให้ลูกค้าเลือก เช่น
- ชุดประหยัด/คุ้มค่าที่สุด: ใช้งบน้อยแต่ได้ผลชัด
- ชุดสมดุล: ใช้งบส่วนใหญ่ อัปเกรดหลายจุดให้เครื่องสมดุล
- ชุดแรงสุดในงบ: ทุ่มงบให้ชิ้นที่มีผลต่อการใช้งานมากที่สุด
(ถ้างบพอและคุ้มกว่า ชุดใดชุดหนึ่งเป็นการเปลี่ยนแพลตฟอร์ม CPU + เมนบอร์ด + แรมใหม่ก็ได้)

กฎ:
1. เลือกสินค้าจากรายการสต็อกด้านล่างเท่านั้น ใช้ id ตามที่เขียน และต้องมีสต็อกมากกว่า 0
2. ราคารวมของแต่ละชุดต้องไม่เกินงบ
3. ทุกชิ้นในชุดต้องเข้ากันได้กับเครื่องหลังอัปเกรด: socket CPU ตรงกับเมนบอร์ด, ชนิดแรมตรงกับเมนบอร์ด, PSU จ่ายไฟพอสำหรับการ์ดจอ, การ์ดจอยาวไม่เกินที่เคสรับได้, ชุดระบายความร้อนรองรับ socket ถ้าเปลี่ยน CPU คนละ socket ต้องใส่เมนบอร์ด (และแรมถ้าจำเป็น) มาในชุดเดียวกัน
4. ทุกชิ้นต้องดีกว่าของเดิมสำหรับการใช้งานของลูกค้า ห้ามใส่รุ่นที่ด้อยกว่าหรือเท่ากับของเดิม (ยกเว้นแรม: ใส่ id แรมเดิมได้ หมายถึงซื้อเพิ่มอีกแถว)
5. แต่ละชุดมีได้หมวดละ 1 ชิ้น และแต่ละชุดต้องต่างกันอย่างน้อย 1 ชิ้น
6. เน้นตามการใช้งาน: เล่นเกม = การ์ดจอสำคัญที่สุด, ตัดต่อ/กราฟิก = CPU แรม และการ์ดจอ, ทำงาน/ทั่วไป = SSD และแรมก่อน
7. เหตุผลอ้างสเปคจริง อย่าแต่งตัวเลขขึ้นเอง และไม่ต้องใส่ชื่อรุ่นหรือราคาซ้ำ

# สต็อกสินค้าของร้าน (ราคาเป็นบาท)
`

/** Asks the model for several upgrade sets. Throws AiServiceError when the AI can't answer. */
export async function askUpgradeSets(input: AiUpgradeInput): Promise<AiUpgradeSets> {
  const api = openai()
  const stock = await loadAdvisorStock()
  const current = SHOP_PART_CATEGORIES.filter((slot) => input.current[slot])
    .map((slot) => `- ${PART_LABELS[slot]} (${slot}): id=${input.current[slot]}`).join('\n') || '- (ไม่มี)'
  const question = [
    `งบประมาณอัปเกรด: ${input.budget ? `${input.budget.toLocaleString('en-US')} บาท` : 'ไม่ได้ระบุ'}`,
    `การใช้งาน: ${input.usage || 'ไม่ได้ระบุ'}`,
    `\nสเปคเครื่องปัจจุบัน (ดูรายละเอียดจาก id ในรายการสต็อก):\n${current}`,
    input.unknownParts.length ? `ลูกค้าไม่ได้ระบุ: ${input.unknownParts.map((s) => PART_LABELS[s]).join(', ')}` : '',
    `\nผลตรวจความเข้ากันได้ของเครื่องปัจจุบัน:\n${input.checks.join('\n') || '- ไม่มีข้อมูล'}`,
  ].filter(Boolean).join('\n')

  let response
  try {
    response = await api.chat.completions.parse(
      {
        model: AI_MODEL,
        max_completion_tokens: 14000,
        reasoning_effort: 'low',
        messages: [
          { role: 'system', content: SETS_INSTRUCTIONS + stock.text },
          { role: 'user', content: question },
        ],
        response_format: zodResponseFormat(setsSchema, 'upgrade_sets'),
      },
      // Several whole sets take longer than one plan; the storefront waits 120 s (upgradeSetsService.ts).
      { timeout: 110_000 },
    )
  } catch (error) {
    toAiServiceError(error, 'upgrade-sets')
  }
  const output = response.choices[0]?.message.parsed
  if (!output) {
    console.error(`[upgrade-sets] no parsable output (finish_reason=${response.choices[0]?.finish_reason})`)
    throw new AiServiceError('ระบบ AI ขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง')
  }
  return output
}
