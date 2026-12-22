import { env } from 'cloudflare:workers'
import {
  merchantOrderResponseSchema,
  merchantOrdersResponseSchema,
  merchantProductResponseSchema,
  merchantProductsResponseSchema,
  merchantStoreResponseSchema,
  productResponseSchema,
  type CreateProductInput,
} from '@patisco/shared'
import { beforeEach, describe, expect, it } from 'vitest'
import { updateOrderStatus } from '../src/repositories/merchant-orders'
import { applySeed, get } from './helpers'
import { call, expectError, expectOk, login, NUVEM, placeOrder, TORTO, type CallOptions } from './merchant-helpers'

let nuvem = ''
let torto = ''

beforeEach(async () => {
  await env.DB.prepare('DELETE FROM orders').run()
  await env.DB.prepare("DELETE FROM products WHERE substr(id, 1, 5) <> 'seed-'").run()
  await applySeed()
  ;[nuvem, torto] = await Promise.all([login(NUVEM.email), login(TORTO.email)])
})

const send = (cookie: string, method: string, path: string, body?: unknown) => {
  const options: CallOptions = { method, cookie }
  if (body !== undefined) options.body = body
  return call(`/api/merchant${path}`, options)
}

const cake = {
  category: 'bolos-festas',
  name: 'Bolo de Maçã',
  description: 'Feito com aveia.',
  price_cents: 8000,
  original_price_cents: 10000,
  species: 'dog',
  availability_type: 'made_to_order',
  lead_time_hours: 24,
  is_customizable: true,
  dietary_tags: ['sem-acucar', 'sem-corantes', 'sem-acucar'],
  option_groups: [
    {
      name: 'Tamanho',
      min_select: 1,
      max_select: 1,
      options: [{ name: 'Pequeno' }, { name: 'Grande', price_delta_cents: 3000 }, { name: 'Gigante', is_active: false }],
    },
    { name: 'Extras', min_select: 0, max_select: 2, options: [{ name: 'Vela', price_delta_cents: 500 }] },
  ],
} satisfies CreateProductInput

async function createCake(patch: Partial<CreateProductInput> = {}) {
  const response = await send(nuvem, 'POST', '/products', { ...cake, ...patch })
  return (await expectOk(response, merchantProductResponseSchema, 201)).data
}

describe('loja', () => {
  it('edita e recalcula a busca', async () => {
    const response = await send(nuvem, 'PATCH', '/store', {
      name: 'Rabo de Nuvem Açúcar',
      neighborhood: 'Água Branca',
      whatsapp: '11 98888-7777',
      delivery_enabled: false,
      order_policy: '  ',
    })
    const { data } = await expectOk(response, merchantStoreResponseSchema)
    expect(data).toMatchObject({
      name: 'Rabo de Nuvem Açúcar',
      slug: 'rabo-de-nuvem',
      whatsapp: '5511988887777',
      delivery_fee_cents: null,
      order_policy: null,
      status: 'approved',
    })
    const row = await env.DB.prepare('SELECT * FROM stores WHERE id = ?').bind(NUVEM.store).first()
    expect(row?.search_text).toMatch(/^rabo de nuvem acucar .* agua branca$/)
    expect(row?.neighborhood_key).toBe('agua branca')
  })

  it.each([
    ['status', 'approved'],
    ['is_featured', true],
    ['slug', 'outro'],
    ['store_id', TORTO.store],
  ])('recusa %s e não altera nada', async (field, value) => {
    const before = await env.DB.prepare('SELECT * FROM stores ORDER BY id').all()
    const error = await expectError(
      await send(nuvem, 'PATCH', '/store', { name: 'Outro nome', [field]: value }),
      400,
      'validation_error',
    )
    expect(error.details).toEqual([{ field, message: 'Campo desconhecido.' }])
    expect((await env.DB.prepare('SELECT * FROM stores ORDER BY id').all()).results).toEqual(before.results)
  })

  it('explica regra entre campos', async () => {
    const response = await send(nuvem, 'PATCH', '/store', { delivery_enabled: false, pickup_enabled: false })
    expect((await expectError(response, 400, 'validation_error')).details?.[0]?.field).toBe('pickup_enabled')
  })
})

describe('produtos', () => {
  it('cria com oferta, selos e opções, e a vitrine recebe só o que está ativo', async () => {
    const product = await createCake()
    expect(product).toMatchObject({
      slug: 'bolo-de-maca',
      discount_percent: 20,
      is_customizable: true,
      dietary_tags: ['sem-acucar', 'sem-corantes'],
      category: { slug: 'bolos-festas' },
    })
    expect(product.option_groups.map((group) => [group.name, group.required, group.sort_order])).toEqual([
      ['Tamanho', true, 1],
      ['Extras', false, 2],
    ])
    expect(product.option_groups[0]?.options.map((option) => [option.name, option.is_active])).toEqual([
      ['Pequeno', true],
      ['Grande', true],
      ['Gigante', false],
    ])
    const row = await env.DB.prepare('SELECT store_id, search_text FROM products WHERE id = ?').bind(product.id).first()
    expect(row).toEqual({ store_id: NUVEM.store, search_text: 'bolo de maca feito com aveia.' })

    const { data } = await get(`/api/products/${product.id}`, productResponseSchema)
    expect(data.option_groups[0]?.options.map((option) => option.name)).toEqual(['Pequeno', 'Grande'])
  })

  it('mantém is_customizable como escolha da loja, com ou sem grupos', async () => {
    // `undefined` some no JSON: é o mesmo que não enviar.
    const response = await send(nuvem, 'POST', '/products', { ...cake, is_customizable: undefined })
    const { data } = await expectOk(response, merchantProductResponseSchema, 201)
    expect([data.is_customizable, data.option_groups.length]).toEqual([false, 2])
    const simple = await createCake({ is_customizable: true, option_groups: [] })
    expect([simple.is_customizable, simple.option_groups.length]).toEqual([true, 0])
  })

  it('aceita dois produtos com o mesmo nome', async () => {
    const [first, second] = [await createCake(), await createCake()]
    expect(first.slug).toBe('bolo-de-maca')
    expect(second.slug).toMatch(/^bolo-de-maca-[0-9a-f]{6}$/)
  })

  it('edita só o que foi enviado', async () => {
    const product = await createCake()
    const response = await send(nuvem, 'PATCH', `/products/${product.id}`, {
      name: 'Torta de Pêssego',
      availability_type: 'ready',
      original_price_cents: null,
      dietary_tags: ['sem-gluten'],
    })
    const { data } = await expectOk(response, merchantProductResponseSchema)
    expect(data).toMatchObject({
      name: 'Torta de Pêssego',
      slug: product.slug,
      price_cents: 8000,
      original_price_cents: null,
      lead_time_hours: null,
      dietary_tags: ['sem-gluten'],
      option_groups: product.option_groups,
    })
    const text = await env.DB.prepare('SELECT search_text FROM products WHERE id = ?').bind(product.id).first('search_text')
    expect(text).toBe('torta de pessego feito com aveia.')
  })

  it('troca os grupos preservando os ids enviados', async () => {
    const product = await createCake()
    const size = product.option_groups[0]
    const small = size?.options[0]
    const response = await send(nuvem, 'PATCH', `/products/${product.id}`, {
      option_groups: [
        {
          id: size?.id,
          name: 'Porção',
          min_select: 0,
          max_select: 2,
          options: [{ name: 'Mini' }, { id: small?.id, name: 'Pequena', price_delta_cents: 100 }],
        },
      ],
    })
    const { data } = await expectOk(response, merchantProductResponseSchema)
    expect(data.option_groups).toHaveLength(1)
    expect(data.option_groups[0]).toMatchObject({ id: size?.id, name: 'Porção', required: false })
    expect(data.option_groups[0]?.options[1]).toMatchObject({ id: small?.id, name: 'Pequena', price_delta_cents: 100 })
    expect(data.option_groups[0]?.options[0]?.id).not.toBe(small?.id)
  })

  it('recusa grupo e opção de outro produto', async () => {
    const product = await createCake()
    const group = {
      id: 'seed-bolo-aniversario-cenoura-tamanho',
      name: 'Tamanho',
      min_select: 0,
      max_select: 1,
      options: [{ id: 'seed-bolo-aniversario-cenoura-tamanho-p', name: 'P' }],
    }
    const patched = await send(nuvem, 'PATCH', `/products/${product.id}`, { option_groups: [group] })
    const error = await expectError(patched, 400, 'validation_error')
    expect(error.details?.map((detail) => detail.field)).toEqual(['option_groups.0.id', 'option_groups.0.options.0.id'])
    await expectError(await send(nuvem, 'POST', '/products', { ...cake, option_groups: [group] }), 400, 'validation_error')
  })

  it('confere a oferta contra o preço já gravado', async () => {
    const product = await createCake()
    const response = await send(nuvem, 'PATCH', `/products/${product.id}`, { price_cents: 10000 })
    expect((await expectError(response, 400, 'validation_error')).details?.[0]?.field).toBe('original_price_cents')
  })

  it('lista ativos e inativos, com filtro', async () => {
    const product = await createCake()
    await send(nuvem, 'PATCH', `/products/${product.id}`, { is_active: false })
    const list = async (query = '') =>
      expectOk(await send(nuvem, 'GET', `/products${query}`), merchantProductsResponseSchema)
    const all = await list()
    expect(all.data.map((item) => item.id)).toContain(product.id)
    expect((await list('?is_active=false')).data.map((item) => item.id)).toEqual([product.id])
    expect((await list('?is_active=true')).meta.total).toBe(all.meta.total - 1)
    expect((await list('?category=racoes-ofertas')).data).toEqual([])
    expect((await list('?limit=1&page=2')).data).toHaveLength(1)
  })

  it('exclui produto sem pedido, com selos e opções', async () => {
    const product = await createCake()
    expect((await send(nuvem, 'DELETE', `/products/${product.id}`)).status).toBe(204)
    await expectError(await send(nuvem, 'GET', `/products/${product.id}`), 404, 'not_found')
    const left = await env.DB.prepare('SELECT COUNT(*) AS total FROM product_option_groups WHERE product_id = ?')
      .bind(product.id)
      .first('total')
    expect(left).toBe(0)
  })

  it('orienta a desativar produto que já tem pedido', async () => {
    await placeOrder()
    const error = await expectError(
      await send(torto, 'DELETE', '/products/seed-chips-batata-doce'),
      409,
      'product_in_use',
    )
    expect(error.message).toContain('Desative')
    const { data } = await expectOk(
      await send(torto, 'PATCH', '/products/seed-chips-batata-doce', { is_active: false }),
      merchantProductResponseSchema,
    )
    expect(data.is_active).toBe(false)
  })
})

describe('pedidos', () => {
  it('lista com itens e contato, filtrando por status', async () => {
    const { id, code } = await placeOrder()
    const { data, meta } = await expectOk(await send(torto, 'GET', '/orders?status=new'), merchantOrdersResponseSchema)
    expect(meta.total).toBe(1)
    expect(data[0]).toMatchObject({
      id,
      public_code: code,
      customer_name: 'Ana Teste',
      customer_phone: '5511900000000',
      delivery_address: 'Rua das Flores, 10',
      notes: 'Tocar a campainha',
      items: [{ product_name: 'Chips de batata-doce', quantity: 2, pet_name: 'Bidu', notes: 'Bem crocante' }],
    })
    const ready = await expectOk(await send(torto, 'GET', '/orders?status=ready'), merchantOrdersResponseSchema)
    expect(ready.data).toEqual([])
  })

  it('traz as opções escolhidas em cada item', async () => {
    const cakeId = 'seed-bolinho-salmao-gato'
    const response = await call('/api/orders', {
      method: 'POST',
      body: {
        store_id: NUVEM.store,
        customer_name: 'Ana Teste',
        customer_phone: '11900000000',
        fulfillment_type: 'pickup',
        payment_method: 'pix',
        scheduled_for: new Date(Date.now() + 72 * 3_600_000).toISOString(),
        items: [
          { product_id: 'seed-caixa-docinhos', quantity: 1 },
          {
            product_id: cakeId,
            quantity: 2,
            options: [{ group_id: `${cakeId}-formato`, option_ids: [`${cakeId}-formato-peixe`] }],
          },
        ],
      },
    })
    expect(response.status).toBe(201)
    const { data } = await expectOk(await send(nuvem, 'GET', '/orders'), merchantOrdersResponseSchema)
    expect(data[0]?.items.map((item) => item.options.map((option) => option.option_name))).toEqual([[], ['Peixe']])
  })

  it('avança até concluir e então trava', async () => {
    const { id } = await placeOrder()
    const move = (status: string) => send(torto, 'PATCH', `/orders/${id}/status`, { status })
    await expectError(await move('ready'), 409, 'invalid_status_transition')
    await expectError(await move('enviado'), 400, 'validation_error')
    for (const status of ['confirmed', 'preparing', 'ready', 'completed']) {
      expect((await expectOk(await move(status), merchantOrderResponseSchema)).data.status).toBe(status)
    }
    await expectError(await move('cancelled'), 409, 'invalid_status_transition')
    expect(await env.DB.prepare('SELECT status FROM orders').first('status')).toBe('completed')
  })

  it('não sobrescreve mudança feita por outra pessoa no meio', async () => {
    const { id } = await placeOrder()
    expect(await updateOrderStatus(env.DB, TORTO.store, id, 'new', 'cancelled')).toBe(true)
    expect(await updateOrderStatus(env.DB, TORTO.store, id, 'new', 'confirmed')).toBe(false)
  })
})

describe('isolamento entre lojas', () => {
  const foreign = 'seed-chips-batata-doce'

  it('não lê, edita nem exclui produto da outra loja', async () => {
    const snapshot = () => env.DB.prepare('SELECT * FROM products WHERE store_id = ? ORDER BY id').bind(TORTO.store).all()
    const before = (await snapshot()).results
    const attempts = [
      send(nuvem, 'GET', `/products/${foreign}`),
      send(nuvem, 'PATCH', `/products/${foreign}`, { price_cents: 1, original_price_cents: null }),
      send(nuvem, 'PATCH', `/products/${foreign}`, { option_groups: [] }),
      send(nuvem, 'DELETE', `/products/${foreign}`),
    ]
    const missing = await expectError(await send(nuvem, 'GET', '/products/nao-existe'), 404, 'not_found')
    for (const response of await Promise.all(attempts)) {
      expect(await expectError(response, 404, 'not_found')).toEqual(missing)
    }
    expect((await snapshot()).results).toEqual(before)
  })

  it('não lista produto da outra loja nem aceita store_id', async () => {
    const { data } = await expectOk(await send(nuvem, 'GET', '/products'), merchantProductsResponseSchema)
    expect(data.length).toBeGreaterThan(0)
    expect(data.map((item) => item.id)).not.toContain(foreign)
    await expectError(await send(nuvem, 'GET', `/products?store_id=${TORTO.store}`), 400, 'validation_error')
    await expectError(await send(nuvem, 'POST', '/products', { ...cake, store_id: TORTO.store }), 400, 'validation_error')
  })

  it('não vê nem muda pedido da outra loja', async () => {
    const { id } = await placeOrder()
    const { data } = await expectOk(await send(nuvem, 'GET', '/orders'), merchantOrdersResponseSchema)
    expect(data).toEqual([])
    await expectError(await send(nuvem, 'PATCH', `/orders/${id}/status`, { status: 'confirmed' }), 404, 'not_found')
    expect(await env.DB.prepare('SELECT status FROM orders WHERE id = ?').bind(id).first('status')).toBe('new')
  })

  it('edita só a loja da própria sessão', async () => {
    await send(nuvem, 'PATCH', '/store', { is_open: false })
    const { data } = await expectOk(await send(torto, 'GET', '/store'), merchantStoreResponseSchema)
    expect([data.id, data.is_open]).toEqual([TORTO.store, true])
  })
})
