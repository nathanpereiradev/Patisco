import { ToteIcon } from '@phosphor-icons/react/dist/csr/Tote'
import { Link } from 'react-router'
import { countUnits } from '../lib/cart'
import { money, plural } from '../lib/format'
import { useCartLink } from '../lib/product-link'
import { cartBlock, useCartPricing, type CartPricing } from '../lib/use-cart-pricing'

/** Subtotal conferido ou o que falta para ter um. Nunca um valor antigo. */
function subtotalText(pricing: CartPricing) {
  if (pricing.subtotalCents !== null) return money(pricing.subtotalCents)
  const reason = cartBlock(pricing)?.reason
  if (reason === 'items' || reason === 'store_gone') return 'Rever itens'
  return reason === 'error' ? 'Sem preço' : 'Calculando'
}

/** Celular: acima da navegação, só com itens. A altura dela já está reservada no fim da página. */
export function CartBar() {
  const pricing = useCartPricing()
  const link = useCartLink()
  if (!pricing.cart) return null
  return (
    <Link
      {...link}
      className="cart-bar fixed inset-x-4 z-10 flex h-14 items-center gap-3 rounded-lg border border-line bg-surface px-4 text-label font-medium shadow-(--shadow-float) md:hidden"
    >
      <ToteIcon size={24} aria-hidden="true" className="shrink-0" />
      <span className="tabular min-w-0 flex-1 truncate">
        {plural(countUnits(pricing.cart.lines), 'item', 'itens')} · {subtotalText(pricing)}
      </span>
      <span className="shrink-0 text-action">Ver sacola</span>
    </Link>
  )
}

/** Desktop: lugar fixo no cabeçalho, com ou sem itens, para nada se mexer. */
export function CartButton() {
  const pricing = useCartPricing()
  const link = useCartLink()
  const units = countUnits(pricing.cart?.lines ?? [])
  return (
    <Link
      {...link}
      className="pressable hidden h-11 w-52 shrink-0 items-center gap-2 rounded-md px-3.5 border border-line-strong bg-surface text-label font-medium hover:bg-surface-2 md:inline-flex"
    >
      <ToteIcon size={20} aria-hidden="true" />
      <span className="tabular">
        {units === 0 ? 'Sacola vazia' : `${plural(units, 'item', 'itens')} · ${subtotalText(pricing)}`}
      </span>
    </Link>
  )
}
