import { z } from 'zod'

// The merchandising <select> always submits a string, including "" for its
// "ไม่มีป้าย" default option — z.enum(...).nullable() alone rejects "", which
// silently blocked every create/edit save whenever badge was left unset.
export const productBadgeSchema = z.preprocess(
  (value) => (value === '' ? null : value),
  z.enum(['sale', 'bestseller', 'new', 'hot']).nullable().optional(),
)
