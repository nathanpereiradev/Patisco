import { idSchema, type MerchantStore, type OrderStatus } from '@patisco/shared'
import { infiniteQueryOptions, queryOptions, type QueryClient } from '@tanstack/react-query'
import {
  fetchMerchantProduct,
  fetchMerchantProducts,
  fetchMerchantStore,
  fetchOrders,
  MerchantError,
} from './merchant-api'
import { syncSessionStore } from './merchant-session'

export const merchantStoreQuery = queryOptions({
  queryKey: ['merchant', 'store'],
  queryFn: ({ signal }) => fetchMerchantStore(signal),
})

/** Depois de salvar a loja, tela e cabeçalho mudam juntos. */
export function storeSaved(client: QueryClient, store: MerchantStore) {
  client.setQueryData(merchantStoreQuery.queryKey, store)
  syncSessionStore(client, store)
}

export const merchantProductsQuery = queryOptions({
  queryKey: ['merchant', 'products'],
  queryFn: ({ signal }) => fetchMerchantProducts(signal),
})

export const merchantProductQuery = (id: string) =>
  queryOptions({
    queryKey: ['merchant', 'product', id],
    queryFn: ({ signal }) => {
      if (!idSchema.safeParse(id).success) throw new MerchantError('not_found')
      return fetchMerchantProduct(id, signal)
    },
    // O formulário nasce do que veio da API: nunca de uma cópia antiga.
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

export const ordersKey = ['merchant', 'orders'] as const

export const ordersQuery = (status: OrderStatus | undefined) =>
  infiniteQueryOptions({
    queryKey: [...ordersKey, status ?? 'all'],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => fetchOrders(status, pageParam, signal),
    getNextPageParam: ({ meta }) => (meta.page < meta.total_pages ? meta.page + 1 : undefined),
  })
