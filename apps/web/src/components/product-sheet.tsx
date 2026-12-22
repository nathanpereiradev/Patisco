import { CaretRightIcon } from '@phosphor-icons/react/dist/csr/CaretRight'
import type { ProductDetail, ProductOptionGroup } from '@patisco/shared'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { kindCategories } from '../icons'
import { ApiError } from '../lib/api'
import { availabilityLabels, groupRule, kindLabels, money, speciesLabels } from '../lib/format'
import { useOpenProduct } from '../lib/product-link'
import { productQuery, storeQuery } from '../lib/queries'
import { Photo } from './photo'
import { Sheet } from './sheet'
import { Bone, ErrorMessage, Loading, Message } from './states'
import { buttonClass, DietaryTagLabel, DiscountLabel, Price } from './ui'
import { WhatsappButton } from './whatsapp-button'

export function ProductSheet() {
  const { productId, close } = useOpenProduct()
  // Guarda o último produto para o conteúdo não sumir durante a animação de saída.
  const [shownId, setShownId] = useState(productId)
  if (productId && productId !== shownId) setShownId(productId)

  const query = useQuery({ ...productQuery(shownId ?? ''), enabled: productId !== null })
  const product = query.isError ? undefined : query.data
  const notFound = query.error instanceof ApiError && query.error.kind === 'not_found'

  return (
    <Sheet
      open={productId !== null}
      onClose={close}
      title={product ? product.category.name : 'Produto'}
      tall
      footer={product && <StoreContact key={product.id} product={product} />}
    >
      {product ? (
        <ProductInfo product={product} />
      ) : notFound ? (
        <Message
          title="Este produto saiu do cardápio"
          actions={
            <button type="button" className={buttonClass('secondary')} onClick={close}>
              Voltar para a vitrine
            </button>
          }
        >
          A loja pode ter pausado a venda, ou o link está incompleto.
        </Message>
      ) : query.isError ? (
        <ErrorMessage error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Loading label="Carregando produto">
          <Bone className="aspect-4/3 w-full rounded-lg md:aspect-2/1" />
          <Bone className="mt-5 h-7 w-4/5" />
          <Bone className="mt-3 h-6 w-1/3" />
          <Bone className="mt-5 h-19 w-full rounded-md" />
          <Bone className="mt-5 h-5 w-full" />
          <Bone className="mt-2 h-5 w-2/3" />
        </Loading>
      )}
    </Sheet>
  )
}

function ProductInfo({ product }: { product: ProductDetail }) {
  const { pathname } = useLocation()
  const { store } = product
  const onStorePage = pathname === `/${store.slug}`

  return (
    <>
      <Photo
        url={product.image_url}
        alt={product.name}
        category={product.category.slug}
        className="aspect-4/3 w-full rounded-lg md:aspect-2/1"
        bleed
        priority
      />
      <h3 className="mt-5 font-display text-headline font-bold">{product.name}</h3>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <Price cents={product.price_cents} originalCents={product.original_price_cents} large />
        {product.discount_percent !== null && <DiscountLabel percent={product.discount_percent} />}
      </div>
      {product.is_customizable && (
        <p className="mt-1 text-label text-muted">Preço de partida, antes dos acréscimos.</p>
      )}

      {!onStorePage && (
        <Link
          to={`/${store.slug}`}
          className="pressable mt-5 flex items-center gap-3 rounded-md border border-line p-2.5 hover:bg-surface-2"
        >
          <Photo url={null} category={kindCategories[store.kind]} className="size-12 shrink-0 rounded-sm" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-label font-medium">{store.name}</span>
            <span className="block truncate text-label text-muted">
              {kindLabels[store.kind]}, {store.neighborhood}
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-label font-medium text-action">
            Visitar loja
            <CaretRightIcon size={16} aria-hidden="true" />
          </span>
        </Link>
      )}

      {product.description && <p className="mt-5 text-body">{product.description}</p>}

      <dl className="tabular mt-5 grid grid-cols-2 gap-4 border-y border-line py-4 text-label">
        <div>
          <dt className="text-muted">Feito para</dt>
          <dd className="mt-0.5 font-medium">{speciesLabels[product.species]}</dd>
        </div>
        <div>
          <dt className="text-muted">Quando fica pronto</dt>
          <dd className="mt-0.5 font-medium">
            {product.lead_time_hours === null
              ? availabilityLabels.ready
              : `${product.lead_time_hours} horas após a encomenda`}
          </dd>
        </div>
      </dl>

      {product.dietary_tags.length > 0 && (
        <ul aria-label="Selos alimentares" className="mt-5 flex flex-wrap gap-2">
          {product.dietary_tags.map((tag) => (
            <li key={tag}>
              <DietaryTagLabel tag={tag} />
            </li>
          ))}
        </ul>
      )}

      {product.option_groups.length > 0 && <Options groups={product.option_groups} />}
    </>
  )
}

/** Só leitura: a escolha interativa entra na v0.2.0-beta.1. */
function Options({ groups }: { groups: ProductOptionGroup[] }) {
  return (
    <section className="mt-8" aria-labelledby="opcoes">
      <h3 id="opcoes" className="font-display text-headline font-bold">
        O que dá para escolher
      </h3>
      <p className="mt-2 text-label text-muted">
        A montagem pelo app chega na versão 0.2.0-beta.1. Por enquanto, combine as escolhas com a loja pelo
        WhatsApp.
      </p>
      {groups.map((group) => (
        <section key={group.id} className="mt-6">
          <div className="flex items-baseline justify-between gap-3">
            <h4 className="text-title font-semibold">{group.name}</h4>
            <p className="tabular shrink-0 text-label text-muted">
              {groupRule(group)}, {group.required ? 'obrigatório' : 'opcional'}
            </p>
          </div>
          <ul className="mt-2 divide-y divide-line">
            {group.options.map((option) => (
              <li key={option.id} className="flex items-baseline justify-between gap-4 py-2.5 text-body">
                <span>{option.name}</span>
                <span className="tabular shrink-0 text-label text-muted">
                  {option.price_delta_cents === 0 ? 'Incluso' : `+ ${money(option.price_delta_cents)}`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  )
}

/** O telefone só vem no detalhe da loja. Chega à parte, sem segurar o produto, no espaço já reservado. */
function StoreContact({ product }: { product: ProductDetail }) {
  const query = useQuery(storeQuery(product.store.slug))
  if (query.data) return <WhatsappButton phone={query.data.whatsapp} productName={product.name} />
  if (query.isError) {
    return (
      <button type="button" className={`${buttonClass('secondary')} w-full`} onClick={() => void query.refetch()}>
        Contato não carregou. Tentar de novo
      </button>
    )
  }
  return (
    <p
      role="status"
      className="flex h-12 items-center justify-center rounded-md bg-surface-2 text-title font-semibold text-muted"
    >
      Buscando o WhatsApp da loja…
    </p>
  )
}
