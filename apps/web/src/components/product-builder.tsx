import {
  MAX_ITEM_QUANTITY,
  orderTextLimits,
  priceItem,
  type ProductDetail,
  type ProductOptionGroup,
} from '@patisco/shared'
import { useRef, useState } from 'react'
import { editItem, getCart, setCart, type CartItem, type CartLine } from '../lib/cart'
import { groupRule, money, plural } from '../lib/format'
import { useCartActions } from './cart-context'
import { Field } from './field'
import { Stepper } from './stepper'
import { buttonClass } from './ui'

type Choices = Record<string, string[]>

interface Draft {
  choices: Choices
  quantity: number
  pet_name: string
  pet_age: string
  notes: string
}

/** Item salvo pode citar opção que a loja tirou: ela é descartada para a pessoa escolher outra. */
function startDraft(product: ProductDetail, line: CartLine | undefined): Draft {
  const choices: Choices = {}
  for (const group of product.option_groups) {
    const saved = line?.options.find(({ group_id }) => group_id === group.id)?.option_ids ?? []
    choices[group.id] = saved
      .filter((id) => group.options.some((option) => option.id === id))
      .slice(0, group.max_select)
  }
  return {
    choices,
    quantity: line?.quantity ?? 1,
    pet_name: line?.pet_name ?? '',
    pet_age: line?.pet_age ?? '',
    notes: line?.notes ?? '',
  }
}

const hasPersonalization = (product: ProductDetail) =>
  product.is_customizable || product.availability_type === 'made_to_order'

function toItem(product: ProductDetail, draft: Draft): CartItem {
  return {
    product_id: product.id,
    product_name: product.name,
    quantity: draft.quantity,
    options: product.option_groups.flatMap((group) => {
      const chosen = draft.choices[group.id] ?? []
      // Na ordem do cardápio, não na ordem do toque.
      const option_ids = group.options.map(({ id }) => id).filter((id) => chosen.includes(id))
      return option_ids.length > 0 ? [{ group_id: group.id, option_ids }] : []
    }),
    pet_name: draft.pet_name.trim(),
    pet_age: draft.pet_age.trim(),
    notes: draft.notes.trim(),
  }
}

/** Preço com o que já foi escolhido, pela conta do servidor, sem cobrar os grupos que ainda faltam. */
function partialPrice(product: ProductDetail, item: CartItem): number {
  const relaxed = {
    ...product,
    option_groups: product.option_groups.map((group) => ({ ...group, min_select: 0, required: false })),
  }
  const result = priceItem(relaxed, item)
  return result.ok ? result.item.line_total_cents : product.price_cents * item.quantity
}

export interface Builder {
  product: ProductDetail
  draft: Draft
  change: (patch: Partial<Draft>) => void
  priceCents: number
  pending: Set<string>
  showPending: boolean
  problem: string | null
  editing: boolean
  submit: () => void
  bindGroup: (id: string) => (element: HTMLFieldSetElement | null) => void
}

/**
 * Estado do montador. Fica acima do sheet porque as escolhas estão no corpo e o preço, no rodapé.
 * `session` muda a cada abertura e recomeça a montagem.
 */
export function useBuilder(
  product: ProductDetail | undefined,
  line: CartLine | undefined,
  session: string,
  onDone: () => void,
): Builder | null {
  const { add } = useCartActions()
  const groups = useRef(new Map<string, HTMLFieldSetElement>())
  const [state, setState] = useState<{ session: string; draft: Draft } | null>(null)
  const [showPending, setShowPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  if (!product) return null
  let draft = state?.draft
  if (!draft || state?.session !== session) {
    draft = startDraft(product, line)
    setState({ session, draft })
    setShowPending(false)
    setProblem(null)
  }

  const current = draft
  const item = toItem(product, current)
  const result = priceItem(product, item)
  const pending = new Set(result.ok ? [] : result.issues.flatMap(({ group_id }) => group_id ?? []))

  const submit = () => {
    const missing = product.option_groups.find((group) => pending.has(group.id))
    if (missing) {
      setShowPending(true)
      const element = groups.current.get(missing.id)
      element?.querySelector('input')?.focus({ preventScroll: true })
      const calm =
        document.documentElement.dataset.input === 'keyboard' ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      element?.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' })
      return
    }
    const cart = getCart()
    if (line && cart?.lines.some(({ id }) => id === line.id)) {
      const edited = editItem(cart, line.id, item)
      if (!edited.ok) {
        setProblem(edited.message)
        return
      }
      setCart(edited.cart)
      onDone()
      return
    }
    setProblem(add({ slug: product.store.slug, name: product.store.name }, item, onDone))
  }

  return {
    product,
    draft: current,
    change: (patch) => {
      setProblem(null)
      setState({ session, draft: { ...current, ...patch } })
    },
    priceCents: result.ok ? result.item.line_total_cents : partialPrice(product, item),
    pending,
    showPending,
    problem,
    editing: line !== undefined,
    submit,
    bindGroup: (id) => (element) => {
      if (element) groups.current.set(id, element)
      else groups.current.delete(id)
    },
  }
}

export function BuilderFields({ builder }: { builder: Builder }) {
  const { product, draft, change, pending, showPending, bindGroup } = builder
  return (
    <>
      {product.option_groups.map((group) => (
        <OptionGroup
          key={group.id}
          ref={bindGroup(group.id)}
          group={group}
          chosen={draft.choices[group.id] ?? []}
          missing={showPending && pending.has(group.id)}
          onChange={(ids) => {
            change({ choices: { ...draft.choices, [group.id]: ids } })
          }}
        />
      ))}
      {hasPersonalization(product) && (
        <section className="mt-8 space-y-4" aria-labelledby="para-quem">
          <h3 id="para-quem" className="font-display text-headline font-bold">
            Para quem é
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Nome do pet"
              optional
              autoComplete="off"
              maxLength={orderTextLimits.pet_name}
              value={draft.pet_name}
              onValue={(pet_name) => {
                change({ pet_name })
              }}
            />
            <Field
              label="Idade do pet"
              optional
              autoComplete="off"
              placeholder="3 anos"
              maxLength={orderTextLimits.pet_age}
              value={draft.pet_age}
              onValue={(pet_age) => {
                change({ pet_age })
              }}
            />
          </div>
          <Field
            multiline
            label="Observação do item"
            optional
            counter
            placeholder="Alergia, cor da vela, texto da plaquinha"
            maxLength={orderTextLimits.item_notes}
            value={draft.notes}
            onValue={(notes) => {
              change({ notes })
            }}
          />
        </section>
      )}
    </>
  )
}

interface OptionGroupProps {
  group: ProductOptionGroup
  chosen: string[]
  missing: boolean
  onChange: (ids: string[]) => void
  ref: (element: HTMLFieldSetElement | null) => void
}

const optionClass =
  'flex min-h-13 items-center gap-3 border-b border-line py-2.5 text-body has-focus-visible:outline-2 has-focus-visible:outline-(--focus) has-disabled:cursor-default has-disabled:text-muted'

function OptionGroup({ group, chosen, missing, onChange, ref }: OptionGroupProps) {
  const single = group.max_select === 1
  const full = !single && chosen.length >= group.max_select
  const noteId = `${group.id}-aviso`
  const note = missing
    ? `Falta escolher ${plural(group.min_select - chosen.length, 'opção', 'opções')}.`
    : full && group.options.length > group.max_select
      ? 'Limite atingido. Desmarque uma opção para trocar.'
      : null

  return (
    <fieldset ref={ref} className="mt-8 min-w-0 scroll-mt-2" aria-describedby={note ? noteId : undefined}>
      <legend className="float-left w-full">
        <span className="flex items-center justify-between gap-3">
          <span className="text-title font-semibold">{group.name}</span>
          <span className="flex shrink-0 items-center gap-2 text-label font-medium">
            <span className="tabular text-muted">
              {chosen.length}/{group.max_select}
            </span>
            {group.required && <span className="rounded-sm bg-surface-2 px-2 py-1">Obrigatório</span>}
          </span>
        </span>
        <span className="mt-0.5 block text-label text-muted">{groupRule(group)}</span>
      </legend>
      <div className="clear-both pt-1">
        {/* Linha sempre reservada: o aviso aparece sem empurrar as opções. */}
        <p id={noteId} role="status" className="min-h-5 text-label font-medium">
          {note}
        </p>
        {group.options.map((option) => {
          const checked = chosen.includes(option.id)
          return (
            <label key={option.id} className={optionClass}>
              <input
                type={single ? 'radio' : 'checkbox'}
                name={group.id}
                checked={checked}
                disabled={full && !checked}
                onChange={() => {
                  if (single) onChange([option.id])
                  else onChange(checked ? chosen.filter((id) => id !== option.id) : [...chosen, option.id])
                }}
                className="size-5 shrink-0 accent-(--action)"
              />
              <span className="min-w-0 flex-1">{option.name}</span>
              {option.price_delta_cents > 0 && (
                <span className="tabular shrink-0 text-label text-muted">+ {money(option.price_delta_cents)}</span>
              )}
            </label>
          )
        })}
        {single && !group.required && (
          <label className={optionClass}>
            <input
              type="radio"
              name={group.id}
              checked={chosen.length === 0}
              onChange={() => {
                onChange([])
              }}
              className="size-5 shrink-0 accent-(--action)"
            />
            Não quero
          </label>
        )}
      </div>
    </fieldset>
  )
}

export function BuilderFooter({ builder }: { builder: Builder }) {
  const { product, draft, change, priceCents, problem, editing, submit } = builder
  return (
    <div>
      {problem && (
        <p role="alert" className="mb-2 text-label font-medium text-danger">
          {problem}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span className="text-label font-medium md:sr-only">Quantidade</span>
        <Stepper
          value={draft.quantity}
          label={product.name}
          canIncrease={draft.quantity < MAX_ITEM_QUANTITY}
          onChange={(quantity) => {
            change({ quantity })
          }}
        />
        <button type="button" className={`${buttonClass()} w-full md:w-auto md:flex-1`} onClick={submit}>
          <span className="tabular">
            {editing ? 'Salvar alterações' : 'Adicionar à sacola'} · {money(priceCents)}
          </span>
        </button>
      </div>
    </div>
  )
}
