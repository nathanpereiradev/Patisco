import { FilterBar } from '../components/filters'
import { Results, useResults } from '../components/results'
import { useFilters } from '../lib/use-filters'
import { useTitle } from '../lib/use-title'

export function OffersPage() {
  useTitle('Ofertas')
  const { filters, update, clear } = useFilters()
  const results = useResults(filters, { offersOnly: true, defaultSort: 'discount' })

  return (
    <>
      <h1 className="font-display text-display font-bold tracking-[-0.02em]">Ofertas</h1>
      <p className="mt-2 mb-4 max-w-[60ch] text-body text-muted">
        O preço de antes e o de agora, direto do balcão de cada loja.
      </p>
      <FilterBar
        filters={filters}
        onChange={update}
        defaultSort="discount"
        total={results.data?.pages[0]?.meta.total}
      />
      <Results query={results} filters={filters} onClear={clear} noun={['oferta', 'ofertas']} />
    </>
  )
}
