import {
  normalizeSearchText,
  storeSearchText,
  type MerchantSession,
  type ParsedRegisterMerchant,
  type StoreStatus,
} from '@patisco/shared'
import type { MerchantUser } from '../env'
import type { NewSession } from '../lib/session'

/** Sessão não revogada, no prazo e de conta ativa. */
export async function findSession(db: D1Database, tokenHash: string, now: Date) {
  const row = await db
    .prepare(
      `SELECT u.id, u.name, u.email, u.store_id
       FROM merchant_sessions m JOIN merchant_users u ON u.id = m.user_id
       WHERE m.token_hash = ? AND m.revoked_at IS NULL AND m.expires_at > ? AND u.is_active = 1`,
    )
    .bind(tokenHash, now.toISOString())
    .first<MerchantUser & { store_id: string }>()
  if (!row) return null
  return { user: { id: row.id, name: row.name, email: row.email }, storeId: row.store_id }
}

export const findCredentials = (db: D1Database, email: string) =>
  db
    .prepare('SELECT id, store_id, password_hash FROM merchant_users WHERE email = ? AND is_active = 1')
    .bind(email)
    .first<{ id: string; store_id: string; password_hash: string }>()

const insertSession = (db: D1Database, userId: string, session: NewSession) =>
  db
    .prepare('INSERT INTO merchant_sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(session.id, userId, session.tokenHash, session.expiresAt, session.createdAt)

/** Abre a sessão e aproveita para apagar as vencidas do mesmo usuário. */
export async function startSession(db: D1Database, userId: string, session: NewSession): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM merchant_sessions WHERE user_id = ? AND expires_at <= ?').bind(userId, session.createdAt),
    insertSession(db, userId, session),
  ])
}

export async function revokeSession(db: D1Database, tokenHash: string, now: Date): Promise<void> {
  await db
    .prepare('UPDATE merchant_sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL')
    .bind(now.toISOString(), tokenHash)
    .run()
}

export async function findMerchantSession(
  db: D1Database,
  userId: string,
  storeId: string,
): Promise<MerchantSession | null> {
  const row = await db
    .prepare(
      `SELECT u.id, u.name, u.email, s.slug, s.name AS store_name, s.status, s.is_open, s.logo_url
       FROM merchant_users u JOIN stores s ON s.id = u.store_id
       WHERE u.id = ? AND s.id = ?`,
    )
    .bind(userId, storeId)
    .first<
      MerchantUser & {
        slug: string
        store_name: string
        status: StoreStatus
        is_open: number
        logo_url: string | null
      }
    >()
  if (!row) return null
  return {
    user: { id: row.id, name: row.name, email: row.email },
    store: {
      id: storeId,
      slug: row.slug,
      name: row.store_name,
      status: row.status,
      is_open: row.is_open === 1,
      logo_url: row.logo_url,
    },
  }
}

export type RegisterResult = { ok: true; userId: string; storeId: string } | { ok: false; taken: 'email' | 'slug' }

/** Loja pendente e fechada, conta e sessão entram juntas, ou nada entra. */
export async function insertMerchant(
  db: D1Database,
  { store, ...user }: ParsedRegisterMerchant,
  passwordHash: string,
  session: NewSession,
): Promise<RegisterResult> {
  const userId = crypto.randomUUID()
  const storeId = crypto.randomUUID()
  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO stores
             (id, slug, name, kind, short_description, city, city_key, neighborhood, neighborhood_key, whatsapp,
              status, search_text, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
        )
        .bind(
          storeId,
          store.slug,
          store.name,
          store.kind,
          store.short_description,
          store.city,
          normalizeSearchText(store.city),
          store.neighborhood,
          normalizeSearchText(store.neighborhood),
          store.whatsapp,
          storeSearchText(store),
          session.createdAt,
          session.createdAt,
        ),
      db
        .prepare(
          `INSERT INTO merchant_users (id, store_id, email, password_hash, name, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(userId, storeId, user.email, passwordHash, user.name, session.createdAt, session.createdAt),
      insertSession(db, userId, session),
    ])
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message.includes('UNIQUE constraint failed: stores.slug')) return { ok: false, taken: 'slug' }
    if (message.includes('UNIQUE constraint failed: merchant_users.email')) return { ok: false, taken: 'email' }
    throw error
  }
  return { ok: true, userId, storeId }
}
