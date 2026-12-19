import 'dotenv/config'
import { Prisma } from '../../generated/prisma'
import { prisma } from '../../src/lib/prisma'
import { SHOP_PART_CATEGORIES, categoriesOfSlot } from '../../src/modules/compatibility/categories'
import { generateModelLook } from '../../src/modules/model-look/model-look.service'

// npm run models:looks [-- --all]
// Makes the 3D model colours from the product photo (modules/model-look) for every
// active PC-builder product that has a photo and none yet — or, with --all, for all
// of them again (e.g. after new model files). A few AI calls at a time.

const CONCURRENCY = 3

async function main() {
  const all = process.argv.includes('--all')
  const products = await prisma.product.findMany({
    where: {
      status: 'active',
      category: { in: SHOP_PART_CATEGORIES.flatMap(categoriesOfSlot) },
      images: { some: {} },
      ...(all ? {} : { modelLook: { equals: Prisma.DbNull } }),
    },
    select: { id: true, name: true },
    orderBy: { id: 'asc' },
  })
  console.log(`${products.length} product(s) to colour`)

  let done = 0, failed = 0
  const queue = [...products]
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let p = queue.shift(); p; p = queue.shift()) {
        try {
          const state = await generateModelLook(p.id)
          done++
          console.log(`ok   ${Object.keys(state.look!.materials).length} material(s)  ${p.name.slice(0, 70)}`)
        } catch (error) {
          failed++
          console.log(`FAIL ${(error as Error).message}  ${p.name.slice(0, 70)}`)
        }
      }
    }),
  )
  console.log(`done: ${done} ok, ${failed} failed`)
}

main().finally(() => prisma.$disconnect())
