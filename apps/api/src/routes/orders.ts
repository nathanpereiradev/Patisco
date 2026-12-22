import { createOrderInputSchema } from '@patisco/shared'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import type { AppEnv } from '../env'
import { errorResponse } from '../lib/errors'
import { validate } from '../lib/validate'
import { createOrder } from '../services/create-order'

const MAX_BODY_BYTES = 32 * 1024

/** Só criação: ler pedido expõe telefone e endereço e depende do login da loja. */
export const orders = new Hono<AppEnv>().post(
  '/',
  bodyLimit({
    maxSize: MAX_BODY_BYTES,
    onError: (c) => errorResponse(c, 413, 'payload_too_large', 'O pedido enviado é grande demais.'),
  }),
  validate('json', createOrderInputSchema),
  async (c) => {
    const result = await createOrder(c.env.DB, c.req.valid('json'))
    if (!result.ok) return errorResponse(c, result.status, result.code, result.message, result.details)
    return c.json({ data: result.data }, 201)
  },
)
