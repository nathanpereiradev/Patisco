import {
  availabilityTypeSchema,
  categorySlugSchema,
  dietaryTagSchema,
  MAX_SEARCH_TERMS,
  normalizeSearchText,
  productSortSchema,
  type AvailabilityType,
  type CategorySlug,
  type DietaryTag,
  type ProductSort,
} from '@patisco/shared'
import type { ApiParams } from './api'
import type { Place } from './place'

export interface Filters {
  q: string
  category?: CategorySlug | undefined
  species?: 'dog' | 'cat' | undefined
  availability?: AvailabilityType | undefined
  dietary: DietaryTag[]
  sort?: ProductSort | undefined
}

export const MAX_QUERY_LENGTH = 80
export const noFilters: Filters = { q: '', dietary: [] }

/** Lê os filtros da URL. Valor inválido é ignorado: link antigo ou editado à mão não quebra a tela. */
export function parseFilters(params: URLSearchParams): Filters {
  const species = params.get('species')
  return {
    q: (params.get('q') ?? '').slice(0, MAX_QUERY_LENGTH),
    category: categorySlugSchema.safeParse(params.get('category')).data,
    species: species === 'dog' || species === 'cat' ? species : undefined,
    availability: availabilityTypeSchema.safeParse(params.get('availability')).data,
    dietary: [...new Set((params.get('dietary') ?? '').split(','))].flatMap(
      (tag) => dietaryTagSchema.safeParse(tag).data ?? [],
    ),
    sort: productSortSchema.safeParse(params.get('sort')).data,
  }
}

export function serializeFilters(filters: Filters): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.q.trim()) params.set('q', filters.q.trim())
  if (filters.category) params.set('category', filters.category)
  if (filters.species) params.set('species', filters.species)
  if (filters.availability) params.set('availability', filters.availability)
  if (filters.dietary.length > 0) params.set('dietary', filters.dietary.join(','))
  if (filters.sort) params.set('sort', filters.sort)
  return params
}

export function placeParams(place: Place | null): ApiParams {
  if (!place) return {}
  return { city: place.city, ...(place.neighborhood && { neighborhood: place.neighborhood }) }
}

export function toApiParams(filters: Filters, place: Place | null): ApiParams {
  // A API aceita até 8 palavras; o excedente é cortado em vez de virar erro.
  const q = normalizeSearchText(filters.q).split(' ').slice(0, MAX_SEARCH_TERMS).join(' ')
  const params = Object.fromEntries(serializeFilters({ ...filters, q }))
  return { ...params, ...placeParams(place) }
}

/** O que fica dentro do sheet de filtros, e por isso precisa de contador do lado de fora. */
export const countSheetFilters = (filters: Filters) =>
  filters.dietary.length + (filters.availability ? 1 : 0) + (filters.sort ? 1 : 0)

export const hasFilters = (filters: Filters) => serializeFilters(filters).size > 0
