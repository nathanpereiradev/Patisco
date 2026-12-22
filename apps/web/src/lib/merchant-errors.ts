import type { MerchantErrorCode } from '@patisco/shared'
import { MerchantError, type MerchantFailure } from './merchant-api'

type PanelCode =
  | MerchantErrorCode
  | 'offline'
  | 'unavailable'
  | 'validation_error'
  | 'not_found'
  | 'payload_too_large'

const messages: Record<PanelCode, string> = {
  offline: 'Você está sem internet. Nada foi alterado; tente de novo quando a conexão voltar.',
  unavailable: 'O Patisco não respondeu. Confira se a alteração valeu e tente de novo.',
  unauthorized: 'Sua sessão terminou. Entre de novo para continuar.',
  forbidden_origin: 'Este endereço não tem permissão para alterar o painel. Abra o Patisco pelo endereço oficial.',
  validation_error: 'Alguma informação não foi aceita. Confira os campos marcados.',
  not_found: 'Isto não existe mais. Atualize a tela e confira.',
  payload_too_large: 'Os dados ficaram grandes demais. Encurte os textos e tente de novo.',
  email_taken: 'Este e-mail já tem uma conta. Entre com ele.',
  slug_taken: 'Este endereço já é de outra loja. Escolha outro.',
  product_in_use: 'Este produto já está em pedidos e não pode ser excluído.',
  invalid_status_transition: 'Este pedido mudou em outro lugar. A lista foi atualizada; confira antes de seguir.',
  invalid_image: 'A foto não foi encontrada. Envie de novo.',
  unsupported_media_type: 'Este arquivo não é uma foto em JPEG, PNG ou WebP.',
}

export const failureOf = (error: unknown): MerchantFailure =>
  error instanceof MerchantError ? error.code : 'unavailable'

/** Erro da API em palavras de quem vende. */
export function describeFailure(error: unknown): string {
  const code = failureOf(error)
  return Object.hasOwn(messages, code) ? messages[code as PanelCode] : messages.unavailable
}
