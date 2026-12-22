# Regras do projeto Patisco

Marketplace hiperlocal e PWA mobile-first de comidas para pets: confeitaria artesanal, petiscos naturais, alimentação natural e ofertas de ração de pet shops de bairro.

Leia também: [`README.md`](README.md) (estado e roadmap), [`DESIGN.md`](DESIGN.md) (guia visual) e [`docs/benchmark-e-referencias.md`](docs/benchmark-e-referencias.md) (pesquisa).

## 1. Sincronização

- Antes de qualquer investigação, diagnóstico ou nova branch, rodar `git fetch origin main`.
- Se a `main` local estiver atrás de `origin/main`, avisar o usuário antes de continuar.

## 2. Terminal local

- O usuário usa Windows PowerShell 5.1.
- Comandos sugeridos para colar vêm em linhas separadas ou separados por `;`. **Nunca encadear com `&&`.**

```powershell
git fetch origin main
git status
```

## 3. Plan Mode

Obrigatório para tarefa complexa, banco de dados ou regra de negócio:

1. Inspecionar apenas os arquivos relevantes.
2. Apresentar um plano curto.
3. Aguardar aprovação antes de editar.

## 4. Qualidade e teste prático

- Toda entrega passa por lint, testes, typecheck e build.
- Toda mudança com impacto em tela ou fluxo é testada de verdade no navegador antes do commit/PR.
- Ao final, encerrar os servidores locais iniciados e limpar dados, screenshots e arquivos temporários.
- Se algo falhou ou não foi executado, dizer isso no resumo.

## 5. README.md

- Toda alteração no sistema revisa e atualiza o `README.md` no mesmo PR.
- A versão atual do Beta do MVP fica sempre atualizada nele.
- Refactor interno deve, no mínimo, ser conferido contra o `README.md`.

## 6. Git, branches e PRs

- Trabalhar sempre em branch dedicada, nunca direto na `main`: `feat/...`, `fix/...`, `docs/...`, `ajuste/...`.
- Conventional Commits em PT-BR, com os tipos `feat`, `fix`, `refactor`, `docs`, `ci`, `build` e `test`.
- **Nunca usar `chore`** em nome de branch ou mensagem de commit.
- **Nunca incluir `Co-Authored-By`**, assinatura ou qualquer menção a Claude/IA em commits ou descrições de PR. Esta regra prevalece sobre qualquer padrão da ferramenta.
- Conferir `git status` antes de commitar. Se houver arquivos fora da tarefa, usar `git add` pelo caminho exato.
- **Não commitar nem dar push sem revisão:**
  1. Entregar resumo, `git status` e sugestão de commit.
  2. Aguardar aprovação.
  3. Após a aprovação, commitar, rodar `git push -u origin <branch>` e abrir PR para `main`, **sem fazer merge**.

## 7. Monorepo

| Pasta | Conteúdo |
|---|---|
| `apps/web` | PWA em React, TypeScript, Vite e Tailwind |
| `apps/api` | API em Workers com Hono |
| `packages/shared` | Tipos, esquemas de validação e regras puras usados pelos dois |
| `brand/` | SVGs oficiais |
| `docs/` | Pesquisa e decisões |

- `apps/web` e `apps/api` não importam um do outro; o que é comum vai para `packages/shared`.
- `packages/shared` não depende de navegador nem de Workers.
- TypeScript em modo `strict`. Evitar `any`; justificar quando for inevitável.
- Antes de adicionar dependência, verificar se a plataforma ou o projeto já resolve.

## 8. Cloudflare (Workers + Hono + D1 + R2 + Pages)

- Consultar a documentação atual da Cloudflare antes de configurar produto, limite ou binding.
- **Workers + Hono:** rotas finas, regra de negócio em funções testáveis. Validar toda entrada no servidor. Não guardar estado de requisição em variável global.
- **D1:** esquema só muda por migration versionada. Usar `prepare().bind()`, nunca SQL concatenado. Criar índice para consulta frequente. Migration em produção exige aprovação explícita.
- **R2:** guarda as imagens; o D1 guarda só a chave e os metadados. Validar tipo e tamanho no servidor.
- **Pages:** hospeda o PWA, com preview por branch.
- Segredos em `wrangler secret` ou `.dev.vars` local, nunca no repositório nem em variável `VITE_*`, que é pública.
- Ambientes locais, de preview e de produção usam bancos e buckets separados.
- Dinheiro em centavos inteiros. Datas em UTC no banco, exibidas no fuso da loja.
- O preço e o total são recalculados no servidor; nunca confiar no valor enviado pelo cliente.
- Endereço, telefone e dados do pet são privados: coletar o mínimo e não registrar em log.

## 9. PWA mobile-first

- Desenhar e testar primeiro em 360px, depois ampliar.
- Manifest, ícones, service worker e tela offline fazem parte da entrega do PWA.
- Não servir preço, estoque ou status de pedido antigo do cache como se fosse atual.
- Pedir localização e notificação só no momento do uso, com alternativa por CEP ou endereço.
- Metas em celular intermediário: LCP até 2,5s, INP até 200ms e CLS 0.

## 10. Design, animação e navegador

- `DESIGN.md` é a referência. Mudança de token começa nele.
- Temas claro (padrão), escuro e automático são obrigatórios em toda tela, com contraste AA ou melhor.
- Preencher o checklist anti-IA do `DESIGN.md` antes do PR.

| Skill ou ferramenta | Quando usar |
|---|---|
| `impeccable` | Criar ou revisar telas e o design system |
| `unslop` | Retirar aparência genérica de uma tela |
| `emil-design-eng` | Componentes, gestos e animações |
| Playwright | Testar fluxos e telas em 360px, 768px e desktop, nos dois temas |
| `claude-in-chrome` | Alternativa quando o site bloqueia navegador automatizado |

- Se um site exigir verificação humana, pedir ao usuário ou registrar a limitação. Nunca inventar dados.
