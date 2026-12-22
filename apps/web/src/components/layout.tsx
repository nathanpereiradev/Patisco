import { HouseIcon } from '@phosphor-icons/react/dist/csr/House'
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { TagIcon } from '@phosphor-icons/react/dist/csr/Tag'
import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
import logoDark from '../../../../brand/logo-full-dark.svg'
import logoLight from '../../../../brand/logo-full-light.svg'
import { useCart } from '../lib/cart'
import { CartBar, CartButton } from './cart-bar'
import { CartDrawer } from './cart-drawer'
import { CartProvider } from './cart-provider'
import { PlacePicker } from './place-picker'
import { ProductSheet } from './product-sheet'
import { ThemeMenu } from './theme-menu'

const links = [
  { to: '/', label: 'Início', Icon: HouseIcon },
  { to: '/ofertas', label: 'Ofertas', Icon: TagIcon },
  { to: '/buscar', label: 'Buscar', Icon: MagnifyingGlassIcon },
]

export function Layout() {
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const lastPath = useRef(pathname)
  const hasCart = useCart() !== null
  // No formulário, a navegação e a barra só disputariam espaço com o teclado.
  const focused = pathname === '/checkout'

  // Tela nova: o foco vai para o conteúdo, a não ser que a tela já o tenha pego (campo de busca).
  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    const main = mainRef.current
    if (!main?.contains(document.activeElement)) main?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <CartProvider>
      <a
        href="#conteudo"
        className="fixed top-2 left-2 z-20 -translate-y-20 rounded-md bg-ink px-4 py-3 text-label font-medium text-bg focus:translate-y-0"
      >
        Pular para o conteúdo
      </a>
      <header className="sticky top-0 z-10 border-b border-line bg-bg">
        <div className="mx-auto flex h-15 max-w-[1120px] items-center gap-2 px-4 md:gap-6 md:px-6">
          <Link to="/" className="shrink-0 rounded-sm py-2">
            <img src={logoLight} alt="Patisco, início" width={116} height={28} className="logo-on-light" />
            <img src={logoDark} alt="Patisco, início" width={116} height={28} className="logo-on-dark" />
          </Link>
          <nav aria-label="Principal" className="hidden md:block">
            <ul className="flex gap-1">
              {links.map(({ to, label }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    className="inline-flex h-11 items-center rounded-md px-3 text-label font-medium text-muted decoration-2 underline-offset-8 hover:text-ink aria-[current=page]:text-ink aria-[current=page]:underline"
                  >
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-1">
            <PlacePicker />
            <ThemeMenu />
            <CartButton />
          </div>
        </div>
      </header>

      <main
        ref={mainRef}
        id="conteudo"
        tabIndex={-1}
        className={`mx-auto max-w-[1120px] px-4 pt-4 md:px-6 md:pt-8 md:pb-16 ${
          focused
            ? 'pb-[calc(24px+env(safe-area-inset-bottom))]'
            : hasCart
              ? 'pb-[calc(156px+env(safe-area-inset-bottom))]'
              : 'pb-[calc(88px+env(safe-area-inset-bottom))]'
        }`}
      >
        <Outlet />
      </main>

      {!focused && <CartBar />}
      <nav
        aria-label="Principal"
        className={`fixed inset-x-0 bottom-0 z-10 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] md:hidden ${focused ? 'hidden' : ''}`}
      >
        <ul className="grid grid-cols-3">
          {links.map(({ to, label, Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className="flex h-14 flex-col items-center justify-center gap-0.5 text-caption font-medium text-muted aria-[current=page]:text-ink"
              >
                {({ isActive }) => (
                  <>
                    <Icon size={24} weight={isActive ? 'fill' : 'regular'} aria-hidden="true" />
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <ProductSheet />
      <CartDrawer />
      <ScrollRestoration />
    </CartProvider>
  )
}
