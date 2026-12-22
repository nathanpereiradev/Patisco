import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { OrderStatus } from '@patisco/shared'
import { page } from './helpers'
import { bodyOf, failure, openPanel, order } from './merchant-helpers'

type Call = (url: URL, init?: RequestInit) => unknown
const statusPath = '/api/merchant/orders/pedido-1/status'

describe('pedidos', () => {
  it('mostra a comanda completa', async () => {
    openPanel('/painel')
    const ticket = within(await screen.findByRole('article', { name: 'Pedido PT-ABC234' }))
    for (const text of ['Novo', 'Ana Teste', '(11) 90000-0000', 'Rua das Flores, 10', 'Vila Mariana, Apto 12', 'Pix']) {
      expect(ticket.getByText(text)).toBeVisible()
    }
    expect(ticket.getByText(/sexta-feira, 15 de janeiro, às 18:00/)).toBeVisible()
    expect(ticket.getByText('Médio', { exact: false })).toHaveTextContent('Tamanho: Médio')
    expect(ticket.getByText('Mel, 3 anos')).toBeVisible()
    expect(ticket.getByText('Sem vela')).toBeVisible()
    expect(ticket.getByText('Tocar o interfone')).toBeVisible()
    const chat = ticket.getByRole('link', { name: 'Falar com o cliente' })
    expect(chat).toHaveAttribute('href', expect.stringContaining('https://wa.me/5511900000000?text='))
    expect(decodeURIComponent(chat.getAttribute('href') ?? '')).toContain('PT-ABC234')
    expect(chat).toHaveAttribute('target', '_blank')
    expect(chat).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('filtra por status na URL', async () => {
    const { user, to, router } = openPanel('/painel', {
      '/api/merchant/orders': (url) => page(url.searchParams.get('status') ? [] : [order]),
    })
    await user.click(await screen.findByRole('button', { name: 'Prontos' }))
    expect(await screen.findByText('Nada nesta etapa')).toBeVisible()
    expect(to('/api/merchant/orders').at(-1)?.searchParams.get('status')).toBe('ready')
    expect(router.state.location.search).toBe('?status=ready')
  })

  it('avança do novo ao concluído com os passos do contrato', async () => {
    let status: OrderStatus = 'new'
    const sent: unknown[] = []
    const { user } = openPanel('/painel', {
      '/api/merchant/orders': () => page([{ ...order, status }]),
      [statusPath]: (_url, init) => {
        status = bodyOf(init).status as OrderStatus
        sent.push(status)
        return { data: { ...order, status } }
      },
    })
    for (const name of ['Confirmar pedido', 'Começar o preparo', 'Marcar como pronto', 'Concluir pedido']) {
      await user.click(await screen.findByRole('button', { name }))
    }
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Cancelar pedido' })).not.toBeInTheDocument()
    })
    expect(sent).toEqual(['confirmed', 'preparing', 'ready', 'completed'])
  })

  it('só cancela depois de confirmar', async () => {
    const patch = vi.fn<Call>(() => ({ data: { ...order, status: 'cancelled' } }))
    const { user } = openPanel('/painel', { [statusPath]: patch })
    await user.click(await screen.findByRole('button', { name: 'Cancelar pedido' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Cancelar este pedido?' }))
    await user.click(dialog.getByRole('button', { name: 'Manter pedido' }))
    expect(patch).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Cancelar pedido' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancelar pedido' }))
    await waitFor(() => {
      expect(bodyOf(patch.mock.calls[0]?.[1])).toEqual({ status: 'cancelled' })
    })
  })

  it('em conflito, avisa e mostra o status de verdade', async () => {
    let status: OrderStatus = 'new'
    const { user } = openPanel('/painel', {
      '/api/merchant/orders': () => page([{ ...order, status }]),
      [statusPath]: () => {
        status = 'ready'
        return failure(409, 'invalid_status_transition')
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Confirmar pedido' }))
    expect(await screen.findByText(/mudou em outro lugar/)).toBeVisible()
    expect(await screen.findByRole('button', { name: 'Concluir pedido' })).toBeVisible()
  })

  it('atualiza a lista e carrega a próxima página', async () => {
    const second = { ...order, id: 'pedido-2', public_code: 'PT-XYZ789' }
    const { user, to } = openPanel('/painel', {
      '/api/merchant/orders': (url) => page([url.searchParams.get('page') === '2' ? second : order], 21),
    })
    await user.click(await screen.findByRole('button', { name: 'Ver mais' }))
    expect(await screen.findByText('PT-XYZ789')).toBeVisible()
    const before = to('/api/merchant/orders').length
    await user.click(screen.getByRole('button', { name: 'Atualizar' }))
    await waitFor(() => {
      expect(to('/api/merchant/orders').length).toBeGreaterThan(before)
    })
  })
})
