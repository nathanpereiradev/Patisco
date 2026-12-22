import type { ComponentProps } from 'react'
import { moneyInput, parseMoney } from '../../lib/money-input'
import { Field } from '../field'

type MoneyFieldProps = Pick<ComponentProps<typeof Field>, 'label' | 'name' | 'error' | 'hint' | 'optional'> & {
  cents: number | null
  onCents: (cents: number | null) => void
}

export function MoneyField({ label, cents, onCents, ...rest }: MoneyFieldProps) {
  return (
    <Field
      {...rest}
      label={`${label} (R$)`}
      inputMode="numeric"
      autoComplete="off"
      placeholder="0,00"
      value={moneyInput(cents)}
      onValue={(text) => {
        onCents(parseMoney(text))
      }}
    />
  )
}
