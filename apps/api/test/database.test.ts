import { categorySlugs, isReservedStoreSlug, normalizeSearchText, productSearchText, storeSearchText } from '@patisco/shared'
import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { applySeed } from './helpers'

const tables = ['stores', 'products', 'product_dietary_tags', 'product_option_groups', 'product_options', 'merchant_users']

const countRows = () =>
  Promise.all(tables.map((table) => env.DB.prepare(`SELECT COUNT(*) AS total FROM ${table}`).first('total')))

const update = (sql: string) => env.DB.prepare(sql).run()

describe('migration', () => {
  it('cria as categorias do contrato', async () => {
    const { results } = await env.DB.prepare('SELECT slug FROM categories ORDER BY sort_order').all()
    expect(results.map((row) => row.slug)).toEqual([...categorySlugs])
  })

  it.each([
    ['preço quebrado', "UPDATE products SET price_cents = 10.5 WHERE id = 'seed-cupcake-banana'"],
    ['preço negativo', "UPDATE products SET price_cents = -1 WHERE id = 'seed-cupcake-banana'"],
    ['oferta mais cara', "UPDATE products SET original_price_cents = 100 WHERE id = 'seed-cupcake-banana'"],
    ['espécie desconhecida', "UPDATE products SET species = 'bird' WHERE id = 'seed-cupcake-banana'"],
    ['encomenda sem prazo', "UPDATE products SET lead_time_hours = NULL WHERE id = 'seed-caixa-docinhos'"],
    ['status desconhecido', "UPDATE stores SET status = 'open' WHERE slug = 'esquina-azul'"],
    ['entrega sem taxa', "UPDATE stores SET delivery_fee_cents = NULL WHERE slug = 'esquina-azul'"],
    ['máximo menor que mínimo', 'UPDATE product_option_groups SET min_select = 3, max_select = 2 WHERE required = 1'],
    ['obrigatório com mínimo 0', 'UPDATE product_option_groups SET min_select = 0 WHERE required = 1'],
    ['loja inexistente', "UPDATE products SET store_id = 'nenhuma' WHERE id = 'seed-cupcake-banana'"],
    ['e-mail com maiúscula', "UPDATE merchant_users SET email = 'A@b.example' WHERE id = 'seed-lojista-nuvem'"],
    ['lojista sem loja', "UPDATE merchant_users SET store_id = 'nenhuma' WHERE id = 'seed-lojista-nuvem'"],
    ['selo desconhecido', "INSERT INTO product_dietary_tags VALUES ('seed-cupcake-banana', 'vegano')"],
  ])('recusa %s', async (_name, sql) => {
    await expect(update(sql)).rejects.toThrow(/constraint|cannot store/i)
  })
})

describe('seed', () => {
  it('pode ser aplicado de novo sem duplicar', async () => {
    const before = await countRows()
    await applySeed()
    expect(await countRows()).toEqual(before)
    expect(before.every((total) => Number(total) > 0)).toBe(true)
  })

  it('nenhuma loja usa um endereço reservado do app', async () => {
    const { results } = await env.DB.prepare('SELECT slug FROM stores').all<{ slug: string }>()
    expect(results.map((row) => row.slug).filter(isReservedStoreSlug)).toEqual([])
  })

  it('mantém os textos normalizados coerentes', async () => {
    const stores = await env.DB.prepare('SELECT * FROM stores').all<Record<string, string>>()
    for (const row of stores.results) {
      expect(row.search_text).toBe(storeSearchText(row as Parameters<typeof storeSearchText>[0]))
      expect(row.city_key).toBe(normalizeSearchText(String(row.city)))
      expect(row.neighborhood_key).toBe(normalizeSearchText(String(row.neighborhood)))
    }
    const products = await env.DB.prepare('SELECT * FROM products').all<Record<string, string>>()
    for (const row of products.results) {
      expect(row.search_text).toBe(productSearchText(row as Parameters<typeof productSearchText>[0]))
    }
  })
})
