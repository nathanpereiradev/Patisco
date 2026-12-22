# Benchmark e referências

Pesquisa feita em 22/12/2026, abrindo os sites no navegador. Números e preços são um retrato desse dia.

## Resumo

Nas páginas vistas, bolo de pet é item de prateleira, com marca e peso fixo. Não apareceu escolha de sabor, tamanho, nome do pet ou data. A vertical Pets do iFood não tem categoria de confeitaria nem de alimentação natural.

O espaço do Patisco é juntar a **descoberta local do iFood** com a **encomenda artesanal** que os sites de pet não oferecem.

## Concorrentes

### iFood

Páginas: [início](https://www.ifood.com.br), [Pets](https://www.ifood.com.br/petshop), restaurantes e um item com montagem.

- **Descoberta local:** endereço no topo, categorias ilustradas e lista de lojas. Cada loja mostra nota, tipo, distância, prazo e taxa.
- **Filtros:** ordenar, entrega grátis, distância e outros, em chips.
- **Oferta:** preço anterior riscado, preço atual, percentual, prazo e taxa da loja no mesmo card.
- **Montagem:** modal com regra ("Escolha 4 opções"), contador `0/4`, aviso "Obrigatório", acréscimo por opção e preço dentro do botão, que fica desabilitado até completar.
- **Pets:** Ofertas, Entrega Rápida, Cães, Gatos, Outros Pets, Antipulgas, Farma Pet, Rações e Petiscos.

**Aproveitar:** a linha de dados do card, os grupos com regra e contador e o preço no botão.
**Não copiar:** pet shop rotulado como "Mercado", texto promocional dentro da foto e lista longa de opções sem agrupamento.

### Cobasi

Páginas: [início](https://www.cobasi.com.br) e [ração para cachorro](https://www.cobasi.com.br/c/cachorro/racao).

- 12 banners no carrossel e 11.324px de altura na home, em janela de 390px.
- Filtros: marca, porte, idade, raça, tipo, peso e corante.
- Chips de atalho no topo da categoria, como "Ração para Filhote".
- Cards com "a partir de", preço anterior, preço atual, desconto e "Compra Programada".

**Aproveitar:** atalhos em chips no topo da categoria.
**Não copiar:** carrossel de banners, faixas de cupom empilhadas e texto longo de SEO antes dos produtos.

### Petlove

Páginas: [início](https://www.petlove.com.br), [bolos e chocolates](https://www.petlove.com.br/cachorro/petiscos-e-ossos/bolos-e-chocolates) e um bolo de aniversário.

- 528 links na home.
- "Bolos e Chocolates" tinha 3 produtos. O card pedia CEP para mostrar disponibilidade e não exibia preço.
- O bolo aberto só tinha a opção de 235 g e estava indisponível.
- Filtros da categoria: marca, indicação, idade, sabor, transgênico, preço, desconto e avaliação.
- Categorias da home com ilustração de traço próprio.

**Aproveitar:** localização cedo no fluxo e ilustração com identidade.
**Não copiar:** preço escondido atrás do CEP, megamenu e filtros empurrando os produtos para baixo.

### Petz

Páginas: [início](https://www.petz.com.br), [ração](https://www.petz.com.br/cachorro/racao) e [bolos e chocolates](https://www.petz.com.br/cachorro/petiscos-e-ossos/bolos-e-chocolates).

- 603 links na home.
- Bolos de aniversário industrializados de 70 a 235 g, entre R$ 22,99 e R$ 41,99.
- Filtros mais completos do grupo: porte, idade, raça, sabor, formato, corante, transgênico e indicação (hipoalergênica, renal, castrados, controle de peso, entre outras).
- Botão `+` sobre a foto adiciona direto do card.
- Usa Plus Jakarta Sans, a mesma fonte de interface escolhida para o Patisco.

**Aproveitar:** filtro pela necessidade do pet e adição direta pelo card.
**Não copiar:** até três preços por card e o visual frio de catálogo.

## O que isso decide no Patisco

| Decisão | Motivo |
|---|---|
| Tipo de loja específico no card | "Mercado" não diz nada sobre quem faz bolo |
| Espécie, porte, idade e restrição como filtros principais | São os critérios que se repetem nos sites de pet |
| Preço sempre visível | A falta dele trava a comparação |
| Montagem em etapas, com preço ao vivo | Nenhum site de pet visto oferece |
| Sem carrossel de banners | Ocupa a primeira tela sem ajudar a escolher |
| Título em Bricolage Grotesque | A fonte de interface sozinha não nos diferencia da Petz |

## Referências de UI escolhidas

São padrões para reimplementar com os nossos tokens. Nada foi comprado, instalado ou copiado.

| Referência | Padrão | Uso no Patisco |
|---|---|---|
| [Refero: GRAZA](https://styles.refero.design/style/f2a84e0f-cf77-41fa-ade0-b062a3a42495) | Neutro quente, cor viva em blocos inteiros, borda fina, quase sem sombra | Direção geral de superfície e cor |
| [Refero: Faire](https://styles.refero.design/style/6fb648be-cc69-4a84-a798-9f0f006922a0) | Interface quieta; a foto do lojista traz o calor | Card e página de loja |
| [Craftwork: Temper](https://craftwork.design/product/temper) | Seletor que muda produto e valor juntos | Tamanho e porções do bolo |
| [React Bits: Stepper](https://reactbits.dev/c/components/stepper) | Fluxo em etapas com indicador | Etapas da encomenda |
| [React Bits: Swipe Row](https://reactbits.dev/c/micro/swipe-row) | Linha que abre ações com arraste | Remover item da sacola, com botão equivalente |
| [React Bits: Glide Select](https://reactbits.dev/c/micro/glide-select) | Destaque que desliza entre opções | Ordenação e filtros curtos |
| [Framer: ilustrações vetoriais](https://www.framer.com/marketplace/vectors/categories/illustrations/) | Desenho simples de traço manual | Direção para estados vazios autorais |

Bottom sheet e drawer da sacola não tiveram referência adequada nessas fontes. A especificação está no [`DESIGN.md`](../DESIGN.md).

### Descartado

- **[Cult UI Pro](https://pro.cult-ui.com/templates)** (templates, hero e ilustrações): catálogo voltado a SaaS e IA.
- **[Craftwork](https://craftwork.design/templates)**, no geral: predominam painéis, portfólios e SaaS.
- **[React Bits](https://reactbits.dev/)**: fundos animados, vidro, brilho, inclinação 3D e texto animado. Pesam no celular e não ajudam a comprar.
- **[Framer: componentes](https://www.framer.com/marketplace/components/)**: carrosséis com profundidade, crachás com física e cursores.

### Alerta sobre a paleta

O Refero descreve ElevenLabs, Cursor, Intercom e Claude como creme ou pergaminho. Fundo creme com acento quente, sozinho, já parece genérico. O `DESIGN.md` compensa com tipografia, foto real, ícones próprios e a mordida.

## Limitações

- **iFood:** bloqueou o navegador automatizado (403). Foi visto no Chrome, depois de verificação humana feita pelo responsável do projeto, e só no desktop.
- **Perfil do pet:** não foi inspecionado em nenhum site, porque exigiria conta ou login. O que está no `DESIGN.md` é proposta nossa.
- **Cobasi, Petlove e Petz:** vistos em janela de 390px com navegador de desktop, não em celular real. A Petlove cortou conteúdo nessa largura, o que pode não acontecer em um aparelho. A ração da Petz foi vista em 1280px.
- **Petz:** na primeira visita, ícones e carrosséis da home não carregaram, então os banners dela não foram avaliados.
- **Referências de UI:** avaliadas pelas páginas públicas, sem acesso ao conteúdo pago nem teste de desempenho.
