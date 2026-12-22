import { Hono } from 'hono'
import type { AppEnv } from '../env'
import { errorResponse, logError } from '../lib/errors'

export const health = new Hono<AppEnv>().get('/', async (c) => {
  try {
    await c.env.DB.prepare('SELECT 1').first()
  } catch (error) {
    logError(error instanceof Error ? error : new Error('Falha no D1'), c)
    return errorResponse(c, 503, 'service_unavailable', 'Banco de dados indisponível.')
  }
  return c.json({ data: { status: 'ok', database: 'ok' } })
})
