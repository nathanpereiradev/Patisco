import { z } from 'zod'
import {
  categorySchema,
  productDetailSchema,
  productSummarySchema,
  storeDetailSchema,
  storeSummarySchema,
} from './catalog'
import { orderConfirmationSchema } from './orders'

export const paginationMetaSchema = z.object({
  page: z.int().positive(),
  limit: z.int().positive(),
  total: z.int().nonnegative(),
  total_pages: z.int().nonnegative(),
})
export type PaginationMeta = z.infer<typeof paginationMetaSchema>

export const successSchema = <T extends z.ZodType>(data: T) => z.object({ data })

export const paginatedSchema = <T extends z.ZodType>(item: T) =>
  z.object({ data: z.array(item), meta: paginationMetaSchema })

export const errorCodeSchema = z.enum([
  'validation_error',
  'not_found',
  'payload_too_large',
  'store_closed',
  'fulfillment_unavailable',
  'product_unavailable',
  'invalid_options',
  'schedule_required',
  'schedule_invalid',
  'below_minimum_order',
  'internal_error',
  'service_unavailable',
])
export type ErrorCode = z.infer<typeof errorCodeSchema>

export const errorResponseSchema = z.object({
  error: z.object({
    code: errorCodeSchema,
    message: z.string().min(1),
    details: z.array(z.object({ field: z.string(), message: z.string() })).optional(),
  }),
})
export type ErrorResponse = z.infer<typeof errorResponseSchema>

export const healthResponseSchema = successSchema(
  z.object({ status: z.literal('ok'), database: z.literal('ok') }),
)
export const categoriesResponseSchema = successSchema(z.array(categorySchema))
export const storesResponseSchema = paginatedSchema(storeSummarySchema)
export const storeResponseSchema = successSchema(storeDetailSchema)
export const productsResponseSchema = paginatedSchema(productSummarySchema)
export const productResponseSchema = successSchema(productDetailSchema)
export const createOrderResponseSchema = successSchema(
  z.object({
    order: orderConfirmationSchema,
    whatsapp_url: z.url(),
    whatsapp_message: z.string().min(1),
  }),
)
export type CreateOrderResponse = z.infer<typeof createOrderResponseSchema>
