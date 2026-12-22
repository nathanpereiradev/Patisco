import { useEffect } from 'react'

export function useTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} | Patisco` : 'Patisco: comida de pet feita no bairro'
  }, [title])
}
