import type { OrderStatus } from './orders'

const transitions: Record<OrderStatus, readonly OrderStatus[]> = {
  new: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
}

/** Próximos status permitidos, na ordem dos botões do painel. Vazio quando o pedido já terminou. */
export const nextOrderStatuses = (status: OrderStatus): readonly OrderStatus[] => transitions[status]

export const canTransitionOrderStatus = (from: OrderStatus, to: OrderStatus): boolean =>
  transitions[from].includes(to)
