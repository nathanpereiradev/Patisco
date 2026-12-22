/** Texto sem acento e em minúsculas, usado na busca e nas chaves de localização. */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** Texto da busca pública. A API e o seed precisam gerar o mesmo. */
export const storeSearchText = (store: { name: string; short_description: string; neighborhood: string }) =>
  normalizeSearchText(`${store.name} ${store.short_description} ${store.neighborhood}`)

export const productSearchText = (product: { name: string; description: string }) =>
  normalizeSearchText(`${product.name} ${product.description}`)

/** Percentual inteiro, arredondado para baixo para nunca anunciar desconto maior que o real. */
export function discountPercent(priceCents: number, originalPriceCents: number | null): number | null {
  if (originalPriceCents === null || originalPriceCents <= priceCents) return null
  return Math.floor(((originalPriceCents - priceCents) * 100) / originalPriceCents)
}
