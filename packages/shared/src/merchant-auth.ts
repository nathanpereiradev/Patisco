import { z } from 'zod'
import { idSchema, slugSchema } from './catalog'
import { storeKindSchema, storeStatusSchema } from './enums'
import { merchantStoreFields } from './merchant-store'
import { requiredText } from './orders'
import { successSchema } from './responses'
import { isReservedStoreSlug } from './slugs'

export const PASSWORD_MIN_LENGTH = 10
export const PASSWORD_MAX_LENGTH = 128

const emailSchema = z
  .string()
  .max(254)
  .transform((email) => email.trim().toLowerCase())
  .pipe(z.email())

export const newStoreSlugSchema = slugSchema.min(3).refine((slug) => !isReservedStoreSlug(slug), {
  message: 'Este endereço é reservado pelo Patisco. Escolha outro.',
})

/** A loja nasce `pending` e fechada; entrega, taxa e fotos são ajustadas depois, no painel. */
export const registerMerchantInputSchema = z.strictObject({
  name: requiredText(80),
  email: emailSchema,
  password: z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
  store: z.strictObject({
    slug: newStoreSlugSchema,
    name: merchantStoreFields.name,
    kind: storeKindSchema,
    short_description: merchantStoreFields.short_description.default(''),
    city: merchantStoreFields.city,
    neighborhood: merchantStoreFields.neighborhood,
    whatsapp: merchantStoreFields.whatsapp,
  }),
})
export type RegisterMerchantInput = z.input<typeof registerMerchantInputSchema>
export type ParsedRegisterMerchant = z.output<typeof registerMerchantInputSchema>

/** Sem tamanho mínimo: no login, senha curta é só senha errada. */
export const loginMerchantInputSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
})
export type LoginMerchantInput = z.input<typeof loginMerchantInputSchema>

export const merchantSessionSchema = z.object({
  user: z.object({ id: idSchema, name: z.string().min(1), email: z.string() }),
  store: z.object({
    id: idSchema,
    slug: slugSchema,
    name: z.string().min(1),
    status: storeStatusSchema,
    is_open: z.boolean(),
    logo_url: z.string().nullable(),
  }),
})
export type MerchantSession = z.infer<typeof merchantSessionSchema>
export const merchantSessionResponseSchema = successSchema(merchantSessionSchema)
