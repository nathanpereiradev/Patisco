import type { AvailabilityType, OrderConfirmation, ParsedOrderInput, PriceableProduct } from '@patisco/shared'
import { OPTION_COLUMNS, OPTION_FROM, toOptionGroups, type OptionRow } from './products'

interface StoreRow {
  id: string
  slug: string
  name: string
  whatsapp: string
  delivery_enabled: number
  pickup_enabled: number
  delivery_fee_cents: number | null
  min_order_cents: number
  is_open: number
}

interface ProductRow {
  id: string
  name: string
  price_cents: number
  availability_type: AvailabilityType
  lead_time_hours: number | null
}

export type OrderableProduct = PriceableProduct & Pick<ProductRow, 'lead_time_hours'>

/** Loja aprovada e, entre os produtos pedidos, só os ativos dela, com as opções ativas. */
export async function findOrderCatalog(db: D1Database, storeId: string, productIds: string[]) {
  // Um parâmetro só para a lista inteira: o D1 limita a quantidade de parâmetros por consulta.
  const ids = JSON.stringify([...new Set(productIds)])
  const [stores, products, options] = await db.batch([
    db
      .prepare(
        `SELECT id, slug, name, whatsapp, delivery_enabled, pickup_enabled, delivery_fee_cents,
           min_order_cents, is_open
         FROM stores WHERE id = ? AND status = 'approved'`,
      )
      .bind(storeId),
    db
      .prepare(
        `SELECT id, name, price_cents, availability_type, lead_time_hours FROM products
         WHERE store_id = ? AND is_active = 1 AND id IN (SELECT value FROM json_each(?))`,
      )
      .bind(storeId, ids),
    db
      .prepare(
        `SELECT g.product_id, ${OPTION_COLUMNS} ${OPTION_FROM}
         WHERE g.product_id IN (SELECT value FROM json_each(?))
         ORDER BY g.sort_order, g.id, o.sort_order, o.id`,
      )
      .bind(ids),
  ])
  const store = (stores?.results as StoreRow[] | undefined)?.[0]
  if (!store) return null

  const optionRows = (options?.results ?? []) as (OptionRow & { product_id: string })[]
  return {
    store: {
      ...store,
      delivery_enabled: store.delivery_enabled === 1,
      pickup_enabled: store.pickup_enabled === 1,
      is_open: store.is_open === 1,
    },
    products: new Map(
      ((products?.results ?? []) as ProductRow[]).map((row): [string, OrderableProduct] => [
        row.id,
        {
          id: row.id,
          name: row.name,
          price_cents: row.price_cents,
          lead_time_hours: row.availability_type === 'made_to_order' ? row.lead_time_hours : null,
          option_groups: toOptionGroups(optionRows.filter((option) => option.product_id === row.id)),
        },
      ]),
    ),
  }
}

/** Grava tudo em um `batch`, que o D1 executa como transação: ou entra o pedido inteiro, ou nada. */
export async function insertOrder(
  db: D1Database,
  storeId: string,
  input: ParsedOrderInput,
  order: OrderConfirmation,
): Promise<void> {
  const orderId = crypto.randomUUID()
  const delivery = input.fulfillment_type === 'delivery' ? input : null
  const statements = [
    db
      .prepare(
        `INSERT INTO orders
           (id, public_code, store_id, store_name_snapshot, customer_name, customer_phone, fulfillment_type,
            delivery_address, delivery_neighborhood, delivery_complement, payment_method, scheduled_for, notes,
            subtotal_cents, delivery_fee_cents, total_cents, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        orderId,
        order.public_code,
        storeId,
        order.store.name,
        input.customer_name,
        input.customer_phone,
        order.fulfillment_type,
        delivery?.delivery_address ?? null,
        delivery?.delivery_neighborhood ?? null,
        delivery?.delivery_complement ?? null,
        order.payment_method,
        order.scheduled_for,
        input.notes ?? null,
        order.subtotal_cents,
        order.delivery_fee_cents,
        order.total_cents,
        order.status,
        order.created_at,
      ),
  ]
  for (const [index, item] of order.items.entries()) {
    const itemId = crypto.randomUUID()
    statements.push(
      db
        .prepare(
          `INSERT INTO order_items
             (id, order_id, product_id, product_name_snapshot, unit_base_price_cents, options_total_cents,
              unit_total_cents, quantity, line_total_cents, pet_name, pet_age, item_notes, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          itemId,
          orderId,
          item.product_id,
          item.product_name,
          item.unit_base_price_cents,
          item.options_total_cents,
          item.unit_total_cents,
          item.quantity,
          item.line_total_cents,
          item.pet_name,
          item.pet_age,
          item.notes,
          index,
        ),
      ...item.options.map((option) =>
        db
          .prepare(
            `INSERT INTO order_item_options
               (id, order_item_id, option_group_id, option_id, group_name_snapshot, option_name_snapshot,
                price_delta_cents)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            crypto.randomUUID(),
            itemId,
            option.group_id,
            option.option_id,
            option.group_name,
            option.option_name,
            option.price_delta_cents,
          ),
      ),
    )
  }
  await db.batch(statements)
}

export const isPublicCodeCollision = (error: unknown) =>
  error instanceof Error && error.message.includes('UNIQUE constraint failed: orders.public_code')
