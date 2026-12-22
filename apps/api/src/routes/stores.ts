import { listStoresQuerySchema, storeParamsSchema } from '@patisco/shared'
import { Hono } from 'hono'
import type { AppEnv } from '../env'
import { errorResponse } from '../lib/errors'
import { paginationMeta } from '../lib/pagination'
import { validate } from '../lib/validate'
import { findStore, listStores } from '../repositories/stores'

export const stores = new Hono<AppEnv>()
  .get('/', validate('query', listStoresQuerySchema), async (c) => {
    const query = c.req.valid('query')
    const { items, total } = await listStores(c.env.DB, query)
    return c.json({ data: items, meta: paginationMeta(query.page, query.limit, total) })
  })
  .get('/:slug', validate('param', storeParamsSchema), async (c) => {
    const store = await findStore(c.env.DB, c.req.valid('param').slug)
    if (!store) return errorResponse(c, 404, 'not_found', 'Loja não encontrada.')
    return c.json({ data: store })
  })
