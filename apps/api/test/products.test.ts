import { errorResponseSchema, productResponseSchema, productsResponseSchema } from '@patisco/shared'
import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { get } from './helpers'

const list = async (query: string) => (await get(`/api/products${query}`, productsResponseSchema)).data
const slugs = async (query: string) => (await list(query)).map((product) => product.slug)

describe('GET /api/products', () => {
  it('lista só produtos ativos de lojas aprovadas', async () => {
    const body = await get('/api/products?limit=50', productsResponseSchema)
    expect(body.meta.total).toBe(18)
    const found = body.data.map((product) => product.slug)
    for (const hidden of ['racao-fora-de-linha', 'bolo-pendente', 'racao-pausada']) {
      expect(found).not.toContain(hidden)
    }
  })

  it('traz desconto, selos e dados da loja para o card', async () => {
    const [product] = await list('?q=chips')
    expect(product).toMatchObject({
      price_cents: 1600,
      original_price_cents: 2000,
      discount_percent: 20,
      category: { slug: 'petiscos-naturais' },
      store: { slug: 'biscoito-torto', delivery_fee_cents: 700, is_open: true },
    })
    expect(product?.dietary_tags).toHaveLength(7)
  })

  it('mostra as ofertas pelo maior desconto', async () => {
    const offers = await list('?offers_only=true&sort=discount')
    expect(offers.map((product) => [product.slug, product.discount_percent])).toEqual([
      ['petisco-dental', 26],
      ['chips-batata-doce', 20],
      ['pate-peru-gato', 18],
      ['racao-gato-castrado-10kg', 18],
      ['racao-hipoalergenica-2kg', 18],
      ['racao-cao-adulto-15kg', 15],
    ])
  })

  it.each([
    ['?category=racoes-ofertas&offers_only=true&species=cat', ['racao-gato-castrado-10kg']],
    ['?species=cat&availability=made_to_order&sort=price_asc', ['bolinho-salmao-gato', 'caixa-docinhos']],
    ['?species=both&sort=price_asc', ['cubos-frango-gato', 'caixa-docinhos']],
    ['?dietary=hipoalergenico,sem-graos&sort=price_asc', ['chips-batata-doce', 'marmita-cordeiro']],
    ['?dietary=hipoalergenico&dietary=sem-graos&sort=price_desc', ['marmita-cordeiro', 'chips-batata-doce']],
    ['?city=S%C3%A3o%20Paulo&neighborhood=pinheiros&offers_only=true', ['pate-peru-gato']],
    ['?q=ra%C3%A7%C3%A3o%20gato%20castrado', ['racao-gato-castrado-10kg']],
    ['?q=esquina%20filhote', ['racao-filhote-3kg']],
  ])('filtra %s', async (query, expected) => {
    expect(await slugs(query)).toEqual(expected)
  })

  it('ordena por preço nos dois sentidos', async () => {
    const prices = (await list('?sort=price_asc&limit=50')).map((product) => product.price_cents)
    expect(prices).toEqual([...prices].sort((a, b) => a - b))
    const reversed = (await list('?sort=price_desc&limit=50')).map((product) => product.price_cents)
    expect(reversed).toEqual(prices.reverse())
  })

  it('pagina sem repetir', async () => {
    const pages = await Promise.all([1, 2, 3].map((page) => slugs(`?limit=7&page=${page}`)))
    expect(pages.map((page) => page.length)).toEqual([7, 7, 4])
    expect(new Set(pages.flat()).size).toBe(18)
  })

  it('trata curinga e tentativa de injeção como texto comum', async () => {
    expect(await slugs('?q=%25')).toEqual([])
    expect(await slugs('?q=_')).toEqual([])
    expect(await slugs(`?q=${encodeURIComponent("'; DROP TABLE products; --")}`)).toEqual([])
    expect(await slugs(`?city=${encodeURIComponent("x' OR '1'='1")}`)).toEqual([])
    expect(await env.DB.prepare('SELECT COUNT(*) AS total FROM products').first('total')).toBe(21)
  })

  it('aceita todos os filtros juntos, no limite de termos e selos', async () => {
    const tags = 'hipoalergenico,sem-acucar,sem-conservantes,sem-corantes,sem-gluten,sem-graos,sem-lactose'
    expect(
      await slugs(
        `?q=c%20h%20i%20p%20s%20b%20a%20t&city=sao%20paulo&neighborhood=tatuape&category=petiscos-naturais&species=dog&availability=ready&dietary=${tags}&offers_only=true&sort=discount&page=1&limit=50`,
      ),
    ).toEqual(['chips-batata-doce'])
  })

  it.each(['?page=abc', '?limit=0', '?dietary=vegano', '?category=x', '?sort=discount;', '?preco=1'])(
    'recusa %s',
    async (query) => {
      const { error } = await get(`/api/products${query}`, errorResponseSchema, 400)
      expect(error.code).toBe('validation_error')
    },
  )
})

describe('GET /api/products/:id', () => {
  it('traz grupos e opções ordenados para o montador', async () => {
    const { data } = await get('/api/products/seed-bolo-aniversario-cenoura', productResponseSchema)
    expect(data.is_customizable).toBe(true)
    expect(
      data.option_groups.map((group) => [group.name, group.required, group.min_select, group.max_select]),
    ).toEqual([
      ['Tamanho', true, 1, 1],
      ['Sabor da massa', true, 1, 1],
      ['Cobertura', true, 1, 1],
      ['Adicionais', false, 0, 3],
    ])
    expect(data.option_groups[0]?.options.map((option) => option.price_delta_cents)).toEqual([0, 3500, 7000])
  })

  it('esconde opção inativa', async () => {
    const id = 'seed-bolo-aniversario-cenoura-tamanho-g'
    await env.DB.prepare('UPDATE product_options SET is_active = 0 WHERE id = ?').bind(id).run()
    const { data } = await get('/api/products/seed-bolo-aniversario-cenoura', productResponseSchema)
    expect(data.option_groups[0]?.options).toHaveLength(2)
    await env.DB.prepare('UPDATE product_options SET is_active = 1 WHERE id = ?').bind(id).run()
  })

  it('devolve lista vazia para produto sem personalização', async () => {
    const { data } = await get('/api/products/seed-cupcake-banana', productResponseSchema)
    expect(data.option_groups).toEqual([])
  })

  it.each(['nao-existe', 'seed-racao-fora-de-linha', 'seed-bolo-pendente', 'seed-racao-pausada'])(
    'responde 404 para %s',
    async (id) => {
      const { error } = await get(`/api/products/${id}`, errorResponseSchema, 404)
      expect(error.code).toBe('not_found')
    },
  )

  it('recusa id malformado', async () => {
    await get('/api/products/a%20b', errorResponseSchema, 400)
  })
})
