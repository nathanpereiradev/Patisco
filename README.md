<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo-full-dark.svg">
    <img src="brand/logo-full-light.svg" alt="Patisco" height="64">
  </picture>
</p>

Marketplace de bairro para comidas de pet: bolos de aniversário e encomendas sob medida, petiscos naturais, alimentação natural e ofertas de ração de pet shops próximos.

**Versão atual: `v0.0.1-alpha`** (fundação de design e regras; ainda não há aplicativo)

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
│  ├─ web/            PWA (planejado)
│  └─ api/            API (planejado)
├─ packages/
│  └─ shared/         tipos, validação e regras comuns (planejado)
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

Ainda não há comandos de instalação, desenvolvimento ou teste. Eles entram na `v0.1.0-alpha`.

## Roadmap

O escopo de cada versão é uma proposta e pode mudar.

| Versão | Entrega | Estado |
|---|---|---|
| `v0.0.1-alpha` | Fundação: regras, benchmark, guia visual e marca | Em revisão |
| `v0.1.0-alpha` | Monorepo, lint, testes, typecheck, build e CI | Planejada |
| `v0.2.0-alpha` | Base da interface: tokens, três temas, componentes e ícones autorais | Planejada |
| `v0.3.0-alpha` | Descoberta local: endereço, lojas, categorias e filtros por pet | Planejada |
| `v0.4.0-alpha` | Página da loja, produto e montagem do bolo | Planejada |
| `v0.5.0-alpha` | Conta, perfil do pet, sacola e pedido | Planejada |
| `v0.6.0-alpha` | Painel da loja: cardápio, agenda e pedidos | Planejada |
| `v0.7.0-beta` | Beta do MVP: pagamento, status do pedido e notificações | Planejada |
| `v0.8.0-beta` | Ofertas de ração, avaliações e PWA offline | Planejada |
| `v0.9.0-beta` | Piloto com lojas reais, segurança, acessibilidade e desempenho | Planejada |
| `v1.0.0` | Lançamento público | Planejada |

## Como contribuir

Todo trabalho sai de uma branch dedicada e entra na `main` por PR revisado. As regras completas estão no [`CLAUDE.md`](CLAUDE.md).
