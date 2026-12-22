import { zValidator } from '@hono/zod-validator'
import type { ZodType } from 'zod'
import { errorResponse } from './errors'

export const validate = <Target extends 'query' | 'param', Schema extends ZodType>(
  target: Target,
  schema: Schema,
) =>
  zValidator(target, schema, (result, c) => {
    if (result.success) return
    const details = result.error.issues.flatMap((issue) =>
      issue.code === 'unrecognized_keys'
        ? issue.keys.map((field) => ({ field, message: 'Parâmetro desconhecido.' }))
        : [{ field: String(issue.path[0] ?? target), message: 'Valor inválido.' }],
    )
    return errorResponse(c, 400, 'validation_error', 'Confira os parâmetros enviados.', details)
  })
