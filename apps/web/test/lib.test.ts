import { listProductsQuerySchema, reservedStoreSlugs } from '@patisco/shared'
import { describe, expect, it } from 'vitest'
import { countSheetFilters, noFilters, parseFilters, serializeFilters, toApiParams } from '../src/lib/filters'
import { deliveryLabel, groupRule, money, whatsappLink } from '../src/lib/format'
import { groupPlaces } from '../src/lib/place'
import { routes } from '../src/routes'
import { store } from './helpers'

const parse = (search: string) => parseFilters(new URLSearchParams(search))

describe('filtros na URL', () => {
  it('vão e voltam sem perder nada', () => {
    const search = 'q=bolo&category=bolos-festas&species=dog&availability=ready&dietary=sem-graos%2Csem-corantes&sort=name'
    expect(serializeFilters(parse(search)).toString()).toBe(search)
  })

  it('ignoram valor inválido em vez de quebrar', () => {
    expect(parse('category=carros&species=both&availability=x&dietary=sem-graos,x,sem-graos&sort=y')).toEqual({
      q: '',
      dietary: ['sem-graos'],
    })
  })

  it('contam só o que fica dentro do sheet', () => {
    expect(countSheetFilters(parse('q=a&species=dog&dietary=sem-graos,sem-gluten&availability=ready'))).toBe(3)
  })

  it('viram parâmetros que o contrato da API aceita, com o bairro escolhido', () => {
    const params = toApiParams(
      { ...parse('species=cat&dietary=sem-graos'), q: '  Ração  DE gato um dois três quatro cinco seis sete ' },
      { city: 'São Paulo', neighborhood: 'Vila Mariana' },
    )
    expect(params.q).toBe('racao de gato um dois tres quatro cinco')
    expect(params).toMatchObject({ city: 'São Paulo', neighborhood: 'Vila Mariana', species: 'cat' })
    expect(listProductsQuerySchema.safeParse(params).success).toBe(true)
  })

  it('busca só com espaços não vai para a API', () => {
    expect(toApiParams({ ...noFilters, q: '   ' }, null)).toEqual({})
  })
})

describe('textos', () => {
  it('dinheiro sai de centavos inteiros', () => {
    expect(money(15990)).toBe('R$\u00a0159,90')
  })

  it('entrega: com taxa, grátis e só retirada', () => {
    expect(deliveryLabel(store)).toBe('Entrega R$\u00a09,00')
    expect(deliveryLabel({ ...store, delivery_fee_cents: 0 })).toBe('Entrega grátis')
    expect(deliveryLabel({ ...store, delivery_enabled: false, delivery_fee_cents: null })).toBe('Só retirada')
  })

  it('regra do grupo de opções', () => {
    expect(groupRule({ min_select: 1, max_select: 1 })).toBe('Escolha 1')
    expect(groupRule({ min_select: 1, max_select: 2 })).toBe('Escolha de 1 a 2')
    expect(groupRule({ min_select: 0, max_select: 3 })).toBe('Até 3')
  })

  it('link do WhatsApp cita o produto e escapa o texto', () => {
    const url = new URL(whatsappLink('5511900000001', 'Bolo & festa'))
    expect(url.pathname).toBe('/5511900000001')
    expect(url.searchParams.get('text')).toContain('"Bolo & festa"')
  })
})

it('agrupa bairros por cidade, em ordem e sem repetir', () => {
  const at = (city: string, neighborhood: string) => ({ ...store, city, neighborhood })
  expect(
    groupPlaces([at('São Paulo', 'Tatuapé'), at('Campinas', 'Cambuí'), at('São Paulo', 'Pinheiros'), at('São Paulo', 'Tatuapé')]),
  ).toEqual([
    { city: 'Campinas', neighborhoods: ['Cambuí'] },
    { city: 'São Paulo', neighborhoods: ['Pinheiros', 'Tatuapé'] },
  ])
})

it('toda tela fixa do app tem o nome reservado, para nenhuma loja ficar escondida atrás dela', () => {
  const fixed = (routes[0]?.children ?? []).flatMap(({ path }) => /^\/([a-z-]+)$/.exec(path ?? '')?.[1] ?? [])
  expect(fixed).toEqual(['ofertas', 'buscar'])
  expect(reservedStoreSlugs).toEqual(expect.arrayContaining(fixed))
})
