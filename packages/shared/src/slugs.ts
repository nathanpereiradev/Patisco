/**
 * A loja mora na raiz do site (`/rabo-de-nuvem`), ao lado das telas do app.
 * Estes nomes são do Patisco e nenhuma loja pode usá-los, nem os previstos.
 */
export const reservedStoreSlugs = [
  'admin',
  'ajuda',
  'api',
  'assets',
  'buscar',
  'checkout',
  'conta',
  'entrar',
  'icons',
  'loja',
  'lojas',
  'ofertas',
  'painel',
  'pedidos',
  'pet',
  'pets',
  'privacidade',
  'produto',
  'sacola',
  'sobre',
  'termos',
] as const

export function isReservedStoreSlug(slug: string): boolean {
  return (reservedStoreSlugs as readonly string[]).includes(slug)
}
