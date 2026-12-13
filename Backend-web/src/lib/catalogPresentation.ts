import type { PartCategory } from '../../generated/prisma'
import { SPEC_CATALOG, specFieldsOf } from './specCatalog'

// Every spec field of the category, in sheet order: '' where the product has no
// value. Missing facts stay empty, never invented.
export function presentSpecs(category: string, stored: Record<string, string>) {
  if (!(category in SPEC_CATALOG)) return { ...stored }
  return Object.fromEntries(specFieldsOf(category as PartCategory).map(({ key }) => [key, stored[key] ?? '']))
}

// Several existing admin forms expose only one of the two publication controls.
export function publicationFields(body: Record<string, unknown>) {
  const product = { ...body }
  if (typeof body.publishImmediately === 'boolean' && body.status === undefined) {
    product.status = body.publishImmediately ? 'active' : 'inactive'
  } else if (typeof body.status === 'string' && body.publishImmediately === undefined) {
    product.publishImmediately = body.status === 'active'
  }
  return product
}
