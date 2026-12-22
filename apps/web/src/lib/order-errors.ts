import type { ErrorCode, MerchantErrorCode } from '@patisco/shared'
import { OrderError } from './api'

export type CheckoutField =
  | 'fulfillment_type'
  | 'customer_name'
  | 'customer_phone'
  | 'delivery_address'
  | 'delivery_neighborhood'
  | 'delivery_complement'
  | 'scheduled_for'
  | 'payment_method'
  | 'notes'

/** Na ordem da tela: o foco vai para o primeiro com problema. */
export const checkoutFields: CheckoutField[] = [
  'fulfillment_type',
  'customer_name',
  'customer_phone',
  'delivery_address',
  'delivery_neighborhood',
  'delivery_complement',
  'scheduled_for',
  'payment_method',
  'notes',
]

export const fieldMessages: Record<CheckoutField, string> = {
  fulfillment_type: 'Escolha entrega ou retirada.',
  customer_name: 'Escreva seu nome.',
  customer_phone: 'Escreva um telefone com DDD.',
  delivery_address: 'Escreva a rua e o número.',
  delivery_neighborhood: 'Escreva o bairro.',
  delivery_complement: 'Encurte o complemento.',
  scheduled_for: 'Confira a data e a hora.',
  payment_method: 'Escolha como prefere pagar.',
  notes: 'Encurte a observação.',
}

export type FieldErrors = Partial<Record<CheckoutField, string>>

export interface OrderProblem {
  message: string
  fields: FieldErrors
  /** O que oferecer junto do aviso. */
  action?: 'cart' | 'contact'
}

const itemsChanged = 'Abra a sacola para ajustar ou remover o item marcado.'

type OrderFlowCode = Exclude<ErrorCode, MerchantErrorCode> | 'offline' | 'unknown_result'

const messages: Record<OrderFlowCode, string> = {
  validation_error: 'Alguma informação não foi aceita. Confira os campos e tente de novo.',
  not_found: 'Esta loja saiu do Patisco por enquanto e não recebe pedidos.',
  payload_too_large: 'O pedido ficou grande demais. Encurte as observações ou divida em dois pedidos.',
  store_closed: 'A loja acabou de fechar e não recebe pedidos agora. Sua sacola fica guardada.',
  fulfillment_unavailable: 'A loja mudou as opções de entrega e retirada. Escolha de novo.',
  product_unavailable: `Um item da sacola acabou de sair do cardápio. ${itemsChanged}`,
  invalid_options: `A loja mudou as opções de um item. ${itemsChanged}`,
  schedule_required: 'Este pedido tem item sob encomenda. Escolha a data e a hora.',
  schedule_invalid: 'A loja não consegue atender nessa data. Escolha outra.',
  below_minimum_order: 'O pedido ficou abaixo do mínimo da loja. Coloque mais um item na sacola.',
  internal_error: 'Não deu para registrar o pedido. Espere um instante e tente de novo.',
  service_unavailable: 'O Patisco está fora do ar por um momento. Espere um instante e tente de novo.',
  offline: 'Você está sem internet, e o pedido não foi enviado. Tente de novo quando a conexão voltar.',
  unknown_result:
    'A conexão falhou durante o envio, e o pedido pode ter sido registrado. Fale com a loja antes de enviar de novo.',
}

const actions: Partial<Record<OrderFlowCode, OrderProblem['action']>> = {
  product_unavailable: 'cart',
  invalid_options: 'cart',
  below_minimum_order: 'cart',
  unknown_result: 'contact',
}

/** Código do painel da loja não existe no checkout; se vier, vale a mensagem geral. */
const toOrderFlowCode = (code: ErrorCode | OrderFlowCode) =>
  Object.hasOwn(messages, code) ? (code as OrderFlowCode) : 'internal_error'

const isCheckoutField = (field: string): field is CheckoutField =>
  (checkoutFields as string[]).includes(field)

/** Erro da API em palavras de quem compra, com os campos que precisam de atenção. */
export function describeOrderError(error: unknown): OrderProblem {
  const code = error instanceof OrderError ? toOrderFlowCode(error.code) : 'unknown_result'
  const fields: FieldErrors = {}
  if (code === 'schedule_required' || code === 'schedule_invalid') fields.scheduled_for = messages[code]
  else if (code === 'fulfillment_unavailable') fields.fulfillment_type = messages[code]
  else if (code === 'validation_error' && error instanceof OrderError) {
    for (const { field } of error.details) if (isCheckoutField(field)) fields[field] = fieldMessages[field]
  }
  const action = actions[code]
  return { message: messages[code], fields, ...(action && { action }) }
}
