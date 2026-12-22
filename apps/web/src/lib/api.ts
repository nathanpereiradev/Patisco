import {
  createOrderResponseSchema,
  errorResponseSchema,
  productResponseSchema,
  productsResponseSchema,
  storeResponseSchema,
  storesResponseSchema,
  type CreateOrderInput,
  type CreateOrderResponse,
  type ErrorCode,
  type ErrorResponse,
} from '@patisco/shared'
import type { z } from 'zod'

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')
const TIMEOUT_MS = 15_000
const ORDER_TIMEOUT_MS = 30_000

export type ApiErrorKind = 'offline' | 'not_found' | 'unavailable' | 'refused'

export class ApiError extends Error {
  readonly kind: ApiErrorKind

  constructor(kind: ApiErrorKind) {
    super(kind)
    this.name = 'ApiError'
    this.kind = kind
  }
}

export type ApiParams = Record<string, string>

async function get<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
  signal: AbortSignal,
): Promise<z.output<Schema>> {
  let response: Response
  let body: unknown
  try {
    response = await fetch(`${API_BASE_URL}/api${path}`, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
      headers: { accept: 'application/json' },
    })
    body = await response.json()
  } catch (error) {
    // Cancelado por quem pediu (filtro mudou, tela fechou): não é falha.
    if (signal.aborted) throw error
    throw new ApiError(navigator.onLine ? 'unavailable' : 'offline')
  }
  if (response.status === 404) throw new ApiError('not_found')
  if (!response.ok) throw new ApiError('unavailable')

  // Resposta fora do contrato vira erro na tela, nunca preço errado.
  const parsed = schema.safeParse(body)
  if (!parsed.success) throw new ApiError('unavailable')
  return parsed.data
}

const withParams = (path: string, params: ApiParams) => {
  const search = new URLSearchParams(params).toString()
  return search ? `${path}?${search}` : path
}

export const fetchStores = (params: ApiParams, signal: AbortSignal) =>
  get(withParams('/stores', params), storesResponseSchema, signal)

export const fetchProducts = (params: ApiParams, signal: AbortSignal) =>
  get(withParams('/products', params), productsResponseSchema, signal)

export const fetchStore = async (slug: string, signal: AbortSignal) =>
  (await get(`/stores/${encodeURIComponent(slug)}`, storeResponseSchema, signal)).data

export const fetchProduct = async (id: string, signal: AbortSignal) =>
  (await get(`/products/${encodeURIComponent(id)}`, productResponseSchema, signal)).data

/** `unknown_result`: a resposta se perdeu, e o pedido pode ou não ter sido gravado. */
export type OrderErrorCode = ErrorCode | 'offline' | 'unknown_result'
type ErrorDetails = NonNullable<ErrorResponse['error']['details']>

export class OrderError extends Error {
  readonly code: OrderErrorCode
  readonly details: ErrorDetails

  constructor(code: OrderErrorCode, details: ErrorDetails = []) {
    super(code)
    this.name = 'OrderError'
    this.code = code
    this.details = details
  }
}

/** Envia uma vez só. Quem chama nunca deve repetir sozinho: a API ainda não reconhece pedido em dobro. */
export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResponse['data']> {
  if (!navigator.onLine) throw new OrderError('offline')
  let response: Response
  let body: unknown
  try {
    response = await fetch(`${API_BASE_URL}/api/orders`, {
      method: 'POST',
      signal: AbortSignal.timeout(ORDER_TIMEOUT_MS),
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify(input),
    })
    body = await response.json()
  } catch {
    throw new OrderError('unknown_result')
  }
  if (response.ok) {
    const parsed = createOrderResponseSchema.safeParse(body)
    if (parsed.success) return parsed.data.data
    throw new OrderError('unknown_result')
  }
  const failure = errorResponseSchema.safeParse(body)
  if (!failure.success) throw new OrderError('unknown_result')
  throw new OrderError(failure.data.error.code, failure.data.error.details)
}
