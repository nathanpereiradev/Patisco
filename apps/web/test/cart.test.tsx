import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { addItem, getCart, parseCart, setCart, type CartItem } from '../src/lib/cart'
import { biscuit, broken, cake, cupcake, mockApi, never, notFound, page, renderApp, store, storeDetail } from './helpers'

const seller = { slug: store.slug, name: store.name }
const cupcakeItem: CartItem = {
  product_id: cupcake.id,
  product_name: cupcake.name,
  quantity: 1,
  options: [],
  pet_name: '',
  pet_age: '',
  notes: '',
}
const cakeItem: CartItem = {
  ...cupcakeItem,
  product_id: cake.id,
  product_name: cake.name,
  options: [{ group_id: 'tamanho', option_ids: ['p'] }],
  pet_name: 'Mel',
}

/** Monta a sacola pelo mesmo caminho do app. */
function fill(...items: CartItem[]) {
  for (const item of items) {
    const result = addItem(getCart(), seller, item)
    if (!result.ok) throw new Error(result.message)
    setCart(result.cart)
  }
}
const saved = () => localStorage.getItem('patisco-cart')

describe('regras da sacola', () => {
  it('soma itens iguais e separa o que tem pet ou opção diferente', () => {
    fill(cakeItem, cakeItem, { ...cakeItem, pet_name: 'Thor' })
    expect(getCart()?.lines.map(({ pet_name, quantity }) => [pet_name, quantity])).toEqual([
      ['Mel', 2],
      ['Thor', 1],
    ])
  })

  it('respeita os limites por item e por pedido', () => {
    fill({ ...cupcakeItem, quantity: 20 })
    expect(addItem(getCart(), seller, cupcakeItem)).toMatchObject({ ok: false, reason: 'limit' })
    fill({ ...cakeItem, quantity: 20 })
    expect(addItem(getCart(), seller, { ...cakeItem, pet_name: 'Thor', quantity: 11 })).toMatchObject({
      ok: false,
      message: 'O pedido aceita até 50 unidades.',
    })
  })

  it.each([
    ['texto quebrado', '{"version":1,'],
    ['versão antiga', JSON.stringify({ version: 0, store: seller, lines: [{ ...cupcakeItem, id: 'a' }] })],
    ['quantidade absurda', JSON.stringify({ version: 1, store: seller, lines: [{ ...cupcakeItem, id: 'a', quantity: 999 }] })],
    ['sem itens', JSON.stringify({ version: 1, store: seller, lines: [] })],
  ])('dado inválido vira sacola vazia: %s', (_, raw) => {
    expect(parseCart(raw)).toBeNull()
  })

  it('apaga do aparelho o que não serve, já na abertura', async () => {
    localStorage.setItem('patisco-cart', '{"version":0}')
    vi.resetModules()
    const fresh = await import('../src/lib/cart')
    expect(fresh.getCart()).toBeNull()
    expect(saved()).toBeNull()
  })

  it('sobrevive a recarregar, sem guardar preço', async () => {
    fill(cakeItem)
    expect(saved()).not.toMatch(/cents|8900/)
    vi.resetModules()
    const fresh = await import('../src/lib/cart')
    expect(fresh.getCart()).toEqual(getCart())
  })
})

describe('atalho +', () => {
  it('põe uma unidade na sacola e mostra o subtotal na barra', async () => {
    mockApi({ '/api/products': () => page([cupcake]) })
    const { user, router } = renderApp('/ofertas')
    await user.click(await screen.findByRole('button', { name: 'Adicionar Cupcake de banana à sacola' }))
    expect((await screen.findAllByRole('link', { name: /1 item · R\$\s14,00/ })).length).toBeGreaterThan(0)
    expect(router.state.location.search).toBe('')
  })

  it('não aparece em produto personalizável nem em encomenda', async () => {
    mockApi({ '/api/products': () => page([cake, { ...cupcake, id: 'kit', availability_type: 'made_to_order', lead_time_hours: 24 }]) })
    renderApp('/ofertas')
    await screen.findByText('2 ofertas')
    expect(screen.queryByRole('button', { name: /^Adicionar/ })).not.toBeInTheDocument()
  })

  it('se o produto tiver escolha obrigatória, abre o montador', async () => {
    mockApi({
      '/api/products': () => page([cupcake]),
      [`/api/products/${cupcake.id}`]: () => ({ data: { ...cupcake, option_groups: cake.option_groups } }),
    })
    const { user, router } = renderApp('/ofertas')
    await user.click(await screen.findByRole('button', { name: /^Adicionar Cupcake/ }))
    await waitFor(() => {
      expect(router.state.location.search).toBe(`?produto=${cupcake.id}`)
    })
    expect(getCart()).toBeNull()
  })

  it('avisa quando não consegue conferir o produto', async () => {
    mockApi({ '/api/products': () => page([cupcake]), [`/api/products/${cupcake.id}`]: broken })
    const { user } = renderApp('/ofertas')
    await user.click(await screen.findByRole('button', { name: /^Adicionar Cupcake/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não deu para adicionar')
  })
})

describe('loja única', () => {
  const tryOther = async () => {
    fill(cupcakeItem)
    mockApi({ '/api/products': () => page([biscuit]) })
    const { user } = renderApp('/ofertas')
    await user.click(await screen.findByRole('button', { name: /^Adicionar Biscoito/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Trocar de loja?' })
    expect(dialog).toHaveTextContent(
      'Sua sacola tem itens de Confeitaria Rabo de Nuvem. Deseja esvaziar a sacola e adicionar de Quintal do Biscoito Torto?',
    )
    return { user, dialog }
  }

  it('manter deixa a sacola como estava', async () => {
    const { user, dialog } = await tryOther()
    await user.click(within(dialog).getByRole('button', { name: 'Manter sacola' }))
    expect(getCart()?.store.slug).toBe(store.slug)
    expect(getCart()?.lines).toHaveLength(1)
  })

  it('esvaziar troca a loja e entra com o item novo', async () => {
    const { user, dialog } = await tryOther()
    await user.click(within(dialog).getByRole('button', { name: 'Esvaziar e adicionar' }))
    expect(getCart()?.store.slug).toBe('biscoito-torto')
    expect(getCart()?.lines.map((line) => line.product_name)).toEqual([biscuit.name])
  })
})

describe('drawer da sacola', () => {
  const openCart = async (overrides: Parameters<typeof mockApi>[0] = {}) => {
    mockApi(overrides)
    const view = renderApp('/ofertas?sacola=aberta')
    return { ...view, drawer: await screen.findByRole('dialog', { name: 'Sacola' }) }
  }

  it('mostra opções, pet e preço, e libera o checkout', async () => {
    fill(cakeItem)
    const { drawer } = await openCart()
    expect(await within(drawer).findByText('Tamanho: Pequeno')).toBeInTheDocument()
    expect(within(drawer).getByText('Para Mel')).toBeInTheDocument()
    expect(await within(drawer).findByRole('link', { name: 'Continuar para o pedido' })).toHaveAttribute('href', '/checkout')
  })

  it('pedido mínimo conta só o subtotal, sem a entrega', async () => {
    // 2 x 14 = 28; com a entrega de 9 e mais um item o mínimo de 40 pareceria perto.
    fill({ ...cupcakeItem, quantity: 2 })
    const { user, drawer } = await openCart()
    expect(await within(drawer).findByText(/Faltam R\$\s12,00 para o pedido mínimo de R\$\s40,00/)).toBeInTheDocument()
    expect(within(drawer).getByRole('button', { name: 'Continuar para o pedido' })).toBeDisabled()
    await user.click(within(drawer).getByRole('button', { name: 'Aumentar' }))
    expect(await within(drawer).findByRole('link', { name: 'Continuar para o pedido' })).toBeInTheDocument()
  })

  it('remove e desfaz, até o último item', async () => {
    fill(cupcakeItem)
    const { user, drawer } = await openCart()
    await user.click(await within(drawer).findByRole('button', { name: /^Remover/ }))
    expect(within(drawer).getByRole('heading', { name: 'Sua sacola está vazia' })).toBeInTheDocument()
    await user.click(within(drawer).getByRole('button', { name: 'Desfazer' }))
    expect(getCart()?.lines).toHaveLength(1)
  })

  it('loja fechada avisa e não avança', async () => {
    fill({ ...cupcakeItem, quantity: 5 })
    const { drawer } = await openCart({ '/api/stores/rabo-de-nuvem': () => ({ data: { ...storeDetail, is_open: false } }) })
    expect(await within(drawer).findByText(/A loja está fechada agora\. Você pode/)).toBeInTheDocument()
    expect(within(drawer).getByRole('button', { name: 'Continuar para o pedido' })).toBeDisabled()
  })

  it('preço ainda carregando segura o avanço', async () => {
    fill(cakeItem)
    const { drawer } = await openCart({ [`/api/products/${cake.id}`]: never })
    expect(within(drawer).getByText('Conferindo os preços com a loja…')).toBeInTheDocument()
    expect(within(drawer).getByRole('button', { name: 'Continuar para o pedido' })).toBeDisabled()
  })

  it('item que saiu do cardápio pede para remover', async () => {
    fill(cakeItem, cupcakeItem)
    const { user, drawer } = await openCart({ [`/api/products/${cupcake.id}`]: notFound })
    expect(await within(drawer).findByText('Saiu do cardápio. Remova para continuar.')).toBeInTheDocument()
    expect(within(drawer).getByRole('button', { name: 'Continuar para o pedido' })).toBeDisabled()
    await user.click(within(drawer).getByRole('button', { name: 'Remover Cupcake de banana' }))
    expect(await within(drawer).findByRole('link', { name: 'Continuar para o pedido' })).toBeInTheDocument()
  })
})
