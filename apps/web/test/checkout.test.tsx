import { errorCodeSchema, formatCents, type ErrorCode } from '@patisco/shared'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { addItem, getCart, setCart } from '../src/lib/cart'
import { describeOrderError } from '../src/lib/order-errors'
import { OrderError } from '../src/lib/api'
import { formatPhone } from '../src/lib/phone'
import { earliestSchedule, fromLocalInput, toLocalInput } from '../src/lib/schedule'
import { cake, cupcake, mockApi, never, notFound, renderApp, store, storeDetail } from './helpers'

const HOUR = 3_600_000
const inHours = (hours: number) => toLocalInput(new Date(Date.now() + hours * HOUR))

function fill(product = cupcake, quantity = 3) {
  const result = addItem(null, { slug: store.slug, name: store.name }, {
    product_id: product.id,
    product_name: product.name,
    quantity,
    options: product.option_groups.length > 0 ? [{ group_id: 'tamanho', option_ids: ['p'] }] : [],
    pet_name: 'Mel',
    pet_age: '',
    notes: '',
  })
  if (result.ok) setCart(result.cart)
}

const message = '*Pedido PT-ABC234*\nCliente: Ana\n*Entrega:* Rua das Flores, 10'
const created = (total = 5100) =>
  Response.json(
    {
      data: {
        order: {
          public_code: 'PT-ABC234',
          status: 'new',
          store: { slug: store.slug, name: store.name },
          fulfillment_type: 'delivery',
          payment_method: 'pix',
          scheduled_for: null,
          items: [
            {
              product_id: cupcake.id,
              product_name: cupcake.name,
              quantity: 3,
              unit_base_price_cents: 1400,
              options_total_cents: 0,
              unit_total_cents: 1400,
              line_total_cents: 4200,
              options: [],
              pet_name: 'Mel',
              pet_age: null,
              notes: null,
            },
          ],
          subtotal_cents: total - 900,
          delivery_fee_cents: 900,
          total_cents: total,
          created_at: '2026-12-22T12:00:00.000Z',
        },
        whatsapp_url: `https://wa.me/5511900000001?text=${encodeURIComponent(message)}`,
        whatsapp_message: message,
      },
    },
    { status: 201 },
  )

type Overrides = NonNullable<Parameters<typeof mockApi>[0]>

async function openCheckout(overrides: Overrides = {}) {
  const orders = vi.fn<(url: URL, init?: RequestInit) => unknown>(() => created())
  mockApi({ '/api/orders': orders, ...overrides })
  const view = renderApp('/checkout')
  await screen.findByRole('heading', { level: 1, name: 'Finalizar pedido' })
  return { ...view, orders }
}

type User = Awaited<ReturnType<typeof openCheckout>>['user']

async function fillForm(user: User) {
  await user.type(screen.getByLabelText('Nome'), 'Ana')
  await user.type(screen.getByLabelText('Telefone com DDD'), '11900000000')
  await user.type(screen.getByLabelText('Rua e número'), 'Rua das Flores, 10')
  await user.type(screen.getByLabelText('Bairro'), 'Vila Mariana')
  await user.click(screen.getByRole('radio', { name: 'Pix' }))
}
const send = () => screen.getByRole('button', { name: 'Fazer pedido' })
const ready = () =>
  waitFor(() => {
    expect(send()).toBeEnabled()
  })

describe('estados de borda', () => {
  it('sem sacola, explica e oferece o início', async () => {
    mockApi()
    renderApp('/checkout')
    expect(await screen.findByRole('heading', { level: 1, name: 'Sua sacola está vazia' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voltar ao início' })).toHaveAttribute('href', '/')
  })

  it('confirmação sem pedido nesta aba, idem', async () => {
    mockApi()
    renderApp('/checkout/confirmacao')
    expect(await screen.findByRole('heading', { level: 1, name: 'Nenhum pedido aberto aqui' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voltar ao início' })).toHaveAttribute('href', '/')
  })

  it('confirmação com dado corrompido cai no mesmo estado', async () => {
    sessionStorage.setItem('patisco-last-order', '{"order":1}')
    mockApi()
    renderApp('/checkout/confirmacao')
    expect(await screen.findByRole('heading', { name: 'Nenhum pedido aberto aqui' })).toBeInTheDocument()
  })

  it('não envia enquanto os preços carregam', async () => {
    fill()
    const { orders } = await openCheckout({ [`/api/products/${cupcake.id}`]: never })
    expect(screen.getByText('Conferindo os preços com a loja…')).toBeInTheDocument()
    expect(send()).toBeDisabled()
    // Enter em um campo também envia formulário.
    fireEvent.submit(screen.getByLabelText('Nome'))
    expect(orders).not.toHaveBeenCalled()
  })

  it('não envia com item fora do cardápio, e leva à sacola', async () => {
    fill()
    await openCheckout({ [`/api/products/${cupcake.id}`]: notFound })
    expect(await screen.findByText('Saiu do cardápio: remova.')).toBeInTheDocument()
    expect(send()).toBeDisabled()
    expect(screen.getByRole('link', { name: 'Ajustar na sacola' })).toHaveAttribute('href', '/checkout?sacola=aberta')
  })

  it('não envia com opção que mudou', async () => {
    fill(cake, 1)
    const groups = cake.option_groups.map((group) =>
      group.id === 'tamanho' ? { ...group, options: group.options.filter(({ id }) => id !== 'p') } : group,
    )
    await openCheckout({ [`/api/products/${cake.id}`]: () => ({ data: { ...cake, option_groups: groups } }) })
    expect(await screen.findByText('Opções mudaram: edite.')).toBeInTheDocument()
    expect(screen.getByText(/Ajuste ou remova o item marcado/)).toBeInTheDocument()
    expect(send()).toBeDisabled()
  })

  it('não envia abaixo do mínimo nem com a loja fechada', async () => {
    fill(cupcake, 2)
    const { unmount } = await openCheckout()
    expect(await screen.findByText(/Faltam R\$\s12,00/)).toBeInTheDocument()
    expect(send()).toBeDisabled()
    unmount()
    fill()
    await openCheckout({ '/api/stores/rabo-de-nuvem': () => ({ data: { ...storeDetail, is_open: false } }) })
    expect(await screen.findByText(/A loja está fechada agora/)).toBeInTheDocument()
    expect(send()).toBeDisabled()
  })
})

describe('formulário', () => {
  it('marca o que falta e foca o primeiro campo', async () => {
    fill()
    const { user, orders } = await openCheckout()
    await ready()
    await user.click(send())
    expect(screen.getByLabelText('Nome')).toHaveFocus()
    expect(screen.getByText('Escreva um telefone com DDD.')).toBeInTheDocument()
    expect(screen.getByText('Escreva a rua e o número.')).toBeInTheDocument()
    expect(screen.getByText('Escolha como prefere pagar.')).toBeInTheDocument()
    expect(orders).not.toHaveBeenCalled()
  })

  it('retirada esconde o endereço, zera a taxa e não manda campo de entrega', async () => {
    fill()
    const { user, orders } = await openCheckout()
    await ready()
    await fillForm(user)
    const summary = screen.getByRole('region', { name: 'Resumo' })
    expect(summary).toHaveTextContent('R$ 51,00')
    await user.click(screen.getByRole('radio', { name: /Retirada/ }))
    expect(screen.queryByLabelText('Rua e número')).not.toBeInTheDocument()
    expect(within(summary).getByText('Grátis')).toBeInTheDocument()
    await user.click(send())
    await screen.findByText('PT-ABC234')
    const body = JSON.parse(orders.mock.calls[0]?.[1]?.body as string) as Record<string, unknown>
    expect(body).toMatchObject({ store_id: store.id, fulfillment_type: 'pickup', payment_method: 'pix' })
    expect(Object.keys(body).filter((key) => /delivery|cents|total/.test(key))).toEqual([])
  })

  it('loja que só tem retirada já vem escolhida', async () => {
    fill()
    await openCheckout({
      '/api/stores/rabo-de-nuvem': () => ({ data: { ...storeDetail, delivery_enabled: false, delivery_fee_cents: null } }),
    })
    expect(await screen.findByText(/Esta loja não faz entrega/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Rua e número')).not.toBeInTheDocument()
  })

  it('encomenda exige data e respeita o prazo', async () => {
    fill(cake, 1)
    const { user, orders } = await openCheckout()
    await ready()
    expect(screen.getByText(/antecedência mínima de 48 horas/)).toBeInTheDocument()
    await fillForm(user)
    await user.click(send())
    expect(screen.getByText('Escolha a data e a hora da encomenda.')).toBeInTheDocument()

    const date = screen.getByLabelText('Data e hora')
    fireEvent.change(date, { target: { value: inHours(47) } })
    await user.click(send())
    expect(screen.getByText(/Muito em cima para a encomenda/)).toBeInTheDocument()
    expect(orders).not.toHaveBeenCalled()

    const chosen = inHours(60)
    fireEvent.change(date, { target: { value: chosen } })
    await user.click(send())
    await screen.findByText('PT-ABC234')
    const body = JSON.parse(orders.mock.calls[0]?.[1]?.body as string) as { scheduled_for: string }
    expect(body.scheduled_for).toBe(fromLocalInput(chosen))
  })

  it('pronta entrega: data opcional, mas nunca no passado', async () => {
    fill()
    const { user, orders } = await openCheckout()
    await ready()
    await fillForm(user)
    fireEvent.change(screen.getByLabelText(/Data e hora/), { target: { value: inHours(-2) } })
    await user.click(send())
    expect(screen.getByText('Escolha uma data que ainda não passou.')).toBeInTheDocument()
    expect(orders).not.toHaveBeenCalled()
  })
})

describe('envio', () => {
  it('clique duplo cria um pedido só, com o botão travado', async () => {
    fill()
    const orders = vi.fn(never)
    const { user } = await openCheckout({ '/api/orders': orders })
    await ready()
    await fillForm(user)
    const form = send().closest('form') as HTMLFormElement
    fireEvent.submit(form)
    fireEvent.submit(form)
    expect(await screen.findByRole('button', { name: 'Enviando pedido…' })).toBeDisabled()
    expect(orders).toHaveBeenCalledTimes(1)
  })

  it('erro da API aparece em português, com a sacola intacta', async () => {
    fill()
    const { user } = await openCheckout({
      '/api/orders': () => Response.json({ error: { code: 'store_closed', message: 'x' } }, { status: 409 }),
    })
    await ready()
    await fillForm(user)
    await user.click(send())
    expect(await screen.findByRole('alert')).toHaveTextContent('A loja acabou de fechar')
    expect(getCart()?.lines).toHaveLength(1)
    expect(screen.getByLabelText('Nome')).toHaveValue('Ana')
  })

  it('conexão que cai no envio não promete nada e oferece a loja', async () => {
    fill()
    const { user } = await openCheckout({ '/api/orders': () => Promise.reject(new TypeError('Failed to fetch')) })
    await ready()
    await fillForm(user)
    await user.click(send())
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('o pedido pode ter sido registrado')
    expect(within(alert).getByRole('link')).toHaveAttribute('href', expect.stringContaining('wa.me/5511900000001'))
  })

  it.each(errorCodeSchema.options)('todo código tem mensagem própria, sem jargão: %s', (code: ErrorCode) => {
    const { message: text } = describeOrderError(new OrderError(code))
    expect(text).toMatch(/^[A-ZÀ-Ú].*\.$/)
    expect(text).not.toMatch(/_|erro \d|inválid|API|servidor/i)
  })

  it('leva o erro ao campo certo', () => {
    expect(describeOrderError(new OrderError('schedule_required')).fields).toHaveProperty('scheduled_for')
    expect(describeOrderError(new OrderError('fulfillment_unavailable')).fields).toHaveProperty('fulfillment_type')
    expect(
      describeOrderError(new OrderError('validation_error', [{ field: 'customer_phone', message: 'x' }])).fields,
    ).toEqual({ customer_phone: expect.any(String) as string })
    expect(describeOrderError(new OrderError('invalid_options')).action).toBe('cart')
  })
})

describe('confirmação', () => {
  const order = async (total?: number) => {
    fill()
    const view = await openCheckout({ '/api/orders': () => created(total) })
    await ready()
    await fillForm(view.user)
    await view.user.click(send())
    await screen.findByText('PT-ABC234')
    return view
  }

  it('mostra o código, o link do WhatsApp e copia a mensagem', async () => {
    const { user, router } = await order()
    expect(router.state.location.pathname).toBe('/checkout/confirmacao')
    const link = screen.getByRole('link', { name: 'Enviar pedido no WhatsApp' })
    expect(link).toHaveAttribute('href', expect.stringMatching(/^https:\/\/wa\.me\/5511900000001\?text=/))
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    await user.click(screen.getByRole('button', { name: 'Copiar mensagem' }))
    expect(await screen.findByRole('button', { name: 'Mensagem copiada' })).toBeInTheDocument()
    expect(await navigator.clipboard.readText()).toBe(message)
    await user.click(screen.getByRole('button', { name: 'Copiar código' }))
    expect(await navigator.clipboard.readText()).toBe('PT-ABC234')
  })

  it('esvazia a sacola e não deixa dado pessoal no aparelho', async () => {
    await order()
    await waitFor(() => {
      expect(getCart()).toBeNull()
    })
    expect(JSON.stringify({ ...localStorage })).not.toMatch(/Ana|Flores|90000/)
  })

  it('sobrevive a recarregar a aba e some ao voltar ao início', async () => {
    const { user, unmount } = await order()
    unmount()
    vi.resetModules()
    const fresh = await import('../src/lib/last-order')
    expect(fresh.readLastOrder()?.order.public_code).toBe('PT-ABC234')
    renderApp('/checkout/confirmacao')
    await user.click(await screen.findByRole('link', { name: 'Voltar ao início' }))
    expect(sessionStorage.getItem('patisco-last-order')).toBeNull()
  })

  it('cópia negada mostra o texto para selecionar', async () => {
    const { user } = await order()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('negado'))
    await user.click(screen.getByRole('button', { name: 'Copiar mensagem' }))
    expect(await screen.findByRole('textbox', { name: /Selecione o texto/ })).toHaveValue(message)
  })

  it('avisa se o total mudou no caminho', async () => {
    await order(5500)
    expect(screen.getByText(/o total passou de R\$\s51,00 para R\$\s55,00/)).toBeInTheDocument()
    expect(formatCents(5500)).toBe('R$ 55,00')
  })
})

describe('horário e telefone', () => {
  it('o campo é lido em Brasília, seja qual for o fuso do aparelho', () => {
    expect(fromLocalInput('2027-01-15T18:00')).toBe('2027-01-15T21:00:00.000Z')
    expect(toLocalInput(new Date('2027-01-16T01:30:00Z'))).toBe('2027-01-15T22:30')
    expect(fromLocalInput('')).toBeUndefined()
  })

  it('o mínimo sobe para o próximo quarto de hora', () => {
    const now = new Date('2026-12-22T12:01:00Z')
    expect(earliestSchedule(48, now).toISOString()).toBe('2026-12-24T12:15:00.000Z')
  })

  it.each([
    ['11', '(11'],
    ['119', '(11) 9'],
    ['1133334444', '(11) 3333-4444'],
    ['11900000000', '(11) 90000-0000'],
    ['+55 11 90000-0000', '(11) 90000-0000'],
    ['5511900000000', '(11) 90000-0000'],
    ['55987654321', '(55) 98765-4321'],
  ])('máscara: %s', (typed, shown) => {
    expect(formatPhone(typed)).toBe(shown)
  })
})
