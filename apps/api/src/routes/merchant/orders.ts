import {
  canTransitionOrderStatus,
  listMerchantOrdersQuerySchema,
  productParamsSchema,
  updateOrderStatusInputSchema,
} from '@patisco/shared'
import { Hono } from 'hono'
import type { MerchantEnv } from '../../env'
import { errorResponse } from '../../lib/errors'
import { paginationMeta } from '../../lib/pagination'
import { validate } from '../../lib/validate'
import { findMerchantOrder, listMerchantOrders, updateOrderStatus } from '../../repositories/merchant-orders'

export const merchantOrders = new Hono<MerchantEnv>()
  .get('/', validate('query', listMerchantOrdersQuerySchema), async (c) => {
    const query = c.req.valid('query')
    const { items, total } = await listMerchantOrders(c.env.DB, c.get('storeId'), query)
    return c.json({ data: items, meta: paginationMeta(query.page, query.limit, total) })
  })
  .patch(
    '/:id/status',
    validate('param', productParamsSchema),
    validate('json', updateOrderStatusInputSchema),
    async (c) => {
      const storeId = c.get('storeId')
      const { id } = c.req.valid('param')
      const { status } = c.req.valid('json')
      const order = await findMerchantOrder(c.env.DB, storeId, id)
      if (!order) return errorResponse(c, 404, 'not_found', 'Pedido não encontrado.')
      if (
        !canTransitionOrderStatus(order.status, status) ||
        !(await updateOrderStatus(c.env.DB, storeId, id, order.status, status))
      ) {
        return errorResponse(
          c,
          409,
          'invalid_status_transition',
          'O pedido não pode ir para este status. Atualize a lista e confira.',
        )
      }
      return c.json({ data: { ...order, status } })
    },
  )
