import type { CatalogProduct, CategorySlug, DietaryTag } from '@patisco/shared'
import { Link } from 'react-router'
import { availabilityLabels } from '../lib/format'
import { useProductLink } from '../lib/product-link'
import type { CartStore } from '../lib/cart'
import { Photo } from './photo'
import { QuickAdd } from './quick-add'
import { Bone } from './states'
import { DietaryTagLabel, DiscountLabel, Price } from './ui'

/** Bolo se escolhe pela foto e vai em grade; o resto é lista com a foto à direita. */
export type ProductLayout = 'grid' | 'list'
export const layoutFor = (category?: CategorySlug): ProductLayout =>
  category === 'bolos-festas' ? 'grid' : 'list'

export const productListClass: Record<ProductLayout, string> = {
  grid: 'grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4 md:gap-x-4',
  list: 'grid grid-cols-1 md:grid-cols-2 md:gap-x-10',
}
const rowClass = 'flex min-h-37 items-center gap-4 py-4'

interface ProductCardProps {
  product: CatalogProduct
  category: CategorySlug
  layout: ProductLayout
  /** Loja que vende, para o atalho de adicionar. */
  seller: CartStore
  /** Fora da página da loja, o card diz quem faz. */
  store?: { name: string; neighborhood: string }
  /** Selo filtrado no momento: é o que interessa mostrar. */
  highlight?: DietaryTag | undefined
}

export function ProductCard({ product, category, layout, seller, store, highlight }: ProductCardProps) {
  const productLink = useProductLink()
  const tag = highlight ?? product.dietary_tags[0]
  const availability =
    product.lead_time_hours === null
      ? availabilityLabels[product.availability_type]
      : `Encomenda ${product.lead_time_hours} h`

  const text = (
    <>
      <h3 className="line-clamp-2 text-title font-semibold">{product.name}</h3>
      {store && (
        <p className="truncate text-label text-muted">
          {store.name}, {store.neighborhood}
        </p>
      )}
      <Price cents={product.price_cents} originalCents={product.original_price_cents} />
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
        {/* Um selo por card: o desconto vence, porque é o motivo do preço riscado. */}
        {product.discount_percent !== null && !highlight ? (
          <DiscountLabel percent={product.discount_percent} />
        ) : (
          tag && <DietaryTagLabel tag={tag} />
        )}
        <span className="tabular text-label whitespace-nowrap text-muted">{availability}</span>
      </div>
    </>
  )

  // Encomenda e produto com personalização passam sempre pelo montador.
  const quickAdd = product.availability_type === 'ready' && !product.is_customizable && (
    <QuickAdd productId={product.id} name={product.name} seller={seller} />
  )

  if (layout === 'grid') {
    return (
      <li className="relative">
        <Link {...productLink(product.id)} className="pressable block rounded-lg">
          <Photo
            url={product.image_url}
            category={category}
            species={product.species}
            className="mb-3 aspect-square w-full rounded-lg"
          />
          {text}
        </Link>
        <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square">{quickAdd}</div>
      </li>
    )
  }
  return (
    <li className="relative border-b border-line">
      <Link {...productLink(product.id)} className={`${rowClass} pressable h-full rounded-sm`}>
        <div className="min-w-0 flex-1">{text}</div>
        <Photo
          url={product.image_url}
          category={category}
          className="aspect-4/3 w-28 shrink-0 rounded-md md:w-32"
        />
      </Link>
      <div className="pointer-events-none absolute top-1/2 right-0 aspect-4/3 w-28 -translate-y-1/2 md:w-32">
        {quickAdd}
      </div>
    </li>
  )
}

export function ProductCardBones({ count, layout }: { count: number; layout: ProductLayout }) {
  return (
    <div className={productListClass[layout]}>
      {Array.from({ length: count }, (_, index) =>
        layout === 'grid' ? (
          <div key={index} className="space-y-2">
            <Bone className="aspect-square w-full rounded-lg" />
            <Bone className="h-10 w-11/12" />
            <Bone className="h-5 w-1/2" />
            <Bone className="h-12 w-4/5" />
          </div>
        ) : (
          <div key={index} className={`${rowClass} border-b border-line`}>
            <div className="flex-1 space-y-2">
              <Bone className="h-5 w-11/12" />
              <Bone className="h-4 w-3/5" />
              <Bone className="h-5 w-2/5" />
              <Bone className="h-6 w-4/5" />
            </div>
            <Bone className="aspect-4/3 w-28 shrink-0 rounded-md md:w-32" />
          </div>
        ),
      )}
    </div>
  )
}
