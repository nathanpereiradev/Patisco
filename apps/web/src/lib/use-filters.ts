import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { noFilters, parseFilters, serializeFilters, type Filters } from './filters'

export function useFilters() {
  const [params, setParams] = useSearchParams()
  const filters = useMemo(() => parseFilters(params), [params])

  const update = useCallback(
    (patch: Partial<Filters>) => {
      setParams((current) => serializeFilters({ ...parseFilters(current), ...patch }), {
        // Trocar de categoria vale um passo no histórico; ajuste fino e digitação, não.
        replace: !('category' in patch),
        preventScrollReset: true,
      })
    },
    [setParams],
  )
  const clear = useCallback(() => {
    update({ ...noFilters, category: undefined, species: undefined, availability: undefined, sort: undefined })
  }, [update])

  return { filters, update, clear }
}
