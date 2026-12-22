import {
  priceItem,
  priceOrder,
  type FulfillmentType,
  type OrderPricing,
  type PricedItem,
  type ProductDetail,
  type StoreDetail,
} from '@patisco/shared'
import { useQueries, useQuery } from '@tanstack/react-query'
import { ApiError } from './api'
import { useCart, type Cart, type CartLine } from './cart'
import { money } from './format'
import { productQuery, storeQuery } from './queries'

export type PricedLine = { line: CartLine } & (
  | { status: 'loading' | 'error' | 'unavailable' }
  | { status: 'changed'; product: ProductDetail }
  | { status: 'ready'; product: ProductDetail; item: PricedItem }
)

export interface CartPricing {
  cart: Cart | null
  store: StoreDetail | undefined
  storeStatus: 'loading' | 'error' | 'gone' | 'ready'
  lines: PricedLine[]
  /** Nulo enquanto algum preço não estiver conferido. */
  subtotalCents: number | null
  /** Maior prazo entre os itens; 0 quando tudo é pronta entrega. */
  leadTimeHours: number
  refetch: () => void
}

interface QueryState<T> {
  data: T | undefined
  isPending: boolean
  error: Error | null
}

const isGone = (error: Error | null) => error instanceof ApiError && error.kind === 'not_found'

function priceLine(line: CartLine, slug: string, query: QueryState<ProductDetail> | undefined): PricedLine {
  // Erro vem antes do dado em memória: preço que não deu para conferir não passa por atual.
  if (query?.error) return { line, status: isGone(query.error) ? 'unavailable' : 'error' }
  if (!query?.data) return { line, status: 'loading' }
  const product = query.data
  if (product.store.slug !== slug) return { line, status: 'unavailable' }
  const result = priceItem(product, line)
  return result.ok ? { line, status: 'ready', product, item: result.item } : { line, status: 'changed', product }
}

/** Sacola conferida com o cardápio atual da loja. */
export function useCartPricing(): CartPricing {
  const cart = useCart()
  const store = useQuery({ ...storeQuery(cart?.store.slug ?? ''), enabled: cart !== null })
  const ids = [...new Set(cart?.lines.map((line) => line.product_id))]
  const products = useQueries({ queries: ids.map((id) => productQuery(id)) })

  const lines = (cart?.lines ?? []).map((line) =>
    priceLine(line, cart?.store.slug ?? '', products[ids.indexOf(line.product_id)]),
  )
  const pricing: CartPricing = {
    cart,
    store: store.isError ? undefined : store.data,
    storeStatus: store.error ? (isGone(store.error) ? 'gone' : 'error') : store.data ? 'ready' : 'loading',
    lines,
    subtotalCents: null,
    leadTimeHours: Math.max(
      0,
      ...lines.map((entry) => ('product' in entry ? (entry.product.lead_time_hours ?? 0) : 0)),
    ),
    refetch: () => {
      for (const query of [store, ...products]) void query.refetch()
    },
  }
  return { ...pricing, subtotalCents: orderTotals(pricing, 'pickup')?.subtotal_cents ?? null }
}

/** Total pela mesma conta do servidor. Nulo se faltar conferir ou ajustar algum item. */
export function orderTotals({ lines, store }: CartPricing, type: FulfillmentType): OrderPricing | null {
  const ready = lines.flatMap((entry) =>
    entry.status === 'ready' ? [{ product: entry.product, selection: entry.line }] : [],
  )
  if (ready.length === 0 || ready.length < lines.length) return null
  const result = priceOrder(ready, { type, delivery_fee_cents: store?.delivery_fee_cents ?? null })
  return result.ok ? result.pricing : null
}

export interface CartBlock {
  reason: 'loading' | 'error' | 'items' | 'store_gone' | 'closed' | 'minimum'
  message: string
}

/** O primeiro motivo que impede de avançar ou enviar, em palavras. */
export function cartBlock(pricing: CartPricing): CartBlock | null {
  const { store, storeStatus, lines, subtotalCents } = pricing
  const has = (status: PricedLine['status']) => lines.some((entry) => entry.status === status)
  if (storeStatus === 'gone') {
    return { reason: 'store_gone', message: 'Esta loja saiu do Patisco por enquanto e não recebe pedidos.' }
  }
  if (has('unavailable') || has('changed')) {
    const count = lines.filter(({ status }) => status === 'unavailable' || status === 'changed').length
    return {
      reason: 'items',
      message:
        count === 1
          ? 'Um item mudou no cardápio. Ajuste ou remova o item marcado para continuar.'
          : `${count} itens mudaram no cardápio. Ajuste ou remova os itens marcados para continuar.`,
    }
  }
  if (storeStatus === 'error' || has('error')) {
    return { reason: 'error', message: 'Não deu para conferir os preços agora.' }
  }
  if (!store || subtotalCents === null) return { reason: 'loading', message: 'Conferindo os preços com a loja…' }
  if (!store.is_open) {
    return { reason: 'closed', message: 'A loja está fechada agora. A sacola fica guardada até ela abrir.' }
  }
  if (subtotalCents < store.min_order_cents) {
    return {
      reason: 'minimum',
      message: `Faltam ${money(store.min_order_cents - subtotalCents)} para o pedido mínimo de ${money(store.min_order_cents)}, sem contar a entrega.`,
    }
  }
  return null
}
