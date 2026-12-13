import { api } from '../lib/api'

// A part category's spec sheet as the backend defines it (Backend-web
// src/lib/specCatalog.ts): every field an admin fills in, in the order the
// storefront shows them. A field with `input` is a real column, edited through
// the form fields it names; any other is edited as `specs.<key>`.
export type PartCategory =
  | 'cpu' | 'gpu' | 'motherboard' | 'ram' | 'storage' | 'psu' | 'case' | 'cooling' | 'air_cooler' | 'liquid_cooler'
export interface SpecFieldDef {
  key: string
  label: string
  /** Several values, one per line (e.g. the CPU sockets a cooler fits). */
  multiline?: boolean
  input?: { fields: string[]; number?: boolean; step?: string; unit?: string; options?: string[] }
}

const cache = new Map<PartCategory, Promise<SpecFieldDef[]>>()

export function getSpecFields(category: PartCategory): Promise<SpecFieldDef[]> {
  let fields = cache.get(category)
  if (!fields) {
    fields = api.get<SpecFieldDef[]>(`/spec-fields/${category}`).then((res) => res.data)
    fields.catch(() => cache.delete(category))
    cache.set(category, fields)
  }
  return fields
}
