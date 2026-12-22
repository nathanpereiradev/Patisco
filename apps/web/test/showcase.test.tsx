import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { setPlace } from '../src/lib/place'
import { broken, kibble, mockApi, never, page, renderApp, store } from './helpers'

describe('início', () => {
  it('mostra o esqueleto e depois lojas e ofertas com preço atual e anterior', async () => {
    mockApi()
    renderApp()
    expect(screen.getByText('Carregando lojas e ofertas')).toBeInTheDocument()

    const storeLink = await screen.findByRole('link', { name: /Confeitaria Rabo de Nuvem.*Aberta.*Entrega R\$\s9,00/ })
    expect(storeLink).toHaveAttribute('href', '/rabo-de-nuvem')
    const offer = screen.getByRole('link', { name: /Ração para cão adulto/ })
    expect(offer).toHaveTextContent('R$ 159,90')
    expect(within(offer).getByText('R$ 189,90').tagName).toBe('S')
    expect(offer).toHaveTextContent('15% menos')
  })

  it('no erro, "Tentar novamente" busca de novo e recupera a tela', async () => {
    let healthy = false
    mockApi({ '/api/stores': () => (healthy ? page([store]) : broken()) })
    const { user } = renderApp()
    const retry = await screen.findByRole('button', { name: 'Tentar novamente' }, { timeout: 3000 })
    healthy = true
    await user.click(retry)
    expect(await screen.findByRole('heading', { name: 'Lojas de bairro' })).toBeInTheDocument()
  })

  it('sem internet, explica em vez de carregar para sempre, e se recupera quando ela volta', async () => {
    let connected = false
    mockApi({
      '/api/stores': () => (connected ? page([store]) : Promise.reject(new TypeError('Failed to fetch'))),
    })
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    renderApp()
    expect(await screen.findByRole('heading', { name: 'Você está sem internet' })).toBeInTheDocument()

    connected = true
    onLine.mockReturnValue(true)
    window.dispatchEvent(new Event('online'))
    expect(await screen.findByRole('heading', { name: 'Lojas de bairro' })).toBeInTheDocument()
  })

  it('resposta fora do contrato vira erro, nunca preço errado', async () => {
    mockApi({ '/api/products': () => page([{ ...kibble, price_cents: 'grátis' }]) })
    renderApp()
    expect(await screen.findByRole('alert', undefined, { timeout: 3000 })).toHaveTextContent('Não deu para carregar')
  })
})

describe('busca e filtros', () => {
  it('espera a pessoa parar de digitar e faz uma busca só', async () => {
    const api = mockApi()
    const { user, router } = renderApp('/buscar')
    await screen.findByText('1 produto')
    await user.type(screen.getByRole('textbox', { name: /Buscar/ }), 'Ração')
    await waitFor(() => {
      expect(router.state.location.search).toBe('?q=Ra%C3%A7%C3%A3o')
    })
    await waitFor(() => {
      const searches = api.to('/api/products').flatMap((url) => url.searchParams.get('q') ?? [])
      expect(searches).toEqual(['racao'])
    })
  })

  it('combina espécie, modalidade e selo na mesma consulta', async () => {
    const api = mockApi()
    const { user } = renderApp()
    await user.click(screen.getByRole('button', { name: 'Cão' }))
    await user.click(screen.getByRole('button', { name: /Filtros e ordem/ }))
    const sheet = await screen.findByRole('dialog', { name: 'Filtros e ordem' })
    await user.click(within(sheet).getByRole('button', { name: 'Sob encomenda' }))
    await user.click(within(sheet).getByRole('button', { name: 'Sem corantes' }))
    await waitFor(() => {
      const last = api.to('/api/products').at(-1)?.searchParams
      expect(Object.fromEntries(last ?? [])).toMatchObject({
        species: 'dog',
        availability: 'made_to_order',
        dietary: 'sem-corantes',
      })
    })
    expect(await within(sheet).findByRole('button', { name: 'Ver 1 produto' })).toBeInTheDocument()
  })

  it('vazio oferece limpar, e limpar volta à vitrine', async () => {
    mockApi({ '/api/products': (url) => page(url.searchParams.has('species') ? [] : [kibble]) })
    const { user, router } = renderApp('/?species=cat')
    await user.click(await screen.findByRole('button', { name: 'Limpar filtros' }))
    expect(router.state.location.search).toBe('')
    expect(await screen.findByRole('heading', { name: 'Lojas de bairro' })).toBeInTheDocument()
  })

  it('bairro escolhido entra na consulta e pode ser desfeito no vazio', async () => {
    const api = mockApi({ '/api/products': (url) => page(url.searchParams.has('city') ? [] : [kibble]) })
    setPlace({ city: 'Campinas', neighborhood: 'Cambuí' })
    const { user } = renderApp('/ofertas')
    await user.click(await screen.findByRole('button', { name: 'Ver todos os bairros' }))
    expect(await screen.findByText('1 oferta')).toBeInTheDocument()
    expect(api.to('/api/products')[0]?.searchParams.get('neighborhood')).toBe('Cambuí')
    expect(localStorage.getItem('patisco-place')).toBeNull()
  })

  it('/ofertas pede só ofertas, do maior desconto para o menor', async () => {
    const api = mockApi()
    renderApp('/ofertas')
    expect(await screen.findByText('1 oferta')).toBeInTheDocument()
    const params = api.to('/api/products')[0]?.searchParams
    expect(params?.get('offers_only')).toBe('true')
    expect(params?.get('sort')).toBe('discount')
  })
})

describe('foto do produto', () => {
  it('sem foto, usa o desenho da categoria', async () => {
    mockApi({ '/api/products': () => page([kibble]) })
    renderApp('/ofertas')
    const card = await screen.findByRole('link', { name: /Ração para cão adulto/ })
    expect(within(card).getByTestId('placeholder')).toHaveAttribute('data-category', 'racoes-ofertas')
  })

  it('com foto, mostra a foto; se ela falhar, volta ao desenho', async () => {
    mockApi({ '/api/products': () => page([{ ...kibble, image_url: 'https://fotos.example/racao.jpg' }]) })
    renderApp('/ofertas')
    const card = await screen.findByRole('link', { name: /Ração para cão adulto/ })
    const image = card.querySelector('img')
    expect(image).toHaveAttribute('src', 'https://fotos.example/racao.jpg')
    if (image) fireEvent.error(image)
    expect(within(card).getByTestId('placeholder')).toBeInTheDocument()
  })
})

it('mantém o esqueleto enquanto a API não responde', () => {
  mockApi({ '/api/products': never })
  renderApp('/ofertas')
  expect(screen.getByText('Carregando produtos')).toBeInTheDocument()
})
