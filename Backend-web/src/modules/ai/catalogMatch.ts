import { aiService, AI_CATEGORIES, type AiCategory, type AiPart } from './ai.service'
import { aiCategoriesFor, type ShopPartCategory } from './aiCategory'

// Suggests which PC-builder catalog part a shop product is, from name + brand.
// Heuristic: model codes ("13900k", "4070", "ddr5", "5600") carry most of the
// identity, so they weigh most; words only break ties. Only `high` matches are
// ever saved automatically, and `high` is deliberately strict (identical model
// codes, no differing words beyond colour/packaging): a near miss like
// "Frozen Warframe 360" vs "Frozen Warframe PRO 360" stays `medium` for an
// admin to confirm, because a wrong variant gives wrong compatibility results.

const PAGE_SIZE = 100
const CACHE_MS = 10 * 60_000

let cache: { at: number; parts: Map<AiCategory, AiPart[]> } | null = null

/** The whole active PC-builder catalog, by category (~30 paged requests, cached for 10 minutes). */
export async function loadAiCatalog(force = false): Promise<Map<AiCategory, AiPart[]>> {
  if (!force && cache && Date.now() - cache.at < CACHE_MS) return cache.parts
  const parts = new Map<AiCategory, AiPart[]>()
  for (const category of AI_CATEGORIES) {
    const rows: AiPart[] = []
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const page = await aiService.parts({ category, limit: PAGE_SIZE, offset })
      rows.push(...page.parts.map((part) => ({ ...part, category })))
      if (offset + PAGE_SIZE >= page.total) break
    }
    parts.set(category, rows)
  }
  cache = { at: Date.now(), parts }
  return parts
}

// Words that never change which hardware it is (colour, packaging, filler).
const NOISE_WORDS = new Set(['black', 'white', 'silver', 'edition', 'oem', 'tray', 'box', 'boxed',
  'processor', 'desktop', 'cpu', 'the', 'with', 'and'])

function normalize(text: string) {
  return text.toLowerCase().normalize('NFKD')
    .replace(/(\d+)\s*watts?\b/g, '$1w')
    // "16 GB" / "360 mm" / "3200 MHz" -> one code token, however the shop spaced it
    .replace(/(\d+)\s+(gb|tb|mm|mhz|w)\b/g, '$1$2')
    .replace(/[^a-z0-9]+/g, ' ').trim()
}

interface Fingerprint { words: Set<string>; codes: string[]; compact: string; brand: string }

function fingerprint(name: string, brand: string | null | undefined): Fingerprint {
  const tokens = normalize(name).split(' ').filter(Boolean)
  return {
    words: new Set(tokens.filter((t) => !/\d/.test(t))),
    codes: [...new Set(tokens.filter((t) => /\d/.test(t)))],
    compact: tokens.join(''),
    brand: normalize(brand ?? '').replace(/ /g, ''),
  }
}

function sameBrand(a: string, b: string) {
  // Either side may be missing, or one a longer form ("gskill" / "gskilltridentz").
  return !a || !b || a.includes(b) || b.includes(a)
}

/** Same model codes and no differing words that matter: safe to save without review. */
function isExact(shop: Fingerprint, ai: Fingerprint): boolean {
  const codes = new Set(ai.codes)
  if (shop.codes.length !== codes.size || shop.codes.some((code) => !codes.has(code))) return false
  const differing = [...shop.words].filter((w) => !ai.words.has(w)).concat([...ai.words].filter((w) => !shop.words.has(w)))
  return differing.every((word) => NOISE_WORDS.has(word))
}

function score(shop: Fingerprint, ai: Fingerprint): number {
  if (!sameBrand(shop.brand, ai.brand)) return 0
  if (!shop.codes.length || !ai.codes.length) return 0
  const aiHits = ai.codes.filter((code) => shop.compact.includes(code)).length / ai.codes.length
  const shopHits = shop.codes.filter((code) => ai.compact.includes(code)).length / shop.codes.length
  const union = new Set([...shop.words, ...ai.words]).size
  const shared = [...shop.words].filter((word) => ai.words.has(word)).length
  const words = union ? shared / union : 0
  return 0.7 * ((aiHits + shopHits) / 2) + 0.3 * words
}

export type MatchConfidence = 'high' | 'medium'

export interface MatchSuggestion {
  part: AiPart
  score: number
  confidence: MatchConfidence
}

const HIGH = 0.85
const MEDIUM = 0.6
const UNIQUE_MARGIN = 0.1

/** Best catalog match for one shop product, or null when nothing is plausible. */
export function suggestMatch(
  product: { name: string; brand: string | null; category: ShopPartCategory },
  catalog: Map<AiCategory, AiPart[]>,
): MatchSuggestion | null {
  const shop = fingerprint(product.name, product.brand)
  const pool = aiCategoriesFor(product.category).flatMap((category) => catalog.get(category) ?? [])
  // Same name, letter for letter (shop products are often imported from the same source data),
  // and only one such catalog entry: that's the part, however close its siblings score.
  const sameName = pool.filter((part) => normalize(part.name) === normalize(product.name) && sameBrand(shop.brand, fingerprint(part.name, part.brand).brand))
  if (sameName.length === 1) return { part: sameName[0], score: 1, confidence: 'high' }
  const ranked = pool
    .map((part) => {
      const ai = fingerprint(part.name, part.brand)
      return { part, score: score(shop, ai), exact: isExact(shop, ai) }
    })
    .filter((row) => row.score >= MEDIUM)
    .sort((a, b) => b.score - a.score)
  const [best, runnerUp] = ranked
  if (!best) return null
  const unique = !runnerUp || best.score - runnerUp.score >= UNIQUE_MARGIN
  return {
    part: best.part,
    score: Math.round(best.score * 100) / 100,
    confidence: best.score >= HIGH && best.exact && unique ? 'high' : 'medium',
  }
}
