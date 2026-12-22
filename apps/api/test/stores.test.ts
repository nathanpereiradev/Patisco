import { errorResponseSchema, storeResponseSchema, storesResponseSchema } from '@patisco/shared'
import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { get, request } from './helpers'

const slugs = async (query: string) =>
  (await get(`/api/stores${query}`, storesResponseSchema)).data.map((store) => store.slug)

describe('GET /api/stores', () => {
  it('lista só as aprovadas, com destaque e abertas primeiro', async () => {
    const body = await get('/api/stores', storesResponseSchema)
    expect(body.data.map((store) => store.slug)).toEqual([
      'rabo-de-nuvem',
      'dona-cumbuca',
      'esquina-azul',
      'biscoito-torto',
      'tigela-da-vila',
    ])
    expect(body.meta).toEqual({ page: 1, limit: 20, total: 5, total_pages: 1 })
  })

  it('não expõe telefone nem status na listagem', async () => {
    const { data } = await (await request('/api/stores')).json<{ data: object[] }>()
    expect(data[0]).not.toHaveProperty('whatsapp')
    expect(data[0]).not.toHaveProperty('status')
    expect(data[0]).not.toHaveProperty('search_text')
  })

  it.each([
    ['?city=sao%20paulo&neighborhood=VILA%20MARIANA', ['rabo-de-nuvem', 'esquina-azul']],
    ['?neighborhood=Tatuap%C3%A9', ['biscoito-torto']],
    ['?neighborhood=tatuape', ['biscoito-torto']],
    ['?category=racoes-ofertas', ['esquina-azul', 'tigela-da-vila']],
    ['?species=cat', ['rabo-de-nuvem', 'dona-cumbuca', 'esquina-azul', 'biscoito-torto', 'tigela-da-vila']],
    ['?species=both', ['rabo-de-nuvem', 'biscoito-torto']],
    ['?availability=made_to_order', ['rabo-de-nuvem', 'dona-cumbuca', 'biscoito-torto']],
    ['?dietary=hipoalergenico', ['dona-cumbuca', 'biscoito-torto', 'tigela-da-vila']],
    ['?offers_only=true', ['dona-cumbuca', 'esquina-azul', 'biscoito-torto', 'tigela-da-vila']],
    ['?offers_only=true&species=cat', ['dona-cumbuca', 'esquina-azul']],
    ['?city=campinas&category=racoes-ofertas&species=dog&dietary=hipoalergenico&offers_only=true', ['tigela-da-vila']],
  ])('filtra %s', async (query, expected) => {
    expect(await slugs(query)).toEqual(expected)
  })

  it('exige que o mesmo produto atenda a todos os filtros', async () => {
    // A Rabo de Nuvem tem produto pronto e tem produto para gato, mas não um pronto para gato.
    expect(await slugs('?species=cat')).toContain('rabo-de-nuvem')
    expect(await slugs('?availability=ready')).toContain('rabo-de-nuvem')
    expect(await slugs('?species=cat&availability=ready')).not.toContain('rabo-de-nuvem')
  })

  it('busca por nome da loja, por produto e sem acento', async () => {
    expect(await slugs('?q=cumbuca')).toEqual(['dona-cumbuca'])
    expect(await slugs('?q=cupcake')).toEqual(['rabo-de-nuvem'])
    expect(await slugs('?q=RACAO')).toEqual(['esquina-azul', 'tigela-da-vila'])
    expect(await slugs('?q=cupcake&species=cat')).toEqual([])
  })

  it('acha pelo nome uma loja sem produto', async () => {
    await env.DB.prepare(
      `INSERT INTO stores (id, slug, name, kind, city, city_key, neighborhood, neighborhood_key, whatsapp, status, search_text)
       VALUES ('vazia', 'vazia', 'Prateleira Vazia', 'pet_shop', 'Santos', 'santos', 'Gonzaga', 'gonzaga', '5513900000000', 'approved', 'prateleira vazia')`,
    ).run()
    expect(await slugs('?q=prateleira')).toEqual(['vazia'])
    expect((await get('/api/stores/vazia', storeResponseSchema)).data).toMatchObject({
      catalog: [],
      offers_summary: { count: 0, max_discount_percent: null },
    })
    await env.DB.prepare("DELETE FROM stores WHERE id = 'vazia'").run()
  })

  it('não encontra lojas ocultas nem pelo nome', async () => {
    expect(await slugs('?q=analise')).toEqual([])
    expect(await slugs('?q=pausa')).toEqual([])
  })

  it('ordena por nome e por taxa, com só retirada no fim', async () => {
    expect(await slugs('?sort=name')).toEqual([
      'rabo-de-nuvem',
      'dona-cumbuca',
      'esquina-azul',
      'biscoito-torto',
      'tigela-da-vila',
    ])
    expect(await slugs('?sort=delivery_fee')).toEqual([
      'esquina-azul',
      'biscoito-torto',
      'rabo-de-nuvem',
      'dona-cumbuca',
      'tigela-da-vila',
    ])
  })

  it('pagina sem repetir', async () => {
    const pages = await Promise.all([1, 2, 3, 4].map((page) => slugs(`?limit=2&page=${page}`)))
    expect(pages.map((page) => page.length)).toEqual([2, 2, 1, 0])
    expect(new Set(pages.flat()).size).toBe(5)
    const { meta } = await get('/api/stores?limit=2&page=4', storesResponseSchema)
    expect(meta).toEqual({ page: 4, limit: 2, total: 5, total_pages: 3 })
  })

  it.each(['?page=0', '?limit=51', '?species=bird', '?sort=id', '?offers_only=sim', '?q=', '?cidade=x'])(
    'recusa %s',
    async (query) => {
      const { error } = await get(`/api/stores${query}`, errorResponseSchema, 400)
      expect(error.code).toBe('validation_error')
      expect(error.details?.[0]?.field).toBe(/\?(\w+)/.exec(query)?.[1])
    },
  )
})

describe('GET /api/stores/:slug', () => {
  it('traz a loja, o catálogo por categoria e o resumo de ofertas', async () => {
    const { data } = await get('/api/stores/esquina-azul', storeResponseSchema)
    expect(data).toMatchObject({ name: 'Pet Shop Esquina Azul', whatsapp: '5511900000004' })
    expect(data.catalog.map((entry) => [entry.category.slug, entry.products.length])).toEqual([
      ['petiscos-naturais', 1],
      ['racoes-ofertas', 3],
    ])
    expect(data.offers_summary).toEqual({ count: 3, max_discount_percent: 26 })
  })

  it('não mostra produto inativo', async () => {
    const { data } = await get('/api/stores/tigela-da-vila', storeResponseSchema)
    const products = data.catalog.flatMap((entry) => entry.products.map((product) => product.slug))
    expect(products).toEqual(['racao-hipoalergenica-2kg', 'racao-gato-granel'])
    expect(data.offers_summary.count).toBe(1)
  })

  it.each(['nao-existe', 'forno-em-analise', 'balcao-em-pausa'])('responde 404 para %s', async (slug) => {
    const { error } = await get(`/api/stores/${slug}`, errorResponseSchema, 404)
    expect(error).toEqual({ code: 'not_found', message: 'Loja não encontrada.' })
  })

  it('recusa slug malformado', async () => {
    await get("/api/stores/x'%20OR%201=1", errorResponseSchema, 400)
  })
})
