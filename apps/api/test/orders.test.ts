import {
  createOrderInputSchema,
  createOrderResponseSchema,
  errorResponseSchema,
  type CreateOrderInput,
} from '@patisco/shared'
import { env } from 'cloudflare:workers'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createOrder } from '../src/services/create-order'
import { applySeed, request } from './helpers'

const CAKE = 'seed-bolo-aniversario-cenoura'
const pick = (group: string, ...options: string[]) => ({
  group_id: `${CAKE}-${group}`,
  option_ids: options.map((id) => `${CAKE}-${group}-${id}`),
})
const cakeOptions = [pick('tamanho', 'm'), pick('massa', 'frango-batata'), pick('cobertura', 'iogurte')]
const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString()

const base = {
  customer_name: 'Ana Teste',
  customer_phone: '(11) 90000-0000',
  payment_method: 'pix',
} as const
const snackPickup = {
  ...base,
  store_id: 'seed-loja-biscoito-torto',
  fulfillment_type: 'pickup',
  items: [{ product_id: 'seed-chips-batata-doce', quantity: 2 }],
} satisfies CreateOrderInput
const address = { delivery_address: 'Rua das Flores, 10', delivery_neighborhood: 'Vila Mariana' }
const cakeDelivery = () =>
  ({
    ...base,
    ...address,
    store_id: 'seed-loja-rabo-de-nuvem',
    fulfillment_type: 'delivery',
    scheduled_for: inHours(72),
    items: [{ product_id: CAKE, quantity: 1, options: cakeOptions, pet_name: 'Bidu', pet_age: '5 anos' }],
  }) satisfies CreateOrderInput

const send = (body: unknown, headers: Record<string, string> = { 'Content-Type': 'application/json' }) =>
  request('/api/orders', {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })

async function create(body: unknown) {
  const response = await send(body)
  expect(response.status).toBe(201)
  return createOrderResponseSchema.parse(await response.json()).data
}

async function reject(body: unknown, status: number, code: string) {
  const response = await send(body)
  expect(response.status).toBe(status)
  const { error } = errorResponseSchema.parse(await response.json())
  expect(error.code).toBe(code)
  expect(await countRows()).toEqual([0, 0, 0])
  return error
}

const countRows = () =>
  Promise.all(
    ['orders', 'order_items', 'order_item_options'].map((table) =>
      env.DB.prepare(`SELECT COUNT(*) AS total FROM ${table}`).first<number>('total'),
    ),
  )
const run = (sql: string) => env.DB.prepare(sql).run()
const rows = async (sql: string) => (await env.DB.prepare(sql).all<Record<string, unknown>>()).results

beforeEach(async () => {
  await run('DELETE FROM orders')
  await run('UPDATE product_options SET is_active = 1')
  await applySeed()
})
afterEach(() => vi.restoreAllMocks())

describe('criação', () => {
  it('registra pronta entrega com retirada', async () => {
    const { order, whatsapp_url, whatsapp_message } = await create(snackPickup)
    expect(order).toMatchObject({
      status: 'new',
      store: { slug: 'biscoito-torto' },
      subtotal_cents: 3200,
      delivery_fee_cents: 0,
      total_cents: 3200,
      scheduled_for: null,
    })
    expect(await rows('SELECT * FROM orders')).toMatchObject([
      {
        public_code: order.public_code,
        customer_phone: '5511900000000',
        delivery_address: null,
        total_cents: 3200,
        created_at: order.created_at,
      },
    ])
    const url = new URL(whatsapp_url)
    expect(url.pathname).toBe('/5511900000002')
    expect(url.searchParams.get('text')).toBe(whatsapp_message)
    expect(whatsapp_message).toContain(order.public_code)
    expect(whatsapp_message).not.toContain('900000000')
  })

  it('registra pronta entrega com entrega e soma a taxa da loja', async () => {
    const { order } = await create({ ...snackPickup, ...address, fulfillment_type: 'delivery' })
    expect(order).toMatchObject({ subtotal_cents: 3200, delivery_fee_cents: 700, total_cents: 3900 })
    expect(await rows('SELECT * FROM orders')).toMatchObject([address])
  })

  it('registra bolo sob encomenda com opções, pet e data', async () => {
    const input = cakeDelivery()
    const { order, whatsapp_message } = await create(input)
    expect(order).toMatchObject({ subtotal_cents: 13200, total_cents: 14100, scheduled_for: input.scheduled_for })
    expect(await rows('SELECT * FROM order_items')).toMatchObject([
      {
        product_name_snapshot: 'Bolo de aniversário de cenoura e maçã',
        unit_base_price_cents: 8900,
        options_total_cents: 4300,
        unit_total_cents: 13200,
        line_total_cents: 13200,
        pet_name: 'Bidu',
        pet_age: '5 anos',
      },
    ])
    expect(await rows('SELECT * FROM order_item_options ORDER BY rowid')).toMatchObject([
      { group_name_snapshot: 'Tamanho', option_name_snapshot: 'Médio, até 8 cães', price_delta_cents: 3500 },
      { group_name_snapshot: 'Sabor da massa', price_delta_cents: 800 },
      { group_name_snapshot: 'Cobertura', price_delta_cents: 0 },
    ])
    expect(whatsapp_message).toContain('Nome do pet: Bidu')
  })

  it('aceita o mesmo produto em linhas com sabores e pets diferentes', async () => {
    const other = [pick('tamanho', 'p'), pick('massa', 'banana-aveia'), pick('cobertura', 'mandioquinha')]
    const { order } = await create({
      ...cakeDelivery(),
      items: [
        { product_id: CAKE, quantity: 1, options: cakeOptions, pet_name: 'Bidu' },
        { product_id: CAKE, quantity: 2, options: other, pet_name: 'Mel' },
      ],
    })
    expect(order.items.map((item) => [item.pet_name, item.line_total_cents, item.options.length])).toEqual([
      ['Bidu', 13200, 3],
      ['Mel', 18600, 3],
    ])
    expect(await rows('SELECT product_id, pet_name FROM order_items ORDER BY sort_order')).toEqual([
      { product_id: CAKE, pet_name: 'Bidu' },
      { product_id: CAKE, pet_name: 'Mel' },
    ])
    expect(await countRows()).toEqual([1, 2, 6])
  })

  it.each(['11900000000', '+55 11 90000-0000', '5511900000000'])('grava %s sem repetir o 55', async (phone) => {
    await create({ ...snackPickup, customer_phone: phone })
    expect(await rows('SELECT customer_phone FROM orders')).toEqual([{ customer_phone: '5511900000000' }])
  })

  it('mantém nome e preço do pedido quando o catálogo muda', async () => {
    await create(cakeDelivery())
    const read = () => rows('SELECT * FROM order_items JOIN order_item_options ON order_item_id = order_items.id')
    const before = await read()
    await run(`UPDATE products SET price_cents = 1, name = 'Outro' WHERE id = '${CAKE}'`)
    await run(`DELETE FROM product_option_groups WHERE product_id = '${CAKE}'`)
    expect(await read()).toEqual(before)
  })
})

describe('recusas', () => {
  it.each(['nao-existe', 'seed-loja-forno-em-analise', 'seed-loja-balcao-em-pausa'])(
    'responde 404 para a loja %s',
    async (store_id) => {
      await reject({ ...snackPickup, store_id }, 404, 'not_found')
    },
  )

  it('responde 409 para loja fechada', async () => {
    await reject({ ...snackPickup, store_id: 'seed-loja-tigela-da-vila' }, 409, 'store_closed')
  })

  it('recusa modalidade que a loja não oferece', async () => {
    await run("UPDATE stores SET is_open = 1 WHERE id = 'seed-loja-tigela-da-vila'")
    await reject(
      { ...snackPickup, ...address, store_id: 'seed-loja-tigela-da-vila', fulfillment_type: 'delivery' },
      422,
      'fulfillment_unavailable',
    )
    await run("UPDATE stores SET pickup_enabled = 0 WHERE id = 'seed-loja-biscoito-torto'")
    await reject(snackPickup, 422, 'fulfillment_unavailable')
  })

  it('recusa produto de outra loja, inativo ou inexistente', async () => {
    await run("UPDATE products SET is_active = 0 WHERE id = 'seed-biscoito-abobora'")
    for (const product_id of ['seed-cupcake-banana', 'seed-biscoito-abobora', 'nada']) {
      const items = [...snackPickup.items, { product_id, quantity: 1 }]
      const error = await reject({ ...snackPickup, items }, 422, 'product_unavailable')
      expect(error.details?.map((detail) => detail.field)).toEqual(['items.1.product_id'])
    }
  })

  it.each([
    ['grupo obrigatório faltando', cakeOptions.slice(1), 'tamanho'],
    ['abaixo do mínimo', [pick('tamanho'), ...cakeOptions.slice(1)], 'tamanho'],
    ['acima do máximo', [...cakeOptions, pick('adicionais', 'vela', 'nome', 'biscoitos', 'chapeu')], 'adicionais'],
    ['opção inativa', [...cakeOptions, pick('adicionais', 'vela')], 'adicionais'],
    [
      'opção de outro produto',
      [...cakeOptions, { ...pick('adicionais'), option_ids: ['seed-bolinho-salmao-gato-adicionais-vela'] }],
      'adicionais',
    ],
  ])('recusa %s', async (name, options, group) => {
    if (name === 'opção inativa') {
      await run(`UPDATE product_options SET is_active = 0 WHERE id = '${CAKE}-adicionais-vela'`)
    }
    const items = [{ product_id: CAKE, quantity: 1, options }]
    const error = await reject({ ...cakeDelivery(), items }, 422, 'invalid_options')
    expect(error.details?.map((detail) => detail.field)).toEqual([`items.0.options.${CAKE}-${group}`])
  })

  it('exige data e antecedência na encomenda', async () => {
    await reject({ ...cakeDelivery(), scheduled_for: undefined }, 422, 'schedule_required')
    await reject({ ...cakeDelivery(), scheduled_for: inHours(47) }, 422, 'schedule_invalid')
  })

  it('compara o mínimo da loja com o subtotal, sem a taxa', async () => {
    const items = [{ product_id: 'seed-biscoito-abobora', quantity: 1 }]
    // 1900 + 700 de entrega passaria do mínimo de 2500.
    await reject({ ...snackPickup, ...address, fulfillment_type: 'delivery', items }, 422, 'below_minimum_order')
  })

  it('recusa valores adulterados pelo cliente', async () => {
    const items = [{ product_id: 'seed-chips-batata-doce', quantity: 2, unit_total_cents: 1, product_name: 'X' }]
    const error = await reject({ ...snackPickup, items, total_cents: 1 }, 400, 'validation_error')
    expect(error.details?.map((detail) => detail.field).sort()).toEqual([
      'items.0.product_name',
      'items.0.unit_total_cents',
      'total_cents',
    ])
  })

  it.each([
    ['corpo vazio', {}],
    ['JSON malformado', '{"store_id":'],
    ['lista no lugar do pedido', []],
    ['quantidade zero', { ...snackPickup, items: [{ product_id: 'seed-chips-batata-doce', quantity: 0 }] }],
    ['entrega sem endereço', { ...snackPickup, fulfillment_type: 'delivery' }],
    ['retirada com endereço', { ...snackPickup, ...address }],
  ])('responde 400 para %s', async (_name, body) => {
    await reject(body, 400, 'validation_error')
  })

  it('exige Content-Type de JSON', async () => {
    const response = await send(snackPickup, { 'Content-Type': 'text/plain' })
    expect(response.status).toBe(400)
    expect(await countRows()).toEqual([0, 0, 0])
  })

  it('responde 413 para corpo acima do limite', async () => {
    await reject({ ...snackPickup, notes: 'a'.repeat(33 * 1024) }, 413, 'payload_too_large')
  })
})

describe('gravação', () => {
  it('não deixa pedido parcial nem vaza dados quando falha no meio', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await run(`CREATE TRIGGER falha_de_teste BEFORE INSERT ON order_item_options
      BEGIN SELECT RAISE(ABORT, 'falha de teste'); END`)
    try {
      await reject(cakeDelivery(), 500, 'internal_error')
    } finally {
      await run('DROP TRIGGER falha_de_teste')
    }
    expect(log).toHaveBeenCalledOnce()
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/Ana Teste|900000000|Flores|falha de teste/)
  })

  it('sorteia outro código quando há colisão e desiste depois de cinco', async () => {
    const input = createOrderInputSchema.parse(snackPickup)
    const codes = ['PT-AAAAAA', 'PT-AAAAAA', 'PT-BBBBBB']
    const generateCode = vi.fn(() => codes.shift() ?? 'PT-AAAAAA')
    await createOrder(env.DB, input, { generateCode })
    const second = await createOrder(env.DB, input, { generateCode })
    expect(second.ok && second.data.order.public_code).toBe('PT-BBBBBB')
    expect(second.ok && second.data.whatsapp_message).toContain('PT-BBBBBB')

    generateCode.mockClear()
    await expect(createOrder(env.DB, input, { generateCode })).rejects.toThrow(/UNIQUE/)
    expect(generateCode).toHaveBeenCalledTimes(5)
    expect(await countRows()).toEqual([2, 2, 0])
  })

  it('usa o relógio do servidor no limite da antecedência', async () => {
    const input = createOrderInputSchema.parse({ ...cakeDelivery(), scheduled_for: '2027-01-03T12:00:00Z' })
    const at = (iso: string) => createOrder(env.DB, input, { now: () => new Date(iso) })
    expect(await at('2027-01-01T12:00:00.001Z')).toMatchObject({ ok: false, code: 'schedule_invalid' })
    expect(await at('2027-01-01T12:00:00.000Z')).toMatchObject({
      ok: true,
      data: { order: { created_at: '2027-01-01T12:00:00.000Z' } },
    })
  })

  it('o seed roda de novo sem mexer nos pedidos', async () => {
    await create(cakeDelivery())
    const read = () => rows('SELECT * FROM order_item_options ORDER BY id')
    const before = await read()
    await applySeed()
    expect(await countRows()).toEqual([1, 1, 3])
    expect(await read()).toEqual(before)
  })

  it.each([
    ['status desconhecido', "UPDATE orders SET status = 'pago'"],
    ['pagamento desconhecido', "UPDATE orders SET payment_method = 'boleto'"],
    ['total incoerente', 'UPDATE orders SET total_cents = 1'],
    ['valor negativo', 'UPDATE orders SET subtotal_cents = -1, total_cents = 899'],
    ['entrega sem endereço', 'UPDATE orders SET delivery_address = NULL'],
    ['retirada com endereço', "UPDATE orders SET fulfillment_type = 'pickup'"],
    ['código fora do padrão', "UPDATE orders SET public_code = 'ABC'"],
    ['linha incoerente', 'UPDATE order_items SET quantity = 2'],
    ['quantidade zero', 'UPDATE order_items SET quantity = 0, line_total_cents = 0'],
    ['apagar produto já pedido', `DELETE FROM products WHERE id = '${CAKE}'`],
  ])('o banco recusa %s', async (_name, sql) => {
    await create(cakeDelivery())
    await expect(run(sql)).rejects.toThrow(/constraint/i)
  })
})

describe('acesso', () => {
  it('não oferece leitura pública de pedidos', async () => {
    const { order } = await create(snackPickup)
    for (const path of ['/api/orders', `/api/orders/${order.public_code}`]) {
      expect((await request(path)).status).toBe(404)
    }
  })

  it('libera POST no preflight', async () => {
    const response = await request('/api/orders', {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:5173', 'Access-Control-Request-Method': 'POST' },
    })
    expect(response.headers.get('Access-Control-Allow-Methods')).toContain('POST')
  })
})
