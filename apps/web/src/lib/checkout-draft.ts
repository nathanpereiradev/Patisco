import type { FulfillmentType, PaymentMethod } from '@patisco/shared'

export interface CheckoutDraft {
  fulfillment_type: FulfillmentType | null
  customer_name: string
  customer_phone: string
  delivery_address: string
  delivery_neighborhood: string
  delivery_complement: string
  /** Valor do `datetime-local`, no horário de Brasília. */
  scheduled_for: string
  payment_method: PaymentMethod | null
  notes: string
}

const empty: CheckoutDraft = {
  fulfillment_type: null,
  customer_name: '',
  customer_phone: '',
  delivery_address: '',
  delivery_neighborhood: '',
  delivery_complement: '',
  scheduled_for: '',
  payment_method: null,
  notes: '',
}

/** Só em memória: telefone e endereço sobrevivem a uma volta à loja, mas nunca ficam no aparelho. */
let draft = empty

export const getCheckoutDraft = () => draft
export const saveCheckoutDraft = (next: CheckoutDraft) => {
  draft = next
}
export const clearCheckoutDraft = () => {
  draft = empty
}
