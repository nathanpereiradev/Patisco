import {
  checkSchedule,
  formatCents,
  formatOrderMessage,
  priceOrder,
  whatsappUrl,
  type CreateOrderResponse,
  type ErrorCode,
  type ErrorResponse,
  type OrderConfirmation,
  type OrderIssue,
  type ParsedOrderInput,
  type ScheduleIssue,
} from '@patisco/shared'
import { generatePublicCode } from '../lib/public-code'
import { findOrderCatalog, insertOrder, isPublicCodeCollision } from '../repositories/orders'

const MAX_CODE_ATTEMPTS = 5

export interface OrderFailure {
  ok: false
  status: 404 | 409 | 422
  code: ErrorCode
  message: string
  details?: ErrorResponse['error']['details']
}

export type CreateOrderResult = { ok: true; data: CreateOrderResponse['data'] } | OrderFailure

const failure = (
  status: OrderFailure['status'],
  code: ErrorCode,
  message: string,
  details?: OrderFailure['details'],
): OrderFailure => ({ ok: false, status, code, message, ...(details && { details }) })

function issueField({ item_index, group_id }: OrderIssue): string {
  if (item_index === null) return 'items'
  return group_id ? `items.${item_index}.options.${group_id}` : `items.${item_index}.quantity`
}

function scheduleFailure(issue: ScheduleIssue, leadTimeHours: number): OrderFailure {
  const messages: Record<ScheduleIssue, string> = {
    required: `Informe a data: este pedido precisa de ${leadTimeHours} horas de antecedência.`,
    too_soon:
      leadTimeHours > 0
        ? `Escolha uma data com pelo menos ${leadTimeHours} horas de antecedência.`
        : 'Escolha uma data que ainda não passou.',
    too_far: 'Escolha uma data dentro de um ano.',
  }
  const code = issue === 'required' ? 'schedule_required' : 'schedule_invalid'
  return failure(422, code, messages[issue], [{ field: 'scheduled_for', message: messages[issue] }])
}

/** Confere o pedido contra o catálogo do D1, recalcula tudo e grava. Relógio e código entram por fora para os testes. */
export async function createOrder(
  db: D1Database,
  input: ParsedOrderInput,
  { now = () => new Date(), generateCode = generatePublicCode } = {},
): Promise<CreateOrderResult> {
  const catalog = await findOrderCatalog(
    db,
    input.store_id,
    input.items.map((item) => item.product_id),
  )
  if (!catalog) return failure(404, 'not_found', 'Loja não encontrada.')
  const { store, products } = catalog

  if (!store.is_open) return failure(409, 'store_closed', 'A loja está fechada e não recebe pedidos agora.')
  if (!(input.fulfillment_type === 'delivery' ? store.delivery_enabled : store.pickup_enabled)) {
    const message =
      input.fulfillment_type === 'delivery' ? 'Esta loja não faz entrega.' : 'Esta loja não tem retirada.'
    return failure(422, 'fulfillment_unavailable', message, [{ field: 'fulfillment_type', message }])
  }

  const lines = input.items.map((selection) => ({ selection, product: products.get(selection.product_id) }))
  const available = lines.flatMap(({ selection, product }) => (product ? [{ selection, product }] : []))
  if (available.length < lines.length) {
    const message = 'Produto indisponível nesta loja.'
    return failure(
      422,
      'product_unavailable',
      'Um ou mais produtos não estão disponíveis nesta loja.',
      lines.flatMap(({ product }, index) => (product ? [] : [{ field: `items.${index}.product_id`, message }])),
    )
  }

  const priced = priceOrder(available, {
    type: input.fulfillment_type,
    delivery_fee_cents: store.delivery_fee_cents,
  })
  if (!priced.ok) {
    return failure(
      422,
      'invalid_options',
      'Confira as opções escolhidas.',
      priced.issues.map((issue) => ({ field: issueField(issue), message: issue.message })),
    )
  }
  const { items, ...totals } = priced.pricing

  const createdAt = now()
  const leadTimeHours = Math.max(...available.map(({ product }) => product.lead_time_hours ?? 0))
  const scheduleIssue = checkSchedule({ scheduledFor: input.scheduled_for, leadTimeHours, now: createdAt })
  if (scheduleIssue) return scheduleFailure(scheduleIssue, leadTimeHours)

  if (totals.subtotal_cents < store.min_order_cents) {
    return failure(422, 'below_minimum_order', 'O pedido não atingiu o valor mínimo da loja.', [
      { field: 'items', message: `Mínimo de ${formatCents(store.min_order_cents)}, sem contar a entrega.` },
    ])
  }

  const order: Omit<OrderConfirmation, 'public_code'> = {
    status: 'new',
    store: { slug: store.slug, name: store.name },
    fulfillment_type: input.fulfillment_type,
    payment_method: input.payment_method,
    scheduled_for: input.scheduled_for ?? null,
    items: items.map((item, index) => ({
      ...item,
      pet_name: input.items[index]?.pet_name ?? null,
      pet_age: input.items[index]?.pet_age ?? null,
      notes: input.items[index]?.notes ?? null,
    })),
    ...totals,
    created_at: createdAt.toISOString(),
  }

  for (let attempt = 1; ; attempt += 1) {
    const confirmed: OrderConfirmation = { public_code: generateCode(), ...order }
    // A mensagem é montada antes de gravar: se ela falhar, não sobra pedido no banco.
    const message = formatOrderMessage({
      ...confirmed,
      store_name: store.name,
      customer_name: input.customer_name,
      notes: input.notes,
      ...(input.fulfillment_type === 'delivery' && {
        delivery_address: input.delivery_address,
        delivery_neighborhood: input.delivery_neighborhood,
        delivery_complement: input.delivery_complement,
      }),
    })
    const data = {
      order: confirmed,
      whatsapp_url: whatsappUrl(store.whatsapp, message),
      whatsapp_message: message,
    }
    try {
      await insertOrder(db, store.id, input, confirmed)
      return { ok: true, data }
    } catch (error) {
      if (!isPublicCodeCollision(error) || attempt >= MAX_CODE_ATTEMPTS) throw error
    }
  }
}
