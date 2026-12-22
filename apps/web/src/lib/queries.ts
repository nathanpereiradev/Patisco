import { idSchema, MAX_PAGE_SIZE, slugSchema, type StoreSummary } from '@patisco/shared'
import {
  infiniteQueryOptions,
  keepPreviousData,
  onlineManager,
  QueryClient,
  queryOptions,
} from '@tanstack/react-query'
import { ApiError, fetchProduct, fetchProducts, fetchStore, fetchStores, type ApiParams } from './api'

export function createQueryClient() {
  // A biblioteca presume que o app abriu com internet e, sem isto, ignoraria a volta da conexão.
  onlineManager.setOnline(navigator.onLine)
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Preço e loja aberta mudam: a memória só evita piscar a tela, e toda volta confere de novo.
        staleTime: 0,
        gcTime: 5 * 60_000,
        // O padrão pausa sem internet e deixaria o esqueleto na tela para sempre.
        networkMode: 'always',
        // Esse modo desligaria a nova busca quando a conexão volta.
        refetchOnReconnect: true,
        retry: (failures, error) =>
          failures < 1 && error instanceof ApiError && error.kind === 'unavailable',
        retryDelay: 600,
      },
      // Sem isto, salvar sem internet ficaria em espera e aconteceria sozinho depois.
      mutations: { networkMode: 'always' },
    },
  })
}

export const storesQuery = (params: ApiParams = {}) => {
  const all = { ...params, limit: String(MAX_PAGE_SIZE) }
  return queryOptions({
    queryKey: ['stores', all],
    queryFn: ({ signal }) => fetchStores(all, signal),
  })
}

export const productsQuery = (params: ApiParams) =>
  queryOptions({
    queryKey: ['products', params],
    queryFn: ({ signal }) => fetchProducts(params, signal),
  })

/** Produtos e, quando há busca por texto, as lojas: chegam juntos para nada empurrar a lista. */
export const resultsQuery = (params: ApiParams) =>
  infiniteQueryOptions({
    queryKey: ['results', params],
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      const withStores = pageParam === 1 && params.q !== undefined
      const storeParams = { ...params }
      delete storeParams.sort
      const [products, stores] = await Promise.all([
        fetchProducts({ ...params, page: String(pageParam) }, signal),
        withStores ? fetchStores({ ...storeParams, limit: '6' }, signal) : null,
      ])
      return { products: products.data, meta: products.meta, stores: stores?.data ?? ([] as StoreSummary[]) }
    },
    getNextPageParam: ({ meta }) => (meta.page < meta.total_pages ? meta.page + 1 : undefined),
    placeholderData: keepPreviousData,
  })

export const storeQuery = (slug: string) =>
  queryOptions({
    queryKey: ['store', slug],
    queryFn: ({ signal }) => {
      if (!slugSchema.safeParse(slug).success) throw new ApiError('not_found')
      return fetchStore(slug, signal)
    },
  })

export const productQuery = (id: string) =>
  queryOptions({
    queryKey: ['product', id],
    queryFn: ({ signal }) => {
      if (!idSchema.safeParse(id).success) throw new ApiError('not_found')
      return fetchProduct(id, signal)
    },
  })
