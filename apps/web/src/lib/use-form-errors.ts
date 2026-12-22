import { useEffect, useRef, useState } from 'react'
import { withoutErrors, type FormErrors } from './form-errors'

/** Erros do formulário. Ao mostrar, o foco vai para o primeiro campo marcado, na ordem da tela. */
export function useFormErrors() {
  const formRef = useRef<HTMLFormElement>(null)
  const [state, setState] = useState<{ errors: FormErrors; shown: number }>({ errors: {}, shown: 0 })

  useEffect(() => {
    if (state.shown === 0) return
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-error]')?.focus()
  }, [state.shown])

  return {
    formRef,
    errors: state.errors,
    show: (errors: FormErrors) => {
      setState((last) => ({ errors, shown: last.shown + 1 }))
    },
    /** O erro some quando a pessoa mexe no campo, e só volta ao salvar. */
    clear: (fields: string[]) => {
      setState((last) => ({ ...last, errors: withoutErrors(last.errors, fields) }))
    },
  }
}
