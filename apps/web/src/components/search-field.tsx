import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { MAX_QUERY_LENGTH } from '../lib/filters'

const DEBOUNCE_MS = 300

interface SearchFieldProps {
  value: string
  onSearch: (q: string) => void
  autoFocus?: boolean
}

export function SearchField({ value, onSearch, autoFocus = false }: SearchFieldProps) {
  const [text, setText] = useState(value)
  const [seen, setSeen] = useState(value)
  const [sent, setSent] = useState(value)
  const inputRef = useRef<HTMLInputElement>(null)

  // A busca mudou por fora (limpar, voltar). O eco do que este campo enviou não apaga a digitação.
  if (value !== seen) {
    setSeen(value)
    if (value !== sent) {
      setText(value)
      setSent(value)
    }
  }

  const send = (next: string) => {
    const q = next.trim()
    if (q === value) return
    setSent(q)
    onSearch(q)
  }
  const sendLater = useEffectEvent(send)

  useEffect(() => {
    const timer = setTimeout(() => {
      sendLater(text)
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
    }
  }, [text])

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus({ preventScroll: true })
  }, [autoFocus])

  return (
    <search>
      <form
        className="relative"
        onSubmit={(event) => {
          event.preventDefault()
          send(text)
          inputRef.current?.blur() // recolhe o teclado do celular
        }}
      >
        <MagnifyingGlassIcon
          size={20}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted"
        />
        <input
          ref={inputRef}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          aria-label="Buscar comida, loja ou bairro"
          placeholder="Bolo, ração, sachê…"
          maxLength={MAX_QUERY_LENGTH}
          value={text}
          onChange={(event) => {
            setText(event.target.value)
          }}
          className="h-12 w-full rounded-md border border-line-strong bg-surface pr-12 pl-12 text-body text-ink placeholder:text-muted"
        />
        {text && (
          <button
            type="button"
            aria-label="Limpar busca"
            className="absolute top-0.5 right-0.5 inline-flex size-11 items-center justify-center rounded-md text-muted hover:text-ink"
            onClick={() => {
              setText('')
              send('')
              inputRef.current?.focus()
            }}
          >
            <XIcon size={20} aria-hidden="true" />
          </button>
        )}
      </form>
    </search>
  )
}
