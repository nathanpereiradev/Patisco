import type { MerchantOrder, MerchantProductDetail, MerchantSession, MerchantStore, StoreStatus } from '@patisco/shared'
import { cake, mockApi, page, renderApp, store, storeDetail } from './helpers'

export const session = (status: StoreStatus = 'approved'): MerchantSession => ({
  user: { id: 'u1', name: 'Nina', email: 'nina@lojista.example' },
  store: { id: 'loja-1', slug: 'rabo-de-nuvem', name: 'Confeitaria Rabo de Nuvem', status, is_open: true, logo_url: null },
})

export const merchantStore: MerchantStore = {
  ...store,
  whatsapp: storeDetail.whatsapp,
  order_policy: storeDetail.order_policy,
  status: 'approved',
  created_at: '2026-12-01T12:00:00.000Z',
  updated_at: '2026-12-01T12:00:00.000Z',
}

export const merchantCake: MerchantProductDetail = {
  ...cake,
  is_active: true,
  created_at: '2026-12-01T12:00:00.000Z',
  updated_at: '2026-12-01T12:00:00.000Z',
  option_groups: cake.option_groups.map((group) => ({
    ...group,
    options: group.options.map((option) => ({ ...option, is_active: true })),
  })),
}

export const order: MerchantOrder = {
  id: 'pedido-1',
  public_code: 'PT-ABC234',
  status: 'new',
  customer_name: 'Ana Teste',
  customer_phone: '5511900000000',
  fulfillment_type: 'delivery',
  delivery_address: 'Rua das Flores, 10',
  delivery_neighborhood: 'Vila Mariana',
  delivery_complement: 'Apto 12',
  payment_method: 'pix',
  scheduled_for: '2027-01-15T21:00:00.000Z',
  notes: 'Tocar o interfone',
  items: [
    {
      product_id: 'bolo-1',
      product_name: 'Bolo de cenoura e maçã',
      quantity: 2,
      unit_base_price_cents: 8900,
      options_total_cents: 3500,
      unit_total_cents: 12400,
      line_total_cents: 24800,
      options: [{ group_id: 'tamanho', option_id: 'm', group_name: 'Tamanho', option_name: 'Médio', price_delta_cents: 3500 }],
      pet_name: 'Mel',
      pet_age: '3 anos',
      notes: 'Sem vela',
    },
  ],
  subtotal_cents: 24800,
  delivery_fee_cents: 900,
  total_cents: 25700,
  created_at: '2026-12-22T12:00:00.000Z',
}

export const failure = (
  status: number,
  code: string,
  details?: { field: string; message: string }[],
) => Response.json({ error: { code, message: 'Falhou.', ...(details && { details }) } }, { status })

export const png = (name = 'bolo.png', type = 'image/png', size = 100) =>
  new File([new Uint8Array(size)], name, { type })

export const photoUrl = '/api/media/stores/loja-1/0f8fad5b-d9cb-469f-a165-70867728950e.png'

export const bodyOf = (init?: RequestInit) => JSON.parse(init?.body as string) as Record<string, unknown>

type Overrides = NonNullable<Parameters<typeof mockApi>[0]>

/** Painel com sessão ativa. */
export function openPanel(path: string, overrides: Overrides = {}) {
  const api = mockApi({
    '/api/merchant/auth/me': () => ({ data: session() }),
    '/api/merchant/orders': () => page([order]),
    '/api/merchant/products': () => page([merchantCake]),
    '/api/merchant/products/bolo-1': () => ({ data: merchantCake }),
    '/api/merchant/store': () => ({ data: merchantStore }),
    ...overrides,
  })
  return { ...api, ...renderApp(path) }
}
