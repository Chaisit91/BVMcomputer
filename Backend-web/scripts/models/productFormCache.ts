import { prisma } from '../../src/lib/prisma'
import { readProductForm, type ProductForm } from '../../src/modules/model-look/productForm'

// The shape a product's photos show (src/modules/model-look/productForm.ts), read once
// and kept in Product.modelLook.form, for the model generators in this folder.

export type LookRow = { id: string; name: string; modelLook: unknown; images: { url: string }[] }
type FormCat = Parameters<typeof readProductForm>[1]

/** The product's shape from its photos: the one kept in its look, else asked of the AI model and kept. */
export async function productForm(p: LookRow, category: FormCat): Promise<ProductForm | null> {
  const look = p.modelLook as { form?: ProductForm } | null
  if (look?.form) return look.form
  try {
    const form = await readProductForm(p.name, category, p.images.map((i) => i.url))
    console.log(`form ${p.name}: ${JSON.stringify(form)}`)
    // kept only beside a look: Product.modelLook is read as a whole look elsewhere
    if (look && typeof look === 'object') {
      await prisma.product.update({ where: { id: p.id }, data: { modelLook: { ...(look as object), form } } })
    }
    return form
  } catch (error) {
    console.warn(`form ${p.name}: ${(error as Error).message} — going by the name`)
    return null
  }
}

