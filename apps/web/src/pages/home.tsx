import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { CategoryChips, FilterBar } from '../components/filters'
import { ProductCard, ProductCardBones, productListClass } from '../components/product-card'
import { Results, useResults } from '../components/results'
import { SearchField } from '../components/search-field'
import { Bone, ErrorMessage, Loading, Message } from '../components/states'
import { StoreCard, StoreCardBones, storeListClass } from '../components/store-card'
import { buttonClass } from '../components/ui'
import { CakeIcon } from '../icons'
import { hasFilters, placeParams } from '../lib/filters'
import { placeName, setPlace, usePlace } from '../lib/place'
import { productsQuery, storesQuery } from '../lib/queries'
import { useFilters } from '../lib/use-filters'
import { useTitle } from '../lib/use-title'

export function HomePage() {
  useTitle()
  const { filters, update, clear } = useFilters()
  const filtering = hasFilters(filters)
  const results = useResults(filters, { enabled: filtering })

  return (
    <>
      <section className="on-honey relative overflow-hidden rounded-lg bg-honey p-4 pt-5 text-on-honey md:p-10">
        <div className="relative md:max-w-lg">
          <h1 className="max-w-[9em] font-display text-display font-bold tracking-[-0.02em] md:text-[3.5rem]">
            Comida de pet feita no bairro
          </h1>
          <div className="mt-5 md:mt-8">
            <SearchField
              value={filters.q}
              onSearch={(q) => {
                update({ q })
              }}
            />
          </div>
        </div>
        <CakeIcon
          size="100%"
          className="pointer-events-none absolute w-auto top-3 -right-8 h-24 md:top-[8%] md:right-[5%] md:h-[112%]"
        />
      </section>

      <div className="mt-3 space-y-1 md:mt-5">
        <CategoryChips filters={filters} onChange={update} />
        <FilterBar
          filters={filters}
          onChange={update}
          defaultSort="featured"
          total={filtering ? results.data?.pages[0]?.meta.total : undefined}
        />
      </div>

      {filtering ? <Results query={results} filters={filters} onClear={clear} /> : <Showcase />}
    </>
  )
}

const STORES_SHOWN = 6

function Showcase() {
  const place = usePlace()
  const [allStores, setAllStores] = useState(false)
  const stores = useQuery(storesQuery(placeParams(place)))
  const offers = useQuery(
    productsQuery({ ...placeParams(place), offers_only: 'true', sort: 'discount', limit: '6' }),
  )

  // As duas seções entram juntas: a de baixo não é empurrada pela de cima.
  if (stores.isPending || offers.isPending) {
    return (
      <Loading label="Carregando lojas e ofertas">
        <Bone className="mt-8 h-7 w-44" />
        <div className="mt-4">
          <StoreCardBones count={4} />
        </div>
        <Bone className="mt-10 h-7 w-52" />
        <ProductCardBones count={4} layout="list" />
      </Loading>
    )
  }
  const failed = [stores, offers].filter((query) => query.isError)
  if (stores.isError || offers.isError) {
    return (
      <ErrorMessage
        error={stores.error ?? offers.error}
        onRetry={() => {
          failed.forEach((query) => void query.refetch())
        }}
      />
    )
  }

  const { data: storeList } = stores.data
  if (storeList.length === 0) {
    return (
      <Message
        title={place ? `Ainda não há lojas em ${placeName(place)}` : 'Ainda não há lojas por aqui'}
        actions={
          place && (
            <button
              type="button"
              className={buttonClass('secondary')}
              onClick={() => {
                setPlace(null)
              }}
            >
              Ver todos os bairros
            </button>
          )
        }
      >
        {place ? 'Outros bairros podem entregar na sua casa.' : 'As primeiras lojas estão chegando.'}
      </Message>
    )
  }

  const shown = allStores ? storeList : storeList.slice(0, STORES_SHOWN)
  return (
    <>
      <section className="mt-8" aria-labelledby="lojas">
        <h2 id="lojas" className="mb-4 font-display text-headline font-bold">
          {place ? `Lojas em ${placeName(place)}` : 'Lojas de bairro'}
        </h2>
        <ul className={storeListClass}>
          {shown.map((store) => (
            <StoreCard key={store.id} store={store} />
          ))}
        </ul>
        {shown.length < storeList.length && (
          <button
            type="button"
            className={`${buttonClass('secondary')} mt-4`}
            onClick={() => {
              setAllStores(true)
            }}
          >
            Ver as {storeList.length} lojas
          </button>
        )}
      </section>

      {offers.data.data.length > 0 && (
        <section className="mt-10 md:mt-12" aria-labelledby="ofertas">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="ofertas" className="font-display text-headline font-bold">
              Ração e petisco em oferta
            </h2>
            <Link to="/ofertas" className={`${buttonClass('text')} shrink-0 !text-label`}>
              Ver todas
            </Link>
          </div>
          <ul className={productListClass.list}>
            {offers.data.data.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                category={product.category.slug}
                store={product.store}
                seller={product.store}
                layout="list"
              />
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
