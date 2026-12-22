import { z } from 'zod'

export const categorySlugs = [
  'bolos-festas',
  'petiscos-naturais',
  'alimentacao-natural',
  'racoes-ofertas',
] as const
export const categorySlugSchema = z.enum(categorySlugs)
export type CategorySlug = z.infer<typeof categorySlugSchema>

export const speciesSchema = z.enum(['dog', 'cat', 'both'])
export type Species = z.infer<typeof speciesSchema>

export const availabilityTypeSchema = z.enum(['ready', 'made_to_order'])
export type AvailabilityType = z.infer<typeof availabilityTypeSchema>

export const storeStatusSchema = z.enum(['pending', 'approved', 'paused'])
export type StoreStatus = z.infer<typeof storeStatusSchema>

/** Tipo específico da loja, para o card não usar um rótulo genérico. */
export const storeKindSchema = z.enum(['confeitaria', 'petiscaria', 'alimentacao_natural', 'pet_shop'])
export type StoreKind = z.infer<typeof storeKindSchema>

export const dietaryTags = [
  'hipoalergenico',
  'sem-acucar',
  'sem-conservantes',
  'sem-corantes',
  'sem-gluten',
  'sem-graos',
  'sem-lactose',
] as const
export const dietaryTagSchema = z.enum(dietaryTags)
export type DietaryTag = z.infer<typeof dietaryTagSchema>
