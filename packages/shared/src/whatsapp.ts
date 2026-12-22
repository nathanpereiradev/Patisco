import { cleanText, type OrderConfirmation, type PaymentMethod } from './orders'

/** As lojas ainda não têm fuso no banco; as do piloto ficam em São Paulo. */
export const STORE_TIME_ZONE = 'America/Sao_Paulo'

export const paymentLabels: Record<PaymentMethod, string> = {
  pix: 'Pix',
  card_on_delivery: 'Cartão na entrega ou retirada',
  cash: 'Dinheiro',
}

export interface OrderMessageInput extends Pick<
  OrderConfirmation,
  | 'public_code'
  | 'items'
  | 'fulfillment_type'
  | 'payment_method'
  | 'scheduled_for'
  | 'subtotal_cents'
  | 'delivery_fee_cents'
  | 'total_cents'
> {
  store_name: string
  customer_name: string
  delivery_address?: string | undefined
  delivery_neighborhood?: string | undefined
  delivery_complement?: string | undefined
  notes?: string | undefined
}

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
/** Reais com espaço comum, para o texto poder ser copiado e comparado. */
export const formatCents = (cents: number) => currency.format(cents / 100).replace(/\s/g, ' ')

const dateTime = new Intl.DateTimeFormat('pt-BR', {
  timeZone: STORE_TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

/** Uma linha só e sem marca de formatação: o texto do cliente não pode imitar linhas do resumo. */
const inline = (text: string) => cleanText(text.replace(/[*_~`]/g, ''))

function itemLines(item: OrderMessageInput['items'][number]): string[] {
  const each = item.quantity > 1 ? ` (${formatCents(item.unit_total_cents)} cada)` : ''
  const lines = [`*${item.quantity}x ${inline(item.product_name)}*${each}: ${formatCents(item.line_total_cents)}`]
  for (const option of item.options) {
    const extra = option.price_delta_cents > 0 ? ` (+${formatCents(option.price_delta_cents)})` : ''
    lines.push(`- ${inline(option.group_name)}: ${inline(option.option_name)}${extra}`)
  }
  if (item.pet_name) lines.push(`- Nome do pet: ${inline(item.pet_name)}`)
  if (item.pet_age) lines.push(`- Idade do pet: ${inline(item.pet_age)}`)
  if (item.notes) lines.push(`- Observação: ${inline(item.notes)}`)
  return lines
}

function fulfillmentLines(order: OrderMessageInput): string[] {
  if (order.fulfillment_type === 'pickup') return ['*Retirada na loja*']
  const lines = [
    `*Entrega:* ${inline(order.delivery_address ?? '')}`,
    `Bairro: ${inline(order.delivery_neighborhood ?? '')}`,
  ]
  if (order.delivery_complement) lines.push(`Complemento: ${inline(order.delivery_complement)}`)
  return lines
}

/** Resumo para a loja. Não leva o telefone do cliente: a conversa já mostra de quem é. */
export function formatOrderMessage(order: OrderMessageInput): string {
  const details = fulfillmentLines(order)
  if (order.scheduled_for) {
    details.push(`*Para:* ${dateTime.format(new Date(order.scheduled_for)).replace(', ', ' às ')}`)
  }
  details.push(`*Pagamento:* ${paymentLabels[order.payment_method]}`)

  const totals = [`Subtotal: ${formatCents(order.subtotal_cents)}`]
  if (order.fulfillment_type === 'delivery') {
    totals.push(`Entrega: ${order.delivery_fee_cents === 0 ? 'grátis' : formatCents(order.delivery_fee_cents)}`)
  }
  totals.push(`*Total: ${formatCents(order.total_cents)}*`)

  const blocks = [
    [
      `*Pedido ${order.public_code}*`,
      `Loja: ${inline(order.store_name)}`,
      `Cliente: ${inline(order.customer_name)}`,
    ],
    ...order.items.map(itemLines),
    details,
    totals,
  ]
  if (order.notes) blocks.push([`Observações: ${inline(order.notes)}`])
  return blocks.map((lines) => lines.join('\n')).join('\n\n')
}

export function whatsappUrl(phone: string, text: string): string {
  return `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`
}
