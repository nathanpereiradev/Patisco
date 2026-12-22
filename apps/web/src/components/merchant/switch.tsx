import type { ReactNode } from 'react'
import { ErrorText } from '../field'

/** Só o desenho. Quem diz o estado é o controle em volta. */
export function SwitchTrack({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 ${on ? 'border-ink bg-ink' : 'border-line-strong bg-surface'}`}
    >
      <span className={`switch-thumb size-5 rounded-full ${on ? 'translate-x-5 bg-bg' : 'bg-line-strong'}`} />
    </span>
  )
}

interface SwitchFieldProps {
  name: string
  label: string
  children?: ReactNode
  checked: boolean
  error?: string | undefined
  onChange: (checked: boolean) => void
}

export function SwitchField({ name, label, children, checked, error, onChange }: SwitchFieldProps) {
  return (
    <div>
      <label className="flex min-h-12 items-center gap-4 rounded-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus)">
        <span className="min-w-0 flex-1">
          <span className="block text-body font-medium">{label}</span>
          {children && <span className="block text-label text-muted">{children}</span>}
        </span>
        <input
          type="checkbox"
          role="switch"
          name={name}
          checked={checked}
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${name}-erro` : undefined}
          onChange={(event) => {
            onChange(event.target.checked)
          }}
          className="sr-only"
        />
        <SwitchTrack on={checked} />
      </label>
      {error && <ErrorText id={`${name}-erro`}>{error}</ErrorText>}
    </div>
  )
}
