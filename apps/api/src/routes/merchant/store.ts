import { merchantStoreFields, resolveStoreUpdate, updateStoreInputSchema, type StoreSettings } from '@patisco/shared'
import { Hono } from 'hono'
import type { MerchantEnv } from '../../env'
import { errorResponse } from '../../lib/errors'
import { validate } from '../../lib/validate'
import { findMerchantStore, updateMerchantStore } from '../../repositories/merchant-store'
import { findInvalidImages } from '../../services/media'

const settingKeys = Object.keys(merchantStoreFields)

export const merchantStore = new Hono<MerchantEnv>()
  .get('/', async (c) => {
    const store = await findMerchantStore(c.env.DB, c.get('storeId'))
    if (!store) return errorResponse(c, 404, 'not_found', 'Loja não encontrada.')
    return c.json({ data: store })
  })
  .patch('/', validate('json', updateStoreInputSchema), async (c) => {
    const storeId = c.get('storeId')
    const patch = c.req.valid('json')
    const store = await findMerchantStore(c.env.DB, storeId)
    if (!store) return errorResponse(c, 404, 'not_found', 'Loja não encontrada.')

    const current = Object.fromEntries(
      Object.entries(store).filter(([key]) => settingKeys.includes(key)),
    ) as StoreSettings
    const resolved = resolveStoreUpdate(current, patch)
    if (!resolved.ok) {
      return errorResponse(c, 400, 'validation_error', 'Confira os dados enviados.', resolved.issues)
    }
    const { logo_url, cover_url } = patch
    const invalid = await findInvalidImages(c.env.MEDIA_BUCKET, storeId, { logo_url, cover_url })
    if (invalid.length > 0) return errorResponse(c, 422, 'invalid_image', 'Confira as fotos da loja.', invalid)

    await updateMerchantStore(c.env.DB, storeId, resolved.value)
    return c.json({ data: await findMerchantStore(c.env.DB, storeId) })
  })
