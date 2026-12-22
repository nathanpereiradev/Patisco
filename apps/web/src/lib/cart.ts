import {
  idSchema,
  MAX_ITEM_QUANTITY,
  MAX_ORDER_ITEMS,
  MAX_ORDER_QUANTITY,
  orderTextLimits,
  slugSchema,
} from '@patisco/shared'
import { z } from 'zod'
import { createStored } from './stored'

/** Escolhas de um item. Sem preço: ele vem sempre da API, nunca do aparelho. */
const itemSchema = z.object({
  product_id: idSchema,
  product_name: z.string().min(1),
  quantity: z.int().min(1).max(MAX_ITEM_QUANTITY),
  options: z.array(z.object({ group_id: idSchema, option_ids: z.array(idSchema).min(1) })),
  pet_name: z.string().max(orderTextLimits.pet_name),
  pet_age: z.string().max(orderTextLimits.pet_age),
  notes: z.string().max(orderTextLimits.item_notes),
})
export type CartItem = z.infer<typeof itemSchema>

const cartSchema = z.object({
  version: z.literal(1),
  store: z.object({ slug: slugSchema, name: z.string().min(1) }),
  lines: z
    .array(itemSchema.extend({ id: z.string().min(1) }))
    .min(1)
    .max(MAX_ORDER_ITEMS)
    .refine((lines) => countUnits(lines) <= MAX_ORDER_QUANTITY)
    .refine((lines) => new Set(lines.map((line) => line.id)).size === lines.length),
})
export type Cart = z.infer<typeof cartSchema>
export type CartLine = Cart['lines'][number]
export type CartStore = Cart['store']

export const countUnits = (lines: { quantity: number }[]) => lines.reduce((sum, line) => sum + line.quantity, 0)

/** Dado corrompido ou de outra versão vale como sacola vazia. */
export function parseCart(raw: string | null): Cart | null {
  try {
    const parsed = cartSchema.safeParse(JSON.parse(raw ?? 'null'))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

const stored = createStored('patisco-cart', parseCart)
// Se o que estava salvo não serviu, sai do aparelho já na abertura.
if (!stored.get()) stored.set(null)

export const useCart = stored.use
export const getCart = stored.get
export const setCart = (cart: Cart | null) => {
  stored.set(cart && cart.lines.length > 0 ? JSON.stringify(cart) : null)
}

/** `randomUUID` só existe em HTTPS; assim funciona também ao testar pela rede local. */
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

const signature = (item: CartItem) =>
  JSON.stringify([
    item.product_id,
    item.options
      .map(({ group_id, option_ids }) => [group_id, option_ids.toSorted()] as const)
      .toSorted(([a], [b]) => a.localeCompare(b)),
    item.pet_name.trim(),
    item.pet_age.trim(),
    item.notes.trim(),
  ])

export type AddResult = { ok: true; cart: Cart } | { ok: false; reason: 'other_store' | 'limit'; message: string }

const limit = (message: string): AddResult => ({ ok: false, reason: 'limit', message })

/** Mesmo produto com as mesmas escolhas soma; qualquer diferença abre outra linha. */
export function addItem(cart: Cart | null, store: CartStore, item: CartItem): AddResult {
  if (cart && cart.store.slug !== store.slug) {
    return { ok: false, reason: 'other_store', message: `Sua sacola tem itens de ${cart.store.name}.` }
  }
  const lines = cart?.lines ?? []
  if (countUnits(lines) + item.quantity > MAX_ORDER_QUANTITY) {
    return limit(`O pedido aceita até ${MAX_ORDER_QUANTITY} unidades.`)
  }
  const same = lines.find((line) => signature(line) === signature(item))
  if (same) {
    const quantity = same.quantity + item.quantity
    if (quantity > MAX_ITEM_QUANTITY) return limit(`Cada item aceita até ${MAX_ITEM_QUANTITY} unidades.`)
    return {
      ok: true,
      cart: { version: 1, store, lines: lines.map((line) => (line === same ? { ...line, quantity } : line)) },
    }
  }
  if (lines.length >= MAX_ORDER_ITEMS) return limit(`O pedido aceita até ${MAX_ORDER_ITEMS} itens diferentes.`)
  return { ok: true, cart: { version: 1, store, lines: [...lines, { ...item, id: newId() }] } }
}

export function editItem(cart: Cart, lineId: string, item: CartItem): AddResult {
  const others = cart.lines.filter((line) => line.id !== lineId)
  if (countUnits(others) + item.quantity > MAX_ORDER_QUANTITY) {
    return limit(`O pedido aceita até ${MAX_ORDER_QUANTITY} unidades.`)
  }
  return {
    ok: true,
    cart: { ...cart, lines: cart.lines.map((line) => (line.id === lineId ? { ...item, id: lineId } : line)) },
  }
}

export function canIncrease(cart: Cart, line: CartLine) {
  return line.quantity < MAX_ITEM_QUANTITY && countUnits(cart.lines) < MAX_ORDER_QUANTITY
}

export const setQuantity = (cart: Cart, lineId: string, quantity: number): Cart => ({
  ...cart,
  lines: cart.lines.map((line) => (line.id === lineId ? { ...line, quantity } : line)),
})

export const removeLine = (cart: Cart, lineId: string): Cart => ({
  ...cart,
  lines: cart.lines.filter((line) => line.id !== lineId),
})
