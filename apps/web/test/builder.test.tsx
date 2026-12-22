import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { getCart } from '../src/lib/cart'
import { cake, mockApi, renderApp } from './helpers'

const add = /^Adicionar à sacola/

async function openBuilder(product = cake, path = `/ofertas?produto=${cake.id}`) {
  mockApi({ [`/api/products/${product.id}`]: () => ({ data: product }) })
  const view = renderApp(path)
  const sheet = await screen.findByRole('dialog', { name: 'Bolos e festas' })
  await within(sheet).findByRole('heading', { name: product.name })
  return { ...view, sheet }
}

describe('montador', () => {
  it('mostra regra, contador, obrigatório e acréscimo, com o controle certo', async () => {
    const { user, sheet } = await openBuilder()
    const size = within(sheet).getByRole('group', { name: /Tamanho/ })
    expect(size).toHaveTextContent('0/1')
    expect(size).toHaveTextContent('Obrigatório')
    expect(within(size).getAllByRole('radio')).toHaveLength(2)
    expect(size).toHaveTextContent('+ R$ 35,00')
    const extras = within(sheet).getByRole('group', { name: /Adicionais/ })
    expect(extras).toHaveTextContent('0/3')
    expect(extras).not.toHaveTextContent('Obrigatório')
    expect(within(extras).getByRole('checkbox', { name: /Vela/ })).toBeInTheDocument()
    await user.click(within(size).getByRole('radio', { name: /Médio/ }))
    expect(size).toHaveTextContent('1/1')
  })

  it('o preço do botão acompanha opção, adicional e quantidade', async () => {
    const { user, sheet } = await openBuilder()
    const button = within(sheet).getByRole('button', { name: add })
    expect(button).toHaveTextContent('R$ 89,00')
    await user.click(within(sheet).getByRole('checkbox', { name: /Vela/ }))
    expect(button).toHaveTextContent('R$ 94,00')
    await user.click(within(sheet).getByRole('radio', { name: /Médio/ }))
    expect(button).toHaveTextContent('R$ 129,00')
    await user.click(within(sheet).getByRole('button', { name: 'Aumentar' }))
    expect(button).toHaveTextContent('R$ 258,00')
  })

  it('incompleto não entra: leva ao primeiro grupo que falta', async () => {
    const { user, sheet } = await openBuilder()
    await user.click(within(sheet).getByRole('button', { name: add }))
    expect(getCart()).toBeNull()
    expect(within(sheet).getByText('Falta escolher 1 opção.')).toBeInTheDocument()
    expect(within(sheet).getByRole('radio', { name: /Pequeno/ })).toHaveFocus()
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
  })

  it('no máximo do grupo, trava o resto e diz por quê', async () => {
    const [size, extras] = cake.option_groups
    if (!size || !extras) throw new Error('Grupos do bolo ausentes.')
    const options = ['a', 'b', 'c'].map((id) => ({ id, name: `Extra ${id}`, price_delta_cents: 0, sort_order: 1 }))
    const { user, sheet } = await openBuilder({ ...cake, option_groups: [size, { ...extras, max_select: 2, options }] })
    await user.click(within(sheet).getByRole('checkbox', { name: 'Extra a' }))
    await user.click(within(sheet).getByRole('checkbox', { name: 'Extra b' }))
    expect(within(sheet).getByRole('checkbox', { name: 'Extra c' })).toBeDisabled()
    expect(within(sheet).getByText(/Limite atingido/)).toBeInTheDocument()
  })

  it('guarda pet e observação dentro do limite, e fecha o sheet', async () => {
    const { user, router, sheet } = await openBuilder()
    await user.click(within(sheet).getByRole('radio', { name: /Pequeno/ }))
    await user.type(within(sheet).getByRole('textbox', { name: /Nome do pet/ }), 'Mel')
    await user.type(within(sheet).getByRole('textbox', { name: /Idade do pet/ }), '3 anos')
    const notes = within(sheet).getByRole('textbox', { name: /Observação/ })
    await user.click(notes)
    await user.paste('x'.repeat(200))
    expect(within(sheet).getByText('140/140')).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: add }))
    await waitFor(() => {
      expect(router.state.location.search).toBe('')
    })
    expect(getCart()?.lines[0]).toMatchObject({
      pet_name: 'Mel',
      pet_age: '3 anos',
      options: [{ group_id: 'tamanho', option_ids: ['p'] }],
    })
  })

  it('edita o item da sacola, já preenchido, e volta para ela', async () => {
    const { user, router, sheet } = await openBuilder()
    await user.click(within(sheet).getByRole('radio', { name: /Pequeno/ }))
    await user.type(within(sheet).getByRole('textbox', { name: /Nome do pet/ }), 'Mel')
    await user.click(within(sheet).getByRole('button', { name: add }))
    await user.click((await screen.findAllByRole('link', { name: /1 item/ }))[0] as HTMLElement)
    const drawer = await screen.findByRole('dialog', { name: 'Sacola' })
    await user.click(await within(drawer).findByRole('link', { name: /^Editar/ }))

    const again = await screen.findByRole('dialog', { name: 'Bolos e festas' })
    expect(within(again).getByRole('radio', { name: /Pequeno/ })).toBeChecked()
    expect(within(again).getByRole('textbox', { name: /Nome do pet/ })).toHaveValue('Mel')
    await user.click(within(again).getByRole('radio', { name: /Médio/ }))
    await user.click(within(again).getByRole('button', { name: /^Salvar alterações · R\$\s124,00/ }))
    await waitFor(() => {
      expect(router.state.location.search).toBe('?sacola=aberta')
    })
    expect(getCart()?.lines).toHaveLength(1)
    expect(getCart()?.lines[0]?.options).toEqual([{ group_id: 'tamanho', option_ids: ['m'] }])
  })
})
