import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { cake, mockApi, never, page, renderApp, storeDetail } from './helpers'

const whatsapp = { name: 'Falar com a loja no WhatsApp' }

describe('página da loja', () => {
  it('abre pela URL curta, com regras de entrega, cardápio e WhatsApp', async () => {
    mockApi()
    renderApp('/rabo-de-nuvem')
    expect(await screen.findByRole('heading', { level: 1, name: storeDetail.name })).toBeInTheDocument()
    expect(screen.getByText('R$ 40,00')).toBeInTheDocument()
    expect(screen.getByText('48 horas antes')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Bolos e festas' })).toBeInTheDocument()
    expect(screen.getByRole('link', whatsapp)).toHaveAttribute(
      'href',
      expect.stringContaining('https://wa.me/5511900000001'),
    )
  })

  it('loja inexistente ou oculta mostra o 404, com saída', async () => {
    mockApi()
    renderApp('/loja-pausada')
    expect(await screen.findByRole('heading', { name: 'Não achamos essa loja' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver as lojas' })).toHaveAttribute('href', '/')
  })

  it('endereço que não pode ser de loja nem chega à API', async () => {
    const api = mockApi()
    renderApp('/Loja_Inválida')
    expect(await screen.findByRole('heading', { name: 'Não achamos essa loja' })).toBeInTheDocument()
    expect(api.calls.filter((url) => url.pathname.startsWith('/api/stores/'))).toHaveLength(0)
  })

  it('/ofertas e /buscar nunca são tratadas como loja', async () => {
    const api = mockApi()
    const { router } = renderApp('/ofertas')
    await screen.findByRole('heading', { level: 1, name: 'Ofertas' })
    await router.navigate('/buscar')
    await screen.findByRole('heading', { level: 1, name: 'Buscar' })
    expect(api.calls.filter((url) => url.pathname.startsWith('/api/stores/'))).toHaveLength(0)
  })
})

describe('detalhe do produto', () => {
  it('fora da loja, abre sem depender da resposta da loja e leva até ela', async () => {
    mockApi({ '/api/stores/rabo-de-nuvem': never })
    renderApp(`/ofertas?produto=${cake.id}`)
    const sheet = await screen.findByRole('dialog', { name: 'Bolos e festas' })
    expect(within(sheet).getByRole('heading', { name: cake.name })).toBeInTheDocument()
    expect(within(sheet).getByRole('link', { name: /Visitar loja/ })).toHaveAttribute('href', '/rabo-de-nuvem')
  })

  it('na página da própria loja, não repete o link para ela', async () => {
    mockApi()
    renderApp(`/rabo-de-nuvem?produto=${cake.id}`)
    const sheet = await screen.findByRole('dialog', { name: 'Bolos e festas' })
    expect(within(sheet).queryByRole('link', { name: /Visitar loja/ })).not.toBeInTheDocument()
  })

  it('abre pelo card, vai para a URL e fechar volta, mantendo os filtros', async () => {
    mockApi({ '/api/products': () => page([cake]) })
    const { user, router } = renderApp('/?species=dog')
    await user.click(await screen.findByRole('link', { name: /^Bolo de cenoura/ }))
    expect(router.state.location.search).toBe(`?species=dog&produto=${cake.id}`)
    const sheet = await screen.findByRole('dialog', { name: 'Bolos e festas' })
    await user.click(within(sheet).getByRole('button', { name: 'Fechar' }))
    await waitFor(() => {
      expect(router.state.location.search).toBe('?species=dog')
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('produto que não existe mais explica e deixa voltar', async () => {
    mockApi()
    const { user, router } = renderApp('/?produto=sumiu')
    expect(await screen.findByRole('heading', { name: 'Este produto saiu do cardápio' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Voltar para a vitrine' }))
    expect(router.state.location.search).toBe('')
  })
})
