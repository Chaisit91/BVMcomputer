import { AiServiceError } from '../../lib/errors'

// Where each shop product's PC-builder part_id (its "AI mapping") is stored.
//
// Product.aiCatalogId was dropped on 2026-12-12 while the database is being
// redesigned. Until its replacement exists, every product reads as unmapped and
// saving a mapping is refused with a 503. The storefront then falls back to its
// own checks. When the new storage is added, implement these two functions
// against it: nothing else in the AI module touches the storage directly.

/** productId -> AI part_id, for the products that have one. */
export async function loadAiIds(productIds: string[]): Promise<Map<string, string>> {
  void productIds
  return new Map()
}

export async function saveAiId(productId: string, aiCatalogId: string | null): Promise<void> {
  void productId
  void aiCatalogId
  throw new AiServiceError('AI mapping storage is not set up yet (Product.aiCatalogId was removed)')
}

/** Rows with their AI part_id attached (null when unmapped). */
export async function withAiIds<T extends { id: string }>(rows: T[]): Promise<(T & { aiCatalogId: string | null })[]> {
  const ids = await loadAiIds(rows.map((row) => row.id))
  return rows.map((row) => ({ ...row, aiCatalogId: ids.get(row.id) ?? null }))
}
