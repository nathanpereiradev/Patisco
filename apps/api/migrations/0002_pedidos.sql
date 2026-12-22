-- Pedidos: cabeçalho, itens e opções escolhidas.
-- Nomes e preços são copiados do catálogo na hora do pedido: mudar o cardápio
-- depois não altera pedido já registrado.
-- Dinheiro em centavos inteiros; datas em UTC (ISO 8601).

CREATE TABLE orders (
  id TEXT PRIMARY KEY NOT NULL,
  public_code TEXT NOT NULL UNIQUE CHECK (length(public_code) = 9 AND substr(public_code, 1, 3) = 'PT-'),
  store_id TEXT NOT NULL REFERENCES stores (id) ON DELETE RESTRICT,
  store_name_snapshot TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  fulfillment_type TEXT NOT NULL CHECK (fulfillment_type IN ('delivery', 'pickup')),
  delivery_address TEXT,
  delivery_neighborhood TEXT,
  delivery_complement TEXT,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('pix', 'card_on_delivery', 'cash')),
  scheduled_for TEXT,
  notes TEXT,
  subtotal_cents INTEGER NOT NULL CHECK (subtotal_cents >= 0),
  delivery_fee_cents INTEGER NOT NULL DEFAULT 0 CHECK (delivery_fee_cents >= 0),
  total_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (
    status IN ('new', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled')
  ),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (total_cents = subtotal_cents + delivery_fee_cents),
  CHECK (
    (fulfillment_type = 'delivery' AND delivery_address IS NOT NULL AND delivery_neighborhood IS NOT NULL)
    OR (
      fulfillment_type = 'pickup' AND delivery_address IS NULL AND delivery_neighborhood IS NULL
      AND delivery_complement IS NULL AND delivery_fee_cents = 0
    )
  )
) STRICT;

CREATE INDEX idx_orders_store ON orders (store_id, created_at DESC);

CREATE TABLE order_items (
  id TEXT PRIMARY KEY NOT NULL,
  order_id TEXT NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
  product_name_snapshot TEXT NOT NULL,
  unit_base_price_cents INTEGER NOT NULL CHECK (unit_base_price_cents >= 0),
  options_total_cents INTEGER NOT NULL DEFAULT 0 CHECK (options_total_cents >= 0),
  unit_total_cents INTEGER NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total_cents INTEGER NOT NULL,
  pet_name TEXT,
  pet_age TEXT,
  item_notes TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  CHECK (unit_total_cents = unit_base_price_cents + options_total_cents),
  CHECK (line_total_cents = unit_total_cents * quantity)
) STRICT;

CREATE INDEX idx_order_items_order ON order_items (order_id, sort_order);
CREATE INDEX idx_order_items_product ON order_items (product_id);

-- option_group_id e option_id não têm chave estrangeira de propósito: grupos e
-- opções podem ser apagados ou refeitos, e o pedido precisa continuar intacto.
CREATE TABLE order_item_options (
  id TEXT PRIMARY KEY NOT NULL,
  order_item_id TEXT NOT NULL REFERENCES order_items (id) ON DELETE CASCADE,
  option_group_id TEXT NOT NULL,
  option_id TEXT NOT NULL,
  group_name_snapshot TEXT NOT NULL,
  option_name_snapshot TEXT NOT NULL,
  price_delta_cents INTEGER NOT NULL CHECK (price_delta_cents >= 0),
  UNIQUE (order_item_id, option_id)
) STRICT;
