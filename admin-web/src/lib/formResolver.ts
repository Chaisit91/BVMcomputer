import { zodResolver } from '@hookform/resolvers/zod'
import type { FieldValues, Resolver } from 'react-hook-form'
import type { z } from 'zod'

// Schemas using z.coerce/z.preprocess have an `unknown` input type, which doesn't fit
// useForm<OutputType>. The form only ever hands out parsed values, so type it by its output.
export function formResolver<Output extends FieldValues>(schema: z.ZodType<Output, any>): Resolver<Output> {
  return zodResolver(schema) as unknown as Resolver<Output>
}
