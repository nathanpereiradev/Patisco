import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'

/** Tela nova: o foco vai para o conteúdo, a não ser que a tela já o tenha pego (campo de busca). */
export function useFocusOnNavigate() {
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const lastPath = useRef(pathname)
  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    const main = mainRef.current
    if (!main?.contains(document.activeElement)) main?.focus({ preventScroll: true })
  }, [pathname])
  return mainRef
}
