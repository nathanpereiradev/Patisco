-- Catálogo público: categorias, lojas, produtos, selos e personalização.
-- Dinheiro em centavos inteiros; datas em UTC (ISO 8601).
-- search_text, city_key e neighborhood_key guardam o texto sem acento e em
-- minúsculas (normalizeSearchText, em @patisco/shared).

CREATE TABLE categories (
  id TEXT PRIMARY KEY NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
) STRICT;

CREATE TABLE stores (
  id TEXT PRIMARY KEY NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('confeitaria', 'petiscaria', 'alimentacao_natural', 'pet_shop')),
  short_description TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL,
  city_key TEXT NOT NULL,
  neighborhood TEXT NOT NULL,
  neighborhood_key TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  delivery_enabled INTEGER NOT NULL DEFAULT 0 CHECK (delivery_enabled IN (0, 1)),
  pickup_enabled INTEGER NOT NULL DEFAULT 1 CHECK (pickup_enabled IN (0, 1)),
  delivery_fee_cents INTEGER CHECK (delivery_fee_cents >= 0),
  min_order_cents INTEGER NOT NULL DEFAULT 0 CHECK (min_order_cents >= 0),
  order_lead_time_hours INTEGER CHECK (order_lead_time_hours > 0),
  order_policy TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'paused')),
  is_open INTEGER NOT NULL DEFAULT 0 CHECK (is_open IN (0, 1)),
  is_featured INTEGER NOT NULL DEFAULT 0 CHECK (is_featured IN (0, 1)),
  logo_url TEXT,
  cover_url TEXT,
  search_text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (delivery_enabled = 1 OR pickup_enabled = 1),
  CHECK ((delivery_enabled = 1) = (delivery_fee_cents IS NOT NULL))
) STRICT;

CREATE INDEX idx_stores_location ON stores (status, city_key, neighborhood_key);
CREATE INDEX idx_stores_featured ON stores (status, is_featured DESC, is_open DESC, name);

CREATE TABLE products (
  id TEXT PRIMARY KEY NOT NULL,
  store_id TEXT NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES categories (id) ON DELETE RESTRICT,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  original_price_cents INTEGER,
  species TEXT NOT NULL CHECK (species IN ('dog', 'cat', 'both')),
  availability_type TEXT NOT NULL CHECK (availability_type IN ('ready', 'made_to_order')),
  lead_time_hours INTEGER CHECK (lead_time_hours > 0),
  is_customizable INTEGER NOT NULL DEFAULT 0 CHECK (is_customizable IN (0, 1)),
  image_url TEXT,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  search_text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (store_id, slug),
  CHECK (original_price_cents IS NULL OR original_price_cents > price_cents),
  CHECK ((availability_type = 'made_to_order') = (lead_time_hours IS NOT NULL))
) STRICT;

CREATE INDEX idx_products_store ON products (store_id, is_active, category_id);
CREATE INDEX idx_products_category ON products (category_id, is_active);
CREATE INDEX idx_products_offers ON products (store_id) WHERE is_active = 1 AND original_price_cents IS NOT NULL;

CREATE TABLE product_dietary_tags (
  product_id TEXT NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  tag TEXT NOT NULL CHECK (
    tag IN (
      'hipoalergenico',
      'sem-acucar',
      'sem-conservantes',
      'sem-corantes',
      'sem-gluten',
      'sem-graos',
      'sem-lactose'
    )
  ),
  PRIMARY KEY (product_id, tag)
) STRICT, WITHOUT ROWID;

CREATE INDEX idx_product_dietary_tags_tag ON product_dietary_tags (tag, product_id);

CREATE TABLE product_option_groups (
  id TEXT PRIMARY KEY NOT NULL,
  product_id TEXT NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  min_select INTEGER NOT NULL DEFAULT 0 CHECK (min_select >= 0),
  max_select INTEGER NOT NULL DEFAULT 1 CHECK (max_select >= 1),
  required INTEGER NOT NULL DEFAULT 0 CHECK (required IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  CHECK (max_select >= min_select),
  CHECK (required = (min_select > 0))
) STRICT;

CREATE INDEX idx_option_groups_product ON product_option_groups (product_id, sort_order);

CREATE TABLE product_options (
  id TEXT PRIMARY KEY NOT NULL,
  group_id TEXT NOT NULL REFERENCES product_option_groups (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price_delta_cents INTEGER NOT NULL DEFAULT 0 CHECK (price_delta_cents >= 0),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0
) STRICT;

CREATE INDEX idx_options_group ON product_options (group_id, sort_order);

INSERT INTO categories (id, slug, name, sort_order) VALUES
  ('categoria-bolos-festas', 'bolos-festas', 'Bolos e festas', 1),
  ('categoria-petiscos-naturais', 'petiscos-naturais', 'Petiscos naturais', 2),
  ('categoria-alimentacao-natural', 'alimentacao-natural', 'Alimentação natural', 3),
  ('categoria-racoes-ofertas', 'racoes-ofertas', 'Rações e ofertas', 4);
