import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import type { MerchantEnv } from '../../env'
import { errorResponse } from '../../lib/errors'
import { requireMerchant, requireOrigin } from '../../middleware/merchant'
import { merchantAuth } from './auth'
import { merchantOrders } from './orders'
import { merchantProducts } from './products'
import { merchantStore } from './store'
import { merchantUploads } from './uploads'

/** Cabe o maior cardápio aceito: 10 grupos de 30 opções. */
const jsonLimit = bodyLimit({
  maxSize: 128 * 1024,
  onError: (c) => errorResponse(c, 413, 'payload_too_large', 'Os dados enviados são grandes demais.'),
})

/** A ordem importa: tudo o que vem depois de `requireMerchant` exige sessão. */
export const merchant = new Hono<MerchantEnv>()
merchant.use('*', requireOrigin)
merchant.use('/auth/*', jsonLimit)
merchant.route('/auth', merchantAuth)
merchant.use('*', requireMerchant)
merchant.route('/uploads', merchantUploads)
merchant.use('*', jsonLimit)
merchant.route('/store', merchantStore)
merchant.route('/products', merchantProducts)
merchant.route('/orders', merchantOrders)
