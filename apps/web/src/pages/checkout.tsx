import { ArrowLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowLeft'
import {
  checkSchedule,
  createOrderInputSchema,
  orderTextLimits,
  paymentLabels,
  paymentMethodSchema,
  type CreateOrderInput,
  type FulfillmentType,
  type StoreDetail,
} from '@patisco/shared'
import { useRef, useState, type ReactNode, type SubmitEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ErrorText, Field } from '../components/field'
import { Message } from '../components/states'
import { buttonClass } from '../components/ui'
import { createOrder } from '../lib/api'
import { setCart, useCart, type Cart } from '../lib/cart'
import { clearCheckoutDraft, getCheckoutDraft, saveCheckoutDraft, type CheckoutDraft } from '../lib/checkout-draft'
import { money, whatsappLink } from '../lib/format'
import { saveLastOrder } from '../lib/last-order'
import {
  checkoutFields,
  describeOrderError,
  fieldMessages,
  type CheckoutField,
  type FieldErrors,
  type OrderProblem,
} from '../lib/order-errors'
import { formatPhone } from '../lib/phone'
import { useCartLink } from '../lib/product-link'
import { earliestSchedule, fromLocalInput, scheduleLabel, toLocalInput } from '../lib/schedule'
import { cartBlock, orderTotals, useCartPricing, type CartPricing } from '../lib/use-cart-pricing'
import { useNow } from '../lib/use-now'
import { useTitle } from '../lib/use-title'

export function CheckoutPage() {
  useTitle('Finalizar pedido')
  const cart = useCart()
  if (!cart) {
    return (
      <Message
        heading="h1"
        title="Sua sacola está vazia"
        actions={
          <Link to="/" className={buttonClass()}>
            Voltar ao início
          </Link>
        }
      >
        Para fazer um pedido, escolha antes o que vai para a sacola.
      </Message>
    )
  }
  return <CheckoutForm cart={cart} />
}

/** Se a loja só tem uma modalidade, é ela; senão, a escolhida, começando pela entrega. */
function resolveFulfillment(store: StoreDetail | undefined, chosen: FulfillmentType | null): FulfillmentType {
  if (store && !store.delivery_enabled) return 'pickup'
  if (store && !store.pickup_enabled) return 'delivery'
  return chosen ?? 'delivery'
}

function scheduleError(value: string, incomplete: boolean, leadTimeHours: number): string | null {
  if (incomplete) return 'Complete a data e a hora.'
  const now = new Date()
  const issue = checkSchedule({ scheduledFor: fromLocalInput(value), leadTimeHours, now })
  if (!issue) return null
  if (issue === 'required') return 'Escolha a data e a hora da encomenda.'
  if (issue === 'too_far') return 'Escolha uma data dentro de um ano.'
  return leadTimeHours > 0
    ? `Muito em cima para a encomenda. Escolha a partir de ${scheduleLabel(earliestSchedule(leadTimeHours, now))}.`
    : 'Escolha uma data que ainda não passou.'
}

/** O pedido como a API espera. Preço não vai: quem calcula é o servidor. */
function toOrder(cart: Cart, store: StoreDetail, draft: CheckoutDraft, type: FulfillmentType) {
  const scheduledFor = fromLocalInput(draft.scheduled_for)
  return {
    store_id: store.id,
    customer_name: draft.customer_name,
    customer_phone: draft.customer_phone,
    ...(type === 'delivery'
      ? {
          fulfillment_type: type,
          delivery_address: draft.delivery_address,
          delivery_neighborhood: draft.delivery_neighborhood,
          delivery_complement: draft.delivery_complement,
        }
      : { fulfillment_type: type }),
    payment_method: draft.payment_method,
    ...(scheduledFor && { scheduled_for: scheduledFor }),
    notes: draft.notes,
    items: cart.lines.map((line) => ({
      product_id: line.product_id,
      quantity: line.quantity,
      options: line.options,
      pet_name: line.pet_name,
      pet_age: line.pet_age,
      notes: line.notes,
    })),
  }
}

function CheckoutForm({ cart }: { cart: Cart }) {
  const pricing = useCartPricing()
  const navigate = useNavigate()
  const formRef = useRef<HTMLFormElement>(null)
  const sendingRef = useRef(false)
  const [sending, setSending] = useState(false)
  const [draft, setDraft] = useState(getCheckoutDraft)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [problem, setProblem] = useState<OrderProblem | null>(null)

  const { store, leadTimeHours } = pricing
  const type = resolveFulfillment(store, draft.fulfillment_type)
  const block = cartBlock(pricing)
  const totals = orderTotals(pricing, type)

  const change = (patch: Partial<CheckoutDraft>) => {
    const next = { ...draft, ...patch }
    saveCheckoutDraft(next)
    setDraft(next)
    // O erro some quando a pessoa mexe no campo, e só volta ao enviar.
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !(field in patch))))
  }

  const showErrors = (found: FieldErrors) => {
    setErrors(found)
    const first = checkoutFields.find((field) => found[field])
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
  }

  const validate = (order: ReturnType<typeof toOrder>): CreateOrderInput | null => {
    const found: FieldErrors = {}
    const parsed = createOrderInputSchema.safeParse(order)
    for (const issue of parsed.error?.issues ?? []) {
      const field = checkoutFields.find((name) => name === issue.path[0])
      if (field) found[field] = fieldMessages[field]
    }
    const dateInput = formRef.current?.querySelector<HTMLInputElement>('[name="scheduled_for"]')
    const dateError = scheduleError(draft.scheduled_for, dateInput?.validity.badInput === true, leadTimeHours)
    if (dateError) found.scheduled_for = dateError
    if (Object.keys(found).length > 0) {
      showErrors(found)
      return null
    }
    if (!parsed.success) {
      // Só resta a sacola: um item guardado que a API não aceitaria.
      setProblem({ message: 'Um item da sacola precisa de ajuste. Abra a sacola e confira.', fields: {}, action: 'cart' })
      return null
    }
    return order as CreateOrderInput
  }

  const submit = async (event: SubmitEvent) => {
    event.preventDefault()
    // A trava vale já no primeiro toque, antes de a tela atualizar o botão.
    if (sendingRef.current || block || !store || !totals) return
    setProblem(null)
    const order = validate(toOrder(cart, store, draft, type))
    if (!order) return
    sendingRef.current = true
    setSending(true)
    try {
      const created = await createOrder(order)
      saveLastOrder({ ...created, shown_total_cents: totals.total_cents })
      await navigate('/checkout/confirmacao', { replace: true })
      setCart(null)
      clearCheckoutDraft()
    } catch (error) {
      const described = describeOrderError(error)
      setProblem(described)
      showErrors(described.fields)
      // Loja ou cardápio podem ter mudado: a tela se atualiza junto com o aviso.
      pricing.refetch()
    } finally {
      sendingRef.current = false
      setSending(false)
    }
  }

  return (
    <>
      <Link to={`/${cart.store.slug}`} className={`${buttonClass('text')} mb-2 min-h-11! text-label! md:-mt-4`}>
        <ArrowLeftIcon size={16} aria-hidden="true" />
        Voltar à loja
      </Link>
      <h1 className="font-display text-headline font-bold md:text-display">Finalizar pedido</h1>
      <p className="mt-1 text-label text-muted">
        {cart.store.name}. A loja confirma o pedido com você pelo WhatsApp.
      </p>
      <form
        ref={formRef}
        noValidate
        onSubmit={(event) => void submit(event)}
        className="mt-6 grid items-start gap-10 md:grid-cols-[minmax(0,1fr)_360px]"
      >
        <div className="space-y-8">
          <Fulfillment store={store} type={type} error={errors.fulfillment_type} onChange={change} />
          <Section title="Seus dados">
            <Field
              label="Nome"
              name="customer_name"
              autoComplete="name"
              maxLength={orderTextLimits.customer_name}
              value={draft.customer_name}
              error={errors.customer_name}
              onValue={(customer_name) => {
                change({ customer_name })
              }}
            />
            <PhoneField
              value={draft.customer_phone}
              error={errors.customer_phone}
              onValue={(customer_phone) => {
                change({ customer_phone })
              }}
            />
          </Section>
          {type === 'delivery' && (
            <Section title="Onde entregar">
              <Field
                label="Rua e número"
                name="delivery_address"
                autoComplete="street-address"
                maxLength={orderTextLimits.delivery_address}
                value={draft.delivery_address}
                error={errors.delivery_address}
                onValue={(delivery_address) => {
                  change({ delivery_address })
                }}
              />
              <div className="grid gap-4 md:grid-cols-2">
                <Field
                  label="Bairro"
                  name="delivery_neighborhood"
                  autoComplete="address-level3"
                  maxLength={orderTextLimits.delivery_neighborhood}
                  value={draft.delivery_neighborhood}
                  error={errors.delivery_neighborhood}
                  onValue={(delivery_neighborhood) => {
                    change({ delivery_neighborhood })
                  }}
                />
                <Field
                  label="Complemento"
                  optional
                  name="delivery_complement"
                  autoComplete="address-line2"
                  maxLength={orderTextLimits.delivery_complement}
                  value={draft.delivery_complement}
                  error={errors.delivery_complement}
                  onValue={(delivery_complement) => {
                    change({ delivery_complement })
                  }}
                />
              </div>
            </Section>
          )}
          <Section title="Quando">
            <ScheduleField
              value={draft.scheduled_for}
              error={errors.scheduled_for}
              leadTimeHours={leadTimeHours}
              onValue={(scheduled_for) => {
                change({ scheduled_for })
              }}
            />
          </Section>
          <Section title="Pagamento e observação">
            <Payment type={type} draft={draft} error={errors.payment_method} onChange={change} />
            <Field
              multiline
              label="Observação do pedido"
              optional
              counter
              name="notes"
              placeholder="Ponto de referência, troco"
              maxLength={orderTextLimits.order_notes}
              value={draft.notes}
              error={errors.notes}
              onValue={(notes) => {
                change({ notes })
              }}
            />
          </Section>
        </div>
        <Summary pricing={pricing} type={type} sending={sending} problem={problem} />
      </form>
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="font-display text-headline font-bold">{title}</h2>
      <div className="mt-3 space-y-4">{children}</div>
    </section>
  )
}

const choiceClass =
  'flex min-h-14 items-center gap-3 rounded-md border border-line-strong bg-surface px-3.5 py-2 has-checked:border-ink has-checked:bg-surface-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus)'

interface ChoiceProps {
  name: CheckoutField
  label: string
  detail?: string
  checked: boolean
  onChoose: () => void
}

function Choice({ name, label, detail, checked, onChoose }: ChoiceProps) {
  return (
    <label className={choiceClass}>
      <input type="radio" name={name} checked={checked} onChange={onChoose} className="size-5 shrink-0 accent-(--action)" />
      <span className="min-w-0">
        <span className="block text-body font-medium">{label}</span>
        {detail && <span className="tabular block text-label text-muted">{detail}</span>}
      </span>
    </label>
  )
}

const feeText = (cents: number | null) => (cents ? `Taxa de ${money(cents)}` : 'Entrega grátis')

interface FulfillmentProps {
  store: StoreDetail | undefined
  type: FulfillmentType
  error: string | undefined
  onChange: (patch: Partial<CheckoutDraft>) => void
}

function Fulfillment({ store, type, error, onChange }: FulfillmentProps) {
  const only = store && (!store.delivery_enabled || !store.pickup_enabled)
  return (
    <fieldset className="min-w-0">
      <legend className="font-display text-headline font-bold">Entrega ou retirada</legend>
      {only ? (
        <p className="mt-3 flex min-h-14 flex-col justify-center rounded-md bg-surface-2 px-3.5 py-2">
          <span className="text-body font-medium">{type === 'pickup' ? 'Retirada na loja' : 'Entrega'}</span>
          <span className="tabular text-label text-muted">
            {type === 'pickup'
              ? `Esta loja não faz entrega. Fica em ${store.neighborhood}, ${store.city}.`
              : `Esta loja não tem retirada. ${feeText(store.delivery_fee_cents)}.`}
          </span>
        </p>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2 md:gap-3">
          <Choice
            name="fulfillment_type"
            label="Entrega"
            detail={store ? feeText(store.delivery_fee_cents) : 'Calculando'}
            checked={type === 'delivery'}
            onChoose={() => {
              onChange({ fulfillment_type: 'delivery' })
            }}
          />
          <Choice
            name="fulfillment_type"
            label="Retirada"
            detail={store ? `Grátis, em ${store.neighborhood}` : 'Grátis'}
            checked={type === 'pickup'}
            onChoose={() => {
              onChange({ fulfillment_type: 'pickup' })
            }}
          />
        </div>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </fieldset>
  )
}

interface ValueProps {
  value: string
  error: string | undefined
  onValue: (value: string) => void
}

function PhoneField({ value, error, onValue }: ValueProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <Field
      ref={inputRef}
      label="Telefone com DDD"
      name="customer_phone"
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      placeholder="(11) 90000-0000"
      maxLength={30}
      value={value}
      error={error}
      onValue={(text) => {
        // Corrigindo no meio do número, a máscara espera a saída do campo: reformatar jogaria o cursor para o fim.
        const atEnd = (inputRef.current?.selectionStart ?? text.length) === text.length
        onValue(atEnd ? formatPhone(text) : text)
      }}
      onBlur={() => {
        const formatted = formatPhone(value)
        if (formatted !== value) onValue(formatted)
      }}
    />
  )
}

function ScheduleField({ value, error, leadTimeHours, onValue }: ValueProps & { leadTimeHours: number }) {
  const now = useNow()
  const earliest = earliestSchedule(leadTimeHours, now)
  const required = leadTimeHours > 0
  return (
    <Field
      label="Data e hora"
      optional={!required}
      name="scheduled_for"
      type="datetime-local"
      required={required}
      min={toLocalInput(earliest)}
      value={value}
      error={error}
      hint={
        required
          ? `Encomenda com antecedência mínima de ${leadTimeHours} horas: a partir de ${scheduleLabel(earliest)}, no horário de Brasília.`
          : 'Tudo é pronta entrega. Sem data, você combina com a loja. Horário de Brasília.'
      }
      onValue={onValue}
    />
  )
}

interface PaymentProps {
  type: FulfillmentType
  draft: CheckoutDraft
  error: string | undefined
  onChange: (patch: Partial<CheckoutDraft>) => void
}

function Payment({ type, draft, error, onChange }: PaymentProps) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-label text-muted">
        Você paga direto para a loja. A escolha só agiliza a conversa.
      </legend>
      <div className="mt-3 grid gap-2 md:grid-cols-3 md:gap-3">
        {paymentMethodSchema.options.map((method) => (
          <Choice
            key={method}
            name="payment_method"
            label={
              method === 'card_on_delivery'
                ? `Cartão na ${type === 'delivery' ? 'entrega' : 'retirada'}`
                : paymentLabels[method]
            }
            checked={draft.payment_method === method}
            onChoose={() => {
              onChange({ payment_method: method })
            }}
          />
        ))}
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </fieldset>
  )
}

interface SummaryProps {
  pricing: CartPricing
  type: FulfillmentType
  sending: boolean
  problem: OrderProblem | null
}

function Summary({ pricing, type, sending, problem }: SummaryProps) {
  const cartLink = useCartLink()
  const block = cartBlock(pricing)
  const totals = orderTotals(pricing, type)
  const cents = (value: number | undefined) => (value === undefined ? 'Calculando' : money(value))
  // Item com problema não tem preço: some a conta em vez de mostrar um total menor que o real.
  const broken = block !== null && block.reason !== 'loading' && !totals
  const amount = (value: number | undefined) => (broken ? 'Sem preço' : cents(value))

  return (
    <section aria-label="Resumo" className="rounded-lg border border-line bg-surface p-4 md:sticky md:top-20">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-headline font-bold">Resumo</h2>
        <Link {...cartLink} className={`${buttonClass('text')} min-h-11! text-label!`}>
          Editar sacola
        </Link>
      </div>
      <ul className="mt-1 space-y-2 text-label">
        {pricing.lines.map((entry) => (
          <li key={entry.line.id} className="flex justify-between gap-4">
            <span className="min-w-0">
              {entry.line.quantity}x {entry.line.product_name}
              {entry.line.pet_name && <span className="text-muted">, para {entry.line.pet_name}</span>}
              {(entry.status === 'unavailable' || entry.status === 'changed') && (
                <span className="block font-medium text-danger">
                  {entry.status === 'unavailable' ? 'Saiu do cardápio: remova.' : 'Opções mudaram: edite.'}
                </span>
              )}
            </span>
            <span className="tabular shrink-0">
              {entry.status === 'ready'
                ? money(entry.item.line_total_cents)
                : entry.status === 'loading'
                  ? 'Calculando'
                  : 'Sem preço'}
            </span>
          </li>
        ))}
      </ul>
      <dl className="tabular mt-4 space-y-1.5 border-t border-line pt-4 text-label">
        <div className="flex justify-between gap-4">
          <dt>Subtotal</dt>
          <dd>{amount(totals?.subtotal_cents)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>{type === 'delivery' ? 'Entrega' : 'Retirada'}</dt>
          <dd>{type === 'pickup' || totals?.delivery_fee_cents === 0 ? 'Grátis' : amount(totals?.delivery_fee_cents)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 pt-1.5 text-title font-semibold">
          <dt>Total</dt>
          <dd>{amount(totals?.total_cents)}</dd>
        </div>
      </dl>

      {problem && (
        <div role="alert" className="mt-4 rounded-md border border-danger p-3 text-label">
          <p className="font-medium text-danger">{problem.message}</p>
          {problem.action === 'cart' && (
            <Link {...cartLink} className={`${buttonClass('text')} min-h-11! text-label!`}>
              Abrir sacola
            </Link>
          )}
          {problem.action === 'contact' && pricing.store && (
            <a
              href={whatsappLink(pricing.store.whatsapp)}
              target="_blank"
              rel="noopener noreferrer"
              className={`${buttonClass('text')} min-h-11! text-label!`}
            >
              Falar com a loja no WhatsApp
            </a>
          )}
        </div>
      )}
      {/* Se a loja fechou durante o envio, o aviso acima já diz o motivo. */}
      {block && !(problem && block.reason === 'closed') && (
        <div className="mt-4 text-label">
          <p role="status" className="font-medium">
            {block.message}
          </p>
          {(block.reason === 'items' || block.reason === 'minimum') && (
            <Link {...cartLink} className={`${buttonClass('text')} min-h-11! text-label!`}>
              {block.reason === 'items' ? 'Ajustar na sacola' : 'Abrir sacola'}
            </Link>
          )}
          {block.reason === 'error' && (
            <button type="button" className={`${buttonClass('text')} min-h-11! text-label!`} onClick={pricing.refetch}>
              Conferir de novo
            </button>
          )}
        </div>
      )}
      <button type="submit" disabled={block !== null || sending} className={`${buttonClass()} mt-4 w-full`}>
        {sending ? 'Enviando pedido…' : 'Fazer pedido'}
      </button>
    </section>
  )
}
