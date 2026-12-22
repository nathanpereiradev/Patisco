import type { ProductDetail, ProductSummary, StoreDetail, StoreSummary } from '@patisco/shared'
import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { vi } from 'vitest'
import { createQueryClient } from '../src/lib/queries'
import { routes } from '../src/routes'

export const store: StoreSummary = {
  id: 'loja-1',
  slug: 'rabo-de-nuvem',
  name: 'Confeitaria Rabo de Nuvem',
  kind: 'confeitaria',
  short_description: 'Bolos por encomenda.',
  city: 'São Paulo',
  neighborhood: 'Vila Mariana',
  delivery_enabled: true,
  pickup_enabled: true,
  delivery_fee_cents: 900,
  min_order_cents: 4000,
  order_lead_time_hours: 48,
  is_open: true,
  is_featured: true,
  logo_url: null,
  cover_url: null,
}

export const cake: ProductDetail = {
  id: 'bolo-1',
  slug: 'bolo-de-cenoura',
  name: 'Bolo de cenoura e maçã',
  description: 'Massa macia.',
  price_cents: 8900,
  original_price_cents: null,
  discount_percent: null,
  species: 'dog',
  availability_type: 'made_to_order',
  lead_time_hours: 48,
  is_customizable: true,
  dietary_tags: ['sem-acucar', 'sem-corantes'],
  image_url: null,
  category: { slug: 'bolos-festas', name: 'Bolos e festas' },
  store,
  option_groups: [
    {
      id: 'tamanho',
      name: 'Tamanho',
      min_select: 1,
      max_select: 1,
      required: true,
      sort_order: 1,
      options: [
        { id: 'p', name: 'Pequeno', price_delta_cents: 0, sort_order: 1 },
        { id: 'm', name: 'Médio', price_delta_cents: 3500, sort_order: 2 },
      ],
    },
    {
      id: 'extras',
      name: 'Adicionais',
      min_select: 0,
      max_select: 3,
      required: false,
      sort_order: 2,
      options: [{ id: 'vela', name: 'Vela', price_delta_cents: 500, sort_order: 1 }],
    },
  ],
}

export const kibble: ProductSummary = {
  ...cake,
  id: 'racao-1',
  slug: 'racao',
  name: 'Ração para cão adulto',
  price_cents: 15990,
  original_price_cents: 18990,
  discount_percent: 15,
  availability_type: 'ready',
  lead_time_hours: null,
  is_customizable: false,
  category: { slug: 'racoes-ofertas', name: 'Rações e ofertas' },
}

/** Pronta entrega, sem opções: serve para o atalho `+`. */
export const cupcake: ProductDetail = {
  ...cake,
  id: 'cupcake-1',
  slug: 'cupcake',
  name: 'Cupcake de banana',
  price_cents: 1400,
  availability_type: 'ready',
  lead_time_hours: null,
  is_customizable: false,
  option_groups: [],
}

export const otherStore: StoreSummary = {
  ...store,
  id: 'loja-2',
  slug: 'biscoito-torto',
  name: 'Quintal do Biscoito Torto',
  min_order_cents: 0,
}

export const biscuit: ProductDetail = {
  ...cupcake,
  id: 'biscoito-1',
  slug: 'biscoito',
  name: 'Biscoito de abóbora',
  price_cents: 1900,
  store: otherStore,
}

export const storeDetail: StoreDetail = {
  ...store,
  whatsapp: '5511900000001',
  order_policy: 'Encomendas com 48 horas.',
  catalog: [
    {
      category: { id: 'c1', slug: 'bolos-festas', name: 'Bolos e festas', sort_order: 1 },
      products: [cake],
    },
  ],
  offers_summary: { count: 0, max_discount_percent: null },
}

export const page = <T,>(data: T[], total = data.length) => ({
  data,
  meta: { page: 1, limit: 20, total, total_pages: Math.ceil(total / 20) },
})

export const notFound = () =>
  Response.json({ error: { code: 'not_found', message: 'Não encontrado.' } }, { status: 404 })
export const broken = () =>
  Response.json({ error: { code: 'internal_error', message: 'Falhou.' } }, { status: 500 })
export const never = () => new Promise<Response>(() => undefined)

type Handler = (url: URL, init?: RequestInit) => unknown

/** Responde pelo caminho da API. Cada handler devolve um JSON, uma Response ou uma Promise. */
export function mockApi(overrides: Record<string, Handler> = {}) {
  const handlers: Record<string, Handler> = {
    '/api/stores': () => page([store]),
    '/api/products': () => page([kibble]),
    [`/api/stores/${store.slug}`]: () => ({ data: storeDetail }),
    [`/api/stores/${otherStore.slug}`]: () => ({ data: { ...storeDetail, ...otherStore } }),
    [`/api/products/${cake.id}`]: () => ({ data: cake }),
    [`/api/products/${cupcake.id}`]: () => ({ data: cupcake }),
    [`/api/products/${biscuit.id}`]: () => ({ data: biscuit }),
    ...overrides,
  }
  const calls: URL[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(input, 'http://localhost')
      calls.push(url)
      const result = await (handlers[url.pathname] ?? notFound)(url, init)
      return result instanceof Response ? result : Response.json(result)
    }),
  )
  return {
    calls,
    to: (path: string) => calls.filter((url) => url.pathname === path),
  }
}

export function renderApp(path = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const view = render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { ...view, router, user: userEvent.setup() }
}
