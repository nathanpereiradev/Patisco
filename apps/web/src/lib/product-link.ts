import { useCallback } from 'react'
import { useLocation, useNavigate, useSearchParams, type To } from 'react-router'

const PARAM = 'produto'

/** O produto abre por cima da tela atual (`?produto=id`): o link é compartilhável e o voltar fecha. */
export function useProductLink() {
  const { search } = useLocation()
  return (id: string): { to: To; state: unknown; preventScrollReset: true } => {
    const params = new URLSearchParams(search)
    params.set(PARAM, id)
    return { to: { search: params.toString() }, state: { openedHere: true }, preventScrollReset: true }
  }
}

export function useOpenProduct() {
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const openedHere = (state as { openedHere?: boolean } | null)?.openedHere === true

  const close = useCallback(() => {
    if (openedHere) {
      void navigate(-1)
      return
    }
    // Chegou por link direto: não há tela anterior do app para voltar.
    setParams(
      (current) => {
        current.delete(PARAM)
        return current
      },
      { replace: true, preventScrollReset: true },
    )
  }, [navigate, openedHere, setParams])

  return { productId: params.get(PARAM), close }
}
