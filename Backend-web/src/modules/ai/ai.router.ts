// Admin side of the PC-builder integration (mounted at /api/ai behind
// inventory_manager): service status, catalog search, and the shop-product ->
// AI-catalog mapping the compatibility checks rely on. Mapping storage lives
// behind aiMapping.ts.
import { Router } from 'express'
import { z } from 'zod'
import { ValidationError } from '../../lib/errors'
import { prisma } from '../../lib/prisma'
import { aiService, AI_CATEGORIES } from './ai.service'
import { aiCategoriesFor, isShopPartCategory, SHOP_PART_CATEGORIES } from './aiCategory'
import { saveAiId, withAiIds } from './aiMapping'
import { loadAiCatalog, suggestMatch } from './catalogMatch'
import { analyzeUpgrade } from './upgradeAnalysis.service'

export const aiRouter = Router()

const RESOLVE_BATCH = 20 // /v1/resolve accepts at most 20 IDs per call

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value)
  if (!result.success) throw new ValidationError(result.error.issues.map((issue) => issue.message).join(', '))
  return result.data
}

async function resolveNames(ids: string[]) {
  const names = new Map<string, { name: string; category: string }>()
  const unique = [...new Set(ids)]
  for (let i = 0; i < unique.length; i += RESOLVE_BATCH) {
    const { parts } = await aiService.resolve(unique.slice(i, i + RESOLVE_BATCH))
    for (const part of parts) names.set(part.part_id, { name: part.name, category: part.category })
  }
  return names
}

aiRouter.get('/health', async (_req, res) => {
  res.json(await aiService.health())
})

aiRouter.get('/parts', async (req, res) => {
  const query = parse(z.object({
    category: z.enum(AI_CATEGORIES),
    q: z.string().trim().max(200).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  }).strict(), req.query)
  res.json(await aiService.parts(query))
})

// Shop products with their AI mapping. `aiName: null` on a mapped product means
// the stored aiCatalogId is no longer in the AI's catalog (needs re-mapping).
aiRouter.get('/mappings', async (req, res) => {
  const query = parse(z.object({
    category: z.enum(SHOP_PART_CATEGORIES).optional(),
    status: z.enum(['all', 'mapped', 'unmapped']).default('all'),
  }).strict(), req.query)
  const products = (await withAiIds(await prisma.product.findMany({
    where: { category: query.category ?? { in: [...SHOP_PART_CATEGORIES] } },
    select: { id: true, name: true, brand: true, sku: true, category: true, status: true },
    orderBy: [{ category: 'asc' }, { name: 'asc' }],
  }))).filter((p) => query.status === 'all' || (query.status === 'mapped') === Boolean(p.aiCatalogId))
  const names = await resolveNames(products.map((p) => p.aiCatalogId).filter((id): id is string => Boolean(id)))
  const items = products.map((p) => ({ ...p, aiName: p.aiCatalogId ? names.get(p.aiCatalogId)?.name ?? null : null }))
  res.json({
    items,
    counts: {
      total: items.length,
      mapped: items.filter((p) => p.aiCatalogId).length,
      stale: items.filter((p) => p.aiCatalogId && !p.aiName).length,
    },
  })
})

aiRouter.put('/mappings/:productId', async (req, res) => {
  const { aiCatalogId } = parse(z.object({ aiCatalogId: z.string().trim().min(1).max(200).nullable() }).strict(), req.body)
  const productId = String(req.params.productId)
  const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true, category: true } })
  if (!product) {
    res.status(404).json({ message: 'Product not found' })
    return
  }
  if (!isShopPartCategory(product.category)) throw new ValidationError('Only individual PC parts can be mapped')
  let aiName: string | null = null
  if (aiCatalogId) {
    const part = (await resolveNames([aiCatalogId])).get(aiCatalogId)
    if (!part) throw new ValidationError('aiCatalogId is not in the AI catalog')
    if (!(aiCategoriesFor(product.category) as string[]).includes(part.category)) {
      throw new ValidationError(`AI part is a ${part.category}, product is a ${product.category}`)
    }
    aiName = part.name
  }
  await saveAiId(product.id, aiCatalogId)
  res.json({ id: product.id, aiCatalogId, aiName })
})

// Name/brand match suggestions for unmapped products. With apply: true, saves
// the `high` confidence ones; `medium` ones are only listed for an admin.
aiRouter.post('/mappings/suggest', async (req, res) => {
  const { apply, category } = parse(z.object({
    apply: z.boolean().default(false),
    category: z.enum(SHOP_PART_CATEGORIES).optional(),
  }).strict(), req.body ?? {})
  const products = (await withAiIds(await prisma.product.findMany({
    where: { category: category ?? { in: [...SHOP_PART_CATEGORIES] } },
    select: { id: true, name: true, brand: true, category: true },
  }))).filter((p) => !p.aiCatalogId)
  const catalog = await loadAiCatalog()
  const suggestions = []
  let applied = 0
  for (const product of products) {
    if (!isShopPartCategory(product.category)) continue
    const match = suggestMatch({ ...product, category: product.category }, catalog)
    if (!match) continue
    if (apply && match.confidence === 'high') {
      await saveAiId(product.id, match.part.part_id)
      applied += 1
    }
    suggestions.push({
      productId: product.id,
      productName: product.name,
      category: product.category,
      aiCatalogId: match.part.part_id,
      aiName: match.part.name,
      score: match.score,
      confidence: match.confidence,
      applied: apply && match.confidence === 'high',
    })
  }
  res.json({ checked: products.length, applied, suggestions })
})

// Same analysis the storefront's upgrade page gets — lets an admin try builds
// from real shop products and see exactly what a customer would see.
aiRouter.post('/analyze', async (req, res) => {
  res.json(await analyzeUpgrade(req.body))
})
