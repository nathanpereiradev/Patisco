import { categoriesResponseSchema, errorResponseSchema, healthResponseSchema } from '@patisco/shared'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { get, request } from './helpers'

const brokenDb = {
  prepare() {
    throw new Error('D1_ERROR: segredo em SELECT * FROM stores')
  },
} as unknown as D1Database

afterEach(() => vi.restoreAllMocks())

describe('saúde e categorias', () => {
  it('confirma a API e o D1', async () => {
    expect((await get('/api/health', healthResponseSchema)).data).toEqual({ status: 'ok', database: 'ok' })
  })

  it('lista as categorias em ordem', async () => {
    const { data } = await get('/api/categories', categoriesResponseSchema)
    expect(data.map((category) => category.slug)).toEqual([
      'bolos-festas',
      'petiscos-naturais',
      'alimentacao-natural',
      'racoes-ofertas',
    ])
  })
})

describe('erros', () => {
  it('padroniza rota inexistente', async () => {
    const { error } = await get('/api/nada', errorResponseSchema, 404)
    expect(error.code).toBe('not_found')
  })

  it.each([
    ['/api/health', 503, 'service_unavailable'],
    ['/api/stores?q=busca-privada', 500, 'internal_error'],
  ])('não vaza detalhe interno em %s', async (path, status, code) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const response = await request(path, undefined, { DB: brokenDb })
    expect(response.status).toBe(status)
    const text = await response.text()
    expect(errorResponseSchema.parse(JSON.parse(text)).error.code).toBe(code)
    expect(log).toHaveBeenCalledOnce()
    const output = text + JSON.stringify(log.mock.calls)
    expect(output).not.toMatch(/segredo|SELECT|busca-privada/)
  })
})

describe('cabeçalhos', () => {
  it('libera no CORS só a origem configurada', async () => {
    const allowed = await request('/api/categories', { headers: { Origin: 'http://localhost:5173' } })
    expect(allowed.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173')
    const denied = await request('/api/categories', { headers: { Origin: 'https://exemplo.invalid' } })
    expect(denied.headers.get('Access-Control-Allow-Origin')).toBeNull()
  })

  it('responde o preflight', async () => {
    const response = await request('/api/stores', {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:5173', 'Access-Control-Request-Method': 'GET' },
    })
    expect(response.status).toBe(204)
    expect(response.headers.get('Access-Control-Allow-Methods')).toContain('GET')
  })

  it('impede cache e adivinhação de tipo, inclusive em erro', async () => {
    for (const path of ['/api/stores', '/api/stores?page=0', '/api/stores/nao-existe']) {
      const { headers } = await request(path)
      expect(headers.get('Cache-Control')).toBe('no-store')
      expect(headers.get('X-Content-Type-Options')).toBe('nosniff')
    }
  })
})
