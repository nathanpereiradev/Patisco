<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo-full-dark.svg">
    <img src="brand/logo-full-light.svg" alt="Patisco" height="64">
  </picture>
</p>

Marketplace de bairro para comidas de pet: bolos de aniversário e encomendas sob medida, petiscos naturais, alimentação natural e ofertas de ração de pet shops próximos.

**Versão atual: `v0.1.0-beta.1`**, em desenvolvimento. A Parte 1 (monorepo, banco e API pública) está em revisão; a vitrine PWA é a Parte 2. Ainda não há versão publicada.

Domínio previsto: `patisco.com.br`

## O produto

- **Para quem tem pet:** encontrar quem faz perto de casa, filtrar por espécie, porte, idade e restrição alimentar, e encomendar com preço, prazo e taxa claros.
- **Para quem produz:** vender por encomenda, com cardápio, antecedência mínima e área de entrega.
- **Para o pet shop de bairro:** divulgar ofertas de ração para quem está por perto.

O Patisco será um PWA pensado primeiro para o celular, instalável sem loja de aplicativos.

## Stack

| Camada | Tecnologia |
|---|---|
| Web/PWA | React, TypeScript, Vite, Tailwind |
| API | Cloudflare Workers, Hono |
| Banco | Cloudflare D1 |
| Imagens | Cloudflare R2 |
| Hospedagem web | Cloudflare Pages |

## Mapa do repositório

```text
Patisco/
├─ apps/
│  ├─ web/            esqueleto React + Vite; a vitrine vem na Parte 2
│  └─ api/            API pública, migrations e seed do D1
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
- [Banco D1](apps/api/migrations/0001_catalogo_inicial.sql) com categorias, lojas, produtos, selos e opções de personalização
- API pública da vitrine, só de leitura
- 116 testes automatizados: 33 em `packages/shared` e 83 em `apps/api`
- CI com lint, typecheck, testes e build em todo PR para a `main`

O binding do R2 está comentado no `wrangler.jsonc`, à espera do upload de imagens.

## Rodar localmente

Precisa de Node 22.19 ou mais novo e pnpm 12. Não precisa de conta na Cloudflare: o banco roda na sua máquina.

```powershell
pnpm install
pnpm db:migrate:local
pnpm db:seed:local
pnpm dev:api
```

A API abre em `http://localhost:8787`. O seed traz lojas fictícias e pode ser aplicado de novo sem duplicar nada.

| Comando | O que faz |
|---|---|
| `pnpm lint` | ESLint em todo o repositório |
| `pnpm typecheck` | TypeScript em todos os pacotes |
| `pnpm test` | Todos os testes; os da API usam um D1 próprio |
| `pnpm build` | Build de todos os pacotes, sem publicar |
| `pnpm dev:web` | Esqueleto web em `http://localhost:5173` |

Para trocar as origens do CORS, copie `apps/api/.env.example` para `apps/api/.env`. Para recomeçar o banco local, pare a API e apague `apps/api/.wrangler/state`.

## API pública

| Rota | Retorno |
|---|---|
| `GET /api/health` | Saúde da API e do D1 |
| `GET /api/categories` | Categorias em ordem |
| `GET /api/stores` | Lojas, com filtros e paginação |
| `GET /api/stores/:slug` | Loja, catálogo por categoria e resumo de ofertas |
| `GET /api/products` | Produtos, com filtros e paginação |
| `GET /api/products/:id` | Produto com grupos e opções de personalização |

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

## Roadmap

O escopo de cada versão é uma proposta e pode mudar.

| Versão | Entrega | Estado |
|---|---|---|
| `v0.0.1-alpha` | Fundação: regras, benchmark, guia visual e marca | Concluída |
| `v0.1.0-beta.1`, Parte 1 | Monorepo, banco D1, API pública, testes e CI | Em revisão |
| `v0.1.0-beta.1`, Parte 2 | Vitrine PWA: tokens, três temas, descoberta local, loja e produto | Próxima |
| `v0.2.0-beta` | Montagem do bolo, conta, perfil do pet, sacola e pedido | Planejada |
| `v0.3.0-beta` | Painel da loja: cardápio, imagens no R2, agenda e pedidos | Planejada |
| `v0.4.0-beta` | Pagamento, status do pedido e notificações | Planejada |
| `v0.5.0-beta` | Avaliações, filtros por porte e idade e PWA offline | Planejada |
| `v0.9.0-beta` | Piloto com lojas reais, segurança, acessibilidade e desempenho | Planejada |
| `v1.0.0` | Lançamento público | Planejada |

## Como contribuir

Todo trabalho sai de uma branch dedicada e entra na `main` por PR revisado. As regras completas estão no [`CLAUDE.md`](CLAUDE.md).
