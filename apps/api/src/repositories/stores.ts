import type {
  Category,
  CategorySlug,
  ListStoresQuery,
  StoreDetail,
  StoreKind,
  StoreSort,
  StoreSummary,
} from '@patisco/shared'
import {
  joinConditions,
  productConditions,
  searchConditions,
  storeConditions,
  type Condition,
} from './filters'
import { CATALOG_PRODUCT_COLUMNS, toCatalogProduct, type CatalogProductRow } from './products'

export interface StoreRow {
  id: string
  slug: string
  name: string
  kind: StoreKind
  short_description: string
  city: string
  neighborhood: string
  delivery_enabled: number
  pickup_enabled: number
  delivery_fee_cents: number | null
  min_order_cents: number
  order_lead_time_hours: number | null
  is_open: number
  is_featured: number
  logo_url: string | null
  cover_url: string | null
}

export const STORE_COLUMNS = `
  s.id, s.slug, s.name, s.kind, s.short_description, s.city, s.neighborhood, s.delivery_enabled,
  s.pickup_enabled, s.delivery_fee_cents, s.min_order_cents, s.order_lead_time_hours, s.is_open,
  s.is_featured, s.logo_url, s.cover_url`

const ORDER_BY: Record<StoreSort, string> = {
  featured: 's.is_featured DESC, s.is_open DESC, s.search_text, s.id',
  name: 's.search_text, s.id',
  // Quem só tem retirada não tem taxa para comparar e fica no fim.
  delivery_fee: 's.delivery_enabled DESC, s.delivery_fee_cents, s.search_text, s.id',
}

export function toStoreSummary(row: StoreRow): StoreSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    kind: row.kind,
    short_description: row.short_description,
    city: row.city,
    neighborhood: row.neighborhood,
    delivery_enabled: row.delivery_enabled === 1,
    pickup_enabled: row.pickup_enabled === 1,
    delivery_fee_cents: row.delivery_fee_cents,
    min_order_cents: row.min_order_cents,
    order_lead_time_hours: row.order_lead_time_hours,
    is_open: row.is_open === 1,
    is_featured: row.is_featured === 1,
    logo_url: row.logo_url,
    cover_url: row.cover_url,
  }
}

/** A loja entra quando um mesmo produto ativo atende a todos os filtros de produto e à busca. */
function matchingProduct(query: ListStoresQuery): Condition[] {
  const filters = productConditions(query)
  const search = searchConditions(query.q)
  if (filters.length === 0 && search.length === 0) return []

  const product = joinConditions([{ sql: 'p.is_active = 1', params: [] }, ...filters, ...search])
  const exists: Condition = {
    sql: `EXISTS (
      SELECT 1 FROM products p JOIN categories c ON c.id = p.category_id
      WHERE p.store_id = s.id AND ${product.sql})`,
    params: product.params,
  }
  if (filters.length > 0) return [exists]

  // Só busca por texto: a loja também pode ser achada pelo próprio nome, mesmo sem produto.
  const store = joinConditions(
    (query.q ?? []).map((term) => ({ sql: 'instr(s.search_text, ?) > 0', params: [term] })),
  )
  return [{ sql: `(${store.sql}) OR ${exists.sql}`, params: [...store.params, ...exists.params] }]
}

export async function listStores(db: D1Database, query: ListStoresQuery) {
  const where = joinConditions([...storeConditions(query), ...matchingProduct(query)])
  const [count, rows] = await db.batch([
    db.prepare(`SELECT COUNT(*) AS total FROM stores s WHERE ${where.sql}`).bind(...where.params),
    db
      .prepare(
        `SELECT ${STORE_COLUMNS} FROM stores s WHERE ${where.sql}
         ORDER BY ${ORDER_BY[query.sort]} LIMIT ? OFFSET ?`,
      )
      .bind(...where.params, query.limit, (query.page - 1) * query.limit),
  ])
  return {
    total: (count?.results as { total: number }[] | undefined)?.[0]?.total ?? 0,
    items: ((rows?.results ?? []) as StoreRow[]).map(toStoreSummary),
  }
}

type StoreDetailRow = StoreRow & Pick<StoreDetail, 'whatsapp' | 'order_policy'>

type StoreProductRow = CatalogProductRow & {
  category_id: string
  category_slug: CategorySlug
  category_name: string
  category_sort_order: number
}

function groupByCategory(rows: StoreProductRow[]): StoreDetail['catalog'] {
  const catalog = new Map<string, StoreDetail['catalog'][number]>()
  for (const row of rows) {
    let entry = catalog.get(row.category_id)
    if (!entry) {
      const category: Category = {
        id: row.category_id,
        slug: row.category_slug,
        name: row.category_name,
        sort_order: row.category_sort_order,
      }
      entry = { category, products: [] }
      catalog.set(row.category_id, entry)
    }
    entry.products.push(toCatalogProduct(row))
  }
  return [...catalog.values()]
}

export async function findStore(db: D1Database, slug: string): Promise<StoreDetail | null> {
  const [stores, products] = await db.batch([
    db
      .prepare(
        `SELECT ${STORE_COLUMNS}, s.whatsapp, s.order_policy
         FROM stores s WHERE s.slug = ? AND s.status = 'approved'`,
      )
      .bind(slug),
    db
      .prepare(
        `SELECT ${CATALOG_PRODUCT_COLUMNS}, c.id AS category_id, c.slug AS category_slug,
           c.name AS category_name, c.sort_order AS category_sort_order
         FROM products p
         JOIN stores s ON s.id = p.store_id
         JOIN categories c ON c.id = p.category_id
         WHERE s.slug = ? AND s.status = 'approved' AND p.is_active = 1
         ORDER BY c.sort_order, c.id, p.search_text, p.id`,
      )
      .bind(slug),
  ])
  const store = (stores?.results as StoreDetailRow[] | undefined)?.[0]
  if (!store) return null

  const catalog = groupByCategory((products?.results ?? []) as StoreProductRow[])
  const discounts = catalog
    .flatMap((entry) => entry.products)
    .flatMap((product) => (product.discount_percent === null ? [] : [product.discount_percent]))
  return {
    ...toStoreSummary(store),
    whatsapp: store.whatsapp,
    order_policy: store.order_policy,
    catalog,
    offers_summary: {
      count: discounts.length,
      max_discount_percent: discounts.length > 0 ? Math.max(...discounts) : null,
    },
  }
}
