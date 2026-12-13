import { Router } from 'express'
import { SPEC_CATALOG } from '../../lib/specCatalog'
import type { PartCategory } from '../../../generated/prisma'

// The spec sheet of a part category, for admin-web's product forms: every field
// in display order (src/lib/specCatalog.ts). A field with `input` is a real column,
// edited through those form fields; any other is a SpecField value, edited as
// `specs.<key>`.
export const specFieldRouter = Router()

specFieldRouter.get('/:category', (req, res) => {
  const category = String(req.params.category)
  if (!(category in SPEC_CATALOG)) {
    res.status(404).json({ message: 'Unknown part category' })
    return
  }
  res.json(SPEC_CATALOG[category as PartCategory].map(({ key, label, input, multiline }) => ({ key, label, ...(input && { input }), ...(multiline && { multiline }) })))
})
