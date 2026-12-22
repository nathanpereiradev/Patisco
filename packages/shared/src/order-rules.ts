import type { ProductDetail, ProductOptionGroup } from './catalog'
import {
  MAX_ITEM_QUANTITY,
  MAX_ORDER_ITEMS,
  MAX_ORDER_QUANTITY,
  type FulfillmentType,
  type OrderItemConfirmation,
  type OrderItemInput,
} from './orders'

/** O que o cálculo precisa do produto. `option_groups` traz só opções ativas, como na API. */
export type PriceableProduct = Pick<ProductDetail, 'id' | 'name' | 'price_cents' | 'option_groups'>
export type ItemSelection = Pick<OrderItemInput, 'quantity' | 'options'>

export type ItemIssueCode =
  | 'invalid_quantity'
  | 'unknown_group'
  | 'duplicate_group'
  | 'duplicate_option'
  | 'option_unavailable'
  | 'below_min_select'
  | 'above_max_select'

export interface ItemIssue {
  code: ItemIssueCode
  group_id?: string
  message: string
}

export type PricedItem = Omit<OrderItemConfirmation, 'pet_name' | 'pet_age' | 'notes'>
export type ItemResult = { ok: true; item: PricedItem } | { ok: false; issues: ItemIssue[] }

const isValidQuantity = (quantity: number, max: number) =>
  Number.isInteger(quantity) && quantity >= 1 && quantity <= max

function checkGroup(group: ProductOptionGroup, optionIds: string[]): ItemIssue[] {
  const issues: ItemIssue[] = []
  const add = (code: ItemIssueCode, message: string) => issues.push({ code, group_id: group.id, message })
  const unique = new Set(optionIds)

  if (unique.size !== optionIds.length) add('duplicate_option', `${group.name}: opção repetida.`)
  if ([...unique].some((id) => !group.options.some((option) => option.id === id))) {
    add('option_unavailable', `${group.name}: opção indisponível.`)
  }
  if (unique.size < Math.max(group.min_select, group.required ? 1 : 0)) {
    add('below_min_select', `${group.name}: escolha pelo menos ${Math.max(group.min_select, 1)}.`)
  }
  if (unique.size > group.max_select) {
    add('above_max_select', `${group.name}: escolha no máximo ${group.max_select}.`)
  }
  return issues
}

/** Valida as escolhas de um item e calcula o preço a partir do catálogo, nunca do que foi enviado. */
export function priceItem(product: PriceableProduct, selection: ItemSelection): ItemResult {
  const issues: ItemIssue[] = []
  if (!isValidQuantity(selection.quantity, MAX_ITEM_QUANTITY)) {
    issues.push({ code: 'invalid_quantity', message: `Escolha de 1 a ${MAX_ITEM_QUANTITY} unidades.` })
  }

  const chosen = new Map<string, string[]>()
  for (const { group_id, option_ids } of selection.options) {
    if (!product.option_groups.some((group) => group.id === group_id)) {
      issues.push({ code: 'unknown_group', group_id, message: 'Este grupo não pertence ao produto.' })
    } else if (chosen.has(group_id)) {
      issues.push({ code: 'duplicate_group', group_id, message: 'Grupo enviado mais de uma vez.' })
    } else {
      chosen.set(group_id, option_ids)
    }
  }
  for (const group of product.option_groups) issues.push(...checkGroup(group, chosen.get(group.id) ?? []))
  if (issues.length > 0) return { ok: false, issues }

  // Percorre o catálogo, e não o que foi enviado, para manter a ordem do cardápio.
  const options = product.option_groups.flatMap((group) =>
    group.options
      .filter((option) => chosen.get(group.id)?.includes(option.id))
      .map((option) => ({
        group_id: group.id,
        option_id: option.id,
        group_name: group.name,
        option_name: option.name,
        price_delta_cents: option.price_delta_cents,
      })),
  )
  const optionsTotal = options.reduce((sum, option) => sum + option.price_delta_cents, 0)
  const unitTotal = product.price_cents + optionsTotal
  return {
    ok: true,
    item: {
      product_id: product.id,
      product_name: product.name,
      quantity: selection.quantity,
      unit_base_price_cents: product.price_cents,
      options_total_cents: optionsTotal,
      unit_total_cents: unitTotal,
      line_total_cents: unitTotal * selection.quantity,
      options,
    },
  }
}

export interface OrderIssue extends ItemIssue {
  /** Nulo quando o problema é do pedido inteiro. */
  item_index: number | null
}

export interface OrderPricing {
  items: PricedItem[]
  subtotal_cents: number
  delivery_fee_cents: number
  total_cents: number
}

export type OrderResult = { ok: true; pricing: OrderPricing } | { ok: false; issues: OrderIssue[] }

export function priceOrder(
  lines: { product: PriceableProduct; selection: ItemSelection }[],
  fulfillment: { type: FulfillmentType; delivery_fee_cents: number | null },
): OrderResult {
  const issues: OrderIssue[] = []
  const items: PricedItem[] = []
  const quantity = lines.reduce((sum, { selection }) => sum + selection.quantity, 0)
  if (lines.length > MAX_ORDER_ITEMS || !isValidQuantity(quantity, MAX_ORDER_QUANTITY)) {
    issues.push({
      code: 'invalid_quantity',
      item_index: null,
      message: `O pedido aceita até ${MAX_ORDER_ITEMS} itens e ${MAX_ORDER_QUANTITY} unidades.`,
    })
  }
  for (const [index, { product, selection }] of lines.entries()) {
    const result = priceItem(product, selection)
    if (result.ok) items.push(result.item)
    else issues.push(...result.issues.map((issue) => ({ ...issue, item_index: index })))
  }
  if (issues.length > 0) return { ok: false, issues }

  const subtotal = items.reduce((sum, item) => sum + item.line_total_cents, 0)
  const deliveryFee = fulfillment.type === 'delivery' ? (fulfillment.delivery_fee_cents ?? 0) : 0
  return {
    ok: true,
    pricing: {
      items,
      subtotal_cents: subtotal,
      delivery_fee_cents: deliveryFee,
      total_cents: subtotal + deliveryFee,
    },
  }
}

export const MAX_SCHEDULE_DAYS = 365
const HOUR_MS = 3_600_000

export type ScheduleIssue = 'required' | 'too_soon' | 'too_far'

/**
 * `leadTimeHours` é o maior prazo entre os itens; 0 quando tudo é pronta entrega.
 * Aí a data é opcional, mas não pode estar no passado.
 */
export function checkSchedule(params: {
  scheduledFor: string | undefined
  leadTimeHours: number
  now: Date
}): ScheduleIssue | null {
  const { scheduledFor, leadTimeHours, now } = params
  if (scheduledFor === undefined) return leadTimeHours > 0 ? 'required' : null
  const wait = Date.parse(scheduledFor) - now.getTime()
  if (Number.isNaN(wait) || wait < leadTimeHours * HOUR_MS) return 'too_soon'
  return wait > MAX_SCHEDULE_DAYS * 24 * HOUR_MS ? 'too_far' : null
}
