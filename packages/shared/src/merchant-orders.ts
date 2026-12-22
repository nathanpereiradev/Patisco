import { z } from 'zod'
import { idSchema } from './catalog'
import { orderConfirmationSchema, orderStatusSchema } from './orders'
import { pageParams } from './queries'
import { paginatedSchema, successSchema } from './responses'

export const listMerchantOrdersQuerySchema = z.strictObject({
  status: orderStatusSchema.optional(),
  ...pageParams,
})
export type ListMerchantOrdersQuery = z.output<typeof listMerchantOrdersQuerySchema>

export const updateOrderStatusInputSchema = z.strictObject({ status: orderStatusSchema })
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusInputSchema>

/** Traz telefone e endereço: só a loja dona do pedido, com sessão, pode receber. */
export const merchantOrderSchema = orderConfirmationSchema.omit({ store: true }).extend({
  id: idSchema,
  customer_name: z.string().min(1),
  customer_phone: z.string().min(1),
  delivery_address: z.string().nullable(),
  delivery_neighborhood: z.string().nullable(),
  delivery_complement: z.string().nullable(),
  notes: z.string().nullable(),
})
export type MerchantOrder = z.infer<typeof merchantOrderSchema>

export const merchantOrdersResponseSchema = paginatedSchema(merchantOrderSchema)
export const merchantOrderResponseSchema = successSchema(merchantOrderSchema)
