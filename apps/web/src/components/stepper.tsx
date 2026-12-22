import { MinusIcon } from '@phosphor-icons/react/dist/csr/Minus'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'

interface StepperProps {
  value: number
  /** Do que é a quantidade, para o leitor de tela. */
  label: string
  canIncrease: boolean
  onChange: (value: number) => void
}

const stepClass =
  'pressable inline-flex size-11 items-center justify-center rounded-md hover:bg-surface-2 aria-disabled:cursor-default aria-disabled:text-line-strong'

/** `aria-disabled` em vez de `disabled`: o foco do teclado não se perde ao chegar no limite. */
export function Stepper({ value, label, canIncrease, onChange }: StepperProps) {
  const canDecrease = value > 1
  return (
    <div role="group" aria-label={`Quantidade de ${label}`} className="inline-flex items-center rounded-md border border-line-strong">
      <button
        type="button"
        aria-label="Diminuir"
        aria-disabled={!canDecrease}
        className={stepClass}
        onClick={() => {
          if (canDecrease) onChange(value - 1)
        }}
      >
        <MinusIcon size={20} aria-hidden="true" />
      </button>
      <span aria-live="polite" className="tabular w-8 text-center text-title font-semibold">
        {value}
      </span>
      <button
        type="button"
        aria-label="Aumentar"
        aria-disabled={!canIncrease}
        className={stepClass}
        onClick={() => {
          if (canIncrease) onChange(value + 1)
        }}
      >
        <PlusIcon size={20} aria-hidden="true" />
      </button>
    </div>
  )
}
