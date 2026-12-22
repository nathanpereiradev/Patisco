---
name: Patisco
description: Confeitaria de bairro e editorial quente para comidas de pet
colors:
  papel-manteiga: "#FAF6F0"
  superficie: "#FFFFFF"
  superficie-2: "#F3EBE0"
  cacau: "#231B17"
  cacau-suave: "#6B5D54"
  terracota: "#D64D2F"
  goiaba-acao: "#C24327"
  goiaba-acao-hover: "#A93820"
  mel: "#E4A63A"
  verde-folha: "#2D6A4F"
  verde-folha-suave: "#E3EFE7"
  erro: "#A3223A"
  escuro-base: "#161210"
  escuro-superficie: "#211B18"
  escuro-superficie-2: "#2C2420"
  escuro-texto: "#F5EDE4"
  escuro-acao: "#F0785A"
typography:
  display:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.35
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  sheet: "24px"
  full: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
  3xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.goiaba-acao}"
    textColor: "{colors.superficie}"
    typography: "{typography.title}"
    rounded: "{rounded.md}"
    padding: "0 20px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.goiaba-acao-hover}"
  chip:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.cacau}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "0 14px"
    height: "44px"
  chip-selected:
    backgroundColor: "{colors.cacau}"
    textColor: "{colors.papel-manteiga}"
  selo-natural:
    backgroundColor: "{colors.verde-folha-suave}"
    textColor: "{colors.verde-folha}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "4px 8px"
---

# Design System: Patisco

## Overview

**Estrela-guia: "Confeitaria de Bairro & Editorial Quente" (Opção A)**

O Patisco parece o balcão de uma confeitaria de bairro. O papel é quente, a comida está à vista, quem faz tem nome e o preço está escrito. A interface fica quieta para a foto do bolo e o nome do produtor aparecerem.

O uso real é no celular, com uma mão, muitas vezes na rua. Clareza vem antes de decoração: distância, prazo, taxa e preço aparecem sem toque extra.

Creme com terracota é hoje uma combinação comum, então a paleta sozinha não nos distingue. A identidade vem de cinco coisas usadas juntas: títulos em Bricolage Grotesque, foto real de comida, blocos chapados de cor, ícones autorais e a **mordida**.

**Assinatura: a mordida.** É o recorte de dois dentes do logo. Aparece no logo, na etapa concluída da encomenda e em estados vazios. Não vira padrão de fundo nem borda de card.

**Características:**
- Fundo quente, superfícies planas e bordas finas.
- Uma cor de ação por tela.
- Foto de comida como único elemento rico.
- Texto direto, em português do dia a dia.

## Colors

Neutros quentes, com goiaba para agir, mel para celebrar e verde para informar que é natural.

### Tokens CSS

Esta é a fonte de verdade para `apps/web`. No Tailwind, os utilitários apontam para estas variáveis; componentes não usam hexadecimal direto.

```css
:root {
  color-scheme: light;
  --bg: #FAF6F0;
  --surface: #FFFFFF;
  --surface-2: #F3EBE0;
  --text: #231B17;
  --text-muted: #6B5D54;
  --border: #E4D9CC;
  --border-strong: #8C7B70;
  --brand: #D64D2F;
  --action: #C24327;
  --action-hover: #A93820;
  --on-action: #FFFFFF;
  --honey: #E4A63A;
  --on-honey: #231B17;
  --natural: #2D6A4F;
  --natural-soft: #E3EFE7;
  --danger: #A3223A;
  --focus: #231B17;
  --scrim: rgb(35 27 23 / 0.48);
  --shadow-float: 0 8px 24px rgb(35 27 23 / 0.12);
}

:root[data-theme="dark"] {
  color-scheme: dark;
  --bg: #161210;
  --surface: #211B18;
  --surface-2: #2C2420;
  --text: #F5EDE4;
  --text-muted: #B5A598;
  --border: #3A302B;
  --border-strong: #8A7A6F;
  --brand: #D64D2F;
  --action: #F0785A;
  --action-hover: #F59078;
  --on-action: #161210;
  --honey: #E4A63A;
  --on-honey: #231B17;
  --natural: #7DBE9C;
  --natural-soft: #1F3329;
  --danger: #F28B9B;
  --focus: #F5EDE4;
  --scrim: rgb(0 0 0 / 0.6);
  --shadow-float: 0 8px 24px rgb(0 0 0 / 0.4);
}

@media (prefers-color-scheme: dark) {
  :root[data-theme="auto"] {
    color-scheme: dark;
    --bg: #161210;
    --surface: #211B18;
    --surface-2: #2C2420;
    --text: #F5EDE4;
    --text-muted: #B5A598;
    --border: #3A302B;
    --border-strong: #8A7A6F;
    --brand: #D64D2F;
    --action: #F0785A;
    --action-hover: #F59078;
    --on-action: #161210;
    --honey: #E4A63A;
    --on-honey: #231B17;
    --natural: #7DBE9C;
    --natural-soft: #1F3329;
    --danger: #F28B9B;
    --focus: #F5EDE4;
    --scrim: rgb(0 0 0 / 0.6);
    --shadow-float: 0 8px 24px rgb(0 0 0 / 0.4);
  }
}
```

### Temas

| Opção | Valor salvo | Comportamento |
|---|---|---|
| Claro (padrão) | `light` | Usado quando não há escolha salva |
| Escuro | `dark` | Sempre escuro |
| Automático | `auto` | Segue o sistema e muda junto com ele |

A preferência fica em `localStorage`, na chave `patisco-theme`. Um script curto no `<head>` aplica o tema antes da primeira pintura:

```html
<script>
  (function () {
    var theme = 'light'
    try {
      var saved = localStorage.getItem('patisco-theme')
      if (saved === 'dark' || saved === 'auto') theme = saved
    } catch (e) {}
    document.documentElement.dataset.theme = theme
    if (theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.querySelector('meta[name="theme-color"]').content = '#161210'
    }
  })()
</script>
```

A `<meta name="theme-color">` acompanha o `--bg` em uso: o script acima acerta a primeira pintura e o app, as trocas seguintes. São os únicos hexadecimais fora de `tokens.css`, com o manifest do PWA. A troca de tema não é animada.

### Contraste medido (WCAG 2)

| Par | Claro | Escuro |
|---|---|---|
| Texto sobre fundo | 15,72:1 (AAA) | 16,06:1 (AAA) |
| Texto secundário sobre fundo | 5,88:1 (AA) | 7,80:1 (AAA) |
| Texto secundário sobre superfície | 6,33:1 (AA) | 7,13:1 (AAA) |
| Texto do botão sobre ação | 5,09:1 (AA) | 6,68:1 (AA) |
| Ação como link sobre fundo | 4,73:1 (AA) | 6,68:1 (AA) |
| Link sobre `--surface-2` | 5,43:1 com `--action-hover` | 5,46:1 (AA) |
| Verde sobre verde suave | 5,41:1 (AA) | 6,21:1 (AA) |
| Erro sobre fundo | 6,85:1 (AA) | 7,93:1 (AAA) |
| Texto cacau sobre mel | 7,91:1 (AAA) | 7,91:1 (AAA) |

### Regras

- **Regra da Goiaba.** `--brand` (`#D64D2F`) é da marca: logo, ilustração e blocos chapados. Com branco dá 4,23:1, abaixo do AA para texto normal. Botões e links usam `--action`.
- **Link em superfície 2.** No tema claro, `--action` sobre `--surface-2` dá 4,31:1. Ali o link de texto usa `--action-hover`.
- **Regra do Mel.** Mel é preenchimento, sempre com texto cacau. Como texto sobre papel dá 1,99:1 e é proibido. Serve para festa, avaliação e oferta.
- **Regra do Verde.** Verde só informa "natural". Não é cor de sucesso genérico nem de decoração.
- `--border` separa visualmente. Contorno necessário para reconhecer um controle usa `--border-strong`.
- Cor nunca é o único sinal: todo estado tem também texto ou ícone.

## Typography

**Bricolage Grotesque** nos títulos traz personalidade. **Plus Jakarta Sans** na interface garante leitura. A Petz também usa Plus Jakarta Sans, por isso o título em Bricolage é obrigatório nas telas principais.

| Papel | Fonte e peso | Tamanho | Uso |
|---|---|---|---|
| Display | Bricolage 700 | 36px, até 56px no desktop | Uma vez por tela, no máximo |
| Headline | Bricolage 700 | 24px | Seções e nome da loja |
| Title | Jakarta 600 | 17px | Nome de produto e botão |
| Body | Jakarta 400 | 16px | Leitura, até 70 caracteres por linha |
| Label | Jakarta 500 | 14px | Chips, prazo, distância |

- O menor texto é 12px, só para informação secundária. Campos usam 16px ou mais, para o iOS não dar zoom.
- Preço, prazo e quantidade usam `font-variant-numeric: tabular-nums`.
- Só frases com inicial maiúscula. Sem CAIXA ALTA espaçada.
- Fontes hospedadas no próprio domínio, em WOFF2, com `font-display: swap` e fallback de métricas ajustadas, para não deslocar o layout.

## Layout

- Mobile primeiro, a partir de 360px. Margem lateral de 16px; 24px a partir de 768px. Conteúdo até 1120px.
- Espaços em múltiplos de 4px. Dentro do grupo é menor que entre grupos.
- Alvos de toque com 44px ou mais e 8px entre eles.
- Navegação inferior e barra da sacola respeitam `env(safe-area-inset-bottom)`.
- Loja em lista de uma coluna; produto em lista com foto à direita. Grade só quando a foto decide a escolha, como em bolos.
- Toda imagem reserva espaço com `aspect-ratio`: 4:3 em produto, 1:1 em bolo e logo de loja.

## Elevation & Depth

O sistema é plano. A profundidade vem da troca entre `--bg`, `--surface` e `--surface-2` e de bordas de 1px.

`--shadow-float` existe só para o que flutua de verdade: bottom sheet, drawer, menu e barra da sacola. Card em lista não tem sombra.

## Shapes

- 8px em selos, 12px em botões e campos, 16px em cards, 24px no topo do bottom sheet, 999px em chips.
- Raio interno é o externo menos o espaçamento, nunca abaixo de 4px.
- A mordida é a única forma recortada do sistema.

## Components

### Botões
Altura de 48px. Primário em `--action`, secundário com `--border-strong`, terciário só texto. Um primário por tela.
Estados: hover, pressionado, foco (contorno de 2px em `--focus`, afastado 2px), desabilitado com motivo visível, carregando sem mudar a largura.

### Chips de categoria e filtro
Rolagem horizontal com o próximo chip aparecendo cortado. O selecionado inverte para cacau e ganha o ícone de confirmação. Filtros por pet primeiro: espécie, porte, idade e restrição alimentar.

### Card de loja
Logo ou foto do produtor, nome e **uma linha** com nota, distância, prazo e taxa. O tipo é específico: "Confeitaria", "Alimentação natural", "Pet shop". Loja fechada mostra quando abre. Encomenda mostra a antecedência mínima.

### Card de produto e oferta
Foto, nome em até duas linhas e um preço. Oferta mostra o preço anterior riscado e o atual. No máximo dois preços e um selo. O botão de adicionar tem 44px.

### Montagem do bolo
Fica no sheet alto do produto, com quantidade e botão fixos no rodapé. Ordem: grupos de opções da loja (tamanho, sabor, adicionais), depois nome e idade do pet e observação. Data e entrega ficam no checkout, porque valem para o pedido inteiro.

Cada grupo diz a regra ("Escolha 1"), mostra o contador (`0/1`) e se é obrigatório. O preço total fica no botão e muda a cada escolha. O botão continua ativo com escolha pendente: ao tocar, leva ao primeiro grupo que falta, com o aviso em texto e sem vermelho.

Pendente: avisar quando a restrição do pet conflita com um ingrediente. Depende de a loja cadastrar ingredientes.

### Bottom sheet
Usado para filtros, opções curtas e o detalhe do produto com a montagem. Sobe da base, fecha com arraste, toque fora, botão ou Esc. Prende o foco e o devolve ao gatilho. O checkout é uma página, porque tem formulário longo e teclado aberto.

### Sacola
Drawer lateral no desktop e sheet alto no mobile. Uma loja por vez: item de outra loja pede confirmação antes de esvaziar. Remover é um botão visível, com opção de desfazer.

No mobile, a barra da sacola fica acima da navegação, com quantidade e subtotal; no desktop, o mesmo resumo tem lugar fixo no cabeçalho. Preço ainda não conferido aparece como "Calculando", nunca como valor antigo.

### Checkout e confirmação
Uma coluna no mobile; no desktop, resumo ao lado. Só pede endereço em entrega. O botão de envio desabilitado sempre diz o motivo. Na confirmação, o código do pedido é o maior elemento e a mordida aparece uma vez, sem laço.

### Painel da loja
Mesmos tokens e controles da vitrine, em modo de trabalho: nada de cartão de métrica, gráfico ou grade de blocos. Três áreas, Pedidos, Cardápio e Minha loja, na barra inferior do celular e no menu lateral do desktop. No formulário de produto a barra inferior sai, e o botão de salvar fica preso no rodapé.

**Comanda.** O pedido é lido como a comanda do balcão, em uma coluna: código grande, para quando é, itens com quantidade à frente, entrega, pagamento e total. Linha tracejada separa os blocos. Cada comanda tem um botão principal, sempre o próximo passo; cancelar é só texto e pede confirmação.

**Status.** Sempre ícone e texto. "Novo" inverte para cacau, porque pede ação; os demais usam `--surface-2`; "Cancelado" usa `--danger`. Verde continua reservado para "natural".

**Interruptor.** Vale para o que liga e desliga. Ligado é cacau, com o estado também escrito ao lado ou no rótulo.

**QR Code.** Preto no branco nos dois temas, com margem de 4 módulos: a câmera e a impressora vêm antes da paleta.

### Perfil do pet
Proposta nossa, sem base no benchmark. Foto, nome, espécie, porte, nascimento e restrições. Pede só o necessário para a etapa atual e pode ser pulado.

### Selo natural
Ícone de folha e o texto "Natural", em `--natural` sobre `--natural-soft`. Só aparece com critério definido e lista de ingredientes preenchida pela loja. Não promete efeito de saúde.

### Ícones
**Phosphor Icons**, peso `regular`, em 20 ou 24px; `fill` só no item ativo da navegação.

Conjunto autoral, em grade de 24px, traço de 1,5px, pontas redondas e `currentColor`:

| Ícone | Desenho |
|---|---|
| Bolo/festa | Bolo baixo de um andar com vela em forma de osso |
| Petisco | Biscoito redondo com a mordida do logo |
| Alimentação natural | Tigela com folha e pedaço de cenoura |
| Ração | Saco dobrado no topo com três grãos |
| Cão | Cabeça de frente com uma orelha caída |
| Gato | Cabeça de frente com orelhas em ponta e bigode |

Os seis ficam em [`apps/web/src/icons`](apps/web/src/icons/index.tsx). Ícone sem texto ao lado precisa de nome acessível.

### Produto e loja sem foto
Bloco chapado com o desenho autoral da categoria, na mesma proporção da foto: mel em bolos, terracota em petiscos, verde suave em alimentação natural e superfície 2 em ração. Nunca quadrado cinza nem ícone de imagem quebrada. Se a foto real falhar, o bloco volta.

### Estados vazios e carregamento
Vazio diz o que houve e oferece uma ação. O esqueleto tem o tamanho exato do conteúdo final e não brilha.

## Movimento

```css
:root {
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
  --dur-press: 160ms;
  --dur-menu: 180ms;
  --dur-sheet: 360ms;
}

.pressable { transition: transform var(--dur-press) var(--ease-out); }
.pressable:active { transform: scale(0.97); }

@media (prefers-reduced-motion: reduce) {
  .pressable:active { transform: none; }
}
```

- Animação responde a uma ação ou explica uma mudança. Se for só enfeite, sai.
- Menus até 200ms, sheet e drawer até 400ms. A saída é mais rápida que a entrada.
- Só `transform` e `opacity`. Nunca `transition: all`, nem largura, altura ou margem.
- Entrada parte de `scale(0.95)` com opacidade, nunca de `scale(0)`. Menus nascem do gatilho.
- Arraste usa mola com `bounce` de 0,1 a 0,2, pode ser interrompido e considera a velocidade do gesto.
- Hover só com `@media (hover: hover) and (pointer: fine)`.
- Ações por teclado não animam.
- Com `prefers-reduced-motion`, saem deslocamento e escala; fica um fade curto.
- **Zero layout shift:** espaço reservado para imagem, fonte e conteúdo assíncrono. Meta de CLS: 0.
- Um momento de festa permitido: a confirmação da encomenda de aniversário, uma vez e sem laço.

## Marca

| Arquivo | Uso |
|---|---|
| [`brand/logo-mark.svg`](brand/logo-mark.svg) | Símbolo sozinho, a partir de 24px |
| [`brand/logo-full-light.svg`](brand/logo-full-light.svg) | Símbolo e nome em fundo claro |
| [`brand/logo-full-dark.svg`](brand/logo-full-dark.svg) | Símbolo e nome em fundo escuro |
| [`brand/favicon.svg`](brand/favicon.svg) | 16 a 32px; desenho próprio, alinhado à grade de pixels |

O símbolo é uma pata cuja almofada é um petisco mordido. Área livre em volta: a largura de um dedo da pata. Não girar, contornar, aplicar gradiente nem trocar as cores. O nome está convertido em curvas a partir da Bricolage Grotesque (licença OFL 1.1).

## Do's and Don'ts

### Do:
- **Do** mostrar foto real da comida, em luz natural.
- **Do** citar quem faz e de que bairro.
- **Do** mostrar preço, taxa e prazo antes do toque.
- **Do** testar claro, escuro e 360px antes de abrir o PR.

### Don't:
- **Don't** usar carrossel de banners, faixa de cupom ou contagem regressiva falsa.
- **Don't** esconder preço atrás de CEP ou cadastro.
- **Don't** inventar avaliação, número de clientes ou depoimento.
- **Don't** usar emoji como ícone.

### Checklist anti-IA

Tudo precisa estar marcado antes do PR de qualquer tela:

- [ ] Sem gradiente roxo/azul, neon ou mudança de matiz em superfície, botão ou texto.
- [ ] Sem brilho artificial, halo, borda luminosa, vidro fosco ou manchas de cor no fundo.
- [ ] Sem sombra exagerada; card em lista não tem sombra.
- [ ] Sem grade de cards iguais com ícone, título e frase.
- [ ] Sem faixa colorida em um lado de card arredondado.
- [ ] Sem etiqueta pequena em caixa alta acima de título.
- [ ] Sem emoji, estrelinhas ou selo "Novo" sem função.
- [ ] Sem animação em laço, tudo surgindo ao rolar ou hover que amplia card.
- [ ] Sem ilustração 3D genérica nem foto de banco que não seja da loja.
- [ ] Texto sem "revolucione", "descubra a magia" ou "experiência única".
- [ ] Uma cor de ação por tela, com todos os hexadecimais vindos dos tokens.
- [ ] Teste do nome trocado: se a tela servisse a qualquer outro app, falta Patisco nela.
