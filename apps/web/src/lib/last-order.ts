import { createOrderResponseSchema } from '@patisco/shared'
import { z } from 'zod'

const KEY = 'patisco-last-order'

const lastOrderSchema = createOrderResponseSchema.shape.data.extend({
  whatsapp_url: z.url().startsWith('https://wa.me/'),
  /** Total que estava na tela ao enviar: se a loja mudou um preço, a confirmação avisa. */
  shown_total_cents: z.int(),
})
export type LastOrder = z.infer<typeof lastOrderSchema>

/**
 * O pedido recém-criado, só nesta aba. A mensagem traz nome e endereço, então nunca vai
 * para `localStorage`; a aba guarda porque abrir o WhatsApp pode descarregar o app.
 */
let memory: LastOrder | null = null

export function saveLastOrder(order: LastOrder) {
  memory = order
  try {
    sessionStorage.setItem(KEY, JSON.stringify(order))
  } catch {
    // Armazenamento bloqueado: vale enquanto a tela estiver aberta.
  }
}

export function readLastOrder(): LastOrder | null {
  if (memory) return memory
  try {
    const parsed = lastOrderSchema.safeParse(JSON.parse(sessionStorage.getItem(KEY) ?? 'null'))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export function clearLastOrder() {
  memory = null
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Idem.
  }
}
