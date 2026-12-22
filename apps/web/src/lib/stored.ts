import { useSyncExternalStore } from 'react'

/** Preferência em localStorage, compartilhada entre componentes e abas. */
export function createStored<T>(key: string, parse: (raw: string | null) => T, onChange?: (value: T) => void) {
  const read = () => {
    try {
      return localStorage.getItem(key)
    } catch {
      // Armazenamento bloqueado pelo navegador: vale só nesta visita.
      return null
    }
  }
  let value = parse(read())
  const listeners = new Set<() => void>()

  const apply = (raw: string | null) => {
    value = parse(raw)
    onChange?.(value)
    listeners.forEach((listener) => {
      listener()
    })
  }

  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) apply(read())
  })

  return {
    get: () => value,
    set(raw: string | null) {
      try {
        if (raw === null) localStorage.removeItem(key)
        else localStorage.setItem(key, raw)
      } catch {
        // Idem: a escolha continua valendo em memória.
      }
      apply(raw)
    },
    use: () =>
      useSyncExternalStore(
        (listener) => {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
        () => value,
      ),
  }
}
