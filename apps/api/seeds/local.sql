-- Dados fictícios para desenvolvimento local e testes. Nunca aplicar em produção.
-- Lojas, telefones e preços são inventados. Pode rodar quantas vezes quiser:
-- só mexe em registros com id iniciado por "seed-".
-- search_text, city_key e neighborhood_key seguem normalizeSearchText (@patisco/shared);
-- o teste do banco acusa se um texto mudar e a versão normalizada não.

-- Lojas: cinco aprovadas, uma pendente e uma pausada.
INSERT INTO stores
  (id, slug, name, kind, short_description, city, city_key, neighborhood, neighborhood_key, whatsapp, delivery_enabled, pickup_enabled, delivery_fee_cents, min_order_cents, order_lead_time_hours, order_policy, status, is_open, is_featured, search_text)
VALUES
  ('seed-loja-rabo-de-nuvem', 'rabo-de-nuvem', 'Confeitaria Rabo de Nuvem', 'confeitaria', 'Bolos de aniversário e docinhos para cães e gatos, feitos por encomenda.', 'São Paulo', 'sao paulo', 'Vila Mariana', 'vila mariana', '5511900000001', 1, 1, 900, 4000, 48, 'Encomendas com 48 horas de antecedência. Cancelamento sem custo até 24 horas antes da entrega.', 'approved', 1, 1, 'confeitaria rabo de nuvem bolos de aniversario e docinhos para caes e gatos, feitos por encomenda. vila mariana'),
  ('seed-loja-biscoito-torto', 'biscoito-torto', 'Quintal do Biscoito Torto', 'petiscaria', 'Petiscos assados e desidratados em pequenos lotes.', 'São Paulo', 'sao paulo', 'Tatuapé', 'tatuape', '5511900000002', 1, 1, 700, 2500, NULL, NULL, 'approved', 1, 0, 'quintal do biscoito torto petiscos assados e desidratados em pequenos lotes. tatuape'),
  ('seed-loja-dona-cumbuca', 'dona-cumbuca', 'Dona Cumbuca Comida de Bicho', 'alimentacao_natural', 'Refeições naturais congeladas, porcionadas por peso.', 'São Paulo', 'sao paulo', 'Pinheiros', 'pinheiros', '5511900000003', 1, 1, 1200, 6000, 24, 'Porções sob medida pedem 24 horas. Dieta de tratamento só com receita do veterinário.', 'approved', 1, 1, 'dona cumbuca comida de bicho refeicoes naturais congeladas, porcionadas por peso. pinheiros'),
  ('seed-loja-esquina-azul', 'esquina-azul', 'Pet Shop Esquina Azul', 'pet_shop', 'Ração, areia e petiscos com oferta toda semana.', 'São Paulo', 'sao paulo', 'Vila Mariana', 'vila mariana', '5511900000004', 1, 1, 500, 3000, NULL, NULL, 'approved', 1, 0, 'pet shop esquina azul racao, areia e petiscos com oferta toda semana. vila mariana'),
  ('seed-loja-tigela-da-vila', 'tigela-da-vila', 'Tigela da Vila', 'pet_shop', 'Ração a granel e petiscos naturais, com retirada no balcão.', 'Campinas', 'campinas', 'Cambuí', 'cambui', '5519900000005', 0, 1, NULL, 0, NULL, NULL, 'approved', 0, 0, 'tigela da vila racao a granel e petiscos naturais, com retirada no balcao. cambui'),
  ('seed-loja-forno-em-analise', 'forno-em-analise', 'Forno em Análise', 'confeitaria', 'Cadastro pendente, usado para conferir que a loja não aparece.', 'São Paulo', 'sao paulo', 'Vila Mariana', 'vila mariana', '5511900000006', 1, 1, 800, 0, NULL, NULL, 'pending', 1, 0, 'forno em analise cadastro pendente, usado para conferir que a loja nao aparece. vila mariana'),
  ('seed-loja-balcao-em-pausa', 'balcao-em-pausa', 'Balcão em Pausa', 'pet_shop', 'Loja pausada, usada para conferir que ela não aparece.', 'São Paulo', 'sao paulo', 'Pinheiros', 'pinheiros', '5511900000007', 1, 1, 600, 0, NULL, NULL, 'paused', 1, 0, 'balcao em pausa loja pausada, usada para conferir que ela nao aparece. pinheiros')
ON CONFLICT (id) DO UPDATE SET
  slug = excluded.slug,
  name = excluded.name,
  kind = excluded.kind,
  short_description = excluded.short_description,
  city = excluded.city,
  city_key = excluded.city_key,
  neighborhood = excluded.neighborhood,
  neighborhood_key = excluded.neighborhood_key,
  whatsapp = excluded.whatsapp,
  delivery_enabled = excluded.delivery_enabled,
  pickup_enabled = excluded.pickup_enabled,
  delivery_fee_cents = excluded.delivery_fee_cents,
  min_order_cents = excluded.min_order_cents,
  order_lead_time_hours = excluded.order_lead_time_hours,
  order_policy = excluded.order_policy,
  status = excluded.status,
  is_open = excluded.is_open,
  is_featured = excluded.is_featured,
  search_text = excluded.search_text,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');

-- Produtos: inclui um inativo e os das lojas ocultas.
INSERT INTO products
  (id, store_id, category_id, slug, name, description, price_cents, original_price_cents, species, availability_type, lead_time_hours, is_customizable, is_active, search_text)
VALUES
  ('seed-bolo-aniversario-cenoura', 'seed-loja-rabo-de-nuvem', 'categoria-bolos-festas', 'bolo-aniversario-cenoura', 'Bolo de aniversário de cenoura e maçã', 'Massa macia de cenoura com maçã, coberta com creme à sua escolha.', 8900, NULL, 'dog', 'made_to_order', 48, 1, 1, 'bolo de aniversario de cenoura e maca massa macia de cenoura com maca, coberta com creme a sua escolha.'),
  ('seed-bolinho-salmao-gato', 'seed-loja-rabo-de-nuvem', 'categoria-bolos-festas', 'bolinho-salmao-gato', 'Bolinho de salmão para gatos', 'Porção individual de salmão com abóbora, sem farinha.', 3800, NULL, 'cat', 'made_to_order', 48, 1, 1, 'bolinho de salmao para gatos porcao individual de salmao com abobora, sem farinha.'),
  ('seed-caixa-docinhos', 'seed-loja-rabo-de-nuvem', 'categoria-bolos-festas', 'caixa-docinhos', 'Caixa com 12 docinhos de festa', 'Docinhos de batata-doce, banana e coco para dividir na festa.', 4200, NULL, 'both', 'made_to_order', 48, 0, 1, 'caixa com 12 docinhos de festa docinhos de batata-doce, banana e coco para dividir na festa.'),
  ('seed-cupcake-banana', 'seed-loja-rabo-de-nuvem', 'categoria-bolos-festas', 'cupcake-banana', 'Cupcake de banana e aveia', 'Unidade pronta para levar no mesmo dia.', 1400, NULL, 'dog', 'ready', NULL, 0, 1, 'cupcake de banana e aveia unidade pronta para levar no mesmo dia.'),
  ('seed-biscoito-abobora', 'seed-loja-biscoito-torto', 'categoria-petiscos-naturais', 'biscoito-abobora', 'Biscoito de abóbora e linhaça', 'Pacote de 150 g, assado e crocante.', 1900, NULL, 'dog', 'ready', NULL, 0, 1, 'biscoito de abobora e linhaca pacote de 150 g, assado e crocante.'),
  ('seed-chips-batata-doce', 'seed-loja-biscoito-torto', 'categoria-petiscos-naturais', 'chips-batata-doce', 'Chips de batata-doce', 'Fatias desidratadas, só com batata-doce. Pacote de 100 g.', 1600, 2000, 'dog', 'ready', NULL, 0, 1, 'chips de batata-doce fatias desidratadas, so com batata-doce. pacote de 100 g.'),
  ('seed-cubos-frango-gato', 'seed-loja-biscoito-torto', 'categoria-petiscos-naturais', 'cubos-frango-gato', 'Cubos de frango desidratado', 'Peito de frango em cubos pequenos. Pacote de 60 g.', 2200, NULL, 'both', 'ready', NULL, 0, 1, 'cubos de frango desidratado peito de frango em cubos pequenos. pacote de 60 g.'),
  ('seed-kit-festa-petiscos', 'seed-loja-biscoito-torto', 'categoria-petiscos-naturais', 'kit-festa-petiscos', 'Kit festa de petiscos', 'Caixa com quatro petiscos sortidos e etiqueta com o nome do pet.', 5900, NULL, 'dog', 'made_to_order', 24, 0, 1, 'kit festa de petiscos caixa com quatro petiscos sortidos e etiqueta com o nome do pet.'),
  ('seed-marmita-frango-legumes', 'seed-loja-dona-cumbuca', 'categoria-alimentacao-natural', 'marmita-frango-legumes', 'Marmita de frango com legumes', 'Frango, abóbora, chuchu e arroz integral. Porção de 300 g, congelada.', 1890, NULL, 'dog', 'ready', NULL, 0, 1, 'marmita de frango com legumes frango, abobora, chuchu e arroz integral. porcao de 300 g, congelada.'),
  ('seed-marmita-cordeiro', 'seed-loja-dona-cumbuca', 'categoria-alimentacao-natural', 'marmita-cordeiro', 'Marmita de cordeiro com mandioquinha', 'Proteína única de cordeiro. Porção de 300 g, congelada.', 2790, NULL, 'dog', 'ready', NULL, 0, 1, 'marmita de cordeiro com mandioquinha proteina unica de cordeiro. porcao de 300 g, congelada.'),
  ('seed-pate-peru-gato', 'seed-loja-dona-cumbuca', 'categoria-alimentacao-natural', 'pate-peru-gato', 'Patê de peru para gatos', 'Peru com abobrinha em textura lisa. Porção de 100 g, congelada.', 1290, 1590, 'cat', 'ready', NULL, 0, 1, 'pate de peru para gatos peru com abobrinha em textura lisa. porcao de 100 g, congelada.'),
  ('seed-plano-semanal', 'seed-loja-dona-cumbuca', 'categoria-alimentacao-natural', 'plano-semanal', 'Plano semanal sob medida', 'Sete porções diárias calculadas pelo peso do seu cão.', 13900, NULL, 'dog', 'made_to_order', 24, 1, 1, 'plano semanal sob medida sete porcoes diarias calculadas pelo peso do seu cao.'),
  ('seed-racao-cao-adulto-15kg', 'seed-loja-esquina-azul', 'categoria-racoes-ofertas', 'racao-cao-adulto-15kg', 'Ração para cão adulto, 15 kg', 'Sabor frango e arroz, para porte médio e grande.', 15990, 18990, 'dog', 'ready', NULL, 0, 1, 'racao para cao adulto, 15 kg sabor frango e arroz, para porte medio e grande.'),
  ('seed-racao-gato-castrado-10kg', 'seed-loja-esquina-azul', 'categoria-racoes-ofertas', 'racao-gato-castrado-10kg', 'Ração para gato castrado, 10 kg', 'Sabor salmão, para gatos adultos castrados.', 17900, 21900, 'cat', 'ready', NULL, 0, 1, 'racao para gato castrado, 10 kg sabor salmao, para gatos adultos castrados.'),
  ('seed-racao-filhote-3kg', 'seed-loja-esquina-azul', 'categoria-racoes-ofertas', 'racao-filhote-3kg', 'Ração para cão filhote, 3 kg', 'Sabor carne e leite, grão pequeno.', 6490, NULL, 'dog', 'ready', NULL, 0, 1, 'racao para cao filhote, 3 kg sabor carne e leite, grao pequeno.'),
  ('seed-petisco-dental', 'seed-loja-esquina-azul', 'categoria-petiscos-naturais', 'petisco-dental', 'Petisco dental de menta', 'Pacote com sete unidades, para cães de porte médio.', 1690, 2290, 'dog', 'ready', NULL, 0, 1, 'petisco dental de menta pacote com sete unidades, para caes de porte medio.'),
  ('seed-racao-hipoalergenica-2kg', 'seed-loja-tigela-da-vila', 'categoria-racoes-ofertas', 'racao-hipoalergenica-2kg', 'Ração hipoalergênica de cordeiro, 2 kg', 'Proteína única de cordeiro, para cães sensíveis.', 8990, 10990, 'dog', 'ready', NULL, 0, 1, 'racao hipoalergenica de cordeiro, 2 kg proteina unica de cordeiro, para caes sensiveis.'),
  ('seed-racao-gato-granel', 'seed-loja-tigela-da-vila', 'categoria-racoes-ofertas', 'racao-gato-granel', 'Ração para gato a granel, 1 kg', 'Sabor peixe, pesada na hora.', 2490, NULL, 'cat', 'ready', NULL, 0, 1, 'racao para gato a granel, 1 kg sabor peixe, pesada na hora.'),
  ('seed-racao-fora-de-linha', 'seed-loja-tigela-da-vila', 'categoria-racoes-ofertas', 'racao-fora-de-linha', 'Ração fora de linha, 1 kg', 'Produto inativo, usado para conferir que ele não aparece.', 1000, 2000, 'dog', 'ready', NULL, 0, 0, 'racao fora de linha, 1 kg produto inativo, usado para conferir que ele nao aparece.'),
  ('seed-bolo-pendente', 'seed-loja-forno-em-analise', 'categoria-bolos-festas', 'bolo-pendente', 'Bolo de loja pendente', 'Usado para conferir que o produto não aparece.', 5000, 6000, 'dog', 'ready', NULL, 0, 1, 'bolo de loja pendente usado para conferir que o produto nao aparece.'),
  ('seed-racao-pausada', 'seed-loja-balcao-em-pausa', 'categoria-racoes-ofertas', 'racao-pausada', 'Ração de loja pausada', 'Usada para conferir que o produto não aparece.', 9000, 12000, 'both', 'ready', NULL, 0, 1, 'racao de loja pausada usada para conferir que o produto nao aparece.')
ON CONFLICT (id) DO UPDATE SET
  store_id = excluded.store_id,
  category_id = excluded.category_id,
  slug = excluded.slug,
  name = excluded.name,
  description = excluded.description,
  price_cents = excluded.price_cents,
  original_price_cents = excluded.original_price_cents,
  species = excluded.species,
  availability_type = excluded.availability_type,
  lead_time_hours = excluded.lead_time_hours,
  is_customizable = excluded.is_customizable,
  is_active = excluded.is_active,
  search_text = excluded.search_text,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');

-- Selos e opções são refeitos do zero (apagar o grupo apaga as opções dele).
DELETE FROM product_dietary_tags WHERE substr(product_id, 1, 5) = 'seed-';
DELETE FROM product_option_groups WHERE substr(product_id, 1, 5) = 'seed-';

INSERT INTO product_dietary_tags
  (product_id, tag)
VALUES
  ('seed-bolo-aniversario-cenoura', 'sem-acucar'),
  ('seed-bolo-aniversario-cenoura', 'sem-conservantes'),
  ('seed-bolo-aniversario-cenoura', 'sem-corantes'),
  ('seed-bolinho-salmao-gato', 'sem-conservantes'),
  ('seed-bolinho-salmao-gato', 'sem-corantes'),
  ('seed-bolinho-salmao-gato', 'sem-gluten'),
  ('seed-bolinho-salmao-gato', 'sem-graos'),
  ('seed-bolinho-salmao-gato', 'sem-lactose'),
  ('seed-caixa-docinhos', 'sem-acucar'),
  ('seed-caixa-docinhos', 'sem-conservantes'),
  ('seed-caixa-docinhos', 'sem-corantes'),
  ('seed-cupcake-banana', 'sem-conservantes'),
  ('seed-cupcake-banana', 'sem-corantes'),
  ('seed-biscoito-abobora', 'sem-conservantes'),
  ('seed-biscoito-abobora', 'sem-corantes'),
  ('seed-biscoito-abobora', 'sem-lactose'),
  ('seed-chips-batata-doce', 'hipoalergenico'),
  ('seed-chips-batata-doce', 'sem-acucar'),
  ('seed-chips-batata-doce', 'sem-conservantes'),
  ('seed-chips-batata-doce', 'sem-corantes'),
  ('seed-chips-batata-doce', 'sem-gluten'),
  ('seed-chips-batata-doce', 'sem-graos'),
  ('seed-chips-batata-doce', 'sem-lactose'),
  ('seed-cubos-frango-gato', 'sem-conservantes'),
  ('seed-cubos-frango-gato', 'sem-corantes'),
  ('seed-cubos-frango-gato', 'sem-gluten'),
  ('seed-cubos-frango-gato', 'sem-graos'),
  ('seed-cubos-frango-gato', 'sem-lactose'),
  ('seed-kit-festa-petiscos', 'sem-conservantes'),
  ('seed-kit-festa-petiscos', 'sem-corantes'),
  ('seed-marmita-frango-legumes', 'sem-conservantes'),
  ('seed-marmita-frango-legumes', 'sem-corantes'),
  ('seed-marmita-frango-legumes', 'sem-gluten'),
  ('seed-marmita-frango-legumes', 'sem-lactose'),
  ('seed-marmita-cordeiro', 'hipoalergenico'),
  ('seed-marmita-cordeiro', 'sem-conservantes'),
  ('seed-marmita-cordeiro', 'sem-corantes'),
  ('seed-marmita-cordeiro', 'sem-gluten'),
  ('seed-marmita-cordeiro', 'sem-graos'),
  ('seed-marmita-cordeiro', 'sem-lactose'),
  ('seed-pate-peru-gato', 'sem-conservantes'),
  ('seed-pate-peru-gato', 'sem-corantes'),
  ('seed-pate-peru-gato', 'sem-gluten'),
  ('seed-pate-peru-gato', 'sem-graos'),
  ('seed-plano-semanal', 'sem-conservantes'),
  ('seed-plano-semanal', 'sem-corantes'),
  ('seed-racao-cao-adulto-15kg', 'sem-corantes'),
  ('seed-racao-gato-castrado-10kg', 'sem-corantes'),
  ('seed-racao-hipoalergenica-2kg', 'hipoalergenico'),
  ('seed-racao-hipoalergenica-2kg', 'sem-conservantes'),
  ('seed-racao-hipoalergenica-2kg', 'sem-corantes');

INSERT INTO product_option_groups
  (id, product_id, name, min_select, max_select, required, sort_order)
VALUES
  ('seed-bolo-aniversario-cenoura-tamanho', 'seed-bolo-aniversario-cenoura', 'Tamanho', 1, 1, 1, 1),
  ('seed-bolo-aniversario-cenoura-massa', 'seed-bolo-aniversario-cenoura', 'Sabor da massa', 1, 1, 1, 2),
  ('seed-bolo-aniversario-cenoura-cobertura', 'seed-bolo-aniversario-cenoura', 'Cobertura', 1, 1, 1, 3),
  ('seed-bolo-aniversario-cenoura-adicionais', 'seed-bolo-aniversario-cenoura', 'Adicionais', 0, 3, 0, 4),
  ('seed-bolinho-salmao-gato-formato', 'seed-bolinho-salmao-gato', 'Formato', 1, 1, 1, 1),
  ('seed-bolinho-salmao-gato-adicionais', 'seed-bolinho-salmao-gato', 'Adicionais', 0, 2, 0, 2),
  ('seed-plano-semanal-porcao', 'seed-plano-semanal', 'Porção diária', 1, 1, 1, 1),
  ('seed-plano-semanal-proteina', 'seed-plano-semanal', 'Proteínas da semana', 1, 2, 1, 2);

INSERT INTO product_options
  (id, group_id, name, price_delta_cents, sort_order)
VALUES
  ('seed-bolo-aniversario-cenoura-tamanho-p', 'seed-bolo-aniversario-cenoura-tamanho', 'Pequeno, até 4 cães', 0, 1),
  ('seed-bolo-aniversario-cenoura-tamanho-m', 'seed-bolo-aniversario-cenoura-tamanho', 'Médio, até 8 cães', 3500, 2),
  ('seed-bolo-aniversario-cenoura-tamanho-g', 'seed-bolo-aniversario-cenoura-tamanho', 'Grande, até 15 cães', 7000, 3),
  ('seed-bolo-aniversario-cenoura-massa-cenoura-maca', 'seed-bolo-aniversario-cenoura-massa', 'Cenoura com maçã', 0, 1),
  ('seed-bolo-aniversario-cenoura-massa-banana-aveia', 'seed-bolo-aniversario-cenoura-massa', 'Banana com aveia', 0, 2),
  ('seed-bolo-aniversario-cenoura-massa-frango-batata', 'seed-bolo-aniversario-cenoura-massa', 'Frango com batata-doce', 800, 3),
  ('seed-bolo-aniversario-cenoura-cobertura-iogurte', 'seed-bolo-aniversario-cenoura-cobertura', 'Iogurte natural', 0, 1),
  ('seed-bolo-aniversario-cenoura-cobertura-mandioquinha', 'seed-bolo-aniversario-cenoura-cobertura', 'Creme de mandioquinha', 400, 2),
  ('seed-bolo-aniversario-cenoura-cobertura-pasta-amendoim', 'seed-bolo-aniversario-cenoura-cobertura', 'Pasta de amendoim sem xilitol', 600, 3),
  ('seed-bolo-aniversario-cenoura-adicionais-vela', 'seed-bolo-aniversario-cenoura-adicionais', 'Vela de número', 500, 1),
  ('seed-bolo-aniversario-cenoura-adicionais-nome', 'seed-bolo-aniversario-cenoura-adicionais', 'Plaquinha com o nome do pet', 900, 2),
  ('seed-bolo-aniversario-cenoura-adicionais-biscoitos', 'seed-bolo-aniversario-cenoura-adicionais', 'Seis biscoitos de osso', 1200, 3),
  ('seed-bolo-aniversario-cenoura-adicionais-chapeu', 'seed-bolo-aniversario-cenoura-adicionais', 'Chapéu de festa', 1500, 4),
  ('seed-bolinho-salmao-gato-formato-peixe', 'seed-bolinho-salmao-gato-formato', 'Peixe', 0, 1),
  ('seed-bolinho-salmao-gato-formato-coracao', 'seed-bolinho-salmao-gato-formato', 'Coração', 0, 2),
  ('seed-bolinho-salmao-gato-adicionais-vela', 'seed-bolinho-salmao-gato-adicionais', 'Vela de número', 500, 1),
  ('seed-bolinho-salmao-gato-adicionais-sache', 'seed-bolinho-salmao-gato-adicionais', 'Porção extra de creme de salmão', 700, 2),
  ('seed-plano-semanal-porcao-300', 'seed-plano-semanal-porcao', '300 g por dia', 0, 1),
  ('seed-plano-semanal-porcao-500', 'seed-plano-semanal-porcao', '500 g por dia', 7000, 2),
  ('seed-plano-semanal-porcao-800', 'seed-plano-semanal-porcao', '800 g por dia', 16000, 3),
  ('seed-plano-semanal-proteina-frango', 'seed-plano-semanal-proteina', 'Frango', 0, 1),
  ('seed-plano-semanal-proteina-bovina', 'seed-plano-semanal-proteina', 'Carne bovina', 1500, 2),
  ('seed-plano-semanal-proteina-cordeiro', 'seed-plano-semanal-proteina', 'Cordeiro', 3200, 3);

-- Lojistas SÓ PARA DESENVOLVIMENTO LOCAL. A senha dos dois é pública: patisco-local-dev
-- Um por loja, para conferir que uma não enxerga a outra.
INSERT INTO merchant_users
  (id, store_id, email, password_hash, name)
VALUES
  ('seed-lojista-nuvem', 'seed-loja-rabo-de-nuvem', 'nuvem@lojista.example', 'pbkdf2-sha256$100000$RUgdpPBUWVK8Sxgd8PnCtQ==$TgGmek+gAAt7ZcG3t+wHuv6SK+Vwz2DRM5YxGcoJgXI=', 'Lojista Nuvem (local)'),
  ('seed-lojista-torto', 'seed-loja-biscoito-torto', 'torto@lojista.example', 'pbkdf2-sha256$100000$pO+KzZap90w9k7AW3uOpAQ==$QJ5u/sXUi3rghjTQMXJL/48MrC6+45dkZhLvq2L5bzg=', 'Lojista Torto (local)')
ON CONFLICT (id) DO UPDATE SET
  store_id = excluded.store_id,
  email = excluded.email,
  password_hash = excluded.password_hash,
  name = excluded.name,
  is_active = 1,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');
