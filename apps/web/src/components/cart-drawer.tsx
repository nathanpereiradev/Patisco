import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { canIncrease, removeLine, setCart, setQuantity, useCart, type Cart } from '../lib/cart'
import { money } from '../lib/format'
import { useOpenCart, useProductLink } from '../lib/product-link'
import { cartBlock, useCartPricing, type CartPricing, type PricedLine } from '../lib/use-cart-pricing'
import { Sheet } from './sheet'
import { Message } from './states'
import { Stepper } from './stepper'
import { buttonClass } from './ui'

export function CartDrawer() {
  const { open, close } = useOpenCart()
  const cart = useCart()
  // Cada abertura monta de novo e confere os preços; na saída, o conteúdo fica até a animação acabar.
  const [opening, setOpening] = useState(open ? 1 : 0)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setOpening(opening + 1)
  }
  const shown = opening > 0

  return (
    <Sheet
      open={open}
      onClose={close}
      title="Sacola"
      tall
      side
      footer={shown && cart && <CartFooter key={opening} onClose={close} />}
    >
      {shown && <CartContents key={opening} onClose={close} />}
    </Sheet>
  )
}

interface Removed {
  /** A sacola como estava, para desfazer. */
  cart: Cart
  index: number
  name: string
}

function CartContents({ onClose }: { onClose: () => void }) {
  const pricing = useCartPricing()
  const { cart, lines } = pricing
  const [removed, setRemoved] = useState<Removed | null>(null)

  const undo = removed && (
    <div className="flex items-center justify-between gap-3 border-b border-line py-2 text-label">
      <p role="status" className="min-w-0">
        {removed.name} saiu da sacola.
      </p>
      <button
        type="button"
        autoFocus
        className={`${buttonClass('text')} min-h-11! shrink-0 text-label!`}
        onClick={() => {
          setCart(removed.cart)
          setRemoved(null)
        }}
      >
        Desfazer
      </button>
    </div>
  )

  if (!cart) {
    return (
      <>
        {undo}
        <Message
          title="Sua sacola está vazia"
          actions={
            <button type="button" className={buttonClass('secondary')} onClick={onClose}>
              Continuar olhando
            </button>
          }
        >
          Escolha um bolo, um petisco ou a ração da semana. Os itens ficam guardados aqui.
        </Message>
      </>
    )
  }

  // Qualquer outra mudança encerra o desfazer: ele voltaria a sacola inteira no tempo.
  const change = (next: Cart) => {
    setRemoved(null)
    setCart(next)
  }

  return (
    <>
      <p className="text-label text-muted">
        Pedido para{' '}
        <Link to={`/${cart.store.slug}`} className="font-medium text-ink underline underline-offset-4">
          {cart.store.name}
        </Link>
      </p>
      {pricing.store?.is_open === false && (
        <p className="mt-3 rounded-md bg-surface-2 p-3 text-label font-medium">
          A loja está fechada agora. Você pode montar a sacola e enviar o pedido quando ela abrir.
        </p>
      )}
      <ul className="mt-2">
        {lines.map((entry, index) => (
          <li key={entry.line.id}>
            {removed?.index === index && undo}
            <CartLineRow
              entry={entry}
              canIncrease={canIncrease(cart, entry.line)}
              onQuantity={(quantity) => {
                change(setQuantity(cart, entry.line.id, quantity))
              }}
              onRemove={() => {
                setRemoved({ cart, index, name: entry.line.product_name })
                setCart(removeLine(cart, entry.line.id))
              }}
            />
          </li>
        ))}
      </ul>
      {removed && removed.index >= lines.length && undo}
    </>
  )
}

const lineProblems: Partial<Record<PricedLine['status'], string>> = {
  unavailable: 'Saiu do cardápio. Remova para continuar.',
  changed: 'A loja mudou as opções. Toque em Editar e escolha de novo.',
  error: 'Não deu para conferir o preço.',
}

interface CartLineRowProps {
  entry: PricedLine
  canIncrease: boolean
  onQuantity: (quantity: number) => void
  onRemove: () => void
}

function CartLineRow({ entry, canIncrease: increase, onQuantity, onRemove }: CartLineRowProps) {
  const productLink = useProductLink()
  const { line, status } = entry
  const pet = [line.pet_name, line.pet_age].filter(Boolean).join(', ')
  const problem = lineProblems[status]
  const smallButton = `${buttonClass('text')} min-h-11! px-1 text-label!`

  return (
    <article aria-label={line.product_name} className="border-b border-line py-4">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="min-w-0 text-title font-semibold">{line.product_name}</h3>
        <p className="tabular shrink-0 text-title font-semibold">
          {status === 'ready' ? (
            money(entry.item.line_total_cents)
          ) : status === 'loading' ? (
            <span className="text-label font-medium text-muted">Calculando</span>
          ) : (
            <span className="text-label font-medium text-muted">Sem preço</span>
          )}
        </p>
      </div>
      {status === 'ready' && entry.item.options.length > 0 && (
        <ul className="mt-1 text-label text-muted">
          {entry.item.options.map((option) => (
            <li key={option.option_id}>
              {option.group_name}: {option.option_name}
            </li>
          ))}
        </ul>
      )}
      {pet && <p className="mt-1 text-label text-muted">Para {pet}</p>}
      {line.notes && <p className="mt-1 text-label whitespace-pre-line text-muted">Observação: {line.notes}</p>}
      {problem && <p className="mt-2 text-label font-medium text-danger">{problem}</p>}
      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="flex gap-3">
          {status !== 'unavailable' && (
            <Link
              {...productLink(line.product_id, line.id)}
              className={smallButton}
              aria-label={`Editar ${line.product_name}`}
            >
              Editar
            </Link>
          )}
          <button
            type="button"
            className={smallButton}
            aria-label={`Remover ${line.product_name}`}
            onClick={onRemove}
          >
            Remover
          </button>
        </div>
        {status !== 'unavailable' && (
          <Stepper value={line.quantity} label={line.product_name} canIncrease={increase} onChange={onQuantity} />
        )}
      </div>
    </article>
  )
}

/** Quanto falta para o mínimo. A barra é só reforço: o texto diz tudo. */
function MinimumProgress({ pricing }: { pricing: CartPricing }) {
  const { store, subtotalCents } = pricing
  if (!store || subtotalCents === null || subtotalCents >= store.min_order_cents) return null
  return (
    <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
      <div
        className="h-full origin-left rounded-full bg-ink"
        style={{ transform: `scaleX(${subtotalCents / store.min_order_cents})` }}
      />
    </div>
  )
}

function CartFooter({ onClose }: { onClose: () => void }) {
  const pricing = useCartPricing()
  const { pathname } = useLocation()
  const block = cartBlock(pricing)
  const advanceClass = `${buttonClass()} mt-3 w-full`

  return (
    <div>
      <p className="flex items-baseline justify-between gap-4">
        <span className="text-body">Subtotal</span>
        <span className="tabular text-title font-semibold">
          {pricing.subtotalCents === null ? '–' : money(pricing.subtotalCents)}
        </span>
      </p>
      {/* Duas linhas reservadas: o motivo aparece e some sem mover o botão. */}
      <div className="mt-1 min-h-10 text-label text-muted">
        <p role="status">{block ? block.message : 'Entrega e data você escolhe na próxima etapa.'}</p>
        {block?.reason === 'minimum' && <MinimumProgress pricing={pricing} />}
      </div>
      {block?.reason === 'error' ? (
        <button type="button" className={`${buttonClass('secondary')} mt-3 w-full`} onClick={pricing.refetch}>
          Conferir de novo
        </button>
      ) : block ? (
        <button type="button" disabled className={`${advanceClass}`}>
          Continuar para o pedido
        </button>
      ) : pathname === '/checkout' ? (
        <button type="button" className={advanceClass} onClick={onClose}>
          Voltar para o pedido
        </button>
      ) : (
        // Substitui a sacola no histórico: voltar do checkout ou da confirmação cai na loja, não em uma sacola aberta.
        <Link to="/checkout" replace className={advanceClass}>
          Continuar para o pedido
        </Link>
      )}
    </div>
  )
}
