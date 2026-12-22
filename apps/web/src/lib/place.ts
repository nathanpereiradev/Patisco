import type { StoreSummary } from '@patisco/shared'
import { createStored } from './stored'

/** Cidade inteira ou um bairro dela. Sem escolha, a vitrine mostra tudo. */
export interface Place {
  city: string
  neighborhood?: string
}

function parsePlace(raw: string | null): Place | null {
  try {
    const value = JSON.parse(raw ?? 'null') as Partial<Record<keyof Place, unknown>> | null
    if (typeof value?.city !== 'string' || !value.city) return null
    return typeof value.neighborhood === 'string' && value.neighborhood
      ? { city: value.city, neighborhood: value.neighborhood }
      : { city: value.city }
  } catch {
    return null
  }
}

const stored = createStored('patisco-place', parsePlace)

export const usePlace = stored.use
export const setPlace = (place: Place | null) => {
  stored.set(place && JSON.stringify(place))
}

export const placeName = (place: Place | null) => place?.neighborhood ?? place?.city ?? 'Todos os bairros'

export function groupPlaces(stores: StoreSummary[]) {
  const cities = new Map<string, Set<string>>()
  for (const { city, neighborhood } of stores) {
    cities.set(city, (cities.get(city) ?? new Set()).add(neighborhood))
  }
  const compare = (a: string, b: string) => a.localeCompare(b, 'pt-BR')
  return [...cities]
    .sort(([a], [b]) => compare(a, b))
    .map(([city, neighborhoods]) => ({ city, neighborhoods: [...neighborhoods].sort(compare) }))
}
