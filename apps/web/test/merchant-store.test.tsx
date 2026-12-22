import { screen, waitFor } from '@testing-library/react'
import { encode } from 'uqr'
import { describe, expect, it, vi } from 'vitest'
import { resolveMediaUrl } from '../src/lib/media'
import { moneyInput, parseMoney } from '../src/lib/money-input'
import { qrCodeSvg } from '../src/lib/qr-code'
import { orderTimeLabel } from '../src/lib/schedule'
import { mockApi, page, renderApp, store } from './helpers'
import { bodyOf, merchantStore, openPanel, photoUrl, session } from './merchant-helpers'

type Call = (url: URL, init?: RequestInit) => unknown

const openStore = (write: Call = () => ({ data: merchantStore })) =>
  openPanel('/painel/loja', {
    '/api/merchant/store': (url, init) => (init?.method === 'PATCH' ? write(url, init) : { data: merchantStore }),
  })

describe('minha loja', () => {
  it('salva só o que mudou, sem campos que não são do lojista', async () => {
    const patch = vi.fn<Call>((_url, init) => ({ data: { ...merchantStore, ...bodyOf(init) } }))
    const { user } = openStore(patch)
    const name = await screen.findByLabelText('Nome da loja')
    expect(screen.getByRole('button', { name: 'Salvar loja' })).toBeDisabled()
    await user.clear(name)
    await user.type(name, 'Nuvem Doce')
    await user.clear(screen.getByLabelText('Taxa de entrega (R$)'))
    await user.type(screen.getByLabelText('Taxa de entrega (R$)'), '1250')
    await user.click(screen.getByRole('button', { name: 'Salvar loja' }))
    expect(await screen.findByText('Dados da loja salvos.')).toBeVisible()
    expect(bodyOf(patch.mock.calls[0]?.[1])).toEqual({ name: 'Nuvem Doce', delivery_fee_cents: 1250 })
    expect(screen.getByText('Nuvem Doce')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Salvar loja' })).toBeDisabled()
  })

  it('não deixa a loja sem entrega nem retirada', async () => {
    const patch = vi.fn<Call>()
    const { user } = openStore(patch)
    await user.click(await screen.findByRole('switch', { name: 'Entrega' }))
    await user.click(screen.getByRole('switch', { name: 'Retirada na loja' }))
    await user.click(screen.getByRole('button', { name: 'Salvar loja' }))
    expect(await screen.findByText('Deixe ativa a entrega, a retirada ou as duas.')).toBeVisible()
    expect(patch).not.toHaveBeenCalled()
    await user.click(screen.getByRole('switch', { name: 'Retirada na loja' }))
    await user.click(screen.getByRole('button', { name: 'Salvar loja' }))
    await waitFor(() => {
      expect(bodyOf(patch.mock.calls[0]?.[1])).toEqual({ delivery_enabled: false, delivery_fee_cents: null })
    })
  })

  it('oferece copiar, abrir e baixar o QR Code', async () => {
    const { user } = openStore()
    await user.click(await screen.findByRole('button', { name: 'Copiar link' }))
    expect(await navigator.clipboard.readText()).toBe('http://localhost:5173/rabo-de-nuvem')
    expect(await screen.findByRole('button', { name: 'Link copiado' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Abrir vitrine' })).toHaveAttribute('href', '/rabo-de-nuvem')
    const download = screen.getByRole('link', { name: 'Baixar QR Code (SVG)' })
    expect(download).toHaveAttribute('download', 'patisco-rabo-de-nuvem-qrcode.svg')
    const image = screen.getByRole('img', { name: 'QR Code que abre http://localhost:5173/rabo-de-nuvem' })
    expect(download.getAttribute('href')).toBe(image.getAttribute('src'))
    expect(decodeURIComponent(image.getAttribute('src') ?? '')).toContain(qrCodeSvg('http://localhost:5173/rabo-de-nuvem'))
  })

  it('loja em análise vê o motivo de a vitrine não abrir', async () => {
    openPanel('/painel/loja', {
      '/api/merchant/auth/me': () => ({ data: session('pending') }),
      '/api/merchant/store': () => ({ data: { ...merchantStore, status: 'pending' } }),
    })
    expect(await screen.findByRole('button', { name: 'Abrir vitrine' })).toBeDisabled()
    expect(screen.getByText(/só abre para o público quando a loja estiver aprovada/)).toBeVisible()
  })
})

describe('regras de apoio', () => {
  it('resolveMediaUrl prefixa só a foto interna', () => {
    expect(resolveMediaUrl(photoUrl, '')).toBe(photoUrl)
    expect(resolveMediaUrl(photoUrl, 'https://api.patisco.example')).toBe(`https://api.patisco.example${photoUrl}`)
    for (const url of ['blob:previa', 'https://fotos.example/a.png', '/api/media/../segredo']) {
      expect(resolveMediaUrl(url, 'https://api.patisco.example')).toBe(url)
    }
  })

  it('a vitrine mostra a foto do R2 e volta ao desenho se ela falhar', async () => {
    mockApi({ '/api/stores': () => page([{ ...store, logo_url: photoUrl }]) })
    const { container } = renderApp('/')
    await screen.findByRole('heading', { name: store.name })
    const photo = container.querySelector(`img[src="${photoUrl}"]`)
    expect(photo).not.toBeNull()
    photo?.dispatchEvent(new Event('error'))
    await waitFor(() => {
      expect(container.querySelector(`img[src="${photoUrl}"]`)).toBeNull()
    })
    expect(screen.getAllByTestId('placeholder').length).toBeGreaterThan(0)
  })

  it('QR Code tem margem de 4 módulos, preto no branco e nada de fora', () => {
    const svg = qrCodeSvg('https://patisco.com.br/rabo-de-nuvem')
    const { size } = encode('https://patisco.com.br/rabo-de-nuvem', { ecc: 'M', border: 0 })
    expect(svg).toContain(`viewBox="0 0 ${(size + 8) * 10} ${(size + 8) * 10}"`)
    expect(svg).toContain('fill="white"')
    expect(svg).toContain('fill="black"')
    expect(svg).toContain('M40,40h10')
    expect(svg).not.toMatch(/href|script/)
  })

  it('dinheiro digitado vira centavos inteiros', () => {
    expect(parseMoney('12,50')).toBe(1250)
    expect(parseMoney('R$ 1.234,56')).toBe(123456)
    expect(parseMoney('')).toBeNull()
    expect(moneyInput(123456)).toBe('1.234,56')
    expect(moneyInput(0)).toBe('0,00')
    expect(moneyInput(null)).toBe('')
  })

  it('horário do pedido segue o dia de Brasília', () => {
    const now = new Date('2026-12-23T01:00:00Z')
    expect(orderTimeLabel(new Date('2026-12-22T12:05:00Z'), now)).toBe('hoje, às 09:05')
    expect(orderTimeLabel(new Date('2026-12-21T12:05:00Z'), now)).toBe('ontem, às 09:05')
    expect(orderTimeLabel(new Date('2026-12-19T12:05:00Z'), now)).toBe('em 19/12, às 09:05')
  })
})
