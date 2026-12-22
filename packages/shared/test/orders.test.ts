import { describe, expect, it } from 'vitest'
import {
  checkSchedule,
  cleanMultilineText,
  createOrderInputSchema,
  formatOrderMessage,
  normalizePhone,
  priceItem,
  priceOrder,
  whatsappUrl,
  type OrderMessageInput,
  type PriceableProduct,
} from '../src/index'

const option = (id: string, price_delta_cents = 0) => ({ id, name: `Opção ${id}`, price_delta_cents, sort_order: 1 })

const cake: PriceableProduct = {
  id: 'bolo',
  name: 'Bolo',
  price_cents: 8900,
  option_groups: [
    {
      id: 'tamanho',
      name: 'Tamanho',
      min_select: 1,
      max_select: 1,
      required: true,
      sort_order: 1,
      options: [option('p'), option('m', 3500)],
    },
    {
      id: 'extras',
      name: 'Extras',
      min_select: 0,
      max_select: 2,
      required: false,
      sort_order: 2,
      options: [option('vela', 500), option('nome', 900), option('chapeu', 1500)],
    },
  ],
}
const snack: PriceableProduct = { id: 'chips', name: 'Chips', price_cents: 1633, option_groups: [] }

const pick = (group_id: string, ...option_ids: string[]) => ({ group_id, option_ids })

const pickup = {
  store_id: 'loja',
  customer_name: 'Ana',
  customer_phone: '(11) 90000-0000',
  payment_method: 'pix',
  fulfillment_type: 'pickup',
  items: [{ product_id: 'chips', quantity: 1 }],
}
const delivery = {
  ...pickup,
  fulfillment_type: 'delivery',
  delivery_address: 'Rua Um, 10',
  delivery_neighborhood: 'Centro',
}

describe('cálculo do pedido', () => {
  it('soma acréscimos e quantidade em centavos, na ordem do cardápio', () => {
    const result = priceItem(cake, { quantity: 2, options: [pick('extras', 'nome', 'vela'), pick('tamanho', 'm')] })
    expect(result).toMatchObject({
      ok: true,
      item: {
        unit_base_price_cents: 8900,
        options_total_cents: 4900,
        unit_total_cents: 13800,
        line_total_cents: 27600,
        options: [{ option_id: 'm' }, { option_id: 'vela' }, { option_id: 'nome' }],
      },
    })
  })

  it('soma a taxa só na entrega e aceita o mesmo produto em duas linhas', () => {
    const lines = [
      { product: cake, selection: { quantity: 1, options: [pick('tamanho', 'p')] } },
      { product: cake, selection: { quantity: 1, options: [pick('tamanho', 'm')] } },
      { product: snack, selection: { quantity: 3, options: [] } },
    ]
    const totals = (type: 'delivery' | 'pickup') => {
      const result = priceOrder(lines, { type, delivery_fee_cents: 900 })
      return result.ok && result.pricing
    }
    expect(totals('delivery')).toMatchObject({ subtotal_cents: 26199, delivery_fee_cents: 900, total_cents: 27099 })
    expect(totals('pickup')).toMatchObject({ subtotal_cents: 26199, delivery_fee_cents: 0, total_cents: 26199 })
  })

  it.each([
    ['grupo obrigatório faltando', [], 'below_min_select'],
    ['grupo obrigatório vazio', [pick('tamanho')], 'below_min_select'],
    ['acima do máximo', [pick('tamanho', 'p', 'm')], 'above_max_select'],
    ['opção repetida', [pick('tamanho', 'p'), pick('extras', 'vela', 'vela')], 'duplicate_option'],
    ['grupo repetido', [pick('tamanho', 'p'), pick('tamanho', 'm')], 'duplicate_group'],
    ['opção de outro grupo', [pick('tamanho', 'vela')], 'option_unavailable'],
    ['grupo de outro produto', [pick('tamanho', 'p'), pick('sabor', 'x')], 'unknown_group'],
  ])('recusa %s', (_name, options, code) => {
    const result = priceItem(cake, { quantity: 1, options })
    expect(result.ok ? [] : result.issues.map((issue) => issue.code)).toEqual([code])
  })

  it.each([0, -1, 1.5, 21, Number.NaN])('recusa quantidade %s', (quantity) => {
    expect(priceItem(snack, { quantity, options: [] }).ok).toBe(false)
  })

  it('aponta o item com problema e o excesso no pedido', () => {
    const line = { product: snack, selection: { quantity: 20, options: [] } }
    const bad = { product: cake, selection: { quantity: 11, options: [] } }
    const result = priceOrder([line, line, bad], { type: 'pickup', delivery_fee_cents: null })
    expect(result.ok ? [] : result.issues).toMatchObject([
      { code: 'invalid_quantity', item_index: null },
      { code: 'below_min_select', item_index: 2, group_id: 'tamanho' },
    ])
  })
})

describe('prazo', () => {
  const now = new Date('2026-12-22T12:00:00.000Z')
  it.each([
    ['sem data em encomenda', undefined, 48, 'required'],
    ['sem data em pronta entrega', undefined, 0, null],
    ['exatamente no limite', '2026-12-24T12:00:00.000Z', 48, null],
    ['um milissegundo antes', '2026-12-24T11:59:59.999Z', 48, 'too_soon'],
    ['pronta entrega no passado', '2026-12-22T11:00:00.000Z', 0, 'too_soon'],
    ['mais de um ano', '2028-01-01T00:00:00.000Z', 48, 'too_far'],
  ])('%s', (_name, scheduledFor, leadTimeHours, expected) => {
    expect(checkSchedule({ scheduledFor, leadTimeHours, now })).toBe(expected)
  })
})

describe('telefone', () => {
  it.each([
    ['(11) 90000-0000', '5511900000000'],
    ['1130000000', '551130000000'],
    ['+55 11 90000-0000', '5511900000000'],
    ['5511900000000', '5511900000000'],
    ['551130000000', '551130000000'],
    // 55 como DDD, sem e com o código do país.
    ['(55) 99999-0000', '5555999990000'],
    ['55 3222-0000', '555532220000'],
    ['+55 55 99999-0000', '5555999990000'],
  ])('normaliza %s', (input, expected) => {
    expect(normalizePhone(input)).toBe(expected)
    expect(normalizePhone(expected)).toBe(expected)
  })

  it.each(['', '90000-0000', '+1 212 555 1234', '011900000000', '555511900000000', '11 90000-0000 ramal 2'])(
    'recusa %j',
    (input) => {
      expect(normalizePhone(input)).toBeNull()
    },
  )
})

describe('contrato do pedido', () => {
  it('limpa os textos e trata campo em branco como ausente', () => {
    const order = createOrderInputSchema.parse({
      ...delivery,
      customer_name: '  Ana\n\u202E Maria \uD800',
      delivery_complement: '  ',
      notes: 'Um\r\n\r\n\r\n\r\nDois\u0000',
    })
    expect(order).toMatchObject({ customer_name: 'Ana Maria', customer_phone: '5511900000000', notes: 'Um\n\nDois' })
    expect(order).toHaveProperty('delivery_complement', undefined)
    expect(order.items[0]?.options).toEqual([])
  })

  it('preserva emoji composto', () => {
    expect(cleanMultilineText('Oi 👩‍🍳')).toBe('Oi 👩‍🍳')
  })

  it.each([
    ['entrega sem endereço', { ...delivery, delivery_address: undefined }],
    ['entrega com endereço vazio', { ...delivery, delivery_address: ' - ' }],
    ['entrega sem bairro', { ...delivery, delivery_neighborhood: undefined }],
    ['retirada com endereço', { ...pickup, delivery_address: 'Rua Um, 10' }],
    ['modalidade desconhecida', { ...pickup, fulfillment_type: 'drone' }],
    ['pagamento desconhecido', { ...pickup, payment_method: 'boleto' }],
    ['total enviado', { ...pickup, total_cents: 1 }],
    ['preço enviado no item', { ...pickup, items: [{ product_id: 'chips', quantity: 1, unit_total_cents: 1 }] }],
    ['sem itens', { ...pickup, items: [] }],
    ['itens demais', { ...pickup, items: Array(21).fill(pickup.items[0]) }],
    ['unidades demais', { ...pickup, items: Array(3).fill({ product_id: 'chips', quantity: 20 }) }],
    ['quantidade zero', { ...pickup, items: [{ product_id: 'chips', quantity: 0 }] }],
    ['data sem fuso', { ...pickup, scheduled_for: '2026-12-24T12:00:00' }],
    ['data impossível', { ...pickup, scheduled_for: '2026-02-30T12:00:00Z' }],
    ['observação longa', { ...pickup, notes: 'a'.repeat(301) }],
  ])('recusa %s', (_name, input) => {
    expect(createOrderInputSchema.safeParse(input).success).toBe(false)
  })
})

describe('mensagem de WhatsApp', () => {
  const priced = priceItem(cake, { quantity: 1, options: [pick('tamanho', 'm'), pick('extras', 'vela')] })
  if (!priced.ok) throw new Error('item de teste inválido')
  const order: OrderMessageInput = {
    public_code: 'PT-ABC234',
    store_name: 'Confeitaria',
    customer_name: 'Ana',
    fulfillment_type: 'delivery',
    delivery_address: 'Rua Um, 10',
    delivery_neighborhood: 'Centro',
    payment_method: 'pix',
    scheduled_for: '2026-12-25T01:30:00.000Z',
    notes: 'Sem laço',
    items: [{ ...priced.item, pet_name: 'Bidu', pet_age: '5 anos', notes: 'Azul' }],
    subtotal_cents: 12900,
    delivery_fee_cents: 900,
    total_cents: 13800,
  }

  it('monta o resumo completo, com a data no fuso da loja', () => {
    expect(formatOrderMessage(order)).toBe(`*Pedido PT-ABC234*
Loja: Confeitaria
Cliente: Ana

*1x Bolo*: R$ 129,00
- Tamanho: Opção m (+R$ 35,00)
- Extras: Opção vela (+R$ 5,00)
- Nome do pet: Bidu
- Idade do pet: 5 anos
- Observação: Azul

*Entrega:* Rua Um, 10
Bairro: Centro
*Para:* 24/12/2026 às 22:30
*Pagamento:* Pix

Subtotal: R$ 129,00
Entrega: R$ 9,00
*Total: R$ 138,00*

Observações: Sem laço`)
  })

  it('omite na retirada o que não se aplica', () => {
    const text = formatOrderMessage({
      ...order,
      fulfillment_type: 'pickup',
      scheduled_for: null,
      notes: undefined,
      delivery_fee_cents: 0,
      total_cents: 12900,
    })
    expect(text).toContain('*Retirada na loja*')
    expect(text).not.toMatch(/Entrega:|Bairro|Para:|Observações|undefined|null/)
  })

  it('não deixa o cliente forjar linha nem formatação', () => {
    const text = formatOrderMessage({ ...order, customer_name: 'Ana\n*Total: R$ 1,00*', notes: 'a\u2028*Total: R$ 0*' })
    expect(text.split('\n').filter((line) => line.startsWith('*Total'))).toEqual(['*Total: R$ 138,00*'])
    expect(text).toContain('Cliente: Ana Total: R$ 1,00')
  })

  it('codifica o link sem abrir espaço para outro parâmetro', () => {
    const text = 'Olá & #1?\n100% 🎂'
    const [base, query = ''] = whatsappUrl('+55 (11) 90000-0000', text).split('?text=')
    expect(base).toBe('https://wa.me/5511900000000')
    expect(query).not.toMatch(/[&#?\s]/)
    expect(decodeURIComponent(query)).toBe(text)
  })
})
