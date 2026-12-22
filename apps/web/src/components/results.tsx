import type { ProductSort } from '@patisco/shared'
import { useInfiniteQuery } from '@tanstack/react-query'
import { hasFilters, toApiParams, type Filters } from '../lib/filters'
import { plural } from '../lib/format'
import { setPlace, usePlace } from '../lib/place'
import { resultsQuery } from '../lib/queries'
import { layoutFor, ProductCard, ProductCardBones, productListClass } from './product-card'
import { ErrorMessage, Loading, Message } from './states'
import { StoreCard, storeListClass } from './store-card'
import { buttonClass } from './ui'

interface ResultsOptions {
  offersOnly?: boolean
  defaultSort?: ProductSort
  enabled?: boolean
}

export function useResults(
  filters: Filters,
  { offersOnly = false, defaultSort = 'featured', enabled = true }: ResultsOptions = {},
) {
  const place = usePlace()
  return useInfiniteQuery({
    ...resultsQuery({
      sort: defaultSort,
      ...toApiParams(filters, place),
      ...(offersOnly && { offers_only: 'true' }),
    }),
    enabled,
  })
}

interface ResultsProps {
  query: ReturnType<typeof useResults>
  filters: Filters
  onClear: () => void
  /** Substantivo da contagem: "3 ofertas". */
  noun?: [one: string, many: string]
}

export function Results({ query, filters, onClear, noun = ['produto', 'produtos'] }: ResultsProps) {
  const place = usePlace()
  const layout = layoutFor(filters.category)

  if (query.isPending) {
    return (
      <Loading label="Carregando produtos">
        <div className="mt-6 h-5 w-24 rounded-sm bg-surface-2" />
        <div className="mt-3">
          <ProductCardBones count={6} layout={layout} />
        </div>
      </Loading>
    )
  }
  // Uma nova conferência que falha também cai aqui: preço antigo não passa por atual.
  if (!query.data || (query.isError && !query.isFetchNextPageError)) {
    return <ErrorMessage error={query.error} onRetry={() => void query.refetch()} />
  }

  const pages = query.data.pages
  const products = pages.flatMap((page) => page.products)
  const stores = pages[0]?.stores ?? []
  const total = pages[0]?.meta.total ?? 0

  if (total === 0 && stores.length === 0) {
    return (
      <div role="status">
        <Message
          title={`Nenhuma ${noun[0] === 'oferta' ? 'oferta' : 'comida'} por aqui`}
          actions={
            <>
              {hasFilters(filters) && (
                <button type="button" className={buttonClass('secondary')} onClick={onClear}>
                  Limpar filtros
                </button>
              )}
              {place && (
                <button
                  type="button"
                  className={buttonClass('text')}
                  onClick={() => {
                    setPlace(null)
                  }}
                >
                  Ver todos os bairros
                </button>
              )}
            </>
          }
        >
          {filters.q
            ? `Nada combina com "${filters.q}"${hasFilters({ ...filters, q: '' }) || place ? ' e os filtros marcados' : ''}. Tente uma palavra mais curta.`
            : 'Nenhum produto atende a tudo o que está marcado. Tire um filtro e veja o que aparece.'}
        </Message>
      </div>
    )
  }

  return (
    <div className={query.isPlaceholderData ? 'opacity-60' : ''} aria-busy={query.isPlaceholderData}>
      {stores.length > 0 && (
        <section className="mt-6" aria-labelledby="lojas-encontradas">
          <h2 id="lojas-encontradas" className="mb-4 font-display text-headline font-bold">
            Lojas
          </h2>
          <ul className={storeListClass}>
            {stores.map((store) => (
              <StoreCard key={store.id} store={store} />
            ))}
          </ul>
        </section>
      )}
      <p role="status" className="tabular mt-6 mb-3 text-label text-muted">
        {plural(total, ...noun)}
      </p>
      <ul className={productListClass[layout]}>
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            category={product.category.slug}
            store={product.store}
            seller={product.store}
            layout={layout}
            highlight={filters.dietary[0]}
          />
        ))}
      </ul>
      {query.hasNextPage && (
        <div className="mt-6">
          <button
            type="button"
            className={`${buttonClass('secondary')} min-w-52`}
            aria-disabled={query.isFetchingNextPage}
            onClick={() => {
              if (!query.isFetchingNextPage) void query.fetchNextPage()
            }}
          >
            {query.isFetchingNextPage ? 'Carregando…' : query.isFetchNextPageError ? 'Tentar de novo' : 'Ver mais'}
          </button>
        </div>
      )}
    </div>
  )
}
