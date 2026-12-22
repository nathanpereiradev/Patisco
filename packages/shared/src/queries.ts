import { z } from 'zod'
import { idSchema, slugSchema } from './catalog'
import { availabilityTypeSchema, categorySlugSchema, dietaryTagSchema, speciesSchema } from './enums'
import { normalizeSearchText } from './rules'

export const DEFAULT_PAGE_SIZE = 20
export const MAX_PAGE_SIZE = 50
export const MAX_PAGE = 1000
export const MAX_SEARCH_TERMS = 8

const integerParam = (max: number) =>
  z
    .string()
    .regex(/^[1-9]\d{0,5}$/, 'Informe um número inteiro a partir de 1.')
    .transform(Number)
    .pipe(z.number().max(max))

const normalizedText = z.string().max(80).transform(normalizeSearchText).pipe(z.string().min(1))

const searchTerms = normalizedText
  .transform((text) => text.split(' '))
  .pipe(z.array(z.string()).max(MAX_SEARCH_TERMS))

/** Aceita `dietary=a,b` e `dietary=a&dietary=b`. */
const dietaryParam = z
  .union([z.string(), z.array(z.string())])
  .transform((value) => [...new Set([value].flat().flatMap((item) => item.split(',')))])
  .pipe(z.array(dietaryTagSchema))

/** Paginação de toda listagem. */
export const pageParams = {
  page: integerParam(MAX_PAGE).default(1),
  limit: integerParam(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
}

const filterParams = {
  q: searchTerms.optional(),
  city: normalizedText.optional(),
  neighborhood: normalizedText.optional(),
  category: categorySlugSchema.optional(),
  species: speciesSchema.optional(),
  availability: availabilityTypeSchema.optional(),
  dietary: dietaryParam.default([]),
  offers_only: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .default(false),
  ...pageParams,
}

export const storeSortSchema = z.enum(['featured', 'name', 'delivery_fee'])
export type StoreSort = z.infer<typeof storeSortSchema>

export const productSortSchema = z.enum(['featured', 'name', 'price_asc', 'price_desc', 'discount'])
export type ProductSort = z.infer<typeof productSortSchema>

/** `strictObject`: parâmetro desconhecido é erro, para um filtro digitado errado não passar em silêncio. */
export const listStoresQuerySchema = z.strictObject({
  ...filterParams,
  sort: storeSortSchema.default('featured'),
})
export type ListStoresQuery = z.output<typeof listStoresQuerySchema>

export const listProductsQuerySchema = z.strictObject({
  ...filterParams,
  sort: productSortSchema.default('featured'),
})
export type ListProductsQuery = z.output<typeof listProductsQuerySchema>

export const storeParamsSchema = z.object({ slug: slugSchema })
export const productParamsSchema = z.object({ id: idSchema })
