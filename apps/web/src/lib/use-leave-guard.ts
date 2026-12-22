import { useCallback, useEffect, useRef } from 'react'
import { useBlocker } from 'react-router'

let unsaved = false
/** Para o botão Sair, que está fora do formulário. */
export const hasUnsavedChanges = () => unsaved

/**
 * Segura a saída de um formulário com alteração não salva. A ida para `/entrar` passa: ou a sessão
 * terminou, ou o botão Sair já perguntou.
 */
export function useLeaveGuard(dirty: boolean) {
  const released = useRef(false)

  useEffect(() => {
    unsaved = dirty
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      unsaved = false
      window.removeEventListener('beforeunload', warn)
    }
  }, [dirty])

  const blocker = useBlocker(
    useCallback(
      ({ currentLocation, nextLocation }) =>
        dirty &&
        !released.current &&
        nextLocation.pathname !== '/entrar' &&
        nextLocation.pathname !== currentLocation.pathname,
      [dirty],
    ),
  )
  /** Chamar antes de navegar depois de salvar. */
  const release = useCallback(() => {
    released.current = true
  }, [])
  return { blocker, release }
}
