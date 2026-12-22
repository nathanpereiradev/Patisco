import { describe, expect, it } from 'vitest'
import {
  canTransitionOrderStatus,
  createProductInputSchema,
  isOwnMediaUrl,
  loginMerchantInputSchema,
  mediaUrlSchema,
  nextOrderStatuses,
  orderStatusSchema,
  parseMediaKey,
  registerMerchantInputSchema,
  reservedStoreSlugs,
  resolveProductUpdate,
  resolveStoreUpdate,
  slugify,
  slugSchema,
  updateProductInputSchema,
  updateStoreInputSchema,
  type StoreSettings,
} from '../src/index'

const UUID = '0f8fad5b-d9cb-469f-a165-70867728950e'
const url = (store: string, file = `${UUID}.png`) => `/api/media/stores/${store}/${file}`

describe('status do pedido', () => {
  const allowed = [
    'new>confirmed',
    'new>cancelled',
    'confirmed>preparing',
    'confirmed>cancelled',
    'preparing>ready',
    'preparing>cancelled',
    'ready>completed',
    'ready>cancelled',
  ]
  const statuses = orderStatusSchema.options

  it('permite só as transições previstas, entre todos os pares', () => {
    const found = statuses.flatMap((from) =>
      statuses.filter((to) => canTransitionOrderStatus(from, to)).map((to) => `${from}>${to}`),
    )
    expect(found.sort()).toEqual([...allowed].sort())
  })

  it('não oferece próximo passo em pedido terminado', () => {
    expect(nextOrderStatuses('completed')).toEqual([])
    expect(nextOrderStatuses('cancelled')).toEqual([])
    expect(nextOrderStatuses('new')).toEqual(['confirmed', 'cancelled'])
  })
})

describe('fotos', () => {
  it('lê loja e extensão da chave', () => {
    expect(parseMediaKey(`stores/loja-1/${UUID}.webp`)).toMatchObject({ store_id: 'loja-1', extension: 'webp' })
  })

  it.each([
    'javascript:alert(1)',
    'data:image/png;base64,AAAA',
    `https://exemplo.invalid${url('loja-1')}`,
    `//exemplo.invalid${url('loja-1')}`,
    url('loja-1', `${UUID}.svg`),
    url('loja-1', 'foto.png'),
    url('loja-1/..'),
    url('..'),
    `${url('loja-1')}?x=1`,
    `${url('loja-1')}\n`,
    `/api/media/../stores/loja-1/${UUID}.png`,
    '',
  ])('recusa %j', (value) => {
    expect(mediaUrlSchema.safeParse(value).success).toBe(false)
    expect(isOwnMediaUrl(value, 'loja-1')).toBe(false)
  })

  it('só reconhece como própria a foto da mesma loja', () => {
    expect(isOwnMediaUrl(url('loja-1'), 'loja-1')).toBe(true)
    expect(isOwnMediaUrl(url('loja-1'), 'loja-10')).toBe(false)
    expect(isOwnMediaUrl(url('loja-10'), 'loja-1')).toBe(false)
  })
})

describe('conta', () => {
  const account = {
    name: 'Ana Teste',
    email: '  Ana@Loja.Example ',
    password: 'senha-bem-longa',
    store: {
      slug: 'forno-da-ana',
      name: 'Forno da Ana',
      kind: 'confeitaria',
      city: 'São Paulo',
      neighborhood: 'Mooca',
      whatsapp: '(11) 90000-0000',
    },
  }

  it('normaliza e-mail e WhatsApp', () => {
    const parsed = registerMerchantInputSchema.parse(account)
    expect(parsed.email).toBe('ana@loja.example')
    expect(parsed.store).toMatchObject({ whatsapp: '5511900000000', short_description: '' })
  })

  it.each(reservedStoreSlugs)('não deixa a loja usar /%s', (slug) => {
    expect(registerMerchantInputSchema.safeParse({ ...account, store: { ...account.store, slug } }).success).toBe(false)
  })

  it.each([
    ['senha curta', { ...account, password: 'curta' }],
    ['senha longa demais', { ...account, password: 'a'.repeat(129) }],
    ['e-mail inválido', { ...account, email: 'ana' }],
    ['status', { ...account, store: { ...account.store, status: 'approved' } }],
  ])('recusa cadastro com %s', (_name, input) => {
    expect(registerMerchantInputSchema.safeParse(input).success).toBe(false)
  })

  it('no login, não revela a regra de tamanho da senha', () => {
    expect(loginMerchantInputSchema.safeParse({ email: 'a@b.example', password: 'x' }).success).toBe(true)
  })

  it('sugere endereço válido a partir do nome', () => {
    expect(slugify('  Pão & Focinho do João! ')).toBe('pao-focinho-do-joao')
    expect(slugSchema.safeParse(slugify(`${'a'.repeat(59)} bolo`)).success).toBe(true)
    expect(slugify('🐶')).toBe('')
  })
})

describe('loja', () => {
  const store: StoreSettings = {
    name: 'Forno',
    kind: 'confeitaria',
    short_description: '',
    city: 'São Paulo',
    neighborhood: 'Mooca',
    whatsapp: '5511900000000',
    is_open: true,
    delivery_enabled: true,
    pickup_enabled: true,
    delivery_fee_cents: 900,
    min_order_cents: 0,
    order_lead_time_hours: null,
    order_policy: null,
    logo_url: null,
    cover_url: null,
  }

  it.each(['status', 'is_featured', 'slug', 'store_id', 'id'])('recusa o campo %s', (field) => {
    expect(updateStoreInputSchema.safeParse({ [field]: 'approved' }).success).toBe(false)
  })

  it('não preenche o que não foi enviado', () => {
    expect(updateStoreInputSchema.parse({ is_open: false })).toEqual({ is_open: false })
  })

  it('limpa a taxa ao desligar a entrega', () => {
    const result = resolveStoreUpdate(store, { delivery_enabled: false })
    expect(result.ok && result.value.delivery_fee_cents).toBeNull()
  })

  it.each([
    ['sem entrega nem retirada', { delivery_enabled: false, pickup_enabled: false }, 'pickup_enabled'],
    ['entrega sem taxa', { delivery_fee_cents: null }, 'delivery_fee_cents'],
    ['taxa sem entrega', { delivery_enabled: false, delivery_fee_cents: 500 }, 'delivery_fee_cents'],
  ])('recusa %s', (_name, patch, field) => {
    expect(resolveStoreUpdate(store, patch)).toMatchObject({ ok: false, issues: [{ field }] })
  })
})

describe('produto', () => {
  const base = {
    category: 'racoes-ofertas',
    name: 'Ração',
    price_cents: 5000,
    species: 'dog',
    availability_type: 'ready',
  } as const
  const group = { name: 'Peso', min_select: 1, max_select: 1, options: [{ name: '1 kg' }, { name: '3 kg' }] }

  it('nasce ativo e sem personalização, mesmo com grupos de opções', () => {
    const parsed = createProductInputSchema.parse({ ...base, option_groups: [group] })
    expect(parsed).toMatchObject({ is_active: true, is_customizable: false, original_price_cents: null })
    expect(parsed.option_groups[0]?.options[0]).toMatchObject({ is_active: true, price_delta_cents: 0 })
  })

  it('aceita personalização sem grupos', () => {
    expect(createProductInputSchema.parse({ ...base, is_customizable: true })).toMatchObject({
      is_customizable: true,
      option_groups: [],
    })
  })

  it('na edição, não preenche o que não foi enviado', () => {
    expect(updateProductInputSchema.parse({ name: 'Nova' })).toEqual({ name: 'Nova' })
  })

  it.each([
    ['preço quebrado', { price_cents: 10.5 }],
    ['preço zero', { price_cents: 0 }],
    ['espécie desconhecida', { species: 'bird' }],
    ['selo desconhecido', { dietary_tags: ['vegano'] }],
    ['loja no corpo', { store_id: 'outra' }],
    ['imagem externa', { image_url: 'https://exemplo.invalid/a.png' }],
    ['máximo menor que o mínimo', { option_groups: [{ ...group, min_select: 2 }] }],
    ['grupo sem opção', { option_groups: [{ ...group, options: [] }] }],
    [
      'obrigatório sem opção ativa',
      { option_groups: [{ ...group, options: [{ name: '1 kg', is_active: false }] }] },
    ],
    ['id repetido', { option_groups: [{ ...group, id: 'g' }, { ...group, id: 'g' }] }],
    ['required no corpo', { option_groups: [{ ...group, required: false }] }],
  ])('recusa %s', (_name, patch) => {
    expect(createProductInputSchema.safeParse({ ...base, ...patch }).success).toBe(false)
  })

  const current = {
    price_cents: 5000,
    original_price_cents: 6000,
    availability_type: 'made_to_order' as const,
    lead_time_hours: 24,
  }

  it('limpa o prazo ao virar pronta entrega', () => {
    const result = resolveProductUpdate(current, { availability_type: 'ready' })
    expect(result.ok && result.value.lead_time_hours).toBeNull()
  })

  it.each([
    ['preço acima do anterior', { price_cents: 6000 }, 'original_price_cents'],
    ['encomenda sem prazo', { lead_time_hours: null }, 'lead_time_hours'],
    ['pronta entrega com prazo', { availability_type: 'ready' as const, lead_time_hours: 5 }, 'lead_time_hours'],
  ])('recusa %s', (_name, patch, field) => {
    expect(resolveProductUpdate(current, patch)).toMatchObject({ ok: false, issues: [{ field }] })
  })
})
