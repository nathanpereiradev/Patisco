import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check'
import { CopyIcon } from '@phosphor-icons/react/dist/csr/Copy'
import { WhatsappLogoIcon } from '@phosphor-icons/react/dist/csr/WhatsappLogo'
import { paymentLabels, type OrderConfirmation } from '@patisco/shared'
import { useState } from 'react'
import { Link } from 'react-router'
import { Message } from '../components/states'
import { buttonClass, iconButtonClass } from '../components/ui'
import { TreatIcon } from '../icons'
import { money } from '../lib/format'
import { clearLastOrder, readLastOrder, type LastOrder } from '../lib/last-order'
import { scheduleLabel } from '../lib/schedule'
import { useCopy } from '../lib/use-copy'
import { useTitle } from '../lib/use-title'

export function OrderConfirmationPage() {
  const [last] = useState(readLastOrder)
  useTitle(last ? `Pedido ${last.order.public_code}` : 'Nenhum pedido aberto')
  if (!last) {
    return (
      <Message
        heading="h1"
        title="Nenhum pedido aberto aqui"
        actions={
          <Link to="/" className={buttonClass()}>
            Voltar ao início
          </Link>
        }
      >
        A confirmação fica só na aba em que o pedido foi feito, para proteger seus dados. Se você já enviou a
        mensagem, o código está na conversa com a loja.
      </Message>
    )
  }
  return <Confirmation last={last} />
}

function Confirmation({ last }: { last: LastOrder }) {
  const { order, whatsapp_url, whatsapp_message, shown_total_cents } = last
  const code = useCopy(order.public_code)
  const message = useCopy(whatsapp_message)

  return (
    <div className="mx-auto max-w-xl">
      <span className="arrive inline-block text-brand">
        <TreatIcon size={64} />
      </span>
      <h1 className="mt-3 font-display text-headline font-bold">Pedido registrado. Agora avise a loja.</h1>
      <p className="mt-2 text-body text-muted">
        {order.store.name} só começa depois de receber sua mensagem no WhatsApp.
      </p>

      <div className="mt-6 flex items-center justify-between gap-3 border-y border-line py-3">
        <p>
          <span className="block text-label text-muted">Código do pedido</span>
          <span className="tabular block font-display text-display font-bold">{order.public_code}</span>
        </p>
        <button type="button" aria-label="Copiar código" className={`${iconButtonClass} swap inline-grid! place-items-center border border-line-strong`} onClick={code.copy}>
          <span data-hidden={code.state === 'copied'}>
            <CopyIcon size={20} aria-hidden="true" />
          </span>
          <span data-hidden={code.state !== 'copied'}>
            <CheckIcon size={20} weight="bold" aria-hidden="true" />
          </span>
        </button>
      </div>
      <p role="status" className="mt-1 min-h-5 text-label text-muted">
        {code.state === 'copied' ? 'Código copiado.' : code.state === 'failed' ? 'Não deu para copiar. Anote o código.' : ''}
      </p>

      <div className="mt-3 flex flex-col gap-2">
        <a href={whatsapp_url} target="_blank" rel="noopener noreferrer" className={`${buttonClass()} w-full`}>
          <WhatsappLogoIcon size={24} aria-hidden="true" />
          Enviar pedido no WhatsApp
        </a>
        <button type="button" className={`${buttonClass('secondary')} w-full`} onClick={message.copy}>
          {message.state === 'copied' ? (
            <CheckIcon size={20} weight="bold" aria-hidden="true" />
          ) : (
            <CopyIcon size={20} aria-hidden="true" />
          )}
          {message.state === 'copied' ? 'Mensagem copiada' : 'Copiar mensagem'}
        </button>
        <p role="status" className="sr-only">
          {message.state === 'copied' ? 'Mensagem copiada.' : ''}
        </p>
        {message.state === 'failed' && (
          <label className="mt-2 block text-label font-medium">
            O navegador não deixou copiar. Selecione o texto e copie:
            <textarea
              readOnly
              rows={8}
              value={whatsapp_message}
              onFocus={(event) => {
                event.target.select()
              }}
              className="mt-2 block w-full rounded-md border border-line-strong bg-surface p-3 text-body font-normal"
            />
          </label>
        )}
      </div>

      <OrderSummary order={order} shownTotalCents={shown_total_cents} />
      <Link to="/" className={`${buttonClass('text')} mt-4`} onClick={clearLastOrder}>
        Voltar ao início
      </Link>
    </div>
  )
}

function OrderSummary({ order, shownTotalCents }: { order: OrderConfirmation; shownTotalCents: number }) {
  const delivery = order.fulfillment_type === 'delivery'
  return (
    <section aria-labelledby="resumo" className="mt-8">
      <h2 id="resumo" className="font-display text-headline font-bold">
        Resumo
      </h2>
      {order.total_cents !== shownTotalCents && (
        <p className="mt-3 rounded-md bg-surface-2 p-3 text-label font-medium">
          A loja mudou um preço enquanto você finalizava: o total passou de {money(shownTotalCents)} para{' '}
          {money(order.total_cents)}.
        </p>
      )}
      <ul className="mt-2">
        {order.items.map((item, index) => (
          <li key={index} className="flex justify-between gap-4 border-b border-line py-3">
            <div className="min-w-0">
              <p className="text-body font-medium">
                {item.quantity}x {item.product_name}
              </p>
              {item.options.length > 0 && (
                <p className="text-label text-muted">{item.options.map((option) => option.option_name).join(', ')}</p>
              )}
              {(item.pet_name ?? item.pet_age) && (
                <p className="text-label text-muted">Para {[item.pet_name, item.pet_age].filter(Boolean).join(', ')}</p>
              )}
              {item.notes && <p className="text-label text-muted">Observação: {item.notes}</p>}
            </div>
            <p className="tabular shrink-0 text-body">{money(item.line_total_cents)}</p>
          </li>
        ))}
      </ul>
      <dl className="tabular mt-3 space-y-1.5 text-label">
        <Row term="Loja">{order.store.name}</Row>
        {order.scheduled_for && <Row term="Para">{scheduleLabel(new Date(order.scheduled_for))}</Row>}
        <Row term="Pagamento">{paymentLabels[order.payment_method]}</Row>
        <Row term="Subtotal">{money(order.subtotal_cents)}</Row>
        <Row term={delivery ? 'Entrega' : 'Retirada'}>
          {order.delivery_fee_cents === 0 ? 'Grátis' : money(order.delivery_fee_cents)}
        </Row>
        <div className="flex items-baseline justify-between gap-4 pt-1.5 text-title font-semibold">
          <dt>Total</dt>
          <dd>{money(order.total_cents)}</dd>
        </div>
      </dl>
    </section>
  )
}

function Row({ term, children }: { term: string; children: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{term}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  )
}
