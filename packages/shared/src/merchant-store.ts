import { z } from 'zod'
import { centsSchema, storeSummarySchema } from './catalog'
import { storeKindSchema, storeStatusSchema } from './enums'
import { mediaUrlSchema } from './media'
import { cleanMultilineText, cleanText, phoneSchema, requiredText } from './orders'
import { successSchema } from './responses'

/** Teto de qualquer valor digitado no painel: R$ 100.000,00. */
export const MAX_PRICE_CENTS = 10_000_000
export const MAX_LEAD_TIME_HOURS = 720

export const priceInputSchema = centsSchema.max(MAX_PRICE_CENTS)
export const leadTimeInputSchema = z.int().min(1).max(MAX_LEAD_TIME_HOURS)

/** Regra entre campos quebrada, com o campo que a tela deve marcar. */
export interface RuleIssue {
  field: string
  message: string
}
export type RuleResult<T> = { ok: true; value: T } | { ok: false; issues: RuleIssue[] }

export const merchantStoreFields = {
  name: requiredText(80),
  kind: storeKindSchema,
  short_description: z.string().transform(cleanText).pipe(z.string().max(200)),
  city: requiredText(80),
  neighborhood: requiredText(80),
  whatsapp: phoneSchema,
  is_open: z.boolean(),
  delivery_enabled: z.boolean(),
  pickup_enabled: z.boolean(),
  delivery_fee_cents: priceInputSchema.nullable(),
  min_order_cents: priceInputSchema,
  order_lead_time_hours: leadTimeInputSchema.nullable(),
  order_policy: z
    .string()
    .transform(cleanMultilineText)
    .pipe(z.string().max(300))
    .transform((text) => text || null)
    .nullable(),
  logo_url: mediaUrlSchema.nullable(),
  cover_url: mediaUrlSchema.nullable(),
}

const storeSettingsSchema = z.strictObject(merchantStoreFields)
export type StoreSettings = z.output<typeof storeSettingsSchema>

/** `strictObject`: `status`, `is_featured`, `slug` e `store_id` não são do lojista e viram erro. */
export const updateStoreInputSchema = storeSettingsSchema.partial()
export type UpdateStoreInput = z.input<typeof updateStoreInputSchema>
export type ParsedStoreUpdate = z.output<typeof updateStoreInputSchema>

/** Junta a edição com o que já existe e confere as regras que dependem de mais de um campo. */
export function resolveStoreUpdate(current: StoreSettings, patch: ParsedStoreUpdate): RuleResult<StoreSettings> {
  const value: StoreSettings = { ...current, ...patch }
  if (patch.delivery_enabled === false && patch.delivery_fee_cents === undefined) value.delivery_fee_cents = null

  const issues: RuleIssue[] = []
  if (!value.delivery_enabled && !value.pickup_enabled) {
    issues.push({ field: 'pickup_enabled', message: 'Deixe ativa a entrega, a retirada ou as duas.' })
  }
  if (value.delivery_enabled && value.delivery_fee_cents === null) {
    issues.push({ field: 'delivery_fee_cents', message: 'Informe a taxa de entrega. Use 0 para entrega grátis.' })
  }
  if (!value.delivery_enabled && value.delivery_fee_cents !== null) {
    issues.push({ field: 'delivery_fee_cents', message: 'A taxa só vale com a entrega ativa.' })
  }
  return issues.length > 0 ? { ok: false, issues } : { ok: true, value }
}

export const merchantStoreSchema = storeSummarySchema.extend({
  whatsapp: z.string(),
  order_policy: z.string().nullable(),
  status: storeStatusSchema,
  created_at: z.iso.datetime(),
  updated_at: z.iso.datetime(),
})
export type MerchantStore = z.infer<typeof merchantStoreSchema>
export const merchantStoreResponseSchema = successSchema(merchantStoreSchema)
