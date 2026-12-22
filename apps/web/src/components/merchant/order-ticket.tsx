import { BellIcon } from '@phosphor-icons/react/dist/csr/Bell'
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { CookingPotIcon } from '@phosphor-icons/react/dist/csr/CookingPot'
import { PackageIcon } from '@phosphor-icons/react/dist/csr/Package'
import { WhatsappLogoIcon } from '@phosphor-icons/react/dist/csr/WhatsappLogo'
import { XCircleIcon } from '@phosphor-icons/react/dist/csr/XCircle'
import { nextOrderStatuses, paymentLabels, whatsappUrl, type MerchantOrder, type OrderStatus } from '@patisco/shared'
import type { ReactNode } from 'react'
import { money } from '../../lib/format'
import { formatPhone } from '../../lib/phone'
import { orderTimeLabel, scheduleLabel } from '../../lib/schedule'
import { buttonClass } from '../ui'

export const statusLabels: Record<OrderStatus, string> = {
  new: 'Novo',
  confirmed: 'Confirmado',
  preparing: 'Em preparo',
  ready: 'Pronto',
  completed: 'Concluído',
  cancelled: 'Cancelado',
}

const statusIcons: Record<OrderStatus, typeof BellIcon> = {
  new: BellIcon,
  confirmed: CheckIcon,
  preparing: CookingPotIcon,
  ready: PackageIcon,
  completed: CheckCircleIcon,
  cancelled: XCircleIcon,
}

const actionLabels: Record<Exclude<OrderStatus, 'new'>, string> = {
  confirmed: 'Confirmar pedido',
  preparing: 'Começar o preparo',
  ready: 'Marcar como pronto',
  completed: 'Concluir pedido',
  cancelled: 'Cancelar pedido',
}

export function StatusLabel({ status }: { status: OrderStatus }) {
  const Icon = statusIcons[status]
  const look =
    status === 'new'
      ? 'border-ink bg-ink text-bg'
      : status === 'cancelled'
        ? 'border-danger text-danger'
        : 'border-transparent bg-surface-2 text-ink'
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-sm border px-2 py-1 text-label font-medium ${look}`}>
      <Icon size={18} aria-hidden="true" />
      {statusLabels[status]}
    </span>
  )
}

interface OrderTicketProps {
  order: MerchantOrder
  storeName: string
  busy: boolean
  now: Date
  onStatus: (status: OrderStatus) => void
}

/** A comanda: lida de cima para baixo, do que é para quando até quanto deu. */
export function OrderTicket({ order, storeName, busy, now, onStatus }: OrderTicketProps) {
  const next = nextOrderStatuses(order.status)
  const forward = next.find((status) => status !== 'cancelled')
  const canCancel = next.includes('cancelled')
  const chat = whatsappUrl(
    order.customer_phone,
    `Oi, ${order.customer_name}! Aqui é da ${storeName}, sobre o pedido ${order.public_code}.`,
  )

  return (
    <article
      aria-label={`Pedido ${order.public_code}`}
      aria-busy={busy}
      className="rounded-lg border border-line bg-surface p-4 md:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="tabular font-display text-headline font-bold">{order.public_code}</h2>
          <p className="tabular mt-0.5 text-label text-muted">
            Recebido <time dateTime={order.created_at}>{orderTimeLabel(new Date(order.created_at), now)}</time>
          </p>
        </div>
        <StatusLabel status={order.status} />
      </div>

      <p className="tabular mt-3 text-title font-semibold first-letter:uppercase">
        {order.scheduled_for ? scheduleLabel(new Date(order.scheduled_for)) : 'Sem hora marcada, combine com o cliente'}
      </p>

      <div className="mt-4 grid gap-x-8 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <ul className="space-y-3 border-t border-dashed border-line-strong py-4" aria-label="Itens">
          {order.items.map((item, index) => (
            <li key={index} className="flex gap-3">
              <span className="tabular shrink-0 text-title font-semibold">{item.quantity}x</span>
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-3">
                  <p className="min-w-0 text-title font-semibold">{item.product_name}</p>
                  <p className="tabular shrink-0 pt-0.5 text-label">{money(item.line_total_cents)}</p>
                </div>
                {item.options.map((option) => (
                  <p key={option.option_id} className="text-label">
                    <span className="text-muted">{option.group_name}:</span> {option.option_name}
                    {option.price_delta_cents > 0 && (
                      <span className="tabular text-muted"> (+{money(option.price_delta_cents)})</span>
                    )}
                  </p>
                ))}
                {(item.pet_name ?? item.pet_age) && (
                  <p className="text-label">
                    <span className="text-muted">Pet:</span>{' '}
                    <span className="font-medium">{[item.pet_name, item.pet_age].filter(Boolean).join(', ')}</span>
                  </p>
                )}
                {item.notes && <Note>{item.notes}</Note>}
              </div>
            </li>
          ))}
        </ul>

        <dl className="space-y-3 border-t border-dashed border-line-strong py-4 text-label">
          <Row term="Cliente">
            <span className="block text-body font-medium">{order.customer_name}</span>
            <span className="tabular block">{formatPhone(order.customer_phone)}</span>
          </Row>
          <Row term={order.fulfillment_type === 'delivery' ? 'Entrega' : 'Retirada'}>
            {order.fulfillment_type === 'delivery' ? (
              <>
                <span className="block text-body font-medium">{order.delivery_address}</span>
                <span className="block">
                  {[order.delivery_neighborhood, order.delivery_complement].filter(Boolean).join(', ')}
                </span>
              </>
            ) : (
              <span className="block text-body font-medium">O cliente busca na loja</span>
            )}
          </Row>
          <Row term="Pagamento">
            <span className="block text-body font-medium">{paymentLabels[order.payment_method]}</span>
          </Row>
          {order.notes && (
            <Row term="Observação do pedido">
              <Note>{order.notes}</Note>
            </Row>
          )}
        </dl>
      </div>

      <dl className="tabular space-y-1 border-t border-dashed border-line-strong pt-4 text-label">
        <Total term="Subtotal" value={money(order.subtotal_cents)} />
        {order.fulfillment_type === 'delivery' && (
          <Total term="Entrega" value={order.delivery_fee_cents === 0 ? 'Grátis' : money(order.delivery_fee_cents)} />
        )}
        <div className="flex items-baseline justify-between gap-4 text-title font-semibold">
          <dt>Total</dt>
          <dd>{money(order.total_cents)}</dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        {forward && forward !== 'new' && (
          <button
            type="button"
            aria-disabled={busy}
            className={`${buttonClass()} w-full md:w-auto md:min-w-56`}
            onClick={() => {
              if (!busy) onStatus(forward)
            }}
          >
            {busy ? 'Salvando…' : actionLabels[forward]}
          </button>
        )}
        <a
          href={chat}
          target="_blank"
          rel="noopener noreferrer"
          className={`${buttonClass('secondary')} w-full md:w-auto`}
        >
          <WhatsappLogoIcon size={22} aria-hidden="true" />
          Falar com o cliente
        </a>
        {canCancel && (
          <button
            type="button"
            aria-disabled={busy}
            className={`${buttonClass('text')} mx-auto text-label! md:mr-0 md:ml-auto`}
            onClick={() => {
              if (!busy) onStatus('cancelled')
            }}
          >
            {actionLabels.cancelled}
          </button>
        )}
      </div>
    </article>
  )
}

function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-muted">{term}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function Total({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt>{term}</dt>
      <dd>{value}</dd>
    </div>
  )
}

/** O que o cliente escreveu, com as quebras de linha dele. */
function Note({ children }: { children: string }) {
  return <p className="mt-1 rounded-sm bg-surface-2 px-2.5 py-1.5 text-label whitespace-pre-line">{children}</p>
}
