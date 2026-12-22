import { imageContentTypes, MAX_IMAGE_BYTES, mediaUrl } from '@patisco/shared'
import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import type { MerchantEnv } from '../../env'
import { errorResponse } from '../../lib/errors'
import { detectImage } from '../../lib/image'

/** Folga para os cabeçalhos do multipart; o limite exato é conferido no arquivo. */
const MULTIPART_OVERHEAD = 16 * 1024

const tooLarge = (c: Context) => errorResponse(c, 413, 'payload_too_large', 'A foto passa de 3 MB. Envie uma menor.')
const invalidForm = (c: Context) =>
  errorResponse(c, 400, 'validation_error', 'Envie uma foto no campo file.', [
    { field: 'file', message: 'Envie um arquivo.' },
  ])

export const merchantUploads = new Hono<MerchantEnv>().post(
  '/image',
  bodyLimit({ maxSize: MAX_IMAGE_BYTES + MULTIPART_OVERHEAD, onError: tooLarge }),
  async (c) => {
    if (!/^multipart\/form-data\s*;/i.test(c.req.header('Content-Type') ?? '')) return invalidForm(c)
    let form: FormData
    try {
      form = await c.req.raw.formData()
    } catch {
      return invalidForm(c)
    }
    const files = form.getAll('file')
    const file = files[0]
    if (files.length !== 1 || !(file instanceof File)) return invalidForm(c)
    if (file.size > MAX_IMAGE_BYTES) return tooLarge(c)

    const bytes = new Uint8Array(await file.arrayBuffer())
    const extension = detectImage(bytes)
    if (!extension) {
      return errorResponse(c, 415, 'unsupported_media_type', 'Envie uma foto em JPEG, PNG ou WebP.')
    }
    const key = `stores/${c.get('storeId')}/${crypto.randomUUID()}.${extension}`
    await c.env.MEDIA_BUCKET.put(key, bytes, { httpMetadata: { contentType: imageContentTypes[extension] } })
    return c.json({ data: { key, url: mediaUrl(key) } }, 201)
  },
)
