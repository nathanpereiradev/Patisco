import { env } from 'cloudflare:workers'
import { merchantSessionResponseSchema, merchantStoreResponseSchema } from '@patisco/shared'
import { beforeEach, describe, expect, it } from 'vitest'
import { app } from '../src/app'
import { hashPassword, verifyPassword } from '../src/lib/password'
import { applySeed } from './helpers'
import { call, expectError, expectOk, login, NUVEM, ORIGIN, PASSWORD, sessionCookie } from './merchant-helpers'

const account = {
  name: 'Ana Teste',
  email: 'Ana@Loja.Example',
  password: 'senha-bem-longa',
  store: {
    slug: 'forno-da-ana',
    name: 'Forno da Ana',
    kind: 'confeitaria',
    short_description: 'Bolos de maçã.',
    city: 'São Paulo',
    neighborhood: 'Mooca',
    whatsapp: '(11) 90000-0000',
  },
}
const register = (body: unknown) => call('/api/merchant/auth/register', { method: 'POST', body })
const me = (cookie?: string) => call('/api/merchant/auth/me', cookie ? { cookie } : {})
const total = (table: string) => env.DB.prepare(`SELECT COUNT(*) AS total FROM ${table}`).first<number>('total')

beforeEach(async () => {
  await env.DB.prepare("DELETE FROM stores WHERE substr(id, 1, 5) <> 'seed-'").run()
  await env.DB.prepare('DELETE FROM merchant_sessions').run()
  await applySeed()
})

describe('senha', () => {
  it('usa salt próprio e confere só a senha certa', async () => {
    const [first, second] = await Promise.all([hashPassword('maçã com canela'), hashPassword('maçã com canela')])
    expect(first).toMatch(/^pbkdf2-sha256\$100000\$/)
    expect(first).not.toBe(second)
    expect(await verifyPassword('maçã com canela'.normalize('NFD'), first)).toBe(true)
    expect(await verifyPassword('maca com canela', first)).toBe(false)
    expect(await verifyPassword('qualquer', null)).toBe(false)
  })
})

describe('cadastro', () => {
  it('cria conta e loja pendente, já com sessão', async () => {
    const response = await register(account)
    const cookie = sessionCookie(response)
    const { data } = await expectOk(response, merchantSessionResponseSchema, 201)
    expect(data).toMatchObject({
      user: { name: 'Ana Teste', email: 'ana@loja.example' },
      store: { slug: 'forno-da-ana', status: 'pending', is_open: false },
    })
    expect(JSON.stringify(data)).not.toMatch(/password|hash|senha/)
    expect((await me(cookie)).status).toBe(200)

    const row = await env.DB.prepare('SELECT * FROM stores WHERE id = ?').bind(data.store.id).first()
    expect(row).toMatchObject({
      status: 'pending',
      is_featured: 0,
      search_text: 'forno da ana bolos de maca. mooca',
      city_key: 'sao paulo',
      neighborhood_key: 'mooca',
      whatsapp: '5511900000000',
    })
    expect((await call('/api/stores/forno-da-ana')).status).toBe(404)
  })

  it.each(['painel', 'admin', 'ofertas'])('recusa o endereço reservado %s', async (slug) => {
    const error = await expectError(
      await register({ ...account, store: { ...account.store, slug } }),
      400,
      'validation_error',
    )
    expect(error.details).toEqual([{ field: 'store.slug', message: expect.stringContaining('reservado') }])
  })

  it('recusa tentativa de nascer aprovada', async () => {
    const error = await expectError(
      await register({ ...account, store: { ...account.store, status: 'approved' } }),
      400,
      'validation_error',
    )
    expect(error.details?.[0]?.field).toBe('store.status')
  })

  it('não deixa nada pela metade quando e-mail ou endereço já existem', async () => {
    const before = [await total('stores'), await total('merchant_users')]
    await expectError(await register({ ...account, email: NUVEM.email.toUpperCase() }), 409, 'email_taken')
    await expectError(
      await register({ ...account, store: { ...account.store, slug: 'rabo-de-nuvem' } }),
      409,
      'slug_taken',
    )
    expect([await total('stores'), await total('merchant_users')]).toEqual(before)
    expect(await total('merchant_sessions')).toBe(0)
  })
})

describe('login e sessão', () => {
  it('guarda só o hash do token e protege o cookie', async () => {
    const response = await call('/api/merchant/auth/login', {
      method: 'POST',
      body: { email: ' NUVEM@lojista.example', password: PASSWORD },
    })
    expect(response.status).toBe(200)
    const header = response.headers.get('Set-Cookie') ?? ''
    expect(header).toMatch(/^patisco_session=[0-9a-f]{64};/)
    expect(header).toContain('HttpOnly')
    expect(header).toContain('SameSite=Lax')
    expect(header).toContain('Path=/')
    expect(header).not.toContain('Secure')

    const token = sessionCookie(response).split('=')[1] ?? ''
    const row = await env.DB.prepare('SELECT * FROM merchant_sessions').first()
    expect(row?.token_hash).toMatch(/^[0-9a-f]{64}$/)
    expect(JSON.stringify(row)).not.toContain(token)
  })

  it('em HTTPS, usa Secure e __Host-, e não aceita o nome de desenvolvimento', async () => {
    const send = (path: string, init: RequestInit) => app.request(`https://api.exemplo.invalid${path}`, init, env)
    const response = await send('/api/merchant/auth/login', {
      method: 'POST',
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: NUVEM.email, password: PASSWORD }),
    })
    const header = response.headers.get('Set-Cookie') ?? ''
    expect(header).toMatch(/^__Host-patisco_session=/)
    expect(header).toContain('Secure')
    const cookie = sessionCookie(response)
    expect((await send('/api/merchant/auth/me', { headers: { Cookie: cookie } })).status).toBe(200)
    const plain = cookie.replace('__Host-', '')
    expect((await send('/api/merchant/auth/me', { headers: { Cookie: plain } })).status).toBe(401)
  })

  it('responde igual para senha errada, e-mail inexistente e conta inativa', async () => {
    const attempt = async (email: string, password: string) => {
      const response = await call('/api/merchant/auth/login', { method: 'POST', body: { email, password } })
      expect(response.headers.get('Set-Cookie')).toBeNull()
      return expectError(response, 401, 'unauthorized')
    }
    const wrong = await attempt(NUVEM.email, 'senha-errada')
    expect(await attempt('ninguem@lojista.example', PASSWORD)).toEqual(wrong)
    await env.DB.prepare('UPDATE merchant_users SET is_active = 0').run()
    expect(await attempt(NUVEM.email, PASSWORD)).toEqual(wrong)
  })

  it('devolve usuário e loja em /me', async () => {
    const { data } = await expectOk(await me(await login(NUVEM.email)), merchantSessionResponseSchema)
    expect(data).toMatchObject({ user: { email: NUVEM.email }, store: { id: NUVEM.store, status: 'approved' } })
  })

  it('logout revoga no banco, e o cookie antigo deixa de valer', async () => {
    const cookie = await login(NUVEM.email)
    const response = await call('/api/merchant/auth/logout', { method: 'POST', cookie })
    expect(response.status).toBe(204)
    expect(response.headers.get('Set-Cookie')).toMatch(/^patisco_session=;.*Max-Age=0/)
    expect(await env.DB.prepare('SELECT revoked_at FROM merchant_sessions').first('revoked_at')).not.toBeNull()
    await expectError(await me(cookie), 401, 'unauthorized')
  })

  it.each([
    ['ausente', undefined],
    ['malformado', "patisco_session=' OR 1=1"],
    ['desconhecido', `patisco_session=${'a'.repeat(64)}`],
  ])('recusa cookie %s', async (_name, cookie) => {
    await expectError(await me(cookie), 401, 'unauthorized')
  })

  it.each([
    ['vencida', "UPDATE merchant_sessions SET expires_at = '2020-01-01T00:00:00.000Z'"],
    ['de conta desativada', 'UPDATE merchant_users SET is_active = 0'],
  ])('recusa sessão %s', async (_name, sql) => {
    const cookie = await login(NUVEM.email)
    await env.DB.prepare(sql).run()
    await expectError(await me(cookie), 401, 'unauthorized')
  })

  it('apaga as sessões vencidas no login seguinte', async () => {
    await login(NUVEM.email)
    await env.DB.prepare("UPDATE merchant_sessions SET expires_at = '2020-01-01T00:00:00.000Z'").run()
    await login(NUVEM.email)
    expect(await total('merchant_sessions')).toBe(1)
  })
})

describe('proteção das rotas', () => {
  it.each([
    ['GET', '/auth/me'],
    ['POST', '/auth/logout'],
    ['GET', '/store'],
    ['PATCH', '/store'],
    ['GET', '/products'],
    ['POST', '/products'],
    ['GET', '/products/seed-cupcake-banana'],
    ['PATCH', '/products/seed-cupcake-banana'],
    ['DELETE', '/products/seed-cupcake-banana'],
    ['GET', '/orders'],
    ['PATCH', '/orders/x/status'],
    ['POST', '/uploads/image'],
    ['GET', '/rota-que-nao-existe'],
  ])('%s %s exige sessão', async (method, path) => {
    const response = await call(`/api/merchant${path}`, { method })
    await expectError(response, 401, 'unauthorized')
    expect(response.headers.get('Cache-Control')).toBe('no-store')
  })

  it.each([
    ['de outro site', 'https://exemplo.invalid'],
    ['parecida', `${ORIGIN}.exemplo.invalid`],
    ['nula', 'null'],
    ['ausente', null],
  ])('bloqueia alteração com origem %s', async (_name, origin) => {
    const cookie = await login(NUVEM.email)
    const attempts = [
      call('/api/merchant/store', { method: 'PATCH', cookie, origin, body: { is_open: false } }),
      call('/api/merchant/products/seed-cupcake-banana', { method: 'DELETE', cookie, origin }),
      call('/api/merchant/auth/logout', { method: 'POST', cookie, origin }),
      call('/api/merchant/auth/login', {
        method: 'POST',
        origin,
        body: { email: NUVEM.email, password: PASSWORD },
      }),
    ]
    for (const response of await Promise.all(attempts)) await expectError(response, 403, 'forbidden_origin')
    const { data } = await expectOk(await call('/api/merchant/store', { cookie }), merchantStoreResponseSchema)
    expect(data.is_open).toBe(true)
  })

  it('libera credenciais no CORS só no painel e para a origem da lista', async () => {
    const preflight = (path: string, origin: string) =>
      app.request(
        path,
        { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'PATCH' } },
        env,
      )
    const allowed = await preflight('/api/merchant/store', ORIGIN)
    expect(allowed.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN)
    expect(allowed.headers.get('Access-Control-Allow-Credentials')).toBe('true')
    expect(allowed.headers.get('Access-Control-Allow-Methods')).toContain('PATCH')

    const denied = await preflight('/api/merchant/store', 'https://exemplo.invalid')
    expect(denied.headers.get('Access-Control-Allow-Origin')).toBeNull()
    const open = await preflight('/api/products', ORIGIN)
    expect(open.headers.get('Access-Control-Allow-Credentials')).toBeNull()
  })
})
