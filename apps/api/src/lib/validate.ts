import { zValidator } from '@hono/zod-validator'
import type { ZodType } from 'zod'
import { errorResponse } from './errors'

export const validate = <Target extends 'query' | 'param' | 'json', Schema extends ZodType>(
  target: Target,
  schema: Schema,
) =>
  zValidator(target, schema, (result, c) => {
    if (result.success) return
    // No corpo, o caminho inteiro (`items.0.quantity`); na URL, só o nome do parâmetro.
    const fieldPath = (path: PropertyKey[]) => (target === 'json' ? path : path.slice(0, 1)).map(String).join('.')
    const details = result.error.issues.flatMap((issue) =>
      issue.code === 'unrecognized_keys'
        ? issue.keys.map((field) => ({
            field: fieldPath([...issue.path, field]),
            message: target === 'json' ? 'Campo desconhecido.' : 'Parâmetro desconhecido.',
          }))
        : [{ field: fieldPath(issue.path) || target, message: issue.code === 'custom' ? issue.message : 'Valor inválido.' }],
    )
    const message = target === 'json' ? 'Confira os dados enviados.' : 'Confira os parâmetros enviados.'
    return errorResponse(c, 400, 'validation_error', message, details)
  })
