import { env } from 'cloudflare:workers'
import { createOrderResponseSchema, errorResponseSchema, type ErrorCode } from '@patisco/shared'
import { expect } from 'vitest'
import type { z } from 'zod'
import { request } from './helpers'

export const ORIGIN = 'http://localhost:5173'
export const PASSWORD = 'patisco-local-dev'
export const NUVEM = { email: 'nuvem@lojista.example', store: 'seed-loja-rabo-de-nuvem' }
export const TORTO = { email: 'torto@lojista.example', store: 'seed-loja-biscoito-torto' }

export interface CallOptions {
  method?: string
  body?: unknown
  cookie?: string
  /** `null` envia sem `Origin`. */
  origin?: string | null
}

export function call(path: string, { method = 'GET', body, cookie, origin = ORIGIN }: CallOptions = {}) {
  const headers = new Headers()
  if (origin !== null) headers.set('Origin', origin)
  if (cookie) headers.set('Cookie', cookie)
  const isForm = body instanceof FormData
  if (body !== undefined && !isForm) headers.set('Content-Type', 'application/json')
  return request(path, {
    method,
    headers,
    ...(body !== undefined && { body: isForm ? body : JSON.stringify(body) }),
  })
}

/** `nome=valor` do cookie de sessão, pronto para o cabeçalho `Cookie`. */
export const sessionCookie = (response: Response) => response.headers.get('Set-Cookie')?.split(';')[0] ?? ''

export async function login(email: string): Promise<string> {
  const response = await call('/api/merchant/auth/login', { method: 'POST', body: { email, password: PASSWORD } })
  expect(response.status).toBe(200)
  return sessionCookie(response)
}

export async function expectOk<T extends z.ZodType>(
  response: Response,
  schema: T,
  status = 200,
): Promise<z.output<T>> {
  const body = await response.json()
  expect(response.status, JSON.stringify(body)).toBe(status)
  return schema.parse(body)
}

export async function expectError(response: Response, status: number, code: ErrorCode) {
  const { error } = errorResponseSchema.parse(await response.json())
  expect([response.status, error.code]).toEqual([status, code])
  return error
}

export const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])

export function upload(cookie: string, bytes: Uint8Array | string, name = 'foto.png', type = 'image/png') {
  const form = new FormData()
  form.set('file', new File([bytes], name, { type }))
  return call('/api/merchant/uploads/image', { method: 'POST', cookie, body: form })
}

/** Pedido pela rota pública, na loja Biscoito Torto. */
export async function placeOrder() {
  const response = await call('/api/orders', {
    method: 'POST',
    body: {
      store_id: TORTO.store,
      customer_name: 'Ana Teste',
      customer_phone: '(11) 90000-0000',
      fulfillment_type: 'delivery',
      delivery_address: 'Rua das Flores, 10',
      delivery_neighborhood: 'Tatuapé',
      payment_method: 'pix',
      notes: 'Tocar a campainha',
      items: [{ product_id: 'seed-chips-batata-doce', quantity: 2, pet_name: 'Bidu', notes: 'Bem crocante' }],
    },
  })
  const { data } = await expectOk(response, createOrderResponseSchema, 201)
  const id = await env.DB.prepare('SELECT id FROM orders WHERE public_code = ?')
    .bind(data.order.public_code)
    .first<string>('id')
  return { id: String(id), code: data.order.public_code }
}
