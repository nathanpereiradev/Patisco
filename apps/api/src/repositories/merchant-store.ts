import {
  normalizeSearchText,
  storeSearchText,
  type MerchantStore,
  type StoreSettings,
  type StoreStatus,
} from '@patisco/shared'
import { STORE_COLUMNS, toStoreSummary, type StoreRow } from './stores'

type MerchantStoreRow = StoreRow & {
  whatsapp: string
  order_policy: string | null
  status: StoreStatus
  created_at: string
  updated_at: string
}

export async function findMerchantStore(db: D1Database, storeId: string): Promise<MerchantStore | null> {
  const row = await db
    .prepare(
      `SELECT ${STORE_COLUMNS}, s.whatsapp, s.order_policy, s.status, s.created_at, s.updated_at
       FROM stores s WHERE s.id = ?`,
    )
    .bind(storeId)
    .first<MerchantStoreRow>()
  if (!row) return null
  return {
    ...toStoreSummary(row),
    whatsapp: row.whatsapp,
    order_policy: row.order_policy,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

/** `status`, `is_featured` e `slug` ficam fora de propósito: não são do lojista. */
export async function updateMerchantStore(db: D1Database, storeId: string, store: StoreSettings): Promise<void> {
  await db
    .prepare(
      `UPDATE stores SET
         name = ?, kind = ?, short_description = ?, city = ?, city_key = ?, neighborhood = ?, neighborhood_key = ?,
         whatsapp = ?, is_open = ?, delivery_enabled = ?, pickup_enabled = ?, delivery_fee_cents = ?,
         min_order_cents = ?, order_lead_time_hours = ?, order_policy = ?, logo_url = ?, cover_url = ?,
         search_text = ?, updated_at = ?
       WHERE id = ?`,
    )
    .bind(
      store.name,
      store.kind,
      store.short_description,
      store.city,
      normalizeSearchText(store.city),
      store.neighborhood,
      normalizeSearchText(store.neighborhood),
      store.whatsapp,
      Number(store.is_open),
      Number(store.delivery_enabled),
      Number(store.pickup_enabled),
      store.delivery_fee_cents,
      store.min_order_cents,
      store.order_lead_time_hours,
      store.order_policy,
      store.logo_url,
      store.cover_url,
      storeSearchText(store),
      new Date().toISOString(),
      storeId,
    )
    .run()
}
