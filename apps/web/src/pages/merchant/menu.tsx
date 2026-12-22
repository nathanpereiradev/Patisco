import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'
import { normalizeSearchText, type MerchantProduct } from '@patisco/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useNotify } from '../../components/merchant/notice-context'
import { SwitchTrack } from '../../components/merchant/switch'
import { Photo } from '../../components/photo'
import { Bone, ErrorMessage, Loading, Message } from '../../components/states'
import { buttonClass, Chip, DiscountLabel, Price } from '../../components/ui'
import { availabilityLabels, plural } from '../../lib/format'
import { updateProduct } from '../../lib/merchant-api'
import { describeFailure } from '../../lib/merchant-errors'
import { merchantProductsQuery } from '../../lib/merchant-queries'
import { useTitle } from '../../lib/use-title'

const filters = [
  { value: 'todos', label: 'Todos', match: () => true },
  { value: 'ativos', label: 'Ativos', match: (product: MerchantProduct) => product.is_active },
  { value: 'inativos', label: 'Inativos', match: (product: MerchantProduct) => !product.is_active },
  { value: 'ofertas', label: 'Ofertas', match: (product: MerchantProduct) => product.discount_percent !== null },
]

const rowClass = 'flex items-start gap-4 border-b border-line py-4'

export function MenuPage() {
  useTitle('Cardápio')
  const [params, setParams] = useSearchParams()
  const [text, setText] = useState('')
  const query = useQuery(merchantProductsQuery)
  const filter = filters.find(({ value }) => value === params.get('mostrar')) ?? filters[0]
  const terms = normalizeSearchText(text).split(' ')
  const products = (query.data ?? []).filter((product) => {
    const searchable = normalizeSearchText(`${product.name} ${product.category.name}`)
    return filter?.match(product) && terms.every((term) => searchable.includes(term))
  })

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-headline font-bold md:text-display">Cardápio</h1>
        <Link to="/painel/cardapio/novo" className={buttonClass()}>
          <PlusIcon size={20} aria-hidden="true" />
          Novo produto
        </Link>
      </div>

      {query.isPending ? (
        <Loading label="Carregando cardápio">
          <Bone className="mt-5 h-12 w-full rounded-md" />
          <Bone className="mt-4 h-11 w-full" />
          <Bone className="mt-5 h-5 w-24" />
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className={rowClass}>
              <Bone className="aspect-4/3 w-24 shrink-0 rounded-md" />
              <Bone className="h-26 flex-1" />
            </div>
          ))}
        </Loading>
      ) : !query.data ? (
        <ErrorMessage error={query.error} what="O cardápio não chegou" onRetry={() => void query.refetch()} />
      ) : query.data.length === 0 ? (
        <Message title="Seu cardápio está vazio">
          Comece pelo que mais sai: nome, preço e uma foto em luz natural já bastam. O resto você completa depois.
        </Message>
      ) : (
        <>
          <div className="relative mt-5">
            <MagnifyingGlassIcon
              size={20}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              aria-label="Buscar no cardápio"
              placeholder="Buscar no cardápio"
              autoComplete="off"
              value={text}
              onChange={(event) => {
                setText(event.target.value)
              }}
              className="h-12 w-full rounded-md border border-line-strong bg-surface pr-4 pl-12 text-body text-ink placeholder:text-muted"
            />
          </div>
          <div role="group" aria-label="Filtrar produtos" className="scroll-row mt-3">
            {filters.map(({ value, label }) => (
              <Chip
                key={value}
                selected={value === filter?.value}
                onClick={() => {
                  setParams(value === 'todos' ? {} : { mostrar: value }, { replace: true, preventScrollReset: true })
                }}
              >
                {label}
              </Chip>
            ))}
          </div>
          <p role="status" className="tabular mt-4 text-label text-muted">
            {plural(products.length, 'produto', 'produtos')}
          </p>
          {products.length === 0 ? (
            <Message
              title="Nada com esse filtro"
              actions={
                <button
                  type="button"
                  className={buttonClass('secondary')}
                  onClick={() => {
                    setText('')
                    setParams({}, { replace: true })
                  }}
                >
                  Ver o cardápio todo
                </button>
              }
            >
              Nenhum produto combina com a busca e o filtro marcados.
            </Message>
          ) : (
            <ul>
              {products.map((product) => (
                <ProductRow key={product.id} product={product} />
              ))}
            </ul>
          )}
        </>
      )}
    </>
  )
}

function ProductRow({ product }: { product: MerchantProduct }) {
  const client = useQueryClient()
  const notify = useNotify()
  const toggle = useMutation({
    mutationFn: (is_active: boolean) => updateProduct(product.id, { is_active }),
    onSuccess: (saved) => {
      notify(saved.is_active ? `${saved.name} voltou para a vitrine.` : `${saved.name} saiu da vitrine.`)
    },
    onError: (error) => {
      notify(describeFailure(error))
    },
    onSettled: () => client.invalidateQueries({ queryKey: merchantProductsQuery.queryKey }),
  })
  const facts = [
    product.lead_time_hours === null
      ? availabilityLabels[product.availability_type]
      : `Encomenda ${product.lead_time_hours} h`,
    ...(product.is_customizable ? ['Personalizável'] : []),
  ]

  return (
    <li className={rowClass}>
      <Photo
        url={product.image_url}
        category={product.category.slug}
        className="aspect-4/3 w-24 shrink-0 rounded-md md:w-32"
      />
      <div className="min-w-0 flex-1 md:flex md:items-center md:gap-6">
        <div className="min-w-0 flex-1">
          <h2 className="text-title font-semibold">
            <Link to={`/painel/cardapio/${product.id}`} className="rounded-sm hover:underline">
              {product.name}
            </Link>
          </h2>
          <p className="text-label text-muted">{product.category.name}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <Price cents={product.price_cents} originalCents={product.original_price_cents} />
            {product.discount_percent !== null && <DiscountLabel percent={product.discount_percent} />}
          </div>
          <p className="tabular mt-0.5 text-label">{facts.join(', ')}</p>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-5 md:mt-0">
          <button
            type="button"
            role="switch"
            aria-checked={product.is_active}
            aria-label={`${product.is_active ? 'Ativo' : 'Inativo'}: ${product.name}`}
            aria-disabled={toggle.isPending}
            onClick={() => {
              if (!toggle.isPending) toggle.mutate(!product.is_active)
            }}
            className="inline-flex min-h-11 items-center gap-2.5 rounded-sm text-label font-medium"
          >
            <SwitchTrack on={product.is_active} />
            <span className="min-w-12 text-left">{product.is_active ? 'Ativo' : 'Inativo'}</span>
          </button>
          <Link
            to={`/painel/cardapio/${product.id}`}
            aria-label={`Editar ${product.name}`}
            className={`${buttonClass('text')} min-h-11! text-label!`}
          >
            Editar
          </Link>
        </div>
      </div>
    </li>
  )
}
