import { createContext, use } from 'react'
import type { CartItem, CartStore } from '../lib/cart'

export interface CartActions {
  /**
   * Põe na sacola. Devolve o motivo quando um limite impede. Se houver itens de outra
   * loja, pergunta antes; `onAdded` só roda quando o item entrou de fato.
   */
  add: (store: CartStore, item: CartItem, onAdded?: () => void) => string | null
  /** Aviso curto e visível, para falha que não tem lugar próprio na tela. */
  notify: (message: string) => void
}

export const CartContext = createContext<CartActions | null>(null)

export function useCartActions(): CartActions {
  const actions = use(CartContext)
  if (!actions) throw new Error('useCartActions precisa do CartProvider.')
  return actions
}
