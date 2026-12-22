import {
  errorResponseSchema,
  MAX_PAGE_SIZE,
  merchantOrderResponseSchema,
  merchantOrdersResponseSchema,
  merchantProductResponseSchema,
  merchantProductsResponseSchema,
  merchantSessionResponseSchema,
  merchantStoreResponseSchema,
  uploadImageResponseSchema,
  type CreateProductInput,
  type ErrorCode,
  type ErrorResponse,
  type LoginMerchantInput,
  type MerchantProduct,
  type OrderStatus,
  type RegisterMerchantInput,
  type UpdateProductInput,
  type UpdateStoreInput,
} from '@patisco/shared'
import type { z } from 'zod'
import { API_BASE_URL, ApiError } from './api'

const TIMEOUT_MS = 15_000
const UPLOAD_TIMEOUT_MS = 90_000

/** `offline` e `unavailable` são do aparelho: sem conexão ou sem resposta que dê para usar. */
export type MerchantFailure = ErrorCode | 'offline' | 'unavailable'

export class MerchantError extends ApiError {
  readonly code: MerchantFailure
  readonly details: NonNullable<ErrorResponse['error']['details']>

  constructor(code: MerchantFailure, details: ErrorResponse['error']['details'] = []) {
    super(
      code === 'offline' || code === 'not_found'
        ? code
        : code === 'unavailable' || code === 'internal_error' || code === 'service_unavailable'
          ? 'unavailable'
          : 'refused',
    )
    this.name = 'MerchantError'
    this.code = code
    this.details = details
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  json?: unknown
  form?: FormData
  signal?: AbortSignal | undefined
  timeout?: number
}

/** Toda chamada do painel leva o cookie da sessão. O `Origin` das alterações o navegador envia sozinho. */
async function send(path: string, { method = 'GET', json, form, signal, timeout = TIMEOUT_MS }: RequestOptions) {
  const limit = AbortSignal.timeout(timeout)
  try {
    const response = await fetch(`${API_BASE_URL}/api/merchant${path}`, {
      method,
      credentials: 'include',
      signal: signal ? AbortSignal.any([signal, limit]) : limit,
      headers: {
        accept: 'application/json',
        ...(json !== undefined && { 'content-type': 'application/json' }),
      },
      ...(json !== undefined && { body: JSON.stringify(json) }),
      ...(form && { body: form }),
    })
    return { response, body: response.status === 204 ? null : ((await response.json()) as unknown) }
  } catch (error) {
    if (signal?.aborted) throw error
    throw new MerchantError(navigator.onLine ? 'unavailable' : 'offline')
  }
}

async function request(path: string, options: RequestOptions = {}): Promise<unknown> {
  const { response, body } = await send(path, options)
  if (response.ok) return body
  const failure = errorResponseSchema.safeParse(body)
  if (!failure.success) throw new MerchantError('unavailable')
  throw new MerchantError(failure.data.error.code, failure.data.error.details)
}

async function read<Schema extends z.ZodType>(
  schema: Schema,
  path: string,
  options?: RequestOptions,
): Promise<z.output<Schema>> {
  const parsed = schema.safeParse(await request(path, options))
  if (!parsed.success) throw new MerchantError('unavailable')
  return parsed.data
}

const byId = (path: string, id: string) => `${path}/${encodeURIComponent(id)}`

export const login = async (json: LoginMerchantInput) =>
  (await read(merchantSessionResponseSchema, '/auth/login', { method: 'POST', json })).data

export const register = async (json: RegisterMerchantInput) =>
  (await read(merchantSessionResponseSchema, '/auth/register', { method: 'POST', json })).data

/** Sessão que já não existe também é saída concluída. */
export async function logout(): Promise<void> {
  try {
    await request('/auth/logout', { method: 'POST' })
  } catch (error) {
    if (!(error instanceof MerchantError && error.code === 'unauthorized')) throw error
  }
}

export const fetchSession = async (signal: AbortSignal) =>
  (await read(merchantSessionResponseSchema, '/auth/me', { signal })).data

export const fetchMerchantStore = async (signal: AbortSignal) =>
  (await read(merchantStoreResponseSchema, '/store', { signal })).data

export const updateStore = async (json: UpdateStoreInput) =>
  (await read(merchantStoreResponseSchema, '/store', { method: 'PATCH', json })).data

/** O cardápio inteiro, para a busca da tela não deixar produto de fora. */
export async function fetchMerchantProducts(signal: AbortSignal): Promise<MerchantProduct[]> {
  const products = new Map<string, MerchantProduct>()
  for (let page = 1, pages = 1; page <= pages; page += 1) {
    const result = await read(merchantProductsResponseSchema, `/products?page=${page}&limit=${MAX_PAGE_SIZE}`, { signal })
    for (const product of result.data) products.set(product.id, product)
    pages = result.meta.total_pages
  }
  return [...products.values()]
}

export const fetchMerchantProduct = async (id: string, signal: AbortSignal) =>
  (await read(merchantProductResponseSchema, byId('/products', id), { signal })).data

export const createProduct = async (json: CreateProductInput) =>
  (await read(merchantProductResponseSchema, '/products', { method: 'POST', json })).data

export const updateProduct = async (id: string, json: UpdateProductInput) =>
  (await read(merchantProductResponseSchema, byId('/products', id), { method: 'PATCH', json })).data

export async function deleteProduct(id: string): Promise<void> {
  await request(byId('/products', id), { method: 'DELETE' })
}

export const fetchOrders = (status: OrderStatus | undefined, page: number, signal: AbortSignal) =>
  read(merchantOrdersResponseSchema, `/orders?page=${page}${status ? `&status=${status}` : ''}`, { signal })

export const updateOrderStatus = async (id: string, status: OrderStatus) =>
  (await read(merchantOrderResponseSchema, `${byId('/orders', id)}/status`, { method: 'PATCH', json: { status } })).data

/** Devolve o caminho interno, que é o que a API aceita em `image_url`, `logo_url` e `cover_url`. */
export async function uploadImage(file: File, signal: AbortSignal): Promise<string> {
  const form = new FormData()
  form.set('file', file)
  const { data } = await read(uploadImageResponseSchema, '/uploads/image', {
    method: 'POST',
    form,
    signal,
    timeout: UPLOAD_TIMEOUT_MS,
  })
  return data.url
}
