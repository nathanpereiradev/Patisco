import { CategoryChips, FilterBar } from '../components/filters'
import { Results, useResults } from '../components/results'
import { SearchField } from '../components/search-field'
import { useFilters } from '../lib/use-filters'
import { useTitle } from '../lib/use-title'

export function SearchPage() {
  useTitle('Buscar')
  const { filters, update, clear } = useFilters()
  const results = useResults(filters)

  return (
    <>
      <h1 className="mb-4 font-display text-headline font-bold">Buscar</h1>
      <div className="md:max-w-xl">
        <SearchField
          autoFocus
          value={filters.q}
          onSearch={(q) => {
            update({ q })
          }}
        />
      </div>
      <div className="mt-3 space-y-1">
        <CategoryChips filters={filters} onChange={update} />
        <FilterBar
          filters={filters}
          onChange={update}
          defaultSort="featured"
          total={results.data?.pages[0]?.meta.total}
        />
      </div>
      <Results query={results} filters={filters} onClear={clear} />
    </>
  )
}
