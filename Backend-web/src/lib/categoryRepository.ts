import { prisma } from './prisma'
import { ValidationError } from './errors'
import { deriveDisplayStatus } from './stockStatus'
import { presentSpecs, publicationFields } from './catalogPresentation'
import { Product, assertValidProductPricing, generateSku } from '../modules/product/product.model'
import type { CatalogCategory, PartCategory, Prisma } from '../../generated/prisma'

// Fields that always live on Product itself, regardless of category.
const PRODUCT_FIELDS = [
  'sku',
  'name',
  'brand',
  'sellingPrice',
  'costPrice',
  'promoPrice',
  'stock',
  'status',
  'publishImmediately',
  'description',
  'badge',
  'isRecommended',
  'dealStartStock',
] as const

function splitBody(body: Record<string, unknown>, subtypeFields: readonly string[]) {
  const product: any = {}
  const subtype: any = {}
  for (const [key, value] of Object.entries(body)) {
    if (subtypeFields.includes(key)) subtype[key] = value
    else if ((PRODUCT_FIELDS as readonly string[]).includes(key)) product[key] = value
  }
  return { product, subtype }
}

// Admins type the name by hand (SKU is system-generated, so it can't catch a
// re-entered item) — this is the one check against adding the same product twice.
export async function assertNoDuplicateProductName(category: CatalogCategory, name: string) {
  const trimmed = (name ?? '').trim()
  if (!trimmed) return
  const existing = await prisma.product.findFirst({
    where: { category, name: { equals: trimmed, mode: 'insensitive' } },
    select: { id: true },
  })
  if (existing) throw new ValidationError(`มีสินค้าชื่อ "${trimmed}" อยู่ในคลังแล้ว`)
}

// Prisma can't express "SpecField.category must equal Product.category" as a
// cross-table constraint, so this checks it explicitly before writing — the
// one place a mismatched category (a GPU field saved onto a RAM product)
// could otherwise slip in unnoticed.
async function assertCategoryMatch(tx: Prisma.TransactionClient, productId: string, expected: PartCategory) {
  const product = await tx.product.findUniqueOrThrow({ where: { id: productId }, select: { category: true } })
  if (product.category !== expected) {
    throw new Error(`Category mismatch: product ${productId} is "${product.category}", expected "${expected}"`)
  }
}

export async function upsertSpecValues(
  tx: Prisma.TransactionClient,
  category: PartCategory,
  productId: string,
  specs: Record<string, unknown> | undefined,
) {
  if (!specs) return
  await assertCategoryMatch(tx, productId, category)
  // Only the fields of the category's spec sheet (src/lib/specCatalog.ts, synced into
  // SpecField by `npm run specs:sync`). An unknown key is an error, never a new field.
  const fields = await tx.specField.findMany({ where: { category, key: { in: Object.keys(specs) } } })
  const byKey = new Map(fields.map((field) => [field.key, field]))
  const unknown = Object.keys(specs).filter((key) => !byKey.has(key))
  if (unknown.length) throw new ValidationError(`Unknown ${category} spec field(s): ${unknown.join(', ')}`)
  for (const [key, raw] of Object.entries(specs)) {
    const fieldId = byKey.get(key)!.id
    const value = raw == null ? '' : String(raw).trim()
    if (!value) {
      await tx.productSpecValue.deleteMany({ where: { productId, fieldId } })
      continue
    }
    await tx.productSpecValue.upsert({
      where: { productId_fieldId: { productId, fieldId } },
      update: { value },
      create: { productId, fieldId, value },
    })
  }
}

async function replaceExtraSpecs(
  tx: Prisma.TransactionClient,
  productId: string,
  extraSpecs: { name: string; detail: string }[] | undefined,
) {
  if (!extraSpecs) return
  await tx.extraSpec.deleteMany({ where: { productId } })
  if (extraSpecs.length) {
    await tx.extraSpec.createMany({ data: extraSpecs.map((s) => ({ productId, name: s.name, detail: s.detail })) })
  }
}

async function replaceVideoLinks(tx: Prisma.TransactionClient, productId: string, videoLinks: string[] | undefined) {
  if (!videoLinks) return
  await tx.productVideoLink.deleteMany({ where: { productId } })
  if (videoLinks.length) {
    await tx.productVideoLink.createMany({ data: videoLinks.map((url) => ({ productId, url })) })
  }
}

function shape(row: any, subtypeAccessor?: string) {
  if (!row) return row
  const { specValues, extraSpecs, videoLinks, ...rest } = row
  const subtype = subtypeAccessor ? rest[subtypeAccessor] : undefined
  const own = { ...rest }
  if (subtypeAccessor) delete own[subtypeAccessor]

  return {
    ...own,
    ...(subtype ?? {}),
    status: deriveDisplayStatus(own.status, own.stock),
    specs: presentSpecs(own.category, Object.fromEntries(specValues.map((v: any) => [v.field.key, v.value]))),
    extraSpecs: extraSpecs.map((e: any) => ({ id: e.id, name: e.name, detail: e.detail })),
    videoLinks: videoLinks.map((v: any) => v.url),
  }
}

interface CategoryRepositoryOptions {
  catalogCategory: CatalogCategory
  partCategory: PartCategory
  // undefined for categories with no genuinely category-specific columns left
  // (motherboard, storage) — they're pure Product rows + EAV specs.
  subtypeAccessor?: string
  subtypeFields?: readonly string[]
  // Values for NOT NULL subtype columns that the admin form no longer sends
  // (not on the spec sheet, src/lib/specCatalog.ts). Used on create only.
  subtypeDefaults?: Record<string, unknown>
}

// ponytail: bodies/rows typed `any` past the split — the category tables are
// structurally identical here (Product + optional 1-1 subtype + EAV) but not
// nominally the same Prisma type, and a full mapped type buys little on what's
// already a passthrough scaffold (see admin.service.ts's own ponytail note on
// swapping in real Zod schemas before production traffic).
export function createCategoryRepository({
  catalogCategory,
  partCategory,
  subtypeAccessor,
  subtypeFields = [],
  subtypeDefaults = {},
}: CategoryRepositoryOptions) {
  const include = {
    specValues: { include: { field: true } },
    extraSpecs: true,
    videoLinks: true,
    ...(subtypeAccessor ? { [subtypeAccessor]: true } : {}),
  }

  const repository = {
    findMany: async () => {
      // Asked for side by side: nested includes wait for each other, one trip to the database apiece.
      const ofCategory = { where: { product: { category: catalogCategory } } }
      const [rows, specValues, extraSpecs, videoLinks] = await Promise.all([
        Product.findMany({ where: { category: catalogCategory }, include: subtypeAccessor ? { [subtypeAccessor]: true } : undefined }),
        prisma.productSpecValue.findMany({ ...ofCategory, select: { productId: true, value: true, field: { select: { key: true } } } }),
        prisma.extraSpec.findMany(ofCategory),
        prisma.productVideoLink.findMany(ofCategory),
      ])
      const byId = new Map(rows.map((row) => [row.id, { ...row, specValues: [] as unknown[], extraSpecs: [] as unknown[], videoLinks: [] as unknown[] }]))
      for (const value of specValues) byId.get(value.productId)?.specValues.push(value)
      for (const spec of extraSpecs) if (spec.productId) byId.get(spec.productId)?.extraSpecs.push(spec)
      for (const link of videoLinks) if (link.productId) byId.get(link.productId)?.videoLinks.push(link)
      return [...byId.values()].map((row) => shape(row, subtypeAccessor))
    },

    // This route's own category only: it must not read what other roles manage (desktop PCs, promo sets).
    findById: async (id: string) => shape(await Product.findFirst({ where: { id, category: catalogCategory }, include }), subtypeAccessor),

    create: async (data: any) => {
      const { specs, extraSpecs, videoLinks, ...body } = data
      const { product, subtype } = splitBody(publicationFields(body), subtypeFields)
      await assertNoDuplicateProductName(catalogCategory, product.name)
      product.sku = generateSku(catalogCategory.toUpperCase())
      assertValidProductPricing(product)

      const created = await prisma.$transaction(async (tx) => {
        const row = await tx.product.create({
          data: {
            ...product,
            category: catalogCategory,
            ...(subtypeAccessor ? { [subtypeAccessor]: { create: { ...subtypeDefaults, ...subtype } } } : {}),
          },
        })
        await upsertSpecValues(tx, partCategory, row.id, specs)
        await replaceExtraSpecs(tx, row.id, extraSpecs)
        await replaceVideoLinks(tx, row.id, videoLinks)
        return row
      })

      return repository.findById(created.id)
    },

    update: async (id: string, data: any) => {
      const { specs, extraSpecs, videoLinks, ...body } = data
      const { product, subtype } = splitBody(publicationFields(body), subtypeFields)
      assertValidProductPricing(product)

      await prisma.$transaction(async (tx) => {
        await tx.product.update({
          where: { id },
          data: {
            ...product,
            ...(subtypeAccessor && Object.keys(subtype).length ? { [subtypeAccessor]: { update: subtype } } : {}),
          },
        })
        await upsertSpecValues(tx, partCategory, id, specs)
        await replaceExtraSpecs(tx, id, extraSpecs)
        await replaceVideoLinks(tx, id, videoLinks)
      })

      return repository.findById(id)
    },

    // Product is the root now — every child (subtype row, spec values, extra
    // specs, video links, images) cascades off it, so this is the only
    // deletion path that can't leave orphans.
    remove: (id: string) => Product.delete({ where: { id } }),
  }

  return repository
}
