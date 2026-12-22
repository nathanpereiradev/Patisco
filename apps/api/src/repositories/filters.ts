import type { ListProductsQuery, ListStoresQuery } from '@patisco/shared'

/**
 * Trecho de SQL com os valores que ele espera. O `sql` só recebe texto constante
 * deste código; todo valor vindo da requisição vai em `params`, para o `bind()`.
 */
export interface Condition {
  sql: string
  params: (string | number)[]
}

type Filters = ListProductsQuery | ListStoresQuery

export function joinConditions(conditions: Condition[]): Condition {
  return {
    sql: conditions.map((condition) => `(${condition.sql})`).join(' AND '),
    params: conditions.flatMap((condition) => condition.params),
  }
}

export function storeConditions({ city, neighborhood }: Filters): Condition[] {
  const conditions: Condition[] = [{ sql: "s.status = 'approved'", params: [] }]
  if (city) conditions.push({ sql: 's.city_key = ?', params: [city] })
  if (neighborhood) conditions.push({ sql: 's.neighborhood_key = ?', params: [neighborhood] })
  return conditions
}

/** Filtros que um produto precisa atender, sem a busca por texto. */
export function productConditions(filters: Filters): Condition[] {
  const conditions: Condition[] = []
  if (filters.category) conditions.push({ sql: 'c.slug = ?', params: [filters.category] })
  if (filters.species) {
    // Quem busca para cão ou gato também quer o que serve para os dois.
    conditions.push({ sql: "p.species IN (?, 'both')", params: [filters.species] })
  }
  if (filters.availability) conditions.push({ sql: 'p.availability_type = ?', params: [filters.availability] })
  if (filters.offers_only) conditions.push({ sql: 'p.original_price_cents IS NOT NULL', params: [] })
  for (const tag of filters.dietary) {
    conditions.push({
      sql: 'EXISTS (SELECT 1 FROM product_dietary_tags t WHERE t.product_id = p.id AND t.tag = ?)',
      params: [tag],
    })
  }
  return conditions
}

/**
 * Cada termo precisa aparecer no produto ou na loja. Usa `instr` porque o D1
 * limita o padrão do LIKE a 50 bytes e porque assim `%` e `_` são texto comum.
 */
export function searchConditions(terms: string[] = []): Condition[] {
  return terms.map((term) => ({
    sql: 'instr(p.search_text, ?) > 0 OR instr(s.search_text, ?) > 0',
    params: [term, term],
  }))
}
