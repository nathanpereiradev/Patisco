import { z } from 'zod'
import {
  availabilityTypeSchema,
  categorySlugSchema,
  dietaryTagSchema,
  speciesSchema,
  storeKindSchema,
} from './enums'

/** Dinheiro é sempre inteiro, em centavos. */
export const centsSchema = z.int().nonnegative()

export const slugSchema = z
  .string()
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)

export const idSchema = z
  .string()
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/)

const leadTimeSchema = z.int().positive()

export const categorySchema = z.object({
  id: idSchema,
  slug: categorySlugSchema,
  name: z.string().min(1),
  sort_order: z.int(),
})
export type Category = z.infer<typeof categorySchema>

export const storeSummarySchema = z.object({
  id: idSchema,
  slug: slugSchema,
  name: z.string().min(1),
  kind: storeKindSchema,
  short_description: z.string(),
  city: z.string().min(1),
  neighborhood: z.string().min(1),
  delivery_enabled: z.boolean(),
  pickup_enabled: z.boolean(),
  /** Nulo quando a loja não entrega. */
  delivery_fee_cents: centsSchema.nullable(),
  min_order_cents: centsSchema,
  order_lead_time_hours: leadTimeSchema.nullable(),
  is_open: z.boolean(),
  is_featured: z.boolean(),
  logo_url: z.string().nullable(),
  cover_url: z.string().nullable(),
})
export type StoreSummary = z.infer<typeof storeSummarySchema>

/** Produto como aparece dentro da página da própria loja. */
export const catalogProductSchema = z.object({
  id: idSchema,
  slug: slugSchema,
  name: z.string().min(1),
  description: z.string(),
  price_cents: centsSchema,
  original_price_cents: centsSchema.nullable(),
  discount_percent: z.int().min(0).max(100).nullable(),
  species: speciesSchema,
  availability_type: availabilityTypeSchema,
  lead_time_hours: leadTimeSchema.nullable(),
  is_customizable: z.boolean(),
  dietary_tags: z.array(dietaryTagSchema),
  image_url: z.string().nullable(),
})
export type CatalogProduct = z.infer<typeof catalogProductSchema>

/** Produto na busca, com o que o card precisa saber da loja. */
export const productSummarySchema = catalogProductSchema.extend({
  category: categorySchema.pick({ slug: true, name: true }),
  store: storeSummarySchema.pick({
    slug: true,
    name: true,
    kind: true,
    city: true,
    neighborhood: true,
    is_open: true,
    delivery_enabled: true,
    pickup_enabled: true,
    delivery_fee_cents: true,
  }),
})
export type ProductSummary = z.infer<typeof productSummarySchema>

export const productOptionSchema = z.object({
  id: idSchema,
  name: z.string().min(1),
  price_delta_cents: centsSchema,
  sort_order: z.int(),
})
export type ProductOption = z.infer<typeof productOptionSchema>

export const productOptionGroupSchema = z
  .object({
    id: idSchema,
    name: z.string().min(1),
    min_select: z.int().nonnegative(),
    max_select: z.int().positive(),
    required: z.boolean(),
    sort_order: z.int(),
    options: z.array(productOptionSchema),
  })
  .refine((group) => group.max_select >= group.min_select, {
    path: ['max_select'],
    message: 'O máximo não pode ser menor que o mínimo.',
  })
  .refine((group) => group.required === group.min_select > 0, {
    path: ['required'],
    message: 'Grupo obrigatório exige mínimo de 1; grupo opcional exige mínimo 0.',
  })
  .refine((group) => group.options.length >= group.min_select, {
    path: ['options'],
    message: 'O grupo precisa ter opções suficientes para o mínimo.',
  })
export type ProductOptionGroup = z.infer<typeof productOptionGroupSchema>

export const productDetailSchema = productSummarySchema.extend({
  option_groups: z.array(productOptionGroupSchema),
})
export type ProductDetail = z.infer<typeof productDetailSchema>

export const storeDetailSchema = storeSummarySchema.extend({
  whatsapp: z.string().regex(/^55\d{10,11}$/),
  order_policy: z.string().nullable(),
  catalog: z.array(
    z.object({
      category: categorySchema,
      products: z.array(catalogProductSchema),
    }),
  ),
  offers_summary: z.object({
    count: z.int().nonnegative(),
    max_discount_percent: z.int().min(0).max(100).nullable(),
  }),
})
export type StoreDetail = z.infer<typeof storeDetailSchema>
