import { z } from 'zod'
import { centsSchema, idSchema, slugSchema } from './catalog'

export const MAX_ORDER_ITEMS = 20
export const MAX_ITEM_QUANTITY = 20
export const MAX_ORDER_QUANTITY = 50

/** Tamanho máximo de cada texto do pedido, para o formulário e a API usarem o mesmo número. */
export const orderTextLimits = {
  customer_name: 80,
  delivery_address: 160,
  delivery_neighborhood: 80,
  delivery_complement: 80,
  order_notes: 300,
  pet_name: 40,
  pet_age: 30,
  item_notes: 140,
} as const

export const fulfillmentTypeSchema = z.enum(['delivery', 'pickup'])
export type FulfillmentType = z.infer<typeof fulfillmentTypeSchema>

/** Só informativo: o pagamento é combinado direto com a loja. */
export const paymentMethodSchema = z.enum(['pix', 'card_on_delivery', 'cash'])
export type PaymentMethod = z.infer<typeof paymentMethodSchema>

export const orderStatusSchema = z.enum(['new', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled'])
export type OrderStatus = z.infer<typeof orderStatusSchema>

/** Sem 0, O, 1 e I, que se confundem ao ditar ou copiar o código. */
export const publicCodeSchema = z.string().regex(/^PT-[2-9A-HJ-NP-Z]{6}$/)

/**
 * Tira o que não é texto visível: controles, marcas de direção (que embaralham a
 * leitura) e metades soltas de emoji (que quebram o encodeURIComponent).
 */
export function cleanMultilineText(text: string): string {
  return text
    .replace(/\r\n?|[\u2028\u2029]/g, '\n')
    .replace(/[\p{Cs}\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/gu, '')
    .replace(/[^\S\n]|(?!\n)\p{Cc}/gu, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/ {2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export const cleanText = (text: string) => cleanMultilineText(text).replace(/\s+/g, ' ')

export const requiredText = (max: number) =>
  z
    .string()
    .transform(cleanText)
    .pipe(
      z
        .string()
        .max(max)
        .regex(/[\p{L}\p{N}]/u),
    )

/** Campo em branco no formulário vale como não preenchido. */
const optionalText = (max: number, clean = cleanText) =>
  z
    .string()
    .transform(clean)
    .pipe(z.string().max(max))
    .transform((text) => text || undefined)
    .optional()

/**
 * Telefone brasileiro em dígitos, sempre com 55. Quem decide se o 55 já é o código
 * do país é o tamanho: 55 também é DDD (Santa Maria, RS).
 */
export function normalizePhone(phone: string): string | null {
  if (!/^\s*\+?[\d\s().-]+$/.test(phone)) return null
  const digits = phone.replace(/\D/g, '')
  const hasCountryCode = phone.trim().startsWith('+') || digits.length > 11
  const full = hasCountryCode ? digits : `55${digits}`
  return /^55[1-9]{2}(?:9\d{8}|[2-9]\d{7})$/.test(full) ? full : null
}

export const phoneSchema = z
  .string()
  .max(30)
  .transform((phone, ctx) => {
    const normalized = normalizePhone(phone)
    if (normalized) return normalized
    ctx.addIssue({ code: 'custom', message: 'Informe um telefone com DDD.' })
    return z.NEVER
  })

const orderItemInputSchema = z.strictObject({
  product_id: idSchema,
  quantity: z.int().min(1).max(MAX_ITEM_QUANTITY),
  options: z
    .array(z.strictObject({ group_id: idSchema, option_ids: z.array(idSchema).max(30) }))
    .max(20)
    .default([]),
  pet_name: optionalText(orderTextLimits.pet_name),
  pet_age: optionalText(orderTextLimits.pet_age),
  notes: optionalText(orderTextLimits.item_notes, cleanMultilineText),
})
export type OrderItemInput = z.output<typeof orderItemInputSchema>

const commonFields = {
  store_id: idSchema,
  customer_name: requiredText(orderTextLimits.customer_name),
  customer_phone: phoneSchema,
  payment_method: paymentMethodSchema,
  /** Instante em UTC, com `Z`. */
  scheduled_for: z.iso
    .datetime()
    .transform((value) => new Date(value).toISOString())
    .optional(),
  notes: optionalText(orderTextLimits.order_notes, cleanMultilineText),
  /** O mesmo produto pode se repetir: dois bolos iguais com nomes de pet diferentes, por exemplo. */
  items: z.array(orderItemInputSchema).min(1).max(MAX_ORDER_ITEMS),
}

/** `strictObject`: preço, nome ou total enviado pelo cliente é erro, assim como endereço em retirada. */
export const createOrderInputSchema = z
  .discriminatedUnion('fulfillment_type', [
    z.strictObject({
      ...commonFields,
      fulfillment_type: z.literal('delivery'),
      delivery_address: requiredText(orderTextLimits.delivery_address),
      delivery_neighborhood: requiredText(orderTextLimits.delivery_neighborhood),
      delivery_complement: optionalText(orderTextLimits.delivery_complement),
    }),
    z.strictObject({ ...commonFields, fulfillment_type: z.literal('pickup') }),
  ])
  .refine((order) => order.items.reduce((sum, item) => sum + item.quantity, 0) <= MAX_ORDER_QUANTITY, {
    path: ['items'],
    message: `O pedido aceita até ${MAX_ORDER_QUANTITY} unidades.`,
  })
/** O que o cliente envia. */
export type CreateOrderInput = z.input<typeof createOrderInputSchema>
/** O pedido já validado e com os textos limpos. */
export type ParsedOrderInput = z.output<typeof createOrderInputSchema>

export const orderItemConfirmationSchema = z.object({
  product_id: idSchema,
  product_name: z.string().min(1),
  quantity: z.int().positive(),
  unit_base_price_cents: centsSchema,
  options_total_cents: centsSchema,
  unit_total_cents: centsSchema,
  line_total_cents: centsSchema,
  options: z.array(
    z.object({
      group_id: idSchema,
      option_id: idSchema,
      group_name: z.string().min(1),
      option_name: z.string().min(1),
      price_delta_cents: centsSchema,
    }),
  ),
  pet_name: z.string().nullable(),
  pet_age: z.string().nullable(),
  notes: z.string().nullable(),
})
export type OrderItemConfirmation = z.infer<typeof orderItemConfirmationSchema>

/** Sem telefone nem endereço: quem pediu já os tem, e a resposta não precisa repeti-los. */
export const orderConfirmationSchema = z.object({
  public_code: publicCodeSchema,
  status: orderStatusSchema,
  store: z.object({ slug: slugSchema, name: z.string().min(1) }),
  fulfillment_type: fulfillmentTypeSchema,
  payment_method: paymentMethodSchema,
  scheduled_for: z.iso.datetime().nullable(),
  items: z.array(orderItemConfirmationSchema).min(1),
  subtotal_cents: centsSchema,
  delivery_fee_cents: centsSchema,
  total_cents: centsSchema,
  created_at: z.iso.datetime(),
})
export type OrderConfirmation = z.infer<typeof orderConfirmationSchema>
