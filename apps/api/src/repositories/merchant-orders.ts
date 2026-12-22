import type { ListMerchantOrdersQuery, MerchantOrder, OrderStatus } from '@patisco/shared'
import { joinConditions, type Condition } from './filters'

type OrderRow = Omit<MerchantOrder, 'items'>
type Item = MerchantOrder['items'][number]
type ItemRow = Omit<Item, 'options'> & { id: string; order_id: string }
type OptionRow = Item['options'][number] & { order_item_id: string }

const ORDER_COLUMNS = `
  id, public_code, status, customer_name, customer_phone, fulfillment_type, delivery_address,
  delivery_neighborhood, delivery_complement, payment_method, scheduled_for, notes, subtotal_cents,
  delivery_fee_cents, total_cents, created_at`

const toItem = (row: ItemRow, options: OptionRow[]): Item => ({
  product_id: row.product_id,
  product_name: row.product_name,
  quantity: row.quantity,
  unit_base_price_cents: row.unit_base_price_cents,
  options_total_cents: row.options_total_cents,
  unit_total_cents: row.unit_total_cents,
  line_total_cents: row.line_total_cents,
  options: options
    .filter((option) => option.order_item_id === row.id)
    .map((option) => ({
      group_id: option.group_id,
      option_id: option.option_id,
      group_name: option.group_name,
      option_name: option.option_name,
      price_delta_cents: option.price_delta_cents,
    })),
  pet_name: row.pet_name,
  pet_age: row.pet_age,
  notes: row.notes,
})

async function withItems(db: D1Database, orders: OrderRow[]): Promise<MerchantOrder[]> {
  if (orders.length === 0) return []
  const ids = JSON.stringify(orders.map((order) => order.id))
  const [itemRows, optionRows] = await db.batch([
    db
      .prepare(
        `SELECT id, order_id, product_id, product_name_snapshot AS product_name, quantity, unit_base_price_cents,
           options_total_cents, unit_total_cents, line_total_cents, pet_name, pet_age, item_notes AS notes
         FROM order_items WHERE order_id IN (SELECT value FROM json_each(?))
         ORDER BY sort_order, id`,
      )
      .bind(ids),
    db
      .prepare(
        `SELECT o.order_item_id, o.option_group_id AS group_id, o.option_id, o.group_name_snapshot AS group_name,
           o.option_name_snapshot AS option_name, o.price_delta_cents
         FROM order_item_options o JOIN order_items i ON i.id = o.order_item_id
         WHERE i.order_id IN (SELECT value FROM json_each(?))
         ORDER BY o.rowid`,
      )
      .bind(ids),
  ])
  const options = (optionRows?.results ?? []) as OptionRow[]
  const items = (itemRows?.results ?? []) as ItemRow[]
  return orders.map((order) => ({
    ...order,
    items: items.filter((item) => item.order_id === order.id).map((item) => toItem(item, options)),
  }))
}

export async function listMerchantOrders(db: D1Database, storeId: string, query: ListMerchantOrdersQuery) {
  const conditions: Condition[] = [{ sql: 'store_id = ?', params: [storeId] }]
  if (query.status) conditions.push({ sql: 'status = ?', params: [query.status] })
  const where = joinConditions(conditions)
  const [count, rows] = await db.batch([
    db.prepare(`SELECT COUNT(*) AS total FROM orders WHERE ${where.sql}`).bind(...where.params),
    db
      .prepare(
        `SELECT ${ORDER_COLUMNS} FROM orders WHERE ${where.sql}
         ORDER BY created_at DESC, id LIMIT ? OFFSET ?`,
      )
      .bind(...where.params, query.limit, (query.page - 1) * query.limit),
  ])
  return {
    total: (count?.results as { total: number }[] | undefined)?.[0]?.total ?? 0,
    items: await withItems(db, (rows?.results ?? []) as OrderRow[]),
  }
}

export async function findMerchantOrder(db: D1Database, storeId: string, id: string): Promise<MerchantOrder | null> {
  const row = await db
    .prepare(`SELECT ${ORDER_COLUMNS} FROM orders WHERE id = ? AND store_id = ?`)
    .bind(id, storeId)
    .first<OrderRow>()
  return row ? ((await withItems(db, [row]))[0] ?? null) : null
}

/** Só muda se o status ainda for o que foi lido. Falso quando outra pessoa mudou antes. */
export async function updateOrderStatus(
  db: D1Database,
  storeId: string,
  id: string,
  from: OrderStatus,
  to: OrderStatus,
): Promise<boolean> {
  const { meta } = await db
    .prepare('UPDATE orders SET status = ? WHERE id = ? AND store_id = ? AND status = ?')
    .bind(to, id, storeId, from)
    .run()
  return meta.changes > 0
}
