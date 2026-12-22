import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { addItem, getCart, setCart, type CartItem, type CartStore } from '../lib/cart'
import { CartContext, type CartActions } from './cart-context'
import { Sheet } from './sheet'
import { buttonClass } from './ui'

const NOTICE_MS = 5000

interface Conflict {
  currentStore: string
  store: CartStore
  item: CartItem
  onAdded: (() => void) | undefined
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [conflict, setConflict] = useState<Conflict | null>(null)
  const [asking, setAsking] = useState(false)
  const [notice, setNotice] = useState('')
  const [announcement, setAnnouncement] = useState('')

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => {
      setNotice('')
    }, NOTICE_MS)
    return () => {
      clearTimeout(timer)
    }
  }, [notice])

  const put = useCallback((cart: ReturnType<typeof getCart>, store: CartStore, item: CartItem) => {
    const result = addItem(cart, store, item)
    if (result.ok) {
      setCart(result.cart)
      setNotice('')
      // O espaço no fim alterna para o leitor de tela repetir o aviso no segundo toque igual.
      setAnnouncement((last) => {
        const text = `${item.product_name} entrou na sacola.`
        return last === text ? `${text} ` : text
      })
    }
    return result
  }, [])

  const add = useCallback<CartActions['add']>(
    (store, item, onAdded) => {
      const cart = getCart()
      const result = put(cart, store, item)
      if (result.ok) {
        onAdded?.()
        return null
      }
      if (result.reason === 'limit') return result.message
      setConflict({ currentStore: cart?.store.name ?? '', store, item, onAdded })
      setAsking(true)
      return null
    },
    [put],
  )
  const actions = useMemo<CartActions>(() => ({ add, notify: setNotice }), [add])

  const keep = () => {
    setAsking(false)
  }
  const replace = () => {
    if (!conflict) return
    put(null, conflict.store, conflict.item)
    setAsking(false)
    conflict.onAdded?.()
  }

  return (
    <CartContext value={actions}>
      {children}
      <Sheet
        open={asking}
        onClose={keep}
        title="Trocar de loja?"
        footer={
          <div className="flex flex-col gap-2 md:flex-row-reverse">
            <button type="button" className={`${buttonClass()} md:flex-1`} onClick={replace}>
              Esvaziar e adicionar
            </button>
            <button type="button" className={`${buttonClass('secondary')} md:flex-1`} onClick={keep}>
              Manter sacola
            </button>
          </div>
        }
      >
        {conflict && (
          <p className="text-body">
            Sua sacola tem itens de <strong className="font-semibold">{conflict.currentStore}</strong>. Deseja
            esvaziar a sacola e adicionar de <strong className="font-semibold">{conflict.store.name}</strong>?
          </p>
        )}
      </Sheet>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {notice && (
        <p
          role="alert"
          className="notice fixed inset-x-4 z-20 mx-auto max-w-md rounded-lg border border-line bg-surface px-4 py-3 text-label font-medium shadow-(--shadow-float)"
        >
          {notice}
        </p>
      )}
    </CartContext>
  )
}
