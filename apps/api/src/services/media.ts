import { isOwnMediaUrl, parseMediaUrl, type RuleIssue } from '@patisco/shared'

/**
 * Campos com foto que a loja não pode usar: de outra loja ou que não existe.
 * Os dois casos dão o mesmo erro, para não revelar o que há nas outras lojas.
 */
export async function findInvalidImages(
  bucket: R2Bucket,
  storeId: string,
  images: Record<string, string | null | undefined>,
): Promise<RuleIssue[]> {
  const checks = await Promise.all(
    Object.entries(images).map(async ([field, url]) => {
      if (url === null || url === undefined) return []
      const media = parseMediaUrl(url)
      if (media && isOwnMediaUrl(url, storeId) && (await bucket.head(media.key))) return []
      return [{ field, message: 'Foto não encontrada. Envie de novo.' }]
    }),
  )
  return checks.flat()
}
