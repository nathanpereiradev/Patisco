import {
  productResponseSchema,
  productsResponseSchema,
  storeResponseSchema,
  storesResponseSchema,
} from '@patisco/shared'
import type { z } from 'zod'

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')
const TIMEOUT_MS = 15_000

export type ApiErrorKind = 'offline' | 'not_found' | 'unavailable'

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
    response = await fetch(`${BASE_URL}/api${path}`, {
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
