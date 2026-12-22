import { useCallback } from 'react'
import { useLocation, useNavigate, useSearchParams, type To } from 'react-router'

const PRODUCT = 'produto'
const LINE = 'item'
const CART = 'sacola'
const overlays = [PRODUCT, LINE, CART]

interface OverlayLink {
  to: To
  state: unknown
  preventScrollReset: true
}

/** Produto e sacola abrem por cima da tela atual, na URL: o link é compartilhável e o voltar fecha. */
function useOverlayLink() {
  const { search } = useLocation()
  return (entries: Record<string, string>): OverlayLink => {
    const params = new URLSearchParams(search)
    for (const name of overlays) params.delete(name)
    for (const [name, value] of Object.entries(entries)) params.set(name, value)
    return { to: { search: params.toString() }, state: { openedHere: true }, preventScrollReset: true }
  }
}

export function useProductLink() {
  const link = useOverlayLink()
  /** Com `lineId`, abre para editar o item que já está na sacola. */
  return (id: string, lineId?: string) => link({ [PRODUCT]: id, ...(lineId && { [LINE]: lineId }) })
}

export function useCartLink() {
  return useOverlayLink()({ [CART]: 'aberta' })
}

function useCloseOverlay() {
  const [, setParams] = useSearchParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const openedHere = (state as { openedHere?: boolean } | null)?.openedHere === true

  return useCallback(() => {
    if (openedHere) {
      void navigate(-1)
      return
    }
    // Chegou por link direto: não há tela anterior do app para voltar.
    setParams(
      (current) => {
        for (const name of overlays) current.delete(name)
        return current
      },
      { replace: true, preventScrollReset: true },
    )
  }, [navigate, openedHere, setParams])
}

export function useOpenProduct() {
  const [params] = useSearchParams()
  return { productId: params.get(PRODUCT), lineId: params.get(LINE), close: useCloseOverlay() }
}

export function useOpenCart() {
  const [params] = useSearchParams()
  return { open: params.has(CART) && !params.has(PRODUCT), close: useCloseOverlay() }
}
