<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo-full-dark.svg">
    <img src="brand/logo-full-light.svg" alt="Patisco" height="64">
  </picture>
</p>

Marketplace de bairro para comidas de pet: bolos de aniversário e encomendas sob medida, petiscos naturais, alimentação natural e ofertas de ração de pet shops próximos.

**Versão atual do Beta do MVP: `v0.3.0-beta.1`**, concluída. O tutor encomenda pela vitrine, e a loja cuida de tudo no próprio painel: pedidos, cardápio com fotos, dados da loja e QR Code para divulgar. Tudo roda localmente; ainda não há versão publicada na internet.

Domínio previsto: `patisco.com.br`

## O produto

- **Para quem tem pet:** encontrar quem faz perto de casa, filtrar por espécie, porte, idade e restrição alimentar, e encomendar com preço, prazo e taxa claros.
- **Para quem produz:** vender por encomenda, com cardápio, antecedência mínima e área de entrega.
- **Para o pet shop de bairro:** divulgar ofertas de ração para quem está por perto.

O Patisco é um PWA pensado primeiro para o celular, instalável sem loja de aplicativos.

## Stack

| Camada | Tecnologia |
|---|---|
| Web/PWA | React, TypeScript, Vite, Tailwind, React Router, TanStack Query, Workbox |
| API | Cloudflare Workers, Hono |
| Banco | Cloudflare D1 |
| Imagens | Cloudflare R2 |
| Hospedagem web | Cloudflare Pages |

## Mapa do repositório

```text
Patisco/
├─ apps/
│  ├─ web/            vitrine PWA e painel da loja em React + Vite
│  └─ api/            API pública, de pedidos e do painel, migrations e seed do D1
├─ packages/
│  └─ shared/         esquemas Zod, tipos e regras comuns
├─ brand/             logo e favicon em SVG
├─ docs/
│  └─ benchmark-e-referencias.md
├─ CLAUDE.md          regras de trabalho
├─ DESIGN.md          guia visual, tokens e movimento
└─ README.md
```

## O que já existe

- [Regras de trabalho](CLAUDE.md)
- [Guia visual](DESIGN.md), com temas claro (padrão), escuro e automático
- [Benchmark e referências](docs/benchmark-e-referencias.md)
- [Marca em SVG](brand/)
- Contratos compartilhados em [`packages/shared`](packages/shared/src)
- Banco D1 com o [catálogo](apps/api/migrations/0001_catalogo_inicial.sql), os [pedidos](apps/api/migrations/0002_pedidos.sql) e os [lojistas e sessões](apps/api/migrations/0003_lojistas_e_sessoes.sql)
- API pública de leitura da vitrine e criação de pedidos
- API do painel da loja: conta, sessão, dados da loja, cardápio, pedidos e envio de fotos para o R2
- Cálculo do pedido, validação de opções e mensagem de WhatsApp em funções puras, usadas pela API e pela vitrine
- [Vitrine PWA](apps/web/src) ligada à API: descoberta, ofertas, busca, loja e produto
- Montador de encomenda, sacola, checkout e confirmação com WhatsApp
- [Painel da loja](apps/web/src/pages/merchant): entrada, cadastro, pedidos, cardápio, configurações e QR Code
- 535 testes automatizados: 162 em `packages/shared`, 215 em `apps/api` e 158 em `apps/web`
- CI com lint, typecheck, testes e build em todo PR para a `main`

## Rodar localmente

Precisa de Node 22.22.2 ou mais novo e pnpm 12. Não precisa de conta na Cloudflare: o banco e as fotos ficam na sua máquina.

```powershell
pnpm install
pnpm db:migrate:local
pnpm db:seed:local
pnpm dev:api
```

Em outro terminal:

```powershell
pnpm dev:web
```

A vitrine abre em `http://localhost:5173` e repassa `/api` para a API, em `http://localhost:8787`. O seed traz lojas fictícias e pode ser aplicado de novo sem duplicar nada.

O painel fica em `http://localhost:5173/entrar`. Lojistas do seed, **só para desenvolvimento local** (a senha é pública, nunca aplique o seed em produção):

| E-mail | Senha | Loja |
|---|---|---|
| `nuvem@lojista.example` | `patisco-local-dev` | Confeitaria Rabo de Nuvem |
| `torto@lojista.example` | `patisco-local-dev` | Quintal do Biscoito Torto |

| Comando | O que faz |
|---|---|
| `pnpm lint` | ESLint em todo o repositório |
| `pnpm typecheck` | TypeScript em todos os pacotes |
| `pnpm test` | Todos os testes; os da API usam um D1 e um R2 próprios |
| `pnpm build` | Build de todos os pacotes, sem publicar |
| `pnpm dev:web` | Vitrine em `http://localhost:5173`, sem service worker |
| `pnpm preview:web` | Último build em `http://localhost:4173`, com PWA e service worker |

Para apontar a vitrine para outra API, copie `apps/web/.env.example` para `apps/web/.env` e preencha `VITE_API_BASE_URL`; as fotos passam a vir de lá também. Para trocar as origens do CORS e do painel, copie `apps/api/.env.example` para `apps/api/.env`. Para recomeçar o banco e as fotos locais, pare a API e apague `apps/api/.wrangler/state`.

## Vitrine

| Endereço | Tela |
|---|---|
| `/` | Busca, categorias, filtros, lojas e ofertas |
| `/ofertas` | Só produtos com desconto, do maior para o menor |
| `/buscar` | Busca em produtos e lojas |
| `/:slug` | Loja, com endereço curto para bio e QR Code. Ex.: `/rabo-de-nuvem` |
| `/checkout` | Finalizar o pedido |
| `/checkout/confirmacao` | Código do pedido e envio pelo WhatsApp |
| `?produto=<id>` | Produto e montador por cima de qualquer tela |
| `?produto=<id>&item=<linha>` | O mesmo, editando um item da sacola |
| `?sacola=aberta` | Sacola por cima de qualquer tela |

- Os filtros ficam na URL, com os mesmos nomes da API. O bairro escolhido fica só no aparelho e é opcional.
- Nenhuma loja pode usar um endereço do app: a lista está em [`slugs.ts`](packages/shared/src/slugs.ts). Tela nova entra nela.
- O service worker guarda só o próprio app. Preço, oferta e loja aberta nunca saem do cache: sem internet, a vitrine abre e avisa.
- O seletor de bairro lê até 50 lojas. Acima disso, a API precisará de uma rota de localidades.

### Do montador ao WhatsApp

1. **Montador:** grupos de opções com contador e acréscimo, nome e idade do pet, observação e quantidade. O preço do botão usa a mesma conta da API (`priceItem`). Produto de pronta entrega sem personalização também entra pelo `+` do card.
2. **Sacola:** uma loja por vez. Trocar de loja pede confirmação. Itens iguais somam; pet ou opção diferente abre outra linha.
3. **Checkout:** entrega ou retirada, dados, data no horário de Brasília, pagamento combinado e resumo.
4. **Confirmação:** código do pedido, botão do WhatsApp e cópia da mensagem. A loja só recebe quando a pessoa envia a mensagem.

O que fica no aparelho:

| Dado | Onde | Até quando |
|---|---|---|
| Itens, opções, nome e idade do pet | `localStorage` (`patisco-cart`) | Pedido feito ou sacola esvaziada |
| Nome, telefone e endereço digitados | Memória | Recarregar ou fechar |
| Pedido confirmado, com a mensagem | `sessionStorage` | Fechar a aba ou voltar ao início pelo botão da tela |

- A sacola não guarda preço: ele é conferido na API sempre que ela abre. Dado corrompido ou de versão antiga é descartado.
- O envio fica bloqueado, com o motivo na tela, enquanto os preços carregam, se um item saiu do cardápio ou mudou de opção, se a loja está fechada ou se falta valor para o pedido mínimo.
- Se a conexão cair durante o envio, a tela avisa que o pedido pode ter sido registrado e orienta a falar com a loja. O app nunca reenvia sozinho.

## Painel da loja

| Endereço | Tela |
|---|---|
| `/entrar` | Entrar com e-mail e senha |
| `/entrar/cadastro` | Criar a conta e a loja, com prévia do endereço da vitrine |
| `/painel` | Pedidos, com filtro em `?status=` |
| `/painel/cardapio` | Produtos ativos e inativos, com busca e filtro em `?mostrar=` |
| `/painel/cardapio/novo`, `/painel/cardapio/:id` | Criar e editar produto |
| `/painel/loja` | Dados da loja e divulgação |

O link "Sou lojista", no rodapé da vitrine, leva para lá. As telas do painel ficam em um arquivo à parte, para não pesar na abertura da vitrine; o service worker o guarda depois, em segundo plano, com o resto do app.

- **Sessão:** o painel só aparece depois que `GET /api/merchant/auth/me` responde. Se a sessão terminar no meio do uso, a pessoa entra de novo e volta à mesma tela; o produto que estava editando é recuperado, porque o rascunho fica em memória até recarregar.
- **No aparelho:** o `localStorage` guarda só a marca `patisco-lojista`, sem dado pessoal, que decide para onde vai o link da vitrine. Pedidos e clientes ficam em memória e são apagados ao sair.
- **Pedidos:** os botões seguem [`order-status.ts`](packages/shared/src/order-status.ts). Cancelar pede confirmação. Se o pedido mudou em outra aba, a lista se atualiza e avisa. A lista não se atualiza sozinha enquanto a tela fica parada: use Atualizar.
- **Cardápio:** a edição envia só o que mudou e mantém o `id` de grupos e opções. Produto que já tem pedido não é excluído; o mesmo diálogo oferece desativar.
- **Fotos:** JPEG, PNG ou WebP de até 3 MB, conferidos no navegador e de novo na API. A foto só vale depois de salvar o produto ou a loja. Sem foto, ou se ela falhar, a vitrine mostra o desenho da categoria.
- **Divulgação:** copiar o link, abrir a vitrine e baixar o QR Code em SVG, gerado no próprio navegador. Ele aponta para o endereço em que o painel está aberto: gere o que vai ser impresso no site publicado.
- **Loja em análise ou pausada:** o painel funciona inteiro, com aviso no topo, mas a vitrine dela não abre para o público.

## API pública

| Rota | Retorno |
|---|---|
| `GET /api/health` | Saúde da API e do D1 |
| `GET /api/categories` | Categorias em ordem |
| `GET /api/stores` | Lojas, com filtros e paginação |
| `GET /api/stores/:slug` | Loja, catálogo por categoria e resumo de ofertas |
| `GET /api/products` | Produtos, com filtros e paginação |
| `GET /api/products/:id` | Produto com grupos e opções de personalização |
| `POST /api/orders` | Pedido criado, com mensagem e link de WhatsApp |
| `GET /api/media/stores/<loja>/<uuid>.<ext>` | Foto da loja ou do produto |

As duas listagens aceitam os mesmos filtros:

| Parâmetro | Valores |
|---|---|
| `q` | Texto livre, sem diferenciar acento ou maiúscula; até 8 palavras |
| `city`, `neighborhood` | Nome completo, com ou sem acento |
| `category` | `bolos-festas`, `petiscos-naturais`, `alimentacao-natural`, `racoes-ofertas` |
| `species` | `dog`, `cat` (os dois incluem o que serve para ambos) ou `both` |
| `availability` | `ready`, `made_to_order` |
| `dietary` | Um ou mais selos separados por vírgula; o produto precisa ter todos |
| `offers_only` | `true`, `false` |
| `page`, `limit` | `limit` padrão 20, máximo 50 |
| `sort` | Lojas: `featured`, `name`, `delivery_fee`. Produtos: `featured`, `name`, `price_asc`, `price_desc`, `discount` |

- Sucesso vem em `{ data, meta? }` e erro em `{ error: { code, message, details? } }`.
- Valores em dinheiro são centavos inteiros (`*_cents`).
- Só aparecem lojas aprovadas e produtos ativos. Parâmetro inválido ou desconhecido responde 400.

### Criar pedido

`POST /api/orders`, com `Content-Type: application/json` e corpo de até 32 KB (troque `scheduled_for` por uma data com 48 horas ou mais de antecedência):

```json
{
  "store_id": "seed-loja-rabo-de-nuvem",
  "customer_name": "Ana Teste",
  "customer_phone": "(11) 90000-0000",
  "fulfillment_type": "delivery",
  "delivery_address": "Rua das Flores, 10",
  "delivery_neighborhood": "Vila Mariana",
  "payment_method": "pix",
  "scheduled_for": "2027-01-15T18:00:00Z",
  "items": [
    {
      "product_id": "seed-bolinho-salmao-gato",
      "quantity": 2,
      "options": [
        {
          "group_id": "seed-bolinho-salmao-gato-formato",
          "option_ids": ["seed-bolinho-salmao-gato-formato-peixe"]
        }
      ],
      "pet_name": "Mel",
      "pet_age": "3 anos"
    }
  ]
}
```

A resposta é `201` com `{ data: { order, whatsapp_url, whatsapp_message } }`.

- **Preço é do servidor.** Nome, preço ou total enviado pelo cliente é campo desconhecido e responde 400. O pedido guarda uma cópia dos nomes e preços do momento.
- `fulfillment_type`: `delivery` exige endereço e bairro (`delivery_complement` é opcional); `pickup` recusa campos de entrega.
- `payment_method`: `pix`, `card_on_delivery` ou `cash`. É só informativo, o pagamento é combinado com a loja.
- `scheduled_for` é um instante em UTC, até um ano à frente. É obrigatório se houver item sob encomenda e respeita o maior prazo entre os itens.
- `customer_phone` aceita DDD e número, com ou sem 55.
- `notes` é opcional no pedido (300 caracteres) e em cada item (140).
- Até 20 linhas, 20 unidades por linha e 50 por pedido. O mesmo produto pode aparecer em mais de uma linha.
- O pedido mínimo da loja vale para o subtotal, sem a taxa de entrega.

| Erro | Código |
|---|---|
| 400 | `validation_error` |
| 404 | `not_found`: loja inexistente ou não aprovada |
| 409 | `store_closed` |
| 413 | `payload_too_large` |
| 422 | `fulfillment_unavailable`, `product_unavailable`, `invalid_options`, `schedule_required`, `schedule_invalid`, `below_minimum_order` |

Não há rota pública para ler pedidos, porque ela exporia telefone e endereço: só a própria loja os lê, pelo painel.

## API do painel da loja

| Rota | O que faz |
|---|---|
| `POST /api/merchant/auth/register` | Cria a conta e a loja, `pending` e fechada, e abre a sessão |
| `POST /api/merchant/auth/login` | Abre a sessão |
| `POST /api/merchant/auth/logout` | Revoga a sessão |
| `GET /api/merchant/auth/me` | Usuário e resumo da loja |
| `GET`, `PATCH /api/merchant/store` | Dados e configurações da loja |
| `GET`, `POST /api/merchant/products` | Cardápio com inativos (`is_active`, `category`, `page`, `limit`) e criação |
| `GET`, `PATCH`, `DELETE /api/merchant/products/:id` | Produto com selos, grupos e opções |
| `GET /api/merchant/orders` | Pedidos com itens e contato (`status`, `page`, `limit`), do mais novo ao mais antigo |
| `PATCH /api/merchant/orders/:id/status` | Muda o status do pedido |
| `POST /api/merchant/uploads/image` | Envia uma foto no campo `file` e devolve `{ key, url }` |

**Sessão e segurança**

- Senha de 10 a 128 caracteres, guardada com PBKDF2-SHA-256 e salt próprio. A sessão dura 14 dias em cookie `HttpOnly` e `SameSite=Lax`, com `Secure` em HTTPS; o banco guarda só o SHA-256 do token.
- Toda alteração exige o cabeçalho `Origin` com um endereço de `ALLOWED_ORIGINS`, inclusive login e cadastro. No navegador ele vai sozinho; em `curl`, precisa ser enviado.
- A loja vem sempre da sessão. Recurso de outra loja responde 404, igual ao que não existe.

**Loja e cardápio**

- `status`, `is_featured`, `slug` e `store_id` não podem ser alterados pelo lojista e respondem 400. A aprovação da loja entra na `v0.4.0-beta.1`.
- `PATCH` muda só o que foi enviado, mas confere o resultado inteiro. `option_groups` e `dietary_tags`, quando enviados, substituem a lista toda; mande o `id` dos grupos e opções que continuam, para não invalidar sacolas já montadas.
- `required` sai de `min_select`. `is_customizable` é escolha da loja (padrão `false`): abre nome do pet, idade e observação, com ou sem grupos de opções.
- Produto que já está em algum pedido não pode ser excluído (409); desative com `is_active: false`.

**Pedidos:** `new` → `confirmed` → `preparing` → `ready` → `completed`. Dá para cancelar em qualquer etapa antes de concluir. A regra está em [`order-status.ts`](packages/shared/src/order-status.ts).

**Fotos:** JPEG, PNG ou WebP de até 3 MB, reconhecidos pelo conteúdo do arquivo. Loja e produto só aceitam foto enviada pela própria loja.

| Erro | Código |
|---|---|
| 400 | `validation_error` |
| 401 | `unauthorized` |
| 403 | `forbidden_origin` |
| 404 | `not_found` |
| 409 | `email_taken`, `slug_taken`, `product_in_use`, `invalid_status_transition` |
| 413 | `payload_too_large` |
| 415 | `unsupported_media_type` |
| 422 | `invalid_image` |

## Antes de publicar

- Limite de requisições, com atenção a login e cadastro, que hoje aceitam tentativas sem limite.
- Proteção no servidor contra pedido enviado em dobro; hoje só a tela trava o segundo toque.
- Site e API no mesmo domínio principal (ex.: `patisco.com.br` e `api.patisco.com.br`); sem isso o cookie do painel não é enviado.
- Conferir o consumo de CPU do login: a conta da senha deve passar do limite do plano gratuito do Workers.
- Verificação de e-mail e recuperação de senha. Hoje o cadastro informa quando um e-mail já tem conta.
- Limpeza das fotos substituídas, que continuam no R2.

## Roadmap

O escopo de cada versão é uma proposta e pode mudar.

| Versão | Entrega | Estado |
|---|---|---|
| `v0.0.1-alpha` | Fundação: regras, benchmark, guia visual e marca | Concluída |
| `v0.1.0-beta.1` | Monorepo, banco D1, API pública e vitrine PWA com três temas, descoberta local, loja e produto | Concluída |
| `v0.2.0-beta.1` | Montagem da encomenda, sacola e pedido estruturado no WhatsApp | Concluída |
| `v0.3.0-beta.1` | Painel da loja: login, cardápio, imagens no R2, pedidos, configurações e QR Code | Concluída |
| `v0.4.0-beta.1` | Conta, perfil do pet e administração | Planejada |
| `v0.5.0-beta` | Pagamento, status do pedido, notificações, avaliações e filtros por porte e idade | Planejada |
| `v0.9.0-beta` | Piloto com lojas reais, segurança, acessibilidade e desempenho | Planejada |
| `v1.0.0` | Lançamento público | Planejada |

## Como contribuir

Todo trabalho sai de uma branch dedicada e entra na `main` por PR revisado. As regras completas estão no [`CLAUDE.md`](CLAUDE.md).
