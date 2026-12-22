import { useId, type ChangeEvent, type ComponentProps } from 'react'

interface FieldProps {
  label: string
  value: string
  onValue: (value: string) => void
  error?: string | undefined
  hint?: string | undefined
  optional?: boolean
  /** Mostra quantos caracteres já foram usados. Precisa de `maxLength`. */
  counter?: boolean
}
type InputProps = Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'className'> & FieldProps & { multiline?: false }
type AreaProps = Omit<ComponentProps<'textarea'>, 'value' | 'onChange' | 'className'> & FieldProps & { multiline: true }

const controlClass =
  'mt-1.5 block w-full rounded-md border bg-surface px-3.5 text-body text-ink placeholder:text-muted'

export function ErrorText({ id, children }: { id?: string; children: string }) {
  return (
    <p id={id} className="mt-1.5 text-label font-medium text-danger">
      {children}
    </p>
  )
}

export function Field({
  label,
  value,
  onValue,
  error,
  hint,
  optional = false,
  counter = false,
  multiline = false,
  ...rest
}: InputProps | AreaProps) {
  const id = useId()
  const control = {
    id,
    value,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': [hint && `${id}-dica`, error && `${id}-erro`].filter(Boolean).join(' ') || undefined,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      onValue(event.target.value)
    },
  }
  const look = `${controlClass} ${error ? 'border-danger' : 'border-line-strong'}`

  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-3 text-label">
        <label htmlFor={id} className="font-medium">
          {label}
          {optional && <span className="font-normal text-muted"> (opcional)</span>}
        </label>
        {counter && (
          <span className="tabular shrink-0 text-muted" aria-hidden="true">
            {value.length}/{rest.maxLength}
          </span>
        )}
      </div>
      {/* `multiline` decide o elemento, e o tipo das props já garante o par certo para quem usa. */}
      {multiline ? (
        <textarea rows={3} {...(rest as ComponentProps<'textarea'>)} {...control} className={`${look} resize-none py-3`} />
      ) : (
        <input type="text" {...(rest as ComponentProps<'input'>)} {...control} className={`${look} h-12`} />
      )}
      {hint && (
        <p id={`${id}-dica`} className="mt-1.5 text-label text-muted">
          {hint}
        </p>
      )}
      {error && <ErrorText id={`${id}-erro`}>{error}</ErrorText>}
    </div>
  )
}
