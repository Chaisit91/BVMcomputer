import sharp from 'sharp'
import { z } from 'zod'
import { zodResponseFormat } from 'openai/helpers/zod'
import { Prisma } from '../../../generated/prisma'
import { prisma } from '../../lib/prisma'
import { AiServiceError, ValidationError } from '../../lib/errors'
import { AI_MODEL, openai, toAiServiceError } from '../../lib/openai'
import { productModel, productModelAssetsSelect } from '../build-model/build-model.service'
import { glbMaterials, type GlbMaterial } from './glbMaterials'
import { photoPalette, type PaletteColor } from './palette'
import type { LookMaterials, ModelLook } from './modelLook'

// Makes a product's 3D model look like the product: the colours and finishes of
// the model's materials, read from the product's photo, stored in
// Product.modelLook and applied by the storefront's 3D build view
// (frontendweb assembleBuild.ts). Started by an admin per product (admin-web
// ProductModelLook) or for many at once (scripts/models/generateLooks.ts).
//
// The colours themselves are measured from the photo's pixels (palette.ts); the
// AI model only says which material gets which of those colours and how shiny or
// metallic it is — so a colour on the model is always one really in the photo.
// The same model file often stands in for every product of a category
// (build-model.service.ts), so this is what tells a white card from a black one.

const select = {
  id: true, name: true, category: true, modelLook: true,
  images: { orderBy: [{ isPrimary: 'desc' as const }, { sortOrder: 'asc' as const }], take: 1, select: { url: true } },
  modelAssets: productModelAssetsSelect,
}

async function loadProduct(productId: string) {
  const product = await prisma.product.findUnique({ where: { id: productId }, select })
  if (!product) throw new ValidationError('ไม่พบสินค้า')
  return product
}

export interface ModelLookState {
  look: ModelLook | null
  /** The model the product is shown with now; null when its category has none. */
  model: { url: string; exact: boolean } | null
  imageUrl: string | null
  /** The look was made for another model file (a new one was uploaded since): make it again. */
  stale: boolean
}

export async function getModelLook(productId: string): Promise<ModelLookState> {
  const product = await loadProduct(productId)
  const model = await productModel(product)
  const look = (product.modelLook as ModelLook | null) ?? null
  return { look, model, imageUrl: product.images[0]?.url ?? null, stale: Boolean(look && model && look.modelUrl !== model.url) }
}

export async function clearModelLook(productId: string): Promise<ModelLookState> {
  await loadProduct(productId)
  await prisma.product.update({ where: { id: productId }, data: { modelLook: Prisma.DbNull } })
  return getModelLook(productId)
}

const INSTRUCTIONS = `คุณช่วยแต่งสีโมเดล 3D ของชิ้นส่วนคอมพิวเตอร์ให้เหมือนสินค้าจริงในรูป

ข้อมูลที่ได้: รูปสินค้า, ชุดสีที่วัดจากพิกเซลของรูปแล้ว (palette, ตัดพื้นหลังออกแล้ว, มี index และสัดส่วนพื้นที่), และรายการวัสดุ (material) ของโมเดล พร้อมสีและค่าผิวที่โมเดลใช้อยู่

งาน: ดูว่าวัสดุแต่ละชิ้นในโมเดลตรงกับส่วนไหนของสินค้าในรูป (ดูจากชื่อวัสดุ เช่น GPU_Fan_White = ใบพัด, PSU_Plastic_Black = ตัวเครื่องพลาสติก) แล้วกำหนด:
- color = index ของสีใน palette ที่ตรงกับส่วนนั้นในรูป หรือ null ถ้าให้คงสีเดิม
- metalness (0 = ไม่ใช่โลหะ, 1 = โลหะ) และ roughness (0 = เงาสะท้อน, 1 = ด้าน) ตามที่เห็นในรูป หรือ null ถ้าให้คงเดิม

กติกา:
- ใช้สีจาก palette เท่านั้น ห้ามแต่งสีเอง
- เปลี่ยนเฉพาะส่วนที่เห็นในรูปชัดเจน ส่วนที่มองไม่เห็นหรือเป็นชิ้นมาตรฐาน (PCB, หน้าสัมผัสทอง, ตะกั่ว, ชิป, น็อต, รู, ข้อความเล็ก ๆ) ให้ null
- วัสดุที่เรืองแสง (emissive: ไฟ LED, แถบ RGB, จอ) ให้ color เป็น null เว้นแต่รูปเห็นสีไฟชัดและเป็นสีเดียว
- วัสดุที่มี texture (textured) สีที่ใส่จะคูณกับ texture เดิม ใส่สีเข้มจะทำให้ลายหายเป็นสีทึบ ใช้เฉพาะเมื่อจำเป็น
- ถ้ารูปเป็นกล่องสินค้า ไม่ใช่ตัวสินค้า (เช่น CPU ในกล่อง) หรือดูไม่ออกว่าเป็นส่วนไหน ห้ามเอาสีกล่องไปใส่ ให้ทุกวัสดุเป็น null แล้วบอกเหตุผลใน summary
- summary: ภาษาไทย 1-2 ประโยค สรุปว่าเปลี่ยนอะไร หรือทำไมไม่เปลี่ยน`

function outputSchema(names: [string, ...string[]]) {
  return z.object({
    summary: z.string(),
    materials: z.array(
      z.object({
        name: z.enum(names),
        color: z.number().int().nullable(),
        metalness: z.number().nullable(),
        roughness: z.number().nullable(),
      }),
    ),
  })
}

const pct = (v: number) => `${Math.round(v * 100)}%`
const describe = (m: GlbMaterial) =>
  `- ${m.name}: สีเดิม ${m.color}, metalness ${m.metalness.toFixed(2)}, roughness ${m.roughness.toFixed(2)}` +
  `${m.textured ? ', textured' : ''}${m.emissive ? ', emissive' : ''}`

async function download(url: string, what: string) {
  const res = await fetch(url).catch(() => null)
  if (!res?.ok) throw new ValidationError(`ดาวน์โหลด${what}ไม่ได้`)
  return Buffer.from(await res.arrayBuffer())
}

export async function generateModelLook(productId: string): Promise<ModelLookState> {
  const product = await loadProduct(productId)
  const imageUrl = product.images[0]?.url
  if (!imageUrl) throw new ValidationError('สินค้านี้ยังไม่มีรูป เพิ่มรูปสินค้าก่อน')
  const model = await productModel(product)
  if (!model) throw new ValidationError('หมวดนี้ยังไม่มีไฟล์โมเดล 3D (.glb) อัปโหลดโมเดลก่อน')

  const [image, materials] = await Promise.all([
    download(imageUrl, 'รูปสินค้า'),
    glbMaterials(model.url).catch(() => { throw new ValidationError('อ่านไฟล์โมเดล 3D ไม่ได้') }),
  ])
  if (!materials.length) throw new ValidationError('ไฟล์โมเดล 3D ไม่มีวัสดุให้เปลี่ยนสี')
  let palette: PaletteColor[]
  let photo: Buffer
  try {
    palette = await photoPalette(image)
    photo = await sharp(image).flatten({ background: '#ffffff' }).resize(768, 768, { fit: 'inside' }).jpeg({ quality: 85 }).toBuffer()
  } catch {
    throw new ValidationError('อ่านไฟล์รูปสินค้าไม่ได้')
  }
  if (!palette.length) throw new ValidationError('แยกสินค้าออกจากพื้นหลังของรูปไม่ได้')

  const names = materials.map((m) => m.name) as [string, ...string[]]
  const schema = outputSchema(names)
  const prompt =
    `สินค้า: ${product.name} (หมวด ${product.category})\n\n` +
    `# palette (วัดจากรูป)\n${palette.map((c, i) => `${i}: ${c.hex} (${pct(c.share)} ของพื้นที่สินค้า)`).join('\n')}\n\n` +
    `# วัสดุของโมเดล 3D\n${materials.map(describe).join('\n')}`

  let response
  try {
    response = await openai().chat.completions.parse(
      {
        model: AI_MODEL,
        max_completion_tokens: 16000,
        reasoning_effort: 'low',
        messages: [
          { role: 'system', content: INSTRUCTIONS },
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${photo.toString('base64')}` } },
            ],
          },
        ],
        response_format: zodResponseFormat(schema, 'model_look'),
      },
      // Under the admin site's wait for this call (admin-web productModelLook.service.ts).
      { timeout: 110_000 },
    )
  } catch (error) {
    toAiServiceError(error, 'model-look')
  }
  const output = response.choices[0]?.message.parsed
  if (!output) {
    console.error(`[model-look] no parsable output (finish_reason=${response.choices[0]?.finish_reason})`)
    throw new AiServiceError('ระบบ AI ขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง')
  }

  // Never trust the answer as-is: real material names, real palette colours, values in 0-1.
  const known = new Map(materials.map((m) => [m.name, m]))
  const clamp = (v: number | null) => (v === null || !Number.isFinite(v) ? undefined : Math.round(Math.max(0, Math.min(1, v)) * 100) / 100)
  const looks: LookMaterials = {}
  for (const m of output.materials) {
    const original = known.get(m.name)
    if (!original) continue
    const color = m.color !== null && palette[m.color] ? palette[m.color].hex : undefined
    const metalness = clamp(m.metalness)
    const roughness = clamp(m.roughness)
    const look = {
      ...(color && color !== original.color ? { color } : {}),
      ...(metalness !== undefined && Math.abs(metalness - original.metalness) > 0.02 ? { metalness } : {}),
      ...(roughness !== undefined && Math.abs(roughness - original.roughness) > 0.02 ? { roughness } : {}),
    }
    if (Object.keys(look).length) looks[m.name] = look
  }

  const look: ModelLook = {
    modelUrl: model.url,
    imageUrl,
    palette,
    materials: looks,
    summary: output.summary.trim().slice(0, 300),
    generatedAt: new Date().toISOString(),    // the shape read from the photos for the generated model (productForm.ts) stays
    ...((product.modelLook as unknown as ModelLook | null)?.form ? { form: (product.modelLook as unknown as ModelLook).form } : {}),
  }
  await prisma.product.update({ where: { id: productId }, data: { modelLook: look as unknown as Prisma.InputJsonValue } })
  return { look, model, imageUrl, stale: false }
}
