import { describe, expect, it } from 'vitest'
import {
  centsSchema,
  discountPercent,
  errorResponseSchema,
  idSchema,
  isReservedStoreSlug,
  listProductsQuerySchema,
  listStoresQuerySchema,
  normalizeSearchText,
  paginationMetaSchema,
  productOptionGroupSchema,
  reservedStoreSlugs,
  slugSchema,
} from '../src/index'

const group = {
  id: 'g1',
  name: 'Tamanho',
  min_select: 1,
  max_select: 1,
  required: true,
  sort_order: 1,
  options: [{ id: 'o1', name: 'Pequeno', price_delta_cents: 0, sort_order: 1 }],
}

describe('valores básicos', () => {
  it('aceita centavos inteiros e recusa fração, negativo e texto', () => {
    expect(centsSchema.safeParse(0).success).toBe(true)
    expect(centsSchema.safeParse(4990).success).toBe(true)
    for (const value of [49.9, -1, '4990', Number.NaN]) {
      expect(centsSchema.safeParse(value).success).toBe(false)
    }
  })

  it('valida slug e id', () => {
    expect(slugSchema.safeParse('bolo-de-cenoura').success).toBe(true)
    for (const value of ['', 'Bolo', 'bolo--duplo', '-bolo', "a'b"]) {
      expect(slugSchema.safeParse(value).success).toBe(false)
    }
    expect(idSchema.safeParse("1' OR 1=1").success).toBe(false)
  })
})

describe('regras puras', () => {
  it('reserva para o app os endereços das telas', () => {
    expect(isReservedStoreSlug('ofertas')).toBe(true)
    expect(isReservedStoreSlug('rabo-de-nuvem')).toBe(false)
    for (const slug of reservedStoreSlugs) expect(slugSchema.safeParse(slug).success).toBe(true)
  })

  it('normaliza acento, caixa e espaços', () => {
    expect(normalizeSearchText('  Ração   de SALMÃO ')).toBe('racao de salmao')
  })

  it('calcula o desconto arredondando para baixo', () => {
    expect(discountPercent(6667, 10000)).toBe(33)
    expect(discountPercent(10000, null)).toBeNull()
    expect(discountPercent(10000, 10000)).toBeNull()
  })
})

describe('grupos de personalização', () => {
  it('aceita grupo obrigatório e opcional coerentes', () => {
    expect(productOptionGroupSchema.safeParse(group).success).toBe(true)
    expect(
      productOptionGroupSchema.safeParse({ ...group, required: false, min_select: 0, max_select: 3 }).success,
    ).toBe(true)
  })

  it.each([
    ['máximo menor que o mínimo', { min_select: 2, max_select: 1 }],
    ['obrigatório com mínimo 0', { min_select: 0 }],
    ['opcional com mínimo 1', { required: false }],
    ['opções insuficientes', { options: [] }],
  ])('recusa %s', (_name, change) => {
    expect(productOptionGroupSchema.safeParse({ ...group, ...change }).success).toBe(false)
  })
})

describe('parâmetros de listagem', () => {
  it('aplica os valores padrão', () => {
    expect(listStoresQuerySchema.parse({})).toEqual({
      dietary: [],
      offers_only: false,
      page: 1,
      limit: 20,
      sort: 'featured',
    })
  })

  it('converte e normaliza os filtros', () => {
    const query = listProductsQuerySchema.parse({
      q: 'Ração  Gato',
      city: 'São Paulo',
      dietary: 'sem-corantes,sem-graos,sem-corantes',
      offers_only: 'true',
      page: '2',
      limit: '50',
      sort: 'price_asc',
    })
    expect(query).toMatchObject({
      q: ['racao', 'gato'],
      city: 'sao paulo',
      dietary: ['sem-corantes', 'sem-graos'],
      offers_only: true,
      page: 2,
      limit: 50,
    })
  })

  it('aceita dietary repetido', () => {
    expect(listProductsQuerySchema.parse({ dietary: ['sem-corantes', 'sem-graos'] }).dietary).toEqual([
      'sem-corantes',
      'sem-graos',
    ])
  })

  it('não interpreta offers_only=false como verdadeiro', () => {
    expect(listProductsQuerySchema.parse({ offers_only: 'false' }).offers_only).toBe(false)
  })

  it.each([
    { page: '0' },
    { page: '-1' },
    { page: '1.5' },
    { page: '1001' },
    { page: '1e2' },
    { limit: '51' },
    { limit: 'abc' },
    { q: '   ' },
    { q: 'a'.repeat(81) },
    { q: 'a b c d e f g h i' },
    { q: ['a', 'b'] },
    { species: 'bird' },
    { category: 'outros' },
    { availability: 'soon' },
    { dietary: '' },
    { dietary: 'sem-corantes,vegano' },
    { offers_only: '1' },
    { sort: 'price; DROP TABLE stores' },
    { especie: 'dog' },
  ])('recusa %j', (input) => {
    expect(listProductsQuerySchema.safeParse(input).success).toBe(false)
    expect(listStoresQuerySchema.safeParse(input).success).toBe(false)
  })
})

describe('envelopes', () => {
  it('valida erro e paginação', () => {
    expect(errorResponseSchema.safeParse({ error: { code: 'not_found', message: 'x' } }).success).toBe(true)
    expect(errorResponseSchema.safeParse({ error: { code: 'outro', message: 'x' } }).success).toBe(false)
    expect(paginationMetaSchema.safeParse({ page: 1, limit: 20, total: 0, total_pages: 0 }).success).toBe(true)
  })
})
