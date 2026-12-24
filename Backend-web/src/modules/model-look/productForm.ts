import sharp from 'sharp'
import { z } from 'zod'
import { zodResponseFormat } from 'openai/helpers/zod'
import { AiServiceError, ValidationError } from '../../lib/errors'
import { AI_MODEL, openai, toAiServiceError } from '../../lib/openai'

// A product's shape, read from its photos: what a product name doesn't say but
// the generated 3D model needs (scripts/models/generatePartModels.ts) — e.g. a
// liquid cooler's pump head is round or square, with a screen or an RGB cap.
// Stored as Product.modelLook.form; one schema per category that needs one.

const FORMS = {
  liquid_cooler: {
    schema: z.object({
      pump_shape: z.enum(['round', 'square', 'rectangle']),
      pump_top: z.enum(['lcd', 'rgb', 'plain']),
      note: z.string(),
    }),
    ask: `ดูหัวปั๊ม (ส่วนที่ติดบน CPU ไม่ใช่หม้อน้ำหรือพัดลม) ในรูป แล้วตอบ:
- pump_shape: รูปทรงฝาหน้าของหัวปั๊มเมื่อมองตรง ๆ — round = กลม, square = สี่เหลี่ยมจัตุรัส (มุมโค้งได้), rectangle = สี่เหลี่ยมผืนผ้า กว้างกว่าสูงชัดเจน
- pump_top: lcd = มีจอแสดงผล (จอสี/จอภาพ/จอดิจิทัลแสดงตัวเลข), rgb = ฝาไฟ RGB หรือ infinity mirror ไม่มีจอ, plain = ฝาเรียบไม่มีไฟ
- note: ภาษาไทยสั้น ๆ ว่าเห็นอะไร
ถ้ารูปเห็นหัวปั๊มไม่ชัด ให้ใช้ความรู้เกี่ยวกับรุ่นนี้ประกอบ`,
  },
  case: {
    schema: z.object({
      front: z.enum(['glass', 'mesh', 'solid']),
      panoramic: z.boolean(),
      screen: z.enum(['none', 'side', 'front', 'top']),
      rgb_strip: z.boolean(),
      fans_front: z.number().int(),
      fans_top: z.number().int(),
      fans_bottom: z.number().int(),
      fans_rear: z.number().int(),
      fans_rgb: z.boolean(),
      note: z.string(),
    }),
    ask: `ดูเคสคอมพิวเตอร์ในรูป แล้วตอบ:
- front: ฝาหน้าเป็น glass = กระจก, mesh = ตะแกรงรู, solid = แผงทึบ (พลาสติก/โลหะ/ไม้)
- panoramic: true ถ้ากระจกหน้าและข้างต่อกันไร้เสามุม (ตู้ปลา)
- screen: เคสมีจอแสดงผลในตัวไหม — none, side = จอที่ฝาข้างหรือในตัวเคสฝั่งกระจก, front = จอที่ฝาหน้า, top = จอด้านบน
- rgb_strip: true ถ้ามีแถบไฟ RGB บนตัวเคส (ไม่นับไฟพัดลม)
- fans_front / fans_top / fans_bottom / fans_rear: จำนวนพัดลมที่ติดมากับเคสที่เห็นในแต่ละด้าน (0 ถ้าไม่มี)
- fans_rgb: true ถ้าพัดลมที่ติดมามีไฟ RGB
- note: ภาษาไทยสั้น ๆ
ถ้ารูปไม่ชัด ให้ใช้ความรู้เกี่ยวกับรุ่นนี้ประกอบ`,
  },
  motherboard: {
    schema: z.object({
      rgb_zones: z.array(z.enum(['io_shroud', 'chipset', 'vrm', 'board_edge', 'ram_side'])),
      io_screen: z.boolean(),
      accent: z.enum(['none', 'silver', 'gold', 'red', 'blue', 'white', 'rgb_pattern']),
      heatsink_style: z.enum(['finned', 'flat', 'stacked_fins']),
      debug_display: z.boolean(),
      onboard_buttons: z.boolean(),
      m2_heatsinks: z.number().int(),
      note: z.string(),
    }),
    ask: `ดูเมนบอร์ดในรูป แล้วตอบ:
- rgb_zones: ตำแหน่งที่มีไฟ RGB — io_shroud = ฝาครอบพอร์ตหลัง, chipset = ฮีตซิงก์ชิปเซ็ต, vrm = ฮีตซิงก์ VRM, board_edge = ขอบบอร์ดด้านขวา, ram_side = ข้างสล็อตแรม (ว่างถ้าไม่มีไฟ)
- io_screen: true ถ้าฝาครอบ IO มีจอ LCD/OLED
- accent: สีลวดลายเน้นบนฮีตซิงก์ (none ถ้าไม่มี)
- heatsink_style: finned = มีครีบร่อง, flat = แผ่นเรียบ, stacked_fins = ครีบซ้อนเป็นชั้นแบบซิงค์จริง
- debug_display: true ถ้ามีจอ Q-code/Debug 2 หลัก
- onboard_buttons: true ถ้ามีปุ่ม Power/Reset บนบอร์ด
- m2_heatsinks: จำนวนแผ่นฮีตซิงก์ M.2 ที่เห็น
- note: ภาษาไทยสั้น ๆ`,
  },
  ram: {
    schema: z.object({
      rgb: z.boolean(),
      spreader: z.enum(['none', 'flat', 'angular', 'tall_fins']),
      note: z.string(),
    }),
    ask: `ดูแรมในรูป แล้วตอบ:
- rgb: true ถ้ามีแถบไฟ RGB ด้านบน
- spreader: none = ไม่มีฮีตสเปรดเดอร์ (เห็นชิป), flat = แผ่นเรียบเตี้ย, angular = ทรงเหลี่ยมมีมุมเฉียง, tall_fins = ครีบสูงด้านบน
- note: ภาษาไทยสั้น ๆ`,
  },
  gpu: {
    schema: z.object({
      rgb_strip: z.boolean(),
      fan_rgb: z.boolean(),
      rgb_logo: z.boolean(),
      backplate: z.boolean(),
      note: z.string(),
    }),
    ask: `ดูการ์ดจอในรูป แล้วตอบ:
- rgb_strip: true ถ้ามีแถบไฟ RGB บนฝาครอบหรือขอบด้านบน
- fan_rgb: true ถ้าพัดลมหรือวงพัดลมมีไฟ RGB
- rgb_logo: true ถ้ามีโลโก้เรืองแสงที่ขอบด้านบน
- backplate: true ถ้ามีแบ็คเพลตโลหะ
- note: ภาษาไทยสั้น ๆ`,
  },
  air_cooler: {
    schema: z.object({
      top_rgb: z.boolean(),
      fan_rgb: z.boolean(),
      top_screen: z.boolean(),
      note: z.string(),
    }),
    ask: `ดูซิงค์ลม CPU ในรูป แล้วตอบ:
- top_rgb: true ถ้าฝาบนมีไฟ RGB
- fan_rgb: true ถ้าพัดลมมีไฟ RGB
- top_screen: true ถ้าฝาบนมีจอแสดงผลหรือจอตัวเลขอุณหภูมิ
- note: ภาษาไทยสั้น ๆ`,
  },
} as const

export type FormCategory = keyof typeof FORMS
export type ProductForm = Record<string, string>

export const hasForm = (category: string): category is FormCategory => category in FORMS

/** Asks the AI model for the shape of a product from up to three of its photos. */
export async function readProductForm(name: string, category: FormCategory, imageUrls: string[]): Promise<ProductForm> {
  const form = FORMS[category]
  const photos: string[] = []
  for (const url of imageUrls.slice(0, 3)) {
    const res = await fetch(url).catch(() => null)
    if (!res?.ok) continue
    try {
      const jpg = await sharp(Buffer.from(await res.arrayBuffer())).flatten({ background: '#ffffff' })
        .resize(640, 640, { fit: 'inside' }).jpeg({ quality: 80 }).toBuffer()
      photos.push(`data:image/jpeg;base64,${jpg.toString('base64')}`)
    } catch { /* not an image we can read */ }
  }
  if (!photos.length) throw new ValidationError('ดาวน์โหลดรูปสินค้าไม่ได้')

  let response
  try {
    response = await openai().chat.completions.parse(
      {
        model: AI_MODEL,
        max_completion_tokens: 4000,
        reasoning_effort: 'low',
        messages: [
          { role: 'system', content: 'คุณดูรูปสินค้าชิ้นส่วนคอมพิวเตอร์ แล้วบอกรูปทรงของมันเพื่อใช้สร้างโมเดล 3D' },
          {
            role: 'user',
            content: [
              { type: 'text', text: `สินค้า: ${name}\n\n${form.ask}` },
              ...photos.map((url) => ({ type: 'image_url' as const, image_url: { url } })),
            ],
          },
        ],
        response_format: zodResponseFormat(form.schema, 'product_form'),
      },
      { timeout: 110_000 },
    )
  } catch (error) {
    toAiServiceError(error, 'product-form')
  }
  const parsed = response.choices[0]?.message.parsed
  if (!parsed) throw new AiServiceError('ระบบ AI ขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง')
  return Object.fromEntries(Object.entries(parsed).map(([k, v]) => [k, Array.isArray(v) ? v.join(',') : String(v).slice(0, 200)]))
}
