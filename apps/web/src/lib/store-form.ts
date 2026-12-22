import {
  MAX_LEAD_TIME_HOURS,
  merchantStoreFields,
  resolveStoreUpdate,
  updateStoreInputSchema,
  type MerchantStore,
  type RuleIssue,
  type StoreKind,
  type StoreSettings,
  type UpdateStoreInput,
} from '@patisco/shared'
import { changedFields, toFormErrors, type FormErrors } from './form-errors'
import { formatPhone } from './phone'

/** `is_open` fica fora: abrir e fechar vale na hora, pelo interruptor do painel. */
export interface StoreForm {
  name: string
  kind: StoreKind
  short_description: string
  city: string
  neighborhood: string
  whatsapp: string
  delivery_enabled: boolean
  pickup_enabled: boolean
  delivery_fee_cents: number | null
  min_order_cents: number | null
  order_lead_time_hours: string
  order_policy: string
  logo_url: string | null
  cover_url: string | null
}

export const toStoreForm = (store: MerchantStore): StoreForm => ({
  name: store.name,
  kind: store.kind,
  short_description: store.short_description,
  city: store.city,
  neighborhood: store.neighborhood,
  whatsapp: formatPhone(store.whatsapp),
  delivery_enabled: store.delivery_enabled,
  pickup_enabled: store.pickup_enabled,
  delivery_fee_cents: store.delivery_fee_cents,
  min_order_cents: store.min_order_cents,
  order_lead_time_hours: store.order_lead_time_hours === null ? '' : String(store.order_lead_time_hours),
  order_policy: store.order_policy ?? '',
  logo_url: store.logo_url,
  cover_url: store.cover_url,
})

const toPayload = (form: StoreForm) => ({
  ...form,
  delivery_fee_cents: form.delivery_enabled ? form.delivery_fee_cents : null,
  min_order_cents: form.min_order_cents ?? 0,
  order_lead_time_hours: form.order_lead_time_hours.trim() === '' ? null : Number(form.order_lead_time_hours),
})

export const storeFieldMessages: Record<string, string> = {
  name: 'Escreva o nome da loja.',
  kind: 'Escolha o tipo da loja.',
  short_description: 'Encurte a descrição.',
  city: 'Escreva a cidade.',
  neighborhood: 'Escreva o bairro.',
  whatsapp: 'Escreva um WhatsApp com DDD.',
  delivery_fee_cents: 'Escreva uma taxa de até R$ 100.000,00.',
  min_order_cents: 'Escreva um valor de até R$ 100.000,00.',
  order_lead_time_hours: `Escreva o prazo em horas, de 1 a ${MAX_LEAD_TIME_HOURS}, ou deixe em branco.`,
  order_policy: 'Encurte a regra de encomenda.',
  logo_url: 'Envie o logo de novo.',
  cover_url: 'Envie a capa de novo.',
}
const describe = (path: string) => storeFieldMessages[path]

export const storeApiErrors = (details: readonly RuleIssue[]) => toFormErrors(details, describe)

export function validateStore(form: StoreForm): FormErrors {
  const parsed = updateStoreInputSchema.safeParse(toPayload(form))
  if (!parsed.success) return toFormErrors(parsed.error.issues, describe)
  const current = { is_open: false, ...parsed.data } as StoreSettings
  const resolved = resolveStoreUpdate(current, {})
  return resolved.ok ? {} : toFormErrors(resolved.issues, describe)
}

const allowed = new Set(Object.keys(merchantStoreFields))

/** Só o que mudou e só o que é do lojista: `status`, `is_featured` e `slug` nunca saem daqui. */
export const toStoreUpdate = (before: StoreForm, after: StoreForm) =>
  Object.fromEntries(
    Object.entries(changedFields(toPayload(before), toPayload(after))).filter(([key]) => allowed.has(key)),
  ) as UpdateStoreInput
