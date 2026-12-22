import {
  discountPercent,
  type AvailabilityType,
  type CatalogProduct,
  type CategorySlug,
  type DietaryTag,
  type ListProductsQuery,
  type ProductDetail,
  type ProductOptionGroup,
  type ProductSort,
  type ProductSummary,
  type Species,
  type StoreKind,
} from '@patisco/shared'
import { joinConditions, productConditions, searchConditions, storeConditions } from './filters'

export interface CatalogProductRow {
  id: string
  slug: string
  name: string
  description: string
  price_cents: number
  original_price_cents: number | null
  species: Species
  availability_type: AvailabilityType
  lead_time_hours: number | null
  is_customizable: number
  image_url: string | null
  tags: string | null
}

interface ProductRow extends CatalogProductRow {
  category_slug: CategorySlug
  category_name: string
  store_slug: string
  store_name: string
  store_kind: StoreKind
  store_city: string
  store_neighborhood: string
  store_is_open: number
  store_delivery_enabled: number
  store_pickup_enabled: number
  store_delivery_fee_cents: number | null
}

export const CATALOG_PRODUCT_COLUMNS = `
  p.id, p.slug, p.name, p.description, p.price_cents, p.original_price_cents, p.species,
  p.availability_type, p.lead_time_hours, p.is_customizable, p.image_url,
  (SELECT group_concat(t.tag) FROM product_dietary_tags t WHERE t.product_id = p.id) AS tags`

const PRODUCT_COLUMNS = `${CATALOG_PRODUCT_COLUMNS},
  c.slug AS category_slug, c.name AS category_name,
  s.slug AS store_slug, s.name AS store_name, s.kind AS store_kind, s.city AS store_city,
  s.neighborhood AS store_neighborhood, s.is_open AS store_is_open,
  s.delivery_enabled AS store_delivery_enabled, s.pickup_enabled AS store_pickup_enabled,
  s.delivery_fee_cents AS store_delivery_fee_cents`

const PRODUCT_FROM = `
  FROM products p
  JOIN stores s ON s.id = p.store_id
  JOIN categories c ON c.id = p.category_id`

const ORDER_BY: Record<ProductSort, string> = {
  featured: 's.is_featured DESC, s.is_open DESC, p.search_text, p.id',
  name: 'p.search_text, p.id',
  price_asc: 'p.price_cents, p.id',
  price_desc: 'p.price_cents DESC, p.id',
  discount:
    'COALESCE((p.original_price_cents - p.price_cents) * 1.0 / p.original_price_cents, 0) DESC, p.price_cents, p.id',
}

export function toCatalogProduct(row: CatalogProductRow): CatalogProduct {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    price_cents: row.price_cents,
    original_price_cents: row.original_price_cents,
    discount_percent: discountPercent(row.price_cents, row.original_price_cents),
    species: row.species,
    availability_type: row.availability_type,
    lead_time_hours: row.lead_time_hours,
    is_customizable: row.is_customizable === 1,
    // O CHECK da tabela garante que só existem selos conhecidos.
    dietary_tags: row.tags ? (row.tags.split(',').sort() as DietaryTag[]) : [],
    image_url: row.image_url,
  }
}

function toProductSummary(row: ProductRow): ProductSummary {
  return {
    ...toCatalogProduct(row),
    category: { slug: row.category_slug, name: row.category_name },
    store: {
      slug: row.store_slug,
      name: row.store_name,
      kind: row.store_kind,
      city: row.store_city,
      neighborhood: row.store_neighborhood,
      is_open: row.store_is_open === 1,
      delivery_enabled: row.store_delivery_enabled === 1,
      pickup_enabled: row.store_pickup_enabled === 1,
      delivery_fee_cents: row.store_delivery_fee_cents,
    },
  }
}

export async function listProducts(db: D1Database, query: ListProductsQuery) {
  const where = joinConditions([
    ...storeConditions(query),
    { sql: 'p.is_active = 1', params: [] },
    ...productConditions(query),
    ...searchConditions(query.q),
  ])
  const [count, rows] = await db.batch([
    db.prepare(`SELECT COUNT(*) AS total ${PRODUCT_FROM} WHERE ${where.sql}`).bind(...where.params),
    db
      .prepare(
        `SELECT ${PRODUCT_COLUMNS} ${PRODUCT_FROM} WHERE ${where.sql}
         ORDER BY ${ORDER_BY[query.sort]} LIMIT ? OFFSET ?`,
      )
      .bind(...where.params, query.limit, (query.page - 1) * query.limit),
  ])
  return {
    total: (count?.results as { total: number }[] | undefined)?.[0]?.total ?? 0,
    items: ((rows?.results ?? []) as ProductRow[]).map(toProductSummary),
  }
}

export interface OptionRow {
  group_id: string
  group_name: string
  min_select: number
  max_select: number
  required: number
  group_sort_order: number
  option_id: string | null
  option_name: string
  price_delta_cents: number
  option_sort_order: number
}

export function toOptionGroups(rows: OptionRow[]): ProductOptionGroup[] {
  const groups = new Map<string, ProductOptionGroup>()
  for (const row of rows) {
    let group = groups.get(row.group_id)
    if (!group) {
      group = {
        id: row.group_id,
        name: row.group_name,
        min_select: row.min_select,
        max_select: row.max_select,
        required: row.required === 1,
        sort_order: row.group_sort_order,
        options: [],
      }
      groups.set(row.group_id, group)
    }
    if (row.option_id === null) continue
    group.options.push({
      id: row.option_id,
      name: row.option_name,
      price_delta_cents: row.price_delta_cents,
      sort_order: row.option_sort_order,
    })
  }
  return [...groups.values()]
}

export const OPTION_COLUMNS = `
  g.id AS group_id, g.name AS group_name, g.min_select, g.max_select, g.required,
  g.sort_order AS group_sort_order, o.id AS option_id, o.name AS option_name,
  o.price_delta_cents, o.sort_order AS option_sort_order`

/** Só opções ativas; o grupo sem nenhuma continua aparecendo. */
export const OPTION_FROM = `
  FROM product_option_groups g
  LEFT JOIN product_options o ON o.group_id = g.id AND o.is_active = 1`

export async function findProduct(db: D1Database, id: string): Promise<ProductDetail | null> {
  const [products, options] = await db.batch([
    db
      .prepare(
        `SELECT ${PRODUCT_COLUMNS} ${PRODUCT_FROM}
         WHERE p.id = ? AND p.is_active = 1 AND s.status = 'approved'`,
      )
      .bind(id),
    db
      .prepare(
        `SELECT ${OPTION_COLUMNS} ${OPTION_FROM}
         WHERE g.product_id = ?
         ORDER BY g.sort_order, g.id, o.sort_order, o.id`,
      )
      .bind(id),
  ])
  const product = (products?.results as ProductRow[] | undefined)?.[0]
  if (!product) return null
  return {
    ...toProductSummary(product),
    option_groups: toOptionGroups((options?.results ?? []) as OptionRow[]),
  }
}
