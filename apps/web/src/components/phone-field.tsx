import { useRef } from 'react'
import { formatPhone } from '../lib/phone'
import { Field } from './field'

interface PhoneFieldProps {
  label: string
  name: string
  value: string
  error: string | undefined
  hint?: string
  onValue: (value: string) => void
}

export function PhoneField({ value, onValue, ...rest }: PhoneFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <Field
      ref={inputRef}
      {...rest}
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      placeholder="(11) 90000-0000"
      maxLength={30}
      value={value}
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
