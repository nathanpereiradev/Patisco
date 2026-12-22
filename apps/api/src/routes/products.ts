import { listProductsQuerySchema, productParamsSchema } from '@patisco/shared'
import { Hono } from 'hono'
import type { AppEnv } from '../env'
import { errorResponse } from '../lib/errors'
import { paginationMeta } from '../lib/pagination'
import { validate } from '../lib/validate'
import { findProduct, listProducts } from '../repositories/products'

export const products = new Hono<AppEnv>()
  .get('/', validate('query', listProductsQuerySchema), async (c) => {
    const query = c.req.valid('query')
    const { items, total } = await listProducts(c.env.DB, query)
    return c.json({ data: items, meta: paginationMeta(query.page, query.limit, total) })
  })
  .get('/:id', validate('param', productParamsSchema), async (c) => {
    const product = await findProduct(c.env.DB, c.req.valid('param').id)
    if (!product) return errorResponse(c, 404, 'not_found', 'Produto não encontrado.')
    return c.json({ data: product })
  })
