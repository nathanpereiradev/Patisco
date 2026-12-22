-- Lojistas e sessões do painel.
-- A senha é guardada só como hash; da sessão fica só o SHA-256 do token.
-- Datas em UTC (ISO 8601).

CREATE TABLE merchant_users (
  id TEXT PRIMARY KEY NOT NULL,
  store_id TEXT NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE CHECK (email = lower(trim(email)) AND email <> ''),
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

CREATE INDEX idx_merchant_users_store ON merchant_users (store_id);

-- O UNIQUE de token_hash já é o índice da busca por sessão.
CREATE TABLE merchant_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES merchant_users (id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE CHECK (length(token_hash) = 64),
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

CREATE INDEX idx_merchant_sessions_user ON merchant_sessions (user_id, expires_at);
CREATE INDEX idx_merchant_sessions_expiry ON merchant_sessions (expires_at);

-- Listagem do painel filtrada por status.
CREATE INDEX idx_orders_store_status ON orders (store_id, status, created_at DESC);
