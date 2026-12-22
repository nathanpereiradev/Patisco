import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check'
import { LeafIcon } from '@phosphor-icons/react/dist/csr/Leaf'
import type { DietaryTag } from '@patisco/shared'
import type { ReactNode } from 'react'
import type { Icon } from '../icons'
import { dietaryLabels, money } from '../lib/format'

const buttonStyles = {
  primary:
    'bg-action text-on-action hover:bg-action-hover disabled:bg-surface-2 disabled:text-muted disabled:transform-none px-5',
  secondary: 'border border-line-strong bg-surface text-ink hover:bg-surface-2 px-5',
  text: 'text-action hover:text-action-hover underline underline-offset-4 decoration-1',
}

/** Serve para `button`, `a` e `Link`, que precisam da mesma aparência. */
export const buttonClass = (variant: keyof typeof buttonStyles = 'primary') =>
  `pressable inline-flex min-h-12 items-center justify-center gap-2 rounded-md text-center text-title font-semibold ${buttonStyles[variant]}`

export const iconButtonClass =
  'pressable inline-flex size-11 shrink-0 items-center justify-center rounded-md text-ink hover:bg-surface-2'

interface ChipProps {
  selected: boolean
  onClick: () => void
  icon?: Icon
  children: ReactNode
}

/** Selecionado, inverte para cacau e o ícone vira a confirmação, sem mudar a largura do chip. */
export function Chip({ selected, onClick, icon: ChipIcon, children }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`pressable inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-3.5 text-label font-medium whitespace-nowrap ${
        selected ? 'border-ink bg-ink text-bg' : 'border-line-strong bg-surface text-ink hover:bg-surface-2'
      }`}
    >
      <span className="inline-flex size-5 items-center justify-center" aria-hidden="true">
        {selected ? (
          <CheckIcon size={18} weight="bold" />
        ) : ChipIcon ? (
          <ChipIcon size={20} />
        ) : (
          <span className="size-4 rounded-full border border-line-strong" />
        )}
      </span>
      {children}
    </button>
  )
}

export function DietaryTagLabel({ tag }: { tag: DietaryTag }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-sm bg-natural-soft px-2 py-1 text-label font-medium whitespace-nowrap text-natural">
      <LeafIcon size={16} aria-hidden="true" />
      {dietaryLabels[tag]}
    </span>
  )
}

export function DiscountLabel({ percent }: { percent: number }) {
  return (
    <span className="tabular inline-flex items-center rounded-sm bg-honey px-2 py-1 text-label font-medium whitespace-nowrap text-on-honey">
      {percent}% menos
    </span>
  )
}

interface PriceProps {
  cents: number
  originalCents: number | null
  large?: boolean
}

export function Price({ cents, originalCents, large = false }: PriceProps) {
  return (
    <p className="tabular flex flex-wrap items-baseline gap-x-2">
      {originalCents !== null && <span className="sr-only">Agora</span>}
      <span className={large ? 'font-display text-headline font-bold' : 'text-title font-semibold'}>
        {money(cents)}
      </span>
      {originalCents !== null && (
        <>
          <span className="sr-only">, antes</span>
          <s className="text-label text-muted">{money(originalCents)}</s>
        </>
      )}
    </p>
  )
}
