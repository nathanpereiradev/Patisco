import { z } from 'zod'
import { catalogProductSchema, categorySchema, idSchema, productOptionSchema } from './catalog'
import { availabilityTypeSchema, categorySlugSchema, dietaryTagSchema, speciesSchema } from './enums'
import { mediaUrlSchema } from './media'
import { leadTimeInputSchema, priceInputSchema, type RuleIssue, type RuleResult } from './merchant-store'
import { cleanMultilineText, requiredText } from './orders'
import { pageParams } from './queries'
import { paginatedSchema, successSchema } from './responses'

export const MAX_OPTION_GROUPS = 10
export const MAX_GROUP_OPTIONS = 30

const optionInputSchema = z.strictObject({
  /** Só de opção que já existe no grupo. Mantê-lo preserva a sacola de quem já a escolheu. */
  id: idSchema.optional(),
  name: requiredText(80),
  price_delta_cents: priceInputSchema.default(0),
  is_active: z.boolean().default(true),
})

/** A ordem da lista é a ordem do cardápio; `required` sai de `min_select`. */
const optionGroupInputSchema = z
  .strictObject({
    id: idSchema.optional(),
    name: requiredText(80),
    min_select: z.int().min(0).max(MAX_GROUP_OPTIONS),
    max_select: z.int().min(1).max(MAX_GROUP_OPTIONS),
    options: z.array(optionInputSchema).min(1).max(MAX_GROUP_OPTIONS),
  })
  .refine((group) => group.max_select >= group.min_select, {
    path: ['max_select'],
    message: 'O máximo não pode ser menor que o mínimo.',
  })
  .refine((group) => group.options.filter((option) => option.is_active).length >= group.min_select, {
    path: ['options'],
    message: 'O grupo precisa de opções ativas suficientes para o mínimo.',
  })
export type ParsedOptionGroup = z.output<typeof optionGroupInputSchema>

const productFields = {
  category: categorySlugSchema,
  name: requiredText(100),
  description: z.string().transform(cleanMultilineText).pipe(z.string().max(600)),
  price_cents: priceInputSchema.min(1),
  /** Preço antes da oferta. Nulo quando não há oferta. */
  original_price_cents: priceInputSchema.nullable(),
  species: speciesSchema,
  availability_type: availabilityTypeSchema,
  lead_time_hours: leadTimeInputSchema.nullable(),
  /** Abre nome, idade do pet e observação no montador. Não depende de haver grupos de opções. */
  is_customizable: z.boolean(),
  is_active: z.boolean(),
  image_url: mediaUrlSchema.nullable(),
  dietary_tags: z.array(dietaryTagSchema).transform((tags) => [...new Set(tags)]),
  option_groups: z
    .array(optionGroupInputSchema)
    .max(MAX_OPTION_GROUPS)
    .refine(
      (groups) => {
        const ids = groups.flatMap((group) => [group.id, ...group.options.map((option) => option.id)])
        const known = ids.filter((id) => id !== undefined)
        return new Set(known).size === known.length
      },
      { message: 'Há grupo ou opção repetida.' },
    ),
}

const productSchema = z.strictObject(productFields)
export type ProductSettings = z.output<typeof productSchema>

export const createProductInputSchema = z.strictObject({
  ...productFields,
  description: productFields.description.default(''),
  original_price_cents: productFields.original_price_cents.default(null),
  lead_time_hours: productFields.lead_time_hours.default(null),
  is_customizable: productFields.is_customizable.default(false),
  is_active: productFields.is_active.default(true),
  image_url: productFields.image_url.default(null),
  dietary_tags: productFields.dietary_tags.default([]),
  option_groups: productFields.option_groups.default([]),
})
export type CreateProductInput = z.input<typeof createProductInputSchema>

/** `option_groups` e `dietary_tags`, quando enviados, substituem a lista inteira. */
export const updateProductInputSchema = productSchema.partial()
export type UpdateProductInput = z.input<typeof updateProductInputSchema>
export type ParsedProductUpdate = z.output<typeof updateProductInputSchema>

type ProductRuleFields = Pick<
  ProductSettings,
  'price_cents' | 'original_price_cents' | 'availability_type' | 'lead_time_hours'
>

/** Junta a edição com o produto atual e confere oferta e prazo no resultado final. */
export function resolveProductUpdate<T extends ProductRuleFields>(
  current: T,
  patch: Partial<ProductRuleFields>,
): RuleResult<T> {
  const value = { ...current, ...patch }
  if (patch.availability_type === 'ready' && patch.lead_time_hours === undefined) value.lead_time_hours = null

  const issues: RuleIssue[] = []
  if (value.original_price_cents !== null && value.original_price_cents <= value.price_cents) {
    issues.push({ field: 'original_price_cents', message: 'O preço anterior precisa ser maior que o preço atual.' })
  }
  if (value.availability_type === 'made_to_order' && value.lead_time_hours === null) {
    issues.push({ field: 'lead_time_hours', message: 'Informe o prazo da encomenda, em horas.' })
  }
  if (value.availability_type === 'ready' && value.lead_time_hours !== null) {
    issues.push({ field: 'lead_time_hours', message: 'Produto de pronta entrega não tem prazo.' })
  }
  return issues.length > 0 ? { ok: false, issues } : { ok: true, value }
}

export const listMerchantProductsQuerySchema = z.strictObject({
  is_active: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  category: categorySlugSchema.optional(),
  ...pageParams,
})
export type ListMerchantProductsQuery = z.output<typeof listMerchantProductsQuerySchema>

export const merchantProductSchema = catalogProductSchema.extend({
  category: categorySchema.pick({ slug: true, name: true }),
  is_active: z.boolean(),
  created_at: z.iso.datetime(),
  updated_at: z.iso.datetime(),
})
export type MerchantProduct = z.infer<typeof merchantProductSchema>

/** Diferente da vitrine, traz também as opções inativas. */
export const merchantOptionGroupSchema = z.object({
  id: idSchema,
  name: z.string().min(1),
  min_select: z.int().nonnegative(),
  max_select: z.int().positive(),
  required: z.boolean(),
  sort_order: z.int(),
  options: z.array(productOptionSchema.extend({ is_active: z.boolean() })),
})
export type MerchantOptionGroup = z.infer<typeof merchantOptionGroupSchema>

export const merchantProductDetailSchema = merchantProductSchema.extend({
  option_groups: z.array(merchantOptionGroupSchema),
})
export type MerchantProductDetail = z.infer<typeof merchantProductDetailSchema>

export const merchantProductsResponseSchema = paginatedSchema(merchantProductSchema)
export const merchantProductResponseSchema = successSchema(merchantProductDetailSchema)
