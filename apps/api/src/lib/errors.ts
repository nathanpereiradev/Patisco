import type { ErrorCode, ErrorResponse } from '@patisco/shared'
import type { Context } from 'hono'
import { routePath } from 'hono/route'

type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 413 | 415 | 422 | 500 | 503

export function errorResponse(
  c: Context,
  status: ErrorStatus,
  code: ErrorCode,
  message: string,
  details?: ErrorResponse['error']['details'],
) {
  const body: ErrorResponse = { error: { code, message, ...(details && { details }) } }
  return c.json(body, status)
}

/** Registra só a origem do erro: a mensagem pode trazer SQL e a URL pode trazer dados de quem busca. */
export function logError(error: Error, c: Context) {
  console.error(
    JSON.stringify({
      event: 'api_error',
      name: error.name,
      method: c.req.method,
      route: routePath(c, -1),
      ray: c.req.header('cf-ray'),
      stack: error.stack?.split('\n').filter((line) => /^\s+at /.test(line)),
    }),
  )
}
