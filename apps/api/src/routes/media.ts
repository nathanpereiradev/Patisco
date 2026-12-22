import { imageContentTypes, parseMediaKey } from '@patisco/shared'
import { Hono } from 'hono'
import type { AppEnv } from '../env'
import { errorResponse } from '../lib/errors'

const PREFIX = '/api/media/'

/** Leitura pública das fotos. O caminho não é decodificado: `%2e` ou `%2f` não passam no formato da chave. */
export const media = new Hono<AppEnv>().get('/*', async (c) => {
  const { pathname } = new URL(c.req.url)
  const parsed = parseMediaKey(pathname.slice(PREFIX.length))
  const object = parsed && (await c.env.MEDIA_BUCKET.get(parsed.key))
  if (!parsed || !object) return errorResponse(c, 404, 'not_found', 'Foto não encontrada.')
  return c.body(object.body, 200, {
    'Content-Type': imageContentTypes[parsed.extension],
    'Content-Length': String(object.size),
    // Cada envio ganha uma chave nova, então o conteúdo de uma URL nunca muda.
    'Cache-Control': 'public, max-age=31536000, immutable',
    ETag: object.httpEtag,
  })
})
