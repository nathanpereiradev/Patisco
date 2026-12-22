import { z } from 'zod'
import { successSchema } from './responses'

export const MAX_IMAGE_BYTES = 3 * 1024 * 1024

/** SVG fica de fora de propósito: ele pode carregar script. */
export const imageContentTypes = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
} as const
export type ImageExtension = keyof typeof imageContentTypes

const MEDIA_PREFIX = '/api/media/'
const MEDIA_KEY =
  /^stores\/([A-Za-z0-9_-]{1,64})\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/

export interface MediaKey {
  key: string
  store_id: string
  extension: ImageExtension
}

/** Nulo para tudo que não seja exatamente `stores/<loja>/<uuid>.<jpg|png|webp>`. */
export function parseMediaKey(key: string): MediaKey | null {
  const match = MEDIA_KEY.exec(key)
  if (!match?.[1]) return null
  return { key, store_id: match[1], extension: match[2] as ImageExtension }
}

export const mediaUrl = (key: string) => `${MEDIA_PREFIX}${key}`

/** Só o caminho interno das fotos: `https:`, `javascript:` e `data:` não passam. */
export const parseMediaUrl = (url: string): MediaKey | null =>
  url.startsWith(MEDIA_PREFIX) ? parseMediaKey(url.slice(MEDIA_PREFIX.length)) : null

export const isOwnMediaUrl = (url: string, storeId: string) => parseMediaUrl(url)?.store_id === storeId

/** Confere o formato. A API ainda confere se a foto existe e se é da própria loja. */
export const mediaUrlSchema = z.string().refine((url) => parseMediaUrl(url) !== null, {
  message: 'Use uma foto enviada pelo painel.',
})

export const uploadImageResponseSchema = successSchema(z.object({ key: z.string(), url: mediaUrlSchema }))
