import {
  productSearchText,
  slugify,
  type CategorySlug,
  type ListMerchantProductsQuery,
  type MerchantOptionGroup,
  type MerchantProduct,
  type MerchantProductDetail,
  type ParsedOptionGroup,
  type ProductSettings,
} from '@patisco/shared'
import { toHex } from '../lib/encoding'
import { joinConditions, type Condition } from './filters'
import {
  CATALOG_PRODUCT_COLUMNS,
  OPTION_COLUMNS,
  toCatalogProduct,
  toOptionGroups,
  type CatalogProductRow,
  type OptionRow,
} from './products'

type MerchantProductRow = CatalogProductRow & {
  category_slug: CategorySlug
  category_name: string
  is_active: number
  created_at: string
  updated_at: string
}

const COLUMNS = `${CATALOG_PRODUCT_COLUMNS},
  c.slug AS category_slug, c.name AS category_name, p.is_active, p.created_at, p.updated_at`

const FROM = 'FROM products p JOIN categories c ON c.id = p.category_id'

const toMerchantProduct = (row: MerchantProductRow): MerchantProduct => ({
  ...toCatalogProduct(row),
  category: { slug: row.category_slug, name: row.category_name },
  is_active: row.is_active === 1,
  created_at: row.created_at,
  updated_at: row.updated_at,
})

export async function listMerchantProducts(db: D1Database, storeId: string, query: ListMerchantProductsQuery) {
  const conditions: Condition[] = [{ sql: 'p.store_id = ?', params: [storeId] }]
  if (query.is_active !== undefined) {
    conditions.push({ sql: 'p.is_active = ?', params: [Number(query.is_active)] })
  }
  if (query.category) conditions.push({ sql: 'c.slug = ?', params: [query.category] })
  const where = joinConditions(conditions)
  const [count, rows] = await db.batch([
    db.prepare(`SELECT COUNT(*) AS total ${FROM} WHERE ${where.sql}`).bind(...where.params),
    db
      .prepare(
        `SELECT ${COLUMNS} ${FROM} WHERE ${where.sql}
         ORDER BY c.sort_order, p.search_text, p.id LIMIT ? OFFSET ?`,
      )
      .bind(...where.params, query.limit, (query.page - 1) * query.limit),
  ])
  return {
    total: (count?.results as { total: number }[] | undefined)?.[0]?.total ?? 0,
    items: ((rows?.results ?? []) as MerchantProductRow[]).map(toMerchantProduct),
  }
}

export async function findMerchantProduct(
  db: D1Database,
  storeId: string,
  id: string,
): Promise<MerchantProductDetail | null> {
  const [products, options] = await db.batch([
    db.prepare(`SELECT ${COLUMNS} ${FROM} WHERE p.id = ? AND p.store_id = ?`).bind(id, storeId),
    db
      .prepare(
        `SELECT ${OPTION_COLUMNS}, o.is_active AS option_is_active
         FROM product_option_groups g
         JOIN products p ON p.id = g.product_id
         LEFT JOIN product_options o ON o.group_id = g.id
         WHERE g.product_id = ? AND p.store_id = ?
         ORDER BY g.sort_order, g.id, o.sort_order, o.id`,
      )
      .bind(id, storeId),
  ])
  const product = (products?.results as MerchantProductRow[] | undefined)?.[0]
  if (!product) return null

  const rows = (options?.results ?? []) as (OptionRow & { option_is_active: number | null })[]
  const active = new Set(rows.filter((row) => row.option_is_active === 1).map((row) => row.option_id))
  const option_groups: MerchantOptionGroup[] = toOptionGroups(rows).map((group) => ({
    ...group,
    options: group.options.map((option) => ({ ...option, is_active: active.has(option.id) })),
  }))
  return { ...toMerchantProduct(product), option_groups }
}

/** Troca a lista inteira. JSON em um parâmetro só: muitas opções não viram muitas consultas. */
function replaceTags(db: D1Database, productId: string, tags: string[]) {
  return [
    db.prepare('DELETE FROM product_dietary_tags WHERE product_id = ?').bind(productId),
    db
      .prepare('INSERT INTO product_dietary_tags (product_id, tag) SELECT ?, value FROM json_each(?)')
      .bind(productId, JSON.stringify(tags)),
  ]
}

function replaceGroups(db: D1Database, productId: string, input: ParsedOptionGroup[]) {
  const groups = input.map((group, index) => ({
    ...group,
    id: group.id ?? crypto.randomUUID(),
    required: Number(group.min_select > 0),
    sort_order: index + 1,
  }))
  const options = groups.flatMap((group) =>
    group.options.map((option, index) => ({
      ...option,
      id: option.id ?? crypto.randomUUID(),
      group_id: group.id,
      is_active: Number(option.is_active),
      sort_order: index + 1,
    })),
  )
  return [
    db.prepare('DELETE FROM product_option_groups WHERE product_id = ?').bind(productId),
    db
      .prepare(
        `INSERT INTO product_option_groups (id, product_id, name, min_select, max_select, required, sort_order)
         SELECT value ->> 'id', ?, value ->> 'name', value ->> 'min_select', value ->> 'max_select',
           value ->> 'required', value ->> 'sort_order'
         FROM json_each(?)`,
      )
      .bind(productId, JSON.stringify(groups)),
    db
      .prepare(
        `INSERT INTO product_options (id, group_id, name, price_delta_cents, is_active, sort_order)
         SELECT value ->> 'id', value ->> 'group_id', value ->> 'name', value ->> 'price_delta_cents',
           value ->> 'is_active', value ->> 'sort_order'
         FROM json_each(?)`,
      )
      .bind(JSON.stringify(options)),
  ]
}

/** Colunas editáveis, na mesma ordem no INSERT e no UPDATE. */
const productValues = (product: Omit<ProductSettings, 'option_groups'>) => [
  product.category,
  product.name,
  product.description,
  product.price_cents,
  product.original_price_cents,
  product.species,
  product.availability_type,
  product.lead_time_hours,
  Number(product.is_customizable),
  Number(product.is_active),
  product.image_url,
  productSearchText(product),
]

const MAX_SLUG_ATTEMPTS = 3

const isSlugCollision = (error: unknown) =>
  error instanceof Error && error.message.includes('UNIQUE constraint failed: products.store_id, products.slug')

export async function insertProduct(db: D1Database, storeId: string, product: ProductSettings): Promise<string> {
  const id = crypto.randomUUID()
  const baseSlug = slugify(product.name) || 'produto'
  for (let attempt = 1; ; attempt += 1) {
    const slug = attempt === 1 ? baseSlug : `${baseSlug}-${toHex(crypto.getRandomValues(new Uint8Array(3)))}`
    try {
      await db.batch([
        db
          .prepare(
            `INSERT INTO products
               (id, store_id, slug, category_id, name, description, price_cents, original_price_cents, species,
                availability_type, lead_time_hours, is_customizable, is_active, image_url, search_text)
             VALUES (?, ?, ?, (SELECT id FROM categories WHERE slug = ?), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(id, storeId, slug, ...productValues(product)),
        ...replaceTags(db, id, product.dietary_tags),
        ...replaceGroups(db, id, product.option_groups),
      ])
      return id
    } catch (error) {
      if (!isSlugCollision(error) || attempt >= MAX_SLUG_ATTEMPTS) throw error
    }
  }
}

/** Quem chama já conferiu que o produto é da loja; o `store_id` no WHERE é a segunda trava. */
export async function updateProduct(
  db: D1Database,
  storeId: string,
  id: string,
  product: Omit<ProductSettings, 'option_groups'>,
  optionGroups: ParsedOptionGroup[] | undefined,
): Promise<void> {
  await db.batch([
    db
      .prepare(
        `UPDATE products SET
           category_id = (SELECT id FROM categories WHERE slug = ?), name = ?, description = ?, price_cents = ?,
           original_price_cents = ?, species = ?, availability_type = ?, lead_time_hours = ?, is_customizable = ?,
           is_active = ?, image_url = ?, search_text = ?, updated_at = ?
         WHERE id = ? AND store_id = ?`,
      )
      .bind(...productValues(product), new Date().toISOString(), id, storeId),
    ...replaceTags(db, id, product.dietary_tags),
    ...(optionGroups ? replaceGroups(db, id, optionGroups) : []),
  ])
}

/** A chave estrangeira do pedido é quem decide: consultar antes abriria corrida com um pedido novo. */
export async function deleteProduct(
  db: D1Database,
  storeId: string,
  id: string,
): Promise<'deleted' | 'not_found' | 'in_use'> {
  try {
    const { meta } = await db.prepare('DELETE FROM products WHERE id = ? AND store_id = ?').bind(id, storeId).run()
    return meta.changes > 0 ? 'deleted' : 'not_found'
  } catch (error) {
    if (error instanceof Error && error.message.includes('FOREIGN KEY constraint failed')) return 'in_use'
    throw error
  }
}
