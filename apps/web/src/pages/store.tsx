import { ArrowLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowLeft'
import type { StoreDetail } from '@patisco/shared'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { Photo } from '../components/photo'
import { layoutFor, ProductCard, ProductCardBones, productListClass } from '../components/product-card'
import { Bone, ErrorMessage, Loading, Message } from '../components/states'
import { OpenStatus } from '../components/store-card'
import { buttonClass, DiscountLabel } from '../components/ui'
import { WhatsappButton } from '../components/whatsapp-button'
import { kindCategories } from '../icons'
import { ApiError } from '../lib/api'
import { kindLabels, money, plural } from '../lib/format'
import { storeQuery } from '../lib/queries'
import { useTitle } from '../lib/use-title'
import { NotFoundMessage } from './not-found'

const coverClass = 'h-40 w-full rounded-lg md:h-full md:min-h-72'
const headerClass = 'grid gap-5 md:grid-cols-2 md:gap-10'

export function StorePage() {
  const { slug = '' } = useParams()
  const query = useQuery(storeQuery(slug))
  const notFound = query.error instanceof ApiError && query.error.kind === 'not_found'
  useTitle(query.data?.name ?? (notFound ? 'Loja não encontrada' : 'Loja'))

  if (query.isPending) return <StoreBones />
  if (notFound) return <NotFoundMessage />
  if (query.isError) return <ErrorMessage error={query.error} onRetry={() => void query.refetch()} />
  return <Store store={query.data} />
}

function BackLink() {
  return (
    <Link to="/" className={`${buttonClass('text')} mb-2 !min-h-11 !text-label md:-mt-4`}>
      <ArrowLeftIcon size={16} aria-hidden="true" />
      Todas as lojas
    </Link>
  )
}

function Store({ store }: { store: StoreDetail }) {
  const { count, max_discount_percent } = store.offers_summary
  return (
    <>
      <BackLink />
      <header className={headerClass}>
        <Photo
          url={store.cover_url ?? store.logo_url}
          category={kindCategories[store.kind]}
          className={coverClass}
          bleed
          priority
        />
        <div className="md:py-2">
          <h1 className="font-display text-headline font-bold tracking-[-0.01em] md:text-display">{store.name}</h1>
          <p className="mt-1 text-label text-muted">
            {kindLabels[store.kind]} em {store.neighborhood}, {store.city}
          </p>
          <p className="mt-1 text-label font-medium">
            <OpenStatus open={store.is_open} />
          </p>
          {store.short_description && <p className="mt-3 text-body">{store.short_description}</p>}
          <dl className="tabular mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-y border-line py-4 text-label">
            <Fact term="Entrega">
              {store.delivery_fee_cents === null
                ? 'Não entrega'
                : store.delivery_fee_cents === 0
                  ? 'Grátis'
                  : money(store.delivery_fee_cents)}
            </Fact>
            <Fact term="Retirada">{store.pickup_enabled ? 'No balcão' : 'Não tem'}</Fact>
            <Fact term="Pedido mínimo">
              {store.min_order_cents === 0 ? 'Sem mínimo' : money(store.min_order_cents)}
            </Fact>
            <Fact term="Encomenda">
              {store.order_lead_time_hours === null
                ? 'Combine com a loja'
                : `${store.order_lead_time_hours} horas antes`}
            </Fact>
          </dl>
          {store.order_policy && <p className="mt-3 text-label text-muted">{store.order_policy}</p>}
          <div className="mt-5">
            <WhatsappButton phone={store.whatsapp} />
          </div>
        </div>
      </header>

      {count > 0 && max_discount_percent !== null && (
        <p className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-1 text-body font-medium">
          {plural(count, 'oferta', 'ofertas')} no cardápio
          <DiscountLabel percent={max_discount_percent} />
        </p>
      )}

      {store.catalog.length === 0 ? (
        <Message title="O cardápio está sendo preparado">
          Esta loja ainda não publicou produtos. Fale com ela pelo WhatsApp para saber o que tem hoje.
        </Message>
      ) : (
        store.catalog.map(({ category, products }) => {
          const layout = layoutFor(category.slug)
          // Oferta primeiro; o resto fica na ordem da loja.
          const ordered = products.toSorted(
            (a, b) => Number(b.discount_percent !== null) - Number(a.discount_percent !== null),
          )
          return (
            <section key={category.id} className="mt-8 md:mt-12" aria-labelledby={category.slug}>
              <h2
                id={category.slug}
                className={`font-display text-headline font-bold ${layout === 'grid' ? 'mb-4' : ''}`}
              >
                {category.name}
              </h2>
              <ul className={productListClass[layout]}>
                {ordered.map((product) => (
                  <ProductCard key={product.id} product={product} category={category.slug} layout={layout} seller={store} />
                ))}
              </ul>
            </section>
          )
        })
      )}
    </>
  )
}

function Fact({ term, children }: { term: string; children: string }) {
  return (
    <div>
      <dt className="text-muted">{term}</dt>
      <dd className="mt-0.5 font-medium">{children}</dd>
    </div>
  )
}

function StoreBones() {
  return (
    <>
      <BackLink />
      <Loading label="Carregando loja">
        <div className={headerClass}>
          <Bone className={`${coverClass} !rounded-lg`} />
          <div className="space-y-3 md:py-2">
            <Bone className="h-7 w-4/5" />
            <Bone className="h-10 w-3/5" />
            <Bone className="h-12 w-full" />
            <Bone className="h-28 w-full" />
            <Bone className="h-10 w-full" />
            <Bone className="h-12 w-full rounded-md" />
          </div>
        </div>
        <Bone className="mt-8 h-7 w-44 md:mt-12" />
        <ProductCardBones count={4} layout="list" />
      </Loading>
    </>
  )
}
